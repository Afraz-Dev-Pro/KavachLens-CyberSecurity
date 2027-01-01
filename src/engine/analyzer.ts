import defaultCatalogRules from '../data/rules';
import type {
  AnalysisResult,
  AttackStage,
  AttackStageStatus,
  CharAnomaly,
  DatasetSample,
  EvalMetrics,
  EvalSampleResult,
  HighlightSpan,
  MatchedRule,
  RiskLevel,
  RuleCategory,
  ScamRule,
  Severity,
} from '../types';
import { inspectCharAnomalies, normalizeTextWithOffsetMap } from './charXray';
import { assessLegitContext } from './safeSignals';
import { extractUrlsWithSpans, type ExtractedUrlSpan } from './urlAnatomy';

const FALLBACK_INDIAN_SCAM_RULES: ScamRule[] = [
  {
    id: 'IN_KYC_URGENCY',
    name: 'Urgent KYC / Account Suspension Threat',
    category: 'urgency',
    weight: 28,
    enabled: true,
    description: 'Detects urgent bank, PAN, or SIM KYC suspension threats demanding immediate action.',
    keywords: [
      'kyc expire',
      'kyc expired',
      'account blocked',
      'account will be blocked',
      'account suspended',
      'sim will be deactivated',
      'update kyc immediately',
      'pan card blocked',
    ],
    patterns: [
      'kyc\\s+(?:is\\s+|has\\s+)?(?:pending|expir\\w*|suspend\\w*|block\\w*|deactivat\\w*)',
      '(?:bank|sbi|hdfc|icici|axis|account|sim|netbanking)\\s+(?:will\\s+be\\s+|is\\s+)?(?:blocked|suspended|deactivated|closed)\\s*(?:today|within|\\d+|immediately)?',
    ],
    indianContext: 'Common SBI/HDFC/ICICI and TRAI SIM deactivation phishing lure in India.',
  },
  {
    id: 'IN_UPI_COLLECT_TRAP',
    name: 'UPI Collect / QR Receive Money Lure',
    category: 'upi_payment',
    weight: 35,
    enabled: true,
    description:
      'Flags deceptive prompts asking users to enter their UPI PIN or approve a collect request to receive money.',
    keywords: [
      'enter upi pin to receive',
      'approve collect request',
      'scan qr to receive',
      'upi pin to claim',
      'cashback approved',
    ],
    patterns: [
      '(?:enter|submit|put|type)\\s+(?:your\\s+)?upi\\s+pin\\s+(?:to|for)\\s+(?:receive|credit|refund|claim|cashback)',
      '(?:approve|accept)\\s+(?:the\\s+)?(?:upi\\s+)?(?:collect|payment)\\s+request',
      'scan\\s+(?:this\\s+)?qr\\s+(?:code\\s+)?to\\s+receive',
    ],
    indianContext: 'Exploits confusion between UPI Collect Requests and incoming payments.',
  },
  {
    id: 'IN_DIGITAL_ARREST_COERCION',
    name: 'Digital Arrest / Law Enforcement Impersonation',
    category: 'authority',
    weight: 42,
    enabled: true,
    description: 'Identifies fake CBI, ED, Mumbai Police, or NCB parcel coercion threats.',
    keywords: [
      'digital arrest',
      'cbi officer',
      'narcotics parcel',
      'aadhaar linked to crime',
      'money laundering case',
      'rbi verification account',
    ],
    patterns: [
      '(?:cbi|ed|ncb|enforcement\\s+directorate|crime\\s+branch|cyber\\s+cell|mumbai\\s+police)\\b.*(?:arrest|warrant|parcel|skype|video\\s+call|aadhaar|laundering)',
      'digital\\s+arrest',
    ],
    indianContext: 'Targets Indian citizens with fake Skype/video interrogation and escrow demands.',
  },
  {
    id: 'IN_ELECTRICITY_DISCONNECT',
    name: 'Electricity Bill Disconnection Scam',
    category: 'urgency',
    weight: 52,
    enabled: true,
    description:
      'Flags fake late-night power disconnection threats impersonating BESCOM, MSEDCL, Tata Power, or state discoms.',
    keywords: [
      'electricity power will be disconnected',
      'power supply will be disconnected',
      'electricity officer',
      'previous month bill not updated',
    ],
    patterns: [
      '(?:electricity|power\\s+supply)\\s+(?:will\\s+be\\s+)?disconnected\\s+(?:tonight|today|at\\s+\\d)',
      '(?:electricity|discom|bescom|msedcl|tata\\s+power)\\s+(?:officer|helpline|support)',
    ],
    indianContext: 'Classic Indian night-time electricity disconnection SMS calling a personal mobile.',
  },
  {
    id: 'IN_REMOTE_ACCESS_APK',
    name: 'Remote Access App / Malicious APK Lure',
    category: 'remote_access',
    weight: 38,
    enabled: true,
    description:
      'Detects requests to install AnyDesk, TeamViewer, QuickSupport, or sideloaded Android .apk files.',
    keywords: [
      'download anydesk',
      'install anydesk',
      'teamviewer quicksupport',
      'download apk',
      'support.apk',
    ],
    patterns: [
      '\\b(?:anydesk|teamviewer|quicksupport|rustdesk|airdroid)\\b',
      '\\b[\\w.-]+\\.apk\\b',
    ],
    indianContext: 'Attackers use screen-sharing or malicious APKs to harvest banking SMS OTPs.',
  },
  {
    id: 'IN_CREDENTIAL_HARVEST',
    name: 'OTP / PIN / CVV Credential Harvesting',
    category: 'credential_harvest',
    weight: 34,
    enabled: true,
    description:
      'Detects explicit demands asking victims to share, submit, or enter OTP, CVV, ATM PIN, or netbanking passwords.',
    patterns: [
      '\\b(?:share|enter|send|submit|provide|confirm|tell)\\s+(?:your\\s+)?(?:otp|cvv|atm\\s+pin|upi\\s+pin|mpin|netbanking\\s+password)\\b',
    ],
    indianContext: 'Banks and RBI never ask customers to share OTP, PIN, or CVV over SMS/call.',
  },
  {
    id: 'IN_REWARD_LOTTERY_LURE',
    name: 'Lottery, Cashback & Reward Lure',
    category: 'reward_lure',
    weight: 28,
    enabled: true,
    description: 'Detects fake KBC lottery, PM scheme, or surprise cashback reward claims.',
    keywords: [
      'congratulations you won',
      'kbc lottery',
      'claim your reward',
      'lottery winner',
      'processing fee to claim',
    ],
    patterns: [
      '(?:congratulations|winner|lottery|lucky\\s+draw)\\b.*(?:rs\\.?|inr|lakh|crore|prize|claim)',
    ],
    indianContext: 'Advance-fee and phishing lure claiming surprise prize money or cashback.',
  },
  {
    id: 'IN_PARCEL_CUSTOMS_IMPERSONATION',
    name: 'Courier / Customs Seized Parcel Threat',
    category: 'impersonation',
    weight: 32,
    enabled: true,
    description: 'Flags fake FedEx, DHL, BlueDart, or India Post customs seizure alerts.',
    keywords: [
      'customs seized',
      'parcel returned',
      'fedex parcel',
      'illegal items in your parcel',
    ],
    patterns: [
      '(?:fedex|dhl|bluedart|delhivery|india\\s+post|customs)\\b.*(?:seized|illegal|drugs|passport|clearance\\s+fee|returned)',
    ],
    indianContext: 'Pretext often used to escalate into fake police/cyber-cell extortion calls.',
  },
  {
    id: 'IN_FAKE_CALLBACK_NUMBER',
    name: 'Urgent Personal Mobile Callback Pressure',
    category: 'impersonation',
    weight: 22,
    enabled: true,
    description: 'Detects official-impersonating alerts urging calls to unverified 10-digit mobile numbers.',
    patterns: [
      '(?:call|contact|whatsapp)\\s+(?:immediately\\s+|our\\s+officer\\s+)?(?:on\\s+|at\\s+)?(?:\\+91[-\\s]?)?[6-9]\\d{9}\\b',
    ],
    indianContext: 'Legitimate Indian banks use 1800/shortcodes rather than 10-digit personal mobile numbers.',
  },
];

