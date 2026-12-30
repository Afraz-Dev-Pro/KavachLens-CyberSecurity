// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { analyzeUrls, inspectFileBuffer } from '../../engine';
import { FileXrayPanel } from '../scanner/FileXrayPanel';
import { MessageBuffer } from '../scanner/MessageBuffer';
import { UrlDissector } from '../scanner/UrlDissector';

afterEach(cleanup);

describe('hostile strings render as inert React text', () => {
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

  it('renders a hostile filename as inert text in File X-Ray', async () => {
    const hostileName = '<img src=x onerror=alert(1)>.pdf.apk';
    const result = await inspectFileBuffer(new TextEncoder().encode('harmless test'), hostileName);
    const { container } = render(<FileXrayPanel fileResult={result} onFileResultChange={vi.fn()} />);
    expect(container.textContent).toContain(hostileName);
    expect(container.querySelector('img, script')).toBeNull();
    expect(Array.from(container.querySelectorAll('a')).every((link) => !link.href.startsWith('javascript:'))).toBe(true);
  });
});
