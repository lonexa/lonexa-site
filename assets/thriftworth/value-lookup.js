/**
 * The lookup box on /thriftworth/value/: type an item, see what the guides print
 * for it. The figures come from values.js, which scripts/thriftworth-values.mjs
 * makes from the same data as the pages. Nothing typed is sent or stored.
 */
import { VALUES } from './values.js';
import { el, live } from '../dom.js';

const COMMON = { couch: 'sofa', tv: 'television', trousers: 'pants', tee: 't-shirt', purse: 'handbag', coat: 'coat', sneakers: 'shoes', dishes: 'dish' };
const plain = (s) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, '');

/** Items whose name, or a guide row under it, has every word typed. Names first. */
export function find(typed) {
  const words = plain(typed).split(' ').filter(Boolean);
  if (!words.length) return [];
  const has = (text, w) => [w, plain(COMMON[w] ?? w), w.replace(/s$/, '')].some((x) => x && ` ${text}`.includes(` ${x}`));
  const scored = VALUES.map((v) => {
    const name = plain(v.name);
    const all = `${name} ${plain(v.words)}`;
    return { v, score: words.every((w) => has(name, w)) ? 2 : words.every((w) => has(all, w)) ? 1 : 0 };
  });
  return scored.filter((x) => x.score).sort((a, b) => b.score - a.score).map((x) => x.v);
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('value-lookup');
  const out = document.getElementById('value-lookup-out');
  live(form, () => {
    const typed = form.elements.namedItem('item').value;
    const hits = find(typed);
    if (!typed.trim()) return out.replaceChildren(el('p', 'Type an item, like jeans, crib or lamp.', 'calc-note'));
    if (!hits.length) return out.replaceChildren(el('p', 'None of the guides here list that by name. Try a plainer word, like coat or table.'));
    const table = document.createElement('table');
    const head = table.createTHead().insertRow();
    for (const h of ['Item', 'Salvation Army', 'Goodwill guides']) head.append(el('th', h));
    const body = table.createTBody();
    for (const v of hits.slice(0, 8)) {
      const tr = body.insertRow();
      tr.insertCell().append(Object.assign(el('a', v.name), { href: `/thriftworth/value/${v.slug}/` }));
      tr.append(el('td', v.sa || 'Not listed'), el('td', v.gw || 'Not listed'));
    }
    out.replaceChildren(table, el('p', hits.length > 8 ? `Showing 8 of ${hits.length}. Add a word to narrow it.` : 'Low to high, for used items in good condition. Open an item for the exact rows.', 'calc-note'));
  });
}
