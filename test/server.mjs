// Finto Supabase locale per i test: PostgREST vero + auth/storage/functions minimi + sito statico
import http from 'http'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { execFileSync } from 'child_process';
const SECRET = 'test-secret-test-secret-test-secret-123456';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
export const sign = p => { const h = b64({ alg: 'HS256', typ: 'JWT' }), b = b64(p); return `${h}.${b}.${crypto.createHmac('sha256', SECRET).update(`${h}.${b}`).digest('base64url')}`; };
const ANON = sign({ role: 'anon', iss: 'test', exp: 2e9 });
const DIST = process.argv[2] || 'dist';
const psql = sql => execFileSync('psql', ['-h', '/tmp/pg', '-p', '5433', '-U', 'postgres', '-d', 'mamas', '-tAc', sql]).toString().trim();
const users = () => JSON.parse(psql(`select coalesce(json_agg(u),'[]') from auth.users u`));
const body = req => new Promise(r => { let d = ''; req.on('data', c => d += c); req.on('end', () => r(d)); });
const send = (res, code, obj, h = {}) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*', ...h }); res.end(typeof obj === 'string' ? obj : JSON.stringify(obj)); };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.otf': 'font/otf', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
function claims(req) { try { return JSON.parse(Buffer.from((req.headers.authorization || '').split(' ')[1].split('.')[1], 'base64url')); } catch (e) { return {}; } }
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, '');
  if (u.pathname.startsWith('/rest/v1/')) {
    const b = ['GET', 'HEAD'].includes(req.method) ? undefined : await body(req);
    const h = { ...req.headers }; delete h.host; delete h['content-length'];
    const r = await fetch('http://127.0.0.1:3001' + u.pathname.slice(8) + u.search, { method: req.method, headers: h, body: b });
    const t = await r.text();
    const hh = { 'Content-Type': r.headers.get('content-type') || 'application/json' };
    if (r.headers.get('content-range')) hh['Content-Range'] = r.headers.get('content-range');
    return send(res, r.status, t, hh);
  }
  if (u.pathname === '/auth/v1/token') {
    const b = JSON.parse(await body(req) || '{}');
    if (u.searchParams.get('grant_type') === 'refresh_token') { const id = b.refresh_token; const us = users().find(x => x.id === id); if (!us) return send(res, 400, { error: 'invalid_grant' }); return session(res, us); }
    const us = users().find(x => x.email === b.email && x.pw === b.password);
    if (!us) return send(res, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
    return session(res, us);
  }
  if (u.pathname === '/auth/v1/user') { const c = claims(req); const us = users().find(x => x.id === c.sub); return us ? send(res, 200, userObj(us)) : send(res, 401, { msg: 'no' }); }
  // verifica in due passaggi finta: il codice giusto è sempre 123456
  if (u.pathname.startsWith('/auth/v1/factors')) {
    const c = claims(req), [, , , , id, act] = u.pathname.split('/'), b = JSON.parse(await body(req) || '{}');
    if (!id) { const f = crypto.randomUUID(); psql(`insert into auth.mfa_factors values ('${f}','${c.sub}','${b.friendly_name}','totp','unverified')`); return send(res, 200, { id: f, type: 'totp', friendly_name: b.friendly_name, totp: { qr_code: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M0 0h9v9H0z"/></svg>', secret: 'PROVAPROVAPROVA', uri: 'otpauth://x' } }); }
    if (req.method === 'DELETE') { psql(`delete from auth.mfa_factors where id='${id}'`); return send(res, 200, { id }); }
    if (act === 'challenge') return send(res, 200, { id: crypto.randomUUID(), type: 'totp', expires_at: 2e9 });
    if (b.code !== '123456') return send(res, 422, { code: 'mfa_verification_failed', msg: 'Invalid TOTP code entered' });
    psql(`update auth.mfa_factors set status='verified' where id='${id}'`); return session(res, users().find(x => x.id === c.sub), 'aal2');
  }
  if (u.pathname === '/auth/v1/logout') return send(res, 204, '');
  if (u.pathname.startsWith('/functions/v1/admin-users')) {
    const c = claims(req); const b = JSON.parse(await body(req) || '{}');
    if (psql(`select role from profiles where user_id='${c.sub}'`) !== 'admin') return send(res, 403, { error: 'forbidden' });
    if (b.action === 'create') { const id = crypto.randomUUID(); const email = b.login.includes('@') ? b.login : b.login + '@staff.mamasrestaurant.eu';
      psql(`insert into auth.users(id,email,pw) values ('${id}','${email}','${b.password}'); insert into profiles(user_id,display_name,role,email) values ('${id}','${b.name}','${b.role}','${email}')`); return send(res, 200, { ok: true }); }
    if (b.action === 'delete') { psql(`delete from auth.users where id='${b.user_id}'`); return send(res, 200, { ok: true }); }
    if (b.action === 'password') { psql(`update auth.users set pw='${b.password}' where id='${b.user_id}'`); return send(res, 200, { ok: true }); }
  }
  if (u.pathname.startsWith('/functions/v1/translate')) return send(res, 501, { error: 'no_key' });
  if (u.pathname.startsWith('/storage/v1/object/media/')) { const p = u.pathname.split('/storage/v1/object/media/')[1]; fs.mkdirSync(path.dirname('/tmp/media/' + p), { recursive: true }); fs.writeFileSync('/tmp/media/' + p, Buffer.from(await (new Response(req)).arrayBuffer())); return send(res, 200, { Key: 'media/' + p }); }
  if (u.pathname.startsWith('/storage/v1/object/public/media/')) { const p = '/tmp/media/' + u.pathname.split('/media/')[1]; if (fs.existsSync(p)) { res.writeHead(200, { 'Content-Type': 'image/jpeg' }); return res.end(fs.readFileSync(p)); } return send(res, 404, {}); }
  // statico
  let f = path.join(DIST, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
  if (u.pathname === '/config.js') return send(res, 200, `window.MAMAS_CONFIG={url:'http://localhost:54321',key:'${ANON}'}`, { 'Content-Type': 'text/javascript' });
  if (fs.existsSync(f) && fs.statSync(f).isFile()) { res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); return res.end(fs.readFileSync(f)); }
  send(res, 404, { error: 'not found ' + u.pathname });
}).listen(54321, () => console.log('test server on 54321'));
function userObj(us) { return { id: us.id, aud: 'authenticated', role: 'authenticated', email: us.email, factors: JSON.parse(psql(`select coalesce(json_agg(f),'[]') from auth.mfa_factors f where user_id='${us.id}'`)), app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }; }
function session(res, us, aal = 'aal1') { const now = Math.floor(Date.now() / 1000); return send(res, 200, { access_token: sign({ sub: us.id, role: 'authenticated', email: us.email, aal, exp: now + 3600, aud: 'authenticated' }), token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: us.id, user: userObj(us) }); }
