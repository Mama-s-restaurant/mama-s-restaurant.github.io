-- MAMA'S portale: schema + contenuti iniziali. Incolla tutto nel SQL Editor di Supabase e premi Run.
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

-- Contenuti iniziali (segnaposto). Generato da make_seed.py
begin;
delete from public.events; delete from public.specials; delete from public.menu_items; delete from public.menu_sections; delete from public.venues;
insert into public.venues (id, sort, name, color, fg, tagline, description, short, season_from, season_to, hours, hours_note, hero_photo, photos, place_note, walk_minutes, features, booking) values ('rest', 1, 'Mama''s Restaurant', '#7FA73D', '#000000', '{"it": "il piacere di stare a tavola", "de": "die Freude am gemeinsamen Essen", "nl": "het plezier van samen aan tafel", "en": "the joy of good company at the table", "fr": "le plaisir d’être à table"}'::jsonb, '{"it": "Cucina italiana, pizza e vino buono, a pranzo e a cena. Informale, come a casa.", "de": "Italienische Küche, Pizza und guter Wein, mittags und abends. Ungezwungen, wie zu Hause.", "nl": "Italiaanse keuken, pizza en goede wijn, voor lunch en diner. Informeel, net als thuis.", "en": "Italian cooking, pizza and good wine, for lunch and dinner. Relaxed, just like home.", "fr": "Cuisine italienne, pizza et bon vin, midi et soir. Décontracté, comme à la maison."}'::jsonb, '{"it": "Pizza, cucina italiana e vino buono. A pranzo e a cena.", "de": "Pizza, italienische Küche und guter Wein. Mittags und abends.", "nl": "Pizza, Italiaanse keuken en goede wijn. Lunch en diner.", "en": "Pizza, Italian food and good wine. Lunch and dinner.", "fr": "Pizza, cuisine italienne et bon vin. Midi et soir."}'::jsonb, '2027-03-18', '2027-10-15', '{"1": [["12:00", "14:30"], ["18:30", "22:30"]], "2": [["12:00", "14:30"], ["18:30", "22:30"]], "3": [["12:00", "14:30"], ["18:30", "22:30"]], "4": [["12:00", "14:30"], ["18:30", "22:30"]], "5": [["12:00", "14:30"], ["18:30", "22:30"]], "6": [["12:00", "15:00"], ["18:30", "23:00"]], "7": [["12:00", "15:00"], ["18:30", "22:30"]]}'::jsonb, '{}'::jsonb, 'img/rest_hero.jpg', '["img/rest.jpg", "img/g1.jpg", "img/g2.jpg"]'::jsonb, '{"it": "Zona Camping, accanto alla reception e al parco giochi", "de": "Bereich Camping, neben der Rezeption und dem Spielplatz", "nl": "Zone Camping, naast de receptie en de speeltuin", "en": "Camping area, next to reception and the playground", "fr": "Zone Camping, à côté de la réception et de l’aire de jeux"}'::jsonb, 1, '{"menu": true, "wine": true, "booking": true, "takeaway": true}'::jsonb, '{"enabled": true, "days_ahead": 30, "max_people": 12, "min_notice_min": 60, "auto_confirm_max": 6, "closed_dates": [], "services": [{"id": "lunch", "days": [1, 2, 3, 4, 5, 6, 7], "slots": [{"t": "12:00", "g": "12:00", "cap": 60}, {"t": "12:30", "g": "12:00", "cap": 60}, {"t": "13:00", "g": "13:00", "cap": 60}, {"t": "13:30", "g": "13:00", "cap": 60}]}, {"id": "dinner", "days": [1, 2, 3, 4, 5, 6, 7], "slots": [{"t": "18:00", "g": "18:00", "cap": 60}, {"t": "18:30", "g": "18:00", "cap": 60}, {"t": "19:30", "g": "19:30", "cap": 60}, {"t": "20:00", "g": "19:30", "cap": 60}]}]}'::jsonb);
insert into public.venues (id, sort, name, color, fg, tagline, description, short, season_from, season_to, hours, hours_note, hero_photo, photos, place_note, walk_minutes, features, booking) values ('river', 2, 'Mama''s River', '#276235', '#ECE7D1', '{"it": "una cena da ricordare", "de": "ein Abendessen zum Erinnern", "nl": "een diner om te onthouden", "en": "a dinner to remember", "fr": "un dîner inoubliable"}'::jsonb, '{"it": "Cena raccolta sul fiume: piatti curati e vini scelti con calma. Meglio prenotare.", "de": "Ein ruhiges Abendessen am Fluss: sorgfältige Gerichte und mit Bedacht ausgewählte Weine. Reservierung empfohlen.", "nl": "Een rustig diner aan de rivier: verzorgde gerechten en met zorg gekozen wijnen. Reserveren aanbevolen.", "en": "A quiet dinner by the river: carefully made dishes and thoughtfully chosen wines. Booking recommended.", "fr": "Un dîner intime au bord de la rivière : plats soignés et vins choisis avec soin. Réservation conseillée."}'::jsonb, '{"it": "Cena raccolta sul fiume: piatti curati e vini da scoprire.", "de": "Ruhiges Abendessen am Fluss: feine Gerichte und Weine zum Entdecken.", "nl": "Rustig diner aan de rivier: verfijnde gerechten en wijnen om te ontdekken.", "en": "A quiet dinner by the river: fine dishes and wines to discover.", "fr": "Dîner intime au bord de la rivière : plats soignés et vins à découvrir."}'::jsonb, '2027-03-18', '2027-09-30', '{"3": [["17:00", "22:00"]], "4": [["17:00", "22:00"]], "5": [["17:00", "22:00"]], "6": [["17:00", "22:00"]], "7": [["17:00", "22:00"]]}'::jsonb, '{"it": "50 coperti: meglio prenotare.", "de": "50 Plätze: am besten reservieren.", "nl": "50 plaatsen: reserveren aanbevolen.", "en": "50 seats: booking recommended.", "fr": "50 couverts : mieux vaut réserver."}'::jsonb, 'img/river_hero.jpg', '["img/river.jpg", "img/rv_g1.jpg", "img/rv_g2.jpg", "img/rv_g3.jpg"]'::jsonb, '{"it": "Zona River, lungo il Toce", "de": "Bereich River, am Fluss Toce", "nl": "Zone River, langs de Toce", "en": "River area, along the river Toce", "fr": "Zone River, le long de la Toce"}'::jsonb, 5, '{"menu": true, "wine": true, "booking": true}'::jsonb, '{"enabled": true, "days_ahead": 30, "max_people": 10, "min_notice_min": 60, "auto_confirm_max": 0, "closed_dates": [], "services": [{"id": "dinner", "days": [3, 4, 5, 6, 7], "slots": [{"t": "18:30", "g": "18:30", "cap": 50}, {"t": "19:00", "g": "18:30", "cap": 50}, {"t": "20:00", "g": "20:00", "cap": 50}, {"t": "20:30", "g": "20:00", "cap": 50}]}]}'::jsonb);
insert into public.venues (id, sort, name, color, fg, tagline, description, short, season_from, season_to, hours, hours_note, hero_photo, photos, place_note, walk_minutes, features, booking) values ('pool', 3, 'Mama''s Pool Bar', '#45877F', '#ECE7D1', '{"it": "un tuffo e uno spritz", "de": "ein Sprung ins Wasser und ein Spritz", "nl": "een duik en een spritz", "en": "a swim and a spritz", "fr": "un plongeon et un spritz"}'::jsonb, '{"it": "Drink, gelati e snack a bordo piscina, dalla mattina al tramonto.", "de": "Drinks, Eis und Snacks am Pool, vom Morgen bis zum Sonnenuntergang.", "nl": "Drankjes, ijs en snacks aan het zwembad, van de ochtend tot zonsondergang.", "en": "Drinks, ice cream and snacks by the pool, from morning to sunset.", "fr": "Boissons, glaces et snacks au bord de la piscine, du matin au coucher du soleil."}'::jsonb, '{"it": "Drink, gelati e snack a bordo piscina, tutto il giorno.", "de": "Drinks, Eis und Snacks am Pool, den ganzen Tag.", "nl": "Drankjes, ijs en snacks aan het zwembad, de hele dag.", "en": "Drinks, ice cream and snacks by the pool, all day.", "fr": "Boissons, glaces et snacks au bord de la piscine, toute la journée."}'::jsonb, '2027-05-01', '2027-09-30', '{"1": [["10:00", "19:00"]], "2": [["10:00", "19:00"]], "3": [["10:00", "19:00"]], "4": [["10:00", "19:00"]], "5": [["10:00", "19:00"]], "6": [["10:00", "19:00"]], "7": [["10:00", "19:00"]]}'::jsonb, '{}'::jsonb, 'img/pool_hero.jpg', '["img/pool.jpg", "img/pool_g1.jpg", "img/pool_g2.jpg"]'::jsonb, '{"it": "Zona Garden, accanto alla piscina", "de": "Bereich Garden, neben dem Schwimmbad", "nl": "Zone Garden, naast het zwembad", "en": "Garden area, next to the swimming pool", "fr": "Zone Garden, à côté de la piscine"}'::jsonb, 2, '{"menu": true}'::jsonb, '{"enabled": false}'::jsonb);
insert into public.venues (id, sort, name, color, fg, tagline, description, short, season_from, season_to, hours, hours_note, hero_photo, photos, place_note, walk_minutes, features, booking) values ('market', 4, 'Mama''s Market', '#B3C43E', '#000000', '{"it": "tutto quello che serve", "de": "alles, was man braucht", "nl": "alles wat je nodig hebt", "en": "everything you need", "fr": "tout ce qu’il faut"}'::jsonb, '{"it": "La spesa di ogni giorno a due passi dalla piazzola: fresco, prodotti locali e una bella scelta di vini.", "de": "Der tägliche Einkauf nur ein paar Schritte vom Stellplatz: frische Ware, lokale Produkte und eine schöne Weinauswahl.", "nl": "De dagelijkse boodschappen vlak bij je plek: vers, lokale producten en een mooie wijnkeuze.", "en": "Everyday shopping a few steps from your pitch: fresh food, local products and a fine choice of wines.", "fr": "Les courses du quotidien à deux pas de votre emplacement : produits frais, locaux et un beau choix de vins."}'::jsonb, '{"it": "La spesa di ogni giorno, prodotti locali e una bella scelta di vini.", "de": "Der tägliche Einkauf, lokale Produkte und eine schöne Weinauswahl.", "nl": "Dagelijkse boodschappen, lokale producten en een mooie wijnkeuze.", "en": "Everyday shopping, local products and a fine choice of wines.", "fr": "Les courses du quotidien, produits locaux et un beau choix de vins."}'::jsonb, '2027-03-18', '2027-10-15', '{"1": [["08:00", "13:00"], ["15:30", "20:00"]], "2": [["08:00", "13:00"], ["15:30", "20:00"]], "3": [["08:00", "13:00"], ["15:30", "20:00"]], "4": [["08:00", "13:00"], ["15:30", "20:00"]], "5": [["08:00", "13:00"], ["15:30", "20:00"]], "6": [["08:00", "13:00"], ["15:30", "20:00"]], "7": [["08:00", "13:00"], ["15:30", "20:00"]]}'::jsonb, '{"it": "Luglio e agosto: orario continuato 08:00 – 20:00", "de": "Juli und August: durchgehend 08:00 – 20:00", "nl": "Juli en augustus: doorlopend 08:00 – 20:00", "en": "July and August: open all day 08:00 – 20:00", "fr": "Juillet et août : non-stop 08:00 – 20:00"}'::jsonb, 'img/market_hero.jpg', '["img/market.jpg"]'::jsonb, '{"it": "Zona Camping, accanto al Mama’s Restaurant", "de": "Bereich Camping, neben dem Mama’s Restaurant", "nl": "Zone Camping, naast Mama’s Restaurant", "en": "Camping area, next to Mama’s Restaurant", "fr": "Zone Camping, à côté du Mama’s Restaurant"}'::jsonb, 1, '{"aisles": true}'::jsonb, '{"enabled": false}'::jsonb);
insert into public.menu_sections (venue, kind, name, note, sort) values ('rest', 'menu', '{"it": "Antipasti", "de": "Vorspeisen", "nl": "Voorgerechten", "en": "Starters", "fr": "Entrées"}'::jsonb, '{}'::jsonb, 1);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=1), '{"it": "Crudo e melone", "de": "Rohschinken und Melone", "nl": "Rauwe ham en meloen", "en": "Cured ham and melon", "fr": "Jambon cru et melon"}'::jsonb, '{"it": "Prosciutto crudo stagionato e melone dell’orto", "de": "Gereifter Rohschinken und Melone aus dem Garten", "nl": "Gerijpte rauwe ham met meloen uit de moestuin", "en": "Aged cured ham and garden melon", "fr": "Jambon cru affiné et melon du potager"}'::jsonb, 12, '{}', false, false, 0);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=1), '{"it": "Sarde fritte", "de": "Frittierte Sardinen", "nl": "Gefrituurde sardines", "en": "Fried sardines", "fr": "Sardines frites"}'::jsonb, '{"it": "Con limone e maionese fatta in casa", "de": "Mit Zitrone und hausgemachter Mayonnaise", "nl": "Met citroen en huisgemaakte mayonaise", "en": "With lemon and homemade mayonnaise", "fr": "Avec citron et mayonnaise maison"}'::jsonb, 10, '{4,1,3}', true, true, 1);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=1), '{"it": "Bruschetta", "de": "Bruschetta", "nl": "Bruschetta", "en": "Bruschetta", "fr": "Bruschetta"}'::jsonb, '{"it": "Pomodoro fresco, basilico e olio extravergine", "de": "Frische Tomaten, Basilikum und natives Olivenöl extra", "nl": "Verse tomaat, basilicum en extra vergine olijfolie", "en": "Fresh tomato, basil and extra virgin olive oil", "fr": "Tomate fraîche, basilic et huile d’olive vierge extra"}'::jsonb, 9, '{1}', false, true, 2);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=1), '{"it": "Pesce di lago", "de": "Fisch aus dem See", "nl": "Vis uit het meer", "en": "Lake fish", "fr": "Poisson du lac"}'::jsonb, '{"it": "Il pescato del Lago Maggiore, come lo fa la cucina oggi", "de": "Fisch aus dem Lago Maggiore, so wie ihn die Küche heute zubereitet", "nl": "Vis uit het Lago Maggiore, zoals de keuken hem vandaag bereidt", "en": "Fish from Lake Maggiore, the way the kitchen makes it today", "fr": "Le poisson du lac Majeur, préparé comme la cuisine l’entend aujourd’hui"}'::jsonb, 13, '{4}', true, false, 3);
insert into public.menu_sections (venue, kind, name, note, sort) values ('rest', 'menu', '{"it": "Primi", "de": "Erste Gänge", "nl": "Pasta & risotto", "en": "First courses", "fr": "Premiers plats"}'::jsonb, '{}'::jsonb, 2);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=2), '{"it": "Penne all’ortolana", "de": "Penne mit Gemüse", "nl": "Penne met groenten", "en": "Penne with vegetables", "fr": "Penne aux légumes"}'::jsonb, '{"it": "Verdure di stagione", "de": "Saisongemüse", "nl": "Seizoensgroenten", "en": "Seasonal vegetables", "fr": "Légumes de saison"}'::jsonb, 13, '{1,9}', false, true, 0);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=2), '{"it": "Risotto asparagi e gamberi", "de": "Risotto mit Spargel und Garnelen", "nl": "Risotto met asperges en garnalen", "en": "Asparagus and prawn risotto", "fr": "Risotto asperges et crevettes"}'::jsonb, '{"it": "Mantecato al burro", "de": "Mit Butter verfeinert", "nl": "Romig afgewerkt met boter", "en": "Finished with butter", "fr": "Lié au beurre"}'::jsonb, 16, '{2,7}', true, true, 1);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=2), '{"it": "Gnocchi cacio e pepe", "de": "Gnocchi cacio e pepe", "nl": "Gnocchi cacio e pepe", "en": "Gnocchi cacio e pepe", "fr": "Gnocchi cacio e pepe"}'::jsonb, '{"it": "Pecorino e pepe nero", "de": "Pecorino und schwarzer Pfeffer", "nl": "Pecorino en zwarte peper", "en": "Pecorino and black pepper", "fr": "Pecorino et poivre noir"}'::jsonb, 14, '{1,7,3}', true, true, 2);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=2), '{"it": "Spaghetti frutti di mare", "de": "Spaghetti mit Meeresfrüchten", "nl": "Spaghetti met zeevruchten", "en": "Seafood spaghetti", "fr": "Spaghetti aux fruits de mer"}'::jsonb, '{"it": "Cozze, vongole, gamberi", "de": "Miesmuscheln, Venusmuscheln, Garnelen", "nl": "Mosselen, venusschelpen, garnalen", "en": "Mussels, clams, prawns", "fr": "Moules, palourdes, crevettes"}'::jsonb, 18, '{1,2,14}', true, true, 3);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=2), '{"it": "Lasagne alla bolognese", "de": "Lasagne Bolognese", "nl": "Lasagne bolognese", "en": "Lasagne bolognese", "fr": "Lasagnes à la bolognaise"}'::jsonb, '{"it": "La ricetta della casa", "de": "Das Rezept des Hauses", "nl": "Het recept van het huis", "en": "Our house recipe", "fr": "La recette de la maison"}'::jsonb, 13, '{1,3,7,9}', true, true, 4);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=2), '{"it": "Spaghetti carbonara", "de": "Spaghetti carbonara", "nl": "Spaghetti carbonara", "en": "Spaghetti carbonara", "fr": "Spaghetti carbonara"}'::jsonb, '{"it": "Guanciale, uovo, pecorino", "de": "Guanciale, Ei, Pecorino", "nl": "Guanciale, ei, pecorino", "en": "Guanciale, egg, pecorino", "fr": "Guanciale, œuf, pecorino"}'::jsonb, 12, '{1,3,7}', false, true, 5);
insert into public.menu_sections (venue, kind, name, note, sort) values ('rest', 'menu', '{"it": "Pizze", "de": "Pizzen", "nl": "Pizza''s", "en": "Pizzas", "fr": "Pizzas"}'::jsonb, '{"it": "Pizza senza glutine disponibile · Ogni ingrediente extra € 1", "de": "Glutenfreie Pizza erhältlich · Jede Extra-Zutat € 1", "nl": "Glutenvrije pizza verkrijgbaar · Elk extra ingrediënt € 1", "en": "Gluten-free pizza available · Each extra topping € 1", "fr": "Pizza sans gluten disponible · Chaque ingrédient en plus 1 €"}'::jsonb, 3);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=3), '{"it": "Margherita", "de": "Margherita", "nl": "Margherita", "en": "Margherita", "fr": "Margherita"}'::jsonb, '{"it": "Pomodoro, mozzarella, basilico", "de": "Tomate, Mozzarella, Basilikum", "nl": "Tomaat, mozzarella, basilicum", "en": "Tomato, mozzarella, basil", "fr": "Tomate, mozzarella, basilic"}'::jsonb, 8, '{1,7}', false, true, 0);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=3), '{"it": "Diavola", "de": "Diavola", "nl": "Diavola", "en": "Diavola", "fr": "Diavola"}'::jsonb, '{"it": "Pomodoro, mozzarella, salame piccante", "de": "Tomate, Mozzarella, scharfe Salami", "nl": "Tomaat, mozzarella, pittige salami", "en": "Tomato, mozzarella, spicy salami", "fr": "Tomate, mozzarella, salami piquant"}'::jsonb, 10, '{1,7}', false, true, 1);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=3), '{"it": "Prosciutto e funghi", "de": "Prosciutto e funghi", "nl": "Prosciutto e funghi", "en": "Prosciutto e funghi", "fr": "Prosciutto e funghi"}'::jsonb, '{"it": "Pomodoro, mozzarella, cotto, funghi", "de": "Tomate, Mozzarella, Kochschinken, Pilze", "nl": "Tomaat, mozzarella, ham, champignons", "en": "Tomato, mozzarella, ham, mushrooms", "fr": "Tomate, mozzarella, jambon, champignons"}'::jsonb, 10, '{1,7}', false, true, 2);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=3), '{"it": "Bufalina", "de": "Bufalina", "nl": "Bufalina", "en": "Bufalina", "fr": "Bufalina"}'::jsonb, '{"it": "Pomodoro, bufala, pomodorini, basilico", "de": "Tomate, Büffelmozzarella, Kirschtomaten, Basilikum", "nl": "Tomaat, buffelmozzarella, kerstomaatjes, basilicum", "en": "Tomato, buffalo mozzarella, cherry tomatoes, basil", "fr": "Tomate, mozzarella di bufala, tomates cerises, basilic"}'::jsonb, 11, '{1,7}', false, true, 3);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=3), '{"it": "Ossolana", "de": "Ossolana", "nl": "Ossolana", "en": "Ossolana", "fr": "Ossolana"}'::jsonb, '{"it": "Specialità della casa con prodotti ossolani", "de": "Spezialität des Hauses mit Produkten aus dem Ossolatal", "nl": "Specialiteit van het huis met producten uit de Ossola", "en": "House speciality with products from the Ossola valley", "fr": "Spécialité de la maison aux produits de l’Ossola"}'::jsonb, 13, '{1,7}', false, true, 4);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=3), '{"it": "Salsiccia e friarielli", "de": "Salsiccia e friarielli", "nl": "Salsiccia e friarielli", "en": "Salsiccia e friarielli", "fr": "Salsiccia e friarielli"}'::jsonb, '{"it": "Mozzarella, salsiccia, friarielli", "de": "Mozzarella, Salsiccia, Friarielli (Stängelkohl)", "nl": "Mozzarella, worst, friarielli (raapstelen)", "en": "Mozzarella, sausage, friarielli greens", "fr": "Mozzarella, saucisse, friarielli"}'::jsonb, 13, '{1,7}', false, true, 5);
insert into public.menu_sections (venue, kind, name, note, sort) values ('rest', 'menu', '{"it": "Secondi", "de": "Hauptgerichte", "nl": "Hoofdgerechten", "en": "Main courses", "fr": "Plats"}'::jsonb, '{}'::jsonb, 4);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=4), '{"it": "Tagliata", "de": "Tagliata (Rindersteak in Scheiben)", "nl": "Tagliata (gesneden biefstuk)", "en": "Tagliata (sliced steak)", "fr": "Tagliata (bœuf tranché)"}'::jsonb, '{"it": "Di manzo, rucola e grana", "de": "Vom Rind, mit Rucola und Grana", "nl": "Van rund, met rucola en grana", "en": "Beef with rocket and grana cheese", "fr": "De bœuf, roquette et grana"}'::jsonb, 20, '{7}', false, true, 0);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=4), '{"it": "Branzino", "de": "Wolfsbarsch", "nl": "Zeebaars", "en": "Sea bass", "fr": "Bar"}'::jsonb, '{"it": "Alla griglia con verdure", "de": "Vom Grill mit Gemüse", "nl": "Gegrild met groenten", "en": "Grilled, with vegetables", "fr": "Grillé, avec légumes"}'::jsonb, 18, '{4}', false, true, 1);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=4), '{"it": "Cheeseburger di manzo", "de": "Rindfleisch-Cheeseburger", "nl": "Runder-cheeseburger", "en": "Beef cheeseburger", "fr": "Cheeseburger de bœuf"}'::jsonb, '{"it": "Con patatine", "de": "Mit Pommes frites", "nl": "Met friet", "en": "With fries", "fr": "Avec frites"}'::jsonb, 16, '{1,7,11,10}', true, true, 2);
insert into public.menu_sections (venue, kind, name, note, sort) values ('rest', 'menu', '{"it": "Dolci", "de": "Desserts", "nl": "Desserts", "en": "Desserts", "fr": "Desserts"}'::jsonb, '{}'::jsonb, 5);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=5), '{"it": "Tiramisù", "de": "Tiramisù", "nl": "Tiramisù", "en": "Tiramisù", "fr": "Tiramisù"}'::jsonb, '{"it": "Fatto in casa", "de": "Hausgemacht", "nl": "Huisgemaakt", "en": "Homemade", "fr": "Fait maison"}'::jsonb, 5, '{1,3,7}', false, true, 0);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=5), '{"it": "Panna cotta", "de": "Panna cotta", "nl": "Panna cotta", "en": "Panna cotta", "fr": "Panna cotta"}'::jsonb, '{"it": "Cioccolato, caramello o fragola", "de": "Schokolade, Karamell oder Erdbeere", "nl": "Chocolade, karamel of aardbei", "en": "Chocolate, caramel or strawberry", "fr": "Chocolat, caramel ou fraise"}'::jsonb, 5, '{7}', false, true, 1);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='rest' and kind='menu' and sort=5), '{"it": "Sgroppino", "de": "Sgroppino", "nl": "Sgroppino", "en": "Sgroppino", "fr": "Sgroppino"}'::jsonb, '{"it": "Sorbetto al limone, vodka, prosecco", "de": "Zitronensorbet, Wodka, Prosecco", "nl": "Citroensorbet, wodka, prosecco", "en": "Lemon sorbet, vodka, prosecco", "fr": "Sorbet citron, vodka, prosecco"}'::jsonb, 7, '{7,12}', false, false, 2);
insert into public.menu_sections (venue, kind, name, note, sort) values ('river', 'menu', '{"it": "Antipasti", "de": "Vorspeisen", "nl": "Voorgerechten", "en": "Starters", "fr": "Entrées"}'::jsonb, '{}'::jsonb, 6);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='river' and kind='menu' and sort=6), '{"it": "Carpaccio di lago", "de": "Seefisch-Carpaccio", "nl": "Carpaccio van meervis", "en": "Lake fish carpaccio", "fr": "Carpaccio de poisson du lac"}'::jsonb, '{"it": "Coregone marinato, agrumi e finocchietto", "de": "Marinierte Renke, Zitrusfrüchte und wilder Fenchel", "nl": "Gemarineerde marene, citrus en venkel", "en": "Marinated whitefish, citrus and wild fennel", "fr": "Corégone mariné, agrumes et fenouil sauvage"}'::jsonb, 16, '{4}', false, false, 0);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='river' and kind='menu' and sort=6), '{"it": "Vitello tonnato", "de": "Vitello tonnato", "nl": "Vitello tonnato", "en": "Vitello tonnato", "fr": "Vitello tonnato"}'::jsonb, '{"it": "La ricetta piemontese, servita tiepida", "de": "Nach piemontesischem Rezept, lauwarm serviert", "nl": "Het Piëmontese recept, lauw geserveerd", "en": "The Piedmont recipe, served lukewarm", "fr": "La recette piémontaise, servie tiède"}'::jsonb, 15, '{3,4,10}', false, false, 1);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='river' and kind='menu' and sort=6), '{"it": "Selezione di formaggi ossolani", "de": "Auswahl an Käse aus dem Ossolatal", "nl": "Selectie kazen uit de Ossola", "en": "Selection of Ossola cheeses", "fr": "Sélection de fromages de l’Ossola"}'::jsonb, '{"it": "Con mostarde e pane della casa", "de": "Mit Mostarda und hausgemachtem Brot", "nl": "Met mostarda en huisgebakken brood", "en": "With mostarda and house bread", "fr": "Avec mostarda et pain maison"}'::jsonb, 14, '{1,7,12}', false, false, 2);
insert into public.menu_sections (venue, kind, name, note, sort) values ('river', 'menu', '{"it": "Primi", "de": "Erste Gänge", "nl": "Pasta & risotto", "en": "First courses", "fr": "Premiers plats"}'::jsonb, '{}'::jsonb, 7);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='river' and kind='menu' and sort=7), '{"it": "Plin al Bettelmatt", "de": "Plin al Bettelmatt", "nl": "Plin al Bettelmatt", "en": "Plin al Bettelmatt", "fr": "Plin al Bettelmatt"}'::jsonb, '{"it": "Ravioli piemontesi, burro di montagna", "de": "Piemontesische Ravioli, Bergbutter", "nl": "Piëmontese ravioli, bergboter", "en": "Piedmont ravioli, mountain butter", "fr": "Raviolis piémontais, beurre de montagne"}'::jsonb, 17, '{1,3,7}', false, false, 0);
insert into public.menu_sections (venue, kind, name, note, sort) values ('river', 'menu', '{"it": "Secondi", "de": "Hauptgerichte", "nl": "Hoofdgerechten", "en": "Main courses", "fr": "Plats"}'::jsonb, '{}'::jsonb, 8);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='river' and kind='menu' and sort=8), '{"it": "Filetto di persico", "de": "Barschfilet", "nl": "Baarsfilet", "en": "Perch fillet", "fr": "Filet de perche"}'::jsonb, '{"it": "Burro e salvia, verdure dell’orto", "de": "Butter und Salbei, Gemüse aus dem Garten", "nl": "Boter en salie, groenten uit de moestuin", "en": "Butter and sage, garden vegetables", "fr": "Beurre et sauge, légumes du potager"}'::jsonb, 19, '{4,7}', false, false, 0);
insert into public.menu_sections (venue, kind, name, note, sort) values ('river', 'menu', '{"it": "Dolci", "de": "Desserts", "nl": "Desserts", "en": "Desserts", "fr": "Desserts"}'::jsonb, '{}'::jsonb, 9);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='river' and kind='menu' and sort=9), '{"it": "Tiramisù", "de": "Tiramisù", "nl": "Tiramisù", "en": "Tiramisù", "fr": "Tiramisù"}'::jsonb, '{"it": "Fatto in casa", "de": "Hausgemacht", "nl": "Huisgemaakt", "en": "Homemade", "fr": "Fait maison"}'::jsonb, 6, '{1,3,7}', false, false, 0);
insert into public.menu_sections (venue, kind, name, note, sort) values ('pool', 'menu', '{"it": "Aperitivi", "de": "Aperitifs", "nl": "Aperitieven", "en": "Aperitifs", "fr": "Apéritifs"}'::jsonb, '{}'::jsonb, 10);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='pool' and kind='menu' and sort=10), '{"it": "Aperol spritz", "de": "Aperol spritz", "nl": "Aperol spritz", "en": "Aperol spritz", "fr": "Aperol spritz"}'::jsonb, '{"it": "Aperol, prosecco, soda", "de": "Aperol, Prosecco, Soda", "nl": "Aperol, prosecco, soda", "en": "Aperol, prosecco, soda", "fr": "Aperol, prosecco, soda"}'::jsonb, 6.5, '{12}', false, false, 0);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='pool' and kind='menu' and sort=10), '{"it": "Hugo spritz", "de": "Hugo spritz", "nl": "Hugo spritz", "en": "Hugo spritz", "fr": "Hugo spritz"}'::jsonb, '{"it": "Sambuco, menta, prosecco", "de": "Holunder, Minze, Prosecco", "nl": "Vlierbloesem, munt, prosecco", "en": "Elderflower, mint, prosecco", "fr": "Sureau, menthe, prosecco"}'::jsonb, 6.5, '{12}', false, false, 1);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='pool' and kind='menu' and sort=10), '{"it": "Limoncino spritz", "de": "Limoncino spritz", "nl": "Limoncino spritz", "en": "Limoncino spritz", "fr": "Limoncino spritz"}'::jsonb, '{"it": "Il limoncino della casa con prosecco", "de": "Hausgemachter Limoncino mit Prosecco", "nl": "Huisgemaakte limoncino met prosecco", "en": "House limoncino with prosecco", "fr": "Limoncino maison et prosecco"}'::jsonb, 6.5, '{12}', false, false, 2);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='pool' and kind='menu' and sort=10), '{"it": "Virgin spritz", "de": "Virgin spritz", "nl": "Virgin spritz", "en": "Virgin spritz", "fr": "Virgin spritz"}'::jsonb, '{"it": "Analcolico, per tutti", "de": "Alkoholfrei, für alle", "nl": "Alcoholvrij, voor iedereen", "en": "Alcohol-free, for everyone", "fr": "Sans alcool, pour tous"}'::jsonb, 6.5, '{}', false, false, 3);
insert into public.menu_sections (venue, kind, name, note, sort) values ('pool', 'menu', '{"it": "Gelati", "de": "Eis", "nl": "IJs", "en": "Ice cream", "fr": "Glaces"}'::jsonb, '{}'::jsonb, 11);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='pool' and kind='menu' and sort=11), '{"it": "Coppa gelato 3 gusti", "de": "Eisbecher, 3 Sorten", "nl": "IJscoupe, 3 smaken", "en": "Ice cream, 3 scoops", "fr": "Coupe de glace, 3 parfums"}'::jsonb, '{"it": "Cioccolato, crema, pistacchio e altri", "de": "Schokolade, Vanille, Pistazie und mehr", "nl": "Chocolade, room, pistache en meer", "en": "Chocolate, custard, pistachio and more", "fr": "Chocolat, crème, pistache et autres"}'::jsonb, 6, '{7,8}', false, false, 0);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='pool' and kind='menu' and sort=11), '{"it": "Coppa Conca d’Oro", "de": "Coppa Conca d’Oro", "nl": "Coppa Conca d’Oro", "en": "Coppa Conca d’Oro", "fr": "Coppa Conca d’Oro"}'::jsonb, '{"it": "La coppa della casa", "de": "Der Eisbecher des Hauses", "nl": "De ijscoupe van het huis", "en": "Our house sundae", "fr": "La coupe de la maison"}'::jsonb, 8, '{7,8}', false, false, 1);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='pool' and kind='menu' and sort=11), '{"it": "Affogato al caffè", "de": "Affogato (Eis mit Espresso)", "nl": "Affogato (ijs met espresso)", "en": "Affogato (ice cream with espresso)", "fr": "Affogato (glace et expresso)"}'::jsonb, '{"it": "Gelato alla crema ed espresso", "de": "Vanilleeis mit Espresso", "nl": "Roomijs met espresso", "en": "Custard ice cream and espresso", "fr": "Glace à la crème et expresso"}'::jsonb, 8, '{3,7}', false, false, 2);
insert into public.menu_sections (venue, kind, name, note, sort) values ('pool', 'menu', '{"it": "Snack", "de": "Snacks", "nl": "Snacks", "en": "Snacks", "fr": "Snacks"}'::jsonb, '{}'::jsonb, 12);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='pool' and kind='menu' and sort=12), '{"it": "Toast prosciutto e formaggio", "de": "Toast mit Schinken und Käse", "nl": "Tosti ham-kaas", "en": "Ham and cheese toastie", "fr": "Croque jambon-fromage"}'::jsonb, '{"it": "Caldo, con patatine", "de": "Warm, mit Pommes frites", "nl": "Warm, met friet", "en": "Hot, with fries", "fr": "Chaud, avec frites"}'::jsonb, 6, '{1,7}', false, false, 0);
insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ((select id from public.menu_sections where venue='pool' and kind='menu' and sort=12), '{"it": "Patatine fritte", "de": "Pommes frites", "nl": "Friet", "en": "Fries", "fr": "Frites"}'::jsonb, '{"it": "Porzione", "de": "Portion", "nl": "Portie", "en": "Portion", "fr": "Portion"}'::jsonb, 5, '{}', false, false, 1);
insert into public.menu_sections (venue, kind, name, note, sort) values ('rest', 'wine', '{"it": "Bollicine", "de": "Schaumweine", "nl": "Mousserende wijnen", "en": "Sparkling", "fr": "Bulles"}'::jsonb, '{}'::jsonb, 13);
insert into public.menu_items (section_id, name, description, price, price_glass, allergens, sort) values ((select id from public.menu_sections where venue='rest' and kind='wine' and sort=13), '{"it": "Franciacorta Brut", "de": "Franciacorta Brut", "nl": "Franciacorta Brut", "en": "Franciacorta Brut", "fr": "Franciacorta Brut"}'::jsonb, '{"it": "Lombardia · Chardonnay, Pinot nero", "de": "Lombardia · Chardonnay, Pinot nero", "nl": "Lombardia · Chardonnay, Pinot nero", "en": "Lombardia · Chardonnay, Pinot nero", "fr": "Lombardia · Chardonnay, Pinot nero"}'::jsonb, 38, null, '{12}', 0);
insert into public.menu_items (section_id, name, description, price, price_glass, allergens, sort) values ((select id from public.menu_sections where venue='rest' and kind='wine' and sort=13), '{"it": "Prosecco Superiore DOCG", "de": "Prosecco Superiore DOCG", "nl": "Prosecco Superiore DOCG", "en": "Prosecco Superiore DOCG", "fr": "Prosecco Superiore DOCG"}'::jsonb, '{"it": "Veneto · Glera", "de": "Veneto · Glera", "nl": "Veneto · Glera", "en": "Veneto · Glera", "fr": "Veneto · Glera"}'::jsonb, 26, 6, '{12}', 1);
insert into public.menu_sections (venue, kind, name, note, sort) values ('rest', 'wine', '{"it": "Bianchi", "de": "Weißweine", "nl": "Witte wijnen", "en": "White wines", "fr": "Vins blancs"}'::jsonb, '{}'::jsonb, 14);
insert into public.menu_items (section_id, name, description, price, price_glass, allergens, sort) values ((select id from public.menu_sections where venue='rest' and kind='wine' and sort=14), '{"it": "Erbaluce di Caluso", "de": "Erbaluce di Caluso", "nl": "Erbaluce di Caluso", "en": "Erbaluce di Caluso", "fr": "Erbaluce di Caluso"}'::jsonb, '{"it": "Piemonte · Erbaluce", "de": "Piemonte · Erbaluce", "nl": "Piemonte · Erbaluce", "en": "Piemonte · Erbaluce", "fr": "Piemonte · Erbaluce"}'::jsonb, 24, 5, '{12}', 0);
insert into public.menu_items (section_id, name, description, price, price_glass, allergens, sort) values ((select id from public.menu_sections where venue='rest' and kind='wine' and sort=14), '{"it": "Roero Arneis", "de": "Roero Arneis", "nl": "Roero Arneis", "en": "Roero Arneis", "fr": "Roero Arneis"}'::jsonb, '{"it": "Piemonte · Arneis", "de": "Piemonte · Arneis", "nl": "Piemonte · Arneis", "en": "Piemonte · Arneis", "fr": "Piemonte · Arneis"}'::jsonb, 25, 5, '{12}', 1);
insert into public.menu_items (section_id, name, description, price, price_glass, allergens, sort) values ((select id from public.menu_sections where venue='rest' and kind='wine' and sort=14), '{"it": "Gewürztraminer", "de": "Gewürztraminer", "nl": "Gewürztraminer", "en": "Gewürztraminer", "fr": "Gewürztraminer"}'::jsonb, '{"it": "Alto Adige", "de": "Alto Adige", "nl": "Alto Adige", "en": "Alto Adige", "fr": "Alto Adige"}'::jsonb, 30, null, '{12}', 2);
insert into public.menu_sections (venue, kind, name, note, sort) values ('rest', 'wine', '{"it": "Rossi", "de": "Rotweine", "nl": "Rode wijnen", "en": "Red wines", "fr": "Vins rouges"}'::jsonb, '{}'::jsonb, 15);
insert into public.menu_items (section_id, name, description, price, price_glass, allergens, sort) values ((select id from public.menu_sections where venue='rest' and kind='wine' and sort=15), '{"it": "Prünent", "de": "Prünent", "nl": "Prünent", "en": "Prünent", "fr": "Prünent"}'::jsonb, '{"it": "Ossola · Nebbiolo", "de": "Ossola · Nebbiolo", "nl": "Ossola · Nebbiolo", "en": "Ossola · Nebbiolo", "fr": "Ossola · Nebbiolo"}'::jsonb, 36, null, '{12}', 0);
insert into public.menu_items (section_id, name, description, price, price_glass, allergens, sort) values ((select id from public.menu_sections where venue='rest' and kind='wine' and sort=15), '{"it": "Barbera d’Asti", "de": "Barbera d’Asti", "nl": "Barbera d’Asti", "en": "Barbera d’Asti", "fr": "Barbera d’Asti"}'::jsonb, '{"it": "Piemonte · Barbera", "de": "Piemonte · Barbera", "nl": "Piemonte · Barbera", "en": "Piemonte · Barbera", "fr": "Piemonte · Barbera"}'::jsonb, 24, 5, '{12}', 1);
insert into public.menu_items (section_id, name, description, price, price_glass, allergens, sort) values ((select id from public.menu_sections where venue='rest' and kind='wine' and sort=15), '{"it": "Nebbiolo Langhe", "de": "Nebbiolo Langhe", "nl": "Nebbiolo Langhe", "en": "Nebbiolo Langhe", "fr": "Nebbiolo Langhe"}'::jsonb, '{"it": "Piemonte · Nebbiolo", "de": "Piemonte · Nebbiolo", "nl": "Piemonte · Nebbiolo", "en": "Piemonte · Nebbiolo", "fr": "Piemonte · Nebbiolo"}'::jsonb, 32, 6, '{12}', 2);
insert into public.menu_sections (venue, kind, name, note, sort) values ('river', 'wine', '{"it": "Bollicine", "de": "Schaumweine", "nl": "Mousserende wijnen", "en": "Sparkling", "fr": "Bulles"}'::jsonb, '{}'::jsonb, 16);
insert into public.menu_items (section_id, name, description, price, price_glass, allergens, sort) values ((select id from public.menu_sections where venue='river' and kind='wine' and sort=16), '{"it": "Alta Langa Brut", "de": "Alta Langa Brut", "nl": "Alta Langa Brut", "en": "Alta Langa Brut", "fr": "Alta Langa Brut"}'::jsonb, '{"it": "Piemonte · Pinot nero", "de": "Piemonte · Pinot nero", "nl": "Piemonte · Pinot nero", "en": "Piemonte · Pinot nero", "fr": "Piemonte · Pinot nero"}'::jsonb, 42, null, '{12}', 0);
insert into public.menu_sections (venue, kind, name, note, sort) values ('river', 'wine', '{"it": "Bianchi", "de": "Weißweine", "nl": "Witte wijnen", "en": "White wines", "fr": "Vins blancs"}'::jsonb, '{}'::jsonb, 17);
insert into public.menu_items (section_id, name, description, price, price_glass, allergens, sort) values ((select id from public.menu_sections where venue='river' and kind='wine' and sort=17), '{"it": "Erbaluce di Caluso", "de": "Erbaluce di Caluso", "nl": "Erbaluce di Caluso", "en": "Erbaluce di Caluso", "fr": "Erbaluce di Caluso"}'::jsonb, '{"it": "Piemonte · Erbaluce", "de": "Piemonte · Erbaluce", "nl": "Piemonte · Erbaluce", "en": "Piemonte · Erbaluce", "fr": "Piemonte · Erbaluce"}'::jsonb, 24, 5, '{12}', 0);
insert into public.menu_sections (venue, kind, name, note, sort) values ('river', 'wine', '{"it": "Rossi", "de": "Rotweine", "nl": "Rode wijnen", "en": "Red wines", "fr": "Vins rouges"}'::jsonb, '{}'::jsonb, 18);
insert into public.menu_items (section_id, name, description, price, price_glass, allergens, sort) values ((select id from public.menu_sections where venue='river' and kind='wine' and sort=18), '{"it": "Prünent", "de": "Prünent", "nl": "Prünent", "en": "Prünent", "fr": "Prünent"}'::jsonb, '{"it": "Ossola · Nebbiolo", "de": "Ossola · Nebbiolo", "nl": "Ossola · Nebbiolo", "en": "Ossola · Nebbiolo", "fr": "Ossola · Nebbiolo"}'::jsonb, 36, null, '{12}', 0);
insert into public.menu_items (section_id, name, description, price, price_glass, allergens, sort) values ((select id from public.menu_sections where venue='river' and kind='wine' and sort=18), '{"it": "Nebbiolo Langhe", "de": "Nebbiolo Langhe", "nl": "Nebbiolo Langhe", "en": "Nebbiolo Langhe", "fr": "Nebbiolo Langhe"}'::jsonb, '{"it": "Piemonte · Nebbiolo", "de": "Piemonte · Nebbiolo", "nl": "Piemonte · Nebbiolo", "en": "Piemonte · Nebbiolo", "fr": "Piemonte · Nebbiolo"}'::jsonb, 32, 6, '{12}', 1);
insert into public.menu_sections (venue, kind, name, note, sort) values ('market', 'aisle', '{"it": "Corsie", "de": "Gänge", "nl": "Gangpaden", "en": "Aisles", "fr": "Rayons"}'::jsonb, '{}'::jsonb, 19);
insert into public.menu_items (section_id, name, description, sort) values ((select id from public.menu_sections where venue='market' and kind='aisle' and sort=19), '{"it": "Pane e colazione", "de": "Brot und Frühstück", "nl": "Brood en ontbijt", "en": "Bread and breakfast", "fr": "Pain et petit-déjeuner"}'::jsonb, '{"it": "Pane fresco ogni mattina, brioche, latte", "de": "Jeden Morgen frisches Brot, Croissants, Milch", "nl": "Elke ochtend vers brood, croissants, melk", "en": "Fresh bread every morning, croissants, milk", "fr": "Pain frais chaque matin, viennoiseries, lait"}'::jsonb, 0);
insert into public.menu_items (section_id, name, description, sort) values ((select id from public.menu_sections where venue='market' and kind='aisle' and sort=19), '{"it": "Frutta e verdura", "de": "Obst und Gemüse", "nl": "Groente en fruit", "en": "Fruit and vegetables", "fr": "Fruits et légumes"}'::jsonb, '{"it": "Fresca, anche dell’Ossola", "de": "Frisch, auch aus dem Ossolatal", "nl": "Vers, ook uit de Ossola", "en": "Fresh, some from the Ossola valley", "fr": "Frais, aussi de l’Ossola"}'::jsonb, 1);
insert into public.menu_items (section_id, name, description, sort) values ((select id from public.menu_sections where venue='market' and kind='aisle' and sort=19), '{"it": "Salumi e formaggi", "de": "Wurst und Käse", "nl": "Vleeswaren en kaas", "en": "Cold cuts and cheese", "fr": "Charcuterie et fromages"}'::jsonb, '{"it": "Al banco, tagliati al momento", "de": "An der Theke, frisch aufgeschnitten", "nl": "Aan de toonbank, vers gesneden", "en": "At the counter, freshly sliced", "fr": "Au comptoir, tranchés à la demande"}'::jsonb, 2);
insert into public.menu_items (section_id, name, description, sort) values ((select id from public.menu_sections where venue='market' and kind='aisle' and sort=19), '{"it": "Vini e birre", "de": "Wein und Bier", "nl": "Wijn en bier", "en": "Wine and beer", "fr": "Vins et bières"}'::jsonb, '{"it": "Etichette locali e bollicine", "de": "Lokale Weine und Schaumweine", "nl": "Lokale wijnen en bubbels", "en": "Local labels and sparkling wines", "fr": "Vins locaux et bulles"}'::jsonb, 3);
insert into public.menu_items (section_id, name, description, sort) values ((select id from public.menu_sections where venue='market' and kind='aisle' and sort=19), '{"it": "Dispensa", "de": "Vorratsregal", "nl": "Voorraadkast", "en": "Pantry", "fr": "Épicerie"}'::jsonb, '{"it": "Pasta, conserve, snack", "de": "Nudeln, Konserven, Snacks", "nl": "Pasta, conserven, snacks", "en": "Pasta, preserves, snacks", "fr": "Pâtes, conserves, snacks"}'::jsonb, 4);
insert into public.menu_items (section_id, name, description, sort) values ((select id from public.menu_sections where venue='market' and kind='aisle' and sort=19), '{"it": "Campeggio e casa", "de": "Camping und Haushalt", "nl": "Kamperen en huishouden", "en": "Camping and household", "fr": "Camping et maison"}'::jsonb, '{"it": "Gas, ghiaccio, detersivi, creme solari", "de": "Gas, Eis, Reinigungsmittel, Sonnencreme", "nl": "Gas, ijs, schoonmaakmiddelen, zonnebrand", "en": "Gas, ice, detergents, sun cream", "fr": "Gaz, glace, détergents, crèmes solaires"}'::jsonb, 5);
insert into public.specials (venue, name, price_text, sort) values ('rest', '{"it": "Risotto al Bettelmatt e mirtilli", "de": "Risotto mit Bettelmatt-Käse und Heidelbeeren", "nl": "Risotto met Bettelmatt-kaas en bosbessen", "en": "Bettelmatt cheese and blueberry risotto", "fr": "Risotto au Bettelmatt et myrtilles"}'::jsonb, '16', 0);
insert into public.specials (venue, name, price_text, sort) values ('rest', '{"it": "Filetto di persico in burro e salvia", "de": "Barschfilet in Salbeibutter", "nl": "Baarsfilet in salieboter", "en": "Perch fillet in butter and sage", "fr": "Filet de perche au beurre et à la sauge"}'::jsonb, '19', 1);
insert into public.specials (venue, name, price_text, sort) values ('rest', '{"it": "Pizza Ossolana con violino di capra", "de": "Pizza Ossolana mit Ziegenschinken", "nl": "Pizza Ossolana met geitenham", "en": "Pizza Ossolana with cured goat ham", "fr": "Pizza Ossolana au jambon de chèvre"}'::jsonb, '14', 2);
insert into public.specials (venue, name, price_text, sort) values ('river', '{"it": "Tartare di trota del Toce, mela verde", "de": "Forellentatar aus dem Toce, grüner Apfel", "nl": "Tartaar van forel uit de Toce, groene appel", "en": "Toce trout tartare, green apple", "fr": "Tartare de truite du Toce, pomme verte"}'::jsonb, '18', 3);
insert into public.specials (venue, name, price_text, sort) values ('river', '{"it": "Plin al Bettelmatt e burro di montagna", "de": "Plin mit Bettelmatt-Käse und Bergbutter", "nl": "Plin met Bettelmatt-kaas en bergboter", "en": "Plin pasta with Bettelmatt cheese and mountain butter", "fr": "Plin au Bettelmatt et beurre de montagne"}'::jsonb, '17', 4);
insert into public.events (venue, day, time, title, note, bookable) values ('river', '2027-06-18', '19:00', '{"it": "Degustazione vini del Piemonte", "de": "Weinprobe: Weine aus dem Piemont", "nl": "Wijnproeverij: wijnen uit Piëmont", "en": "Piedmont wine tasting", "fr": "Dégustation de vins du Piémont"}'::jsonb, '{"it": "Su prenotazione · € 35 a persona", "de": "Mit Reservierung · € 35 pro Person", "nl": "Op reservering · € 35 per persoon", "en": "Booking required · € 35 per person", "fr": "Sur réservation · 35 € par personne"}'::jsonb, true);
insert into public.events (venue, day, time, title, note, bookable) values ('rest', '2027-06-19', '21:00', '{"it": "Musica live in terrazza", "de": "Live-Musik auf der Terrasse", "nl": "Livemuziek op het terras", "en": "Live music on the terrace", "fr": "Musique live en terrasse"}'::jsonb, '{"it": "Ingresso libero", "de": "Eintritt frei", "nl": "Vrij entree", "en": "Free entry", "fr": "Entrée libre"}'::jsonb, false);
insert into public.events (venue, day, time, title, note, bookable) values ('pool', '2027-06-20', '17:30', '{"it": "Aperitivo al tramonto", "de": "Aperitivo bei Sonnenuntergang", "nl": "Aperitivo bij zonsondergang", "en": "Sunset aperitivo", "fr": "Apéritif au coucher du soleil"}'::jsonb, '{"it": "Spritz & stuzzichini", "de": "Spritz & Häppchen", "nl": "Spritz & hapjes", "en": "Spritz & nibbles", "fr": "Spritz & amuse-bouches"}'::jsonb, false);
insert into public.events (venue, day, time, title, note, bookable) values ('rest', '2027-06-23', '19:00', '{"it": "Serata pizza e birra artigianale", "de": "Pizza- und Craft-Beer-Abend", "nl": "Avond met pizza en speciaalbier", "en": "Pizza and craft beer night", "fr": "Soirée pizza et bière artisanale"}'::jsonb, '{"it": "Birre del territorio", "de": "Biere aus der Region", "nl": "Bieren uit de streek", "en": "Local beers", "fr": "Bières du terroir"}'::jsonb, true);
insert into public.events (venue, day, time, title, note, bookable) values ('river', '2027-06-26', '19:30', '{"it": "Cena con il produttore", "de": "Abendessen mit dem Winzer", "nl": "Diner met de wijnmaker", "en": "Dinner with the winemaker", "fr": "Dîner avec le vigneron"}'::jsonb, '{"it": "Menu degustazione abbinato", "de": "Degustationsmenü mit Weinbegleitung", "nl": "Proeverijmenu met bijpassende wijnen", "en": "Tasting menu with wine pairing", "fr": "Menu dégustation avec accords"}'::jsonb, true);
update public.settings set takeaway_note = '{"it": "Niente consegna: ritiri e paghi alla cassa del Mama’s Restaurant.", "de": "Keine Lieferung: Abholung und Bezahlung an der Kasse des Mama’s Restaurant.", "nl": "Geen bezorging: ophalen en betalen aan de kassa van Mama’s Restaurant.", "en": "No delivery: pick up and pay at the Mama’s Restaurant till.", "fr": "Pas de livraison : retrait et paiement à la caisse du Mama’s Restaurant."}'::jsonb, privacy = '{"owner": "[Ragione sociale della società]", "address": "[Indirizzo sede legale]", "vat": "[P. IVA]", "email": "info@mamasrestaurant.eu"}'::jsonb where id = 1;
commit;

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

