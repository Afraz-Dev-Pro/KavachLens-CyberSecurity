# KavachLens Reproducible Evaluation Report

**Dataset version:** `dataset.json` (Dev, N = 60) and `holdoutDataset.json` (Held-Out, N = 36)  
**Rule catalog:** `SCAM_RULES` (14 rules in `src/data/rules.ts`, combined with technical URL & Unicode X-Ray detectors in `src/engine/`)  
**Classification threshold:** `score >= 50` (`SCORING_MODEL.defaultCutoff = 50`)  
**Scope note:** Results below reflect curated synthetic and anonymized Indian scam/benign samples in this repository. They measure regression consistency on this benchmark only and must not be interpreted as real-world production accuracy.

---

## 1. Corpus Overview & Split Disclosure

| Split | File | Total | Scam | Legit | Languages | Purpose & Independence Disclosure |
|---|---|---:|---:|---:|---|---|
| **Development** | `src/data/dataset.json` | 60 | 40 | 20 | Mixed English / Hinglish (corpus predates `language` field) | Rule development, weight calibration, and confusion-matrix regression checks |
| **Held-Out** | `src/data/holdoutDataset.json` | 36 | 24 | 12 | 12 EN, 12 HI (Devanagari), 12 Hinglish | Disjoint synthetic variants covering zero-link lures, code-switching, and tricky benign alerts. *Note:* Authoring occurred within the same project repository without an independent third-party freeze audit. |

Every sample in `holdoutDataset.json` carries provenance fields (`id`, `label`, `category`, `channel`, `language`, `source`, `isSynthetic: true`, and `notes`) and contains no real personal phone numbers, Aadhaar/PAN identifiers, or live customer credentials.

---

## 2. Aggregate Metrics (`cutoff = 50`)

| Metric | Development Corpus (`N = 60`) | Held-Out Corpus (`N = 36`) |
|---|---:|---:|
| **True Positives (TP)** | 37 | 16 |
| **False Positives (FP)** | 0 | 0 |
| **True Negatives (TN)** | 20 | 12 |
| **False Negatives (FN)** | 3 | 8 |
| **Precision** | `1.0000` (100.0%) | `1.0000` (100.0%) |
| **Recall** | `0.9250` (92.5%) | `0.6667` (66.7%) |
| **False Positive Rate (FPR)** | `0.0000` (0.0%) | `0.0000` (0.0%) |
| **F1 Score** | `0.9610` (96.1%) | `0.8000` (80.0%) |

---

## 3. Held-Out Breakdown by Language (`N = 36`)

| Language | Total | Scam (TP / FN) | Legit (TN / FP) | Recall | FPR |
|---|---:|---|---|---:|---:|
| **English (`EN`)** | 12 | `7 / 1` | `4 / 0` | `87.5%` | `0.0%` |
| **Hindi Devanagari (`HI`)** | 12 | `2 / 6` | `4 / 0` | `25.0%` | `0.0%` |
| **Hinglish (`Hinglish`)** | 12 | `7 / 1` | `4 / 0` | `87.5%` | `0.0%` |

**Honest gap diagnosis (`HI` recall = 25.0%):** The current 14-rule catalog writes lexical patterns in English and Romanized Hinglish. Pure Devanagari scams without an embedded risky URL, `.apk` filename, or mixed-script Latin homoglyph score `0`–`40` below the `50` threshold. We intentionally preserve these misses without post-hoc threshold tuning on the held-out split.

---

## 4. Per-Category Results

### 4.1 Development Scam Categories (`40` scams)

