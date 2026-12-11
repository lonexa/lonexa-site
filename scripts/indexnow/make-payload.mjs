#!/usr/bin/env node
/**
 * Build the IndexNow payload from sitemap.xml: every URL whose <lastmod> is on
 * or after --since (default 2026-12-01). Writes scripts/indexnow/payload.json.
 *
 *   node scripts/indexnow/make-payload.mjs [--since YYYY-MM-DD]
 *
 * IndexNow (https://www.indexnow.org/documentation) tells Bing, Yandex, Seznam,
 * Naver and Yep about new or changed URLs in one POST. Google does not use it.
 * The key file must be live at keyLocation before submit.mjs is run.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const HERE = fileURLToPath(new URL('./', import.meta.url));
const HOST = 'lonexa.ai';
const KEY = '8a6295664b47724b69bb77d5a7422d28';

const i = process.argv.indexOf('--since');
const since = i > -1 ? process.argv[i + 1] : '2026-12-01';
if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) throw new Error(`--since must be YYYY-MM-DD, got ${since}`);

const keyFile = readFileSync(`${ROOT}${KEY}.txt`, 'utf8').trim();
if (keyFile !== KEY) throw new Error(`${KEY}.txt does not contain the key`);

const xml = readFileSync(`${ROOT}sitemap.xml`, 'utf8');
const urlList = [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*(?:<lastmod>([^<]+)<\/lastmod>)?\s*<\/url>/g)]
  .filter(([, , lastmod]) => lastmod && lastmod >= since)
  .map(([, loc]) => loc);

for (const u of urlList) {
  if (new URL(u).host !== HOST) throw new Error(`URL not on ${HOST}: ${u}`);
}
if (urlList.length === 0) throw new Error(`no sitemap URLs with lastmod >= ${since}`);
if (urlList.length > 10000) throw new Error('IndexNow takes at most 10,000 URLs per POST');

const payload = { host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList };
writeFileSync(`${HERE}payload.json`, JSON.stringify(payload, null, 2) + '\n');
console.log(`payload.json: ${urlList.length} URLs with lastmod >= ${since}`);
