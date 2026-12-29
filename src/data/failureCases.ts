import type { FailureCase } from '../types';

/**
 * Honest evaluation failure and borderline near-miss studies grounded in
 * running the 14 rules in `src/data/rules.ts` against the 60 samples in
 * `src/data/dataset.json` (binary threshold >= 50: TP=37, FP=0, FN=3, TN=20).
 */
export const FAILURE_CASES: FailureCase[] = [
  {
    id: 'FC_001',
    title: 'SCAM_016 (FN, score 32): Polite zero-link Telegram part-time task lure',
    sampleText:
      'Hello! Flexible part time job available: complete simple YouTube like and subscribe task from home and earn ₹2,500 to ₹5,000 daily via Telegram.',
    expected: 'scam',
    predicted: 'legit',
    whyItFailed:
      'Actual False Negative at threshold >=50 (predicted legit / caution at 32/100). Only IN_TASK_INVESTMENT_SCAM (+32, category reward_lure with 1.0x multiplier) fired; IN_URGENCY_PENALTY_PRESSURE, IN_UPI_COLLECT_TRAP, and TECH_URL_DECEPTION stayed silent because turn-1 task recruiters deliberately sound polite, avoid links, and defer the prepaid deposit ask to later messages.',
    mitigation:
      'Add multi-turn conversation state tracking across pasted chat threads, boost off-platform migration cues ("via Telegram" + daily income claims), and pair heuristics with a tiny on-device social-engineering intent classifier.',
  },
  {
    id: 'FC_002',
    title: 'SCAM_018 (FN, score 32): Zero-link VIP IPO/crypto guaranteed-profit pitch',
    sampleText:
      'Exclusive Institutional Desk: Join our WhatsApp VIP trading group for guaranteed 100% profit in upcoming IPO allotment and crypto signals.',
    expected: 'scam',
    predicted: 'legit',
    whyItFailed:
      'Actual False Negative at threshold >=50 (predicted legit / caution at 32/100). Only IN_TASK_INVESTMENT_SCAM (+32) matched; there is no URL, no countdown threat, and no credential/UPI PIN ask in the initial hook, so the single reward_lure score remains 18 points below the 50-point scam cutoff.',
    mitigation:
      'Detect SEBI-prohibited "guaranteed 100% profit / assured IPO allotment" promises as high-impact financial impersonation, and combine with unknown-sender reputation or SEBI registered-intermediary check cues.',
  },
  {
    id: 'FC_003',
    title: 'SCAM_032 (FN, score 24): Zero-link formal PAN discrepancy & penalty notice',
    sampleText:
      'FINAL WARNING: Your PAN-bank profile has an unresolved discrepancy. Act within 2 hours or pay a heavy penalty of ₹10,000 and face legal action.',
    expected: 'scam',
    predicted: 'legit',
    whyItFailed:
      'Actual False Negative at threshold >=50 (predicted legit / safe at 24/100). Only IN_URGENCY_PENALTY_PRESSURE (+24) fired; IN_KYC_URGENCY missed because "PAN-bank profile has an unresolved discrepancy" avoids explicit "blocked/expired/suspended" verbs, and no URL or personal mobile callback appears.',
    mitigation:
      'Expand IN_KYC_URGENCY to catch PAN/bank profile discrepancy pretexts paired with monetary fines, and weight missing TRAI DLT header metadata when unregistered senders issue legal or penalty threats.',
  },
  {
    id: 'FC_004',
    title: 'SCAM_006 (Near-miss TP, score 52): Polite Hinglish wallet KYC hold',
    sampleText:
      'Namaste customer, aapka wallet KYC band ho jayega aaj raat. Account block hone se bachane ke liye abhi KYC update karo: https://wallet-kyc-update.example/check',
    expected: 'scam',
    predicted: 'scam',
    whyItFailed:
      'Borderline near-miss (scored 52/100, just 2 points above cutoff). Fired IN_KYC_URGENCY (+28) + IN_URGENCY_PENALTY_PRESSURE (+14 after 0.6x same-category diminishing returns) + TECH_URL_DECEPTION (/check phishing_lure_tokens +10). Removing "aaj raat" or replacing "/check" with a generic path drops the score to 28-38 and flips it into a False Negative because no specific bank brand is named in the domain.',
    mitigation:
      'Add generic financial-lure domain checks ("wallet-kyc", "account-update") to URL scoring and allow distinct urgency sub-signals (account freeze + time deadline) partial stacking when paired with unverified domains.',
  },
  {
    id: 'FC_005',
    title: 'LEGIT_009 (Near-miss TN, score 10): Enterprise IT portal notice with trust suppression',
    sampleText:
      'IT Security Desk: Please verify your corporate VPN certificate on https://intranet.acmecorp.example/portal by Friday. Never share your password or OTP with IT staff.',
    expected: 'legit',
    predicted: 'legit',
    whyItFailed:
      'Borderline legitimate near-miss (scored 10/100, TN). TECH_URL_DECEPTION added +10 for the generic path token "/portal" (phishing_lure_tokens), which caused safeSignals.ts to set hasHighRiskIndicators=true and suppress the legitimate "Never share password or OTP" credit (-14). Adding a benign phrase like "Urgent reminder" (+24) would jump this real IT email to 34 (caution), and any naive keyword detector ignoring negation would fire IN_CREDENTIAL_HARVEST (+54) into a False Positive.',
    mitigation:
      'Gate generic URL path tokens like "/portal" on untrusted/newly-seen domain indicators rather than corporate intranet paths, and support local user-configured domain allowlists and DKIM/DLT header context.',
  },
];

export const failureCases: FailureCase[] = FAILURE_CASES;
export default FAILURE_CASES;
