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

  it('switches RulesEvalLab cleanly between Dev (N=60) and Held-Out (N=36) benchmarks with provenance', () => {
    const onToggleRule = vi.fn();
    render(<RulesEvalLab rules={SCAM_RULES} onToggleRule={onToggleRule} />);

    expect(screen.getByText(/Development Corpus \(N=60\)/i)).toBeTruthy();
    const holdoutTab = screen.getByRole('tab', { name: /Held-Out Benchmark \(N=36\)/i });
    fireEvent.click(holdoutTab);

    expect(screen.getByText(/synthetic benchmark/i)).toBeTruthy();
    expect(screen.getByText(/HOLD_SCAM_001/)).toBeTruthy();

    const detailButtons = screen.getAllByRole('button', { name: /Details/i });
    fireEvent.click(detailButtons[0]);
    expect(screen.getByText(/Provenance:/i)).toBeTruthy();
  });

  it('toggles ScannerLab between Message / URL and File / APK X-Ray modes cleanly', () => {
    const onModeChange = vi.fn();
    const msg = 'Order shipped via BlueDart.';
    const analysis = analyzeMessage(msg, SCAM_RULES);

    render(
      <ScannerLab
        inputText={msg}
        onInputChange={vi.fn()}
        analysis={analysis}
        rules={SCAM_RULES}
        scannerMode="message"
        onScannerModeChange={onModeChange}
        fileResult={null}
        onFileResultChange={vi.fn()}
      />
    );

    const fileTab = screen.getByRole('button', { name: /File \/ APK X-Ray/i });
    fireEvent.click(fileTab);
    expect(onModeChange).toHaveBeenCalledWith('file');
  });

  it('switches IndiaActionKit between EN, हिन्दी, and Hinglish alerts cleanly without defaulting to financial loss on safe text', () => {
    const safeMsg = 'VM-HDFCBK: A/c XX4821 credited Rs. 1,000.00. Never share OTP.';
    const analysis = analyzeMessage(safeMsg, SCAM_RULES);

    render(<IndiaActionKit analysis={analysis} inputText={safeMsg} scanSource="message" />);

    expect(screen.getByText(/Local Heuristic Triage: 0\/100 \(NO KNOWN SIGNALS\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText(/साइबर फ्रॉड चेतावनी/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Hinglish' }));
    expect(screen.getByText(/OPEN MAT KAREIN|click mat karein/i)).toBeTruthy();
  });
});
