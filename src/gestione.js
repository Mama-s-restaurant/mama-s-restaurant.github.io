// Area Gestione: corrispettivi, fatture, scadenze e fornitori (RiBa, dipendenti e mini bilancio in gestioneConti.js). Solo per chi è in gestione_access.
import { html, render, nothing } from 'lit-html';
import { sb } from './lib/api.js';
import { setLang } from './lib/i18n.js';
import { ico, romeParts, addDays, fmtDay, cap } from './lib/util.js';
import { currentProfile, loginView, logout } from './lib/auth.js';
import { store } from './lib/gstStore.js';
import { conti } from './gestioneConti.js';
import { VEN, VEN_COST, KEYS, LABEL, CATS, METHOD, AUTO, DOC, sum, gross, net, venuesOn, num, eur, inp, dmy, monthDays, monthName, MONTHS, columns, missingDays, compare } from './lib/gst.js';

setLang('it');
const $app = document.getElementById('app');
const today = () => romeParts().date;
const st = {
  me: undefined, gate: null, ready: false, err: '', tab: location.hash.slice(1) || 'riepilogo', toast: '', busy: false, loginErr: '',
  takings: [], suppliers: [], invoices: [], dues: [], settings: {}, season: null,
  cview: 'giorno', day: null, form: null, dirty: false, month: today().slice(0, 7), year: Number(today().slice(0, 4)),
  f: { text: '', venue: '', status: 'tutte', year: '' }, edit: null, report: null, report2: null, dview: 'aperte', mfa: null,
  riba: [], payroll: [], payslips: [], entries: [], pay: null, pmonth: null, bmonth: null, bview: 'anno',
};
const e2 = n => `€ ${eur(n)}`, e0 = n => `€ ${eur(n, 0)}`;
const dash = n => n ? eur(n) : '–';
const supplier = id => st.suppliers.find(s => s.id === id) || { name: '?' };
const invoice = id => st.invoices.find(i => i.id === id);
const duesOf = id => st.dues.filter(d => d.invoice_id === id);
const incomplete = i => !i.venue || i.category === 'da_definire';
const long = d => cap(fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
const pct = p => p === null ? '' : `${p >= 0 ? '+' : '−'}${eur(Math.abs(p), 1)}%`;

function toast(m) { st.toast = m; draw(); clearTimeout(toast.h); toast.h = setTimeout(() => { st.toast = ''; draw(); }, 4000); }
async function run(fn, ok) {
  if (st.busy) return false;
  st.busy = true; draw(); let done = false;
  try { await fn(); done = true; } catch (e) { toast('Errore: ' + (e.message || e)); }
  st.busy = false; if (done && ok) toast(ok); else draw();
  return done;
}
function saveFile(bytes, name, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// ---------------------------------------------------------------- dati
const loadTakings = async () => { st.takings = await store.takings(); };
const loadBills = async () => { const [s, i, d] = await Promise.all([store.suppliers(), store.invoices(), store.dues()]); Object.assign(st, { suppliers: s, invoices: i, dues: d }); };
async function loadAll() {
  const [, , settings, venues] = await Promise.all([loadTakings(), loadBills(), store.settings(), store.venues(), C.loadRiba(), C.loadPay()]);
  st.settings = settings;
  st.season = venues.map(v => v.season_to).filter(Boolean).sort().at(-1) || null;
  // si parte dall'ultimo mese con incassi, se quello in corso è vuoto
  const last = st.takings.at(-1)?.day;
  if (last && !st.takings.some(t => t.day.startsWith(st.month))) { st.month = last.slice(0, 7); st.year = Number(last.slice(0, 4)); }
  openDay(st.day || addDays(today(), -1), true); C.init(); st.ready = true;
}

// ---------------------------------------------------------------- RIEPILOGO
const openDues = () => st.dues.filter(d => !d.paid_on).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
const missing = () => missingDays(st.takings, today().slice(0, 4), today(), st.season, addDays);
function homeTab() {
  const t = today(), y = Number(t.slice(0, 4)), m = t.slice(0, 7), c = compare(st.takings, y), du = openDues();
  const late = du.filter(d => d.due && d.due < t), week = du.filter(d => d.due >= t && d.due <= addDays(t, 7));
  const miss = missing(), rb = C.matches(), todo = st.invoices.filter(incomplete).length, nodate = du.filter(d => !d.due && d.amount > 0).length;
  const backup = st.settings.last_backup_at, oldBackup = !backup || Date.now() - Date.parse(backup) > 30 * 864e5, data = st.takings.length || st.invoices.length;
  const row = (icon, title, text, href, act) => html`<a class="arow todo" href=${href} @click=${act}>${ico(icon, 20)}<div class="tx"><b>${title}</b><div class="small">${text}</div></div>${ico('arrow', 18)}</a>`;
  const alerts = [
    late.length ? row('bell', `${late.length === 1 ? '1 pagamento scaduto' : `${late.length} pagamenti scaduti`} · ${e2(sum(late, d => d.amount))}`, late.slice(0, 3).map(d => supplier(invoice(d.invoice_id)?.supplier_id).name).join(', '), '#scadenze') : nothing,
    miss.length ? row('cal', miss.length === 1 ? 'Manca un giorno di corrispettivi' : `Mancano ${miss.length} giorni di corrispettivi`, miss.slice(0, 5).map(dmy).join(' · ') + (miss.length > 5 ? ' …' : ''), '#corrispettivi', () => { st.cview = 'giorno'; openDay(miss[0]); }) : nothing,
    todo ? row('edit', todo === 1 ? '1 fattura da completare' : `${todo} fatture da completare`, 'Manca il locale o la categoria di spesa', '#fatture', () => { st.f = { text: '', venue: '', year: '', status: 'completare' }; }) : nothing,
    rb.length ? row('check', rb.length === 1 ? '1 RiBa da abbinare' : `${rb.length} RiBa da abbinare`, `${rb.filter(x => x.level === 'sicura').length} già riconosciute, da confermare`, '#scadenze', () => { st.dview = 'riba'; }) : nothing,
    nodate ? row('clock', nodate === 1 ? '1 pagamento senza scadenza' : `${nodate} pagamenti senza scadenza`, 'La fattura non la indica: aprila e scrivi la data', '#scadenze') : nothing,
    !st.mfa?.on ? row('gear', 'Attiva la verifica in due passaggi', 'Oltre alla password, un codice dal tuo telefono', '#sicurezza') : nothing,
    data && oldBackup ? row('down', 'Scarica una copia di sicurezza', backup ? `L'ultima è del ${dmy(backup.slice(0, 10))}` : 'Non ne hai ancora scaricata una', '#sicurezza') : nothing,
  ].filter(x => x !== nothing);
  return html`<h1 class="ah">Riepilogo</h1>
    <div class="kpis">
      <div><b>${e0(sum(st.takings.filter(x => x.day.startsWith(m)), gross))}</b><span>incassi di ${monthName(m)}</span></div>
      <div><b>${e0(c.now)}</b><span>incassi del ${y}${c.pct === null ? '' : ` · ${pct(c.pct)} sul ${y - 1}`}</span></div>
      <div><b>${e0(sum(week, d => d.amount))}</b><span>da pagare entro 7 giorni</span></div>
      <div><b>${e0(sum(du, d => d.amount))}</b><span>da pagare in tutto</span></div></div>
    <div class="asec mt16"><div class="asec-h"><b>Da fare</b></div>${alerts.length ? alerts : html`<div class="small">Tutto a posto.</div>`}</div>
    <div class="asec"><div class="asec-h"><b>Prossimi pagamenti</b></div>${du.filter(d => d.due >= t).slice(0, 6).map(dueRow)}${du.some(d => d.due >= t) ? nothing : html`<div class="small">Nessun pagamento in programma.</div>`}</div>
    <div class="small mt16">Incassi IVA compresa. Questa area serve al controllo e a preparare i dati: non sostituisce l'invio dei corrispettivi, la conservazione delle fatture né il lavoro del commercialista.</div>`;
}

// ---------------------------------------------------------------- CORRISPETTIVI
function openDay(d, force) {
  if (!force && st.dirty && !confirm('Ci sono importi non salvati. Vuoi lasciarli perdere?')) return false;
  st.day = d; st.dirty = false; st.bad = [];
  // un anno già compilato con un altro schema di locali mostra quello che contiene
  const saved = st.takings.filter(t => t.day === d), ids = [...new Set([...venuesOn(d), ...saved.map(s => s.venue)])];
  st.form = Object.fromEntries(ids.map(v => {
    const s = saved.find(x => x.venue === v);
    return [v, { ...Object.fromEntries(KEYS.map(k => [k, inp(s?.[k])])), closed: s?.closed || false, note: s?.note || '', had: !!s, more: false }];
  }));
  return true;
}
const readForm = f => Object.fromEntries(KEYS.map(k => [k, num(f[k])]));
async function saveDay(next) {
  const rows = [], empty = []; st.bad = [];
  for (const [venue, f] of Object.entries(st.form)) {
    const v = readForm(f);
    KEYS.forEach(k => { if (v[k] === null || Math.abs(v[k]) > 99999) st.bad.push(venue + k); });
    if (f.closed && gross(v)) { toast(`${VEN[venue].name}: è segnato chiuso ma ha degli incassi.`); return; }
    if (gross(v) || KEYS.some(k => v[k]) || f.closed || f.note.trim()) rows.push({ venue, ...v, closed: f.closed, note: f.note.trim() }); else if (f.had) empty.push(venue);
  }
  if (st.bad.length) { toast('Controlla gli importi segnati in rosso.'); return; }
  if (!rows.length && !empty.length) { toast('Scrivi almeno un incasso, o segna i locali chiusi.'); return; }
  const day = st.day;
  if (await run(async () => { await store.saveDay(day, rows, empty); await loadTakings(); }, `Salvato ✓ ${dmy(day)}`)) { openDay(next && day < today() ? addDays(day, 1) : day, true); draw(); }
}
function dayView() {
  const go = d => { if (d && openDay(d)) draw(); }, t = today(), tot = sum(Object.values(st.form), f => gross(readForm(f)));
  const ly = `${Number(st.day.slice(0, 4)) - 1}${st.day.slice(4)}`, before = st.takings.filter(x => x.day === ly);
  return html`<div class="tbar"><button class="iconbtn" aria-label="Giorno prima" @click=${() => go(addDays(st.day, -1))}>${ico('back', 18)}</button>
      <input type="date" aria-label="Giorno" max=${t} .value=${st.day} @change=${e => { if (e.target.value && e.target.value <= t) go(e.target.value); else e.target.value = st.day; draw(); }}>
      <button class="iconbtn" aria-label="Giorno dopo" ?disabled=${st.day >= t} @click=${() => go(addDays(st.day, 1))}>${ico('arrow', 18)}</button>
      <b class="wk">${long(st.day)}</b></div>
    <form @submit=${e => { e.preventDefault(); saveDay(false); }}>
    <div class="gcards">${Object.entries(st.form).map(([v, f]) => {
      const V = VEN[v], shown = [...KEYS.filter(k => k !== 'invoiced' && (V.rates.includes(k) || f[k] || f.more)), ...(f.more || f.invoiced ? ['invoiced'] : [])];
      const set = (k, x) => { f[k] = x; st.dirty = true; st.bad = st.bad.filter(b => b !== v + k); draw(); };
      return html`<div role="group" aria-label=${V.full} class="gcard ${f.closed ? 'off' : ''}"><div class="gch" style="background:${V.bg};color:${V.fg}"><span>${V.name}</span><b>${e2(gross(readForm(f)))}</b></div>
        ${f.closed ? nothing : shown.map(k => html`<label class="gamt ${st.bad.includes(v + k) ? 'err' : ''}"><span>${LABEL[k]}</span><input inputmode="decimal" autocomplete="off" placeholder="0,00" .value=${f[k]} @input=${e => set(k, e.target.value)}></label>`)}
        <div class="gcf"><label class="ck"><input type="checkbox" .checked=${f.closed} @change=${e => set('closed', e.target.checked)}> Chiuso</label>
          ${f.closed || f.more ? nothing : html`<button type="button" class="lnk" @click=${() => { f.more = true; draw(); }}>Altre aliquote e fatture</button>`}</div></div>`;
    })}</div>
    <div class="daytot"><div><span class="small">Totale del giorno, IVA compresa</span><b>${e2(tot)}</b></div>
      ${before.length ? html`<div><span class="small">Stesso giorno del ${ly.slice(0, 4)}</span><b>${e2(sum(before, gross))}</b></div>` : nothing}
      <button class="sbtn" ?disabled=${st.busy}>Salva</button><button type="button" class="sbtn k" ?disabled=${st.busy} @click=${() => saveDay(true)}>Salva e vai al giorno dopo</button></div></form>
    <div class="small mt8">Scrivi i totali della chiusura di cassa, IVA compresa, divisi per aliquota.${venuesOn(st.day).includes('bar_rest') ? ' Fino al 2026 bar e ristorante restano insieme, come nel tuo foglio; dal 2027 ogni locale ha la sua casella.' : ''}</div>`;
}
const shiftMonth = (m, n) => { const d = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
function monthView() {
  const m = st.month, rows = st.takings.filter(t => t.day.startsWith(m)), y = m.slice(0, 4), ly = String(y - 1), prev = st.takings.filter(t => t.day.startsWith(ly + m.slice(4)));
  const vs = Object.keys(VEN).filter(v => rows.some(r => r.venue === v)), cols = columns(rows), t = today(), miss = new Set(missing());
  const days = monthDays(m).filter(d => d <= t && (rows.some(r => r.day === d) || miss.has(d)));
  const go = n => () => { st.month = shiftMonth(m, n); draw(); };
  const exp = pdf => run(async () => {
    const { monthPdf, monthXlsx } = await import('./lib/gstExport.js'), warn = monthDays(m).some(d => miss.has(d)) ? 'INCOMPLETO: mancano dei giorni' : m >= t.slice(0, 7) ? 'PROVVISORIO: mese non concluso' : '';
    if (pdf) saveFile(await monthPdf(m, rows, warn), `Corrispettivi MAMA'S ${m}.pdf`, 'application/pdf'); else saveFile(monthXlsx(m, rows), `Corrispettivi MAMA'S ${m}.xlsx`, XLSX);
  });
  return html`<div class="tbar"><button class="iconbtn" aria-label="Mese prima" @click=${go(-1)}>${ico('back', 18)}</button><b class="wk mn">${cap(monthName(m))}</b><button class="iconbtn" aria-label="Mese dopo" @click=${go(1)}>${ico('arrow', 18)}</button>
      <span style="flex:1"></span>${rows.length ? html`<button class="sbtn" ?disabled=${st.busy} @click=${() => exp(false)}>${ico('down', 16)} Excel</button><button class="sbtn" ?disabled=${st.busy} @click=${() => exp(true)}>${ico('down', 16)} PDF</button>` : nothing}</div>
    ${!rows.length ? html`<div class="empty">Nessun incasso in ${monthName(m)}.</div>` : html`
    <div class="gtw"><table class="gt"><thead><tr><th>Giorno</th>${vs.map(v => html`<th><i class="vd" style="background:${VEN[v].bg}"></i>${VEN[v].name}</th>`)}<th>Totale</th>${prev.length ? html`<th>${ly}</th>` : nothing}</tr></thead>
      <tbody>${days.map(d => { const r = rows.filter(x => x.day === d), p = prev.filter(x => x.day.slice(5) === d.slice(5));
        return html`<tr class=${r.length ? '' : 'miss'}><td><button class="lnk" @click=${() => { if (openDay(d)) { st.cview = 'giorno'; draw(); } }}>${cap(fmtDay(d, { weekday: 'short', day: 'numeric' }))}</button></td>
          ${vs.map(v => { const x = r.find(q => q.venue === v); return html`<td>${!x ? '–' : x.closed ? 'chiuso' : eur(gross(x))}</td>`; })}<td><b>${r.length ? eur(sum(r, gross)) : 'manca'}</b></td>${prev.length ? html`<td class="mut">${p.length ? eur(sum(p, gross)) : '–'}</td>` : nothing}</tr>`; })}</tbody>
      <tfoot><tr><td>Totale</td>${vs.map(v => html`<td>${eur(sum(rows.filter(r => r.venue === v), gross))}</td>`)}<td>${eur(sum(rows, gross))}</td>${prev.length ? html`<td class="mut">${eur(sum(prev, gross))}</td>` : nothing}</tr></tfoot></table></div>
    <h2 class="gh2">Per aliquota</h2><div class="gtw"><table class="gt"><thead><tr><th>Locale</th><th>Aliquota</th><th>Totale</th><th>Imponibile</th><th>IVA</th></tr></thead>
      <tbody>${cols.map(c => html`<tr><td><i class="vd" style="background:${VEN[c.venue].bg}"></i>${VEN[c.venue].name}</td><td>${LABEL[c.key]}</td><td>${eur(c.total)}</td><td>${eur(c.net)}</td><td>${eur(c.tax)}</td></tr>`)}</tbody>
      <tfoot><tr><td>Totale</td><td></td><td>${eur(sum(cols, c => c.total))}</td><td>${eur(sum(cols, c => c.net))}</td><td>${eur(sum(cols, c => c.tax))}</td></tr></tfoot></table></div>
    <div class="small mt8">Imponibile e IVA scorporati dal totale del mese. Gli incassi «Con fattura» sono scorporati al 10%, come nel tuo foglio 2026.</div>`}`;
}
function yearView() {
  const y = st.year, p = y - 1, of = (yy, i) => sum(st.takings.filter(t => t.day.startsWith(`${yy}-${String(i + 1).padStart(2, '0')}`)), gross);
  const data = MONTHS.map((n, i) => ({ n, i, a: of(p, i), b: of(y, i) })), used = data.filter(d => d.a || d.b);
  const span = used.length ? data.slice(used[0].i, used.at(-1).i + 1) : [], max = Math.max(1, ...span.flatMap(d => [d.a, d.b])), hasPrev = span.some(d => d.a);
  const market = r => r.venue === 'market', all = compare(st.takings, y), groups = [['Tutto', all], ['Market', compare(st.takings, y, market)], ['Bar e ristoranti', compare(st.takings, y, r => !market(r))]];
  const mine = st.takings.filter(t => t.day.startsWith(y)), vs = Object.keys(VEN).filter(v => mine.some(r => r.venue === v));
  return html`<div class="tbar"><button class="iconbtn" aria-label="Anno prima" @click=${() => { st.year--; draw(); }}>${ico('back', 18)}</button><b class="wk mn">${y}</b><button class="iconbtn" aria-label="Anno dopo" @click=${() => { st.year++; draw(); }}>${ico('arrow', 18)}</button></div>
    ${!span.length ? html`<div class="empty">Nessun incasso nel ${y}.</div>` : html`
    <div class="panel mt16"><div class="chh"><b>Incassi per mese, IVA compresa</b>${hasPrev ? html`<span class="leg"><i class="a"></i>${p}<i class="b"></i>${y}</span>` : nothing}</div>
      <div class="gchart" role="img" aria-label="Incassi per mese: i numeri sono nella tabella sotto">${span.map(d => html`<div class="gmo" tabindex="0"><div class="gbs">${hasPrev ? html`<i class="a" style="height:${d.a / max * 100}%"></i>` : nothing}<i class="b" style="height:${d.b / max * 100}%"></i></div><span>${d.n.slice(0, 3)}</span>
        <div class="gtip"><b>${cap(d.n)}</b>${hasPrev ? html`<div>${p}: ${e2(d.a)}</div>` : nothing}<div>${y}: ${e2(d.b)}</div></div></div>`)}</div></div>
    ${all.before ? html`<h2 class="gh2">Confronto alla pari, fino al ${fmtDay(all.last, { day: 'numeric', month: 'long' })}</h2><div class="gtw"><table class="gt"><thead><tr><th></th><th>${p}</th><th>${y}</th><th>Differenza</th><th></th></tr></thead><tbody>${groups.map(([l, c]) => html`<tr><td>${l}</td><td>${eur(c.before)}</td><td><b>${eur(c.now)}</b></td><td>${eur(c.now - c.before)}</td><td>${pct(c.pct)}</td></tr>`)}</tbody></table></div>` : nothing}
    <h2 class="gh2">Mese per mese</h2><div class="gtw"><table class="gt"><thead><tr><th>Mese</th>${vs.map(v => html`<th><i class="vd" style="background:${VEN[v].bg}"></i>${VEN[v].name}</th>`)}<th>${y}</th>${hasPrev ? html`<th>${p}</th>` : nothing}</tr></thead>
      <tbody>${span.map(d => { const mm = `${y}-${String(d.i + 1).padStart(2, '0')}`; return html`<tr><td><button class="lnk" @click=${() => { st.month = mm; st.cview = 'mese'; draw(); }}>${cap(d.n)}</button></td>${vs.map(v => html`<td>${dash(sum(mine.filter(r => r.venue === v && r.day.startsWith(mm)), gross))}</td>`)}<td><b>${dash(d.b)}</b></td>${hasPrev ? html`<td class="mut">${eur(d.a)}</td>` : nothing}</tr>`; })}</tbody>
      <tfoot><tr><td>Totale</td>${vs.map(v => html`<td>${eur(sum(mine.filter(r => r.venue === v), gross))}</td>`)}<td>${eur(sum(mine, gross))}</td>${hasPrev ? html`<td class="mut">${eur(sum(data, d => d.a))}</td>` : nothing}</tr>
        <tr><td>Senza IVA</td>${vs.map(v => html`<td>${eur(sum(columns(mine.filter(r => r.venue === v)), c => c.net))}</td>`)}<td>${eur(sum(columns(mine), c => c.net))}</td>${hasPrev ? html`<td></td>` : nothing}</tr></tfoot></table></div>`}`;
}
function takingsTab() {
  return html`<h1 class="ah">Corrispettivi</h1><div class="tviews">${[['giorno', 'Giorno'], ['mese', 'Mese'], ['anno', 'Anno']].map(([k, l]) => html`<button class=${st.cview === k ? 'on' : ''} @click=${() => { st.cview = k; draw(); }}>${l}</button>`)}</div>
    ${{ giorno: dayView, mese: monthView, anno: yearView }[st.cview]()}`;
}

// ---------------------------------------------------------------- FATTURE
const vatKey = v => (v || '').toUpperCase().replace(/^IT(?=\d{11}$)/, '');
async function importFiles(files) {
  if (!files.length) return;
  const rep = { ok: 0, total: 0, dup: 0, skip: [] };
  await run(async () => {
    const { expand, parseFattura } = await import('./lib/fattura.js'), list = [];
    for (const f of files) {
      try {
        const inner = expand(f.name, new Uint8Array(await f.arrayBuffer()));
        if (!inner.length) rep.skip.push([f.name, 'nessuna fattura dentro lo zip']);
        for (const x of inner) try { list.push(...parseFattura(x.name, x.bytes)); } catch (e) { rep.skip.push([x.name, e.message]); }
      } catch (e) { rep.skip.push([f.name, /\.zip$/i.test(f.name) ? 'zip non leggibile' : e.message]); }
    }
    // la prima volta si chiede qual è la nostra società: serve a scartare le fatture emesse o di altri
    if (list.length && !st.settings.own_vat) {
      const count = new Map(); list.forEach(i => count.set(i.buyer.vat, (count.get(i.buyer.vat) || 0) + 1));
      const [vat] = [...count].sort((a, b) => b[1] - a[1])[0], b = list.find(i => i.buyer.vat === vat).buyer;
      if (!confirm(`Queste fatture sono intestate a ${b.name} (P. IVA ${vat}). È la tua società?\n\nSe confermi, d'ora in poi carico solo quelle intestate a lei.`)) throw new Error('caricamento annullato: controlla di aver scelto le fatture ricevute');
      await store.saveSettings({ own_vat: vat }); st.settings.own_vat = vat;
    }
    const own = vatKey(st.settings.own_vat);
    for (const { buyer, ...i } of list) {
      const label = `${i.supplier.name} n. ${i.number}`;
      if (i.doc_type === 'TD16') { rep.skip.push([label, 'integrazione IVA di una fattura già ricevuta']); continue; }
      if (vatKey(i.supplier.vat) === own) { rep.skip.push([label, 'emessa da voi, non è da pagare']); continue; }
      if (vatKey(buyer.vat) !== own) { rep.skip.push([label, `intestata a ${buyer.name}`]); continue; }
      const old = st.suppliers.find(s => s.vat === i.supplier.vat);
      try { const r = await store.add({ ...i, category: old?.category || '' }); if (r.status === 'duplicate') rep.dup++; else { rep.ok++; rep.total = sum([rep.total, i.total]); } }
      catch (e) { rep.skip.push([label, e.message]); }
    }
    await loadBills();
  });
  if (rep.ok || rep.dup || rep.skip.length) st.report = rep;
  draw();
}
function dropZone() {
  const over = on => e => { e.preventDefault(); e.currentTarget.classList.toggle('over', on); };
  return html`<label class="gdrop" @dragover=${over(true)} @dragleave=${over(false)} @drop=${e => { over(false)(e); importFiles([...e.dataTransfer.files]); }}>
    ${ico('down', 26)}<b>${st.busy ? 'Leggo le fatture…' : 'Carica le fatture elettroniche'}</b><span class="small">Trascina qui i file XML, P7M o lo ZIP scaricato, oppure tocca per sceglierli. Quelle già presenti non si ripetono.</span>
    <input type="file" multiple accept=".xml,.p7m,.zip" ?disabled=${st.busy} @change=${e => { const f = [...e.target.files]; e.target.value = ''; importFiles(f); }}></label>
    ${st.report ? html`<div class="tsum ${st.report.skip.length ? '' : 'ok'}" role="status"><b>${st.report.ok === 1 ? '1 fattura caricata' : `${st.report.ok} fatture caricate`}${st.report.ok ? `, ${e2(st.report.total)}` : ''}${st.report.dup ? ` · ${st.report.dup} già presenti` : ''}${st.report.skip.length ? ` · ${st.report.skip.length} non caricate` : ''}</b>
      ${st.report.skip.map(([n, w]) => html`<div class="li">${n}: ${w}</div>`)}<button class="lnk" @click=${() => { st.report = null; draw(); }}>Chiudi</button></div>` : nothing}`;
}
function payState(i) {
  const d = duesOf(i.id), open = d.filter(x => !x.paid_on);
  if (!open.length) return d.length ? ['Pagata', 'confirmed'] : ['Senza pagamento', 'noshow'];
  if (i.total < 0) return ['Da scalare', 'noshow'];
  if (open.some(x => x.due && x.due < today())) return ['Scaduta', 'pending'];
  return [open.length < d.length ? 'Pagata in parte' : 'Da pagare', 'arrived'];
}
function billsTab() {
  const f = st.f, years = [...new Set(st.invoices.map(i => i.doc_date.slice(0, 4)))], words = f.text.toLowerCase().split(/\s+/).filter(Boolean);
  const list = st.invoices.filter(i => (!f.year || i.doc_date.startsWith(f.year)) && (!f.venue || i.venue === f.venue)
    && (f.status === 'tutte' || (f.status === 'completare' ? incomplete(i) : f.status === 'pagate' ? payState(i)[0] === 'Pagata' : duesOf(i.id).some(d => !d.paid_on)))
    && words.every(w => `${supplier(i.supplier_id).name} ${i.number} ${CATS[i.category] || ''} ${eur(i.total)}`.toLowerCase().includes(w)));
  const set = k => e => { f[k] = e.target.value; draw(); };
  return html`<div class="hrow"><h1 class="ah">Fatture</h1><button class="sbtn" @click=${() => { st.edit = { t: 'new', rate: '22', doc_type: 'TD01', doc_date: today() }; draw(); }}>${ico('plus', 16)} Scrivi a mano</button></div>
    ${dropZone()}
    ${st.invoices.length ? html`<div class="tbar"><input class="tsel grow" type="search" aria-label="Cerca" placeholder="Cerca fornitore, numero o importo" .value=${f.text} @input=${set('text')}>
      <select class="tsel" aria-label="Stato" .value=${f.status} @change=${set('status')}>${[['tutte', 'Tutte'], ['pagare', 'Da pagare'], ['pagate', 'Pagate'], ['completare', 'Da completare']].map(([k, l]) => html`<option value=${k} ?selected=${f.status === k}>${l}</option>`)}</select>
      <select class="tsel" aria-label="Locale" @change=${set('venue')}><option value="">Tutti i locali</option>${Object.entries(VEN_COST).map(([k, l]) => html`<option value=${k} ?selected=${f.venue === k}>${l}</option>`)}</select>
      <select class="tsel" aria-label="Anno" @change=${set('year')}><option value="">Tutti gli anni</option>${years.map(y => html`<option ?selected=${f.year === y}>${y}</option>`)}</select></div>
    <div class="small mt8">${list.length === 1 ? '1 fattura' : `${list.length} fatture`} · totale ${e2(sum(list, i => i.total))} · senza IVA ${e2(sum(list, i => i.taxable))}</div>
    <div class="asec">${list.slice(0, st.more || 100).map(i => { const [l, c] = payState(i);
      return html`<button class="arow inv" @click=${() => openInvoice(i.id)}><div class="tx"><b>${supplier(i.supplier_id).name}</b><div class="small">${i.total < 0 ? 'Nota di credito' : DOC[i.doc_type] || 'Fattura'} ${i.number} del ${dmy(i.doc_date)}</div>
        <div class="flags">${i.venue ? html`<span class="tag plain">${VEN_COST[i.venue]}</span>` : nothing}${i.category !== 'da_definire' ? html`<span class="tag plain">${CATS[i.category]}</span>` : nothing}${incomplete(i) ? html`<span class="tag todo">Da completare</span>` : nothing}</div></div>
        <div class="pr">${e2(i.total)}<br><span class="tag ${c}">${l}</span></div></button>`; })}${list.length ? nothing : html`<div class="small">Nessuna fattura con questi filtri.</div>`}</div>
    ${list.length > (st.more || 100) ? html`<button class="sbtn mt16" @click=${() => { st.more = (st.more || 100) + 200; draw(); }}>Mostra altre</button>` : nothing}` : nothing}`;
}
async function openInvoice(id) {
  const i = invoice(id), s = supplier(i.supplier_id);
  st.edit = { t: 'inv', id, venue: i.venue || '', category: i.category, note: i.note, remember: s.category === 'da_definire' || !s.venue, dues: duesOf(id).map(d => ({ ...d, txt: inp(d.amount) })), gone: [], extra: null };
  draw();
  try { const x = await store.invoiceExtra(id); if (st.edit?.id === id) { st.edit.extra = x; draw(); } } catch (e) { toast('Errore: ' + e.message); }
}
async function saveInvoice() {
  const e = st.edit, i = invoice(e.id);
  for (const d of e.dues) { d.amount = num(d.txt); if (d.amount === null) { toast('Controlla gli importi delle scadenze.'); return; } }
  await run(async () => {
    await store.saveInvoice(e.id, { venue: e.venue || null, category: e.category, note: e.note.trim() });
    for (const { txt, ...d } of e.dues) await store.saveDue(d);
    for (const id of e.gone) await store.delDue(id);
    if (e.remember && e.venue && e.category !== 'da_definire') { // vale per le prossime e per quelle ancora da completare
      await store.saveSupplier(i.supplier_id, { venue: e.venue, category: e.category });
      await store.classify(i.supplier_id, { venue: e.venue, category: e.category });
    }
    await loadBills(); st.edit = null;
  }, 'Salvato ✓');
}
const catSelect = (val, on) => html`<label class="field"><span class="label">Categoria di spesa</span><select @change=${on}>${Object.entries(CATS).map(([k, l]) => html`<option value=${k} ?selected=${val === k}>${l}</option>`)}</select></label>`;
const venueChips = (val, on) => html`<div class="opick">${Object.entries(VEN_COST).map(([k, l]) => html`<button type="button" aria-pressed=${val === k} class=${val === k ? 'on' : ''} @click=${() => { on(k); draw(); }}>${l}</button>`)}</div>`;
function invoiceForm(e) {
  const i = invoice(e.id), s = supplier(i.supplier_id), lines = e.extra?.lines || [];
  return html`<h2>${s.name}</h2><div class="small">${DOC[i.doc_type] || 'Fattura'} ${i.number} del ${dmy(i.doc_date)}${s.vat ? ` · P. IVA ${s.vat}` : ''}</div>
    <div class="kv"><span>Imponibile ${e2(i.taxable)} · IVA ${e2(i.tax)}</span><b>${e2(i.total)}</b></div>
    <div class="mform"><div class="label mt8">Per quale locale</div>${venueChips(e.venue, k => { e.venue = k; })}
      ${catSelect(e.category, ev => { e.category = ev.target.value; draw(); })}
      <label class="ck"><input type="checkbox" .checked=${e.remember} @change=${ev => { e.remember = ev.target.checked; }}> Ricorda locale e categoria per questo fornitore: valgono per le prossime fatture e per quelle da completare</label>
      <div class="label mt8">Pagamenti</div>
      ${e.dues.map(d => html`<div class="duel"><label><span class="small">Scadenza</span><input type="date" class="tin" .value=${d.due || ''} @change=${ev => { d.due = ev.target.value || null; }}></label>
        <label><span class="small">Importo</span><input class="tin" inputmode="decimal" .value=${d.txt} @input=${ev => { d.txt = ev.target.value; }}></label>
        <label><span class="small">Pagata il</span><input type="date" class="tin" .value=${d.paid_on || ''} @change=${ev => { d.paid_on = ev.target.value || null; }}></label>
        <button type="button" class="iconbtn sm" aria-label="Togli pagamento" @click=${() => { e.dues = e.dues.filter(x => x !== d); if (d.id) e.gone.push(d.id); draw(); }}>${ico('trash', 14)}</button>
        ${d.method ? html`<div class="small wide">${METHOD[d.method] || d.method}${AUTO.includes(d.method) ? ': lo incassa il fornitore dalla banca' : ''}${d.iban ? ` · IBAN ${d.iban}` : ''}</div>` : nothing}</div>`)}
      <button type="button" class="sbtn" style="justify-self:start" @click=${() => { e.dues.push({ invoice_id: i.id, due: null, txt: '', paid_on: null }); draw(); }}>${ico('plus', 14)} Aggiungi rata</button>
      <label class="field"><span class="label">Note</span><textarea rows="2" .value=${e.note} @input=${ev => { e.note = ev.target.value; }}></textarea></label>
      ${lines.length ? html`<details><summary class="ck">Righe della fattura (${lines.length})</summary><div class="gtw"><table class="gt lines2"><tbody>${lines.map(l => html`<tr><td>${l.text}</td><td>${l.qty ? `${String(l.qty).replace('.', ',')} ${l.unit || ''}` : ''}</td><td>${eur(l.total)}</td></tr>`)}</tbody></table></div></details>` : nothing}</div>
    <div class="actions stick"><button class="btn btn-line" ?disabled=${st.busy} @click=${async () => { if (confirm(`Eliminare la fattura ${i.number} di ${s.name}?`) && await run(async () => { await store.delInvoice(i.id); await loadBills(); st.edit = null; }, 'Eliminata')) draw(); }}>Elimina</button>
      ${e.extra?.xml ? html`<button class="btn btn-line" @click=${() => saveFile(e.extra.xml.replace(/^(<\?xml[^>]*encoding\s*=\s*["'])[\w-]+/i, '$1UTF-8'), (i.file_name || 'fattura.xml').replace(/\.p7m$/i, ''), 'application/xml')}>Scarica XML</button>` : nothing}
      <button class="btn btn-k" ?disabled=${st.busy} @click=${saveInvoice}>Salva</button></div>`;
}
async function saveNew(ev) {
  ev.preventDefault();
  const e = st.edit, f = Object.fromEntries(new FormData(ev.target)), total = num(f.total);
  if (!total || total < 0) { toast('Scrivi il totale.'); return; }
  const mixed = f.rate === 'mista', taxable = mixed ? num(f.taxable) : net(total, Number(f.rate)), sg = f.doc_type === 'TD04' ? -1 : 1;
  if (taxable === null || (mixed && !taxable) || taxable > total) { toast("Controlla l'imponibile."); return; }
  const old = st.suppliers.find(s => s.name.toLowerCase() === f.name.trim().toLowerCase());
  let res;
  const done = await run(async () => {
    res = await store.add({ supplier: { name: f.name, vat: old?.vat || null }, doc_type: f.doc_type, number: f.number || 'senza numero', doc_date: f.doc_date, total: total * sg, taxable: taxable * sg, tax: sum([total, -taxable]) * sg,
      vat_lines: mixed ? [] : [{ rate: Number(f.rate), nature: '', taxable: taxable * sg, tax: sum([total, -taxable]) * sg }], source: 'manuale', venue: e.venue || '', category: f.category === 'da_definire' ? '' : f.category,
      dues: [{ due: f.due || null, amount: total * sg, paid_on: f.paid_on || null }] });
    await loadBills();
  });
  if (!done) return;
  if (res.status === 'duplicate') toast('Questa fattura c\'è già: stesso fornitore, numero e data.'); else { st.edit = null; toast('Salvata ✓'); }
}
function newForm(e) {
  return html`<h2>Nuova spesa</h2><div class="small">Per affitti, ricevute o fatture che non hai in formato elettronico.</div>
    <form class="mform mt8" @submit=${saveNew}>
      <label class="field"><span class="label">Fornitore</span><input name="name" list="forn" required autocomplete="off"></label><datalist id="forn">${st.suppliers.map(s => html`<option value=${s.name}></option>`)}</datalist>
      <div class="two"><label class="field"><span class="label">Tipo</span><select name="doc_type"><option value="TD01">Fattura</option><option value="TD04">Nota di credito</option><option value="ALTRO">Altro costo</option></select></label>
        <label class="field"><span class="label">Numero</span><input name="number"></label></div>
      <div class="two"><label class="field"><span class="label">Data</span><input name="doc_date" type="date" required .value=${e.doc_date}></label>
        <label class="field"><span class="label">Totale, IVA compresa</span><input name="total" inputmode="decimal" required placeholder="0,00"></label></div>
      <div class="two"><label class="field"><span class="label">IVA</span><select name="rate" @change=${ev => { e.rate = ev.target.value; draw(); }}>${[['22', '22%'], ['10', '10%'], ['5', '5%'], ['4', '4%'], ['0', 'Senza IVA'], ['mista', 'Più aliquote']].map(([k, l]) => html`<option value=${k}>${l}</option>`)}</select></label>
        ${e.rate === 'mista' ? html`<label class="field"><span class="label">Imponibile</span><input name="taxable" inputmode="decimal" required placeholder="0,00"></label>` : nothing}</div>
      <div class="two"><label class="field"><span class="label">Scadenza</span><input name="due" type="date"></label><label class="field"><span class="label">Già pagata il</span><input name="paid_on" type="date"></label></div>
      <label class="field"><span class="label">Categoria di spesa</span><select name="category">${Object.entries(CATS).reverse().map(([k, l]) => html`<option value=${k}>${l}</option>`)}</select></label>
      <div class="label mt8">Per quale locale</div>${venueChips(e.venue, k => { e.venue = k; })}
      <div class="actions"><button class="btn btn-k" ?disabled=${st.busy}>Salva</button></div></form>`;
}

// ---------------------------------------------------------------- SCADENZE
const setPaid = (d, on) => !on && d.riba_id ? C.undo({ id: d.riba_id }) : run(async () => { await store.saveDue({ id: d.id, paid_on: on }); await loadBills(); }, on ? `Segnata come ${d.amount < 0 ? 'scalata' : 'pagata'} ✓` : 'Rimessa tra quelle da pagare');
function dueRow(d) {
  const i = invoice(d.invoice_id); if (!i) return nothing;
  const late = !d.paid_on && d.due && d.due < today();
  return html`<div class="arow duer"><div class="gdd ${late ? 'late' : ''}">${d.due ? html`<b>${Number(d.due.slice(8))}</b><span>${MONTHS[Number(d.due.slice(5, 7)) - 1].slice(0, 3)}</span>` : html`<b>?</b>`}</div>
    <button class="tx" @click=${() => openInvoice(i.id)}><b>${supplier(i.supplier_id).name}</b><div class="small">${i.total < 0 ? 'Nota di credito' : DOC[i.doc_type] || 'Fattura'} ${i.number} del ${dmy(i.doc_date)}${d.method ? ` · ${METHOD[d.method] || d.method}` : ''}${AUTO.includes(d.method) ? ', addebito dalla banca' : ''}${d.paid_on ? ` · pagata il ${dmy(d.paid_on)}${d.riba_id ? ' con RiBa' : ''}` : ''}</div></button>
    <div class="pr">${e2(d.amount)}</div>
    ${d.paid_on ? html`<button class="sbtn" ?disabled=${st.busy} @click=${() => setPaid(d, null)}>Annulla</button>` : html`<button class="sbtn green" ?disabled=${st.busy} @click=${() => setPaid(d, today())}>${ico('check', 16)} ${d.amount < 0 ? 'Scalata' : 'Pagata'}</button>`}</div>`;
}
function duesTab() {
  const t = today(), du = openDues(), pos = du.filter(d => d.amount >= 0), w = addDays(t, 7), m = addDays(t, 30);
  const G = [['Scadute', pos.filter(d => d.due && d.due < t)], ['Entro 7 giorni', pos.filter(d => d.due >= t && d.due <= w)], ['Entro 30 giorni', pos.filter(d => d.due > w && d.due <= m)], ['Più avanti', pos.filter(d => d.due > m)], ['Senza scadenza', pos.filter(d => !d.due)], ['Note di credito da scalare', du.filter(d => d.amount < 0)]];
  const paid = st.dues.filter(d => d.paid_on).sort((a, b) => b.paid_on.localeCompare(a.paid_on) || b.id - a.id);
  return html`<h1 class="ah">Scadenze</h1><div class="tviews">${[['aperte', 'Da pagare'], ['riba', 'RiBa della banca'], ['pagate', 'Pagate']].map(([k, l]) => html`<button class=${st.dview === k ? 'on' : ''} @click=${() => { st.dview = k; draw(); }}>${l}</button>`)}</div>
    ${st.dview === 'riba' ? C.ribaView() : html`${st.dview === 'pagate' ? html`<div class="asec">${paid.slice(0, 100).map(dueRow)}${paid.length ? nothing : html`<div class="small">Ancora nessun pagamento registrato.</div>`}</div>`
      : du.length ? G.filter(([, l]) => l.length).map(([n, l]) => html`<div class="asec"><div class="asec-h"><b>${n}</b><span style="flex:1"></span><b>${e2(sum(l, d => d.amount))}</b></div>${l.map(dueRow)}</div>`) : html`<div class="empty">Niente da pagare.</div>`}
    <div class="small mt16">«Pagata» segna la data di oggi; per scriverne un'altra apri la fattura. Il pagamento lo fai tu dalla banca: qui si tiene solo il conto.</div>`}`;
}

// ---------------------------------------------------------------- FORNITORI
function suppliersTab() {
  const y = today().slice(0, 4), rows = st.suppliers.map(s => { const inv = st.invoices.filter(i => i.supplier_id === s.id), ids = new Set(inv.map(i => i.id)); return { s, n: inv.length, year: sum(inv.filter(i => i.doc_date.startsWith(y)), i => i.taxable), due: sum(st.dues.filter(d => !d.paid_on && ids.has(d.invoice_id)), d => d.amount) }; }).sort((a, b) => b.year - a.year || a.s.name.localeCompare(b.s.name));
  return html`<h1 class="ah">Fornitori</h1>${rows.length ? html`<div class="small">Si aggiungono da soli quando carichi una fattura. Tocca un nome per scegliere locale, categoria e giorni di pagamento.</div>
    <div class="gtw"><table class="gt"><thead><tr><th>Fornitore</th><th>Categoria</th><th>Fatture</th><th>Acquisti ${y}, senza IVA</th><th>Da pagare</th></tr></thead>
    <tbody>${rows.map(r => html`<tr><td><button class="lnk" @click=${() => { st.edit = { t: 'sup', ...r.s, n: r.n }; draw(); }}>${r.s.name}</button></td><td class="l">${r.s.category === 'da_definire' ? '–' : CATS[r.s.category]}</td><td>${r.n}</td><td>${eur(r.year)}</td><td>${eur(r.due)}</td></tr>`)}</tbody></table></div>` : html`<div class="empty">I fornitori compaiono qui quando carichi le prime fatture.</div>`}`;
}
function supplierForm(e) {
  return html`<h2>${e.name}</h2>${e.vat ? html`<div class="small">P. IVA ${e.vat}</div>` : nothing}
    <form class="mform mt8" @submit=${ev => { ev.preventDefault(); if (!e.name.trim()) return; run(async () => { await store.saveSupplier(e.id, { name: e.name.trim(), venue: e.venue || null, category: e.category, pay_days: e.pay_days === '' || e.pay_days == null ? null : Number(e.pay_days), note: e.note }); await loadBills(); st.edit = null; }, 'Salvato ✓'); }}>
      <label class="field"><span class="label">Nome</span><input required .value=${e.name} @input=${ev => { e.name = ev.target.value; }}></label>
      <div class="label mt8">Locale proposto per le nuove fatture</div>${venueChips(e.venue, k => { e.venue = e.venue === k ? null : k; })}
      ${catSelect(e.category, ev => { e.category = ev.target.value; })}
      <label class="field"><span class="label">Giorni di pagamento, se la fattura non indica la scadenza</span><input type="number" min="0" max="365" .value=${e.pay_days ?? ''} @input=${ev => { e.pay_days = ev.target.value; }}></label>
      <label class="field"><span class="label">Note (contatto, agente, giorno di consegna)</span><textarea rows="2" .value=${e.note} @input=${ev => { e.note = ev.target.value; }}></textarea></label>
      <div class="actions">${e.n ? nothing : html`<button type="button" class="btn btn-line" @click=${() => { if (confirm(`Eliminare ${e.name}?`)) run(async () => { await store.delSupplier(e.id); await loadBills(); st.edit = null; }, 'Eliminato'); }}>Elimina</button>`}<button class="btn btn-k" ?disabled=${st.busy}>Salva</button></div></form>`;
}

// ---------------------------------------------------------------- SICUREZZA
async function loadMfa() { const { data } = await sb.auth.mfa.listFactors(); const f = data?.totp?.find(x => x.status === 'verified'); st.mfa = { on: !!f, id: f?.id, all: data?.all || [], setup: null }; }
async function mfaStart() {
  await run(async () => {
    // tentativi lasciati a metà: si ricomincia da capo
    for (const f of st.mfa.all.filter(x => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', issuer: "MAMA'S Gestione", friendlyName: 'telefono' }); if (error) throw error;
    st.mfa.setup = { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
  });
}
async function mfaCheck(ev, id) {
  ev.preventDefault(); const code = new FormData(ev.target).get('code').replace(/\s/g, ''), form = ev.target;
  if (st.busy) return false;
  st.busy = true; st.loginErr = ''; draw();
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: id, code });
  st.busy = false; if (error) { st.loginErr = 'Codice non valido. Aspetta quello nuovo e riprova.'; form.reset(); draw(); return false; }
  return true;
}
const codeField = () => html`<label class="field"><span class="label">Codice di 6 cifre</span><input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" required></label>${st.loginErr ? html`<div class="errmsg">${st.loginErr}</div>` : nothing}`;
const backup = () => run(async () => {
  const [{ xlsx }, { zipSync, strToU8 }, { monthSheet }, inv] = await Promise.all([import('./lib/xlsx.js'), import('fflate'), import('./lib/gstExport.js'), store.fullInvoices(), loadTakings(), loadBills(), C.loadRiba(), C.loadPay()]);
  const more = C.backupData(), b = r => r.map(x => ({ b: x })), months = [...new Set(st.takings.map(t => t.day.slice(0, 7)))], who = id => st.suppliers.find(s => s.id === id)?.name || '';
  const book = xlsx([...months.map(m => monthSheet(m, st.takings.filter(t => t.day.startsWith(m)))),
    { name: 'Fatture', widths: [32, 16, 13, 13, 13, 13, 18, 22], rows: [b(['Fornitore', 'Numero', 'Data', 'Imponibile', 'IVA', 'Totale', 'Locale', 'Categoria']), ...inv.map(i => [who(i.supplier_id), i.number, { d: i.doc_date }, i.taxable, i.tax, i.total, VEN_COST[i.venue], CATS[i.category]])] },
    { name: 'Scadenze', widths: [32, 16, 13, 13, 13], rows: [b(['Fornitore', 'Fattura', 'Scadenza', 'Importo', 'Pagata il']), ...st.dues.map(d => { const i = inv.find(x => x.id === d.invoice_id); return [who(i?.supplier_id), i?.number, d.due && { d: d.due }, d.amount, d.paid_on && { d: d.paid_on }]; })] },
    { name: 'Fornitori', widths: [32, 18, 22, 18, 40], rows: [b(['Fornitore', 'P. IVA', 'Categoria', 'Locale', 'Note']), ...st.suppliers.map(s => [s.name, s.vat, CATS[s.category], VEN_COST[s.venue], s.note])] }, ...more.sheets]);
  const files = { "Gestione MAMA'S.xlsx": book, 'dati-completi.json': strToU8(JSON.stringify({ del: new Date().toISOString(), corrispettivi: st.takings, fornitori: st.suppliers, fatture: inv.map(({ xml, ...i }) => i), scadenze: st.dues, ...more.json })) };
  for (const i of inv) if (i.xml) files[`fatture/${i.doc_date} ${i.id} ${(i.file_name || 'fattura.xml').replace(/\.p7m$/i, '').replace(/[\\/]/g, '-')}`] = strToU8(i.xml.replace(/^(<\?xml[^>]*encoding\s*=\s*["'])[\w-]+/i, '$1UTF-8'));
  saveFile(zipSync(files), `Copia Gestione MAMA'S ${today()}.zip`, 'application/zip');
  st.settings.last_backup_at = new Date().toISOString(); await store.saveSettings({ last_backup_at: st.settings.last_backup_at });
}, 'Copia scaricata ✓ Conservala in un posto sicuro');
function safeTab() {
  const m = st.mfa || {}, su = m.setup;
  return html`<h1 class="ah">Sicurezza</h1>
    <div class="panel"><b>Verifica in due passaggi</b> ${m.on ? html`<span class="tag confirmed">Attiva</span>` : nothing}
      ${m.on ? html`<p class="small mt8">Per aprire la Gestione, oltre alla password, serve il codice dell'app sul tuo telefono. Se cambi telefono, prima disattivala qui e poi riattivala su quello nuovo.</p>
        <button class="sbtn mt8" ?disabled=${st.busy} @click=${() => { if (confirm('Disattivare la verifica in due passaggi? Per entrare basterà la password.')) run(async () => { const { error } = await sb.auth.mfa.unenroll({ factorId: m.id }); if (error) throw error; await loadMfa(); }, 'Disattivata'); }}>Disattiva</button>`
      : su ? html`<ol class="gsteps small"><li>Installa sul telefono Google Authenticator, o usa l'app Password dell'iPhone.</li><li>Inquadra questo codice con l'app.</li><li>Scrivi qui il numero di 6 cifre che compare.</li></ol>
        <div class="two mfa"><img class="qr" src=${su.qr} alt="Codice QR per l'app"><div><div class="small">Non riesci a inquadrarlo? Scrivi questa chiave nell'app:</div><code>${su.secret}</code></div></div>
        <form class="form mt8" @submit=${async e => { if (await mfaCheck(e, su.id)) { await loadMfa(); toast('Verifica in due passaggi attiva ✓'); } }}>${codeField()}<button class="btn btn-k" ?disabled=${st.busy}>Attiva</button></form>`
      : html`<p class="small mt8">Se qualcuno scopre la tua password, senza il tuo telefono non entra comunque qui. Vale per il tuo accesso: Antonella la attiva dal suo.</p><button class="sbtn k mt8" ?disabled=${st.busy} @click=${mfaStart}>Attiva</button>`}</div>
    <div class="panel mt16"><b>Copia di sicurezza</b><p class="small mt8">Un file ZIP con tutto: un Excel leggibile, le fatture originali senza allegati e i dati completi. Una volta al mese è una buona abitudine: te lo ricordo nel riepilogo.</p>
      ${st.settings.last_backup_at ? html`<p class="small">Ultima copia: ${dmy(st.settings.last_backup_at.slice(0, 10))}</p>` : nothing}<button class="sbtn k mt8" ?disabled=${st.busy} @click=${backup}>${ico('down', 16)} Scarica la copia</button></div>
    <div class="panel mt16"><b>La tua società</b><p class="small mt8">Serve a riconoscere le fatture ricevute. Si compila da sola al primo caricamento.</p>
      <form class="tbar" @submit=${e => { e.preventDefault(); const v = new FormData(e.target).get('v').trim().toUpperCase(); run(async () => { await store.saveSettings({ own_vat: v }); st.settings.own_vat = v; }, 'Salvato ✓'); }}><input class="tin" name="v" aria-label="Partita IVA" placeholder="P. IVA" .value=${st.settings.own_vat || ''}><button class="sbtn">Salva</button></form></div>`;
}

// ---------------------------------------------------------------- shell
const TABS = [['riepilogo', 'Riepilogo', 'home', homeTab], ['corrispettivi', 'Corrispettivi', 'euro', takingsTab], ['fatture', 'Fatture', 'edit', billsTab], ['scadenze', 'Scadenze', 'cal', duesTab], ['fornitori', 'Fornitori', 'store', suppliersTab], ['dipendenti', 'Dipendenti', 'user', () => C.payTab()], ['bilancio', 'Mini bilancio', 'chart', () => C.balanceTab()], ['sicurezza', 'Sicurezza', 'gear', safeTab]];
const C = conti({ st, run, toast, draw, today, saveFile, XLSX, supplier, invoice, openInvoice, loadBills, shiftMonth });
const WRITE = ['new', 'pay', 'line']; // qui un tocco fuori non deve far perdere quello che si è scritto
const close = () => { st.edit = null; draw(); };
function draw() {
  if (st.me === undefined) { render(html`<div class="skeleton">Un attimo…</div>`, $app); return; }
  const out = html`<a href="#" @click=${e => { e.preventDefault(); logout(); }}>Esci</a>`;
  if (!st.me) { render(loginView(st, draw, start, 'Gestione'), $app); return; }
  if (!st.gate?.ok) {
    render(st.gate?.listed && st.gate.mfa ? html`<div class="login"><img src="img/logo_mamas_k.png" alt="MAMA'S"><p class="center" style="margin-bottom:14px">Apri l'app sul telefono e scrivi il codice.</p>
        <form class="form" @submit=${async e => { if (await mfaCheck(e, st.mfa?.id)) start(); }}>${codeField()}<button class="btn btn-k" ?disabled=${st.busy}>Entra</button></form><p class="center small mt16">${out}</p></div>`
      : html`<div class="login center"><img src="img/logo_mamas_k.png" alt="MAMA'S"><p>${st.err ? `Non riesco ad aprire la Gestione: ${st.err}` : 'Questo utente non ha accesso alla Gestione.'}</p><p class="small mt16"><a href="admin.html">Vai all'admin</a> · ${out}</p></div>`, $app);
    return;
  }
  const tab = TABS.find(t => t[0] === st.tab) || TABS[0], late = st.ready ? openDues().filter(d => d.due && d.due < today() && d.amount > 0).length : 0, e = st.edit;
  render(html`<div class="adm"><aside><img src="img/logo_mamas_iv.png" alt="MAMA'S"><div class="label" style="color:var(--soft);margin:6px 0 18px">Gestione</div>
      ${TABS.map(([k, l, i]) => html`<a href="#${k}" class=${tab[0] === k ? 'on' : ''}>${ico(i, 18)} ${l}${k === 'scadenze' && late ? html`<em class="nb" aria-label="${late} scadute">${late}</em>` : nothing}</a>`)}
      <span style="flex:1"></span><a href="admin.html">${ico('menu', 18)} Vai all'admin</a><a href="#" @click=${ev => { ev.preventDefault(); logout(); }}>${ico('logout', 18)} Esci</a></aside>
    <main>${st.ready ? tab[3]() : html`<div class="skeleton">${st.err ? `Errore: ${st.err}` : 'Carico…'}</div>`}</main></div>
    ${e ? html`<div class="modal top" @click=${ev => { if (ev.target === ev.currentTarget && !WRITE.includes(e.t)) close(); }}><div class="box wide nobox aform" role="dialog" aria-modal="true"><button class="iconbtn sm x" aria-label="Chiudi" @click=${close}>${ico('close', 14)}</button>${{ inv: invoiceForm, new: newForm, sup: supplierForm, ...C.forms }[e.t](e)}</div></div>` : nothing}
    ${st.toast ? html`<div class="toast" role="status">${st.toast}</div>` : nothing}`, $app);
}
window.addEventListener('hashchange', e => {
  const next = location.hash.slice(1) || 'riepilogo';
  if (st.dirty && st.tab === 'corrispettivi' && next !== 'corrispettivi') {
    if (!confirm('Ci sono importi non salvati. Vuoi lasciarli perdere?')) { history.replaceState(null, '', '#corrispettivi'); return; }
    openDay(st.day, true);
  }
  st.tab = next; st.edit = null; st.report = null; st.report2 = null; draw(); window.scrollTo(0, 0);
});
window.addEventListener('beforeunload', e => { if (st.dirty) e.preventDefault(); });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && st.edit && !WRITE.includes(st.edit.t)) close(); });
async function start() {
  st.me = await currentProfile(); st.err = '';
  if (st.me) try {
    st.gate = await store.me();
    if (st.gate.listed) await loadMfa();
    if (st.gate.ok) { draw(); await loadAll(); }
  } catch (e) { st.err = e.message || String(e); }
  draw();
}
draw();
start().catch(e => { console.error(e); st.me = null; draw(); });
