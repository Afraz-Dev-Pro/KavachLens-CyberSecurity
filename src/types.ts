/**
 * KavachLens Shared TypeScript Contracts (Single Source of Truth)
 * Owned by Member 1. Members 2 and 3 import all domain types from this module.
 */

/** Overall threat verdict tier derived from the 0-100 deterministic risk score. */
export type RiskLevel = 'safe' | 'caution' | 'suspicious' | 'critical';

/** Rule taxonomy categories spanning Indian social-engineering and technical vectors. */
export type RuleCategory =
  | 'urgency'
  | 'authority'
  | 'upi_payment'
  | 'link_deception'
  | 'credential_harvest'
  | 'reward_lure'
  | 'obfuscation'
  | 'remote_access'
  | 'impersonation'
  | 'safe_context'
  | (string & {});

/** Severity tier for matched evidence highlights and UI callouts. */
export type Severity = 'low' | 'medium' | 'high' | 'critical';

/** Character-offset span within the raw input text explaining why a substring triggered a rule. */
export interface HighlightSpan {
  /** Inclusive UTF-16 start offset in the analyzed message. */
  start: number;
  /** Exclusive UTF-16 end offset in the analyzed message. */
  end: number;
  /** Exact substring slice at [start, end). */
  text: string;
  /** Identifier of the triggering ScamRule or technical detector. */
  ruleId: string;
  /** Rule category used for color-coding highlights in Tab 1. */
  category: RuleCategory;
  /** Visual and analytical severity of this span. */
  severity: Severity;
  /** Human-readable forensic explanation for this highlighted phrase or token. */
  reason: string;
}

/** Structural breakdown and risk flags for an extracted URL or domain token. */
export interface UrlAnatomy {
  /** Original raw URL string as extracted from the input text. */
  raw: string;
  /** Scheme such as `http:`, `https:`, or `upi:` (empty if schemeless). */
  protocol: string;
  /** Optional `@` userinfo credential trap segment (e.g., `sbi.co.in@`). */
  userinfo: string;
  /** Subdomain portion preceding the registrable domain (e.g., `kyc-verify.hdfc`). */
  subdomain: string;
  /** Core domain label + TLD host target (e.g., `bit.ly` or `example.xyz`). */
  domain: string;
  /** Top-level domain suffix (e.g., `in`, `com`, `xyz`, `top`). */
  tld: string;
  /** Pathname component including leading `/`. */
  path: string;
  /** Raw query string starting with `?` when present. */
  query: string;
  /** Specific deception indicators detected on this URL (brand lookalike, @-trap, risky TLD, etc.). */
  flags: string[];
  /** True when the host is a raw IPv4/IPv6 address literal. */
  isIpAddress: boolean;
  /** True when any hostname label uses `xn--` Punycode / IDN encoding. */
  isPunycode: boolean;
  /** True when the host matches a known URL shortener domain. */
  isShortener: boolean;
  /** Numeric risk score points [0-100] contributed by this URL. */
  riskContribution: number;
}

/** Category of suspicious Unicode or invisible character obfuscation. */
export type CharAnomalyType = 'homoglyph' | 'zwsp' | 'bidi' | 'control';

/** Single suspicious character anomaly discovered during Unicode forensic scanning. */
export interface CharAnomaly {
  /** Zero-based character index in the raw input text. */
  index: number;
  /** The exact raw character found at `index`. */
  char: string;
  /** Formatted Unicode code point (e.g., `U+0430`, `U+200B`, `U+202E`). */
  codePoint: string;
  /** Descriptive Unicode/forensic character name. */
  name: string;
  /** Classification of evasion technique. */
  type: CharAnomalyType;
  /** Expected ASCII lookalike character when `type === 'homoglyph'`. */
  looksLike?: string;
}

/** Positive legitimacy indicator explaining why a benign message avoids false-positive flagging. */
export interface SafeSignal {
  /** Unique identifier of the legitimacy check. */
  id: string;
  /** Short UI badge label (e.g., `Official RBI / Bank Domain`, `No Credential Ask`). */
  label: string;
  /** Detailed explanation shown in the "Why Safe?" forensics panel. */
  detail: string;
}

/** Progression status of an attack chain stage in the 3D Attack-Path Visualizer. */
export type AttackStageStatus = 'clear' | 'triggered' | 'critical';

/** Node in the 5-stage social-engineering & technical kill-chain rendered in Tab 2. */
export interface AttackStage {
  /** Stage identifier (e.g., `hook`, `authority`, `obfuscation`, `trap`, `impact`). */
  id: string;
  /** 1-based sequence index along the attack path. */
  step: number;
  /** Concise stage title for HUD cards and 3D node tooltips. */
  title: string;
  /** Forensic summary of how this stage operates or why it remained clear. */
  description: string;
  /** Visual state mapped to 3D node color, pulse intensity, and beam flow. */
  status: AttackStageStatus;
  /** Rule IDs that activated this attack stage. */
  matchedRules: string[];
}

