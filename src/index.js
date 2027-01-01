import { mountOverlay } from './ui/panel.js';
import { familyStore } from './state/familyStore.js';
import { STORAGE_KEYS } from './schema/portalMap.js';
import { getActivePortalTab } from './filler/vueBridge.js';
import { fillPortalTab } from './filler/stepFillers.js';

(() => {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE, '1');
  } catch {
    // ignore storage errors
  }

  if (window.__FC_AUTOFILL_UI__) {
    window.__FC_AUTOFILL_UI__.refresh();
    return;
  }

  let tabTimer = null;
  let bodyObserver = null;
  let exited = false;

  const ui = mountOverlay({
    getCurrentPortalTab: () => getActivePortalTab(),
    onFillStep: (tab) => fillPortalTab(tab, familyStore),
    onExit: () => {
      exited = true;
      if (tabTimer) clearInterval(tabTimer);
      if (bodyObserver) bodyObserver.disconnect();
      ui.destroy();
      delete window.__FC_AUTOFILL_UI__;
    },
  });

  // Watch active portal tab changes so "Fill Step" banner updates live when user clicks Next Step
  let lastTab = getActivePortalTab();
  tabTimer = setInterval(() => {
    if (exited) return;
    const cur = getActivePortalTab();
    if (cur !== lastTab) {
      lastTab = cur;
      ui.refresh();
    }
  }, 800);

  // Guard against SPA route/DOM resets removing the host element while active
  if (typeof MutationObserver !== 'undefined' && document.body) {
    bodyObserver = new MutationObserver(() => {
      if (exited) return;
      if (!document.getElementById('fc-autofill-host')) {
        const host = document.createElement('div');
        // Re-mount cleanly if portal wiped body children
        bodyObserver.disconnect();
        if (tabTimer) clearInterval(tabTimer);
        delete window.__FC_AUTOFILL_UI__;
        void host;
        const fresh = mountOverlay({
          getCurrentPortalTab: () => getActivePortalTab(),
          onFillStep: (tab) => fillPortalTab(tab, familyStore),
          onExit: () => {
            exited = true;
            fresh.destroy();
            delete window.__FC_AUTOFILL_UI__;
          },
        });
        window.__FC_AUTOFILL_UI__ = fresh;
      }
    });
    bodyObserver.observe(document.body, { childList: true });
  }

  window.__FC_AUTOFILL_UI__ = ui;
})();