const SEVERITY_RANK: Record<Severity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

const NEGATION_PREFIX_REGEX =
  /\b(?:never|not|don'?t|do\s+not|avoid|refuse|mat|na|nahi|kabhi\s+mat|kabhi\s+nahi)(?:\s+to)?\s+$|(?:कभी|किसी(?:\s+को|\s+के\s+साथ)?|मत|न|नहीं)\s*$/i;

const HINDI_NEGATION_SUFFIX_REGEX = /^\s*(?:न\s*करें|न\s*बताएं|न\s*भेजें|मत\s*करें|नहीं\s*करें)/;

function getEffectiveRules(customRules?: ScamRule[]): ScamRule[] {
  if (customRules !== undefined) {
    return customRules;
  }

  // Once Member 2 expands src/data/rules.ts beyond the Phase 1 stub, honor it directly.
  if (defaultCatalogRules.length > 5) {
    return defaultCatalogRules;
  }

  const fallbackById = new Map(FALLBACK_INDIAN_SCAM_RULES.map((rule) => [rule.id, rule]));
  const merged = defaultCatalogRules.map((rule) => {
    const fallback = fallbackById.get(rule.id);
    if (!fallback) return rule;
    return {
      ...rule,
      keywords: Array.from(new Set([...(rule.keywords ?? []), ...(fallback.keywords ?? [])])),
      patterns: Array.from(new Set([...(rule.patterns ?? []), ...(fallback.patterns ?? [])])),
    };
  });

  const existingIds = new Set(merged.map((r) => r.id));
  for (const fallback of FALLBACK_INDIAN_SCAM_RULES) {
    if (!existingIds.has(fallback.id)) {
      merged.push(fallback);
    }
  }
  return merged;
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function severityFromWeight(weight: number): Severity {
  if (weight >= 35) return 'critical';
  if (weight >= 25) return 'high';
  if (weight >= 15) return 'medium';
  return 'low';
}

const KEYWORD_REGEX_CACHE = new Map<string, RegExp | null>();
const PATTERN_REGEX_CACHE = new Map<string, RegExp | null>();
const MAX_REGEX_CACHE_ENTRIES = 1024;

function compilePatternRegex(pattern: string | RegExp): RegExp | null {
  try {
    if (pattern instanceof RegExp) {
      const flags = new Set(pattern.flags.split(''));
      flags.add('g');
      flags.add('i');
      return new RegExp(pattern.source, Array.from(flags).join(''));
    }
    const cached = PATTERN_REGEX_CACHE.get(pattern);
    if (cached !== undefined) {
      if (cached) cached.lastIndex = 0;
      return cached;
    }
    const compiled = new RegExp(pattern, 'gi');
    if (PATTERN_REGEX_CACHE.size < MAX_REGEX_CACHE_ENTRIES) {
      PATTERN_REGEX_CACHE.set(pattern, compiled);
    }
    return compiled;
  } catch {
    if (typeof pattern === 'string' && PATTERN_REGEX_CACHE.size < MAX_REGEX_CACHE_ENTRIES) {
      PATTERN_REGEX_CACHE.set(pattern, null);
    }
    return null;
  }
}

function findKeywordRegex(keyword: string): RegExp | null {
  const trimmed = keyword.trim();
  if (!trimmed) return null;
  const cached = KEYWORD_REGEX_CACHE.get(trimmed);
  if (cached !== undefined) {
    if (cached) cached.lastIndex = 0;
    return cached;
  }
  const escaped = escapeRegExp(trimmed);
  const startBoundary = /^[a-z0-9]/i.test(trimmed) ? '(?<![a-z0-9])' : '';
  const endBoundary = /[a-z0-9]$/i.test(trimmed) ? '(?![a-z0-9])' : '';
  const compiled = new RegExp(`${startBoundary}${escaped}${endBoundary}`, 'gi');
  if (KEYWORD_REGEX_CACHE.size < MAX_REGEX_CACHE_ENTRIES) {
    KEYWORD_REGEX_CACHE.set(trimmed, compiled);
  }
  return compiled;
}

function mapNormalizedSpanToRaw(
  normStart: number,
  normEnd: number,
  rawStartMap: number[],
  rawEndMap: number[]
): { start: number; end: number } | null {
  if (normStart < 0 || normEnd <= normStart || normEnd - 1 >= rawEndMap.length) {
    return null;
  }
  return {
    start: rawStartMap[normStart],
    end: rawEndMap[normEnd - 1],
  };
}

function isNegatedCredentialMatch(
  rule: ScamRule,
  normalizedText: string,
  matchStart: number,
  matchEnd = matchStart
): boolean {
  if (rule.category !== 'credential_harvest' && rule.id !== 'IN_UPI_COLLECT_TRAP' && rule.id !== 'IN_QR_RECEIVE_DECEPTION') {
    return false;
  }
  const prefix = normalizedText.slice(Math.max(0, matchStart - 36), matchStart);
  const matched = normalizedText.slice(matchStart, matchEnd);
  const suffix = normalizedText.slice(matchEnd, Math.min(normalizedText.length, matchEnd + 24));
  if (NEGATION_PREFIX_REGEX.test(prefix) || HINDI_NEGATION_SUFFIX_REGEX.test(suffix)) {
    return true;
  }
  // Guard legitimate Hindi advisories like "ओटीपी किसी के साथ साझा न करें"
  if (/(?:किसी\s+(?:को|के\s+साथ)|कभी)\s+.{0,16}(?:न|नहीं|मत)/.test(normalizedText.slice(Math.max(0, matchStart - 24), Math.min(normalizedText.length, matchEnd + 24)))) {
    return true;
  }
  // Guard exact benign phrase "कभी शेयर न करें" / "साझा न करें"
  if (/(?:साझा\s*न|शेयर\s*न|न\s*बताएं|मत\s*दें)/.test(`${matched}${suffix}`)) {
    return true;
  }
  return false;
}

const DEVANAGARI_TEST_REGEX = /[\u0900-\u097F]/;

function collectRuleRegexMatches(
  regex: RegExp,
  rule: ScamRule,
  normalized: string,
  rawStartMap: number[],
  rawEndMap: number[],
  rawText: string,
  severity: Severity,
  matchedStrings: Set<string>,
  ruleSpans: HighlightSpan[],
  hasDevanagari = true
): void {
  if (!hasDevanagari && DEVANAGARI_TEST_REGEX.test(regex.source)) return;
  regex.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(normalized)) !== null) {
    if (match[0].length === 0) {
      regex.lastIndex += 1;
      continue;
    }
    if (isNegatedCredentialMatch(rule, normalized, match.index, match.index + match[0].length)) continue;

    const mapped = mapNormalizedSpanToRaw(
      match.index,
      match.index + match[0].length,
      rawStartMap,
      rawEndMap
    );
    if (!mapped) continue;

    const rawSlice = rawText.slice(mapped.start, mapped.end);
    matchedStrings.add(rawSlice);
    ruleSpans.push({
      start: mapped.start,
      end: mapped.end,
      text: rawSlice,
      ruleId: rule.id,
      category: rule.category,
      severity,
      reason: `${rule.name}: ${rule.description}`,
    });
  }
}

