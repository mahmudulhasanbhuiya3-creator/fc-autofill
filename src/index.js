import { mountOverlay } from './ui/panel.js';
import { familyStore } from './state/familyStore.js';
import { getActivePortalTab } from './filler/vueBridge.js';
import { fillPortalTab } from './filler/stepFillers.js';

(() => {
  if (window.__FC_AUTOFILL_UI__) {
    window.__FC_AUTOFILL_UI__.refresh();
    return;
  }

  const ui = mountOverlay({
    getCurrentPortalTab: () => getActivePortalTab(),
    onFillStep: (tab) => fillPortalTab(tab, familyStore),
  });

  // Watch active portal tab changes so "Fill Step" banner updates live when user clicks Next Step
  let lastTab = getActivePortalTab();
  setInterval(() => {
    const cur = getActivePortalTab();
    if (cur !== lastTab) {
      lastTab = cur;
      ui.refresh();
    }
  }, 800);

  window.__FC_AUTOFILL_UI__ = ui;
})();
