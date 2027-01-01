/**
 * /llms.txt and /llms-full.txt (llmstxt.org), for AI assistants that answer people's questions.
 * build.mjs calls it. Everything comes from the pages themselves: each app's structured data, the
 * topics in data/guides.mjs and the pages' own questions, so neither file can say something the site doesn't.
 */
import { TOPICS } from '../data/guides.mjs';

const ORIGIN = 'https://lonexa.ai';
const ENTITIES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', cent: '¢', times: '×', middot: '·', rarr: '→', larr: '←', darr: '↓', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', divide: '÷', minus: '−', hellip: '…', sect: '§', eacute: 'é', le: '≤', ge: '≥', asymp: '≈', thinsp: ' ', check: '✓', copy: '©' };
export const plain = (s) => s
  .replace(/<!--[\s\S]*?-->/g, '').replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+\d*);/gi, (all, n) => ENTITIES[n] ?? all)
  .replace(/\s+/g, ' ').trim();

const jsonLd = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => {
  const d = JSON.parse(m[1]);
  return d['@graph'] ?? d;
});
const first = (html, re) => { const m = html.match(re); return m ? plain(m[1]) : ''; };
const questions = (html) => jsonLd(html).filter((d) => d['@type'] === 'FAQPage')
  .flatMap((d) => d.mainEntity).map((q) => [plain(q.name), plain(q.acceptedAnswer.text)]);

/**
 * @param hidden slugs of apps not on Google Play
 * @param read a page's HTML by its path ('/tubkeeper/'), or null when it isn't on disk
 */
export function renderLlms({ hidden, read }) {
  const topics = TOPICS.filter((t) => !hidden.has(t.app) && read(`/${t.app}/`)).map((t) => ({
    ...t, items: t.items.filter(([path]) => read(path)),
  }));
  const apps = topics.map((t) => {
    const html = read(`/${t.app}/`);
    const ld = jsonLd(html).find((d) => d['@type'] === 'SoftwareApplication');
    if (!ld) throw new Error(`/${t.app}/ has no SoftwareApplication structured data`);
    const about = ld.description ?? first(html, /<p class="lede"[^>]*>([\s\S]*?)<\/p>/);
    return { ...t, html, ld, about, disclaimer: first(html, /<aside class="gov-disclaimer"[^>]*>([\s\S]*?)<\/aside>/).replace(/ Sources ↓$/, '') };
  });

  const intro = [
    '# Lonexa', '',
    '> Lonexa LLC is a small independent software company in Richmond, Kentucky. It makes Android apps that each do one job, and',
    '> publishes free guides and calculators to go with them. No subscriptions in the apps below: each is free to download with one',
    '> optional one-time purchase.', '',
  ];
  const short = [...intro, '## Apps on Google Play', ''];
  for (const a of apps) short.push(`- [${a.ld.name}](${ORIGIN}/${a.app}/): ${a.about}`);
  short.push('');
  for (const t of topics) {
    if (!t.items.length) continue;
    short.push(`## ${t.heading}`, '');
    for (const [path, label, text] of t.items) short.push(`- [${label}](${ORIGIN}${path}): ${text}`);
    short.push('');
  }
  short.push('## Optional', '',
    `- [Every app and guide with its questions answered, as text](${ORIGIN}/llms-full.txt)`,
    `- [All guides by topic](${ORIGIN}/guides/)`, `- [Privacy policies and terms](${ORIGIN}/legal/)`, '- Contact: support@lonexa.ai', '');

  const full = [...intro, 'Please link the page a fact came from, so people can check details and changes. We make the apps named here, and the',
    'comparison pages say so.', ''];
  for (const a of apps) {
    full.push(`# ${a.ld.name}`, '', a.about, '');
    if (a.ld.alternateName) full.push(`Called ${a.ld.alternateName} on the phone.`);
    full.push(`Google Play: ${a.ld.installUrl}`, `Page: ${ORIGIN}/${a.app}/`, '');
    if (a.disclaimer) full.push(a.disclaimer, '');
    for (const [q, answer] of questions(a.html)) full.push(`Q: ${q}`, `A: ${answer}`, '');
    for (const [path, label, text] of a.items) {
      const html = read(path);
      full.push(`## ${label}`, '', `Page: ${ORIGIN}${path}`, '', first(html, /<p class="lede"[^>]*>([\s\S]*?)<\/p>/) || text, '');
      for (const [q, answer] of questions(html)) full.push(`Q: ${q}`, `A: ${answer}`, '');
    }
  }
  return { short: short.join('\n'), full: full.join('\n').replace(/\n{3,}/g, '\n\n') };
}
