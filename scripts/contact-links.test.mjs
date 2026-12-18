/**
 * Links inside the dark "Get it" slab (<section class="contact">) must be
 * readable: WCAG AA, at least 4.5:1 against what is behind them.
 *
 *   node --test scripts/contact-links.test.mjs
 *
 * Until 2026-12-15 the Privacy / Terms row (.doclinks) in that slab inherited
 * `.doclinks a { color: var(--ink) }`, graphite on near-black, 1.05:1, on every
 * app page. This test resolves each link's colour the way a browser would,
 * with no dependencies:
 *
 * - every .html page that loads /assets/site.css is read, and for every <a>
 *   inside an element with class "contact" the ancestor chain is kept;
 * - the rules in assets/site.css (and @media blocks other than print) are
 *   matched against that chain with normal specificity, source order and
 *   !important, plus the element's inline style; var(--x) comes from :root;
 * - a link no author rule colours gets the browser's default link blue, as in
 *   a real browser (links do not inherit colour);
 * - the background is the nearest background on the link or an ancestor;
 * - both the normal and the :hover state are checked.
 *
 * Only links drawn straight on the slab are held to 4.5:1 against it. A link
 * with its own fill (the brass .cta button) is a button, not a slab link; its
 * text is held to 4.6:1 against its own fill in the .cta tests at the end.
 *
 * Selector features this small matcher does not understand (+, ~, :has(),
 * :last-child, :target ...) make the test throw if such a rule could colour a
 * link, so it never passes by quietly ignoring a rule.
 */

import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CSS = readFileSync(join(ROOT, 'assets/site.css'), 'utf8');
const AA = 4.5;
const BROWSER_LINK_BLUE = [0, 0, 238, 1];
const SKIP_DIRS = new Set(['.git', 'node_modules', 'content', 'data', 'scripts']);

// ---------- colours ----------

const NAMED = { black: [0, 0, 0, 1], white: [255, 255, 255, 1], transparent: [0, 0, 0, 0] };

export function parseColor(v) {
  v = v.trim().toLowerCase();
  if (NAMED[v]) return NAMED[v];
  let m = v.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
  }
  m = v.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  return null;
}

const blend = (fg, bg) => {
  const a = fg[3];
  return [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a)).concat(1);
};

const luminance = ([r, g, b]) => {
  const f = (c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

export function contrast(fg, bg) {
  const a = luminance(blend(fg, bg));
  const b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// ---------- CSS ----------

/** Flat list of { sel, decls, order } from a stylesheet; @media print is dropped. */
export function parseCss(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  let order = 0;
  const walk = (text) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf('{', i);
      if (open === -1) break;
      const head = text.slice(i, open).trim();
      // find the matching close brace
      let depth = 1;
      let j = open + 1;
      while (j < text.length && depth) {
        if (text[j] === '{') depth++;
        else if (text[j] === '}') depth--;
        j++;
      }
      const body = text.slice(open + 1, j - 1);
      if (head.startsWith('@')) {
        if (/^@media\b/.test(head) && !/\bprint\b/.test(head)) walk(body);
      } else {
        const decls = {};
        for (const d of body.split(';')) {
          const k = d.indexOf(':');
          if (k === -1) continue;
          const prop = d.slice(0, k).trim().toLowerCase();
          let val = d.slice(k + 1).trim();
          const important = /!important\s*$/.test(val);
          val = val.replace(/!important\s*$/, '').trim();
          decls[prop] = { val, important };
        }
        for (const sel of head.split(',')) rules.push({ sel: sel.trim(), decls, order: order++ });
      }
      i = j;
    }
  };
  walk(css);
  return rules;
}

/** Compound selector -> { tag, classes, ids, attrs, pseudos }, or throws on syntax it cannot read. */
function parseCompound(s) {
  const c = { tag: null, classes: [], ids: [], attrs: [], pseudos: [], pseudoEl: false };
  const re = /(::[\w-]+(?:\([^)]*\))?)|(:[\w-]+(?:\([^)]*\))?)|(\.[\w-]+)|(#[\w-]+)|(\[[^\]]+\])|(\*)|([a-zA-Z][\w-]*)/y;
  let m;
  let pos = 0;
  while (pos < s.length) {
    re.lastIndex = pos;
    m = re.exec(s);
    if (!m) throw new Error(`cannot read selector part "${s}"`);
    if (m[1]) c.pseudoEl = true;
    else if (m[2]) c.pseudos.push(m[2].slice(1));
    else if (m[3]) c.classes.push(m[3].slice(1));
    else if (m[4]) c.ids.push(m[4].slice(1));
    else if (m[5]) c.attrs.push(m[5].slice(1, -1));
    else if (m[7]) c.tag = m[7].toLowerCase();
    pos = re.lastIndex;
  }
  return c;
}

