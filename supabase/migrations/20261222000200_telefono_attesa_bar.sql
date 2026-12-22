-- =====================================================================
--  22/12/2026 – Asporto: telefono obbligatorio e attesa corretta dal bar (richiesta di Giulia)
--   - ordini e prenotazioni dal portale: telefono obbligatorio, salvato in formato
--     internazionale (+39…), pronto per un futuro invio dei messaggi su WhatsApp;
--   - il bar può scrivere a mano i minuti d'attesa mostrati prima dell'ordine:
--     valgono per quel giorno o finché non si torna al calcolo automatico.
--     Chi ordina con l'attesa a mano vede lo stesso orario anche dopo l'invio.
--  Solo aggiunte.
-- =====================================================================

alter table public.settings add column if not exists wait_manual int;
alter table public.settings add column if not exists wait_manual_at timestamptz;
alter table public.settings drop constraint if exists settings_wait_manual_check;
alter table public.settings add constraint settings_wait_manual_check check (wait_manual between 5 and 180);
-- orario promesso al cliente quando l'attesa è impostata a mano
alter table public.orders add column if not exists promised_at timestamptz;

-- "+39 333 12 34 567", "0039333…" -> "+393331234567"; null se non è un numero internazionale
create or replace function public.norm_phone(t text) returns text
language sql immutable set search_path = '' as $$
  select case when x ~ '^\+[1-9][0-9]{6,14}$' then x end
    from (select regexp_replace(regexp_replace(left(coalesce(t, ''), 40), '[^0-9+]', '', 'g'), '^00', '+') as x) q
$$;

create or replace function public.place_order(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  s settings; m boolean; pz boolean; it jsonb; ln jsonb; lines jsonb := '[]'; tot numeric := 0; n int; o orders;
  v_name text := left(trim(coalesce(p->>'name','')), 60);
  v_pitch text := upper(left(trim(coalesce(p->>'pitch','')), 12));
  v_phone text := public.norm_phone(p->>'phone');
  v_lang text := coalesce(nullif(p->>'lang',''), 'it');
begin
  select * into s from settings where id = 1;
  if not s.takeaway_open then raise exception 'takeaway_paused' using errcode = 'P0001'; end if;
  m  := public.service_open_now(s.takeaway_venue, array['lunch','dinner']);
  pz := public.service_open_now(s.takeaway_venue, array['pizzeria']);
  if not (m or pz) then raise exception 'takeaway_closed' using errcode = 'P0001'; end if;
  if length(v_name) < 2 then raise exception 'name_required' using errcode = 'P0001'; end if;
  if length(v_pitch) < 1 then raise exception 'pitch_required' using errcode = 'P0001'; end if;
  if trim(coalesce(p->>'phone','')) = '' then raise exception 'phone_required' using errcode = 'P0001'; end if;
  if v_phone is null then raise exception 'phone_bad' using errcode = 'P0001'; end if;
  if coalesce((p->>'consent')::boolean, false) is not true then raise exception 'consent_required' using errcode = 'P0001'; end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 or jsonb_array_length(p->'items') > 30 then
    raise exception 'empty_order' using errcode = 'P0001';
  end if;
  if (select count(*) from orders where day = rome_today() and pitch = v_pitch and status in ('new','accepted','ready'))
       >= s.max_open_orders_per_pitch then
    raise exception 'too_many_orders' using errcode = 'P0001';
  end if;

  for it in select * from jsonb_array_elements(p->'items') loop
    ln := public.order_line_var(it, false, m);
    lines := lines || ln;
    tot := tot + (ln->>'qty')::int * (ln->>'price')::numeric;
  end loop;

  perform pg_advisory_xact_lock(hashtext('orders_num'));
  select coalesce(max(num), 0) + 1 into n from orders where day = rome_today();

  insert into orders (num, name, pitch, phone, notes, lang, items, total, source)
  values (n, v_name, v_pitch, v_phone,
          nullif(left(trim(coalesce(p->>'notes','')), 400), ''), v_lang, lines, tot, 'portal')
  returning * into o;

  return jsonb_build_object('token', o.token, 'num', o.num);
end $$;

create or replace function public.book_table(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v venues; b jsonb; slots jsonb; sv jsonb; sl jsonb; ok boolean := false; r reservations;
  v_day date := (p->>'day')::date; v_time text := p->>'time'; v_service text := p->>'service';
  v_people int := (p->>'people')::int;
  v_name text := left(trim(coalesce(p->>'name','')), 60);
  v_pitch text := upper(left(trim(coalesce(p->>'pitch','')), 12));
  v_phone text := public.norm_phone(p->>'phone');
  auto_max int; st text;
begin
  select * into v from venues where id = p->>'venue';
  if not found then raise exception 'venue_not_found' using errcode = 'P0001'; end if;
  b := v.booking;
  if length(v_name) < 2 then raise exception 'name_required' using errcode = 'P0001'; end if;
  if length(v_pitch) < 1 then raise exception 'pitch_required' using errcode = 'P0001'; end if;
  if trim(coalesce(p->>'phone','')) = '' then raise exception 'phone_required' using errcode = 'P0001'; end if;
  if v_phone is null then raise exception 'phone_bad' using errcode = 'P0001'; end if;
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
          v_phone,
          nullif(left(trim(coalesce(p->>'notes','')), 400), ''),
          coalesce(nullif(p->>'lang',''), 'it'), st)
  returning * into r;
  return jsonb_build_object('token', r.token, 'status', r.status);
end $$;

-- Minuti impostati a mano dal bar, solo se di oggi
create or replace function public.manual_wait() returns int
language sql stable security definer set search_path = public as $$
  select wait_manual from settings where id = 1
     and (wait_manual_at at time zone 'Europe/Rome')::date = rome_today()
$$;

-- Con l'attesa a mano: i minuti del bar valgono per un ordine piccolo; uno più grande
-- aggiunge la differenza calcolata. Null = calcolo automatico.
create or replace function public.manual_eta(items jsonb) returns timestamptz
language plpgsql stable security definer set search_path = public as $$
declare m int := public.manual_wait(); mini jsonb;
begin
  if m is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('st', s, 'qty', 1)), '[]') into mini
    from (select distinct coalesce(l->>'st', 'kitchen') s from jsonb_array_elements(items) l) q;
  return now() + make_interval(mins => m) + (public.new_order_eta(items) - public.new_order_eta(mini));