-- Menu bar del Mama's Restaurant (sezioni kind='bar', non ordinabili da asporto). Idempotente.

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Caffetteria", "de": "Kaffeebar", "nl": "Koffie", "en": "Coffee", "fr": "Cafés"}'::jsonb, '{}'::jsonb, 0, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Caffetteria')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Caffè espresso", "de": "Espresso", "nl": "Espresso", "en": "Espresso", "fr": "Café expresso"}'::jsonb, '{}'::jsonb, 1.20, null, array[]::smallint[], false, 0),
  ('{"it": "Caffè decaffeinato", "de": "Entkoffeinierter Espresso", "nl": "Cafeïnevrije koffie", "en": "Decaffeinated coffee", "fr": "Café décaféiné"}'::jsonb, '{}'::jsonb, 1.70, null, array[]::smallint[], false, 1),
  ('{"it": "Caffè corretto", "de": "Espresso mit Schuss", "nl": "Koffie met likeur", "en": "Liqueur coffee", "fr": "Café arrosé"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 2),
  ('{"it": "Caffè americano", "de": "Filterkaffee", "nl": "Caffè americano", "en": "Americano", "fr": "Café américain"}'::jsonb, '{}'::jsonb, 1.50, null, array[]::smallint[], false, 3),
  ('{"it": "Caffè d''orzo", "de": "Gerstenkaffee", "nl": "Gerstekoffie", "en": "Barley coffee", "fr": "Café d''orge"}'::jsonb, '{}'::jsonb, 1.70, null, array[]::smallint[], false, 4),
  ('{"it": "Cappuccino", "de": "Cappuccino", "nl": "Cappuccino", "en": "Cappuccino", "fr": "Cappuccino"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 5),
  ('{"it": "Maxi cappuccino", "de": "Maxi-Cappuccino", "nl": "Maxi cappuccino", "en": "Maxi cappuccino", "fr": "Maxi cappuccino"}'::jsonb, '{"it": "Doppio cappuccino", "de": "Doppelter Cappuccino", "nl": "Dubbele cappuccino", "en": "Double cappuccino", "fr": "Double cappuccino"}'::jsonb, 5.00, null, array[]::smallint[], false, 6),
  ('{"it": "Cappuccino decaffeinato", "de": "Cappuccino koffeinfrei", "nl": "Cappuccino zonder cafeïne", "en": "Decaf cappuccino", "fr": "Cappuccino décaféiné"}'::jsonb, '{}'::jsonb, 2.50, null, array[]::smallint[], false, 7),
  ('{"it": "Caffè marocchino", "de": "Marokkanischer Kaffee", "nl": "Marokkaanse koffie", "en": "Moroccan coffee", "fr": "Café marocain"}'::jsonb, '{}'::jsonb, 2.70, null, array[]::smallint[], false, 8),
  ('{"it": "Caffè con gelato", "de": "Kaffee mit Eis", "nl": "Koffie met ijs", "en": "Coffee with ice cream", "fr": "Café avec de la glace"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 9),
  ('{"it": "Caffè shakerato", "de": "Geschüttelter Eiskaffee", "nl": "Geschudde koffie", "en": "Iced espresso", "fr": "Café frappé"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 10),
  ('{"it": "Latte macchiato", "de": "Latte macchiato", "nl": "Latte macchiato", "en": "Latte macchiato", "fr": "Latte macchiato"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 11),
  ('{"it": "Cioccolata", "de": "Schokolade", "nl": "Warme chocolademelk", "en": "Hot chocolate", "fr": "Chocolat chaud"}'::jsonb, '{}'::jsonb, 3.50, null, array[]::smallint[], false, 12),
  ('{"it": "Cioccolata con panna", "de": "Schokolade mit Sahne", "nl": "Chocolademelk met slagroom", "en": "Hot chocolate with cream", "fr": "Chocolat chaud à la crème fouettée"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 13),
  ('{"it": "Tè", "de": "Tee", "nl": "Thee", "en": "Tea", "fr": "Thé"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 14),
  ('{"it": "Camomilla", "de": "Kamillentee", "nl": "Kamillethee", "en": "Chamomile tea", "fr": "Camomille"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 15),
  ('{"it": "Infuso dolce/fruttato", "de": "Süßer/fruchtiger Aufguss", "nl": "Zoete/fruitige infusie", "en": "Sweet/fruity infusion", "fr": "Infusion douce/fruitée"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 16),
  ('{"it": "Infuso amaro/erbe", "de": "Bitterer Aufguss/Kräuter", "nl": "Bittere infusie/kruiden", "en": "Bitter/herbal infusion", "fr": "Infusion amère/aux herbes"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 17)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Bevande", "de": "Getränke", "nl": "Dranken", "en": "Drinks", "fr": "Boissons"}'::jsonb, '{}'::jsonb, 1, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Bevande')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Acqua 50 cl.", "de": "Wasser 50 cl", "nl": "Water 50 cl", "en": "Water 50 cl", "fr": "Eau 50 cl"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 0),
  ('{"it": "Coca Cola", "de": "Coca Cola", "nl": "Coca Cola", "en": "Coca Cola", "fr": "Coca Cola"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 1),
  ('{"it": "Fanta", "de": "Fanta", "nl": "Fanta", "en": "Fanta", "fr": "Fanta"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 2),
  ('{"it": "Sprite", "de": "Sprite", "nl": "Sprite", "en": "Sprite", "fr": "Sprite"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 3),
  ('{"it": "Acqua tonica", "de": "Tonic Water", "nl": "Tonic", "en": "Tonic water", "fr": "Eau tonique"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 4),
  ('{"it": "Lemonsoda", "de": "Lemonsoda", "nl": "Lemonsoda", "en": "Lemonsoda", "fr": "Lemonsoda"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 5),
  ('{"it": "Tè freddo limone/pesca", "de": "Eistee Zitrone/Pfirsich", "nl": "IJsthee citroen/perzik", "en": "Iced tea lemon/peach", "fr": "Thé glacé citron/pêche"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 6),
  ('{"it": "Succhi di frutta", "de": "Fruchtsäfte", "nl": "Vruchtensappen", "en": "Fruit juices", "fr": "Jus de fruits"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 7)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Birre alla spina", "de": "Biere vom Fass", "nl": "Bier van de tap", "en": "Draught beer", "fr": "Bières à la pression"}'::jsonb, '{}'::jsonb, 2, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Birre alla spina')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Angelo Poretti 20 cl.", "de": "Angelo Poretti 20 cl.", "nl": "Angelo Poretti 20 cl.", "en": "Angelo Poretti 20 cl.", "fr": "Angelo Poretti 20 cl."}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 0),
  ('{"it": "Angelo Poretti 40 cl.", "de": "Angelo Poretti 40 cl.", "nl": "Angelo Poretti 40 cl.", "en": "Angelo Poretti 40 cl.", "fr": "Angelo Poretti 40 cl."}'::jsonb, '{}'::jsonb, 5.00, null, array[]::smallint[], false, 1),
  ('{"it": "Grimbergen Blanche 25 cl.", "de": "Grimbergen Blanche 25 cl.", "nl": "Grimbergen Blanche 25 cl.", "en": "Grimbergen Blanche 25 cl.", "fr": "Grimbergen Blanche 25 cl."}'::jsonb, '{}'::jsonb, 3.50, null, array[]::smallint[], false, 2),
  ('{"it": "Grimbergen Blanche 50 cl.", "de": "Grimbergen Blanche 50 cl.", "nl": "Grimbergen Blanche 50 cl.", "en": "Grimbergen Blanche 50 cl.", "fr": "Grimbergen Blanche 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 3),
  ('{"it": "Tucher Weizen 30 cl.", "de": "Tucher Weizen 30 cl.", "nl": "Tucher Weizen 30 cl.", "en": "Tucher Weizen 30 cl.", "fr": "Tucher Weizen 30 cl."}'::jsonb, '{}'::jsonb, 3.50, null, array[]::smallint[], false, 4),
  ('{"it": "Tucher Weizen 50 cl.", "de": "Tucher Weizen 50 cl.", "nl": "Tucher Weizen 50 cl.", "en": "Tucher Weizen 50 cl.", "fr": "Tucher Weizen 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 5)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Birre in bottiglia", "de": "Flaschenbiere", "nl": "Bieren op fles", "en": "Bottled beer", "fr": "Bières en bouteille"}'::jsonb, '{}'::jsonb, 3, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Birre in bottiglia')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Genesi Pilsner 50 cl.", "de": "Genesi Pilsner 50 cl.", "nl": "Genesi Pilsner 50 cl.", "en": "Genesi Pilsner 50 cl.", "fr": "Genesi Pilsner 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 0),
  ('{"it": "Caparbia American Pale Ale 50 cl.", "de": "Caparbia American Pale Ale 50 cl.", "nl": "Caparbia American Pale Ale 50 cl.", "en": "Caparbia American Pale Ale 50 cl.", "fr": "Caparbia American Pale Ale 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 1),
  ('{"it": "Calipsa Indian Pale Ale 50 cl.", "de": "Calipsa Indian Pale Ale 50 cl.", "nl": "Calipsa Indian Pale Ale 50 cl.", "en": "Calipsa Indian Pale Ale 50 cl.", "fr": "Calipsa Indian Pale Ale 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 2),
  ('{"it": "Mönchshof Bockbier rossa/ambrata 50 cl.", "de": "Mönchshof Bockbier rot/bernsteinfarben 50 cl", "nl": "Mönchshof Bockbier rood/amber 50 cl", "en": "Mönchshof Bockbier red/amber 50 cl", "fr": "Mönchshof Bockbier rousse/ambrée 50 cl"}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 3),
  ('{"it": "Mönchshof Radler lemon 50 cl.", "de": "Mönchshof Radler lemon 50 cl.", "nl": "Mönchshof Radler lemon 50 cl.", "en": "Mönchshof Radler lemon 50 cl.", "fr": "Mönchshof Radler lemon 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 4),
  ('{"it": "Kapuziner Weissbier 50 cl.", "de": "Kapuziner Weissbier 50 cl.", "nl": "Kapuziner Weissbier 50 cl.", "en": "Kapuziner Weissbier 50 cl.", "fr": "Kapuziner Weissbier 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 5),
  ('{"it": "Angelo Poretti Zero 33 cl.", "de": "Angelo Poretti Zero 33 cl.", "nl": "Angelo Poretti Zero 33 cl.", "en": "Angelo Poretti Zero 33 cl.", "fr": "Angelo Poretti Zero 33 cl."}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 6)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Aperitivi", "de": "Aperitifs", "nl": "Aperitieven", "en": "Aperitifs", "fr": "Apéritifs"}'::jsonb, '{}'::jsonb, 4, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Aperitivi')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Martini bianco/rosso", "de": "Martini Bianco/Rosso", "nl": "Martini bianco/rosso", "en": "Martini Bianco/Rosso", "fr": "Martini blanc/rouge"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 0),
  ('{"it": "Campari soda", "de": "Campari soda", "nl": "Campari soda", "en": "Campari soda", "fr": "Campari soda"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 1),
  ('{"it": "Aperol spritz", "de": "Aperol spritz", "nl": "Aperol spritz", "en": "Aperol spritz", "fr": "Aperol spritz"}'::jsonb, '{"it": "Aperol, prosecco e soda", "de": "Aperol, Prosecco und Sodawasser", "nl": "Aperol, prosecco en spuitwater", "en": "Aperol, prosecco and soda", "fr": "Aperol, prosecco et soda"}'::jsonb, 6.50, null, array[]::smallint[], false, 2),
  ('{"it": "Campari spritz", "de": "Campari spritz", "nl": "Campari spritz", "en": "Campari spritz", "fr": "Campari spritz"}'::jsonb, '{"it": "Bitter Campari, prosecco e soda", "de": "Bitter Campari, Prosecco und Soda", "nl": "Bitter Campari, prosecco en spuitwater", "en": "Campari bitter, prosecco and soda", "fr": "Bitter Campari, prosecco et soda"}'::jsonb, 6.50, null, array[]::smallint[], false, 3),
  ('{"it": "Martini Royal", "de": "Martini Royal", "nl": "Martini Royal", "en": "Martini Royal", "fr": "Martini Royal"}'::jsonb, '{"it": "Martini Bianco, prosecco e soda", "de": "Martini Bianco, Prosecco und Soda", "nl": "Martini Bianco, prosecco en spuitwater", "en": "Martini Bianco, prosecco and soda", "fr": "Martini Bianco, prosecco et soda"}'::jsonb, 6.50, null, array[]::smallint[], false, 4),
  ('{"it": "Hugo spritz", "de": "Hugo spritz", "nl": "Hugo spritz", "en": "Hugo spritz", "fr": "Hugo spritz"}'::jsonb, '{"it": "Sambuco, prosecco, soda, lime e menta", "de": "Holunder, Prosecco, Sodawasser, Limette und Minze", "nl": "Vlierbloesem, prosecco, spuitwater, limoen en munt", "en": "Elderflower, prosecco, soda water, lime and mint", "fr": "Sureau, prosecco, soda, citron vert et menthe"}'::jsonb, 6.50, null, array[]::smallint[], false, 5),
  ('{"it": "Limoncino spritz", "de": "Limoncino spritz", "nl": "Limoncino spritz", "en": "Limoncino spritz", "fr": "Limoncino spritz"}'::jsonb, '{"it": "Limoncino, prosecco e soda", "de": "Limoncino, Prosecco und Sodawasser", "nl": "Limoncino, prosecco en spuitwater", "en": "Limoncino, prosecco and soda", "fr": "Limoncino, prosecco et soda"}'::jsonb, 6.50, null, array[]::smallint[], false, 6)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Analcolici", "de": "Alkoholfreie Getränke", "nl": "Alcoholvrij", "en": "Non-alcoholic drinks", "fr": "Sans alcool"}'::jsonb, '{}'::jsonb, 5, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Analcolici')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Crodino", "de": "Crodino", "nl": "Crodino", "en": "Crodino", "fr": "Crodino"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 0),
  ('{"it": "Hugolino", "de": "Hugolino", "nl": "Hugolino", "en": "Hugolino", "fr": "Hugolino"}'::jsonb, '{"it": "Hugo analcolico, prosecco analcolico, soda", "de": "Hugo alkoholfrei, Prosecco alkoholfrei, Soda", "nl": "Alcoholvrije Hugo, alcoholvrije prosecco, spuitwater", "en": "Non-alcoholic Hugo, non-alcoholic prosecco, soda", "fr": "Hugo sans alcool, prosecco sans alcool, soda"}'::jsonb, 6.50, null, array[]::smallint[], false, 1),
  ('{"it": "Virgin spritz", "de": "Virgin spritz", "nl": "Virgin spritz", "en": "Virgin spritz", "fr": "Virgin spritz"}'::jsonb, '{"it": "Aperol/Campari analcolico, prosecco analcolico, soda", "de": "Alkoholfreier Aperol/Campari, alkoholfreier Prosecco, Sodawasser", "nl": "Alcoholvrije Aperol/Campari, alcoholvrije prosecco, spuitwater", "en": "Non-alcoholic Aperol/Campari, non-alcoholic prosecco, soda", "fr": "Aperol/Campari sans alcool, prosecco sans alcool, soda"}'::jsonb, 6.50, null, array[]::smallint[], false, 2),
  ('{"it": "Virgin mojito", "de": "Virgin mojito", "nl": "Virgin mojito", "en": "Virgin mojito", "fr": "Virgin mojito"}'::jsonb, '{"it": "Lime, menta, zucchero, Lemonsoda", "de": "Limette, Minze, Zucker, Lemonsoda", "nl": "Limoen, munt, suiker, Lemonsoda", "en": "Lime, mint, sugar, Lemonsoda", "fr": "Citron vert, menthe, sucre, Lemonsoda"}'::jsonb, 6.50, null, array[]::smallint[], false, 3),
  ('{"it": "Virgin tonic", "de": "Virgin tonic", "nl": "Virgin tonic", "en": "Virgin tonic", "fr": "Virgin tonic"}'::jsonb, '{"it": "Gin analcolico, acqua tonica", "de": "Alkoholfreier Gin, Tonic Water", "nl": "Alcoholvrije gin, tonic", "en": "Non-alcoholic gin, tonic water", "fr": "Gin sans alcool, eau tonique"}'::jsonb, 6.50, null, array[]::smallint[], false, 4)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Cocktail", "de": "Cocktails", "nl": "Cocktails", "en": "Cocktails", "fr": "Cocktails"}'::jsonb, '{}'::jsonb, 6, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Cocktail')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Americano", "de": "Americano", "nl": "Americano", "en": "Americano", "fr": "Americano"}'::jsonb, '{"it": "Martini rosso, Bitter Campari e soda", "de": "Martini Rosso, Bitter Campari und Sodawasser", "nl": "Martini Rosso, Bitter Campari en spuitwater", "en": "Martini Rosso, Campari bitter and soda", "fr": "Martini rouge, Bitter Campari et soda"}'::jsonb, 6.00, null, array[]::smallint[], false, 0),
  ('{"it": "Negroni", "de": "Negroni", "nl": "Negroni", "en": "Negroni", "fr": "Negroni"}'::jsonb, '{"it": "Gin, Bitter Campari, vermouth", "de": "Gin, Bitter Campari, Wermut", "nl": "Gin, Bitter Campari, vermout", "en": "Gin, Campari bitter, vermouth", "fr": "Gin, Bitter Campari, vermouth"}'::jsonb, 7.00, null, array[]::smallint[], false, 1),
  ('{"it": "Vodka lemon/orange", "de": "Vodka lemon/orange", "nl": "Vodka lemon/orange", "en": "Vodka lemon/orange", "fr": "Vodka lemon/orange"}'::jsonb, '{}'::jsonb, 7.00, null, array[]::smallint[], false, 2),
  ('{"it": "Gin tonic", "de": "Gin tonic", "nl": "Gin tonic", "en": "Gin tonic", "fr": "Gin tonic"}'::jsonb, '{"it": "Prezzo secondo la bottiglia", "de": "Preis je nach Flasche", "nl": "Prijs afhankelijk van de fles", "en": "Price depends on the bottle", "fr": "Prix selon la bouteille"}'::jsonb, 7.00, '€ 7 – € 8', array[]::smallint[], false, 3),
  ('{"it": "Cuba libre", "de": "Cuba libre", "nl": "Cuba libre", "en": "Cuba libre", "fr": "Cuba libre"}'::jsonb, '{}'::jsonb, 7.00, null, array[]::smallint[], false, 4),
  ('{"it": "Tequila sunrise", "de": "Tequila sunrise", "nl": "Tequila sunrise", "en": "Tequila sunrise", "fr": "Tequila sunrise"}'::jsonb, '{"it": "Tequila, succo d''arancia, granatina", "de": "Tequila, Orangensaft, Grenadine", "nl": "Tequila, sinaasappelsap, grenadine", "en": "Tequila, orange juice, grenadine", "fr": "Tequila, jus d’orange, grenadine"}'::jsonb, 7.00, null, array[]::smallint[], false, 5),
  ('{"it": "Caipiroska", "de": "Caipiroska", "nl": "Caipiroska", "en": "Caipiroska", "fr": "Caipiroska"}'::jsonb, '{"it": "Lime o fragola, vodka, soda", "de": "Limette oder Erdbeere, Wodka, Sodawasser", "nl": "Limoen of aardbei, wodka, spuitwater", "en": "Lime or strawberry, vodka, soda", "fr": "Citron vert ou fraise, vodka, soda"}'::jsonb, 8.00, null, array[]::smallint[], false, 6),
  ('{"it": "Caipirinha", "de": "Caipirinha", "nl": "Caipirinha", "en": "Caipirinha", "fr": "Caipirinha"}'::jsonb, '{"it": "Lime o fragola, cachaça, soda", "de": "Limette oder Erdbeere, Cachaça, Sodawasser", "nl": "Limoen of aardbei, cachaça, spuitwater", "en": "Lime or strawberry, cachaça, soda", "fr": "Citron vert ou fraise, cachaça, soda"}'::jsonb, 8.00, null, array[]::smallint[], false, 7),
  ('{"it": "Mojito", "de": "Mojito", "nl": "Mojito", "en": "Mojito", "fr": "Mojito"}'::jsonb, '{"it": "Rum bianco, lime, menta, zucchero, soda", "de": "Weißer Rum, Limette, Minze, Zucker, Soda", "nl": "Witte rum, limoen, munt, suiker, spuitwater", "en": "White rum, lime, mint, sugar, soda", "fr": "Rhum blanc, citron vert, menthe, sucre, soda"}'::jsonb, 8.00, null, array[]::smallint[], false, 8)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Liquori", "de": "Liköre und Spirituosen", "nl": "Likeuren", "en": "Liqueurs", "fr": "Liqueurs"}'::jsonb, '{}'::jsonb, 7, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Liquori')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Amari nazionali", "de": "Italienische Kräuterbitter", "nl": "Italiaanse bitters", "en": "Italian bitter liqueurs", "fr": "Amers italiens"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 0),
  ('{"it": "Grappe Marzadro", "de": "Grappa Marzadro", "nl": "Grappa Marzadro", "en": "Marzadro grappas", "fr": "Grappas Marzadro"}'::jsonb, '{}'::jsonb, 5.00, null, array[]::smallint[], false, 1),
  ('{"it": "Grappe Marzadro Giare Riserva", "de": "Grappa Marzadro Giare Riserva", "nl": "Grappa Marzadro Giare Riserva", "en": "Marzadro Giare Riserva grappas", "fr": "Grappas Marzadro Giare Riserva"}'::jsonb, '{}'::jsonb, 7.00, null, array[]::smallint[], false, 2),
  ('{"it": "Limoncino", "de": "Limoncino", "nl": "Limoncino", "en": "Limoncino", "fr": "Limoncino"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 3),
  ('{"it": "Baileys", "de": "Baileys", "nl": "Baileys", "en": "Baileys", "fr": "Baileys"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 4),
  ('{"it": "Vodka", "de": "Vodka", "nl": "Vodka", "en": "Vodka", "fr": "Vodka"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 5),
  ('{"it": "Brandy", "de": "Brandy", "nl": "Brandy", "en": "Brandy", "fr": "Brandy"}'::jsonb, '{"it": "Prezzo secondo la bottiglia", "de": "Preis je nach Flasche", "nl": "Prijs afhankelijk van de fles", "en": "Price depends on the bottle", "fr": "Prix selon la bouteille"}'::jsonb, 4.00, '€ 4 – € 7', array[]::smallint[], false, 6),
  ('{"it": "Cognac", "de": "Cognac", "nl": "Cognac", "en": "Cognac", "fr": "Cognac"}'::jsonb, '{"it": "Prezzo secondo la bottiglia", "de": "Preis je nach Flasche", "nl": "Prijs afhankelijk van de fles", "en": "Price depends on the bottle", "fr": "Prix selon la bouteille"}'::jsonb, 5.00, '€ 5 – € 8', array[]::smallint[], false, 7),
  ('{"it": "Rum", "de": "Rum", "nl": "Rum", "en": "Rum", "fr": "Rum"}'::jsonb, '{"it": "Prezzo secondo la bottiglia", "de": "Preis je nach Flasche", "nl": "Prijs afhankelijk van de fles", "en": "Price depends on the bottle", "fr": "Prix selon la bouteille"}'::jsonb, 5.00, '€ 5 – € 8', array[]::smallint[], false, 8),
  ('{"it": "Whiskey", "de": "Whiskey", "nl": "Whiskey", "en": "Whiskey", "fr": "Whiskey"}'::jsonb, '{"it": "Prezzo secondo la bottiglia", "de": "Preis je nach Flasche", "nl": "Prijs afhankelijk van de fles", "en": "Price depends on the bottle", "fr": "Prix selon la bouteille"}'::jsonb, 5.00, '€ 5 – € 8', array[]::smallint[], false, 9)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Gelati", "de": "Eis", "nl": "IJs", "en": "Ice cream", "fr": "Glaces"}'::jsonb, '{}'::jsonb, 8, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Gelati')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Coppa gelato", "de": "Eisbecher", "nl": "IJscoupe", "en": "Ice cream cup", "fr": "Coupe de glace"}'::jsonb, '{"it": "3 gusti e panna", "de": "3 Sorten und Sahne", "nl": "3 smaken en slagroom", "en": "3 flavours and whipped cream", "fr": "3 parfums et crème chantilly"}'::jsonb, 6.00, null, array[7]::smallint[], false, 0),
  ('{"it": "Sgroppino", "de": "Sgroppino", "nl": "Sgroppino", "en": "Sgroppino", "fr": "Sgroppino"}'::jsonb, '{"it": "Gelato al limone con prosecco o vodka", "de": "Zitroneneis mit Prosecco oder Wodka", "nl": "Citroenijs met prosecco of wodka", "en": "Lemon ice cream with prosecco or vodka", "fr": "Glace au citron avec du prosecco ou de la vodka"}'::jsonb, 7.00, null, array[12]::smallint[], false, 1),
  ('{"it": "Affogato al caffè", "de": "Affogato al caffè", "nl": "Affogato met koffie", "en": "Coffee affogato", "fr": "Affogato au café"}'::jsonb, '{"it": "Gelato con caffè e panna montata", "de": "Eis mit Kaffee und Schlagsahne", "nl": "IJs met koffie en slagroom", "en": "Ice cream with coffee and whipped cream", "fr": "Glace au café et crème fouettée"}'::jsonb, 8.00, null, array[7]::smallint[], false, 2),
  ('{"it": "Affogato al cioccolato", "de": "Affogato mit Schokolade", "nl": "Affogato met chocolade", "en": "Chocolate affogato", "fr": "Affogato au chocolat"}'::jsonb, '{"it": "Gelato con cioccolata calda e panna montata", "de": "Eis mit heißer Schokolade und Schlagsahne", "nl": "IJs met warme chocolade en slagroom", "en": "Ice cream with hot chocolate and whipped cream", "fr": "Glace avec chocolat chaud et crème fouettée"}'::jsonb, 8.00, null, array[7]::smallint[], false, 3),
  ('{"it": "Coppa Conca d''Oro", "de": "Coppa Conca d''Oro", "nl": "Coppa Conca d''Oro", "en": "Coppa Conca d''Oro", "fr": "Coupe Conca d''Oro"}'::jsonb, '{"it": "Gelato alla vaniglia, fragole e panna montata", "de": "Vanilleeis, Erdbeeren und Schlagsahne", "nl": "Vanille-ijs, aardbeien en slagroom", "en": "Vanilla ice cream, strawberries and whipped cream", "fr": "Glace à la vanille, fraises et crème fouettée"}'::jsonb, 8.00, null, array[7]::smallint[], false, 4),
  ('{"it": "Coppa Black Cherry", "de": "Becher Black Cherry", "nl": "Coupe Black Cherry", "en": "Black Cherry sundae", "fr": "Coupe Black Cherry"}'::jsonb, '{"it": "Vaniglia con amarene e panna montata", "de": "Vanilleeis mit Amarenakirschen und Schlagsahne", "nl": "Vanille met amarenekersen en slagroom", "en": "Vanilla with black cherries and whipped cream", "fr": "Vanille aux griottes et crème fouettée"}'::jsonb, 8.00, null, array[7]::smallint[], false, 5),
  ('{"it": "Smoothie", "de": "Smoothie", "nl": "Smoothie", "en": "Smoothie", "fr": "Smoothie"}'::jsonb, '{}'::jsonb, 5.00, null, array[7]::smallint[], true, 6)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Snack bar", "de": "Snackbar", "nl": "Snackbar", "en": "Snack bar", "fr": "Snack-bar"}'::jsonb, '{"it": "Dalle 8:00 alle 18:00: panini e insalate.", "de": "Von 8:00 bis 18:00 Uhr: Sandwiches und Salate.", "nl": "Van 8.00 tot 18.00 uur: broodjes en salades.", "en": "From 8:00 a.m. to 6:00 p.m.: sandwiches and salads.", "fr": "De 8 h 00 à 18 h 00 : sandwichs et salades."}'::jsonb, 9, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Snack bar')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Modena", "de": "Modena", "nl": "Modena", "en": "Modena", "fr": "Modena"}'::jsonb, '{"it": "Cotto e mozzarella", "de": "Kochschinken und Mozzarella", "nl": "Gekookte ham en mozzarella", "en": "Cooked ham and mozzarella", "fr": "Jambon cuit et mozzarella"}'::jsonb, 7.00, null, array[1,7]::smallint[], false, 0),
  ('{"it": "Capri", "de": "Capri", "nl": "Capri", "en": "Capri", "fr": "Capri"}'::jsonb, '{"it": "Pomodoro e mozzarella", "de": "Tomaten und Mozzarella", "nl": "Tomaat en mozzarella", "en": "Tomato and mozzarella", "fr": "Tomate et mozzarella"}'::jsonb, 7.00, null, array[1,7]::smallint[], false, 1),
  ('{"it": "Parma", "de": "Parma", "nl": "Parma", "en": "Parma", "fr": "Parma"}'::jsonb, '{"it": "Crudo e mozzarella", "de": "Rohschinken und Mozzarella", "nl": "Rauwe ham en mozzarella", "en": "Cured ham and mozzarella", "fr": "Jambon cru et mozzarella"}'::jsonb, 7.00, null, array[1,7]::smallint[], false, 2),
  ('{"it": "Feriolo maxi toast", "de": "Feriolo maxi toast", "nl": "Feriolo maxi toast", "en": "Feriolo maxi toast", "fr": "Feriolo maxi toast"}'::jsonb, '{"it": "Cotto ed Edamer", "de": "Gekochter Schinken und Edamer", "nl": "Gekookte ham en Edammer kaas", "en": "Cooked ham and Edam cheese", "fr": "Jambon cuit et Edam"}'::jsonb, 6.00, null, array[1,7]::smallint[], false, 3),
  ('{"it": "Club sandwich", "de": "Club sandwich", "nl": "Club sandwich", "en": "Club sandwich", "fr": "Club sandwich"}'::jsonb, '{"it": "Toast, pollo, insalata, pomodoro, bacon e maionese", "de": "Toast, Hühnchen, Salat, Tomate, Speck und Mayonnaise", "nl": "Toast, kip, sla, tomaat, spek en mayonaise", "en": "Toast, chicken, lettuce, tomato, bacon and mayonnaise", "fr": "Pain grillé, poulet, salade, tomate, bacon et mayonnaise"}'::jsonb, 12.00, null, array[1,3]::smallint[], false, 4),
  ('{"it": "Insalata greca", "de": "Griechischer Salat", "nl": "Griekse salade", "en": "Greek salad", "fr": "Salade grecque"}'::jsonb, '{"it": "Lattuga, pomodoro, cipolla rossa, cetrioli, feta, olive", "de": "Kopfsalat, Tomaten, rote Zwiebeln, Gurken, Feta, Oliven", "nl": "Sla, tomaat, rode ui, komkommer, feta, olijven", "en": "Lettuce, tomato, red onion, cucumbers, feta, olives", "fr": "Laitue, tomate, oignon rouge, concombre, feta, olives"}'::jsonb, 12.00, null, array[7]::smallint[], false, 5),
  ('{"it": "Insalata mediterranea", "de": "Mediterraner Salat", "nl": "Mediterrane salade", "en": "Mediterranean salad", "fr": "Salade méditerranéenne"}'::jsonb, '{"it": "Insalata verde, mozzarella di bufala, pomodori secchi, carciofi, olive taggiasche", "de": "Grüner Salat, Büffelmozzarella, getrocknete Tomaten, Artischocken, Taggiasca-Oliven", "nl": "Groene salade, buffelmozzarella, zongedroogde tomaten, artisjokken, Taggiasca-olijven", "en": "Green salad, buffalo mozzarella, sun-dried tomatoes, artichokes, Taggiasca olives", "fr": "Salade verte, mozzarella de bufflonne, tomates séchées, artichauts, olives Taggiasca"}'::jsonb, 12.00, null, array[7]::smallint[], false, 6),
  ('{"it": "Caesar salad", "de": "Caesar salad", "nl": "Caesar salad", "en": "Caesar salad", "fr": "Caesar salad"}'::jsonb, '{"it": "Lattuga, pollo, crostini di pane, scaglie di parmigiano e salsa Caesar", "de": "Kopfsalat, Hähnchen, Croutons, Parmesanflocken und Caesar-Dressing", "nl": "Sla, kip, croutons, Parmezaanse kaasvlokken en Caesar-dressing", "en": "Lettuce, chicken, croutons, Parmesan shavings and Caesar dressing", "fr": "Laitue, poulet, croûtons, copeaux de parmesan et sauce César"}'::jsonb, 12.00, null, array[1,3,4,7,9]::smallint[], false, 7),
  ('{"it": "Insalata caprese", "de": "Caprese-Salat", "nl": "Caprese-salade", "en": "Caprese salad", "fr": "Salade caprese"}'::jsonb, '{"it": "Pomodoro e mozzarella di bufala", "de": "Tomaten und Büffelmozzarella", "nl": "Tomaat en buffelmozzarella", "en": "Tomato and buffalo mozzarella", "fr": "Tomate et mozzarella di bufala"}'::jsonb, 10.00, null, array[7]::smallint[], false, 8),
  ('{"it": "Insalata Mama''s", "de": "Mama''s Salat", "nl": "Mama''s salade", "en": "Mama''s salad", "fr": "Salade Mama''s"}'::jsonb, '{"it": "Lattuga, tonno, uova sode, pomodori, patate, fagiolini*, acciughe e olive", "de": "Kopfsalat, Thunfisch, hartgekochte Eier, Tomaten, Kartoffeln, grüne Bohnen*, Sardellen und Oliven", "nl": "Sla, tonijn, hardgekookte eieren, tomaten, aardappelen, sperziebonen*, ansjovis en olijven", "en": "Lettuce, tuna, hard-boiled eggs, tomatoes, potatoes, green beans*, anchovies and olives", "fr": "Laitue, thon, œufs durs, tomates, pommes de terre, haricots verts*, anchois et olives"}'::jsonb, 13.00, null, array[3,4]::smallint[], false, 9)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Colazioni", "de": "Frühstück", "nl": "Ontbijt", "en": "Breakfast", "fr": "Petits-déjeuners"}'::jsonb, '{"it": "Dalle 8:00 alle 10:30.", "de": "Von 8:00 bis 10:30 Uhr.", "nl": "Van 8.00 tot 10.30 uur.", "en": "From 8:00 a.m. to 10:30 a.m.", "fr": "De 8 h 00 à 10 h 30."}'::jsonb, 10, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Colazioni')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "English breakfast", "de": "English breakfast", "nl": "English breakfast", "en": "English breakfast", "fr": "English breakfast"}'::jsonb, '{"it": "Bevanda calda e fredda (caffè americano o cappuccino; succo d''arancia, mela o ACE), uova strapazzate, bacon, pomodori, pane tostato, marmellata, burro e Nutella", "de": "Warmes und kaltes Getränk (Filterkaffee oder Cappuccino; Orangensaft, Apfelsaft oder ACE-Saft), Rührei, Speck, Tomaten, Toast, Marmelade, Butter und Nutella", "nl": "Warme en koude drank (filterkoffie of cappuccino; sinaasappelsap, appelsap of ACE-sap), roerei, spek, tomaten, geroosterd brood, jam, boter en Nutella", "en": "Hot and cold beverage (Americano or cappuccino; orange, apple or ACE juice), scrambled eggs, bacon, tomatoes, toast, jam, butter and Nutella", "fr": "Boisson chaude et froide (café américain ou cappuccino ; jus d’orange, de pomme ou ACE), œufs brouillés, bacon, tomates, pain grillé, confiture, beurre et Nutella"}'::jsonb, 11.00, null, array[1,3,7]::smallint[], false, 0),
  ('{"it": "Continental breakfast", "de": "Continental breakfast", "nl": "Continental breakfast", "en": "Continental breakfast", "fr": "Continental breakfast"}'::jsonb, '{"it": "Bevanda calda e fredda (caffè americano o cappuccino; succo d''arancia, mela o ACE), prosciutto cotto, formaggio, insalata, pomodori, frutta fresca, frutta sciroppata, pane tostato, marmellata, burro e Nutella", "de": "Warmes und kaltes Getränk (Filterkaffee oder Cappuccino; Orangensaft, Apfelsaft oder ACE-Saft), gekochter Schinken, Käse, Salat, Tomaten, frisches Obst, Obst in Sirup, Toast, Marmelade, Butter und Nutella", "nl": "Warme en koude drank (filterkoffie of cappuccino; sinaasappelsap, appelsap of ACE-sap), gekookte ham, kaas, sla, tomaten, vers fruit, fruit op siroop, geroosterd brood, jam, boter en Nutella", "en": "Hot and cold beverage (Americano or cappuccino; orange, apple or ACE juice), cooked ham, cheese, salad, tomatoes, fresh fruit, fruit in syrup, toast, jam, butter and Nutella", "fr": "Boisson chaude et froide (café américain ou cappuccino ; jus d’orange, de pomme ou ACE), jambon cuit, fromage, salade, tomates, fruits frais, fruits au sirop, pain grillé, confiture, beurre et Nutella"}'::jsonb, 11.00, null, array[1,7]::smallint[], false, 1),
  ('{"it": "Italian breakfast", "de": "Italian breakfast", "nl": "Italian breakfast", "en": "Italian breakfast", "fr": "Italian breakfast"}'::jsonb, '{"it": "Bevanda calda e fredda (caffè americano o cappuccino; succo d''arancia, mela o ACE), pane tostato, marmellata, burro e Nutella", "de": "Warmes und kaltes Getränk (Filterkaffee oder Cappuccino; Orangensaft, Apfelsaft oder ACE-Saft), Toast, Marmelade, Butter und Nutella", "nl": "Warme en koude drank (filterkoffie of cappuccino; sinaasappelsap, appelsap of ACE-sap), geroosterd brood, jam, boter en Nutella", "en": "Hot and cold beverage (Americano or cappuccino; orange, apple or ACE juice), toast, jam, butter and Nutella", "fr": "Boisson chaude et froide (café américain ou cappuccino ; jus d’orange, de pomme ou ACE), pain grillé, confiture, beurre et Nutella"}'::jsonb, 6.00, null, array[1,7]::smallint[], false, 2)
) as v(name, description, price, price_text, allergens, frozen, sort);

-- Correzioni menu bar (Giulia 20/12): due prezzi = secondo la bottiglia; nomi birre corretti
update public.menu_items i set price_text = replace(i.price_text, ' / ', ' – '),
  description = '{"it":"Prezzo secondo la bottiglia","de":"Preis je nach Flasche","nl":"Prijs afhankelijk van de fles","en":"Price depends on the bottle","fr":"Prix selon la bouteille"}'::jsonb
from public.menu_sections s where s.id = i.section_id and s.kind = 'bar' and i.price_text like '% / %';
update public.menu_items i set name = (replace(replace(i.name::text, 'Kapuzinr', 'Kapuziner'), 'Monchshof', 'Mönchshof'))::jsonb
from public.menu_sections s where s.id = i.section_id and s.kind = 'bar' and (i.name::text like '%Kapuzinr%' or i.name::text like '%Monchshof%');


-- =====================================================================
--  20/12/2026 – Asporto a postazioni: cucina e pizzeria separate,
--  attesa calcolata da sola, ordini al banco inseriti dal bar.
--  Solo aggiunte: nessuna colonna o dato esistente viene tolto.
--
--  Flusso:
--   ordine (portale o banco) -> le righe vanno da sole a cucina / pizzeria
--   ogni postazione preme "Inizio" e "Pronto" (e suona il campanello vero)
--   quando tutte le postazioni hanno finito l'ordine è "pronto" -> il bar
--   batte lo scontrino e preme "Consegnato".
--
--  Attesa per l'ospite = tempo medio recente tra arrivo dell'ordine e "Inizio"
--  (o quanto aspetta ora il più vecchio in coda, se di più) + minuti di preparazione.
-- =====================================================================

-- ---------- 1. Postazione di ogni sezione del menu ----------
alter table public.menu_sections add column if not exists station text not null default 'kitchen';
alter table public.menu_sections drop constraint if exists menu_sections_station_check;
alter table public.menu_sections add constraint menu_sections_station_check check (station in ('kitchen','pizza'));
update public.menu_sections set station = 'pizza' where kind = 'menu' and name->>'it' ilike 'pizz%';

-- ---------- 2. Minuti di preparazione dopo "Inizio" ----------
alter table public.settings add column if not exists prep_min int not null default 10;
alter table public.settings drop constraint if exists settings_prep_min_check;
alter table public.settings add constraint settings_prep_min_check check (prep_min between 1 and 90);

-- ---------- 3. Stato per postazione ----------
alter table public.orders add column if not exists source        text not null default 'portal';
alter table public.orders drop constraint if exists orders_source_check;
alter table public.orders add constraint orders_source_check check (source in ('portal','bar'));
alter table public.orders add column if not exists needs_kitchen boolean not null default false;
alter table public.orders add column if not exists needs_pizza   boolean not null default false;
alter table public.orders add column if not exists kitchen_start timestamptz;
alter table public.orders add column if not exists kitchen_ready timestamptz;
alter table public.orders add column if not exists pizza_start   timestamptz;
alter table public.orders add column if not exists pizza_ready   timestamptz;
alter table public.orders add column if not exists delivered_at  timestamptz;

-- Attesa media recente in coda (arrivo -> "Inizio") per una postazione:
-- ultimi 6 ordini iniziati negli ultimi 90 minuti. Se il più vecchio ancora in coda
-- aspetta da più tempo, conta quello.
create or replace function public.station_queue(p_station text) returns interval
language sql stable security definer set search_path = public as $$
  select greatest(
    coalesce((select avg(d) from (
       select (case when p_station = 'pizza' then pizza_start else kitchen_start end) - created_at as d
         from orders
        where day = rome_today() and status <> 'cancelled'
          and (case when p_station = 'pizza' then pizza_start else kitchen_start end) > now() - interval '90 minutes'
        order by (case when p_station = 'pizza' then pizza_start else kitchen_start end) desc
        limit 6) x), interval '0'),
    coalesce((select max(now() - created_at) from orders
               where day = rome_today() and status in ('new','accepted')
                 and case when p_station = 'pizza' then needs_pizza and pizza_start is null
                          else needs_kitchen and kitchen_start is null end), interval '0'))
$$;

-- Orario stimato in cui l'ordine sarà pronto
create or replace function public.order_eta(o public.orders) returns timestamptz
language plpgsql stable security definer set search_path = public as $$
declare prep interval; r timestamptz := o.created_at; t timestamptz; avgq interval;
begin
  select make_interval(mins => prep_min) into prep from settings where id = 1;
  prep := coalesce(prep, interval '10 minutes');
  if o.needs_kitchen then
    if o.kitchen_ready is not null then t := o.kitchen_ready;
    elsif o.kitchen_start is not null then t := greatest(o.kitchen_start + prep, now() + interval '1 minute');
    else
      select coalesce(avg(d), interval '0') into avgq from (
        select kitchen_start - created_at d from orders
         where day = rome_today() and kitchen_start > now() - interval '90 minutes'
         order by kitchen_start desc limit 6) x;
      t := greatest(o.created_at + avgq, now() + interval '2 minutes') + prep;
    end if;
    r := greatest(r, t);
  end if;
  if o.needs_pizza then
    if o.pizza_ready is not null then t := o.pizza_ready;
    elsif o.pizza_start is not null then t := greatest(o.pizza_start + prep, now() + interval '1 minute');
    else
      select coalesce(avg(d), interval '0') into avgq from (
        select pizza_start - created_at d from orders
         where day = rome_today() and pizza_start > now() - interval '90 minutes'
         order by pizza_start desc limit 6) x;
      t := greatest(o.created_at + avgq, now() + interval '2 minutes') + prep;
    end if;
    r := greatest(r, t);
  end if;
  return r;
end $$;

-- Stato dell'ordine ricavato dalle postazioni (in automatico a ogni modifica)
create or replace function public.orders_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.needs_kitchen := exists (select 1 from jsonb_array_elements(new.items) l where coalesce(l->>'st', 'kitchen') = 'kitchen');
  new.needs_pizza   := exists (select 1 from jsonb_array_elements(new.items) l where l->>'st' = 'pizza');
  if new.kitchen_ready is not null and new.kitchen_start is null then new.kitchen_start := new.kitchen_ready; end if;
  if new.pizza_ready   is not null and new.pizza_start   is null then new.pizza_start   := new.pizza_ready;   end if;
  if new.status in ('new','accepted','ready') then
    if (not new.needs_kitchen or new.kitchen_ready is not null) and (not new.needs_pizza or new.pizza_ready is not null) then
      new.status := 'ready';
    elsif new.kitchen_start is not null or new.pizza_start is not null then
      new.status := 'accepted';
    else
      new.status := 'new';
    end if;
    new.ready_at := public.order_eta(new);
    new.wait_min := ceil(extract(epoch from new.ready_at - new.created_at) / 60)::int;
  end if;
  if new.status = 'collected' and (tg_op = 'INSERT' or old.status is distinct from 'collected') then
    new.delivered_at := now();
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists orders_sync on public.orders;
create trigger orders_sync before insert or update on public.orders
  for each row execute function public.orders_sync();

-- Tasti delle postazioni: l'ora è sempre quella del server (non del tablet)
create or replace function public.station_step(p_id bigint, p_station text, p_step text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_station not in ('kitchen','pizza') or p_step not in ('start','ready','undo') then
    raise exception 'bad_step' using errcode = 'P0001';
  end if;
  if p_station = 'kitchen' then
    update orders set
      kitchen_start = case when p_step = 'start' then coalesce(kitchen_start, now())
                           when p_step = 'ready' then coalesce(kitchen_start, now())
                           when kitchen_ready is null then null else kitchen_start end,
      kitchen_ready = case when p_step = 'ready' then coalesce(kitchen_ready, now())
                           when p_step = 'undo' then null else kitchen_ready end
     where id = p_id and status in ('new','accepted','ready');
  else
    update orders set
      pizza_start = case when p_step = 'start' then coalesce(pizza_start, now())
                         when p_step = 'ready' then coalesce(pizza_start, now())
                         when pizza_ready is null then null else pizza_start end,
      pizza_ready = case when p_step = 'ready' then coalesce(pizza_ready, now())
                         when p_step = 'undo' then null else pizza_ready end
     where id = p_id and status in ('new','accepted','ready');
  end if;
end $$;

-- Righe dell'ordine con la postazione di ogni piatto
create or replace function public.order_line(p_id bigint, p_qty int, p_bar boolean, p_minutes_ok boolean) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s settings; mi record;
begin
  select * into s from settings where id = 1;
  if p_qty is null or p_qty < 1 or p_qty > 20 then raise exception 'bad_qty' using errcode = 'P0001'; end if;
  select i.id, i.name, i.price, i.available, i.takeaway, i.visible, sec.venue, sec.kind, sec.visible as sv,
         sec.afternoon_takeaway as aft, sec.station
    into mi from menu_items i join menu_sections sec on sec.id = i.section_id
   where i.id = p_id;
  if not found or mi.venue <> s.takeaway_venue or mi.kind <> 'menu' or mi.price is null
     or (not p_bar and (not mi.takeaway or not mi.visible or not mi.sv)) then
    raise exception 'item_not_orderable' using errcode = 'P0001';
  end if;
  if not p_bar and not p_minutes_ok and not mi.aft then raise exception 'pizza_only' using errcode = 'P0001'; end if;
  if not mi.available then raise exception 'item_sold_out:%', mi.id using errcode = 'P0001'; end if;
  return jsonb_build_object('id', mi.id, 'name', mi.name, 'qty', p_qty, 'price', mi.price, 'st', mi.station);
end $$;

-- Ordine dal portale (come prima, con la postazione su ogni riga)
create or replace function public.place_order(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  s settings; m boolean; pz boolean; it jsonb; ln jsonb; lines jsonb := '[]'; tot numeric := 0; n int; o orders;
  v_name text := left(trim(coalesce(p->>'name','')), 60);
  v_pitch text := upper(left(trim(coalesce(p->>'pitch','')), 12));
  v_lang text := coalesce(nullif(p->>'lang',''), 'it');
begin
  select * into s from settings where id = 1;
  if not s.takeaway_open then raise exception 'takeaway_paused' using errcode = 'P0001'; end if;
  m  := public.service_open_now(s.takeaway_venue, array['lunch','dinner']);
  pz := public.service_open_now(s.takeaway_venue, array['pizzeria']);
  if not (m or pz) then raise exception 'takeaway_closed' using errcode = 'P0001'; end if;
  if length(v_name) < 2 then raise exception 'name_required' using errcode = 'P0001'; end if;
  if length(v_pitch) < 1 then raise exception 'pitch_required' using errcode = 'P0001'; end if;
  if coalesce((p->>'consent')::boolean, false) is not true then raise exception 'consent_required' using errcode = 'P0001'; end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 or jsonb_array_length(p->'items') > 30 then
    raise exception 'empty_order' using errcode = 'P0001';
  end if;
  if (select count(*) from orders where day = rome_today() and pitch = v_pitch and status in ('new','accepted','ready'))
       >= s.max_open_orders_per_pitch then
    raise exception 'too_many_orders' using errcode = 'P0001';
  end if;

  for it in select * from jsonb_array_elements(p->'items') loop
    ln := public.order_line((it->>'id')::bigint, (it->>'qty')::int, false, m);
    lines := lines || ln;
    tot := tot + (ln->>'qty')::int * (ln->>'price')::numeric;
  end loop;

  perform pg_advisory_xact_lock(hashtext('orders_num'));
  select coalesce(max(num), 0) + 1 into n from orders where day = rome_today();

  insert into orders (num, name, pitch, phone, notes, lang, items, total, source)
  values (n, v_name, v_pitch, nullif(left(trim(coalesce(p->>'phone','')), 30), ''),
          nullif(left(trim(coalesce(p->>'notes','')), 400), ''), v_lang, lines, tot, 'portal')
  returning * into o;

  return jsonb_build_object('token', o.token, 'num', o.num);
end $$;

-- Ordine al banco, inserito dal bar: niente orari né pausa, nome e piazzola facoltativi
create or replace function public.bar_order(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare it jsonb; ln jsonb; lines jsonb := '[]'; tot numeric := 0; n int; o orders;
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 or jsonb_array_length(p->'items') > 40 then
    raise exception 'empty_order' using errcode = 'P0001';
  end if;
  for it in select * from jsonb_array_elements(p->'items') loop
    ln := public.order_line((it->>'id')::bigint, (it->>'qty')::int, true, true);
    lines := lines || ln;
    tot := tot + (ln->>'qty')::int * (ln->>'price')::numeric;
  end loop;

  perform pg_advisory_xact_lock(hashtext('orders_num'));
  select coalesce(max(num), 0) + 1 into n from orders where day = rome_today();

  insert into orders (num, name, pitch, notes, lang, items, total, source)
  values (n, nullif(left(trim(coalesce(p->>'name','')), 60), ''),
          nullif(upper(left(trim(coalesce(p->>'pitch','')), 12)), ''),
          nullif(left(trim(coalesce(p->>'notes','')), 400), ''), 'it', lines, tot, 'bar')
  returning * into o;
  return jsonb_build_object('id', o.id, 'num', o.num);
end $$;

-- Stato asporto per gli ospiti: l'attesa ora è calcolata
create or replace function public.takeaway_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'open', s.takeaway_open and (x.m or x.p),
    'paused', not s.takeaway_open,
    'venue_open', x.m or x.p,
    'pizza_only', x.p and not x.m,
    'wait', greatest(s.prep_min, (ceil((extract(epoch from
              case when x.p and not x.m then x.qp else greatest(x.qk, x.qp) end) / 60 + s.prep_min) / 5) * 5)::int),
    'queue_kitchen', round(extract(epoch from x.qk) / 60)::int,
    'queue_pizza',   round(extract(epoch from x.qp) / 60)::int,
    'prep', s.prep_min)
  from settings s,
       lateral (select public.service_open_now(s.takeaway_venue, array['lunch','dinner']) as m,
                       public.service_open_now(s.takeaway_venue, array['pizzeria']) as p,
                       public.station_queue('kitchen') as qk,
                       public.station_queue('pizza') as qp) x
  where s.id = 1
$$;

-- Stato dell'ordine per l'ospite: orario stimato sempre aggiornato
create or replace function public.order_status(t uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('num', num, 'status', status, 'wait_min', wait_min,
    'ready_at', case when status in ('new','accepted') then public.order_eta(o) else ready_at end,
    'items', items, 'total', total, 'name', name, 'pitch', pitch, 'created_at', created_at,
    'reject_reason', reject_reason, 'day', day)
  from orders o where token = t and not anonymized
$$;

-- Ordini già presenti: ricalcola postazioni e stato
update public.orders set items = items where status in ('new','accepted','ready');

revoke execute on function public.station_queue(text), public.order_eta(public.orders), public.orders_sync(),
  public.order_line(bigint, int, boolean, boolean) from public, anon, authenticated;
revoke execute on function public.station_step(bigint, text, text), public.bar_order(jsonb) from public, anon;
grant execute on function public.station_step(bigint, text, text), public.bar_order(jsonb) to authenticated;
grant execute on function public.takeaway_state(), public.place_order(jsonb), public.order_status(uuid) to anon, authenticated;

-- Statistiche dei tempi dell'asporto (solo admin): minuti medi
create or replace function public.takeaway_times(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_build_object(
    'queue_kitchen', round(extract(epoch from avg(kitchen_start - created_at)) / 60),
    'prep_kitchen',  round(extract(epoch from avg(kitchen_ready - kitchen_start)) / 60),
    'queue_pizza',   round(extract(epoch from avg(pizza_start - created_at)) / 60),
    'prep_pizza',    round(extract(epoch from avg(pizza_ready - pizza_start)) / 60),
    'to_ready',      round(extract(epoch from avg(greatest(kitchen_ready, pizza_ready) - created_at)) / 60),
    'to_delivered',  round(extract(epoch from avg(delivered_at - created_at)) / 60),
    'portal', count(*) filter (where source = 'portal'),
    'bar',    count(*) filter (where source = 'bar'))
   from orders where day between p_from and p_to and status in ('accepted','ready','collected'));
end $$;
revoke execute on function public.takeaway_times(date, date) from public, anon;
grant execute on function public.takeaway_times(date, date) to authenticated;


-- =====================================================================
--  20/12/2026 – Attesa calcolata su piatti e coda (richiesta di Giulia)
--  Per ogni postazione (cucina, pizzeria):
--   - durata di un ordine secondo quanti piatti ha per quella postazione
--     (fasce modificabili in admin: 1–3 piatti 10 min, 4–8 15 min, oltre 20 min)
--   - coda: gli ordini si preparano in ordine d'arrivo; la pizzeria ne lavora
--     più insieme finché ci stanno nel forno (10 pizze), la cucina N ordini
--     alla volta (1). Per quelli già iniziati conta solo il tempo che manca.
--   - ordine misto: vale la postazione più lenta.
--  Solo aggiunte.
-- =====================================================================

alter table public.settings add column if not exists prep_bands jsonb not null default '[[3,10],[8,15],[null,20]]';
alter table public.settings add column if not exists pizza_capacity int not null default 10;
alter table public.settings add column if not exists kitchen_parallel int not null default 1;
alter table public.settings drop constraint if exists settings_pizza_capacity_check;
alter table public.settings add constraint settings_pizza_capacity_check check (pizza_capacity between 1 and 60);
alter table public.settings drop constraint if exists settings_kitchen_parallel_check;
alter table public.settings add constraint settings_kitchen_parallel_check check (kitchen_parallel between 1 and 20);

-- minuti di preparazione per n piatti, secondo le fasce [[fino a, minuti], ...]
create or replace function public.prep_for(n int) returns interval
language plpgsql stable security definer set search_path = public as $$
declare b jsonb; m int;
begin
  for b in select * from jsonb_array_elements((select prep_bands from settings where id = 1)) loop
    m := (b->>1)::int;
    if b->>0 is null or n <= (b->>0)::int then return make_interval(mins => m); end if;
  end loop;
  return make_interval(mins => coalesce(m, 10));
end $$;

-- piatti di un ordine per una postazione
create or replace function public.station_qty(items jsonb, p_station text) returns int
language sql immutable as $$
  select coalesce(sum((l->>'qty')::int), 0)::int from jsonb_array_elements(items) l
   where coalesce(l->>'st', 'kitchen') = p_station
$$;

-- Piano di una postazione: per ogni ordine aperto l'ora in cui sarà pronta la sua parte.
-- p_extra > 0 aggiunge in fondo un ordine ipotetico con quei piatti (riga con id null).
create or replace function public.station_plan(p_station text, p_extra int default 0)
returns table(id bigint, eta timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  cap int; used int := 0; ends timestamptz[] := '{}'; ws int[] := '{}';
  t timestamptz := now(); r record; w int; e timestamptz; i int; k int;
begin
  select case when p_station = 'pizza' then pizza_capacity else kitchen_parallel end into cap from settings where settings.id = 1;
  cap := greatest(coalesce(cap, 1), 1);
  -- già in preparazione: occupano il posto fino alla fine prevista
  for r in select o.id, public.station_qty(o.items, p_station) n,
                  case when p_station = 'pizza' then o.pizza_start else o.kitchen_start end s
             from orders o
            where o.day >= rome_today() - 1 and o.status in ('new','accepted')
              and case when p_station = 'pizza' then o.needs_pizza and o.pizza_start is not null and o.pizza_ready is null
                       else o.needs_kitchen and o.kitchen_start is not null and o.kitchen_ready is null end
            order by s loop
    w := case when p_station = 'pizza' then least(greatest(r.n, 1), cap) else 1 end;
    e := greatest(r.s + public.prep_for(r.n), now() + interval '1 minute');
    ends := ends || e; ws := ws || w; used := used + w;
    id := r.id; eta := e; return next;
  end loop;
  -- in coda, in ordine d'arrivo (più l'eventuale ordine ipotetico in fondo)
  for r in select * from (
             select o.id, public.station_qty(o.items, p_station) n, o.created_at c
               from orders o
              where o.day >= rome_today() - 1 and o.status in ('new','accepted')
                and case when p_station = 'pizza' then o.needs_pizza and o.pizza_start is null
                         else o.needs_kitchen and o.kitchen_start is null end
             union all
             select null::bigint, p_extra, 'infinity'::timestamptz where p_extra > 0) q
            order by q.c, q.id loop
    w := case when p_station = 'pizza' then least(greatest(r.n, 1), cap) else 1 end;
    -- aspetta che si liberi abbastanza posto (forno o cuochi)
    while used + w > cap and coalesce(array_length(ends, 1), 0) > 0 loop
      k := 1;
      for i in 2 .. array_length(ends, 1) loop if ends[i] < ends[k] then k := i; end if; end loop;
      t := greatest(t, ends[k]); used := used - ws[k];
      ends := ends[1:k-1] || ends[k+1:]; ws := ws[1:k-1] || ws[k+1:];
    end loop;
    e := t + public.prep_for(r.n);
    ends := ends || e; ws := ws || w; used := used + w;
    id := r.id; eta := e; return next;
  end loop;
end $$;

-- Orario stimato di un ordine: la postazione più lenta
create or replace function public.order_eta(o public.orders) returns timestamptz
language plpgsql stable security definer set search_path = public as $$
declare r timestamptz := o.created_at; t timestamptz;
begin
  if o.needs_kitchen then
    if o.kitchen_ready is not null then t := o.kitchen_ready;
    else select p.eta into t from public.station_plan('kitchen') p where p.id = o.id; end if;
    r := greatest(r, coalesce(t, now() + public.prep_for(public.station_qty(o.items, 'kitchen'))));
  end if;
  if o.needs_pizza then
    if o.pizza_ready is not null then t := o.pizza_ready;
    else select p.eta into t from public.station_plan('pizza') p where p.id = o.id; end if;
    r := greatest(r, coalesce(t, now() + public.prep_for(public.station_qty(o.items, 'pizza'))));
  end if;
  return r;
end $$;

-- Ordine nuovo (ancora non in tabella): in fondo alla coda delle sue postazioni
create or replace function public.new_order_eta(items jsonb) returns timestamptz
language plpgsql stable security definer set search_path = public as $$
declare r timestamptz := now(); t timestamptz; n int; s text;
begin
  foreach s in array array['kitchen','pizza'] loop
    n := public.station_qty(items, s);
    if n > 0 then
      select p.eta into t from public.station_plan(s, n) p where p.id is null;
      r := greatest(r, t);
    end if;
  end loop;
  return r;
end $$;

-- Il trigger: all'arrivo stima con la coda; quando è pronto, l'ora vera
create or replace function public.orders_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.needs_kitchen := exists (select 1 from jsonb_array_elements(new.items) l where coalesce(l->>'st', 'kitchen') = 'kitchen');
  new.needs_pizza   := exists (select 1 from jsonb_array_elements(new.items) l where l->>'st' = 'pizza');
  if new.kitchen_ready is not null and new.kitchen_start is null then new.kitchen_start := new.kitchen_ready; end if;
  if new.pizza_ready   is not null and new.pizza_start   is null then new.pizza_start   := new.pizza_ready;   end if;
  if new.status in ('new','accepted','ready') then
    if (not new.needs_kitchen or new.kitchen_ready is not null) and (not new.needs_pizza or new.pizza_ready is not null) then
      new.status := 'ready';
      new.ready_at := coalesce(greatest(new.kitchen_ready, new.pizza_ready), now());
    elsif new.kitchen_start is not null or new.pizza_start is not null then
      new.status := 'accepted';
    else
      new.status := 'new';
    end if;
    if tg_op = 'INSERT' then
      new.ready_at := public.new_order_eta(new.items);
      new.wait_min := ceil(extract(epoch from new.ready_at - new.created_at) / 60)::int;
    end if;
  end if;
  if new.status = 'collected' and (tg_op = 'INSERT' or old.status is distinct from 'collected') then
    new.delivered_at := now();
  end if;
  new.updated_at := now();
  return new;
end $$;

-- Orari stimati di tutti gli ordini aperti, per i tablet
create or replace function public.order_etas() returns table(id bigint, eta timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select o.id, public.order_eta(o) from orders o
    where o.day >= rome_today() - 1 and o.status in ('new','accepted');
end $$;

-- Stima per il carrello dell'ospite (minuti, arrotondati a 5)
create or replace function public.takeaway_estimate(p jsonb) returns int
language plpgsql stable security definer set search_path = public as $$
declare items jsonb := '[]'; it jsonb; st text;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 30 then return null; end if;
  for it in select * from jsonb_array_elements(p) loop
    select sec.station into st from menu_items i join menu_sections sec on sec.id = i.section_id where i.id = (it->>'id')::bigint;
    if found then items := items || jsonb_build_object('st', st, 'qty', least(greatest(coalesce((it->>'qty')::int, 1), 1), 20)); end if;
  end loop;
  if jsonb_array_length(items) = 0 then return null; end if;
  return (ceil(extract(epoch from public.new_order_eta(items) - now()) / 60 / 5) * 5)::int;
end $$;

-- Stato asporto: attesa per un ordine piccolo (1 piatto) messo in fondo alla coda
create or replace function public.takeaway_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'open', s.takeaway_open and (x.m or x.p),
    'paused', not s.takeaway_open,
    'venue_open', x.m or x.p,
    'pizza_only', x.p and not x.m,
    'wait', (ceil(extract(epoch from (case when x.p and not x.m then x.ep else greatest(x.ek, x.ep) end) - now()) / 60 / 5) * 5)::int,
    'wait_kitchen', (ceil(extract(epoch from x.ek - now()) / 60 / 5) * 5)::int,
    'wait_pizza',   (ceil(extract(epoch from x.ep - now()) / 60 / 5) * 5)::int,
    'queue_kitchen', (select count(*) from public.station_plan('kitchen')),
    'queue_pizza',   (select count(*) from public.station_plan('pizza')),
    'prep', s.prep_bands)
  from settings s,
       lateral (select public.service_open_now(s.takeaway_venue, array['lunch','dinner']) as m,
                       public.service_open_now(s.takeaway_venue, array['pizzeria']) as p,
                       (select eta from public.station_plan('kitchen', 1) where id is null) as ek,
                       (select eta from public.station_plan('pizza', 1) where id is null) as ep) x
  where s.id = 1
$$;

revoke execute on function public.prep_for(int), public.station_plan(text, int), public.new_order_eta(jsonb)
  from public, anon, authenticated;
revoke execute on function public.order_etas() from public, anon;
grant execute on function public.order_etas() to authenticated;
grant execute on function public.takeaway_estimate(jsonb), public.takeaway_state() to anon, authenticated;