/** Selector -> list of { comb, compound } from left to right, or { unsupported } */
function parseSelector(sel) {
  if (/[+~]/.test(sel.replace(/\([^)]*\)/g, ''))) return { unsupported: 'sibling combinator' };
  const parts = sel.replace(/\s*>\s*/g, ' > ').split(/\s+/).filter(Boolean);
  const out = [];
  let comb = ' ';
  for (const p of parts) {
    if (p === '>') {
      comb = '>';
      continue;
    }
    out.push({ comb, c: parseCompound(p) });
    comb = ' ';
  }
  return { parts: out };
}

const STATE = new Set(['hover', 'focus', 'focus-visible', 'focus-within', 'active', 'visited', 'link', 'any-link']);

function specificity(parts) {
  let a = 0;
  let b = 0;
  let c = 0;
  for (const { c: x } of parts) {
    a += x.ids.length;
    b += x.classes.length + x.attrs.length + x.pseudos.length;
    if (x.tag) c++;
  }
  return a * 10000 + b * 100 + c;
}

/** Does compound x match element el (el = { tag, classes, id, attrs }) in this state? */
function compoundMatches(x, el, state, isSubject) {
  if (x.pseudoEl) return false;
  if (x.tag && x.tag !== el.tag) return false;
  if (x.classes.some((k) => !el.classes.includes(k))) return false;
  if (x.ids.some((k) => k !== el.id)) return false;
  for (const a of x.attrs) {
    const [name, want] = a.split('=');
    if (!(name.trim() in el.attrs)) return false;
    if (want !== undefined && el.attrs[name.trim()] !== want.replace(/["']/g, '').trim()) return false;
  }
  for (const p of x.pseudos) {
    if (p === 'root') {
      if (el.tag !== 'html') return false;
    } else if (p === 'link' || p === 'any-link') {
      if (el.tag !== 'a') return false;
    } else if (p === 'hover') {
      // :hover on the link or on one of its ancestors is "on" while the link is hovered.
      if (state !== 'hover') return false;
    } else if (STATE.has(p)) {
      return false; // focus / active / visited states are not checked here
    } else {
      throw Object.assign(new Error(`unsupported pseudo-class :${p}`), { unsupported: true });
    }
  }
  return true;
}

/** chain = [html, body, ..., el]; does the selector match chain's last element? */
function matches(parts, chain, state) {
  const rec = (pi, ci) => {
    if (!compoundMatches(parts[pi].c, chain[ci], state, ci === chain.length - 1)) return false;
    if (pi === 0) return true;
    if (parts[pi].comb === '>') return ci > 0 && rec(pi - 1, ci - 1);
    for (let k = ci - 1; k >= 0; k--) if (rec(pi - 1, k)) return true;
    return false;
  };
  return rec(parts.length - 1, chain.length - 1);
}

export function makeResolver(css) {
  const rules = parseCss(css).map((r) => ({ ...r, ...parseSelector(r.sel) }));
  const vars = {};
  for (const r of rules) {
    if (r.sel === ':root') for (const [k, d] of Object.entries(r.decls)) if (k.startsWith('--')) vars[k] = d.val;
  }
  const resolveVars = (v, depth = 0) =>
    depth > 10 ? v : v.replace(/var\((--[\w-]+)(?:\s*,\s*([^)]+))?\)/g, (_, n, fb) => resolveVars(vars[n] ?? fb ?? '', depth + 1));

  /** Winning value of `props` (first one found wins at equal cascade rank) for chain's last element. */
  function cascaded(chain, state, props) {
    const el = chain[chain.length - 1];
    let best = null;
    const consider = (val, important, spec, order) => {
      const rank = [important ? 1 : 0, spec, order];
      if (!best || rank[0] > best.rank[0] || (rank[0] === best.rank[0] && (rank[1] > best.rank[1] || (rank[1] === best.rank[1] && rank[2] > best.rank[2]))))
        best = { val, rank };
    };
    for (const r of rules) {
      const prop = props.find((p) => p in r.decls);
      if (!prop) continue;
      if (r.unsupported) throw new Error(`selector "${r.sel}" sets ${prop} but uses a ${r.unsupported} this test cannot match; extend scripts/contact-links.test.mjs`);
      let ok;
      try {
        ok = matches(r.parts, chain, state);
      } catch (e) {
        if (e.unsupported) {
          // Only a problem if the rule could reach this element at all.
          const subj = r.parts[r.parts.length - 1].c;
          if (!subj.pseudoEl && (!subj.tag || subj.tag === el.tag))
            throw new Error(`selector "${r.sel}" sets ${prop}: ${e.message}; extend scripts/contact-links.test.mjs`);
          ok = false;
        } else throw e;
      }
      if (ok) {
        let val = r.decls[prop].val;
        if (prop === 'background') val = firstColorIn(resolveVars(val)) ?? 'transparent';
        consider(val, r.decls[prop].important, specificity(r.parts), r.order);
      }
    }
    const inline = el.attrs.style;
    if (inline) {
      for (const d of inline.split(';')) {
        const k = d.indexOf(':');
        if (k === -1) continue;
        const prop = d.slice(0, k).trim().toLowerCase();
        if (!props.includes(prop)) continue;
        let val = d.slice(k + 1).replace(/!important\s*$/, '').trim();
        if (prop === 'background') val = firstColorIn(resolveVars(val)) ?? 'transparent';
        consider(val, /!important/.test(d), 1e9, 0);
      }
    }
    return best ? resolveVars(best.val) : null;
  }

  function firstColorIn(v) {
    for (const tok of v.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\b(?:black|white|transparent)\b/g) ?? []) if (parseColor(tok)) return tok;
    return null;
  }

  function colorOf(chain, state) {
    const v = cascaded(chain, state, ['color']);
    const el = chain[chain.length - 1];
    if (v === null || v === 'inherit' || v.toLowerCase() === 'currentcolor') {
      if (v === null && el.tag === 'a') return BROWSER_LINK_BLUE;
      if (chain.length === 1) return [0, 0, 0, 1];
      return colorOf(chain.slice(0, -1), state);
    }
    const c = parseColor(v);
    if (!c) throw new Error(`cannot read colour "${v}"`);
    return c;
  }

  function backgroundOf(chain, state) {
    for (let n = chain.length; n > 0; n--) {
      const v = cascaded(chain.slice(0, n), state, ['background-color', 'background']);
      if (!v) continue;
      const c = parseColor(v);
      if (c && c[3] > 0) return c[3] < 1 && n > 1 ? blend(c, backgroundOf(chain.slice(0, n - 1), state)) : blend(c, [255, 255, 255, 1]);
    }
    return [255, 255, 255, 1];
  }

  const hasOwnFill = (chain, state) => {
    const v = cascaded(chain, state, ['background-color', 'background']);
    const c = v && parseColor(v);
    return Boolean(c && c[3] > 0);
  };

  return { colorOf, backgroundOf, hasOwnFill };
}

// ---------- HTML ----------

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

function parseAttrs(s) {
  const attrs = {};
  for (const m of s.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return attrs;
}

/** Every <a> inside a class="contact" element: { chain, text }. */
export function contactLinks(html) {
  html = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '');
  const stack = [{ tag: '#document', classes: [], id: null, attrs: {} }];
  const found = [];
  let open = null;
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g)) {
    if (m[4] !== undefined) {
      if (open) open.text += m[4];
      continue;
    }
    const tag = m[2].toLowerCase();
    if (m[1]) {
      const at = stack.map((e) => e.tag).lastIndexOf(tag);
      if (at > 0) stack.length = at;
      if (tag === 'a' && open) {
        open.text = open.text.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
        open = null;
      }
      continue;
    }
    const attrs = parseAttrs(m[3]);
    const el = { tag, classes: (attrs.class ?? '').split(/\s+/).filter(Boolean), id: attrs.id ?? null, attrs };
    if (VOID.has(tag) || /\/\s*$/.test(m[3])) continue;
    stack.push(el);
    if (tag === 'a' && stack.some((e) => e.classes.includes('contact'))) {
      open = { chain: stack.slice(1), text: '', href: attrs.href ?? '' };
      found.push(open);
    }
  }
  return found;
}

