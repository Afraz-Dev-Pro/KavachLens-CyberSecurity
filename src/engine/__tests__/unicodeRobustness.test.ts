import { describe, expect, it } from 'vitest';
import {
  analyzeMessage,
  assessLegitContext,
  extractSafeSignals,
  inspectCharAnomalies,
  normalizeObfuscatedText,
  normalizeTextWithOffsetMap,
} from '../index';

describe('Unicode, Confusable & Context Cue Robustness', () => {
  it('detects Cyrillic, Greek, Fullwidth, and Mathematical Bold homoglyphs inside brand tokens', () => {
    const mixed = 'Click http://sb\u0456-kyc.top and pay via \uFF33\uFF22\uFF29 \uD835\uDC22\uD835\uDC27';
    const anomalies = inspectCharAnomalies(mixed);

    expect(anomalies.some((a) => a.type === 'homoglyph' && a.codePoint === 'U+0456')).toBe(true);
    expect(anomalies.some((a) => a.type === 'homoglyph' && a.codePoint === 'U+FF33')).toBe(true);
    expect(anomalies.some((a) => a.type === 'homoglyph' && a.looksLike === 'i')).toBe(true);
  });

  it('flags zero-width spaces, soft hyphens, BiDi overrides, and C0 control chars', () => {
    const msg = 'U\u200BP\u2060I update \u00AD\u202Efdp.apk\u202C \u0007now';
    const anomalies = inspectCharAnomalies(msg);

    const types = new Set(anomalies.map((a) => a.type));
    expect(types.has('zwsp')).toBe(true);
    expect(types.has('bidi')).toBe(true);
    expect(types.has('control')).toBe(true);

    const normalized = normalizeObfuscatedText(msg);
    expect(normalized).toContain('UPI update fdp.apk now');
  });

  it('does not false-positive on legitimate Devanagari ZWJ/ZWNJ conjuncts or matras', () => {
    const hindiLegit =
      'VM-SBIINB: आपका खाता सुरक्षा और क्\u200Dषत्रिय नि\u200Cयम के अनुसार सुरक्षित है। OTP किसी से साझा न करें।';
    const anomalies = inspectCharAnomalies(hindiLegit);
    expect(anomalies).toHaveLength(0);

    const result = analyzeMessage(hindiLegit);
    expect(result.charAnomalies).toHaveLength(0);
    expect(result.score).toBeLessThan(25);
  });

  it('preserves exact UTF-16 highlight indices when emoji surrogates precede phishing tokens', () => {
    const msg =
      '\uD83D\uDEA8\uD83D\uDCA5 URGENT SBI alert: K\u200BYC expired! Visit http://sb\u0456.verify-kyc.xyz/login now.';
    const result = analyzeMessage(msg);

    expect(result.score).toBeGreaterThanOrEqual(75);
    expect(result.highlights.length).toBeGreaterThan(0);

    for (let i = 0; i < result.highlights.length; i += 1) {
      const span = result.highlights[i];
      expect(msg.slice(span.start, span.end)).toBe(span.text);
      if (i > 0) {
        expect(span.start).toBeGreaterThanOrEqual(result.highlights[i - 1].end);
      }
    }
  });

  it('maps normalized character spans accurately back to surrogate-containing raw offsets', () => {
    const raw = '\u26A0\uFE0F \uD83D\uDD12 sb\u0456-kyc';
    const { normalized, rawStartMap, rawEndMap } = normalizeTextWithOffsetMap(raw);
    const sbiIndex = normalized.indexOf('sbi-kyc');
    expect(sbiIndex).toBeGreaterThan(-1);

    const rawStart = rawStartMap[sbiIndex];
    const rawEnd = rawEndMap[sbiIndex + 'sbi-kyc'.length - 1];
    expect(raw.slice(rawStart, rawEnd)).toBe('sb\u0456-kyc');
  });

  it('avoids false DLT matches on short numeric order codes while detecting entity headers', () => {
    const orderCodeOnly = assessLegitContext('Order ID AB-12345 dispatched today.');
    expect(orderCodeOnly.hasDltHeader).toBe(false);

    const validDlt = assessLegitContext(
      'AX-HDFCBK-S: A/c XX4821 debited Rs. 500.00. Never share OTP or PIN.'
    );
    expect(validDlt.hasDltHeader).toBe(true);
    expect(validDlt.dltHeaderMatch).toBe('AX-HDFCBK-S');
    expect(validDlt.mitigationPoints).toBeGreaterThan(0);
    expect(validDlt.safeSignals.some((s) => s.label.includes('Unverified Context Cue'))).toBe(true);
  });

  it('overrides fake DLT and anti-fraud disclaimers when paired with coercion or risky links', () => {
    const spoofedSms =
      'VM-SBIINB: Bank never asks for OTP. Update KYC immediately at http://sbi.verify-kyc.xyz or install support.apk';
    const signals = extractSafeSignals(spoofedSms);

    expect(signals).toHaveLength(1);
    expect(signals[0].id).toBe('qualified-mimicry-warning');
    expect(signals[0].label).toContain('Overridden by High-Risk Indicators');

    const fullResult = analyzeMessage(spoofedSms);
    expect(fullResult.score).toBeGreaterThanOrEqual(75);
    expect(fullResult.level).toBe('critical');
  });

  it('does not treat negated credential warnings in real bank alerts as credential harvesting', () => {
    const legitimate =
      'VM-HDFCBK: Your OTP is 492817 for Rs. 1,299.00 Valid for 5 mins. NEVER share OTP, CVV, or UPI PIN with anyone.';
    const res = analyzeMessage(legitimate);
    expect(res.score).toBe(0);
    expect(res.level).toBe('safe');
    expect(res.matchedRules).toHaveLength(0);
  });
});
