/**
 * Docked Top Toolbar UI mounted inside an isolated Shadow DOM.
 * Simple 3-action workflow:
 *   1. Upload Cardholder (multi-file: NID Front + optional Back) -> auto-scans
 *   2. Upload Other Members (multi-file: all other family NIDs/BRNs) -> auto-scans in 1 call
 *   3. Click "Fill Step X" on every portal step
 *
 * Pushes document.body down cleanly so nothing overlaps the portal header or bottom Next buttons.
 */

import { GEMINI_FALLBACK_MODELS, PORTAL_TABS } from '../schema/portalMap.js';
import { compressImageFile } from '../services/imageCompress.js';
import { scanCardholderWithGemini, scanOtherMembersWithGemini } from '../services/geminiOcr.js';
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

  const originalBodyPaddingTop = document.body.style.paddingTop || '';

  const uiState = {
    collapsed: false,
    drawer: null, // null | 'review' | 'settings'
    busy: null, // null | 'cardholder' | 'members'
    status: null, // { type: 'info'|'success'|'warn'|'error', text: string }
    showApiKey: false,
    lastModelUsed: null,
  };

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
    setStatus('warn', 'Paste your free Gemini API key first, then upload photos.');
    setTimeout(() => {
      const keyInput = root.querySelector('[data-setting="geminiApiKey"]');
      if (keyInput) keyInput.focus();
    }, 30);
    return false;
  }

  async function compressFiles(fileList) {
    const files = Array.from(fileList || []);
    const compressed = [];
    for (const file of files) {
      compressed.push(await compressImageFile(file));
    }
    return compressed;
  }

  async function handleCardholderFiles(fileList) {
    if (!fileList || fileList.length === 0) return;
    if (!ensureApiKeyOrPrompt()) return;

    uiState.busy = 'cardholder';
    uiState.drawer = null;
    setStatus('info', `Compressing & scanning Cardholder (${fileList.length} photo${fileList.length > 1 ? 's' : ''})...`);

    try {
      const images = await compressFiles(fileList);
      const { member, modelUsed, missingBack } = await scanCardholderWithGemini({
        apiKey: familyStore.settings.geminiApiKey,
        images,
      });

      familyStore.setCardholderFromScan(member);
      uiState.lastModelUsed = modelUsed;
      uiState.busy = null;

      const displayName = member.nameEn || member.nameBn || 'Cardholder';
      if (missingBack) {
        setStatus(
          'warn',
          `Cardholder scanned (${displayName}) via ${modelUsed}. NID back missing — Permanent Address left blank. Now upload Other Members or click Fill.`
        );
      } else {
        setStatus(
          'success',
          `Cardholder scanned (${displayName}) via ${modelUsed}. Now upload Other Members or click Fill.`
        );
      }
    } catch (err) {
      uiState.busy = null;
      setStatus('error', err.message || 'Could not scan Cardholder photo(s).');
    }
  }

  async function handleOtherMemberFiles(fileList) {
    if (!fileList || fileList.length === 0) return;
    if (!ensureApiKeyOrPrompt()) return;

    uiState.busy = 'members';
    uiState.drawer = null;
    setStatus(
      'info',
      `Compressing & scanning ${fileList.length} member photo${fileList.length > 1 ? 's' : ''} in 1 batch call...`
    );

    try {
      const images = await compressFiles(fileList);
      const { members, modelUsed } = await scanOtherMembersWithGemini({
        apiKey: familyStore.settings.geminiApiKey,
        images,
      });

      if (members.length === 0) {
        uiState.busy = null;
        setStatus('warn', 'No member details detected from those photos. Try clearer images.');
        return;
      }

      familyStore.setOtherMembersFromBatch(members, { append: false });
      uiState.lastModelUsed = modelUsed;
      uiState.busy = null;

      setStatus(
        'success',
        `Extracted ${members.length} other member${members.length > 1 ? 's' : ''} (Total: ${familyStore.members.length}) via ${modelUsed}. Click Fill on each step!`
      );
    } catch (err) {
      uiState.busy = null;
      setStatus('error', err.message || 'Could not scan family member photo(s).');
    }
  }

  function renderMemberCard(member, idx) {
    const age = calculateAge(member.dob);
    const ageBadge = age !== null ? `${age}y${age < 18 ? ' · Child' : ''}` : '';
    const missingAddr = member.isSelf && member.scanned && !member.permanentAddress;

    return `
      <div class="fc-card" data-uid="${esc(member.uid)}">
        <div class="fc-card-head">
          <div class="fc-card-title">
            <span>${member.isSelf ? '1. Cardholder (Self)' : `${idx + 1}. Member`}</span>
            <span class="fc-badge ${member.scanned ? 'fc-badge-success' : 'fc-badge-muted'}">
              ${member.scanned ? 'Scanned' : 'Empty'}
            </span>
            ${ageBadge ? `<span class="fc-badge fc-badge-primary">${esc(ageBadge)}</span>` : ''}
            ${missingAddr ? `<span class="fc-badge fc-badge-warn">No NID Back</span>` : ''}
          </div>
          ${
            member.isSelf
              ? ''
              : `<button type="button" class="fc-btn fc-btn-danger-ghost" data-action="remove-member" data-uid="${esc(member.uid)}">Remove</button>`
          }
        </div>

        ${
          member.isSelf
            ? ''
            : `
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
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
            <input class="fc-input" data-edit="idNumber" data-uid="${esc(member.uid)}" value="${esc(member.idNumber)}" placeholder="NID / BRN" />
          </div>
          <div class="fc-field">
            <label class="fc-label">DOB (DD/MM/YYYY)</label>
            <input class="fc-input" data-edit="dob" data-uid="${esc(member.uid)}" value="${esc(member.dob)}" placeholder="28/12/1992" />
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
              <input class="fc-input" data-edit="permanentAddress" data-uid="${esc(member.uid)}" value="${esc(member.permanentAddress)}" placeholder="Blank if NID back not uploaded" />
            </div>
            <div class="fc-field">
              <label class="fc-label">Permanent Post Code</label>
              <input class="fc-input" data-edit="postCode" data-uid="${esc(member.uid)}" value="${esc(member.postCode)}" placeholder="1400" />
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

    return `
      <div class="fc-drawer">
        <div class="fc-drawer-inner">
          <div class="fc-drawer-head">
            <div class="fc-drawer-title">
              <span>Scanned Family Data</span>
              <div class="fc-stat-pills">
                <span class="fc-pill">Total: ${stats.totalCount}</span>
                <span class="fc-pill">M: ${stats.maleCount}</span>
                <span class="fc-pill">F: ${stats.femaleCount}</span>
                <span class="fc-pill">Kids: ${stats.childrenCount}</span>
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="fc-btn fc-btn-outline" data-action="add-member">+ Add Blank</button>
              <button type="button" class="fc-btn fc-btn-outline" data-action="reset-family">New Family</button>
              <button type="button" class="fc-btn fc-btn-primary" data-action="close-drawer">Done</button>
            </div>
          </div>

          <div class="fc-card-grid">
            ${familyStore.members.map((m, idx) => renderMemberCard(m, idx)).join('')}
          </div>

          <div class="fc-card">
            <div class="fc-card-title">Direct Step Fill (Optional)</div>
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
                  <input class="fc-input" type="${uiState.showApiKey ? 'text' : 'password'}" data-setting="geminiApiKey" value="${esc(s.geminiApiKey)}" placeholder="AIza..." />
                  <button type="button" class="fc-btn fc-btn-outline" data-action="toggle-key">
                    ${uiState.showApiKey ? 'Hide' : 'Show'}
                  </button>
                </div>
                <span class="fc-help">
                  Auto fallback order: ${esc(GEMINI_FALLBACK_MODELS.join(' → '))}. Saved locally in this browser only.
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
    const otherCount = Math.max(0, familyStore.members.length - 1);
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
      : 'Fill Active Step';

    const cardBtnText =
      uiState.busy === 'cardholder'
        ? 'Scanning Cardholder...'
        : cardholder.scanned
        ? `Cardholder ✓`
        : 'Upload Cardholder';

    const membersBtnText =
      uiState.busy === 'members'
        ? 'Scanning Members...'
        : otherCount > 0
        ? `Members (${otherCount}) ✓`
        : 'Upload Members';

    root.innerHTML = `
      <div class="fc-dock" id="fc-dock">
        <div class="fc-bar" id="fc-bar">
          <div class="fc-bar-left">
            <div class="fc-logo">FC</div>
            <div class="fc-brand-text">
              <div class="fc-brand-title">FC AutoFill</div>
              <div class="fc-brand-sub">${
                cardholder.scanned
                  ? esc(cardholder.nameEn || cardholder.nameBn || 'Cardholder ready')
                  : '1. Cardholder → 2. Members → Fill'
              }</div>
            </div>
          </div>

          <div class="fc-bar-actions">
            <button type="button" class="fc-action-btn ${cardholder.scanned ? 'done' : ''}" data-action="upload-cardholder" ${
              uiState.busy ? 'disabled' : ''
            } title="Upload Cardholder NID Front (+ optional Back)">
              <span class="fc-step-dot">1</span>
              <span>${esc(cardBtnText)}</span>
            </button>

            <button type="button" class="fc-action-btn ${otherCount > 0 ? 'done' : ''}" data-action="upload-members" ${
              uiState.busy ? 'disabled' : ''
            } title="Upload all other family members' NID / Birth Certificate photos at once">
              <span class="fc-step-dot">2</span>
              <span>${esc(membersBtnText)}</span>
            </button>

            <button type="button" class="fc-fill-btn" data-action="fill-current" ${
              uiState.busy || (detectedInfo && !detectedInfo.autoFillable) ? 'disabled' : ''
            }>
              ⚡ ${esc(fillLabel)}
            </button>
          </div>

          <div class="fc-bar-right">
            <button type="button" class="fc-icon-btn ${uiState.drawer === 'review' ? 'active' : ''}" data-action="toggle-review" title="Review / Edit Scanned Data">
              Review (${stats.totalCount})
            </button>
            <button type="button" class="fc-icon-btn ${uiState.drawer === 'settings' ? 'active' : ''}" data-action="toggle-settings" title="API Key & Settings">
              ⚙
            </button>
            <button type="button" class="fc-icon-btn" data-action="collapse" title="Hide Bar">
              ▲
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

        ${uiState.drawer === 'review' ? renderReviewDrawer(detectedTab) : ''}
        ${uiState.drawer === 'settings' ? renderSettingsDrawer() : ''}

        <input type="file" accept="image/*" multiple id="fc-input-cardholder" class="fc-hidden" />
        <input type="file" accept="image/*" multiple id="fc-input-members" class="fc-hidden" />
      </div>
    `;

    syncBodyOffset();
    bindEvents();
  }

  function bindEvents() {
    const cardInput = root.querySelector('#fc-input-cardholder');
    const membersInput = root.querySelector('#fc-input-members');

    if (cardInput) {
      cardInput.addEventListener('change', (e) => {
        const files = e.target.files;
        e.target.value = '';
        handleCardholderFiles(files);
      });
    }

    if (membersInput) {
      membersInput.addEventListener('change', (e) => {
        const files = e.target.files;
        e.target.value = '';
        handleOtherMemberFiles(files);
      });
    }

    root.querySelectorAll('[data-action]').forEach((el) => {
      el.addEventListener('click', () => {
        const action = el.dataset.action;

        if (action === 'expand') {
          uiState.collapsed = false;
          render();
        } else if (action === 'collapse') {
          uiState.collapsed = true;
          uiState.drawer = null;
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
        } else if (action === 'upload-cardholder') {
          if (ensureApiKeyOrPrompt() && cardInput) cardInput.click();
        } else if (action === 'upload-members') {
          if (ensureApiKeyOrPrompt() && membersInput) membersInput.click();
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
        } else if (action === 'add-member') {
          familyStore.addMember();
        } else if (action === 'remove-member') {
          familyStore.removeMember(el.dataset.uid);
        } else if (action === 'reset-family') {
          familyStore.resetFamily();
          setStatus('info', 'Cleared previous family. Ready for a new family.');
        } else if (action === 'set-field') {
          familyStore.updateMember(el.dataset.uid, { [el.dataset.field]: el.dataset.val });
        } else if (action === 'toggle-key') {
          uiState.showApiKey = !uiState.showApiKey;
          render();
        }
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
      el.addEventListener('change', (e) => {
        const key = e.target.dataset.setting;
        const val = e.target.type === 'number' ? Number(e.target.value) || 0 : e.target.value.trim();
        familyStore.updateSettings({ [key]: val });
        if (key === 'geminiApiKey' && val) {
          setStatus('success', 'API key saved locally. You can now upload Cardholder & Member photos.');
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
