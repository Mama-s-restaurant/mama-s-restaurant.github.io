// Schermata staff (tablet bar / cucina / pizzeria / camerieri): asporto a postazioni, prenotazioni, piatti esauriti
import { html, render, nothing } from 'lit-html';
import { sb } from './lib/api.js';
import { setLang, tr } from './lib/i18n.js';
import { ico, romeParts, addDays, fmtDay, fmtTime, money2, alarm, logoFor } from './lib/util.js';
import { makeKey, parseKey, baseOf, extrasOf, canVary, cartLine, orderItem } from './lib/variants.js';
import { currentProfile, loginView, logout } from './lib/auth.js';
import { turniStore } from './lib/turniStore.js';
import { turniStaff } from './turniStaff.js';

setLang('it');
const $app = document.getElementById('app');
// ogni tablet si ricorda la sua schermata (cucina, pizzeria, bar…)
const TABS = ['bar', 'cucina', 'pizzeria', 'prenotazioni', 'esauriti', 'turni'];
function tabFromHash() {
  let t = location.hash.replace('#', '');
  if (t === 'asporto') t = 'bar';
  if (!TABS.includes(t)) { try { t = localStorage.getItem('mamas_staff_tab'); } catch (e) {} }
  if (!TABS.includes(t)) t = 'bar';
  try { localStorage.setItem('mamas_staff_tab', t); } catch (e) {}
  return t;
}
const st = {
  me: undefined, tab: tabFromHash(),
  orders: [], res: [], venues: [], sections: [], items: [], ingredients: [], settings: null,
  sel: null, mins: null, day: romeParts().date, bvenue: null,
  armed: false, conn: false, modal: null, err: '', loginErr: '', busy: false,
  seenOrders: { kitchen: new Set(), pizza: new Set() }, seenReady: new Set(), seenRes: new Set(), ta: null, bell: null,
  alert: null,                // avviso che suona finché qualcuno tocca lo schermo
  waitEdit: null, vol: 1,
};
const turni = turniStaff({ store: turniStore, draw: () => draw() });
// i dipendenti con accesso personale vedono solo i turni
const onlyShifts = () => st.me?.role === 'dipendente';
try { st.vol = Number(localStorage.getItem('mamas_staff_vol')) || 1; } catch (e) {}
let audio = null, wake = null, chan = null;

const LANGFLAG = { it: 'IT', de: 'DE', nl: 'NL', en: 'EN', fr: 'FR' };
const SERVICE = { lunch: 'Pranzo', dinner: 'Cena' };
const RSTATUS = { pending: 'da confermare', confirmed: 'confermata', arrived: 'arrivati', noshow: 'no-show', cancelled: 'annullata', rejected: 'rifiutata' };

async function q(p) { const { data, error } = await p; if (error) throw error; return data; }
function flash(msg) { st.err = msg; draw(); setTimeout(() => { if (st.err === msg) { st.err = ''; draw(); } }, 4000); }

// ---------------------------------------------------------------- dati
const ITEMCOLS = 'id,section_id,name,price,available,takeaway,sort,visible,ingredients';
async function loadStatic() {
  const [venues, sections, items, settings, ingredients] = await Promise.all([
    q(sb.from('venues').select('id,name,color,fg,booking,features,tables').order('sort')),
    q(sb.from('menu_sections').select('id,venue,kind,name,sort,station').order('sort')),
    q(sb.from('menu_items').select(ITEMCOLS).order('sort')),
    q(sb.from('settings').select('*').eq('id', 1).single()),
    q(sb.from('ingredients').select('*').order('sort').order('id')),
  ]);
  Object.assign(st, { venues, sections, items, settings, ingredients });
  if (!st.bvenue) st.bvenue = venues.find(v => v.booking?.enabled)?.id;
}
async function loadOrders() {
  const today = romeParts().date;
  const rows = await q(sb.from('orders').select('*').gte('day', addDays(today, -1)).order('created_at', { ascending: true }));
  // ieri: solo quelli rimasti aperti
  st.orders = rows.filter(o => o.day === today || ['new', 'accepted', 'ready'].includes(o.status));
  // suoni: cucina e pizzeria per i loro ordini nuovi, il bar quando un ordine è tutto pronto
  let msg = '';
  for (const s of ['kitchen', 'pizza']) {
    const fresh = st.orders.filter(o => ['new', 'accepted'].includes(o.status) && (s === 'pizza' ? o.needs_pizza : o.needs_kitchen) && !st.seenOrders[s].has(o.id));
    fresh.forEach(o => st.seenOrders[s].add(o.id));
    if (fresh.length && st.tab === (s === 'pizza' ? 'pizzeria' : 'cucina')) msg = `Nuovo ordine ${nums(fresh)}`;
  }
  const ready = st.orders.filter(o => o.status === 'ready' && !st.seenReady.has(o.id));
  ready.forEach(o => st.seenReady.add(o.id));
  if (ready.length && st.tab === 'bar') msg = `Pronto da consegnare: ${nums(ready)}`;
  if (st.loadedOnce && msg) notify(msg);
  if (st.sel && !st.orders.find(o => o.id === st.sel)) st.sel = null;
  // orari stimati con la coda (piatti per ordine, forno, cuochi)
  try { const etas = await q(sb.rpc('order_etas')); etas.forEach(x => { const o = st.orders.find(y => y.id === x.id); if (o) o.ready_at = x.eta; }); } catch (e) {}
  await loadTa();
}
const nums = list => list.map(o => '#' + o.num).join(', ');
async function loadTa() { try { st.ta = await q(sb.rpc('takeaway_state')); } catch (e) {} }
async function loadRes() {
  const today = romeParts().date;
  // sempre: oggi + giorni visualizzati + richieste in attesa future (per il badge)
  const [day, pend] = await Promise.all([
    q(sb.from('reservations').select('*').eq('day', st.day).order('time')),
    q(sb.from('reservations').select('*').eq('status', 'pending').gte('day', today).order('day').order('time')),
  ]);
  st.res = day; st.pending = pend;
  const fresh = pend.filter(r => !st.seenRes.has(r.id));
  fresh.forEach(r => st.seenRes.add(r.id));
  // cucina e pizzeria non gestiscono i tavoli: lì suonano solo gli ordini
  if (fresh.length && st.loadedOnce && !STATIONS[st.tab]) notify(fresh.length === 1 ? `Nuova richiesta di tavolo: ${fresh[0].people} persone, ${fmtDay(fresh[0].day, { weekday: 'short', day: 'numeric', month: 'short' })} alle ${fresh[0].time}` : `${fresh.length} nuove richieste di tavolo`);
}
async function loadAll() {
  if (onlyShifts() || st.tab === 'turni') await turni.load();
  if (onlyShifts()) return;
  try {
    await Promise.all([loadOrders(), loadRes()]);
    st.loadedOnce = true;
  } catch (e) { console.error(e); }
  draw();
}
const reloadItems = async () => { st.items = await q(sb.from('menu_items').select(ITEMCOLS).order('sort')); };
const reloadIngredients = async () => { st.ingredients = await q(sb.from('ingredients').select('*').order('sort').order('id')); };
const reloadSettings = async () => { st.settings = await q(sb.from('settings').select('*').eq('id', 1).single()); };

