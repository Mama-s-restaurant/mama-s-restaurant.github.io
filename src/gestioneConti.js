// Area Gestione: RiBa della banca, dipendenti e mini bilancio. Stato e strumenti arrivano da gestione.js
import { html, nothing } from 'lit-html';
import { ico, cap, addDays } from './lib/util.js';
import { store } from './lib/gstStore.js';
import { DOC, METHOD, MONTHS, sum, num, eur, inp, dmy, monthName } from './lib/gst.js';
import { matchAll, sameName } from './lib/riba.js';
import { EMPTY, mergeMonth, personnel, split } from './lib/paghe.js';
import { LINES, balance, cellOf, gaps, monthsOf } from './lib/bilancio.js';

export function conti({ st, run, toast, draw, today, saveFile, XLSX, supplier, invoice, openInvoice, loadBills, shiftMonth }) {
  const e2 = n => `€ ${eur(n)}`, e0 = n => `€ ${eur(n, 0)}`, dash = n => Number(n) ? eur(n) : '–', many = (n, a, b) => n === 1 ? `1 ${a}` : `${n} ${b}`;
  const drop = (title, text, onFiles) => { // riquadro per i PDF, uguale a quello delle fatture
    const over = on => e => { e.preventDefault(); e.currentTarget.classList.toggle('over', on); };
    return html`<label class="gdrop" @dragover=${over(true)} @dragleave=${over(false)} @drop=${e => { over(false)(e); onFiles([...e.dataTransfer.files]); }}>${ico('down', 26)}<b>${st.busy ? 'Un attimo…' : title}</b><span class="small">${text}</span>
      <input type="file" multiple accept=".pdf,application/pdf" ?disabled=${st.busy} @change=${e => { const f = [...e.target.files]; e.target.value = ''; onFiles(f); }}></label>`;
  };
  async function readPdfs(files, read) { // legge ogni PDF nel browser; quelli non riusciti finiscono nell'elenco con il motivo
    const { pdfPages } = await import('./lib/pdfText.js'), bad = [];
    for (const f of files) try { await read(await pdfPages(new Uint8Array(await f.arrayBuffer())), f); } catch (e) { bad.push([f.name, e.message]); }
    return bad;
  }
  const report = () => st.report2 ? html`<div class="tsum ${st.report2.bad.length ? '' : 'ok'}" role="status"><b>${st.report2.text}</b>${st.report2.bad.map(([n, w]) => html`<div class="li">${n}: ${w}</div>`)}<button class="lnk" @click=${() => { st.report2 = null; draw(); }}>Chiudi</button></div>` : nothing;

  // -------------------------------------------------------------- RIBA
  const loadRiba = async () => { st.riba = await store.riba(); };
  async function importRiba(files) {
    if (!files.length) return;
    let read = 0, fresh = 0, tot = 0, bad = [];
    await run(async () => {
      const { readRiba } = await import('./lib/riba.js');
      bad = await readPdfs(files, async pages => { const r = readRiba(pages), got = await store.addRiba(r.list); read += r.list.length; fresh += got.length; tot = sum([tot, r.total]); });
      await loadRiba();
    });
    st.report2 = { text: read ? `${many(read, 'pagamento letto', 'pagamenti letti')}, ${e2(tot)}: i conti tornano con il totale della banca${fresh < read ? ` · ${read - fresh} già presenti` : ''}` : 'Non ho caricato niente', bad }; draw();
  }
  const linked = r => st.dues.filter(d => d.riba_id === r.id);
  const name = d => supplier(invoice(d.invoice_id)?.supplier_id).name;
  const free = () => st.dues.filter(d => !d.riba_id).map(d => { const i = invoice(d.invoice_id); return { ...d, amount: Number(d.amount), supplier_id: i?.supplier_id, number: i?.number, name: name(d) }; });
  let memo = {};
  function matches() { // si rifà solo quando cambiano RiBa, fatture o scadenze
    if (memo.a === st.riba && memo.b === st.dues && memo.c === st.invoices && memo.d === st.suppliers) return memo.out;
    const busy = new Set(st.dues.map(d => d.riba_id).filter(Boolean)), known = {};
    for (const r of st.riba) { const l = linked(r); if (l.length) known[r.payee] = invoice(l[0].invoice_id)?.supplier_id; }
    memo = { a: st.riba, b: st.dues, c: st.invoices, d: st.suppliers, out: matchAll(st.riba.filter(r => !r.skip && !busy.has(r.id)).map(r => ({ ...r, amount: Number(r.amount) })), free(), known) };
    return memo.out;
  }
  const confirmRiba = list => run(async () => { await store.ribaConfirm(list.map(m => ({ riba: m.riba.id, dues: m.dues }))); await loadBills(); }, list.length === 1 ? 'Segnata pagata ✓' : `${list.length} RiBa confermate ✓`);
  const undo = r => run(async () => { await store.ribaUndo(r.id); await Promise.all([loadBills(), loadRiba()]); }, 'Rimessa da abbinare');
  const billLine = d => { const i = invoice(d.invoice_id); return html`<div class="rfat"><button class="lnk" @click=${() => openInvoice(i.id)}>${name(d)}</button><span class="small">${i.total < 0 ? 'Nota di credito' : DOC[i.doc_type] || 'Fattura'} ${i.number} del ${dmy(i.doc_date)}${d.due ? ` · scade il ${dmy(d.due)}` : ''}</span><b>${e2(d.amount)}</b></div>`; };
  function ribaView() {
    const all = matches(), T = { sicura: ['Sicura', 'confirmed'], controllare: ['Da controllare', 'pending'], nessuna: ['Fattura non trovata', 'noshow'] };
    const sure = all.filter(m => m.level === 'sicura'), done = st.riba.filter(r => r.skip || linked(r).length);
    return html`${drop('Carica il PDF delle RiBa pagate', 'È il documento «Portafoglio – Disposizioni pagate» della banca. Si legge qui nel browser: il file non viene spedito né conservato.', importRiba)}${report()}
      ${all.length ? html`<div class="daytot"><div><span class="small">Da abbinare</span><b>${all.length} RiBa · ${e2(sum(all, m => m.riba.amount))}</b></div>${sure.length ? html`<button class="sbtn green" ?disabled=${st.busy} @click=${() => confirmRiba(sure)}>${ico('check', 16)} Conferma ${sure.length === 1 ? 'la sicura' : `le ${sure.length} sicure`}</button>` : nothing}</div>
        ${['sicura', 'controllare', 'nessuna'].map(l => all.filter(m => m.level === l).map(m => { const du = m.dues.map(id => st.dues.find(d => d.id === id)), r = m.riba;
          return html`<div class="rcard"><div class="rh"><div><b>${r.payee || 'Beneficiario non indicato'}</b><div class="small">Pagata il ${dmy(r.paid_on)}${r.cause ? ` · ${r.cause}` : ''}</div></div><div class="pr">${e2(r.amount)}<br><span class="tag ${T[l][1]}">${T[l][0]}</span></div></div>
            ${du.map(billLine)}<div class="small">${m.why}.${l === 'nessuna' && !du.length ? ' Se la fattura non è ancora in Gestione, caricala: l\'abbinamento si rifà da solo.' : ''}${du.some(d => d.paid_on) ? ' Era già segnata pagata: resta la data della banca.' : ''}</div>
            <div class="rb">${l === 'nessuna' ? nothing : html`<button class="sbtn green" ?disabled=${st.busy} @click=${() => confirmRiba([m])}>${ico('check', 16)} Conferma</button>`}<button class="sbtn" @click=${() => { st.edit = { t: 'riba', riba: r, pick: new Set(m.dues), text: '' }; draw(); }}>Scegli le fatture</button>
              ${l === 'nessuna' ? html`<button class="sbtn" ?disabled=${st.busy} @click=${() => run(async () => { await store.ribaSkip(r.id, true); await loadRiba(); }, 'Segnata senza fattura')}>Senza fattura</button>` : nothing}</div></div>`; }))}` : st.riba.length ? html`<div class="empty">Tutte le RiBa sono abbinate.</div>` : nothing}
      ${done.length ? html`<div class="asec"><div class="asec-h"><b>Già sistemate</b></div>${done.slice(0, 100).map(r => { const l = linked(r), diff = r.skip ? 0 : sum([r.amount, -sum(l, d => d.amount)]);
        return html`<div class="arow duer"><div class="gdd"><b>${Number(r.paid_on.slice(8))}</b><span>${MONTHS[Number(r.paid_on.slice(5, 7)) - 1].slice(0, 3)}</span></div><div class="tx"><b>${r.payee}</b><div class="small">${r.skip ? 'Senza fattura' : l.map(d => `${name(d)} n. ${invoice(d.invoice_id)?.number}`).join(' + ')}${diff ? html` · <b>differenza ${e2(diff)}</b>` : nothing}</div></div><div class="pr">${e2(r.amount)}</div><button class="sbtn" ?disabled=${st.busy} @click=${() => undo(r)}>Annulla</button></div>`; })}</div>` : nothing}`;
  }
  function ribaForm(e) {
    const r = e.riba, words = e.text.toLowerCase().split(/\s+/).filter(Boolean), list = free().filter(d => e.pick.has(d.id) || (words.length ? words.every(w => `${d.name} ${d.number} ${eur(d.amount)}`.toLowerCase().includes(w)) : sameName(r.payee, d.name)) && (!d.paid_on || words.length))
      .sort((a, b) => e.pick.has(b.id) - e.pick.has(a.id) || (a.due || '9').localeCompare(b.due || '9')).slice(0, 60);
    const tot = sum(free().filter(d => e.pick.has(d.id)), d => d.amount), diff = sum([r.amount, -tot]);
    return html`<h2>${r.payee}</h2><div class="small">RiBa pagata il ${dmy(r.paid_on)}${r.cause ? ` · ${r.cause}` : ''}</div><div class="kv"><span>Importo pagato dalla banca</span><b>${e2(r.amount)}</b></div>
      <input class="tsel" style="width:100%" type="search" aria-label="Cerca una fattura" placeholder="Cerca fornitore, numero o importo" .value=${e.text} @input=${ev => { e.text = ev.target.value; draw(); }}>
      <div class="mt8">${list.map(d => { const i = invoice(d.invoice_id); return html`<label class="rpick"><input type="checkbox" .checked=${e.pick.has(d.id)} @change=${ev => { if (ev.target.checked) e.pick.add(d.id); else e.pick.delete(d.id); draw(); }}><span><b>${d.name}</b><span class="small"> n. ${d.number} del ${dmy(i.doc_date)}${d.due ? ` · scade il ${dmy(d.due)}` : ''}${d.method ? ` · ${METHOD[d.method] || d.method}` : ''}${d.paid_on ? ' · già pagata' : ''}</span></span><b>${eur(d.amount)}</b></label>`; })}${list.length ? nothing : html`<div class="small">Nessuna fattura da pagare con questo nome. Cercane una qui sopra.</div>`}</div>
      <div class="kv"><span>Fatture scelte ${e2(tot)}</span><b class=${diff ? 'bad' : ''}>${diff ? `Differenza ${e2(diff)}` : 'Torna'}</b></div>
      <div class="actions stick"><button class="btn btn-k" ?disabled=${st.busy || !e.pick.size} @click=${async () => { if (diff && !confirm(`Le fatture scelte non danno l'importo della RiBa: differenza ${e2(diff)}. Le segno pagate lo stesso?`)) return; if (await confirmRiba([{ riba: r, dues: [...e.pick] }])) { st.edit = null; draw(); } }}>Conferma</button></div>`;
  }

  // -------------------------------------------------------------- DIPENDENTI
  const loadPay = async () => { [st.payroll, st.payslips, st.entries] = await Promise.all([store.payroll(), store.payslips(), store.entries()]); };
  const payOf = m => st.payroll.find(p => p.month === m);
  async function importPay(files) {
    if (!files.length) return;
    let libro = null, riep = null, bad = [];
    await run(async () => {
      const { kindOf, readLibro, readRiepilogo } = await import('./lib/paghe.js');
      bad = await readPdfs(files, async pages => {
        const k = kindOf(pages), r = k === 'libro' ? readLibro(pages) : k === 'riepilogo' ? readRiepilogo(pages) : null;
        if (!r) throw new Error('non è il Libro unico né il Riepilogo paghe');
        if ((libro || riep) && (libro || riep).period !== r.period) throw new Error(`è di ${monthName(r.period)}, l'altro è di ${monthName((libro || riep).period)}: carica un mese per volta`);
        if (k === 'libro') libro = r; else riep = r;
      });
    });
    st.report2 = bad.length ? { text: 'Qualche documento non è stato letto', bad } : null;
    if (libro || riep) { const month = (libro || riep).period, old = payOf(month); st.pay = { ...mergeMonth(old, libro, riep), old, libro, riep, slips: libro?.people || null }; st.pmonth = month; }
    draw();
  }
  const slipsOf = m => st.payslips.filter(p => p.month === m);
  const savePay = () => run(async () => { await store.savePayroll(st.pay.m, st.pay.slips); await loadPay(); st.pay = null; }, 'Paghe salvate ✓');
  const kpis = m => html`<div class="kpis"><div><b>${e0(personnel(m))}</b><span>costo dei dipendenti</span></div><div><b>${e0(m.gross)}</b><span>retribuzioni lorde</span></div><div><b>${e0(sum([m.inps, m.bodies, m.inail]))}</b><span>contributi${Number(m.inail) ? ' e INAIL' : ', senza INAIL'}</span></div><div><b>${e0(m.tfr)}</b><span>TFR${m.tfr_est ? ' (stima)' : ''}</span></div></div>`;
  function peopleTable(m, slips, open) {
    const rows = split(m, slips), H = sum(rows, r => r.hours), amm = slips.filter(s => s.kind === 'amm');
    return html`${rows.length ? html`<div class="gtw"><table class="gt"><thead><tr><th>Dipendente</th><th>Ore</th><th>Lordo</th><th>Contributi*</th><th>TFR</th><th>Costo</th><th>Costo all'ora</th><th>Mance</th><th>Netto in busta</th></tr></thead>
      <tbody>${rows.map(r => html`<tr><td>${open ? html`<button class="lnk" @click=${() => { st.edit = { t: 'slip', ...r }; draw(); }}>${r.name}</button>` : r.name}${r.role ? html`<div class="small rl">${r.role.toLowerCase()}</div>` : nothing}</td><td>${eur(r.hours, r.hours % 1 ? 2 : 0)}</td><td>${eur(r.gross)}</td><td class="mut">${eur(r.contrib)}</td><td>${eur(r.tfr)}</td><td><b>${eur(r.cost)}</b></td><td>${Number(r.hours) ? eur(r.cost / r.hours) : '–'}</td><td>${dash(r.tips)}</td><td>${eur(r.net)}</td></tr>`)}</tbody>
      <tfoot><tr><td>${many(rows.length, 'dipendente', 'dipendenti')}</td><td>${eur(H, H % 1 ? 2 : 0)}</td><td>${eur(sum(rows, r => r.gross))}</td><td>${eur(sum(rows, r => r.contrib))}</td><td>${eur(sum(rows, r => r.tfr))}</td><td>${eur(sum(rows, r => r.cost))}</td><td>${H ? eur(sum(rows, r => r.cost) / H) : '–'}</td><td>${dash(sum(rows, r => r.tips))}</td><td>${eur(sum(rows, r => r.net))}</td></tr></tfoot></table></div>
      <div class="small mt8">* I documenti danno i contributi dell'azienda solo come totale: a testa sono una stima in proporzione al lordo, la somma è esatta. Le mance non sono nel costo.</div>` : html`<div class="small mt16">Per vedere i singoli dipendenti carica anche il Libro unico.</div>`}
      <h2 class="gh2">A parte</h2><div class="gtw"><table class="gt half"><tbody><tr><td>Mance passate in busta</td><td>${eur(m.tips)}</td></tr><tr><td>Compensi amministratori${amm.length ? html`<div class="small rl">${amm.map(a => a.name).join(', ')}</div>` : nothing}</td><td>${eur(m.amm)}</td></tr><tr><td>Contributi amministratori</td><td>${eur(m.amm_inps)}</td></tr></tbody></table></div>`;
  }
  function payPreview() {
    const { m, warn, old, libro, riep } = st.pay, slips = st.pay.slips || slipsOf(m.month), lost = riep || m.has_riepilogo ? [] : ['Manca il Riepilogo paghe: senza quello non ci sono i contributi a carico dell\'azienda. Puoi salvare e caricarlo dopo.'];
    const msgs = [...warn, ...lost, ...(m.tfr_est ? ['Il documento non riporta il TFR: l\'ho stimato dal lordo.'] : []), ...(old ? [`Per ${monthName(m.month)} ci sono già delle paghe: se salvi, aggiorno quelle.`] : [])];
    return html`<h1 class="ah">Controlla prima di salvare</h1><div class="tsum ${warn.length ? '' : 'ok'}" role="status"><b>${cap(monthName(m.month))}: ho letto ${[libro && 'il Libro unico', riep && 'il Riepilogo paghe'].filter(Boolean).join(' e ')}${warn.length ? '' : ', i totali tornano'}</b>${msgs.map(t => html`<div class="li">${t}</div>`)}</div>
      ${report()}${kpis(m)}${peopleTable(m, slips)}<div class="actions stick"><button class="btn btn-line" @click=${() => { st.pay = null; draw(); }}>Annulla</button><button class="btn btn-k" ?disabled=${st.busy} @click=${savePay}>Salva ${monthName(m.month)}</button></div>`;
  }
  const FIELDS = [['gross', 'Retribuzioni lorde'], ['inps', 'Contributi INPS dell\'azienda'], ['bodies', 'Enti bilaterali'], ['tfr', 'TFR'], ['inail', 'INAIL del mese'], ['tips', 'Mance in busta'], ['amm', 'Compensi amministratori'], ['amm_inps', 'Contributi amministratori']];
  const editPay = month => { const m = payOf(month) || { ...EMPTY, month }; st.edit = { t: 'pay', m, isNew: !payOf(month), v: Object.fromEntries(FIELDS.map(([k]) => [k, inp(m[k])])) }; draw(); };
  function payForm(e) {
    return html`<h2>${cap(monthName(e.m.month))}</h2><div class="small">Totali del mese. L'INAIL non è nei documenti paga: chiedi l'importo al consulente e dividilo per i mesi di apertura.</div>
      <form class="mform mt8" @submit=${ev => { ev.preventDefault(); const v = Object.fromEntries(FIELDS.map(([k]) => [k, num(e.v[k])])); if (Object.values(v).some(x => x === null)) { toast('Controlla gli importi.'); return; }
        run(async () => { await store.savePayroll({ ...e.m, ...v, tfr_est: e.m.tfr_est && v.tfr === Number(e.m.tfr) }); await loadPay(); st.edit = null; }, 'Salvato ✓'); }}>
        <div class="two">${FIELDS.map(([k, l]) => html`<label class="field"><span class="label">${l}</span><input inputmode="decimal" placeholder="0,00" .value=${e.v[k]} @input=${ev => { e.v[k] = ev.target.value; }}></label>`)}</div>
        <div class="actions">${e.isNew ? nothing : html`<button type="button" class="btn btn-line" @click=${() => { if (confirm(`Eliminare le paghe di ${monthName(e.m.month)}?`)) run(async () => { await store.delPayroll(e.m.month); await loadPay(); st.edit = null; }, 'Eliminate'); }}>Elimina</button>`}<button class="btn btn-k" ?disabled=${st.busy}>Salva</button></div></form>`;
  }
  const slipForm = e => html`<h2>${e.name}</h2><div class="small">${[e.role.toLowerCase(), e.level.replace(/'/g, '°'), e.hired && `dal ${dmy(e.hired)}`, e.ended && `fino al ${dmy(e.ended)}`].filter(Boolean).join(' · ')}</div>
    <div class="gtw"><table class="gt"><tbody>${[['Ore del mese', eur(e.hours)], ['Lordo', eur(e.gross)], ['di cui tredicesima', eur(e.extra13)], ['di cui quattordicesima', eur(e.extra14)], ['Contributi dell\'azienda (stima)', eur(e.contrib)], ['TFR', eur(e.tfr)], ['Costo per l\'azienda', eur(e.cost)], ['Mance, a parte', eur(e.tips)], ['Netto in busta', eur(e.net)]].map(([l, v]) => html`<tr><td>${l}</td><td>${v}</td></tr>`)}</tbody></table></div>
    <h2 class="gh2">Gli altri mesi</h2><div class="gtw"><table class="gt"><thead><tr><th>Mese</th><th>Ore</th><th>Lordo</th><th>Costo</th></tr></thead><tbody>${st.payroll.map(p => [p, split(p, slipsOf(p.month)).find(s => s.code === e.code)]).filter(([, s]) => s).map(([p, s]) => html`<tr><td>${cap(monthName(p.month))}</td><td>${eur(s.hours, 0)}</td><td>${eur(s.gross)}</td><td>${eur(s.cost)}</td></tr>`)}</tbody></table></div>`;
  function payTab() {
    if (st.pay) return payPreview();
    const m = st.pmonth, p = payOf(m), y = m.slice(0, 4), year = st.payroll.filter(x => x.month.startsWith(y)), go = n => () => { st.pmonth = shiftMonth(m, n); draw(); };
    return html`<h1 class="ah">Dipendenti</h1>${drop('Carica i documenti del consulente paghe', 'Libro unico e Riepilogo paghe dello stesso mese, in PDF, anche insieme. Si leggono qui nel browser: i file non vengono spediti né conservati.', importPay)}${report()}
      <div class="tbar"><button class="iconbtn" aria-label="Mese prima" @click=${go(-1)}>${ico('back', 18)}</button><b class="wk mn">${cap(monthName(m))}</b><button class="iconbtn" aria-label="Mese dopo" @click=${go(1)}>${ico('arrow', 18)}</button><span style="flex:1"></span><button class="sbtn" @click=${() => editPay(m)}>${ico('edit', 16)} ${p ? 'Correggi o aggiungi INAIL' : 'Scrivi a mano'}</button></div>
      ${p ? html`${kpis(p)}${p.has_riepilogo || Number(p.inps) ? nothing : html`<div class="tsum">Mancano i contributi dell'azienda: carica il Riepilogo paghe di ${monthName(m)}.</div>`}${peopleTable(p, slipsOf(m), true)}` : html`<div class="empty">Nessuna paga per ${monthName(m)}.</div>`}
      ${year.length ? html`<h2 class="gh2">Il ${y}</h2><div class="gtw"><table class="gt"><thead><tr><th>Mese</th><th>Lordo</th><th>Contributi</th><th>TFR</th><th>INAIL</th><th>Costo</th><th>Mance</th></tr></thead><tbody>${year.map(x => html`<tr><td><button class="lnk" @click=${() => { st.pmonth = x.month; draw(); window.scrollTo(0, 0); }}>${cap(monthName(x.month).slice(0, -5))}</button></td><td>${eur(x.gross)}</td><td>${eur(sum([x.inps, x.bodies]))}</td><td>${eur(x.tfr)}</td><td>${dash(x.inail)}</td><td><b>${eur(personnel(x))}</b></td><td>${dash(x.tips)}</td></tr>`)}</tbody>
        <tfoot><tr><td>Totale</td><td>${eur(sum(year, x => x.gross))}</td><td>${eur(sum(year, x => sum([x.inps, x.bodies])))}</td><td>${eur(sum(year, x => x.tfr))}</td><td>${dash(sum(year, x => x.inail))}</td><td>${eur(sum(year, personnel))}</td><td>${dash(sum(year, x => x.tips))}</td></tr></tfoot></table></div>` : nothing}`;
  }

  // -------------------------------------------------------------- MINI BILANCIO
  const range = () => { const [y, m] = st.bmonth.split('-').map(Number); return monthsOf(y, st.bview === 'mese' ? m : 1, m); };
  const data = () => ({ takings: st.takings, invoices: st.invoices, payroll: st.payroll, entries: st.entries });
  const shortM = m => MONTHS[Number(m.slice(5)) - 1].slice(0, 3);
  function balanceTab() {
    const months = range(), d = data(), b = balance(months, d), prevM = months.map(m => `${m.slice(0, 4) - 1}${m.slice(4)}`), p = balance(prevM, d), hasPrev = p.sales > 0, prevFull = hasPrev && !gaps(prevM, d, '').some(g => /^(Mancano le paghe|Nessuna fattura)/.test(g[0])), G = gaps(months, d, today().slice(0, 7)), y = st.bmonth.slice(0, 4);
    const share = n => b.sales ? `${eur(n / b.sales * 100, 1)}%` : '', go = n => () => { st.bmonth = shiftMonth(st.bmonth, n); draw(); };
    const title = st.bview === 'mese' ? cap(monthName(st.bmonth)) : months.length === 1 ? `Gennaio ${y}` : `Gennaio – ${monthName(st.bmonth)}`;
    const show = (t, prev, strong) => html`<td>${strong ? html`<b>${dash(t)}</b>` : dash(t)}</td><td class="mut">${t ? share(t) : ''}</td>${hasPrev ? html`<td class="mut">${dash(prev)}</td>` : nothing}`;
    return html`<h1 class="ah">Mini bilancio</h1><div class="tviews">${[['anno', 'Da inizio anno'], ['mese', 'Solo il mese']].map(([k, l]) => html`<button class=${st.bview === k ? 'on' : ''} @click=${() => { st.bview = k; draw(); }}>${l}</button>`)}</div>
      <div class="tbar"><button class="iconbtn" aria-label="Mese prima" @click=${go(-1)}>${ico('back', 18)}</button><b class="wk mn">${title}</b><button class="iconbtn" aria-label="Mese dopo" @click=${go(1)}>${ico('arrow', 18)}</button><span style="flex:1"></span><button class="sbtn" ?disabled=${st.busy} @click=${() => run(async () => { const { balanceXlsx } = await import('./lib/gstExport.js'); saveFile(balanceXlsx(title, balance(months, d), G), `Mini bilancio MAMA'S ${st.bview === 'mese' ? st.bmonth : `${y} fino a ${MONTHS[Number(st.bmonth.slice(5)) - 1]}`}.xlsx`, XLSX); })}>${ico('down', 16)} Excel</button></div>
      <div class="kpis"><div><b>${e0(b.income.total)}</b><span>ricavi, senza IVA</span></div><div><b>${e0(b.costs.total)}</b><span>costi</span></div><div><b class=${b.profit.total < 0 ? 'bad' : ''}>${e0(b.profit.total)}</b><span>${b.profit.total < 0 ? 'perdita' : 'utile'} prima delle imposte sul reddito</span></div><div><b>${b.sales ? html`${eur(b.by.personale / b.sales * 100, 1)}<span class="pc">%</span>` : '–'}</b><span>personale sulle vendite · merci ${share(b.by.materie) || '–'}</span></div></div>
      ${G.length ? html`<div class="tsum"><b>Risultato provvisorio: manca ancora qualcosa</b>${G.map(([t, l, h]) => html`<div class="li">${h ? html`<a href=${h}>${t}</a>` : t}${l.length ? `: ${l.map(shortM).join(', ')}` : ''}</div>`)}</div>` : nothing}
      <div class="gtw"><table class="gt bil"><thead><tr><th>Voce</th><th>Importo</th><th>% vendite</th>${hasPrev ? html`<th>${y - 1}</th>` : nothing}</tr></thead>
      ${b.groups.map((g, gi) => { const pg = p.groups[gi], lines = g.lines.map((l, i) => [l, pg.lines[i]]).filter(([l, q]) => l.total || q.total || (!l.venue && l.key !== 'definire')); if (g.key === 'definire' && !g.total) return nothing;
        return html`<tbody><tr class="gr"><td>${g.name}${g.acc ? html` <span class="small">conto ${g.acc}</span>` : nothing}</td>${show(g.total, pg.total, true)}</tr>
          ${lines.map(([l, q]) => html`<tr><td>${l.key === 'definire' ? html`<a href="#fatture">${l.name}</a>` : html`<button class="lnk" @click=${() => { st.edit = { t: 'line', l, year: y, v: Object.fromEntries(monthsOf(y, 1, 12).map(m => [m, inp(cellOf(l, m, d).hand)])) }; draw(); }}>${l.name}</button>`}${l.hand ? html` <span class="tag plain">${l.auto ? 'anche a mano' : 'a mano'}</span>` : nothing}</td>${show(l.total, q.total)}</tr>`)}</tbody>`; })}
      <tfoot><tr><td>Totale ricavi</td>${show(b.income.total, p.income.total, true)}</tr><tr><td>Totale costi</td>${show(b.costs.total, p.costs.total, true)}</tr><tr class="ut"><td>${b.profit.total < 0 ? 'Perdita' : 'Utile'}</td>${show(b.profit.total, prevFull ? p.profit.total : 0, true)}</tr></tfoot></table></div>
      ${hasPrev && !prevFull ? html`<div class="small mt8">Del ${y - 1} mancano paghe o fatture: per questo non c'è l'utile da confrontare.</div>` : nothing}
      <div class="small mt16">Tocca una voce per vedere i mesi e aggiungere importi a mano. Le voci sono quelle della situazione contabile del commercialista, con il numero del conto. Le fatture contano nel mese della loro data, senza IVA. È un controllo di gestione: il bilancio vero resta quello del commercialista.</div>`;
  }
  function lineForm(e) {
    const d = data(), l = e.l, months = monthsOf(e.year, 1, 12), isAuto = l.venue || l.cats || l.pay;
    return html`<h2>${l.name}</h2><div class="small">${e.year}${l.hint ? ` · ${l.hint}` : ''}</div>
      <form class="mform mt8" @submit=${ev => { ev.preventDefault(); const set = [], del = []; for (const m of months) { const v = num(e.v[m]); if (v === null) { toast(`Controlla l'importo di ${monthName(m)}.`); return; } if (v) set.push([m, v]); else if (st.entries.some(x => x.month === m && x.item === l.key)) del.push(m); }
        run(async () => { await store.saveEntries(l.key, set, del); await loadPay(); st.edit = null; }, 'Salvato ✓'); }}>
        <div class="gtw"><table class="gt lin"><thead><tr><th>Mese</th>${isAuto ? html`<th>${l.venue ? 'Dai corrispettivi' : l.cats ? 'Dalle fatture' : 'Dalle paghe'}</th>` : nothing}<th>${isAuto ? 'Aggiunta a mano' : 'Importo'}</th></tr></thead><tbody>${months.map(m => html`<tr><td>${cap(monthName(m).slice(0, -5))}</td>${isAuto ? html`<td>${dash(cellOf(l, m, d).auto)}</td>` : nothing}<td><input class="tin" inputmode="decimal" aria-label="${monthName(m)}, a mano" placeholder="0,00" .value=${e.v[m]} @input=${ev => { e.v[m] = ev.target.value; }}></td></tr>`)}</tbody></table></div>
        ${isAuto ? html`<div class="small">Scrivi solo quello che non c'è già nella colonna automatica: i due importi si sommano.</div>` : nothing}<div class="actions stick"><button class="btn btn-k" ?disabled=${st.busy}>Salva</button></div></form>`;
  }

  // copia di sicurezza: fogli Excel e dati completi
  function backupData() {
    const b = r => r.map(x => ({ b: x })), who = r => r.skip ? 'senza fattura' : linked(r).map(d => `${name(d)} n. ${invoice(d.invoice_id)?.number}`).join(' + ');
    return {
      sheets: [
        { name: 'RiBa', widths: [13, 20, 40, 40, 13, 50], rows: [b(['Pagata il', 'Effetto', 'Beneficiario', 'Causale', 'Importo', 'Fatture']), ...st.riba.map(r => [{ d: r.paid_on }, r.effect, r.payee, r.cause, Number(r.amount), who(r)])] },
        { name: 'Paghe', widths: [16, ...FIELDS.map(() => 16), 16], rows: [b(['Mese', ...FIELDS.map(f => f[1]), 'Costo dipendenti']), ...st.payroll.map(p => [monthName(p.month), ...FIELDS.map(([k]) => Number(p[k])), personnel(p)])] },
        { name: 'Dipendenti', widths: [16, 34, 24, 10, 13, 13, 13, 13, 13, 13, 13], rows: [b(['Mese', 'Nome', 'Mansione', 'Ore', 'Lordo', 'di cui 13a', 'di cui 14a', 'TFR', 'Mance', 'Netto', 'Contributi (stima)']), ...st.payroll.flatMap(p => { const s = slipsOf(p.month), q = split(p, s); return s.map(x => [monthName(p.month), x.name, x.role, ...['hours', 'gross', 'extra13', 'extra14', 'tfr', 'tips', 'net'].map(k => Number(x[k])), q.find(z => z.code === x.code)?.contrib ?? null]); })] },
        { name: 'Bilancio a mano', widths: [16, 40, 14], rows: [b(['Mese', 'Voce', 'Importo']), ...st.entries.map(e => [monthName(e.month), LINES.find(l => l.key === e.item)?.name || e.item, Number(e.amount)])] },
      ],
      json: { riba: st.riba, paghe: st.payroll, buste: st.payslips, bilancio_a_mano: st.entries },
    };
  }
  const init = () => { // si parte dall'ultimo mese che contiene qualcosa
    const last = [...st.payroll.map(p => p.month)].at(-1), t = today().slice(0, 7);
    st.pmonth = last || addDays(`${t}-01`, -1).slice(0, 7); st.bmonth = st.takings.at(-1)?.day.slice(0, 7) || t;
  };
  return { ribaView, payTab, balanceTab, matches, loadRiba, loadPay, undo, init, backupData, forms: { riba: ribaForm, pay: payForm, slip: slipForm, line: lineForm } };
}
