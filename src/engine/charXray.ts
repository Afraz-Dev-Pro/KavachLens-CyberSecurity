import type { CharAnomaly, CharAnomalyType } from '../types';

interface InvisibleCharSpec {
  name: string;
  type: CharAnomalyType;
  indicAware?: boolean;
}

interface HomoglyphSpec {
  looksLike: string;
  name: string;
  alwaysFlag?: boolean;
}

const INVISIBLE_CHARS: Record<number, InvisibleCharSpec> = {
  0x00ad: { name: 'Soft Hyphen (SHY)', type: 'zwsp' },
  0x034f: { name: 'Combining Grapheme Joiner', type: 'zwsp' },
  0x061c: { name: 'Arabic Letter Mark (BiDi)', type: 'bidi' },
  0x200b: { name: 'Zero-Width Space (ZWSP)', type: 'zwsp' },
  0x200c: { name: 'Zero-Width Non-Joiner (ZWNJ)', type: 'zwsp', indicAware: true },
  0x200d: { name: 'Zero-Width Joiner (ZWJ)', type: 'zwsp', indicAware: true },
  0x200e: { name: 'Left-to-Right Mark (LRM)', type: 'bidi' },
  0x200f: { name: 'Right-to-Left Mark (RLM)', type: 'bidi' },
  0x202a: { name: 'Left-to-Right Embedding (LRE)', type: 'bidi' },
  0x202b: { name: 'Right-to-Left Embedding (RLE)', type: 'bidi' },
  0x202c: { name: 'Pop Directional Formatting (PDF)', type: 'bidi' },
  0x202d: { name: 'Left-to-Right Override (LRO)', type: 'bidi' },
  0x202e: { name: 'Right-to-Left Override (RLO)', type: 'bidi' },
  0x2060: { name: 'Word Joiner (WJ)', type: 'zwsp' },
  0x2066: { name: 'Left-to-Right Isolate (LRI)', type: 'bidi' },
  0x2067: { name: 'Right-to-Left Isolate (RLI)', type: 'bidi' },
  0x2068: { name: 'First Strong Isolate (FSI)', type: 'bidi' },
  0x2069: { name: 'Pop Directional Isolate (PDI)', type: 'bidi' },
  0xfeff: { name: 'Byte Order Mark / Zero-Width No-Break Space', type: 'zwsp' },
};

