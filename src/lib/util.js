import { html } from 'lit-html';
import { unsafeSVG } from 'lit-html/directives/unsafe-svg.js';
import { t, fmtDate, getLang, LOCALE } from './i18n.js';

// ---------- icone (stesso set del design Figma) ----------
const P = {
  globe: '<circle cx="10" cy="10" r="7.5"/><path d="M2.5 10h15M10 2.5c2.5 2.5 2.5 12.5 0 15M10 2.5c-2.5 2.5-2.5 12.5 0 15"/>',
  arrow: '<path d="M4 10h12M11 5l5 5-5 5"/>',
  back: '<path d="M16 10H4M9 5l-5 5 5 5"/>',
  close: '<path d="M5 5l10 10M15 5L5 15"/>',
  sun: '<circle cx="10" cy="10" r="3.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4"/>',
  bag: '<path d="M4 7h12l-1 10H5z"/><path d="M7.5 7V5.5a2.5 2.5 0 0 1 5 0V7"/>',
  menu: '<path d="M5 3v14M5 3c2 0 3 2 3 4s-1 3-3 3M13 3v14M11 3v4a2 2 0 0 0 4 0V3"/>',
  wine: '<path d="M6 2.5h8l-.6 5a3.4 3.4 0 0 1-6.8 0z"/><path d="M10 11v6M7 17.5h6"/>',
  cal: '<rect x="3" y="4.5" width="14" height="12.5" rx="2"/><path d="M3 8.5h14M7 2.5v4M13 2.5v4"/>',
  clock: '<circle cx="10" cy="10" r="7.5"/><path d="M10 5.5V10l3 2"/>',
  euro: '<path d="M14.5 5.5a5.5 5.5 0 1 0 0 9M3.5 8.5h8M3.5 11.5h8"/>',
  pin: '<path d="M10 18s6-5.5 6-10a6 6 0 0 0-12 0c0 4.5 6 10 6 10z"/><circle cx="10" cy="8" r="2.2"/>',
  home: '<path d="M3 9.5 10 3.5l7 6V17H3z"/><path d="M8 17v-5h4v5"/>',
  store: '<path d="M3 8h14M4 8l1-4h10l1 4M4.5 8v9h11V8"/>',
  star: '<path d="M10 2.8l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5L2.8 8l5-.6z"/>',
  map: '<path d="M2.5 5l5-2 5 2 5-2v12l-5 2-5-2-5 2z"/><path d="M7.5 3v12M12.5 5v12"/>',
  plus: '<path d="M10 4v12M4 10h12"/>',
  minus: '<path d="M4 10h12"/>',
  check: '<path d="M4.5 10.5l3.5 3.5 7.5-8"/>',
  volume: '<path d="M3 8v4h3l4 3.5v-11L6 8z"/><path d="M13 7.5a3.5 3.5 0 0 1 0 5M15.3 5a7 7 0 0 1 0 10"/>',
  bell: '<path d="M5 14V9a5 5 0 0 1 10 0v5l1.5 2h-13z"/><path d="M8.5 18a1.8 1.8 0 0 0 3 0"/>',
  phone: '<path d="M5 3h3l1.5 4-2 1.2a9 9 0 0 0 4.3 4.3L13 10.5l4 1.5v3a2 2 0 0 1-2 2A13 13 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  edit: '<path d="M4 16l1-4 8-8 3 3-8 8z"/><path d="M11.5 5.5l3 3"/>',
  trash: '<path d="M4 6h12M8 6V4h4v2M5.5 6l1 11h7l1-11"/>',
  eye: '<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.5"/>',
  up: '<path d="M10 16V4M5 9l5-5 5 5"/>',
  down: '<path d="M10 4v12M5 11l5 5 5-5"/>',
  logout: '<path d="M8 4H4v12h4M13 6l4 4-4 4M17 10H8"/>',
  pause: '<path d="M7 4v12M13 4v12"/>',
  user: '<circle cx="10" cy="7" r="3.5"/><path d="M3.5 17a6.5 6.5 0 0 1 13 0"/>',
  chart: '<path d="M3 17h14M6 14V9M10 14V5M14 14v-3"/>',
  image: '<rect x="3" y="4" width="14" height="12" rx="2"/><circle cx="8" cy="8.5" r="1.5"/><path d="M3 14l4-4 3 3 2-2 5 5"/>',
  gear: '<circle cx="10" cy="10" r="2.6"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4"/>',
  refresh: '<path d="M16 10a6 6 0 1 1-2-4.5M16 3.5V7h-3.5"/>',
};
export function ico(name, size = 20, color = 'currentColor', sw = 1.7) {
  return html`<svg class="ico" width=${size} height=${size} viewBox="0 0 20 20" fill="none" stroke=${color} stroke-width=${sw}
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${unsafeSVG(P[name] || '')}</svg>`;
}
// ---------- ora di Roma ----------
export function romeParts(d = new Date()) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' });
  const p = Object.fromEntries(f.formatToParts(d).map(x => [x.type, x.value]));
  const wd = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday];
  const hh = p.hour === '24' ? '00' : p.hour;
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${hh}:${p.minute}`, dow: wd };
}
export function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
}
export function dowOf(iso) { const d = new Date(iso + 'T12:00:00Z').getUTCDay(); return d === 0 ? 7 : d; }
export function dateObj(iso) { return new Date(iso + 'T12:00:00Z'); }
export function fmtDay(iso, opts = { weekday: 'long', day: 'numeric', month: 'long' }) { return fmtDate(dateObj(iso), opts); }
export function fmtTime(ts) { return fmtDate(new Date(ts), { hour: '2-digit', minute: '2-digit', hour12: false }); }

// ---------- orari dei locali ----------
export function inSeason(v, iso) {
  return !((v.season_from && iso < v.season_from) || (v.season_to && iso > v.season_to));
}
// fasce di un giorno: dai servizi (bar, colazioni, pranzo, pizzeria, cena) validi in quella data,
// altrimenti dagli orari di sempre. kinds = solo quei servizi.
export function serviceActive(s, iso) {
  const md = iso.slice(5);
  return !((s.from && md < s.from) || (s.to && md > s.to));
}
export function dayRanges(v, iso, kinds) {
  const dow = String(dowOf(iso));
  if (!v.services?.length) return (v.hours || {})[dow] || [];
  const r = v.services.filter(s => (!kinds || kinds.includes(s.kind)) && serviceActive(s, iso)).flatMap(s => s.hours?.[dow] || []);
  // unisce le fasce sovrapposte: 08:00–22:00 + 12:00–14:30 = 08:00–22:00
  const out = [];
  for (const [a, b] of [...r].sort((x, y) => x[0].localeCompare(y[0]))) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) { if (b > last[1]) last[1] = b; } else out.push([a, b]);
  }
  return out;
}
// stato attuale: {open, label}
export function venueStatus(v, now = romeParts()) {
  const ranges = dayRanges(v, now.date);
  if (!inSeason(v, now.date)) {
    if (v.season_from && now.date < v.season_from) return { open: false, label: t('opens_on', { d: fmtDay(v.season_from, { day: 'numeric', month: 'long' }) }) };
    return { open: false, label: t('season_closed') };
  }
  for (const [a, b] of ranges) if (now.time >= a && now.time < b) return { open: true, label: t('until', { t: b }) };
  const next = ranges.find(([a]) => a > now.time);
  if (next) return { open: false, label: t('opens_at', { t: next[0] }) };
  return { open: false, label: t('closed') + ' · ' + t('today').toLowerCase() };
}
export function todayHours(v, now = romeParts()) {
  if (!inSeason(v, now.date)) return null;
  const r = dayRanges(v, now.date);
  return r.map(([a, b]) => `${a}–${b}`).join(' · ');
}
// raggruppa i giorni con lo stesso orario: [{days:'Lun – Ven', ranges:[[a,b]], today:true}]
export function hoursGroups(v, now = romeParts(), hours = v.hours) {
  const names = d => fmtDate(dateObj(addDays('2027-01-04', d - 1)), { weekday: 'short' }); // 4/1/2027 = lunedì
  const key = d => JSON.stringify((hours || {})[String(d)] || []);
  const out = [];
  let start = 1;
  for (let d = 2; d <= 8; d++) {
    if (d === 8 || key(d) !== key(start)) {
      const end = d - 1;
      const label = start === end ? names(start) : `${names(start)} – ${names(end)}`;
      out.push({ label: cap(label), ranges: JSON.parse(key(start)), today: now.dow >= start && now.dow <= end });
      start = d;
    }
  }
  return out;
}
export function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

// ---------- prezzi ----------
export function money(n, dec) {
  if (n === null || n === undefined || n === '') return '';
  const v = Number(n);
  const d = dec ?? (Number.isInteger(v) ? 0 : 2);
  return '€ ' + v.toLocaleString(LOCALE[getLang()] || 'it-IT', { minimumFractionDigits: d, maximumFractionDigits: 2 });
}
export function money2(n) { return money(n, 2); }

// ---------- varie ----------
export const COL = { rest: '#7FA73D', river: '#276235', pool: '#45877F', market: '#B3C43E' };
export function logoFor(id, fg) { return `img/logo_${id}_${(fg || '').toUpperCase() === '#ECE7D1' ? 'iv' : 'k'}.png`; }
export function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
export function beep(ctx, times = 3) {
  // suono "campanello" sintetizzato: niente file audio da scaricare
  if (!ctx) return;
  const now = ctx.currentTime;
  for (let i = 0; i < times; i++) {
    for (const [f, d] of [[880, 0], [1320, 0.12]]) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const s = now + i * 0.55 + d;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.6, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.45);
      o.connect(g).connect(ctx.destination); o.start(s); o.stop(s + 0.5);
    }
  }
}
// allarme forte per il lavoro in cucina e al bar: onde quadre tra 1 e 3 kHz, dove
// orecchio e altoparlanti dei tablet rendono di più, con compressore. vol da 0 a 1.
export function alarm(ctx, times = 3, vol = 1) {
  if (!ctx) return;
  const out = ctx.createDynamicsCompressor(); out.threshold.value = -18; out.ratio.value = 12; out.attack.value = 0.002; out.release.value = 0.08;
  const master = ctx.createGain(); master.gain.value = vol; out.connect(master).connect(ctx.destination);
  const now = ctx.currentTime + 0.02;
  for (let i = 0; i < times; i++) {
    [[1047, 0], [1568, 0.16], [2093, 0.32]].forEach(([f, d]) => {
      const s = now + i * 0.75 + d;
      for (const [type, k, v] of [['square', 1, 0.7], ['sine', 1.5, 0.5]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.value = f * k;
        g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v, s + 0.008); g.gain.setValueAtTime(v, s + 0.13); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.2);
        o.connect(g).connect(out); o.start(s); o.stop(s + 0.22);
      }
    });
  }
}
export function debounce(fn, ms) { let h; return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); }; }