function resolveNonOverlappingHighlights(spans: HighlightSpan[]): HighlightSpan[] {
  if (spans.length <= 1) return spans;

  const sorted = [...spans].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    const sevDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    if (sevDiff !== 0) return sevDiff;
    return b.end - b.start - (a.end - a.start);
  });

  const resolved: HighlightSpan[] = [];
  for (const span of sorted) {
    if (span.end <= span.start) continue;
    const prev = resolved[resolved.length - 1];
    if (!prev || span.start >= prev.end) {
      resolved.push(span);
    }
  }
  return resolved;
}

function findEnclosingTokenBounds(text: string, index: number, charLen: number): {
  start: number;
  end: number;
} {
  let start = index;
  while (start > 0 && !/\s/.test(text[start - 1])) {
    start -= 1;
  }
  let end = index + charLen;
  while (end < text.length && !/\s/.test(text[end])) {
    end += 1;
  }
  return { start, end };
}

function buildCharAnomalyFindings(
  text: string,
  anomalies: CharAnomaly[]
): { matchedRules: MatchedRule[]; highlights: HighlightSpan[]; totalScore: number } {
  if (anomalies.length === 0) {
    return { matchedRules: [], highlights: [], totalScore: 0 };
  }

  const byType = new Map<CharAnomaly['type'], CharAnomaly[]>();
  for (const anomaly of anomalies) {
    const bucket = byType.get(anomaly.type) ?? [];
    bucket.push(anomaly);
    byType.set(anomaly.type, bucket);
  }

  const matchedRules: MatchedRule[] = [];
  const highlights: HighlightSpan[] = [];
  let totalScore = 0;

  const configs: Record<
    CharAnomaly['type'],
    { ruleId: string; name: string; base: number; perItem: number; cap: number; severity: Severity }
  > = {
    homoglyph: {
      ruleId: 'TECH_CHAR_HOMOGLYPH',
      name: 'Cross-Script Homoglyph Spoofing',
      base: 16,
      perItem: 6,
      cap: 34,
      severity: 'critical',
    },
    zwsp: {
      ruleId: 'TECH_CHAR_INVISIBLE',
      name: 'Zero-Width / Invisible Character Evasion',
      base: 16,
      perItem: 5,
      cap: 30,
      severity: 'high',
    },
    bidi: {
      ruleId: 'TECH_CHAR_BIDI',
      name: 'BiDi Override Character Injection',
      base: 22,
      perItem: 12,
      cap: 40,
      severity: 'critical',
    },
    control: {
      ruleId: 'TECH_CHAR_CONTROL',
      name: 'Unexpected Control Character Injection',
      base: 10,
      perItem: 4,
      cap: 20,
      severity: 'medium',
    },
  };

  for (const [type, list] of byType.entries()) {
    const cfg = configs[type];
    const contribution = Math.min(cfg.cap, cfg.base + (list.length - 1) * cfg.perItem);
    totalScore += contribution;

    const summaryTokens = Array.from(
      new Set(
        list.map((item) =>
          item.looksLike
            ? `${item.codePoint} (looks like '${item.looksLike}')`
            : `${item.codePoint} (${item.name})`
        )
      )
    );

    matchedRules.push({
      ruleId: cfg.ruleId,
      name: cfg.name,
      category: 'obfuscation',
      weight: cfg.cap,
      scoreContribution: contribution,
      matchedText: summaryTokens.slice(0, 5),
      reason: `Detected ${list.length} ${type} anomaly character(s): ${summaryTokens.slice(0, 3).join(', ')}.`,
      indianContext:
        'Scammers inject lookalike Cyrillic/Greek letters or zero-width spaces to bypass SMS filters and spoof bank URLs.',
    });

    const seenSpanKeys = new Set<string>();
    for (const item of list) {
      const bounds = findEnclosingTokenBounds(text, item.index, item.char.length);
      const key = `${bounds.start}:${bounds.end}`;
      if (seenSpanKeys.has(key)) continue;
      seenSpanKeys.add(key);

      highlights.push({
        start: bounds.start,
        end: bounds.end,
        text: text.slice(bounds.start, bounds.end),
        ruleId: cfg.ruleId,
        category: 'obfuscation',
        severity: cfg.severity,
        reason: item.looksLike
          ? `${item.name} (${item.codePoint}) spoofing ASCII '${item.looksLike}'`
          : `${item.name} (${item.codePoint}) hidden inside token`,
      });
    }
  }

  return {
    matchedRules,
    highlights,
    totalScore: Math.min(45, totalScore),
  };
}

