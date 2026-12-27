// Pagina staff > Turni: settimana pubblicata di sala, bar e market, in sola lettura
import { html, nothing } from 'lit-html';
import { ico, romeParts, addDays, dowOf, fmtDay } from './lib/util.js';
import { VENUES, DAYS, ALLDAYS, GROUPS, groupOf, span } from './lib/turni.js';

// qui si vedono solo sala, bar e market (Giulia, 27/12/2026): cucina e pizzeria restano in admin
const SHOWN = GROUPS.filter(([g]) => g === 'sala' || g === 'market');
const monday = iso => addDays(iso, 1 - dowOf(iso));
export function turniStaff({ store, draw }) {
  const s = { week: monday(romeParts().date), weeks: null, err: '', first: true };
  async function load() {
    const w = s.week; s.err = '';
    try {
      const d = await store.published(addDays(w, -7), addDays(w, s.first ? 180 : 7));
      if (w !== s.week) return;
      // prima apertura: se questa settimana non c'è, si va alla prossima pubblicata
      if (s.first && !d.weeks.some(x => x.week === w)) s.week = d.weeks.find(x => x.week > w)?.week || w;
      s.first = false; s.weeks = d.weeks;
    } catch (e) { s.err = 'Non riesco a caricare i turni: controlla la connessione.'; s.weeks = s.weeks || []; }
    draw();
  }
  const move = n => () => { s.week = addDays(s.week, n * 7); draw(); load(); };
  const dm = d => { const x = addDays(s.week, d - 1); return `${Number(x.slice(8))}/${Number(x.slice(5, 7))}`; };
  const label = () => `${fmtDay(s.week, { day: 'numeric', month: 'long' })} – ${fmtDay(addDays(s.week, 6), { day: 'numeric', month: 'long', year: 'numeric' })}`;
  function people(cells) {
    const m = new Map();
    for (const c of cells) { if (!m.has(c.p)) m.set(c.p, { name: c.n, g: c.g, s: c.s, days: {}, changed: {} }); m.get(c.p).days[c.d] = c.e; m.get(c.p).changed[c.d] = c.c; }
    return [...m.values()].filter(p => SHOWN.some(([g]) => g === groupOf(p.g))).sort((a, b) => a.s - b.s);
  }
  async function pdf(list) {
    s.err = '';
    try { const { turniPdf, download } = await import('./lib/turniPdf.js'); download(await turniPdf({ title: `MAMA'S · Turni sala, bar e market ${label()}`, people: list, dates: ALLDAYS.map(dm) }), `Turni MAMA'S ${s.week}.pdf`); }
    catch (e) { s.err = 'PDF non creato, riprova.'; }
    draw();
  }
  const pill = x => x.k === 'work' ? html`<div class="tp" style="background:${VENUES[x.v]?.bg};color:${VENUES[x.v]?.fg}"><b>${span(x.a, x.b)}</b><small>${VENUES[x.v]?.name}</small></div>`
    : html`<div class="tp ${x.k === 'rest' ? 'rest' : x.k === 'oncall' ? 'call' : 'abs'}">${x.k === 'rest' ? 'Riposo' : x.k === 'oncall' ? 'A chiamata' : 'Assente'}</div>`;
  return {
    load,
    view() {
      if (!s.weeks) return html`<div class="skeleton">Carico i turni…</div>`;
      const today = romeParts().date, wk = s.weeks.find(x => x.week === s.week), list = people(wk?.cells || []);
      return html`<div class="tst"><div class="tbar"><button class="iconbtn" aria-label="Settimana prima" @click=${move(-1)}>${ico('back')}</button>
          <div class="wk"><b>${label()}</b></div><button class="iconbtn" aria-label="Settimana dopo" @click=${move(1)}>${ico('arrow')}</button>
          ${wk ? html`<button class="sbtn k" @click=${() => pdf(list)}>${ico('down', 14)} Scarica PDF</button>` : nothing}</div>
        ${s.err ? html`<div class="notebox">${s.err}</div>` : nothing}
        ${!wk ? html`<div class="empty">I turni di questa settimana non sono ancora pubblicati.</div>` : html`<div class="tgridw"><table class="turni">
          <thead><tr><th class="nm">Dipendente</th>${ALLDAYS.map(d => html`<th class=${addDays(s.week, d - 1) === today ? 'now' : ''}>${DAYS[d - 1]} <span>${dm(d)}</span></th>`)}</tr></thead>
          ${SHOWN.map(([g, l]) => { const ps = list.filter(p => groupOf(p.g) === g); return ps.length ? html`<tbody><tr class="gh"><td colspan="8">${l}</td></tr>
            ${ps.map(p => html`<tr><td class="nm"><b>${p.name}</b></td>${ALLDAYS.map(d => html`<td>${(p.days[d] || []).map(pill)}${p.changed[d] ? html`<span class="tag pending">cambiato</span>` : nothing}</td>`)}</tr>`)}</tbody>` : nothing; })}</table></div>`}</div>`;
    },
  };
}