function subscribe() {
  chan?.unsubscribe();
  chan = sb.channel('staff')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => loadOrders().then(draw))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, () => loadRes().then(draw))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, () => Promise.all([reloadSettings(), loadTa()]).then(draw))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, () => reloadItems().then(draw))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ingredients' }, () => reloadIngredients().then(draw))
    .subscribe(status => { st.conn = status === 'SUBSCRIBED'; draw(); });
}

// ---------------------------------------------------------------- suono e schermo
function play(times) {
  if (!audio) return;
  if (audio.state !== 'running') audio.resume().catch(() => {});
  alarm(audio, times, st.vol);
}
// avviso forte, ripetuto ogni 7 secondi finché qualcuno tocca lo schermo (al massimo 5 minuti)
function notify(text) { st.alert = { text, n: 1 }; ring(); draw(); }
setInterval(() => { if (st.alert && st.alert.n < 43) { st.alert.n++; ring(); } }, 7000);
document.addEventListener('pointerdown', () => { if (st.alert) { st.alert = null; setTimeout(draw, 0); } }, true);
function setVol(v) { st.vol = v; try { localStorage.setItem('mamas_staff_vol', String(v)); } catch (e) {} arm(); }
function ring() { if (st.armed) play(3); try { navigator.vibrate?.([300, 150, 300]); } catch (e) {} }
async function arm() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} // iPad: suona anche in modalità silenziosa
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); await audio.resume(); play(1); } catch (e) {}
  try { wake = await navigator.wakeLock?.request('screen'); } catch (e) {}
  st.armed = true; draw();
}
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'visible') {
    loadAll();
    if (st.armed) { try { wake = await navigator.wakeLock?.request('screen'); } catch (e) {} }
  }
});
// promemoria sonoro: in cucina/pizzeria se ci sono ordini in coda da più di 2 minuti
// e nessuno è in preparazione; nelle prenotazioni finché ci sono richieste di oggi
setInterval(() => {
  if (!st.armed) return;
  const s = STATIONS[st.tab];
  if (s) {
    const list = todo(s);
    if (list.length && !list.some(o => sStart(o, s)) && list.some(o => minsSince(o.created_at) >= 2)) play(2);
  } else if (st.tab === 'prenotazioni' && (st.pending || []).some(r => r.day === romeParts().date)) play(2);
}, 60000);
setInterval(() => { if (document.visibilityState === 'visible') loadAll(); }, 30000); // riserva se il tempo reale cade
setInterval(draw, 30000); // aggiorna i minuti trascorsi

// ---------------------------------------------------------------- azioni ordini
async function upd(table, id, patch) {
  st.busy = true; draw();
  try { await q(sb.from(table).update(patch).eq('id', id)); } catch (e) { flash('Non salvato: ' + (e.message || 'errore')); }
  st.busy = false;
  await (table === 'orders' ? loadOrders() : loadRes()); draw();
}
// tasti di cucina e pizzeria: l'ora la mette il server
async function step(o, station, what) {
  st.busy = true; draw();
  try { await q(sb.rpc('station_step', { p_id: o.id, p_station: station, p_step: what })); }
  catch (e) { flash('Non salvato: ' + (e.message || 'errore')); }
  st.busy = false;
  if (what === 'ready') { st.bell = { num: o.num, at: Date.now() }; setTimeout(() => { if (st.bell && Date.now() - st.bell.at >= 5900) { st.bell = null; draw(); } }, 6000); }
  await loadOrders(); draw();
}
async function setTakeaway(open, wait) {
  try { await q(sb.rpc('set_takeaway', { p_open: open, p_wait: wait })); await reloadSettings(); await loadTa(); } catch (e) { flash('Errore: ' + e.message); }
  draw();
}

// attesa mostrata ai clienti: il bar la corregge a passi di 5 minuti (null = calcolo automatico)
let waitTimer = null;
function changeWait(min) {
  st.waitEdit = { min: min === null ? null : Math.max(5, Math.min(180, min)) };
  clearTimeout(waitTimer); waitTimer = setTimeout(saveWait, min === null ? 0 : 700); draw();
}
async function saveWait() {
  const e = st.waitEdit;
  try { await q(sb.rpc('set_wait', { p_min: e.min })); await loadTa(); } catch (err) { flash('Attesa non salvata: ' + (err.message || 'errore')); }
  if (st.waitEdit === e) st.waitEdit = null; // nel frattempo può essere cambiata ancora
  draw();
}

// ---------------------------------------------------------------- viste
const STATIONS = { cucina: 'kitchen', pizzeria: 'pizza' };
const SNAME = { kitchen: 'Cucina', pizza: 'Pizzeria' };
const OPEN = ['new', 'accepted', 'ready'];
const linesOf = (o, s) => o.items.filter(l => (l.st || 'kitchen') === s);
const needs = (o, s) => s === 'pizza' ? o.needs_pizza : o.needs_kitchen;
const sStart = (o, s) => s === 'pizza' ? o.pizza_start : o.kitchen_start;
const sReady = (o, s) => s === 'pizza' ? o.pizza_ready : o.kitchen_ready;
const minsSince = t => Math.max(0, Math.floor((Date.now() - new Date(t)) / 60000));
// ordini da fare per una postazione: arrivati e non ancora pronti lì
const todo = s => st.orders.filter(o => ['new', 'accepted'].includes(o.status) && needs(o, s) && !sReady(o, s));
// varianti di una riga: "SENZA" in rosso, "+" in verde; al bar anche il prezzo delle aggiunte
const lineVars = (l, prices) => !l.minus?.length && !l.plus?.length ? nothing : html`<span class="vars">${(l.minus || []).map(g => html`<span class="vm">SENZA ${g.name.it}</span>`)}${(l.plus || []).map(g => html`<span class="vp">+ ${g.name.it}${prices ? html`<i>${money2(g.price)}</i>` : nothing}</span>`)}</span>`;
const varsId = l => `${(l.minus || []).map(g => g.id)}|${(l.plus || []).map(g => g.id)}`;
const nQty = ls => ls.reduce((a, l) => a + l.qty, 0);

