import { describe, expect, it, vi } from 'vitest';
import {
  analyzeMessage,
  analyzeUrls,
  evaluateDataset,
  extractSafeSignals,
  inspectCharAnomalies,
  normalizeObfuscatedText,
} from '../index';
import type { DatasetSample, ScamRule } from '../../types';

describe('KavachLens Core Engine', () => {
  describe('Indian scam detection', () => {
    it('flags urgent SBI KYC phishing SMS with spoofed subdomain as critical', () => {
      const msg =