const HOMOGLYPHS: Record<number, HomoglyphSpec> = {
  // Cyrillic uppercase
  0x0410: { looksLike: 'A', name: 'Cyrillic Capital Letter A' },
  0x0412: { looksLike: 'B', name: 'Cyrillic Capital Letter Ve' },
  0x0415: { looksLike: 'E', name: 'Cyrillic Capital Letter Ie' },
  0x041a: { looksLike: 'K', name: 'Cyrillic Capital Letter Ka' },
  0x041c: { looksLike: 'M', name: 'Cyrillic Capital Letter Em' },
  0x041d: { looksLike: 'H', name: 'Cyrillic Capital Letter En' },
  0x041e: { looksLike: 'O', name: 'Cyrillic Capital Letter O' },
  0x0420: { looksLike: 'P', name: 'Cyrillic Capital Letter Er' },
  0x0421: { looksLike: 'C', name: 'Cyrillic Capital Letter Es' },
  0x0422: { looksLike: 'T', name: 'Cyrillic Capital Letter Te' },
  0x0423: { looksLike: 'Y', name: 'Cyrillic Capital Letter U' },
  0x0425: { looksLike: 'X', name: 'Cyrillic Capital Letter Ha' },
  0x0405: { looksLike: 'S', name: 'Cyrillic Capital Letter Dze' },
  0x0406: { looksLike: 'I', name: 'Cyrillic Capital Letter Byelorussian-Ukrainian I' },
  0x0408: { looksLike: 'J', name: 'Cyrillic Capital Letter Je' },

  // Cyrillic lowercase
  0x0430: { looksLike: 'a', name: 'Cyrillic Small Letter A' },
  0x0435: { looksLike: 'e', name: 'Cyrillic Small Letter Ie' },
  0x0451: { looksLike: 'e', name: 'Cyrillic Small Letter Io' },
  0x043a: { looksLike: 'k', name: 'Cyrillic Small Letter Ka' },
  0x043e: { looksLike: 'o', name: 'Cyrillic Small Letter O' },
  0x0440: { looksLike: 'p', name: 'Cyrillic Small Letter Er' },
  0x0441: { looksLike: 'c', name: 'Cyrillic Small Letter Es' },
  0x0443: { looksLike: 'y', name: 'Cyrillic Small Letter U' },
  0x0445: { looksLike: 'x', name: 'Cyrillic Small Letter Ha' },
  0x0455: { looksLike: 's', name: 'Cyrillic Small Letter Dze' },
  0x0456: { looksLike: 'i', name: 'Cyrillic Small Letter Byelorussian-Ukrainian I' },
  0x0458: { looksLike: 'j', name: 'Cyrillic Small Letter Je' },
  0x04bb: { looksLike: 'h', name: 'Cyrillic Small Letter Shha' },
  0x0501: { looksLike: 'd', name: 'Cyrillic Small Letter Komi De' },
  0x04cf: { looksLike: 'l', name: 'Cyrillic Small Letter Palochka' },

  // Greek uppercase & lowercase
  0x0391: { looksLike: 'A', name: 'Greek Capital Letter Alpha' },
  0x0392: { looksLike: 'B', name: 'Greek Capital Letter Beta' },
  0x0395: { looksLike: 'E', name: 'Greek Capital Letter Epsilon' },
  0x0396: { looksLike: 'Z', name: 'Greek Capital Letter Zeta' },
  0x0397: { looksLike: 'H', name: 'Greek Capital Letter Eta' },
  0x0399: { looksLike: 'I', name: 'Greek Capital Letter Iota' },
  0x039a: { looksLike: 'K', name: 'Greek Capital Letter Kappa' },
  0x039c: { looksLike: 'M', name: 'Greek Capital Letter Mu' },
  0x039d: { looksLike: 'N', name: 'Greek Capital Letter Nu' },
  0x039f: { looksLike: 'O', name: 'Greek Capital Letter Omicron' },
  0x03a1: { looksLike: 'P', name: 'Greek Capital Letter Rho' },
  0x03a4: { looksLike: 'T', name: 'Greek Capital Letter Tau' },
  0x03a5: { looksLike: 'Y', name: 'Greek Capital Letter Upsilon' },
  0x03a7: { looksLike: 'X', name: 'Greek Capital Letter Chi' },
  0x03b1: { looksLike: 'a', name: 'Greek Small Letter Alpha' },
  0x03b9: { looksLike: 'i', name: 'Greek Small Letter Iota' },
  0x03ba: { looksLike: 'k', name: 'Greek Small Letter Kappa' },
  0x03bd: { looksLike: 'v', name: 'Greek Small Letter Nu' },
  0x03bf: { looksLike: 'o', name: 'Greek Small Letter Omicron' },
  0x03c1: { looksLike: 'p', name: 'Greek Small Letter Rho' },
  0x03c5: { looksLike: 'u', name: 'Greek Small Letter Upsilon' },
  0x03c7: { looksLike: 'x', name: 'Greek Small Letter Chi' },

  // Latin Extended / IPA lookalikes
  0x0131: { looksLike: 'i', name: 'Latin Small Letter Dotless I', alwaysFlag: true },
  0x0261: { looksLike: 'g', name: 'Latin Small Letter Script G', alwaysFlag: true },
  0x026a: { looksLike: 'I', name: 'Latin Letter Small Capital I', alwaysFlag: true },
  0x0280: { looksLike: 'R', name: 'Latin Letter Small Capital R', alwaysFlag: true },
  0x1d04: { looksLike: 'C', name: 'Latin Letter Small Capital C', alwaysFlag: true },
  0x1d0f: { looksLike: 'o', name: 'Latin Letter Small Capital O', alwaysFlag: true },
};

const SPOOFABLE_BRANDS = new Set([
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
  'bob',
  'paytm',
  'phonepe',
  'gpay',
  'bhim',
  'upi',
  'npci',
  'rbi',
  'irctc',
  'uidai',
  'aadhaar',
  'trai',
  'airtel',
  'jio',
  'kyc',
  'otp',
]);

function formatCodePoint(cp: number): string {
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
}

function isIndicCodePoint(cp: number | undefined): boolean {
  return cp !== undefined && cp >= 0x0900 && cp <= 0x0d7f;
}

function isEmojiJoinContext(prevCp: number | undefined, nextCp: number | undefined): boolean {
  if (prevCp === undefined || nextCp === undefined) return false;
  const isEmoji = (cp: number) =>
    (cp >= 0x1f300 && cp <= 0x1faff) || (cp >= 0x2600 && cp <= 0x27bf);
  return isEmoji(prevCp) && isEmoji(nextCp);
}

