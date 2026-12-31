// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SCAM_RULES } from '../../data/rules';
import { TRIAGE_SCOPE_BANNER, analyzeMessage } from '../../engine';
import { IndiaActionKit } from '../IndiaActionKit';
import { PrivacyBadge } from '../PrivacyBadge';
import { RulesEvalLab } from '../RulesEvalLab';
import { ScannerLab } from '../ScannerLab';
import { RiskGauge } from '../scanner/RiskGauge';

afterEach(cleanup);

describe('Interactive UI Component Verification', () => {
  it('renders RiskGauge with honest verdict labels, inspection limit badge, and triage scope note', () => {
    const { rerender } = render(<RiskGauge score={0} level="safe" />);
    expect(screen.getByRole('img', { name: /NO KNOWN SIGNALS/i })).toBeTruthy();
    expect(screen.getByText(TRIAGE_SCOPE_BANNER)).toBeTruthy();

    rerender(
      <RiskGauge
        score={45}
        level="caution"
        inspectionLimited
        inspectionLimitReason="Truncated at 25 MB local cap."
      />
    );
    expect(screen.getByRole('img', { name: /INSPECTION LIMITED/i })).toBeTruthy();
    expect(screen.getByText('Truncated at 25 MB local cap.')).toBeTruthy();
  });

  it('toggles PrivacyBadge telemetry popover open and closed via button and Escape key', () => {
    render(<PrivacyBadge lastLatencyMs={3.42} activeRuleCount={14} />);
    const toggle = screen.getByRole('button', {
      name: /0 Scan Bytes Uploaded · Local Triage telemetry/i,
    });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

});
