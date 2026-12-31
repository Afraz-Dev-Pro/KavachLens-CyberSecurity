import type { UrlAnatomy } from '../types';
import { inspectCharAnomalies, normalizeTextWithOffsetMap, type NormalizedOffsetMap } from './charXray';

export interface ExtractedUrlSpan {
  start: number;
  end: number;
  anatomy: UrlAnatomy;
}

const MULTI_LEVEL_TLDS = new Set([
  'co.in',
  'gov.in',
  'nic.in',
  'ac.in',
  'net.in',
  'org.in',
  'edu.in',
  'res.in',
  'gen.in',
  'firm.in',
  'ind.in',
  'in.net',
  'co.uk',
  'org.uk',
  'com.au',
  'co.jp',
]);

const RISKY_TLDS = new Set([
  'xyz',
  'top',
  'click',
  'tk',
  'online',
  'buzz',
  'ml',
  'ga',
  'cf',
  'gq',
  'icu',
  'vip',
  'shop',
  'work',
  'cam',
  'loan',
  'win',
  'cfd',
  'sbs',
  'cyou',
  'monster',
  'live',
  'pw',
  'rest',
  'club',
  'info',
  'fun',
]);

const URL_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'cutt.ly',
  'rb.gy',
  'is.gd',
  'shorturl.at',
  'ow.ly',
  'goo.gl',
  'tiny.cc',
  'rebrand.ly',
  'buff.ly',
  'v.gd',
  'bit.do',
  's.id',
  'short.io',
  't.ly',
  'clk.sh',
]);

const OFFICIAL_DOMAINS = new Set([
  'sbi.co.in',
  'onlinesbi.sbi',
  'sbi.bank.in',
  'hdfcbank.com',
  'hdfcbank.co.in',
  'hdfc.com',
  'icicibank.com',
  'icicibank.co.in',
  'axisbank.com',
  'axisbank.co.in',
  'kotak.com',
  'kotakbank.com',
  'kotakbank.co.in',
  'pnbindia.in',
  'bankofbaroda.in',
  'canarabank.com',
  'unionbankofindia.co.in',
  'rbi.org.in',
  'npci.org.in',
  'bhimupi.org.in',
  'paytm.com',
  'paytmbank.com',
  'phonepe.com',
  'pay.google.com',
  'irctc.co.in',
  'indianrail.gov.in',
  'uidai.gov.in',
  'cybercrime.gov.in',
  'sancharsaathi.gov.in',
  'incometax.gov.in',
  'gst.gov.in',
  'epfindia.gov.in',
  'digilocker.gov.in',
  'indiapost.gov.in',
  'licindia.in',
  'airtel.in',
  'jio.com',
  'bsnl.co.in',
  'myvi.in',
  'trai.gov.in',
  'bescom.karnataka.gov.in',
  'mahadiscom.in',
  'amazon.in',
  'flipkart.com',
]);

const INDIAN_BRAND_KEYWORDS = [
  'sbi',
  'onlinesbi',
  'hdfc',
  'hdfcbank',
  'icici',
  'icicibank',
  'axis',
  'axisbank',
  'kotak',
  'pnb',
  'canara',
  'paytm',
  'phonepe',
  'gpay',
  'googlepay',
  'bhim',
  'upi',
  'npci',
  'rbi',
  'uidai',
  'aadhaar',
  'aadhar',
  'pan',
  'irctc',
  'epfo',
  'incometax',
  'gst',
  'trai',
  'jio',
  'airtel',
  'bsnl',
  'lic',
  'indiapost',
  'bluedart',
  'delhivery',
  'fedex',
  'bescom',
  'msedcl',
  'mahavitaran',
  'echallan',
  'parivahan',
  'cybercrime',
];

const LURE_TOKENS = [
  'kyc',
  'verify',
  'update',
  'secure',
  'login',
  'signin',
  'refund',
  'claim',
  'reward',
  'cashback',
  'block',
  'suspend',
  'reactivate',
  'support',
  'care',
  'helpdesk',
  'portal',
  'challan',
  'bill',
  'disconnect',
  'parcel',
  'customs',
  'otp',
  'pin',
];

