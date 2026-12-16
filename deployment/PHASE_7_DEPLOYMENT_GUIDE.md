# Phase 7 Deployment Guide — FilesDad (`https://filesdad.com`)

> **Status:** Preparation only. No repository has been pushed, no Cloudflare Pages project has been created, and no Hostinger nameservers or DNS records have been modified.

---

## 1. Architecture Summary for Hosting

- **Application type:** 100% static Next.js App Router export (`output: "export"`, `trailingSlash: true`).
- **Processing model:** Client-side browser execution (`pdf-lib`, `pdfjs-dist` with local `/workers/pdf.worker.min.mjs`, `jszip`, HTML5 Canvas). Zero backend functions, zero database, zero file uploads.
- **Target host:** Cloudflare Pages (Free plan allows commercial and ad-supported sites with unlimited static bandwidth).

---

## 2. GitHub Repository Setup (Manual Step)

The workspace at `C:\Users\fayiq\.gemini\antigravity\scratch\fileforge` does not yet have `.git` initialized. Before connecting Cloudflare Pages:

1. Verify `.gitignore` excludes `node_modules/`, `.next/`, `out/`, `.env*`, `playwright-report/`, and `test-results/`.
2. Initialize Git and create the initial commit (only when ready):
   ```powershell
   cd C:\Users\fayiq\.gemini\antigravity\scratch\fileforge
   git init -b main
   git add .
   git commit -m "Initial FilesDad PDF tools release"
   ```
3. Create a private or public GitHub repository (e.g., `filesdad-web`) and push `main`:
   ```powershell
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

---

## 3. Cloudflare Pages Configuration

In the **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**:

| Setting | Required Value | Notes |
| :--- | :--- | :--- |
| **Production branch** | `main` | Matches GitHub default branch |
| **Framework preset** | `Next.js (Static HTML Export)` (or `None`) | Output is pure static files in `out/` |
| **Build command** | `npm run build` | Automatically runs `prebuild` (`sync-pdf-worker.mjs`) then `next build` |
| **Build output directory** | `out` | Matches `output: "export"` in `next.config.ts` |
| **Root directory** | `/` (default) | Unless placed inside a monorepo subfolder |

### Environment Variables (Cloudflare Pages → Settings → Environment variables)
Set for **Production** (and optionally Preview):

| Variable | Value |
| :--- | :--- |
| `NODE_VERSION` | `22` (or `24`; `pdfjs-dist@6.5.438` requires Node `>=22.13.0` or `>=24`) |
| `NEXT_PUBLIC_SITE_NAME` | `FilesDad` |
| `NEXT_PUBLIC_SITE_URL` | `https://filesdad.com` |
| `NEXT_PUBLIC_CONTACT_EMAIL` | `pawnedlol@proton.me` (optional override; already configured as default in `src/config/site.ts`) |