function isAsciiAlphaNum(cp: number): boolean {
  return (
    (cp >= 0x30 && cp <= 0x39) ||
    (cp >= 0x41 && cp <= 0x5a) ||
    (cp >= 0x61 && cp <= 0x7a)
  );
}

function isControlCodePoint(cp: number): boolean {
  if (cp === 0x09 || cp === 0x0a || cp === 0x0d) return false;
  return (cp >= 0x00 && cp <= 0x1f) || cp === 0x7f || (cp >= 0x80 && cp <= 0x9f);
}

/**
 * Resolves Mathematical Alphanumeric Symbols and Fullwidth ASCII variants to plain ASCII.
 */
function lookupMathematicalOrFullwidth(cp: number): HomoglyphSpec | undefined {
  if (cp >= 0xff21 && cp <= 0xff3a) {
    const ascii = String.fromCharCode(cp - 0xff21 + 65);
    return { looksLike: ascii, name: `Fullwidth Latin Capital Letter ${ascii}`, alwaysFlag: true };
  }
  if (cp >= 0xff41 && cp <= 0xff5a) {
    const ascii = String.fromCharCode(cp - 0xff41 + 97);
    return { looksLike: ascii, name: `Fullwidth Latin Small Letter ${ascii}`, alwaysFlag: true };
  }
  if (cp >= 0xff10 && cp <= 0xff19) {
    const ascii = String.fromCharCode(cp - 0xff10 + 48);
    return { looksLike: ascii, name: `Fullwidth Digit ${ascii}`, alwaysFlag: true };
  }

  // Mathematical Bold / Italic / Bold-Italic / Script / Fraktur / Sans-Serif / Monospace blocks
  const mathAlphaStarts: Array<[number, string]> = [
    [0x1d400, 'Mathematical Bold'],
    [0x1d434, 'Mathematical Italic'],
    [0x1d468, 'Mathematical Bold Italic'],
    [0x1d5a0, 'Mathematical Sans-Serif'],
    [0x1d5d4, 'Mathematical Sans-Serif Bold'],
    [0x1d608, 'Mathematical Sans-Serif Italic'],
    [0x1d63c, 'Mathematical Sans-Serif Bold Italic'],
    [0x1d670, 'Mathematical Monospace'],
  ];

  for (const [start, style] of mathAlphaStarts) {
    if (cp >= start && cp < start + 26) {
      const ascii = String.fromCharCode(cp - start + 65);
      return { looksLike: ascii, name: `${style} Capital ${ascii}`, alwaysFlag: true };
    }
    if (cp >= start + 26 && cp < start + 52) {
      const ascii = String.fromCharCode(cp - (start + 26) + 97);
      return { looksLike: ascii, name: `${style} Small ${ascii}`, alwaysFlag: true };
    }
  }

  return undefined;
}

export function lookupHomoglyph(cp: number): HomoglyphSpec | undefined {
  return HOMOGLYPHS[cp] ?? lookupMathematicalOrFullwidth(cp);
}

interface TokenInfo {
  start: number;
  end: number;
  hasAscii: boolean;
  normalizedAscii: string;
}

function buildTokenMap(text: string): TokenInfo[] {
  const tokens: TokenInfo[] = [];
  const tokenRegex = /\S+/g;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    const raw = match[0];
    let hasAscii = false;
    let normalized = '';

    for (const ch of raw) {
      const cp = ch.codePointAt(0);
      if (cp === undefined) continue;
      if (INVISIBLE_CHARS[cp]) continue;
      if (isAsciiAlphaNum(cp)) {
        hasAscii = true;
        normalized += ch;
        continue;
      }
      const homoglyph = lookupHomoglyph(cp);
      if (homoglyph) {
        normalized += homoglyph.looksLike;
      } else {
        normalized += ch;
      }
    }

    tokens.push({
      start: match.index,
      end: match.index + raw.length,
      hasAscii,
      normalizedAscii: normalized.toLowerCase().replace(/[^a-z0-9]/g, ''),
    });
  }

  return tokens;
}

/**
 * Inspects message text for invisible characters (ZWSP/ZWNJ/ZWJ/BOM/SHY),
 * BiDi directional overrides, control characters, and cross-script homoglyphs.
 */
