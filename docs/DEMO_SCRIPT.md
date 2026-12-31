# KavachLens 60-Second Hackathon Demo Script

Use this repeatable sequence when pitching or demonstrating KavachLens live to security reviewers and hackathon judges. Ensure `npm run preview` (local offline fallback) or the production URL (`https://kavachlens.cybersecuritytool.workers.dev/`) is preloaded in a tab so the core flow does not rely on venue Wi-Fi.

---

## Pre-Flight Checklist (30 Seconds Before Demo)

- Run locally if venue network is unreliable:
  ```bash
  npm run build
  npm run preview -- --host 127.0.0.1 --port 4173
  ```
- Open DevTools **Network** tab (optional proof slide) to show zero requests during triage scans under `Content-Security-Policy: connect-src 'none'`.
- Keep Tab 1 (`Scanner Lab`) active and loaded cleanly.

---

## 60-Second Judge Walkthrough

### 0:00 – 0:12 · Realistic Indian Phishing Triage (`Fake KYC · Homoglyph`)
1. Point out the explicit scope framing under the gauge:
   > *"KavachLens is local heuristic triage — never an antivirus or sender authenticator."*
2. Tap **`Fake KYC · Homoglyph`** in Tab 1.
3. Highlight:
   - Verdict updates immediately to **`HIGH-RISK SIGNALS`** (`100/100`) — never synthetic `"SAFE"`.
   - Inline transcript highlights show matched urgency wording alongside Cyrillic homoglyph `U+0456` (`sbі-kyc-update.top`) in exact UTF-16 spans.
   - **URL Anatomy Dissector** slices protocol (`http:`), apex spoof (`sbi-kyc-update.top`), or spoofed subdomain (`sub (spoof): sbi`) when subdomains impersonate banks.

### 0:12 – 0:24 · Hard Negative & Context-Cue Discipline (`Legit Bank Debit`)
1. Tap **`Legit Bank Debit`**.
2. Point out the deliberate verdict wording: **`NO KNOWN SIGNALS`** (`0/100`), **not** `"Verified Safe"`.
3. Show the **Observed Context Cues — Unverified** card: TRAI DLT-style header formats (`VM-SBIINB`) and known bank domain formats are explicitly marked **"Unverified Context Cue — Sender Not Authenticated."** If a scammer pairs a fake DLT prefix with an evil URL or `.apk`, trust signals are overridden immediately.

### 0:24 – 0:36 · Local File & APK X-Ray + Bounded Size Guard
1. Switch Tab 1 to **`File / APK X-Ray`** and tap **`Fake E-Challan .pdf.apk`**.
2. Point out that header bytes + pure-JS ZIP Central Directory parsing detect `AndroidManifest.xml`, `classes.dex`, double-extension masquerading (`.pdf.apk`), and Web Crypto `SHA-256` completely offline.
3. Point to the global header pill and explain **files `>25 MB`**: KavachLens reads only bounded `file.slice()` magic + tail EOCD bytes and displays **`INSPECTION LIMITED`**, never faking a clean scan.

### 0:36 – 0:46 · Cross-Tab 3D Attack Path & Transparent Benchmarks
1. Open **Tab 2 (`3D Attack Path`)**: show that the header pill and all 5 stages stay synchronized with the active File (or Message) scan, rendering concrete mitigation cards on `CRITICAL`/`TRIGGERED` stages (or switch to **`2D Lite Mode`** for low-power hardware).
2. Open **Tab 3 (`Rules & Eval Lab`)**: toggle **`Development Corpus (N=60)`** vs. **`Held-Out Benchmark (N=36)`**, explicitly noting synthetic origins and genuine misses (`25%` recall on pure Devanagari Hindi in the held-out set) alongside `0%` false-positive rate on hard negatives.

### 0:46 – 1:00 · Victim-First India Action Kit & Explicit Handoff Boundary
1. Open **Tab 4 (`Action Kit`)**: point out the pre-populated inspected filename + `SHA-256` fingerprint in the NCRP complaint summary.
2. Toggle **`NCRP-Safe Redaction: ON`**: special symbols (`#$^*@`) are cleanly sanitized, `scammer@ybl` converts to `scammer at ybl`, URLs defang (`hxxps://` + `[.]`), while Indian decimals like `Rs. 2,500.00` remain intact in both preview and **`Download .txt Report`**.
3. Conclude with **1930 / cybercrime.gov.in / Chakshu** and the **English / हिन्दी / Hinglish** WhatsApp alert generator, noting that external links only open when explicitly clicked by the user.