function header() {
  const s = st.settings || {};
  const nK = todo('kitchen').filter(o => !o.kitchen_start).length, nP = todo('pizza').filter(o => !o.pizza_start).length;
  const nB = st.orders.filter(o => o.status === 'ready').length;
  const nPend = (st.pending || []).length;
  const tabs = [['bar', 'Bar', nB], ['cucina', 'Cucina', nK], ['pizzeria', 'Pizzeria', nP], ['prenotazioni', 'Prenotazioni', nPend], ['esauriti', 'Esauriti', 0], ['turni', 'Turni', 0]];
  return html`<div class="shead">
    <img src="img/logo_mamas_iv.png" alt="MAMA'S">
    <div class="tabs">${tabs.map(([k, l, n]) => html`<a href="#${k}" class=${st.tab === k ? 'on' : ''}>${l}${n ? html`<span class="n">${n}</span>` : nothing}</a>`)}</div>
    <div class="right">
      ${st.tab === 'bar' ? html`
        <span class="switch ${s.takeaway_open ? 'on' : ''}" @click=${() => setTakeaway(!s.takeaway_open, null)}><i></i>${s.takeaway_open ? 'Asporto aperto' : 'Asporto in pausa'}</span>` : nothing}
      <span class="conn ${st.conn ? 'ok' : ''}" title=${st.conn ? 'Collegato in tempo reale' : 'Riconnessione…'}></span>
      <button class="sbtn" @click=${() => { st.modal = 'menu'; draw(); }}>${ico('user', 16)} ${st.me?.display_name || ''}</button>
    </div></div>`;
}

// ---- cucina / pizzeria: solo "Inizio" e "Pronto"
function stationView(s) {
  const list = todo(s);
  const done = st.orders.filter(o => needs(o, s) && sReady(o, s) && OPEN.includes(o.status)).sort((a, b) => sReady(b, s).localeCompare(sReady(a, s)));
  const w = st.ta ? (s === 'pizza' ? st.ta.wait_pizza : st.ta.wait_kitchen) : null;
  return html`<div class="station">
    <div class="sthead"><div class="hand">${SNAME[s]}</div>
      <div class="small">${list.length ? html`<b>${list.length}</b> ${list.length === 1 ? 'ordine' : 'ordini'} da fare` : 'Nessun ordine da fare'}${w != null ? html` · un nuovo ordine sarebbe pronto tra <b>~${w} min</b>` : nothing}</div></div>
    ${list.length ? html`<div class="tickets">${list.map(o => ticket(o, s))}</div>`
      : html`<div class="empty"><div class="hand" style="font-size:34px">Tutto fatto</div><div class="mt8">I nuovi ordini compaiono qui con un avviso sonoro.</div></div>`}
    ${done.length ? html`<div class="label mt24" style="color:var(--mute)">Pronti, in attesa del runner o del cliente</div>
      <div class="donelist">${done.map(o => html`<div class="dn"><b>#${o.num}</b><span>${nQty(linesOf(o, s))} pz · pronto alle ${fmtTime(sReady(o, s))}</span>
        <button class="sbtn" ?disabled=${st.busy} @click=${() => step(o, s, 'undo')}>Non ancora pronto</button></div>`)}</div>` : nothing}
  </div>
  ${st.bell ? html`<div class="bell">${ico('bell', 34)}<div><b>Suona il campanello</b><span>Ordine #${st.bell.num} pronto per il runner</span></div></div>` : nothing}`;
}
function ticket(o, s) {
  const started = sStart(o, s);
  const other = s === 'pizza' ? 'kitchen' : 'pizza';
  const otherN = needs(o, other) ? nQty(linesOf(o, other)) : 0;
  const late = !started && minsSince(o.created_at) >= 15;
  return html`<div class="ticket ${started ? 'go' : 'wait'} ${late ? 'late' : ''}">
    <div class="th"><span class="num">#${o.num}</span>
      <span class="tm">${started ? html`in preparazione da <b>${minsSince(started)} min</b>` : html`arrivato alle ${fmtTime(o.created_at)} · <b>${minsSince(o.created_at)} min</b> fa`}</span></div>
    <div class="tl">${linesOf(o, s).map(l => html`<div><span class="q">${l.qty}</span><span class="nv">${l.name?.it || tr(l.name)}${lineVars(l)}</span></div>`)}</div>
    ${o.notes ? html`<div class="notebox">${o.notes}</div>` : nothing}
    ${otherN ? html`<div class="small mt8">+ ${otherN} ${other === 'pizza' ? (otherN === 1 ? 'pizza' : 'pizze') + ' dalla pizzeria' : 'dalla cucina'}</div>` : nothing}
    ${o.source === 'bar' ? html`<div class="small mt8">Ordine al banco${o.name ? ' · ' + o.name : ''}</div>` : nothing}
    <div class="tb">${started
      ? html`<button class="big ready" ?disabled=${st.busy} @click=${() => step(o, s, 'ready')}>${ico('check', 26)} Pronto</button>
             <button class="undo" ?disabled=${st.busy} @click=${() => step(o, s, 'undo')}>annulla Inizio</button>`
      : html`<button class="big start" ?disabled=${st.busy} @click=${() => step(o, s, 'start')}>Inizio</button>`}</div>
  </div>`;
}

