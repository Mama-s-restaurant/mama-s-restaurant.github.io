import { html, svg, render, nothing } from 'lit-html';
import { unsafeHTML } from 'lit-html/directives/unsafe-html.js';
import { unsafeSVG } from 'lit-html/directives/unsafe-svg.js';
import { keyed } from 'lit-html/directives/keyed.js';
import { TRATTI, PAROLE } from './lib/gesso.js';
import { t, tr, setLang, getLang, detectLang, LANGS, allergenName, errorText, fmtDate } from './lib/i18n.js';
import { ico, romeParts, serviceActive, venueStatus, todayHours, hoursGroups, money, money2, fmtDay, fmtTime, addDays, dowOf, logoFor, COL, cap, beep, alarm, inSeason } from './lib/util.js';
import { makeKey, parseKey, baseOf, extrasOf, canVary, cartLine, orderItem, cleanKey, sumQty } from './lib/variants.js';
import { loadContent, cachedContent, api, mine, addMine, patchMine, dropOldMine } from './lib/api.js';
import { PREFIXES, guessPrefix, toIntl } from './lib/phone.js';

// ------------------------------------------------------------------ stato
const st = {
  c: cachedContent(),
  ta: null,                   // stato asporto
  cart: loadCart(),
  route: [],
  query: {},
  modal: null,
  toast: '',
  openDish: null,             // piatto con allergeni aperti
  form: {},                   // dati inseriti dall'ospite (ricordati)
  busy: false,
  err: '',
  order: null, booking: null, // pagine di stato
  bk: { venue: null, day: null, service: null, time: null, people: 2, slots: null },
  chip: {},
  live: {},                   // ordini in corso di questo telefono: token -> stato
  alert: null, notice: null,  // avviso a tutto schermo / striscia in alto
};
let audio = null;
try { st.form = JSON.parse(localStorage.getItem('mamas_guest')) || {}; } catch (e) {}

function loadCart() { try { return JSON.parse(sessionStorage.getItem('mamas_cart')) || {}; } catch (e) { return {}; } }
function saveCart() { try { sessionStorage.setItem('mamas_cart', JSON.stringify(st.cart)); } catch (e) {} }
function saveForm() { try { localStorage.setItem('mamas_guest', JSON.stringify({ name: st.form.name, pitch: st.form.pitch, phone: st.form.phone, cc: st.form.cc })); } catch (e) {} }

