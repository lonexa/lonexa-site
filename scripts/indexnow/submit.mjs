#!/usr/bin/env node
/**
 * POST scripts/indexnow/payload.json to https://api.indexnow.org/indexnow and
 * log the response to scripts/indexnow/submissions.jsonl (one JSON line per run).
 *
 *   node scripts/indexnow/submit.mjs            # checks only, no POST
 *   node scripts/indexnow/submit.mjs --send     # checks, then POSTs once
 *
 * Before sending it checks that the key file is live with the right content
 * and that every URL in the payload answers 200, so a typo can't be submitted.
 *
 * Responses (https://www.indexnow.org/documentation):
 *   200 OK, URLs received   202 Accepted, key check pending
 *   400 bad request   403 key not valid   422 URLs don't match host/key   429 too many requests
 */
import { readFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('./', import.meta.url));
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const send = process.argv.includes('--send');
const payload = JSON.parse(readFileSync(`${HERE}payload.json`, 'utf8'));

const log = (entry) => {
  const line = JSON.stringify({ at: new Date().toISOString(), ...entry });
  appendFileSync(`${HERE}submissions.jsonl`, line + '\n');
  console.log(line);
};

// 1. Key file is live and holds the key.
const keyRes = await fetch(payload.keyLocation, { redirect: 'follow' });
const keyBody = (await keyRes.text()).trim();
if (keyRes.status !== 200 || keyBody !== payload.key) {
  console.error(`FAIL key file ${payload.keyLocation}: HTTP ${keyRes.status}, body "${keyBody.slice(0, 60)}"`);
  process.exit(1);
}
console.log(`key file live: ${payload.keyLocation}`);

// 2. Every URL answers 200 (a few at a time, to be polite).
const bad = [];
for (let i = 0; i < payload.urlList.length; i += 8) {
  await Promise.all(payload.urlList.slice(i, i + 8).map(async (u) => {
    const r = await fetch(u, { method: 'HEAD', redirect: 'manual' }).catch((e) => ({ status: String(e) }));
    if (r.status !== 200) bad.push(`${r.status} ${u}`);
  }));
}
if (bad.length) {
  console.error(`FAIL ${bad.length} URL(s) not 200:\n  ${bad.join('\n  ')}`);
  process.exit(1);
}
console.log(`all ${payload.urlList.length} URLs answer 200`);

if (!send) {
  console.log('Checks passed. Not sent (add --send to POST).');
  process.exit(0);
}

// 3. One POST.
const res = await fetch(ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});
const body = (await res.text()).slice(0, 2000);
log({ endpoint: ENDPOINT, status: res.status, urls: payload.urlList.length, body });
process.exit(res.status === 200 || res.status === 202 ? 0 : 1);
