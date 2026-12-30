// Prova dei turni: compila la settimana, cambia una casella, pubblica, accesso dipendente in sola lettura.
// I nomi dei dipendenti non stanno qui: si usa la prima persona trovata nel database di prova.
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
const { chromium } = createRequire(import.meta.url)('/opt/node-tools/node_modules/playwright');
const B = 'http://localhost:54321/', OUT = process.argv[2] || '/tmp/s';
const b = await chromium.launch(), wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log(c ? 'ok  ' : 'NO  ', m); if (!c) process.exitCode = 1; };
async function page(w, h) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })).newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => ok(false, 'PAGEERROR ' + e.message)); p.on('dialog', d => d.accept());
  return p;
}
const login = async (p, u, pw) => { await p.fill('input[name=u]', u); await p.fill('input[name=p]', pw); await p.click('.btn-k'); await wait(1500); };
const shot = (p, n, full = true) => p.screenshot({ path: `${OUT}/${n}.png`, fullPage: full });

const a = await page(1366, 900);
await a.goto(B + 'admin.html#turni'); await login(a, 'admin@x.it', 'password1');
ok(await a.locator('.tnew').count() === 1, 'settimana vuota: propone la settimana tipo'); await shot(a, '1-vuota');
await a.locator('.tnew .btn-k').first().click(); await wait(1200);
await a.click('[aria-label="Settimana dopo"]'); await wait(600); await a.locator('.tnew .btn-k').first().click(); await wait(1200); // la prima è la settimana di apertura, non intera
ok(await a.locator('.turni .tp').count() > 50, 'settimana compilata dalla settimana tipo'); await shot(a, '2-settimana');
const who = await a.locator('.turni .nm b').nth(1).textContent().catch(() => '');
const cell = a.locator('.turni').first().locator('tbody tr:not(.gh)').first().locator('.tc');
await cell.nth(0).click(); await wait(200); await shot(a, '3-casella', false);
ok(/\(\d+(,\d+)? h\)/.test(await a.locator('.ppick button b').first().textContent()), 'turni pronti con le ore tra parentesi');
await a.locator('.ppick button', { hasText: '11–15' }).first().click(); await a.locator('.modal .btn-k').click(); await wait(900);
ok(/11–15/.test(await cell.nth(0).textContent()), 'cambio turno con un tocco');
await a.locator('.sbtn.green').click(); await wait(1000);
ok(/pubblicata/.test(await a.locator('.tbar .wk').textContent()), 'pubblicata');
await cell.nth(1).click(); await a.locator('.opick select').selectOption('Malattia'); await a.locator('.modal .btn-k').click(); await wait(900);
ok(/da pubblicare/.test(await a.locator('.tbar .wk').textContent()), 'segnala modifiche da pubblicare');
await a.locator('.tviews button', { hasText: 'Dipendenti' }).click(); await wait(500); await shot(a, '4-dipendenti');
await a.locator('.tviews button', { hasText: 'Fabbisogno' }).click(); await wait(500); await shot(a, '5-fabbisogno');
await a.locator('.asec .arow').first().click(); await wait(200); await shot(a, '6-fascia', false); await a.locator('.modal .btn-k').click(); await wait(900);
await a.locator('.tviews button', { hasText: /^Settimana$/ }).click(); await wait(700);

const getPdf = async (p, n) => { const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('button', { hasText: 'Scarica PDF' }).click()]); await dl.saveAs(`${OUT}/${n}.pdf`); return execFileSync('pdftotext', ['-layout', `${OUT}/${n}.pdf`, '-']).toString(); };
ok(/BOZZA/.test(await getPdf(a, 'bozza')), 'PDF admin con modifiche non pubblicate: scritta BOZZA');
// accesso «dipendente» creato da Utenti
await a.goto(B + 'admin.html#utenti'); await wait(800);
await a.fill('input[name=name]', 'Dipendenti'); await a.fill('input[name=login]', 'prova.uno'); await a.fill('input[name=password]', 'password9'); await a.selectOption('select[name=role]', 'dipendente'); await a.click('form .btn-k'); await wait(1200);
await a.goto(B + 'admin.html#turni'); await wait(800);

const d = await page(390, 844);
await d.goto(B + 'staff.html'); await login(d, 'prova.uno', 'password9');
ok(await d.locator('.turni tbody tr:not(.gh)').count() > 5 && await d.locator('.tst select').count() === 0, 'il dipendente vede la settimana senza scegliere il nome')
ok(!/Cucina|Pizzeria/.test(await d.locator('.tst .gh').allTextContents().then(x => x.join())), 'cucina e pizzeria non compaiono');
ok(!/Assente|Malattia/.test(await d.locator('.tst').textContent()), 'le modifiche non pubblicate non si vedono');
ok(await d.locator('.shead .tabs').count() === 0, 'niente schede ordini e prenotazioni');
const api = await d.evaluate(async () => { const c = window.MAMAS_CONFIG, t = JSON.parse(localStorage.getItem('mamas_auth')).access_token, h = { apikey: c.key, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' };
  const g = async x => (await (await fetch(`${c.url}/rest/v1/${x}`, { headers: h })).json());
  const post = async (f, body) => (await fetch(`${c.url}/rest/v1/rpc/${f}`, { method: 'POST', headers: h, body: JSON.stringify(body) })).status;
  return { people: await g('shift_people'), shifts: await g('shifts'), orders: await g('orders'), res: await g('reservations'), needs: await g('shift_needs'), set: await post('shift_set', { p_sheet: 1, p_person: 1, p_days: [1], p_rows: [] }), pub: await post('shift_publish', { p_sheet: 1 }) }; });
ok(['people', 'shifts', 'orders', 'res', 'needs'].every(k => Array.isArray(api[k]) && !api[k].length) && api.set === 403 && api.pub === 403, 'il dipendente non legge né modifica altro ' + JSON.stringify([api.set, api.pub]));
await a.locator('.sbtn.green').click(); await wait(1000);
await d.reload(); await wait(1500);
const txt = await d.locator('.tst').textContent();
ok(/Assente/.test(txt) && !/Malattia/.test(txt) && /cambiato/.test(txt), 'dopo la pubblicazione: «Assente» senza motivo e «cambiato»'); await shot(d, '7-dipendente');
const t = await page(1180, 800);
await t.goto(B + 'staff.html#turni'); await login(t, 'tablet', 'password1');
ok(await t.locator('.turni .tp').count() > 50, 'visibile anche dalla pagina staff'); await shot(t, '8-tablet', false);
const pt = await getPdf(d, 'turni'); ok(/Assente/.test(pt) && !/Malattia|BOZZA/.test(pt), 'PDF dipendente completo e senza motivi delle assenze');
await a.setViewportSize({ width: 390, height: 844 }); await wait(300); await shot(a, '9-admin-telefono', false);
await b.close();