end $$;

-- Bar: cambia i minuti mostrati (null = torna al calcolo automatico)
create or replace function public.set_wait(p_min int) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  update settings set wait_manual = greatest(5, least(180, p_min)),
                      wait_manual_at = case when p_min is null then null else now() end
   where id = 1;
end $$;

-- Orario stimato: l'orario promesso vale finché non è passato, poi conta il calcolo
create or replace function public.order_eta(o public.orders) returns timestamptz
language plpgsql stable security definer set search_path = public as $$
declare r timestamptz := o.created_at; t timestamptz;
begin
  if o.promised_at > now() then return o.promised_at; end if;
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
      new.promised_at := public.manual_eta(new.items);
      new.ready_at := coalesce(new.promised_at, public.new_order_eta(new.items));
      new.wait_min := ceil(extract(epoch from new.ready_at - new.created_at) / 60)::int;
    end if;
  end if;
  if new.status = 'collected' and (tg_op = 'INSERT' or old.status is distinct from 'collected') then
    new.delivered_at := now();
  end if;
  new.updated_at := now();
  return new;
end $$;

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
  return (ceil(extract(epoch from coalesce(public.manual_eta(items), public.new_order_eta(items)) - now()) / 60 / 5) * 5)::int;
end $$;

create or replace function public.takeaway_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'open', s.takeaway_open and (x.m or x.p),
    'paused', not s.takeaway_open,
    'venue_open', x.m or x.p,
    'pizza_only', x.p and not x.m,
    'wait', coalesce(public.manual_wait(), x.auto),
    'wait_auto', x.auto,
    'manual', public.manual_wait() is not null,
    'manual_at', case when public.manual_wait() is not null then s.wait_manual_at end,
    'wait_kitchen', (ceil(extract(epoch from x.ek - now()) / 60 / 5) * 5)::int,
    'wait_pizza',   (ceil(extract(epoch from x.ep - now()) / 60 / 5) * 5)::int,
    'queue_kitchen', (select count(*) from public.station_plan('kitchen')),
    'queue_pizza',   (select count(*) from public.station_plan('pizza')),
    'prep', s.prep_bands)
  from settings s,
       lateral (select y.*, (ceil(extract(epoch from (case when y.p and not y.m then y.ep else greatest(y.ek, y.ep) end) - now()) / 60 / 5) * 5)::int as auto
                  from (select public.service_open_now(s.takeaway_venue, array['lunch','dinner']) as m,
                       public.service_open_now(s.takeaway_venue, array['pizzeria']) as p,
                       (select eta from public.station_plan('kitchen', 1) where id is null) as ek,
                       (select eta from public.station_plan('pizza', 1) where id is null) as ep) y) x
  where s.id = 1
$$;

revoke execute on function public.manual_wait(), public.manual_eta(jsonb), public.order_eta(public.orders), public.orders_sync()
  from public, anon, authenticated;
revoke execute on function public.set_wait(int) from public, anon;
grant execute on function public.set_wait(int) to authenticated;
grant execute on function public.place_order(jsonb), public.book_table(jsonb), public.takeaway_estimate(jsonb), public.takeaway_state() to anon, authenticated;
