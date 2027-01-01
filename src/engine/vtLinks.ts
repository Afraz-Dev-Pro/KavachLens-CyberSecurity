/**
 * Pure VirusTotal Web UI deep-link builders.
 * Zero network calls: these functions only construct external anchor URLs
 * opened explicitly by the user via <a href="..." target="_blank" rel="noopener noreferrer">.
 */

export const VT_UPLOAD_HOME_URL = 'https://www.virustotal.com/gui/home/upload';

/**
 * Encodes raw bytes as unpadded base64url (RFC 4648 section 5).
 */
function encodeBytesToBase64Url(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let result = '';

  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;

    const triplet = (b0 << 16) | (b1 << 8) | b2;
    result += alphabet[(triplet >>> 18) & 0x3f];
    result += alphabet[(triplet >>> 12) & 0x3f];
    if (hasB1) {
      result += alphabet[(triplet >>> 6) & 0x3f];
    }
    if (hasB2) {
      result += alphabet[triplet & 0x3f];
    }
  }

  return result;
}

/**
 * Builds a VirusTotal file report URL from a SHA-256 hex digest.
 */
export function buildVtFileUrl(sha256: string): string {
  const normalized = sha256.trim().toLowerCase();
  return `https://www.virustotal.com/gui/file/${encodeURIComponent(normalized)}`;
}

/**
 * Builds a VirusTotal domain details URL.
 */
export function buildVtDomainUrl(domain: string): string {
  const trimmed = domain.trim().replace(/\.+$/, '');
  let normalized = trimmed;
  try { normalized = new URL(`http://${trimmed}`).hostname; } catch { /* preserve caller text */ }
  return `https://www.virustotal.com/gui/domain/${encodeURIComponent(normalized)}/details`;
}

/**
 * Builds a VirusTotal IP address report URL.
 */
export function buildVtIpUrl(ip: string): string {
  const normalized = ip.trim().replace(/^\[|\]$/g, '');
  return `https://www.virustotal.com/gui/ip-address/${encodeURIComponent(normalized)}`;
}

/**
 * Builds a VirusTotal URL report link using unpadded UTF-8 base64url encoding.
 */
export function buildVtUrlReport(rawUrl: string): string {
  const utf8Bytes = new TextEncoder().encode(rawUrl);
  const id = encodeBytesToBase64Url(utf8Bytes);
  return `https://www.virustotal.com/gui/url/${id}/details`;
}

/**
 * Refangs defanged or schemeless URLs before passing to `buildVtUrlReport`.
 */
export function normalizeUrlForVt(rawUrl: string): string {
  let cleaned = rawUrl
    .trim()
    .replace(/^hxxps:\/\//i, 'https://')
    .replace(/^hxxp:\/\//i, 'http://')
    .replace(/\[\.\]|\(\.\)|\[dot\]|\(dot\)/gi, '.');

  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(cleaned)) {
    cleaned = `http://${cleaned}`;
  }
  try {
    const parsed = new URL(cleaned);
    // URL.hostname preserves the ASCII Punycode form of IDNs for reporting.
    return parsed.href;
  } catch {
    return cleaned;
  }
}
