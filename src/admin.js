// Pagina admin: contenuti, impostazioni, utenti, statistiche
import { html, render, nothing } from 'lit-html';
import { sb } from './lib/api.js';
import { setLang, ALLERGENS, LANGS } from './lib/i18n.js';
import { ico, romeParts, addDays, fmtDay, money2, logoFor } from './lib/util.js';
import { currentProfile, loginView, logout, shortUser } from './lib/auth.js';
import { turniStore } from './lib/turniStore.js';
import { turniAdmin } from './turniAdmin.js';

setLang('it');
const $app = document.getElementById('app');
const OTHER = ['de', 'nl', 'en', 'fr'];
const LN = { it: 'Italiano', de: 'Tedesco', nl: 'Olandese', en: 'Inglese', fr: 'Francese' };
const DAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
const st = {
  me: undefined, tab: location.hash.replace('#', '') || 'menu',
  venues: [], sections: [], items: [], ingredients: [], specials: [], events: [], settings: null, profiles: [],
  venue: 'rest', kind: 'menu', edit: null, toast: '', loginErr: '', busy: false, stats: null,
  range: { from: addDays(romeParts().date, -6), to: romeParts().date },
};
async function q(p) { const { data, error } = await p; if (error) throw error; return data; }
function toast(m) { st.toast = m; draw(); clearTimeout(toast.h); toast.h = setTimeout(() => { st.toast = ''; draw(); }, 3500); }
const V = id => st.venues.find(v => v.id === id);

