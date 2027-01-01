/**
 * Step-by-step Vue 2 / Vuetify auto-fillers for fc.bhata.gov.bd (all 9 wizard steps).
 */

import {
  BANK_DEFAULTS,
  CASH_USAGE_DEFAULTS,
  EDUCATION_OPTIONS,
  getDefaultMaritalStatus,
  mapEducationToStep7Range,
  MEMBER_DEFAULTS,
  PORTAL_TABS,
  PROFESSION_FALLBACK_OPTIONS,
  RELATION_OPTIONS,
  STEP5_ALLOWANCE_RULES,
  STEP7_EDUCATION_RANGE_PATTERNS,
  STEP7_PMT_DEFAULTS,
} from '../schema/portalMap.js';
import {
  findNumericOption,
  findOptionByPatterns,
  findPortalVm,
  getPortalEducationFieldKey,
  getPortalEducationOptions,
  getPortalProfessionOptions,
  matchesQuestion,
  setReactive,
  syncDomEvents,
} from './vueBridge.js';

function resolveDropdownOption(portalItems, selectedValue, fallbackCatalog = []) {
  if (!Array.isArray(portalItems) || portalItems.length === 0) return null;
  const raw = String(selectedValue ?? '').trim();
  if (!raw) return null;

  // 1. Direct ID match (when user selected from live portal options in our UI)
  const byId = portalItems.find((item) => item && item.id != null && String(item.id) === raw);
  if (byId) return byId;

  // 2. Match via fallback catalog entry (patterns + exact label)
  const cat = fallbackCatalog.find((entry) => entry.id === raw);
  if (cat) {
    const matched = findOptionByPatterns(
      portalItems,
      [cat.label, ...(cat.patterns || [])],
      cat.excludePatterns || []
    );
    if (matched) return matched;
  }

  // 3. Match directly by raw label text
  return findOptionByPatterns(portalItems, [raw]);
}

function isApplicantLocked(vm, field) {
  try {
    return typeof vm.isApplicantFieldLocked === 'function'
      ? Boolean(vm.isApplicantFieldLocked(field))
      : false;
  } catch {
    return false;
  }
}

function isMemberLocked(vm, memberObj, field) {
  try {
    return typeof vm.isMemberFieldLocked === 'function'
      ? Boolean(vm.isMemberFieldLocked(memberObj, field))
      : false;
  } catch {
    return false;
  }
}

function getStatValue(stats, sourcePath) {
  const key = sourcePath.replace(/^stats\./, '');
  return stats[key] ?? 0;
}

/**
 * Step 1 (activeTab === 0): Verification
 */
function fillStep1(vm, store) {
  const card = store.getCardholder();
  let count = 0;

  if (card.nameBn && !isApplicantLocked(vm, 'name_bn')) {
    setReactive(vm, vm.data, 'name_bn', card.nameBn);
    count++;
  }
  if (card.nameEn && !isApplicantLocked(vm, 'name_en')) {
    setReactive(vm, vm.data, 'name_en', card.nameEn);
    count++;
  }
  if (card.idNumber && !isApplicantLocked(vm, 'verification_number')) {
    setReactive(vm, vm.data, 'verification_number', card.idNumber);
    count++;
  }
  if (card.dobIso && !isApplicantLocked(vm, 'date_of_birth')) {
    setReactive(vm, vm.data, 'date_of_birth', card.dobIso);
    count++;
  }
  if (!isApplicantLocked(vm, 'gender_id') && Array.isArray(vm.genders)) {
    const female = findOptionByPatterns(vm.genders, MEMBER_DEFAULTS.genderFemalePatterns);
    if (female) {
      setReactive(vm, vm.data, 'gender_id', female.id);
      count++;
    }
  }

  syncDomEvents(vm, 0);
  return {
    type: count > 0 ? 'success' : 'info',
    text:
      count > 0
        ? `Step 1: Filled ${count} verification fields.`
        : 'Step 1: All fields are either locked or no cardholder data scanned yet.',
  };
}

