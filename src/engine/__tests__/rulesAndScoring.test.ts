import { describe, expect, it } from 'vitest';
import datasetJson from '../../data/dataset.json';
import { SCAM_RULES } from '../../data/rules';
import type { DatasetSample, ScamRule } from '../../types';
import { analyzeMessage, evaluateDataset } from '../index';

const REPRESENTATIVE_TRIGGERS: Array<{ ruleId: string; text: string }> = [
  {
    ruleId: 'IN_UPI_COLLECT_TRAP',
    text: 'Cashback approved! Approve the collect request and enter upi pin to receive money now.',
  },
  {
    ruleId: 'IN_KYC_URGENCY',
    text: 'Dear customer, your SBI YONO KYC expired today and your bank account will be blocked.',
  },
  {
    ruleId: 'IN_DIGITAL_ARREST_COERCION',
    text: 'CBI officer notice: digital arrest warrant issued for money laundering parcel on Skype video call.',
  },
  {
    ruleId: 'IN_ELECTRICITY_DISCONNECT',
    text: 'Urgent BESCOM alert: electricity power will be disconnected tonight because previous month bill not updated.',
  },
  {
    ruleId: 'IN_PARCEL_CUSTOMS_IMPERSONATION',
    text: 'FedEx parcel held at customs with illegal passport items; pay customs clearance fee immediately.',
  },
  {
    ruleId: 'IN_TASK_INVESTMENT_SCAM',
    text: 'Work from home part time job: earn Rs. 5,000 daily on Telegram prepaid task with guaranteed profit.',
  },
  {
    ruleId: 'IN_REMOTE_ACCESS_APK',
    text: 'Install AnyDesk QuickSupport or download support.apk and enable screen share now.',
  },
  {
    ruleId: 'IN_SUSPICIOUS_URL_PATTERN',
    text: 'Update details immediately via http://sbi-verify.xyz/login or bit.ly/3rbi99',
  },
  {
    ruleId: 'IN_OBFUSCATION_EVASION',
    text: 'Open hxxps://hdfc[.]verify-check.com or enter 0tp for k y c check.',
  },
  {
    ruleId: 'IN_GOVT_TAX_REFUND_LURE',
    text: 'Income tax refund approved by RBI; submit release fee to claim Rs. 18,500 subsidy.',
  },
  {
    ruleId: 'IN_URGENCY_PENALTY_PRESSURE',
    text: 'Final warning: respond within 2 hours or pay heavy penalty and face legal action.',
  },
  {
    ruleId: 'IN_CREDENTIAL_HARVEST',
    text: 'Share your 6 digit OTP and enter ATM PIN and CVV immediately to stop card suspension.',
  },
  {
    ruleId: 'IN_QR_RECEIVE_DECEPTION',
    text: 'Army buyer advance: scan qr to receive Rs. 12,000 payment into your GPay account.',
  },
  {
    ruleId: 'IN_PRIZE_LOTTERY_LOAN_BAIT',
    text: 'Congratulations you won KBC lottery Rs. 25 lakh! Pay processing fee to claim your reward.',
  },
];

