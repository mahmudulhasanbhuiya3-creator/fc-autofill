/**
 * Docked Top Toolbar UI mounted inside an isolated Shadow DOM.
 * Workflow:
 *   1. Click "New Family" -> opens dropdown:
 *      - Cardholder: 2 photo upload slots (Front + optional Back)
 *      - "+ Add Member" (up to 8 other members, max 9 total):
 *          each member has a Relation dropdown + 2 photo upload slots
 *      - Click "Submit" -> sends all photos & relations to Gemini (1 call, auto fallback)
 *   2. On every portal step, click "⚡ Fill Step X"
 */

import {
  EDUCATION_OPTIONS,
  GEMINI_FALLBACK_MODELS,
  getDefaultMaritalStatus,
  MAX_TOTAL_MEMBERS,
  PORTAL_TABS,
  PROFESSION_FALLBACK_OPTIONS,
  RELATION_OPTIONS,
  STORAGE_KEYS,
} from '../schema/portalMap.js';
import {
  findPortalVm,
  getPortalEducationOptions,
  getPortalOptionDisplayLabel,
  getPortalProfessionOptions,
} from '../filler/vueBridge.js';
import { compressImageFile } from '../services/imageCompress.js';
import { scanSubmittedFamilyWithGemini, testGeminiApiKey } from '../services/geminiOcr.js';
import { calculateAge } from '../services/addressParser.js';
import { familyStore } from '../state/familyStore.js';
import { openCropModal } from './cropModal.js';
import { PANEL_CSS } from './styles.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createDraftSlot(isCardholder = false) {
  const relation = isCardholder ? 'self' : '';
  return {
    id: `d_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    isCardholder,
    relation,
    education: '',
    profession: isCardholder ? 'homemaker' : '',
    isStudent: 'no', // 'yes' | 'no'
    maritalStatus: getDefaultMaritalStatus(relation),
    front: null, // compressed image object { dataUrl, base64, mimeType, kb }
    back: null,
  };
}

function loadSavedDraft() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DRAFT);
    if (!raw) return [createDraftSlot(true)];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [createDraftSlot(true)];
    return parsed.slice(0, MAX_TOTAL_MEMBERS).map((item, idx) => {
      const isCardholder = idx === 0;
      const relation = isCardholder ? 'self' : item.relation || '';
      return {
        ...createDraftSlot(isCardholder),
        relation,
        education: item.education || '',
        profession: item.profession ?? (isCardholder ? 'homemaker' : ''),
        isStudent: item.isStudent === 'yes' ? 'yes' : 'no',
        maritalStatus: item.maritalStatus || getDefaultMaritalStatus(relation),
      };
    });
  } catch {
    return [createDraftSlot(true)];
  }
}

function saveDraftMeta(draftList) {
  try {
    const meta = (draftList || []).map((slot, idx) => ({
      isCardholder: idx === 0,
      relation: idx === 0 ? 'self' : slot.relation || '',
      education: slot.education || '',
      profession: slot.profession || '',
      isStudent: slot.isStudent === 'yes' ? 'yes' : 'no',
      maritalStatus: slot.maritalStatus || getDefaultMaritalStatus(idx === 0 ? 'self' : slot.relation || ''),
    }));
    localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

function clearSavedDraft() {
  try {
    localStorage.removeItem(STORAGE_KEYS.DRAFT);
  } catch {
    // ignore
  }
}

function getEducationChoices() {
  const vm = findPortalVm();
  const live = getPortalEducationOptions(vm);
  if (live.length > 0) {
    return live
      .map((item) => ({
        value: item.id != null ? String(item.id) : getPortalOptionDisplayLabel(item),
        label: getPortalOptionDisplayLabel(item),
      }))
      .filter((o) => o.label);
  }
  return EDUCATION_OPTIONS.map((o) => ({ value: o.id, label: o.label }));
}

function getProfessionChoices() {
  const vm = findPortalVm();
  const live = getPortalProfessionOptions(vm);
  if (live.length > 0) {
    return live
      .map((item) => ({
        value: item.id != null ? String(item.id) : getPortalOptionDisplayLabel(item),
        label: getPortalOptionDisplayLabel(item),
      }))
      .filter((o) => o.label);
  }
  return PROFESSION_FALLBACK_OPTIONS.map((o) => ({ value: o.id, label: o.label }));
}

function isChoiceSelected(choice, currentVal, fallbackCatalog) {
  const cur = String(currentVal ?? '').trim();
  if (!cur) return false;
  if (String(choice.value) === cur) return true;
  // If currentVal is a fallback id (e.g. 'homemaker') and choices came from live portal, match by patterns
  const cat = fallbackCatalog.find((c) => c.id === cur);
  if (cat) {
    const lbl = choice.label.toLowerCase();
    const excluded = (cat.excludePatterns || []).some((ex) => lbl.includes(ex.toLowerCase()));
    if (!excluded) {
      if (lbl === cat.label.toLowerCase() || (cat.patterns || []).some((p) => lbl.includes(p.toLowerCase()))) {
        return true;
      }
    }
  }
  return false;
}

export function mountOverlay({ onFillStep, getCurrentPortalTab, onExit } = {}) {
  const existing = document.getElementById('fc-autofill-host');
  if (existing) existing.remove();

  const host = document.createElement('div');
  host.id = 'fc-autofill-host';
  const shadow = host.attachShadow({ mode: 'open' });

  const styleEl = document.createElement('style');
  styleEl.textContent = PANEL_CSS;
  shadow.appendChild(styleEl);

  const root = document.createElement('div');
  shadow.appendChild(root);
  document.body.appendChild(host);

  const originalBodyPaddingTop = document.body.style.paddingTop || '';

  const uiState = {
    collapsed: false,
    drawer: null, // null | 'new-family' | 'review' | 'settings'
    submitting: false,
    status: null, // { type: 'info'|'success'|'warn'|'error', text: string }
    showApiKey: false,
    draft: loadSavedDraft(), // index 0 = Cardholder, 1..8 = other members
  };

  let pendingPhotoPick = null; // { draftId, side: 'front'|'back' }

  function setStatus(type, text) {
    uiState.status = text ? { type, text } : null;
    render();
  }

  function syncBodyOffset() {
    if (uiState.collapsed) {
      document.body.style.paddingTop = originalBodyPaddingTop;
      return;
    }
    const bar = root.querySelector('#fc-bar');
    if (bar) {
      const h = Math.ceil(bar.getBoundingClientRect().height);
      document.body.style.paddingTop = `${h}px`;
    }
  }

  function ensureApiKeyOrPrompt() {
    if ((familyStore.settings.geminiApiKey || '').trim()) return true;
    uiState.drawer = 'settings';
    setStatus('warn', 'Paste your free Gemini API key in Settings (⚙) first.');
    setTimeout(() => {
      const keyInput = root.querySelector('[data-setting="geminiApiKey"]');
      if (keyInput) keyInput.focus();
    }, 30);
    return false;
  }

  async function handleDraftPhotoPicked(draftId, side, file) {
    if (!file) return;
    const slot = uiState.draft.find((d) => d.id === draftId);
    if (!slot) return;
    try {
      const cropped = await openCropModal(shadow, file);
      if (!cropped) return; // user cancelled crop
      slot[side] = cropped;
      render();
    } catch {
      try {
        const compressed = await compressImageFile(file);
        slot[side] = compressed;
        render();
      } catch (err) {
        setStatus('error', err.message || 'Could not process image.');
      }
    }
  }

  async function handleSubmitNewFamily() {
    if (!ensureApiKeyOrPrompt()) return;

    const cardholderSlot = uiState.draft[0];
    if (!cardholderSlot || (!cardholderSlot.front && !cardholderSlot.back)) {
      setStatus('warn', 'Please upload at least Photo 1 (Front) for the Cardholder.');
      return;
    }

    // Validate added members
    for (let i = 1; i < uiState.draft.length; i++) {
      const m = uiState.draft[i];
      if (!m.relation) {
        setStatus('warn', `Please select a Relation for Member ${i + 1}.`);
        return;
      }
      if (!m.front) {
        setStatus('warn', `Please capture or upload a photo for Member ${i + 1} (or remove them).`);
        return;
      }
    }

    const entries = uiState.draft.map((slot, idx) => {
      const relOpt = RELATION_OPTIONS.find((r) => r.id === slot.relation);
      const relation = idx === 0 ? 'self' : slot.relation;
      return {
        index: idx,
        isCardholder: idx === 0,
        relation,
        relationLabel: idx === 0 ? 'Cardholder' : relOpt ? relOpt.label : slot.relation,
        education: slot.education || '',
        profession: slot.profession || (idx === 0 ? 'homemaker' : ''),
        isStudent: slot.isStudent === 'yes' ? 'yes' : 'no',
        maritalStatus: slot.maritalStatus || getDefaultMaritalStatus(relation),
        images: idx === 0 ? [slot.front, slot.back].filter(Boolean) : [slot.front].filter(Boolean),
      };
    });

    const totalPhotos = entries.reduce((sum, e) => sum + e.images.length, 0);
    uiState.submitting = true;
    setStatus(
      'info',
      `Submitting ${entries.length} member${entries.length > 1 ? 's' : ''} (${totalPhotos} photo${totalPhotos > 1 ? 's' : ''}) to Gemini AI...`
    );

    try {
      const { members, modelUsed, missingCardholderBack } = await scanSubmittedFamilyWithGemini({
        apiKey: familyStore.settings.geminiApiKey,
        entries,
        onProgress: (msg) => setStatus('info', msg),
      });

      familyStore.applySubmittedFamily(members);
      uiState.submitting = false;
      uiState.drawer = null;
      // Reset draft for next family
      uiState.draft = [createDraftSlot(true)];
      clearSavedDraft();

      const cardName = members[0]?.nameEn || members[0]?.nameBn || 'Cardholder';
      if (missingCardholderBack) {
        setStatus(
          'warn',
          `Ready to Fill! ${members.length} member(s) scanned (${cardName}) via ${modelUsed}. Cardholder NID back missing — Permanent Address left blank.`
        );
      } else {
        setStatus(
          'success',
          `Ready to Fill! ${members.length} member(s) scanned (${cardName}) via ${modelUsed}. Click Fill on every step.`
        );
      }
    } catch (err) {
      uiState.submitting = false;
      setStatus('error', err.message || 'AI scan failed. Please try Submit again.');
    }
  }

  function renderDraftSlotCard(slot, idx, eduChoices, profChoices) {
    const isCard = idx === 0;
    const renderPhotoSlot = (side, imgObj, titleLabel) => `
      <div class="fc-photo-slot ${imgObj ? 'has-img' : ''}">
        ${
          imgObj
            ? `
          <button type="button" class="fc-photo-clear" data-action="clear-draft-photo" data-draft-id="${esc(slot.id)}" data-side="${side}" title="Remove">×</button>
          <img class="fc-photo-thumb" src="${imgObj.dataUrl}" alt="${esc(titleLabel)}" />
          <div class="fc-photo-label">${esc(titleLabel)} (${imgObj.kb} KB)</div>
        `
            : `<div class="fc-photo-label">${esc(titleLabel)}</div>`
        }
        <div class="fc-photo-actions">
          <button type="button" class="fc-photo-btn fc-photo-btn-cam" data-action="capture-draft-photo" data-draft-id="${esc(slot.id)}" data-side="${side}" ${
            uiState.submitting ? 'disabled' : ''
          }>📷 Capture</button>
          <button type="button" class="fc-photo-btn" data-action="pick-draft-photo" data-draft-id="${esc(slot.id)}" data-side="${side}" ${
            uiState.submitting ? 'disabled' : ''
          }>📁 Upload</button>
        </div>
      </div>
    `;

    return `
      <div class="fc-card" data-draft-id="${esc(slot.id)}">
        <div class="fc-card-head">
          <div class="fc-card-title">
            <span>${isCard ? '1. Cardholder (Female)' : `${idx + 1}. Family Member`}</span>
            <span class="fc-badge ${isCard ? 'fc-badge-primary' : 'fc-badge-muted'}">
              ${isCard ? 'Self' : 'Relative'}
            </span>
          </div>
          ${
            isCard
              ? ''
              : `<button type="button" class="fc-btn fc-btn-danger-ghost" data-action="remove-draft" data-draft-id="${esc(slot.id)}" ${
                  uiState.submitting ? 'disabled' : ''
                }>Remove</button>`
          }
        </div>

        ${
          isCard
            ? ''
            : `
          <div class="fc-field full">
            <label class="fc-label">Relation with Cardholder</label>
            <select class="fc-select" data-draft-relation="${esc(slot.id)}" ${uiState.submitting ? 'disabled' : ''}>
              <option value="">-- Select Relation --</option>
              ${RELATION_OPTIONS.map(
                (r) => `<option value="${esc(r.id)}" ${slot.relation === r.id ? 'selected' : ''}>${esc(r.label)}</option>`
              ).join('')}
            </select>
          </div>
        `
        }

        <div class="fc-fields" style="border-top:none;padding-top:0;">
          <div class="fc-field full">
            <label class="fc-label">Education Status</label>
            <select class="fc-select" data-draft-field="education" data-draft-id="${esc(slot.id)}" ${uiState.submitting ? 'disabled' : ''}>
              <option value="">-- Select Education --</option>
              ${eduChoices
                .map(
                  (o) =>
                    `<option value="${esc(o.value)}" ${
                      isChoiceSelected(o, slot.education, EDUCATION_OPTIONS) ? 'selected' : ''
                    }>${esc(o.label)}</option>`
                )
                .join('')}
            </select>
          </div>

          <div class="fc-field full">
            <label class="fc-label">Profession</label>
            <select class="fc-select" data-draft-field="profession" data-draft-id="${esc(slot.id)}" ${uiState.submitting ? 'disabled' : ''}>
              <option value="">-- Select Profession --</option>
              ${profChoices
                .map(
                  (o) =>
                    `<option value="${esc(o.value)}" ${
                      isChoiceSelected(o, slot.profession, PROFESSION_FALLBACK_OPTIONS) ? 'selected' : ''
                    }>${esc(o.label)}</option>`
                )
                .join('')}
            </select>
          </div>

          <div class="fc-field full">
            <label class="fc-label">Currently Student?</label>
            <div class="fc-radio-group">
              <label class="fc-radio-pill ${slot.isStudent === 'yes' ? 'active' : ''}">
                <input type="radio" name="fc-draft-student-${esc(slot.id)}" value="yes" data-draft-student="${esc(slot.id)}" ${
                  slot.isStudent === 'yes' ? 'checked' : ''
                } ${uiState.submitting ? 'disabled' : ''} />
                <span>Yes</span>
              </label>
              <label class="fc-radio-pill ${slot.isStudent !== 'yes' ? 'active' : ''}">
                <input type="radio" name="fc-draft-student-${esc(slot.id)}" value="no" data-draft-student="${esc(slot.id)}" ${
                  slot.isStudent !== 'yes' ? 'checked' : ''
                } ${uiState.submitting ? 'disabled' : ''} />
                <span>No</span>
              </label>
            </div>
          </div>
        </div>

        <div class="fc-photo-grid ${isCard ? '' : 'single'}">
          ${renderPhotoSlot('front', slot.front, isCard ? 'NID Front' : 'NID Front / Birth Cert')}
          ${isCard ? renderPhotoSlot('back', slot.back, 'NID Back (Opt.)') : ''}
        </div>
      </div>
    `;
  }

  function renderNewFamilyDrawer() {
    const count = uiState.draft.length;
    const canAddMore = count < MAX_TOTAL_MEMBERS;
    const eduChoices = getEducationChoices();
    const profChoices = getProfessionChoices();

    return `
      <div class="fc-drawer">
        <div class="fc-drawer-inner">
          <div class="fc-drawer-head">
            <div class="fc-drawer-title">
              <span>New Family Entry</span>
              <span class="fc-pill">${count} / ${MAX_TOTAL_MEMBERS} Members</span>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="fc-btn fc-btn-outline" data-action="clear-draft" ${
                uiState.submitting ? 'disabled' : ''
              }>Clear</button>
              <button type="button" class="fc-btn fc-btn-outline" data-action="close-drawer" ${
                uiState.submitting ? 'disabled' : ''
              }>Close</button>
            </div>
          </div>

          <div class="fc-card-grid">
            ${uiState.draft.map((slot, idx) => renderDraftSlotCard(slot, idx, eduChoices, profChoices)).join('')}
          </div>

          <div class="fc-drawer-footer">
            <button type="button" class="fc-btn fc-btn-primary" data-action="add-draft-member" ${
              !canAddMore || uiState.submitting ? 'disabled' : ''
            }>
              ${canAddMore ? `+ Add Member (${count}/${MAX_TOTAL_MEMBERS})` : `Max ${MAX_TOTAL_MEMBERS} Members Reached`}
            </button>

            <button type="button" class="fc-btn fc-btn-emerald" data-action="submit-family" ${
              uiState.submitting ? 'disabled' : ''
            }>
              ${uiState.submitting ? 'Submitting to AI...' : 'Submit All to AI'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderReviewMemberCard(member, idx, eduChoices, profChoices) {
    const age = calculateAge(member.dob);
    const ageBadge = age !== null ? `${age}y${age < 18 ? ' · Child' : ''}` : '';
    const relOpt = RELATION_OPTIONS.find((r) => r.id === member.relation);
    const maritalVal = member.maritalStatus || getDefaultMaritalStatus(member.isSelf ? 'self' : member.relation || '');

    return `
      <div class="fc-card" data-uid="${esc(member.uid)}">
        <div class="fc-card-head">
          <div class="fc-card-title">
            <span>${member.isSelf ? '1. Cardholder (Self)' : `${idx + 1}. ${relOpt ? relOpt.label : 'Member'}`}</span>
            <span class="fc-badge ${member.scanned ? 'fc-badge-success' : 'fc-badge-muted'}">
              ${member.scanned ? 'Ready' : 'Empty'}
            </span>
            ${ageBadge ? `<span class="fc-badge fc-badge-primary">${esc(ageBadge)}</span>` : ''}
          </div>
        </div>

        ${
          member.isSelf
            ? ''
            : `
          <div class="fc-field full">
            <label class="fc-label">Relation</label>
            <select class="fc-select" data-edit="relation" data-uid="${esc(member.uid)}">
              <option value="">-- Select Relation --</option>
              ${RELATION_OPTIONS.map(
                (r) => `<option value="${esc(r.id)}" ${member.relation === r.id ? 'selected' : ''}>${esc(r.label)}</option>`
              ).join('')}
            </select>
          </div>
        `
        }

        <div class="fc-fields">
          <div class="fc-field full">
            <label class="fc-label">Education Status</label>
            <select class="fc-select" data-edit="education" data-uid="${esc(member.uid)}">
              <option value="">-- Select Education --</option>
              ${eduChoices
                .map(
                  (o) =>
                    `<option value="${esc(o.value)}" ${
                      isChoiceSelected(o, member.education, EDUCATION_OPTIONS) ? 'selected' : ''
                    }>${esc(o.label)}</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="fc-field full">
            <label class="fc-label">Profession</label>
            <select class="fc-select" data-edit="profession" data-uid="${esc(member.uid)}">
              <option value="">-- Select Profession --</option>
              ${profChoices
                .map(
                  (o) =>
                    `<option value="${esc(o.value)}" ${
                      isChoiceSelected(o, member.profession, PROFESSION_FALLBACK_OPTIONS) ? 'selected' : ''
                    }>${esc(o.label)}</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="fc-field">
            <label class="fc-label">Currently Student?</label>
            <div class="fc-radio-group">
              <label class="fc-radio-pill ${member.isStudent === 'yes' ? 'active' : ''}">
                <input type="radio" name="fc-rev-student-${esc(member.uid)}" value="yes" data-edit-radio="isStudent" data-uid="${esc(member.uid)}" ${
                  member.isStudent === 'yes' ? 'checked' : ''
                } />
                <span>Yes</span>
              </label>
              <label class="fc-radio-pill ${member.isStudent !== 'yes' ? 'active' : ''}">
                <input type="radio" name="fc-rev-student-${esc(member.uid)}" value="no" data-edit-radio="isStudent" data-uid="${esc(member.uid)}" ${
                  member.isStudent !== 'yes' ? 'checked' : ''
                } />
                <span>No</span>
              </label>
            </div>
          </div>
          <div class="fc-field">
            <label class="fc-label">Marital Status</label>
            <select class="fc-select" data-edit="maritalStatus" data-uid="${esc(member.uid)}">
              <option value="married" ${maritalVal === 'married' ? 'selected' : ''}>Married (বিবাহিত)</option>
              <option value="unmarried" ${maritalVal === 'unmarried' ? 'selected' : ''}>Unmarried (অবিবাহিত)</option>
            </select>
          </div>
          <div class="fc-field">
            <label class="fc-label">Name (Bangla)</label>
            <input class="fc-input" data-edit="nameBn" data-uid="${esc(member.uid)}" value="${esc(member.nameBn)}" />
          </div>
          <div class="fc-field">
            <label class="fc-label">Name (English)</label>
            <input class="fc-input" data-edit="nameEn" data-uid="${esc(member.uid)}" value="${esc(member.nameEn)}" />
          </div>
          <div class="fc-field">
            <label class="fc-label">${member.docType === 'BRN' ? 'BRN Number' : 'NID Number'}</label>
            <input class="fc-input" data-edit="idNumber" data-uid="${esc(member.uid)}" value="${esc(member.idNumber)}" />
          </div>
          <div class="fc-field">
            <label class="fc-label">DOB (DD/MM/YYYY)</label>
            <input class="fc-input" data-edit="dob" data-uid="${esc(member.uid)}" value="${esc(member.dob)}" />
          </div>
          <div class="fc-field">
            <label class="fc-label">Father (Bangla)</label>
            <input class="fc-input" data-edit="fatherNameBn" data-uid="${esc(member.uid)}" value="${esc(member.fatherNameBn)}" />
          </div>
          ${
            member.isSelf
              ? `
            <div class="fc-field">
              <label class="fc-label">Father (English)</label>
              <input class="fc-input" data-edit="fatherNameEn" data-uid="${esc(member.uid)}" value="${esc(member.fatherNameEn)}" />
            </div>
          `
              : ''
          }
          <div class="fc-field">
            <label class="fc-label">Mother (Bangla)</label>
            <input class="fc-input" data-edit="motherNameBn" data-uid="${esc(member.uid)}" value="${esc(member.motherNameBn)}" />
          </div>
          ${
            member.isSelf
              ? `
            <div class="fc-field">
              <label class="fc-label">Mother (English)</label>
              <input class="fc-input" data-edit="motherNameEn" data-uid="${esc(member.uid)}" value="${esc(member.motherNameEn)}" />
            </div>
            <div class="fc-field full">
              <label class="fc-label">Permanent Address (Before ডাকঘর)</label>
              <input class="fc-input" data-edit="permanentAddress" data-uid="${esc(member.uid)}" value="${esc(member.permanentAddress)}" />
            </div>
            <div class="fc-field">
              <label class="fc-label">Permanent Post Code</label>
              <input class="fc-input" data-edit="postCode" data-uid="${esc(member.uid)}" value="${esc(member.postCode)}" />
            </div>
          `
              : ''
          }
        </div>
      </div>
    `;
  }

  function renderReviewDrawer(detectedTab) {
    const stats = familyStore.getStats();
    const orderedTabs = [0, 1, 9, 2, 3, 4, 5, 6, 10];
    const eduChoices = getEducationChoices();
    const profChoices = getProfessionChoices();

    return `
      <div class="fc-drawer">
        <div class="fc-drawer-inner">
          <div class="fc-drawer-head">
            <div class="fc-drawer-title">
              <span>Ready Family Data</span>
              <div class="fc-stat-pills">
                <span class="fc-pill">Total: ${stats.totalCount}</span>
                <span class="fc-pill">M: ${stats.maleCount}</span>
                <span class="fc-pill">F: ${stats.femaleCount}</span>
                <span class="fc-pill">Kids: ${stats.childrenCount}</span>
              </div>
            </div>
            <button type="button" class="fc-btn fc-btn-primary" data-action="close-drawer">Done</button>
          </div>

          <div class="fc-card-grid">
            ${familyStore.members.map((m, idx) => renderReviewMemberCard(m, idx, eduChoices, profChoices)).join('')}
          </div>

          <div class="fc-card">
            <div class="fc-card-title">Direct Step Fill</div>
            <div class="fc-step-chips">
              ${orderedTabs
                .map((tabKey) => {
                  const info = PORTAL_TABS[tabKey];
                  const isCurrent = detectedTab === tabKey;
                  return `
                    <button type="button" class="fc-step-chip ${isCurrent ? 'current' : ''}" data-action="fill-step" data-tab="${tabKey}" ${
                    !info.autoFillable ? 'disabled' : ''
                  }>
                      Step ${info.step}: ${esc(info.title)}
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderSettingsDrawer() {
    const s = familyStore.settings;
    const cleanKey = String(s.geminiApiKey || '').replace(/\s+/g, '');
    const keyHint = cleanKey
      ? `Saved: ${cleanKey.slice(0, 6)}…${cleanKey.slice(-4)} (${cleanKey.length} chars${
          cleanKey.length > 55 ? ' — looks double-pasted! Tap Clear & re-paste' : ''
        })`
      : 'No API key saved yet.';

    return `
      <div class="fc-drawer">
        <div class="fc-drawer-inner">
          <div class="fc-drawer-head">
            <div class="fc-drawer-title">Settings</div>
            <button type="button" class="fc-btn fc-btn-primary" data-action="close-drawer">Done</button>
          </div>

          <div class="fc-card-grid">
            <div class="fc-card">
              <div class="fc-card-title">Gemini API Key (Free Tier)</div>
              <div class="fc-field full">
                <label class="fc-label">One API key — automatic model fallback enabled</label>
                <div class="fc-input-wrap">
                  <input class="fc-input" type="${uiState.showApiKey ? 'text' : 'password'}" data-setting="geminiApiKey" value="${esc(cleanKey)}" placeholder="AIza..." autocomplete="off" spellcheck="false" />
                  <button type="button" class="fc-btn fc-btn-outline" data-action="toggle-key">
                    ${uiState.showApiKey ? 'Hide' : 'Show'}
                  </button>
                </div>
                <div style="display:flex;gap:6px;margin-top:4px;">
                  <button type="button" class="fc-btn fc-btn-emerald" style="flex:1;" data-action="test-key">
                    Test API Key
                  </button>
                  <button type="button" class="fc-btn fc-btn-danger-ghost" style="min-height:34px;padding:6px 12px;" data-action="clear-key">
                    Clear
                  </button>
                </div>
                <span class="fc-help">${esc(keyHint)}</span>
                <span class="fc-help">
                  Auto fallback: ${esc(GEMINI_FALLBACK_MODELS.join(' → '))}. Saved locally in this browser only.
                </span>
              </div>
            </div>

            <div class="fc-card">
              <div class="fc-card-title">Portal Defaults</div>
              <div class="fc-fields" style="border-top:none;padding-top:0;">
                <div class="fc-field">
                  <label class="fc-label">Present Post Code</label>
                  <input class="fc-input" data-setting="presentPostCode" value="${esc(s.presentPostCode)}" />
                </div>
                <div class="fc-field">
                  <label class="fc-label">Cash Usage (Food BDT)</label>
                  <input class="fc-input" type="number" data-setting="cashUsageFoodAmount" value="${esc(s.cashUsageFoodAmount)}" />
                </div>
                <div class="fc-field full">
                  <label class="fc-label">Default Bank Branch</label>
                  <input class="fc-input" data-setting="bankBranch" value="${esc(s.bankBranch)}" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function render() {
    const stats = familyStore.getStats();
    const cardholder = familyStore.getCardholder();
    const detectedTab = typeof getCurrentPortalTab === 'function' ? getCurrentPortalTab() : null;
    const detectedInfo = detectedTab !== null && PORTAL_TABS[detectedTab] ? PORTAL_TABS[detectedTab] : null;

    if (uiState.collapsed) {
      root.innerHTML = `
        <button type="button" class="fc-collapsed-tab" data-action="expand" title="Show FC AutoFill Top Bar">
          <span>FC AutoFill</span>
          <span class="fc-collapsed-badge">${stats.totalCount}</span>
          <span>▼</span>
        </button>
      `;
      syncBodyOffset();
      bindEvents();
      return;
    }

    const fillLabel = detectedInfo
      ? detectedInfo.autoFillable
        ? `Fill Step ${detectedInfo.step}: ${detectedInfo.title}`
        : `Step ${detectedInfo.step}: Manual Photos`
      : 'Fill';

    root.innerHTML = `
      <div class="fc-dock" id="fc-dock">
        <div class="fc-bar" id="fc-bar">
          <div class="fc-bar-left">
            <div class="fc-logo">FC</div>
            <div class="fc-brand-text">
              <div class="fc-brand-title">FC AutoFill</div>
              <div class="fc-brand-sub">${
                cardholder.scanned
                  ? `Ready: ${esc(cardholder.nameEn || cardholder.nameBn)} (${stats.totalCount})`
                  : 'Click New Family to upload'
              }</div>
            </div>
          </div>

          <div class="fc-bar-actions">
            <button type="button" class="fc-action-btn ${uiState.drawer === 'new-family' ? 'active-drawer' : ''}" data-action="toggle-new-family" ${
              uiState.submitting ? 'disabled' : ''
            }>
              <span>+ New Family</span>
              <span>${uiState.drawer === 'new-family' ? '▲' : '▼'}</span>
            </button>

            <button type="button" class="fc-fill-btn" data-action="fill-current" ${
              uiState.submitting || (detectedInfo && !detectedInfo.autoFillable) ? 'disabled' : ''
            }>
              ⚡ ${esc(fillLabel)}
            </button>
          </div>

          <div class="fc-bar-right">
            <button type="button" class="fc-icon-btn ${uiState.drawer === 'review' ? 'active' : ''}" data-action="toggle-review" title="Review Ready Data">
              Data (${stats.totalCount})
            </button>
            <button type="button" class="fc-icon-btn ${uiState.drawer === 'settings' ? 'active' : ''}" data-action="toggle-settings" title="API Key & Settings">
              ⚙
            </button>
            <button type="button" class="fc-icon-btn" data-action="collapse" title="Minimize Bar">
              ▲
            </button>
            <button type="button" class="fc-icon-btn fc-exit-btn" data-action="exit-app" title="Exit FC AutoFill">
              ✕
            </button>
          </div>
        </div>

        ${
          uiState.status
            ? `
          <div class="fc-status-strip fc-status-${esc(uiState.status.type)}">
            <span>${esc(uiState.status.text)}</span>
            <button type="button" class="fc-status-close" data-action="dismiss-status" title="Dismiss">×</button>
          </div>
        `
            : ''
        }

        ${uiState.drawer === 'new-family' ? renderNewFamilyDrawer() : ''}
        ${uiState.drawer === 'review' ? renderReviewDrawer(detectedTab) : ''}
        ${uiState.drawer === 'settings' ? renderSettingsDrawer() : ''}

        <input type="file" accept="image/*" id="fc-draft-file" class="fc-hidden" />
        <input type="file" accept="image/*" capture="environment" id="fc-draft-camera" class="fc-hidden" />
      </div>
    `;

    syncBodyOffset();
    bindEvents();
  }

  function bindEvents() {
    const draftFileInput = root.querySelector('#fc-draft-file');
    const draftCameraInput = root.querySelector('#fc-draft-camera');

    const onFileChange = (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (file && pendingPhotoPick) {
        const { draftId, side } = pendingPhotoPick;
        pendingPhotoPick = null;
        handleDraftPhotoPicked(draftId, side, file);
      }
    };

    if (draftFileInput) draftFileInput.addEventListener('change', onFileChange);
    if (draftCameraInput) draftCameraInput.addEventListener('change', onFileChange);

    root.querySelectorAll('[data-action]').forEach((el) => {
      el.addEventListener('click', (e) => {
        const action = el.dataset.action;

        if (action === 'clear-draft-photo') {
          e.stopPropagation();
          const slot = uiState.draft.find((d) => d.id === el.dataset.draftId);
          if (slot) {
            slot[el.dataset.side] = null;
            render();
          }
          return;
        }

        if (action === 'expand') {
          uiState.collapsed = false;
          render();
        } else if (action === 'collapse') {
          uiState.collapsed = true;
          uiState.drawer = null;
          render();
        } else if (action === 'toggle-new-family') {
          uiState.drawer = uiState.drawer === 'new-family' ? null : 'new-family';
          render();
        } else if (action === 'toggle-review') {
          uiState.drawer = uiState.drawer === 'review' ? null : 'review';
          render();
        } else if (action === 'toggle-settings') {
          uiState.drawer = uiState.drawer === 'settings' ? null : 'settings';
          render();
        } else if (action === 'close-drawer') {
          uiState.drawer = null;
          render();
        } else if (action === 'dismiss-status') {
          uiState.status = null;
          render();
        } else if (action === 'add-draft-member') {
          if (uiState.draft.length < MAX_TOTAL_MEMBERS) {
            uiState.draft.push(createDraftSlot(false));
            saveDraftMeta(uiState.draft);
            render();
          }
        } else if (action === 'remove-draft') {
          const idx = uiState.draft.findIndex((d) => d.id === el.dataset.draftId);
          if (idx > 0) {
            uiState.draft.splice(idx, 1);
            saveDraftMeta(uiState.draft);
            render();
          }
        } else if (action === 'clear-draft') {
          uiState.draft = [createDraftSlot(true)];
          clearSavedDraft();
          render();
        } else if (action === 'capture-draft-photo') {
          if (uiState.submitting) return;
          pendingPhotoPick = { draftId: el.dataset.draftId, side: el.dataset.side };
          if (draftCameraInput) draftCameraInput.click();
        } else if (action === 'pick-draft-photo') {
          if (uiState.submitting) return;
          pendingPhotoPick = { draftId: el.dataset.draftId, side: el.dataset.side };
          if (draftFileInput) draftFileInput.click();
        } else if (action === 'exit-app') {
          try {
            localStorage.setItem(STORAGE_KEYS.ACTIVE, '0');
          } catch {
            // ignore
          }
          if (typeof onExit === 'function') {
            onExit();
          }
        } else if (action === 'submit-family') {
          handleSubmitNewFamily();
        } else if (action === 'fill-current') {
          const tab = typeof getCurrentPortalTab === 'function' ? getCurrentPortalTab() : null;
          if (typeof onFillStep === 'function') {
            const msg = onFillStep(tab);
            if (msg) setStatus(msg.type || 'info', msg.text || String(msg));
          }
        } else if (action === 'fill-step') {
          const tab = Number(el.dataset.tab);
          if (typeof onFillStep === 'function') {
            const msg = onFillStep(tab);
            if (msg) setStatus(msg.type || 'info', msg.text || String(msg));
          }
        } else if (action === 'toggle-key') {
          uiState.showApiKey = !uiState.showApiKey;
          render();
        } else if (action === 'clear-key') {
          familyStore.updateSettings({ geminiApiKey: '' });
          setStatus('info', 'API key cleared. Paste a fresh key from aistudio.google.com/apikey.');
        } else if (action === 'test-key') {
          const inputEl = root.querySelector('[data-setting="geminiApiKey"]');
          const liveKey = (inputEl ? inputEl.value : familyStore.settings.geminiApiKey || '').replace(/\s+/g, '');
          if (liveKey !== familyStore.settings.geminiApiKey) {
            familyStore.updateSettings({ geminiApiKey: liveKey });
          }
          setStatus('info', 'Testing Gemini API key...');
          testGeminiApiKey(liveKey).then((res) => {
            setStatus(res.ok ? 'success' : 'error', res.message);
          });
        }
      });
    });

    root.querySelectorAll('[data-draft-relation]').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        const slot = uiState.draft.find((d) => d.id === e.target.dataset.draftRelation);
        if (slot) {
          slot.relation = e.target.value;
          slot.maritalStatus = getDefaultMaritalStatus(slot.relation);
          saveDraftMeta(uiState.draft);
        }
      });
    });

    root.querySelectorAll('[data-draft-field]').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        const slot = uiState.draft.find((d) => d.id === e.target.dataset.draftId);
        if (slot) {
          slot[e.target.dataset.draftField] = e.target.value;
          saveDraftMeta(uiState.draft);
        }
      });
    });

    root.querySelectorAll('[data-draft-student]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        const slot = uiState.draft.find((d) => d.id === e.target.dataset.draftStudent);
        if (slot) {
          slot.isStudent = e.target.value === 'yes' ? 'yes' : 'no';
          saveDraftMeta(uiState.draft);
          render();
        }
      });
    });

    root.querySelectorAll('[data-edit-radio]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        const uid = e.target.dataset.uid;
        const field = e.target.dataset.editRadio;
        familyStore.updateMember(uid, { [field]: e.target.value });
      });
    });

    root.querySelectorAll('[data-edit]').forEach((input) => {
      input.addEventListener('change', (e) => {
        const uid = e.target.dataset.uid;
        const field = e.target.dataset.edit;
        let val = e.target.value;
        if (field === 'nameEn' || field === 'fatherNameEn' || field === 'motherNameEn') {
          val = val.toUpperCase();
        }
        familyStore.updateMember(uid, { [field]: val });
      });
    });

    root.querySelectorAll('[data-setting]').forEach((el) => {
      if (el.dataset.setting === 'geminiApiKey') {
        // Persist silently on every input/paste so tapping Done or Test Key never loses it
        el.addEventListener('input', (e) => {
          const cleaned = String(e.target.value || '').replace(/\s+/g, '');
          familyStore.settings.geminiApiKey = cleaned;
          try {
            localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(familyStore.settings));
          } catch {
            // ignore
          }
        });
      }
      el.addEventListener('change', (e) => {
        const key = e.target.dataset.setting;
        const val =
          key === 'geminiApiKey'
            ? String(e.target.value || '').replace(/\s+/g, '')
            : e.target.type === 'number'
              ? Number(e.target.value) || 0
              : e.target.value.trim();
        familyStore.updateSettings({ [key]: val });
        if (key === 'geminiApiKey' && val) {
          setStatus('success', `API key saved (${val.length} chars). Tap "Test API Key" to verify.`);
        }
      });
    });
  }

  const onResize = () => syncBodyOffset();
  window.addEventListener('resize', onResize);

  const unsubscribe = familyStore.subscribe(() => render());
  render();

  return {
    refresh: render,
    setToast: setStatus,
    destroy: () => {
      unsubscribe();
      window.removeEventListener('resize', onResize);
      document.body.style.paddingTop = originalBodyPaddingTop;
      host.remove();
    },
  };
}
