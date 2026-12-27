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
  riba: () => all(() => sb.from('gst_riba').select('*').order('paid_on', { ascending: false }).order('id')),
  addRiba: list => q(sb.from('gst_riba').upsert(list, { onConflict: 'effect,paid_on', ignoreDuplicates: true }).select('id')),
  ribaConfirm: p => q(sb.rpc('gst_riba_confirm', { p })),
  ribaUndo: id => q(sb.rpc('gst_riba_undo', { p_id: id })),
  ribaSkip: (id, skip) => q(sb.from('gst_riba').update({ skip }).eq('id', id)),
  payroll: () => all(() => sb.from('gst_payroll').select('*').order('month')),
  payslips: () => all(() => sb.from('gst_payslips').select('*').order('month').order('name').order('code')),
  savePayroll: (p, slips) => q(sb.rpc('gst_save_payroll', { p, p_slips: slips || null })),
  delPayroll: month => q(sb.from('gst_payroll').delete().eq('month', month)),
  entries: () => all(() => sb.from('gst_entries').select('*').order('month').order('item')),
  async saveEntries(item, set, del) {
    if (set.length) await q(sb.from('gst_entries').upsert(set.map(([month, amount]) => ({ month, item, amount }))));
    if (del.length) await q(sb.from('gst_entries').delete().eq('item', item).in('month', del));
  },
  fullInvoices: () => all(() => sb.from('gst_invoices').select('*').order('id'), 100),
};
