import type { UrlAnatomy } from '../types';
import { inspectCharAnomalies, normalizeTextWithOffsetMap } from './charXray';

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