const KNOWN_BARE_TLDS = new Set([
  'com',
  'in',
  'org',
  'net',
  'gov',
  'edu',
  'co',
  'io',
  'me',
  'ly',
  'cc',
  'gy',
  'gd',
  'at',
  'id',
  'sbi',
  'app',
  'dev',
  'ai',
  'biz',
  'site', 'store', 'pro', 'link', 'space', 'cloud', 'ru', 'cn',
  ...RISKY_TLDS,
]);

function stripTrailingPunctuation(token: string): string {
  let result = token;
  while (result.length > 0) {
    const last = result[result.length - 1];
    if (last === '.' || last === ',' || last === ';' || last === '!' || last === '?' || last === '"' || last === "'" || last === '>') {
      result = result.slice(0, -1);
      continue;
    }
    if (last === ')' && !result.includes('(')) {
      result = result.slice(0, -1);
      continue;
    }
    if (last === ']' && !result.includes('[')) {
      result = result.slice(0, -1);
      continue;
    }
    break;
  }
  return result;
}

function isValidIpv4(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    const num = Number(part);
    return num >= 0 && num <= 255;
  });
}

function isIpv6Host(host: string): boolean {
  return host.startsWith('[') && host.endsWith(']') && host.includes(':');
}

function splitRegistrableDomain(host: string): {
  subdomain: string;
  domain: string;
  tld: string;
} {
  const cleanHost = host.toLowerCase().replace(/\.+$/, '');
  const labels = cleanHost.split('.').filter(Boolean);
  if (labels.length <= 1) {
    return { subdomain: '', domain: cleanHost, tld: '' };
  }

  const lastTwo = `${labels[labels.length - 2]}.${labels[labels.length - 1]}`;
  if (MULTI_LEVEL_TLDS.has(lastTwo) && labels.length >= 3) {
    return {
      subdomain: labels.slice(0, -3).join('.'),
      domain: `${labels[labels.length - 3]}.${lastTwo}`,
      tld: lastTwo,
    };
  }

  if (MULTI_LEVEL_TLDS.has(lastTwo) && labels.length === 2) {
    return { subdomain: '', domain: lastTwo, tld: lastTwo };
  }

  return {
    subdomain: labels.slice(0, -2).join('.'),
    domain: lastTwo,
    tld: labels[labels.length - 1],
  };
}

function isOfficialDomain(_domain: string, tld: string, fullHost = _domain): boolean {
  const lower = fullHost.toLowerCase();
  for (const official of OFFICIAL_DOMAINS) {
    if (lower === official || lower.endsWith(`.${official}`)) return true;
  }
  if (tld === 'gov.in' || tld === 'nic.in') return true;
  return false;
}

function detectBrandInText(haystack: string): string | undefined {
  const lower = haystack.toLowerCase();
  const tokens = lower.split(/[^a-z0-9]+/).filter(Boolean);
  for (const brand of INDIAN_BRAND_KEYWORDS) {
    if (tokens.includes(brand)) return brand;
    // Concatenated brand+lure labels (sbikyc, upirefund) are suspicious;
    // arbitrary interior substrings (maxis containing "axis") are not.
    if (brand.length >= 3 && lower.startsWith(brand) && hasLureKeyword(lower.slice(brand.length))) {
      return brand;
    }
  }
  return undefined;
}

function hasLureKeyword(haystack: string): boolean {
  const lower = haystack.toLowerCase();
  return LURE_TOKENS.some((token) => lower.includes(token));
}

