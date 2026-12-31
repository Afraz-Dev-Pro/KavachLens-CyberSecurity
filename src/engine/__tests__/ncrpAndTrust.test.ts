import { describe, expect, it } from 'vitest';
import datasetJson from '../../data/dataset.json';
import holdoutDatasetJson from '../../data/holdoutDataset.json';
import { SCAM_RULES } from '../../data/rules';
import {
  FAMILY_ALERT_TEMPLATES,
  SAFETY_RESOURCES,
  buildComplaintSummary,
  sanitizeForNcrpPortal,
} from '../../data/safetyResources';
import type { DatasetSample, RiskLevel } from '../../types';
import { evaluateDataset, getGaugeTrustLabel, getTrustLevelLabel } from '../index';

describe('NCRP Sanitizer, Trust Wording & Benchmark Integrity', () => {
  it('enforces honest local heuristic trust labels across every severity and limit state', () => {
    const levels: RiskLevel[] = ['safe', 'caution', 'suspicious', 'critical'];
    for (const level of levels) {
      const normal = getTrustLevelLabel(level, false);
      const gauge = getGaugeTrustLabel(level, false);
      expect(normal).not.toContain('SAFE');
      expect(gauge).not.toContain('SAFE');
      expect(getTrustLevelLabel(level, true)).toBe('INSPECTION LIMITED');
      expect(getGaugeTrustLabel(level, true)).toBe('INSPECTION LIMITED');
    }

    expect(getTrustLevelLabel('safe')).toBe('NO KNOWN SIGNALS');
    expect(getTrustLevelLabel('caution')).toBe('LOW-CONFIDENCE SIGNALS');
    expect(getTrustLevelLabel('suspicious')).toBe('SUSPICIOUS SIGNALS');
    expect(getTrustLevelLabel('critical')).toBe('HIGH-RISK SIGNALS');
  });

  it('defangs bare domains, schemes, and exact IPv4 addresses without corrupting decimals or multi-octets', () => {
    const input =
      'Paid Rs. 2,500.00 and Rs. 1,50,000.75 via http://103.21.244.50/pay or sbi-kyc.top. Ref 1234.56.78.90.12 #urgent @scam';
    const clean = sanitizeForNcrpPortal(input);

    expect(clean).toContain('Rs. 2,500.00');
    expect(clean).toContain('Rs. 1,50,000.75');
    expect(clean).toContain('hxxp://103[.]21[.]244[.]50/pay');
    expect(clean).toContain('sbi-kyc[.]top');
    expect(clean).toContain('1234.56.78.90.12');
    expect(clean).toContain('at scam');
    expect(clean).not.toMatch(/[#$^*@]/);

    // Performance check on adversarial dot pattern
    const start = performance.now();
    sanitizeForNcrpPortal(`${'a.'.repeat(5000)}1`);
    expect(performance.now() - start).toBeLessThan(50);
  });

});
