// Admin > Turni: settimane, settimana tipo, fabbisogno, dipendenti, turni pronti
import { html, nothing } from 'lit-html';
import { ico, romeParts, addDays, dowOf, fmtDay } from './lib/util.js';
import { VENUES, DAYS, ALLDAYS, CAN, NEED, GROUPS, groupOf, span, short, fmtH, hoursOf, cell, personAlerts, coverage, needText, work, mins, monthSummary, isOwner, monthDays, monthWeeks, holiday, dayType, dayText, special } from './lib/turni.js';

export const monday = iso => addDays(iso, 1 - dowOf(iso));
const clone = o => JSON.parse(JSON.stringify(o));
const AREAS = { ...Object.fromEntries(Object.entries(VENUES).map(([k, v]) => [k, v.name])), cucina: 'Cucina e pizzeria' };
const VIEWS = [['settimana', 'Settimana'], ['tipo', 'Settimana tipo'], ['fabbisogno', 'Fabbisogno'], ['persone', 'Dipendenti'], ['pronti', 'Turni pronti'], ['mese', 'Riepilogo mese']];
const ABSENT = ['Ferie', 'Malattia', 'Permesso', 'Altro'];
const byName = (list, id) => list.find(x => x.id === id);

export function turniAdmin({ store, draw, toast, staffUrl }) {
  const s = { ready: false, loading: false, view: 'settimana', week: null, tpl: null, venue: 'all', shifts: [], prev: [], loadedFor: null, edit: null, busy: false,
    people: [], presets: [], periods: [], needs: [], sheets: [], period: null, month: null, mweeks: null };

  // ---------------------------------------------------------------- dati
  async function loadBase() {
    Object.assign(s, await store.base());
    const tpls = s.sheets.filter(x => !x.week);
    if (!byName(tpls, s.tpl)) s.tpl = tpls[0]?.id ?? null;
    if (!byName(s.periods, s.period)) s.period = s.periods[0]?.id ?? null;
  }
  // fuori stagione si apre la prima settimana utile
  function firstWeek() {
    const today = romeParts().date, start = s.periods[0]?.d_from;
    return monday(start && today < start ? start : today);
  }
  const sheet = () => s.view === 'tipo' ? byName(s.sheets, s.tpl) : s.sheets.find(x => x.week === s.week);
  async function loadShifts() {
    if (s.view === 'mese') {
      const m = s.month = s.month || defaultMonth(), key = 'm:' + m; s.loadedFor = key;
      const list = s.sheets.filter(x => x.week && monthWeeks(m).includes(x.week));
      const got = await Promise.all(list.map(x => store.shifts(x.id)));
      if (s.loadedFor === key) s.mweeks = Object.fromEntries(list.map((x, i) => [x.week, got[i]]));
      return;
    }
    const sh = sheet(), key = `${s.view === 'tipo' ? 't' : 'w'}:${sh?.id ?? s.week}`;
    s.loadedFor = key;
    const before = s.view === 'tipo' ? null : s.sheets.find(x => x.week === addDays(s.week, -7));
    const [a, b] = await Promise.all([sh ? store.shifts(sh.id) : [], before ? store.shifts(before.id) : []]);
    if (s.loadedFor !== key) return; // nel frattempo si è cambiata settimana
    // la settimana tipo si ripete: la domenica prima è la sua stessa domenica
    s.shifts = a; s.prev = (s.view === 'tipo' ? a : b).filter(x => x.dow === 7);
  }
  async function start() {
    s.loading = true;
    try { await loadBase(); s.week = firstWeek(); await loadShifts(); s.ready = true; } catch (e) { s.err = e.message || String(e); }
    s.loading = false; draw();
  }
  async function run(fn, ok) {
    if (s.busy) return false;
    s.busy = true; draw();
    let done = false;
    try { await fn(); await loadBase(); await loadShifts(); done = true; if (ok) toast(ok); } catch (e) { toast('Errore: ' + (e.message || e)); }
    s.busy = false; draw(); return done;
  }
  const go = fn => async () => { fn(); s.shifts = []; draw(); try { await loadShifts(); } catch (e) { toast('Errore: ' + e.message); } draw(); };
  const close = () => { s.edit = null; draw(); };

  // ---------------------------------------------------------------- fabbisogno valido in un giorno
  const dateOf = d => addDays(s.week, d - 1);
  function needsFor(d) {
    const p = s.view === 'tipo' ? sheet()?.period_id : s.periods.find(x => dateOf(d) >= x.d_from && dateOf(d) <= x.d_to)?.id;
    return s.needs.filter(n => n.period_id === p && n.days.includes(d));
  }
  // righe della tabella copertura: stesso locale e stessa fascia
  function coverRows() {
    const rows = new Map();
    for (const d of ALLDAYS) for (const n of needsFor(d)) {
      if (s.venue !== 'all' && n.venue !== s.venue) continue;
      const k = `${n.venue}|${n.t_from}|${n.t_to}`;
      if (!rows.has(k)) rows.set(k, { venue: n.venue, a: n.t_from, b: n.t_to, days: {} });
      const c = coverage(n, d, s.shifts, s.people), old = rows.get(k).days[d];
      const rank = { ok: 0, hire: 1, bad: 2 };
      rows.get(k).days[d] = old ? { status: rank[c.status] > rank[old.status] ? c.status : old.status, miss: [...old.miss, ...c.miss], need: `${old.need}, ${needText(n.need)}`, note: [old.note, n.note].filter(Boolean).join(' · ') } : { ...c, need: needText(n.need), note: n.note };
    }
    return [...rows.values()].sort((x, y) => Object.keys(VENUES).indexOf(x.venue) - Object.keys(VENUES).indexOf(y.venue) || x.a.localeCompare(y.a));
  }

  // ---------------------------------------------------------------- griglia
  function pill(x) {
    if (x.kind === 'rest') return html`<div class="tp rest">Riposo</div>`;
    if (x.kind === 'oncall') return html`<div class="tp call">A chiamata</div>`;
    if (x.kind === 'absent') return html`<div class="tp abs">${x.note || 'Assente'}</div>`;
    const v = VENUES[x.venue] || {};
    return html`<div class="tp" style="background:${v.bg};color:${v.fg}"><b>${span(x.t_from, x.t_to)}</b><small>${v.name}</small></div>`;
  }
  function openCell(p, d) {
    s.edit = { t: 'cell', person: p, dow: d, rows: clone(cell(s.shifts, p.id, d)).map(({ kind, venue, t_from, t_to, note }) => ({ kind, venue, t_from, t_to, note })), venue: work(cell(s.shifts, p.id, d))[0]?.venue || p.venue, days: [d] };
    draw();
  }
  function grid() {
    const shown = s.people.filter(p => p.active || s.shifts.some(x => x.person_id === p.id))
      .filter(p => s.venue === 'all' || p.venue === s.venue || s.shifts.some(x => x.person_id === p.id && x.venue === s.venue));
    return html`<div class="tgridw"><table class="turni"><thead><tr><th class="nm">Dipendente</th>${ALLDAYS.map(d => html`<th>${DAYS[d - 1]}${s.view === 'tipo' ? nothing : html` <span>${Number(dateOf(d).slice(8))}/${Number(dateOf(d).slice(5, 7))}</span>`}</th>`)}</tr></thead>
      ${GROUPS.map(([g, label]) => {
        const ps = shown.filter(p => groupOf(p.can[0]) === g); if (!ps.length) return nothing;
        return html`<tbody><tr class="gh"><td colspan="8">${label}</td></tr>${ps.map(p => {
          const al = personAlerts(p, s.shifts, s.prev.filter(x => x.person_id === p.id));
          const h = hoursOf(s.shifts.filter(x => x.person_id === p.id));
          return html`<tr><td class="nm"><b class=${p.placeholder ? 'ph' : ''}>${p.name}</b>${p.placeholder ? html`<small>da assumere</small>` : nothing}
              <small>${fmtH(h)} h${p.contract_hours ? ` su ${fmtH(p.contract_hours)}` : ''}</small>
              ${al.filter(a => !a.dow).map(a => html`<small class="av ${a.level}">${a.text}</small>`)}</td>
            ${ALLDAYS.map(d => { const c = cell(s.shifts, p.id, d); const w = al.filter(a => a.dow === d);
              return html`<td><button class="tc ${w.length ? 'warn' : ''}" aria-label="${p.name}, ${DAYS[d - 1]}" @click=${() => openCell(p, d)}>${c.length ? c.map(pill) : html`<span class="plus">+</span>`}${w.map(a => html`<small class="av red">${a.text}</small>`)}</button></td>`; })}</tr>`;
        })}</tbody>`;
      })}</table></div>`;
  }
  function coverTable() {
    const rows = coverRows();
    if (!rows.length) return html`<div class="panel mt16 small">Nessun fabbisogno impostato per queste date: si aggiunge nella scheda «Fabbisogno».</div>`;
    return html`<div ><div class="asec-h mt16"><b>Turni coperti?</b></div>
      <div class="small">Verde: coperto. Arancione: coperto solo contando posti ancora da assumere. Rosso: manca qualcuno.</div>
      <div class="tgridw mt8"><table class="turni cov"><thead><tr><th class="nm">Locale e fascia</th>${DAYS.map(d => html`<th>${d}</th>`)}</tr></thead><tbody>
      ${rows.map(r => html`<tr><td class="nm"><b><i class="vd" style="background:${VENUES[r.venue]?.bg}"></i>${VENUES[r.venue]?.name}</b><small>${span(r.a, r.b)}</small></td>
        ${ALLDAYS.map(d => { const c = r.days[d]; return html`<td>${c ? html`<div class="cv ${c.status}" title="Servono: ${c.need}${c.note ? ` (${c.note})` : ''}">${c.status === 'ok' ? '✓' : c.status === 'hire' ? 'da assumere' : c.miss.map(m => html`<div>${m.text}</div>`)}</div>` : html`<span class="small">–</span>`}</td>`; })}</tr>`)}
      </tbody></table></div></div>`;
  }
  function summary() {
    const bad = [];
    for (const r of coverRows()) for (const d of ALLDAYS) if (r.days[d]?.status === 'bad') bad.push({ d, text: `${VENUES[r.venue]?.name} ${span(r.a, r.b)}: ${r.days[d].miss.map(m => m.text).join(', ')}` });
    const ppl = s.people.flatMap(p => personAlerts(p, s.shifts, s.prev.filter(x => x.person_id === p.id)).filter(a => a.level !== 'info').map(a => ({ ...a, text: `${p.name}: ${a.text}`, d: a.dow || 9 })));
    // lo stesso avviso in più giorni sta su una riga sola
    const byText = new Map();
    for (const a of [...bad.map(b => ({ ...b, level: 'red' })), ...ppl].sort((x, y) => x.d - y.d)) {
      if (!byText.has(a.text)) byText.set(a.text, { ...a, ds: [] });
      if (a.d < 8) byText.get(a.text).ds.push(DAYS[a.d - 1]);
    }
    const all = [...byText.values()];
    if (!all.length) return s.shifts.length ? html`<div class="tsum ok">${ico('check', 18)} Tutto a posto: turni coperti e riposi rispettati.</div>` : nothing;
    return html`<details class="tsum" ?open=${all.length < 7}><summary><b>${all.length === 1 ? '1 cosa' : `${all.length} cose`} da controllare</b></summary>
      ${all.map(a => html`<div class="li ${a.level}">${a.ds.length ? html`<b>${a.ds.join(', ')}</b> · ` : nothing}${a.text}</div>`)}</details>`;
  }
  const venueChips = () => html`<div class="vch">${[['all', 'Tutti'], ...Object.entries(VENUES).map(([k, v]) => [k, v.name])].map(([k, l]) => html`<button class=${s.venue === k ? 'on' : ''} @click=${() => { s.venue = k; draw(); }}>${k !== 'all' ? html`<i class="vd" style="background:${VENUES[k].bg}"></i>` : nothing}${l}</button>`)}</div>`;

  // ---------------------------------------------------------------- settimana vera
  async function pdf(sh) {
    try {
      const { turniPdf, download } = await import('./lib/turniPdf.js');
      const people = s.people.filter(p => s.shifts.some(x => x.person_id === p.id && (s.venue === 'all' || x.venue === s.venue)))
        .map(p => ({ name: p.name, g: p.can[0], days: Object.fromEntries(ALLDAYS.map(d => [d, cell(s.shifts, p.id, d).map(x => ({ k: x.kind, v: x.venue, a: x.t_from, b: x.t_to }))])) }));
      const where = s.venue === 'all' ? '' : ` ${VENUES[s.venue].name}`;
      download(await turniPdf({ title: `MAMA'S${where} · Turni ${weekLabel(s.week)}`, note: !sh.published_at || sh.dirty ? 'BOZZA' : '', people,
        dates: ALLDAYS.map(d => `${Number(dateOf(d).slice(8))}/${Number(dateOf(d).slice(5, 7))}`) }), `Turni MAMA'S${where} ${s.week}.pdf`);
    } catch (e) { toast('PDF non creato: ' + (e.message || e)); }
  }
  const weekLabel = w => `${fmtDay(w, { day: 'numeric', month: 'long' })} – ${fmtDay(addDays(w, 6), { day: 'numeric', month: 'long', year: 'numeric' })}`;
  const waText = () => `Turni MAMA'S dal ${weekLabel(s.week)} pubblicati. Li trovi qui: ${staffUrl}`;
  function weekView() {
    const sh = sheet(), tpls = s.sheets.filter(x => !x.week), prev = s.sheets.filter(x => x.week && x.week < s.week).pop();
    const fill = (from, what) => run(() => store.copy(from, s.week), what);
    const refill = id => { if (!s.shifts.length || confirm('I turni già inseriti in questa settimana vengono sostituiti. Continuo?')) fill(id, 'Settimana compilata ✓'); };
    return html`<div class="tbar"><button class="iconbtn" aria-label="Settimana prima" @click=${go(() => { s.week = addDays(s.week, -7); })}>${ico('back')}</button>
        <div class="wk"><b>${weekLabel(s.week)}</b>${sh?.published_at ? html`<span class="tag ${sh.dirty ? 'pending' : 'confirmed'}">${sh.dirty ? 'modifiche da pubblicare' : 'pubblicata'}</span>` : sh ? html`<span class="tag cancelled">bozza</span>` : nothing}</div>
        <button class="iconbtn" aria-label="Settimana dopo" @click=${go(() => { s.week = addDays(s.week, 7); })}>${ico('arrow')}</button>
        <input type="date" aria-label="Vai alla data" .value=${s.week} @change=${e => e.target.value && go(() => { s.week = monday(e.target.value); })()}></div>
      ${!sh ? html`<div class="panel mt16 tnew"><div style="font-size:18px;font-weight:700">Questa settimana è ancora vuota</div><div class="small">Scegli da dove partire, poi cambi solo le caselle diverse.</div>
        ${tpls.map(t => html`<button class="btn btn-k" ?disabled=${s.busy} @click=${() => fill(t.id, 'Settimana compilata ✓')}>Compila con «${t.name}»</button>`)}
        ${prev ? html`<button class="btn btn-line" ?disabled=${s.busy} @click=${() => fill(prev.id, 'Settimana copiata ✓')}>Copia dalla settimana del ${fmtDay(prev.week, { day: 'numeric', month: 'long' })}</button>` : nothing}
        <button class="btn btn-line" ?disabled=${s.busy} @click=${() => fill(null, null)}>Parti da zero</button></div>`
      : html`<div class="tbar">${venueChips()}<span style="flex:1"></span>
          ${tpls.length ? html`<select class="tsel" aria-label="Ricompila la settimana" @change=${e => { const v = Number(e.target.value); e.target.value = ''; if (v) refill(v); }}><option value="">Ricompila con…</option>${tpls.map(t => html`<option value=${t.id}>${t.name}</option>`)}</select>` : nothing}
          <button class="sbtn" @click=${() => pdf(sh)}>${ico('down', 14)} Scarica PDF</button>
          ${sh.published_at && !sh.dirty ? html`<a class="sbtn" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(waText())}">Avvisa su WhatsApp</a>` : nothing}
          <button class="sbtn green" ?disabled=${s.busy || (sh.published_at && !sh.dirty)} @click=${() => run(() => store.publish(sh.id), 'Pubblicata: i dipendenti la vedono ✓')}>${sh.published_at ? 'Pubblica modifiche' : 'Pubblica'}</button></div>
        <div >${summary()}</div>${grid()}${coverTable()}`}`;
  }
  // ---------------------------------------------------------------- settimana tipo
  function tplView() {
    const sh = sheet(), tpls = s.sheets.filter(x => !x.week);
    return html`<div class="small mt8">È il modello da cui parte ogni settimana nuova. Cambiarlo non tocca le settimane già compilate.</div>
      <div class="tbar"><select class="tsel" aria-label="Settimana tipo" @change=${e => { const v = Number(e.target.value); go(() => { s.tpl = v; })(); }}>${tpls.map(t => html`<option value=${t.id} ?selected=${t.id === s.tpl}>${t.name}</option>`)}</select>
        <button class="sbtn" @click=${() => { s.edit = { t: 'tpl', row: { name: '', period_id: sh?.period_id ?? s.period }, from: sh?.id ?? null }; draw(); }}>${ico('plus', 14)} Nuova</button>
        ${sh ? html`<button class="sbtn" @click=${() => { s.edit = { t: 'tpl', row: { id: sh.id, name: sh.name, period_id: sh.period_id } }; draw(); }}>${ico('edit', 14)} Nome e periodo</button>` : nothing}</div>
      ${sh ? html`<div class="tbar">${venueChips()}</div>${summary()}${grid()}${coverTable()}` : nothing}`;
  }
  // ---------------------------------------------------------------- fabbisogno
  function needsView() {
    const p = byName(s.periods, s.period), list = s.needs.filter(n => n.period_id === s.period);
    const dup = () => { s.edit = { t: 'period', from: p.id, row: { name: '', d_from: addDays(p.d_to, 1), d_to: addDays(p.d_to, 31) } }; draw(); };
    const daysTxt = d => d.length === 7 ? 'tutti i giorni' : d.map(x => DAYS[x - 1]).join(', ');
    return html`<div class="small mt8">Quante persone servono per ogni locale e fascia. Da qui nascono gli avvisi nella settimana.</div>
      <div class="tbar">${s.periods.map(x => html`<button class="chip ${x.id === s.period ? 'on' : ''}" @click=${() => { s.period = x.id; draw(); }}>${x.name}</button>`)}
        <button class="sbtn" @click=${() => { s.edit = { t: 'period', row: { name: '', d_from: '', d_to: '' } }; draw(); }}>${ico('plus', 14)} Periodo</button></div>
      ${p ? html`<div class="tbar"><span>Dal <b>${fmtDay(p.d_from, { day: 'numeric', month: 'long' })}</b> al <b>${fmtDay(p.d_to, { day: 'numeric', month: 'long' })}</b></span>
          <button class="sbtn" @click=${() => { s.edit = { t: 'period', row: clone(p) }; draw(); }}>${ico('edit', 14)} Modifica</button><button class="sbtn" @click=${dup}>Copia in un nuovo periodo</button></div>
        ${Object.entries(VENUES).map(([k, v]) => html`<div class="asec"><div class="asec-h"><i class="vd" style="background:${v.bg}"></i><b style="flex:1">${v.name}</b><button class="sbtn" @click=${() => { s.edit = { t: 'need', row: { period_id: p.id, venue: k, days: [...ALLDAYS], t_from: '08:00', t_to: '12:00', need: {}, note: '' } }; draw(); }}>${ico('plus', 14)} Fascia</button></div>
          ${list.filter(n => n.venue === k).map(n => html`<div class="arow" @click=${() => { s.edit = { t: 'need', row: clone(n) }; draw(); }}><div style="width:96px;font-weight:700">${span(n.t_from, n.t_to)}</div><div class="tx"><b>${needText(n.need) || 'nessuno'}</b><div class="small">${daysTxt(n.days)}${n.note ? ` · ${n.note}` : ''}</div></div>${ico('edit', 16)}</div>`)}</div>`)}` : nothing}`;
  }
  // ---------------------------------------------------------------- dipendenti
  function peopleView() {
    const row = p => html`<div class="arow ${p.active ? '' : 'hid'}" @click=${() => { s.edit = { t: 'person', row: clone(p) }; draw(); }}><div class="tx"><b>${p.name}</b> ${p.placeholder ? html`<span class="tag pending">da assumere</span>` : nothing}
      <div class="small">${p.can.map(c => CAN[c]).join(', ')} · ${VENUES[p.venue]?.name}${p.contract_hours ? ` · ${fmtH(p.contract_hours)} h` : isOwner(p) ? ' · titolare, fuori dal riepilogo' : ' · ore da indicare'}${p.extra_ok ? ' · fa extra' : ''}${p.active ? '' : ' · non più in servizio'}</div></div>${ico('edit', 16)}</div>`;
    return html`<div class="small mt8">Quando assumi qualcuno, o una persona cambia, apri la riga e scrivi il nome nuovo: i turni restano. Se però chi va via ha già lavorato, aggiungi una nuova persona e togli «In servizio» a chi va via, altrimenti nel riepilogo del mese le sue ore passano all'altra.</div>
      <div class="tbar"><button class="sbtn k" @click=${() => { s.edit = { t: 'person', row: { name: '', can: ['sala'], venue: 'rest', contract_hours: 40, extra_ok: false, placeholder: false, active: true, sort: Math.max(0, ...s.people.map(p => p.sort)) + 10 } }; draw(); }}>${ico('plus', 14)} Nuova persona</button></div>
      ${GROUPS.map(([g, l]) => { const ps = s.people.filter(p => groupOf(p.can[0]) === g); return ps.length ? html`<div class="asec"><div class="asec-h"><b>${l}</b></div>${ps.map(row)}</div>` : nothing; })}`;
  }
  // turni pronti: prima l'orario con le ore, divisi per locale e in ordine d'ingresso
  const segsText = x => `${x.segs.map(y => span(...y)).join(' e ')} (${fmtH(x.segs.reduce((a, [f, t]) => a + mins(t) - mins(f), 0) / 60)} h)`;
  const presetsOf = area => s.presets.filter(p => p.area === area).sort((a, b) => JSON.stringify(a.segs).localeCompare(JSON.stringify(b.segs)));
  function presetsView() {
    const add = area => () => { s.edit = { t: 'preset', row: { label: '', area, segs: [['08:00', '15:00']], sort: 0 } }; draw(); };
    return html`<div class="small mt8">Sono i pulsanti che compaiono quando si tocca una casella. Tra parentesi le ore del turno.</div>
      ${Object.entries(AREAS).map(([k, l]) => html`<div class="asec"><div class="asec-h">${VENUES[k] ? html`<i class="vd" style="background:${VENUES[k].bg}"></i>` : nothing}<b style="flex:1">${l}</b><button class="sbtn" aria-label="Nuovo turno ${l}" @click=${add(k)}>${ico('plus', 14)} Aggiungi</button></div>
        ${presetsOf(k).map(p => html`<div class="arow" @click=${() => { s.edit = { t: 'preset', row: clone(p) }; draw(); }}><div class="tx"><b>${segsText(p)}</b>${p.label ? html`<div class="small">${p.label}</div>` : nothing}</div>${ico('edit', 16)}</div>`)}</div>`)}`;
  }

  // ---------------------------------------------------------------- riepilogo del mese
  const shiftMonth = (m, n) => { const d = new Date(`${m}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
  const monthName = m => fmtDay(m + '-15', { month: 'long', year: 'numeric' });
  const hasMonth = m => s.sheets.some(x => x.week && x.week <= monthDays(m).pop() && addDays(x.week, 6) >= m + '-01');
  // l'ultimo mese finito: quello di oggi solo nel suo ultimo giorno
  function closedMonth() { const t = romeParts().date, m = t.slice(0, 7); return addDays(t, 1).startsWith(m) ? shiftMonth(m, -1) : m; }
  function defaultMonth() {
    const c = closedMonth(); if (hasMonth(c)) return c;
    const w = s.sheets.find(x => x.week)?.week; return w ? addDays(w, 6).slice(0, 7) : c;
  }
  function monthData() {
    const m = s.month, days = monthDays(m), start = s.periods[0]?.d_from, warn = [];
    const rows = monthSummary(m, s.people.filter(p => !p.placeholder), s.mweeks);
    // settimane del mese senza turni, da quando si apre in poi
    const miss = monthWeeks(m).filter(w => !s.mweeks[w] && (!start || addDays(w, 6) >= start));
    if (miss.length) warn.push(`Settimane senza turni inseriti: ${miss.map(w => `${fmtDay(w, { day: 'numeric', month: 'long' })} – ${fmtDay(addDays(w, 6), { day: 'numeric', month: 'long' })}`).join(', ')}.`);
    const noH = rows.filter(r => r.contract === null).map(r => r.name);
    if (noH.length) warn.push(`Ore di contratto da indicare: ${noH.join(', ')}.`);
    const hire = monthSummary(m, s.people.filter(p => p.placeholder), s.mweeks).map(r => r.name);
    const open = romeParts().date < days[days.length - 1];
    return { m, days, rows, warn, hire, open };
  }
  async function monthPdf(d) {
    try {
      const { mesePdf, download } = await import('./lib/turniPdf.js');
      download(await mesePdf({ title: `MAMA'S · Riepilogo presenze ${monthName(d.m)}`, note: d.open ? 'PROVVISORIO: mese non concluso' : '', rows: d.rows, days: d.days, warn: d.warn }), `Riepilogo MAMA'S ${d.m}.pdf`);
    } catch (e) { toast('PDF non creato: ' + (e.message || e)); }
  }
  function monthView() {
    const nav = html`<div class="tbar"><button class="iconbtn" aria-label="Mese prima" @click=${go(() => { s.month = shiftMonth(s.month, -1); s.mweeks = null; })}>${ico('back')}</button>
      <div class="wk"><b>${s.month ? monthName(s.month) : ''}</b></div><button class="iconbtn" aria-label="Mese dopo" @click=${go(() => { s.month = shiftMonth(s.month, 1); s.mweeks = null; })}>${ico('arrow')}</button></div>`;
    if (!s.mweeks) return html`${nav}<div class="small mt16">Carico…</div>`;
    const d = monthData(), extra = d.rows.filter(r => r.contract !== null && r.extra > 0), fest = d.days.filter(holiday), worked = d.rows.filter(r => special(r, 'dom').length || special(r, 'fest').length);
    return html`${nav}
      ${!d.rows.length ? html`<div class="panel mt16">In questo mese non ci sono ancora turni di dipendenti.</div>` : html`
      <div class="tbar">${d.open ? html`<span class="tag pending">mese non concluso</span>` : html`<span class="tag confirmed">pronto</span>`}<button class="sbtn k" @click=${() => monthPdf(d)}>${ico('down', 14)} Scarica PDF per il commercialista</button></div>
      <div class="small mt8">Si compila da solo dai turni inseriti: prima di scaricarlo correggi le settimane se qualcuno ha fatto orari diversi o è stato assente.</div>
      ${d.warn.length || d.hire.length ? html`<div class="tsum">${d.warn.map(w => html`<div class="li">${w}</div>`)}${d.hire.length ? html`<div class="li">Non compaiono i posti segnati «da assumere»: ${d.hire.join(', ')}. Se qualcuno ha già lavorato, mettine il nome in «Dipendenti».</div>` : nothing}</div>` : nothing}
      <div class="tleg small mt8"><span class="k dom"></span> Domenica <span class="k fest"></span> Festivo${fest.length ? `: ${fest.map(x => `${Number(x.slice(8))} ${holiday(x)}`).join(', ')}` : ''} · R riposo · F ferie · M malattia · P permesso · A altra assenza · C a chiamata</div>
      <div class="tgridw"><table class="turni mese"><thead><tr><th class="nm">Dipendente</th>${d.days.map(x => html`<th class="d ${dayType(x)}">${fmtDay(x, { weekday: 'narrow' })}<br>${Number(x.slice(8))}</th>`)}${['Totale ore', 'Ore domenicali', 'Ore festive', 'Giorni lavorati', 'Riposi', 'Ferie', 'Altre assenze'].map(h => html`<th>${h}</th>`)}</tr></thead>
        <tbody>${d.rows.map(r => html`<tr><td class="nm"><b>${r.name}</b><small>${r.contract === null ? 'contratto da indicare' : `${fmtH(r.contract)} h a settimana`}</small></td>${d.days.map(x => html`<td class="d ${dayType(x)} ${r.codes[x] && r.codes[x] !== 'L' ? 'code' : ''}">${dayText(r, x)}</td>`)}${[r.hours, r.dom, r.fest].map(v => html`<td><b>${fmtH(v)}</b></td>`)}${[r.worked, r.rest, r.ferie, r.other].map(v => html`<td>${v}</td>`)}</tr>`)}</tbody></table></div>
      ${worked.length ? html`<div class="panel mt16"><b>Domeniche e festivi lavorati</b>
        ${worked.map(r => html`<div class="kv"><span>${r.name}</span><span>${[['dom', 'Domeniche'], ['fest', 'Festivi']].filter(([t]) => special(r, t).length).map(([t, l]) => html`<div>${l}: ${special(r, t).map(x => `${Number(x.d.slice(8))} (${fmtH(x.h)} h)`).join(', ')} · <b>${fmtH(r[t])} h</b></div>`)}</span></div>`)}</div>` : nothing}
      ${extra.length ? html`<div class="panel mt16"><b>Ore extra del mese, non comprese nel PDF</b><div class="small mt8">In queste settimane i turni superano le ore di contratto. Nel PDF le ore dei giorni si fermano al contratto e una riga dice che le extra vanno comunicate a parte.</div>
        ${extra.map(r => html`<div class="kv"><span>${r.name}</span><b>${fmtH(r.extra)} h</b></div>`)}</div>` : nothing}`}`;
  }
  // promemoria a fine mese e nei primi dieci giorni di quello dopo
  function monthReady() {
    const m = closedMonth(), t = romeParts().date;
    if (s.view !== 'settimana' || !hasMonth(m) || (!t.startsWith(m) && Number(t.slice(8)) > 10)) return nothing;
    return html`<div class="tsum ok">Il riepilogo di ${monthName(m)} per il commercialista è pronto. <button class="sbtn" @click=${go(() => { s.view = 'mese'; s.month = m; s.mweeks = null; })}>Apri</button></div>`;
  }

  // ---------------------------------------------------------------- finestre
  const modal = body => html`<div class="modal top" @click=${e => { if (e.target === e.currentTarget && !s.busy) close(); }}><div class="box wide aform">${body}</div></div>`;
  const field = (label, body) => html`<label class="field"><span class="label">${label}</span>${body}</label>`;
  const venueSel = (val, on) => html`<select @change=${e => on(e.target.value)}>${Object.entries(VENUES).map(([k, v]) => html`<option value=${k} ?selected=${k === val}>${v.name}</option>`)}</select>`;
  const dayBtns = (days, on, locked) => html`<div class="dbt">${ALLDAYS.map(d => html`<button type="button" class=${days.includes(d) ? 'on' : ''} ?disabled=${d === locked} @click=${() => { on(days.includes(d) ? days.filter(x => x !== d) : [...days, d].sort()); draw(); }}>${DAYS[d - 1]}</button>`)}</div>`;
  const foot = (row, t, what) => html`<div class="actions">${row.id && t ? html`<button type="button" class="btn btn-line" ?disabled=${s.busy} @click=${async () => { if (confirm(`Eliminare ${what}?`) && await run(() => store.del(t, row.id), 'Eliminato')) close(); }}>Elimina</button>` : html`<button type="button" class="btn btn-line" @click=${close}>Annulla</button>`}<button class="btn btn-k" ?disabled=${s.busy}>Salva</button></div>`;
  const form = (e, title, body, save) => modal(html`<h2>${title}</h2><form class="mform" @submit=${async ev => { ev.preventDefault(); const bad = e.check?.(); if (bad) { toast(bad); return; } if (await run(save, 'Salvato ✓')) close(); }}>${body}</form>`);

  function cellForm(e) {
    const { person: p } = e, segs = e.rows.filter(r => r.kind === 'work'), other = e.rows.find(r => r.kind !== 'work');
    const only = (kind, note = '') => { e.rows = [{ kind, venue: null, t_from: null, t_to: null, note }]; draw(); };
    // un turno pronto riempie il locale scelto; le fasce già messe in altri locali restano
    const preset = x => { e.rows = [...segs.filter(r => r.venue !== e.venue), ...x.segs.map(([a, b]) => ({ kind: 'work', venue: e.venue, t_from: a, t_to: b, note: '' }))].sort((a, b) => a.t_from.localeCompare(b.t_from)); draw(); };
    const area = ['cucina', 'pizzeria'].includes(p.can[0]) ? 'cucina' : e.venue;
    const picks = k => html`<div class="ppick">${presetsOf(k).map(x => html`<button @click=${() => preset(x)}><b>${segsText(x)}</b>${x.label ? html`<span>${x.label}</span>` : nothing}</button>`)}</div>`;
    const save = async () => {
      if (segs.some(r => !r.t_from || !r.t_to || r.t_to <= r.t_from)) { toast('Controlla gli orari: la fine deve essere dopo l\'inizio'); return; }
      const o = [...segs].sort((a, b) => a.t_from.localeCompare(b.t_from));
      if (o.some((r, i) => i && mins(r.t_from) < mins(o[i - 1].t_to))) { toast('Due fasce si sovrappongono'); return; }
      if (await run(() => store.set(sheet().id, p.id, e.days, e.rows))) close();
    };
    return modal(html`<h2>${p.name} · ${DAYS[e.dow - 1]}${s.view === 'tipo' ? '' : ` ${Number(dateOf(e.dow).slice(8))}`}</h2>
      <div class="label">1. Locale</div><div class="tvp">${Object.entries(VENUES).map(([k, v]) => html`<button class=${e.venue === k ? 'on' : ''} style="background:${v.bg};color:${v.fg}" @click=${() => { e.venue = k; draw(); }}>${v.name}</button>`)}</div>
      <div class="label mt16">2. Turno</div>${picks(area)}
      ${e.more ? Object.keys(AREAS).filter(k => k !== area).map(k => html`<div class="small mt8">${AREAS[k]}</div>${picks(k)}`) : html`<button class="sbtn mt8" @click=${() => { e.more = true; draw(); }}>Altri turni pronti</button>`}
      <div class="opick mt8"><button class=${other?.kind === 'rest' ? 'on' : ''} @click=${() => only('rest')}>Riposo</button><button class=${other?.kind === 'oncall' ? 'on' : ''} @click=${() => only('oncall')}>A chiamata</button>
        <select aria-label="Assente" class=${other?.kind === 'absent' ? 'on' : ''} @change=${ev => { if (ev.target.value) only('absent', ev.target.value); }}><option value="" ?selected=${other?.kind !== 'absent'}>Assente…</option>${ABSENT.map(a => html`<option ?selected=${other?.kind === 'absent' && other.note === a}>${a}</option>`)}</select>
        <button @click=${() => { e.rows = []; draw(); }}>Svuota</button></div>
      ${other?.kind === 'absent' ? html`<div class="small mt8">I dipendenti vedranno solo «Assente», senza il motivo.</div>` : nothing}
      ${segs.length ? html`<div class="label mt16">Orari (si possono correggere)</div>${segs.map(r => html`<div class="segr"><input type="time" aria-label="Inizio" .value=${r.t_from} @change=${ev => { r.t_from = ev.target.value; draw(); }}> – <input type="time" aria-label="Fine" .value=${r.t_to} @change=${ev => { r.t_to = ev.target.value; draw(); }}>
        ${venueSel(r.venue, v => { r.venue = v; draw(); })}<button class="iconbtn sm" aria-label="Togli" @click=${() => { e.rows = e.rows.filter(x => x !== r); draw(); }}>${ico('trash', 14)}</button></div>`)}` : nothing}
      <button class="sbtn mt8" @click=${() => { const l = segs[segs.length - 1]; e.rows = [...segs, { kind: 'work', venue: e.venue, t_from: l?.t_to || '10:00', t_to: '', note: '' }]; draw(); }}>${ico('plus', 14)} Orario a mano</button>
      <div class="label mt16">Vale anche per</div>${dayBtns(e.days, d => { e.days = d; }, e.dow)}
      <div class="actions"><button class="btn btn-line" @click=${close}>Annulla</button><button class="btn btn-k" ?disabled=${s.busy} @click=${save}>Salva</button></div>`);
  }
  const FORMS = {
    cell: cellForm,
    tpl: e => form(e, e.row.id ? 'Settimana tipo' : 'Nuova settimana tipo', html`${field('Nome', html`<input required .value=${e.row.name} @input=${ev => { e.row.name = ev.target.value; }}>`)}
      ${field('Fabbisogno da controllare', html`<select @change=${ev => { e.row.period_id = Number(ev.target.value) || null; }}><option value="">Nessuno</option>${s.periods.map(p => html`<option value=${p.id} ?selected=${p.id === e.row.period_id}>${p.name}</option>`)}</select>`)}
      ${!e.row.id && e.from ? html`<div class="small">Parte da una copia di quella che stai guardando.</div>` : nothing}${foot(e.row, 'sheets', 'questa settimana tipo')}`,
      async () => { if (e.row.id) await store.save('sheets', e.row); else s.tpl = await store.saveTemplate(e.from, e.row.name, e.row.period_id); }),
    period: e => { e.check = () => e.row.d_to < e.row.d_from ? 'La fine deve essere dopo l\'inizio' : s.periods.some(p => p.id !== e.row.id && p.d_from <= e.row.d_to && p.d_to >= e.row.d_from) ? 'Le date si sovrappongono a un altro periodo' : '';
      return form(e, e.row.id ? 'Periodo' : 'Nuovo periodo', html`${field('Nome', html`<input required placeholder="Luglio e agosto" .value=${e.row.name} @input=${ev => { e.row.name = ev.target.value; }}>`)}
        <div class="two">${field('Dal', html`<input type="date" required .value=${e.row.d_from} @input=${ev => { e.row.d_from = ev.target.value; }}>`)}${field('Al', html`<input type="date" required .value=${e.row.d_to} @input=${ev => { e.row.d_to = ev.target.value; }}>`)}</div>${foot(e.row, 'periods', 'questo periodo e il suo fabbisogno')}`,
        async () => { const p = await store.save('periods', e.row); s.period = p.id; if (e.from) for (const n of s.needs.filter(x => x.period_id === e.from)) { const { id, ...d } = n; await store.save('needs', { ...d, period_id: p.id }); } }); },
    need: e => { e.check = () => !e.row.days.length ? 'Scegli almeno un giorno' : e.row.t_to <= e.row.t_from ? 'La fine deve essere dopo l\'inizio' : '';
      const step = (k, n) => { e.row.need[k] = Math.max(0, (Number(e.row.need[k]) || 0) + n); if (!e.row.need[k]) delete e.row.need[k]; draw(); };
      return form(e, `Fabbisogno ${VENUES[e.row.venue].name}`, html`<div class="two">${field('Dalle', html`<input type="time" required .value=${e.row.t_from} @input=${ev => { e.row.t_from = ev.target.value; }}>`)}${field('Alle', html`<input type="time" required .value=${e.row.t_to} @input=${ev => { e.row.t_to = ev.target.value; }}>`)}</div>
        ${dayBtns(e.row.days, d => { e.row.days = d; })}
        ${Object.entries(NEED).filter(([k]) => e.row.venue === 'market' ? k === 'market' : k !== 'market').map(([k, l]) => html`<div class="stp"><span>${l}${k === 'any' ? html`<small>chiunque dei due</small>` : nothing}</span><button type="button" class="iconbtn sm" aria-label="Meno ${l}" @click=${() => step(k, -1)}>${ico('minus', 14)}</button><b>${e.row.need[k] || 0}</b><button type="button" class="iconbtn sm" aria-label="Più ${l}" @click=${() => step(k, 1)}>${ico('plus', 14)}</button></div>`)}
        ${field('Nota (facoltativa)', html`<input placeholder="1 barista, 1 cameriera" .value=${e.row.note} @input=${ev => { e.row.note = ev.target.value; }}>`)}${foot(e.row, 'needs', 'questa fascia')}`,
        () => store.save('needs', e.row)); },
    preset: e => { e.check = () => e.row.segs.some(([a, b]) => b <= a) ? 'La fine deve essere dopo l\'inizio' : '';
      return form(e, 'Turno pronto', html`${field('Dove', html`<select @change=${ev => { e.row.area = ev.target.value; }}>${Object.entries(AREAS).map(([k, l]) => html`<option value=${k} ?selected=${k === e.row.area}>${l}</option>`)}</select>`)}
        ${field('Nome (facoltativo)', html`<input placeholder="Mattina" .value=${e.row.label} @input=${ev => { e.row.label = ev.target.value; }}>`)}
        ${e.row.segs.map(x => html`<div class="two">${field('Dalle', html`<input type="time" required .value=${x[0]} @input=${ev => { x[0] = ev.target.value; }}>`)}${field('Alle', html`<input type="time" required .value=${x[1]} @input=${ev => { x[1] = ev.target.value; }}>`)}</div>`)}
        <button type="button" class="sbtn" style="justify-self:start" @click=${() => { if (e.row.segs.length > 1) e.row.segs.pop(); else e.row.segs.push(['17:00', '21:00']); draw(); }}>${e.row.segs.length > 1 ? 'Togli la seconda fascia' : 'Aggiungi una seconda fascia (spezzato)'}</button>${foot(e.row, 'presets', 'questo turno pronto')}`,
        () => store.save('presets', e.row)); },
    person: e => { const r = e.row; e.check = () => r.can.length ? '' : 'Scegli almeno una mansione';
      const ck = (k, l) => html`<label class="ck"><input type="checkbox" .checked=${!!r[k]} @change=${ev => { r[k] = ev.target.checked; }}>${l}</label>`;
      return form(e, r.id ? r.name : 'Nuova persona', html`${field('Nome', html`<input required .value=${r.name} @input=${ev => { r.name = ev.target.value; }}>`)}
        <div><div class="label" style="margin-bottom:6px">Può coprire</div><div class="flagsform">${Object.entries(CAN).map(([k, l]) => html`<label class="ck"><input type="checkbox" .checked=${r.can.includes(k)} @change=${ev => { r.can = ev.target.checked ? [...r.can, k] : r.can.filter(x => x !== k); }}>${l}</label>`)}</div></div>
        <div class="two">${field('Locale principale', venueSel(r.venue, v => { r.venue = v; }))}${field('Ore di contratto a settimana (0 = titolare)', html`<input type="number" min="0" max="60" step="0.5" .value=${r.contract_hours ?? ''} @input=${ev => { r.contract_hours = ev.target.value === '' ? null : Number(ev.target.value); }}>`)}</div>
        <div class="flagsform">${ck('extra_ok', 'Disponibile a fare extra')}${ck('placeholder', 'Posto ancora da assumere')}${ck('active', 'In servizio')}</div>
        <div class="actions"><button type="button" class="btn btn-line" @click=${close}>Annulla</button><button class="btn btn-k" ?disabled=${s.busy}>Salva</button></div>`,
        () => store.save('people', r)); },
  };

  return {
    view() {
      if (!s.ready) { if (!s.loading && !s.err) start(); return html`<h1 class="ah">Turni</h1><div class="small">${s.err ? `Errore: ${s.err}` : 'Carico…'}</div>`; }
      return html`<h1 class="ah">Turni</h1><div class="tviews">${VIEWS.map(([k, l]) => html`<button class=${s.view === k ? 'on' : ''} @click=${go(() => { s.view = k; s.month = s.mweeks = null; })}>${l}</button>`)}</div>${monthReady()}
        ${{ settimana: weekView, tipo: tplView, fabbisogno: needsView, persone: peopleView, pronti: presetsView, mese: monthView }[s.view]()}`;
    },
    editor: () => s.edit ? FORMS[s.edit.t](s.edit) : nothing,
    closeEditor: () => { s.edit = null; },
  };
}
