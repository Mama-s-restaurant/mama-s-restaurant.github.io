// Schermata staff (tablet cucina / camerieri): asporto, prenotazioni, piatti esauriti
import { html, render, nothing } from 'lit-html';
import { sb } from './lib/api.js';
import { setLang, tr } from './lib/i18n.js';
import { ico, romeParts, addDays, fmtDay, fmtTime, money2, beep, logoFor } from './lib/util.js';
import { currentProfile, loginView, logout } from './lib/auth.js';

setLang('it');
const $app = document.getElementById('app');
const st = {
  me: undefined, tab: (location.hash.replace('#', '') || 'asporto'),
  orders: [], res: [], venues: [], sections: [], items: [], settings: null,
  sel: null, mins: null, day: romeParts().date, bvenue: null,
  armed: false, conn: false, modal: null, err: '', loginErr: '', busy: false,
  seenOrders: new Set(), seenRes: new Set(),
};
let audio = null, wake = null, chan = null;

const LANGFLAG = { it: 'IT', de: 'DE', nl: 'NL', en: 'EN', fr: 'FR' };
const SERVICE = { lunch: 'Pranzo', dinner: 'Cena' };
const RSTATUS = { pending: 'da confermare', confirmed: 'confermata', arrived: 'arrivati', noshow: 'no-show', cancelled: 'annullata', rejected: 'rifiutata' };

async function q(p) { const { data, error } = await p; if (error) throw error; return data; }
function flash(msg) { st.err = msg; draw(); setTimeout(() => { if (st.err === msg) { st.err = ''; draw(); } }, 4000); }

// ---------------------------------------------------------------- dati
async function loadStatic() {
  const [venues, sections, items, settings] = await Promise.all([
    q(sb.from('venues').select('id,name,color,fg,booking,features,tables').order('sort')),
    q(sb.from('menu_sections').select('id,venue,kind,name,sort').order('sort')),
    q(sb.from('menu_items').select('id,section_id,name,available,takeaway,sort,visible').order('sort')),
    q(sb.from('settings').select('*').eq('id', 1).single()),
  ]);
  Object.assign(st, { venues, sections, items, settings });
  if (!st.bvenue) st.bvenue = venues.find(v => v.booking?.enabled)?.id;
}
async function loadOrders() {
  const today = romeParts().date;
  const rows = await q(sb.from('orders').select('*').gte('day', addDays(today, -1)).order('created_at', { ascending: true }));
  // ieri: solo quelli rimasti aperti
  st.orders = rows.filter(o => o.day === today || ['new', 'accepted', 'ready'].includes(o.status));
  const fresh = st.orders.filter(o => o.status === 'new' && !st.seenOrders.has(o.id));
  fresh.forEach(o => st.seenOrders.add(o.id));
  if (fresh.length && st.loadedOnce) ring();
  if (!st.sel || !st.orders.find(o => o.id === st.sel)) st.sel = (st.orders.find(o => o.status === 'new') || st.orders.find(o => o.status === 'accepted'))?.id || null;
}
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
  if (fresh.length && st.loadedOnce) ring();
}
async function loadAll() {
  try {
    await Promise.all([loadOrders(), loadRes()]);
    st.loadedOnce = true;
  } catch (e) { console.error(e); }
  draw();
}
const reloadItems = async () => { st.items = await q(sb.from('menu_items').select('id,section_id,name,available,takeaway,sort,visible').order('sort')); };
const reloadSettings = async () => { st.settings = await q(sb.from('settings').select('*').eq('id', 1).single()); };

function subscribe() {
  chan?.unsubscribe();
  chan = sb.channel('staff')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => loadOrders().then(draw))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, () => loadRes().then(draw))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, () => reloadSettings().then(draw))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, () => reloadItems().then(draw))
    .subscribe(status => { st.conn = status === 'SUBSCRIBED'; draw(); });
}

// ---------------------------------------------------------------- suono e schermo
function ring() { if (st.armed) beep(audio, 3); try { navigator.vibrate?.([300, 150, 300]); } catch (e) {} }
async function arm() {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); await audio.resume(); beep(audio, 1); } catch (e) {}
  try { wake = await navigator.wakeLock?.request('screen'); } catch (e) {}
  st.armed = true; draw();
}
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'visible') {
    loadAll();
    if (st.armed) { try { wake = await navigator.wakeLock?.request('screen'); } catch (e) {} }
  }
});
// promemoria sonoro finché ci sono ordini o richieste da guardare
setInterval(() => {
  const waiting = st.orders.some(o => o.status === 'new') || (st.pending || []).some(r => r.day === romeParts().date);
  if (waiting && st.armed) beep(audio, 2);
}, 20000);
setInterval(() => { if (document.visibilityState === 'visible') loadAll(); }, 30000); // riserva se il tempo reale cade
setInterval(draw, 30000); // aggiorna i "tra X min"

