import puppeteer from 'puppeteer-core';
const [,, out, w, h, ...routes] = process.argv;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--lang=it-IT'] });
const p = await b.newPage();
await p.setViewport({ width: +w, height: +h, deviceScaleFactor: 1 });
p.on('console', m => { if (['error', 'warn'].includes(m.type())) console.log('CONSOLE', m.type(), m.text()); });
p.on('pageerror', e => console.log('PAGEERROR', e.message));
await p.evaluateOnNewDocument(() => { localStorage.setItem('mamas_lang', 'it'); });
let i = 0;
for (const r of routes) {
  await p.goto('http://localhost:54321/' + r, { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 600));
  await p.screenshot({ path: `${out}-${i++}.png`, fullPage: true });
}
await b.close();