function buildUrlFindings(
  text: string,
  extractedUrls: ExtractedUrlSpan[]
): { matchedRules: MatchedRule[]; highlights: HighlightSpan[]; totalScore: number } {
  const riskySpans = extractedUrls.filter((entry) => entry.anatomy.riskContribution > 0);
  if (riskySpans.length === 0) {
    return { matchedRules: [], highlights: [], totalScore: 0 };
  }

  const sortedByRisk = [...riskySpans].sort(
    (a, b) => b.anatomy.riskContribution - a.anatomy.riskContribution
  );
  const strongest = sortedByRisk[0].anatomy.riskContribution;
  const secondarySum = sortedByRisk
    .slice(1)
    .reduce((acc, item) => acc + item.anatomy.riskContribution, 0);
  const totalScore = Math.min(70, Math.round(strongest + secondarySum * 0.3));

  const allFlags = Array.from(new Set(riskySpans.flatMap((entry) => entry.anatomy.flags)));
  const matchedRules: MatchedRule[] = [
    {
      ruleId: 'TECH_URL_DECEPTION',
      name: 'Suspicious / Spoofed URL Anatomy',
      category: 'link_deception',
      weight: 45,
      scoreContribution: totalScore,
      matchedText: riskySpans.map((entry) => entry.anatomy.raw),
      reason: `Flagged ${riskySpans.length} risky URL(s) with indicators: ${allFlags.join(', ')}.`,
      indianContext:
        'Indian phishing kits abuse brand-in-subdomain tricks, risky TLDs (.xyz/.top), shorteners, and .apk drops.',
    },
  ];

  const highlights: HighlightSpan[] = riskySpans.map((entry) => ({
    start: entry.start,
    end: entry.end,
    text: text.slice(entry.start, entry.end),
    ruleId: 'TECH_URL_DECEPTION',
    category: 'link_deception',
    severity: entry.anatomy.riskContribution >= 40 ? 'critical' : 'high',
    reason: `URL deception flags: ${entry.anatomy.flags.join(', ')}`,
  }));

  return { matchedRules, highlights, totalScore };
}

