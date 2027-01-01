/**
 * Verified schema & bilingual (EN + BN) mapping for fc.bhata.gov.bd
 * Extracted from the portal's Vue 2 + Vuetify 2 + VeeValidate bundle.
 */

export const STORAGE_KEYS = {
  SETTINGS: 'fc_autofill_settings_v1',
  SESSION: 'fc_autofill_session_v1',
  ACTIVE: 'fc_autofill_active_v1',
  DRAFT: 'fc_autofill_draft_v1',
};

export const DEFAULT_SETTINGS = {
  geminiApiKey: '',
  presentPostCode: '1400',
  presentAddress: '', // Intentionally empty by user preference
  bankBranch: 'Narayanganj Branch',
  bankBranchBn: 'নারায়ণগঞ্জ শাখা',
  defaultReligion: 'Islam',
  defaultMaritalStatus: 'Married',
  cashUsageFoodAmount: 2500,
};

/**
 * Verified Free-Tier multimodal models (from ai.google.dev/gemini-api/docs/models, pricing, thinking).
 * Ordered fastest document-parsing model first, with exact supported thinkingLevel per model.
 */
export const GEMINI_FALLBACK_CONFIGS = [
  { id: 'gemini-3.5-flash-lite', thinkingLevel: 'MINIMAL' },
  { id: 'gemini-helium', thinkingLevel: 'MINIMAL' },
  { id: 'gemini-3.8-flash', thinkingLevel: 'LOW' },
];

export const GEMINI_FALLBACK_MODELS = GEMINI_FALLBACK_CONFIGS.map((m) => m.id);

export const GEMINI_MODELS = GEMINI_FALLBACK_MODELS.map((id) => ({ id, label: id }));

export const MAX_TOTAL_MEMBERS = 9; // Cardholder (1) + up to 8 other members

/**
 * Family member relation options for "New Family" dropdown & Step 8 auto-fill.
 * Bilingual (EN + BN) patterns with exclusions so "Son" never matches "Son-in-law", etc.
 */
export const RELATION_OPTIONS = [
  { id: 'husband', label: 'Husband (স্বামী)', patterns: ['husband', 'স্বামী'] },
  {
    id: 'son',
    label: 'Son (পুত্র/ছেলে)',
    patterns: ['son', 'পুত্র', 'ছেলে'],
    excludePatterns: ['son-in-law', 'son in law', 'grandson', 'grand son', 'জামাতা', 'জামাই', 'নাতি', 'নাতী', 'পুত্রবধূ'],
  },
  {
    id: 'daughter',
    label: 'Daughter (কন্যা/মেয়ে)',
    patterns: ['daughter', 'কন্যা', 'মেয়ে', 'মেয়ে'],
    excludePatterns: ['daughter-in-law', 'daughter in law', 'granddaughter', 'grand daughter', 'পুত্রবধূ', 'বৌমা', 'নাতনি', 'নাতনী'],
  },
  {
    id: 'father',
    label: 'Father (পিতা)',
    patterns: ['father', 'পিতা', 'বাবা'],
    excludePatterns: ['father-in-law', 'father in law', 'শ্বশুর'],
  },
  {
    id: 'mother',
    label: 'Mother (মাতা)',
    patterns: ['mother', 'মাতা', 'মা'],
    excludePatterns: ['mother-in-law', 'mother in law', 'শাশুড়ি', 'শাশুড়ী', 'শাশুড়ী', 'জামাতা', 'জামাই'],
  },
  { id: 'father_in_law', label: 'Father-in-law (শ্বশুর)', patterns: ['father-in-law', 'father in law', 'শ্বশুর'] },
  { id: 'mother_in_law', label: 'Mother-in-law (শাশুড়ি)', patterns: ['mother-in-law', 'mother in law', 'শাশুড়ি', 'শাশুড়ী', 'শাশুড়ী'] },
  {
    id: 'brother',
    label: 'Brother (ভাই)',
    patterns: ['brother', 'ভাই'],
    excludePatterns: ['brother-in-law', 'brother in law', 'দুলাভাই', 'দেবর', 'ভাসুর', 'শ্যালক'],
  },
  {
    id: 'sister',
    label: 'Sister (বোন)',
    patterns: ['sister', 'বোন'],
    excludePatterns: ['sister-in-law', 'sister in law', 'ননদ', 'শ্যালিকা', 'ভাবী', 'ভাবি'],
  },
  { id: 'brother_in_law', label: 'Brother-in-law (দেবর/ভাসুর/শ্যালক)', patterns: ['brother-in-law', 'brother in law', 'দেবর', 'ভাসুর', 'শ্যালক', 'দুলাভাই'] },
  { id: 'sister_in_law', label: 'Sister-in-law (ননদ/জা/ভাবী)', patterns: ['sister-in-law', 'sister in law', 'ননদ', 'জা', 'শ্যালিকা', 'ভাবী', 'ভাবি'] },
  { id: 'son_in_law', label: 'Son-in-law (জামাতা)', patterns: ['son-in-law', 'son in law', 'জামাতা', 'জামাই'] },
  { id: 'daughter_in_law', label: 'Daughter-in-law (পুত্রবধূ)', patterns: ['daughter-in-law', 'daughter in law', 'পুত্রবধূ', 'বৌমা', 'ছেলের বউ'] },
  { id: 'grandson', label: 'Grandson (নাতি)', patterns: ['grandson', 'grand son', 'নাতি', 'নাতী'] },
  { id: 'granddaughter', label: 'Granddaughter (নাতনি)', patterns: ['granddaughter', 'grand daughter', 'নাতনি', 'নাতনী'] },
  { id: 'other', label: 'Other (অন্যান্য)', patterns: ['other', 'অন্যান্য'] },
];

