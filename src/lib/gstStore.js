// Accesso ai dati della Gestione su Supabase
import { sb } from './api.js';

async function q(p) { const { data, error } = await p; if (error) throw error; return data; }
// Supabase restituisce al massimo 1000 righe per volta: si leggono a pagine
async function all(make, size = 1000) {
  const out = [];
  for (;;) { const got = await q(make().range(out.length, out.length + size - 1)); out.push(...got); if (got.length < size) return out; }
}
const INV = 'id,supplier_id,doc_type,number,doc_date,taxable,tax,total,vat_lines,venue,category,note,source,file_name,created_at';

export const store = {
  me: () => q(sb.rpc('gst_me')),
  settings: () => q(sb.from('gst_settings').select('*').eq('id', 1).single()),
  saveSettings: d => q(sb.from('gst_settings').update(d).eq('id', 1)),
  venues: () => q(sb.from('venues').select('id,season_from,season_to')),
  takings: () => all(() => sb.from('gst_takings').select('day,venue,iva4,iva5,iva10,iva22,invoiced,closed,note').order('day').order('venue')),
  async saveDay(day, rows, empty) {
    if (rows.length) await q(sb.from('gst_takings').upsert(rows.map(r => ({ ...r, day, updated_at: new Date().toISOString() }))));
    if (empty.length) await q(sb.from('gst_takings').delete().eq('day', day).in('venue', empty));
  },
  suppliers: () => all(() => sb.from('gst_suppliers').select('*').order('name').order('id')),
  saveSupplier: (id, d) => q(sb.from('gst_suppliers').update(d).eq('id', id)),
  delSupplier: id => q(sb.from('gst_suppliers').delete().eq('id', id)),
  invoices: () => all(() => sb.from('gst_invoices').select(INV).order('doc_date', { ascending: false }).order('id', { ascending: false })),
  dues: () => all(() => sb.from('gst_dues').select('*').order('id')),
  invoiceExtra: id => q(sb.from('gst_invoices').select('lines,xml').eq('id', id).single()),
  add: p => q(sb.rpc('gst_add_invoice', { p })),
  saveInvoice: (id, d) => q(sb.from('gst_invoices').update(d).eq('id', id)),
  classify: (supplier, d) => q(sb.from('gst_invoices').update(d).eq('supplier_id', supplier).eq('category', 'da_definire')),
  delInvoice: id => q(sb.from('gst_invoices').delete().eq('id', id)),
  saveDue: ({ id, ...d }) => q(id ? sb.from('gst_dues').update(d).eq('id', id) : sb.from('gst_dues').insert(d)),
  delDue: id => q(sb.from('gst_dues').delete().eq('id', id)),
  fullInvoices: () => all(() => sb.from('gst_invoices').select('*').order('id'), 100),
};