function classifyRiskLevel(score: number): RiskLevel {
  if (score >= 75) return 'critical';
  if (score >= 50) return 'suspicious';
  if (score >= 25) return 'caution';
  return 'safe';
}

function buildAttackPath(
  score: number,
  matchedRules: MatchedRule[],
  charAnomalies: CharAnomaly[],
  extractedUrls: ExtractedUrlSpan[]
): AttackStage[] {
  const byCategory = (categories: RuleCategory[]): string[] =>
    matchedRules.filter((r) => categories.includes(r.category)).map((r) => r.ruleId);

  const stage1Rules = byCategory(['urgency', 'reward_lure']);
  const stage2Rules = Array.from(
    new Set([
      ...byCategory(['authority', 'impersonation', 'obfuscation']),
      ...(charAnomalies.length > 0 ? ['TECH_CHAR_XRAY'] : []),
      ...extractedUrls
        .filter((u) =>
          u.anatomy.flags.some(
            (f) =>
              f.startsWith('brand_in_subdomain') ||
              f.startsWith('brand_lookalike_domain') ||
              f === 'punycode_idn' ||
              f === 'userinfo_credential_trap'
          )
        )
        .map(() => 'TECH_URL_BRAND_SPOOF'),
    ])
  );
  const stage3Rules = Array.from(
    new Set([
      ...byCategory(['link_deception', 'remote_access']),
      ...extractedUrls
        .filter((u) => u.anatomy.riskContribution > 0)
        .map(() => 'TECH_URL_DECEPTION'),
    ])
  );
  const stage4Rules = Array.from(
    new Set([
      ...byCategory(['upi_payment', 'credential_harvest', 'remote_access']),
      ...extractedUrls
        .filter((u) =>
          u.anatomy.flags.some((f) => f === 'apk_malware_download' || f === 'upi_intent_link')
        )
        .map(() => 'TECH_MALICIOUS_PAYLOAD'),
    ])
  );

  const stageStatus = (rulesForStage: string[], criticalThreshold: number): AttackStageStatus => {
    if (rulesForStage.length === 0) return 'clear';
    return score >= criticalThreshold || rulesForStage.length >= 2 ? 'critical' : 'triggered';
  };

  const activeEarlyStages = [stage1Rules, stage2Rules, stage3Rules, stage4Rules].filter(
    (arr) => arr.length > 0
  ).length;

  const impactStatus: AttackStageStatus =
    score >= 75 || (score >= 50 && activeEarlyStages >= 2)
      ? 'critical'
      : score >= 25
        ? 'triggered'
        : 'clear';

  const impactRules = matchedRules.map((r) => r.ruleId);

  return [
    {
      id: 'lure-channel',
      step: 1,
      title: 'Lure & Channel',
      description:
        stage1Rules.length > 0
          ? 'Psychological urgency, account-block threat, or reward lure detected in message hook.'
          : 'No coercive urgency or reward hook detected.',
      status: stageStatus(stage1Rules, 70),
      matchedRules: stage1Rules,
    },
    {
      id: 'deception-layer',
      step: 2,
      title: 'Deception Layer',
      description:
        stage2Rules.length > 0
          ? 'Authority/brand impersonation or Unicode homoglyph/ZWSP spoofing detected.'
          : 'No brand impersonation or Unicode evasion detected.',
      status: stageStatus(stage2Rules, 65),
      matchedRules: stage2Rules,
    },
    {
      id: 'delivery-vector',
      step: 3,
      title: 'Delivery Vector',
      description:
        stage3Rules.length > 0
          ? 'Suspicious link anatomy, shortener, APK drop, or remote-access channel detected.'
          : 'No risky delivery link or remote-access vector detected.',
      status: stageStatus(stage3Rules, 65),
      matchedRules: stage3Rules,
    },
    {
      id: 'payload-action',
      step: 4,
      title: 'Payload / Action',
      description:
        stage4Rules.length > 0
          ? 'Targets sensitive OTP/PIN/CVV theft, UPI collect approval, or device takeover.'
          : 'No credential harvesting or UPI PIN trap detected.',
      status: stageStatus(stage4Rules, 60),
      matchedRules: stage4Rules,
    },
    {
      id: 'impact-defense',
      step: 5,
      title: 'Impact & Defense',
      description:
        impactStatus === 'critical'
          ? 'High financial/account takeover risk flagged locally by KavachLens.'
          : impactStatus === 'triggered'
            ? 'Moderate caution advised; verify independently via official channels.'
            : 'No known attack-chain rules matched locally; verify sender independently via official channels.',
      status: impactStatus,
      matchedRules: impactRules,
    },
  ];
}

