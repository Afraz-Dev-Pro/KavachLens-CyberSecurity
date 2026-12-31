import type { RiskLevel } from '../types';

/** Mandatory scope notice displayed below every Message and File triage gauge. */
export const TRIAGE_SCOPE_BANNER =
  'Local heuristic triage only. Absence of matching rules does not verify the sender or guarantee safety. Verify independently via official apps or 1930.';

/** Short badge verdicts mapped from internal risk tiers without asserting safety guarantees. */
export const TRUST_LEVEL_LABELS: Record<RiskLevel, string> = {
  safe: 'NO KNOWN SIGNALS',
  caution: 'LOW-CONFIDENCE SIGNALS',
  suspicious: 'SUSPICIOUS SIGNALS',
  critical: 'HIGH-RISK SIGNALS',
};

/** Expanded gauge banner labels paired with local triage severity indicators. */
export const TRUST_LEVEL_GAUGE_LABELS: Record<RiskLevel, string> = {
  safe: 'NO KNOWN SIGNALS',
  caution: 'LOW-CONFIDENCE SIGNALS · CAUTION',
  suspicious: 'SUSPICIOUS SIGNALS',
  critical: 'HIGH-RISK SIGNALS · CRITICAL',
};

/**
 * Resolves the compact header/summary label for a local heuristic triage result,
 * overriding the verdict to `INSPECTION LIMITED` whenever scanning was capped.
 */
export function getTrustLevelLabel(
  level: RiskLevel,
  inspectionLimited = false
): string {
  if (inspectionLimited) {
    return 'INSPECTION LIMITED';
  }
  return TRUST_LEVEL_LABELS[level];
}

/**
 * Resolves the full gauge badge label displayed directly beneath the SVG threat meter,
 * surfacing `INSPECTION LIMITED` whenever inspection could not complete fully.
 */
export function getGaugeTrustLabel(
  level: RiskLevel,
  inspectionLimited = false
): string {
  if (inspectionLimited) {
    return 'INSPECTION LIMITED';
  }
  return TRUST_LEVEL_GAUGE_LABELS[level];
}