/**
 * Step 2 (activeTab === 1): Personal Info
 * Mobile number is intentionally left blank for manual entry.
 */
function fillStep2(vm, store) {
  const card = store.getCardholder();
  const s = store.settings;
  let count = 0;

  if (card.fatherNameBn && !isApplicantLocked(vm, 'father_name_bn')) {
    setReactive(vm, vm.data, 'father_name_bn', card.fatherNameBn);
    count++;
  }
  if (card.fatherNameEn && !isApplicantLocked(vm, 'father_name_en')) {
    setReactive(vm, vm.data, 'father_name_en', card.fatherNameEn);
    count++;
  }
  if (card.motherNameBn && !isApplicantLocked(vm, 'mother_name_bn')) {
    setReactive(vm, vm.data, 'mother_name_bn', card.motherNameBn);
    count++;
  }
  if (card.motherNameEn && !isApplicantLocked(vm, 'mother_name_en')) {
    setReactive(vm, vm.data, 'mother_name_en', card.motherNameEn);
    count++;
  }

  if (Array.isArray(vm.marital_status)) {
    const married = findOptionByPatterns(
      vm.marital_status,
      [s.defaultMaritalStatus, ...MEMBER_DEFAULTS.maritalMarriedPatterns],
      ['unmarried', 'অবিবাহিত']
    );
    if (married) {
      setReactive(vm, vm.data, 'marital_status', married.id);
      count++;
    }
  }

  if (Array.isArray(vm.religion)) {
    const islam = findOptionByPatterns(vm.religion, [
      s.defaultReligion,
      ...MEMBER_DEFAULTS.religionPatterns,
    ]);
    if (islam) {
      setReactive(vm, vm.data, 'religion', islam.id);
      count++;
    }
  }

  syncDomEvents(vm, 1);
  return {
    type: 'success',
    text: `Step 2: Filled ${count} personal fields (Mobile left blank for manual entry).`,
  };
}

/**
 * Step 4 (activeTab === 2): Contact Info
 * Present: Post Code = 1400, Address = empty.
 * Permanent: Post Code & Address from Cardholder NID back (trimmed before ডাকঘর).
 */
function fillStep4(vm, store) {
  const card = store.getCardholder();
  const s = store.settings;
  let count = 0;

  if (s.presentPostCode) {
    setReactive(vm, vm.data, 'post_code', s.presentPostCode);
    count++;
  }
  // Keep present address explicitly empty per user preference
  setReactive(vm, vm.data, 'address', s.presentAddress || '');

  if (card.postCode) {
    setReactive(vm, vm.data, 'permanent_post_code', card.postCode);
    count++;
  }
  if (card.permanentAddress) {
    setReactive(vm, vm.data, 'permanent_address', card.permanentAddress);
    count++;
  }

  syncDomEvents(vm, 2);
  return {
    type: 'success',
    text: `Step 4: Filled Present Post Code (${s.presentPostCode}) & Permanent Address from NID.`,
  };
}

/**
 * Step 5 (activeTab === 3): Family Card Details (application_allowance_values)
 */
function fillStep5(vm, store) {
  const fields = vm.programDetails?.additional_field || [];
  const values = vm.data.application_allowance_values || [];
  const stats = store.getStats();
  let count = 0;

  fields.forEach((field, idx) => {
    const slot = values[idx];
    if (!slot) return;

    const rule = STEP5_ALLOWANCE_RULES.find((r) => matchesQuestion(field, r));
    if (!rule) return;

    if (field.type === 'dropdown') {
      const options = field.additional_field_value || [];
      let matched = null;
      if (rule.source) {
        matched = findNumericOption(options, getStatValue(stats, rule.source));
      } else if (rule.fixedValue !== undefined) {
        matched = findNumericOption(options, Number(rule.fixedValue));
      } else if (rule.optionPatterns) {
        matched = findOptionByPatterns(options, rule.optionPatterns);
      }

      if (matched) {
        setReactive(vm, slot, 'allowance_program_additional_field_values_id', matched.id);
        count++;
      }
    } else if (field.type === 'text' || field.type === 'number') {
      const val = rule.source
        ? String(getStatValue(stats, rule.source))
        : rule.fixedValue ?? '';
      setReactive(vm, slot, 'value', val);
      count++;
    }
  });

  syncDomEvents(vm, 3);
  return {
    type: count > 0 ? 'success' : 'error',
    text:
      count > 0
        ? `Step 5: Filled ${count} family detail fields (M: ${stats.maleCount}, F: ${stats.femaleCount}, Hijra/Abroad: 0).`
        : 'Step 5: No additional_field questions matched on this page.',
  };
}