describe('All 14 Indian Scam Rules, Decay Scoring & Cutoff Behavior', () => {
  it('triggers every single catalog rule individually on representative phrasing', () => {
    const ruleIds = new Set(SCAM_RULES.map((r) => r.id));
    expect(REPRESENTATIVE_TRIGGERS.map((t) => t.ruleId)).toEqual(
      expect.arrayContaining(Array.from(ruleIds))
    );

    for (const sample of REPRESENTATIVE_TRIGGERS) {
      const result = analyzeMessage(sample.text, SCAM_RULES);
      const matchedIds = result.matchedRules.map((r) => r.ruleId);
      expect(matchedIds).toContain(sample.ruleId);
      expect(result.score).toBeGreaterThan(0);
    }
  });

  it('disabling all matching rules suppresses lexical score contribution cleanly', () => {
    const msg = 'Dear SBI customer, your KYC expired and your account will be blocked today.';
    const full = analyzeMessage(msg, SCAM_RULES);
    expect(full.matchedRules.some((r) => r.ruleId === 'IN_KYC_URGENCY')).toBe(true);

    const disabled: ScamRule[] = SCAM_RULES.map((rule) => ({ ...rule, enabled: false }));
    const muted = analyzeMessage(msg, disabled);
    expect(muted.matchedRules).toHaveLength(0);
    expect(muted.score).toBe(0);
    expect(muted.level).toBe('safe');
  });

  it('applies diminishing multipliers across repeated matches within the same rule category', () => {
    const twoUrgencyRules: ScamRule[] = [
      {
        id: 'U1',
        name: 'Urgency One',
        category: 'urgency',
        weight: 20,
        enabled: true,
        description: 'First urgency test rule',
        keywords: ['alpha-urgency'],
        indianContext: 'Synthetic test context',
      },
      {
        id: 'U2',
        name: 'Urgency Two',
        category: 'urgency',
        weight: 20,
        enabled: true,
        description: 'Second urgency test rule',
        keywords: ['beta-urgency'],
        indianContext: 'Synthetic test context',
      },
      {
        id: 'U3',
        name: 'Urgency Three',
        category: 'urgency',
        weight: 20,
        enabled: true,
        description: 'Third urgency test rule',
        keywords: ['gamma-urgency'],
        indianContext: 'Synthetic test context',
      },
    ];

    const res = analyzeMessage('alpha-urgency beta-urgency gamma-urgency', twoUrgencyRules);
    expect(res.matchedRules).toHaveLength(3);
    const contribs = res.matchedRules.map((r) => r.scoreContribution);
    expect(contribs[0]).toBeGreaterThan(contribs[1]);
    expect(contribs[1]).toBeGreaterThan(contribs[2]);
    expect(res.score).toBeLessThan(60);
  });

  it('monotonically trades recall vs score threshold across dataset evaluation cutoffs', () => {
    const dev = datasetJson as DatasetSample[];
    const at40 = evaluateDataset(dev, SCAM_RULES, 40);
    const at50 = evaluateDataset(dev, SCAM_RULES, 50);
    const at75 = evaluateDataset(dev, SCAM_RULES, 75);

    expect(at40.recall).toBeGreaterThanOrEqual(at50.recall);
    expect(at50.recall).toBeGreaterThanOrEqual(at75.recall);
    expect(at40.falsePositiveRate).toBe(0);
    expect(at50.falsePositiveRate).toBe(0);
    expect(at75.falsePositiveRate).toBe(0);
  });

  it('clamps final threat scores cleanly inside [0, 100] even under stacked high-weight triggers', () => {
    const stacked =
      'FINAL WARNING! CBI Officer Digital Arrest warrant! Update SBI KYC at hxxps://sb\u0456.verify-kyc.xyz/patch.apk, install AnyDesk, share OTP and CVV, enter UPI PIN to receive cashback!';
    const result = analyzeMessage(stacked, SCAM_RULES);
    expect(result.score).toBe(100);
    expect(result.level).toBe('critical');
    expect(result.attackPath).toHaveLength(5);
    expect(result.attackPath.every((s) => s.matchedRules.length > 0 || s.status !== 'clear')).toBe(
      true
    );
  });

  it('returns clean idle verdict summary and 0 latency bugs on empty/whitespace input', () => {
    for (const empty of ['', '   \n\t  ']) {
      const res = analyzeMessage(empty, SCAM_RULES);
      expect(res.score).toBe(0);
      expect(res.level).toBe('safe');
      expect(res.matchedRules).toHaveLength(0);
      expect(res.urls).toHaveLength(0);
      expect(res.charAnomalies).toHaveLength(0);
      expect(res.inspectionLimited).toBe(false);
    }
  });
});