// ---------------------------------------------------------------- azioni ordini
async function upd(table, id, patch) {
  st.busy = true; draw();
  try { await q(sb.from(table).update(patch).eq('id', id)); } catch (e) { flash('Non salvato: ' + (e.message || 'errore')); }
  st.busy = false;
  await (table === 'orders' ? loadOrders() : loadRes()); draw();
}
const accept = (o, m) => upd('orders', o.id, { status: 'accepted', wait_min: m, ready_at: new Date(Date.now() + m * 60000).toISOString() });
const later = (o, m) => upd('orders', o.id, { ready_at: new Date(new Date(o.ready_at || Date.now()).getTime() + m * 60000).toISOString(), wait_min: (o.wait_min || 0) + m });
async function setTakeaway(open, wait) {
  try { await q(sb.rpc('set_takeaway', { p_open: open, p_wait: wait })); await reloadSettings(); } catch (e) { flash('Errore: ' + e.message); }
  draw();
}

// ---------------------------------------------------------------- viste
function header() {
  const nNew = st.orders.filter(o => o.status === 'new').length;
  const nPend = (st.pending || []).length;
  const s = st.settings || {};
  const tabs = [['asporto', 'Asporto', nNew], ['prenotazioni', 'Prenotazioni', nPend], ['esauriti', 'Esauriti', 0]];
  return html`<div class="shead">
    <img src="img/logo_mamas_iv.png" alt="MAMA'S">
    <div class="tabs">${tabs.map(([k, l, n]) => html`<a href="#${k}" class=${st.tab === k ? 'on' : ''}>${l}${n ? html`<span class="n">${n}</span>` : nothing}</a>`)}</div>
    <div class="right">
      ${st.tab === 'asporto' ? html`
        <span class="label" style="color:var(--soft);font-size:10px">Attesa clienti</span>
        <div class="waitctl"><button @click=${() => setTakeaway(null, (s.takeaway_wait || 25) - 5)}>−</button><span>${s.takeaway_wait} min</span><button @click=${() => setTakeaway(null, (s.takeaway_wait || 25) + 5)}>+</button></div>
        <span class="switch ${s.takeaway_open ? 'on' : ''}" @click=${() => setTakeaway(!s.takeaway_open, null)}><i></i>${s.takeaway_open ? 'Asporto aperto' : 'Asporto in pausa'}</span>` : nothing}
      <span class="conn ${st.conn ? 'ok' : ''}" title=${st.conn ? 'Collegato in tempo reale' : 'Riconnessione…'}></span>
      <button class="sbtn" @click=${() => { st.modal = 'menu'; draw(); }}>${ico('user', 16)} ${st.me?.display_name || ''}</button>
    </div></div>`;
}
function orderCard(o) {
  const n = o.items.reduce((a, l) => a + l.qty, 0);
  const right = o.status === 'new' ? html`<span class="tag pending">nuovo</span>`
    : o.status === 'accepted' ? html`<span class="tag arrived">pronto ${fmtTime(o.ready_at)}</span>`
    : o.status === 'ready' ? html`<span class="tag confirmed">pronto</span>` : html`<span class="tag noshow">${o.status === 'collected' ? 'ritirato' : o.status === 'rejected' ? 'rifiutato' : 'annullato'}</span>`;
  return html`<button class="ocard ${o.status} ${st.sel === o.id ? 'sel' : ''}" @click=${() => { st.sel = o.id; st.mins = null; draw(); }}>
    <span class="num">${o.num}</span><span class="who"><b>${o.name}</b><span><b style="color:#000">Piazzola ${o.pitch}</b> · ${n} art. · ${money2(o.total)} · ${fmtTime(o.created_at)}</span></span>${right}</button>`;
}
function asporto() {
  const g = s => st.orders.filter(o => o.status === s);
  const done = st.orders.filter(o => ['collected', 'rejected', 'cancelled'].includes(o.status)).reverse();
  const o = st.orders.find(x => x.id === st.sel);
  return html`<div class="split2">
    <div class="col-l">
      ${[['new', 'Nuovi'], ['accepted', 'In preparazione'], ['ready', 'Pronti da ritirare']].map(([k, l]) => html`<div class="grp"><div class="label"><span>${l}</span><span>${g(k).length}</span></div>
        ${g(k).length ? (k === 'accepted' ? g(k).sort((a, b) => (a.ready_at || '').localeCompare(b.ready_at || '')) : g(k)).map(orderCard) : html`<div class="small" style="padding:4px 4px 8px">—</div>`}</div>`)}
      ${done.length ? html`<details class="grp"><summary class="label" style="cursor:pointer">Chiusi oggi (${done.length})</summary><div class="mt8">${done.map(orderCard)}</div></details>` : nothing}
    </div>
    <div class="col-r">${o ? detail(o) : html`<div class="empty"><div class="hand" style="font-size:34px">Nessun ordine aperto</div><div class="mt8">I nuovi ordini compaiono qui con un avviso sonoro.</div></div>`}</div>
  </div>`;
}
function detail(o) {
  const def = st.mins ?? (st.settings?.takeaway_wait || 20);
  const opts = [10, 15, 20, 30, 45, 60];
  const left = o.ready_at ? Math.round((new Date(o.ready_at) - Date.now()) / 60000) : null;
  return html`<div class="detail">
    <div class="label" style="color:${o.status === 'new' ? 'var(--alert)' : 'var(--mute)'}">${o.status === 'new' ? 'Nuovo ordine' : o.status === 'accepted' ? 'In preparazione' : o.status === 'ready' ? 'Pronto, in attesa del cliente' : 'Ordine chiuso'} · arrivato alle ${fmtTime(o.created_at)}</div>
    <div class="hd mt8"><span class="num">${o.num}</span><span class="nm">${o.name}</span><span class="tag arrived">${LANGFLAG[o.lang] || o.lang}</span>
      <span class="pz"><small>PIAZZOLA</small>${o.pitch}</span></div>
    ${o.phone ? html`<div class="mt8"><a class="sbtn" href="tel:${o.phone}">${ico('phone', 16)} ${o.phone}</a></div>` : nothing}
    <div class="lines">${o.items.map(l => html`<div class="l"><span class="q">${l.qty}×</span><span class="n">${l.name?.it || tr(l.name)}</span><span>${money2(l.qty * l.price)}</span></div>`)}
      <div class="l" style="font-weight:700"><span class="n">Totale da incassare</span><span>${money2(o.total)}</span></div></div>
    ${o.notes ? html`<div class="notebox"><b>Note:</b> ${o.notes}</div>` : nothing}
    ${o.status === 'new' ? html`
      <div class="label mt24" style="color:var(--mute)">Pronto tra quanti minuti?</div>
      <div class="mins">${opts.map(m => html`<button class=${m === def ? 'on' : ''} @click=${() => { st.mins = m; draw(); }}><b>${m}</b><span>MIN</span></button>`)}</div>
      <div class="actions"><button class="btn btn-line" style="max-width:220px" ?disabled=${st.busy} @click=${() => { st.modal = { reject: o }; draw(); }}>Rifiuta</button>
        <button class="btn btn-green" ?disabled=${st.busy} @click=${() => accept(o, def)}>Accetta · pronto alle ${fmtTime(Date.now() + def * 60000)}</button></div>` : nothing}
    ${o.status === 'accepted' ? html`
      <div class="mt24" style="font-size:18px">Pronto alle <b>${fmtTime(o.ready_at)}</b> · ${left >= 0 ? `tra ${left} min` : html`<b style="color:var(--alert)">in ritardo di ${-left} min</b>`}</div>
      <div class="actions"><button class="btn btn-line" style="max-width:180px" ?disabled=${st.busy} @click=${() => later(o, 5)}>+5 min</button>
        <button class="btn btn-line" style="max-width:180px" ?disabled=${st.busy} @click=${() => later(o, 10)}>+10 min</button>
        <button class="btn btn-green" ?disabled=${st.busy} @click=${() => upd('orders', o.id, { status: 'ready' })}>${ico('check')} Pronto</button></div>` : nothing}
    ${o.status === 'ready' ? html`<div class="actions"><button class="btn btn-k" ?disabled=${st.busy} @click=${() => upd('orders', o.id, { status: 'collected' })}>${ico('euro')} Ritirato e pagato</button></div>` : nothing}
    ${o.status === 'rejected' && o.reject_reason ? html`<div class="mt16 small">Motivo: ${o.reject_reason}</div>` : nothing}
  </div>`;
}
function rejectModal(o) {
  const reasons = ['Troppi ordini in questo momento', 'Un piatto è finito', 'Cucina in chiusura'];
  const send = r => { st.modal = null; upd('orders', o.id, { status: 'rejected', reject_reason: r || null }); };
  return html`<div class="modal top" @click=${e => { if (e.target === e.currentTarget) { st.modal = null; draw(); } }}><div class="box wide">
    <div style="font-weight:700;font-size:20px">Rifiuta l'ordine ${o.num}?</div><div class="small mt8">Il cliente vede il motivo sul telefono.</div>
    <div class="opts">${reasons.map(r => html`<button @click=${() => send(r)}>${r}</button>`)}<button @click=${() => send('')}>Senza motivo</button>
    <button class="on" @click=${() => { st.modal = null; draw(); }}>Non rifiutare</button></div></div></div>`;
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
  return html`<div class="small" style="padding:14px 18px 0">Tocca un piatto per segnarlo esaurito: sparisce dall'asporto e nel menu compare "Esaurito". Ricordati di rimetterlo disponibile.</div>
    <div class="avail">${groups.map(({ s, v, items }) => html`<div class="sec"><div class="label" style="display:flex;align-items:center;gap:8px"><span class="dot" style="background:${v?.color}"></span>${v?.name} · ${s.name.it}</div>
      ${items.map(i => html`<div class="row ${i.available ? '' : 'off'}"><b>${i.name.it}</b>
        <span class="switch ${i.available ? 'on' : ''}" @click=${() => toggle(i)}><i></i>${i.available ? 'Disponibile' : 'Esaurito'}</span></div>`)}</div>`)}</div>`;
}

