<div align="center">

# 🛡️ KavachLens

### Local Heuristic Indian Scam Triage &amp; File Inspection

*Inspect suspicious Indian scam messages, links, and selected file structure locally. Findings are heuristic and do not authenticate a sender or guarantee safety.*

<br />

[![Live App](https://img.shields.io/badge/LIVE_DEMO-kavachlens.cybersecuritytool.workers.dev-214231?style=for-the-badge&logo=cloudflare&logoColor=DFC69B)](https://kavachlens.cybersecuritytool.workers.dev/)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Afraz_Ahamed-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/afraz-ahamed-94601442b/)

[![GitHub Afraz-Dev-Pro](https://img.shields.io/badge/GitHub-@Afraz--Dev--Pro-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Afraz-Dev-Pro)
[![GitHub tejashdarknorth-creator](https://img.shields.io/badge/GitHub-@tejashdarknorth--creator-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/tejashdarknorth-creator)
[![GitHub danishhossain12345-pixel](https://img.shields.io/badge/GitHub-@danishhossain12345--pixel-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/danishhossain12345-pixel)

<br />

![React](https://img.shields.io/badge/React-19.3-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7.1-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?style=flat-square&logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-R3F_Lazy_Loaded-000000?style=flat-square&logo=three.js&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Offline Fonts](https://img.shields.io/badge/Fonts-100%25_Offline_%40fontsource-C7A67B?style=flat-square)
![Vitest](https://img.shields.io/badge/Vitest-run_locally-6E9F18?style=flat-square&logo=vitest&logoColor=white)
![File X-Ray](https://img.shields.io/badge/File_%26_APK_X--Ray-Web_Crypto_SHA--256-7B2A3B?style=flat-square&logo=android&logoColor=white)
![Privacy](https://img.shields.io/badge/CSP-connect--src_'none'-10B981?style=flat-square&logo=security&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers_Static_Assets-F38020?style=flat-square&logo=cloudflareworkers&logoColor=white)

<br />

**[🌐 Launch Live App](https://kavachlens.cybersecuritytool.workers.dev/) · [📦 Repository](https://github.com/Afraz-Dev-Pro/KavachLens-CyberSecurity) · [👤 @Afraz-Dev-Pro](https://github.com/Afraz-Dev-Pro) · [🤝 @tejashdarknorth-creator](https://github.com/tejashdarknorth-creator) · [🤝 @danishhossain12345-pixel](https://github.com/danishhossain12345-pixel) · [💼 LinkedIn](https://www.linkedin.com/in/afraz-ahamed-94601442b/)**

**Security scope, benchmark report & judge walkthrough:** see [SECURITY.md](SECURITY.md), [docs/EVALUATION_REPORT.md](docs/EVALUATION_REPORT.md), and [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md). The UI includes a separate synthetic held-out corpus, but its independence from prior rule tuning is not independently attested here.

<br />

<img src="docs/screenshots/v2-01-scanner-overview.png" alt="KavachLens Heritage Luxury Scanner Lab Overview showing 100/100 HIGH-RISK SIGNALS Horology Risk Gauge, Local Triage Scope Banner, Scenario Chips, Mode Switcher, and URL Anatomy Dissector" width="100%" />

</div>

---

## Table of Contents

- [Why KavachLens?](#why-kavachlens)
- [Core Capabilities Matrix](#core-capabilities-matrix)
- [Privacy & Local Scan Boundary](#privacy--local-scan-boundary)
- [Feature Walkthrough & Live Screenshots](#feature-walkthrough--live-screenshots)
  - [Tab 1 — Message, URL & Homoglyph Forensics (`ScannerLab`)](#tab-1--message-url--homoglyph-forensics-scannerlab)
  - [Tab 1 — Offline File & Android APK X-Ray Mode (`fileXray.ts` + `vtLinks.ts`)](#tab-1--offline-file--android-apk-x-ray-mode-filexrayts--vtlinksts)
  - [Tab 2 — 3D Attack-Path Visualizer & 2D Lite Schematic (`ThreatScene`)](#tab-2--3d-attack-path-visualizer--2d-lite-schematic-threatscene)
  - [Tab 3 — Private-Bank Rules Calibration & Evaluation Studio (`RulesEvalLab`)](#tab-3--private-bank-rules-calibration--evaluation-studio-rulesevallab)
  - [Tab 4 — India Cyber-Response Action Kit (`IndiaActionKit`)](#tab-4--india-cyber-response-action-kit-indiaactionkit)
  - [Mobile-First Ergonomics (`375×812`)](#mobile-first-ergonomics-375812)
- [Detection Engine, Scoring & 14-Rule Catalog](#detection-engine-scoring--14-rule-catalog)
- [Development Evaluation & Honest Engineering Limits](#development-evaluation--honest-engineering-limits)
- [Design System & Accessibility Engineering](#design-system--accessibility-engineering)
- [Architecture & Project Structure](#architecture--project-structure)
- [Local Development & Verification](#local-development--verification)
- [Cloudflare Workers Deployment & CI/CD](#cloudflare-workers-deployment--cicd)
- [Author, Socials & Contributors](#author-socials--contributors)
- [Disclaimer](#disclaimer)

---

## Why KavachLens?

Scam payloads targeting Indian banking, UPI, and telecom users rarely resemble generic western phishing emails. Attackers exploit **SBI YONO / HDFC / ICICI KYC deadlines**, **UPI Collect / PIN-to-receive cashback traps**, **fake BESCOM/MSEDCL night-time electricity disconnection SMSs**, **CBI/ED "Digital Arrest" coercion**, **malicious RTO e-Challan / PM-Kisan `.apk` droppers disguised as `.pdf` documents**, and **Cyrillic/Greek Unicode lookalike URLs** (`sbі-kyc-update[.]top` where `і` is Cyrillic `U+0456`).

KavachLens performs heuristic analysis of messages, URLs, and selected file structures in browser memory:

- **Local heuristic triage:** TypeScript rules and file heuristics run client-side and return scores and evidence spans. No score proves that content is safe.
- **Static delivery:** The app bundle and fonts are served as static assets. Cloudflare sees ordinary delivery requests and metadata (including IP address, asset path, and timing). The app does not send scanned message text, URLs, or file bytes to its origin during local analysis.
- **Opt-In Second-Opinion Handoff:** Constructs **explicit user-clicked** VirusTotal web deep-links (`vtLinks.ts`) for extracted URLs, domains, IPs, and locally computed SHA-256 file hashes while never sending a single byte automatically.
- **Victim-First Action Kit:** Connects forensic verdicts directly into official **1930 / cybercrime.gov.in (NCRP) / Sanchar Saathi Chakshu** workflows and **English / हिन्दी / Hinglish** WhatsApp family warnings.

---

## Core Capabilities Matrix

| Module | Key Capabilities | Engine / Component |
|---|---|---|
| **Message & URL Scanner** | Horology `0–100` SVG risk gauge, 6 one-tap Indian scenarios, defanged URL slicing (`proto`, `userinfo@-trap`, `sub`, `domain`, `path`, `query`), UTF-16 inline highlight stepper (`Prev`/`Next`), opt-in VirusTotal URL/domain/IP links | `ScannerLab.tsx`, `analyzer.ts`, `urlAnatomy.ts`, `vtLinks.ts` |
| **Unicode & Homoglyph X-Ray** | Cyrillic, Greek, IPA, Fullwidth, and Mathematical Alphanumeric confusable detection, ZWSP/BOM/SHY/BiDi override alerts, Indic-aware Devanagari `ZWJ`/`ZWNJ` preservation (`U+200C`/`U+200D`) | `charXray.ts`, `ScannerLab.tsx` |
| **"No Known Signals" Context Guard** | TRAI DLT header cues (`VM-SBIINB`, `AX-HDFCBK`), `.gov.in` / `.nic.in` / bank format checks, negation-aware anti-fraud disclaimers, masked account/PNR/timed-OTP recognition (explicitly labeled as unverified local heuristic cues) | `safeSignals.ts`, `ScannerLab.tsx` |
| **Offline File & APK X-Ray** | Drag-and-drop & file picker (`25 MB` deep-scan cap), magic-byte sniffer (`PK`, `MZ`, `%PDF`, `\x7FELF`, scripts, media), double-extension traps (`.pdf.apk`, `.pdf.exe`), pure-JS ZIP Central Directory parser exposing APK markers (`AndroidManifest.xml`, `classes*.dex`, `resources.arsc`, `META-INF/*.RSA`), Web Crypto `SHA-256` & opt-in VT lookup (`INSPECTION LIMITED` guard when partial) | `fileXray.ts`, `vtLinks.ts`, `FileXrayPanel.tsx` |
| **3D Attack-Path Gallery** | Lazy-loaded React Three Fiber / Three.js 5-stage sculptural kill-chain on bronze stems & plinths, `Auto-Orbit`, `Reset Camera`, `WebGLErrorBoundary`, `prefers-reduced-motion`, GPU disposal, & **`2D Lite Mode`** SVG schematic + conditional Stage Forensics HUD | `ThreatScene.tsx`, `analyzer.ts`, `fileXray.ts` |
| **Rules & Evaluation Studio** | Development (`N=60`) and labeled held-out (`N=36`) synthetic corpus KPI views, rule toggles and weight sliders, per-language/category slices, documented failure studies | `RulesEvalLab.tsx`, `rules.ts`, `dataset.json`, `holdoutDataset.json`, `failureCases.ts` |
| **India Action Kit** | 4 response cards (`1930`, `cybercrime.gov.in`, `Chakshu`, `TAFCOP/CEIR`) with explicit **External Link** disclosures, neutral-default Quick Triage, Cream Stationery NCRP Dossier (`#$@^*` idempotent redaction, synchronized `.txt` export, file SHA-256 evidence), `EN`/`हिन्दी`/`Hinglish` WhatsApp Alert Card, 7-item Checklist | `IndiaActionKit.tsx`, `safetyResources.ts` |
| **Local Scan Privacy Boundary** | `connect-src 'none'` CSP, runtime network API guard, Cloudflare static-delivery metadata disclosure, and optional user-triggered external handoffs | `index.html`, `public/_headers`, `privacyGuard.ts`, `PrivacyBadge.tsx`, [SECURITY.md](SECURITY.md) |

---

## Privacy & Local Scan Boundary

KavachLens does not send scanned message text, URLs, or file bytes to its origin during local analysis. Static delivery is still ordinary network traffic: Cloudflare receives request metadata such as IP address, asset path, and timing. Explicitly opened third-party destinations receive the data encoded in the handoff.

1. **Content-Security-Policy ([public/_headers](public/_headers), [index.html](index.html)):**
   ```text
   default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
   img-src 'self' data: blob:; font-src 'self'; worker-src 'self' blob:;
   connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none';
   ```
2. **Runtime Privacy Guard ([src/engine/privacyGuard.ts](src/engine/privacyGuard.ts)):** Blocks app calls through `fetch()`, `XMLHttpRequest`, `WebSocket`, `EventSource`, and `navigator.sendBeacon()` in production. CSP also blocks connection destinations.
3. **Cloudflare configuration ([wrangler.jsonc](wrangler.jsonc)):** Persistent invocation logs and traces are not enabled in this repository config. This does not control platform edge request logs or metadata; consult Cloudflare account settings and terms for retention details.
4. **Explicit handoffs:** VirusTotal URL/domain/IP links, WhatsApp share links, and official reporting links open only after a user click. See the exact data in [SECURITY.md](SECURITY.md).

<div align="center">
  <img src="docs/screenshots/v2-06-privacy-telemetry-popover.png" alt="Privacy popover disclosing local scan processing and Cloudflare static asset delivery metadata" width="95%" />
  <br />
  <sub><em><b>Vault Telemetry Inspector:</b> Global sticky header popover confirming <code>connect-src 'none'</code> enforcement, <code>0 Outbound</code> scan calls, dynamic local bundle asset telemetry, and verification proof.</em></sub>
</div>

---

## Feature Walkthrough & Live Screenshots

> **Explore Live:** **[https://kavachlens.cybersecuritytool.workers.dev/](https://kavachlens.cybersecuritytool.workers.dev/)**

### Tab 1 — Message, URL & Homoglyph Forensics (`ScannerLab`)

- **Horology Threat Calibration (`0–100`):** Classifies messages into `safe` (`0–24`), `caution` (`25–49`), `suspicious` (`50–74`), and `critical` (`75–100`) with a calibrated semi-circular SVG dial, outer bezel needle, primary classification, rule count, link/anomaly counters, and millisecond latency readout.
- **6 One-Tap India Scenarios:** Instant testing across realistic scam vectors (*Fake KYC · Homoglyph*, *Digital Arrest Script*, *UPI Refund QR*, *Courier Fee · IP URL*) and tricky legitimate messages (*Legit Bank Debit*, *Legit OTP Reminder*), plus quick shortcuts to **Inspect 3D Attack Path** and **Open Action Kit & 1930 Draft**.
- **Defanged URL Anatomy Dissector ([src/engine/urlAnatomy.ts](src/engine/urlAnatomy.ts)):** Renders every detected URL as non-clickable `hxxp://` / `[.]` plain text, slices it into color-coded structural segments (`proto`, `userinfo@-trap`, `sub`, `domain`, `path`, `query`), flags HTTP-only links, brand lookalikes, risky TLDs (`.top`, `.xyz`, `.click`, `.tk`, etc.), raw IPv4/IPv6 hosts, `xn--` Punycode, and URL shorteners (`bit.ly`, `tinyurl.com`, `cutt.ly`, etc.), and provides **`Copy Defanged`** plus **opt-in VirusTotal external links (`Check URL ↗`, `Check Domain ↗`, `Check IP ↗`)**.
- **Inline Evidence Highlighting & Navigation:** Non-overlapping UTF-16 character-offset highlights with `Prev` / `Next` flag stepping (`1 / 2`), synchronized hover/focus callouts, and expandable per-rule **India Threat Context** cards.
- **Raw Character & Homoglyph X-Ray Inspector ([src/engine/charXray.ts](src/engine/charXray.ts)):** Pinpoints Cyrillic, Greek, IPA, Fullwidth, and Mathematical Alphanumeric homoglyphs (e.g., `U+0456` at index `95` spoofing ASCII `"i"`), Zero-Width Spaces (`U+200B`), Soft Hyphens (`U+00AD`), and BiDi overrides (`U+202E`) — while explicitly preserving valid Indic Devanagari `ZWJ`/`ZWNJ` conjuncts (`U+200C`/`U+200D`).
- **Observed Unverified Context Panel ([src/engine/safeSignals.ts](src/engine/safeSignals.ts)):** Prevents false alarm without claiming safety: marks low/zero-signal messages as **`NO KNOWN SIGNALS`** alongside a clear scope disclaimer (*"Local heuristic triage only. Absence of matching rules does not verify the sender or guarantee safety. Verify independently via official apps or 1930."*) while surfacing observed cues (TRAI DLT headers, `.gov.in` domains, masked account formats, non-negated anti-fraud disclaimers).

<div align="center">
  <img src="docs/screenshots/v2-02-scanner-forensics-xray.png" alt="Defanged URL Anatomy Dissector highlighting brand_in_subdomain spoofed sbi subdomain alongside Cyrillic U+0456 homoglyph URL and Inline Evidence Highlighting" width="95%" />
  <br />
  <sub><em><b>Forensic Dissection &amp; Subdomain/Unicode X-Ray:</b> Auto-defanged URL slicing exposing <code>brand_in_subdomain:sbi</code> spoof highlights, Cyrillic homoglyph URL detection, opt-in VirusTotal external links, and inline evidence spans.</em></sub>
</div>

<br />

<div align="center">
  <img src="docs/screenshots/v2-03-scanner-why-safe.png" alt="Legit Bank Debit scoring 0/100 NO KNOWN SIGNALS with Observed Context Cues — Unverified panel" width="95%" />
  <br />
  <sub><em><b>False-Positive Resistance &amp; Honest Uncertainty:</b> Genuine masked bank debit alert clears locally at <code>0/100 · NO KNOWN SIGNALS</code> with unverified context cues cleanly framed and an explicit heuristic scope disclosure.</em></sub>
</div>

---

### Tab 1 — Offline File & Android APK X-Ray Mode (`fileXray.ts` + `vtLinks.ts`)

Switch seamlessly to **`File / APK X-Ray`** in Tab 1 to inspect suspicious attachments (`RTO_EChallan.pdf.apk`, `.pdf.exe`, `.zip`, `.pdf`, etc.) completely inside browser memory (`Uint8Array` + Web Crypto `crypto.subtle.digest`) without uploading files anywhere:

- **Local Dropzone & 25 MB Safety Cap:** Supports drag-and-drop and file selection up to `25 MB` (`MAX_LOCAL_INSPECT_BYTES`); oversized files safely inspect only the leading `64 KB` header slice to protect browser memory.
- **3 One-Tap Synthetic In-Memory Demos:** Harmless spec-compliant `Uint8Array` specimens (`Fake E-Challan .pdf.apk`, `Disguised .pdf.exe`, and `Standard .pdf Receipt`) generated dynamically via `createDemoFileSample()` — zero real malware on disk.
- **Lifted Cross-Tab Shell State:** File mode and active `FileXrayResult` live in [src/App.tsx](src/App.tsx), synchronizing header telemetry (`File X-Ray: Standby` when unloaded, `File: 90/100 · HIGH-RISK SIGNALS` when loaded), Tab 2's 3D Attack Path, and Tab 4's Action Kit (including SHA-256 & filename evidence).
- **Binary Magic-Byte & Double-Extension Forensics:** Sniffs true binary headers (`PK\x03\x04` ZIP/APK/DOCX/JAR, `MZ` Windows PE executable, `%PDF`, `\x7FELF` native binary, PNG/JPEG/GIF, RAR, 7-Zip, `#!`/`<script>`/PowerShell scripts), exposes **Magic Extension Mismatches**, catches **Double-Extension Masquerading** (`.pdf.apk`, `.pdf.exe`), and flags adversarial Unicode/BiDi characters in filenames.
- **Pure-JS ZIP / APK Central Directory Parser (`parseZipEntryNames`):** Enumerates archive entry names without inflating payloads to reveal Android APK runtime markers (`AndroidManifest.xml`, `classes*.dex`, `resources.arsc`, `META-INF/*.RSA|SF`, `lib/*/*.so`) and nested executables inside archives — even when an APK is disguised with a `.pdf` extension.
- **Local SHA-256 & Opt-In VirusTotal Lookup:** Computes lowercase 64-char SHA-256 digests locally with one-click copy, plus explicit user-clicked **`Verify SHA-256 on VirusTotal ↗`** (passes only the SHA-256 digest when opened) and **`Open VirusTotal Upload Page ↗`** links with privacy guidance.

<div align="center">
  <img src="docs/screenshots/v2-04-file-apk-xray.png" alt="Offline File and APK X-Ray dropzone showing synchronous header File 90/100 HIGH-RISK SIGNALS, scope banner, and APK internals summary" width="95%" />
  <br />
  <sub><em><b>Offline File &amp; APK X-Ray Dropzone:</b> Pure in-memory inspection of <code>RTO_EChallan_Notice.pdf.apk</code> with synchronized header verdict (<code>File: 90/100 · HIGH-RISK SIGNALS</code>), honest scope banner, and instant tab navigation.</em></sub>
</div>

<br />

<div align="center">
  <img src="docs/screenshots/v2-05-file-apk-xray-flags.png" alt="File Forensic Flag Report exposing Double-Extension Trap, Android APK Executable Package, ZIP Central Directory APK markers, and Opt-In VirusTotal lookup buttons" width="95%" />
  <br />
  <sub><em><b>APK Internals &amp; Opt-In Second-Opinion Lookup:</b> Exposes ZIP Central Directory markers (<code>AndroidManifest.xml</code>, <code>classes.dex</code>, <code>resources.arsc</code>, <code>META-INF/CERT.RSA</code>) and explicit opt-in VirusTotal SHA-256 verification links.</em></sub>
</div>

---

### Tab 2 — 3D Attack-Path Visualizer & 2D Lite Schematic (`ThreatScene`)

- **Interactive 5-Stage Kill-Chain Gallery:** Translates any scan into five linked architectural nodes rendered with Three.js + React Three Fiber (`@react-three/fiber` + `@react-three/drei`) on metallic brushed-bronze plinths and equatorial rings:
  1. `01 · Lure & Channel` (psychological urgency / reward hook)
  2. `02 · Deception Layer` (authority impersonation / Unicode evasion)
  3. `03 · Delivery Vector` (phishing URL / shortener / APK / remote-access lure)
  4. `04 · Payload / Action` (OTP/CVV/PIN harvest or UPI collect trap)
  5. `05 · Impact & Defense` (financial/account takeover blocked locally)
- **Conditional Stage Forensics HUD:** Clicking any 3D node, 2D card, or selector rail tab opens the **Stage Forensics** panel: **`CLEAR`** stages summarize local heuristic status alongside typical scam tactics, while **`TRIGGERED`** or **`CRITICAL`** stages display **Adversary Tradecraft Objective** and concrete **Stage Mitigation Guidance** (never contradictory green reassurance cards), matched signal IDs, and a direct **`Defend in Action Kit ->`** handoff.
- **Performance & Accessibility Guards:** Code-split via `React.lazy` (preloaded cleanly on tab hover/focus, zero Three.js bytes on initial Tab 1 load), aspect-aware framing (`CameraController`), grounded plinth stems aligned with conduit curves, GPU disposal on unmount, background-tab pause, `prefers-reduced-motion`, `WebGLErrorBoundary`, and **`2D Lite Mode`** SVG schematic fallback.

<div align="center">
  <img src="docs/screenshots/v2-07-attack-path-3d.png" alt="Interactive 3D Attack-Path Visualizer showing grounded nodes aligned on bronze stems and conduits alongside Stage 01 CRITICAL Adversary Objective and Mitigation cards" width="95%" />
  <br />
  <sub><em><b>3D Attack-Path Visualizer:</b> All 5 sculptural nodes grounded cleanly on conduits and bronze stems, paired with conditional Stage Forensics (Adversary Objective + Mitigation guidance for active/critical stages).</em></sub>
</div>

<br />

<div align="center">
  <img src="docs/screenshots/v2-08-attack-path-2d-lite.png" alt="2D Lite Mode synchronized SVG architectural schematic inspecting Stage 01 CRITICAL with mitigation guidance" width="95%" />
  <br />
  <sub><em><b>2D Lite Mode Schematic:</b> Zero-WebGL interactive SVG kill-chain fallback showing conditional Adversary Objective + Mitigation cards and <code>No signals at stage</code> on clear nodes.</em></sub>
</div>

---

### Tab 3 — Rules Calibration & Synthetic Evaluation (`RulesEvalLab`)

- **Two labeled corpora:** The UI displays a 60-sample development corpus and a 36-sample corpus labeled held-out, with language and category breakdowns. Independence from rule tuning is not independently attested in repository provenance.
- **Real-Time Calibration Controls:** Toggle each of the 14 rules ON/OFF, drag scoring weight sliders (`5–60 pts`), or adjust the global **Decision Cutoff (`20–85 / 100`)** to watch Precision, Recall, False Positive Rate, F1 & Speed, and baseline parity deltas recalculate offline in real time (`React.useDeferredValue`).
- **Clickable `2×2` Confusion Matrix (`TP`, `FN`, `FP`, `TN`):** Filter the corpus by outcome quadrant, search samples by ID/channel/keyword, inspect per-sample `Curator Note`, `Engine Summary`, and `MATCHED RULE REASONING`, or send any sample straight into Tab 1 (`Scanner ↗`).
- **Transparent Failure Disclosure:** Documents **5 honest False Negative & Near-Miss Case Studies (`FC_001`–`FC_005`)** detailing root causes and proposed mitigations.

<div align="center">
  <img src="docs/screenshots/v2-09-eval-lab-matrix.png" alt="Development and held-out synthetic corpus metrics with a 2 by 2 confusion matrix and per-language and per-category slices" width="95%" />
  <br />
  <sub><em><b>Synthetic Evaluation Studio:</b> Current local production-preview capture with labeled development and held-out views.</em></sub>
</div>

<br />

<div align="center">
  <img src="docs/screenshots/v2-10-eval-lab-failures-rules.png" alt="Active Rule Catalog toggles/sliders and Documented Failure Cases FC_001 to FC_005" width="95%" />
  <br />
  <sub><em><b>Rule Calibration &amp; Failure Case Transparency:</b> Interactive weight sliders/toggles alongside all 5 documented engineering limits and red-team case studies (<code>FC_001</code>–<code>FC_005</code>).</em></sub>
</div>

---

### Tab 4 — India Cyber-Response Action Kit (`IndiaActionKit`)

- **External Action Disclosures & Honest Triage Defaults:** Portals (`cybercrime.gov.in`, **Sanchar Saathi Chakshu**, `sancharsaathi.gov.in`), **VirusTotal**, and **Share on WhatsApp** carry explicit **`External Link`** badges with clear 1-line disclosures explaining what clicking opens/shares. Quick Triage begins neutrally (`MODE: TRIAGE PENDING`) without pre-claiming money loss on clean scans, and `Download .txt Report` applies idempotent `NCRP-Safe Redaction` matching the preview byte-for-byte.
- **Cream Stationery Dossier & Offline Devanagari Family Alert Card:** Pre-fills category, triage label, file SHA-256 (when scanning files), defanged URLs, and redacts `# $ @ ^ *` cleanly; renders **EN / हिन्दी / Hinglish** family alerts offline using bundled **`@fontsource/noto-sans-devanagari`**.

<div align="center">
  <img src="docs/screenshots/v2-11-action-kit-portals.png" alt="India Action Kit showing External Link badges, external send disclosures, and neutral MODE: TRIAGE PENDING Quick Triage" width="95%" />
  <br />
  <sub><em><b>Reporting Portals &amp; Neutral Quick Triage:</b> Official 1930, NCRP, Chakshu, and TAFCOP/CEIR links with explicit <code>External Link</code> disclosures and neutral initial triage state.</em></sub>
</div>

<br />

<div align="center">
  <img src="docs/screenshots/v2-12-action-kit-whatsapp-checklist.png" alt="Cream stationery 1930/NCRP Complaint Summary Generator matching Download .txt Report, bundled Devanagari Hindi WhatsApp Family Alert Card, and Evidence Checklist" width="95%" />
  <br />
  <sub><em><b>NCRP Stationery Dossier &amp; Offline Devanagari Alert:</b> Idempotent portal-ready summary sanitization matching <code>.txt</code> download, bundled <code>Noto Sans Devanagari</code> हिन्दी alert card (<code>Drafted Locally</code>), and evidence checklist.</em></sub>
</div>

---

### Mobile-First Ergonomics (`375×812`)

Built with a sticky compact telemetry ribbon, bottom architectural navigation dock, `>= 44 px` touch targets across interactive controls, balanced `tabular-nums` typography, and **zero horizontal overflow** across all four views.

<div align="center">
  <img src="docs/screenshots/v2-13-mobile-scanner.png" alt="KavachLens Mobile Responsive View at 375x812 showing zero horizontal overflow, 0 Scan Bytes badge, mode switcher, and bottom navigation dock" width="340" />
  <br />
  <sub><em><b>Mobile View (<code>375×812</code>):</b> Compact <code>0 Scan Bytes · Local</code> telemetry badge, risk ribbon, mode switcher, and thumb-friendly bottom navigation dock.</em></sub>
</div>

---

## Detection Engine, Scoring & 14-Rule Catalog

### Deterministic Scoring Pipeline (`src/engine/analyzer.ts`)

1. **Unicode Pre-Normalization with Exact Offset Mapping (`charXray.ts`):** Strips invisible/BiDi/control code points and folds confusable Cyrillic/Greek/IPA/Fullwidth/Math characters to ASCII while maintaining `rawStartMap` / `rawEndMap` so every highlight maps back to exact UTF-16 indices in the original text.
2. **Diminishing Returns & High-Impact Weighting:** Multiple rule hits within the same `RuleCategory` scale down (`1.0×` first hit, `0.6×` second hit, `0.35×` subsequent hits) to prevent noisy inflation, while first-time high-impact vectors (`upi_payment`, `remote_access`, `credential_harvest`, `authority` with weight `>= 20`) receive a `1.6×` boost.
3. **Negation-Aware Credential Matching:** Legitimate bank warnings such as *"Never share OTP or UPI PIN"* or *"OTP mat batao"* are excluded from `IN_CREDENTIAL_HARVEST` via prefix negation checks.
4. **Context-cue mitigation (`safeSignals.ts`):** When no conflicting high-risk evidence is present, DLT-like text, known-domain format, anti-fraud language, and transactional patterns may lower heuristic scores. These are context cues, not authenticated identity or proof of safety.

### 14 Configurable Indian Scam Rules ([src/data/rules.ts](src/data/rules.ts))

| Rule ID | Name | Category | Default Weight | Indian Fraud Context |
|---|---|---|---:|---|
| `IN_UPI_COLLECT_TRAP` | UPI Collect / PIN-to-Receive Trap | `upi_payment` | `35` | Exploits PhonePe/GPay/Paytm collect approvals claiming PIN is needed to receive money |
| `IN_KYC_URGENCY` | Fake KYC / Account & SIM Freeze Threat | `urgency` | `28` | Impersonates SBI YONO, HDFC, ICICI, Paytm, PAN, Aadhaar, Airtel, Jio, and Vi freeze threats |
| `IN_DIGITAL_ARREST_COERCION` | Digital Arrest / Fake Police & CBI Coercion | `authority` | `40` | Fake CBI/ED/NCB/Mumbai Police Skype interrogation and RBI "safe account" escrow demands |
| `IN_ELECTRICITY_DISCONNECT` | Utility / Electricity Bill Disconnection Notice | `urgency` | `52` | Late-night BESCOM, MSEDCL, BSES, Tata Power disconnection threats routing to personal numbers |
| `IN_PARCEL_CUSTOMS_IMPERSONATION` | Courier / Parcel / Customs Fee Scam | `impersonation` | `32` | Fake FedEx, DHL, BlueDart, Delhivery, or India Post customs clearance & redelivery fee lures |
| `IN_TASK_INVESTMENT_SCAM` | Telegram / WhatsApp Task & Investment Scam | `reward_lure` | `32` | Prepaid YouTube/Maps review tasks, VIP IPO groups, and guaranteed crypto/stock profit claims |
| `IN_REMOTE_ACCESS_APK` | Remote-Access App / Malicious APK Lure | `remote_access` | `38` | Tricks targets into installing AnyDesk/TeamViewer QuickSupport or sideloaded `.apk` OTP stealers |
| `IN_SUSPICIOUS_URL_PATTERN` | Shortened, Lookalike & IP-Literal URLs | `link_deception` | `30` | Catches URL shorteners, raw IPv4 URLs, `@`-userinfo traps, risky TLDs, and lookalike bank domains |
| `IN_OBFUSCATION_EVASION` | Homoglyph, Mixed-Script & ZWSP Obfuscation | `obfuscation` | `26` | Flags `hxxp://`, `[dot]`, Punycode `xn--`, leetspeak (`0tp`), spaced tokens, and invisible overrides |
| `IN_GOVT_TAX_REFUND_LURE` | Fake RBI / TRAI / Income Tax / Subsidy Lure | `authority` | `30` | Impersonates RBI, TRAI, ITR, EPFO, e-Challan, and PM-Kisan portals (official sites use `.gov.in`) |
| `IN_URGENCY_PENALTY_PRESSURE` | High-Pressure Urgency & Penalty Wording | `urgency` | `24` | Countdown warnings (`within 2 hours`, `aaj raat`), heavy penalties, and legal threat coercion |
| `IN_CREDENTIAL_HARVEST` | OTP / CVV / Card PIN / Password Harvesting | `credential_harvest` | `34` | Explicit English & Hinglish asks for OTP, CVV, MPIN, ATM/UPI PIN (negated safety notes skipped) |
| `IN_QR_RECEIVE_DECEPTION` | QR Code Scan-to-Receive-Money Scam | `upi_payment` | `36` | Marketplace (OLX/Facebook) traps urging sellers to scan a debit QR code to receive advances |
| `IN_PRIZE_LOTTERY_LOAN_BAIT` | Prize, Lottery & Pre-Approved Loan Bait | `reward_lure` | `28` | KBC/WhatsApp lottery claims, upfront processing fees, and predatory no-CIBIL instant loan pitches |

---

## Development Evaluation & Honest Engineering Limits

- **Development (`N=60`, cutoff 50; measured 2026-12-30 UTC):** precision `1.0000` (37 TP, 0 FP), recall `0.9250` (37 TP, 3 FN), FPR `0.0000` (0 FP, 20 TN), F1 `0.9610`, mean analysis latency `1.077 ms` in the recorded local run.
- **Labeled held-out (`N=36`, cutoff 50; measured 2026-12-30 UTC):** precision `1.0000` (16 TP, 0 FP), recall `0.6667` (16 TP, 8 FN), FPR `0.0000` (0 FP, 12 TN), F1 `0.8000`, mean analysis latency `0.239 ms`. Language recall: EN `0.8750`, HI `0.2500`, Hinglish `0.8750`.
- These are synthetic-corpus diagnostics, not production accuracy. The repository labels one set held-out, but the data does not include a documented freeze date or tuning-separation evidence, so independence is unverified. Latency varies by runtime and device.
- Full per-category and per-language (`EN` / `HI` / `Hinglish`) confusion-matrix tables are documented in [docs/EVALUATION_REPORT.md](docs/EVALUATION_REPORT.md).
- **Known Limitations ([src/data/failureCases.ts](src/data/failureCases.ts)):**
  - `FC_001` (`SCAM_016`) & `FC_002` (`SCAM_018`): Single-turn zero-link polite Telegram task / IPO lures score `32/100` (`caution`) because explicit payment traps occur in follow-up messages.
  - `FC_003` (`SCAM_032`): Zero-link formal PAN-discrepancy notice scores `24/100` by avoiding standard "blocked/expired" phrasing.
  - Borderline cases `FC_004` (`SCAM_006`, `52/100`) and `FC_005` (`LEGIT_009`, `10/100`) are documented directly inside Tab 3 with concrete mitigation proposals.

---

## Design System & Accessibility Engineering

- **Heritage Luxury Atelier Tokens ([src/index.css](src/index.css)):** Obsidian Canvas (`#141313`), Atelier Cards (`#1D1C1C`), Charcoal Surfaces (`#282728`), Forest Sanctuary (`#214231` / `#172D22`), Antique & Light Gold (`#C7A67B` / `#DFC69B`), Brushed Bronze hairlines (`#9B8662`), Deep Burgundy (`#7B2A3B`), and Cream/Marble Stationery (`#EAE7DF` / `#E7E3DC`).
- **100% Bundled Offline Typography ([src/main.tsx](src/main.tsx)):** Bundles `@fontsource/cormorant-garamond`, `@fontsource/plus-jakarta-sans`, `@fontsource/jetbrains-mono` (`latin` subsets), and `@fontsource/noto-sans-devanagari` (`devanagari` subset) inside `dist/assets/` so Latin and Devanagari script render identically offline.
- **Responsive & Accessible Craft ([src/App.tsx](src/App.tsx)):** Includes a keyboard skip-to-content link, `>= 44 px` mobile touch targets, custom brushed-bronze `.kl-range` sliders, `useDeferredValue` non-blocking evaluation, `prefers-reduced-motion` transition/animation overrides, and manual Three.js chunk splitting ([vite.config.ts](vite.config.ts)).

---

## Architecture & Project Structure

```mermaid
flowchart LR
  MsgInput["Message / URL Input"] --> XRay["charXray.ts (Homoglyphs · ZWSP · BiDi)"]
  MsgInput --> Url["urlAnatomy.ts (Slicing · Lookalikes · Shorteners)"]
  MsgInput --> Safe["safeSignals.ts (DLT Headers · .gov.in · Disclaimers)"]
  XRay --> Analyzer["analyzer.ts (14 ScamRules + Diminishing Scoring)"]
  Url --> Analyzer
  Safe --> Analyzer
  FileInput["Local File / APK Buffer (<= 25 MB)"] --> FileXray["fileXray.ts (Magic Bytes · ZIP/APK CD · Web Crypto SHA-256)"]
  Analyzer --> Tab1["ScannerLab.tsx (Horology Gauge · URL Bar · File X-Ray)"]
  FileXray --> Tab1
  FileXray -. "Opt-in User Click Only" .-> VT["vtLinks.ts (VirusTotal Web Deep-Links)"]
  Url -. "Opt-in User Click Only" .-> VT
  Analyzer --> Tab2["ThreatScene.tsx (Lazy 3D R3F Gallery + 2D Lite Schematic)"]
  Analyzer --> Tab4["IndiaActionKit.tsx (1930 · NCRP Stationery · Multilingual WhatsApp)"]
  Eval["RulesEvalLab.tsx (60-Sample Corpus · Toggles · Confusion Matrix)"] --> Analyzer
  CSP["CSP connect-src 'none' + privacyGuard.ts"] -. "Enforces 0 Bytes Automatic Egress" .-> Tab1
```

```text
KavachLens/
├── docs/
│   ├── EVALUATION_REPORT.md       # Per-category & per-language benchmark report (Dev + Held-Out)
│   ├── DEMO_SCRIPT.md             # 60-second hackathon judge demo runbook
│   └── screenshots/               # 13 screenshots covering all 4 tabs, File X-Ray & mobile
├── src/
│   ├── components/
│   │   ├── scanner/               # Modular Tab 1 subcomponents (RiskGauge, MessageBuffer, UrlDissector, HighlightTranscript, CharXrayInspector, FileXrayPanel)
│   │   ├── __tests__/xssRendering.test.tsx # Hostile text, URL, and filename rendering tests
│   │   ├── ScannerLab.tsx         # Tab 1: Coordinated Message/URL Scanner + File/APK X-Ray shell
│   │   ├── ThreatScene.tsx        # Tab 2: Lazy 3D Attack-Path Gallery + 2D Lite SVG schematic
│   │   ├── RulesEvalLab.tsx       # Tab 3: Development corpus calibration and confusion matrix
│   │   ├── IndiaActionKit.tsx     # Tab 4: 1930/NCRP Stationery Dossier & Multilingual Alert Card
│   │   └── PrivacyBadge.tsx       # Header "0 Scan Bytes Uploaded · Local Triage" Telemetry Inspector
│   ├── data/
│   │   ├── rules.ts               # 14 explainable Indian scam detection rules (ScamRule[])
│   │   ├── dataset.json           # 60 anonymized Indian scam & legit Dev benchmark messages
│   │   ├── holdoutDataset.json    # 36 synthetic held-out Indian scam & hard-negative samples
│   │   ├── failureCases.ts        # 5 honest failure & near-miss engineering studies
│   │   └── safetyResources.ts     # Verified 1930 / NCRP / Chakshu resources & EN/HI/Hinglish templates
│   ├── engine/
│   │   ├── analyzer.ts            # Scoring pipeline, 5-stage attack-path mapper & dataset evaluator
│   │   ├── trustLabels.ts         # Honest triage tier labels (NO KNOWN SIGNALS, INSPECTION LIMITED, etc.)
│   │   ├── charXray.ts            # Cyrillic/Greek/Math homoglyph, ZWSP, Indic ZWNJ/ZWJ & BiDi inspector
│   │   ├── urlAnatomy.ts          # Safe URL parser, defanger, brand lookalike & risky-TLD detector
│   │   ├── safeSignals.ts         # TRAI DLT header & legitimate bank-disclaimer context cues
│   │   ├── fileXray.ts            # Magic-byte sniffer, double-extension trap, ZIP/APK parser & SHA-256
│   │   ├── vtLinks.ts             # Pure opt-in VirusTotal Web UI link builders (zero network calls)
│   │   ├── privacyGuard.ts        # Production fetch/XHR/WS/EventSource/sendBeacon blocker & resource telemetry
│   │   ├── index.ts               # Public engine exports
│   │   ├── contracts.test.ts      # Integration tests for 14 rules, 60-sample corpus & safety data
│   │   ├── privacyGuard.test.ts   # Unit tests for outbound blockers, // URLs & CSP meta check
│   │   └── __tests__/
│   │       ├── analyzer.test.ts   # Core unit tests (scams, legit alerts, X-Ray, URLs, latency)
│   │       ├── fileXray.test.ts   # File & APK X-Ray, >25 MB tail EOCD, SHA-256 & VT link unit tests
│   │       ├── urlRobustness.test.ts     # Userinfo, Punycode, IPv4/IPv6, redirects & ReDoS guard tests
│   │       ├── unicodeRobustness.test.ts # Confusable script, BiDi, Devanagari ZWJ/ZWNJ & offset tests
│   │       ├── fileRobustness.test.ts    # Secondary slice CD, ZIP64, nested EXE, PE/ELF & DOCX tests
│   │       └── ncrpAndTrust.test.ts      # NCRP sanitizer, trust labels, alert templates & benchmark tests
│   ├── types.ts                   # Single source of truth for all TypeScript domain contracts
│   ├── App.tsx                    # Responsive shell, tab navigation & unified live state
│   ├── main.tsx                   # App entry, offline @fontsource imports & privacy guard init
│   └── index.css                  # Heritage Luxury Atelier palette & motion tokens
├── tests/e2e/smoke-csp.spec.ts    # Production preview, headers, local-only requests, and UI smoke test
├── playwright.config.ts           # Chromium production-preview test setup
├── index.html                     # Strict CSP (connect-src 'none') SPA host
├── vite.config.ts                 # Manual vendor/Three.js chunk splitting & dev CSP transform
├── wrangler.jsonc                 # Cloudflare Workers Static Assets config
├── public/_headers                # Static HTTP security response headers
├── SECURITY.md                    # Assurance scope, evidence matrix, audits, and disclosure
├── tsconfig.json                  # Strict TypeScript compiler configuration
└── package.json                   # Scripts & dependencies (private: true)
```

---

## Local Development & Verification

**Prerequisites:** Node.js `>= 22` and `npm`.

```bash
# 1. Clone the repository
git clone https://github.com/Afraz-Dev-Pro/KavachLens-CyberSecurity.git
cd KavachLens-CyberSecurity

# 2. Install dependencies
npm install

# 3. Start local dev server (HMR + dev CSP)
npm run dev
```

### Verification & Quality Gates

```bash
npm run typecheck              # Strict TypeScript type-check (tsc --noEmit, 0 errors)
npm test                       # Runs Vitest unit and React rendering tests
npm run build                  # Type-checks and builds production bundle into dist/
npm run preview                # Serves production dist/ locally for verification
npm run test:e2e               # Playwright production-preview smoke and CSP test
npm run screenshots:update     # Refresh the privacy and evaluation screenshots
npx wrangler deploy --dry-run  # Validates Cloudflare Workers Static Assets packaging
npx playwright install chromium # One-time local browser install for E2E
```

Vite's `rolldownOptions` in [vite.config.ts](vite.config.ts) splits `three-core`, `r3f-drei`, and `ThreatScene` into separate lazy chunks and filters them out of initial module preloads, keeping Tab 1's initial load lean while loading WebGL only when Tab 2 opens.

---

## Cloudflare Workers Deployment & CI/CD

KavachLens is deployed on **Cloudflare Workers with Static Assets** (`kavachlens.cybersecuritytool.workers.dev`) using [wrangler.jsonc](wrangler.jsonc) and connected GitHub **Workers Builds**:

- **Live Production URL:** **[https://kavachlens.cybersecuritytool.workers.dev/](https://kavachlens.cybersecuritytool.workers.dev/)**
- **SPA Routing:** Native `not_found_handling: "single-page-application"` & `html_handling: "auto-trailing-slash"`.
- **Observability:** This repository does not enable persistent Worker invocation logs or traces. Cloudflare may still observe ordinary edge delivery metadata; check account-level settings and provider terms.
- **Automated CI/CD:** Every push to `main` automatically runs `npm run build` followed by `npx wrangler deploy` on Cloudflare's build workers.

---

## Author, Socials & Contributors

### Lead Developer & Security Architect

<div align="left">

**Afraz Ahamed** — *Developer · Cybersecurity · Android & Web Systems*  
B.Tech CSE (IoT, Cybersecurity & Blockchain), Heritage Institute of Technology, Kolkata

- 🌐 **Live Deployed App:** **[https://kavachlens.cybersecuritytool.workers.dev/](https://kavachlens.cybersecuritytool.workers.dev/)**
- 🐙 **GitHub Profile:** **[https://github.com/Afraz-Dev-Pro](https://github.com/Afraz-Dev-Pro)** (`@Afraz-Dev-Pro`)
- 💼 **LinkedIn:** **[https://www.linkedin.com/in/afraz-ahamed-94601442b/](https://www.linkedin.com/in/afraz-ahamed-94601442b/)**
- 💻 **LeetCode:** **[https://leetcode.com/u/xCa0myvmUz/](https://leetcode.com/u/xCa0myvmUz/)**
- ⚡ **Codeforces:** **[https://codeforces.com/profile/afrazvonlifa](https://codeforces.com/profile/afrazvonlifa)**

</div>

### Project Contributors

| Contributor | GitHub Profile | Ownership & Contributions |
|---|---|---|
| **Afraz Ahamed** | **[`@Afraz-Dev-Pro`](https://github.com/Afraz-Dev-Pro)** · [LinkedIn](https://www.linkedin.com/in/afraz-ahamed-94601442b/) | Lead Architect — Core deterministic engine (`charXray`, `urlAnatomy`, `safeSignals`, `analyzer`, `fileXray`, `vtLinks`, `privacyGuard`), shared contracts (`src/types.ts`), Tab 2 3D Attack-Path Visualizer, Heritage Luxury UI redesign & Cloudflare Workers CI/CD |
| **`@tejashdarknorth-creator`** | **[`github.com/tejashdarknorth-creator`](https://github.com/tejashdarknorth-creator)** | 14-Rule Indian scam catalog (`rules.ts`), 60-sample anonymized evaluation dataset (`dataset.json`), honest failure studies (`failureCases.ts`) & Rules Evaluation Lab (`RulesEvalLab.tsx`) |
| **`@danishhossain12345-pixel`** | **[`github.com/danishhossain12345-pixel`](https://github.com/danishhossain12345-pixel)** | Scanner Workbench UI (`ScannerLab.tsx`), India Cyber-Response Action Kit (`IndiaActionKit.tsx`) & verified Indian helpline/playbook directory (`safetyResources.ts`) |

---


## Disclaimer

KavachLens is an educational phishing-triage, local binary-inspection, and incident-reporting preparation tool that operates strictly offline in your browser. It is not legal advice and does not submit complaints automatically to law enforcement. In any real financial fraud or emergency in India, immediately call **1930** and file directly at **[cybercrime.gov.in](https://cybercrime.gov.in/)** (or report suspicious non-loss scam calls/SMS at **[sancharsaathi.gov.in/sfc/](https://sancharsaathi.gov.in/sfc/)**).
