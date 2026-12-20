# Genera la migrazione con il menu bar del Mama's Restaurant (fonte: "Menù bar 2025 def", avanti/retro).
# Testo italiano trascritto dal menu; traduzioni = funzione automatica dell'admin (MyMemory), riviste.
import json, sys
d = json.load(open('tools/bar_menu_it.json')); T = json.load(open('tools/bar_menu_tr.json'))
L = ['de', 'nl', 'en', 'fr']
def q(s): return "'" + s.replace("'", "''") + "'"
def i18n(it, keep=False):
    if not it: return "'{}'::jsonb"
    o = {'it': it}
    for i, l in enumerate(L): o[l] = it if keep else T[it][i]
    return q(json.dumps(o, ensure_ascii=False)) + '::jsonb'
out = ["-- Menu bar del Mama's Restaurant (sezioni kind='bar', non ordinabili da asporto). Idempotente.", ""]
for si, s in enumerate(d['sections']):
    rows = []
    for ii, it in enumerate(s['items']):
        name, desc, price = it[0], it[1], it[2]; o = it[3] if len(it) > 3 else {}
        al = 'array[' + ','.join(map(str, o.get('all', []))) + ']::smallint[]'
        rows.append(f"({i18n(name, o.get('keep'))}, {i18n(desc)}, {price:.2f}, {q(o['price_text']) if o.get('price_text') else 'null'}, {al}, {'true' if o.get('frozen') else 'false'}, {ii})")
    out.append(f"""with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', {i18n(s['name'])}, {i18n(s.get('note'))}, {si}, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = {q(s['name'])})
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  {(','+chr(10)+'  ').join(rows)}
) as v(name, description, price, price_text, allergens, frozen, sort);
""")
open(sys.argv[1], 'w').write('\n'.join(out))
