# lonexa.ai

The website of Lonexa LLC: plain static pages served at https://lonexa.ai.

There are no dependencies to install. With Node 20 or newer:

```bash
npm run build   # regenerates the legal pages, sitemap.xml and robots.txt
npm test        # builds, runs the tests and checks every internal link
```

## App code

Some calculators run the same code as our apps. Those files are copies, listed in
`scripts/app-code.mjs`. `node scripts/sync-app-code.mjs --check` says which are out
of date; without `--check` it updates them.

## Tool pages and calculators for other sites

`node scripts/tool-pages.mjs` makes five calculator pages from one layout. The build then makes
`/embed/<name>/` for each line in `data/embeds.mjs`, by taking the form and its script from the
full page, and adds a "Put this calculator on your site" box to that page. Page generators drop
the box; the next build puts it back.

## Play links

Every Google Play link carries an install referrer naming the page it is on. The
build fails on a link without one and prints the exact `href` to use.

The free tool pages in `scripts/tool-pages.mjs` and every `/embed/` calculator are counted
apart, as source `lonexa-site` with a campaign ending in `-calc`.

An app marked `play: 'not live'` in `build.mjs` has no Play button and no homepage
card, and a new app's page is kept out of search. Change it to `play: 'live'` and
run `npm test`: the buttons, card, indexing and sitemap entry appear together.

This repository is public and everything in it is served on the website, so it
holds only the site, its data and its checks.
