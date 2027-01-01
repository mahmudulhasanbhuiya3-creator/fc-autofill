/**
 * Reactive family session & settings store backed by localStorage.
 * Index 0 is always the Female Cardholder (Member 1 / Self).
 * Indices 1+ are relatives (Member 2, 3, ...).
 */

import {
  DEFAULT_SETTINGS,
  getDefaultMaritalStatus,
  MAX_TOTAL_MEMBERS,
  STORAGE_KEYS,
} from '../schema/portalMap.js';
import { calculateAge, normalizeDob } from '../services/addressParser.js';

function createEmptyMember(isSelf = false) {
  const relation = isSelf ? 'self' : '';
  return {
    uid: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    isSelf,
    relation,
    docType: 'NID', // 'NID' | 'BRN'
    nameBn: '',
    nameEn: '',
    idNumber: '',
    dob: '', // DD/MM/YYYY
    dobIso: '', // YYYY-MM-DD
    gender: isSelf ? 'Female' : 'Male',
    fatherNameBn: '',
    fatherNameEn: '',
    motherNameBn: '',
    motherNameEn: '',
    permanentAddressRaw: '',
    permanentAddress: '',
    postCode: '',
    education: '',
    profession: isSelf ? 'homemaker' : '',
    isStudent: 'no', // 'yes' | 'no'
    maritalStatus: getDefaultMaritalStatus(relation), // 'married' | 'unmarried'
    scanned: false,
  };
}

function safeReadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota/private-mode storage errors
  }
}

class FamilyStore {
  constructor() {
    this.listeners = new Set();
    const savedSettings = safeReadStorage(STORAGE_KEYS.SETTINGS, {});
    // Drop legacy manual model key; OCR now uses automatic Free-Tier fallback chain
    if (savedSettings && 'geminiModel' in savedSettings) {
      delete savedSettings.geminiModel;
    }
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...savedSettings,
    };
    const savedSession = safeReadStorage(STORAGE_KEYS.SESSION, null);
    this.members =
      Array.isArray(savedSession?.members) && savedSession.members.length > 0
        ? savedSession.members.map((m, idx) => {
            const isSelf = idx === 0;
            const rel = isSelf ? 'self' : m.relation || '';
            return {
              ...createEmptyMember(isSelf),
              ...m,
              isSelf,
              relation: rel,
              gender: isSelf ? 'Female' : m.gender === 'Female' ? 'Female' : 'Male',
              maritalStatus: m.maritalStatus || getDefaultMaritalStatus(rel),
              isStudent: m.isStudent === 'yes' ? 'yes' : 'no',
            };
          })
        : [createEmptyMember(true)];

