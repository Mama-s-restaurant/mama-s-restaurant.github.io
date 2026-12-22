-- Test asporto a postazioni (cucina/pizzeria), ordine al banco, attesa calcolata
begin;
insert into auth.users(id,email,pw) values ('22222222-2222-2222-2222-222222222222','cucina@x','pw') on conflict do nothing;
insert into profiles(user_id,display_name,role) values ('22222222-2222-2222-2222-222222222222','Cucina','staff') on conflict do nothing;
update venues set season_from = rome_today() - 1, season_to = rome_today() + 1,
  services = jsonb_build_array(jsonb_build_object('kind','dinner','hours',(select jsonb_object_agg(d::text,'[["00:00","23:59"]]'::jsonb) from generate_series(1,7) d)))
 where id = 'rest';
update settings set takeaway_open = true where id = 1;
create temp table ids as select
  (select i.id from menu_items i join menu_sections s on s.id=i.section_id where s.station='pizza' and i.takeaway and i.available limit 1) pizza,
  (select i.id from menu_items i join menu_sections s on s.id=i.section_id where s.station='kitchen' and s.venue='rest' and s.kind='menu' and i.takeaway and i.available limit 1) primo,
  (select i.id from menu_items i join menu_sections s on s.id=i.section_id where s.station='kitchen' and s.venue='rest' and s.kind='menu' and not i.takeaway limit 1) notake;
grant select on ids to anon, authenticated;
set local role anon;
select 'stato', takeaway_state()->>'wait', takeaway_state()->>'open';
select 'ordine portale', place_order(jsonb_build_object('name','Lukas','pitch','B207','phone','+4915123456789','consent',true,'items',
  jsonb_build_array(jsonb_build_object('id',(select pizza from ids),'qty',2), jsonb_build_object('id',(select primo from ids),'qty',1))))->>'num';
reset role;
select 'righe', jsonb_path_query_array(items, '$[*].st'), needs_kitchen, needs_pizza, status, wait_min from orders where num = 1 and day = rome_today();
-- anon non può usare i tasti né il banco
set local role anon;
savepoint a;
do $$ begin perform station_step(1, 'kitchen', 'start'); raise notice 'ERRORE: anon ha premuto'; exception when others then raise notice 'ok anon bloccato: %', sqlerrm; end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}',true);
select 'banco', bar_order(jsonb_build_object('items', jsonb_build_array(jsonb_build_object('id',(select notake from ids),'qty',1)), 'name','')) ->> 'num';
select 'banco righe', source, name is null, needs_kitchen, needs_pizza, status from orders where num = 2 and day = rome_today();
-- simulo: ordine 1 arrivato 12 minuti fa
reset role;
update orders set created_at = now() - interval '12 minutes' where num = 1 and day = rome_today();
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}',true);
select 'coda prima', takeaway_state()->>'queue_kitchen', takeaway_state()->>'wait';
select station_step((select id from orders where num=1 and day=rome_today()), 'kitchen', 'start');
select 'dopo inizio cucina', status, kitchen_start is not null, round(extract(epoch from ready_at - now())/60) from orders where num = 1 and day = rome_today();
select station_step((select id from orders where num=1 and day=rome_today()), 'kitchen', 'ready');
select 'cucina pronta', status from orders where num = 1 and day = rome_today();
select station_step((select id from orders where num=1 and day=rome_today()), 'pizza', 'ready');
select 'tutto pronto', status from orders where num = 1 and day = rome_today();
select station_step((select id from orders where num=1 and day=rome_today()), 'pizza', 'undo');
select 'annulla pizza', status, pizza_start is null from orders where num = 1 and day = rome_today();
select station_step((select id from orders where num=1 and day=rome_today()), 'pizza', 'ready');
update orders set status = 'collected' where num = 1 and day = rome_today();
select 'consegnato', status, delivered_at is not null from orders where num = 1 and day = rome_today();
select 'coda dopo (media 12 min in cucina)', takeaway_state()->>'queue_kitchen', takeaway_state()->>'wait';
reset role;
select set_config('test.tok', (select token::text from orders where num=1 and day=rome_today()), true);
set local role anon;
select 'ospite', order_status(current_setting('test.tok')::uuid)->>'status';
rollback;
