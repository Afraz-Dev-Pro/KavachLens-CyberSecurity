import { describe, expect, it } from 'vitest';
import {
  VT_UPLOAD_HOME_URL,
  analyzeMessage,
  analyzeUrls,
  buildVtDomainUrl,
  buildVtFileUrl,
  buildVtIpUrl,
  buildVtUrlReport,
  extractUrlsWithSpans,
  normalizeUrlForVt,
} from '../index';

describe('URL Anatomy & VirusTotal Link Builder Robustness', () => {
  it('flags @ userinfo deception traps mimicking Indian banks', () => {
    const urls = analyzeUrls('Verify immediately at https://sbi.co.in@evil-kyc.xyz/login');
    expect(urls).toHaveLength(1);
    expect(urls[0].userinfo).toBe('sbi.co.in');
    expect(urls[0].domain).toBe('evil-kyc.xyz');
    expect(urls[0].flags).toContain('userinfo_credential_trap');
    expect(urls[0].flags).toContain('risky_tld');
    expect(urls[0].riskContribution).toBeGreaterThanOrEqual(45);
  });

  it('detects Punycode IDN hosts combined with brand spoofs and defanged syntax', () => {
    const puny = analyzeUrls('Visit hxxps://sbi[.]xn--verify-k9a.top/kyc');
    expect(puny).toHaveLength(1);
    expect(puny[0].isPunycode).toBe(true);
    expect(puny[0].flags).toContain('punycode_idn');
    expect(puny[0].flags).toContain('defanged_obfuscation');
    expect(puny[0].flags).toContain('brand_in_subdomain:sbi');
    expect(puny[0].flags).toContain('risky_tld');
  });

  it('flags IPv4, bracketed IPv6, and non-standard ports while trusting official HTTPS hosts', () => {
    const v4 = analyzeUrls('Login at http://103.21.244.12:8080/rbi-refund');
    expect(v4).toHaveLength(1);
    expect(v4[0].isIpAddress).toBe(true);
    expect(v4[0].flags).toContain('raw_ip_address');
    expect(v4[0].flags).toContain('non_standard_port:8080');
    expect(v4[0].flags).toContain('insecure_http');

    const v6 = analyzeUrls('Open http://[2001:db8::1]:8443/update.apk');
    expect(v6).toHaveLength(1);
    expect(v6[0].isIpAddress).toBe(true);
    expect(v6[0].flags).toContain('raw_ip_address');
    expect(v6[0].flags).toContain('non_standard_port:8443');
    expect(v6[0].flags).toContain('apk_malware_download');

    const official = analyzeUrls('Manage card limits at https://www.hdfcbank.com:443/personal');
    expect(official).toHaveLength(1);
    expect(official[0].riskContribution).toBe(0);
    expect(official[0].flags).toEqual(['known_official_domain_format']);
  });

  it('detects upi:// payment intent deep links and suspicious query redirects on official domains', () => {
    const upi = analyzeUrls('Pay now via upi://pay?pa=refunddesk@ybl&am=4999');
    expect(upi).toHaveLength(1);
    expect(upi[0].protocol).toBe('upi:');
    expect(upi[0].flags).toContain('upi_intent_link');

    const openRedirect = analyzeUrls('Check https://hdfcbank.com/?url=https://phish.top/claim');
    expect(openRedirect).toHaveLength(1);
    expect(openRedirect[0].flags).toContain('suspicious_redirect_or_embedded_url');
    expect(openRedirect[0].flags).not.toContain('known_official_domain_format');
    expect(openRedirect[0].riskContribution).toBeGreaterThan(0);
  });

  it('strips wrapping prose punctuation without losing paired parentheses in paths', () => {
    const msg = 'Check (https://sbi.co.in), "http://evil.xyz/path(1)", and [bit.ly/demo]!';
    const spans = extractUrlsWithSpans(msg);
    expect(spans.map((s) => msg.slice(s.start, s.end))).toEqual([
      'https://sbi.co.in',
      'http://evil.xyz/path(1)',
      'bit.ly/demo',
    ]);
  });

});