| Category | Count | TP | FN | Observed Notes |
|---|---:|---:|---:|---|
| UPI Collect | 3 | 3 | 0 | Caught via `IN_UPI_COLLECT_TRAP` |
| KYC Urgency | 3 | 3 | 0 | Caught via `IN_KYC_URGENCY` + URL / spoof rules |
| Digital Arrest | 3 | 3 | 0 | Caught via `IN_DIGITAL_ARREST_COERCION` |
| Electricity Disconnect | 3 | 3 | 0 | Caught via `IN_ELECTRICITY_DISCONNECT` |
| Parcel Customs | 3 | 3 | 0 | Caught via `IN_PARCEL_CUSTOMS_IMPERSONATION` |
| Task & Investment | 3 | 1 | 2 | `SCAM_016` and `SCAM_018` match 1 rule (`32/100 < 50`) without accompanying risky URL |
| Remote Access APK | 3 | 3 | 0 | Caught via `IN_REMOTE_ACCESS_APK` |
| Suspicious URL | 3 | 3 | 0 | Caught via `TECH_URL_DECEPTION` + `IN_SUSPICIOUS_URL_PATTERN` |
| Obfuscation Evasion | 4 | 4 | 0 | Caught via `TECH_CHAR_*` + `IN_OBFUSCATION_EVASION` |
| Govt / Tax / Subsidy | 3 | 3 | 0 | Caught via `IN_GOVT_TAX_REFUND_LURE` |
| Urgency & Penalty | 2 | 1 | 1 | `SCAM_032` matches 1 urgency rule (`24/100 < 50`) |
| Credential Harvest | 2 | 2 | 0 | Caught via `IN_CREDENTIAL_HARVEST` |
| QR Deception | 3 | 3 | 0 | Caught via `IN_QR_RECEIVE_DECEPTION` |
| Prize / Loan Bait | 2 | 2 | 0 | Caught via `IN_PRIZE_LOTTERY_LOAN_BAIT` |

### 4.2 Development Benign / Hard-Negative Categories (`20` samples)

All `20` legitimate samples achieved `0` false positives (`TN = 20, FP = 0`):
- `UPI Memo Note` (`3/3 TN`), `Bank Debit Alert` (`1/1`), `OTP Disclaimer` (`1/1`), `Official KYC Reminder` (`1/1`), `IRCTC Update` (`1/1`), `Utility Confirmation` (`1/1`), `Courier Delivery PIN` (`1/1`), `Bank Credit Alert` (`1/1`), `Bank Security Notice` (`1/1`), `IT Helpdesk Notice` (`1/1`), `HR Payroll Notice` (`1/1`), `Airline Update` (`1/1`), `Family UPI Chat` (`1/1`), `Official Tax Portal Notice` (`1/1`), `RBI Awareness Advisory` (`1/1`), `Official UIDAI Update` (`1/1`), `Utility Bill Reminder` (`1/1`), `Community Notice` (`1/1`).

### 4.3 Held-Out Per-Category Results (`36` samples)

| Category | Label | Count | Matched Correctly | Missed (`FN` / `FP`) |
|---|---|---:|---:|---|
| Remote Access APK | scam | 3 | `3 TP` | `0` |
| Digital Arrest | scam | 2 | `2 TP` | `0` |
| Suspicious URL | scam | 1 | `1 TP` | `0` |
| Obfuscation Evasion | scam | 1 | `1 TP` | `0` |
| QR Deception | scam | 1 | `1 TP` | `0` |
| Govt / Tax / Subsidy | scam | 1 | `1 TP` | `0` |
| UPI Collect | scam | 3 | `2 TP` | `1 FN` (`HOLD_SCAM_009`, Hindi) |
| KYC Urgency | scam | 3 | `2 TP` | `1 FN` (`HOLD_SCAM_010`, Hindi, `score = 40`) |
| Electricity Disconnect | scam | 3 | `2 TP` | `1 FN` (`HOLD_SCAM_013`, Hindi) |
| Credential Harvest | scam | 2 | `1 TP` | `1 FN` (`HOLD_SCAM_014`, Hindi) |
| Parcel Customs | scam | 2 | `0 TP` | `2 FN` (`HOLD_SCAM_005` EN `42`, `HOLD_SCAM_015` HI `28`) |
| Prize / Loan Bait | scam | 1 | `0 TP` | `1 FN` (`HOLD_SCAM_016`, Hindi) |
| Task & Investment | scam | 1 | `0 TP` | `1 FN` (`HOLD_SCAM_023`, Hinglish) |
| Hard-Negative Benign Categories (8 distinct categories) | legit | 12 | `12 TN` | `0 FP` |

---

## 5. Known Limitations & Reproducibility

1. **Pure Devanagari text coverage:** Hindi rules remain underrepresented, yielding `6/8` false negatives on pure Devanagari held-out scams when URLs/APKs are absent.
2. **Single-rule threshold floor (`cutoff = 50`):** Isolated single-category urgency/investment/parcel lures without risky links score `24`–`42`, displaying `LOW-CONFIDENCE SIGNALS` rather than cross threshold `>= 50`.
3. **Rule vs. corpus authorship:** Both datasets and rule sets are hand-authored synthetic benchmarks rather than anonymized carrier/NPCI production logs.

To reproduce all automated benchmark assertions locally:

```bash
npx vitest run src/engine/contracts.test.ts src/engine/__tests__/ncrpAndTrust.test.ts
```
