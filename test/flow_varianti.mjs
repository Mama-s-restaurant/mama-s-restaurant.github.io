// Prova delle varianti: ospite toglie e aggiunge ingredienti -> pizzeria e bar le leggono -> admin cambia i prezzi
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('/opt/node-tools/node_modules/playwright');
const B = 'http://localhost:54321/', OUT = process.argv[2] || '/tmp/s';
const b = await chromium.launch(), wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log(c ? 'ok  ' : 'NO  ', m); if (!c) process.exitCode = 1; };
async function page(w, h, lang) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })).newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => ok(false, 'PAGEERROR ' + e.message)); p.on('dialog', d => d.accept());
  if (lang) await p.addInitScript(l => localStorage.setItem('mamas_lang', l), lang);
  return p;
}
const login = async (p, u) => { await p.fill('input[name=u]', u); await p.fill('input[name=p]', 'password1'); await p.click('button.btn'); await wait(1500); };
const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png` });
const txt = async l => (await l.textContent()).replace(/\s+/g, ' ').trim();

// admin: la bufala costa 2 €
const a = await page(1366, 900);
await a.goto(B + 'admin.html#varianti'); await login(a, 'admin@x.it');
const riga = n => a.locator('.ingrow').filter({ has: a.locator('b', { hasText: new RegExp(`^${n}$`) }) });
await riga('Mozzarella di bufala').locator('.pq button', { hasText: '2' }).click(); await wait(600);
ok(/on/.test(await riga('Mozzarella di bufala').locator('.pq button').nth(1).getAttribute('class')), 'admin: prezzo 2 € con un tocco'); await shot(a, 'admin-varianti');
// admin: ingredienti di un piatto, uno nuovo e uno esistente
await a.locator('.arow:not(.ingrow)', { hasText: 'Ossolana' }).click(); await wait(400);
await a.locator('.ingadd input').fill('mozzarella, Toma ossolana'); await a.locator('.ingadd button').click(); await wait(2500);
ok(await a.locator('.ings .ing').count() === 2, 'admin: ingredienti del piatto da testo'); await a.locator('.ingadd').scrollIntoViewIfNeeded(); await shot(a, 'admin-piatto');
await a.locator('.aform .actions .btn-k').click(); await wait(2500);
ok(/Mozzarella, Toma ossolana/.test(await txt(a.locator('.arow:not(.ingrow)', { hasText: 'Ossolana' }))), 'admin: salvati sul piatto');

// ospite
const g = await page(390, 844, process.argv[3] || 'it');
await g.goto(B + '#/asporto'); await wait(1500);
const item = n => g.locator('.item', { hasText: n }).first();
await item('Margherita').locator('.varybtn').click(); await wait(400); await shot(g, 'ospite-apri');
await g.locator('.vchip').nth(2).click(); // basilico
await g.locator('.vextra button').nth(11).click(); // funghi
await g.locator('.vextra button').nth(2).click(); // bufala
await g.locator('.vextra button').nth(24).click(); // acciughe
ok(await g.locator('.valert').count() === 1, 'ospite: avviso allergene nuovo (pesce)');
await g.locator('.vextra button').nth(24).click(); await wait(200);
ok(/11,00|11\.00/.test(await txt(g.locator('.vfoot .btn'))), 'ospite: 8 + 1 + 2 = 11'); await shot(g, 'ospite-scelta');
await g.locator('.vfoot .btn').click(); await wait(300);
await item('Margherita').locator('.addbtn').click(); await wait(150); await item('Margherita').locator('.stepper .p').first().click(); await wait(200);
await item('Margherita').scrollIntoViewIfNeeded(); await g.evaluate(() => window.scrollBy(0, 120)); await wait(300); await shot(g, 'ospite-elenco');
ok(await g.locator('.vrow').count() === 1 && /^3/.test(await txt(g.locator('.cartbar .n'))), 'ospite: 2 normali + 1 variante');
await g.locator('.cartbar a').click(); await wait(800);
// dal carrello: una sola delle due normali senza mozzarella
await g.locator('.cline', { hasNotText: '+' }).first().locator('.varybtn').click(); await wait(300);
await g.locator('.vq .m').click(); await g.locator('.vchip').nth(1).click(); await g.locator('.vfoot .btn').click(); await wait(400);
ok(await g.locator('.cline').count() === 3 && /27[,.]00/.test(await txt(g.locator('.ctotal'))), 'carrello: 3 righe, totale 27 €'); await shot(g, 'ospite-carrello');
await g.fill('input[autocomplete=name]', 'Lukas Weber'); await g.fill('input[name=pitch]', 'b207'); await g.fill('input[name=phone]', '0151 23456789'); await g.locator('.check input').click();
// nel frattempo finiscono i funghi
const s = await page(1280, 800);
await s.goto(B + 'staff.html#esauriti'); await login(s, 'bar@x.it'); await s.locator('.overlay').click(); await wait(300);
const sw = s.locator('.sec.long .row', { hasText: 'Funghi' }).locator('.switch');
await sw.scrollIntoViewIfNeeded(); await sw.click(); await wait(500); await shot(s, 'staff-esauriti');
await g.locator('button[type=submit]').click(); await wait(1500);
ok(await g.locator('.errmsg').count() === 1 && !/Funghi|Pilze/.test(await txt(g.locator('.cartlist'))) && /26[,.]00/.test(await txt(g.locator('.ctotal'))), 'ingrediente finito: tolto dal carrello con avviso');
await sw.click(); await wait(500);
await g.locator('.cline', { hasText: '+' }).first().locator('.varybtn').click(); await wait(400);
await g.reload(); await wait(1500); // di nuovo disponibile
await g.locator('.cline', { hasText: '+' }).first().locator('.varybtn').click(); await wait(300); await g.locator('.vextra button').nth(11).click(); await g.locator('.vfoot .btn').click(); await wait(300);
await g.fill('input[autocomplete=name]', 'Lukas Weber'); await g.fill('input[name=pitch]', 'b207'); await g.fill('input[name=phone]', '0151 23456789'); await g.locator('.check input').check();
await g.locator('button[type=submit]').click(); await wait(1500);
ok(/27[,.]00/.test(await txt(g.locator('.ctotal'))), 'ordine inviato: 27 €'); await g.locator('.cartlist').scrollIntoViewIfNeeded(); await shot(g, 'ospite-ordine');

// pizzeria
await s.goto(B + 'staff.html#pizzeria'); await wait(1200); await s.locator('.overlay').click().catch(() => {}); await wait(400);
const tk = await txt(s.locator('.ticket .tl').first());
ok(/SENZA Basilico/.test(tk) && /\+ Funghi/.test(tk) && /\+ Mozzarella di bufala/.test(tk) && /SENZA Mozzarella/.test(tk), 'pizzeria: ' + tk); await shot(s, 'pizzeria');
// bar: ordine al banco con variante su un pezzo solo
await s.goto(B + 'staff.html#bar'); await wait(1200); await s.locator('.overlay').click().catch(() => {}); await wait(400);
await s.locator('.ocard').first().click(); await wait(300); await shot(s, 'bar-scontrino');
await s.locator('.col-l .btn-k').click(); await wait(400); await s.locator('.turns button', { hasText: 'Pizze' }).click(); await wait(200);
const dia = s.locator('.pick button', { hasText: 'Diavola' }); await dia.click(); await dia.click(); await wait(200);
await s.locator('.modal .sbtn', { hasText: 'Modifica' }).click(); await wait(300);
await s.locator('.vpk button', { hasText: 'Salame piccante' }).first().click(); await s.locator('.vpk button', { hasText: 'Cipolla' }).click(); await wait(200); await shot(s, 'bar-variante');
await s.locator('.modal .actions .btn-k').click(); await wait(300); await shot(s, 'bar-nuovo-ordine');
ok(/21[,.]00/.test(await txt(s.locator('.modal .l.tot'))), 'banco: 10 + 11 = 21 €');
await s.locator('.modal form .btn-k').click(); await wait(1200);
ok(await s.locator('.modal .lovelo').count() === 1, 'banco: ordine inviato');
await b.close();
