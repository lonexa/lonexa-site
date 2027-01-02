# lonexa.ai

The website of Lonexa LLC: plain static pages served at https://lonexa.ai.

There are no dependencies to install. With Node 20 or newer:

```bash
npm run build   # regenerates the legal pages, sitemap.xml and robots.txt
npm test        # builds, runs the tests and checks every internal link
```

After a merge, run `npm test` and commit every file it rewrote, even when nothing
clashed. Some pages are generated from others (`/embed/` pages, `guides/`,
`sitemap.xml`), and the site serves the committed copies, so a clean merge can
still leave them out of date.

## App code

Some calculators run the same code as our apps. Those files are copies, listed in
`scripts/app-code.mjs`. `node scripts/sync-app-code.mjs --check` says which are out
of date; without `--check` it updates them.

## Play links

Every Google Play link carries an install referrer naming the page it is on. The
build fails on a link without one and prints the exact `href` to use.

An app marked `play: 'not live'` in `build.mjs` has no Play button and no homepage
card, and a new app's page is kept out of search. Change it to `play: 'live'` and
run `npm test`: the buttons, card, indexing and sitemap entry appear together.

This repository is public and everything in it is served on the website, so it
holds only the site, its data and its checks.
