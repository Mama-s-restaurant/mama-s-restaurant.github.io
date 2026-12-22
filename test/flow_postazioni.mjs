// Prova del flusso asporto a postazioni: ospite -> cucina/pizzeria -> bar, più ordine al banco
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('/opt/node-tools/node_modules/playwright');
const B = 'http://localhost:54321/';
const OUT = process.argv[2] || '/tmp/s';
const b = await chromium.launch();
const log = (...a) => console.log('•', ...a);
const wait = ms => new Promise(r => setTimeout(r, ms));
async function page(w, h, lang, scale = 1) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale })).newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => console.log('PAGEERROR', e.message));
  p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  if (lang) await p.addInitScript(l => localStorage.setItem('mamas_lang', l), lang);
  return p;
}
// ospite tedesco: 2 pizze + 1 primo
const g = await page(390, 844, 'de', 2);
await g.goto(B + '#/asporto'); await wait(1500);
log('guest wait', await g.locator('.waitbox b').textContent());
const add = async name => { await g.locator('.item', { hasText: name }).locator('.addbtn').first().click(); await wait(200); };
const names = await g.$$eval('.item .tx div', x => x.map(e => e.textContent));
log('items', names.slice(0, 12).join(' | '));
await g.locator('.addbtn').nth(2).click(); await wait(200);
const pz = await g.locator('.item', { hasText: /Margherita/ }).count();
await g.locator('.item', { hasText: /Margherita/ }).first().locator('.addbtn').click(); await wait(200);
await g.locator('.item', { hasText: /Margherita/ }).first().locator('.stepper .p').click().catch(() => {}); await wait(200);
await g.locator('.cartbar a').click(); await wait(600);
await g.fill('input[autocomplete=name]', 'Lukas Weber'); await g.fill('input[name=pitch]', 'b207'); await g.fill('input[name=phone]', '0151 23456789');
await g.fill('textarea', 'Ohne Zwiebeln bitte');
await g.locator('.check input').click(); await g.locator('button[type=submit]').click(); await wait(1500);
await g.screenshot({ path: OUT + '/ospite-in-coda.png', fullPage: true });
log('guest', await g.locator('.ohero .hand').textContent(), '|', await g.locator('.stp.now .small').first().textContent().catch(() => ''));

// tablet: login
const s = await page(1280, 800, null, 2);
await s.goto(B + 'staff.html#cucina'); await wait(800);
await s.fill('input[name=u]', 'bar@x'); await s.fill('input[name=p]', 'pw'); await s.locator('button.btn').click(); await wait(1500);
await s.locator('.overlay').click(); await wait(600);
await s.screenshot({ path: OUT + '/cucina-nuovo.png' });
log('cucina tickets', await s.locator('.ticket').count(), await s.locator('.ticket .tl').first().textContent());
await s.locator('.ticket .big.start').first().click(); await wait(800);
await s.screenshot({ path: OUT + '/cucina-inizio.png' });
// pizzeria
await s.goto(B + 'staff.html#pizzeria'); await wait(1200); await s.locator('.overlay').click().catch(() => {}); await wait(400);
log('pizzeria tickets', await s.locator('.ticket').count(), await s.locator('.ticket .tl').first().textContent());
await s.locator('.ticket .big.start').first().click(); await wait(700);
await s.locator('.ticket .big.ready').first().click(); await wait(700);
await s.screenshot({ path: OUT + '/pizzeria-pronto-campanello.png' });
// bar mentre la cucina lavora
await s.goto(B + 'staff.html#bar'); await wait(1200); await s.locator('.overlay').click().catch(() => {}); await wait(400);
await s.locator('.ocard').first().click(); await wait(400);
await s.screenshot({ path: OUT + '/bar-in-preparazione.png' });
// cucina pronto
await s.goto(B + 'staff.html#cucina'); await wait(1200); await s.locator('.overlay').click().catch(() => {}); await wait(400);
await s.locator('.ticket .big.ready').first().click(); await wait(800);
await wait(7500);
await g.screenshot({ path: OUT + '/ospite-pronto.png', fullPage: true });
log('guest now', await g.locator('.ohero .hand').textContent());
// bar: pronto da consegnare
await s.goto(B + 'staff.html#bar'); await wait(1200); await s.locator('.overlay').click().catch(() => {}); await wait(400);
await s.screenshot({ path: OUT + '/bar-pronto.png' });
log('bar ready', await s.locator('.ocard.ready').count());
// ordine al banco
await s.locator('.col-l .btn-k').click(); await wait(500);
await s.locator('.pick button').nth(0).click(); await s.locator('.pick button').nth(0).click();
await s.locator('.turns button', { hasText: 'Pizze' }).click(); await wait(200);
await s.locator('.pick button').nth(1).click(); await wait(200);
await s.fill('input[name=name]', 'Signora al banco');
await s.screenshot({ path: OUT + '/bar-nuovo-ordine.png' });
await s.locator('.modal form .btn-k').click(); await wait(1200);
await s.screenshot({ path: OUT + '/bar-ordine-inviato.png' });
log('banco num', await s.locator('.modal .lovelo').textContent());
await s.locator('.modal .btn-k').click(); await wait(500);
// consegna ordine 1
await s.locator('.ocard.ready').first().click(); await wait(300);
await s.locator('.actions .btn-green').click(); await wait(800);
log('closed', await s.locator('details.grp summary').textContent());
// pizzeria vede l'ordine del banco
await s.goto(B + 'staff.html#pizzeria'); await wait(1200); await s.locator('.overlay').click().catch(() => {});
log('pizzeria after banco', await s.locator('.ticket').count());
await s.screenshot({ path: OUT + '/pizzeria-banco.png' });
await b.close();
