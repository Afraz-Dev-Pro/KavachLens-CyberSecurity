import { describe, expect, it, vi } from 'vitest';
import {
  analyzeMessage,
  analyzeUrls,
  evaluateDataset,
  extractSafeSignals,
  inspectCharAnomalies,
  normalizeObfuscatedText,
} from '../index';
