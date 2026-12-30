import type { RiskLevel } from '../types';

export const TRIAGE_SCOPE_BANNER =
  'Local heuristic triage only. Absence of matching rules does not verify the sender or guarantee safety. Verify independently via official apps or 1930.';

export const TRUST_LEVEL_LABELS: Record<RiskLevel, string> = {
  safe: 'NO KNOWN SIGNALS',
  caution: 'LOW-CONFIDENCE SIGNALS',
  suspicious: 'SUSPICIOUS SIGNALS',
  critical: 'HIGH-RISK SIGNALS',
};

export const TRUST_LEVEL_GAUGE_LABELS: Record<RiskLevel, string> = {
  safe: 'NO KNOWN SIGNALS',
  caution: 'LOW-CONFIDENCE SIGNALS · CAUTION',
  suspicious: 'SUSPICIOUS SIGNALS',
  critical: 'HIGH-RISK SIGNALS · CRITICAL',
};

export function getTrustLevelLabel(
  level: RiskLevel,
  inspectionLimited = false
): string {
  if (inspectionLimited) {
    return 'INSPECTION LIMITED';
  }
  return TRUST_LEVEL_LABELS[level];
}

export function getGaugeTrustLabel(
  level: RiskLevel,
  inspectionLimited = false
): string {
  if (inspectionLimited) {
    return 'INSPECTION LIMITED';
  }
  return TRUST_LEVEL_GAUGE_LABELS[level];
}
