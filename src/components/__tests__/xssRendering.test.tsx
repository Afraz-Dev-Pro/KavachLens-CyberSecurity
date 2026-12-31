// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { analyzeMessage, analyzeUrls, inspectFileBuffer } from '../../engine';
import { IndiaActionKit } from '../IndiaActionKit';
import { FileXrayPanel } from '../scanner/FileXrayPanel';
import { MessageBuffer } from '../scanner/MessageBuffer';
import { UrlDissector } from '../scanner/UrlDissector';

afterEach(cleanup);

describe('hostile strings render as inert React text and UI components preserve redaction/spoof cues', () => {
  it('renders pasted HTML and script strings as textarea text without execution', () => {
    const onInputChange = vi.fn();
    const hostile = '<img src=x onerror=alert(1)><script>alert(1)</script> javascript:alert(1)';
    render(<MessageBuffer inputText={hostile} onInputChange={onInputChange} enabledRules={1} />);

    expect((screen.getByRole('textbox', { name: /paste sms/i }) as HTMLTextAreaElement).value).toBe(hostile);
    expect(document.querySelector('img, script')).toBeNull();
  });

  it('renders URL anatomy as text and never creates a javascript href', () => {
    const urls = analyzeUrls('https://example.com/<img src=x onerror=alert(1)> javascript:alert(1)');
    const { container } = render(<UrlDissector urls={urls} />);
    expect(container.querySelector('img, script')).toBeNull();
    expect(Array.from(container.querySelectorAll('a')).every((link) => !link.href.startsWith('javascript:'))).toBe(true);
  });

  it('highlights brand_in_subdomain spoofed subdomains in UrlDissector', () => {
    const urls = analyzeUrls('Verify now at https://sbi.verify-kyc.example/login');
    expect(urls).toHaveLength(1);
    expect(urls[0].flags.some((f) => f.startsWith('brand_in_subdomain:'))).toBe(true);

    render(<UrlDissector urls={urls} />);
    expect(screen.getByText('sub (spoof):')).toBeTruthy();
  });

  it('renders a hostile filename as inert text in File X-Ray', async () => {
    const hostileName = '<img src=x onerror=alert(1)>.pdf.apk';
    const result = await inspectFileBuffer(new TextEncoder().encode('harmless test'), hostileName);
    const { container } = render(<FileXrayPanel fileResult={result} onFileResultChange={vi.fn()} />);
    expect(container.textContent).toContain(hostileName);
    expect(container.querySelector('img, script')).toBeNull();
    expect(Array.from(container.querySelectorAll('a')).every((link) => !link.href.startsWith('javascript:'))).toBe(true);
  });

  it('applies NCRP-Safe Redaction consistently to Download .txt Report while preserving Rs. 2,500.00 and scammer@ybl', async () => {
    const msg = 'Pay Rs. 2,500.00 #urgent to scammer@ybl via https://sbi.verify-kyc.example/login';
    const analysis = analyzeMessage(msg);
    const capturedBlobs: Blob[] = [];
    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    URL.createObjectURL = vi.fn((blob: Blob | MediaSource) => {
      capturedBlobs.push(blob as Blob);
      return 'blob:mock-report';
    });
    URL.revokeObjectURL = vi.fn();

    try {
      render(<IndiaActionKit analysis={analysis} inputText={msg} scanSource="message" />);
      fireEvent.change(screen.getByLabelText(/Suspect Phone \/ SMS Header \/ UPI ID/i), {
        target: { value: 'scammer@ybl' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Download \.txt Report/i }));

      expect(capturedBlobs).toHaveLength(1);
      const text = await capturedBlobs[0].text();
      expect(text).toContain('Rs. 2,500.00');
      expect(text).toContain('scammer at ybl');
      expect(text).toContain('hxxps://sbi[.]verify-kyc[.]example/login');
      expect(text).not.toMatch(/[#$^*]/);
    } finally {
      clickSpy.mockRestore();
      URL.createObjectURL = originalCreateObjectUrl;
      URL.revokeObjectURL = originalRevokeObjectUrl;
    }
  });
});
