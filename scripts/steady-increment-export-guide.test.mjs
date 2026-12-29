/**
 * /steady-increment/export-alpha-progression/: the made-up samples keep the
 * layout the page describes, the FAQ markup matches the page, and every outside
 * link is a listed source.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const SLUG = 'export-alpha-progression';
const page = read(`steady-increment/${SLUG}/index.html`);
const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
const lines = (id) => text(page.match(new RegExp(`<pre id="${id}"[^>]*>([\\s\\S]*?)</pre>`))[1]).split('\n').filter(Boolean);

describe('the export guide', () => {
  it('has a workout sample where every line has one of the shapes it explains', () => {
    const shapes = [/^"[^"]+ · (Day \d+ · Week \d+ · [^"]+|Standalone workout)";"\d{4}-\d\d-\d\d \d{1,2}:\d\d [ap]m";"(\d+ min|\d+:\d\d hr)"$/, /^"\d+\. [^"·]+ · [^"·]+ · \d+ reps"$/, /^#;(LB;|KG;)?REPS$/, /^\d+;(\+?[\d.]+;|-;)?(\d+|-)$/];
    const used = new Set();
    for (const l of lines('sample')) { const i = shapes.findIndex((s) => s.test(l)); assert.ok(i >= 0, l); used.add(i); }
    assert.equal(used.size, shapes.length);
  });

  it('has a plan sample in the plan layout', () => {
    const [name, day, ...rows] = lines('plan-sample');
    assert.match(name, /^"[^"]+";\d{4}-\d\d-\d\d$/);
    assert.match(day, /^"Day \d+ · [^"]+"$/);
    for (const r of rows) assert.match(r, /^"\d+\. [^"·]+ · [^"·]+";"\d+ sets";"\d+ reps"$/);
  });

  it('repeats its questions word for word in the markup', () => {
    const faq = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).mainEntity;
    const shown = [...page.match(/<section id="faq"[\s\S]*?<\/section>/)[0].matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [text(m[1]), text(m[2])]);
    assert.deepEqual(faq.map((q) => [q.name, q.acceptedAnswer.text]), shown);
  });

  it('has one Play button, no prices, and lists every outside page it links', () => {
    assert.equal(page.split('id=ai.lonexa.steadyincrement').length - 1, 1);
    assert.ok(page.includes(`utm_campaign%3Dsteady-increment-${SLUG}"`));
    assert.doesNotMatch(page, /\$\d/);
    const links = (s) => [...s.matchAll(/<a [^>]*href="(https:[^"]+)"/g)].map((m) => m[1]).filter((u) => !u.includes('ai.lonexa.'));
    const [body, sources] = page.split('<h2 id="sources">');
    for (const u of links(body)) assert.ok(links(sources).includes(u), u);
    assert.match(text(page), /We aren’t affiliated with\s+Alpha Progression/);
  });

  it('is linked from the app, comparison and switch pages, and is in the sitemap', () => {
    for (const p of ['', 'vs-alpha-progression/', 'switch/']) assert.ok(read(`steady-increment/${p}index.html`).includes(`href="/steady-increment/${SLUG}/"`), p);
    assert.ok(read('sitemap.xml').includes(`<loc>https://lonexa.ai/steady-increment/${SLUG}/</loc>`));
  });
});