export const HIGH_IMPACT_CATEGORIES = new Set<RuleCategory>([
  'upi_payment',
  'remote_access',
  'credential_harvest',
  'authority',
]);

export const SCORING_MODEL = {
  highImpactMultiplier: 1.6,
  highImpactMinWeight: 20,
  categoryDecayFactors: [1.0, 0.6, 0.35] as const,
  urlScoreCap: 70,
  charAnomalyScoreCap: 45,
  defaultCutoff: 50,
} as const;

function buildSummary(
  level: RiskLevel,
  score: number,
  matchedRules: MatchedRule[],
  safeSignalCount: number,
  inspectionLimited = false,
  inspectionLimitReason?: string
): string {
  if (inspectionLimited) {
    const limitNote = inspectionLimitReason ? ` ${inspectionLimitReason}` : '';
    return `Inspection limited (${score}/100): partial local scan only.${limitNote} Verify independently via official apps or 1930.`;
  }
  if (level === 'critical') {
    const topNames = matchedRules
      .slice(0, 2)
      .map((r) => r.name)
      .join(' + ');
    return `High-risk signals (${score}/100): ${topNames || 'multiple high-risk indicators'}. Do not click links, share OTP/PIN, or approve payments.`;
  }
  if (level === 'suspicious') {
    return `Suspicious signals (${score}/100) matching ${matchedRules.length} threat indicator(s). Verify strictly via official bank/1930 channels before acting.`;
  }
  if (level === 'caution') {
    return `Low-confidence signals (${score}/100): partial heuristic matches (${matchedRules.length} rule hit). Double-check sender authenticity.`;
  }
  return safeSignalCount > 0
    ? `No known signals (${score}/100): ${safeSignalCount} unverified context cue(s) observed with no active rule matches.`
    : `No known signals (${score}/100): no Indian phishing rules, malicious URLs, or Unicode anomalies matched locally.`;
}

