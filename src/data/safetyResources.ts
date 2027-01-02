import { getTrustLevelLabel } from '../engine/trustLabels';
import type { AlertLanguage, RiskLevel, SafetyResource } from '../types';

export interface EvidenceItem {
  id: string;
  label: string;
  detail: string;
  requiredForLoss: boolean;
}

export interface FileIncidentEvidence {
  fileName: string;
  sha256: string;
  detectedType: string;
  sizeBytes: number;
  flags: string[];
}

export interface SafetyAlertTemplate {
  lang: AlertLanguage;
  label: string;
  build: (params: {
    category: string;
    riskScore: number;
    riskLevel: RiskLevel;
    inspectionLimited?: boolean;
    summaryLine: string;
    primaryUrl?: string;
    fileEvidence?: FileIncidentEvidence | null;
  }) => string;
}

export interface ComplaintFormInput {
  triageMode: 'loss' | 'no-loss' | 'pending';
  dateTime: string;
  suspectContact: string;
  amountInr: string;
  utrNumber: string;
  bankOrApp: string;
  category: string;
  riskScore: number;
  riskLevel: RiskLevel;
  inspectionLimited?: boolean;
  summaryLine: string;
  originalMessage: string;
  primaryUrl?: string;
  fileEvidence?: FileIncidentEvidence | null;
}

export const SAFETY_RESOURCES: SafetyResource[] = [
  {
    id: 'cybercrime-1930',
    title: 'Call 1930 — National Cyber Fraud Helpline',
    category: 'helpline',
    contact: '1930',
    url: 'tel:1930',
    description:
      '24×7 toll-free helpline (Ministry of Home Affairs). Use immediately in the "golden hour" after money loss to request a freeze/lien on the recipient account.',
    steps: [
      'Dial 1930 immediately if money was debited or transferred.',
      'Keep your 12-digit UTR/transaction ID, amount, and date/time ready.',
      'Also notify your bank or UPI app fraud desk directly alongside calling 1930.',
    ],
    available24x7: true,
  },
  {
    id: 'ncrp-portal',
    title: 'National Cyber Crime Reporting Portal (NCRP)',
    category: 'portal',
    contact: 'cybercrime.gov.in',
    url: 'https://cybercrime.gov.in/',
    description:
      'Official Government of India portal to file a formal cybercrime complaint with supporting screenshots and ID proof.',
    steps: [
      'Prepare valid ID proof as .jpg/.jpeg/.png (maximum 5 MB).',
      'Write a clear 200+ character incident summary without special symbols (# $ @ ^ *).',
      'Save the acknowledgement number to track investigation status.',
    ],
    available24x7: true,
  },
  {
    id: 'sanchar-saathi-chakshu',
    title: 'Chakshu (DoT) — Report Suspected Fraud',
    category: 'telecom',
    contact: 'sancharsaathi.gov.in/sfc/',
    url: 'https://sancharsaathi.gov.in/sfc/',
    description:
      'Department of Telecommunications facility to report suspected scam calls, SMS, or WhatsApp messages when NO money was lost yet.',
    steps: [
      'Use Chakshu for suspicious communication where no financial loss occurred.',
      'Attach screenshots showing the sender number, header, and message body.',
      'If money was already lost, report via 1930 and cybercrime.gov.in instead.',
    ],
    available24x7: true,
  },
  {
    id: 'sanchar-saathi-portal',
    title: 'Sanchar Saathi — Official Telecom Portal',
    category: 'telecom',
    contact: 'sancharsaathi.gov.in',
    url: 'https://sancharsaathi.gov.in/',
    description:
      'Verify mobile connections registered in your name, block a lost or stolen handset (CEIR), and report spoofed calls.',
    steps: [
      'Check active mobile numbers issued under your Aadhaar/KYC.',
      'Disconnect any unrecognized mobile connections listed.',
      'Block lost or stolen handsets across telecom networks if needed.',
    ],
    available24x7: true,
  },
  {
    id: 'upi-freeze-steps',
    title: 'Bank & UPI Rapid Dispute / Freeze',
    category: 'upi_freeze',
    contact: 'Your official bank / UPI app',
    description:
      'Raise an unauthorized transaction dispute directly inside your bank or UPI app immediately alongside calling 1930.',
    steps: [
      'Open the transaction inside your official bank or UPI app (GPay, PhonePe, Paytm, BHIM).',
      'Tap "Report Issue" / "Raise Dispute" and record the ticket number.',
      'Block compromised debit/credit cards or reset UPI PIN if credentials were exposed.',
    ],
    available24x7: true,
  },
  {
    id: 'golden-safety-rules',
    title: 'Golden Cyber Safety Rules (India)',
    category: 'guideline',
    contact: 'Self-Defense Checklist',
    description:
      'Core safeguards to avoid OTP theft, QR-to-receive traps, digital arrest coercion, and fake recovery agents.',
    steps: [
      'Never share an OTP, UPI PIN, CVV, or screen access (AnyDesk, TeamViewer, RustDesk).',
      'No Indian law recognizes "digital arrest" over video call—hang up immediately.',
      'Never scan a QR code or enter your UPI PIN to "receive" a refund or cashback.',
      'Beware of paid "recovery agents"—only trust .gov.in portals and official bank apps.',
    ],
    available24x7: true,
  },
];

