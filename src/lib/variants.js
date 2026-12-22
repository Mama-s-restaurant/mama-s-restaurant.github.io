// Varianti dell'asporto: ingredienti tolti (gratis) e aggiunti (a pagamento).
// Nel carrello ogni variante è una riga a sé, con chiave "piatto" oppure "piatto|tolti|aggiunti", es. "11|5|12,14".
const byNum = (a, b) => a - b;
export function makeKey(id, minus = [], plus = []) {
  return minus.length || plus.length ? `${id}|${[...minus].sort(byNum).join(',')}|${[...plus].sort(byNum).join(',')}` : String(id);
}
export function parseKey(key) {
  const [id, m = '', p = ''] = String(key).split('|');
  const ids = s => s.split(',').filter(Boolean).map(Number);
  return { id: Number(id), minus: ids(m), plus: ids(p) };
}
// ingredienti del piatto (si possono togliere) e quelli che si possono aggiungere nella sua sezione
export const baseOf = (it, ings) => (it.ingredients || []).map(id => (ings || []).find(g => g.id === id)).filter(Boolean);
export const extrasOf = (it, ings) => (ings || []).filter(g => (g.add_to || []).includes(it.section_id));
export const canVary = (it, ings) => baseOf(it, ings).length > 0 || extrasOf(it, ings).length > 0;

// riga del carrello completa; null se il piatto non esiste più
export function cartLine(key, qty, items, ings) {
  const k = parseKey(key);
  const it = (items || []).find(i => i.id === k.id);
  if (!it) return null;
  const find = ids => ids.map(id => (ings || []).find(g => g.id === id)).filter(Boolean);
  const minus = find(k.minus), plus = find(k.plus);
  return { key, it, q: qty, minus, plus, price: Number(it.price) + plus.reduce((a, g) => a + Number(g.price), 0) };
}
// quello che va al server (che ricalcola i prezzi)
export function orderItem(key, qty) {
  const { id, minus, plus } = parseKey(key);
  return minus.length || plus.length ? { id, qty, minus, plus } : { id, qty };
}
// dopo un cambio del menu: toglie dalla chiave gli ingredienti che non valgono più
export function cleanKey(key, items, ings) {
  const { id, minus, plus } = parseKey(key);
  const it = (items || []).find(i => i.id === id);
  if (!it) return null;
  const extras = extrasOf(it, ings).filter(g => g.available).map(g => g.id);
  return makeKey(id, minus.filter(x => (it.ingredients || []).includes(x)), plus.filter(x => extras.includes(x)));
}
export const sumQty = cart => Object.values(cart).reduce((a, b) => a + b, 0);
export const qtyOfDish = (cart, id) => Object.entries(cart).reduce((a, [k, q]) => a + (parseKey(k).id === id ? q : 0), 0);
