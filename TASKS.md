# lonexa.ai — tasks

Started 2026-12-09 by the overnight to-do keeper from the git log. Update it in the
same commit as the work. Layout and which folders are generated: `README.md`.

## Done (recent)
- [x] Search-term pages for the four live apps (2026-12-05, `0e6aac8`)
- [x] Cut Chaser legal pages (2026-12-04); Trainee Hours legal pages and fieldwork tracker page (2026-12-07); Maker Cost legal pages and craft pricing calculator page (2026-12-07)
- [x] Sitemap, robots.txt and Play install referrers (2026-12-07, `916f78d`); IndexNow key file (2026-12-08)
- [x] MicroMajors privacy policy, 7 December 2026 (merged 2026-12-07)
- [x] Generated guide sets, merged 2026-12-08 and in the sitemap: ThriftWorth donation values (84 items + index, `thriftworth/value/`), Tubkeeper dose guides (26 pages, `tubkeeper/dose/`), Booth Log money guides + calculator (9 pages, `booth-log/guides/`)

## Needs Justin
- [ ] The three guide sets' own commits said "needs approval, do not merge", but they were merged and are live (tubkeeper/dose and booth-log/guides answer 200, checked 2026-12-09). Look them over; to take one down, revert its merge commit (`bbf1baf`, `8513301`, `c3741f5`)
- [ ] `overnight/bacb-2027-page` (`7d280e9`, Trainee Hours 2022 vs 2027 BACB fieldwork rules page) is waiting to be merged; the rules change Jan 1, 2027. Still unmerged on 2026-12-10 (`/trainee-hours/bacb-2027-fieldwork-rules/` is 404). Trainee Hours is now live on Play, so the page can link straight to it

## Open
- [ ] Legal pages for Work Months (`/work-months/privacy/`) and Rabbitry Calendar (`/rabbitry-calendar/privacy/`): both 404 on 2026-12-09. Work Months needs them before its Play listing. Progress 2026-12-10: Work Months privacy and terms are on `main` (15be7bd, ddbc678) and `/work-months/privacy/` answers 200. Rabbitry Calendar is still 404, which is fine while that app is on WAIT
- [x] Ping IndexNow / resubmit the sitemap in Search Console after each new page set, so the guide pages get crawled before January searches — done for this batch: 138 URLs sent 2026-12-09, HTTP 200 (`e505868`, logged in `scripts/indexnow/submissions.jsonl`). The sitemap audit found nothing to fix (147 indexable pages). The scripts (`scripts/indexnow/make-payload.mjs`, `submit.mjs`, `scripts/search-console/report.mjs`) are on `overnight/indexnow-sent-2026-12-09`, not on `main` yet
- [ ] Search Console for lonexa.ai: no service-account access yet (verified by DNS, but no key here). `scripts/search-console/report.mjs` (on the branch above) reports index status and impressions for the guide folders once a key with access is in `.env.local` (added 2026-12-10, from the 2026-12-09 branch)
- [ ] Trainee Hours went live on Play 2026-12-09: swap `/trainee-hours/`'s "This page will link to it as soon as it is live" for the Play link with the `utm_source=lonexa.ai` referrer (same pattern as `/booth-log/`). Do the same for Cut Chaser, Maker Cost and Work Months when their store pages answer; all three were still in review on 2026-12-10 (added 2026-12-10)
