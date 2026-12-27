// Prova del riepilogo mensile: tre settimane di marzo, ferie, avviso di fine mese, PDF senza ore extra
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
const { chromium } = createRequire(import.meta.url)('/opt/node-tools/node_modules/playwright');
const B = 'http://localhost:54321/', OUT = process.argv[2] || '/tmp/s', wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log(c ? 'ok  ' : 'NO  ', m); if (!c) process.exitCode = 1; };
const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 2 })).newPage();
p.setDefaultTimeout(8000); p.on('pageerror', e => ok(false, 'PAGEERROR ' + e.message)); p.on('dialog', d => d.accept());
if (process.argv[3]) await p.clock.setFixedTime(new Date(process.argv[3])); // es. 2027-04-01T10:00:00+02:00
await p.goto(B + 'admin.html#turni'); await p.fill('input[name=u]', 'admin@x.it'); await p.fill('input[name=p]', 'password1'); await p.click('.btn-k'); await wait(1500);
const view = async l => { await p.locator('.tviews button', { hasText: l }).click(); await wait(700); };
if (process.argv[3]) ok(/riepilogo di marzo 2027 .* è pronto/.test(await p.locator('main').textContent()), 'avviso di fine mese');
else {
  await view('Riepilogo mese'); ok(/non ci sono ancora turni/.test(await p.locator('main').textContent()), 'mese vuoto');
  await view(/^Settimana$/);
  for (let i = 0; i < 3; i++) { await p.locator('.tnew .btn-k').first().click(); await wait(900); if (i < 2) { await p.click('[aria-label="Settimana dopo"]'); await wait(500); } }
  await p.locator('.turni').first().locator('tbody tr:not(.gh)').nth(1).locator('.tc').nth(0).click(); await p.locator('.opick select').selectOption('Ferie'); await p.locator('.modal .btn-k').click(); await wait(900);
}
await view('Riepilogo mese'); await p.screenshot({ path: `${OUT}/mese.png`, fullPage: true });
ok(await p.locator('.mese tbody tr').count() > 5, 'una riga per dipendente');
const [d] = await Promise.all([p.waitForEvent('download'), p.locator('button', { hasText: 'Scarica PDF' }).click()]); await d.saveAs(`${OUT}/mese.pdf`);
const t = execFileSync('pdftotext', ['-layout', `${OUT}/mese.pdf`, '-']).toString();
ok(/extra NON sono comprese/.test(t) && /marzo 2027/.test(t), 'il PDF dichiara che le extra non sono comprese');
ok(/29 Lunedì dell'Angelo/.test(t) && /Domeniche e festivi lavorati/.test(t), 'domeniche e festivi anche a parte');
ok(await p.locator('.mese thead th.d').count() === 31 && await p.locator('.mese thead th.fest').count() === 1, 'una colonna per giorno, festivo evidenziato');
ok(/PROVVISORIO/.test(t) === !process.argv[3], 'provvisorio solo finché il mese non è finito');
await b.close();
