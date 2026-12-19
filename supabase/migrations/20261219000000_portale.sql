-- =====================================================================
--  MAMA'S – Portale ospiti
--  Schema completo: contenuti, asporto, prenotazioni, utenti, statistiche,
--  cancellazione settimanale dei dati personali.
--  Da eseguire una volta nel SQL Editor di Supabase.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
--  Utilità
-- ---------------------------------------------------------------------
create or replace function public.rome_now() returns timestamp
language sql stable as $$ select (now() at time zone 'Europe/Rome') $$;

create or replace function public.rome_today() returns date
language sql stable as $$ select (now() at time zone 'Europe/Rome')::date $$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

-- ---------------------------------------------------------------------
--  Utenti dello staff
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  email        text,
  role         text not null default 'staff' check (role in ('admin','staff')),
  created_at   timestamptz not null default now()
);

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where user_id = auth.uid()
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin','staff') from public.profiles where user_id = auth.uid()), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where user_id = auth.uid()), false)
$$;

-- ---------------------------------------------------------------------
--  Impostazioni generali (una riga sola)
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  id               int primary key default 1 check (id = 1),
  takeaway_open    boolean not null default true,    -- pausa asporto dal tablet
  takeaway_wait    int     not null default 25,      -- minuti mostrati agli ospiti
  takeaway_venue   text    not null default 'rest',
  takeaway_note    jsonb   not null default '{}',     -- testo sotto il tempo d'attesa
  max_open_orders_per_pitch int not null default 3,
  privacy          jsonb   not null default '{}',     -- titolare, email, indirizzo
  map_image        text,                              -- piantina caricata (facoltativa)
  updated_at       timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict do nothing;

-- ---------------------------------------------------------------------
--  Locali
-- ---------------------------------------------------------------------
create table if not exists public.venues (
  id           text primary key,                    -- rest, river, pool, market
  sort         int  not null default 0,
  name         text not null,
  color        text not null,
  fg           text not null default '#000000',
  tagline      jsonb not null default '{}',
  description  jsonb not null default '{}',
  short        jsonb not null default '{}',          -- testo breve sui riquadri della home
  season_from  date,
  season_to    date,
  hours        jsonb not null default '{}',          -- {"1":[["12:00","14:30"]], ... "7":[...]} 1 = lunedì
  hours_note   jsonb not null default '{}',
  hero_photo   text,
  photos       jsonb not null default '[]',          -- ["url", ...]
  place_note   jsonb not null default '{}',          -- dove si trova nel campeggio
  walk_minutes int,
  features     jsonb not null default '{}',          -- {"menu":true,"wine":true,"booking":true,"takeaway":true,"aisles":false}
  booking      jsonb not null default '{}',          -- vedi book_table()
  updated_at   timestamptz not null default now()
);

-- Sezioni di menu, carta dei vini e corsie del Market
create table if not exists public.menu_sections (
  id         bigint generated always as identity primary key,
  venue      text not null references public.venues(id) on delete cascade,
  kind       text not null default 'menu' check (kind in ('menu','wine','aisle')),
  name       jsonb not null default '{}',
  note       jsonb not null default '{}',
  sort       int  not null default 0,
  visible    boolean not null default true,
  updated_at timestamptz not null default now()
);
create index if not exists menu_sections_venue on public.menu_sections(venue, kind, sort);

create table if not exists public.menu_items (
  id          bigint generated always as identity primary key,
  section_id  bigint not null references public.menu_sections(id) on delete cascade,
  name        jsonb not null default '{}',
  description jsonb not null default '{}',
  price       numeric(7,2),                 -- prezzo (bottiglia per i vini)
  price_glass numeric(7,2),                 -- calice
  allergens   smallint[] not null default '{}',  -- 1..14 (Reg. UE 1169/2011)
  frozen      boolean not null default false,    -- * surgelato / abbattuto
  vegetarian  boolean not null default false,
  takeaway    boolean not null default false,    -- ordinabile da asporto
  available   boolean not null default true,     -- false = esaurito
  visible     boolean not null default true,
  photo       text,                              -- solo corsie Market
  sort        int not null default 0,
  updated_at  timestamptz not null default now()
);
create index if not exists menu_items_section on public.menu_items(section_id, sort);

-- Specials della lavagna
create table if not exists public.specials (
  id          bigint generated always as identity primary key,
  venue       text not null references public.venues(id) on delete cascade,
  name        jsonb not null default '{}',
  price_text  text,                 -- "16" oppure "7 al calice"
  valid_from  date,
  valid_to    date,
  sort        int not null default 0,
  visible     boolean not null default true,
  updated_at  timestamptz not null default now()
);

