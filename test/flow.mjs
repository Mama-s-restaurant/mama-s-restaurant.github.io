import puppeteer from 'puppeteer-core';
const B = 'http://localhost:54321/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const log = (...a) => console.log('•', ...a);
const wait = ms => new Promise(r => setTimeout(r, ms));
async function page(w, h, lang) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h });
  p.on('pageerror', e => console.log('PAGEERROR', e.message));
  p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  if (lang) await p.evaluateOnNewDocument(l => localStorage.setItem('mamas_lang', l), lang);
  return p;
}
const clickText = async (p, sel, txt) => { const ok = await p.evaluate((s, t) => { const e = [...document.querySelectorAll(s)].find(x => x.textContent.includes(t)); if (e) e.click(); return !!e; }, sel, txt); if (!ok) throw new Error('not found: ' + sel + ' ' + txt); await wait(400); };

// ---- ospite tedesco ordina
const g = await page(390, 844, 'de');
await g.goto(B + '#/asporto', { waitUntil: 'networkidle0' }); await wait(500);
const adds = await g.$$('.addbtn'); await adds[2].click(); await wait(200); await adds[3].click(); await wait(200);
await g.click('.stepper .p'); await wait(200);
log('cart', await g.$eval('.cartbar .tot', e => e.textContent));
await g.click('.cartbar a'); await wait(600);
await g.click('button[type=submit]'); await wait(300);
log('validation:', await g.$eval('.errmsg', e => e.textContent));
await g.type('input[autocomplete=name]', 'Lukas Weber'); await g.type('input[name=pitch]', 'b207'); await g.type('input[name=phone]', '0151 23456789');
await g.type('textarea', 'Ohne Zwiebeln bitte');
await g.click('.check input'); await g.click('button[type=submit]'); await wait(1500);
log('guest url', g.url()); await g.screenshot({ path: '/tmp/s/f-order-new.png', fullPage: true });

// ---- staff tablet
const s = await page(1280, 800);
await s.goto(B + 'staff.html', { waitUntil: 'networkidle0' }); await wait(500);
await s.type('input[name=u]', 'cucina'); await s.type('input[name=p]', 'password1'); await s.click('button.btn'); await wait(1500);
await s.click('.overlay'); await wait(500);
await s.screenshot({ path: '/tmp/s/f-staff-new.png' });
log('staff new count', await s.$$eval('.ocard.new', x => x.length));
await clickText(s, '.mins button', '15'); await clickText(s, '.actions .btn', 'Accetta'); await wait(800);
await s.screenshot({ path: '/tmp/s/f-staff-acc.png' });
// ospite aggiorna (polling 7s)
await wait(7500); await g.screenshot({ path: '/tmp/s/f-order-acc.png', fullPage: true });
log('guest status text', await g.$eval('.ohero .hand', e => e.textContent));
await clickText(s, '.actions .btn', 'Pronto'); await wait(500);
// pausa asporto
await s.click('.switch'); await wait(800);
log('paused?', await s.$eval('.switch', e => e.textContent));
await g.goto(B + '#/asporto', { waitUntil: 'networkidle0' }); await wait(600);
log('guest waitbox', await g.$eval('.waitbox b', e => e.textContent));
await s.click('.switch'); await wait(500);
// esauriti
await s.goto(B + 'staff.html#esauriti', { waitUntil: 'networkidle0' }); await wait(800); await s.click('.overlay').catch(() => {});
await clickText(s, '.avail .row', 'Diavola'); 
await s.evaluate(() => [...document.querySelectorAll('.avail .row')].find(r => r.textContent.includes('Diavola')).querySelector('.switch').click()); await wait(800);
await g.reload({ waitUntil: 'networkidle0' }); await wait(600);
log('sold out tags on guest', await g.$$eval('.soldtag', x => x.map(e => e.closest('.item').querySelector('.tx div').textContent)));

// ---- prenotazione ospite (domani, Restaurant)
const h = await page(390, 844, 'nl');
await h.goto(B + '#/prenota?v=rest', { waitUntil: 'networkidle0' }); await wait(800);
const days = await h.$$('.days button:not([disabled])'); await days[1].click(); await wait(800);
await clickText(h, '.seg button', 'Diner'); 
await h.click('.slots button:not([disabled])'); await wait(200);
for (let i = 0; i < 6; i++) await h.click('.stepper .p');
await h.type('input[autocomplete=name]', 'Jan de Vries'); await h.type('input[name=pitch]', 'C47'); await h.type('input[name=phone]', '0612345678'); await h.click('.check input');
await h.screenshot({ path: '/tmp/s/f-book-form.png', fullPage: true });
await h.click('button[type=submit]'); await wait(1500);
log('booking url', h.url()); await h.screenshot({ path: '/tmp/s/f-book-pending.png', fullPage: true });
// staff conferma
await s.goto(B + 'staff.html#prenotazioni', { waitUntil: 'networkidle0' }); await wait(1000); await s.click('.overlay').catch(() => {});
log('pending badge', await s.$eval('.tabs a .n', e => e.textContent).catch(() => 'none'));
await s.screenshot({ path: '/tmp/s/f-staff-res.png' });
await clickText(s, '.sbtn', 'Conferma'); await wait(800);
await h.reload({ waitUntil: 'networkidle0' }); await wait(800);
await h.screenshot({ path: '/tmp/s/f-book-ok.png', fullPage: true });
log('booking title', await h.$eval('.confirmscreen .hand', e => e.textContent));

// ---- admin
const a = await page(1280, 860);
await a.goto(B + 'admin.html', { waitUntil: 'networkidle0' }); await wait(400);
await a.type('input[name=u]', 'giulia@test.it'); await a.type('input[name=p]', 'password1'); await a.click('button.btn'); await wait(1500);
await a.screenshot({ path: '/tmp/s/f-admin-menu.png' });
await a.evaluate(() => [...document.querySelectorAll('.arow .tx')].find(x => x.textContent.includes('Margherita')).click()); await wait(500);
await a.screenshot({ path: '/tmp/s/f-admin-item.png' });
await a.evaluate(() => { const i = document.querySelector('.aform input[inputmode=decimal]'); i.value = '8.50'; i.dispatchEvent(new Event('input')); });
await clickText(a, '.aform .btn', 'Salva'); await wait(1500);
log('admin toast', await a.$eval('.toast', e => e.textContent).catch(() => 'none'));
for (const t of ['locali', 'prenotazioni', 'impostazioni', 'utenti', 'statistiche', 'eventi']) { await a.goto(B + 'admin.html#' + t); await wait(1200); await a.screenshot({ path: `/tmp/s/f-admin-${t}.png` }); }
// staff non può entrare in admin
log('done');
await b.close();
