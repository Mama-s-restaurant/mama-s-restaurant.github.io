import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
for (const [w, h] of [[1440, 900], [390, 844]]) {
  await p.setViewport({ width: w, height: h });
  for (const [r, sel] of [['', '.tile'], ['#/locali', '.tile'], ['#/prenota', '.vpick']]) {
    await p.goto('http://localhost:54321/' + r, { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 400));
    const el = await p.$(r ? sel : '.tiles, .home .tile'); const tgt = r ? el : await el.evaluateHandle(e => e.closest('.tiles') || e.parentElement);
    await tgt.screenshot({ path: `/tmp/fix-${w}-${r.replace(/\W/g, '') || 'home'}.png` });
  }
}
await b.close();
