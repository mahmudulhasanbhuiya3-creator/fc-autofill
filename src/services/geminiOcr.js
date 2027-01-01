/**
 * Zero-cost Gemini API (Free Tier) multimodal OCR + Bengali->English transliteration.
 * Uses an automatic Free-Tier model fallback chain (user only sets ONE API key):
 *   1. gemini-helium
 *   2. gemini-3.8-flash
 *   3. gemini-3.5-flash-lite
 *
 * Supports:
 * - scanCardholderWithGemini: 1+ photos of the Female Cardholder (NID front + optional back)
 * - scanOtherMembersWithGemini: 1+ photos of all other family members in ONE batch call
 */

import { GEMINI_FALLBACK_CONFIGS, GEMINI_FALLBACK_MODELS } from '../schema/portalMap.js';
import {
  cleanIdDigits,
  cleanPermanentAddress,
  extractPostCode,
  normalizeDob,
} from './addressParser.js';

const MEMBER_SCHEMA = {
  type: 'OBJECT',
  properties: {
    docType: {
      type: 'STRING',
      enum: ['NID', 'BRN'],
      description: 'NID for National ID card, BRN for Birth Registration Certificate',
    },
    nameBn: { type: 'STRING', description: 'Full name in Bengali' },
    nameEn: { type: 'STRING', description: 'Full name in English UPPERCASE' },
    idNumber: {
      type: 'STRING',
      description: 'NID number (10, 13, or 17 digits) or 17-digit BRN in English digits only',
    },
    dob: { type: 'STRING', description: 'Date of birth in DD/MM/YYYY format using English digits' },
    gender: {
      type: 'STRING',
      enum: ['Female', 'Male'],
      description: 'Gender of the person (infer from document or Bangladeshi name if not printed)',
    },
    fatherNameBn: { type: 'STRING', description: "Father's name in Bengali" },
    fatherNameEn: {
      type: 'STRING',
      description:
        "Father's name transliterated into standard Bangladeshi English UPPERCASE (e.g. মোঃ বাবুল রহমান -> MD BABUL RAHMAN)",
    },
    motherNameBn: { type: 'STRING', description: "Mother's name in Bengali" },
    motherNameEn: {
      type: 'STRING',
      description:
        "Mother's name transliterated into standard Bangladeshi English UPPERCASE (e.g. নিলুফা আক্তার -> NILUFA AKTER)",
    },
    permanentAddressRaw: {
      type: 'STRING',
      description: 'Full Bengali permanent address exactly as printed on the back of the NID (empty string if back is not provided)',
    },
    postCode: {
      type: 'STRING',
      description: '4-digit Bangladeshi post code in English digits extracted from the address (empty string if not present)',
    },
  },
  required: [
    'docType',
    'nameBn',
    'nameEn',
    'idNumber',
    'dob',
    'gender',
    'fatherNameBn',
    'fatherNameEn',
    'motherNameBn',
    'motherNameEn',
    'permanentAddressRaw',
    'postCode',
  ],
};

const BATCH_MEMBERS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    members: {
      type: 'ARRAY',
      description: 'All distinct family members extracted from the uploaded document photos',
      items: MEMBER_SCHEMA,
    },
  },
  required: ['members'],
};

const SUBMITTED_FAMILY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    members: {
      type: 'ARRAY',
      description: 'Extracted data for each labeled member in the exact same memberIndex order',
      items: {
        type: 'OBJECT',
        properties: {
          memberIndex: {
            type: 'INTEGER',
            description: 'The exact 0-based memberIndex label provided before this person\'s image(s)',
          },
          ...MEMBER_SCHEMA.properties,
        },
        required: ['memberIndex', ...MEMBER_SCHEMA.required],
      },
    },
  },
  required: ['members'],
};