/**
 * Relations that default to "Married" in Step 8; all other relations default to "Unmarried".
 */
export const MARRIED_RELATIONS = new Set([
  'self',
  'husband',
  'father',
  'mother',
  'father_in_law',
  'mother_in_law',
  'son_in_law',
  'daughter_in_law',
]);

export function getDefaultMaritalStatus(relation) {
  return MARRIED_RELATIONS.has(relation) ? 'married' : 'unmarried';
}

/**
 * Verified Step 8 "Education Status" options & their Step 7 PMT range mapping.
 */
export const EDUCATION_OPTIONS = [
  {
    id: 'illiterate',
    label: 'Illiterate/Did not attend any educational institution',
    patterns: ['illiterate', 'did not attend', 'নিরক্ষর', 'অশিক্ষিত', 'কোনো শিক্ষা প্রতিষ্ঠানে যায়নি'],
    step7Range: 'uneducated',
  },
  {
    id: 'pre_primary',
    label: 'Play / Nursery / KG / Pre-Primary',
    patterns: ['play', 'nursery', 'pre-primary', 'প্রাক-প্রাথমিক', 'নার্সারি', 'কেজি'],
    step7Range: 'uneducated',
  },
  {
    id: 'class_1',
    label: 'Class 1',
    patterns: ['class 1', '১ম শ্রেণি', 'প্রথম শ্রেণি'],
    excludePatterns: ['1-4', '1-5', '10', '11', '12', '13'],
    step7Range: 'class_1_5',
  },
  {
    id: 'class_1_4',
    label: 'Class 1-4',
    patterns: ['class 1-4', '1-4', '১ম-৪র্থ', '১-৪'],
    step7Range: 'class_1_5',
  },
  {
    id: 'class_5',
    label: 'class 5/PSC/Ebtedayi',
    patterns: ['class 5', 'psc', 'ebtedayi', '৫ম', 'পঞ্চম', 'পিএসসি', 'ইবতেদায়ী'],
    step7Range: 'class_1_5',
  },
  {
    id: 'class_6_7',
    label: 'class 6-7',
    patterns: ['class 6-7', '6-7', '৬ষ্ঠ-৭ম', '৬-৭'],
    step7Range: 'class_6_12',
  },
  {
    id: 'class_8',
    label: '8th Class/JSC/JDC',
    patterns: ['8th class', 'jsc', 'jdc', '৮ম', 'অষ্টম', 'জেএসসি', 'জেডিসি'],
    step7Range: 'class_6_12',
  },
  {
    id: 'class_9',
    label: 'class 9',
    patterns: ['class 9', '৯ম', 'নবম'],
    step7Range: 'class_6_12',
  },
  {
    id: 'ssc',
    label: 'SSC/Dakhil/O-Level',
    patterns: ['ssc', 'dakhil', 'o-level', 'এসএসসি', 'দাখিল'],
    step7Range: 'class_6_12',
  },
  {
    id: 'hsc',
    label: 'HSC/Alim/A-Level',
    patterns: ['hsc', 'alim', 'a-level', 'এইচএসসি', 'আলিম'],
    step7Range: 'class_6_12',
  },
  {
    id: 'graduate',
    label: 'Graduate',
    patterns: ['graduate', 'স্নাতক', 'ডিগ্রি', 'অনার্স'],
    excludePatterns: ['post graduate', 'postgraduate', 'স্নাতকোত্তর'],
    step7Range: 'above_13',
  },
  {
    id: 'post_graduate',
    label: 'Post Graduate',
    patterns: ['post graduate', 'postgraduate', 'স্নাতকোত্তর', 'মাস্টার্স'],
    step7Range: 'above_13',
  },
  {
    id: 'phd',
    label: 'PHD',
    patterns: ['phd', 'ph.d', 'পিএইচডি'],
    step7Range: 'above_13',
  },
  {
    id: 'mbbs_bds',
    label: 'MBBS/BDS',
    patterns: ['mbbs', 'bds', 'এমবিবিএস', 'বিডিএস'],
    step7Range: 'above_13',
  },
  {
    id: 'nursing_midwife',
    label: 'Nursing/Midwife',
    patterns: ['nursing', 'midwife', 'নার্সিং', 'মিডওয়াইফ'],
    step7Range: 'above_13',
  },
];

