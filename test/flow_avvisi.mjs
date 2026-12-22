// Prova di telefono obbligatorio, attesa corretta dal bar, avvisi al cliente e suono forte dello staff
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('/opt/node-tools/node_modules/playwright');
const B = 'http://localhost:54321/', OUT = process.argv[2] || '/tmp/s';
const b = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] }), wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log(c ? 'ok  ' : 'NO  ', m); if (!c) process.exitCode = 1; };
async function page(w, h, lang) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, locale: 'de-CH' })).newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => ok(false, 'PAGEERROR ' + e.message)); p.on('dialog', d => d.accept());
  // conta gli oscillatori avviati: ogni avviso ne usa sei per ripetizione
  await p.addInitScript(l => { if (l) localStorage.setItem('mamas_lang', l); window.__osc = 0; const s = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (...a) { window.__osc++; return s.apply(this, a); }; }, lang);
  return p;
}
const login = async (p, u) => { await p.fill('input[name=u]', u); await p.fill('input[name=p]', 'password1'); await p.click('button.btn'); await wait(1500); await p.locator('.overlay').click(); await wait(300); };
const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png` });
const txt = async l => (await l.textContent()).replace(/\s+/g, ' ').trim();

// bar: attesa automatica, poi +5 tre volte
const s = await page(1280, 800); await s.goto(B + 'staff.html#bar'); await login(s, 'bar@x.it');
const auto = Number(await txt(s.locator('.waitcard .v b')));
await shot(s, 'bar-attesa-automatica');
for (let i = 0; i < 3; i++) await s.locator('.waitcard .wr button').last().click();
await wait(1500);
ok(await txt(s.locator('.waitcard .v b')) === String(auto + 15) && await s.locator('.waitcard.man').count() === 1, `bar: attesa da ${auto} a ${auto + 15} min`); await shot(s, 'bar-attesa-a-mano');

// cliente
const g = await page(390, 844, process.argv[3] || 'it');
await g.goto(B + '#/asporto'); await wait(1500);
ok((await txt(g.locator('.waitbox b'))).includes(String(auto + 15)), 'cliente: vede i minuti del bar'); await shot(g, 'cliente-attesa');
await g.locator('.item', { hasText: 'Margherita' }).first().locator('.addbtn').click(); await g.locator('.cartbar a').click(); await wait(800);
ok((await txt(g.locator('.waitbox b'))).includes(String(auto + 15)), 'carrello: stessi minuti');
ok(await g.locator('select[name=cc]').inputValue() === '41', 'prefisso proposto dal Paese del telefono (Svizzera)');
await g.fill('input[name=name]', 'Lukas Weber'); await g.fill('input[name=pitch]', 'b207'); await g.locator('.check input').click();
await g.locator('button[type=submit]').click(); await wait(300);
ok(await g.locator('.errmsg').count() === 1, 'senza telefono non si invia: ' + await txt(g.locator('.errmsg')));
await g.fill('input[name=phone]', '12'); await g.locator('button[type=submit]').click(); await wait(300);
ok(await g.locator('.errmsg').count() === 1, 'numero sbagliato: ' + await txt(g.locator('.errmsg')));
await g.fill('input[name=phone]', '079 123 45 67'); await g.locator('input[name=phone]').scrollIntoViewIfNeeded(); await shot(g, 'cliente-telefono');
await g.locator('button[type=submit]').click(); await wait(1500);
ok(await g.locator('.ohero.new').count() === 1, 'ordine inviato'); await g.evaluate(() => scrollTo(0, 0)); await shot(g, 'cliente-inviato');

// pizzeria: avviso che continua finché si tocca
const z = await page(1280, 800); await z.goto(B + 'staff.html#pizzeria'); await login(z, 'bar@x.it');
const bar2 = await z.evaluate(async () => { // secondo ordine dal banco
  const t = JSON.parse(localStorage.getItem('mamas_auth')).access_token, k = window.MAMAS_CONFIG;
  const h = { apikey: k.key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' };
  const [m] = await (await fetch(k.url + '/rest/v1/menu_items?name->>it=eq.Diavola&select=id', { headers: h })).json();
  return (await fetch(k.url + '/rest/v1/rpc/bar_order', { method: 'POST', headers: h, body: JSON.stringify({ p: { items: [{ id: m.id, qty: 2 }] } }) })).status;
});
const o0 = await z.evaluate(() => window.__osc);
await z.locator('.alarmbar').waitFor({ timeout: 35000 }); await wait(300); await shot(z, 'pizzeria-avviso');
const o1 = await z.evaluate(() => window.__osc); await wait(7500); const o2 = await z.evaluate(() => window.__osc);
ok(bar2 === 200 && o1 - o0 === 18 && o2 > o1, 'pizzeria: suona e ripete');
await z.mouse.click(5, 790); await wait(7600);
ok(await z.locator('.alarmbar').count() === 0 && await z.evaluate(() => window.__osc) === o2, 'pizzeria: un tocco lo ferma');
await z.locator('.shead .sbtn').last().click(); await wait(300); await shot(z, 'staff-volume');
await z.locator('.vols button', { hasText: 'Normale' }).click(); await wait(300); ok(await z.evaluate(() => localStorage.getItem('mamas_staff_vol')) === '0.3', 'volume scelto per tablet');
await z.mouse.click(5, 5); await wait(300);

// cliente su un'altra pagina: inizio, poi pronto
await g.goto(B + '#/v/rest/menu'); await wait(4500); ok(await g.locator('.livebar.new').count() === 1, 'striscia in tutte le pagine');
await g.mouse.click(200, 300); // un tocco qualsiasi abilita il suono
const mia = z.locator('.ticket', { hasText: 'Margherita' });
await mia.locator('.start').click(); await g.locator('.notice').waitFor({ timeout: 12000 }); await wait(500); await shot(g, 'cliente-iniziato');
await g.goto(B + '#/miei'); await wait(300); await g.locator('.place').first().click(); await wait(1500);
ok(await g.locator('.ohero.accepted').count() === 1, 'pagina ordine: in preparazione'); await shot(g, 'cliente-in-preparazione');
await g.goto(B + '#/eventi'); await wait(1000);
const c0 = await g.evaluate(() => window.__osc);
await mia.locator('.ready').click(); await g.locator('.alertscreen.ready').waitFor({ timeout: 12000 }); await wait(300); await shot(g, 'cliente-pronto');
await wait(7000); const c1 = await g.evaluate(() => window.__osc);
ok(c1 - c0 >= 36, 'pronto: schermo intero e suono ripetuto'); ok(/🔔/.test(await g.title()), 'titolo della scheda');
await g.reload(); await wait(2500); ok(await g.locator('.alertscreen.ready').count() === 1, 'se riapre il portale senza aver visto, l\'avviso torna');
await g.locator('.alertscreen').click(); await wait(1500);
ok(await g.locator('.alertscreen').count() === 0 && await g.locator('.ohero.ready').count() === 1, 'un tocco apre l\'ordine'); await shot(g, 'cliente-ordine-pronto');
await g.goto(B + '#/'); await wait(1500); await g.reload(); await wait(2500); ok(await g.locator('.alertscreen').count() === 0 && await g.locator('.livebar.ready').count() === 1, 'già visto: resta la striscia verde'); await shot(g, 'cliente-striscia');

// bar: ritorno automatico, consegna
await s.mouse.click(5, 790); await wait(300); await s.locator('.waitcard .sbtn').click(); await wait(1200);
ok(await s.locator('.waitcard.man').count() === 0, 'bar: ritorno al calcolo automatico');
await s.reload(); await wait(1500); await s.locator('.overlay').click(); await s.locator('.ocard.ready').first().click(); await wait(300);
ok(/\+41791234567/.test(await txt(s.locator('.detail'))), 'bar: numero internazionale sull\'ordine');
await s.locator('.detail .btn-green').click(); await wait(9500);
ok(await g.locator('.livebar').count() === 0, 'consegnato: la striscia sparisce');

// prenotazione: telefono obbligatorio
await g.goto(B + '#/prenota?v=river'); await wait(1500);
ok(await g.locator('input[name=phone]').inputValue() === '079 123 45 67', 'prenotazione: dati ricordati'); await g.locator('.field.tel').scrollIntoViewIfNeeded(); await shot(g, 'prenota-telefono');
await b.close();