/** Single configurable detection rule authored by Member 2 and evaluated by the engine. */
export interface ScamRule {
  /** Unique stable rule identifier (e.g., `IN_KYC_URGENCY`). */
  id: string;
  /** Human-friendly rule name shown in Scanner Lab and Rules & Eval Lab. */
  name: string;
  /** Functional category used for scoring balance and UI grouping. */
  category: RuleCategory;
  /** Base point weight [0-100] contributed when this rule matches. */
  weight: number;
  /** Whether this rule is currently active during analysis. */
  enabled: boolean;
  /** Technical explanation of what this rule detects. */
  description: string;
  /** Case-insensitive literal keyword phrases to match. */
  keywords?: string[];
  /** Regular expression strings or RegExp literals matched against message text. */
  patterns?: (string | RegExp)[];
  /** India-specific fraud context (e.g., TRAI, RBI, NPCI, UPI collect, Aadhaar, Digital Arrest). */
  indianContext: string;
}

/** Runtime match record produced for each ScamRule or technical detector that fired. */
export interface MatchedRule {
  /** Triggered rule identifier. */
  ruleId: string;
  /** Display name of the triggered rule. */
  name: string;
  /** Category of the triggered rule. */
  category: RuleCategory;
  /** Configured weight of the rule at evaluation time. */
  weight: number;
  /** Actual points added to the final risk score after capping/diminishing rules. */
  scoreContribution: number;
  /** Matched substrings or tokens extracted from the message. */
  matchedText: string[];
  /** Clear explanation of why this rule fired on the current text. */
  reason: string;
  /** Indian threat context associated with this match. */
  indianContext: string;
}

/** Communication medium where an Indian scam or legitimate message typically appears. */
export type SampleChannel = 'SMS' | 'WhatsApp' | 'UPI' | 'Email' | 'Call';

/** Ground-truth binary classification label for dataset samples and failure cases. */
export type SampleLabel = 'scam' | 'legit';

/** Linguistic stratum for benchmark evaluation breakdowns. */
export type DatasetLanguage = 'EN' | 'HI' | 'Hinglish';

/** Labeled evaluation record maintained by Member 2 in `src/data/dataset.json`. */
export interface DatasetSample {
  /** Unique sample ID (e.g., `SCAM_001`, `LEGIT_001`). */
  id: string;
  /** Ground-truth label (`'scam'` or `'legit'`). */
  label: SampleLabel;
  /** Scenario or typology label (e.g., `KYC Expiry`, `Legitimate Bank Alert`). */
  category: string;
  /** Originating delivery channel. */
  channel: SampleChannel;
  /** Optional explicit linguistic stratum (`EN`, `HI`, or `Hinglish`). */
  language?: DatasetLanguage;
  /** Provenance label explaining how the sample was authored or sourced. */
  source?: string;
  /** True when the message is synthetic rather than raw victim correspondence. */
  isSynthetic?: boolean;
  /** Raw message text fed directly into the analyzer. */
  text: string;
  /** Curator notes explaining tricky signals or expected behavior. */
  notes: string;
}

/** Documented edge-case or false-positive/false-negative study in `src/data/failureCases.ts`. */
export interface FailureCase {
  /** Unique failure case identifier. */
  id: string;
  /** Short descriptive case title. */
  title: string;
  /** Exact input text demonstrating the edge case. */
  sampleText: string;
  /** Ground-truth label expected by human reviewers. */
  expected: SampleLabel;
  /** Label predicted by naive or earlier heuristics. */
  predicted: SampleLabel;
  /** Root cause analysis explaining why naive detection failed. */
  whyItFailed: string;
  /** Implemented or recommended rule/engine mitigation. */
  mitigation: string;
}

/** Standard 2x2 binary classification confusion matrix counts. */
export interface ConfusionMatrix {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}

/** Per-sample evaluation telemetry produced when running the dataset benchmark. */
export interface EvalSampleResult {
  sampleId: string;
  expected: SampleLabel;
  predicted: SampleLabel;
  score: number;
  level: RiskLevel;
  latencyMs: number;
  correct: boolean;
  matchedRuleIds: string[];
}

/** Aggregate evaluation metrics rendered in Tab 3 (Rules & Evaluation Lab). */
export interface EvalMetrics {
  precision: number;
  recall: number;
  f1: number;
  falsePositiveRate: number;
  avgLatencyMs: number;
  confusionMatrix: ConfusionMatrix;
  perSampleResults: EvalSampleResult[];
}

/** Supported language options for Member 3's shareable family & community alert drafts. */
export type AlertLanguage = 'en' | 'hi' | 'hinglish';

/** Resource category for Member 3's verified Indian cyber-safety directory. */
export type SafetyResourceCategory =
  | 'helpline'
  | 'portal'
  | 'upi_freeze'
  | 'bank_action'
  | 'telecom'
  | 'guideline';