// ---------------------------------------------------------------- shell
function menuModal() {
  return html`<div class="modal" @click=${e => { if (e.target === e.currentTarget) { st.modal = null; draw(); } }}><div class="box">
    <div style="font-weight:700;font-size:18px">${st.me?.display_name || st.me?.email}</div>
    <div class="opts">
      ${st.me?.role === 'admin' ? html`<button @click=${() => { location.href = 'admin.html'; }}>Pagina admin ${ico('gear')}</button>` : nothing}
      <button @click=${() => { st.modal = null; arm(); }}>Prova il suono ${ico('bell')}</button>
      <button @click=${() => { location.reload(); }}>Ricarica ${ico('refresh')}</button>
      <button @click=${logout}>Esci ${ico('logout')}</button>
    </div></div></div>`;
}
function draw() {
  if (st.me === undefined) { render(html`<div class="skeleton">Un attimo…</div>`, $app); return; }
  if (!st.me || !st.me.role) {
    render(html`${loginView(st, draw, start, 'Staff · asporto e prenotazioni')}${st.me && !st.me.role ? html`<div class="center small">Questo utente non ha i permessi dello staff. <a href="#" @click=${logout}>Esci</a></div>` : nothing}`, $app);
    return;
  }
  const body = st.tab === 'prenotazioni' ? prenotazioni() : st.tab === 'esauriti' ? esauriti() : asporto();
  render(html`${header()}${body}
    ${!st.armed ? html`<div class="overlay" @click=${arm}><div class="box"><div class="hand">Pronti?</div>
      <div class="mt16" style="font-size:18px">Tocca lo schermo per attivare l'avviso sonoro e tenere acceso il tablet.</div>
      <button class="btn mt24" style="background:var(--rest);color:#000">${ico('bell')} Attiva</button></div></div>` : nothing}
    ${st.modal === 'menu' ? menuModal() : st.modal?.reject ? rejectModal(st.modal.reject) : st.modal?.newres ? newResModal(st.modal.newres) : st.modal?.table ? tableModal(st.modal) : nothing}
    ${st.err ? html`<div class="toast">${st.err}</div>` : nothing}`, $app);
}
window.addEventListener('hashchange', () => { st.tab = location.hash.replace('#', '') || 'asporto'; draw(); if (st.me?.role) loadAll(); });

async function start() {
  st.me = await currentProfile();
  if (!st.me?.role) { draw(); return; }
  await loadStatic();
  await loadAll();
  subscribe();
}
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { st.me = null; draw(); } });
draw();
start().catch(e => { console.error(e); st.me = null; draw(); });
