#!/usr/bin/env node
/**
 * Read-only Google Search Console report for lonexa.ai: impressions/clicks per
 * page since --since, and Google's index status for every sitemap URL under the
 * guide folders (URL Inspection API, 2,000 checks/day quota).
 *
 *   GSC_SERVICE_ACCOUNT_JSON=... node scripts/search-console/report.mjs [--since 2026-12-01]
 *
 * GSC_SERVICE_ACCOUNT_JSON is the service-account JSON key (raw or base64), the
 * same format Lexkids uses (LexFun4KidsClone/lib/seo/search-console.ts). The
 * service account must be added as a user on the lonexa.ai property first.
 * Keep the key in .env.local or the environment; never commit it.
 * Writes scripts/search-console/report-<date>.json and prints a summary.
 */
import { createSign } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const HERE = fileURLToPath(new URL('./', import.meta.url));
const SITE = process.env.GSC_SITE || 'sc-domain:lonexa.ai';
const FOLDERS = ['thriftworth/value/', 'tubkeeper/dose/', 'booth-log/guides/', 'trainee-hours/', 'maker-cost/'];
const i = process.argv.indexOf('--since');
const since = i > -1 ? process.argv[i + 1] : '2026-12-01';
const today = new Date().toISOString().slice(0, 10);

if (!process.env.GSC_SERVICE_ACCOUNT_JSON && existsSync(`${ROOT}.env.local`)) {
  const m = readFileSync(`${ROOT}.env.local`, 'utf8').match(/^GSC_SERVICE_ACCOUNT_JSON=(.*)$/m);
  if (m) process.env.GSC_SERVICE_ACCOUNT_JSON = m[1].replace(/^['"]|['"]$/g, '');
}
const raw = process.env.GSC_SERVICE_ACCOUNT_JSON?.trim();
if (!raw) { console.error('GSC_SERVICE_ACCOUNT_JSON is not set'); process.exit(2); }
const key = JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));

async function token() {
  const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/webmasters.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const sig = createSign('RSA-SHA256').update(unsigned).sign(key.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(`sign-in failed: ${j.error_description ?? r.status}`);
  return j.access_token;
}
const tok = await token();
async function call(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${r.status} ${j.error?.message ?? ''}`);
  return j;
}

// 1. Impressions and clicks per page.
const sa = await call(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`,
  { startDate: since, endDate: today, dimensions: ['page'], rowLimit: 25000, dataState: 'all' });
const pages = (sa.rows ?? []).map((r) => ({ url: r.keys[0], impressions: r.impressions, clicks: r.clicks, position: +r.position.toFixed(1) }))
  .sort((a, b) => b.impressions - a.impressions);

// 2. Index status of each sitemap URL in the folders.
const xml = readFileSync(`${ROOT}sitemap.xml`, 'utf8');
const listed = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  .filter((u) => FOLDERS.some((f) => u.startsWith(`https://lonexa.ai/${f}`)));
const inspected = [];
for (const url of listed) {
  try {
    const j = await call('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { inspectionUrl: url, siteUrl: SITE });
    const s = j.inspectionResult?.indexStatusResult ?? {};
    inspected.push({ url, verdict: s.verdict, coverageState: s.coverageState, lastCrawlTime: s.lastCrawlTime ?? null });
  } catch (e) {
    inspected.push({ url, error: String(e.message) });
  }
}

const byFolder = Object.fromEntries(FOLDERS.map((f) => {
  const mine = inspected.filter((x) => x.url.startsWith(`https://lonexa.ai/${f}`));
  const imp = pages.filter((p) => p.url.startsWith(`https://lonexa.ai/${f}`));
  return [f, {
    inSitemap: mine.length,
    indexed: mine.filter((x) => x.verdict === 'PASS').length,
    impressions: imp.reduce((s, p) => s + p.impressions, 0),
    clicks: imp.reduce((s, p) => s + p.clicks, 0),
  }];
}));

const out = { site: SITE, since, until: today, byFolder, topPages: pages.slice(0, 25), inspected };
writeFileSync(`${HERE}report-${today}.json`, JSON.stringify(out, null, 2) + '\n');
console.table(byFolder);
console.table(pages.slice(0, 10));
