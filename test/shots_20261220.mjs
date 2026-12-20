// Screenshot a 390px: tablet con assegnazione tavolo, pagina Restaurant (orari + menu bar), pagina River
import puppeteer from 'puppeteer-core';
const B = 'http://localhost:54321/', OUT = process.argv[2] || '/tmp/s';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function page(lang) {
  const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('PAGEERROR', e.message));
  if (lang) await p.evaluateOnNewDocument(l => localStorage.setItem('mamas_lang', l), lang);
  return p;
}
// tablet staff
const s = await page();
await s.goto(B + 'staff.html#prenotazioni', { waitUntil: 'networkidle0' }); await wait(800);
await s.type('input[name=u]', 'cucina'); await s.type('input[name=p]', 'password1'); await s.click('button.btn'); await wait(1500);
await s.click('.overlay').catch(() => {}); await wait(300);
await s.evaluate(() => { const r = [...document.querySelectorAll('.rrow')].find(x => x.textContent.includes('Van Dijk')); r.scrollIntoView(); });
await s.screenshot({ path: `${OUT}/390-staff-prenotazioni.png` });
await s.evaluate(() => [...document.querySelectorAll('.rrow')].find(x => x.textContent.includes('Van Dijk')).querySelector('.acts .sbtn').click()); await wait(400);
const tap = t => s.evaluate(t => [...document.querySelectorAll('.tgrid button')].find(x => x.textContent.replace(x.querySelector('small')?.textContent || '', '').trim() === t).click(), t);
await tap('24'); await wait(150); await tap('26'); await wait(300);
await s.evaluate(() => document.querySelector('.tbox').scrollTop = 0);
await s.screenshot({ path: `${OUT}/390-staff-tavolo-griglia.png` });
await s.evaluate(() => document.querySelector('.tbox').scrollTop = 10000); await wait(200);
await s.screenshot({ path: `${OUT}/390-staff-tavolo-avviso.png` });
await s.evaluate(() => [...document.querySelectorAll('.tbox .btn-k')][0].click()); await wait(1200);
await s.evaluate(() => { const r = [...document.querySelectorAll('.rrow')].find(x => x.textContent.includes('Van Dijk')); r.scrollIntoView({ block: 'center' }); });
await s.screenshot({ path: `${OUT}/390-staff-tavolo-assegnato.png` });
console.log('card:', await s.evaluate(() => [...document.querySelectorAll('.rrow')].find(x => x.textContent.includes('Van Dijk')).querySelector('.tav')?.textContent));
// ospite: Restaurant e River
const g = await page('it');
for (const [v, name] of [['rest', 'restaurant'], ['river', 'river']]) {
  await g.goto(B + '#/v/' + v, { waitUntil: 'networkidle0' }); await wait(800);
  await g.screenshot({ path: `${OUT}/390-${name}.png`, fullPage: true });
}
await g.goto(B + '#/v/rest/bar', { waitUntil: 'networkidle0' }); await wait(800);
await g.screenshot({ path: `${OUT}/390-restaurant-menu-bar.png`, fullPage: true });
await b.close();
