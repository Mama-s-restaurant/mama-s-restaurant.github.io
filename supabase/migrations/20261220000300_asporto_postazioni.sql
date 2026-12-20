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