### Cloudflare Pages Compatibility Checks
- **Security Headers & CSP:** Cloudflare Pages automatically reads `out/_headers` (copied from `public/_headers`), applying `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and immutable caching + `application/javascript; charset=utf-8` on `/workers/*.mjs`.
- **PDF.js Worker:** Served locally from `/workers/pdf.worker.min.mjs` under `worker-src 'self' blob:`.
- **404 Handling & Trailing Slashes:** `out/404.html` is automatically served by Cloudflare Pages for unknown paths; `trailingSlash: true` generates `<route>/index.html` cleanly.

---

## 4. Connecting Hostinger Domain (`filesdad.com`) to Cloudflare

### Step 1: Add `filesdad.com` to Cloudflare
1. Log in to **Cloudflare Dashboard → Add a site**.
2. Enter `filesdad.com` and select the **Free** plan.
3. Cloudflare will scan existing DNS records and display **two assigned Cloudflare nameservers** (e.g., `<name1>.ns.cloudflare.com` and `<name2>.ns.cloudflare.com`).

### Step 2: Change Nameservers at Hostinger
1. Log in to **Hostinger hPanel → Domains → `filesdad.com` → DNS / Nameservers**.
2. Click **Change Nameservers → Change nameservers (Custom)**.
3. Replace Hostinger's default nameservers with the **exact two nameservers** provided by Cloudflare. Leave fields 3 and 4 blank.
4. Save changes. (If DNSSEC was previously enabled at Hostinger, disable DNSSEC at Hostinger first before switching nameservers, then re-enable via Cloudflare if desired.)

### Step 3: Propagation Expectations
- Nameserver updates typically propagate within **15 minutes to 4 hours**, though full global propagation can take up to **24–48 hours**.
- Wait until Cloudflare shows `filesdad.com` status as **Active** before finalizing SSL/redirect checks.

### Step 4: Bind Custom Domains in Cloudflare Pages
1. Open **Cloudflare Dashboard → Workers & Pages → `filesdad` → Custom domains**.
2. Click **Set up a custom domain** and add **`filesdad.com`** (Cloudflare automatically creates a proxied `CNAME` record for the apex domain pointing to `<project>.pages.dev`).
3. Add **`www.filesdad.com`** as a second custom domain so HTTPS certificates are provisioned for both hostnames and `www` requests reach Cloudflare cleanly.

### Step 5: Canonical Hostname & Redirect Strategy (Zero Redirect Loops)
- **Recommended Canonical Hostname:** **`https://filesdad.com`** (apex domain, matching `sitemap.xml`, `robots.txt`, Open Graph tags, and `<link rel="canonical">`).
- **Redirect `www.filesdad.com` → `https://filesdad.com`:**
  1. Go to **Cloudflare Dashboard → `filesdad.com` → Rules → Redirect Rules → Create rule**.
  2. Name: `Redirect www to apex`.
  3. Match: `Hostname` `equals` `www.filesdad.com`.
  4. Action: `Dynamic` redirect URL expression `concat("https://filesdad.com", http.request.uri.path)` (preserving query string if checked), Status code **`301`**.
  5. **Important:** Ensure `www.filesdad.com` is **Proxied (orange cloud)** in Cloudflare DNS and **do not** add any reverse redirect from `filesdad.com` back to `www`, preventing redirect loops.

### Step 6: HTTPS & SSL Verification
1. Go to **Cloudflare Dashboard → `filesdad.com` → SSL/TLS → Overview** and set encryption mode to **Full (strict)** (never `Flexible`, which can cause redirect loops with HTTPS enforcement).
2. Under **SSL/TLS → Edge Certificates**:
   - Enable **Always Use HTTPS**.
   - Enable **Automatic HTTPS Rewrites**.
   - Minimum TLS Version: **TLS 1.2**.
3. Verify both `https://filesdad.com` and `https://www.filesdad.com` (redirecting `301` to `https://filesdad.com`) serve a valid TLS certificate.

---

## 5. Post-Deployment Smoke-Test Checklist

Run these checks immediately after Cloudflare Pages shows `Deployment complete` and DNS is `Active`:

1. **Core Routes & Redirects:**
   - `https://filesdad.com/` returns `200 OK` with `FilesDad` branding and tagline `"Everything you need to work with files."`.
   - `http://filesdad.com/` and `https://www.filesdad.com/` redirect cleanly (`301`) to `https://filesdad.com/`.
   - `https://filesdad.com/non-existent-page` renders custom `404.html`.
2. **Headers & Static Assets:**
   - Inspect response headers on `/` (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`).
   - Verify `https://filesdad.com/workers/pdf.worker.min.mjs` returns `200 OK` with `Content-Type: application/javascript`.
   - Verify `https://filesdad.com/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, and `/icon.svg` load cleanly and contain `https://filesdad.com` (zero `example.com` or `FileForge` references).
3. **All 6 Live PDF Tools (Desktop + Phone):**
   - Test **Merge PDF**, **Split PDF** (thumbnails + range extract), **JPG to PDF**, **Rotate PDF** (thumbnails + rotation), **PDF to JPG** (ZIP download), and **Compress PDF** (Mode A & Mode B) in Chrome/Safari with DevTools Console & Network tabs open—confirm **zero console/CSP errors** and **zero file uploads** over the network.
4. **Search Console:**
   - Add `https://filesdad.com` property in Google Search Console and submit `https://filesdad.com/sitemap.xml`.

---

## 6. Rollback Instructions

- **Instant Cloudflare Pages Rollback:** Open **Cloudflare Dashboard → Workers & Pages → `filesdad` → Deployments**, find the last known-good deployment, open the `...` menu, and click **Rollback to this deployment** (takes seconds without waiting for a rebuild).
- **Git Rollback:** Revert the faulty commit locally (`git revert <commit>`) and push to `main` to trigger a clean rebuild.

---

## 7. Known Limitations & Remaining Manual Actions

### Known Limitations
- **Support Email:** Configured to `pawnedlol@proton.me` in `src/config/site.ts` and `.env.example` (can be overridden via `NEXT_PUBLIC_CONTACT_EMAIL`).
- **Cross-Browser Verification:** Automated Playwright QA ran on Chromium desktop and mobile emulation; post-deploy manual smoke checks on Safari (iOS/macOS) and Firefox are recommended.
- **Mode A PDF Compression Scope:** Preserves selectable text by optimizing object streams and standard `DCTDecode` RGB/Grayscale JPEGs (`>= 8 KB`); skips `FlateDecode` PNGs, `/SMask`, `CMYK`/`ICCBased`, and `CCITT`/`JBIG2` streams.

### Remaining Manual Actions Before Public Launch
1. Review optional Cloudflare Pages environment overrides (`NEXT_PUBLIC_CONTACT_EMAIL` already defaults to `pawnedlol@proton.me`).
2. Initialize Git (`git init`), commit, and push to GitHub.
3. Create the Cloudflare Pages project (`npm run build` / `out`, `NODE_VERSION=22` or `24`).
4. Add `filesdad.com` to Cloudflare and update nameservers in Hostinger.
5. Configure the `www` → apex `301` redirect rule and `Full (strict)` SSL in Cloudflare.
6. Run the Section 5 post-deployment smoke-test checklist and submit `sitemap.xml` to Google Search Console.
