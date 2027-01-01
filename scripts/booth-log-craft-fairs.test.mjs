// Checks the Kentucky craft fairs page against its data, and the data against its own rules.
//   node --test scripts/booth-log-craft-fairs.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { formatCents, worthIt } from '../assets/booth-log/guides/show.js';
import {
  BREAK_EVEN_EXAMPLES,
  DATA,
  DIR,
  calendarEvents,
  deadlineKey,
  renderIcs,
  renderPage,
  sorted,
  upcoming,
} from './booth-log-craft-fairs.mjs';

const ROOT = new URL('../', import.meta.url);
const html = readFileSync(new URL(`${DIR}index.html`, ROOT), 'utf8');
const ics = readFileSync(new URL(`${DIR}deadlines.ics`, ROOT), 'utf8');
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = {
  dates: ['confirmed', 'expected'],
  opens: ['confirmed', 'expected', 'rolling', 'not-posted'],
  deadline: ['confirmed', 'expected', 'rolling', 'none', 'closed', 'not-posted'],
};

describe('data', () => {
  it('has about 10 fairs outside Kentucky, all in OH, IN or TN, and Kentucky fairs for the rest', () => {
    const out = DATA.fairs.filter((f) => f.state !== 'KY');
    assert.ok(out.length >= 8 && out.length <= 12, `${out.length} out-of-state fairs`);
    for (const f of out) {
      assert.ok(['OH', 'IN', 'TN'].includes(f.state), `${f.id}: ${f.state}`);
      assert.ok(f.drive, `${f.id}: out-of-state fair without a drive note`);
    }
    assert.ok(DATA.fairs.length - out.length >= 15);
  });

  it('every fair has every field, an https URL that is also a source, and a checked date', () => {
    const ids = new Set();
    for (const f of DATA.fairs) {
      for (const k of ['id', 'name', 'organizer', 'city', 'state', 'booth_fee', 'juried', 'url', 'note', 'checked']) assert.ok(f[k], `${f.id}: no ${k}`);
      assert.ok(!ids.has(f.id), `duplicate id ${f.id}`);
      ids.add(f.id);
      assert.match(f.url, /^https:\/\//, f.id);
      assert.ok(f.sources.includes(f.url), `${f.id}: url is not among its sources`);
      for (const s of f.sources) assert.match(s, /^https:\/\//, `${f.id}: ${s}`);
      assert.match(f.checked, ISO);
      assert.ok(f.checked <= (DATA.updated ?? DATA.checked), `${f.id}: checked after the list`);
      assert.ok(['yes', 'no', 'screened', 'not stated'].includes(f.juried), `${f.id}: juried ${f.juried}`);
    }
  });

  it('never cites a listing site as the organizer page', () => {
    const listing = /sunshineartist|festivalnet|thecraftmap|artfairsourcebook|fairsandfestivals|allevents|happeningnext|eventbrite|facebook\.com/;
    for (const f of DATA.fairs) {
      assert.ok(!listing.test(f.url), `${f.id}: ${f.url}`);
      for (const s of f.sources) assert.ok(!listing.test(s), `${f.id}: ${s}`);
    }
  });

  it('every date, opening and deadline uses a known kind, and dated kinds carry real 2027 dates', () => {
    for (const f of DATA.fairs) {
      for (const part of ['dates', 'opens', 'deadline']) assert.ok(KINDS[part].includes(f[part].kind), `${f.id}: ${part} kind ${f[part].kind}`);
      assert.match(f.dates.start, ISO);
      assert.ok(f.dates.start.startsWith('2027-'), `${f.id}: fair not in 2027`);
      if (f.dates.end) assert.ok(f.dates.end >= f.dates.start, f.id);
      for (const part of ['opens', 'deadline']) {
        if (f[part].date) assert.match(f[part].date, ISO, `${f.id} ${part}`);
        if (f[part].kind === 'confirmed' && part === 'deadline') assert.ok(f.deadline.date, `${f.id}: confirmed deadline without a date`);
      }
      if (f.deadline.date && f.deadline.kind !== 'closed') assert.ok(f.deadline.date <= f.dates.start, `${f.id}: deadline after the fair starts`);
      if (f.deadline.kind === 'closed') assert.ok(f.deadline.date < DATA.checked, `${f.id}: closed but the date is in the future`);
    }
  });

  it('every "expected" row says so in its text and explains itself in the note', () => {
    for (const f of DATA.fairs) {
      for (const part of ['dates', 'opens', 'deadline']) {
        if (f[part].kind === 'expected') assert.match(f[part].text, /expected/i, `${f.id}: ${part} is expected but its text does not say so`);
        else assert.doesNotMatch(f[part].text, /expected/i, `${f.id}: ${part} text says expected but kind is ${f[part].kind}`);
      }
      const any = ['dates', 'opens', 'deadline'].some((p) => f[p].kind === 'expected');
      if (any) assert.match(f.note, /2026|2025|pattern|based on|usually|held|weekend/i, `${f.id}: expected but the note does not say what it is based on`);
    }
  });

  it('records the search terms behind the title, and the title uses the chosen term', () => {
    assert.ok(DATA.search.queries.length >= 3);
    assert.ok(html.includes(`<title>${DATA.search.chosen[0].toUpperCase()}${DATA.search.chosen.slice(1)}`), 'title does not start with the chosen search term');
    assert.match(html, /<h1>Craft fairs in Kentucky 2027/);
  });
});

describe('page', () => {
  it('is what the generator writes now (re-run scripts/booth-log-craft-fairs.mjs after editing the data)', () => {
    assert.equal(html, renderPage());
    assert.equal(ics, renderIcs());
  });

  it('lists every fair once, with its organizer link, in deadline order', () => {
    const ids = [...html.matchAll(/<tr id="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(ids, sorted(DATA.fairs).map((f) => f.id));
    for (const f of DATA.fairs) assert.ok(html.includes(`href="${f.url.replace(/&/g, '&amp;')}"`), `${f.id}: link missing`);
    const keys = ids.map((id) => deadlineKey(DATA.fairs.find((f) => f.id === id)));
    assert.deepEqual(keys, [...keys].sort());
  });

  it('the 60-day box shows exactly the deadlines and openings in the window', () => {
    const { deadlines, openings } = upcoming(DATA.fairs);
    const box = html.slice(html.indexOf('id="upcoming-deadlines"'), html.indexOf('id="upcoming-openings"'));
    const box2 = html.slice(html.indexOf('id="upcoming-openings"'), html.indexOf('deadlines.ics" download'));
    assert.deepEqual([...box.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]), deadlines.map((f) => f.id));
    assert.deepEqual([...box2.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]), openings.map((f) => f.id));
    for (const f of deadlines) {
      const days = (Date.parse(f.deadline.date) - Date.parse(DATA.checked)) / 864e5;
      assert.ok(days >= 0 && days <= 60, `${f.id}: ${days} days`);
    }
  });

  it('break-even figures are Booth Log’s own numbers', () => {
    for (const e of BREAK_EVEN_EXAMPLES) {
      const cents = worthIt({ boothFeeCents: e.fee * 100, miles: 0, centsPerMile: 0, otherTravelCents: 0, materialsPct: 30, minutes: 480, salesCents: 0, avgPriceCents: 0 }).breakEvenSalesCents;
      assert.ok(html.includes(`data-breakeven="${e.fee}">${formatCents(cents)}<`), `$${e.fee}: ${formatCents(cents)}`);
    }
  });

  it('links the break-even and booth-fee guides, the calendar, and Google Play with this page’s referrer', () => {
    assert.ok(html.includes('href="/booth-log/guides/craft-fair-break-even/"'));
    assert.ok(html.includes('href="/booth-log/guides/how-much-booth-fee-is-too-much/"'));
    assert.ok(html.includes(`href="/${DIR}deadlines.ics"`));
    assert.ok(html.includes('utm_campaign%3Dbooth-log-craft-fairs-kentucky"'));
  });

  it('has the Maker Cost pricing block, and /maker-cost/ links back', () => {
    assert.ok(html.includes('<h2 id="pricing">Pricing your items before the fair?</h2>'));
    assert.ok(html.includes('href="/maker-cost/"'));
    assert.ok(html.includes('US$6.99'));
    assert.ok(html.includes('href="https://play.google.com/store/apps/details?id=ai.lonexa.makercost&amp;utm_source=lonexa.ai&amp;utm_medium=web&amp;utm_campaign=craft-fairs-kentucky&amp;referrer='));
    const mc = readFileSync(new URL('maker-cost/index.html', ROOT), 'utf8');
    assert.ok(mc.includes(`href="/${DIR}"`));
  });

  it('is linked from the guides index and listed in the sitemap', () => {
    const hub = readFileSync(new URL('booth-log/guides/index.html', ROOT), 'utf8');
    assert.ok(hub.includes(`href="/${DIR}"`));
    const sitemap = readFileSync(new URL('sitemap.xml', ROOT), 'utf8');
    assert.ok(sitemap.includes(`<loc>https://lonexa.ai/${DIR}</loc>`));
  });

  it('has no tracking, affiliate code or network calls', () => {
    assert.ok(!/adsbygoogle|googletagmanager|gtag\(|analytics|tag=/i.test(html));
    const js = readFileSync(new URL('assets/booth-log/craft-fairs.js', ROOT), 'utf8');
    assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie|https?:\/\//.test(js));
  });
});

describe('calendar', () => {
  it('is a valid iCalendar file: CRLF, folded lines, one event per upcoming dated deadline or opening', () => {
    assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
    assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
    assert.ok(!/[^\r]\n/.test(ics), 'bare LF');
    for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, `line too long: ${line}`);
    const events = calendarEvents();
    assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, events.length);
    const uids = (ics.match(/^UID:.*$/gm) || []).map((l) => l.slice(4));
    assert.equal(new Set(uids).size, uids.length, 'duplicate UID');
    const wanted = DATA.fairs.flatMap((f) =>
      [f.deadline, f.opens].filter((p) => p.date && ['confirmed', 'expected'].includes(p.kind) && p.date >= DATA.checked),
    ).length;
    assert.equal(events.length, wanted);
  });

  it('marks every expected date as expected', () => {
    for (const e of calendarEvents()) {
      const [id, what] = e.uid.split(/-(deadline|opens)-2027@/);
      const f = DATA.fairs.find((x) => x.id === id);
      const part = what === 'deadline' ? f.deadline : f.opens;
      assert.equal(e.summary.endsWith('(expected)'), part.kind === 'expected', e.uid);
      assert.equal(e.date, part.date);
    }
  });
});
