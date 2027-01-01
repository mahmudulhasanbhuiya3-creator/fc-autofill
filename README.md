# FC AutoFill Helper (`fc.bhata.gov.bd`)

Lightweight, zero-install, tablet-first bookmarklet for speeding up Bangladesh Family Card / SPMS (`fc.bhata.gov.bd`) multi-member data entry using the **Gemini API Free Tier**.

---

## Build Commands

```bash
npm install
npm run build
```

This generates:
- `dist/fc-autofill.min.js` — Minified standalone bundle (~54 KB)
- `dist/bookmarklet-inline.txt` — 100% self-contained bookmarklet (no hosting needed; works even if strict CSP blocks external scripts)
- `dist/bookmarklet-loader.txt` — Tiny 1-line loader bookmarklet (for GitHub Pages hosting)
- `dist/install.html` — One-click Copy / Drag-to-Bookmarks installer page

---

## Setup on Your Android Tablet (Zero App Install)

### Option A — Hosted Loader Bookmarklet (Recommended for Easy Updates)
1. Create a public GitHub repo (e.g. `fc-autofill`), push `dist/fc-autofill.min.js` (and `dist/install.html`), and enable **Settings → Pages**.
2. Open `dist/bookmarklet-loader.txt` and replace `YOUR_USERNAME` with your GitHub username.
3. On your tablet's Chrome browser, bookmark any page, edit the bookmark, set:
   - **Name:** `FC`
   - **URL:** paste the loader bookmarklet string.

### Option B — Self-Contained Bookmarklet (Zero Hosting)
1. Open `dist/install.html` on your tablet (or open `dist/bookmarklet-inline.txt`) and copy the entire `javascript:...` string.
2. Bookmark any page in Chrome Android → tap **Edit** → set **Name** to `FC` and paste into **URL**.

### Crucial Chrome Android Tip: How to Launch It
On Chrome for Android, tapping a bookmarklet from the Bookmarks menu does not run it. Instead:
1. Open **`fc.bhata.gov.bd`** and navigate to a Family Card form.
2. Tap the **Address Bar** at the top.
3. Type **`FC`** (your bookmark name) and tap the starred **FC** suggestion.
4. The floating **FC AutoFill Helper** panel appears immediately!

---

## First-Time Configuration (1 Minute)
1. Get a free Gemini API key at **https://aistudio.google.com/apikey** (no credit card required).
2. In the floating panel, open **3. Settings**, paste your key, and tap **Save Settings**.
   - Default model: `gemini-2.5-flash-lite` (fastest & highest free-tier quota; switch to `gemini-2.5-flash` if you ever want extra OCR accuracy).
   - Confirm your defaults: Present Post Code `1400`, Bank Branch `Narayanganj Branch`, Cash Usage Food `2500`.

---

## Daily Workflow (~20 Families/Day)
1. Open **1. Scan** tab → tap **New Family** for each new household.
2. **Member 1 (Cardholder — Female):** Tap **Cam** (or **Gallery**) for **NID Front** & **NID Back** → tap **Scan Document (Free Tier)**. Quickly verify the transliterated English father/mother names and trimmed Permanent Address.
3. **Relatives (Members 2, 3, …):** Tap **+ Add Member**, choose **NID** or **Birth Cert**, capture/upload photo(s), and tap **Scan Document**. The Household bar automatically counts `Total`, `Male`, `Female`, and `Kids (<18)`.
4. Switch to **2. Fill Step** tab as you move through the portal:
   - **Step 1 (Verification):** Tap **Auto-Fill Step 1** → click Verify/Next.
   - **Step 2 (Personal Info):** Tap **Auto-Fill Step 2** → type Mobile Number → Next.
   - **Step 3 (Photos):** Take/upload photos manually → Next.
   - **Step 4 (Contact Info):** Tap **Auto-Fill Step 4** (Present Post Code `1400`, Present Address empty, Permanent Address & Post Code from NID back) → check location dropdowns → Next.
   - **Step 5 (Family Details):** Tap **Auto-Fill Step 5** (auto-fills Male/Female counts, Hijra/Abroad `0`, DSS `No`, MFS `No account`) → Next.
   - **Step 6 (Bank / MFS):** Tap **Auto-Fill Step 6** (`Self` + `Narayanganj Branch`) → Next.
   - **Step 7 (Eligibility):** Tap **Auto-Fill Step 7** (fills Household Size, Children, housing/utility defaults & 5 durable assets) → pick Land/Education/Rooms/extra assets → Next.
   - **Step 8 (Family Members):** Tap **Auto-Fill Step 8** (fills Member 1 unlocked defaults + Members 2+ from scanned NID/BRN, leaving relatives' Student box untouched) → pick Relationship/Education/Profession → Next.
   - **Step 9 (Cash Usage):** Tap **Auto-Fill Step 9** (`Food = 2500`, others `0`) → review & Submit!