// ---- bar: ordini al banco, pronti da consegnare, scontrino
function orderCard(o) {
  const n = o.items.reduce((a, l) => a + l.qty, 0);
  const right = o.status === 'new' ? html`<span class="tag noshow">in coda · ${fmtTime(o.ready_at)}</span>`
    : o.status === 'accepted' ? html`<span class="tag arrived">verso le ${fmtTime(o.ready_at)}</span>`
    : o.status === 'ready' ? html`<span class="tag confirmed">pronto</span>` : html`<span class="tag noshow">${o.status === 'collected' ? 'consegnato' : o.status === 'rejected' ? 'rifiutato' : 'annullato'}</span>`;
  return html`<button class="ocard ${o.status === 'ready' ? 'ready' : ''} ${st.sel === o.id ? 'sel' : ''}" @click=${() => { st.sel = o.id; draw(); }}>
    <span class="num">${o.num}</span><span class="who"><b>${o.name || (o.source === 'bar' ? 'Al banco' : '—')}</b><span>${o.pitch ? html`<span style="color:#000;font-weight:700">Piazzola ${o.pitch}</span> · ` : nothing}${n} art. · ${money2(o.total)} · ${fmtTime(o.created_at)}</span></span>${right}</button>`;
}
function waitCard() {
  const ta = st.ta; if (!ta) return nothing;
  const e = st.waitEdit, manual = e ? e.min !== null : ta.manual, w = e ? e.min ?? ta.wait_auto : ta.wait;
  return html`<div class="waitcard ${manual ? 'man' : ''}">
    <div class="label">Attesa mostrata ai clienti</div>
    <div class="wr"><button aria-label="5 minuti in meno" ?disabled=${w <= 5} @click=${() => changeWait(Math.ceil(w / 5) * 5 - 5)}>−5</button>
      <div class="v"><b>${w}</b> min</div>
      <button aria-label="5 minuti in più" ?disabled=${w >= 180} @click=${() => changeWait(Math.floor(w / 5) * 5 + 5)}>+5</button></div>
    ${manual ? html`<div class="small">Impostata da voi${ta.manual_at && !e ? ' alle ' + fmtTime(ta.manual_at) : ''}, vale solo per oggi. Il calcolo direbbe ${ta.wait_auto} min.</div>
        <button class="sbtn mt8" @click=${() => changeWait(null)}>${ico('refresh', 16)} Torna al calcolo automatico</button>`
      : html`<div class="small">Calcolata da sola su coda e piatti. Con − e + la cambiate voi.</div>`}
  </div>`;
}
function bar() {
  const g = s => st.orders.filter(o => o.status === s);
  const done = st.orders.filter(o => ['collected', 'rejected', 'cancelled'].includes(o.status)).reverse();
  let o = st.orders.find(x => x.id === st.sel);
  if (!o) o = g('ready')[0] || null;
  return html`<div class="split2">
    <div class="col-l">
      ${waitCard()}
      <button class="btn btn-k" style="min-height:58px" @click=${() => { st.modal = { neworder: { cart: {}, sec: null } }; draw(); }}>${ico('plus', 20)} Nuovo ordine al banco</button>
      ${[['ready', 'Pronti da consegnare'], ['accepted', 'In preparazione'], ['new', 'In coda']].map(([k, l]) => html`<div class="grp"><div class="label"><span>${l}</span><span>${g(k).length}</span></div>
        ${g(k).length ? g(k).map(orderCard) : html`<div class="small" style="padding:4px 4px 8px">—</div>`}</div>`)}
      ${done.length ? html`<details class="grp"><summary class="label" style="cursor:pointer">Chiusi oggi (${done.length})</summary><div class="mt8">${done.map(orderCard)}</div></details>` : nothing}
    </div>
    <div class="col-r">${o ? detail(o) : html`<div class="empty"><div class="hand" style="font-size:34px">Nessun ordine aperto</div><div class="mt8">Gli ordini pronti compaiono qui: batti lo scontrino e premi Consegnato.</div></div>`}</div>
  </div>`;
}
function stationRow(o, s) {
  if (!needs(o, s)) return nothing;
  const r = sReady(o, s), b = sStart(o, s);
  return html`<div class="strow ${r ? 'ok' : b ? 'go' : ''}"><b>${SNAME[s]}</b><span>${nQty(linesOf(o, s))} pz</span>
    <span>${r ? `pronto alle ${fmtTime(r)}` : b ? `in preparazione da ${minsSince(b)} min` : `in coda da ${minsSince(o.created_at)} min`}</span></div>`;
}
function detail(o) {
  const open = OPEN.includes(o.status);
  // righe uguali raggruppate, così si ribattono in cassa in un attimo
  const rows = [];
  o.items.forEach(l => { const nm = l.name?.it || tr(l.name); const r = rows.find(x => x.nm === nm && x.price === l.price && varsId(x) === varsId(l)); if (r) r.qty += l.qty; else rows.push({ ...l, nm }); });
  return html`<div class="detail">
    <div class="label" style="color:${o.status === 'ready' ? '#000' : 'var(--mute)'}">${o.status === 'new' ? 'In coda' : o.status === 'accepted' ? `In preparazione · pronto verso le ${fmtTime(o.ready_at)}` : o.status === 'ready' ? 'Pronto: batti lo scontrino e consegna' : 'Ordine chiuso'} · ${o.source === 'bar' ? 'ordine al banco' : 'dal portale'} · arrivato alle ${fmtTime(o.created_at)}</div>
    <div class="hd mt8"><span class="num">${o.num}</span><span class="nm">${o.name || ''}</span>${o.source === 'portal' ? html`<span class="tag arrived">${LANGFLAG[o.lang] || o.lang}</span>` : nothing}
      ${o.pitch ? html`<span class="pz"><small>PIAZZOLA</small>${o.pitch}</span>` : nothing}</div>
    ${o.phone ? html`<div class="mt8"><a class="sbtn" href="tel:${o.phone}">${ico('phone', 16)} ${o.phone}</a></div>` : nothing}
    ${open ? html`<div class="strows mt16">${stationRow(o, 'kitchen')}${stationRow(o, 'pizza')}</div>` : nothing}
    <div class="label mt24" style="color:var(--mute)">Da battere in cassa</div>
    <div class="lines" style="margin-top:8px">${rows.map(l => html`<div class="l"><span class="q">${l.qty}×</span><span class="n">${l.nm}${lineVars(l, true)}</span><span class="small">${l.qty > 1 ? money2(l.price) + ' cad.' : ''}</span><span>${money2(l.qty * l.price)}</span></div>`)}
      <div class="l tot"><span class="n">Totale</span><span>${money2(o.total)}</span></div></div>
    ${o.notes ? html`<div class="notebox"><b>Note:</b> ${o.notes}</div>` : nothing}
    ${open ? html`<div class="actions">
      ${o.status === 'new' ? html`<button class="btn btn-line" style="max-width:220px" ?disabled=${st.busy} @click=${() => { st.modal = { reject: o }; draw(); }}>Annulla ordine</button>` : nothing}
      <button class="btn ${o.status === 'ready' ? 'btn-green' : 'btn-line'}" ?disabled=${st.busy} @click=${() => {
        if (o.status !== 'ready' && !confirm(`L'ordine ${o.num} non risulta ancora pronto. Segnarlo consegnato lo stesso?`)) return;
        upd('orders', o.id, { status: 'collected' }); }}>${ico('euro')} Scontrino fatto · Consegnato</button></div>` : nothing}
    ${o.status === 'rejected' && o.reject_reason ? html`<div class="mt16 small">Motivo: ${o.reject_reason}</div>` : nothing}
  </div>`;
}
function rejectModal(o) {
  const reasons = ['Troppi ordini in questo momento', 'Un piatto è finito', 'Cucina in chiusura'];
  const send = r => { st.modal = null; upd('orders', o.id, { status: 'rejected', reject_reason: r || null }); };
  return html`<div class="modal top" @click=${e => { if (e.target === e.currentTarget) { st.modal = null; draw(); } }}><div class="box wide">
    <div style="font-weight:700;font-size:20px">Annulla l'ordine ${o.num}?</div><div class="small mt8">${o.source === 'portal' ? 'Il cliente vede il motivo sul telefono.' : 'Sparisce dai tablet di cucina e pizzeria.'}</div>
    <div class="opts">${reasons.map(r => html`<button @click=${() => send(r)}>${r}</button>`)}<button @click=${() => send('')}>Senza motivo</button>
    <button class="on" @click=${() => { st.modal = null; draw(); }}>Non annullare</button></div></div></div>`;
}
// nuovo ordine al banco: tocchi i piatti, nome e piazzola facoltativi
function newOrderModal(d) {
  const tv = st.settings?.takeaway_venue || 'rest';
  const secs = st.sections.filter(s => s.venue === tv && s.kind === 'menu').map(s => ({ s, items: st.items.filter(i => i.section_id === s.id && i.price != null) })).filter(x => x.items.length);
  const sec = secs.find(x => x.s.id === d.sec) || secs[0];
  const lines = Object.entries(d.cart).filter(([, n]) => n > 0).map(([key, n]) => cartLine(key, n, st.items, st.ingredients)).filter(Boolean);
  const tot = lines.reduce((a, l) => a + l.q * l.price, 0);
  const add = (key, k) => { const n = Math.min(20, (d.cart[key] || 0) + k); if (n > 0) d.cart[key] = n; else delete d.cart[key]; draw(); };
  const count = id => lines.reduce((a, l) => a + (l.it.id === id ? l.q : 0), 0);
  const close = () => { st.modal = null; draw(); };
  if (d.done) return html`<div class="modal top"><div class="box wide" style="text-align:center">
    <div class="label" style="color:var(--mute)">Ordine inviato a ${d.done.st}</div>
    <div class="lovelo" style="font-size:96px;line-height:1.1;margin-top:10px">${d.done.num}</div>
    <div style="font-size:18px">Di' al cliente il numero <b>${d.done.num}</b>: lo chiamate quando è pronto.</div>
    <div class="actions"><button class="btn btn-k" @click=${close}>Fatto</button></div></div></div>`;
  if (d.vary) return varyPanel(d);
  const send = async e => {
    e.preventDefault();
    if (!lines.length) return;
    const f = Object.fromEntries(new FormData(e.target));
    st.busy = true; draw();
    try {
      const r = await q(sb.rpc('bar_order', { p: { name: f.name || '', pitch: f.pitch || '', notes: f.notes || '', items: lines.map(l => orderItem(l.key, l.q)) } }));
      const sts = [...new Set(lines.map(x => st.sections.find(s => s.id === x.it.section_id)?.station === 'pizza' ? 'pizzeria' : 'cucina'))];
      d.done = { num: r.num, st: sts.join(' e ') };
      st.sel = r.id;
    } catch (err) { flash(/extra_sold_out/.test(err.message) ? 'Un ingrediente aggiunto è finito: toglilo e riprova' : /sold_out/.test(err.message) ? 'Un piatto è esaurito: toglilo e riprova' : 'Non inviato: ' + err.message); }
    st.busy = false; await loadOrders(); draw();
  };
  return html`<div class="modal top" @click=${e => { if (e.target === e.currentTarget) close(); }}><div class="box wide nobox">
    <div style="font-weight:700;font-size:20px">Nuovo ordine al banco</div>
    <div class="small mt8">Batti prima lo scontrino in cassa, poi inseriscilo qui: arriva sui tablet di cucina e pizzeria con il suo numero.</div>
    <div class="turns mt16">${secs.map(x => html`<button type="button" class="sbtn ${x === sec ? 'k' : ''}" @click=${() => { d.sec = x.s.id; draw(); }}>${x.s.name.it}</button>`)}</div>
    <div class="pick">${(sec?.items || []).map(i => html`<button type="button" class="${count(i.id) ? 'on' : ''}" ?disabled=${!i.available} @click=${() => add(i.id, 1)}>
      <span>${i.name.it}</span><small>${i.available ? money2(i.price) : 'esaurito'}</small>${count(i.id) ? html`<b class="cnt">${count(i.id)}</b>` : nothing}</button>`)}</div>
    <form class="mform mt16" @submit=${send}>
      <div class="lines" style="margin-top:0">${lines.length ? lines.map(l => html`<div class="l"><button type="button" class="q" @click=${() => add(l.key, -1)}>−</button><span class="n">${l.q} × ${l.it.name.it}${lineVars(l, true)}</span>
        ${canVary(l.it, st.ingredients) ? html`<button type="button" class="sbtn" @click=${() => { const k = parseKey(l.key); d.vary = { key: l.key, id: l.it.id, minus: k.minus, plus: k.plus }; draw(); }}>Modifica</button>` : nothing}
        <span>${money2(l.q * l.price)}</span><button type="button" class="q" @click=${() => add(l.key, 1)}>+</button></div>`)
        : html`<div class="l"><span class="n small">Tocca i piatti qui sopra</span></div>`}
        ${lines.length ? html`<div class="l tot"><span class="n">Totale</span><span>${money2(tot)}</span></div>` : nothing}</div>
      <div class="two"><label class="field"><span class="label">Nome (facoltativo)</span><input name="name" maxlength="60"></label>
        <label class="field"><span class="label">Piazzola (facoltativa)</span><input name="pitch" maxlength="12"></label></div>
      <label class="field"><span class="label">Note per la cucina</span><input name="notes" maxlength="400"></label>
      <div class="actions" style="margin-top:6px"><button type="button" class="btn btn-line" @click=${close}>Annulla</button>
        <button class="btn btn-k" ?disabled=${st.busy || !lines.length}>Invia${lines.length ? ' · ' + money2(tot) : ''}</button></div>
    </form></div></div>`;
}