function parseUrlAnatomy(raw: string, normalizedCandidate: string): UrlAnatomy | null {
  const defanged =
    /^hxxps?:\/\//i.test(normalizedCandidate) ||
    /\[\.\]|\(\.\)|\[dot\]/i.test(normalizedCandidate);

  let cleaned = normalizedCandidate
    .replace(/^hxxps:\/\//i, 'https://')
    .replace(/^hxxp:\/\//i, 'http://')
    .replace(/\[\.\]|\(\.\)|\[dot\]/gi, '.');

  const explicitProtocolMatch = /^([a-z][a-z0-9+.-]*:)\/\//i.exec(cleaned);
  const rawProtocolMatch = /^([a-z][a-z0-9+.-]*:)\/\//i.exec(normalizedCandidate);
  const protocol = rawProtocolMatch ? rawProtocolMatch[1].toLowerCase() : '';

  if (!explicitProtocolMatch) {
    cleaned = `http://${cleaned}`;
  }

  const slashIdx = cleaned.indexOf('://');
  const afterScheme = slashIdx >= 0 ? cleaned.slice(slashIdx + 3) : cleaned;
  const authorityEndIdx = afterScheme.search(/[/?#]/);
  const authority = authorityEndIdx >= 0 ? afterScheme.slice(0, authorityEndIdx) : afterScheme;
  const rest = authorityEndIdx >= 0 ? afterScheme.slice(authorityEndIdx) : '';

  let userinfo = '';
  let hostPort = authority;
  const atIdx = authority.lastIndexOf('@');
  if (atIdx >= 0) {
    userinfo = authority.slice(0, atIdx);
    hostPort = authority.slice(atIdx + 1);
  }

  let host = hostPort;
  let port = '';
  if (hostPort.startsWith('[')) {
    const closeBracket = hostPort.indexOf(']');
    if (closeBracket >= 0) {
      host = hostPort.slice(0, closeBracket + 1);
      const portPart = hostPort.slice(closeBracket + 1);
      if (portPart.startsWith(':')) port = portPart.slice(1);
    }
  } else {
    const colonIdx = hostPort.lastIndexOf(':');
    if (colonIdx > 0 && /^\d+$/.test(hostPort.slice(colonIdx + 1))) {
      host = hostPort.slice(0, colonIdx);
      port = hostPort.slice(colonIdx + 1);
    }
  }

  host = host.toLowerCase().replace(/\.+$/, '');
  if (!host) return null;

  let path = '';
  let query = '';
  const hashSplit = rest.split('#')[0];
  const queryIdx = hashSplit.indexOf('?');
  if (queryIdx >= 0) {
    path = hashSplit.slice(0, queryIdx);
    query = hashSplit.slice(queryIdx);
  } else {
    path = hashSplit;
  }

  const isIpAddress = isValidIpv4(host) || isIpv6Host(host);
  const isPunycode = host.split('.').some((label) => label.startsWith('xn--'));
  const isUpiDeepLink = protocol === 'upi:';

  let subdomain = '';
  let domain = host;
  let tld = '';

  if (!isIpAddress && !isUpiDeepLink) {
    const sliced = splitRegistrableDomain(host);
    subdomain = sliced.subdomain;
    domain = sliced.domain;
    tld = sliced.tld;

    // Guard against bogus bare non-domain strings like "Rs.500" or "v2.0"
    if (!protocol && !KNOWN_BARE_TLDS.has(tld) && !KNOWN_BARE_TLDS.has(tld.split('.').pop() ?? '')) {
      return null;
    }
  }

  const isShortener = URL_SHORTENERS.has(domain);
  const official = !isIpAddress && !isUpiDeepLink && isOfficialDomain(domain, tld, host);

  const flags: string[] = [];
  let riskContribution = 0;

  if (userinfo) {
    flags.push('userinfo_credential_trap');
    riskContribution += 32;
  }

  if (isIpAddress) {
    flags.push('raw_ip_address');
    riskContribution += 32;
  }

  if (isPunycode) {
    flags.push('punycode_idn');
    riskContribution += 28;
  }

  const rawAnomalies = inspectCharAnomalies(raw);
  if (rawAnomalies.length > 0) {
    flags.push('homoglyph_or_invisible_in_url');
    riskContribution += 26;
  }

  if (defanged) {
    flags.push('defanged_obfuscation');
    riskContribution += 14;
  }

  if (isShortener) {
    flags.push('url_shortener');
    riskContribution += 20;
  }

  const baseTld = tld.split('.').pop() ?? '';
  if (RISKY_TLDS.has(tld) || RISKY_TLDS.has(baseTld)) {
    flags.push('risky_tld');
    riskContribution += 18;
  }

  if (/\.apk(?:$|[?#])/i.test(path) || /\.apk\b/i.test(query)) {
    flags.push('apk_malware_download');
    riskContribution += 35;
  }

  if (!official && !isIpAddress && !isUpiDeepLink) {
    const subBrand = subdomain ? detectBrandInText(subdomain) : undefined;
    if (subBrand) {
      flags.push(`brand_in_subdomain:${subBrand}`);
      riskContribution += 30;
    }

    const domainLabel = domain.slice(0, domain.length - (tld ? tld.length + 1 : 0));
    const domainBrand = detectBrandInText(domainLabel);
    if (domainBrand && !isShortener) {
      flags.push(`brand_lookalike_domain:${domainBrand}`);
      riskContribution += 28;
    }

    if (hasLureKeyword(`${subdomain}.${domainLabel}${path}${query}`)) {
      flags.push('phishing_lure_tokens');
      riskContribution += 10;
    }
  }

  if ((protocol === 'http:' || protocol === 'hxxp:')) {
    flags.push('insecure_http');
    riskContribution += 8;
  }

  if (/\.apk\b|https?:\/\/|(?:^|[?&])(?:redirect|next|url|target|u)=/i.test(query)) {
    flags.push('suspicious_redirect_or_embedded_url');
    riskContribution += 28;
  }

  if (port && port !== '80' && port !== '443') {
    flags.push(`non_standard_port:${port}`);
    riskContribution += 12;
  }

  if (isUpiDeepLink) {
    flags.push('upi_intent_link');
    riskContribution += 18;
  }

  // Genuine official links with zero deception flags earn 0 risk
  if (
    official &&
    !userinfo &&
    !isPunycode &&
    !defanged &&
    rawAnomalies.length === 0 &&
    !/\.apk/i.test(path) &&
    !/\.apk\b|https?:\/\/|(?:^|[?&])(?:redirect|next|url|target|u)=/i.test(query) &&
    protocol !== 'http:'
  ) {
    return {
      raw,
      protocol,
      userinfo,
      subdomain,
      domain,
      tld,
      path,
      query,
      flags: ['known_official_domain_format'],
      isIpAddress: false,
      isPunycode: false,
      isShortener: false,
      riskContribution: 0,
    };
  }

  return {
    raw,
    protocol,
    userinfo,
    subdomain,
    domain,
    tld,
    path,
    query,
    flags,
    isIpAddress,
    isPunycode,
    isShortener,
    riskContribution: Math.min(100, riskContribution),
  };
}

/**
 * Extracts URLs and their character spans from raw text, catching bare domains,
 * defanged links (`hxxp`, `[.]`), `@` credential traps, and obfuscated Unicode links.
 */
export function extractUrlsWithSpans(
  text: string,
  preNormalized?: NormalizedOffsetMap
): ExtractedUrlSpan[] {
  if (!text) return [];

  const { normalized, rawStartMap, rawEndMap } =
    preNormalized ?? normalizeTextWithOffsetMap(text);
  const results: ExtractedUrlSpan[] = [];
  const seenRanges = new Set<string>();

  const urlRegex =
    /(?:(?:hxxps?|https?|ftp|upi):\/\/[^\s<>"{}|\\^`]+|(?<![@\w.])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\[\.\]|\(\.\)|\[dot\]|\.))+(?:[a-z]{2,15})(?::\d{2,5})?(?:\/[^\s<>"{}|\\^`]*)?|(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?::\d{2,5})?(?:\/[^\s<>"{}|\\^`]*)?)/gi;

  let match: RegExpExecArray | null;
  while ((match = urlRegex.exec(normalized)) !== null) {
    const cleanedCandidate = stripTrailingPunctuation(match[0]);
    if (!cleanedCandidate) continue;

    const normStart = match.index;
    const normEnd = normStart + cleanedCandidate.length;
    if (normStart >= rawStartMap.length || normEnd - 1 >= rawEndMap.length) continue;

    const rawStart = rawStartMap[normStart];
    const rawEnd = rawEndMap[normEnd - 1];
    const rangeKey = `${rawStart}:${rawEnd}`;
    if (seenRanges.has(rangeKey)) continue;

    const rawSlice = text.slice(rawStart, rawEnd);
    const anatomy = parseUrlAnatomy(rawSlice, cleanedCandidate);
    if (!anatomy) continue;

    seenRanges.add(rangeKey);
    results.push({
      start: rawStart,
      end: rawEnd,
      anatomy,
    });
  }

  return results;
}

/**
 * Extracts and slices all URLs found in the input message into `UrlAnatomy[]`.
 */
export function analyzeUrls(text: string): UrlAnatomy[] {
  return extractUrlsWithSpans(text).map((entry) => entry.anatomy);
}