export const safetyResources: SafetyResource[] = SAFETY_RESOURCES;
export default SAFETY_RESOURCES;

export const EVIDENCE_CHECKLIST: EvidenceItem[] = [
  {
    id: 'screenshots',
    label: 'Unedited screenshots of the message, chat, or caller ID',
    detail: 'Do not crop out timestamps, phone numbers, or headers.',
    requiredForLoss: false,
  },
  {
    id: 'suspect-id',
    label: 'Suspect phone number, UPI ID, email, or social handle',
    detail: 'Copy the exact spelling or handle shown in the alert.',
    requiredForLoss: false,
  },
  {
    id: 'plain-url',
    label: 'Suspicious URL saved as plain text (do NOT open)',
    detail: 'Save the defanged text in your notes so you avoid tapping it.',
    requiredForLoss: false,
  },
  {
    id: 'utr-amount',
    label: '12-digit UTR / Transaction ID, exact amount, date & time',
    detail: 'Required to trace and request a freeze on bank/UPI transfers.',
    requiredForLoss: true,
  },
  {
    id: 'bank-statement',
    label: 'Bank debit SMS or transaction statement screenshot',
    detail: 'Shows both the debited account and recipient reference.',
    requiredForLoss: true,
  },
  {
    id: 'id-proof',
    label: 'Valid ID proof (.jpg, .jpeg, or .png under 5 MB)',
    detail: 'Needed for formal filing on cybercrime.gov.in.',
    requiredForLoss: true,
  },
  {
    id: 'bank-ticket',
    label: 'Bank / UPI app dispute or complaint ticket number',
    detail: 'File a dispute directly inside your bank/UPI app alongside 1930.',
    requiredForLoss: true,
  },
];

export const GOLDEN_SAFETY_RULES: string[] = [
  'Never share an OTP, UPI PIN, CVV, or screen access (AnyDesk, TeamViewer, RustDesk) with anyone.',
  'No Indian law recognizes "digital arrest" over a video call—hang up immediately and verify locally.',
  'Never scan a QR code or enter your UPI PIN to "receive" a refund, cashback, or prize.',
  'Beware of paid "cyber recovery agents" on social media or WhatsApp—only use official government portals.',
  'Only trust .gov.in portals and customer-care numbers printed on your card or inside your official bank app.',
];

function defangForAlert(url?: string): string {
  if (!url) return '';
  return url.replace(/\[\.\]|\./g, '[.]');
}