// ---------------------------------------------------------------- traduzioni automatiche
async function translateOne(text, to) {
  // 1) DeepL tramite funzione Supabase (se attivata)
  try {
    const { data, error } = await sb.functions.invoke('translate', { body: { texts: [text], target: to } });
    if (!error && data?.texts?.[0]) return data.texts[0];
  } catch (e) {}
  // 2) MyMemory, gratuito senza account
  const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=it|${to}&de=${encodeURIComponent(st.settings?.privacy?.email || '')}`);
  const d = await r.json();
  const out = d?.responseData?.translatedText;
  if (!out || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(out)) throw new Error('traduzione non disponibile');
  return out;
}
export async function autoTranslate(obj, opts = {}) {
  const it = (obj.it || '').trim();
  if (!it) { OTHER.forEach(l => { obj[l] = ''; }); return obj; }
  await Promise.all(OTHER.map(async l => {
    if (opts.onlyEmpty && obj[l]) return;
    try { obj[l] = await translateOne(it, l); } catch (e) { obj[l] = obj[l] || it; }
  }));
  return obj;
}

// campo multilingua: italiano visibile, traduzioni sotto (modificabili)
function i18n(obj, key, label, opts = {}) {
  const val = obj[key] = obj[key] || {};
  const changedIt = e => { val.it = e.target.value; val._dirty = true; };
  const tag = opts.multiline ? 'textarea' : 'input';
  return html`<div class="i18n">
    <label class="field"><span class="label">${label} (IT)</span>
      ${tag === 'textarea' ? html`<textarea rows="2" .value=${val.it || ''} @input=${changedIt}></textarea>` : html`<input .value=${val.it || ''} @input=${changedIt}>`}</label>
    <details class="tr"><summary>Traduzioni ${OTHER.every(l => val[l]) ? '✓' : '(da fare)'}</summary>
      ${OTHER.map(l => html`<label class="field"><span class="label">${LN[l]}</span><input .value=${val[l] || ''} @input=${e => { val[l] = e.target.value; val['_m_' + l] = true; }}></label>`)}
      <button type="button" class="sbtn mt8" @click=${async () => { st.busy = true; draw(); await autoTranslate(val); OTHER.forEach(l => delete val['_m_' + l]); st.busy = false; draw(); }}>${ico('refresh', 16)} Traduci di nuovo dall'italiano</button>
    </details></div>`;
}
// prima di salvare: traduce i campi italiani modificati (senza toccare le correzioni a mano)
async function finishI18n(row, keys) {
  for (const k of keys) {
    const v = row[k]; if (!v) continue;
    if (v._dirty || OTHER.some(l => !v[l])) {
      const manual = OTHER.filter(l => v['_m_' + l]);
      const keep = Object.fromEntries(manual.map(l => [l, v[l]]));
      await autoTranslate(v, { onlyEmpty: !v._dirty });
      Object.assign(v, keep);
    }
    for (const x of Object.keys(v)) if (x.startsWith('_')) delete v[x];
  }
}

// ---------------------------------------------------------------- dati
async function loadAll() {
  const [venues, sections, items, specials, events, settings, ingredients] = await Promise.all([
    q(sb.from('venues').select('*').order('sort')),
    q(sb.from('menu_sections').select('*').order('sort')),
    q(sb.from('menu_items').select('*').order('sort')),
    q(sb.from('specials').select('*').order('sort')),
    q(sb.from('events').select('*').order('day', { ascending: false })),
    q(sb.from('settings').select('*').eq('id', 1).single()),
    q(sb.from('ingredients').select('*').order('sort').order('id')),
  ]);
  Object.assign(st, { venues, sections, items, specials, events, settings, ingredients });
}
async function loadProfiles() { st.profiles = await q(sb.from('profiles').select('*').order('created_at')); }
const clone = o => JSON.parse(JSON.stringify(o));

async function save(table, row, i18nKeys = [], strip = []) {
  st.busy = true; draw();
  try {
    await finishI18n(row, i18nKeys);
    const data = { ...row };
    ['id', 'updated_at', 'created_at', ...strip].forEach(k => delete data[k]);
    if (row.id) await q(sb.from(table).update(data).eq('id', row.id));
    else await q(sb.from(table).insert(data));
    await loadAll(); st.edit = null; toast('Salvato ✓');
  } catch (e) { toast('Errore: ' + (e.message || e)); }
  st.busy = false; draw();
}
async function del(table, id, what) {
  if (!confirm(`Eliminare ${what}?`)) return;
  try { await q(sb.from(table).delete().eq('id', id)); await loadAll(); st.edit = null; toast('Eliminato'); } catch (e) { toast('Errore: ' + e.message); }
  draw();
}
async function move(table, list, idx, dir) {
  const j = idx + dir; if (j < 0 || j >= list.length) return;
  const a = list[idx], b = list[j];
  const sa = a.sort, sb2 = b.sort === a.sort ? a.sort + dir : b.sort;
  try {
    await q(sb.from(table).update({ sort: sb2 }).eq('id', a.id));
    await q(sb.from(table).update({ sort: sa }).eq('id', b.id));
    await loadAll();
  } catch (e) { toast('Errore: ' + e.message); }
  draw();
}
// foto: ridotte nel browser a max 1600 px, poi caricate su Supabase Storage
async function upload(file, folder) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const s = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
  const { error } = await sb.storage.from('media').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw error;
  return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
}
function photoInput(onUrl, folder, label = 'Carica foto') {
  return html`<label class="sbtn" style="cursor:pointer">${ico('image', 16)} ${label}<input type="file" accept="image/*" hidden @change=${async e => {
    const f = e.target.files[0]; if (!f) return; st.busy = true; draw();
    try { onUrl(await upload(f, folder)); toast('Foto caricata: ricordati di salvare'); } catch (err) { toast('Errore foto: ' + err.message); }
    st.busy = false; draw(); }}></label>`;
}

// ---------------------------------------------------------------- MENU / VINI / CORSIE
function venueTabs(filter = () => true) {
  return html`<div class="chips" style="padding:0;margin:0 0 14px">${st.venues.filter(filter).map(v => html`<button class="chip ${st.venue === v.id ? 'on' : ''}" @click=${() => { st.venue = v.id; st.edit = null; draw(); }}><span class="dot" style="background:${v.color};margin-right:6px"></span>${v.name}</button>`)}</div>`;
}
// il menu è unico: le sezioni del bar (kind 'bar') stanno insieme ai piatti ma non sono ordinabili da asporto
const sameMenu = (a, b) => a === b || (['menu', 'bar'].includes(a) && ['menu', 'bar'].includes(b));
function menuTab() {
  const kinds = [['menu', 'Menu'], ['wine', 'Carta dei vini'], ['aisle', 'Corsie Market']];
  const secs = st.sections.filter(s => s.venue === st.venue && sameMenu(s.kind, st.kind));
  return html`<h1 class="ah">Menu e carte</h1>
    ${venueTabs()}
    <div class="seg" style="max-width:520px">${kinds.map(([k, l]) => html`<button class=${st.kind === k ? 'on' : ''} @click=${() => { st.kind = k; st.edit = null; draw(); }}>${l}</button>`)}</div>
    <div class="small mt8">Scrivi in italiano: le traduzioni si fanno da sole quando salvi. Puoi correggerle in "Traduzioni". Il numero tra parentesi sono gli allergeni.</div>
    ${secs.map((s, si) => html`<div class="asec">
      <div class="asec-h"><b>${s.name.it}</b>${s.kind === 'bar' ? html`<span class="tag noshow">bar</span>` : nothing}${s.visible ? nothing : html`<span class="tag noshow">nascosta</span>`}
        <span style="flex:1"></span>
        <button class="iconbtn sm" title="Su" @click=${() => move('menu_sections', secs, si, -1)}>${ico('up', 16)}</button>
        <button class="iconbtn sm" title="Giù" @click=${() => move('menu_sections', secs, si, 1)}>${ico('down', 16)}</button>
        <button class="sbtn" @click=${() => { st.edit = { t: 'section', row: clone(s) }; draw(); }}>${ico('edit', 16)} Sezione</button></div>
      ${st.items.filter(i => i.section_id === s.id).map((it, ii, arr) => html`<div class="arow ${it.visible ? '' : 'hid'}">
        <div class="tx" @click=${() => { st.edit = { t: 'item', row: clone(it) }; draw(); }}><b>${it.name.it}${it.frozen ? '*' : ''}</b>
          ${it.allergens?.length ? html`<span class="small"> (${it.allergens.join(', ')})</span>` : nothing}
          <div class="small">${it.description?.it || ''}</div>
          <div class="flags">${it.takeaway ? html`<span class="tag confirmed">asporto</span>` : nothing}${it.available ? nothing : html`<span class="tag pending">esaurito</span>`}${it.visible ? nothing : html`<span class="tag noshow">nascosto</span>`}${OTHER.every(l => it.name[l]) ? nothing : html`<span class="tag noshow">da tradurre</span>`}</div></div>
        <div class="pr">${it.price_text || (it.price != null ? money2(it.price) : '')}${it.price_glass ? html`<div class="small">calice ${money2(it.price_glass)}</div>` : nothing}</div>
        <div class="ud"><button class="iconbtn sm" @click=${() => move('menu_items', arr, ii, -1)}>${ico('up', 14)}</button><button class="iconbtn sm" @click=${() => move('menu_items', arr, ii, 1)}>${ico('down', 14)}</button></div>
      </div>`)}
      <button class="sbtn mt8" @click=${() => { st.edit = { t: 'item', row: { section_id: s.id, name: {}, description: {}, price: null, price_glass: null, allergens: [], frozen: false, vegetarian: false, takeaway: st.venue === st.settings?.takeaway_venue && s.kind === 'menu', available: true, visible: true, sort: (st.items.filter(i => i.section_id === s.id).pop()?.sort ?? -1) + 1 } }; draw(); }}>${ico('plus', 16)} Aggiungi ${st.kind === 'wine' ? 'vino' : st.kind === 'aisle' ? 'corsia' : 'piatto'}</button>
    </div>`)}
    <button class="btn btn-line mt16" style="max-width:320px" @click=${() => { st.edit = { t: 'section', row: { venue: st.venue, kind: st.kind, name: {}, note: {}, visible: true, sort: (secs.pop()?.sort ?? 0) + 1 } }; draw(); }}>${ico('plus')} Nuova sezione</button>`;
}
function itemForm(row) {
  const kind = st.sections.find(s => s.id === row.section_id)?.kind;
  const num = k => e => { row[k] = e.target.value === '' ? null : Number(String(e.target.value).replace(',', '.')); };
  const chk = k => e => { row[k] = e.target.checked; };
  return html`<h2>${row.id ? 'Modifica' : 'Nuovo'} ${kind === 'wine' ? 'vino' : kind === 'aisle' ? 'corsia' : 'piatto'}</h2>
    <form class="mform" @submit=${e => { e.preventDefault(); save('menu_items', row, ['name', 'description']); }}>
      ${i18n(row, 'name', kind === 'wine' ? 'Nome del vino' : 'Nome')}
      ${i18n(row, 'description', kind === 'wine' ? 'Zona · vitigno' : 'Descrizione', { multiline: kind !== 'wine' })}
      <label class="field"><span class="label">Sezione</span><select @change=${e => { row.section_id = Number(e.target.value); draw(); }}>
        ${st.sections.filter(s => s.venue === st.sections.find(x => x.id === row.section_id)?.venue && sameMenu(s.kind, kind)).map(s => html`<option value=${s.id} ?selected=${s.id === row.section_id}>${s.name.it}</option>`)}</select></label>
      ${kind !== 'aisle' ? html`<div class="two"><label class="field"><span class="label">${kind === 'wine' ? 'Prezzo bottiglia €' : 'Prezzo €'}</span><input inputmode="decimal" .value=${row.price ?? ''} @input=${num('price')}></label>
        ${kind === 'wine' ? html`<label class="field"><span class="label">Calice € (vuoto se non al calice)</span><input inputmode="decimal" .value=${row.price_glass ?? ''} @input=${num('price_glass')}></label>`
          : kind === 'bar' ? html`<label class="field"><span class="label">Prezzo scritto (facoltativo, es. € 5,00 / € 8,00)</span><input .value=${row.price_text ?? ''} @input=${e => { row.price_text = e.target.value.trim() || null; }}></label>` : html`<span></span>`}</div>
      <div class="label mt8">Allergeni</div>
      <div class="allgrid">${ALLERGENS.slice(1).map((a, i) => html`<label class="ck"><input type="checkbox" .checked=${row.allergens.includes(i + 1)} @change=${e => { row.allergens = e.target.checked ? [...row.allergens, i + 1].sort((x, y) => x - y) : row.allergens.filter(x => x !== i + 1); }}><span class="al">${i + 1}</span>${a[0]}</label>`)}</div>
      <div class="flagsform">
        ${kind === 'menu' || kind === 'bar' ? html`<label class="ck"><input type="checkbox" .checked=${row.frozen} @change=${chk('frozen')}>Surgelato / abbattuto (*)</label>` : nothing}
        ${kind === 'menu' ? html`<label class="ck"><input type="checkbox" .checked=${row.takeaway} @change=${e => { row.takeaway = e.target.checked; draw(); }}>Ordinabile da asporto</label>` : nothing}
        <label class="ck"><input type="checkbox" .checked=${row.available} @change=${chk('available')}>Disponibile (togli = esaurito)</label>
        <label class="ck"><input type="checkbox" .checked=${row.visible} @change=${chk('visible')}>Visibile nel portale</label></div>` : html`
      <div class="photo" style=${row.photo ? `background-image:url(${row.photo})` : ''}></div>
      <div>${photoInput(u => { row.photo = u; }, 'aisles')} ${row.photo ? html`<button type="button" class="sbtn" @click=${() => { row.photo = null; draw(); }}>Togli foto</button>` : nothing}</div>
      <label class="ck"><input type="checkbox" .checked=${row.visible} @change=${chk('visible')}>Visibile nel portale</label>`}
      ${kind === 'menu' && row.takeaway && isTakeawaySection(row.section_id) ? dishIngredients(row) : nothing}
      ${formButtons(row, () => del('menu_items', row.id, 'questa voce'))}
    </form>`;
}
function sectionForm(row) {
  return html`<h2>${row.id ? 'Modifica sezione' : 'Nuova sezione'}</h2>
    <form class="mform" @submit=${e => { e.preventDefault(); save('menu_sections', row, ['name', 'note']); }}>
      ${i18n(row, 'name', 'Nome sezione')}
      ${i18n(row, 'note', 'Nota sotto la sezione (facoltativa)')}
      <label class="ck"><input type="checkbox" .checked=${row.visible} @change=${e => { row.visible = e.target.checked; }}>Visibile</label>
      ${['menu', 'bar'].includes(row.kind) && row.venue === st.settings?.takeaway_venue ? html`<label class="ck"><input type="checkbox" .checked=${row.kind === 'bar'} @change=${e => { row.kind = e.target.checked ? 'bar' : 'menu'; draw(); }}>Sezione del bar (non ordinabile da asporto)</label>` : nothing}
      ${row.kind === 'menu' && row.venue === st.settings?.takeaway_venue ? html`<label class="ck"><input type="checkbox" .checked=${!!row.afternoon_takeaway} @change=${e => { row.afternoon_takeaway = e.target.checked; }}>Ordinabile da asporto anche nel pomeriggio della Pizzeria (es. Pizze)</label>` : nothing}
      ${row.kind === 'menu' && row.venue === st.settings?.takeaway_venue ? html`<label class="field" style="max-width:420px"><span class="label">Gli ordini di questa sezione vanno al tablet</span><select @change=${e => { row.station = e.target.value; }}>
        <option value="kitchen" ?selected=${(row.station || 'kitchen') === 'kitchen'}>Cucina</option><option value="pizza" ?selected=${row.station === 'pizza'}>Pizzeria</option></select></label>` : nothing}
      ${formButtons(row, () => del('menu_sections', row.id, 'la sezione e tutte le sue voci'))}
    </form>`;
}
function formButtons(row, onDel) {
  return html`<div class="actions"><button type="button" class="btn btn-line" @click=${() => { st.edit = null; draw(); }}>Annulla</button>
    ${row.id && onDel ? html`<button type="button" class="btn btn-line" style="max-width:120px" @click=${onDel}>${ico('trash')}</button>` : nothing}
    <button class="btn btn-k" ?disabled=${st.busy}>${st.busy ? 'Salvo e traduco…' : 'Salva'}</button></div>`;
}

// ---------------------------------------------------------------- VARIANTI (asporto del Restaurant)
const takeawaySections = () => st.sections.filter(s => s.venue === (st.settings?.takeaway_venue || 'rest') && s.kind === 'menu');
const isTakeawaySection = id => takeawaySections().some(s => s.id === id);
const ingName = id => st.ingredients.find(g => g.id === id)?.name.it;
const norm1 = s => s.trim().toLowerCase();
// crea gli ingredienti che mancano: 1 €, aggiungibili nella sezione indicata; ritorna gli id nell'ordine scritto
async function ensureIngredients(text, sectionId) {
  const names = [...new Set(text.split(/[,;\n]/).map(x => x.trim()).filter(Boolean))];
  const ids = [];
  for (const n of names) {
    let g = st.ingredients.find(x => norm1(x.name.it) === norm1(n));
    if (!g) {
      const name = await autoTranslate({ it: n[0].toUpperCase() + n.slice(1) });
      g = await q(sb.from('ingredients').insert({ name, price: 1, add_to: [sectionId], sort: (st.ingredients.at(-1)?.sort ?? -1) + 1 }).select().single());
      st.ingredients.push(g);
    }
    if (!ids.includes(g.id)) ids.push(g.id);
  }
  return ids;
}
// nel modulo del piatto: cosa può togliere il cliente
function dishIngredients(row) {
  const list = row.ingredients = row.ingredients || [];
  const free = st.ingredients.filter(g => !list.includes(g.id));
  const add = async e => {
    const inp = e.target.closest('.ingadd').querySelector('input'); if (!inp.value.trim()) return;
    st.busy = true; draw();
    try { const ids = await ensureIngredients(inp.value, row.section_id); row.ingredients = [...list, ...ids.filter(x => !list.includes(x))]; inp.value = ''; } catch (err) { toast('Errore: ' + (err.message || err)); }
    st.busy = false; draw();
  };
  const n = st.ingredients.filter(g => g.add_to.includes(row.section_id)).length;
  return html`<div class="label mt8">Varianti asporto: ingredienti del piatto</div>
    <div class="small">Il cliente può togliere questi ingredienti senza cambiare il prezzo. ${n ? `Può anche aggiungerne ${n} a pagamento` : 'In questa sezione non può aggiungere nulla'}: si decide in "Varianti asporto".</div>
    <div class="ings">${list.map(id => html`<span class="ing">${ingName(id)}<button type="button" title="Togli" @click=${() => { row.ingredients = list.filter(x => x !== id); draw(); }}>${ico('close', 14)}</button></span>`)}
      ${list.length ? nothing : html`<span class="small">Nessun ingrediente: il cliente non può togliere nulla.</span>`}</div>
    <div class="ingadd"><label class="field"><span class="label">Aggiungi ingredienti, separati da virgola</span><input list="inglist" placeholder="es. Pomodoro, mozzarella, funghi" @keydown=${e => { if (e.key === 'Enter') { e.preventDefault(); add(e); } }}></label>
      <button type="button" class="sbtn k" ?disabled=${st.busy} @click=${add}>${ico('plus', 14)} Aggiungi</button></div>
    <datalist id="inglist">${free.map(g => html`<option value=${g.name.it}></option>`)}</datalist>`;
}
async function setPrice(g, price) {
  if (!Number.isFinite(price) || price < 0 || price > 50) { toast('Prezzo non valido'); return; }
  try { await q(sb.from('ingredients').update({ price }).eq('id', g.id)); g.price = price; toast(`${g.name.it}: ${money2(price)} ✓`); } catch (e) { toast('Errore: ' + e.message); }
}
function variantsTab() {
  const secs = takeawaySections();
  const f = norm1(st.ingFilter || '');
  const list = st.ingredients.filter(g => !f || norm1(g.name.it).includes(f));
  const dishes = st.items.filter(i => i.takeaway && isTakeawaySection(i.section_id));
  const none = dishes.filter(i => !i.ingredients?.length);
  const secName = id => secs.find(s => s.id === id)?.name.it;
  const openDish = i => { st.edit = { t: 'item', row: clone(i) }; draw(); };
  return html`<h1 class="ah">Varianti asporto</h1>
    <div class="small">Nell'asporto del ${V(st.settings?.takeaway_venue)?.name} il cliente può togliere gli ingredienti di un piatto (gratis) e aggiungerne altri al prezzo che scegli qui. Tocca un ingrediente per cambiare nome, allergeni e sezioni in cui si può aggiungere.</div>
    <div class="asec"><div class="asec-h"><b>Ingredienti e prezzi</b><span style="flex:1"></span>
        <input class="ingsearch" type="search" placeholder="Cerca" .value=${st.ingFilter || ''} @input=${e => { st.ingFilter = e.target.value; draw(); }}></div>
      ${list.map(g => html`<div class="arow ingrow">
        <div class="tx" @click=${() => { st.edit = { t: 'ingredient', row: clone(g) }; draw(); }}><b>${g.name.it}</b>${g.allergens.length ? html`<span class="small"> (${g.allergens.join(', ')})</span>` : nothing}
          <div class="small">${g.add_to.map(secName).filter(Boolean).length ? 'Si aggiunge a: ' + g.add_to.map(secName).filter(Boolean).join(', ') : 'Si può solo togliere'}${g.available ? '' : ' · finito'}</div></div>
        ${g.add_to.length ? html`<div class="pq">${[1, 2].map(p => html`<button type="button" class=${Number(g.price) === p ? 'on' : ''} @click=${() => setPrice(g, p)}>${p} €</button>`)}
          <input inputmode="decimal" aria-label="Altro prezzo" placeholder="altro" .value=${[1, 2].includes(Number(g.price)) ? '' : String(g.price).replace('.', ',')} @change=${e => { if (e.target.value.trim()) setPrice(g, Number(e.target.value.replace(',', '.'))); }}></div>` : nothing}
      </div>`)}
      <button class="sbtn mt8" @click=${() => { const pz = secs.filter(s => s.station === 'pizza').map(s => s.id); st.edit = { t: 'ingredient', row: { name: {}, price: 1, allergens: [], add_to: pz, available: true, sort: (st.ingredients.at(-1)?.sort ?? -1) + 1 } }; draw(); }}>${ico('plus', 16)} Nuovo ingrediente</button></div>
    <div class="asec"><div class="asec-h"><b>Piatti da asporto</b>${none.length ? html`<span class="tag noshow">${none.length} senza ingredienti</span>` : nothing}</div>
      ${secs.map(s => { const ds = dishes.filter(i => i.section_id === s.id); return ds.length ? html`<div class="label mt8">${s.name.it}</div>
        ${ds.map(i => html`<div class="arow" @click=${() => openDish(i)}><div class="tx"><b>${i.name.it}</b><div class="small">${(i.ingredients || []).map(ingName).filter(Boolean).join(', ') || 'Nessun ingrediente da togliere: tocca per aggiungerli'}</div></div>${ico('edit', 16)}</div>`)}` : nothing; })}</div>`;
}
function ingredientForm(row) {
  const flip = id => { row.add_to = row.add_to.includes(id) ? row.add_to.filter(x => x !== id) : [...row.add_to, id]; draw(); };
  const used = st.items.filter(i => i.ingredients?.includes(row.id)).map(i => i.name.it);
  const submit = e => {
    e.preventDefault();
    row.price = Number(String(row.price).replace(',', '.'));
    if (!row.name.it?.trim()) { toast('Scrivi il nome'); return; }
    if (!Number.isFinite(row.price) || row.price < 0 || row.price > 50) { toast('Prezzo non valido'); return; }
    if (st.ingredients.some(g => g.id !== row.id && norm1(g.name.it) === norm1(row.name.it))) { toast('Questo ingrediente esiste già'); return; }
    save('ingredients', row, ['name']);
  };
  return html`<h2>${row.id ? 'Modifica' : 'Nuovo'} ingrediente</h2><form class="mform" @submit=${submit}>
    ${i18n(row, 'name', 'Nome')}
    <label class="field" style="max-width:220px"><span class="label">Prezzo come aggiunta €</span><input inputmode="decimal" .value=${String(row.price).replace('.', ',')} @input=${e => { row.price = e.target.value; }}></label>
    <div class="label mt8">Si può aggiungere ai piatti di</div>
    <div class="flagsform">${takeawaySections().map(s => html`<label class="ck"><input type="checkbox" .checked=${row.add_to.includes(s.id)} @change=${() => flip(s.id)}>${s.name.it}</label>`)}</div>
    <div class="label mt8">Allergeni dell'ingrediente</div>
    <div class="small">Quando il cliente lo aggiunge, vede gli allergeni che il piatto non aveva.</div>
    <div class="allgrid">${ALLERGENS.slice(1).map((a, i) => html`<label class="ck"><input type="checkbox" .checked=${row.allergens.includes(i + 1)} @change=${e => { row.allergens = e.target.checked ? [...row.allergens, i + 1].sort((x, y) => x - y) : row.allergens.filter(x => x !== i + 1); }}><span class="al">${i + 1}</span>${a[0]}</label>`)}</div>
    <label class="ck"><input type="checkbox" .checked=${row.available} @change=${e => { row.available = e.target.checked; }}>Disponibile (togli = finito, non si può aggiungere)</label>
    ${used.length ? html`<div class="small">È già in: ${used.join(', ')}</div>` : nothing}
    ${formButtons(row, () => del('ingredients', row.id, `${row.name.it}? Sparisce anche dai piatti`))}</form>`;
}

// ---------------------------------------------------------------- SPECIALS
function specialsTab() {
  const list = st.specials.filter(s => s.venue === st.venue);
  const today = romeParts().date;
  return html`<h1 class="ah">Specials della lavagna</h1>${venueTabs(v => v.features?.menu)}
    <div class="small">Le date sono facoltative: se le metti, lo special compare solo in quei giorni (per esempio il weekend).</div>
    <div class="asec">${list.map((s, i) => html`<div class="arow ${s.visible ? '' : 'hid'}"><div class="tx" @click=${() => { st.edit = { t: 'special', row: clone(s) }; draw(); }}>
      <b>${s.name.it}</b><div class="small">${s.valid_from || s.valid_to ? `${s.valid_from ? fmtDay(s.valid_from, { day: 'numeric', month: 'short' }) : '…'} – ${s.valid_to ? fmtDay(s.valid_to, { day: 'numeric', month: 'short' }) : '…'}` : 'sempre'}${s.valid_to && s.valid_to < today ? ' · scaduto' : ''}</div></div>
      <div class="pr">${s.price_text ? (/^\d/.test(s.price_text) ? '€ ' + s.price_text : s.price_text) : ''}</div>
      <div class="ud"><button class="iconbtn sm" @click=${() => move('specials', list, i, -1)}>${ico('up', 14)}</button><button class="iconbtn sm" @click=${() => move('specials', list, i, 1)}>${ico('down', 14)}</button></div></div>`)}
      <button class="sbtn mt8" @click=${() => { st.edit = { t: 'special', row: { venue: st.venue, name: {}, price_text: '', valid_from: null, valid_to: null, visible: true, sort: (list.at(-1)?.sort ?? -1) + 1 } }; draw(); }}>${ico('plus', 16)} Aggiungi special</button></div>`;
}
function specialForm(row) {
  const d = k => e => { row[k] = e.target.value || null; };
  return html`<h2>Special</h2><form class="mform" @submit=${e => { e.preventDefault(); save('specials', row, ['name']); }}>
    ${i18n(row, 'name', 'Piatto')}
    <label class="field"><span class="label">Prezzo (es. 16 oppure "7 al calice")</span><input .value=${row.price_text || ''} @input=${e => { row.price_text = e.target.value; }}></label>
    <div class="two"><label class="field"><span class="label">Dal (facoltativo)</span><input type="date" .value=${row.valid_from || ''} @change=${d('valid_from')}></label>
      <label class="field"><span class="label">Al (facoltativo)</span><input type="date" .value=${row.valid_to || ''} @change=${d('valid_to')}></label></div>
    <label class="ck"><input type="checkbox" .checked=${row.visible} @change=${e => { row.visible = e.target.checked; }}>Visibile</label>
    ${formButtons(row, () => del('specials', row.id, 'lo special'))}</form>`;
}

// ---------------------------------------------------------------- EVENTI
function eventsTab() {
  const today = romeParts().date;
  const up = st.events.filter(e => e.day >= today).sort((a, b) => a.day.localeCompare(b.day));
  const past = st.events.filter(e => e.day < today);
  const row = e => html`<div class="arow ${e.visible ? '' : 'hid'}" @click=${() => { st.edit = { t: 'event', row: clone(e) }; draw(); }}>
    <div class="dt"><b>${Number(e.day.slice(8))}</b><span>${fmtDay(e.day, { month: 'short' })}</span></div>
    <div class="tx"><b>${e.title.it}</b><div class="small"><span class="dot" style="background:${V(e.venue)?.color}"></span> ${V(e.venue)?.name} · ${fmtDay(e.day, { weekday: 'long' })}${e.time ? ' · ' + e.time : ''}</div><div class="small">${e.note?.it || ''}</div></div></div>`;
  return html`<h1 class="ah">Eventi</h1>
    <button class="btn btn-k" style="max-width:280px" @click=${() => { st.edit = { t: 'event', row: { venue: 'rest', day: today, time: '19:00', title: {}, note: {}, bookable: false, visible: true } }; draw(); }}>${ico('plus')} Nuovo evento</button>
    <div class="asec mt16"><div class="label">In programma</div>${up.length ? up.map(row) : html`<div class="small">Nessun evento futuro</div>`}</div>
    ${past.length ? html`<details class="asec"><summary class="label">Passati (${past.length})</summary>${past.map(row)}</details>` : nothing}`;
}
function eventForm(row) {
  return html`<h2>Evento</h2><form class="mform" @submit=${e => { e.preventDefault(); save('events', row, ['title', 'note']); }}>
    <label class="field"><span class="label">Locale</span><select @change=${e => { row.venue = e.target.value; }}>${st.venues.map(v => html`<option value=${v.id} ?selected=${v.id === row.venue}>${v.name}</option>`)}</select></label>
    <div class="two"><label class="field"><span class="label">Giorno</span><input type="date" required .value=${row.day} @change=${e => { row.day = e.target.value; }}></label>
      <label class="field"><span class="label">Ora</span><input type="time" .value=${row.time || ''} @change=${e => { row.time = e.target.value || null; }}></label></div>
    ${i18n(row, 'title', 'Titolo')}
    ${i18n(row, 'note', 'Dettagli (prezzo, su prenotazione…)')}
    <label class="ck"><input type="checkbox" .checked=${row.visible} @change=${e => { row.visible = e.target.checked; }}>Visibile</label>
    ${formButtons(row, () => del('events', row.id, "l'evento"))}</form>`;
}

// ---------------------------------------------------------------- LOCALI
function hoursToText(r) { return (r || []).map(([a, b]) => `${a}-${b}`).join(', '); }
function textToHours(s) {
  s = (s || '').trim(); if (!s || /chius/i.test(s)) return [];
  return s.split(/[,;]/).map(p => p.trim().replace(/\./g, ':').split(/\s*[-–]\s*/)).map(([a, b]) => [norm(a), norm(b)]).filter(([a, b]) => a && b);
}
function norm(t) { const m = /^(\d{1,2})(?::(\d{2}))?$/.exec((t || '').trim()); return m ? `${m[1].padStart(2, '0')}:${m[2] || '00'}` : null; }
// servizi con nome (orari per servizio) e tavoli per zona
const SVC = { breakfast: 'Colazioni', bar: 'Bar', lunch: 'Pranzo', pizzeria: 'Pizzeria', dinner: 'Cena' };
const mdToText = md => md ? `${Number(md.slice(3))}/${Number(md.slice(0, 2))}` : '';
function textToMd(s) { const m = /^(\d{1,2})\s*[\/.-]\s*(\d{1,2})$/.exec((s || '').trim()); return m ? `${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; }
function tablesToText(list) {
  const out = []; let run = null;
  for (const t of list || []) {
    const m = /^(\d+)([a-z]*)$/i.exec(t);
    if (run && m && m[2] === run.suf && Number(m[1]) === run.b + 1) { run.b++; continue; }
    if (run) out.push(run.a === run.b ? `${run.a}${run.suf}` : `${run.a}${run.suf}-${run.b}${run.suf}`);
    run = m ? { a: Number(m[1]), b: Number(m[1]), suf: m[2] } : null;
    if (!m) out.push(t);
  }
  if (run) out.push(run.a === run.b ? `${run.a}${run.suf}` : `${run.a}${run.suf}-${run.b}${run.suf}`);
  return out.join(', ');
}
function textToTables(s) {
  return [...new Set((s || '').split(/[,;\s]+/).filter(Boolean).flatMap(p => {
    const m = /^(\d+)([a-z]*)-(\d+)([a-z]*)$/i.exec(p);
    if (m && (m[2] || m[4]) === (m[4] || m[2]) && Number(m[3]) >= Number(m[1]) && Number(m[3]) - Number(m[1]) < 200) {
      const suf = m[2] || m[4];
      return Array.from({ length: Number(m[3]) - Number(m[1]) + 1 }, (_, i) => `${Number(m[1]) + i}${suf}`);
    }
    return [p];
  }))];
}
function servicesEditor(v) {
  const sv = v.services = v.services || [];
  return html`<div class="label mt8">Orari per servizio <span class="small">(es. 12-14:30 · vuoto = chiuso quel giorno)</span></div>
    <div class="small">Ogni fascia ha un nome e, se serve, un periodo (es. Pizzeria dal 1/7 al 31/8). Sulla pagina del locale si vedono con il nome; "aperto ora" li considera tutti. L'asporto segue Pranzo e Cena (e la Pizzeria, solo pizze). Turni e coperti delle prenotazioni non cambiano: sono in "Prenotazioni".</div>
    ${sv.map((s, i) => html`<div class="svc">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <select style="height:40px;border-radius:12px;border:1.5px solid #000;padding:0 10px;background:transparent;font-weight:700" @change=${e => { s.kind = e.target.value; draw(); }}>${Object.entries(SVC).map(([k, l]) => html`<option value=${k} ?selected=${s.kind === k}>${l}</option>`)}</select>
        <label class="field" style="width:110px;margin:0"><span class="label">Dal (g/m)</span><input placeholder="sempre" .value=${mdToText(s.from)} @change=${e => { s.from = textToMd(e.target.value); if (!s.from) delete s.from; draw(); }}></label>
        <label class="field" style="width:110px;margin:0"><span class="label">Al (g/m)</span><input placeholder="sempre" .value=${mdToText(s.to)} @change=${e => { s.to = textToMd(e.target.value); if (!s.to) delete s.to; draw(); }}></label>
        <span style="flex:1"></span>
        <button type="button" class="iconbtn sm" title="Su" ?disabled=${!i} @click=${() => { sv.splice(i - 1, 0, sv.splice(i, 1)[0]); draw(); }}>${ico('up', 16)}</button>
        <button type="button" class="sbtn" @click=${() => { sv.splice(i, 1); draw(); }}>${ico('trash', 14)} Togli</button></div>
      <div class="hoursgrid">${DAYS.map((d, k) => html`<label class="field"><span class="label">${d}</span><input .value=${hoursToText(s.hours?.[String(k + 1)])} @change=${e => { s.hours = { ...(s.hours || {}), [String(k + 1)]: textToHours(e.target.value) }; draw(); }}></label>`)}</div>
      <button type="button" class="sbtn" @click=${() => { const l = s.hours?.['1'] || []; s.hours = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(d => [String(d), l])); draw(); }}>Copia il lunedì su tutti i giorni</button>
    </div>`)}
    <button type="button" class="sbtn" @click=${() => { sv.push({ kind: 'bar', hours: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(d => [String(d), []])) }); draw(); }}>${ico('plus', 14)} Aggiungi un servizio</button>`;
}
function tablesEditor(v) {
  const zs = v.tables = v.tables || [];
  return html`<div class="label mt8">Tavoli per zona</div>
    <div class="small">Per l'assegnazione dei tavoli dal tablet. Numeri separati da virgola, intervalli col trattino: es. <b>1-12</b>, <b>1b-9b</b>, <b>22-47</b>.</div>
    ${zs.map((z, i) => html`<div class="two" style="align-items:end">
      <label class="field"><span class="label">Zona</span><input .value=${z.zone || ''} @change=${e => { z.zone = e.target.value.trim(); }}></label>
      <div style="display:flex;gap:8px;align-items:end"><label class="field" style="flex:1"><span class="label">Tavoli (${(z.tables || []).length})</span><input .value=${tablesToText(z.tables)} @change=${e => { z.tables = textToTables(e.target.value); draw(); }}></label>
        <button type="button" class="sbtn" style="margin-bottom:6px" @click=${() => { zs.splice(i, 1); draw(); }}>${ico('trash', 14)}</button></div></div>`)}
    <button type="button" class="sbtn" @click=${() => { zs.push({ zone: '', tables: [] }); draw(); }}>${ico('plus', 14)} Aggiungi una zona</button>`;
}
function venuesTab() {
  const v = st.edit?.t === 'venue' ? st.edit.row : null;
  if (!v) { st.edit = { t: 'venue', row: clone(V(st.venue)) }; return venuesTab(); }
  const f = v.features = v.features || {};
  return html`<h1 class="ah">Locali</h1>
    <div class="chips" style="padding:0;margin:0 0 14px">${st.venues.map(x => html`<button class="chip ${x.id === v.id ? 'on' : ''}" @click=${() => { st.venue = x.id; st.edit = { t: 'venue', row: clone(x) }; draw(); }}><span class="dot" style="background:${x.color};margin-right:6px"></span>${x.name}</button>`)}</div>
    <form class="mform panel" @submit=${e => { e.preventDefault(); save('venues', v, ['tagline', 'description', 'short', 'hours_note', 'place_note']).then(() => { st.edit = { t: 'venue', row: clone(V(v.id)) }; draw(); }); }}>
      <div class="vprev" style="background:${v.color};color:${v.fg}"><img src=${logoFor(v.id, v.fg)} alt=""></div>
      ${i18n(v, 'tagline', 'Frase scritta a mano')}
      ${i18n(v, 'short', 'Testo breve (riquadro in home)', { multiline: true })}
      ${i18n(v, 'description', 'Descrizione (pagina del locale)', { multiline: true })}
      <div class="two"><label class="field"><span class="label">Apertura stagione</span><input type="date" .value=${v.season_from || ''} @change=${e => { v.season_from = e.target.value || null; }}></label>
        <label class="field"><span class="label">Chiusura stagione</span><input type="date" .value=${v.season_to || ''} @change=${e => { v.season_to = e.target.value || null; }}></label></div>
      ${v.services?.length ? servicesEditor(v) : html`<div class="label mt8">Orari della settimana <span class="small">(es. 12-14:30, 18:30-22:30 · vuoto = chiuso)</span></div>
      <div class="hoursgrid">${DAYS.map((d, i) => html`<label class="field"><span class="label">${d}</span><input .value=${hoursToText(v.hours?.[String(i + 1)])} @change=${e => { v.hours = { ...(v.hours || {}), [String(i + 1)]: textToHours(e.target.value) }; draw(); }}></label>`)}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="sbtn" @click=${() => { const l = v.hours?.['1'] || []; v.hours = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(d => [String(d), l])); draw(); }}>Copia il lunedì su tutti i giorni</button>
        <button type="button" class="sbtn" @click=${() => { v.services = [{ kind: 'bar', hours: clone(v.hours || {}) }]; draw(); }}>Dividi gli orari per servizio (Bar, Colazioni, Pranzo…)</button></div>`}
      ${i18n(v, 'hours_note', 'Nota sotto gli orari (facoltativa)')}
      ${v.features?.booking ? tablesEditor(v) : nothing}
      ${i18n(v, 'place_note', 'Dove si trova nel campeggio')}
      <label class="field" style="max-width:220px"><span class="label">Minuti a piedi dalla reception</span><input type="number" min="0" .value=${v.walk_minutes ?? ''} @input=${e => { v.walk_minutes = e.target.value ? Number(e.target.value) : null; }}></label>
      <div class="label mt8">Foto</div>
      <div class="small">La prima foto della galleria è quella del riquadro in home. La foto grande è quella in alto nella pagina del locale.</div>
      <div class="photos"><div class="ph big" style="background-image:url(${v.hero_photo})"><span>grande</span></div>
        ${(v.photos || []).map((p, i) => html`<div class="ph" style="background-image:url(${p})"><button type="button" title="Togli" @click=${() => { v.photos.splice(i, 1); draw(); }}>${ico('close', 14)}</button>
          ${i ? html`<button type="button" class="l" title="Prima" @click=${() => { v.photos.unshift(v.photos.splice(i, 1)[0]); draw(); }}>${ico('up', 14)}</button>` : nothing}</div>`)}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${photoInput(u => { v.hero_photo = u; }, v.id, 'Cambia foto grande')}${photoInput(u => { v.photos = [...(v.photos || []), u]; }, v.id, 'Aggiungi alla galleria')}</div>
      <div class="label mt8">Cosa mostra la pagina</div>
      <div class="flagsform">${[['menu', 'Menu'], ['wine', 'Carta dei vini'], ['booking', 'Prenotazione tavoli'], ['takeaway', 'Asporto'], ['aisles', 'Corsie (Market)']].map(([k, l]) => html`<label class="ck"><input type="checkbox" .checked=${!!f[k]} @change=${e => { f[k] = e.target.checked; }}>${l}</label>`)}</div>
      <div class="actions"><button class="btn btn-k" ?disabled=${st.busy}>${st.busy ? 'Salvo e traduco…' : 'Salva il locale'}</button></div>
    </form>`;
}

