import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const GITHUB_USER = 'mahmudulhasanbhuiya3-creator';
const REPO_NAME = 'fc-autofill';
const PAGES_BASE = `https://${GITHUB_USER}.github.io/${REPO_NAME}`;

const isWatch = process.argv.includes('--watch');
const distDir = path.resolve('dist');
const docsDir = path.resolve('docs');
fs.mkdirSync(distDir, { recursive: true });
fs.mkdirSync(docsDir, { recursive: true });

const buildOptions = {
  entryPoints: ['src/index.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome90', 'safari14', 'firefox90'],
  charset: 'utf8',
  outfile: 'dist/fc-autofill.min.js',
  legalComments: 'none',
};

function escHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function writeBookmarklets() {
  const code = fs.readFileSync('dist/fc-autofill.min.js', 'utf8').trim();
  const inlineBookmarklet = `javascript:${encodeURIComponent(code)}`;
  fs.writeFileSync('dist/bookmarklet-inline.txt', inlineBookmarklet, 'utf8');

  const loaderTemplate =
    `javascript:(()=>{try{localStorage.setItem('fc_autofill_active_v1','1');}catch{}` +
    `const u='${PAGES_BASE}/fc-autofill.min.js?t='+Date.now();` +
    `const s=document.createElement('script');s.src=u;document.head.appendChild(s);})();`;
  fs.writeFileSync('dist/bookmarklet-loader.txt', loaderTemplate, 'utf8');
  fs.copyFileSync('dist/fc-autofill.min.js', 'docs/fc-autofill.min.js');

  // Auto-reloading Userscript (Tampermonkey / Violentmonkey / Edge / Firefox / Kiwi)
  // Stays on top across every page refresh until the user clicks the ✕ Exit button.
  const userscript = `// ==UserScript==
// @name         FC AutoFill Helper (fc.bhata.gov.bd)
// @namespace    ${PAGES_BASE}/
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
  s.src = '${PAGES_BASE}/fc-autofill.min.js?t=' + Date.now();
  document.head.appendChild(s);
})();
`;
  fs.writeFileSync('dist/fc-autofill.user.js', userscript, 'utf8');
  fs.writeFileSync('docs/fc-autofill.user.js', userscript, 'utf8');

  // Unpacked Chrome Extension (dist/extension/) for true hard-refresh persistence
  const extDir = path.join(distDir, 'extension');
  fs.mkdirSync(extDir, { recursive: true });
  const manifest = {
    manifest_version: 3,
    name: 'FC AutoFill Helper',
    version: '1.1.0',
    description: 'Keeps FC AutoFill Helper on top of fc.bhata.gov.bd across refreshes until ✕ Exit is clicked.',
    content_scripts: [
      {
        matches: ['https://fc.bhata.gov.bd/*', 'http://fc.bhata.gov.bd/*'],
        js: ['loader.js'],
        run_at: 'document_idle',
      },
    ],
    web_accessible_resources: [
      {
        resources: ['fc-autofill.min.js'],
        matches: ['https://fc.bhata.gov.bd/*', 'http://fc.bhata.gov.bd/*'],
      },
    ],
  };
  const extLoader = `(() => {
  try {
    if (localStorage.getItem('fc_autofill_active_v1') === '0') return;
  } catch {}
  if (document.getElementById('fc-autofill-host')) return;
  const s = document.createElement('script');
  s.src = chrome.runtime.getURL('fc-autofill.min.js');
  (document.head || document.documentElement).appendChild(s);
})();
`;
  fs.writeFileSync(path.join(extDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  fs.writeFileSync(path.join(extDir, 'loader.js'), extLoader, 'utf8');
  fs.copyFileSync('dist/fc-autofill.min.js', path.join(extDir, 'fc-autofill.min.js'));

  const kb = (Buffer.byteLength(code, 'utf8') / 1024).toFixed(2);

  // One-click Copy / Drag installer page hosted on GitHub Pages (docs/index.html)
  const installHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>FC AutoFill — Bookmarklet Installer</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f8fafc; color: #0f172a; max-width: 720px; margin: 28px auto; padding: 0 16px; line-height: 1.5; }
  .card { background: #fff; border: 1px solid #cbd5e1; border-radius: 14px; padding: 20px; margin-bottom: 16px; box-shadow: 0 2px 10px rgba(15,23,42,0.05); }
  h1 { color: #1c3b68; margin: 0 0 6px; font-size: 22px; }
  h2 { color: #1c3b68; margin: 0 0 8px; font-size: 16px; }
  .btn { display: inline-block; background: #1c3b68; color: #fff; text-decoration: none; font-weight: 700; padding: 11px 18px; border-radius: 10px; border: none; cursor: pointer; font-size: 14px; }
  .btn-emerald { background: #059669; }
  .muted { color: #475569; font-size: 13px; }
  textarea { width: 100%; height: 68px; font-family: monospace; font-size: 12px; padding: 9px; border-radius: 8px; border: 1px solid #cbd5e1; box-sizing: border-box; margin: 10px 0; background: #f8fafc; }
  code { background: #f1f5f9; padding: 2px 6px; border-radius: 5px; font-size: 12px; }
</style>
</head>
<body>
  <div class="card">
    <h1>FC AutoFill Helper (${kb} KB)</h1>
    <p class="muted">Zero-install bookmarklet for <code>fc.bhata.gov.bd</code>. Auto-updates whenever you push to GitHub.</p>
  </div>

  <div class="card">
    <h2>1. Copy This Tiny Bookmarklet (Recommended)</h2>
    <p class="muted">On Android Tablet: tap <strong>Copy Loader Bookmarklet</strong>, edit any Chrome bookmark, name it <code>FC</code>, and paste into the URL field.<br/>On PC Chrome: drag the green <strong>FC AutoFill</strong> button to your Bookmarks Bar.</p>
    <p style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
      <a class="btn btn-emerald" href="${escHtml(loaderTemplate)}">FC AutoFill</a>
      <button class="btn" onclick="copyText('loader-code', this)">Copy Loader Bookmarklet</button>
    </p>
    <textarea id="loader-code" readonly>${escHtml(loaderTemplate)}</textarea>
  </div>

  <div class="card">
    <h2>2. Auto-Stay on Refresh (Recommended for PC / Firefox / Edge / Kiwi)</h2>
    <p class="muted">Install the 1-click Userscript (with Tampermonkey or Violentmonkey) so FC AutoFill automatically stays on top even after you refresh the page, until you click the <strong>✕</strong> Exit icon.</p>
    <p>
      <a class="btn btn-emerald" href="${PAGES_BASE}/fc-autofill.user.js">Install Auto-Stay Userscript</a>
    </p>
  </div>

  <div class="card">
    <h2>3. How to Launch on Chrome for Android</h2>
    <ol class="muted">
      <li>Open <code>fc.bhata.gov.bd</code> and go to your Family Card application form.</li>
      <li>Tap the <strong>Address Bar</strong> at the top (do <em>not</em> open the Bookmarks menu).</li>
      <li>Type <code>FC</code> and tap the starred <strong>★ FC</strong> bookmarklet suggestion — the floating panel opens immediately!</li>
    </ol>
  </div>

  <script>
    function copyText(id, btn) {
      const el = document.getElementById(id);
      el.select();
      navigator.clipboard?.writeText(el.value).catch(() => document.execCommand('copy'));
      const old = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => btn.textContent = old, 1500);
    }
  </script>
</body>
</html>`;
  fs.writeFileSync('dist/install.html', installHtml, 'utf8');
  fs.writeFileSync('docs/index.html', installHtml, 'utf8');

  console.log(`[build] dist/fc-autofill.min.js & docs/fc-autofill.min.js (${kb} KB)`);
  console.log(`[build] docs/index.html ready for ${PAGES_BASE}/`);
}

if (isWatch) {
  const ctx = await esbuild.context({
    ...buildOptions,
    plugins: [
      {
        name: 'post-build',
        setup(build) {
          build.onEnd((result) => {
            if (result.errors.length === 0) writeBookmarklets();
          });
        },
      },
    ],
  });
  await ctx.watch();
  console.log('[build] watching src/ for changes...');
} else {
  await esbuild.build(buildOptions);
  writeBookmarklets();
}
