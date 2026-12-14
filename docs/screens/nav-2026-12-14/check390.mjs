import { createRequire } from 'module';
const require = createRequire('/home/justin/projects/Dashboard/package.json');
const { chromium } = require('playwright');
const [base, outDir, all] = process.argv.slice(2);
import fs from 'fs';
const five = ['/booth-log/','/cut-chaser/','/steady-increment/','/trainee-hours/','/tubkeeper/'];
let pages = five;
if (all) {
  const sm = fs.readFileSync(all,'utf8');
  pages = [...sm.matchAll(/<loc>https:\/\/lonexa\.ai([^<]*)<\/loc>/g)].map(m=>m[1]);
}
const b = await chromium.launch();
const ctx = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2 });
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r=>r.abort());
const p = await ctx.newPage();
const res = [];
for (const path of pages) {
  await p.goto(base+path, { waitUntil:'load' });
  const r = await p.evaluate(() => {
    const sw = document.scrollingElement.scrollWidth, iw = innerWidth;
    const links = [...document.querySelectorAll('header nav a, .masthead nav a, nav a')];
    const cut = links.filter(a => { const q=a.getBoundingClientRect(); return q.right > iw+0.5 || q.left < -0.5; }).map(a=>a.textContent.trim());
    return { scrollWidth: sw, innerWidth: iw, overflowPx: Math.max(0, sw-iw), cutLinks: cut };
  });
  res.push({ path, ...r });
  if (outDir && five.includes(path)) await p.screenshot({ path: `${outDir}/${path.replace(/^\/|\/$/g,'').replace(/\//g,'_')||'home'}-390.png` });
}
await b.close();
console.log(JSON.stringify(res, null, 1));