// ---------------------------------------------------------------- PRENOTAZIONI (impostazioni)
function bookingTab() {
  const vs = st.venues.filter(v => v.features?.booking);
  if (!vs.find(v => v.id === st.venue)) st.venue = vs[0]?.id;
  const v = st.edit?.t === 'booking' && st.edit.row.id === st.venue ? st.edit.row : (st.edit = { t: 'booking', row: clone(V(st.venue)) }).row;
  const b = v.booking = v.booking || {};
  b.services = b.services || [];
  const num = k => e => { b[k] = Number(e.target.value); };
  // "18:00+18:30=60, 19:30+20:00=60": orari uniti da + sono un turno con coperti in comune
  const slotText = s => { const g = []; (s.slots || []).forEach(x => { const k = x.g || x.t; const e = g.find(y => y.k === k); e ? e.t.push(x.t) : g.push({ k, t: [x.t], cap: x.cap }); }); return g.map(y => `${y.t.join('+')}=${y.cap}`).join(', '); };
  const parseSlots = txt => txt.split(/[,;\n]/).map(p => p.trim()).filter(Boolean).flatMap(p => { const [ts, c] = p.split(/\s*=\s*/); const times = ts.split(/\s*[+\/]\s*/).map(norm).filter(Boolean); return times.map(t => ({ t, g: times[0], cap: Number(c) || 0 })); });
  const turnTotal = s => { const seen = {}; (s.slots || []).forEach(x => { seen[x.g || x.t] = x.cap; }); return Object.values(seen).reduce((a, b) => a + b, 0); };
  return html`<h1 class="ah">Prenotazioni tavoli</h1>
    <div class="chips" style="padding:0;margin:0 0 14px">${vs.map(x => html`<button class="chip ${x.id === v.id ? 'on' : ''}" @click=${() => { st.venue = x.id; st.edit = null; draw(); }}>${x.name}</button>`)}</div>
    <form class="mform panel" @submit=${e => { e.preventDefault(); save('venues', v, []).then(() => { st.edit = null; draw(); }); }}>
      <label class="ck big"><input type="checkbox" .checked=${!!b.enabled} @change=${e => { b.enabled = e.target.checked; draw(); }}>Prenotazioni online attive</label>
      <div class="label mt8">Turni e coperti</div>
      <div class="small">Per ogni servizio scrivi i turni con i coperti. Gli orari d'arrivo dello stesso turno vanno uniti con +, es. <b>18:00+18:30=60, 19:30+20:00=60</b>: due turni da 60, l'ospite sceglie l'orario d'arrivo. Per fasce separate: <b>19:00=20, 19:30=20</b>.</div>
      ${b.services.map((s, i) => html`<div class="svc">
        <div style="display:flex;align-items:center;gap:10px"><b>${s.id === 'lunch' ? 'Pranzo' : 'Cena'}</b><span style="flex:1"></span><button type="button" class="sbtn" @click=${() => { b.services.splice(i, 1); draw(); }}>${ico('trash', 14)} Togli</button></div>
        <div class="daysck">${DAYS.map((d, k) => html`<label class="ck"><input type="checkbox" .checked=${(s.days || []).includes(k + 1)} @change=${e => { s.days = e.target.checked ? [...(s.days || []), k + 1].sort() : s.days.filter(x => x !== k + 1); }}>${d}</label>`)}</div>
        <label class="field"><span class="label">Turni = coperti</span><input .value=${slotText(s)} @change=${e => { s.slots = parseSlots(e.target.value); draw(); }}></label>
        <div class="small">Totale: ${turnTotal(s)} coperti per servizio</div></div>`)}
      <div style="display:flex;gap:8px">${['lunch', 'dinner'].filter(k => !b.services.find(s => s.id === k)).map(k => html`<button type="button" class="sbtn" @click=${() => { b.services.push({ id: k, days: [1, 2, 3, 4, 5, 6, 7], slots: k === 'lunch' ? [{ t: '12:30', g: '12:30', cap: 30 }] : [{ t: '19:00', g: '19:00', cap: 50 }, { t: '21:00', g: '21:00', cap: 50 }] }); b.services.sort((a) => a.id === 'lunch' ? -1 : 1); draw(); }}>${ico('plus', 14)} ${k === 'lunch' ? 'Pranzo' : 'Cena'}</button>`)}</div>
      <div class="label mt8">Conferma</div>
      <label class="field" style="max-width:420px"><span class="label">Conferma automatica fino a quante persone? (0 = le confermano sempre i camerieri)</span><input type="number" min="0" max="40" .value=${b.auto_confirm_max ?? 0} @input=${num('auto_confirm_max')}></label>
      <div class="small">Oltre questo numero la richiesta arriva sul tablet "da confermare" e l'ospite vede "in attesa".</div>
      <div class="two"><label class="field"><span class="label">Massimo persone per prenotazione</span><input type="number" min="1" max="40" .value=${b.max_people ?? 10} @input=${num('max_people')}></label>
        <label class="field"><span class="label">Prenotabile fino a quanti giorni prima</span><input type="number" min="1" max="120" .value=${b.days_ahead ?? 30} @input=${num('days_ahead')}></label></div>
      <label class="field" style="max-width:420px"><span class="label">Preavviso minimo (minuti)</span><input type="number" min="0" .value=${b.min_notice_min ?? 60} @input=${num('min_notice_min')}></label>
      <label class="field"><span class="label">Giorni chiusi (date separate da virgola, es. 2027-08-15)</span><input .value=${(b.closed_dates || []).join(', ')} @change=${e => { b.closed_dates = e.target.value.split(/[,\s]+/).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)); }}></label>
      <div class="actions"><button class="btn btn-k" ?disabled=${st.busy}>Salva</button></div>
    </form>`;
}