export const FAMILY_ALERT_TEMPLATES: Record<AlertLanguage, SafetyAlertTemplate> = {
  en: {
    lang: 'en',
    label: 'EN',
    build: ({ category, riskScore, riskLevel, inspectionLimited, summaryLine, primaryUrl, fileEvidence }) => {
      const defanged = defangForAlert(primaryUrl);
      const linkLine = defanged ? `\nSuspicious link (DO NOT OPEN): ${defanged}` : '';
      const fileLine = fileEvidence
        ? `\nSuspicious attachment (DO NOT OPEN): ${fileEvidence.fileName} (${fileEvidence.detectedType}${fileEvidence.sha256 ? `, SHA-256 ${fileEvidence.sha256.slice(0, 16)}...` : ''})`
        : '';
      const tierLabel = getTrustLevelLabel(riskLevel, inspectionLimited);
      return `⚠️ KavachLens Scam Alert\nType: ${category}\nAssessment: ${riskScore}/100 (${tierLabel})\n\n${summaryLine}${linkLine}${fileLine}\n\nPlease DO NOT click unknown links, install .apk files, share OTP/UPI PIN, or scan QR codes to receive money.\nIf money is lost: Call 1930 immediately and report at cybercrime.gov.in.\nNo money lost: Report the sender on Chakshu (sancharsaathi.gov.in/sfc).`;
    },
  },
  hi: {
    lang: 'hi',
    label: 'हिन्दी',
    build: ({ category, riskScore, riskLevel, inspectionLimited, summaryLine, primaryUrl, fileEvidence }) => {
      const defanged = defangForAlert(primaryUrl);
      const linkLine = defanged ? `\nसंदिग्ध लिंक (बिल्कुल न खोलें): ${defanged}` : '';
      const fileLine = fileEvidence
        ? `\nसंदिग्ध फ़ाइल (बिल्कुल न खोलें): ${fileEvidence.fileName} (${fileEvidence.detectedType})`
        : '';
      const tierLabel = getTrustLevelLabel(riskLevel, inspectionLimited);
      return `⚠️ KavachLens साइबर फ्रॉड चेतावनी\nप्रकार: ${category}\nजोखिम स्तर: ${riskScore}/100 (${tierLabel})\n\n${summaryLine}${linkLine}${fileLine}\n\nकृपया किसी संदिग्ध लिंक पर क्लिक न करें, अज्ञात .apk फ़ाइल इंस्टॉल न करें, OTP/UPI PIN साझा न करें और पैसे "पाने" के लिए QR कोड स्कैन न करें।\nयदि पैसे कट गए हों: तुरंत 1930 पर कॉल करें और cybercrime.gov.in पर शिकायत दर्ज करें।\nयदि पैसे नहीं कटे हैं: चक्षु (sancharsaathi.gov.in/sfc) पर रिपोर्ट करें।`;
    },
  },
  hinglish: {
    lang: 'hinglish',
    label: 'Hinglish',
    build: ({ category, riskScore, riskLevel, inspectionLimited, summaryLine, primaryUrl, fileEvidence }) => {
      const defanged = defangForAlert(primaryUrl);
      const linkLine = defanged ? `\nSuspicious link (OPEN MAT KAREIN): ${defanged}` : '';
      const fileLine = fileEvidence
        ? `\nSuspicious file (OPEN MAT KAREIN): ${fileEvidence.fileName} (${fileEvidence.detectedType})`
        : '';
      const tierLabel = getTrustLevelLabel(riskLevel, inspectionLimited);
      return `⚠️ KavachLens Scam Alert\nType: ${category}\nAssessment: ${riskScore}/100 (${tierLabel})\n\n${summaryLine}${linkLine}${fileLine}\n\nPlease kisi bhi unknown link pe click mat karein, .apk file install mat karein, OTP/UPI PIN share mat karein, aur refund ke liye QR scan mat karein.\nAgar paise kat gaye hain: turant 1930 pe call karein aur cybercrime.gov.in pe complaint karein.\nAgar paise nahi kate hain: Chakshu (sancharsaathi.gov.in/sfc) pe report karein.`;
    },
  },
};

/**
 * Sanitizes complaint text for cybercrime.gov.in NCRP submission: defangs schemes, domains,
 * IPv4, and bracketed IPv6 URLs without mutating currency decimals or trailing sentence
 * punctuation inside parentheses, converts `@` to ` at `, and strips `# $ ^ *`.
 */