// varianti di un pezzo dell'ordine al banco
function varyPanel(d) {
  const v = d.vary, it = st.items.find(i => i.id === v.id);
  const base = baseOf(it, st.ingredients), extras = extrasOf(it, st.ingredients);
  const flip = (a, b, id) => { v[a] = v[a].includes(id) ? v[a].filter(x => x !== id) : [...v[a], id]; v[b] = v[b].filter(x => x !== id); draw(); };
  const line = cartLine(makeKey(v.id, v.minus, v.plus), 1, st.items, st.ingredients);
  const back = () => { d.vary = null; draw(); };
  const save = () => {
    if (d.cart[v.key] > 1) d.cart[v.key]--; else delete d.cart[v.key];
    d.cart[line.key] = Math.min(20, (d.cart[line.key] || 0) + 1);
    back();
  };
  return html`<div class="modal top"><div class="box wide nobox">
    <div style="font-weight:700;font-size:20px">${it.name.it}</div>
    <div class="small mt8">${d.cart[v.key] > 1 ? `Modifichi 1 pezzo su ${d.cart[v.key]}: gli altri restano uguali.` : 'Tocca per togliere o aggiungere.'}</div>
    ${base.length ? html`<div class="label mt16">Togli (il prezzo non cambia)</div>
      <div class="vpk">${base.map(g => html`<button type="button" class=${v.minus.includes(g.id) ? 'off' : ''} @click=${() => flip('minus', 'plus', g.id)}><span>${g.name.it}</span></button>`)}</div>` : nothing}
    ${extras.length ? html`<div class="label mt16">Aggiungi</div>
      <div class="vpk">${extras.map(g => html`<button type="button" class=${v.plus.includes(g.id) ? 'on' : ''} ?disabled=${!g.available || (!v.plus.includes(g.id) && v.plus.length >= 15)} @click=${() => flip('plus', 'minus', g.id)}><span>${g.name.it}</span><small>${g.available ? '+ ' + money2(g.price) : 'finito'}</small></button>`)}</div>` : nothing}
    <div class="actions stick"><button type="button" class="btn btn-line" @click=${back}>Annulla</button><button type="button" class="btn btn-k" @click=${save}>Salva · ${money2(line.price)}</button></div>
  </div></div>`;
}

