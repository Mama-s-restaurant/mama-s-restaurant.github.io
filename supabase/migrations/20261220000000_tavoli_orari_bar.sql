-- =====================================================================
--  20/12/2026 – Tavoli per le prenotazioni, orari per servizio, menu bar
--  Solo aggiunte: nessuna colonna o dato esistente viene tolto o rinominato.
-- =====================================================================

-- ---------- 1. Tavoli ----------
-- venues.tables = [{"zone":"Sala interna","tables":["1","2",...]}, ...]
alter table public.venues       add column if not exists tables jsonb  not null default '[]';
-- tavoli assegnati dallo staff (uno o più, i gruppi grandi uniscono tavoli). L'ospite non li vede:
-- reservation_status() non li restituisce e anon non legge la tabella.
alter table public.reservations add column if not exists tables text[] not null default '{}';

-- ---------- 2. Orari con nome del servizio ----------
-- venues.services = [{"kind":"bar|breakfast|lunch|dinner|pizzeria","from":"MM-DD","to":"MM-DD",
--                      "hours":{"1":[["08:00","22:00"]], ... "7":[...]}}]
-- from/to facoltativi (periodo che si ripete ogni anno). Se services è vuoto vale la vecchia colonna hours.
alter table public.venues        add column if not exists services jsonb not null default '[]';
-- sezioni ordinabili da asporto anche nel pomeriggio della pizzeria (le pizze)
alter table public.menu_sections add column if not exists afternoon_takeaway boolean not null default false;

-- ---------- 3. Menu bar ----------
alter table public.menu_sections drop constraint if exists menu_sections_kind_check;
alter table public.menu_sections add constraint menu_sections_kind_check check (kind in ('menu','wine','aisle','bar'));
-- prezzo scritto a mano quando ce n'è più di uno (es. "€ 4,00 / € 7,00")
alter table public.menu_items add column if not exists price_text text;

-- Fasce di un giorno, dai servizi validi in quella data (kinds = null: tutti)
create or replace function public.day_ranges(v public.venues, d date, kinds text[] default null) returns jsonb
language plpgsql stable set search_path = public as $$
declare out jsonb := '[]'; s jsonb; md text := to_char(d, 'MM-DD'); dw text := extract(isodow from d)::int::text;
begin
  if jsonb_array_length(coalesce(v.services, '[]')) = 0 then
    -- locali senza servizi: valgono gli orari di sempre (contano come pranzo/cena)
    if kinds is null or kinds && array['lunch','dinner'] then return coalesce(v.hours -> dw, '[]'); end if;
    return '[]';
  end if;
  for s in select * from jsonb_array_elements(v.services) loop
    continue when kinds is not null and not ((s->>'kind') = any(kinds));
    continue when coalesce(s->>'from', '') <> '' and md < s->>'from';
    continue when coalesce(s->>'to', '')   <> '' and md > s->>'to';
    out := out || coalesce(s->'hours'->dw, '[]');
  end loop;
  return out;
end $$;

create or replace function public.service_open_now(v_id text, kinds text[] default null) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v venues; n timestamp := rome_now(); r jsonb;
begin
  select * into v from venues where id = v_id;
  if not found then return false; end if;
  if v.season_from is not null and n::date < v.season_from then return false; end if;
  if v.season_to   is not null and n::date > v.season_to   then return false; end if;
  for r in select * from jsonb_array_elements(public.day_ranges(v, n::date, kinds)) loop
    if n::time >= (r->>0)::time and n::time < (r->>1)::time then return true; end if;
  end loop;
  return false;
end $$;

-- "aperto ora" tiene conto di tutti i servizi (bar, colazioni, pranzo, cena, pizzeria)
create or replace function public.venue_open_now(v_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.service_open_now(v_id, null)
$$;

-- L'asporto segue pranzo e cena; nel pomeriggio della pizzeria solo le pizze (pizza_only)
create or replace function public.takeaway_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'open', s.takeaway_open and (x.m or x.p),
    'paused', not s.takeaway_open,
    'venue_open', x.m or x.p,
    'pizza_only', x.p and not x.m,
    'wait', s.takeaway_wait)
  from settings s,
       lateral (select public.service_open_now(s.takeaway_venue, array['lunch','dinner']) as m,
                       public.service_open_now(s.takeaway_venue, array['pizzeria']) as p) x
  where s.id = 1
$$;

