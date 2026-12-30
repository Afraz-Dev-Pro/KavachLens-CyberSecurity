import type { CharAnomaly, SafeSignal, UrlAnatomy } from '../types';
import { inspectCharAnomalies } from './charXray';
import { analyzeUrls } from './urlAnatomy';

export interface SafeSignalContext {
  urls?: UrlAnatomy[];
  charAnomalies?: CharAnomaly[];
  hasHighRiskIndicators?: boolean;
}

export interface LegitContextAssessment {
  hasDltHeader: boolean;
  dltHeaderMatch: string | null;
  hasOfficialDomain: boolean;
  officialDomains: string[];
  hasSecurityDisclaimer: boolean;
  hasTransactionalPattern: boolean;
  hasCoercionOrTrap: boolean;
  mitigationPoints: number;
  safeSignals: SafeSignal[];
}

const DLT_HEADER_REGEX =
  /(?:^|[\s([\]])([A-Z]{2}-[A-Z0-9]{4,9}(?:-[STGP])?)(?=$|[\s:,.\])\-])/;

const DLT_CASE_INSENSITIVE_ENTITY_REGEX =
  /(?:^|[\s([\]])([A-Z]{2}-(?:SBIINB|SBICRD|SBIUPI|HDFCBK|ICICIB|AXISBK|KOTAKB|PAYTMB|AIRTEL|JIOINF|IRCTCi?|UIDAIA|NPCIIN|NICGOV|CYBERG|INDPST|BESCOM|MSEDCL)[A-Z0-9]{0,3}(?:-[STGP])?)(?=$|[\s:,.\])\-])/;