// ---------------------------------------------------------------- ASPORTO e GENERALI
function settingsTab() {
  const s = st.edit?.t === 'settings' ? st.edit.row : (st.edit = { t: 'settings', row: clone(st.settings) }).row;
  s.privacy = s.privacy || {};
  const p = k => e => { s.privacy[k] = e.target.value; };
  return html`<h1 class="ah">Asporto e impostazioni</h1>
    <form class="mform panel" @submit=${e => { e.preventDefault(); save('settings', s, ['takeaway_note']).then(() => { st.edit = null; draw(); }); }}>
      <div class="label">Asporto</div>
      <label class="ck big"><input type="checkbox" .checked=${s.takeaway_open} @change=${e => { s.takeaway_open = e.target.checked; }}>Asporto attivo (si può mettere in pausa anche dal tablet)</label>
      <div class="two"><label class="field"><span class="label">Locale che riceve gli ordini</span><select @change=${e => { s.takeaway_venue = e.target.value; }}>${st.venues.map(v => html`<option value=${v.id} ?selected=${v.id === s.takeaway_venue}>${v.name}</option>`)}</select></label>
</div>
      <div class="label mt16">Tempi di preparazione (contano i piatti di quell'ordine per cucina o pizzeria)</div>
      ${(() => { const b = s.prep_bands || [[3, 10], [8, 15], [null, 20]]; s.prep_bands = b;
        const num = (i, j) => e => { b[i][j] = Number(e.target.value); };
        return html`<div class="bands">
          <div>Da 1 a <input type="number" min="1" max="30" .value=${b[0][0]} @input=${num(0, 0)}> piatti: <input type="number" min="1" max="90" .value=${b[0][1]} @input=${num(0, 1)}> min</div>
          <div>Fino a <input type="number" min="2" max="40" .value=${b[1][0]} @input=${num(1, 0)}> piatti: <input type="number" min="1" max="90" .value=${b[1][1]} @input=${num(1, 1)}> min</div>
          <div>Oltre: <input type="number" min="1" max="120" .value=${b[2][1]} @input=${num(2, 1)}> min</div></div>`; })()}
      <div class="two"><label class="field"><span class="label">Pizze nel forno in contemporanea</span><input type="number" min="1" max="60" .value=${s.pizza_capacity ?? 10} @input=${e => { s.pizza_capacity = Number(e.target.value); }}></label>
        <label class="field"><span class="label">Ordini che la cucina prepara insieme</span><input type="number" min="1" max="20" .value=${s.kitchen_parallel ?? 1} @input=${e => { s.kitchen_parallel = Number(e.target.value); }}></label></div>
      <div class="small">L'attesa per l'ospite si calcola da sola: gli ordini si preparano in ordine d'arrivo, ognuno col suo tempo secondo i piatti; la pizzeria ne cuoce più insieme finché ci stanno nel forno. Per un ordine misto vale la parte più lenta. Si aggiorna a ogni «Inizio» e «Pronto». Dal tablet del bar si può correggere a mano: vale solo per quel giorno.</div>
      <label class="field" style="max-width:420px"><span class="label">Ordini aperti al massimo per piazzola</span><input type="number" min="1" max="10" .value=${s.max_open_orders_per_pitch} @input=${e => { s.max_open_orders_per_pitch = Number(e.target.value); }}></label>
      ${i18n(s, 'takeaway_note', 'Frase sotto il tempo d\'attesa')}
      <div class="small">Gli ordini si accettano solo negli orari di apertura del locale che li riceve.</div>
      <div class="label mt16">Dati per l'informativa privacy</div>
      <label class="field"><span class="label">Ragione sociale (titolare)</span><input .value=${s.privacy.owner || ''} @input=${p('owner')}></label>
      <div class="two"><label class="field"><span class="label">Indirizzo sede</span><input .value=${s.privacy.address || ''} @input=${p('address')}></label>
        <label class="field"><span class="label">P. IVA</span><input .value=${s.privacy.vat || ''} @input=${p('vat')}></label></div>
      <label class="field"><span class="label">Email per la privacy</span><input type="email" .value=${s.privacy.email || ''} @input=${p('email')}></label>
      <div class="label mt16">Mappa del campeggio</div>
      <div class="small">Se carichi una piantina vera, sostituisce il disegno nella pagina Mappa.</div>
      ${s.map_image ? html`<img src=${s.map_image} style="max-width:320px;border-radius:14px" alt="">` : nothing}
      <div style="display:flex;gap:8px">${photoInput(u => { s.map_image = u; }, 'map', 'Carica piantina')}${s.map_image ? html`<button type="button" class="sbtn" @click=${() => { s.map_image = null; draw(); }}>Usa il disegno</button>` : nothing}</div>
      <div class="actions"><button class="btn btn-k" ?disabled=${st.busy}>Salva</button></div>
    </form>
    <div class="panel mt16"><div class="label">Link utili</div>
      <div class="small mt8">Portale ospiti: <a href="./" target="_blank">${location.origin + location.pathname.replace('admin.html', '')}</a><br>
      Tablet staff: <a href="staff.html" target="_blank">${location.origin + location.pathname.replace('admin.html', 'staff.html')}</a></div></div>`;
}

