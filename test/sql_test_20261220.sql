-- Test della migrazione 20/12: asporto pomeridiano solo pizze, tavoli non visibili all'ospite
begin;
update venues set season_from = rome_today() - 1, season_to = rome_today() + 1,
  services = jsonb_build_array(
    jsonb_build_object('kind','lunch','hours','{}'::jsonb),
    jsonb_build_object('kind','pizzeria','from','01-01','to','12-31','hours',(select jsonb_object_agg(d::text,'[["00:00","23:59"]]'::jsonb) from generate_series(1,7) d)))
 where id = 'rest';
update settings set takeaway_open = true where id = 1;
set local role anon;
select 'state pizza_only', takeaway_state()->>'pizza_only', takeaway_state()->>'open';
select 'pizza ok', place_order(jsonb_build_object('name','Test','pitch','A1','phone','+4915123456789','consent',true,'items',
  jsonb_build_array(jsonb_build_object('id',(select i.id from menu_items i join menu_sections s on s.id=i.section_id where s.afternoon_takeaway and i.takeaway and i.available limit 1),'qty',1)))) ? 'token';
savepoint a;
do $$ begin
  perform place_order(jsonb_build_object('name','Test','pitch','A2','phone','+4915123456789','consent',true,'items',
    jsonb_build_array(jsonb_build_object('id',(select i.id from menu_items i join menu_sections s on s.id=i.section_id where not s.afternoon_takeaway and s.venue='rest' and s.kind='menu' and i.takeaway and i.available limit 1),'qty',1))));
  raise notice 'FAIL: non-pizza accepted';
exception when others then raise notice 'non-pizza refused: %', sqlerrm; end $$;
select 'guest status has no tables', (reservation_status(gen_random_uuid())) is null;
reset role;
select 'open now counts all services', venue_open_now('rest');
rollback;
-- tavoli: anon non legge reservations
set role anon;
do $$ begin perform tables from reservations limit 1; raise notice 'FAIL anon reads reservations'; exception when others then raise notice 'anon blocked: %', sqlerrm; end $$;
reset role;
