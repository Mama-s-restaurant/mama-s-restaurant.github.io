-- Turni del personale: griglia per gli admin, turni pubblicati in sola lettura per i dipendenti.
-- Nessun nome in questo file: il repository è pubblico, i dati stanno solo nel database.

-- nuovo ruolo: vede soltanto i turni pubblicati (niente ordini né prenotazioni: is_staff() resta admin+staff)
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin','staff','dipendente'));

create table if not exists public.shift_people (
  id             bigint generated always as identity primary key,
  name           text not null,
  can            text[] not null default '{sala}',       -- cosa può coprire: sala, bar, cucina, pizzeria, market
  venue          text not null default 'rest',           -- locale proposto quando si apre una casella
  contract_hours numeric,
  extra_ok       boolean not null default false,         -- disponibile a fare ore extra
  placeholder    boolean not null default false,         -- posto ancora da assumere
  active         boolean not null default true,
  sort           int not null default 0,
  user_id        uuid unique references auth.users(id) on delete set null,
  check (cardinality(can) > 0 and can <@ array['sala','bar','cucina','pizzeria','market'])
);

create table if not exists public.shift_presets (
  id bigint generated always as identity primary key,
  label text not null,
  segs  jsonb not null,                                  -- [["07:30","14:30"]] o due fasce per lo spezzato
  sort  int not null default 0
);

-- periodi e fabbisogno: quante persone servono, per locale e fascia
create table if not exists public.shift_periods (
  id bigint generated always as identity primary key,
  name text not null, d_from date not null, d_to date not null, check (d_to >= d_from)
);
create table if not exists public.shift_needs (
  id bigint generated always as identity primary key,
  period_id bigint not null references public.shift_periods(id) on delete cascade,
  venue text not null,
  days  int[] not null default '{1,2,3,4,5,6,7}',
  t_from text not null check (t_from ~ '^[0-2]\d:[0-5]\d$'),
  t_to   text not null check (t_to ~ '^[0-2]\d:[0-5]\d$'),
  need  jsonb not null default '{}',                     -- {"any":2,"sala":1,"bar":1,"cucina":4,"pizzeria":1,"market":1}
  note  text not null default '',
  check (t_to > t_from)
);

-- un foglio = una settimana vera (week = lunedì) oppure una settimana tipo (week nullo)
create table if not exists public.shift_sheets (
  id bigint generated always as identity primary key,
  week date unique check (extract(isodow from week) = 1),
  name text not null default '',
  period_id bigint references public.shift_periods(id) on delete set null,
  dirty boolean not null default false,                  -- modifiche non ancora pubblicate
  published jsonb, published_at timestamptz,
  check (week is null or name = '')
);
create table if not exists public.shifts (
  id bigint generated always as identity primary key,
  sheet_id  bigint not null references public.shift_sheets(id) on delete cascade,
  person_id bigint not null references public.shift_people(id) on delete cascade,
  dow  int not null check (dow between 1 and 7),
  kind text not null default 'work' check (kind in ('work','rest','oncall','absent')),
  venue text, t_from text, t_to text,
  note text not null default '',                         -- motivo dell'assenza: lo vedono solo gli admin
  check (kind <> 'work' or (venue is not null and t_from ~ '^[0-2]\d:[0-5]\d$' and t_to ~ '^[0-2]\d:[0-5]\d$' and t_to > t_from))
);
create index if not exists shifts_sheet on public.shifts(sheet_id, person_id, dow);

