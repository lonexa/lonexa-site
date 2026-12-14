# Masthead nav at 390px: check of 2026-12-14 (before merging into main)

Branch `overnight/nav-land-merge` = `main` (cc5ac02) + `overnight/nav-land` (0b4067c), normal merge.
Playwright Chromium, 390x844, Google Fonts blocked. Sideways scroll = `scrollWidth - innerWidth`.

| Page | main before | after merge |
|---|---|---|
| /booth-log/ | 40px (cut off: Privacy) | 0px |
| /cut-chaser/ | 66px (cut off: Privacy) | 0px |
| /steady-increment/ | 74px (cut off: Progressive overload) | 0px |
| /trainee-hours/ | 23px (cut off: Privacy) | 0px |
| /tubkeeper/ | 40px (cut off: Privacy) | 0px |

All 183 sitemap pages at 390px after the merge: 0 with sideways scroll or a cut-off nav link.
`npm test`: 266 pass, 3911 internal links, 0 broken.

Script: `check390.mjs` (args: base URL, screenshot dir, optional sitemap path). Numbers: `results.json`.
