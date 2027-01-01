/**
 * Everything committed to this repository is public twice: on GitHub, and on
 * the website (GitHub Pages serves the repository root as-is). These tests fail
 * if working notes, task lists, review screenshots or reports are committed.
 * Such files belong in a private repository, never here.
 *
 * It reads git's index, so a file fails as soon as it is staged, even when it
 * was forced past .gitignore.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SELF = 'scripts/no-internal-notes.test.mjs';
/** Documents visitors download. */
const DOWNLOADS = ['trainee-hours/fieldwork-log/bcba-fieldwork-tracker.xlsx', 'tallyvend/vending-machine-contract-template/vending-machine-contract-template.docx',
  'steady-increment/progressive-overload-calculator/workout-log-template.xlsx'];

/** Why a path must not be committed here, or null when it is fine. */
export function pathProblem(path) {
  const parts = path.split('/');
  const base = parts.at(-1);
  if (/^docs$/i.test(parts[0])) return 'docs/ holds working notes';
  if (parts.slice(0, -1).some((p) => /^(screens|screenshots|notes|reports|plans|internal|outreach|drafts)$/i.test(p))) return 'a folder of working files';
  if (/^(tasks?|task-?list|todos?|plans?|roadmap|backlog|notes?|outreach|pitch(es)?|decisions|handoff|claude|claude\.local|agents|gemini)\.(md|markdown|txt)$/i.test(base)) return 'a working-notes file';
  if (/^scripts\/search-console\/report-.*\.json$/.test(path)) return 'a search traffic report';
  if (/^\.env/.test(base)) return 'a credentials file';
  if (/\.(md|markdown|docx?|xlsx?)$/i.test(base) && path !== 'README.md' && !DOWNLOADS.includes(path) && !/^content\/[^/]+\/[^/]+\.md$/.test(path)) return 'only README.md, content/<app>/*.md and listed downloads may be documents';
  return null;
}

/** Text that only appears in working notes, or null. Case matters: "/Home/" is part of a real source URL,
 * and so is a "/home/" straight after a web address's domain. */
export function textProblem(text) {
  const rules = [
    [/(?<!https?:\/\/[\w-]+(?:\.[\w-]+)+)\/home\/[a-z][\w-]*\//, 'a path on a private computer'],
    [/~\/(projects|\.local|\.config|\.claude)\b/, 'a path on a private computer'],
    [/\bapproved\s+by\s+(?!the\b)[A-Z][a-z]+\s+(\d{4}-\d{2}-\d{2}|and\b|on\b)/, 'an approval note'],
    [/\bcatalog\/market\//, 'a market research reference'],
    [/\bovernight\/[a-z0-9-]+/, 'a working branch name'],
  ];
  for (const [re, why] of rules) { const m = text.match(re); if (m) return `${why}: "${m[0]}"`; }
  return null;
}

const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);

test('no task lists, notes, review screenshots or reports are committed', () => {
  assert.ok(tracked.includes('index.html'), 'git ls-files did not list the site');
  const bad = tracked.map((p) => [p, pathProblem(p)]).filter(([, why]) => why).map(([p, why]) => `${p}: ${why}`);
  assert.deepEqual(bad, [], 'this repository is public; keep these in a private one');
});

test('no committed text holds private paths, approval notes or market research', () => {
  const bad = [];
  for (const p of tracked) {
    if (p === SELF || !/\.(html|mjs|js|ts|json|jsonl|md|txt|css|csv|xml|svg|ics|webmanifest)$/.test(p) || !existsSync(ROOT + p)) continue;
    const why = textProblem(readFileSync(ROOT + p, 'utf8'));
    if (why) bad.push(`${p}: ${why}`);
  }
  assert.deepEqual(bad, [], 'this repository is public; take these lines out');
});

test('README.md stays a short public description', () => {
  const readme = readFileSync(`${ROOT}README.md`, 'utf8');
  assert.ok(readme.split('\n').length <= 40, 'README.md is growing into maintainer notes; keep those private');
  assert.ok(!/\.\.\/|TASKS|approv|pitch/i.test(readme), 'README.md mentions internal work');
});

test('the rules catch what was once committed, and allow the site itself', () => {
  for (const p of ['TASKS.md', 'tasks.md', 'TODO.md', 'docs/screens/nav-2026-12-14/README.md', 'docs/screens/nav-2026-12-14/home-390.png', 'docs/a.png', 'cut-chaser/notes.md', 'CLAUDE.md', 'scripts/search-console/report-2026-12-18.json', '.env.local', 'pitch.docx', 'trainee-hours/fieldwork-log/draft.xlsx'])
    assert.ok(pathProblem(p), `${p} should be refused`);
  for (const p of ['README.md', 'index.html', 'content/booth-log/privacy-policy.md', '404.html', 'robots.txt', 'scripts/indexnow/submissions.jsonl', 'assets/cut-chaser/1-gap-to-next-cut.png', 'data/cut-chaser/kentucky-2026-27-pdf.txt', 'trainee-hours/fieldwork-log/bcba-fieldwork-tracker.xlsx'])
    assert.equal(pathProblem(p), null, `${p} should be allowed`);
  for (const t of ['see /home/someone/projects/x', 'file:///home/someone/x/', 'https://example.org/ /home/someone/x/', '~/projects/x', 'approved\n     by Alex 2026-12-06', 'catalog/market/AB12.json', 'branch overnight/some-work'])
    assert.ok(textProblem(t), `should be refused: ${t}`);
  for (const t of ['https://satruck.org/Home/DonationValueGuide', 'https://goodwillep.org/home/donate/', 'not approved by the Social Security Administration', 'an overnight camp'])
    assert.equal(textProblem(t), null, `should be allowed: ${t}`);
});
