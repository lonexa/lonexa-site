# lonexa.ai — tasks

Started 2026-12-09 by the overnight to-do keeper from the git log. Update it in the
same commit as the work. Layout and which folders are generated: `README.md`.

## Done (recent)
- [x] Sitemap audit 2026-12-09: all 147 indexable pages listed (85 thriftworth/value, 26 tubkeeper/dose, 9 booth-log/guides, 3 trainee-hours, 3 maker-cost), every <lastmod> matches the file's last commit, rebuild is byte-identical, robots.txt points at the sitemap, 0 broken internal links, 100/100 tests pass. No generator fix needed
- [x] Search-term pages for the four live apps (2026-12-05, `0e6aac8`)
- [x] Cut Chaser legal pages (2026-12-04); Trainee Hours legal pages and fieldwork tracker page (2026-12-07); Maker Cost legal pages and craft pricing calculator page (2026-12-07)
- [x] Sitemap, robots.txt and Play install referrers (2026-12-07, `916f78d`); IndexNow key file (2026-12-08)
- [x] MicroMajors privacy policy, 7 December 2026 (merged 2026-12-07)
- [x] Generated guide sets, merged 2026-12-08 and in the sitemap: ThriftWorth donation values (84 items + index, `thriftworth/value/`), Tubkeeper dose guides (26 pages, `tubkeeper/dose/`), Booth Log money guides + calculator (9 pages, `booth-log/guides/`)

## Needs Justin
- [ ] The three guide sets' own commits said "needs approval, do not merge", but they were merged and are live (tubkeeper/dose and booth-log/guides answer 200, checked 2026-12-09). Look them over; to take one down, revert its merge commit (`bbf1baf`, `8513301`, `c3741f5`)
- [ ] `overnight/bacb-2027-page` (`7d280e9`, Trainee Hours 2022 vs 2027 BACB fieldwork rules page) is waiting to be merged; the rules change Jan 1, 2027

## Open
- [ ] Legal pages for Work Months (`/work-months/privacy/`) and Rabbitry Calendar (`/rabbitry-calendar/privacy/`): both 404 on 2026-12-09. Work Months needs them before its Play listing
- [ ] IndexNow: payload of 138 new/changed URLs (lastmod since 2026-12-01) is ready in `scripts/indexnow/payload.json`, dry-run checks pass; waiting on Justin's approval to send (`node scripts/indexnow/submit.mjs --send`). After each new page set: `node scripts/indexnow/make-payload.mjs --since <date>` then submit
- [ ] Search Console for lonexa.ai: no service-account access yet (lonexa.ai is verified by DNS, but no key in this repo). `scripts/search-console/report.mjs` is ready (index status + impressions for the guide folders) once a key with access is in `.env.local`