/**
 * Step 6 (activeTab === 4): Bank / MFS Info
 */
function fillStep6(vm, store) {
  const s = store.settings;
  let count = 0;

  if (Array.isArray(vm.mobile_ownership)) {
    const selfOpt = findOptionByPatterns(vm.mobile_ownership, BANK_DEFAULTS.ownerSelfPatterns);
    if (selfOpt) {
      setReactive(vm, vm.data, 'account_owner', selfOpt.id);
      count++;
    }
  }

  if (Array.isArray(vm.branches)) {
    const branchOpt = findOptionByPatterns(vm.branches, [
      s.bankBranch,
      s.bankBranchBn,
      'narayanganj',
      'নারায়ণগঞ্জ',
    ]);
    if (branchOpt) {
      setReactive(vm, vm.data, 'branch_name', branchOpt.id);
      count++;
    }
  }

  syncDomEvents(vm, 4);
  return {
    type: count > 0 ? 'success' : 'info',
    text:
      count > 0
        ? `Step 6: Set Ownership = Self & Branch = ${s.bankBranch}.`
        : 'Step 6: Bank dropdown options not loaded yet.',
  };
}

/**
 * Step 7 (activeTab === 5): Other Information of Eligibility (PMTVariables)
 */
function fillStep7(vm, store) {
  const vars = vm.PMTVariables || [];
  const pmtValues = vm.data.application_pmt || [];
  const stats = store.getStats();
  const cardholder = store.getCardholder();
  const spouse = store.members.find((m, idx) => idx > 0 && m.relation === 'husband') || null;
  const educationList = getPortalEducationOptions(vm);

  const resolveEduLabelForRange = (member) => {
    if (!member || !member.education) return null;
    // If stored as a live portal ID, resolve to its label first so range mapping works
    const liveItem = educationList.find(
      (item) => item && item.id != null && String(item.id) === String(member.education)
    );
    const labelOrId = liveItem ? liveItem.name_en || liveItem.name_bn || member.education : member.education;
    return mapEducationToStep7Range(labelOrId);
  };

  const cardholderEduRange = resolveEduLabelForRange(cardholder);
  const spouseEduRange = resolveEduLabelForRange(spouse);
  let count = 0;

  vars.forEach((variable, idx) => {
    const slot = pmtValues[idx];
    if (!slot) return;
    if (typeof vm.isHouseholdHeadAgePmtLocked === 'function' && vm.isHouseholdHeadAgePmtLocked(variable)) {
      return;
    }

    const rule = STEP7_PMT_DEFAULTS.find((r) => matchesQuestion(variable, r));
    if (!rule) return;

    const children = Array.isArray(variable.children) ? variable.children : [];

    // Case A: Yes/No PMT variable with no children array (Yes = variable.id, No = 0)
    if (children.length === 0) {
      const wantsYes = (rule.optionPatterns || []).some((p) => p.toLowerCase() === 'yes' || p === 'হ্যাঁ');
      const val = wantsYes ? variable.id : 0;
      setReactive(vm, slot, 'sub_variables', val);
      count++;
      return;
    }

    // Case B: Multi-select checkboxes (field_type == 2)
    if (Number(variable.field_type) === 2 || rule.type === 'multi') {
      const selectedIds = [];
      for (const group of rule.optionGroups || []) {
        const match = findOptionByPatterns(children, group);
        if (match && !selectedIds.includes(match.id)) {
          selectedIds.push(match.id);
        }
      }
      if (selectedIds.length > 0) {
        setReactive(vm, slot, 'sub_variables', selectedIds);
        count++;
      }
      return;
    }

    // Case C: Single-select dropdown (field_type == 1)
    let matched = null;
    if (rule.source === 'education.cardholderRange') {
      if (cardholderEduRange && STEP7_EDUCATION_RANGE_PATTERNS[cardholderEduRange]) {
        matched = findOptionByPatterns(children, STEP7_EDUCATION_RANGE_PATTERNS[cardholderEduRange]);
      }
    } else if (rule.source === 'education.spouseRange') {
      if (spouseEduRange && STEP7_EDUCATION_RANGE_PATTERNS[spouseEduRange]) {
        matched = findOptionByPatterns(children, STEP7_EDUCATION_RANGE_PATTERNS[spouseEduRange]);
      }
    } else if (rule.source) {
      matched = findNumericOption(children, getStatValue(stats, rule.source));
    } else if (rule.optionPatterns) {
      matched = findOptionByPatterns(children, rule.optionPatterns, rule.excludeOptionPatterns || []);
    }

    if (matched) {
      setReactive(vm, slot, 'sub_variables', matched.id);
      if (typeof vm.onChangeHouse === 'function') {
        try {
          vm.onChangeHouse(matched.id, variable);
        } catch {
          // ignore if optional handler throws
        }
      }
      count++;
    }
  });

  syncDomEvents(vm, 5);
  return {
    type: count > 0 ? 'success' : 'error',
    text:
      count > 0
        ? `Step 7: Filled ${count} eligibility fields (Size: ${stats.totalCount}, Children: ${stats.childrenCount}${
            cardholderEduRange || spouseEduRange ? ', Education ranges auto-filled' : ''
          }).`
        : 'Step 7: PMTVariables not loaded on this step.',
  };
}