export function inspectCharAnomalies(text: string): CharAnomaly[] {
  if (!text) return [];

  const anomalies: CharAnomaly[] = [];
  const tokens = buildTokenMap(text);
  let tokenCursor = 0;

  const chars = Array.from(text);
  const codePoints = chars.map((ch) => ch.codePointAt(0));

  let utf16Index = 0;
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const cp = codePoints[i];
    if (cp === undefined) {
      utf16Index += ch.length;
      continue;
    }

    while (tokenCursor < tokens.length && tokens[tokenCursor].end <= utf16Index) {
      tokenCursor += 1;
    }
    const activeToken =
      tokenCursor < tokens.length &&
      utf16Index >= tokens[tokenCursor].start &&
      utf16Index < tokens[tokenCursor].end
        ? tokens[tokenCursor]
        : undefined;

    const invisible = INVISIBLE_CHARS[cp];
    if (invisible) {
      const prevCp = i > 0 ? codePoints[i - 1] : undefined;
      const nextCp = i + 1 < codePoints.length ? codePoints[i + 1] : undefined;
      const skipIndic =
        invisible.indicAware &&
        ((isIndicCodePoint(prevCp) && isIndicCodePoint(nextCp)) ||
          isEmojiJoinContext(prevCp, nextCp));

      if (!skipIndic) {
        anomalies.push({
          index: utf16Index,
          char: ch,
          codePoint: formatCodePoint(cp),
          name: invisible.name,
          type: invisible.type,
        });
      }
      utf16Index += ch.length;
      continue;
    }

    if (isControlCodePoint(cp)) {
      anomalies.push({
        index: utf16Index,
        char: ch,
        codePoint: formatCodePoint(cp),
        name: `Control Character (0x${cp.toString(16).toUpperCase().padStart(2, '0')})`,
        type: 'control',
      });
      utf16Index += ch.length;
      continue;
    }

    const homoglyph = lookupHomoglyph(cp);
    if (homoglyph) {
      const tokenMixedWithAscii = Boolean(activeToken?.hasAscii);
      const tokenMatchesBrand = Boolean(
        activeToken && SPOOFABLE_BRANDS.has(activeToken.normalizedAscii)
      );
      if (homoglyph.alwaysFlag || tokenMixedWithAscii || tokenMatchesBrand) {
        anomalies.push({
          index: utf16Index,
          char: ch,
          codePoint: formatCodePoint(cp),
          name: `${homoglyph.name} (spoofing '${homoglyph.looksLike}')`,
          type: 'homoglyph',
          looksLike: homoglyph.looksLike,
        });
      }
    }

    utf16Index += ch.length;
  }

  return anomalies;
}

export interface NormalizedOffsetMap {
  normalized: string;
  rawStartMap: number[];
  rawEndMap: number[];
}

/**
 * Strips invisible/BiDi/control characters and folds confusable homoglyphs to plain ASCII
 * equivalents while preserving exact UTF-16 start/end offset maps into the original text.
 */
export function normalizeTextWithOffsetMap(text: string): NormalizedOffsetMap {
  if (!text) {
    return { normalized: '', rawStartMap: [], rawEndMap: [] };
  }

  const chars = Array.from(text);
  const codePoints = chars.map((ch) => ch.codePointAt(0));
  let normalized = '';
  const rawStartMap: number[] = [];
  const rawEndMap: number[] = [];
  let utf16Pos = 0;

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const start = utf16Pos;
    const end = utf16Pos + ch.length;
    utf16Pos = end;

    const cp = codePoints[i];
    if (cp === undefined) continue;

    const invisible = INVISIBLE_CHARS[cp];
    if (invisible) {
      const prevCp = i > 0 ? codePoints[i - 1] : undefined;
      const nextCp = i + 1 < codePoints.length ? codePoints[i + 1] : undefined;
      if (
        invisible.indicAware &&
        ((isIndicCodePoint(prevCp) && isIndicCodePoint(nextCp)) ||
          isEmojiJoinContext(prevCp, nextCp))
      ) {
        for (let j = 0; j < ch.length; j += 1) {
          normalized += ch[j];
          rawStartMap.push(start);
          rawEndMap.push(end);
        }
      }
      continue;
    }

    if (isControlCodePoint(cp)) {
      continue;
    }

    const homoglyph = lookupHomoglyph(cp);
    const outChar = homoglyph ? homoglyph.looksLike : ch;
    for (let j = 0; j < outChar.length; j += 1) {
      normalized += outChar[j];
      rawStartMap.push(start);
      rawEndMap.push(end);
    }
  }

  return { normalized, rawStartMap, rawEndMap };
}

/**
 * Strips invisible/BiDi characters and folds confusable homoglyphs to plain ASCII
 * equivalents so downstream URL and keyword detectors resist obfuscation.
 */
export function normalizeObfuscatedText(text: string): string {
  return normalizeTextWithOffsetMap(text).normalized;
}