function buildSubmittedFamilyPrompt(entries) {
  const summary = entries
    .map((e) =>
      e.isCardholder
        ? `- memberIndex ${e.index}: Female Cardholder (Self) [${e.images.length} photo(s)]`
        : `- memberIndex ${e.index}: Family Member (Relation: ${e.relationLabel || e.relation || 'Relative'}) [${e.images.length} photo(s)]`
    )
    .join('\n');

  return [
    'You are an expert OCR assistant for Bangladeshi National ID (NID) cards (Old laminated and Smart cards) and Bangladeshi Birth Registration Certificates (জন্ম নিবন্ধন সনদ / BRN).',
    'The user has uploaded photos grouped by memberIndex below. Extract each member into the "members" array with their exact matching memberIndex.',
    'Members provided:',
    summary,
    'Rules:',
    '1. Return ONE entry in "members" for each memberIndex listed above, combining Front + Back photos of that same memberIndex into one object.',
    '2. Convert all numbers (idNumber, dob, postCode) to English ASCII digits (0-9). Format dob as DD/MM/YYYY.',
    '3. Write nameEn, fatherNameEn, and motherNameEn in UPPERCASE English. Transliterate Bengali parent names into standard Bangladeshi English UPPERCASE spelling (e.g., "মোঃ" -> "MD", "আক্তার" -> "AKTER", "বেগম" -> "BEGUM", "রহমান" -> "RAHMAN", "হোসেন" -> "HOSSAIN", "উদ্দিন" -> "UDDIN").',
    '4. Set docType to "BRN" for Birth Registration Certificates (17-digit number) and "NID" for National ID cards.',
    '5. memberIndex 0 is ALWAYS the Female Cardholder, so gender MUST be "Female". For other members, determine gender ("Male" or "Female") from the document, relation (e.g. Husband/Son/Father = Male, Daughter/Mother = Female), or Bangladeshi name.',
    '6. Copy full Bengali address from NID back into permanentAddressRaw and extract 4-digit postCode. If an NID back is missing, return "" for permanentAddressRaw and postCode.',
    '7. Never invent fake numbers or names. Return "" for any field not visible.',
  ].join('\n');
}

function buildCardholderPrompt() {
  return [
    'You are an expert OCR assistant for Bangladeshi National ID (NID) cards (Old laminated and Smart cards) and Bangladeshi Birth Registration Certificates (জন্ম নিবন্ধন সনদ / BRN).',
    'The attached image(s) belong to ONE person: the Female Family Card applicant/cardholder (front only, or front + back).',
    'Extract all visible fields accurately and return strict JSON matching the schema.',
    'Rules:',
    '1. Convert all numbers (idNumber, dob, postCode) to English ASCII digits (0-9). Format dob as DD/MM/YYYY.',
    '2. Write nameEn, fatherNameEn, and motherNameEn in UPPERCASE English.',
    '3. On Bangladeshi NIDs, father and mother names are usually printed only in Bengali. Always transliterate them into standard Bangladeshi English UPPERCASE spelling (e.g., "মোঃ" -> "MD", "আক্তার" -> "AKTER", "বেগম" -> "BEGUM", "রহমান" -> "RAHMAN", "হোসেন" -> "HOSSAIN", "উদ্দিন" -> "UDDIN").',
    '4. If this is a Birth Registration Certificate, set docType to "BRN" and extract the 17-digit Birth Registration Number.',
    '5. If the back of the NID is provided, copy the full Bengali address into permanentAddressRaw and extract the 4-digit postCode. If the NID back is NOT provided, return "" for permanentAddressRaw and postCode.',
    '6. This person is the female Family Card cardholder, so gender MUST be "Female".',
    '7. If any field is not visible in the image(s), return an empty string "". Never invent fake data.',
  ].join('\n');
}

function buildOtherMembersPrompt() {
  return [
    'You are an expert OCR assistant for Bangladeshi National ID (NID) cards (Old laminated and Smart cards) and Bangladeshi Birth Registration Certificates (জন্ম নিবন্ধন সনদ / BRN).',
    'The attached images contain documents for ONE OR MORE other family members (e.g. husband, sons, daughters, parents).',
    'Extract every distinct person into the "members" array and return strict JSON matching the schema.',
    'Rules:',
    '1. If both front and back of the SAME person\'s NID are uploaded, combine them into ONE single member entry (do NOT create duplicates).',
    '2. Convert all numbers (idNumber, dob, postCode) to English ASCII digits (0-9). Format dob as DD/MM/YYYY.',
    '3. Write nameEn, fatherNameEn, and motherNameEn in UPPERCASE English. Transliterate Bengali parent names into standard Bangladeshi English UPPERCASE spelling.',
    '4. Set docType to "BRN" for Birth Registration Certificates (17-digit number) and "NID" for National ID cards.',
    '5. Determine gender ("Male" or "Female") from the printed Sex/লিঙ্গ field if present, otherwise infer from the Bangladeshi name.',
    '6. If an NID back is missing, simply return "" for permanentAddressRaw and postCode.',
    '7. Never invent fake numbers or names. Return "" for any field not visible in the images.',
  ].join('\n');
}