export function sanitizeForNcrpPortal(text: string): string {
  const defang = (rawMatch: string) => {
    // Strip trailing sentence/wrapper punctuation before defanging so `(site.gov.in/sfc).` stays clean.
    const trailingMatch = /[).,;:!?]+$/.exec(rawMatch);
    const trailing = trailingMatch ? trailingMatch[0] : '';
    const core = trailing ? rawMatch.slice(0, -trailing.length) : rawMatch;
    const isIpv6Url = /^(?:https?:\/\/|hxxps?:\/\/)\[[0-9a-f:.]+\]/i.test(core);
    const defangedScheme = core.replace(/^https?:\/\//i, (scheme) =>
      scheme.toLowerCase().startsWith('https') ? 'hxxps://' : 'hxxp://'
    );
    const defangedCore = isIpv6Url
      ? defangedScheme.replace(/^(hxxps?:\/\/\[)([^\]]+)(\].*)$/i, (_m, pre: string, host: string, rest: string) =>
          `${pre}${host.replace(/:/g, '[:]')}${rest.replace(/\[\.\]|\./g, '[.]')}`
        )
      : defangedScheme.replace(/\[\.\]|\./g, '[.]');
    return `${defangedCore}${trailing}`;
  };
  return text
    .replace(
      /(?:https?:\/\/|hxxps?:\/\/)(?:\[[0-9a-f:.]+\][^\s<>"']*|[^\s<>"']+)|(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])(?::\d{2,5})?(?:\/[^\s<>"']*)?|(?<![a-z0-9.-])(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"']*)?/gi,
      (url) => defang(url)
    )
    .replace(/@/g, ' at ')
    .replace(/[#$^*]/g, '')
    .replace(/[ \t]{2,}/g, ' ').trim();
}

/**
 * Assembles a structured plain-text incident summary covering triage status, transaction
 * metadata, inspected file evidence, defanged links, and optional NCRP-safe redaction.
 */
export function buildComplaintSummary(
  data: ComplaintFormInput,
  options: { ncrpSafe: boolean }
): string {
  const safeUrl = data.primaryUrl
    ? options.ncrpSafe
      ? sanitizeForNcrpPortal(data.primaryUrl)
      : defangForAlert(data.primaryUrl)
    : 'None detected';

  const modeLabel =
    data.triageMode === 'loss'
      ? 'Financial loss already occurred (urgent freeze request)'
      : data.triageMode === 'pending'
        ? 'Triage pending — confirm whether any funds were debited'
        : 'Preventive report (no financial debit reported)';

  const tierLabel = getTrustLevelLabel(data.riskLevel, data.inspectionLimited);

  const lines: string[] = [
    'Cyber Crime Incident Summary (Prepared locally via KavachLens)',
    `Status: ${modeLabel}`,
    `Suspected Category: ${data.category || 'Suspected Online Fraud'}`,
    `Local Heuristic Triage: ${data.riskScore}/100 (${tierLabel})`,
    `Date and Time: ${data.dateTime.trim() || 'To be confirmed'}`,
    `Suspect Phone / UPI / Handle: ${data.suspectContact.trim() || 'See attached screenshot'}`,
  ];

  if (data.triageMode === 'loss') {
    lines.push(`Amount Lost (INR): ${data.amountInr.trim() || 'To be added'}`);
    lines.push(`12-digit UTR / Transaction ID: ${data.utrNumber.trim() || 'To be added'}`);
    lines.push(`Bank / UPI App: ${data.bankOrApp.trim() || 'To be added'}`);
  }

  if (data.fileEvidence) {
    lines.push(
      `Inspected File: ${data.fileEvidence.fileName} (${data.fileEvidence.sizeBytes} bytes, ${data.fileEvidence.detectedType})`
    );
    lines.push(
      `File SHA-256: ${data.fileEvidence.sha256 || 'Not computed (exceeded 25 MB local cap)'}`
    );
    lines.push(
      `File Flags: ${data.fileEvidence.flags.length > 0 ? data.fileEvidence.flags.join('; ') : 'None flagged locally'}`
    );
  }

  lines.push(`Suspicious URL (defanged): ${safeUrl}`);
  lines.push(`Assessment Summary: ${data.summaryLine}`);

  const trimmedOriginal = data.originalMessage.trim();
  if (trimmedOriginal && !data.fileEvidence) {
    const processedOriginal = options.ncrpSafe
      ? sanitizeForNcrpPortal(trimmedOriginal)
      : trimmedOriginal;
    lines.push('');
    lines.push('Original Message Text:');
    lines.push(processedOriginal);
  }

  lines.push('');
  lines.push(
    'Note: This draft is prepared for manual filing on cybercrime.gov.in, calling 1930, or reporting on Chakshu (sancharsaathi.gov.in/sfc). Verify all transaction IDs and attach unedited screenshots before submitting.'
  );

  const combined = lines.join('\n');
  if (!options.ncrpSafe) {
    return combined;
  }
  return combined
    .split('\n')
    .map((line) => sanitizeForNcrpPortal(line))
    .join('\n');
}

/** Constructs an explicit user-triggered WhatsApp Web share link without auto-sending. */
export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/**
 * Triggers a local client-side `.txt` Blob download for the drafted complaint dossier,
 * applying NCRP redaction synchronously when `ncrpSafe` is enabled.
 */
export function downloadTextReport(filename: string, content: string, ncrpSafe: boolean): void {
  const report = ncrpSafe
    ? content
        .split('\n')
        .map((line) => sanitizeForNcrpPortal(line))
        .join('\n')
    : content;
  const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
