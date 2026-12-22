// Pagina staff > Turni: settimane pubblicate, in sola lettura. I propri turni stanno in cima
import { html, nothing } from 'lit-html';
import { ico, romeParts, addDays, dowOf, fmtDay } from './lib/util.js';
import { VENUES, DAYS, ALLDAYS, GROUPS, groupOf, span } from './lib/turni.js';

const monday = iso => addDays(iso, 1 - dowOf(iso));
export function turniStaff({ store, draw }) {
  const s = { week: monday(romeParts().date), day: dowOf(romeParts().date), data: null, err: '', first: true };
  async function load() {
    const w = s.week; s.err = '';
    try {
      const d = await store.published(addDays(w, -7), addDays(w, s.first ? 180 : 7));
      if (w !== s.week) return;
      // prima apertura: se questa settimana non c'è, si va alla prossima pubblicata
      if (s.first && !d.weeks.some(x => x.week === w)) { const n = d.weeks.find(x => x.week > w); if (n) { s.week = n.week; s.day = Math.min(...n.cells.map(c => c.d), 7); } }
      s.first = false; s.data = d;
    } catch (e) { s.err = 'Non riesco a caricare i turni: controlla la connessione.'; if (!s.data) s.data = { me: null, weeks: [] }; }
    draw();
  }
  const move = n => () => { s.week = addDays(s.week, n * 7); draw(); load(); };
  const pill = x => x.k === 'work' ? html`<span class="tp" style="background:${VENUES[x.v]?.bg};color:${VENUES[x.v]?.fg}"><b>${span(x.a, x.b)}</b><small>${VENUES[x.v]?.name}</small></span>`
    : html`<span class="tp ${x.k === 'rest' ? 'rest' : x.k === 'oncall' ? 'call' : 'abs'}">${x.k === 'rest' ? 'Riposo' : x.k === 'oncall' ? 'A chiamata' : 'Assente'}</span>`;
  const pills = c => c?.e.length ? c.e.map(pill) : html`<span class="small">–</span>`;
  const ch = c => c?.c ? html`<span class="tag pending">cambiato</span>` : nothing;
  return {
    load,
    view() {
      if (!s.data) return html`<div class="skeleton">Carico i turni…</div>`;
      const today = romeParts().date, wk = s.data.weeks.find(x => x.week === s.week), cells = wk?.cells || [];
      const mine = s.data.me ? cells.filter(c => c.p === s.data.me) : [];
      const day = cells.filter(c => c.d === s.day);
      const dn = d => Number(addDays(s.week, d - 1).slice(8));
      return html`<div class="tst"><div class="tbar"><button class="iconbtn" aria-label="Settimana prima" @click=${move(-1)}>${ico('back')}</button>
          <div class="wk"><b>${fmtDay(s.week, { day: 'numeric', month: 'long' })} – ${fmtDay(addDays(s.week, 6), { day: 'numeric', month: 'long' })}</b></div>
          <button class="iconbtn" aria-label="Settimana dopo" @click=${move(1)}>${ico('arrow')}</button></div>
        ${s.err ? html`<div class="notebox">${s.err}</div>` : nothing}
        ${!wk ? html`<div class="empty">I turni di questa settimana non sono ancora pubblicati.</div>` : html`
          ${mine.length ? html`<div class="panel"><div class="label">I miei turni</div>${ALLDAYS.map(d => { const c = mine.find(x => x.d === d); return html`<div class="myr ${addDays(s.week, d - 1) === today ? 'now' : ''}"><b>${DAYS[d - 1]} ${dn(d)}</b><div>${pills(c)} ${ch(c)}</div></div>`; })}</div>` : nothing}
          <div class="label mt16">Tutti i turni</div>
          <div class="dbt">${ALLDAYS.map(d => html`<button class=${s.day === d ? 'on' : ''} @click=${() => { s.day = d; draw(); }}>${DAYS[d - 1]}<small>${dn(d)}</small></button>`)}</div>
          ${GROUPS.map(([g, l]) => { const list = day.filter(c => groupOf(c.g) === g); return list.length ? html`<div class="asec"><div class="asec-h"><b>${l}</b></div>${list.map(c => html`<div class="myr ${c.p === s.data.me ? 'now' : ''}"><b>${c.n}</b><div>${pills(c)} ${ch(c)}</div></div>`)}</div>` : nothing; })}`}</div>`;
    },
  };
}
