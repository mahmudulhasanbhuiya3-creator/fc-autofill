/**
 * Zero-cost Gemini API (Free Tier) multimodal OCR + Bengali->English transliteration.
 * Sends front + back NID images (or Birth Registration Certificate) in ONE call
 * with strict Structured JSON Output.
 */

import {
  cleanIdDigits,
  cleanPermanentAddress,
  extractPostCode,
  normalizeDob,
} from './addressParser.js';

const RESPONSE_SCHEMA = {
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
      description: 'Full Bengali permanent address exactly as printed on the back of the NID (empty if not present)',
    },
    postCode: {
      type: 'STRING',
      description: '4-digit Bangladeshi post code in English digits extracted from the address (empty if not present)',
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

function buildPrompt(isCardholder) {
  return [
    'You are an expert OCR assistant for Bangladeshi National ID (NID) cards (both Old laminated and Smart cards) and Bangladeshi Birth Registration Certificates (জন্ম নিবন্ধন সনদ / BRN).',
    'Extract all fields accurately from the provided image(s) and return strict JSON matching the schema.',
    'Rules:',
    '1. Convert all numbers (idNumber, dob, postCode) to English ASCII digits (0-9). Format dob as DD/MM/YYYY.',
    '2. Write nameEn, fatherNameEn, and motherNameEn in UPPERCASE English.',
    '3. On Bangladeshi NIDs, father and mother names are usually printed only in Bengali. Always transliterate them into standard Bangladeshi English UPPERCASE spelling (e.g., "মোঃ" -> "MD", "আক্তার" -> "AKTER", "বেগম" -> "BEGUM", "রহমান" -> "RAHMAN", "হোসেন" -> "HOSSAIN", "উদ্দিন" -> "UDDIN").',
    '4. If this is a Birth Registration Certificate, set docType to "BRN" and extract the 17-digit Birth Registration Number.',
    '5. Copy the full Bengali address from the back of the NID into permanentAddressRaw and extract the 4-digit postCode.',
    isCardholder
      ? '6. This person is the female Family Card applicant/cardholder, so gender MUST be "Female".'
      : '6. Determine gender ("Male" or "Female") from the printed Sex/লিঙ্গ field if present, otherwise infer from the Bangladeshi name.',
    '7. If a field is not visible in the image(s), return an empty string "". Never invent fake numbers.',
  ].join('\n');
}

export async function scanDocumentWithGemini({
  apiKey,
  model = 'gemini-2.5-flash-lite',
  images = [],
  isCardholder = false,
}) {
  const key = (apiKey || '').trim();
  if (!key) {
    throw new Error('Gemini API key is missing. Add your free key in the Settings tab.');
  }
  const validImages = images.filter((img) => img && img.base64);
  if (validImages.length === 0) {
    throw new Error('Please capture or upload at least one image (front or back) first.');
  }

  const parts = [
    { text: buildPrompt(isCardholder) },
    ...validImages.map((img) => ({
      inlineData: {
        mimeType: img.mimeType || 'image/jpeg',
        data: img.base64,
      },
    })),
  ];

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
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
    });
  } catch (err) {
    throw new Error(`Network error calling Gemini API: ${err.message || err}`);
  }

  if (!res.ok) {
    let detail = '';
    try {
      const errJson = await res.json();
      detail = errJson?.error?.message || '';
    } catch {
      // ignore parse error
    }
    if (res.status === 400 || res.status === 403) {
      throw new Error(`Invalid Gemini API key or permission error (${res.status}). ${detail}`);
    }
    if (res.status === 429) {
      throw new Error('Gemini Free Tier rate limit hit (429). Wait 15–30 seconds and tap Scan again.');
    }
    throw new Error(`Gemini API error (${res.status}): ${detail || res.statusText}`);
  }

  const payload = await res.json();
  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response. Try retaking a clearer photo.');
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    // Fallback strip markdown code fences if any
    const cleaned = rawText.replace(/^```json\s*|\s*```$/g, '').trim();
    parsed = JSON.parse(cleaned);
  }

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
