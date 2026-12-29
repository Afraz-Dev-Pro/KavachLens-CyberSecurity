export interface PrivacyGuardStatus {
  installed: boolean;
  cspEnforced: boolean;
  blockedAttempts: number;
  lastBlockedTarget: string | null;
}

export interface GuardableGlobal {
  fetch?: (...args: unknown[]) => unknown;
  navigator?: {