// ---------------------------------------------------------------- prenotazioni
// turni: orari d'arrivo con lo stesso "g" condividono i coperti (e i tavoli)
function turnGroups(v, rows) {
  const groups = [];
  (v?.booking?.services || []).forEach(sv => sv.slots.forEach(x => { const k = sv.id + (x.g || x.t); let g = groups.find(y => y.k === k); if (!g) groups.push(g = { k, times: [], cap: x.cap }); g.times.push(x.t); }));
  rows.forEach(r => { if (!groups.some(g => g.times.includes(r.time))) groups.push({ k: 'x' + r.time, times: [r.time], cap: 0 }); });
  return groups.sort((a, b) => a.times[0].localeCompare(b.times[0]));
}
const isActive = r => ['pending', 'confirmed', 'arrived'].includes(r.status);
const tablesTxt = r => (r.tables || []).join(' + ');
function prenotazioni() {
  const v = st.venues.find(x => x.id === st.bvenue);
  const bvs = st.venues.filter(x => x.booking?.enabled || x.features?.booking);
  const rows = st.res.filter(r => r.venue === st.bvenue);
  const today = romeParts().date;
  const services = (v?.booking?.services || []);
  const active = r => ['pending', 'confirmed', 'arrived'].includes(r.status);
  const covers = rows.filter(active).reduce((a, r) => a + r.people, 0);
  const otherPend = (st.pending || []).filter(r => !(r.day === st.day && r.venue === st.bvenue));
  const setDay = d => { st.day = d; loadRes().then(draw); };
  const groups = turnGroups(v, rows);
  const times = new Set(groups.flatMap(g => g.times));
  return html`
    <div class="bk-head">
      ${bvs.map(x => html`<button class="sbtn ${x.id === st.bvenue ? 'k' : ''}" @click=${() => { st.bvenue = x.id; draw(); }}>${x.name}</button>`)}
      <span style="flex:1"></span>
      <button class="iconbtn" @click=${() => setDay(addDays(st.day, -1))}>${ico('back')}</button>
      <div class="day">${fmtDay(st.day, { weekday: 'long', day: 'numeric', month: 'long' })}${st.day === today ? ' · oggi' : ''}</div>
      <button class="iconbtn" @click=${() => setDay(addDays(st.day, 1))}>${ico('arrow')}</button>
      ${st.day !== today ? html`<button class="sbtn" @click=${() => setDay(today)}>Oggi</button>` : nothing}
      <input type="date" .value=${st.day} @change=${e => e.target.value && setDay(e.target.value)} style="height:40px;border-radius:12px;border:1.5px solid #000;padding:0 10px;background:transparent">
      <button class="sbtn k" @click=${() => { st.modal = { newres: { venue: st.bvenue, day: st.day, people: 2, time: [...times][0] || '19:00' } }; draw(); }}>${ico('plus', 16)} Nuova</button>
    </div>
    <div class="bk-body">
      ${otherPend.length ? html`<div class="slotgrp" style="border-color:var(--alert)"><div class="sh">Da confermare in altri giorni <span class="tag pending">${otherPend.length}</span></div>
        ${otherPend.map(r => html`<div class="rrow pending" style="margin-top:6px"><div class="pp">${r.people}<small>pers.</small></div>
          <div class="who"><b>${r.name}</b> · Piazzola ${r.pitch}<div>${st.venues.find(x => x.id === r.venue)?.name} · ${fmtDay(r.day, { weekday: 'short', day: 'numeric', month: 'short' })} · ${r.time}${r.notes ? ' · ' + r.notes : ''}</div></div>
          <div class="acts">${resActions(r)}</div></div>`)}</div>` : nothing}
      <div class="bk-view"><div class="small"><b>${covers}</b> coperti prenotati · ${rows.filter(active).length} prenotazioni</div>
        <div class="seg2">${[['lista', 'Elenco'], ['mappa', 'Mappa tavoli']].map(([k, l]) => html`<button class=${(st.bview || 'lista') === k ? 'on' : ''} @click=${() => { st.bview = k; draw(); }}>${l}</button>`)}</div></div>
      ${st.bview === 'mappa' ? tableMap(v, rows, groups) : groups.map(g => {
        const rs = rows.filter(r => g.times.includes(r.time)).sort((x, y) => x.time.localeCompare(y.time));
        const used = rs.filter(active).reduce((a, r) => a + r.people, 0);
        const cap = g.cap;
        return html`<div class="slotgrp"><div class="sh"><span>${g.times.length > 1 ? 'Turno ' : ''}${g.times.join(' / ')}</span><span class="bar"><i style="width:${cap ? Math.min(100, used / cap * 100) : 0}%"></i></span><span>${used}${cap ? ' / ' + cap : ''} coperti</span></div>
          ${rs.length ? rs.map(r => html`<div class="rrow ${r.status}"><div class="pp">${r.people}<small>pers. · ${r.time}</small></div>
            <div class="who"><b>${r.name || '—'}</b> · Piazzola ${r.pitch || '—'} ${r.tables?.length ? html`<span class="tav">Tav. ${tablesTxt(r)}</span>` : nothing} <span class="tag ${r.status}">${RSTATUS[r.status]}</span> ${r.source === 'staff' ? html`<span class="small">(telefono/banco)</span>` : nothing}
              <div>${r.phone ? html`<a href="tel:${r.phone}">${r.phone}</a> · ` : nothing}${LANGFLAG[r.lang] || ''}${r.notes ? ' · ' + r.notes : ''}</div></div>
            <div class="acts">${isActive(r) ? html`<button class="sbtn ${r.tables?.length ? '' : 'k'}" @click=${() => { st.modal = { table: r.id, sel: [...(r.tables || [])] }; draw(); }}>Tavolo</button>` : nothing}${resActions(r)}</div></div>`) : html`<div class="small">Nessuna prenotazione</div>`}</div>`;
      })}
      ${!times.size && st.bview !== 'mappa' ? html`<div class="empty">Nessun turno impostato per questo locale.</div>` : nothing}
    </div>`;
}
// mappa dei tavoli per turno: liberi / occupati, con nome, persone e orario d'arrivo
function tableMap(v, rows, groups) {
  const zones = (v?.tables || []).filter(z => z.tables?.length);
  if (!zones.length) return html`<div class="empty">Nessun tavolo impostato per ${v?.name}. Aggiungili dall'admin, in "Locali e orari".</div>`;
  if (!groups.length) return html`<div class="empty">Nessun turno impostato per questo locale.</div>`;
  // turno scelto: quello toccato, altrimenti il primo che non è ancora finito oggi
  const nowT = romeParts().time;
  let g = groups.find(x => x.k === st.bturn);
  if (!g) g = (st.day === romeParts().date && groups.find(x => x.times.at(-1) >= nowT)) || groups[0];
  const rs = rows.filter(r => isActive(r) && g.times.includes(r.time));
  const at = {};
  rs.forEach(r => (r.tables || []).forEach(t => { (at[t] = at[t] || []).push(r); }));
  const noTable = rs.filter(r => !r.tables?.length);
  const all = zones.flatMap(z => z.tables);
  const busy = all.filter(t => at[t]).length;
  return html`<div class="slotgrp">
    <div class="turns">${groups.map(x => html`<button class="sbtn ${x.k === g.k ? 'k' : ''}" @click=${() => { st.bturn = x.k; draw(); }}>${x.times.join(' / ')}</button>`)}</div>
    <div class="tlegend"><span><i class="free"></i>Liberi ${all.length - busy}</span><span><i class="busy"></i>Occupati ${busy}</span><span><i class="arr"></i>Arrivati</span></div>
    ${zones.map(z => html`<div class="label mt16">${z.zone}</div>
      <div class="tmap">${z.tables.map(t => { const list = at[t] || []; const r = list[0];
        return html`<button class="${r ? 'busy' : 'free'} ${r?.status === 'arrived' ? 'arr' : ''} ${list.length > 1 ? 'clash' : ''}" ?disabled=${!r} @click=${() => { if (r) { st.modal = { table: r.id, sel: [...(r.tables || [])] }; draw(); } }}>
          <b>${t}</b>${r ? html`<span class="tm">${r.time}</span><span class="nm">${r.name || '—'}</span><span class="pp">${r.people} pers.${list.length > 1 ? ' · +' + (list.length - 1) : ''}</span>` : html`<span class="fr">libero</span>`}</button>`; })}</div>`)}
    ${noTable.length ? html`<div class="label mt16">Senza tavolo (${noTable.length})</div>
      ${noTable.map(r => html`<div class="rrow ${r.status}"><div class="pp">${r.people}<small>pers. · ${r.time}</small></div>
        <div class="who"><b>${r.name || '—'}</b> · Piazzola ${r.pitch || '—'} <span class="tag ${r.status}">${RSTATUS[r.status]}</span></div>
        <div class="acts"><button class="sbtn k" @click=${() => { st.modal = { table: r.id, sel: [] }; draw(); }}>Tavolo</button></div></div>`)}` : nothing}
  </div>`;
}
function resActions(r) {
  const b = (label, patch, cls = '') => html`<button class="sbtn ${cls}" ?disabled=${st.busy} @click=${() => upd('reservations', r.id, patch)}>${label}</button>`;
  if (r.status === 'pending') return html`${b('Conferma', { status: 'confirmed' }, 'green')}${b('Rifiuta', { status: 'rejected' })}`;
  if (r.status === 'confirmed') return html`${b('Arrivati', { status: 'arrived' }, 'k')}${b('No-show', { status: 'noshow' })}${b('Annulla', { status: 'cancelled' })}`;
  if (['arrived', 'noshow', 'cancelled', 'rejected'].includes(r.status)) return b('Ripristina', { status: 'confirmed' });
  return nothing;
}
// assegna uno o più tavoli: griglia per zona; i tavoli già dati nello stesso turno sono "occupati" (avviso, non blocco)
function tableModal(d) {
  const r = st.res.find(x => x.id === d.table);
  if (!r) return nothing;
  const v = st.venues.find(x => x.id === r.venue);
  const zones = (v?.tables || []).filter(z => z.tables?.length);
  const rows = st.res.filter(x => x.venue === r.venue);
  const g = turnGroups(v, rows).find(y => y.times.includes(r.time));
  const busy = {};
  rows.filter(x => x.id !== r.id && isActive(x) && g?.times.includes(x.time)).forEach(x => (x.tables || []).forEach(t => { busy[t] = x; }));
  const clash = d.sel.filter(t => busy[t]);
  const toggle = t => { d.sel = d.sel.includes(t) ? d.sel.filter(x => x !== t) : [...d.sel, t]; draw(); };
  const close = () => { st.modal = null; draw(); };
  const save = list => { st.modal = null; upd('reservations', r.id, { tables: list }); };
  return html`<div class="modal top" @click=${e => { if (e.target === e.currentTarget) close(); }}><div class="box wide tbox">
    <div style="font-weight:700;font-size:20px">Tavolo · ${r.name || '—'}</div>
    <div class="small mt8">${r.people} persone · ${r.time} · Piazzola ${r.pitch || '—'}. Tocca uno o più tavoli (i gruppi grandi uniscono i tavoli).</div>
    ${zones.length ? zones.map(z => html`<div class="label mt16">${z.zone}</div>
      <div class="tgrid">${z.tables.map(t => html`<button class="${d.sel.includes(t) ? 'on' : ''} ${busy[t] ? 'busy' : ''}" @click=${() => toggle(t)}>${t}${busy[t] ? html`<small>${busy[t].name || busy[t].time}</small>` : nothing}</button>`)}</div>`)
      : html`<div class="notebox mt16">Nessun tavolo impostato per ${v?.name}. Aggiungili dall'admin, in "Locali e orari".</div>`}
    ${clash.length ? html`<div class="notebox mt16"><b>Attenzione:</b> ${clash.map(t => `tavolo ${t} già dato a ${busy[t].name || '—'} (${busy[t].time})`).join(', ')} in questo turno.</div>` : nothing}
    <div class="actions" style="margin-top:16px">
      ${r.tables?.length ? html`<button class="btn btn-line" ?disabled=${st.busy} @click=${() => save([])}>Togli tavolo</button>` : html`<button class="btn btn-line" @click=${close}>Annulla</button>`}
      <button class="btn btn-k" ?disabled=${st.busy || !d.sel.length} @click=${() => save(d.sel)}>Assegna${d.sel.length ? ' ' + d.sel.join(' + ') : ''}</button></div>
  </div></div>`;
}
function newResModal(d) {
  const v = st.venues.find(x => x.id === d.venue);
  const services = v?.booking?.services || [];
  const svcOf = t => services.find(s => s.slots.some(x => x.t === t))?.id || (t < '16:00' ? 'lunch' : 'dinner');
  const save = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    if (!f.name || !f.time) return;
    st.busy = true; draw();
    try {
      await q(sb.from('reservations').insert({ venue: d.venue, day: f.day, time: f.time, service: svcOf(f.time), people: Number(f.people), name: f.name, pitch: (f.pitch || '').toUpperCase(), phone: f.phone || null, notes: f.notes || null, status: 'confirmed', source: 'staff', lang: 'it' }));
      st.modal = null; st.day = f.day;
    } catch (err) { flash('Non salvato: ' + err.message); }
    st.busy = false; await loadRes(); draw();
  };
  const times = [...new Set(services.flatMap(s => s.slots.map(x => x.t)))];
  return html`<div class="modal top" @click=${e => { if (e.target === e.currentTarget) { st.modal = null; draw(); } }}><div class="box wide">
    <div style="font-weight:700;font-size:20px">Nuova prenotazione · ${v?.name}</div><div class="small mt8">Per chi prenota al telefono o al banco: viene confermata subito.</div>
    <form class="mform mt16" @submit=${save}>
      <div class="two"><label class="field"><span class="label">Giorno</span><input type="date" name="day" .value=${d.day} required></label>
        <label class="field"><span class="label">Ora</span><input name="time" list="times" .value=${d.time} required pattern="[0-2][0-9]:[0-5][0-9]"><datalist id="times">${times.map(t => html`<option value=${t}></option>`)}</datalist></label></div>
      <div class="two"><label class="field"><span class="label">Persone</span><input type="number" name="people" min="1" max="40" .value=${String(d.people)} required></label>
        <label class="field"><span class="label">Piazzola</span><input name="pitch" maxlength="12"></label></div>
      <label class="field"><span class="label">Nome</span><input name="name" required maxlength="60"></label>
      <div class="two"><label class="field"><span class="label">Telefono</span><input name="phone" type="tel"></label>
        <label class="field"><span class="label">Note</span><input name="notes"></label></div>
      <div class="actions" style="margin-top:6px"><button type="button" class="btn btn-line" @click=${() => { st.modal = null; draw(); }}>Annulla</button><button class="btn btn-k" ?disabled=${st.busy}>Salva</button></div>
    </form></div></div>`;
}

// ---------------------------------------------------------------- esauriti
function esauriti() {
  const groups = st.sections.filter(s => s.kind !== 'aisle').map(s => ({ s, v: st.venues.find(v => v.id === s.venue), items: st.items.filter(i => i.section_id === s.id && i.visible) })).filter(g => g.items.length);
  const toggle = async (i) => {
    i.available = !i.available; draw();
    try { await q(sb.rpc('set_item_available', { p_id: i.id, p_available: i.available })); } catch (e) { i.available = !i.available; flash('Errore: ' + e.message); draw(); }
  };
  const toggleIng = async g => {
    g.available = !g.available; draw();
    try { await q(sb.rpc('set_ingredient_available', { p_id: g.id, p_available: g.available })); } catch (e) { g.available = !g.available; flash('Errore: ' + e.message); draw(); }
  };
  const extras = st.ingredients.filter(g => g.add_to?.length);
  return html`<div class="small" style="padding:14px 18px 0">Tocca un piatto per segnarlo esaurito: sparisce dall'asporto e nel menu compare "Esaurito". Ricordati di rimetterlo disponibile. In fondo trovi gli ingredienti: se uno è finito, non si può più aggiungere ai piatti.</div>
    <div class="avail">${groups.map(({ s, v, items }) => html`<div class="sec"><div class="label" style="display:flex;align-items:center;gap:8px"><span class="dot" style="background:${v?.color}"></span>${v?.name} · ${s.name.it}</div>
      ${items.map(i => html`<div class="row ${i.available ? '' : 'off'}"><b>${i.name.it}</b>
        <span class="switch ${i.available ? 'on' : ''}" @click=${() => toggle(i)}><i></i>${i.available ? 'Disponibile' : 'Esaurito'}</span></div>`)}</div>`)}
      ${extras.length ? html`<div class="sec long"><div class="label">Ingredienti da aggiungere (asporto)</div>
        ${extras.map(g => html`<div class="row ${g.available ? '' : 'off'}"><b>${g.name.it}</b>
          <span class="switch ${g.available ? 'on' : ''}" @click=${() => toggleIng(g)}><i></i>${g.available ? 'Disponibile' : 'Finito'}</span></div>`)}</div>` : nothing}</div>`;
}

// ---------------------------------------------------------------- shell
function menuModal() {
  return html`<div class="modal" @click=${e => { if (e.target === e.currentTarget) { st.modal = null; draw(); } }}><div class="box">
    <div style="font-weight:700;font-size:18px">${st.me?.display_name || st.me?.email}</div>
    <div class="opts">
      ${st.me?.role === 'admin' ? html`<button @click=${() => { location.href = 'admin.html'; }}>Pagina admin ${ico('gear')}</button>` : nothing}
      ${onlyShifts() ? nothing : html`<div class="vols"><div><b>Volume dell'avviso</b><div class="small">Tocca per provarlo. Alza al massimo anche il volume del tablet.</div></div>
        <div>${[[0.3, 'Normale'], [0.6, 'Forte'], [1, 'Massimo']].map(([v, l]) => html`<button class=${st.vol === v ? 'on' : ''} @click=${() => setVol(v)}>${l}</button>`)}</div></div>`}
      <button @click=${() => { location.reload(); }}>Ricarica ${ico('refresh')}</button>
      <button @click=${logout}>Esci ${ico('logout')}</button>
    </div></div></div>`;
}
function draw() {
  if (st.me === undefined) { render(html`<div class="skeleton">Un attimo…</div>`, $app); return; }
  if (!st.me || !st.me.role) {
    render(html`${loginView(st, draw, start, 'Staff')}${st.me && !st.me.role ? html`<div class="center small">Questo utente non ha i permessi dello staff. <a href="#" @click=${logout}>Esci</a></div>` : nothing}`, $app);
    return;
  }
  if (onlyShifts()) {
    render(html`<div class="shead"><img src="img/logo_mamas_iv.png" alt="MAMA'S"><b style="flex:1">Turni</b><button class="sbtn" @click=${() => { st.modal = 'menu'; draw(); }}>${ico('user', 16)} ${st.me.display_name || ''}</button></div>
      ${turni.view()}${st.modal === 'menu' ? menuModal() : nothing}`, $app);
    return;
  }
  const body = st.tab === 'turni' ? turni.view() : st.tab === 'prenotazioni' ? prenotazioni() : st.tab === 'esauriti' ? esauriti() : STATIONS[st.tab] ? stationView(STATIONS[st.tab]) : bar();
  render(html`${header()}${body}
    ${!st.armed && st.tab !== 'turni' ? html`<div class="overlay" @click=${arm}><div class="box"><div class="hand">Pronti?</div>
      <div class="mt16" style="font-size:18px">Tocca lo schermo per attivare l'avviso sonoro e tenere acceso il tablet.</div>
      <button class="btn mt24" style="background:var(--rest);color:#000">${ico('bell')} Attiva</button></div></div>` : nothing}
    ${st.modal === 'menu' ? menuModal() : st.modal?.reject ? rejectModal(st.modal.reject) : st.modal?.neworder ? newOrderModal(st.modal.neworder) : st.modal?.newres ? newResModal(st.modal.newres) : st.modal?.table ? tableModal(st.modal) : nothing}
    ${st.alert ? html`<div class="alarmbar" role="alert">${ico('bell', 40)}<div><b>${st.alert.text}</b><span>Tocca lo schermo per fermare il suono</span></div></div>` : nothing}
    ${st.err ? html`<div class="toast">${st.err}</div>` : nothing}`, $app);
}
window.addEventListener('hashchange', () => { st.tab = tabFromHash(); st.modal = null; draw(); if (st.me?.role) loadAll(); });

async function start() {
  st.me = await currentProfile();
  if (!st.me?.role) { draw(); return; }
  if (onlyShifts()) { draw(); await loadAll(); return; }
  await loadStatic();
  await loadAll();
  subscribe();
}
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { st.me = null; draw(); } });
draw();
start().catch(e => { console.error(e); st.me = null; draw(); });
