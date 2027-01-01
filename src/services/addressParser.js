/**
 * Deterministic utilities for Bangladeshi NID/BRN text normalization,
 * date/age calculation, and Permanent Address trimming before "ডাকঘর".
 */

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

export function toEnglishDigits(str) {
  if (str == null) return '';
  return String(str).replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

export function cleanIdDigits(str) {
  return toEnglishDigits(str).replace(/[^0-9]/g, '');
}

/**
 * Normalize various date formats (DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD, "28 Dec 1992")
 * into { ddmmyyyy: "28/12/1992", yyyymmdd: "1992-12-28" }.
 */
const MONTH_MAP = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

export function normalizeDob(raw) {
  if (!raw) return { ddmmyyyy: '', yyyymmdd: '' };
  const s = toEnglishDigits(String(raw)).trim();

  let day, month, year;

  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    year = Number(m[1]);
    month = Number(m[2]);
    day = Number(m[3]);
  }

  // DD/MM/YYYY or DD-MM-YYYY
  if (!year) {
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (m) {
      day = Number(m[1]);
      month = Number(m[2]);
      year = Number(m[3]);
    }
  }

  // "28 Dec 1992" or "28 December, 1992"
  if (!year) {
    m = s.match(/^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})$/);
    if (m && MONTH_MAP[m[2].toLowerCase()]) {
      day = Number(m[1]);
      month = MONTH_MAP[m[2].toLowerCase()];
      year = Number(m[3]);
    }
  }

  if (!year || month < 1 || month > 12 || day < 1 || day > 31) {
    return { ddmmyyyy: s, yyyymmdd: '' };
  }

  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  return {
    ddmmyyyy: `${dd}/${mm}/${year}`,
    yyyymmdd: `${year}-${mm}-${dd}`,
  };
}

export function calculateAge(dobStr, referenceDate = new Date()) {
  const { yyyymmdd } = normalizeDob(dobStr);
  if (!yyyymmdd) return null;
  const [y, m, d] = yyyymmdd.split('-').map(Number);
  let age = referenceDate.getFullYear() - y;
  const monthDiff = referenceDate.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getDate() < d)) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

/**
 * Extract 4-digit Bangladeshi post code from an NID back address string.
 */
export function extractPostCode(rawAddress) {
  if (!rawAddress) return '';
  const en = toEnglishDigits(rawAddress);
  // Prefer 4 digits right after hyphen or ডাকঘর/Post Office, e.g. "চাষাঢ়া - ১৪০০" or "নারায়ণগঞ্জ-1400"
  const afterDash = en.match(/[-–—]\s*(\d{4})\b/);
  if (afterDash) return afterDash[1];
  const anyFour = en.match(/\b([1-9]\d{3})\b/);
  return anyFour ? anyFour[1] : '';
}

/**
 * Clean Bangladeshi NID Permanent Address:
 * 1. Trim everything starting from "ডাকঘর" / "পোঃ" / "Post Office" / "P.O." onward.
 * 2. Strip redundant field label prefixes ("ঠিকানা:", "বাসা/হোল্ডিং:", "গ্রাম/রাস্তা:", "গ্রাম:", etc.).
 * 3. Tidy punctuation & whitespace.
 */
export function cleanPermanentAddress(rawAddress) {
  if (!rawAddress) return '';
  let text = String(rawAddress).replace(/\r?\n+/g, ', ').trim();

  // 1. Cut off at ডাকঘর / পোস্ট / পোঃ / Post Office / P.O.
  const cutPatterns = [
    /[,،;|\s]*(?:ডাকঘর|পোস্ট\s*অফিস|পোস্ট|পোঃ|পো:|post\s*office|p\.?\s*o\.?)[\s:ঃ\-–—].*$/i,
    /[,،;|\s]*(?:ডাকঘর|post\s*office)\b.*$/i,
  ];
  for (const re of cutPatterns) {
    text = text.replace(re, '');
  }

  // 2. Strip redundant Bengali/English label prefixes
  const labelPatterns = [
    /(?:^|[,،]\s*)(?:স্থায়ী\s*)?ঠিকানা\s*[:ঃ\-]?\s*/gi,
    /(?:^|[,،]\s*)বাসা\s*\/\s*হোল্ডিং\s*(?:নং)?\s*[:ঃ\-]?\s*/gi,
    /(?:^|[,،]\s*)হোল্ডিং\s*(?:নং)?\s*[:ঃ\-]?\s*/gi,
    /(?:^|[,،]\s*)বাসা\s*(?:নং)?\s*[:ঃ\-]?\s*/gi,
    /(?:^|[,،]\s*)গ্রাম\s*\/\s*রাস্তা\s*[:ঃ\-]?\s*/gi,
    /(?:^|[,،]\s*)গ্রাম\s*[:ঃ\-]?\s*/gi,
    /(?:^|[,،]\s*)রাস্তা\s*[:ঃ\-]?\s*/gi,
    /(?:^|[,،]\s*)মহল্লা\s*[:ঃ\-]?\s*/gi,
    /(?:^|[,،]\s*)(?:house\s*\/\s*holding|holding\s*no\.?|village\s*\/\s*road|village|vill\.?|road)\s*[:\-]?\s*/gi,
  ];
  for (const re of labelPatterns) {
    text = text.replace(re, (match) => (match.startsWith(',') || match.startsWith('،') ? ', ' : ''));
  }

  // 3. Clean up duplicate commas, leading/trailing punctuation, extra spaces
  text = text
    .replace(/،/g, ',')
    .replace(/\s*,\s*/g, ', ')
    .replace(/(,\s*){2,}/g, ', ')
    .replace(/^[\s,:\-–—]+|[\s,:\-–—]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return text;
}