-- Eventi
create table if not exists public.events (
  id         bigint generated always as identity primary key,
  venue      text not null references public.venues(id) on delete cascade,
  day        date not null,
  time       text,                  -- "19:00"
  title      jsonb not null default '{}',
  note       jsonb not null default '{}',
  bookable   boolean not null default false,  -- mostra "Prenota"
  visible    boolean not null default true,
  updated_at timestamptz not null default now()
);
create index if not exists events_day on public.events(day);

-- ---------------------------------------------------------------------
--  Asporto
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id            bigint generated always as identity primary key,
  token         uuid not null default gen_random_uuid() unique,
  day           date not null default public.rome_today(),
  num           int  not null,
  name          text,
  pitch         text,
  phone         text,
  notes         text,
  lang          text not null default 'it',
  items         jsonb not null,      -- [{id,name,qty,price}]
  total         numeric(8,2) not null,
  status        text not null default 'new'
                check (status in ('new','accepted','ready','collected','rejected','cancelled')),
  wait_min      int,
  ready_at      timestamptz,
  reject_reason text,
  anonymized    boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists orders_day on public.orders(day, status);

-- ---------------------------------------------------------------------
--  Prenotazioni tavoli
-- ---------------------------------------------------------------------
create table if not exists public.reservations (
  id          bigint generated always as identity primary key,
  token       uuid not null default gen_random_uuid() unique,
  venue       text not null references public.venues(id),
  day         date not null,
  service     text not null,           -- lunch / dinner
  time        text not null,           -- "19:30"
  people      int  not null check (people between 1 and 40),
  name        text,
  pitch       text,
  phone       text,
  notes       text,
  lang        text not null default 'it',
  status      text not null default 'pending'
              check (status in ('pending','confirmed','rejected','cancelled','arrived','noshow')),
  source      text not null default 'guest' check (source in ('guest','staff')),
  staff_note  text,
  anonymized  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists reservations_day on public.reservations(venue, day, status);

-- ---------------------------------------------------------------------
--  Statistiche anonime (solo contatori, nessun dato personale)
-- ---------------------------------------------------------------------
create table if not exists public.visits (
  day  date not null,
  page text not null,
  lang text not null,
  n    int  not null default 0,
  primary key (day, page, lang)
);

-- Trigger updated_at
do $$ declare t text; begin
  foreach t in array array['settings','venues','menu_sections','menu_items','specials','events','orders','reservations'] loop
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- =====================================================================
--  Permessi (Row Level Security)
-- =====================================================================
alter table public.profiles      enable row level security;
alter table public.settings      enable row level security;
alter table public.venues        enable row level security;
alter table public.menu_sections enable row level security;
alter table public.menu_items    enable row level security;
alter table public.specials      enable row level security;
alter table public.events        enable row level security;
alter table public.orders        enable row level security;
alter table public.reservations  enable row level security;
alter table public.visits        enable row level security;

-- Contenuti pubblici: tutti leggono, solo admin scrive
do $$ declare t text; begin
  foreach t in array array['settings','venues','menu_sections','menu_items','specials','events'] loop
    execute format('drop policy if exists read_all on public.%I', t);
    execute format('create policy read_all on public.%I for select using (true)', t);
    execute format('drop policy if exists admin_write on public.%I', t);
    execute format('create policy admin_write on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Profili: ognuno vede il proprio, admin vede e gestisce tutti
drop policy if exists own_read on public.profiles;
create policy own_read on public.profiles for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists admin_all on public.profiles;
create policy admin_all on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Ordini e prenotazioni: solo lo staff (gli ospiti passano dalle funzioni qui sotto)
drop policy if exists staff_all on public.orders;
create policy staff_all on public.orders for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists staff_all on public.reservations;
create policy staff_all on public.reservations for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists admin_read on public.visits;
create policy admin_read on public.visits for select to authenticated using (public.is_admin());

-- Privilegi base sulle tabelle (RLS decide poi riga per riga)
grant usage on schema public to anon, authenticated;
grant select on public.settings, public.venues, public.menu_sections, public.menu_items, public.specials, public.events to anon, authenticated;
grant insert, update, delete on public.settings, public.venues, public.menu_sections, public.menu_items, public.specials, public.events to authenticated;
grant select, insert, update, delete on public.orders, public.reservations, public.profiles to authenticated;
grant select on public.visits to authenticated;
revoke all on public.orders, public.reservations, public.visits, public.profiles from anon;

-- =====================================================================
--  Funzioni per gli ospiti (unico accesso anonimo ai dati privati)
-- =====================================================================

-- Il locale è aperto adesso? (stagione + orari della settimana)
create or replace function public.venue_open_now(v_id text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v venues; n timestamp := rome_now(); r jsonb;
begin
  select * into v from venues where id = v_id;
  if not found then return false; end if;
  if v.season_from is not null and n::date < v.season_from then return false; end if;
  if v.season_to   is not null and n::date > v.season_to   then return false; end if;
  for r in select * from jsonb_array_elements(coalesce(v.hours -> extract(isodow from n)::int::text, '[]')) loop
    if n::time >= (r->>0)::time and n::time < (r->>1)::time then return true; end if;
  end loop;
  return false;
end $$;

-- Stato dell'asporto mostrato agli ospiti
create or replace function public.takeaway_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'open', s.takeaway_open and public.venue_open_now(s.takeaway_venue),
    'paused', not s.takeaway_open,
    'venue_open', public.venue_open_now(s.takeaway_venue),
    'wait', s.takeaway_wait)
  from settings s where id = 1
$$;

-- Invio ordine d'asporto. Prezzi e disponibilità vengono SEMPRE presi dal database.
create or replace function public.place_order(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  s settings; it jsonb; mi record; lines jsonb := '[]'; tot numeric := 0; q int; n int; o orders;
  v_name text := left(trim(coalesce(p->>'name','')), 60);
  v_pitch text := upper(left(trim(coalesce(p->>'pitch','')), 12));
  v_lang text := coalesce(nullif(p->>'lang',''), 'it');
begin
  select * into s from settings where id = 1;
  if not s.takeaway_open then raise exception 'takeaway_paused' using errcode = 'P0001'; end if;
  if not public.venue_open_now(s.takeaway_venue) then raise exception 'takeaway_closed' using errcode = 'P0001'; end if;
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
    select i.id, i.name, i.price, i.available, i.takeaway, i.visible, sec.venue, sec.visible as sv
      into mi from menu_items i join menu_sections sec on sec.id = i.section_id
     where i.id = (it->>'id')::bigint;
    if not found or not mi.takeaway or not mi.visible or not mi.sv or mi.venue <> s.takeaway_venue or mi.price is null then
      raise exception 'item_not_orderable' using errcode = 'P0001';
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

create or replace function public.order_status(t uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('num', num, 'status', status, 'wait_min', wait_min, 'ready_at', ready_at,
    'items', items, 'total', total, 'name', name, 'pitch', pitch, 'created_at', created_at,
    'reject_reason', reject_reason, 'day', day)
  from orders where token = t and not anonymized
$$;

create or replace function public.cancel_order(t uuid) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  update orders set status = 'cancelled' where token = t and status = 'new';
  return found;
end $$;

-- ---------------------------------------------------------------------
--  Prenotazioni
--  venues.booking = {
--    "enabled": true,
--    "days_ahead": 30, "max_people": 10, "min_notice_min": 60,
--    "auto_confirm_max": 6,     -- conferma automatica fino a N persone (0 = sempre manuale)
--    "closed_dates": ["2027-08-15"],
--    "services": [
--      {"id":"lunch","days":[1,2,3,4,5,6,7],"slots":[{"t":"12:00","cap":30}, ...]},
--      {"id":"dinner","days":[3,4,5,6,7],"slots":[{"t":"18:30","g":"T1","cap":50},{"t":"19:00","g":"T1","cap":50}, ...]}
--      (stesso "g" = stesso turno: gli orari d'arrivo condividono i coperti)
--    ] }
-- ---------------------------------------------------------------------
create or replace function public.booking_slots(v_id text, d date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v venues; b jsonb; sv jsonb; sl jsonb; res jsonb := '[]'; used int; cap int; n timestamp := rome_now();
        slots jsonb; open boolean;
begin
  select * into v from venues where id = v_id;
  if not found then return '[]'; end if;
  b := v.booking;
  if not coalesce((b->>'enabled')::boolean, false) then return '[]'; end if;
  if d < n::date or d > n::date + coalesce((b->>'days_ahead')::int, 30) then return '[]'; end if;
  if v.season_from is not null and d < v.season_from then return '[]'; end if;
  if v.season_to   is not null and d > v.season_to   then return '[]'; end if;
  if coalesce(b->'closed_dates', '[]') ? d::text then return '[]'; end if;

  for sv in select * from jsonb_array_elements(coalesce(b->'services','[]')) loop
    if not (coalesce(sv->'days','[1,2,3,4,5,6,7]') @> to_jsonb(extract(isodow from d)::int)) then continue; end if;
    slots := '[]';
    for sl in select * from jsonb_array_elements(coalesce(sv->'slots','[]')) loop
      -- un turno può avere più orari d'arrivo che condividono gli stessi coperti (stesso "g")
      cap := coalesce((sl->>'cap')::int, 0);
      select coalesce(sum(people), 0) into used from reservations
       where venue = v_id and day = d and status in ('pending','confirmed','arrived')
         and time in (select x->>'t' from jsonb_array_elements(sv->'slots') x
                       where coalesce(x->>'g', x->>'t') = coalesce(sl->>'g', sl->>'t'));
      open := (d + (sl->>'t')::time) > n + make_interval(mins => coalesce((b->>'min_notice_min')::int, 60));
      slots := slots || jsonb_build_object('t', sl->>'t', 'left', greatest(cap - used, 0), 'open', open);
    end loop;
    res := res || jsonb_build_object('id', sv->>'id', 'slots', slots);
  end loop;
  return res;
end $$;

create or replace function public.book_table(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v venues; b jsonb; slots jsonb; sv jsonb; sl jsonb; ok boolean := false; r reservations;
  v_day date := (p->>'day')::date; v_time text := p->>'time'; v_service text := p->>'service';
  v_people int := (p->>'people')::int;
  v_name text := left(trim(coalesce(p->>'name','')), 60);
  v_pitch text := upper(left(trim(coalesce(p->>'pitch','')), 12));
  auto_max int; st text;
begin
  select * into v from venues where id = p->>'venue';
  if not found then raise exception 'venue_not_found' using errcode = 'P0001'; end if;
  b := v.booking;
  if length(v_name) < 2 then raise exception 'name_required' using errcode = 'P0001'; end if;
  if length(v_pitch) < 1 then raise exception 'pitch_required' using errcode = 'P0001'; end if;
  if coalesce((p->>'consent')::boolean, false) is not true then raise exception 'consent_required' using errcode = 'P0001'; end if;
  if v_people is null or v_people < 1 or v_people > coalesce((b->>'max_people')::int, 10) then
    raise exception 'too_many_people' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('book_' || v.id || v_day::text));
  slots := public.booking_slots(v.id, v_day);
  for sv in select * from jsonb_array_elements(slots) loop
    if sv->>'id' <> v_service then continue; end if;
    for sl in select * from jsonb_array_elements(sv->'slots') loop
      if sl->>'t' = v_time and (sl->>'open')::boolean and (sl->>'left')::int >= v_people then ok := true; end if;
    end loop;
  end loop;
  if not ok then raise exception 'slot_full' using errcode = 'P0001'; end if;

  -- doppioni: stessa piazzola, stesso locale, stesso giorno e servizio
  if exists (select 1 from reservations where venue = v.id and day = v_day and service = v_service
               and pitch = v_pitch and status in ('pending','confirmed')) then
    raise exception 'already_booked' using errcode = 'P0001';
  end if;

  auto_max := coalesce((b->>'auto_confirm_max')::int, 0);
  st := case when v_people <= auto_max then 'confirmed' else 'pending' end;

  insert into reservations (venue, day, service, time, people, name, pitch, phone, notes, lang, status)
  values (v.id, v_day, v_service, v_time, v_people, v_name, v_pitch,
          nullif(left(trim(coalesce(p->>'phone','')), 30), ''),
          nullif(left(trim(coalesce(p->>'notes','')), 400), ''),
          coalesce(nullif(p->>'lang',''), 'it'), st)
  returning * into r;
  return jsonb_build_object('token', r.token, 'status', r.status);
end $$;

create or replace function public.reservation_status(t uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('venue', venue, 'day', day, 'service', service, 'time', time,
    'people', people, 'name', name, 'pitch', pitch, 'status', status, 'created_at', created_at)
  from reservations where token = t and not anonymized
$$;

create or replace function public.cancel_reservation(t uuid) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  update reservations set status = 'cancelled'
   where token = t and status in ('pending','confirmed') and (day > rome_today() or (day = rome_today() and time::time > rome_now()::time));
  return found;
end $$;

-- Contatore visite anonimo
create or replace function public.track(p_page text, p_lang text) returns void
language sql volatile security definer set search_path = public as $$
  insert into visits (day, page, lang, n)
  values (rome_today(), left(coalesce(p_page,'?'), 40), left(coalesce(p_lang,'?'), 5), 1)
  on conflict (day, page, lang) do update set n = visits.n + 1
$$;

-- Staff: segna un piatto esaurito / di nuovo disponibile (anche chi non è admin)
create or replace function public.set_item_available(p_id bigint, p_available boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  update menu_items set available = p_available where id = p_id;
end $$;

-- Staff: pausa asporto e tempo d'attesa
create or replace function public.set_takeaway(p_open boolean, p_wait int) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  update settings set takeaway_open = coalesce(p_open, takeaway_open),
                      takeaway_wait = greatest(5, least(120, coalesce(p_wait, takeaway_wait)))
   where id = 1;
end $$;

-- Statistiche per l'admin
create or replace function public.stats(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'visits_by_lang', (select coalesce(jsonb_object_agg(lang, n), '{}') from
        (select lang, sum(n)::int n from visits where day between p_from and p_to and page = 'home' group by lang) x),
    'visits_by_page', (select coalesce(jsonb_object_agg(page, n), '{}') from
        (select page, sum(n)::int n from visits where day between p_from and p_to group by page) x),
    'visits_by_day', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'n', n) order by day), '[]') from
        (select day, sum(n)::int n from visits where day between p_from and p_to and page = 'home' group by day) x),
    'orders', (select jsonb_build_object('count', count(*), 'total', coalesce(sum(total), 0),
                 'rejected', count(*) filter (where status = 'rejected'))
               from orders where day between p_from and p_to and status in ('collected','ready','accepted','rejected')),
    'orders_by_lang', (select coalesce(jsonb_object_agg(lang, n), '{}') from
        (select lang, count(*) n from orders where day between p_from and p_to and status <> 'cancelled' group by lang) x),
    'top_items', (select coalesce(jsonb_agg(x order by x.qty desc), '[]') from
        (select (li->'name'->>'it') as name, sum((li->>'qty')::int) qty
           from orders, jsonb_array_elements(items) li
          where day between p_from and p_to and status in ('collected','ready','accepted')
          group by 1 order by 2 desc limit 10) x),
    'reservations', (select coalesce(jsonb_object_agg(venue, jsonb_build_object('count', c, 'people', pp, 'noshow', ns)), '{}') from
        (select venue, count(*) c, sum(people) pp, count(*) filter (where status = 'noshow') ns
           from reservations where day between p_from and p_to and status in ('confirmed','arrived','noshow') group by venue) x)
  );
end $$;

-- Privacy: a fine settimana si cancellano nomi, piazzole, telefoni e note.
-- Restano solo numeri anonimi per le statistiche.
create or replace function public.purge_personal_data() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare cutoff date := date_trunc('week', rome_today())::date; a int; b int;
begin
  update orders set name = null, pitch = null, phone = null, notes = null, anonymized = true,
                    status = case when status in ('new','accepted','ready') then 'collected' else status end
   where day < cutoff and not anonymized;
  get diagnostics a = row_count;
  update reservations set name = null, pitch = null, phone = null, notes = null, staff_note = null, anonymized = true
   where day < cutoff and not anonymized;
  get diagnostics b = row_count;
  return jsonb_build_object('orders', a, 'reservations', b, 'before', cutoff);
end $$;

-- Permessi sulle funzioni
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.rome_now(), public.rome_today(), public.my_role(), public.is_staff(), public.is_admin(),
  public.venue_open_now(text), public.takeaway_state(), public.place_order(jsonb), public.order_status(uuid),
  public.cancel_order(uuid), public.booking_slots(text, date), public.book_table(jsonb),
  public.reservation_status(uuid), public.cancel_reservation(uuid), public.track(text, text)
  to anon, authenticated;
grant execute on function public.set_item_available(bigint, boolean), public.set_takeaway(boolean, int),
  public.stats(date, date) to authenticated;
grant execute on function public.touch_updated_at() to anon, authenticated;
-- purge_personal_data: solo il cron (proprietario) e l'admin tramite dashboard

-- =====================================================================
--  Tempo reale (tablet), foto, cron settimanale — solo su Supabase
-- =====================================================================
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.orders; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.reservations; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.settings; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.menu_items; exception when duplicate_object then null; end;
  end if;
end $$;

do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;
    execute 'drop policy if exists media_read on storage.objects';
    execute $p$create policy media_read on storage.objects for select using (bucket_id = 'media')$p$;
    execute 'drop policy if exists media_admin on storage.objects';
    execute $p$create policy media_admin on storage.objects for all to authenticated
             using (bucket_id = 'media' and public.is_admin()) with check (bucket_id = 'media' and public.is_admin())$p$;
  end if;
end $$;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.unschedule(jobid) from cron.job where jobname = 'mamas_purge_weekly';
    -- ogni lunedì alle 03:00 UTC: cancella i dati personali della settimana precedente
    perform cron.schedule('mamas_purge_weekly', '0 3 * * 1', 'select public.purge_personal_data()');
  end if;
end $$;
