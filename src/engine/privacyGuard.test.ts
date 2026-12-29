import { describe, it, expect, beforeEach } from 'vitest';
import {
  getPrivacyGuardStatus,
  hasStrictConnectNoneCsp,
  installPrivacyGuard,
  resetPrivacyGuardState,
  type GuardableGlobal,
} from './privacyGuard';

describe('privacyGuard', () => {
  beforeEach(() => {
    resetPrivacyGuardState();
  });