function normalizeMemberResult(parsed, isCardholder = false) {
  const dobNorm = normalizeDob(parsed.dob);
  const rawAddr = (parsed.permanentAddressRaw || '').trim();
  const cleanedAddr = cleanPermanentAddress(rawAddr);
  const postCode = cleanIdDigits(parsed.postCode) || extractPostCode(rawAddr);

  return {
    docType: parsed.docType === 'BRN' ? 'BRN' : 'NID',
    nameBn: (parsed.nameBn || '').trim(),
    nameEn: (parsed.nameEn || '').trim().toUpperCase(),
    idNumber: cleanIdDigits(parsed.idNumber),
    dob: dobNorm.ddmmyyyy,
    dobIso: dobNorm.yyyymmdd,
    gender: isCardholder ? 'Female' : parsed.gender === 'Female' ? 'Female' : 'Male',
    fatherNameBn: (parsed.fatherNameBn || '').trim(),
    fatherNameEn: (parsed.fatherNameEn || '').trim().toUpperCase(),
    motherNameBn: (parsed.motherNameBn || '').trim(),
    motherNameEn: (parsed.motherNameEn || '').trim().toUpperCase(),
    permanentAddressRaw: rawAddr,
    permanentAddress: cleanedAddr,
    postCode: postCode.slice(0, 4),
  };
}

function parseJsonResponse(rawText) {
  try {
    return JSON.parse(rawText);
  } catch {
    const cleaned = rawText.replace(/^```json\s*|\s*```$/g, '').trim();
    return JSON.parse(cleaned);
  }
}

const REQUEST_TIMEOUT_MS = 60000;
const MAX_MEMBERS_PER_BATCH = 9;

/**
 * Call Gemini generateContent using the automatic Free-Tier fallback model chain.
 * - Sets verified minimal/low thinkingLevel so OCR responds in seconds
 * - Enforces a 60s AbortController timeout per model so slower tablet uploads never abort early
 * - Stops immediately on auth/key errors (400/403); falls back on timeout, 429, 404, 500/503
 */
async function callGeminiWithFallback({ apiKey, parts, responseSchema, onProgress }) {
  const key = String(apiKey || '').replace(/\s+/g, '');
  if (!key) {
    throw new Error('Gemini API key is missing. Tap Settings (⚙) and paste your free API key.');
  }

  const errors = [];

  for (let i = 0; i < GEMINI_FALLBACK_CONFIGS.length; i++) {
    const { id: model, thinkingLevel } = GEMINI_FALLBACK_CONFIGS[i];
    if (typeof onProgress === 'function') {
      onProgress(
        i === 0
          ? `Scanning with ${model}...`
          : `Fallback ${i + 1}/${GEMINI_FALLBACK_CONFIGS.length}: trying ${model}...`
      );
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS) : null;

    let res;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key,
        },
        signal: controller ? controller.signal : undefined,
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema,
            thinkingConfig: { thinkingLevel },
          },
        }),
      });
    } catch (err) {
      if (timer) clearTimeout(timer);
      const isTimeout = err?.name === 'AbortError';
      errors.push(`${model}: ${isTimeout ? 'timed out (60s)' : `network error (${err.message || err})`}`);
      continue;
    } finally {
      if (timer) clearTimeout(timer);
    }

    if (!res.ok) {
      let detail = '';
      try {
        const errJson = await res.json();
        detail = errJson?.error?.message || '';
      } catch {
        // ignore JSON parse errors on error body
      }

      // Invalid API key or permission error — stop immediately, do not retry other models
      if (res.status === 401 || res.status === 403 || res.status === 400) {
        const lower = detail.toLowerCase();
        if (
          res.status === 401 ||
          res.status === 403 ||
          lower.includes('api key') ||
          lower.includes('permission') ||
          lower.includes('unauthenticated')
        ) {
          throw new Error(
            `Invalid Gemini API key (HTTP ${res.status}). ${detail || 'Open Settings (⚙), tap Clear, and paste a valid AI Studio key.'}`
          );
        }
      }

      // Rate limit, overload, or model unavailable -> try next fallback model
      errors.push(`${model}: HTTP ${res.status}${detail ? ` (${detail})` : ''}`);
      continue;
    }

    try {
      const payload = await res.json();
      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        errors.push(`${model}: empty response`);
        continue;
      }
      const parsed = parseJsonResponse(rawText);
      return { parsed, modelUsed: model };
    } catch (err) {
      errors.push(`${model}: invalid JSON (${err.message || err})`);
      continue;
    }
  }

  throw new Error(
    `All Gemini models failed (${GEMINI_FALLBACK_MODELS.join(' -> ')}). Details: ${errors.join(' | ')}`
  );
}