// ---------------------------------------------------------------- UTENTI
async function usersCall(body) {
  st.busy = true; draw();
  const { data, error } = await sb.functions.invoke('admin-users', { body });
  st.busy = false;
  if (error || data?.error) { toast('Errore: ' + (data?.error || error?.message)); draw(); return false; }
  await loadProfiles(); toast('Fatto ✓'); draw(); return true;
}
function usersTab() {
  if (!st.profiles.length) loadProfiles().then(draw);
  return html`<h1 class="ah">Utenti</h1>
    <div class="small">Admin: vede e modifica tutto, tranne l'area Gestione (contabilità), riservata a chi è stato autorizzato a parte. Staff: solo la schermata del tablet (asporto, prenotazioni, esauriti, turni). Dipendente: solo i turni pubblicati, in sola lettura; può bastare un accesso unico per tutti.</div>
    <div class="asec mt16">${st.profiles.map(p => html`<div class="arow"><div class="tx"><b>${p.display_name}</b> <span class="tag ${p.role === 'admin' ? 'arrived' : 'confirmed'}">${p.role}</span><div class="small">Accesso: ${shortUser(p.email)}</div></div>
      <div class="ud" style="flex-direction:row;gap:6px">
        <button class="sbtn" @click=${async () => { const pw = prompt('Nuova password (almeno 8 caratteri) per ' + p.display_name); if (pw) usersCall({ action: 'password', user_id: p.user_id, password: pw }); }}>Password</button>
        ${p.user_id !== st.me.user_id ? html`<button class="sbtn" @click=${() => { if (confirm('Eliminare ' + p.display_name + '?')) usersCall({ action: 'delete', user_id: p.user_id }); }}>${ico('trash', 14)}</button>` : nothing}</div></div>`)}</div>
    <form class="mform panel mt16" @submit=${async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); if (await usersCall({ action: 'create', ...f })) e.target.reset(); }}>
      <div class="label">Nuovo utente</div>
      <div class="two"><label class="field"><span class="label">Nome</span><input name="name" required placeholder="Cucina"></label>
        <label class="field"><span class="label">Accesso (parola semplice o email)</span><input name="login" required placeholder="cucina" autocapitalize="none"></label></div>
      <div class="two"><label class="field"><span class="label">Password (min. 8)</span><input name="password" required minlength="8"></label>
        <label class="field"><span class="label">Ruolo</span><select name="role"><option value="staff">Staff (tablet)</option><option value="dipendente">Dipendente (solo turni)</option><option value="admin">Admin</option></select></label></div>
      <div class="actions"><button class="btn btn-k" ?disabled=${st.busy}>Crea utente</button></div>
    </form>`;
}

