-- =====================================================================
--  22/12/2026 – Varianti ingredienti nell'asporto (richiesta di Giulia)
--   - ogni piatto ha i suoi ingredienti: l'ospite può toglierli, il prezzo non cambia
--   - ogni ingrediente ha un prezzo (di solito 1 €) e le sezioni in cui si può aggiungere
--   - il prezzo lo calcola sempre il server; sull'ordine restano scritti nomi e prezzi del momento
--  Solo aggiunte: gli ordini senza varianti funzionano come prima.
-- =====================================================================

create table if not exists public.ingredients (
  id         bigint generated always as identity primary key,
  name       jsonb not null default '{}',
  price      numeric(6,2) not null default 1 check (price >= 0 and price <= 50),  -- costo come aggiunta
  allergens  smallint[] not null default '{}',
  add_to     bigint[] not null default '{}',      -- sezioni di menu in cui si può aggiungere
  available  boolean not null default true,       -- false = finito: non si può aggiungere
  sort       int not null default 0,
  updated_at timestamptz not null default now()
);
-- ingredienti di partenza del piatto, nell'ordine in cui si leggono
alter table public.menu_items add column if not exists ingredients bigint[] not null default '{}';

drop trigger if exists touch on public.ingredients;
create trigger touch before update on public.ingredients for each row execute function public.touch_updated_at();

alter table public.ingredients enable row level security;
drop policy if exists read_all on public.ingredients;
create policy read_all on public.ingredients for select using (true);
drop policy if exists admin_write on public.ingredients;
create policy admin_write on public.ingredients for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.ingredients from anon, authenticated;
grant select on public.ingredients to anon, authenticated;
grant insert, update, delete on public.ingredients to authenticated;

-- ingrediente eliminato: sparisce anche dai piatti
create or replace function public.ingredient_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update menu_items set ingredients = array_remove(ingredients, old.id) where old.id = any(ingredients);
  return old;
end $$;
drop trigger if exists ingredient_gone on public.ingredients;
create trigger ingredient_gone after delete on public.ingredients for each row execute function public.ingredient_gone();

-- Staff: ingrediente finito / di nuovo disponibile
create or replace function public.set_ingredient_available(p_id bigint, p_available boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  update ingredients set available = p_available where id = p_id;
end $$;

-- Riga dell'ordine con le varianti: {"id":11,"qty":1,"minus":[ids],"plus":[ids]}
-- "price" è il prezzo di un pezzo con le aggiunte; "base" quello del piatto senza.
create or replace function public.order_line_var(it jsonb, p_bar boolean, p_minutes_ok boolean) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  ln jsonb; mi record; a_minus bigint[]; a_plus bigint[]; j_minus jsonb; j_plus jsonb; n int; extra numeric; gone bigint;
begin
  ln := public.order_line((it->>'id')::bigint, (it->>'qty')::int, p_bar, p_minutes_ok);
  if jsonb_typeof(coalesce(it->'minus', '[]')) <> 'array' or jsonb_typeof(coalesce(it->'plus', '[]')) <> 'array'
     or jsonb_array_length(coalesce(it->'minus', '[]')) > 30 or jsonb_array_length(coalesce(it->'plus', '[]')) > 15 then
    raise exception 'item_not_orderable' using errcode = 'P0001';
  end if;
  select coalesce(array_agg(distinct x::bigint), '{}') into a_minus from jsonb_array_elements_text(coalesce(it->'minus', '[]')) x;
  select coalesce(array_agg(distinct x::bigint), '{}') into a_plus  from jsonb_array_elements_text(coalesce(it->'plus', '[]')) x;
  if cardinality(a_minus) = 0 and cardinality(a_plus) = 0 then return ln; end if;

  select i.section_id, i.ingredients into mi from menu_items i where i.id = (it->>'id')::bigint;
  -- si toglie solo ciò che c'è nel piatto, e non si toglie e aggiunge la stessa cosa
  if not (a_minus <@ mi.ingredients) or a_minus && a_plus then raise exception 'item_not_orderable' using errcode = 'P0001'; end if;
  select g.id into gone from ingredients g where g.id = any(a_plus) and not g.available limit 1;
  if gone is not null then raise exception 'extra_sold_out:%', gone using errcode = 'P0001'; end if;

  select count(*), coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) order by g.sort, g.id), '[]')
    into n, j_minus from ingredients g where g.id = any(a_minus);
  if n <> cardinality(a_minus) then raise exception 'item_not_orderable' using errcode = 'P0001'; end if;
  select count(*), coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'price', g.price) order by g.sort, g.id), '[]'), coalesce(sum(g.price), 0)
    into n, j_plus, extra from ingredients g where g.id = any(a_plus) and mi.section_id = any(g.add_to);
  if n <> cardinality(a_plus) then raise exception 'item_not_orderable' using errcode = 'P0001'; end if;

  return ln || jsonb_build_object('minus', j_minus, 'plus', j_plus, 'base', ln->'price', 'price', (ln->>'price')::numeric + extra);