/**
 * Step 7 PMT Education Range patterns (verified from portal screenshot).
 */
export const STEP7_EDUCATION_RANGE_PATTERNS = {
  uneducated: ['uneducated', 'অশিক্ষিত', 'নিরক্ষর', 'শিক্ষা নেই'],
  class_1_5: ['between class 1-5', 'class 1-5', '১-৫', '১ম-৫ম'],
  class_6_12: ['between class 6-12', 'class 6-12', '৬-১২', '৬ষ্ঠ-১২শ'],
  above_13: ['above class 13', 'class 13', '১৩', 'স্নাতক', 'উচ্চতর'],
};

/**
 * Map a member's education value (either an EDUCATION_OPTIONS id or a live portal label)
 * into one of Step 7's 4 range keys: 'uneducated' | 'class_1_5' | 'class_6_12' | 'above_13' | null.
 */
export function mapEducationToStep7Range(educationVal) {
  const raw = String(educationVal || '').trim();
  if (!raw) return null;

  const byId = EDUCATION_OPTIONS.find((opt) => opt.id === raw);
  if (byId) return byId.step7Range;

  const lower = raw.toLowerCase();
  for (const opt of EDUCATION_OPTIONS) {
    const excluded = (opt.excludePatterns || []).some((ex) => lower.includes(ex.toLowerCase()));
    if (excluded) continue;
    if (
      lower === opt.label.toLowerCase() ||
      opt.patterns.some((p) => lower.includes(p.toLowerCase()))
    ) {
      return opt.step7Range;
    }
  }

  // Fallback heuristics for any extra portal options (e.g. Diploma, Engineering, Masters)
  if (/diploma|b\.?sc|b\.?a|b\.?com|bba|mba|master|honours|honors|engineering|degree|ডিপ্লোমা|ইঞ্জিনিয়ারিং/.test(lower)) {
    return 'above_13';
  }
  if (/class\s*(6|7|8|9|10|11|12)|secondary|higher|মাধ্যমিক|উচ্চ মাধ্যমিক/.test(lower)) {
    return 'class_6_12';
  }
  if (/class\s*(1|2|3|4|5)|primary|প্রাথমিক/.test(lower)) {
    return 'class_1_5';
  }
  if (/illiterate|uneducated|none|no education|নিরক্ষর|অশিক্ষিত/.test(lower)) {
    return 'uneducated';
  }
  return null;
}

/**
 * Fallback Profession / Livelihood options used when portal's live `vm.family_member_livelihood`
 * list is not yet loaded. Live portal options always take priority when available.
 */
