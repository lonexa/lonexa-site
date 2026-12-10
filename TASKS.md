# lonexa.ai — tasks

Started 2026-12-09 by the overnight to-do keeper from the git log. Update it in the
same commit as the work. Layout and which folders are generated: `README.md`.

## Done (recent)
- [x] Cut Chaser is live on Google Play (store page 200 on 2026-12-10): Play link added on `overnight/cut-chaser-play-link`, see Ready
- [x] Trainee Hours is live on Google Play (checked 2026-12-10: listing answers 200, free "Install" button, in-app purchases, no ads). `/trainee-hours/` both CTAs + JSON-LD `installUrl`, and the BACB page CTA, link to the store with the per-page install referrer (`overnight/bacb-live`)
- [x] IndexNow: 138 URLs (lastmod since 2026-12-01) sent 2026-12-09, HTTP 200 (`e505868`, logged in `scripts/indexnow/submissions.jsonl`). Scripts `scripts/indexnow/make-payload.mjs` / `submit.mjs` and `scripts/search-console/report.mjs` merged into `overnight/bacb-live`
- [x] Sitemap audit 2026-12-09: every indexable page listed, every `<lastmod>` matches the file's last commit, rebuild is byte-identical, robots.txt points at the sitemap. No generator fix needed
- [x] `npm test` (build + 100 tests + `scripts/check-links.mjs`, 0 broken internal links) added 2026-12-10 on `overnight/bacb-live`
- [x] Work Months privacy and terms on `main` (15be7bd, ddbc678); `/work-months/privacy/` answers 200
- [x] Search-term pages for the four live apps (2026-12-05, `0e6aac8`)
- [x] Cut Chaser legal pages (2026-12-04); Trainee Hours legal pages and fieldwork tracker page (2026-12-07); Maker Cost legal pages and craft pricing calculator page (2026-12-07)
- [x] Sitemap, robots.txt and Play install referrers (2026-12-07, `916f78d`); IndexNow key file (2026-12-08)
- [x] MicroMajors privacy policy, 7 December 2026 (merged 2026-12-07)
- [x] Generated guide sets, merged 2026-12-08 and in the sitemap: ThriftWorth donation values (84 items + index, `thriftworth/value/`), Tubkeeper dose guides (26 pages, `tubkeeper/dose/`), Booth Log money guides + calculator (9 pages, `booth-log/guides/`)

## Ready
- [ ] **BACB 2022 vs 2027 page: ready on `overnight/bacb-live`** (2026-12-10). Contains the `overnight/bacb-2027-page` page, `main`, the Play link branch, the IndexNow scripts and this file. Every bacb.com number re-read against the live PDFs on 2026-12-10 (same versions as 2026-12-08, nothing drifted); the three unsettled 2027 rules stay "BACB hasn't said yet". The rules change Jan 1, 2027, so merge before then
- [ ] After that merge: send the 2-URL IndexNow payload already in `scripts/indexnow/payload.json` (`/trainee-hours/` and `/trainee-hours/bacb-2027-fieldwork-rules/`) with `node scripts/indexnow/submit.mjs --send` (needs Justin's OK; `submit.mjs` refuses unless every URL answers 200)

- [ ] **Work Months pages: ready on `overnight/work-months-pages-2`** (2026-12-10). `/work-months/` (approved Play listing copy + 8 screenshots) and `/work-months/ssdi-2027-work-limits/` (2026 vs 2027 SGA, blind SGA, trial work month, SSI exclusions, student exclusion; every number linked to ssa.gov, read 2026-12-10, all equal to `../lonexa-work-months/src/domain/rules.ts`). Both say "coming soon to Google Play" (store page 404 on 2026-12-10). Needs Justin's approval; the limits change Jan 1, 2027, so merge before then. Adds `package.json` + `scripts/check-links.mjs` byte-identical to `overnight/bacb-live`

- [ ] **Cut Chaser page with its Play link: ready on `overnight/cut-chaser-play-link`** (2026-12-10). `/cut-chaser/` (from `overnight/cut-chaser-page`, approved Play listing copy + 6 screenshots) plus both CTAs and JSON-LD `installUrl` linking to Google Play with `utm_campaign=cut-chaser`; the store page answered 200 on 2026-12-10. Merged with `main`; `npm test` passes (100 tests, 0 broken links). Supersedes `overnight/cut-chaser-page`

## Needs Justin
- [ ] The three guide sets' own commits said "needs approval, do not merge", but they were merged and are live (tubkeeper/dose and booth-log/guides answer 200, checked 2026-12-09). Look them over; to take one down, revert its merge commit (`bbf1baf`, `8513301`, `c3741f5`)

## Open
- [ ] Rabbitry Calendar legal pages (`/rabbitry-calendar/privacy/`) still 404, fine while that app is on WAIT
- [ ] Play links for Maker Cost and Work Months (both Work Months pages) once their store pages answer (both still 404 on 2026-12-10 evening). Same referrer pattern; `node build.mjs` prints the exact `href`
- [ ] After each new page set: `node scripts/indexnow/make-payload.mjs --since <date>`, then submit with approval
- [ ] Search Console for lonexa.ai: no service-account access yet (verified by DNS, but no key here). `scripts/search-console/report.mjs` reports index status and impressions for the guide folders once a key with access is in `.env.local`
- [ ] January 2027: re-read bacb.com for the 2027 Handbook; if it settles any of the three open rules, update `../lonexa-trainee-hours/src/domain/rules.ts` and the BACB page together