end $$;

-- Ordine dal portale e ordine al banco: come prima, con le varianti su ogni riga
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
    ln := public.order_line_var(it, false, m);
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

create or replace function public.bar_order(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare it jsonb; ln jsonb; lines jsonb := '[]'; tot numeric := 0; n int; o orders;
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 or jsonb_array_length(p->'items') > 40 then
    raise exception 'empty_order' using errcode = 'P0001';
  end if;
  for it in select * from jsonb_array_elements(p->'items') loop
    ln := public.order_line_var(it, true, true);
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

revoke execute on function public.order_line_var(jsonb, boolean, boolean), public.ingredient_gone() from public, anon, authenticated;
revoke execute on function public.set_ingredient_available(bigint, boolean) from public, anon;
grant execute on function public.set_ingredient_available(bigint, boolean) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.ingredients; exception when duplicate_object then null; end;
  end if;
end $$;

-- ---------------------------------------------------------------------
--  Ingredienti di partenza, dai menu 2020 e 2021 del Restaurant ("ogni ingrediente extra € 1").
--  Si aggiungono alle pizze; prezzi, allergeni e sezioni si cambiano dall'admin.
-- ---------------------------------------------------------------------
insert into public.ingredients (sort, name, allergens, add_to)
select v.sort, v.name::jsonb, v.al::smallint[],
       coalesce((select array_agg(s.id) from public.menu_sections s
                  where s.venue = 'rest' and s.kind = 'menu' and s.name->>'it' = v.sec), '{}')
  from (values
 (0, '{"it": "Pomodoro", "de": "Tomaten", "nl": "Tomaat", "en": "Tomato", "fr": "Tomate"}', '{}', 'Pizze'),
 (1, '{"it": "Mozzarella", "de": "Mozzarella", "nl": "Mozzarella", "en": "Mozzarella", "fr": "Mozzarella"}', '{7}', 'Pizze'),
 (2, '{"it": "Mozzarella di bufala", "de": "Büffelmozzarella", "nl": "Buffelmozzarella", "en": "Buffalo mozzarella", "fr": "Mozzarella di bufala"}', '{7}', 'Pizze'),
 (3, '{"it": "Pomodorini", "de": "Kirschtomaten", "nl": "Kerstomaatjes", "en": "Cherry tomatoes", "fr": "Tomates cerises"}', '{}', 'Pizze'),
 (4, '{"it": "Basilico", "de": "Basilikum", "nl": "Basilicum", "en": "Basil", "fr": "Basilic"}', '{}', 'Pizze'),
 (5, '{"it": "Prosciutto cotto", "de": "Gekochter Schinken", "nl": "Gekookte ham", "en": "Cooked ham", "fr": "Jambon cuit"}', '{}', 'Pizze'),
 (6, '{"it": "Prosciutto crudo", "de": "Rohschinken", "nl": "Rauwe ham", "en": "Cured ham", "fr": "Jambon cru"}', '{}', 'Pizze'),
 (7, '{"it": "Speck", "de": "Speck", "nl": "Speck", "en": "Speck (smoked ham)", "fr": "Speck (jambon fumé)"}', '{}', 'Pizze'),
 (8, '{"it": "Salame piccante", "de": "Scharfe Salami", "nl": "Pittige salami", "en": "Spicy salami", "fr": "Salami piquant"}', '{}', 'Pizze'),
 (9, '{"it": "Salsiccia", "de": "Italienische Wurst", "nl": "Italiaanse worst", "en": "Italian sausage", "fr": "Saucisse italienne"}', '{}', 'Pizze'),
 (10, '{"it": "Wurstel", "de": "Würstchen", "nl": "Knakworst", "en": "Frankfurter", "fr": "Saucisse de Francfort"}', '{}', 'Pizze'),
 (11, '{"it": "Funghi", "de": "Pilze", "nl": "Champignons", "en": "Mushrooms", "fr": "Champignons"}', '{}', 'Pizze'),
 (12, '{"it": "Carciofi", "de": "Artischocken", "nl": "Artisjokken", "en": "Artichokes", "fr": "Artichauts"}', '{}', 'Pizze'),
 (13, '{"it": "Olive", "de": "Oliven", "nl": "Olijven", "en": "Olives", "fr": "Olives"}', '{}', 'Pizze'),
 (14, '{"it": "Cipolla", "de": "Zwiebeln", "nl": "Ui", "en": "Onion", "fr": "Oignon"}', '{}', 'Pizze'),
 (15, '{"it": "Aglio", "de": "Knoblauch", "nl": "Knoflook", "en": "Garlic", "fr": "Ail"}', '{}', 'Pizze'),
 (16, '{"it": "Origano", "de": "Oregano", "nl": "Oregano", "en": "Oregano", "fr": "Origan"}', '{}', 'Pizze'),
 (17, '{"it": "Rucola", "de": "Rucola", "nl": "Rucola", "en": "Rocket", "fr": "Roquette"}', '{}', 'Pizze'),
 (18, '{"it": "Peperoni", "de": "Paprika", "nl": "Paprika", "en": "Sweet peppers", "fr": "Poivrons"}', '{}', 'Pizze'),
 (19, '{"it": "Friarielli", "de": "Friarielli (Stängelkohl)", "nl": "Friarielli (raapstelen)", "en": "Friarielli (broccoli rabe)", "fr": "Friarielli (brocoli-rave)"}', '{}', 'Pizze'),
 (20, '{"it": "Verdure grigliate", "de": "Gegrilltes Gemüse", "nl": "Gegrilde groenten", "en": "Grilled vegetables", "fr": "Légumes grillés"}', '{}', 'Pizze'),
 (21, '{"it": "Gorgonzola", "de": "Gorgonzola", "nl": "Gorgonzola", "en": "Gorgonzola", "fr": "Gorgonzola"}', '{7}', 'Pizze'),
 (22, '{"it": "Brie", "de": "Brie", "nl": "Brie", "en": "Brie", "fr": "Brie"}', '{7}', 'Pizze'),
 (23, '{"it": "Grana", "de": "Grana (Hartkäse)", "nl": "Grana (harde kaas)", "en": "Grana cheese", "fr": "Grana (fromage)"}', '{7}', 'Pizze'),
 (24, '{"it": "Acciughe", "de": "Sardellen", "nl": "Ansjovis", "en": "Anchovies", "fr": "Anchois"}', '{4}', 'Pizze'),
 (25, '{"it": "Tonno", "de": "Thunfisch", "nl": "Tonijn", "en": "Tuna", "fr": "Thon"}', '{4}', 'Pizze'),
 (26, '{"it": "Frutti di mare", "de": "Meeresfrüchte", "nl": "Zeevruchten", "en": "Seafood", "fr": "Fruits de mer"}', '{2,14}', 'Pizze'),
 (27, '{"it": "Patatine fritte", "de": "Pommes frites", "nl": "Friet", "en": "French fries", "fr": "Frites"}', '{}', 'Pizze'),
 (28, '{"it": "Ananas", "de": "Ananas", "nl": "Ananas", "en": "Pineapple", "fr": "Ananas"}', '{}', 'Pizze'),
 (29, '{"it": "Limone", "de": "Zitrone", "nl": "Citroen", "en": "Lemon", "fr": "Citron"}', '{}', null),
 (30, '{"it": "Maionese", "de": "Mayonnaise", "nl": "Mayonaise", "en": "Mayonnaise", "fr": "Mayonnaise"}', '{3}', null),
 (31, '{"it": "Asparagi", "de": "Spargel", "nl": "Asperges", "en": "Asparagus", "fr": "Asperges"}', '{}', null),
 (32, '{"it": "Gamberi", "de": "Garnelen", "nl": "Garnalen", "en": "Prawns", "fr": "Crevettes"}', '{2}', null),
 (33, '{"it": "Cozze", "de": "Miesmuscheln", "nl": "Mosselen", "en": "Mussels", "fr": "Moules"}', '{14}', null),
 (34, '{"it": "Vongole", "de": "Venusmuscheln", "nl": "Venusschelpen", "en": "Clams", "fr": "Palourdes"}', '{14}', null),
 (35, '{"it": "Pecorino", "de": "Pecorino", "nl": "Pecorino", "en": "Pecorino cheese", "fr": "Pecorino"}', '{7}', null),
 (36, '{"it": "Pepe nero", "de": "Schwarzer Pfeffer", "nl": "Zwarte peper", "en": "Black pepper", "fr": "Poivre noir"}', '{}', null),
 (37, '{"it": "Guanciale", "de": "Guanciale (Schweinebacke)", "nl": "Guanciale (varkenswang)", "en": "Guanciale (cured pork cheek)", "fr": "Guanciale (joue de porc)"}', '{}', null),
 (38, '{"it": "Verdure", "de": "Gemüse", "nl": "Groenten", "en": "Vegetables", "fr": "Légumes"}', '{}', null)) v(sort, name, al, sec)
 where not exists (select 1 from public.ingredients);

update public.menu_items i
   set ingredients = (select array_agg(g.id order by u.ord) from unnest(v.ings::text[]) with ordinality u(n, ord)
                        join public.ingredients g on g.name->>'it' = u.n)
  from (values
 ('Pizze', 'Margherita', '{"Pomodoro","Mozzarella","Basilico"}'),
 ('Pizze', 'Diavola', '{"Pomodoro","Mozzarella","Salame piccante"}'),
 ('Pizze', 'Prosciutto e funghi', '{"Pomodoro","Mozzarella","Prosciutto cotto","Funghi"}'),
 ('Pizze', 'Bufalina', '{"Pomodoro","Mozzarella di bufala","Pomodorini","Basilico"}'),
 ('Pizze', 'Salsiccia e friarielli', '{"Mozzarella","Salsiccia","Friarielli"}'),
 ('Antipasti', 'Sarde fritte', '{"Limone","Maionese"}'),
 ('Antipasti', 'Bruschetta', '{"Pomodoro","Basilico"}'),
 ('Primi', 'Risotto asparagi e gamberi', '{"Asparagi","Gamberi"}'),
 ('Primi', 'Gnocchi cacio e pepe', '{"Pecorino","Pepe nero"}'),
 ('Primi', 'Spaghetti frutti di mare', '{"Cozze","Vongole","Gamberi"}'),
 ('Primi', 'Spaghetti carbonara', '{"Guanciale","Pecorino"}'),
 ('Secondi', 'Tagliata', '{"Rucola","Grana"}'),
 ('Secondi', 'Branzino', '{"Verdure"}'),
 ('Secondi', 'Cheeseburger di manzo', '{"Patatine fritte"}')) v(sec, dish, ings), public.menu_sections s
 where s.id = i.section_id and s.venue = 'rest' and s.kind = 'menu' and s.name->>'it' = v.sec
   and i.name->>'it' = v.dish and i.ingredients = '{}';