export const PROFESSION_FALLBACK_OPTIONS = [
  { id: 'homemaker', label: 'Homemaker (গৃহিণী)', patterns: ['homemaker', 'housewife', 'গৃহিণী'] },
  { id: 'business', label: 'Business (ব্যবসা)', patterns: ['business', 'ব্যবসা', 'দোকান'] },
  { id: 'private_job', label: 'Private Job (বেসরকারি চাকরি)', patterns: ['private', 'বেসরকারি চাকরি', 'চাকরি'] },
  { id: 'day_laborer', label: 'Day Laborer (দিনমজুর)', patterns: ['day laborer', 'day labourer', 'দিনমজুর', 'শ্রমিক'] },
  { id: 'garments', label: 'Garments / Factory Worker (গার্মেন্টস)', patterns: ['garment', 'factory', 'গার্মেন্টস', 'কারখানা'] },
  { id: 'driver', label: 'Driver / Transport (চালক)', patterns: ['driver', 'transport', 'চালক', 'রিকশা', 'ভ্যান'] },
  { id: 'agriculture', label: 'Agriculture / Farmer (কৃষি)', patterns: ['agriculture', 'farmer', 'কৃষি', 'কৃষক'] },
  { id: 'student', label: 'Student (ছাত্র/ছাত্রী)', patterns: ['student', 'ছাত্র', 'ছাত্রী', 'শিক্ষার্থী'] },
  { id: 'unemployed', label: 'Unemployed / None (বেকার/নেই)', patterns: ['unemployed', 'none', 'বেকার', 'কোনটিই নয়', 'নেই'] },
  { id: 'retired', label: 'Retired / Elderly (অবসরপ্রাপ্ত)', patterns: ['retired', 'অবসরপ্রাপ্ত'] },
  { id: 'other', label: 'Other (অন্যান্য)', patterns: ['other', 'অন্যান্য'] },
];

/**
 * Portal `activeTab` -> Step metadata (verified from data-family-card-tab)
 */
export const PORTAL_TABS = {
  0: { id: 'verification', step: 1, title: 'Verification', titleBn: 'যাচাইকরণ', autoFillable: true },
  1: { id: 'personal', step: 2, title: 'Personal Info', titleBn: 'ব্যক্তিগত তথ্য', autoFillable: true },
  9: { id: 'photos', step: 3, title: 'Photos & Signature', titleBn: 'ছবি ও সনাক্তকরণ', autoFillable: false },
  2: { id: 'contact', step: 4, title: 'Contact Info', titleBn: 'যোগাযোগের তথ্য', autoFillable: true },
  3: { id: 'family_details', step: 5, title: 'Family Details', titleBn: 'ফ্যামিলি কার্ড অনুযায়ী বিস্তারিত', autoFillable: true },
  4: { id: 'bank', step: 6, title: 'Bank / MFS Info', titleBn: 'ব্যাংক/এমএফএস তথ্য', autoFillable: true },
  5: { id: 'eligibility', step: 7, title: 'Eligibility (PMT)', titleBn: 'যোগ্যতার তথ্য', autoFillable: true },
  6: { id: 'members', step: 8, title: 'Family Members', titleBn: 'পরিবারের সদস্য', autoFillable: true },
  10: { id: 'cash_usage', step: 9, title: 'Cash Usage', titleBn: 'নগদ অর্থ ব্যবহার', autoFillable: true },
};

/**
 * Step 5 (activeTab === 3): application_allowance_values question matchers
 * Each matcher inspects question `name_en` / `name_bn` (case-insensitive substring match).
 */
export const STEP5_ALLOWANCE_RULES = [
  {
    key: 'male_count',
    questionPatterns: ['পুরুষ সদস্য', 'male member'],
    excludePatterns: ['বিদেশে', 'abroad'],
    source: 'stats.maleCount',
  },
  {
    key: 'female_count',
    questionPatterns: ['নারী সদস্য', 'মহিলা সদস্য', 'female member'],
    excludePatterns: ['বিদেশে', 'abroad'],
    source: 'stats.femaleCount',
  },
  {
    key: 'hijra_count',
    questionPatterns: ['হিজড়া সদস্য', 'hijra'],
    excludePatterns: ['বিদেশে', 'abroad'],
    fixedValue: '0',
    fixedBn: '০',
  },
  {
    key: 'dss_benefit',
    questionPatterns: ['সমাজসেবা অধিদপ্তর', 'department of social services', 'প্রশিক্ষণ বা আর্থিক'],
    optionPatterns: ['no', 'না'],
  },
  {
    key: 'mfs_account',
    questionPatterns: ['মোবাইল ব্যাংকিং', 'mobile banking', 'হিসাব নম্বর'],
    optionPatterns: ['কোন হিসাব খোলা নাই', 'কোনো হিসাব খোলা নাই', 'no account', 'not open'],
  },
  {
    key: 'abroad_male',
    questionPatterns: ['বিদেশে বসবাসরত পরিবারের পুরুষ', 'male member', 'abroad'],
    requirePatterns: ['বিদেশে', 'abroad'],
    requireSubPatterns: ['পুরুষ', 'male'],
    fixedValue: '0',
    fixedBn: '০',
  },
  {
    key: 'abroad_female',
    questionPatterns: ['বিদেশে বসবাসরত পরিবারের মহিলা', 'বিদেশে বসবাসরত পরিবারের নারী', 'female'],
    requirePatterns: ['বিদেশে', 'abroad'],
    requireSubPatterns: ['মহিলা', 'নারী', 'female'],
    fixedValue: '0',
    fixedBn: '০',
  },
  {
    key: 'abroad_hijra',
    questionPatterns: ['বিদেশে বসবাসরত পরিবারের হিজড়া', 'hijra'],
    requirePatterns: ['বিদেশে', 'abroad'],
    requireSubPatterns: ['হিজড়া', 'hijra'],
    fixedValue: '0',
    fixedBn: '০',
  },
];

