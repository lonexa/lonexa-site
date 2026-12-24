/** The comparison pages: generated from the data file, sourced, dated and fair to the rivals. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGES } from '../data/app-comparisons.mjs';
import { render, playUrl } from './app-comparisons.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

for (const p of PAGES) {
  const file = `${p.slug}/${p.topic}/index.html`;
  const page = read(file);

  test(`${file} is what the generator writes`, () => assert.equal(page, render(p)));

  test(`${file}: every rival links out and is listed under Sources; ours is marked`, () => {
    const sources = page.slice(page.indexOf('id="sources"'));
    const rivals = p.rows.filter((r) => r.url);
    assert.ok(rivals.length >= 2);
    for (const r of rivals) assert.ok(sources.includes(`href="${r.url}"`), r.name);
    assert.equal(p.rows.filter((r) => r.name.endsWith('(ours)')).length, 1);
    assert.match(page, /We make one of these apps/);
    assert.match(page, /Features and prices checked \d+&nbsp;\w+&nbsp;\d{4}/);
    assert.doesNotMatch(sources.slice(0, sources.indexOf('</ul>')), new RegExp(p.pkg));
  });

  test(`${file}: one tagged Play button, and the app page links here`, () => {
    assert.equal(page.split(`href="${playUrl(p)}"`).length, 2);
    assert.ok(read(`${p.slug}/index.html`).includes(`href="/${p.slug}/${p.topic}/"`));
  });

  test(`${file}: FAQ markup matches the page; title and description fit a search result`, () => {
    const faq = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).mainEntity;
    assert.equal(faq.length, p.faq.length);
    for (const [i, [q, a]] of p.faq.entries()) {
      assert.equal(faq[i].name, q);
      assert.equal(faq[i].acceptedAnswer.text, plain(a));
      assert.ok(page.includes(`<h3>${q}</h3>\n    <p>${a}</p>`));
    }
    assert.ok(p.title.length <= 65, `title ${p.title.length}`);
    assert.ok(p.description.length <= 165, `description ${p.description.length}`);
  });

  test(`${file}: every irs.gov, cdc.gov and bacb.com link is also a listed source`, () => {
    const sources = page.slice(page.indexOf('id="sources"'));
    for (const u of new Set(page.match(/https:\/\/www\.(?:irs\.gov|cdc\.gov|bacb\.com)\/[^"]+/g) ?? [])) assert.ok(sources.includes(u), u);
    if (p.disclaimer) assert.ok(page.includes(p.disclaimer));
  });
}

test('other companies’ Play links carry no Lonexa referrer', () => {
  for (const p of PAGES) for (const r of p.rows) assert.ok(!/referrer|utm_/.test(r.url ?? ''), r.name);
});
