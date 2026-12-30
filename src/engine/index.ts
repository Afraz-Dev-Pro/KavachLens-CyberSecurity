export { analyzeMessage, evaluateDataset } from './analyzer';
export {
  inspectCharAnomalies,
  lookupHomoglyph,
  normalizeObfuscatedText,
  normalizeTextWithOffsetMap,
  type NormalizedOffsetMap,
} from './charXray';
export {
  getPrivacyGuardStatus,
  hasStrictConnectNoneCsp,
  installPrivacyGuard,
  resetPrivacyGuardState,
  type GuardableGlobal,
  type PrivacyGuardStatus,
} from './privacyGuard';
export {
  assessLegitContext,
  extractSafeSignals,
  type LegitContextAssessment,
  type SafeSignalContext,
} from './safeSignals';
export { analyzeUrls, extractUrlsWithSpans, type ExtractedUrlSpan } from './urlAnatomy';
export {
  MAX_LOCAL_INSPECT_BYTES,
  buildSyntheticZipBuffer,
  computeSha256Hex,
  createDemoFileSample,
  inspectFile,
  inspectFileBuffer,
  parseZipEntryNames,
  type DemoFileSample,
} from './fileXray';
export {
  VT_UPLOAD_HOME_URL,
  buildVtDomainUrl,
  buildVtFileUrl,
  buildVtIpUrl,
  buildVtUrlReport,
  normalizeUrlForVt,
} from './vtLinks';