/**
 * Lightweight zero-token API key check against Google's models list endpoint.
 */
export async function testGeminiApiKey(apiKey) {
  const key = String(apiKey || '').replace(/\s+/g, '');
  if (!key) {
    return { ok: false, message: 'API key is empty. Paste your key from aistudio.google.com/apikey.' };
  }
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=5', {
      method: 'GET',
      headers: { 'x-goog-api-key': key },
    });
    if (res.ok) {
      return { ok: true, message: `API key is valid! (${key.length} chars)` };
    }
    let detail = '';
    try {
      const errJson = await res.json();
      detail = errJson?.error?.message || '';
    } catch {
      // ignore
    }
    return {
      ok: false,
      message: `Key rejected (HTTP ${res.status}): ${detail || 'Check that it is a valid AI Studio key.'}`,
    };
  } catch (err) {
    return { ok: false, message: `Network error testing key: ${err?.message || err}` };
  }
}

/**
 * Submit-All OCR: Sends Cardholder + all added family members' photos to Gemini,
 * automatically chunking large families (4+ members) into fast batches of up to 3 members
 * so tablet uploads never time out.
 */
export async function scanSubmittedFamilyWithGemini({ apiKey, entries = [], onProgress }) {
  const validEntries = entries
    .map((entry, idx) => ({
      index: idx,
      isCardholder: idx === 0,
      relation: idx === 0 ? 'self' : entry.relation || '',
      relationLabel: entry.relationLabel || entry.relation || '',
      education: entry.education || '',
      profession: entry.profession || '',
      isStudent: entry.isStudent === 'yes' ? 'yes' : 'no',
      maritalStatus: entry.maritalStatus || '',
      images: (entry.images || []).filter((img) => img && img.base64),
    }))
    .filter((entry) => entry.images.length > 0);

  if (validEntries.length === 0) {
    throw new Error('Please upload at least 1 photo before clicking Submit.');
  }

  // Split into fast chunks of MAX_MEMBERS_PER_BATCH (3) so multi-member scans finish in seconds
  const chunks = [];
  for (let i = 0; i < validEntries.length; i += MAX_MEMBERS_PER_BATCH) {
    chunks.push(validEntries.slice(i, i + MAX_MEMBERS_PER_BATCH));
  }

  const members = [];
  let lastModelUsed = '';

  for (let c = 0; c < chunks.length; c++) {
    const chunk = chunks[c];
    const startNum = c * MAX_MEMBERS_PER_BATCH + 1;
    const endNum = startNum + chunk.length - 1;
    const batchPrefix =
      chunks.length > 1
        ? `Batch ${c + 1}/${chunks.length} (members ${startNum}–${endNum} of ${validEntries.length}): `
        : '';

    const parts = [{ text: buildSubmittedFamilyPrompt(chunk) }];
    for (const entry of chunk) {
      parts.push({
        text: entry.isCardholder
          ? `--- START MEMBER index=${entry.index} (CARDHOLDER, FEMALE) ---`
          : `--- START MEMBER index=${entry.index} (RELATION: ${entry.relationLabel || 'Relative'}) ---`,
      });
      for (const img of entry.images) {
        parts.push({
          inlineData: {
            mimeType: img.mimeType || 'image/jpeg',
            data: img.base64,
          },
        });
      }
    }

    const { parsed, modelUsed } = await callGeminiWithFallback({
      apiKey,
      parts,
      responseSchema: SUBMITTED_FAMILY_SCHEMA,
      onProgress: (msg) => {
        if (typeof onProgress === 'function') onProgress(`${batchPrefix}${msg}`);
      },
    });
    lastModelUsed = modelUsed;

    const returnedList = Array.isArray(parsed?.members) ? parsed.members : [];
    const byIndex = new Map();
    returnedList.forEach((item, pos) => {
      const idx = Number.isInteger(item?.memberIndex) ? item.memberIndex : chunk[pos]?.index;
      if (idx !== undefined) byIndex.set(idx, item);
    });

    for (let pos = 0; pos < chunk.length; pos++) {
      const entry = chunk[pos];
      const raw = byIndex.get(entry.index) || returnedList[pos] || {};
      const norm = normalizeMemberResult(raw, entry.isCardholder);
      members.push({
        ...norm,
        relation: entry.relation,
        education: entry.education,
        profession: entry.profession,
        isStudent: entry.isStudent,
        maritalStatus: entry.maritalStatus,
      });
    }
  }

  const cardholder = members[0];
  return {
    members,
    modelUsed: lastModelUsed,
    missingCardholderBack: Boolean(cardholder && !cardholder.permanentAddress && !cardholder.postCode),
  };
}