/**
 * Deterministic, zero-network, synchronous Indian scam & phishing analyzer.
 */
export function analyzeMessage(text: string, customRules?: ScamRule[]): AnalysisResult {
  const MAX_ANALYSIS_LENGTH = 20_000;
  const inspectionLimited = text.length > MAX_ANALYSIS_LENGTH;
  const inspectionLimitReason = inspectionLimited
    ? 'Input exceeded 20,000 characters and was safely truncated.'
    : undefined;
  if (inspectionLimited) text = text.slice(0, MAX_ANALYSIS_LENGTH);
  const startMs = performance.now();

  if (!text || !text.trim()) {
    return {
      score: 0,
      level: 'safe',
      latencyMs: Number((performance.now() - startMs).toFixed(3)),
      matchedRules: [],
      highlights: [],
      urls: [],
      charAnomalies: [],
      safeSignals: [],
      attackPath: buildAttackPath(0, [], [], []),
      summary: 'Enter an SMS, WhatsApp forward, UPI prompt, or URL to inspect it locally.',
      inspectionLimited,
      inspectionLimitReason,
    };
  }

  const charAnomalies = inspectCharAnomalies(text);
  const normalizedMap = normalizeTextWithOffsetMap(text);
  const { normalized, rawStartMap, rawEndMap } = normalizedMap;
  const normalizedLower = normalized.toLowerCase();
  const hasDevanagari = DEVANAGARI_TEST_REGEX.test(normalized);
  const extractedUrls = extractUrlsWithSpans(text, normalizedMap);
  const urls = extractedUrls.map((entry) => entry.anatomy);

  const activeRules = getEffectiveRules(customRules).filter((rule) => rule.enabled);
  const rawRuleMatches: Array<{ rule: ScamRule; matchedText: string[]; spans: HighlightSpan[] }> = [];

  for (const rule of activeRules) {
    const matchedStrings = new Set<string>();
    const ruleSpans: HighlightSpan[] = [];
    const severity = severityFromWeight(rule.weight);

    if (rule.keywords) {
      for (const kw of rule.keywords) {
        const trimmedKw = kw.trim();
        if (!trimmedKw || !normalizedLower.includes(trimmedKw.toLowerCase())) continue;
        const kwRegex = findKeywordRegex(trimmedKw);
        if (kwRegex) {
          collectRuleRegexMatches(
            kwRegex,
            rule,
            normalized,
            rawStartMap,
            rawEndMap,
            text,
            severity,
            matchedStrings,
            ruleSpans,
            hasDevanagari
          );
        }
      }
    }

    if (rule.patterns) {
      for (const pattern of rule.patterns) {
        const regex = compilePatternRegex(pattern);
        if (regex) {
          collectRuleRegexMatches(
            regex,
            rule,
            normalized,
            rawStartMap,
            rawEndMap,
            text,
            severity,
            matchedStrings,
            ruleSpans,
            hasDevanagari
          );
        }
      }
    }

    if (matchedStrings.size > 0) {
      rawRuleMatches.push({
        rule,
        matchedText: Array.from(matchedStrings),
        spans: ruleSpans,
      });
    }
  }

  // Diminishing returns within identical rule categories prevent redundant noise inflation
  const sortedRuleMatches = [...rawRuleMatches].sort(
    (a, b) => b.rule.weight - a.rule.weight
  );
  const categoryHits = new Map<RuleCategory, number>();
  const matchedRules: MatchedRule[] = [];
  const candidateHighlights: HighlightSpan[] = [];
  let ruleScore = 0;

  for (const item of sortedRuleMatches) {
    const hits = categoryHits.get(item.rule.category) ?? 0;
    categoryHits.set(item.rule.category, hits + 1);
    const scale =
      hits === 0
        ? SCORING_MODEL.categoryDecayFactors[0]
        : hits === 1
          ? SCORING_MODEL.categoryDecayFactors[1]
          : SCORING_MODEL.categoryDecayFactors[2];
    const impactBoost =
      hits === 0 &&
      HIGH_IMPACT_CATEGORIES.has(item.rule.category) &&
      item.rule.weight >= SCORING_MODEL.highImpactMinWeight
        ? SCORING_MODEL.highImpactMultiplier
        : 1;
    const contribution = Math.round(item.rule.weight * scale * impactBoost);
    ruleScore += contribution;

    matchedRules.push({
      ruleId: item.rule.id,
      name: item.rule.name,
      category: item.rule.category,
      weight: item.rule.weight,
      scoreContribution: contribution,
      matchedText: item.matchedText,
      reason: item.rule.description,
      indianContext: item.rule.indianContext,
    });

    candidateHighlights.push(...item.spans);
  }

  const charFindings = buildCharAnomalyFindings(text, charAnomalies);
  const urlFindings = buildUrlFindings(text, extractedUrls);

  matchedRules.push(...urlFindings.matchedRules, ...charFindings.matchedRules);
  candidateHighlights.push(...urlFindings.highlights, ...charFindings.highlights);

  const preMitigationScore = ruleScore + urlFindings.totalScore + charFindings.totalScore;
  const hasHighRiskIndicators =
    preMitigationScore >= 40 ||
    urlFindings.totalScore > 0 ||
    charFindings.totalScore > 0 ||
    matchedRules.some((r) =>
      ['upi_payment', 'credential_harvest', 'remote_access', 'authority'].includes(r.category)
    );

  const legitContext = assessLegitContext(text, {
    urls,
    charAnomalies,
    hasHighRiskIndicators,
  });

  const rawFinalScore = preMitigationScore - legitContext.mitigationPoints;
  const score = Math.max(0, Math.min(100, Math.round(rawFinalScore)));
  const level = classifyRiskLevel(score);
  const highlights = resolveNonOverlappingHighlights(candidateHighlights);
  const attackPath = buildAttackPath(score, matchedRules, charAnomalies, extractedUrls);
  const summary = buildSummary(
    level,
    score,
    matchedRules,
    legitContext.safeSignals.length,
    inspectionLimited,
    inspectionLimitReason
  );
  const latencyMs = Number((performance.now() - startMs).toFixed(3));

  return {
    score,
    level,
    latencyMs,
    matchedRules,
    highlights,
    urls,
    charAnomalies,
    safeSignals: legitContext.safeSignals,
    attackPath,
    summary,
    inspectionLimited,
    inspectionLimitReason,
  };
}

