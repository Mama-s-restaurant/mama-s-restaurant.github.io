// Menu unico del Restaurant: sezioni del bar tra le categorie del menu, vecchio link, asporto, admin.
// Database vero (psql) letto da un finto PostgREST minimo. Uso: node test/flow_menu_unico.mjs dist cartella-screenshot
import { createRequire } from 'module'; import { execFileSync } from 'child_process'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('/opt/node-tools/node_modules/playwright');
const DIST = process.argv[2] || 'dist', OUT = process.argv[3] || '/tmp/s', B = 'http://localhost:54322/';
fs.mkdirSync(OUT, { recursive: true });
const psql = s => execFileSync('psql', ['-h', '/tmp/pg', '-p', '5433', '-U', 'postgres', '-d', 'mamas', '-tAc', s], { maxBuffer: 1e8 }).toString().trim();
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const user = { id: '00000000-0000-0000-0000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'admin@x.it', app_metadata: {}, user_metadata: {} };
const writes = [];
const srv = http.createServer(async (q, r) => {
  const u = new URL(q.url, B), one = (q.headers.accept || '').includes('vnd.pgrst.object');
  const json = (o, c = 200) => { r.writeHead(c, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(o)); };
  let d = ''; for await (const c of q) d += c;
  if (u.pathname === '/config.js') { r.writeHead(200, { 'Content-Type': 'text/javascript' }); return r.end(`window.MAMAS_CONFIG={url:'${B.slice(0, -1)}',key:'x'}`); }
  if (u.pathname === '/auth/v1/token') return json({ access_token: `${b64({ alg: 'HS256' })}.${b64({ sub: user.id, exp: 2e9 })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: 2e9, refresh_token: 'x', user });
  if (u.pathname === '/rest/v1/rpc/takeaway_state') return json({ open: true, wait: 20 });
  if (u.pathname.startsWith('/rest/v1/rpc/')) return json(null);
  if (u.pathname === '/rest/v1/profiles') return json(one ? { user_id: user.id, role: 'admin', display_name: 'Prova' } : [{ user_id: user.id, role: 'admin', display_name: 'Prova' }]);
  if (u.pathname.startsWith('/rest/v1/')) {
    const t = u.pathname.slice(9);
    if (q.method === 'PATCH') { const b = JSON.parse(d); writes.push([t, u.searchParams.get('id'), b]); if ('sort' in b) psql(`update ${t} set sort=${Number(b.sort)} where id=${Number(u.searchParams.get('id').slice(3))}`); return json([]); }
    const rows = JSON.parse(psql(`select coalesce(json_agg(x order by to_jsonb(x)->'sort'),'[]') from public.${t.replace(/\W/g, '')} x`)).filter(x => u.searchParams.get('visible') !== 'eq.true' || x.visible);
    return json(one ? rows[0] : rows);
  }
  const f = path.join(DIST, u.pathname === '/' ? 'index.html' : u.pathname);
  if (!fs.existsSync(f)) return json({}, 404);
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(54322);
const ok = (c, m) => { console.log(c ? 'ok  ' : 'NO  ', m); if (!c) process.exitCode = 1; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const b = await chromium.launch();
async function page(w, h) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })).newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => ok(false, 'PAGEERROR ' + e.message));
  await p.addInitScript(() => localStorage.setItem('mamas_lang', 'it')); return p;
}
const BAR = ['Caffetteria', 'Colazioni', 'Bevande', 'Birre alla spina', 'Birre in bottiglia', 'Aperitivi', 'Analcolici', 'Cocktail', 'Liquori', 'Gelati', 'Snack bar'];
const ALL = ['Antipasti', 'Primi', 'Pizze', 'Secondi', 'Dolci', ...BAR];
const same = (a, x) => JSON.stringify(a.map(s => s.trim())) === JSON.stringify(x);

const g = await page(390, 844);
await g.goto(B + '#/v/rest'); await wait(1200);
ok(same(await g.locator('.chips .chip').allTextContents(), ALL), 'pagina Restaurant: una sola fila con tutte le categorie');
ok(!/menu bar/i.test(await g.locator('body').innerText()), 'niente più "Menu bar" separato');
await g.locator('.chip', { hasText: 'Colazioni' }).click(); await wait(300);
ok(/Dalle 8:00 alle 10:30/.test(await g.locator('body').innerText()), 'categoria Colazioni con la sua nota');
await g.locator('.chip', { hasText: 'Colazioni' }).evaluate(e => { e.scrollIntoView({ inline: 'center' }); window.scrollBy(0, -120); }); await wait(300);
await g.screenshot({ path: `${OUT}/restaurant-colazioni.png` });
await g.goto(B + '#/v/rest/bar'); await wait(700);
ok(same(await g.locator('.sech').allTextContents(), ALL), 'il vecchio indirizzo del menu bar apre il menu unico');
await g.goto(B + '#/v/rest/menu'); await wait(700);
await g.locator('.sticky-chips .chip', { hasText: 'Caffetteria' }).click(); await wait(1500);
await g.screenshot({ path: `${OUT}/menu-caffetteria.png` });
ok(await g.evaluate(() => { const y = [...document.querySelectorAll('.sech')].find(x => x.textContent === 'Caffetteria').getBoundingClientRect().top; return y >= 0 && y < 200; }), 'tocco su Caffetteria: il menu scorre lì');
await g.goto(B + '#/v/river'); await wait(700);
ok(same(await g.locator('.chips .chip').allTextContents(), ['Antipasti', 'Primi', 'Secondi', 'Dolci']), 'River invariato');
await g.goto(B + '#/asporto'); await wait(900);
const ta = await g.locator('body').innerText();
ok(/Margherita/i.test(ta) && !/Cappuccino|Caffetteria|Liquori/i.test(ta), 'asporto: solo i piatti, niente bar');

const a = await page(1366, 900);
await a.goto(B + 'admin.html#menu'); await a.fill('input[name=u]', 'admin@x.it'); await a.fill('input[name=p]', 'x'); await a.click('button.btn'); await wait(1500);
const titles = () => a.locator('.asec-h b').allTextContents();
ok(same(await titles(), ALL), 'admin: elenco unico');
ok(!(await a.locator('.seg button').allTextContents()).includes('Menu bar'), 'admin: tolta la scheda Menu bar');
await a.locator('.asec', { hasText: 'Caffetteria' }).first().locator('button[title=Su]').click(); await wait(900);
ok(same((await titles()).slice(4, 6), ['Caffetteria', 'Dolci']), 'admin: si sposta anche tra piatti e bar');
await a.locator('.asec', { hasText: 'Caffetteria' }).first().locator('button[title=Giù]').click(); await wait(900);
ok(same(await titles(), ALL), 'admin: e torna al suo posto');
await a.locator('.asec-h', { hasText: 'Caffetteria' }).scrollIntoViewIfNeeded(); await a.screenshot({ path: `${OUT}/admin-menu.png` });
await a.locator('.asec-h', { hasText: 'Caffetteria' }).locator('.sbtn').click(); await wait(400);
ok(await a.locator('.ck', { hasText: 'Sezione del bar' }).locator('input').isChecked(), 'admin: "Sezione del bar" spuntato'); await a.screenshot({ path: `${OUT}/admin-sezione.png` });
await b.close(); srv.close();
