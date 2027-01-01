/**
 * These app pages open with one sentence that answers what the app is, who it is for, what it
 * costs, which phones it runs on and what it doesn't do. The structured data repeats that sentence.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const PAGES = ['steady-increment', 'tallyvend', 'rabbitry-calendar', 'cut-chaser', 'work-months', 'vest-ledger', 'booth-log', 'daycare-dollars', 'maker-cost', 'repair-count', 'thriftworth', 'trainee-hours', 'tubkeeper'];
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

for (const slug of PAGES) {
  test(`/${slug}/ opens with a one-sentence answer that its structured data repeats`, () => {
    const html = readFileSync(new URL(`../${slug}/index.html`, import.meta.url), 'utf8');
    const m = html.match(/<\/h1>\s*<p class="lede" data-answer>([\s\S]*?)<\/p>/);
    assert.ok(m, 'the answer must come straight after the h1');
    const answer = plain(m[1]);

    const app = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((x) => JSON.parse(x[1])).find((x) => x['@type'] === 'SoftwareApplication');
    assert.equal(app.description, answer);
    assert.ok(answer.startsWith(`${app.name} is `), 'starts with the app name');
    assert.equal(app.operatingSystem, 'Android');
    assert.equal(app.url, `https://lonexa.ai/${slug}/`);
    assert.match(app.installUrl, /^https:\/\/play\.google\.com\/store\/apps\/details\?id=ai\.lonexa\.[a-z]+$/);
    assert.ok(app.audience.audienceType);

    assert.equal(answer.replace(/\$\d+\.\d\d/g, '').match(/[.?!]/g).length, 1, 'one sentence');
    assert.ok(answer.split(' ').length <= 60, `${answer.split(' ').length} words`);
    assert.match(answer, /Android-only (app|workout log)/);
    assert.match(answer, /\bfree\b/);
    assert.match(answer, /\bdoesn’t\b/);
    const paid = app.offers.map((o) => o.price).filter((p) => p !== '0').map((p) => `$${p}`);
    assert.deepEqual(answer.match(/\$\d+\.\d\d/g) ?? [], paid, 'the price matches the offers');
  });
}
