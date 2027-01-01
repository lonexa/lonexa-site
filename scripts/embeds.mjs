/**
 * Calculators for other people's websites, from data/embeds.mjs. build.mjs runs it:
 *
 *   /embed/<name>/   the calculator alone, taken from its own page, so there is
 *                    one copy of every form. noindex: the full page is the one to find.
 *   /embed/          all of them, each with its code to paste
 *   and a "Put this on your site" box at the end of each full page
 *
 * The credit link is our name only and nofollow. Google asks for that on links
 * handed out inside widgets: https://developers.google.com/search/blog/2016/09/a-reminder-about-widget-links
 */
import { EMBEDS } from '../data/embeds.mjs';
import { campaign, playListing, playReferrer, storeUrl } from './play-switch.mjs';
import { EMBED_BOX } from './site-footer.mjs';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700&family=JetBrains+Mono:wght@400;500&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">`;

export const nameOf = (e) => campaign(e.page);

/** The code someone pastes. It still works if their site removes scripts: the frame then scrolls. */
export const snippet = (e) => `<iframe src="https://lonexa.ai/embed/${nameOf(e)}/" title="${esc(e.title)}" style="width:100%;height:${e.height}px;border:0" loading="lazy"></iframe>
<p>By <a href="https://lonexa.ai/${e.page}" rel="nofollow">Lonexa</a></p>
<script async src="https://lonexa.ai/assets/embed-resize.js"></script>`;

/** The element with this id, tags included. */
function part(html, id) {
  const open = html.match(new RegExp(`<(\\w+)[^>]*\\bid="${id}"[^>]*>`));
  if (!open) throw new Error(`no element with id "${id}"`);
  const tag = new RegExp(`<(/?)${open[1]}\\b[^>]*>`, 'g');
  tag.lastIndex = open.index;
  let depth = 0;
  for (let m; (m = tag.exec(html)); ) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return html.slice(open.index, tag.lastIndex);
  }
  throw new Error(`"${id}" is never closed`);
}

export function renderEmbed(e, pageHtml) {
  const html = pageHtml.replace(EMBED_BOX, '');
  const full = `https://lonexa.ai/${e.page}`;
  const css = [...html.matchAll(/<link rel="stylesheet" href="(\/assets\/(?!site\.css)[^"]+)">/g)].map((m) => m[0]);
  const js = [...html.matchAll(/<script type="module" src="\/assets\/[^"]+"><\/script>/g)].map((m) => m[0]);
  if (!js.length) throw new Error(`${e.page}: no module script`);
  const aside = html.match(/<aside class="gov-disclaimer"[\s\S]*?<\/aside>/)?.[0] ?? '';
  const inside = [aside, part(html, e.form), ...(e.also ?? []).map((id) => part(html, id))]
    .filter(Boolean).join('\n    ').replace(/href="#/g, `href="${full}#`);
  const dir = `embed/${nameOf(e)}/`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<base target="_blank">
<title>${esc(e.title)} | Lonexa</title>
<link rel="canonical" href="${full}">
${FONTS}
${[...css, ...js].join('\n')}
<script type="module" src="/assets/embed-child.js"></script>
</head>
<body class="clear-labels embed">
<div class="doc">
  <div class="doc-inner">
    <h1>${esc(e.title)}</h1>
    ${inside}
    <p class="by">
      <a href="${full}">How this is worked out</a> &nbsp;&middot;&nbsp;
      Do this every time with <a href="${storeUrl(e.pkg)}${playListing(dir)}${playReferrer(dir)}">${esc(e.app)}, free on Google Play</a>
    </p>
  </div>
</div>
</body>
</html>
`;
}

/** The page with its box, added at the end of the article or brought up to date. */
export function withEmbedBox(html, e) {
  const clean = html.replace(EMBED_BOX, '');
  const end = clean.search(/\n\s*<\/div>\s*<\/div>\s*<div class="shell">\s*<footer>/);
  if (end < 0) throw new Error(`${e.page}: can't find the end of the article`);
  const box = `

    <!-- embed -->
    <details class="embed-code" id="embed">
      <summary>Put this calculator on your site</summary>
      <p>Free, with no sign-up. Paste this into an HTML or Embed block.</p>
      <textarea readonly rows="7" aria-label="Code to paste">${esc(snippet(e))}</textarea>
      <p><a href="/embed/">All our calculators for websites</a></p>
    </details>
    <!-- /embed -->`;
  return clean.slice(0, end) + box + clean.slice(end);
}

export function renderCatalog() {
  const topics = [...new Set(EMBEDS.map((e) => e.topic))];
  const desc = `${EMBEDS.length} free calculators you can put on your own website: BCBA fieldwork, daycare costs, donations, craft prices, hot tubs, swimming and more. Copy and paste, no sign-up.`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Made by scripts/embeds.mjs from data/embeds.mjs. Do not edit. -->
<title>Free calculators for your website | Lonexa</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="https://lonexa.ai/embed/">
${FONTS}
</head>
<body class="clear-labels">

<div class="shell">
  <header class="masthead">
    <a class="wordmark" href="/">Lonexa<span class="dot">.</span></a>
  </header>
</div>

<div class="shell doc">
  <div class="doc-inner">
    <a class="backlink" href="/guides/">&larr; All guides</a>
    <h1>Free calculators for your website</h1>
    <p class="lede">Pick one, copy its code, and paste it into an HTML or Embed block. It works in WordPress, Squarespace, Wix and Google Sites. No sign-up, no cookies, and what your visitors type stays in their browser.</p>
${topics.map((topic) => `
    <h2>${esc(topic)}</h2>
${EMBEDS.filter((e) => e.topic === topic).map((e) => `    <h3><a href="/${e.page}">${esc(e.title)}</a></h3>
    <p><a href="/embed/${nameOf(e)}/">See it on its own</a></p>
    <details class="embed-code">
      <summary>Code to paste</summary>
      <textarea readonly rows="7" aria-label="Code for ${esc(e.title)}">${esc(snippet(e))}</textarea>
    </details>`).join('\n')}`).join('\n')}

    <h2>Good to know</h2>
    <ul>
      <li>We keep the figures up to date here, so yours update too.</li>
      <li>Each one has a small link to our free Android app that does the same job.</li>
      <li>Want one changed for your readers? Write to <a href="mailto:support@lonexa.ai">support@lonexa.ai</a>.</li>
    </ul>
  </div>
</div>

<div class="shell">
  <footer>
    <span>&copy; 2026 Lonexa LLC. A Kentucky limited liability company.</span>
    <span><a href="/guides/">All guides</a> &nbsp;&middot;&nbsp; <a href="/">lonexa.ai</a></span>
  </footer>
</div>

</body>
</html>
`;
}