/**
 * Step 8 (activeTab === 6): Family Members (Member 1 Self + Members 2+)
 * Fills education, profession, student radio, and default/overridden marital status for every member.
 */
function fillStep8(vm, store) {
  const scanned = store.members;
  if (!Array.isArray(vm.familyMembers)) {
    return { type: 'error', text: 'Step 8: familyMembers list not found on page.' };
  }

  // Ensure portal has enough member rows
  if (vm.familyMembers.length < scanned.length) {
    if (typeof vm.syncFamilyMembersToCount === 'function') {
      vm.syncFamilyMembersToCount(scanned.length);
    } else if (typeof vm.createEmptyFamilyMember === 'function') {
      while (vm.familyMembers.length < scanned.length) {
        vm.familyMembers.push(vm.createEmptyFamilyMember());
      }
    }
  }

  const literacyOpt = findOptionByPatterns(
    vm.family_member_literacy || [],
    MEMBER_DEFAULTS.literacyPatterns
  );
  const healthOpt = findOptionByPatterns(
    vm.family_member_health_conditions || [],
    MEMBER_DEFAULTS.healthPatterns
  );
  const educationList = getPortalEducationOptions(vm);
  const professionList = getPortalProfessionOptions(vm);
  const homemakerOpt = findOptionByPatterns(
    professionList,
    MEMBER_DEFAULTS.selfLivelihoodPatterns
  );
  const religionOpt = findOptionByPatterns(vm.religion || [], [
    store.settings.defaultReligion,
    ...MEMBER_DEFAULTS.religionPatterns,
  ]);
  const maritalList = Array.isArray(vm.marital_status) ? vm.marital_status : [];
  const marriedOpt = findOptionByPatterns(
    maritalList,
    MEMBER_DEFAULTS.maritalMarriedPatterns,
    MEMBER_DEFAULTS.maritalUnmarriedPatterns
  );
  const unmarriedOpt = findOptionByPatterns(
    maritalList,
    MEMBER_DEFAULTS.maritalUnmarriedPatterns
  );
  const maleGenderOpt = findOptionByPatterns(
    vm.family_member_genders?.length ? vm.family_member_genders : vm.genders || [],
    MEMBER_DEFAULTS.genderMalePatterns
  );
  const femaleGenderOpt = findOptionByPatterns(
    vm.family_member_genders?.length ? vm.family_member_genders : vm.genders || [],
    MEMBER_DEFAULTS.genderFemalePatterns
  );

  let membersFilled = 0;

  vm.familyMembers.forEach((row, idx) => {
    const src = scanned[idx];
    const isSelf = idx === 0 || Boolean(row.is_self);

    const setIfUnlocked = (field, val) => {
      if (val === undefined || val === null || val === '') return;
      if (isMemberLocked(vm, row, field)) return;
      setReactive(vm, row, field, val);
    };

    // Common defaults for all members
    if (literacyOpt) setIfUnlocked('literacy_id', literacyOpt.id);
    if (healthOpt) setIfUnlocked('health_condition_id', healthOpt.id);
    setIfUnlocked('is_gov_job_holder', MEMBER_DEFAULTS.RADIO_NO);
    setIfUnlocked('is_member_disabled', MEMBER_DEFAULTS.RADIO_NO);
    setIfUnlocked('is_ssnp_covered', MEMBER_DEFAULTS.RADIO_NO);
    setIfUnlocked('is_dss_training_or_financial_benefit', MEMBER_DEFAULTS.RADIO_NO);

    // Education Status (for every member: Cardholder + Relatives)
    if (src?.education && educationList.length > 0) {
      const eduOpt = resolveDropdownOption(educationList, src.education, EDUCATION_OPTIONS);
      if (eduOpt) {
        const eduKey = getPortalEducationFieldKey(row);
        setIfUnlocked(eduKey, eduOpt.id);
      }
    }

    // Profession / Livelihood (for every member; Cardholder falls back to Homemaker)
    const desiredProfession = src?.profession || (isSelf ? 'homemaker' : '');
    if (desiredProfession && professionList.length > 0) {
      const profOpt =
        resolveDropdownOption(professionList, desiredProfession, PROFESSION_FALLBACK_OPTIONS) ||
        (isSelf ? homemakerOpt : null);
      if (profOpt) {
        setIfUnlocked('livelihood_profession_id', profOpt.id);
      }
    } else if (isSelf && homemakerOpt) {
      setIfUnlocked('livelihood_profession_id', homemakerOpt.id);
    }

    // Currently Student radio (for every member)
    const studentVal =
      src?.isStudent === 'yes' ? MEMBER_DEFAULTS.RADIO_YES : MEMBER_DEFAULTS.RADIO_NO;
    setIfUnlocked('is_currently_student', studentVal);

    // Marital Status (default Married for Self/Husband/Father/Mother/In-laws; Unmarried for Son/Daughter/others)
    const desiredMarital =
      src?.maritalStatus || getDefaultMaritalStatus(isSelf ? 'self' : src?.relation || '');
    const maritalOpt = desiredMarital === 'married' ? marriedOpt : unmarriedOpt;
    if (maritalOpt) {
      const maritalKey = 'maritial_status_id' in row ? 'maritial_status_id' : 'marital_status_id';
      setIfUnlocked(maritalKey, maritalOpt.id);
    }

    if (isSelf) {
      membersFilled++;
      return;
    }

    // Members 2+: fill scanned document info
    if (src) {
      setIfUnlocked('name_bn', src.nameBn);
      setIfUnlocked('name_en', src.nameEn);
      setIfUnlocked('father_name_bn', src.fatherNameBn);
      setIfUnlocked('mother_name_bn', src.motherNameBn);

      const gOpt = src.gender === 'Female' ? femaleGenderOpt : maleGenderOpt;
      if (gOpt) setIfUnlocked('gender_id', gOpt.id);
      if (religionOpt) setIfUnlocked('religion_id', religionOpt.id);

      // Fill Relationship dropdown using verified portal API: vm.familyMemberRelationshipOptions(idx) -> row.relationship_id
      if (src.relation) {
        const relOptions =
          typeof vm.familyMemberRelationshipOptions === 'function'
            ? vm.familyMemberRelationshipOptions(idx) || []
            : vm.relations_with_bef || [];
        if (relOptions.length > 0) {
          const relRule = RELATION_OPTIONS.find((r) => r.id === src.relation);
          const relOpt = relRule
            ? findOptionByPatterns(relOptions, relRule.patterns, relRule.excludePatterns || [])
            : findOptionByPatterns(relOptions, [src.relation]);
          if (relOpt) {
            setIfUnlocked('relationship_id', relOpt.id);
          }
        }
      }

      if (src.dobIso) {
        setIfUnlocked('dob', src.dobIso);
        if (typeof vm.onFamilyMemberDobChange === 'function') {
          try {
            vm.onFamilyMemberDobChange(idx);
          } catch {
            // ignore
          }
        }
      }

      if (src.docType === 'BRN') {
        setIfUnlocked('verification_type', MEMBER_DEFAULTS.DOC_TYPE_BRN);
        setIfUnlocked('brn_id', src.idNumber);
      } else {
        setIfUnlocked('verification_type', MEMBER_DEFAULTS.DOC_TYPE_NID);
        setIfUnlocked('nid', src.idNumber);
      }
    }

    membersFilled++;
  });

  syncDomEvents(vm, 6);
  return {
    type: 'success',
    text: `Step 8: Filled ${membersFilled} member card(s) (education, profession, student & marital status included).`,
  };
}

