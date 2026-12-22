\set ON_ERROR_STOP 0
-- rendi il Restaurant aperto ora per i test
update venues set season_from=null, season_to=null, hours='{"1":[["00:00","23:59"]],"2":[["00:00","23:59"]],"3":[["00:00","23:59"]],"4":[["00:00","23:59"]],"5":[["00:00","23:59"]],"6":[["00:00","23:59"]],"7":[["00:00","23:59"]]}' where id in ('rest','river');
update venues set booking = jsonb_set(booking,'{services}', '[{"id":"dinner","days":[1,2,3,4,5,6,7],"slots":[{"t":"23:50","cap":6}]}]') where id='river';
insert into auth.users(id,email) values ('11111111-1111-1111-1111-111111111111','admin@x'),('22222222-2222-2222-2222-222222222222','cucina@x'),('33333333-3333-3333-3333-333333333333','nobody@x') on conflict do nothing;
insert into profiles(user_id,display_name,role) values ('11111111-1111-1111-1111-111111111111','Giulia','admin'),('22222222-2222-2222-2222-222222222222','Cucina','staff') on conflict do nothing;

set role anon;
select 'anon reads menu', count(*) from menu_items;
select 'anon reads orders (should fail)'; select * from orders;
select 'anon state', takeaway_state();
select 'order ok', place_order(jsonb_build_object('name','Lukas Weber','pitch','b 207','phone','+4915123456789','consent',true,'lang','de','items',jsonb_build_array(jsonb_build_object('id',(select id from menu_items where name->>'it'='Margherita' limit 1),'qty',2, 'price', 0.01))));
select 'no consent (fail)', place_order('{"name":"Lukas","pitch":"B1","phone":"+4915123456789","items":[{"id":1,"qty":1}]}');
select 'non takeaway item (fail)', place_order(jsonb_build_object('name','Lukas','pitch','B1','phone','+4915123456789','consent',true,'items',jsonb_build_array(jsonb_build_object('id',(select id from menu_items where name->>'it'='Crudo e melone'),'qty',1))));
select 'river slots', booking_slots('river', rome_today());
select 'book ok (pending)', book_table(jsonb_build_object('venue','river','day',rome_today(),'service','dinner','time','23:50','people',4,'name','Jan de Vries','pitch','C47','phone','+4915123456789','consent',true));
select 'book over cap (fail)', book_table(jsonb_build_object('venue','river','day',rome_today(),'service','dinner','time','23:50','people',3,'name','Anna','pitch','C48','phone','+4915123456789','consent',true));
select 'stats as anon (fail)', stats(rome_today(), rome_today());
select 'purge as anon (fail)', purge_personal_data();
select 'set avail anon (fail)', set_item_available(1,false);
select 'track', track('home','de');
reset role;

set role authenticated;
select set_config('request.jwt.claims','{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}',false);
select 'staff sees orders', num, name, pitch, total, items->0->>'price' from orders;
select 'staff updates order', count(*) from (update orders set status='accepted', wait_min=20, ready_at=now()+interval '20 min' returning 1) x;
select 'staff set sold out', set_item_available((select id from menu_items where name->>'it'='Diavola'), false);
select 'staff edit menu (0 rows)', count(*) from (update menu_items set price=1 returning 1) x;
select 'staff stats (fail)', stats(rome_today(), rome_today());
select set_config('request.jwt.claims','{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}',false);
select 'nobody sees orders (0)', count(*) from orders;
select set_config('request.jwt.claims','{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}',false);
select 'admin edit menu', count(*) from (update menu_items set sort=sort returning 1) x;
select 'admin stats', stats(rome_today()-7, rome_today());
reset role;
set role anon;
select 'sold out order (fail)', place_order(jsonb_build_object('name','Lukas','pitch','B9','phone','+4915123456789','consent',true,'items',jsonb_build_array(jsonb_build_object('id',(select id from menu_items where name->>'it'='Diavola'),'qty',1))));
select 'status', order_status((select token from orders limit 1));
reset role;
update orders set day = day - 8; update reservations set day = day - 8;
select 'purge', purge_personal_data();
select 'after purge', name, pitch, anonymized from orders;
