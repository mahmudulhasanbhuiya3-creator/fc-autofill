// ==UserScript==
// @name         FC AutoFill Helper (fc.bhata.gov.bd)
// @namespace    https://mahmudulhasanbhuiya3-creator.github.io/fc-autofill/
// @version      1.1.0
// @description  Keeps FC AutoFill Helper docked on top across refreshes on fc.bhata.gov.bd until you click ✕ Exit.
// @match        https://fc.bhata.gov.bd/*
// @match        http://fc.bhata.gov.bd/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';
  try {
    if (localStorage.getItem('fc_autofill_active_v1') === '0') return;
  } catch {}
  if (window.__FC_AUTOFILL_UI__) return;
  const s = document.createElement('script');
  s.src = 'https://mahmudulhasanbhuiya3-creator.github.io/fc-autofill/fc-autofill.min.js?t=' + Date.now();
  document.head.appendChild(s);
})();
