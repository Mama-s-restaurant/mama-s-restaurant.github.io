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