const ANTI_FRAUD_DISCLAIMER_PATTERNS = [
  /\b(?:never|do\s+not|don't)\s+share\s+(?:your\s+)?(?:otp|pin|cvv|mpin|upi\s+pin|password)\b/i,
  /\b(?:bank|rbi|sbi|hdfc|icici|axis)\s+(?:never|does\s+not)\s+ask(?:s)?\s+for\s+(?:otp|pin|cvv|password)\b/i,
  /\bdo\s+not\s+click\s+(?:on\s+)?unknown\s+links\b/i,
  /\bif\s+not\s+(?:done|initiated|authorized)\s+by\s+you\b/i,
];

const CREDENTIAL_ASK_PATTERN =
  /\b(?:enter|type|submit|share|send|provide|confirm|tell)\s+(?:your\s+)?(?:upi\s+pin|mpin|otp|cvv|atm\s+pin)\b/gi;

const NEGATION_BEFORE_ASK_PATTERN = /\b(?:never|not|don'?t|avoid|refuse)(?:\s+to)?\s+$/i;

const COERCION_OR_TRAP_PATTERNS = [
  /\b(?:approve|accept)\s+(?:the\s+)?(?:collect\s+request|payment\s+request)\b/i,
  /\b(?:scan\s+qr\s+(?:code\s+)?to\s+receive|receive\s+(?:rs\.?|inr)\s*\d+\s+via\s+upi\s+pin)\b/i,
  /\b(?:anydesk|teamviewer|quicksupport|rustdesk|airdroid)\b/i,
  /\.apk\b/i,
  /\b(?:digital\s+arrest|cbi\s+officer|narcotics\s+parcel|mumbai\s+crime\s+branch)\b/i,
  /\b(?:account|sim|aadhaar|pan|electricity|power)\s+(?:will\s+be\s+)?(?:blocked|suspended|deactivated|disconnected)\s+(?:today|tonight|within|in\s+\d+\s+(?:hr|hrs|hour|hours|min|mins))\b/i,
];

const TRANSACTIONAL_LEGIT_PATTERNS = [
  /\b(?:otp|one\s+time\s+password)\s+(?:is\s+)?\d{4,8}\b.*\bvalid(?:\s+for)?\s+\d+\s*(?:min|mins|minute|minutes|sec|secs)\b/i,
  /\ba\/c\s*[x*]{2,}\d{3,4}\b.*\b(?:debited|credited)\b/i,
  /\bpnr\s*[:#-]?\s*\d{8,10}\b.*\b(?:confirmed|booked|train|irctc)\b/i,
  /\bupi\s+ref(?:erence)?\s*(?:no\.?|#|:)?\s*\d{9,14}\b/i,
];

function hasNonNegatedCredentialAsk(text: string): boolean {
  CREDENTIAL_ASK_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CREDENTIAL_ASK_PATTERN.exec(text)) !== null) {
    const prefix = text.slice(Math.max(0, match.index - 28), match.index);
    if (!NEGATION_BEFORE_ASK_PATTERN.test(prefix)) {
      return true;
    }
  }
  return false;
}

function extractDltHeader(text: string): string | null {
  const exactEntity = DLT_CASE_INSENSITIVE_ENTITY_REGEX.exec(text);
  if (exactEntity) return exactEntity[1];

  const generic = DLT_HEADER_REGEX.exec(text);
  if (!generic) return null;

  const candidate = generic[1];
  const entityPart = candidate.split('-')[1] ?? '';
  // Ensure at least 4 letters so date/code patterns like "AB-12345" don't false-match
  const letterCount = (entityPart.match(/[A-Z]/g) ?? []).length;
  return letterCount >= 4 ? candidate : null;
}

/**
 * Evaluates positive Indian trust cues and anti-fraud markers for transparent
 * "Why Safe?" explanations and false-positive mitigation.
 */
export function assessLegitContext(
  text: string,
  context: SafeSignalContext = {}
): LegitContextAssessment {
  if (!text.trim()) {
    return {
      hasDltHeader: false,
      dltHeaderMatch: null,
      hasOfficialDomain: false,
      officialDomains: [],
      hasSecurityDisclaimer: false,
      hasTransactionalPattern: false,
      hasCoercionOrTrap: false,
      mitigationPoints: 0,
      safeSignals: [],
    };
  }

  const urls = context.urls ?? analyzeUrls(text);
  const charAnomalies = context.charAnomalies ?? inspectCharAnomalies(text);
  const hasRiskyUrl = urls.some((u) => u.riskContribution > 0);
  const hasCharAnomaly = charAnomalies.length > 0;

  const dltHeaderMatch = extractDltHeader(text);
  const hasDltHeader = dltHeaderMatch !== null;

  const officialDomains = urls
    .filter((u) => u.riskContribution === 0 && u.flags.includes('known_official_domain_format'))
    .map((u) => u.domain);
  const hasOfficialDomain = officialDomains.length > 0;

  const hasSecurityDisclaimer = ANTI_FRAUD_DISCLAIMER_PATTERNS.some((re) => re.test(text));
  const hasTransactionalPattern = TRANSACTIONAL_LEGIT_PATTERNS.some((re) => re.test(text));
  const hasCoercionOrTrap =
    hasNonNegatedCredentialAsk(text) || COERCION_OR_TRAP_PATTERNS.some((re) => re.test(text));

  const conflictingHighRisk =
    Boolean(context.hasHighRiskIndicators) || hasRiskyUrl || hasCharAnomaly || hasCoercionOrTrap;

  let mitigationPoints = 0;
  if (!conflictingHighRisk) {
    if (hasDltHeader) mitigationPoints += 12;
    if (hasOfficialDomain) mitigationPoints += 10;
    if (hasSecurityDisclaimer) mitigationPoints += 14;
    if (hasTransactionalPattern) mitigationPoints += 10;
  }

  const safeSignals: SafeSignal[] = [];

  if (!conflictingHighRisk) {
    if (hasDltHeader && dltHeaderMatch) {
      safeSignals.push({
        id: 'safe-dlt-header',
        label: `Unverified Context Cue: Matches DLT Sender Format (${dltHeaderMatch}; Sender Not Authenticated)`,
        detail: `Text matches a DLT-style sender format "${dltHeaderMatch}". This does not authenticate the sender.`,
      });
    }

    if (hasOfficialDomain) {
      safeSignals.push({
        id: 'safe-official-domain',
        label: `Unverified Context Cue: Matches Known Bank Domain Format (${officialDomains[0]})`,
        detail: `Referenced domain format matches a known domain (${officialDomains.join(', ')}); this cue alone is not proof of message safety.`,
      });
    }

    if (hasSecurityDisclaimer) {
      safeSignals.push({
        id: 'safe-security-disclaimer',
        label: 'Anti-Fraud Security Disclaimer',
        detail:
          'Contains standard RBI/bank protective language warning users never to share OTP, PIN, or CVV.',
      });
    }

    if (hasTransactionalPattern) {
      safeSignals.push({
        id: 'safe-transactional-context',
        label: 'Standard Masked Transactional Format',
        detail:
          'Follows genuine Indian bank/IRCTC alert conventions (masked account/PNR or timed OTP notice) without credential harvesting.',
      });
    }

    if (!hasRiskyUrl && !hasCharAnomaly && !hasCoercionOrTrap) {
      safeSignals.push({
        id: 'safe-no-trap',
        label: 'No Coercion, APK, or UPI Collect Trap',
        detail:
          'Zero risky URLs, zero homoglyph/ZWSP evasion, and no demand for remote-access apps or UPI PIN entry.',
      });
    }
  } else if (hasDltHeader || hasSecurityDisclaimer) {
    safeSignals.push({
      id: 'qualified-mimicry-warning',
      label: 'Qualified Cue: Overridden by High-Risk Indicators',
      detail:
        'Although a DLT-style prefix or standard bank disclaimer text is present, conflicting phishing/coercion signals override trust.',
    });
  }

  return {
    hasDltHeader,
    dltHeaderMatch,
    hasOfficialDomain,
    officialDomains,
    hasSecurityDisclaimer,
    hasTransactionalPattern,
    hasCoercionOrTrap,
    mitigationPoints,
    safeSignals,
  };
}

/**
 * Extracts transparent "Why Safe?" signals explaining legitimate trust cues.
 */
export function extractSafeSignals(
  text: string,
  context: SafeSignalContext = {}
): SafeSignal[] {
  return assessLegitContext(text, context).safeSignals;
}