/**
 * Step 1 Upload: Scan Female Cardholder (1+ images: NID Front + optional NID Back)
 */
export async function scanCardholderWithGemini({ apiKey, images = [] }) {
  const validImages = images.filter((img) => img && img.base64);
  if (validImages.length === 0) {
    throw new Error('Please upload at least 1 photo of the Cardholder (NID Front, and optionally Back).');
  }

  const parts = [
    { text: buildCardholderPrompt() },
    ...validImages.map((img) => ({
      inlineData: {
        mimeType: img.mimeType || 'image/jpeg',
        data: img.base64,
      },
    })),
  ];

  const { parsed, modelUsed } = await callGeminiWithFallback({
    apiKey,
    parts,
    responseSchema: MEMBER_SCHEMA,
  });

  const member = normalizeMemberResult(parsed, true);
  return {
    member,
    modelUsed,
    missingBack: !member.permanentAddress && !member.postCode,
  };
}

/**
 * Step 2 Upload: Scan ALL Other Family Members in ONE batch call
 */
export async function scanOtherMembersWithGemini({ apiKey, images = [] }) {
  const validImages = images.filter((img) => img && img.base64);
  if (validImages.length === 0) {
    throw new Error('Please upload at least 1 photo of other family member(s).');
  }

  const parts = [
    { text: buildOtherMembersPrompt() },
    ...validImages.map((img) => ({
      inlineData: {
        mimeType: img.mimeType || 'image/jpeg',
        data: img.base64,
      },
    })),
  ];

  const { parsed, modelUsed } = await callGeminiWithFallback({
    apiKey,
    parts,
    responseSchema: BATCH_MEMBERS_SCHEMA,
  });

  const rawList = Array.isArray(parsed?.members) ? parsed.members : [];
  const members = rawList
    .map((item) => normalizeMemberResult(item, false))
    .filter((m) => m.nameBn || m.nameEn || m.idNumber);

  return { members, modelUsed };
}

/**
 * Backward-compatible single-member helper
 */
export async function scanDocumentWithGemini({ apiKey, images = [], isCardholder = false }) {
  if (isCardholder) {
    const { member } = await scanCardholderWithGemini({ apiKey, images });
    return member;
  }
  const { members } = await scanOtherMembersWithGemini({ apiKey, images });
  if (members.length === 0) {
    throw new Error('No document details could be extracted. Try a clearer photo.');
  }
  return members[0];
}
