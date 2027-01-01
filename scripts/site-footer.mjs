/**
 * The "All guides" link in every page's footer.
 *
 * build.mjs adds it to any page that lacks it, so a new page gets it the next time
 * the build runs. Because it is the same on every page and says nothing about the
 * page it is on, a change inside <footer> does not move that page's sitemap date.
 */
export const GUIDES_LINK = '<a href="/guides/">All guides</a> &nbsp;&middot;&nbsp;';

const FOOTER = /<footer>[\s\S]*?<\/footer>/g;

/** The page with the link first in its footer's last group of links. */
export function withGuidesLink(html) {
  return html.replace(FOOTER, (footer) => {
    if (footer.includes('href="/guides/"')) return footer;
    const at = footer.lastIndexOf('<span>');
    if (at < 0) return footer;
    const tail = footer.slice(at + '<span>'.length);
    const space = tail.match(/^\s*/)[0];
    if (!tail.slice(space.length).startsWith('<a ')) return footer;
    return `${footer.slice(0, at)}<span>${space}${GUIDES_LINK}${space || ' '}${tail.slice(space.length)}`;
  });
}

/** The "Put this on your site" box (scripts/embeds.mjs), which says nothing about the page either. */
export const EMBED_BOX = /\s*<!-- embed -->[\s\S]*?<!-- \/embed -->/g;

/** The page without its footer and embed box: what the sitemap's dates compare. */
export const withoutFooter = (html) => html.replace(FOOTER, '').replace(EMBED_BOX, '');