// ---------------------------------------------------------------- STATISTICHE
async function loadStats() {
  try { st.stats = await q(sb.rpc('stats', { p_from: st.range.from, p_to: st.range.to })); } catch (e) { toast('Errore: ' + e.message); }
  try { st.stats.times = await q(sb.rpc('takeaway_times', { p_from: st.range.from, p_to: st.range.to })); } catch (e) {}
  draw();
}
function bars(obj, labels = {}) {
  const e = Object.entries(obj || {}).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...e.map(x => x[1]));
  return e.length ? html`<div class="bars">${e.map(([k, n]) => html`<div class="b"><span>${labels[k] || k}</span><i style="width:${n / max * 100}%"></i><b>${n}</b></div>`)}</div>` : html`<div class="small">Nessun dato</div>`;
}
function statsTab() {
  if (!st.stats) loadStats();
  const s = st.stats || {};
  const set = (from, to) => { st.range = { from, to }; loadStats(); };
  const today = romeParts().date;
  const pages = { home: 'Home', asporto: 'Asporto', carrello: 'Carrello', prenota: 'Prenota', eventi: 'Eventi', mappa: 'Mappa', locali: 'Locali', privacy: 'Privacy' };
  st.venues.forEach(v => { pages['v_' + v.id] = v.name; pages['v_' + v.id + '_menu'] = v.name + ' · menu'; pages['v_' + v.id + '_vini'] = v.name + ' · vini'; });
  const tot = Object.values(s.visits_by_lang || {}).reduce((a, b) => a + b, 0);
  return html`<h1 class="ah">Statistiche</h1>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <button class="sbtn" @click=${() => set(today, today)}>Oggi</button><button class="sbtn" @click=${() => set(addDays(today, -6), today)}>7 giorni</button>
      <button class="sbtn" @click=${() => set(addDays(today, -29), today)}>30 giorni</button><button class="sbtn" @click=${() => set(today.slice(0, 4) + '-01-01', today)}>Stagione</button>
      <input type="date" .value=${st.range.from} @change=${e => set(e.target.value, st.range.to)}> → <input type="date" .value=${st.range.to} @change=${e => set(st.range.from, e.target.value)}></div>
    <div class="kpis mt16">
      <div><b>${tot}</b><span>aperture del portale</span></div>
      <div><b>${s.orders?.count ?? '–'}</b><span>ordini asporto</span></div>
      <div><b>${s.orders ? money2(s.orders.total) : '–'}</b><span>incasso asporto</span></div>
      <div><b>${Object.values(s.reservations || {}).reduce((a, r) => a + r.people, 0)}</b><span>coperti prenotati</span></div></div>
    <div class="grid2 mt16">
      <div class="panel"><div class="label">Lingue degli ospiti</div>${bars(s.visits_by_lang, { de: 'Tedesco', nl: 'Olandese', en: 'Inglese', it: 'Italiano', fr: 'Francese' })}</div>
      <div class="panel"><div class="label">Pagine più viste</div>${bars(s.visits_by_page, pages)}</div>
      <div class="panel"><div class="label">Piatti più ordinati</div>${bars(Object.fromEntries((s.top_items || []).map(x => [x.name, x.qty])))}</div>
      <div class="panel"><div class="label">Prenotazioni per locale</div>${Object.entries(s.reservations || {}).map(([k, r]) => html`<div class="kv"><span>${V(k)?.name}</span><b>${r.count} tavoli · ${r.people} coperti · ${r.noshow} no-show</b></div>`)}
        ${s.orders?.rejected ? html`<div class="kv"><span>Ordini rifiutati</span><b>${s.orders.rejected}</b></div>` : nothing}</div>
      ${s.times ? html`<div class="panel"><div class="label">Tempi dell'asporto (minuti medi)</div>
        ${[['In attesa in cucina, prima di «Inizio»', s.times.queue_kitchen], ['Preparazione in cucina', s.times.prep_kitchen], ['In coda in pizzeria, prima di «Inizio»', s.times.queue_pizza], ['Preparazione in pizzeria', s.times.prep_pizza], ['Dall\'ordine a tutto pronto', s.times.to_ready], ['Dall\'ordine alla consegna', s.times.to_delivered]].map(([l, v]) => html`<div class="kv"><span>${l}</span><b>${v ?? '–'}</b></div>`)}
        <div class="kv"><span>Ordini dal portale / al banco</span><b>${s.times.portal} / ${s.times.bar}</b></div></div>` : nothing}
    </div>
    <div class="small mt16">Contiamo solo numeri anonimi: nessun dato personale. I nomi degli ospiti si cancellano ogni lunedì notte.</div>`;
}

