// Accesso ai dati dei turni su Supabase
import { sb } from './api.js';

async function q(p) { const { data, error } = await p; if (error) throw error; return data; }
const TABLES = { people: 'shift_people', presets: 'shift_presets', periods: 'shift_periods', needs: 'shift_needs', sheets: 'shift_sheets' };

export const turniStore = {
  async base() {
    const [people, presets, periods, needs, sheets] = await Promise.all([
      q(sb.from('shift_people').select('*').order('sort').order('id')),
      q(sb.from('shift_presets').select('*').order('sort').order('id')),
      q(sb.from('shift_periods').select('*').order('d_from')),
      q(sb.from('shift_needs').select('*').order('t_from').order('id')),
      q(sb.from('shift_sheets').select('id,week,name,period_id,dirty,published_at').order('week').order('id')),
    ]);
    return { people, presets, periods, needs, sheets };
  },
  shifts: id => q(sb.from('shifts').select('*').eq('sheet_id', id)),
  set: (sheet, person, days, rows) => q(sb.rpc('shift_set', { p_sheet: sheet, p_person: person, p_days: days, p_rows: rows })),
  copy: (from, week) => q(sb.rpc('shift_copy', { p_from: from, p_week: week })),
  saveTemplate: (from, name, period) => q(sb.rpc('shift_save_template', { p_from: from, p_name: name, p_period: period })),
  publish: id => q(sb.rpc('shift_publish', { p_sheet: id })),
  published: (from, to) => q(sb.rpc('shifts_published', { p_from: from, p_to: to })),
  save: (t, row) => { const { id, ...d } = row; return q(id ? sb.from(TABLES[t]).update(d).eq('id', id).select().single() : sb.from(TABLES[t]).insert(d).select().single()); },
  del: (t, id) => q(sb.from(TABLES[t]).delete().eq('id', id)),
  // accesso personale del dipendente: vede solo i turni pubblicati
  async createLogin(person, login, password) {
    const { data, error } = await sb.functions.invoke('admin-users', { body: { action: 'create', name: person.name, login, password, role: 'dipendente' } });
    if (error || data?.error) throw new Error(data?.error || 'utente non creato: forse il nome di accesso esiste già');
    await q(sb.from('shift_people').update({ user_id: data.user_id }).eq('id', person.id));
  },
};