/**
 * Step 7 (activeTab === 5): PMTVariables default rules
 * `type: 'single'` selects one child option (or Yes/No if children.length === 0).
 * `type: 'multi'` selects multiple child checkboxes (field_type === 2).
 * `source` pulls dynamic integer count from scanned family stats.
 */
export const STEP7_PMT_DEFAULTS = [
  {
    key: 'ethnic_minority',
    questionPatterns: ['ethnic minority', 'ক্ষুদ্র নৃ-গোষ্ঠী', 'ক্ষুদ্র নৃগোষ্ঠী'],
    type: 'single',
    optionPatterns: ['no', 'না'],
  },
  {
    key: 'household_location',
    questionPatterns: ['household location', 'খানার অবস্থান'],
    type: 'single',
    optionPatterns: ['city corporation', 'সিটি কর্পোরেশন'],
  },
  {
    key: 'household_size',
    questionPatterns: ['households size', 'household size', 'খানার সদস্য সংখ্যা'],
    type: 'single',
    source: 'stats.totalCount',
  },
  {
    key: 'children_count',
    questionPatterns: ['number of children', 'শিশুর সংখ্যা'],
    type: 'single',
    source: 'stats.childrenCount',
  },
  {
    key: 'household_head_education',
    questionPatterns: [
      "houehold head's education",
      "household head's education",
      "head's education",
      'খানা প্রধানের শিক্ষা',
      'খানাপ্রধানের শিক্ষা',
    ],
    excludePatterns: ['spouse', 'স্বামী', 'স্ত্রী'],
    type: 'single',
    source: 'education.cardholderRange',
  },
  {
    key: 'spouse_education',
    questionPatterns: [
      "spouse's education",
      'education of household head',
      'education of spouse',
      'spouse',
      'স্বামী/স্ত্রীর শিক্ষা',
      'স্বামীর শিক্ষা',
      'স্ত্রীর শিক্ষা',
    ],
    requirePatterns: ['education', 'শিক্ষা'],
    requireSubPatterns: ['spouse', 'স্বামী', 'স্ত্রী'],
    type: 'single',
    source: 'education.spouseRange',
  },
  {
    key: 'separate_kitchen',
    questionPatterns: ['separate kitchen', 'আলাদা রান্নাঘর'],
    type: 'single',
    optionPatterns: ['yes', 'হ্যাঁ'],
  },
  {
    key: 'separate_dining',
    questionPatterns: ['separate dining', 'আলাদা খাবার ঘর'],
    type: 'single',
    optionPatterns: ['yes', 'হ্যাঁ'],
  },
  {
    key: 'main_room_floor',
    questionPatterns: ['floor of your main room', 'প্রধান ঘরের মেঝে'],
    type: 'multi',
    optionGroups: [
      ['casting', 'cement/concrete', 'ঢালাই', 'পাকা'],
      ['tiles', 'mosaic', 'টাইলস', 'মোজাইক'],
    ],
  },
  {
    key: 'main_room_roof',
    questionPatterns: ['main room roof', 'প্রধান ঘরের ছাদ'],
    type: 'single',
    optionPatterns: ['brick/cement', 'bricks/cement', 'ইট/সিমেন্ট', 'পাকা'],
  },
  {
    key: 'main_room_wall',
    questionPatterns: ['main room wall', 'প্রধান ঘরের দেয়াল', 'প্রধান ঘরের দেয়াল'],
    type: 'single',
    optionPatterns: ['bricks/cement', 'brick/cement', 'ইট/সিমেন্ট', 'পাকা'],
  },
  {
    key: 'drinking_water',
    questionPatterns: ['drinking water', 'পানীয় জলের উৎস', 'খাবার পানির উৎস'],
    type: 'single',
    optionPatterns: ['well', 'কূপ', 'কুয়া'],
    excludeOptionPatterns: ['tubewell', 'নলকূপ'],
  },
  {
    key: 'cooking_fuel',
    questionPatterns: ['fuel source for cooking', 'রান্নার প্রধান জ্বালানি'],
    type: 'single',
    optionPatterns: ['supply gas', 'সাপ্লাই গ্যাস', 'লাইন গ্যাস'],
  },
  {
    key: 'lpg_kg',
    questionPatterns: ['lpg gas', 'এলপিজি'],
    type: 'single',
    optionPatterns: ['0 kg', '০ কেজি', '0kg'],
  },
  {
    key: 'latrine_type',
    questionPatterns: ['latrine type', 'পায়খানার ধরন', 'ল্যাট্রিনের ধরন'],
    type: 'single',
    optionPatterns: ['sanitary latrine', 'sanitary', 'স্যানিটারি'],
  },
  {
    key: 'electricity',
    questionPatterns: ['source of electricity', 'বিদ্যুতের প্রধান উৎস'],
    type: 'single',
    optionPatterns: ['national grid', 'জাতীয় গ্রিড'],
  },
  {
    key: 'remittance',
    questionPatterns: ['remittance from abroad', 'বিদেশ থেকে রেমিট্যান্স', 'প্রবাসী আয়'],
    type: 'single',
    optionPatterns: ['no', 'না'],
  },
  {
    key: 'other_occupation',
    questionPatterns: ["other members' occupation", 'অন্যান্য সদস্যদের পেশা'],
    type: 'single',
    optionPatterns: ['none', 'কোনটিই নয়', 'কোনোটিই নয়', 'নেই'],
  },
  {
    key: 'diesel_agriculture',
    questionPatterns: ['diesel use in agriculture', 'কৃষিতে ডিজেল'],
    type: 'single',
    optionPatterns: ['0 kg', '০ কেজি', '0kg'],
  },
  {
    key: 'durable_assets',
    questionPatterns: ['ownership of durable assets', 'স্থায়ী সম্পদের মালিকানা'],
    type: 'multi',
    optionGroups: [
      ['mobile', 'মোবাইল'],
      ['bed', 'খাট', 'চৌকি'],
      ['fan', 'ফ্যান', 'পাখা'],
      ['almirah', 'wardrobe', 'আলমারি'],
      ['refrigerator', 'microwave', 'ফ্রিজ', 'রেফ্রিজারেটর'],
    ],
  },
];

