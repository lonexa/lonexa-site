#!/usr/bin/env node
// Offline internal-link check: every root-relative or relative href/src in
// every .html file must resolve to a file on disk (dir/ -> dir/index.html),
// and every #fragment on the same page or another page must exist as an id.
// External links (http:, https:, mailto:, tel:) are not fetched.
// Usage: node scripts/check-links.mjs   (exit 1 on any broken link)
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, relative, resolve, sep } from 'node:path';

const root = resolve(dirname(new URL(import.meta.url).pathname), '..');
const SKIP = new Set(['.git', 'node_modules', 'content', 'data', 'scripts']);
// Single-page apps that route on location.hash (#curb, #gate, ...): their
// fragments are views drawn by JavaScript, not element ids, so skip that check.
const HASH_ROUTED = new Set(['demos/carline/index.html', 'demos/swim-club/index.html']);

function* htmlFiles(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* htmlFiles(p);
    else if (name.endsWith('.html')) yield p;
  }
}

const idCache = new Map();
function ids(file) {
  if (!idCache.has(file)) {
    const html = readFileSync(file, 'utf8');
    idCache.set(file, new Set([...html.matchAll(/\s(?:id|name)="([^"]+)"/g)].map((m) => m[1])));
  }
  return idCache.get(file);
}

function target(fromFile, path) {
  let p = path.startsWith('/') ? join(root, path) : join(dirname(fromFile), path);
  if (path.endsWith('/') || (existsSync(p) && statSync(p).isDirectory())) p = join(p, 'index.html');
  return p;
}

let checked = 0;
const broken = [];
for (const file of htmlFiles(root)) {
  const html = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  for (const m of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    const raw = m[1].replace(/&amp;/g, '&');
    if (!raw || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) continue;
    checked++;
    const [pathAndQuery, frag] = raw.split('#');
    const path = pathAndQuery.split('?')[0];
    const dest = path ? target(file, decodeURI(path)) : file;
    if (!existsSync(dest)) broken.push(`${relative(root, file)}: ${raw} (no ${relative(root, dest)})`);
    else if (frag && dest.endsWith('.html') && !HASH_ROUTED.has(relative(root, dest).split(sep).join('/')) && !ids(dest).has(frag))
      broken.push(`${relative(root, file)}: ${raw} (no id="${frag}" in ${relative(root, dest)})`);
  }
}

if (broken.length) {
  console.error(`FAIL ${broken.length} broken internal link(s) of ${checked}:`);
  for (const b of broken) console.error('  ' + b.split(sep).join('/'));
  process.exit(1);
}
console.log(`ok — ${checked} internal links checked, 0 broken`);
