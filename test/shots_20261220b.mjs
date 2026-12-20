// Screenshot: orari compatti nei 4 locali, home senza riquadro "Oggi", mappa tavoli (telefono 390 e tablet)
import puppeteer from 'puppeteer-core';
const B = 'http://localhost:54321/', OUT = process.argv[2] || '/tmp/s';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function page(w, h, lang) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('PAGEERROR', e.message));
  if (lang) await p.evaluateOnNewDocument(l => localStorage.setItem('mamas_lang', l), lang);
  return p;
}
const g = await page(390, 844, 'it');
await g.goto(B + '#/', { waitUntil: 'networkidle0' }); await wait(800);
await g.screenshot({ path: `${OUT}/390-home.png` });
for (const v of ['rest', 'river', 'pool', 'market']) {
  await g.goto(B + '#/v/' + v, { waitUntil: 'networkidle0' }); await wait(800);
  await g.evaluate(() => { const h = [...document.querySelectorAll('.sec-h h2')].find(x => /orari/i.test(x.textContent)); window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 70); });
  await wait(300); await g.screenshot({ path: `${OUT}/390-orari-${v}.png` });
}
for (const [w, h, n] of [[390, 844, '390'], [1024, 768, 'tablet']]) {
  const s = await page(w, h);
  await s.goto(B + 'staff.html#prenotazioni', { waitUntil: 'networkidle0' }); await wait(1500);
  if (await s.$('input[name=u]')) { await s.type('input[name=u]', 'cucina'); await s.type('input[name=p]', 'password1'); await s.click('button.btn'); await wait(1500); }
  await s.click('.overlay').catch(() => {}); await wait(300);
  await s.evaluate(() => [...document.querySelectorAll('.seg2 button')].find(x => x.textContent.includes('Mappa')).click()); await wait(300);
  await s.evaluate(() => [...document.querySelectorAll('.turns button')].find(x => x.textContent.includes('19:30')).click()); await wait(300);
  await s.evaluate(() => document.querySelector('.bk-view').scrollIntoView()); await wait(200);
  await s.screenshot({ path: `${OUT}/${n}-staff-mappa-tavoli.png`, fullPage: n === 'tablet' });
  if (n === '390') { await s.evaluate(() => document.querySelectorAll('.tmap')[2].scrollIntoView()); await wait(200); await s.screenshot({ path: `${OUT}/390-staff-mappa-terrazza.png` }); }
  await s.close();
}
await b.close();