/**
 * Step 8 (activeTab === 6): Family Member field keys & default option matchers
 * Note: Portal uses `maritial_status_id` (typo in portal Vue model).
 */
export const MEMBER_DEFAULTS = {
  literacyPatterns: ['able to read and write', 'পড়তে ও লিখতে পারে'],
  healthPatterns: ['able-bodied', 'able bodied', 'সক্ষম', 'সুস্থ'],
  selfLivelihoodPatterns: ['homemaker', 'housewife', 'গৃহিণী'],
  religionPatterns: ['islam', 'ইসলাম'],
  maritalMarriedPatterns: ['married', 'বিবাহিত'],
  maritalUnmarriedPatterns: ['unmarried', 'single', 'অবিবাহিত'],
  genderFemalePatterns: ['female', 'নারী', 'মহিলা'],
  genderMalePatterns: ['male', 'পুরুষ'],
  // Radio numeric values verified from portal bundle: 1 = Yes, 0 = No
  RADIO_YES: 1,
  RADIO_NO: 0,
  // ID Card Type numeric values verified from portal bundle: 1 = NID, 2 = BRN
  DOC_TYPE_NID: 1,
  DOC_TYPE_BRN: 2,
};

/**
 * Step 6 (activeTab === 4): Bank defaults
 */
export const BANK_DEFAULTS = {
  ownerSelfPatterns: ['self', 'নিজ'],
};

/**
 * Step 9 (activeTab === 10): Cash Usage default row matcher
 */
export const CASH_USAGE_DEFAULTS = {
  foodPatterns: ['food and family subsistence', 'খাদ্য ও পারিবারিক ভরণপোষণ', 'খাদ্য'],
};
