(() => {
  try {
    if (localStorage.getItem('fc_autofill_active_v1') === '0') return;
  } catch {}
  if (document.getElementById('fc-autofill-host')) return;
  const s = document.createElement('script');
  s.src = chrome.runtime.getURL('fc-autofill.min.js');
  (document.head || document.documentElement).appendChild(s);
})();
