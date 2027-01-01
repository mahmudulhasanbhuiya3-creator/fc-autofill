/**
 * Tablet-first Floating Overlay UI mounted inside an isolated Shadow DOM.
 * Features:
 * - Draggable & minimizable pill/panel (Pointer Events for Android touch + mouse)
 * - 3 Tabs: Scan Family, Fill Step, Settings
 * - Camera + Gallery capture per member (Front & Back NID or single BRN)
 * - Inline editable review cards + live household stats
 */

import { GEMINI_MODELS, PORTAL_TABS } from '../schema/portalMap.js';
import { compressImageFile } from '../services/imageCompress.js';
import { scanDocumentWithGemini } from '../services/geminiOcr.js';
import { calculateAge } from '../services/addressParser.js';
import { familyStore } from '../state/familyStore.js';
import { PANEL_CSS } from './styles.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function mountOverlay({ onFillStep, getCurrentPortalTab } = {}) {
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

  const uiState = {
    minimized: false,
    activeTab: 'scan', // 'scan' | 'fill' | 'settings'
    scanningUid: null,
    expandedCards: new Set([familyStore.getCardholder().uid]),
    toast: null, // { type: 'info'|'success'|'error', text: string }
    showApiKey: false,
  };

  function setToast(type, text) {
    uiState.toast = { type, text };
    render();
  }

  function makeDraggable(handleEl, targetEl) {
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;
    let moved = false;

    handleEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      handleEl.setPointerCapture(e.pointerId);
      const rect = targetEl.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      startLeft = rect.left;
      startTop = rect.top;
      moved = false;
    });

    handleEl.addEventListener('pointermove', (e) => {
      if (!handleEl.hasPointerCapture(e.pointerId)) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      if (!moved) return;

      const maxLeft = window.innerWidth - targetEl.offsetWidth - 8;
      const maxTop = window.innerHeight - 48;
      const nextLeft = Math.max(8, Math.min(maxLeft, startLeft + dx));
      const nextTop = Math.max(8, Math.min(maxTop, startTop + dy));

      targetEl.style.left = `${nextLeft}px`;
      targetEl.style.top = `${nextTop}px`;
      targetEl.style.right = 'auto';
      targetEl.style.bottom = 'auto';
    });

    handleEl.addEventListener('pointerup', (e) => {
      if (handleEl.hasPointerCapture(e.pointerId)) {
        handleEl.releasePointerCapture(e.pointerId);
      }
    });
  }

  async function handleImagePick(uid, side, file) {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      familyStore.setMemberImage(uid, side, compressed);
      setToast('info', `Loaded ${side} photo (${compressed.kb} KB). Ready to scan.`);
    } catch (err) {
      setToast('error', err.message || 'Could not process image.');
    }
  }

  async function handleScanMember(uid) {
    const member = familyStore.members.find((m) => m.uid === uid);
    if (!member) return;
    const imgs = familyStore.getMemberImages(uid);
    const list = [imgs.front, imgs.back].filter(Boolean);

    if (list.length === 0) {
      setToast('error', 'Capture or upload at least one photo (Front or Back) first.');
      return;
    }

    uiState.scanningUid = uid;
    uiState.toast = { type: 'info', text: 'Scanning with Gemini Free Tier...' };
    render();

    try {
      const result = await scanDocumentWithGemini({
        apiKey: familyStore.settings.geminiApiKey,
        model: familyStore.settings.geminiModel,
        images: list,
        isCardholder: member.isSelf,
      });

      familyStore.updateMember(uid, {
        ...result,
        scanned: true,
      });
      uiState.expandedCards.add(uid);
      uiState.scanningUid = null;
      setToast('success', `Scanned ${result.nameEn || result.nameBn || 'document'} (${result.docType}). Review & edit if needed.`);
    } catch (err) {
      uiState.scanningUid = null;
      setToast('error', err.message || 'Gemini OCR failed.');
    }
  }

  function renderMemberCard(member, idx) {
    const imgs = familyStore.getMemberImages(member.uid);
    const isScanning = uiState.scanningUid === member.uid;
    const isExpanded = uiState.expandedCards.has(member.uid) || member.scanned;
    const age = calculateAge(member.dob);
    const ageBadge = age !== null ? `${age}y${age < 18 ? ' · Child' : ''}` : '';

    return `
      <div class="fc-card" data-uid="${esc(member.uid)}">
        <div class="fc-card-head">
          <div class="fc-card-title">
            <span>${member.isSelf ? 'Member 1 (Cardholder)' : `Member ${idx + 1}`}</span>
            <span class="fc-badge ${member.scanned ? 'fc-badge-success' : 'fc-badge-primary'}">
              ${member.scanned ? 'Scanned' : member.isSelf ? 'Female' : member.gender}
            </span>
            ${ageBadge ? `<span class="fc-badge fc-badge-muted">${esc(ageBadge)}</span>` : ''}
          </div>
          <div style="display:flex;gap:4px;align-items:center;">
            <button type="button" class="fc-btn fc-btn-outline fc-btn-sm" style="width:auto;" data-action="toggle-edit" data-uid="${esc(member.uid)}">
              ${isExpanded ? 'Hide' : 'Edit'}
            </button>
            ${
              member.isSelf
                ? ''
                : `<button type="button" class="fc-btn fc-btn-danger-ghost" data-action="remove-member" data-uid="${esc(member.uid)}">Remove</button>`
            }
          </div>
        </div>

        ${
          member.isSelf
            ? ''
            : `
          <div class="fc-seg-row">
            <div class="fc-seg">
              <button type="button" class="${member.docType === 'NID' ? 'active' : ''}" data-action="set-field" data-uid="${esc(member.uid)}" data-field="docType" data-val="NID">NID</button>
              <button type="button" class="${member.docType === 'BRN' ? 'active' : ''}" data-action="set-field" data-uid="${esc(member.uid)}" data-field="docType" data-val="BRN">Birth Cert</button>
            </div>
            <div class="fc-seg">
              <button type="button" class="${member.gender === 'Male' ? 'active' : ''}" data-action="set-field" data-uid="${esc(member.uid)}" data-field="gender" data-val="Male">Male</button>
              <button type="button" class="${member.gender === 'Female' ? 'active' : ''}" data-action="set-field" data-uid="${esc(member.uid)}" data-field="gender" data-val="Female">Female</button>
            </div>
          </div>
        `
        }

        <div class="fc-capture-grid">
          <div class="fc-slot ${imgs.front ? 'has-img' : ''}">
            <div class="fc-slot-label">${member.docType === 'BRN' ? 'Birth Cert' : 'NID Front'} ${imgs.front ? `(${imgs.front.kb}KB)` : ''}</div>
            ${imgs.front ? `<img class="fc-thumb" src="${imgs.front.dataUrl}" alt="Front" />` : ''}
            <div class="fc-slot-btns">
              <button type="button" class="fc-slot-btn" data-action="pick-img" data-uid="${esc(member.uid)}" data-side="front" data-mode="camera">Cam</button>
              <button type="button" class="fc-slot-btn" data-action="pick-img" data-uid="${esc(member.uid)}" data-side="front" data-mode="gallery">Gallery</button>
            </div>
          </div>

          <div class="fc-slot ${imgs.back ? 'has-img' : ''}">
            <div class="fc-slot-label">${member.docType === 'BRN' ? 'Extra (Opt.)' : 'NID Back'} ${imgs.back ? `(${imgs.back.kb}KB)` : ''}</div>
            ${imgs.back ? `<img class="fc-thumb" src="${imgs.back.dataUrl}" alt="Back" />` : ''}
            <div class="fc-slot-btns">
              <button type="button" class="fc-slot-btn" data-action="pick-img" data-uid="${esc(member.uid)}" data-side="back" data-mode="camera">Cam</button>
              <button type="button" class="fc-slot-btn" data-action="pick-img" data-uid="${esc(member.uid)}" data-side="back" data-mode="gallery">Gallery</button>
            </div>
          </div>
        </div>

        <button type="button" class="fc-btn fc-btn-emerald" data-action="scan-member" data-uid="${esc(member.uid)}" ${isScanning ? 'disabled' : ''}>
          ${isScanning ? 'Scanning with Gemini...' : 'Scan Document (Free Tier)'}
        </button>

        ${
          isExpanded
            ? `
          <div class="fc-fields">
            <div class="fc-field">
              <label class="fc-label">Name (Bangla)</label>
              <input class="fc-input" data-edit="nameBn" data-uid="${esc(member.uid)}" value="${esc(member.nameBn)}" placeholder="বাংলা নাম" />
            </div>
            <div class="fc-field">
              <label class="fc-label">Name (English)</label>
              <input class="fc-input" data-edit="nameEn" data-uid="${esc(member.uid)}" value="${esc(member.nameEn)}" placeholder="FULL NAME" />
            </div>
            <div class="fc-field">
              <label class="fc-label">${member.docType === 'BRN' ? 'BRN Number' : 'NID Number'}</label>
              <input class="fc-input" data-edit="idNumber" data-uid="${esc(member.uid)}" value="${esc(member.idNumber)}" placeholder="5050360428" />
            </div>
            <div class="fc-field">
              <label class="fc-label">DOB (DD/MM/YYYY)</label>
              <input class="fc-input" data-edit="dob" data-uid="${esc(member.uid)}" value="${esc(member.dob)}" placeholder="28/12/1992" />
            </div>
            <div class="fc-field">
              <label class="fc-label">Father (Bangla)</label>
              <input class="fc-input" data-edit="fatherNameBn" data-uid="${esc(member.uid)}" value="${esc(member.fatherNameBn)}" placeholder="পিতার নাম" />
            </div>
            ${
              member.isSelf
                ? `
              <div class="fc-field">
                <label class="fc-label">Father (English)</label>
                <input class="fc-input" data-edit="fatherNameEn" data-uid="${esc(member.uid)}" value="${esc(member.fatherNameEn)}" placeholder="MD BABUL RAHMAN" />
              </div>
            `
                : ''
            }
            <div class="fc-field">
              <label class="fc-label">Mother (Bangla)</label>
              <input class="fc-input" data-edit="motherNameBn" data-uid="${esc(member.uid)}" value="${esc(member.motherNameBn)}" placeholder="মাতার নাম" />
            </div>
            ${
              member.isSelf
                ? `
              <div class="fc-field">
                <label class="fc-label">Mother (English)</label>
                <input class="fc-input" data-edit="motherNameEn" data-uid="${esc(member.uid)}" value="${esc(member.motherNameEn)}" placeholder="NILUFA AKTER" />
              </div>
              <div class="fc-field full">
                <label class="fc-label">Permanent Address (Before ডাকঘর)</label>
                <input class="fc-input" data-edit="permanentAddress" data-uid="${esc(member.uid)}" value="${esc(member.permanentAddress)}" placeholder="বাসা/গ্রাম/রাস্তা" />
              </div>
              <div class="fc-field">
                <label class="fc-label">Permanent Post Code</label>
                <input class="fc-input" data-edit="postCode" data-uid="${esc(member.uid)}" value="${esc(member.postCode)}" placeholder="1400" />
              </div>
            `
                : ''
            }
          </div>
        `
            : ''
        }
      </div>
    `;
  }

  function renderScanTab() {
    return `
      ${familyStore.members.map((m, idx) => renderMemberCard(m, idx)).join('')}
      <div class="fc-row-actions">
        <button type="button" class="fc-btn fc-btn-primary" data-action="add-member">+ Add Member</button>
        <button type="button" class="fc-btn fc-btn-outline" data-action="reset-family" style="width:auto;white-space:nowrap;">New Family</button>
      </div>
    `;
  }

  function renderFillTab() {
    const detectedTab = typeof getCurrentPortalTab === 'function' ? getCurrentPortalTab() : null;
    const detectedInfo = detectedTab !== null && PORTAL_TABS[detectedTab] ? PORTAL_TABS[detectedTab] : null;

    const orderedTabs = [0, 1, 9, 2, 3, 4, 5, 6, 10];

    return `
      <div class="fc-step-banner">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:11px;font-weight:700;color:#065f46;text-transform:uppercase;">Active Portal Step</span>
          <span class="fc-badge fc-badge-success">${detectedInfo ? `Step ${detectedInfo.step}` : 'Not Detected'}</span>
        </div>
        <div style="font-size:13.5px;font-weight:700;color:#0f172a;">
          ${detectedInfo ? `${detectedInfo.title} (${detectedInfo.titleBn})` : 'Open a Family Card form step on fc.bhata.gov.bd'}
        </div>
        <button type="button" class="fc-btn fc-btn-emerald" data-action="fill-current" ${
          detectedInfo && !detectedInfo.autoFillable ? 'disabled' : ''
        }>
          ${
            detectedInfo
              ? detectedInfo.autoFillable
                ? `Auto-Fill Step ${detectedInfo.step}: ${detectedInfo.title}`
                : 'Step 3 is Manual Photos'
              : 'Auto-Fill Active Step'
          }
        </button>
      </div>

      <div class="fc-card">
        <div class="fc-card-title">All Wizard Steps (Direct Trigger)</div>
        <div class="fc-step-grid">
          ${orderedTabs
            .map((tabKey) => {
              const info = PORTAL_TABS[tabKey];
              const isCurrent = detectedTab === tabKey;
              return `
                <button type="button" class="fc-step-btn ${isCurrent ? 'current' : ''}" data-action="fill-step" data-tab="${tabKey}" ${
                !info.autoFillable ? 'disabled' : ''
              }>
                  <span class="fc-step-num">Step ${info.step}${!info.autoFillable ? ' · Manual' : ''}</span>
                  <span class="fc-step-name">${esc(info.title)}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  function renderSettingsTab() {
    const s = familyStore.settings;
    return `
      <div class="fc-card">
        <div class="fc-card-title">Gemini Free Tier OCR</div>
        <div class="fc-field full">
          <label class="fc-label">Gemini API Key (saved locally on this tablet)</label>
          <div class="fc-input-wrap">
            <input class="fc-input" type="${uiState.showApiKey ? 'text' : 'password'}" data-setting="geminiApiKey" value="${esc(s.geminiApiKey)}" placeholder="AIza..." />
            <button type="button" class="fc-btn fc-btn-outline fc-btn-sm" style="width:auto;" data-action="toggle-key">
              ${uiState.showApiKey ? 'Hide' : 'Show'}
            </button>
          </div>
          <span class="fc-help">Get a free key at aistudio.google.com/apikey. Stored only in this browser.</span>
        </div>

        <div class="fc-field full">
          <label class="fc-label">Gemini Model</label>
          <select class="fc-select" data-setting="geminiModel">
            ${GEMINI_MODELS.map(
              (m) => `<option value="${esc(m.id)}" ${s.geminiModel === m.id ? 'selected' : ''}>${esc(m.label)}</option>`
            ).join('')}
          </select>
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
        <button type="button" class="fc-btn fc-btn-primary fc-btn-sm" data-action="save-settings">Save Settings</button>
      </div>
    `;
  }

  function render() {
    const stats = familyStore.getStats();
    const prevPanel = root.querySelector('.fc-panel');
    const savedPos = prevPanel
      ? {
          left: prevPanel.style.left,
          top: prevPanel.style.top,
          right: prevPanel.style.right,
          bottom: prevPanel.style.bottom,
        }
      : null;

    if (uiState.minimized) {
      root.innerHTML = `
        <button type="button" class="fc-fab" id="fc-fab-btn" title="Open FC AutoFill">
          <span>FC AutoFill</span>
          <span class="fc-fab-badge">${stats.totalCount}</span>
        </button>
      `;
      const fab = root.querySelector('#fc-fab-btn');
      fab.addEventListener('click', () => {
        uiState.minimized = false;
        render();
      });
      return;
    }

    root.innerHTML = `
      <div class="fc-panel" id="fc-panel">
        <div class="fc-header" id="fc-drag-handle">
          <div class="fc-brand">
            <div class="fc-logo">FC</div>
            <div class="fc-title-wrap">
              <div class="fc-title">FC AutoFill Helper</div>
              <div class="fc-subtitle">fc.bhata.gov.bd · Zero-Cost OCR</div>
            </div>
          </div>
          <div class="fc-header-actions">
            <button type="button" class="fc-icon-btn" data-action="minimize" title="Minimize">−</button>
          </div>
        </div>

        <div class="fc-stats-bar">
          <span>Household</span>
          <div class="fc-stat-pills">
            <span class="fc-pill">Total: ${stats.totalCount}</span>
            <span class="fc-pill">M: ${stats.maleCount}</span>
            <span class="fc-pill">F: ${stats.femaleCount}</span>
            <span class="fc-pill">Kids: ${stats.childrenCount}</span>
          </div>
        </div>

        <div class="fc-tabs">
          <button type="button" class="fc-tab ${uiState.activeTab === 'scan' ? 'active' : ''}" data-action="tab" data-tab="scan">1. Scan (${stats.totalCount})</button>
          <button type="button" class="fc-tab ${uiState.activeTab === 'fill' ? 'active' : ''}" data-action="tab" data-tab="fill">2. Fill Step</button>
          <button type="button" class="fc-tab ${uiState.activeTab === 'settings' ? 'active' : ''}" data-action="tab" data-tab="settings">3. Settings</button>
        </div>

        <div class="fc-body">
          ${
            uiState.toast
              ? `<div class="fc-toast fc-toast-${esc(uiState.toast.type)}">${esc(uiState.toast.text)}</div>`
              : ''
          }
          ${
            uiState.activeTab === 'scan'
              ? renderScanTab()
              : uiState.activeTab === 'fill'
              ? renderFillTab()
              : renderSettingsTab()
          }
        </div>

        <input type="file" accept="image/*" id="fc-file-gallery" class="fc-hidden" />
        <input type="file" accept="image/*" capture="environment" id="fc-file-camera" class="fc-hidden" />
      </div>
    `;

    const panel = root.querySelector('#fc-panel');
    if (savedPos && savedPos.left) {
      panel.style.left = savedPos.left;
      panel.style.top = savedPos.top;
      panel.style.right = savedPos.right;
      panel.style.bottom = savedPos.bottom;
    }
    makeDraggable(root.querySelector('#fc-drag-handle'), panel);
    bindEvents();
  }

  let pendingPick = null;

  function bindEvents() {
    const fileGallery = root.querySelector('#fc-file-gallery');
    const fileCamera = root.querySelector('#fc-file-camera');

    const onFileChange = (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (file && pendingPick) {
        const { uid, side } = pendingPick;
        pendingPick = null;
        handleImagePick(uid, side, file);
      }
    };
    fileGallery.addEventListener('change', onFileChange);
    fileCamera.addEventListener('change', onFileChange);

    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;

      if (action === 'minimize') {
        uiState.minimized = true;
        render();
      } else if (action === 'tab') {
        uiState.activeTab = btn.dataset.tab;
        render();
      } else if (action === 'add-member') {
        const m = familyStore.addMember();
        uiState.expandedCards.add(m.uid);
        render();
      } else if (action === 'remove-member') {
        familyStore.removeMember(btn.dataset.uid);
      } else if (action === 'reset-family') {
        familyStore.resetFamily();
        uiState.expandedCards = new Set([familyStore.getCardholder().uid]);
        setToast('info', 'Started a fresh family session.');
      } else if (action === 'toggle-edit') {
        const uid = btn.dataset.uid;
        if (uiState.expandedCards.has(uid)) uiState.expandedCards.delete(uid);
        else uiState.expandedCards.add(uid);
        render();
      } else if (action === 'set-field') {
        familyStore.updateMember(btn.dataset.uid, { [btn.dataset.field]: btn.dataset.val });
      } else if (action === 'pick-img') {
        pendingPick = { uid: btn.dataset.uid, side: btn.dataset.side };
        (btn.dataset.mode === 'camera' ? fileCamera : fileGallery).click();
      } else if (action === 'scan-member') {
        handleScanMember(btn.dataset.uid);
      } else if (action === 'toggle-key') {
        uiState.showApiKey = !uiState.showApiKey;
        render();
      } else if (action === 'save-settings') {
        setToast('success', 'Settings saved locally on this device.');
      } else if (action === 'fill-current') {
        const tab = typeof getCurrentPortalTab === 'function' ? getCurrentPortalTab() : null;
        if (typeof onFillStep === 'function') {
          const msg = onFillStep(tab);
          if (msg) setToast(msg.type || 'info', msg.text || String(msg));
        } else {
          setToast('info', 'Auto-fill engine will be connected in Phase 4.');
        }
      } else if (action === 'fill-step') {
        const tab = Number(btn.dataset.tab);
        if (typeof onFillStep === 'function') {
          const msg = onFillStep(tab);
          if (msg) setToast(msg.type || 'info', msg.text || String(msg));
        } else {
          setToast('info', `Step trigger (tab ${tab}) ready — Vue auto-filler connects in Phase 4.`);
        }
      }
    });

    // Live inline editing without losing focus on keystroke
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
      el.addEventListener('change', (e) => {
        const key = e.target.dataset.setting;
        const val = e.target.type === 'number' ? Number(e.target.value) || 0 : e.target.value.trim();
        familyStore.updateSettings({ [key]: val });
      });
    });
  }

  familyStore.subscribe(() => render());
  render();

  return {
    refresh: render,
    setToast,
    destroy: () => host.remove(),
  };
}
