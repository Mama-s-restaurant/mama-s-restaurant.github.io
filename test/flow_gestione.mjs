// Prova completa della Gestione su dati finti: accessi, corrispettivi, fatture, scadenze, copia, due passaggi
import { createRequire } from 'module'; import fs from 'fs'; import { execFileSync } from 'child_process'; import { unzipSync, strFromU8 } from 'fflate'; import { make } from './fatture_finte.mjs';
const { chromium } = createRequire(import.meta.url)('/opt/node-tools/node_modules/playwright');
const B = 'http://localhost:54321/', OUT = process.argv[2] || '/tmp/g', D = OUT + '/fatture', wait = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true }); make(D);
const ok = (c, m) => { console.log(c ? 'ok  ' : 'NO  ', m); if (!c) process.exitCode = 1; };
const psql = s => execFileSync('psql', ['-h', '/tmp/pg', '-p', '5433', '-U', 'postgres', '-d', 'mamas', '-tAc', s]).toString().trim();
const b = await chromium.launch();
async function page(user, opts = { viewport: { width: 1366, height: 900 }, deviceScaleFactor: 2 }, fixed = true) {
  const p = await (await b.newContext(opts)).newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => ok(false, 'PAGEERROR ' + e.message)); p.on('dialog', d => d.accept());
  if (fixed) await p.clock.setFixedTime(new Date('2027-06-11T10:00:00+02:00'));
  await p.goto(B + 'gestione.html'); await p.fill('input[name=u]', user); await p.fill('input[name=p]', 'password1'); await p.click('.btn-k'); await wait(1200); return p;
}
const main = p => p.locator('main').textContent(), tab = async (p, t) => { await p.click(`aside a[href="#${t}"]`); await wait(300); };
const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });

// un altro admin non entra, né dalla pagina né chiamando il database
const o = await page('admin@x.it'); ok(/non ha accesso alla Gestione/.test(await o.textContent('body')), 'altro admin respinto');
const probe = await o.evaluate(async () => { const s = JSON.parse(localStorage.mamas_auth), h = { apikey: window.MAMAS_CONFIG.key, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json', Prefer: 'return=representation' }, r = {};
  for (const t of ['gst_takings', 'gst_suppliers', 'gst_invoices', 'gst_dues', 'gst_settings', 'gestione_access']) r[t] = await (await fetch('/rest/v1/' + t, { headers: h })).json();
  r.add = await (await fetch('/rest/v1/gestione_access', { method: 'POST', headers: h, body: JSON.stringify({ user_id: s.user.id }) })).json();
  r.ins = await (await fetch('/rest/v1/gst_takings', { method: 'POST', headers: h, body: '{"day":"2027-01-01","venue":"rest"}' })).json();
  r.rpc = await (await fetch('/rest/v1/rpc/gst_add_invoice', { method: 'POST', headers: h, body: '{"p":{}}' })).json(); return r; });
ok(['gst_takings', 'gst_suppliers', 'gst_invoices', 'gst_dues', 'gst_settings'].every(t => Array.isArray(probe[t]) && !probe[t].length), 'altro admin: tabelle vuote'); ok(probe.gestione_access.code === '42501' && probe.add.code === '42501' && probe.ins.code === '42501' && probe.rpc.code === '42501', 'altro admin: non può scrivere né aggiungersi');
await o.goto(B + 'admin.html'); await wait(1000); ok(await o.locator('aside a[href="gestione.html"]').count() === 0, 'altro admin: niente pulsante Gestione');

const p = await page('gestione@x.it'); ok(/Mancano 2 giorni/.test(await main(p)), 'giorni mancanti: 4 maggio e ieri');
// corrispettivi
await tab(p, 'corrispettivi'); ok(await p.locator('input[type=date]').inputValue() === '2027-06-10', 'si apre su ieri');
const amt = (v, i) => p.locator('.gcard', { hasText: v }).locator('.gamt input').nth(i);
await amt('Restaurant', 0).fill('1.234,56'); await amt('River', 0).fill('abc'); await p.locator('.daytot .sbtn').first().click(); await wait(300);
ok(await p.locator('.gamt.err').count() === 1 && psql(`select count(*) from gst_takings where day='2027-06-10'`) === '0', 'importo sbagliato: non salva');
await amt('River', 0).fill('800'); await p.locator('.gcard', { hasText: 'Pool Bar' }).locator('input[type=checkbox]').check(); await amt('Market', 0).fill('10,10'); await amt('Market', 3).fill('20.20'); await shot(p, '1-giorno');
await p.locator('.daytot .sbtn').first().click(); await wait(600);
ok(psql(`select string_agg(venue||':'||(iva4+iva10+iva22)||':'||closed, ' ' order by venue) from gst_takings where day='2027-06-10'`) === 'market:30.30:false pool:0.00:true rest:1234.56:false river:800.00:false', 'giorno salvato');
await p.locator('.tviews button', { hasText: 'Mese' }).click(); await wait(200); ok(/1\.234,56/.test(await main(p)), 'mese: importo in tabella');
await p.click('[aria-label="Mese prima"]'); await wait(200); await shot(p, '2-mese'); ok(/manca/.test(await main(p)), 'mese: giorno mancante');
for (const [l, f] of [['Excel', 'mese.xlsx'], ['PDF', 'mese.pdf']]) { const [d] = await Promise.all([p.waitForEvent('download'), p.locator('.tbar .sbtn', { hasText: l }).click()]); await d.saveAs(`${OUT}/${f}`); await wait(300); }
const db = psql(`select to_char(sum(iva4+iva5+iva10+iva22+invoiced),'FM999G999D00') from gst_takings where day between '2027-05-01' and '2027-05-31'`).replace(/[.,]/g, '');
ok(execFileSync('pdftotext', ['-layout', `${OUT}/mese.pdf`, '-']).toString().replace(/[.,]/g, '').includes(db), 'PDF: totale uguale al database');
ok(Number(execFileSync('python3', ['-I', '-c', `import openpyxl;w=openpyxl.load_workbook('${OUT}/mese.xlsx').active;print([r[-1].value for r in w.iter_rows() if r[0].value=='Totale'][0])`]).toString()).toFixed(2).replace('.', '') === db, 'Excel: si apre e il totale torna');
await p.locator('.tviews button', { hasText: 'Anno' }).click(); await wait(200); await p.locator('.gmo').nth(1).hover(); await shot(p, '3-anno');
// fatture
await tab(p, 'fatture'); const up = async (...f) => { await p.setInputFiles('.gdrop input', f.map(x => `${D}/${x}`)); await wait(1500); return p.locator('.tsum').textContent(); };
let r = await up('rate.xml', 'accenti.xml', 'nota.xml', 'tutte.zip', 'IT1_P2.xml.p7m', 'IT1_P3.xml.p7m', 'emessa.xml', 'altrui.xml', 'rotta.xml', 'altro.xml'); console.log('    ', r);
ok(/7 fatture caricate/.test(r) && /4 non caricate/.test(r) && /emessa da voi/.test(r) && /intestata a/.test(r), 'caricamento: 7 buone, 4 scartate con motivo');
r = await up('rate.xml', 'tutte.zip'); ok(/0 fatture caricate · 3 già presenti/.test(r), 'i doppioni non si ripetono');
ok(psql('select string_agg(name, \'|\' order by name) from gst_suppliers') === 'Caffè Perù|Cantina Prova & Figli|Energia Finta Spa', 'fornitori creati, accenti giusti');
ok(psql(`select string_agg(due::text||':'||amount, ' ' order by due) from gst_dues d join gst_invoices i on i.id=invoice_id where number in ('A/12','77')`) === '2027-06-05:61.00 2027-06-19:220.00 2027-07-05:61.00', 'rate e scadenze giuste');
ok(psql(`select total||' '||(xml like '%Allegati%') from gst_invoices where number='NC1'`) === '-12.20 false' && psql(`select count(*) from gst_invoices where xml like '%QUFB%'`) === '0', 'nota di credito negativa, allegati tolti');
await p.locator('.arow.inv', { hasText: 'A/12' }).click(); await wait(500); await p.locator('.opick button', { hasText: 'Restaurant' }).click(); await p.locator('.modal select').selectOption('bevande'); await shot(p, '5-fattura'); await p.locator('.modal .btn-k').click(); await wait(900);
ok(psql(`select count(*) from gst_invoices i join gst_suppliers s on s.id=supplier_id where s.vat='IT09876543210' and i.venue='rest' and i.category='bevande'`) === '5', 'locale e categoria su tutte quelle del fornitore'); await shot(p, '4-fatture');
await p.locator('.sbtn', { hasText: 'Scrivi a mano' }).click(); await p.fill('[name=name]', 'Affitto Finto'); await p.fill('[name=total]', '1.220,00'); await p.fill('[name=due]', '2027-06-15'); await p.locator('.modal .btn-k').click(); await wait(800);
ok(psql(`select taxable||' '||tax from gst_invoices where source='manuale'`) === '1000.00 220.00', 'spesa scritta a mano');
// scadenze
await tab(p, 'scadenze'); await shot(p, '6-scadenze'); ok(/Scadute/.test(await main(p)) && await p.locator('aside .nb').textContent() === '2', 'scadute: 2');
await p.locator('.duer', { hasText: 'Energia' }).locator('.sbtn').click(); await wait(700); ok(psql(`select paid_on from gst_dues d join gst_invoices i on i.id=invoice_id where number='Z1'`) === '2027-06-11' && await p.locator('aside .nb').textContent() === '1', 'segnata pagata');
await tab(p, 'fornitori'); await shot(p, '7-fornitori'); await tab(p, 'riepilogo'); await shot(p, '0-riepilogo');
await p.goto(B + 'admin.html'); await wait(1000); ok(await p.locator('aside a[href="gestione.html"]').count() === 1, 'da admin: pulsante Gestione solo per chi ha accesso'); await p.click('aside a[href="gestione.html"]'); await wait(1200);
// copia di sicurezza e due passaggi
await tab(p, 'sicurezza'); const [z] = await Promise.all([p.waitForEvent('download'), p.locator('.sbtn', { hasText: 'Scarica la copia' }).click()]); await z.saveAs(`${OUT}/copia.zip`);
const zip = unzipSync(new Uint8Array(fs.readFileSync(`${OUT}/copia.zip`))), j = JSON.parse(strFromU8(zip['dati-completi.json'])); fs.writeFileSync(`${OUT}/copia.xlsx`, zip["Gestione MAMA'S.xlsx"]);
ok(j.fatture.length === 8 && j.corrispettivi.length === Number(psql('select count(*) from gst_takings')) && Object.keys(zip).filter(k => k.startsWith('fatture/')).length === 7, 'copia completa'); execFileSync('python3', ['-I', '-c', `import openpyxl;openpyxl.load_workbook('${OUT}/copia.xlsx')`]);
await wait(600); await p.locator('.panel .sbtn', { hasText: 'Attiva' }).click(); await wait(600); await shot(p, '8-sicurezza'); await p.fill('[name=code]', '000000'); await p.locator('.panel .btn-k').click(); await wait(500); ok(/non valido/.test(await main(p)), 'codice sbagliato'); await p.fill('[name=code]', '123456'); await p.locator('.panel .btn-k').click(); await wait(900);
ok(/Disattiva/.test(await main(p)), 'due passaggi attivi');
const m = await page('gestione@x.it', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, false); // ora vera: con quella finta il gettone risulterebbe scaduto
 ok(/scrivi il codice/.test(await m.textContent('body')), 'nuovo accesso: chiede il codice');
ok((await m.evaluate(async () => (await (await fetch('/rest/v1/gst_takings', { headers: { Authorization: 'Bearer ' + JSON.parse(localStorage.mamas_auth).access_token } })).json()).length)) === 0, 'solo con la password il database non risponde');
await m.fill('[name=code]', '123456'); await m.click('.btn-k'); await wait(1200); ok(/Riepilogo/.test(await main(m)), 'con il codice entra');
for (const [t, n] of [['riepilogo', 'm0'], ['corrispettivi', 'm1'], ['fatture', 'm2'], ['scadenze', 'm3']]) { await m.evaluate(h => { location.hash = h; }, t); await wait(400); await shot(m, n); ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `telefono ${t}: niente scorrimento laterale`); }
await b.close();
