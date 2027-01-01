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

import { GEMINI_FALLBACK_MODELS } from '../schema/portalMap.js';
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

/**
 * Call Gemini generateContent using the automatic Free-Tier fallback model chain.
 * Stops immediately on auth/key errors (400/403); automatically falls back on
 * rate limits (429), overload (500/503), or unavailable models (404).
 */
async function callGeminiWithFallback({ apiKey, parts, responseSchema }) {
  const key = (apiKey || '').trim();
  if (!key) {
    throw new Error('Gemini API key is missing. Tap Settings (⚙) and paste your free API key.');
  }

  const errors = [];

  for (const model of GEMINI_FALLBACK_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(key)}`;

    let res;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema,
          },
        }),
      });
    } catch (err) {
      errors.push(`${model}: network error (${err.message || err})`);
      continue;
    }

    if (!res.ok) {
      let detail = '';
      try {
        const errJson = await res.json();
        detail = errJson?.error?.message || '';
      } catch {
        // ignore JSON parse errors on error body
      }

      // Invalid API key or permission error — do not retry other models
      if (res.status === 400 || res.status === 403) {
        const lower = detail.toLowerCase();
        if (lower.includes('api key') || lower.includes('permission') || res.status === 403) {
          throw new Error(`Invalid Gemini API key (${res.status}). ${detail}`);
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
    `All Gemini models failed (${GEMINI_FALLBACK_MODELS.join(' -> ')}). Wait 15–30s and retry. Details: ${errors.join(' | ')}`
  );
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