do $$ declare t text; begin
  foreach t in array array['shift_people','shift_presets','shift_periods','shift_needs','shift_sheets','shifts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- riscrive una persona in uno o più giorni, tutto insieme
create or replace function public.shift_set(p_sheet bigint, p_person bigint, p_days int[], p_rows jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from shifts where sheet_id = p_sheet and person_id = p_person and dow = any(p_days);
  insert into shifts(sheet_id, person_id, dow, kind, venue, t_from, t_to, note)
    select p_sheet, p_person, d, r->>'kind', r->>'venue', r->>'t_from', r->>'t_to', coalesce(r->>'note', '')
      from unnest(p_days) d, jsonb_array_elements(p_rows) r;
  update shift_sheets set dirty = true where id = p_sheet;
end $$;

-- settimana nuova, vuota o copiata da un altro foglio; se esiste già ne sostituisce i turni
create or replace function public.shift_copy(p_from bigint, p_week date) returns bigint
language plpgsql security invoker set search_path = public as $$
declare sid bigint;
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into shift_sheets(week) values (p_week) on conflict (week) do update set dirty = true returning id into sid;
  if p_from is not null and p_from <> sid then
    delete from shifts where sheet_id = sid;
    -- le assenze valgono solo per la settimana in cui sono state segnate
    insert into shifts(sheet_id, person_id, dow, kind, venue, t_from, t_to, note)
      select sid, s.person_id, s.dow, s.kind, s.venue, s.t_from, s.t_to, s.note
        from shifts s join shift_people p on p.id = s.person_id
       where s.sheet_id = p_from and p.active and s.kind <> 'absent'
         -- nella settimana di apertura si saltano i giorni prima dell'inizio del primo periodo
         and p_week + s.dow - 1 >= coalesce((select min(d_from) from shift_periods where d_from <= p_week + 6), p_week);
    update shift_sheets set dirty = true where id = sid;
  end if;
  return sid;
end $$;

-- salva i turni di una settimana come nuova settimana tipo
create or replace function public.shift_save_template(p_from bigint, p_name text, p_period bigint) returns bigint
language plpgsql security invoker set search_path = public as $$
declare sid bigint;
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into shift_sheets(name, period_id) values (p_name, p_period) returning id into sid;
  insert into shifts(sheet_id, person_id, dow, kind, venue, t_from, t_to, note)
    select sid, person_id, dow, kind, venue, t_from, t_to, note from shifts where sheet_id = p_from and kind <> 'absent';
  return sid;
end $$;

-- pubblica: fotografia della settimana, senza motivi delle assenze né ore di contratto.
-- c = true sulle caselle cambiate rispetto a quanto i dipendenti avevano già visto
create or replace function public.shift_publish(p_sheet bigint) returns void
language plpgsql security invoker set search_path = public as $$
declare old jsonb;
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select published into old from shift_sheets where id = p_sheet and week is not null for update;
  if not found then raise exception 'not_a_week'; end if;
  update shift_sheets set dirty = false, published_at = now(), published = (
    with n as (
      select s.person_id p, s.dow d, jsonb_agg(jsonb_build_object('k', s.kind, 'v', s.venue, 'a', s.t_from, 'b', s.t_to) order by s.t_from, s.id) e
        from shifts s where s.sheet_id = p_sheet group by 1, 2),
    o as (select (x->>'p')::bigint p, (x->>'d')::int d, x->'e' e, coalesce((x->>'c')::boolean, false) c from jsonb_array_elements(coalesce(old, '[]')) x)
    select coalesce(jsonb_agg(jsonb_build_object('p', p, 'd', d, 'n', sp.name, 'g', sp.can[1], 's', sp.sort,
             'e', coalesce(n.e, '[]'), 'c', old is not null and (coalesce(n.e, '[]') is distinct from coalesce(o.e, '[]') or coalesce(o.c, false)))
             order by sp.sort, p, d), '[]')
      from n full join o using (p, d) join shift_people sp on sp.id = p)
  where id = p_sheet;
end $$;

-- se cambia il nome di una persona, le settimane pubblicate da oggi in poi vanno ripubblicate
create or replace function public.shift_person_renamed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update shift_sheets sh set dirty = true
   where sh.published is not null and sh.week + 6 >= rome_today()
     and exists (select 1 from shifts x where x.sheet_id = sh.id and x.person_id = new.id);
  return new;
end $$;
drop trigger if exists renamed on public.shift_people;
create trigger renamed after update on public.shift_people for each row when (old.name is distinct from new.name)
  execute function public.shift_person_renamed();

-- unica porta per i dipendenti: solo settimane pubblicate
create or replace function public.shifts_published(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(my_role(), '') not in ('admin','staff','dipendente') then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'me', (select id from shift_people where user_id = auth.uid()),
    'weeks', (select coalesce(jsonb_agg(jsonb_build_object('week', week, 'at', published_at, 'cells', published) order by week), '[]')
                from shift_sheets where week between p_from and p_to and published is not null));
end $$;

revoke execute on function public.shift_set(bigint, bigint, int[], jsonb), public.shift_copy(bigint, date),
  public.shift_save_template(bigint, text, bigint), public.shift_publish(bigint), public.shifts_published(date, date) from public, anon;
revoke execute on function public.shift_person_renamed() from public, anon, authenticated;
grant execute on function public.shift_set(bigint, bigint, int[], jsonb), public.shift_copy(bigint, date),
  public.shift_save_template(bigint, text, bigint), public.shift_publish(bigint), public.shifts_published(date, date) to authenticated;