const turni = turniAdmin({ store: turniStore, draw: () => draw(), toast, staffUrl: new URL('staff.html#turni', location.href).href });

// ---------------------------------------------------------------- shell
const TABS = [['menu', 'Menu e vini', 'menu'], ['varianti', 'Varianti asporto', 'edit'], ['specials', 'Specials', 'star'], ['eventi', 'Eventi', 'cal'], ['locali', 'Locali e orari', 'store'], ['prenotazioni', 'Prenotazioni', 'clock'], ['turni', 'Turni', 'user'], ['impostazioni', 'Asporto e privacy', 'gear'], ['utenti', 'Utenti', 'user'], ['statistiche', 'Statistiche', 'chart']];
function editor() {
  const e = st.edit; if (!e || ['venue', 'booking', 'settings'].includes(e.t)) return nothing;
  const body = e.t === 'item' ? itemForm(e.row) : e.t === 'section' ? sectionForm(e.row) : e.t === 'special' ? specialForm(e.row) : e.t === 'event' ? eventForm(e.row) : e.t === 'ingredient' ? ingredientForm(e.row) : nothing;
  return html`<div class="modal top" @click=${ev => { if (ev.target === ev.currentTarget) { st.edit = null; draw(); } }}><div class="box wide aform">${body}</div></div>`;
}
function draw() {
  if (st.me === undefined) { render(html`<div class="skeleton">Un attimo…</div>`, $app); return; }
  if (!st.me || st.me.role !== 'admin') {
    render(html`${loginView(st, draw, start, 'Pagina admin')}${st.me && st.me.role !== 'admin' ? html`<div class="center small">Questo utente non è admin. <a href="staff.html">Vai al tablet</a> · <a href="#" @click=${logout}>Esci</a></div>` : nothing}`, $app);
    return;
  }
  const body = { menu: menuTab, varianti: variantsTab, specials: specialsTab, eventi: eventsTab, locali: venuesTab, prenotazioni: bookingTab, turni: turni.view, impostazioni: settingsTab, utenti: usersTab, statistiche: statsTab }[st.tab] || menuTab;
  render(html`<div class="adm">
    <aside><img src="img/logo_mamas_iv.png" alt="MAMA'S"><div class="label" style="color:var(--soft);margin:6px 0 18px">Admin</div>
      ${TABS.map(([k, l, i]) => html`<a href="#${k}" class=${st.tab === k ? 'on' : ''}>${ico(i, 18)} ${l}</a>`)}
      <span style="flex:1"></span>
      ${st.gestione ? html`<a href="gestione.html">${ico('euro', 18)} Gestione</a>` : nothing}
      <a href="staff.html">${ico('bell', 18)} Tablet staff</a><a href="./" target="_blank">${ico('eye', 18)} Vedi il portale</a>
      <a href="#" @click=${e => { e.preventDefault(); logout(); }}>${ico('logout', 18)} Esci (${st.me.display_name})</a></aside>
    <main class=${st.tab === 'turni' ? 'wide' : ''}>${st.venues.length ? body() : html`<div class="skeleton">Carico…</div>`}</main></div>
    ${editor()}${st.tab === 'turni' ? turni.editor() : nothing}${st.toast ? html`<div class="toast">${st.toast}</div>` : nothing}`, $app);
}
window.addEventListener('hashchange', () => { st.tab = location.hash.replace('#', '') || 'menu'; st.edit = null; turni.closeEditor(); if (st.tab === 'statistiche') st.stats = null; if (st.tab === 'utenti') st.profiles = []; draw(); window.scrollTo(0, 0); });
async function start() {
  st.me = await currentProfile();
  if (st.me?.role === 'admin') { await loadAll(); st.gestione = !!(await sb.rpc('gst_me')).data?.listed; }
  draw();
}
draw();
start().catch(e => { console.error(e); st.me = null; draw(); });