/** Verified Indian cybercrime reporting channel or rapid-response playbook item. */
export interface SafetyResource {
  /** Unique resource identifier (e.g., `cybercrime-1930`, `sanchar-saathi-chakshu`). */
  id: string;
  /** Official helpline, portal, or action title. */
  title: string;
  /** Functional grouping for filtering and action cards. */
  category: SafetyResourceCategory;
  /** Phone number, USSD code, or official domain/handle. */
  contact: string;
  /** Reference URL (displayed safely for user verification, never auto-fetched). */
  url?: string;
  /** Concise description of when to use this resource. */
  description: string;
  /** Ordered immediate response steps for victims or targets. */
  steps: string[];
  /** Whether the helpline operates 24x7. */
  available24x7?: boolean;
}

/** Complete forensic output returned by the zero-latency local analysis engine. */
export interface AnalysisResult {
  /** Normalized threat score in the inclusive range [0, 100]. */
  score: number;
  /** Categorized threat verdict derived from `score`. */
  level: RiskLevel;
  /** Client-side synchronous execution time in milliseconds. */
  latencyMs: number;
  /** Triggered rules and technical findings with score breakdown. */
  matchedRules: MatchedRule[];
  /** Exact non-overlapping or ordered character spans for inline text highlighting. */
  highlights: HighlightSpan[];
  /** Extracted and dissected URLs/links found in the message. */
  urls: UrlAnatomy[];
  /** Unicode homoglyph, zero-width, bidi, and control character anomalies. */
  charAnomalies: CharAnomaly[];
  /** Positive legitimacy cues supporting safe verdicts and false-positive transparency. */
  safeSignals: SafeSignal[];
  /** Five-stage attack progression driving Tab 2's 3D Attack-Path Visualizer. */
  attackPath: AttackStage[];
  /** Concise human-readable verdict summary for cards and alert generators. */
  summary: string;
  /** True when analysis was capped or otherwise incomplete; never represents a clean verdict. */
  inspectionLimited: boolean;
  /** Human-readable reason that analysis was incomplete. */
  inspectionLimitReason?: string;
}

/** Top-level workspace navigation tabs across the 4 KavachLens modules. */
export type AppTab = 'scanner' | 'visualizer' | 'eval' | 'action';

/** Active forensic input mode driving global header, 3D scene, and Action Kit state. */
export type ActiveScanSource = 'message' | 'file';

/** Shared component props contract for Member 3's Tab 1 Scanner Lab. */
export interface ScannerLabProps {
  inputText: string;
  onInputChange: (value: string) => void;
  analysis: AnalysisResult;
  rules: ScamRule[];
  scannerMode: ActiveScanSource;
  onScannerModeChange: (mode: ActiveScanSource) => void;
  fileResult: FileXrayResult | null;
  onFileResultChange: (result: FileXrayResult | null) => void;
  onNavigateTab?: (tab: AppTab) => void;
}

/** Shared component props contract for Member 1's Tab 2 3D Attack-Path Visualizer. */
export interface ThreatSceneProps {
  analysis: AnalysisResult;
  inputText?: string;
  scanSource?: ActiveScanSource;
  fileResult?: FileXrayResult | null;
  onNavigateTab?: (tab: AppTab) => void;
  onSelectStage?: (stage: AttackStage) => void;
}

/** Shared component props contract for Member 2's Tab 3 Rules & Evaluation Lab. */
export interface RulesEvalLabProps {
  rules: ScamRule[];
  onToggleRule: (ruleId: string) => void;
  onUpdateRuleWeight?: (ruleId: string, weight: number) => void;
  onResetRules?: () => void;
  evaluateText?: (text: string) => AnalysisResult;
  onLoadInScanner?: (text: string) => void;
}

/** Shared component props contract for Member 3's Tab 4 India Action Kit. */
export interface IndiaActionKitProps {
  analysis: AnalysisResult;
  inputText: string;
  scanSource?: ActiveScanSource;
  fileResult?: FileXrayResult | null;
  resources?: SafetyResource[];
}

/** Individual forensic finding flagged during offline File & APK X-Ray inspection. */
export interface FileXrayFlag {
  id: string;
  severity: RiskLevel;
  title: string;
  detail: string;
}

/** Synthetic harmless demo specimen identifiers for one-click File & APK X-Ray testing. */
export type DemoFileSampleKind = 'fake-apk' | 'fake-pdf-exe' | 'legit-pdf';

/** Complete client-side forensic report for an inspected local file or synthetic buffer. */
export interface FileXrayResult {
  fileName: string;
  sizeBytes: number;
  reportedExtension: string;
  detectedType: string;
  magicHex: string;
  sha256: string;
  isDoubleExtension: boolean;
  isExtensionMismatch: boolean;
  isApkLike: boolean;
  apkMarkersFound: string[];
  riskScore: number;
  level: RiskLevel;
  flags: FileXrayFlag[];
  latencyMs: number;
  vtFileUrl: string;
  sizeCapNotice?: string;
  /** True when only partial or structurally incomplete inspection was possible. */
  inspectionLimited: boolean;
  inspectionLimitReason?: string;
}