/**
 * Step 9 (activeTab === 10): Cash Usage
 */
function fillStep9(vm, store) {
  const rows = vm.cashUsageRows || [];
  if (rows.length === 0) {
    return { type: 'error', text: 'Step 9: Cash Usage rows not loaded on page.' };
  }

  const foodAmount = Number(store.settings.cashUsageFoodAmount) || 2500;
  let foodMatched = false;

  rows.forEach((row, idx) => {
    const isFood = Boolean(findOptionByPatterns([row], CASH_USAGE_DEFAULTS.foodPatterns));
    if (isFood || (!foodMatched && idx === 0 && rows.length > 1)) {
      setReactive(vm, row, 'amount', isFood ? foodAmount : 0);
      if (isFood) foodMatched = true;
    } else {
      setReactive(vm, row, 'amount', 0);
    }
  });

  // Fallback if food label wasn't matched by pattern: assign first row
  if (!foodMatched && rows[0]) {
    setReactive(vm, rows[0], 'amount', foodAmount);
  }

  if (typeof vm.markDraftModuleDirty === 'function') {
    vm.markDraftModuleDirty('cash_usage');
  }

  syncDomEvents(vm, 10);
  return {
    type: 'success',
    text: `Step 9: Set Food & family subsistence = BDT ${foodAmount}, others = 0.`,
  };
}

/**
 * Main dispatcher called by the Floating Overlay UI.
 */
export function fillPortalTab(requestedTab, store) {
  const vm = findPortalVm();
  if (!vm) {
    return {
      type: 'error',
      text: 'Family Card form not detected on this page. Open a Family Card application step first.',
    };
  }

  const tab = requestedTab !== null && requestedTab !== undefined ? Number(requestedTab) : Number(vm.activeTab);
  const info = PORTAL_TABS[tab];

  if (!info) {
    return { type: 'info', text: `No auto-fill handler configured for tab ${tab}.` };
  }
  if (!info.autoFillable) {
    return { type: 'info', text: 'Step 3 (Photos & Signature) is manual — nothing to auto-fill.' };
  }

  switch (tab) {
    case 0:
      return fillStep1(vm, store);
    case 1:
      return fillStep2(vm, store);
    case 2:
      return fillStep4(vm, store);
    case 3:
      return fillStep5(vm, store);
    case 4:
      return fillStep6(vm, store);
    case 5:
      return fillStep7(vm, store);
    case 6:
      return fillStep8(vm, store);
    case 10:
      return fillStep9(vm, store);
    default:
      return { type: 'info', text: `Step ${info.step} is not auto-fillable.` };
  }
}