const $app = document.getElementById('app');
const go = h => { location.hash = h; };
const V = id => st.c?.venues.find(v => v.id === id);
const sectionsOf = (venue, kind) => (st.c?.sections || []).filter(s => s.venue === venue && s.kind === kind);
// menu unico: piatti e sezioni del bar (kind 'bar' = non ordinabili da asporto), nell'ordine scelto dall'admin
const menuOf = venue => (st.c?.sections || []).filter(s => s.venue === venue && (s.kind === 'menu' || s.kind === 'bar'));
const itemsOf = sid => (st.c?.items || []).filter(i => i.section_id === sid);
const eventsOf = venue => (st.c?.events || []).filter(e => !venue || e.venue === venue);
function toast(msg) { st.toast = msg; draw(); clearTimeout(toast.h); toast.h = setTimeout(() => { st.toast = ''; draw(); }, 3500); }
function ensureAudio() {
  try { if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
}

// ------------------------------------------------------------------ pezzi comuni
function langBtn(dark) {
  return html`<button class="langbtn" @click=${() => { st.modal = 'lang'; draw(); }} aria-label="Language">${ico('globe', 18)} ${getLang()}</button>`;
}
function topbar(title, opts = {}) {
  const back = opts.back ?? '#/';
  return html`<div class="topbar" style=${opts.color ? `color:${opts.color}` : ''}>
    ${back === false ? html`<span style="width:40px"></span>` : html`<button class="iconbtn" aria-label=${t('back')} @click=${() => (history.length > 1 && !opts.hard) ? history.back() : go(back)}>${ico(opts.close ? 'close' : 'back')}</button>`}
    ${opts.logo ? html`<img src="img/logo_mamas_${opts.logo}.png" alt="MAMA'S" style="height:20px;width:auto">` : html`<div class="label">${title || ''}</div>`}
    ${opts.noLang ? html`<span style="width:40px"></span>` : langBtn()}
  </div>`;
}
function tabbar() {
  const r = st.route[0] || '';
  const n = sumQty(st.cart);
  const tabs = [['', 'home', t('home')], ['locali', 'store', t('venues')], ['asporto', 'bag', t('tab_takeaway')], ['prenota', 'cal', t('book')], ['mappa', 'map', t('map')]];
  const on = k => (k === r) || (k === '' && r === 'eventi') || (k === 'locali' && r === 'v') || (k === 'asporto' && (r === 'carrello' || r === 'ordine'));
  return html`<div class="tabbar"><nav>${tabs.map(([k, i, l]) => html`
    <a class="tab ${on(k) ? 'on' : ''}" href="#/${k}">${ico(i, 24)}${k === 'asporto' && n ? html`<span class="badge">${n}</span>` : nothing}<span>${l}</span></a>`)}</nav></div>`;
}
function langModal() {
  const names = { de: 'Deutsch', nl: 'Nederlands', en: 'English', it: 'Italiano', fr: 'Français' };
  return html`<div class="modal" @click=${e => { if (e.target === e.currentTarget) { st.modal = null; draw(); } }}>
    <div class="box"><div class="label">Sprache · Taal · Language · Lingua · Langue</div>
      <div class="opts">${LANGS.map(l => html`<button class=${l === getLang() ? 'on' : ''} @click=${() => { setLang(l); st.modal = null; draw(); }}>
        <span>${names[l]}</span><span class="label">${l}</span></button>`)}</div></div></div>`;
}
function confirmModal() {
  const m = st.modal;
  return html`<div class="modal" @click=${e => { if (e.target === e.currentTarget) { st.modal = null; draw(); } }}>
    <div class="box"><div style="font-weight:700;font-size:18px">${t('confirm_cancel')}</div>
      <div class="opts"><button class="on" @click=${() => { st.modal = null; m.yes(); }}>${t('yes_cancel')}</button>
      <button @click=${() => { st.modal = null; draw(); }}>${t('no_keep')}</button></div></div></div>`;
}
function statusPill(v, fg, bg) {
  const s = venueStatus(v);
  return html`<span class="pill" style="background:${fg};color:${bg}"><span class="dot" style="background:${s.open ? '#B8E07A' : 'var(--alert)'}"></span> ${s.open ? t('open_now') : t('closed_now')}</span>
    <span class="pill" style="border:1px solid ${fg}">${s.label}</span>`;
}
function evCard(e) {
  const d = e.day;
  return html`<a class="ev" href="#/eventi">
    <div class="d chalk"><span class="label">${fmtDay(d, { weekday: 'short' }).replace('.', '')}</span><span class="hand">${Number(d.slice(8))}</span><span class="label">${fmtDay(d, { month: 'short' }).replace('.', '')}</span></div>
    <div class="b"><div class="t">${tr(e.title)}</div>
      <div class="w"><span class="dot" style="background:${COL[e.venue]}"></span>${V(e.venue)?.name}${e.time ? ' · ' + e.time : ''}</div>
      ${tr(e.note) ? html`<div class="small">${tr(e.note)}</div>` : nothing}</div></a>`;
}
function allergenDots(it) {
  if (!it.allergens?.length) return nothing;
  return html`<div class="alls" aria-label=${t('allergens')}>${it.allergens.map(n => html`<span class="al" title=${allergenName(n)}>${n}</span>`)}</div>`;
}
function dishRow(it, opts = {}) {
  const open = st.openDish === it.id;
  return html`<div class="dish ${it.available ? '' : 'so'}" @click=${() => { st.openDish = open ? null : it.id; draw(); }}>
    <div class="r"><div class="n">${tr(it.name)}${it.frozen ? '*' : ''}${it.available ? nothing : html`<span class="soldtag">${t('sold_out')}</span>`}</div>
      <div class="p">${it.price_text || money(it.price)}</div></div>
    ${tr(it.description) ? html`<div class="small d">${tr(it.description)}</div>` : nothing}
    ${opts.wine && it.price_glass ? html`<div class="small" style="font-size:14px">${t('glass')} ${money(it.price_glass)}</div>` : nothing}
    ${open ? html`<div class="alnames">${it.allergens?.length ? html`<b>${t('allergens')}:</b> ${it.allergens.map(n => allergenName(n)).join(', ')}` : t('no_allergens')}</div>` : allergenDots(it)}
  </div>`;
}
function legend(hasFrozen = true) {
  return html`<div class="legend"><b style="color:var(--ink)">${t('allergens')}.</b> ${t('allergen_note')} ${hasFrozen ? html`<br>${t('frozen_note')}` : nothing}
    <div class="g">${Array.from({ length: 14 }, (_, i) => html`<span><span class="al">${i + 1}</span>${allergenName(i + 1)}</span>`)}</div></div>`;
}

// nome, piazzola e telefono (obbligatori) per ordini e prenotazioni
function guestFields() {
  const f = st.form;
  const inp = k => e => { f[k] = e.target.value; };
  if (f.cc === undefined) f.cc = guessPrefix(getLang());
  return html`<label class="field"><span class="label">${t('name')} *</span><input name="name" autocomplete="name" .value=${f.name || ''} @input=${inp('name')} maxlength="60" required></label>
    <label class="field" ><span class="label">${t('pitch')} *</span><input name="pitch" autocomplete="off" .value=${f.pitch || ''} @input=${inp('pitch')} maxlength="12" style="text-transform:uppercase" required></label>
    <div class="field tel"><label class="cc"><span class="label">${t('phone_pre')}</span><select name="cc" @change=${inp('cc')}>
        ${PREFIXES.map(([p, c]) => html`<option value=${p} ?selected=${p === f.cc}>${c} +${p}</option>`)}<option value="" ?selected=${f.cc === ''}>+ ${t('phone_other')}</option></select></label>
      <label class="nr"><span class="label">${t('phone')} *</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder=${f.cc === '' ? '+…' : ''} .value=${f.phone || ''} @input=${inp('phone')} maxlength="30" required></label></div>
    <div class="small" style="padding:0 4px">${t('phone_hint')}</div>`;
}
function checkPhone() {
  const p = toIntl(st.form.cc ?? guessPrefix(getLang()), st.form.phone);
  if (!p) { st.err = t((st.form.phone || '').trim() ? 'e_phone_bad' : 'e_phone_required'); draw(); }
  return p;
}

// ------------------------------------------------------------------ HOME
// Il benvenuto si scrive da solo sulla lavagna: una volta all'apertura e a ogni tocco su una lingua.
// L'immagine è la parola a gesso; una maschera segue i tratti della mano e la scopre. Parte quando l'immagine è arrivata.
const scritto = new Set();
let giro = 0, fine = 0;
function benvenuto() {
  const w = t('welcome'), p = PAROLE[w];
  if (!p) return w;
  const nuovo = !scritto.has(w);
  if (nuovo) { scritto.add(w); giro++; fine = Infinity; }
  const [largo, ...lettere] = p;
  let ora = 350;
  const tratti = [];
  for (const [l, x] of lettere) for (const [d, lung] of TRATTI[l]) {
    const ms = Math.round(50 + lung * .17);
    tratti.push(svg`<path d=${d} transform="translate(${x})" pathLength="1" style="animation-delay:${ora}ms;animation-duration:${ms}ms"/>`);
    ora += ms + 45;
  }
  const via = e => { e.target.ownerSVGElement.classList.add('via'); if (fine === Infinity) fine = performance.now() + ora + 300; };
  return keyed(giro, html`<svg class=${performance.now() < fine ? 'gesso' : 'gesso fermo'} role="img" aria-label=${w} viewBox="0 0 ${largo} 1000" style="width:${largo / 1000}em">
    <mask id="mano" maskUnits="userSpaceOnUse" x="-100" y="-100" width=${largo + 400} height="1300">${tratti}<rect x="-100" y="-100" width=${largo + 400} height="1300" style="animation-delay:${ora}ms"/></mask>
    <g mask="url(#mano)"><image href="img/gesso_${getLang()}.webp" x="-40" y="0" width=${largo + 260} height="1000" preserveAspectRatio="none" @load=${via} @error=${e => e.target.ownerSVGElement.classList.add('senza')}/></g>
    <text y="830">${w}</text></svg>`);
}
function home() {
  const vs = st.c.venues;
  const evs = eventsOf().slice(0, 3);
  const myList = mine();
  return html`<div class="home">
    <div class="hero-dark">
      <div class="topbar"><img class="logo" src="img/logo_mamas_iv.png" alt="MAMA'S">${langBtn()}</div>
      <div class="welcome">
        <div class="meta">Camping Village Conca d'Oro</div>
        <div class="hand">${benvenuto()}</div>
        <p>${t('intro')}</p>
      </div>
      <div class="langpick"><div class="label">Sprache · Taal · Language · Lingua · Langue</div>
        <div class="row">${LANGS.map(l => html`<button class=${l === getLang() ? 'on' : ''} @click=${() => { setLang(l); scritto.delete(t('welcome')); draw(); }}>${l.toUpperCase()}</button>`)}</div></div>
    </div>
    ${myList.length ? html`<div class="p20 mt16"><a class="btn btn-line" href="#/miei">${ico('bag')} ${t('mine')}</a></div>` : nothing}
    <div class="sec">
      <div class="sec-h"><h2>${t('our_places')}</h2><span class="hand">${t('choose')}</span></div>
      <div class="tiles">${vs.map(tile)}</div>
    </div>
    <div class="split">
      <div class="sec"><div class="sec-h"><h2>${t('events')}</h2><a class="hand" href="#/eventi">${t('see_all')}</a></div>
        <div class="list">${evs.length ? evs.map(evCard) : html`<div class="small">${t('no_events')}</div>`}</div></div>
      <div class="sec"><div class="sec-h"><h2>${t('map')}</h2><span class="hand">${t('in_camping')}</span></div>
        <a class="mapbox" href="#/mappa" style="display:block">${mapArt()}</a></div>
    </div>
    <div class="center small" style="padding:30px 20px 10px"><a href="#/privacy">${t('privacy')}</a> · Mama's · Feriolo di Baveno</div>
  </div>`;
}
function tile(v) {
  const s = venueStatus(v);
  const f = v.features || {};
  const chips = [];
  if (f.booking && v.booking?.enabled) chips.push(t('book'));
  if (f.takeaway) chips.push(t('takeaway'));
  if (!chips.length && f.menu) chips.push(t('menu'));
  if (f.aisles) chips.push(t('what_you_find'));
  const th = todayHours(v);
  return html`<a class="tile" href="#/v/${v.id}" style="background:${v.color};color:${v.fg}">
    <div class="ph" style="background-image:url(${v.photos?.[0] || v.hero_photo})"></div>
    <div class="row1"><img src=${logoFor(v.id, v.fg)} alt=${v.name}><span class="go" style="background:${v.fg};color:${v.color}">${ico('arrow', 22)}</span></div>
    <div class="desc">${tr(v.short)}</div>
    <div class="chips">${chips.map(c => html`<span class="pill">${c}</span>`)}
      <span class="hours">${ico('clock', 14)} ${s.open || th ? (th || s.label) : s.label}</span></div>
  </a>`;
}

// ------------------------------------------------------------------ LOCALI
function venuesList() {
  return html`${topbar(t('venues'))}<div class="sec" style="padding-top:10px"><div class="tiles">${st.c.venues.map(tile)}</div></div>`;
}
function venue(id) {
  const v = V(id); if (!v) return notFound();
  const f = v.features || {};
  const menuSecs = menuOf(id);
  const wineSecs = sectionsOf(id, 'wine');
  const aisles = sectionsOf(id, 'aisle').flatMap(s => itemsOf(s.id));
  const today = romeParts().date;
  const specials = (st.c.specials || []).filter(x => x.venue === id && (!x.valid_from || x.valid_from <= today) && (!x.valid_to || x.valid_to >= today));
  const evs = eventsOf(id).slice(0, 3);
  const chipSel = st.chip[id] ?? menuSecs[0]?.id;
  const inlineFull = !f.wine && !f.booking; // Pool Bar: menu intero nella pagina
  const qa = [];
  if (f.menu) qa.push(['menu', t('menu'), `#/v/${id}/menu`]);
  if (f.wine && wineSecs.length) qa.push(['wine', t('wines'), `#/v/${id}/vini`]);
  if (f.booking && v.booking?.enabled) qa.push(['cal', t('book'), `#/prenota?v=${id}`]);
  if (f.takeaway) qa.push(['bag', t('takeaway'), '#/asporto']);
  const secsShown = inlineFull ? menuSecs : menuSecs.filter(s => s.id === chipSel);
  const seasonTxt = v.season_from && v.season_to ? `${fmtDay(v.season_from, { day: 'numeric', month: 'long' })} – ${fmtDay(v.season_to, { day: 'numeric', month: 'long' })}` : '';
  return html`
    <div class="vhero" style="background-image:url(${v.hero_photo || v.photos?.[0]})">${topbar('', { logo: 'iv' })}</div>
    <div class="vcard" style="background:${v.color};color:${v.fg}">
      <img class="logo" src=${logoFor(v.id, v.fg)} alt=${v.name}>
      ${tr(v.tagline) ? html`<div class="hand">${tr(v.tagline)}</div>` : nothing}
      <p>${tr(v.description)}</p>
      <div class="st">${statusPill(v, v.fg, v.color)}</div>
    </div>
    ${qa.length > 1 || (qa.length && !inlineFull) ? html`<div class="qa">${qa.map(([i, l, h]) => html`<a href=${h}><span class="c">${ico(i, 26)}</span>${l}</a>`)}</div>` : nothing}
    <div class="sec"><div class="sec-h"><h2>${t('hours')}</h2><span class="hand">${seasonTxt}</span></div>
      ${hoursBox(v)}
      ${tr(v.hours_note) ? html`<div class="small mt8">${tr(v.hours_note)}</div>` : nothing}</div>
    ${specials.length ? html`<div class="sec"><div class="board"><div class="in chalk">
      <div style="display:flex;justify-content:space-between;align-items:flex-start"><div><h3>${t('specials')}</h3><div class="sub">${t('specials_sub')}</div></div>${ico('wine', 30, '#F1EEE2', 1.4)}</div>
      <hr>${specials.map(s => html`<div class="sp"><span>${tr(s.name)}</span><span>${s.price_text ? (/^\d/.test(s.price_text) ? '€ ' + s.price_text : s.price_text) : ''}</span></div>`)}
      <div class="foot">${t('while_last')}</div></div></div></div>` : nothing}
    ${f.menu && menuSecs.length ? html`<div class="sec">
      <div class="sec-h"><h2>${t('menu')}</h2><span class="hand">${seasonTxt ? '' : ''}</span></div>
      ${inlineFull ? html`<div class="chips">${menuSecs.map(s => html`<a class="chip" href="javascript:void 0" @click=${() => document.getElementById('s' + s.id)?.scrollIntoView({ behavior: 'smooth' })}>${tr(s.name)}</a>`)}</div>`
        : html`<div class="chips">${menuSecs.map(s => html`<button class="chip ${s.id === chipSel ? 'on' : ''}" @click=${() => { st.chip[id] = s.id; draw(); }}>${tr(s.name)}</button>`)}</div>`}
      ${secsShown.map(s => html`${inlineFull ? html`<div class="sech" id=${'s' + s.id}>${tr(s.name)}</div>` : html`<div style="height:8px"></div>`}
        ${itemsOf(s.id).map(i => dishRow(i))}${tr(s.note) ? html`<div class="secnote">${tr(s.note)}</div>` : nothing}`)}
      ${inlineFull ? legend() : html`<div class="secnote">${t('frozen_note')}</div>
        <a class="btn btn-line mt16" href="#/v/${id}/menu">${t('see_full_menu')} ${ico('arrow')}</a>`}
    </div>` : nothing}
    ${f.wine && wineSecs.length ? html`<div class="sec"><div class="winecard">
      <h2>${t('wine_list')}</h2><div class="hand">Wine is the answer…<br>what was the question?</div>
      <div class="mt16">${wineSecs.map(s => html`<div class="row"><span>${tr(s.name)}</span><span>${t('labels', { n: itemsOf(s.id).length })}</span></div>`)}</div>
      <a class="btn mt24" style="background:var(--iv);color:#000" href="#/v/${id}/vini">${t('browse_wines')} ${ico('arrow')}</a></div></div>` : nothing}
    ${aisles.length ? html`<div class="sec"><div class="sec-h"><h2>${t('what_you_find')}</h2><span class="hand">${t('aisle_by_aisle')}</span></div>
      <div class="aisles">${aisles.map(a => html`<div class="aisle"><div class="ph" style=${a.photo ? `background-image:url(${a.photo})` : ''}></div>
        <div class="tx"><div style="font-weight:700;font-size:15px">${tr(a.name)}</div><div class="small" style="font-size:14px;margin-top:3px">${tr(a.description)}</div></div></div>`)}</div></div>` : nothing}
    ${(v.photos || []).length > 1 ? html`<div class="sec"><div class="sec-h"><h2>${t('the_place')}</h2></div>
      <div class="gallery">${v.photos.slice(0, 3).map(p => html`<div style="background-image:url(${p})"></div>`)}</div></div>` : nothing}
    ${evs.length ? html`<div class="sec"><div class="sec-h"><h2>${t('events_here')}</h2></div><div class="list">${evs.map(evCard)}</div></div>` : nothing}
    ${f.booking && v.booking?.enabled ? html`<div class="sec"><a class="btn btn-k" href="#/prenota?v=${id}">${ico('cal')} ${t('book')}</a></div>` : nothing}
  `;
}
// orari compatti: una riga per servizio, giorni con lo stesso orario raggruppati
function hoursBox(v) {
  const now = romeParts();
  const md = x => fmtDay('2027-' + x, { day: 'numeric', month: 'short' }).replace('.', '');
  const rows = v.services?.length ? v.services.map(sv => ({ sv, hours: sv.hours })) : [{ sv: null, hours: v.hours }];
  return html`<div class="card hrs" style="--vc:${v.color}">${rows.map(({ sv, hours }) => {
    const active = inSeason(v, now.date) && (!sv || serviceActive(sv, now.date));
    return html`<div class="hr ${sv ? '' : 'one'}">
      ${sv ? html`<div class="n">${t('svc_' + sv.kind)}${sv.from || sv.to ? html`<small>${md(sv.from || '01-01')} – ${md(sv.to || '12-31')}</small>` : nothing}</div>` : nothing}
      <div class="g">${hoursGroups(v, now, hours).map(g => html`<div class="${g.today && active ? 'today' : ''} ${g.ranges.length ? '' : 'off'}"><span class="d">${g.label}</span>
        <span class="t">${g.ranges.length ? g.ranges.map(([a, b]) => `${a}–${b}`).join(' · ') : t('closed')}</span></div>`)}</div></div>`;
  })}</div>`;
}
function menuPage(id) {
  const v = V(id); if (!v) return notFound();
  const secs = menuOf(id);
  return html`${topbar(`${t('menu')} · ${v.name}`, { back: `#/v/${id}` })}
    <div class="pagehead"><h1>${t('menu')}</h1><div class="hand">Good food · Good wine · Good people</div></div>
    <div class="sticky-chips"><div class="chips">${secs.map(s => html`<button class="chip" @click=${() => document.getElementById('s' + s.id)?.scrollIntoView({ behavior: 'smooth' })}>${tr(s.name)}</button>`)}</div></div>
    <div class="p20">${secs.map(s => html`<div class="sech" id=${'s' + s.id}>${tr(s.name)}</div>${itemsOf(s.id).map(i => dishRow(i))}
      ${tr(s.note) ? html`<div class="secnote">${tr(s.note)}</div>` : nothing}`)}
      ${legend()}
      ${v.features?.takeaway ? html`<a class="btn btn-green mt16" href="#/asporto">${ico('bag')} ${t('order_takeaway')}</a>` : nothing}</div>`;
}
function winePage(id) {
  const v = V(id); if (!v) return notFound();
  const secs = sectionsOf(id, 'wine');
  return html`<div class="dark">${topbar(t('wine_list'), { back: `#/v/${id}`, color: '#F1EEE2' })}
    <div class="pagehead"><h1 style="font-family:Metanoia;font-weight:400;font-size:46px">WINE LIST</h1>
      <div class="hand" style="color:var(--iv)">a dinner without wine<br>is like a day without sun</div></div>
    <div class="sticky-chips"><div class="chips">${secs.map(s => html`<button class="chip" @click=${() => document.getElementById('s' + s.id)?.scrollIntoView({ behavior: 'smooth' })}>${tr(s.name)}</button>`)}</div></div>
    <div class="p20" style="padding-bottom:40px">${secs.map(s => html`<div class="sech" id=${'s' + s.id}>${tr(s.name)}</div>
      ${itemsOf(s.id).map(i => html`<div class="dish"><div class="r"><div class="n">${tr(i.name)}${i.available ? '' : html`<span class="soldtag" style="background:#F1EEE2;color:#000">${t('sold_out')}</span>`}</div><div style="text-align:right"><div class="p">${money(i.price)}</div>
        ${i.price_glass ? html`<div class="small" style="font-size:14px">${t('glass')} ${money(i.price_glass)}</div>` : nothing}</div></div>
        ${tr(i.description) ? html`<div class="small d">${tr(i.description)}</div>` : nothing}</div>`)}
      ${tr(s.note) ? html`<div class="secnote">${tr(s.note)}</div>` : nothing}`)}
      <div class="legend" style="color:var(--iv)">${t('allergens')}: <span class="al">12</span> ${allergenName(12)}</div></div></div>`;
}

// ------------------------------------------------------------------ ASPORTO
function taVenue() { return V(st.c.settings?.takeaway_venue || 'rest'); }
function taItems() {
  const vid = st.c.settings?.takeaway_venue || 'rest';
  return sectionsOf(vid, 'menu').filter(s => !st.ta?.pizza_only || s.afternoon_takeaway).map(s => ({ s, items: itemsOf(s.id).filter(i => i.takeaway && i.price != null) })).filter(x => x.items.length);
}
function cartLines() {
  return Object.entries(st.cart).map(([key, q]) => cartLine(key, q, st.c.items, st.c.ingredients)).filter(x => x && x.q > 0);
}
function cartTotal() { return cartLines().reduce((a, l) => a + l.q * l.price, 0); }
function setQty(id, q) { if (q <= 0) delete st.cart[id]; else st.cart[id] = Math.min(q, 20); saveCart(); draw(); }
// sotto il nome del piatto: cosa manca e cosa c'è in più (carrello, elenco e stato dell'ordine)
function varLines(l) {
  if (!l.minus?.length && !l.plus?.length) return nothing;
  return html`<span class="vars">${(l.minus || []).map(g => html`<span class="vm">${t('v_without', { x: getLang() === 'de' ? tr(g.name) : tr(g.name).replace(/^./, c => c.toLowerCase()) })}</span>`)}${(l.plus || []).map(g => html`<span class="vp">+ ${tr(g.name)}<i>${money2(g.price)}</i></span>`)}</span>`;
}
function openVary(it, key = null) {
  const k = key ? parseKey(key) : { minus: [], plus: [] };
  const max = key ? st.cart[key] : 20;
  st.modal = { vary: it.id, key, minus: k.minus, plus: k.plus, n: key ? max : 1, max };
  draw();
}
function saveVary() {
  const m = st.modal, nk = makeKey(m.vary, m.minus, m.plus);
  if (m.key) { // le altre porzioni uguali restano com'erano
    const rest = (st.cart[m.key] || 0) - m.n;
    if (rest > 0) st.cart[m.key] = rest; else delete st.cart[m.key];
  }
  st.cart[nk] = Math.min(20, (st.cart[nk] || 0) + m.n);
  st.modal = null; saveCart(); draw();
}
function varyModal() {
  const m = st.modal, it = st.c.items.find(i => i.id === m.vary);
  if (!it) return nothing;
  const base = baseOf(it, st.c.ingredients), extras = extrasOf(it, st.c.ingredients);
  const flip = (list, id) => { const i = m[list].indexOf(id); if (i >= 0) m[list].splice(i, 1); else m[list].push(id); };
  // un ingrediente non può essere tolto e aggiunto insieme
  const minus = id => { flip('minus', id); m.plus = m.plus.filter(x => x !== id); draw(); };
  const plus = id => { flip('plus', id); m.minus = m.minus.filter(x => x !== id); draw(); };
  const line = cartLine(makeKey(it.id, m.minus, m.plus), m.n, st.c.items, st.c.ingredients);
  const more = [...new Set(line.plus.flatMap(g => g.allergens || []))].filter(n => !(it.allergens || []).includes(n)).sort((a, b) => a - b);
  const close = () => { st.modal = null; draw(); };
  return html`<div class="modal" @click=${e => { if (e.target === e.currentTarget) close(); }}><div class="box vary" role="dialog" aria-label=${t('vary')}>
    <div class="vh"><div><div class="vt">${tr(it.name)}</div><div class="small">${money2(it.price)}</div></div>
      <button class="iconbtn" aria-label=${t('back')} @click=${close}>${ico('close')}</button></div>
    <div class="vbody">
      ${base.length ? html`<div class="label">${t('v_in')}</div><div class="small">${t('v_in_sub')}</div>
        <div class="vchips">${base.map(g => { const off = m.minus.includes(g.id); return html`<button class="vchip ${off ? 'off' : ''}" aria-pressed=${!off} @click=${() => minus(g.id)}>${ico(off ? 'close' : 'check', 16)}<span>${tr(g.name)}</span></button>`; })}</div>` : nothing}
      ${extras.length ? html`<div class="label ${base.length ? 'mt24' : ''}">${t('v_add')}</div>
        <div class="vextra">${extras.map(g => { const on = m.plus.includes(g.id); return html`<button class=${on ? 'on' : ''} aria-pressed=${on} ?disabled=${!g.available || (!on && m.plus.length >= 15)} @click=${() => plus(g.id)}>
          <span>${tr(g.name)}${g.allergens?.length ? html`<sup>${g.allergens.join(', ')}</sup>` : nothing}</span><small>${g.available ? '+ ' + money2(g.price) : t('sold_out')}</small></button>`; })}</div>` : nothing}
      ${more.length ? html`<div class="valert">${t('v_all', { x: more.map(n => allergenName(n)).join(', ') })}</div>` : nothing}
      <div class="small mt16">${t('v_trace')}</div>
    </div>
    <div class="vfoot">
      ${m.max > 1 ? html`<div class="vq">${m.key ? html`<small>${t('v_how_many')}</small>` : nothing}<div class="stepper"><button class="m" aria-label="-" ?disabled=${m.n <= 1} @click=${() => { m.n--; draw(); }}>${ico('minus', 16)}</button><span>${m.n}</span>
        <button class="p" aria-label="+" ?disabled=${m.n >= m.max} @click=${() => { m.n++; draw(); }}>${ico('plus', 16)}</button></div></div>` : nothing}
      <button class="btn btn-green" @click=${saveVary}>${t(m.key ? 'v_save' : 'add')} · ${money2(m.n * line.price)}</button></div>
  </div></div>`;
}
function stepper(key, q, plusOk = true) {
  return html`<div class="stepper"><button type="button" class="m" aria-label="-" @click=${() => setQty(key, q - 1)}>${ico('minus', 16)}</button><span>${q}</span>
    <button type="button" class="p" aria-label="+" ?disabled=${!plusOk} @click=${() => setQty(key, q + 1)}>${ico('plus', 16)}</button></div>`;
}
function waitBox() {
  const ta = st.ta;
  const open = ta ? ta.open : true;
  return html`<div class="waitbox ${open ? '' : 'off'}"><span class="c">${ico(open ? 'clock' : 'pause', 22)}</span>
    <div><b>${!ta ? t('loading') : open ? t('to_wait', { n: ta.wait }) : ta.paused ? t('to_paused') : t('to_closed')}</b>
    ${open && ta?.pizza_only ? html`<div style="font-size:13px;margin-top:3px;font-weight:600">${t('to_pizza_only')}</div>` : nothing}
    <div style="font-size:14px;margin-top:3px">${tr(st.c.settings?.takeaway_note)}</div></div></div>`;
}
function takeaway() {
  const groups = taItems();
  const open = st.ta?.open;
  const sel = st.chip.ta;
  const n = sumQty(st.cart);
  return html`${topbar(t('takeaway'))}
    <div class="pagehead"><h1>${t('to_title')}</h1><div class="hand">${t('to_from')}</div></div>
    ${waitBox()}
    <div class="sticky-chips mt16"><div class="chips">${groups.map(({ s }) => html`<button class="chip ${sel === s.id ? 'on' : ''}" @click=${() => { st.chip.ta = s.id; draw(); document.getElementById('s' + s.id)?.scrollIntoView({ behavior: 'smooth' }); }}>${tr(s.name)}</button>`)}</div></div>
    <div class="p20">${groups.map(({ s, items }) => html`<div class="sech" id=${'s' + s.id}>${tr(s.name)}</div>
      ${items.map(i => { const q = st.cart[i.id] || 0; const vars = cartLines().filter(l => l.it.id === i.id && l.key !== String(i.id));
        return html`<div class="item ${vars.length ? 'hasv' : ''}">
        <div class="tx"><div style="font-weight:600;font-size:18px;line-height:1.3">${tr(i.name)}${i.frozen ? '*' : ''}${i.available ? nothing : html`<span class="soldtag">${t('sold_out')}</span>`}</div>
          ${tr(i.description) ? html`<div class="small" style="margin-top:3px">${tr(i.description)}</div>` : nothing}
          ${allergenDots(i)}
          <div style="font-weight:700;font-size:15px;margin-top:6px">${money2(i.price)}</div>
          ${canVary(i, st.c.ingredients) ? html`<button class="varybtn" ?disabled=${!i.available || !open} @click=${() => openVary(i)}>${ico('edit', 14)} ${t('vary')}</button>` : nothing}</div>
        ${q ? stepper(i.id, q, i.available)
          : html`<button class="addbtn" aria-label=${t('add')} ?disabled=${!i.available || !open} @click=${() => setQty(i.id, 1)}>${ico('plus', 18)}</button>`}
        ${vars.map(l => html`<div class="vrow"><button class="tx" aria-label=${t('vary')} @click=${() => openVary(i, l.key)}>${varLines(l)}<b>${money2(l.price)}</b></button>${stepper(l.key, l.q, i.available)}</div>`)}
      </div>`; })}`)}
      ${legend()}
    </div>
    ${n ? html`<div class="cartbar"><a href="#/carrello"><span class="n">${n}</span><span class="tot">${money2(cartTotal())}</span><span class="go">${t('summary')} ${ico('arrow', 18)}</span></a></div>` : nothing}`;
}
function cartPage() {
  const lines = cartLines();
  if (!lines.length) return html`${topbar(t('your_order'), { back: '#/asporto' })}<div class="skeleton">${t('empty_cart')}<div class="mt24"><a class="btn btn-line" href="#/asporto">${t('takeaway')}</a></div></div>`;
  const f = st.form;
  const open = st.ta?.open;
  const send = async e => {
    e.preventDefault();
    ensureAudio();
    st.err = '';
    if ((f.name || '').trim().length < 2) { st.err = t('e_name_required'); draw(); return; }
    if (!(f.pitch || '').trim()) { st.err = t('e_pitch_required'); draw(); return; }
    const phone = checkPhone(); if (!phone) return;
    if (!f.consent) { st.err = t('e_consent_required'); draw(); return; }
    st.busy = true; draw();
    try {
      const r = await api.placeOrder({ name: f.name, pitch: f.pitch, phone, notes: f.notes, consent: true, lang: getLang(),
        items: lines.map(l => orderItem(l.key, l.q)) });
      saveForm();
      addMine({ kind: 'order', token: r.token, num: r.num, at: Date.now(), seen: 'new' });
      trackSoon();
      st.cart = {}; saveCart(); f.notes = '';
      st.busy = false;
      go('#/ordine/' + r.token);
    } catch (err) {
      st.busy = false;
      const m = String(err.message);
      if (m.startsWith('item_sold_out')) { const id = Number(m.split(':')[1]); Object.keys(st.cart).forEach(k => { if (parseKey(k).id === id) delete st.cart[k]; }); saveCart(); refreshContent(); }
      if (m.startsWith('item_not_orderable') || m.startsWith('extra_sold_out')) { await refreshContent(); cleanCart(); }
      if (m.startsWith('takeaway') || m.startsWith('pizza_only')) refreshTa();
      st.err = errorText(err); draw();
    }
  };
  const inp = k => e => { f[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; };
  // stima per questo carrello: piatti e coda attuale di cucina e pizzeria
  const key = lines.map(l => l.key + 'x' + l.q).join(',') + '|' + st.ta?.wait;
  if (open && st.est?.key !== key) {
    st.est = { key, n: null };
    api.estimate(lines.map(({ it, q }) => ({ id: it.id, qty: q }))).then(n => { if (st.est?.key === key) { st.est.n = n; draw(); } }).catch(() => {});
  }
  return html`${topbar(t('your_order'), { back: '#/asporto' })}
    <div class="pagehead"><h1>${t('almost')}</h1><div class="hand">${t('check_send')}</div></div>
    <div class="p20 mt16"><div class="card cartlist">
      ${lines.map(l => html`<div class="cline cedit"><span class="n">${tr(l.it.name)}${varLines(l)}
        ${canVary(l.it, st.c.ingredients) ? html`<button type="button" class="varybtn" @click=${() => openVary(l.it, l.key)}>${ico('edit', 14)} ${t('vary')}</button>` : nothing}</span>
        <span class="cr"><b>${money2(l.q * l.price)}</b>${stepper(l.key, l.q)}</span></div>`)}
      <div class="ctotal"><span>${t('total')}</span><span>${money2(cartTotal())}</span></div></div>
    ${open && st.est?.n ? html`<div class="waitbox mt16"><span class="c">${ico('clock', 22)}</span><div><b>${t('to_wait', { n: st.est.n })}</b></div></div>` : nothing}
    <form class="form mt24" @submit=${send} novalidate>
      <div class="label" style="color:var(--mute)">${t('who')}</div>
      ${guestFields()}
      <label class="field"><span class="label">${t('kitchen_notes')}</span><textarea rows="2" placeholder=${t('kitchen_ph')} .value=${f.notes || ''} @input=${inp('notes')} maxlength="400"></textarea></label>
      <div class="paybox mt8">${ico('euro', 22)}<div>${unsafeHTML(t('pay_note'))}</div></div>
      <label class="check"><input type="checkbox" .checked=${!!f.consent} @change=${inp('consent')}><span>${unsafeHTML(t('consent'))}</span></label>
      ${st.err ? html`<div class="errmsg">${st.err}</div>` : nothing}
      ${open === false ? html`<div class="errmsg">${st.ta.paused ? t('to_paused') : t('to_closed')}</div>` : nothing}
      <button class="btn btn-green mt8" type="submit" ?disabled=${st.busy || open === false}>${st.busy ? t('loading') : html`${t('send_order')} · ${money2(cartTotal())}`}</button>
      <div class="small center">${t('we_tell')}</div>
    </form></div>`;
}

let poll = null;
function stopPoll() { clearTimeout(poll); poll = null; }
async function loadOrder(token, first) {
  try {
    const o = await api.orderStatus(token);
    st.order = o || { missing: true };
    if (o) noteStatus(token, o);
  } catch (e) { if (first) st.order = { error: true }; }
  draw();
  stopPoll();
  if (st.route[0] === 'ordine' && isLive(st.order)) poll = setTimeout(() => loadOrder(token), 7000);
}

// ------------------------------------------------------------------ AVVISI SULL'ORDINE
// Gli ordini in corso si seguono da qualsiasi pagina del portale. Ogni cambio di stato
// passa da noteStatus: è l'unico punto che decide come avvisare il cliente.
const isLive = o => ['new', 'accepted', 'ready'].includes(o?.status);
const RANK = { new: 0, accepted: 1, ready: 2 };
const liveMine = () => mine().filter(x => x.kind === 'order' && !x.done && Date.now() - x.at < 12 * 3600e3);
function noteStatus(token, o) {
  const m = mine().find(x => x.token === token);
  const prev = st.live[token]?.status || m?.seen || o.status;
  if (isLive(o)) st.live[token] = o; else delete st.live[token];
  if (st.alert?.token === token && st.alert.kind !== o.status) st.alert = null;
  if (st.notice?.token === token && o.status !== 'accepted') st.notice = null;
  if (o.status !== prev) {
    if (o.status === 'accepted') {
      st.notice = { token }; vibrate([200, 100, 200]); if (audio) beep(audio, 1);
      setTimeout(() => { st.notice = null; draw(); }, 8000);
    } else if (o.status === 'ready' || o.status === 'rejected') raise(o.status, token, o);
  }
  // "pronto" e "rifiutato" si segnano come visti solo quando il cliente tocca l'avviso
  if (m && st.alert?.token !== token) patchMine(token, { seen: o.status, done: !isLive(o) });
  title();
}
function raise(kind, token, o) { st.alert = { kind, token, num: o.num, reason: o.reject_reason, n: 0 }; sound(); }
function vibrate(p) { try { navigator.vibrate?.(p); } catch (e) {} }
function sound() {
  if (!st.alert) return;
  st.alert.n++;
  vibrate([500, 150, 500, 150, 500]);
  if (audio) { if (audio.state !== 'running') audio.resume?.().catch(() => {}); alarm(audio, st.alert.kind === 'ready' ? 3 : 1, 0.7); }
}
// "pronto" suona ogni 6 secondi finché il cliente non tocca (al massimo 3 minuti)
setInterval(() => { if (st.alert?.kind === 'ready' && st.alert.n < 30) sound(); }, 6000);
function closeAlert() {
  const { token, kind } = st.alert;
  st.alert = null; vibrate(0);
  patchMine(token, { seen: kind, done: kind === 'rejected' });
  title(); go('#/ordine/' + token); draw();
}
function title() {
  const l = Object.values(st.live).find(o => o.status === 'ready');
  document.title = l ? `🔔 ${t('st_ready')} · ${l.num}` : "MAMA'S · Camping Village Conca d'Oro";
}
let tracking = null;
async function track() {
  clearTimeout(tracking);
  const list = liveMine();
  for (const x of list) {
    if (st.route[0] === 'ordine' && st.route[1] === x.token) continue; // la pagina dell'ordine si aggiorna da sé
    try { const o = await api.orderStatus(x.token); if (o) noteStatus(x.token, o); else patchMine(x.token, { done: true }); } catch (e) {}
  }
  if (list.length) { draw(); tracking = setTimeout(track, 8000); }
}
function trackSoon() { clearTimeout(tracking); tracking = setTimeout(track, 3000); }
// il suono si può attivare solo dopo un tocco: vale anche per chi riapre il portale
document.addEventListener('click', () => { if (liveMine().length) ensureAudio(); }, true);
// con l'ordine aperto lo schermo resta acceso
let wake = null;
async function keepAwake() {
  const want = st.route[0] === 'ordine' && isLive(st.order) && document.visibilityState === 'visible';
  if (want && !wake) {
    wake = 'wait';
    try { const w = await navigator.wakeLock.request('screen'); w.addEventListener('release', () => { if (wake === w) wake = null; }); wake = w; } catch (e) { wake = null; }
  } else if (!want && wake?.release) { const w = wake; wake = null; w.release().catch(() => {}); }
}
const minsTo = o => o.ready_at ? Math.max(0, Math.round((new Date(o.ready_at) - Date.now()) / 60000)) : null;
function liveBar() {
  const list = Object.entries(st.live).filter(([k]) => !(st.route[0] === 'ordine' && st.route[1] === k)).sort((a, b) => RANK[b[1].status] - RANK[a[1].status]);
  if (!list.length) return nothing;
  return html`<div class="livebars">${list.slice(0, 2).map(([k, o]) => html`<a class="livebar ${o.status}" href="#/ordine/${k}">
    <span class="lovelo">${o.num}</span><span class="tx"><b>${t(o.status === 'ready' ? 'st_ready' : o.status === 'accepted' ? 'st_accepted' : 'st_new')}</b>${o.status !== 'ready' && o.ready_at ? html`<small>${t('about_at')} ${fmtTime(o.ready_at)}</small>` : nothing}</span>
    <span class="go">${t('see_order')} ${ico('arrow', 16)}</span></a>`)}</div>`;
}
function alertScreen() {
  const a = st.alert, ok = a.kind === 'ready';
  return html`<div class="alertscreen ${a.kind}" role="alertdialog" aria-live="assertive" @click=${closeAlert}>
    <span class="ring">${ico(ok ? 'bell' : 'close', 54, 'currentColor', 1.6)}</span>
    <div class="label">${t('order_n')}</div><div class="lovelo num">${a.num}</div>
    <div class="hand">${t(ok ? 'st_ready' : 'st_rejected')}</div>
    <p>${ok ? t('st_ready_sub') : t('st_rejected_sub')}</p>${a.reason ? html`<p><b>${a.reason}</b></p>` : nothing}
    <button class="btn btn-k">${t(ok ? 'coming' : 'got_it')}</button></div>`;
}
function orderPage(token) {
  const o = st.order;
  if (!o) return html`${topbar(t('your_order'))}<div class="skeleton">${t('loading')}</div>`;
  if (o.missing || o.error) return html`${topbar(t('your_order'))}<div class="skeleton">${o.error ? t('error') : t('not_found')}</div>`;
  const order = ['new', 'accepted', 'ready', 'collected'];
  const idx = order.indexOf(o.status);
  const readyT = o.ready_at ? fmtTime(o.ready_at) : '';
  const mins = minsTo(o);
  const steps = [
    ['step_sent', fmtTime(o.created_at)],
    ['step_prep', ''],
    ['step_ready', o.status === 'ready' ? readyT : ''],
    ['step_done', ''],
  ];
  const bad = o.status === 'rejected' || o.status === 'cancelled';
  return html`${topbar(t('your_order'), { back: '#/' , hard: true })}
    <div class="ohero ${o.status}" role="status">
      <div class="top"><span class="label">${t('order_n')}</span><span class="lovelo">${o.num}</span></div>
      <div class="hand">${o.status === 'new' ? t('st_new') : o.status === 'accepted' ? t('st_accepted') : o.status === 'ready' ? t('st_ready') :
        o.status === 'collected' ? t('st_collected') : o.status === 'rejected' ? t('st_rejected') : t('st_cancelled')}</div>
      ${o.status === 'new' || o.status === 'accepted' ? html`<div class="eta"><div><span class="label">${t('about_at')}</span><span class="lovelo">${readyT}</span></div>
          <span class="in">${mins > 0 ? t('ready_in', { n: mins }) : t('almost_ready')}</span></div><div class="prog"><i></i></div>` : nothing}
      ${o.status === 'ready' ? html`<p>${t('st_ready_sub')}</p>` : nothing}
    </div>
    ${isLive(o) && o.status !== 'ready' ? html`<div class="keep">${ico('volume', 22)}<span>${t('keep_screen')}</span></div>` : nothing}
    ${bad ? html`<div class="statuscard card"><div>${o.status === 'rejected' ? t('st_rejected_sub') : ''}</div>${o.reject_reason ? html`<div class="mt8"><b>${o.reject_reason}</b></div>` : nothing}</div>` :
      html`<div class="steps">${steps.map(([k, sub], i) => html`<div class="stp ${i < idx || o.status === 'collected' ? 'done' : i === idx ? 'now' : 'next'}">
        <div class="col"><span class="cir">${i < idx || o.status === 'collected' ? ico('check', 18, '#000') : nothing}</span>${i < 3 ? html`<span class="ln"></span>` : nothing}</div>
        <div class="tx"><b>${t(k)}</b>${sub ? html`<div class="small mt8" style="margin-top:2px">${sub}</div>` : nothing}</div></div>`)}</div>`}
    <div class="p20 mt16"><div class="card cartlist">
      ${o.items.map(l => html`<div class="cline"><span class="q">${l.qty}×</span><span class="n">${tr(l.name)}${varLines(l)}</span><span style="font-weight:600">${money2(l.qty * l.price)}</span></div>`)}
      <div class="ctotal"><span>${t('total')}</span><span>${money2(o.total)}</span></div></div>
      <div class="small mt16">${t('pitch_short')} <b>${o.pitch}</b> · ${o.name}</div>
      ${o.status === 'new' ? html`<button class="btn btn-line mt24" @click=${() => { st.modal = { yes: async () => { await api.cancelOrder(token); loadOrder(token); } }; draw(); }}>${t('cancel_order')}</button>` : nothing}
      ${['collected', 'rejected', 'cancelled'].includes(o.status) ? html`<a class="btn btn-k mt24" href="#/asporto">${t('new_order')}</a>` : nothing}
    </div>`;
}

// ------------------------------------------------------------------ PRENOTA
function bookable() { return st.c.venues.filter(v => v.features?.booking && v.booking?.enabled); }
async function loadSlots() {
  const b = st.bk; b.slots = null; draw();
  try { b.slots = await api.slots(b.venue, b.day); } catch (e) { b.slots = []; }
  const svc = b.slots.find(s => s.id === b.service) || b.slots.find(s => s.slots.some(x => x.open && x.left > 0)) || b.slots[0];
  b.service = svc?.id || null;
  if (!svc?.slots.some(x => x.t === b.time && x.open && x.left >= b.people)) b.time = null;
  draw();
}
function bookDays(v) {
  const now = romeParts();
  const out = [];
  const ahead = v.booking?.days_ahead ?? 30;
  for (let i = 0; i <= ahead; i++) {
    const d = addDays(now.date, i);
    const dow = dowOf(d);
    const ok = inSeason(v, d) && !(v.booking?.closed_dates || []).includes(d) && (v.booking?.services || []).some(s => (s.days || [1, 2, 3, 4, 5, 6, 7]).includes(dow));
    out.push({ d, ok, i });
  }
  return out;
}
function bookPage() {
  const vs = bookable();
  const b = st.bk;
  if (!vs.length) return html`${topbar(t('book_title'))}<div class="skeleton">${t('booking_off')}</div>`;
  if (!b.venue || !vs.find(v => v.id === b.venue)) { b.venue = (vs.find(v => v.id === st.query.v) || vs[0]).id; b.day = null; }
  const v = V(b.venue);
  const days = bookDays(v);
  if (!b.day || !days.find(x => x.d === b.day && x.ok)) { b.day = days.find(x => x.ok)?.d || null; b.slots = undefined; }
  if (b.day && b.slots === undefined) { loadSlots(); }
  const maxP = v.booking?.max_people ?? 10;
  const svc = (b.slots || []).find(s => s.id === b.service);
  const f = st.form;
  const inp = k => e => { f[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; };
  const send = async e => {
    e.preventDefault(); st.err = '';
    if (!b.time) return;
    if ((f.name || '').trim().length < 2) { st.err = t('e_name_required'); draw(); return; }
    if (!(f.pitch || '').trim()) { st.err = t('e_pitch_required'); draw(); return; }
    const phone = checkPhone(); if (!phone) return;
    if (!f.consent) { st.err = t('e_consent_required'); draw(); return; }
    st.busy = true; draw();
    try {
      const r = await api.book({ venue: b.venue, day: b.day, service: b.service, time: b.time, people: b.people, name: f.name, pitch: f.pitch, phone, notes: f.bnotes, consent: true, lang: getLang() });
      saveForm(); f.bnotes = '';
      addMine({ kind: 'booking', token: r.token, venue: b.venue, day: b.day, time: b.time, at: Date.now() });
      st.busy = false; b.slots = undefined;
      go('#/prenotazione/' + r.token);
    } catch (err) { st.busy = false; st.err = errorText(err); if (String(err.message).startsWith('slot_full')) loadSlots(); draw(); }
  };
  const dayLbl = b.day ? fmtDay(b.day, { weekday: 'short', day: 'numeric' }) : '';
  return html`${topbar(t('book_title'))}
    <div class="pagehead"><h1>${t('book_title')}</h1><div class="hand">${t('keep_seat')}</div></div>
    <form class="p20" @submit=${send} novalidate>
      <div class="label qh">${t('where_q')}</div>
      <div class="vpick">${vs.map(x => html`<button type="button" class=${x.id === b.venue ? 'on' : ''} style=${x.id === b.venue ? `background:${x.color};color:${x.fg}` : ''}
        @click=${() => { b.venue = x.id; b.day = null; b.time = null; b.slots = undefined; draw(); }}>
        <img src=${logoFor(x.id, x.id === b.venue ? x.fg : '#000')} alt=${x.name}><span>${(x.booking.services || []).length > 1 ? t('lunch_dinner') : t('dinner_only')}</span></button>`)}</div>
      ${b.day ? nothing : html`<div class="bkoff"><b>${t('booking_off')}</b>${v.season_from > romeParts().date ? html`<span>${v.name}: ${t('opens_on', { d: fmtDay(v.season_from, { day: 'numeric', month: 'long' }) })}</span>` : nothing}</div>`}
      ${!b.day ? nothing : html`<div class="label qh">${t('when_q')}</div>
      <div class="days">${days.filter((x, i) => x.ok || i < 14).slice(0, 31).map(x => html`<button type="button" ?disabled=${!x.ok} class=${x.d === b.day ? 'on' : ''}
        @click=${() => { b.day = x.d; b.time = null; loadSlots(); }}><span class="label">${x.i === 0 ? t('today') : fmtDay(x.d, { weekday: 'short' }).replace('.', '')}</span><span class="lovelo">${Number(x.d.slice(8))}</span></button>`)}</div>
      ${(b.slots || []).length > 1 ? html`<div class="seg mt16">${b.slots.map(s => html`<button type="button" class=${s.id === b.service ? 'on' : ''} @click=${() => { b.service = s.id; b.time = null; draw(); }}>${t(s.id === 'lunch' ? 'lunch' : 'dinner')}</button>`)}</div>` : nothing}
      <div class="label qh">${t('time_q')}</div>
      ${b.slots === null || b.slots === undefined ? html`<div class="small">${t('loading')}</div>` : !svc || !svc.slots.length ? html`<div class="small">${t('no_slots')}</div>` :
        html`<div class="slots">${svc.slots.map(s => { const dis = !s.open || s.left < b.people; return html`<button type="button" ?disabled=${dis} class=${s.t === b.time ? 'on' : ''}
          @click=${() => { b.time = s.t; draw(); }}>${s.t}${!dis && s.left <= 8 ? html`<small>${t('left', { n: s.left })}</small>` : nothing}</button>`; })}</div>`}
      <div class="pplrow qh"><div class="label">${t('people_q')}</div>
        <div class="stepper"><button type="button" class="m" @click=${() => { b.people = Math.max(1, b.people - 1); draw(); }}>${ico('minus', 16)}</button><span>${b.people}</span>
        <button type="button" class="p" ?disabled=${b.people >= maxP} @click=${() => { b.people = Math.min(maxP, b.people + 1); if (svc && b.time && (svc.slots.find(s => s.t === b.time)?.left ?? 0) < b.people) b.time = null; draw(); }}>${ico('plus', 16)}</button></div></div>
      ${b.people >= maxP ? html`<div class="small mt8">${t('big_group')}</div>` : nothing}
      <div class="label qh">${t('your_data')}</div>
      <div class="form">
        ${guestFields()}
        <label class="field"><span class="label">${t('notes')}</span><textarea rows="2" placeholder=${t('notes_ph')} .value=${f.bnotes || ''} @input=${inp('bnotes')} maxlength="400"></textarea></label>
        <label class="check"><input type="checkbox" .checked=${!!f.consent} @change=${inp('consent')}><span>${unsafeHTML(t('consent'))}</span></label>
        ${st.err ? html`<div class="errmsg">${st.err}</div>` : nothing}
        <button class="btn btn-k" type="submit" ?disabled=${st.busy || !b.time}>${st.busy ? t('loading') : b.time ? `${t('confirm')} · ${dayLbl}, ${b.time}, ${b.people === 1 ? t('person1') : t('persons', { n: b.people })}` : t('time_q')}</button>
      </div>`}
    </form>`;
}
async function loadBooking(token, first) {
  try { st.booking = (await api.reservation(token)) || { missing: true }; } catch (e) { if (first) st.booking = { error: true }; }
  draw();
  stopPoll();
  if (st.route[0] === 'prenotazione' && st.booking?.status === 'pending') poll = setTimeout(() => loadBooking(token), 10000);
}
function icsDownload(r, v) {
  const [h, m] = r.time.split(':').map(Number);
  const d = r.day.replaceAll('-', '');
  const pad = n => String(n).padStart(2, '0');
  const end = `${pad((h + 2) % 24)}${pad(m)}00`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mamas//Portale//IT', 'BEGIN:VEVENT', `UID:${Date.now()}@mamas`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;TZID=Europe/Rome:${d}T${pad(h)}${pad(m)}00`, `DTEND;TZID=Europe/Rome:${d}T${end}`, `SUMMARY:${v.name} (${r.people})`, 'LOCATION:Camping Village Conca d\'Oro, Feriolo di Baveno', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = 'mamas.ics'; a.click();
}
function bookingPage(token) {
  const r = st.booking;
  if (!r) return html`${topbar(t('book_title'))}<div class="skeleton">${t('loading')}</div>`;
  if (r.missing || r.error) return html`${topbar(t('book_title'))}<div class="skeleton">${r.error ? t('error') : t('not_found')}</div>`;
  const v = V(r.venue);
  const ok = r.status === 'confirmed' || r.status === 'arrived';
  const bg = ok ? v.color : r.status === 'pending' ? 'var(--iv3)' : 'var(--iv3)';
  const fg = ok ? v.fg : '#000';
  const title = ok ? (r.status === 'arrived' ? t('b_arrived') : t('booked_title', { name: (r.name || '').split(' ')[0] })) : r.status === 'pending' ? t('pending_title') : r.status === 'rejected' ? t('b_rejected') : t('b_cancelled');
  const sub = ok ? t('booked_sub') : r.status === 'pending' ? t('pending_sub') : r.status === 'rejected' ? t('b_rejected_sub') : '';
  const future = r.day > romeParts().date || (r.day === romeParts().date && r.time > romeParts().time);
  return html`<div class="confirmscreen">
    <div class="top" style="background:${bg};color:${fg}">
      ${topbar('', { back: '#/', close: true, hard: true, logo: fg === '#000' || fg === '#000000' ? 'k' : 'iv' })}
      <div class="tick" style=${ok ? '' : 'background:transparent;border:2px solid #000'}>${ok ? ico('check', 40, v.color, 2.4) : r.status === 'pending' ? ico('clock', 38, '#000', 2) : ico('close', 34, '#000', 2)}</div>
      <div class="hand">${title}</div><div class="mt8" style="font-size:15px">${sub}</div>
    </div>
    <div class="sheet">
      <div class="kv"><span>${t('venue_l')}</span><b>${v.name}</b></div>
      <div class="kv"><span>${t('day_l')}</span><b>${fmtDay(r.day)}</b></div>
      <div class="kv"><span>${t('time_l')}</span><b>${r.time}</b></div>
      <div class="kv"><span>${t('people_l')}</span><b>${r.people}</b></div>
      <div class="kv"><span>${t('pitch_short')}</span><b>${r.pitch || ''}</b></div>
    </div>
    <div class="p20 mt16 form">
      ${ok && future ? html`<button class="btn btn-line" @click=${() => icsDownload(r, v)}>${ico('cal')} ${t('add_cal')}</button>` : nothing}
      ${(ok || r.status === 'pending') && future ? html`<button class="btn btn-line" @click=${() => { st.modal = { yes: async () => { await api.cancelReservation(token); loadBooking(token); } }; draw(); }}>${t('cancel_booking')}</button>` : nothing}
      ${r.status === 'rejected' || r.status === 'cancelled' ? html`<a class="btn btn-k" href="#/prenota?v=${r.venue}">${t('book_title')}</a>` : nothing}
      <div class="small center">${t('late_note')}</div>
    </div></div>`;
}

// ------------------------------------------------------------------ EVENTI, MAPPA, ALTRO
function eventsPage() {
  const f = st.chip.ev || 'all';
  const vs = st.c.venues.filter(v => eventsOf(v.id).length);
  const list = eventsOf(f === 'all' ? null : f);
  const now = romeParts().date;
  const endWeek = addDays(now, 7 - dowOf(now));
  const a = list.filter(e => e.day <= endWeek), b = list.filter(e => e.day > endWeek);
  return html`${topbar(t('events'))}
    <div class="pagehead"><h1>${t('whats_on')}</h1><div class="hand">${t('whats_on_sub')}</div></div>
    <div class="p20 mt16"><div class="chips" style="flex-wrap:wrap;overflow:visible">
      <button class="chip ${f === 'all' ? 'on' : ''}" @click=${() => { st.chip.ev = 'all'; draw(); }}>${t('all')}</button>
      ${vs.map(v => html`<button class="chip ${f === v.id ? 'on' : ''}" @click=${() => { st.chip.ev = v.id; draw(); }}><span class="dot" style="background:${v.color};margin-right:6px"></span>${v.name.replace("Mama's ", '')}</button>`)}</div>
    ${!list.length ? html`<div class="small mt24">${t('no_events')}</div>` : nothing}
    ${a.length ? html`<div class="label qh" style="color:var(--mute)">${t('this_week')}</div><div class="list">${a.map(evCard)}</div>` : nothing}
    ${b.length ? html`<div class="label qh" style="color:var(--mute)">${t('later')}</div><div class="list">${b.map(evCard)}</div>` : nothing}</div>`;
}
// edificio del locale visto dall'alto: tetto nel colore del locale con il colmo al centro
function mapHouse(b, color) {
  if (!b) return '';
  const [x, y, w, h, rot] = b, i = Math.min(w, h) / 2;
  const [x1, y1, x2, y2] = w >= h ? [-w / 2 + i, 0, w / 2 - i, 0] : [0, -h / 2 + i, 0, h / 2 - i];
  const hips = [[-w / 2, -h / 2, x1, y1], [w / 2, h / 2, x2, y2], w >= h ? [-w / 2, h / 2, x1, y1] : [-w / 2, h / 2, x2, y2], w >= h ? [w / 2, -h / 2, x2, y2] : [w / 2, -h / 2, x1, y1], [x1, y1, x2, y2]];
  return `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="4" fill="${color}" stroke="#000" stroke-width="2"/><path d="${hips.map(l => `M${l[0]} ${l[1]}L${l[2]} ${l[3]}`).join('')}" stroke="#000" stroke-width="1.6" opacity=".45" fill="none"/></g>`;
}
function mapArt(big) {
  if (st.c.settings?.map_image) return html`<img src=${st.c.settings.map_image} alt=${t('map')}>`;
  // piantina del campeggio (tools/make_map.py) + i locali con i colori del brand
  let pins = '';
  for (const v of st.c.venues) {
    const l = MAP_LABELS[v.id]; if (!l) continue; const [x, y] = l, name = v.name.replace("Mama's ", '');
    const w = Math.round(name.length * 16.2 + 34);
    pins += `<a href="#/v/${v.id}">${mapHouse(MAP_BUILDINGS[v.id], v.color)}`
      + `<rect x="${x}" y="${y}" width="${w}" height="44" rx="8" fill="#000"/><text x="${x + w / 2}" y="${y + 32}" font-size="29" font-weight="700" fill="#fff">${name}</text></a>`;
  }
  const svg = `<svg viewBox="0 0 ${MAP_W} ${MAP_H}" font-family="DM Sans, sans-serif" text-anchor="middle" role="img" aria-label="${t('map')}">${MAP_BASE}${MAP_SIGNS}${pins}</svg>`;
  return html`${unsafeSVG(svg)}`;
}
const ZOOMS = [1, 2, 3.2];
function mapPage() {
  const z = ZOOMS[st.mapZoom || 0];
  const setZ = d => { const old = ZOOMS[st.mapZoom || 0]; st.mapZoom = Math.max(0, Math.min(ZOOMS.length - 1, (st.mapZoom || 0) + d));
    const box = document.querySelector('.mapscroll'); const nz = ZOOMS[st.mapZoom];
    const cx = box ? (box.scrollLeft + box.clientWidth / 2) / old : 0, cy = box ? (box.scrollTop + box.clientHeight / 2) / old : 0;
    draw(); requestAnimationFrame(() => { if (box) { box.scrollLeft = cx * nz - box.clientWidth / 2; box.scrollTop = cy * nz - box.clientHeight / 2; } }); };
  return html`${topbar(t('map'))}
    <div class="pagehead"><h1>${t('where_we_are')}</h1><div class="hand">${t('in_camping')}</div></div>
    <div class="p20 mt16"><div class="mapbox mapwrap"><div class="mapscroll"><div style="width:${z * 100}%">${mapArt(true)}</div></div>
      <div class="mapzoom"><button aria-label="+" ?disabled=${z === ZOOMS.at(-1)} @click=${() => setZ(1)}>+</button><button aria-label="−" ?disabled=${z === 1} @click=${() => setZ(-1)}>−</button></div></div>
      <div class="small mt8">${t('map_hint')}</div>
      <div class="list mt16">${st.c.venues.map(v => html`<a class="place" href="#/v/${v.id}"><span class="c" style="background:${v.color};color:${v.fg}">${ico('pin', 22)}</span>
        <div style="flex:1"><div style="font-weight:700;font-size:15px">${v.name}</div><div class="small" style="font-size:14px">${tr(v.place_note)}</div></div>
        ${v.walk_minutes ? html`<span style="font-size:13px;font-weight:700">${t('walk', { n: v.walk_minutes })}</span>` : nothing}</a>`)}</div>
      <div class="small mt16">${t('walk_note')}</div></div>`;
}
function minePage() {
  dropOldMine();
  const list = mine();
  return html`${topbar(t('mine'))}<div class="p20 mt16 list">${list.length ? list.map(x => x.kind === 'order'
    ? html`<a class="place" href="#/ordine/${x.token}"><span class="c" style="background:var(--rest)">${ico('bag', 22)}</span><div style="flex:1"><b>${t('order_n')} ${x.num}</b><div class="small">${fmtDate(new Date(x.at), { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</div></div>${ico('arrow')}</a>`
    : html`<a class="place" href="#/prenotazione/${x.token}"><span class="c" style="background:${V(x.venue)?.color};color:${V(x.venue)?.fg}">${ico('cal', 22)}</span><div style="flex:1"><b>${V(x.venue)?.name}</b><div class="small">${fmtDay(x.day, { weekday: 'short', day: 'numeric', month: 'short' })} · ${x.time}</div></div>${ico('arrow')}</a>`)
    : html`<div class="small">—</div>`}</div>`;
}
import { privacyHtml } from './lib/privacy.js';
import { MAP_BASE, MAP_SIGNS, MAP_BUILDINGS, MAP_LABELS, MAP_W, MAP_H } from './lib/mapdata.js';
function privacyPage() {
  return html`${topbar(t('privacy'))}<div class="prose">${unsafeHTML(privacyHtml(getLang(), st.c.settings?.privacy || {}))}</div>`;
}
function notFound() { return html`${topbar('')}<div class="skeleton">${t('not_found')}<div class="mt24"><a class="btn btn-line" href="#/">${t('home')}</a></div></div>`; }

// ------------------------------------------------------------------ router
function parse() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  st.route = path.split('/').filter(Boolean);
  st.query = Object.fromEntries(new URLSearchParams(qs || ''));
}
let lastTracked = '';
function onRoute() {
  parse();
  stopPoll(); st.err = ''; st.openDish = null; if (st.modal?.vary) st.modal = null;
  const [r, a] = st.route;
  if (r === 'ordine') { st.order = null; loadOrder(a, true); }
  if (r === 'prenotazione') { st.booking = null; loadBooking(a, true); }
  if (r === 'prenota') { if (st.query.v && st.query.v !== st.bk.venue) { st.bk.venue = st.query.v; st.bk.day = null; } st.bk.slots = undefined; }
  if (r === 'asporto' || r === 'carrello') refreshTa();
  const page = r === 'v' ? 'v_' + a + (st.route[2] ? '_' + st.route[2] : '') : (r || 'home');
  const key = page + getLang();
  if (key !== lastTracked && st.c) { lastTracked = key; api.track(page, getLang()); }
  draw();
  if (!['ordine', 'prenotazione'].includes(r)) window.scrollTo(0, 0);
}
function view() {
  if (!st.c) return html`<div class="skeleton"><img src="img/logo_mamas_k.png" alt="MAMA'S" style="height:26px;margin:0 auto 18px">${t('loading')}</div>`;
  const [r, a, b] = st.route;
  switch (r || '') {
    case '': return home();
    case 'locali': return venuesList();
    case 'v': return b === 'menu' || b === 'bar' ? menuPage(a) : b === 'vini' ? winePage(a) : venue(a);
    case 'asporto': return takeaway();
    case 'carrello': return cartPage();
    case 'ordine': return orderPage(a);
    case 'prenota': return bookPage();
    case 'prenotazione': return bookingPage(a);
    case 'eventi': return eventsPage();
    case 'mappa': return mapPage();
    case 'miei': return minePage();
    case 'privacy': return privacyPage();
    default: return notFound();
  }
}
function draw() {
  const live = st.c && st.route[0] !== 'prenotazione' ? liveBar() : nothing;
  $app.classList.toggle('haslive', live !== nothing);
  keepAwake();
  render(html`${live}${view()}${st.c && !['prenotazione'].includes(st.route[0]) ? tabbar() : nothing}
    ${st.modal === 'lang' ? langModal() : st.modal?.yes ? confirmModal() : st.modal?.vary ? varyModal() : nothing}
    ${st.notice && !(st.route[0] === 'ordine' && st.route[1] === st.notice.token) ? html`<a class="notice" href="#/ordine/${st.notice.token}">${ico('clock', 26)}<b>${t('n_started')}</b></a>` : nothing}
    ${st.alert ? alertScreen() : nothing}
    ${st.toast ? html`<div class="toast">${st.toast}</div>` : nothing}`, $app);
}

async function refreshContent() {
  try { st.c = await loadContent(); draw(); } catch (e) { if (!st.c) { render(html`<div class="skeleton">${errorText(e)}<div class="mt24"><button class="btn btn-line" @click=${() => location.reload()}>↻</button></div></div>`, $app); } }
}
// menu cambiato mentre l'ospite sceglieva: tiene solo piatti e ingredienti ancora validi
function cleanCart() {
  const out = {};
  for (const [k, q] of Object.entries(st.cart)) { const c = cleanKey(k, st.c.items, st.c.ingredients); if (c) out[c] = Math.min(20, (out[c] || 0) + q); }
  st.cart = out; saveCart();
}
async function refreshTa() { try { st.ta = await api.takeawayState(); draw(); } catch (e) {} }

setLang(detectLang());
window.addEventListener('hashchange', onRoute);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') { keepAwake(); return; }
  track();
  if (st.route[0] === 'ordine') loadOrder(st.route[1]);
  if (st.route[0] === 'prenotazione') loadBooking(st.route[1]);
  if (Date.now() - (st.c?.at || 0) > 5 * 60e3) refreshContent();
});
onRoute();
refreshContent().then(() => onRoute());
track();
setInterval(draw, 30000); // minuti che mancano
setInterval(() => { if (document.visibilityState === 'visible') refreshContent(); }, 120e3);
setInterval(() => { if (document.visibilityState === 'visible' && ['asporto', 'carrello'].includes(st.route[0])) refreshTa(); }, 30e3);
