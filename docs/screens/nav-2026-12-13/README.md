# Masthead nav at 390px — check of 2026-12-13

Branch `overnight/nav-land` = `origin/main` (13e65af) + `overnight/masthead-nav-wrap-390` (a7163c5).
The fix only touches `assets/site.css`: the masthead nav may wrap onto more rows, and each link stays on one line.

Checked with Playwright (Chromium, Google Fonts blocked so text renders the same each time):

| Check | Result |
|---|---|
| All 184 pages with a masthead, 390×844 | 0 with sideways scroll (`document.scrollingElement.scrollWidth <= innerWidth`), 0 nav links cut off |
| 12 listed pages, 1366×900, against `main` | nav link positions identical, masthead pixels identical |
| `npm test` | 251 pass, 3877 internal links, 0 broken |

Nav rows at 390px: 1 on /, /thriftworth/, /maker-cost/, /maker-cost/etsy-fees-2027/ and the Rabbitry pages; 2 on /booth-log/, /cut-chaser/, /trainee-hours/, /tubkeeper/ and /steady-increment/progressive-overload-app/; 3 on /steady-increment/.

`/rabbitry-calendar/` has no app page yet (only `privacy/` and `terms/`), so those two were checked instead.
A full-viewport pixel compare at 1366px also differs on some pages between two loads of `main` itself
(screenshot images finish drawing at different times), so the desktop check compares the masthead only.

Files: `<page>-390.png` (phone), `<page>-1366.png` (desktop), `results.json` (every page's numbers).
