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