    // Ephemeral in-memory image thumbnails/base64 per member uid (not saved to localStorage)
    this.imageCache = new Map();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    safeWriteStorage(STORAGE_KEYS.SETTINGS, this.settings);
    safeWriteStorage(STORAGE_KEYS.SESSION, { members: this.members });
    for (const fn of this.listeners) {
      try {
        fn(this);
      } catch (err) {
        console.error('[FC-AutoFill] Store listener error:', err);
      }
    }
  }

  updateSettings(patch) {
    this.settings = { ...this.settings, ...patch };
    this.notify();
  }

  getCardholder() {
    return this.members[0];
  }

  setCardholderFromScan(scanned) {
    const card = this.members[0];
    Object.assign(card, scanned, {
      isSelf: true,
      gender: 'Female',
      scanned: true,
    });
    if (scanned.dob !== undefined) {
      const norm = normalizeDob(scanned.dob);
      card.dob = norm.ddmmyyyy;
      card.dobIso = norm.yyyymmdd;
    }
    this.notify();
    return card;
  }

  setOtherMembersFromBatch(scannedList, { append = false } = {}) {
    const created = (scannedList || []).map((item) => {
      const m = createEmptyMember(false);
      Object.assign(m, item, { isSelf: false, scanned: true });
      if (item.dob !== undefined) {
        const norm = normalizeDob(item.dob);
        m.dob = norm.ddmmyyyy;
        m.dobIso = norm.yyyymmdd;
      }
      return m;
    });
    if (append) {
      this.members.push(...created);
    } else {
      this.members = [this.members[0], ...created];
    }
    this.notify();
    return created;
  }

  addMember() {
    if (this.members.length >= MAX_TOTAL_MEMBERS) return null;
    const m = createEmptyMember(false);
    this.members.push(m);
    this.notify();
    return m;
  }

  /**
   * Replace the entire family session from a submitted New Family batch.
   * Index 0 is always Cardholder (Female); indices 1..8 are relatives with their relation.
   */
  applySubmittedFamily(memberList) {
    const sliced = (memberList || []).slice(0, MAX_TOTAL_MEMBERS);
    if (sliced.length === 0) return;

    this.members = sliced.map((item, idx) => {
      const isSelf = idx === 0;
      const relation = isSelf ? 'self' : item.relation || '';
      const m = createEmptyMember(isSelf);
      Object.assign(m, item, {
        isSelf,
        relation,
        gender: isSelf ? 'Female' : item.gender === 'Female' ? 'Female' : 'Male',
        education: item.education ?? '',
        profession: item.profession ?? (isSelf ? 'homemaker' : ''),
        isStudent: item.isStudent === 'yes' ? 'yes' : 'no',
        maritalStatus: item.maritalStatus || getDefaultMaritalStatus(relation),
        scanned: true,
      });
      if (item.dob !== undefined) {
        const norm = normalizeDob(item.dob);
        m.dob = norm.ddmmyyyy;
        m.dobIso = norm.yyyymmdd;
      }
      return m;
    });
    this.imageCache.clear();
    this.notify();
  }

  removeMember(uid) {
    const idx = this.members.findIndex((m) => m.uid === uid);
    if (idx <= 0) return; // Never remove Member 1 (Cardholder)
    this.members.splice(idx, 1);
    this.imageCache.delete(uid);
    this.notify();
  }

  updateMember(uid, patch) {
    const member = this.members.find((m) => m.uid === uid);
    if (!member) return;
    Object.assign(member, patch);
    if (patch.relation !== undefined && patch.maritalStatus === undefined && !member.isSelf) {
      member.maritalStatus = getDefaultMaritalStatus(patch.relation);
    }
    if (patch.dob !== undefined) {
      const norm = normalizeDob(patch.dob);
      member.dob = norm.ddmmyyyy;
      member.dobIso = norm.yyyymmdd;
    }
    if (member.isSelf) {
      member.gender = 'Female';
    }
    this.notify();
  }

  setMemberImage(uid, side, imgObj) {
    const entry = this.imageCache.get(uid) || { front: null, back: null };
    entry[side] = imgObj;
    this.imageCache.set(uid, entry);
    this.notify();
  }

  getMemberImages(uid) {
    return this.imageCache.get(uid) || { front: null, back: null };
  }

  resetFamily() {
    this.members = [createEmptyMember(true)];
    this.imageCache.clear();
    this.notify();
  }

  /**
   * Compute household stats used by Step 5 (Family Details) & Step 7 (Eligibility):
   * - totalCount: total members in current family session
   * - maleCount: members with gender === 'Male'
   * - femaleCount: members with gender === 'Female'
   * - childrenCount: members with age < 18 (calculated from DOB)
   */
  getStats() {
    let maleCount = 0;
    let femaleCount = 0;
    let childrenCount = 0;

    for (const m of this.members) {
      if (m.gender === 'Male') maleCount += 1;
      else femaleCount += 1;

      const age = calculateAge(m.dob);
      if (age !== null && age < 18) {
        childrenCount += 1;
      }
    }

    return {
      totalCount: this.members.length,
      maleCount,
      femaleCount,
      childrenCount,
    };
  }
}

export const familyStore = new FamilyStore();