function* htmlFiles(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* htmlFiles(p);
    else if (name.endsWith('.html')) yield p;
  }
}

/** All links in .contact slabs on site.css pages, each with its contrast in both states. */
export function audit(css, root = ROOT) {
  const { colorOf, backgroundOf, hasOwnFill } = makeResolver(css);
  const rows = [];
  for (const file of htmlFiles(root)) {
    const html = readFileSync(file, 'utf8');
    if (!/href="\/assets\/site\.css/.test(html)) continue;
    for (const link of contactLinks(html)) {
      for (const state of ['normal', 'hover']) {
        const fg = colorOf(link.chain, state);
        const bg = backgroundOf(link.chain, state);
        rows.push({ page: relative(root, file), text: link.text, href: link.href, state, ownFill: hasOwnFill(link.chain, state), ratio: contrast(fg, bg), fg, bg });
      }
    }
  }
  return rows;
}

const fmt = (r) => `${r.page}: "${r.text}" (${r.state}) rgb(${r.fg.slice(0, 3)}) on rgb(${r.bg.slice(0, 3)}) = ${r.ratio.toFixed(2)}:1`;

// ---------- tests ----------

describe('links in the dark "Get it" slab', () => {
  const rows = audit(CSS);

  it('finds the slabs (the test is not checking nothing)', () => {
    const pages = new Set(rows.map((r) => r.page));
    assert.ok(pages.size >= 8, `only ${pages.size} pages with links in a .contact slab`);
    assert.ok(rows.some((r) => /privacy/i.test(r.text)), 'no Privacy link found in any .contact slab');
  });

  it(`every link on the slab is at least ${AA}:1 against it, normal and hover`, () => {
    const onSlab = rows.filter((r) => !r.ownFill);
    assert.ok(onSlab.length >= 40, `only ${onSlab.length} slab link checks`);
    const bad = onSlab.filter((r) => r.ratio < AA);
    assert.deepEqual(bad.map(fmt), [], `links below ${AA}:1`);
  });

  it('the Privacy / Terms row matches the paragraph links (brass on --deep)', () => {
    const legal = rows.filter((r) => /privacy|terms/i.test(r.text) && r.state === 'normal');
    assert.ok(legal.length >= 16, `only ${legal.length} Privacy/Terms links found`);
    for (const r of legal) assert.deepEqual(r.fg, parseColor('#A8762A'), fmt(r));
  });

  it('would have caught the old style (graphite .doclinks links, 1.05:1)', () => {
    const old = CSS.replace(/^\.contact \.doclinks a[^{]*\{[^}]*\}\s*$/gm, '');
    assert.notEqual(old, CSS, 'could not remove the .contact .doclinks rules to re-create the old style');
    const bad = audit(old).filter((r) => r.ratio < AA && /privacy/i.test(r.text));
    assert.ok(bad.length >= 8, `the old style should fail on 8+ pages, failed on ${bad.length}`);
    assert.ok(bad.every((r) => r.ratio < 1.1), bad.map(fmt).join('\n'));
  });

  it('the .cta button text is at least 4.6:1 on its fill, normal and hover', () => {
    const ctas = rows.filter((r) => r.ownFill);
    assert.ok(ctas.length >= 16, `only ${ctas.length} .cta checks`);
    assert.deepEqual(ctas.filter((r) => r.ratio < 4.6).map(fmt), [], '.cta text below 4.6:1');
  });

  it('would have caught the old .cta fill (--brass, 4.4972:1)', () => {
    const old = CSS.replace('background: var(--brass-fill)', 'background: var(--brass)');
    assert.notEqual(old, CSS, 'could not re-create the old .cta fill');
    assert.ok(audit(old).some((r) => r.ownFill && r.state === 'normal' && r.ratio < AA));
  });

  it('contrast maths matches WCAG reference values', () => {
    assert.equal(contrast([0, 0, 0, 1], [255, 255, 255, 1]).toFixed(2), '21.00');
    assert.equal(contrast(parseColor('#A8762A'), parseColor('#0E1215')).toFixed(2), '4.74');
    assert.equal(contrast(parseColor('#14181B'), parseColor('#0E1215')).toFixed(2), '1.05');
  });
});
