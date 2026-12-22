import { createClient } from '@supabase/supabase-js';

const cfg = window.MAMAS_CONFIG || {};
export const sb = createClient(cfg.url, cfg.key, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'mamas_auth' },
  realtime: { params: { eventsPerSecond: 5 } },
});

async function rpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message || 'error');
  return data;
}
async function q(p) { const { data, error } = await p; if (error) throw new Error(error.message); return data; }

const CACHE = 'mamas_content_v1';
export function cachedContent() { try { return JSON.parse(localStorage.getItem(CACHE)); } catch (e) { return null; } }

// Tutti i contenuti pubblici in una volta (pochi KB)
export async function loadContent() {
  const [venues, sections, items, specials, events, settings, ingredients] = await Promise.all([
    q(sb.from('venues').select('*').order('sort')),
    q(sb.from('menu_sections').select('*').eq('visible', true).order('sort')),
    q(sb.from('menu_items').select('*').eq('visible', true).order('sort')),
    q(sb.from('specials').select('*').eq('visible', true).order('sort')),
    q(sb.from('events').select('*').eq('visible', true).gte('day', new Date(Date.now() - 864e5).toISOString().slice(0, 10)).order('day').order('time')),
    q(sb.from('settings').select('takeaway_open,takeaway_wait,takeaway_venue,takeaway_note,privacy,map_image').eq('id', 1).single()),
    q(sb.from('ingredients').select('id,name,price,allergens,add_to,available,sort').order('sort').order('id')),
  ]);
  const c = { venues, sections, items, specials, events, settings, ingredients, at: Date.now() };
  try { localStorage.setItem(CACHE, JSON.stringify(c)); } catch (e) {}
  return c;
}

export const api = {
  takeawayState: () => rpc('takeaway_state'),
  placeOrder: p => rpc('place_order', { p }),
  estimate: p => rpc('takeaway_estimate', { p }),
  orderStatus: t => rpc('order_status', { t }),
  cancelOrder: t => rpc('cancel_order', { t }),
  slots: (v_id, d) => rpc('booking_slots', { v_id, d }),
  book: p => rpc('book_table', { p }),
  reservation: t => rpc('reservation_status', { t }),
  cancelReservation: t => rpc('cancel_reservation', { t }),
  track: (p_page, p_lang) => sb.rpc('track', { p_page, p_lang }).then(() => {}, () => {}),
};

// ordini e prenotazioni fatti da questo telefono (solo token, per ritrovarli)
const MINE = 'mamas_mine';
export function mine() { try { return JSON.parse(localStorage.getItem(MINE)) || []; } catch (e) { return []; } }
export function addMine(entry) {
  const list = [entry, ...mine().filter(x => x.token !== entry.token)].slice(0, 12);
  try { localStorage.setItem(MINE, JSON.stringify(list)); } catch (e) {}
}
export function patchMine(token, patch) {
  try { localStorage.setItem(MINE, JSON.stringify(mine().map(x => x.token === token ? { ...x, ...patch } : x))); } catch (e) {}
}
export function dropOldMine() {
  const cutoff = Date.now() - 7 * 864e5;
  try { localStorage.setItem(MINE, JSON.stringify(mine().filter(x => (x.at || 0) > cutoff))); } catch (e) {}
}