/**
 * Evaluates a labeled dataset of Indian scam/legitimate messages against the
 * supplied ScamRule[] configuration and returns confusion-matrix telemetry.
 */
export function evaluateDataset(
  samples: DatasetSample[],
  rules: ScamRule[],
  cutoff: number = SCORING_MODEL.defaultCutoff
): EvalMetrics {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let totalLatencyMs = 0;

  const perSampleResults: EvalSampleResult[] = samples.map((sample) => {
    const result = analyzeMessage(sample.text, rules);
    const predicted = result.score >= cutoff ? 'scam' : 'legit';
    const correct = predicted === sample.label;

    if (sample.label === 'scam' && predicted === 'scam') tp += 1;
    else if (sample.label === 'legit' && predicted === 'scam') fp += 1;
    else if (sample.label === 'legit' && predicted === 'legit') tn += 1;
    else if (sample.label === 'scam' && predicted === 'legit') fn += 1;

    totalLatencyMs += result.latencyMs;

    return {
      sampleId: sample.id,
      expected: sample.label,
      predicted,
      score: result.score,
      level: result.level,
      latencyMs: result.latencyMs,
      correct,
      matchedRuleIds: result.matchedRules.map((r) => r.ruleId),
    };
  });

  const precision = tp + fp > 0 ? Number((tp / (tp + fp)).toFixed(4)) : 0;
  const recall = tp + fn > 0 ? Number((tp / (tp + fn)).toFixed(4)) : 0;
  const f1 =
    precision + recall > 0
      ? Number(((2 * precision * recall) / (precision + recall)).toFixed(4))
      : 0;
  const falsePositiveRate = fp + tn > 0 ? Number((fp / (fp + tn)).toFixed(4)) : 0;
  const avgLatencyMs =
    samples.length > 0 ? Number((totalLatencyMs / samples.length).toFixed(3)) : 0;

  return {
    precision,
    recall,
    f1,
    falsePositiveRate,
    avgLatencyMs,
    confusionMatrix: { tp, fp, tn, fn },
    perSampleResults,
  };
}
