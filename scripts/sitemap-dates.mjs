/**
 * <lastmod> for the sitemap: the day a page's own content last changed.
 *
 * Google asks for the date of the last significant change, and a shared footer is
 * not one, so commits that only touched <footer> are passed over, and so are those that
 * only changed which version of a store page a Play link opens (&listing=). A page with
 * uncommitted content gets today's date, on this computer's clock like git's.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { withoutFooter } from './site-footer.mjs';

/** The page's own content: no shared footer, no store page version in its Play links. */
export const ownContent = (html) => withoutFooter(html).replace(/(details\?id=ai\.lonexa\.[a-z]+)&amp;listing=[^&"]*/g, '$1');

export function localDate(d = new Date()) {
  const two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** { file: 'YYYY-MM-DD' }, or null when there is no git history to read. */
export function contentDates(root, files) {
  const git = (args, input) => execFileSync('git', args, { cwd: root, input, maxBuffer: 1 << 30, stdio: ['pipe', 'pipe', 'ignore'] });
  let log;
  let tree;
  try {
    tree = git(['ls-tree', '-r', '-z', 'HEAD']).toString('utf8');
    log = git(['log', '--no-renames', '--raw', '--no-abbrev', '--format=@%cs', '--', '*index.html']).toString('utf8');
  } catch {
    return null;
  }

  // Each file's versions, newest first: the date it was committed, and the version it replaced.
  const history = new Map(files.map((f) => [f, []]));
  let date = '';
  for (const line of log.split('\n')) {
    if (line.startsWith('@')) date = line.slice(1);
    const m = line.match(/^:\d+ \d+ ([0-9a-f]+) ([0-9a-f]+) \w+\t(.+)$/);
    if (m && history.has(m[3])) history.get(m[3]).push({ date, before: m[1], after: m[2] });
  }

  // The committed version, which a merge can make without any one commit above having written it.
  const head = new Map();
  for (const entry of tree.split('\0')) {
    const m = entry.match(/^\d+ blob ([0-9a-f]+)\t(.+)$/);
    if (m && history.has(m[2])) head.set(m[2], m[1]);
  }

  const NONE = /^0+$/;
  const ids = [...new Set([...head.values(), ...[...history.values()].flat().flatMap((c) => [c.before, c.after])])].filter((id) => !NONE.test(id));
  const text = new Map();
  const out = ids.length ? git(['cat-file', '--batch'], ids.join('\n') + '\n') : Buffer.alloc(0);
  for (let at = 0; at < out.length; ) {
    const end = out.indexOf(10, at);
    const [id, , size] = out.subarray(at, end).toString('utf8').split(' ');
    text.set(id, ownContent(out.subarray(end + 1, end + 1 + Number(size)).toString('utf8')));
    at = end + 1 + Number(size) + 1;
  }

  const dates = {};
  for (const [file, commits] of history) {
    const now = ownContent(readFileSync(join(root, file), 'utf8'));
    if (!commits.length || now !== text.get(head.get(file))) dates[file] = localDate();
    else dates[file] = (commits.find((c) => text.get(c.before) !== text.get(c.after)) ?? commits.at(-1)).date;
  }
  return dates;
}