create or replace function public.place_order(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  s settings; m boolean; pz boolean; it jsonb; mi record; lines jsonb := '[]'; tot numeric := 0; q int; n int; o orders;
  v_name text := left(trim(coalesce(p->>'name','')), 60);
  v_pitch text := upper(left(trim(coalesce(p->>'pitch','')), 12));
  v_lang text := coalesce(nullif(p->>'lang',''), 'it');
begin
  select * into s from settings where id = 1;
  if not s.takeaway_open then raise exception 'takeaway_paused' using errcode = 'P0001'; end if;
  -- asporto legato a pranzo e cena; nel pomeriggio della pizzeria (estate) solo le pizze
  m  := public.service_open_now(s.takeaway_venue, array['lunch','dinner']);
  pz := public.service_open_now(s.takeaway_venue, array['pizzeria']);
  if not (m or pz) then raise exception 'takeaway_closed' using errcode = 'P0001'; end if;
  if length(v_name) < 2 then raise exception 'name_required' using errcode = 'P0001'; end if;
  if length(v_pitch) < 1 then raise exception 'pitch_required' using errcode = 'P0001'; end if;
  if coalesce((p->>'consent')::boolean, false) is not true then raise exception 'consent_required' using errcode = 'P0001'; end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 or jsonb_array_length(p->'items') > 30 then
    raise exception 'empty_order' using errcode = 'P0001';
  end if;

  -- limite anti-scherzi: ordini aperti per la stessa piazzola
  if (select count(*) from orders where day = rome_today() and pitch = v_pitch and status in ('new','accepted','ready'))
       >= s.max_open_orders_per_pitch then
    raise exception 'too_many_orders' using errcode = 'P0001';
  end if;

  for it in select * from jsonb_array_elements(p->'items') loop
    q := (it->>'qty')::int;
    if q is null or q < 1 or q > 20 then raise exception 'bad_qty' using errcode = 'P0001'; end if;
    select i.id, i.name, i.price, i.available, i.takeaway, i.visible, sec.venue, sec.visible as sv, sec.afternoon_takeaway as aft
      into mi from menu_items i join menu_sections sec on sec.id = i.section_id
     where i.id = (it->>'id')::bigint;
    if not found or not mi.takeaway or not mi.visible or not mi.sv or mi.venue <> s.takeaway_venue or mi.price is null then
      raise exception 'item_not_orderable' using errcode = 'P0001';
    end if;
    if not m and not mi.aft then
      raise exception 'pizza_only' using errcode = 'P0001';
    end if;
    if not mi.available then
      raise exception 'item_sold_out:%', mi.id using errcode = 'P0001';
    end if;
    lines := lines || jsonb_build_object('id', mi.id, 'name', mi.name, 'qty', q, 'price', mi.price);
    tot := tot + q * mi.price;
  end loop;

  perform pg_advisory_xact_lock(hashtext('orders_num'));
  select coalesce(max(num), 0) + 1 into n from orders where day = rome_today();

  insert into orders (num, name, pitch, phone, notes, lang, items, total)
  values (n, v_name, v_pitch, nullif(left(trim(coalesce(p->>'phone','')), 30), ''),
          nullif(left(trim(coalesce(p->>'notes','')), 400), ''), v_lang, lines, tot)
  returning * into o;

  return jsonb_build_object('token', o.token, 'num', o.num);
end $$;

revoke execute on function public.day_ranges(public.venues, date, text[]), public.service_open_now(text, text[]) from public, anon, authenticated;
grant execute on function public.service_open_now(text, text[]) to anon, authenticated;
grant execute on function public.venue_open_now(text), public.takeaway_state(), public.place_order(jsonb) to anon, authenticated;

-- ---------- Dati ----------
-- Tavoli del Mama's Restaurant (River: da compilare dopo i lavori)
update public.venues set tables = jsonb_build_array(
  jsonb_build_object('zone', 'Sala interna',      'tables', (select jsonb_agg(g::text) from generate_series(1, 12) g)),
  jsonb_build_object('zone', 'Sala bar esterna',  'tables', (select jsonb_agg(g::text || 'b') from generate_series(1, 9) g)),
  jsonb_build_object('zone', 'Terrazza esterna',  'tables', (select jsonb_agg(g::text) from generate_series(22, 47) g)))
where id = 'rest' and tables = '[]';

-- Servizi del Restaurant: pranzo e cena presi dagli orari attuali (invariati)
update public.venues v set services = jsonb_build_array(
  jsonb_build_object('kind', 'breakfast', 'hours', (select jsonb_object_agg(d::text, '[["08:00","10:30"]]'::jsonb) from generate_series(1, 7) d)),
  jsonb_build_object('kind', 'bar',       'hours', (select jsonb_object_agg(d::text, '[["08:00","22:00"]]'::jsonb) from generate_series(1, 7) d)),
  jsonb_build_object('kind', 'lunch',     'hours', (select jsonb_object_agg(d::text, coalesce(jsonb_path_query_array(v.hours -> d::text, '$[0]'), '[]')) from generate_series(1, 7) d)),
  jsonb_build_object('kind', 'pizzeria',  'from', '07-01', 'to', '08-31',
                     'hours', (select jsonb_object_agg(d::text, case when d >= 3 then '[["12:00","21:00"]]'::jsonb else '[]'::jsonb end) from generate_series(1, 7) d)),
  jsonb_build_object('kind', 'dinner',    'hours', (select jsonb_object_agg(d::text, coalesce(jsonb_path_query_array(v.hours -> d::text, '$[1]'), '[]')) from generate_series(1, 7) d)))
where id = 'rest' and services = '[]';

-- Servizi del River: colazioni tutti i giorni, cena invariata (chiusa lunedì e martedì)
update public.venues v set services = jsonb_build_array(
  jsonb_build_object('kind', 'breakfast', 'hours', (select jsonb_object_agg(d::text, '[["07:30","11:00"]]'::jsonb) from generate_series(1, 7) d)),
  jsonb_build_object('kind', 'dinner',    'hours', (select jsonb_object_agg(d::text, coalesce(v.hours -> d::text, '[]')) from generate_series(1, 7) d)))
where id = 'river' and services = '[]';

-- Le pizze si possono ordinare anche nel pomeriggio della pizzeria
update public.menu_sections set afternoon_takeaway = true
where venue = 'rest' and kind = 'menu' and name->>'it' ilike 'pizz%';
