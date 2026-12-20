-- Test attesa su piatti e coda: forno da 10 pizze, cucina 1 ordine alla volta
begin;
delete from orders;
insert into orders (num, items, total, created_at) values
 (1, '[{"st":"pizza","qty":2,"price":8}]', 16, now() - interval '5 min'),
 (2, '[{"st":"pizza","qty":3,"price":8}]', 24, now() - interval '4 min'),
 (3, '[{"st":"pizza","qty":3,"price":8}]', 24, now() - interval '3 min'),
 (4, '[{"st":"pizza","qty":5,"price":8}]', 40, now() - interval '2 min'),
 (5, '[{"st":"kitchen","qty":3,"price":8}]', 24, now() - interval '5 min'),
 (6, '[{"st":"kitchen","qty":5,"price":8}]', 40, now() - interval '4 min'),
 (7, '[{"st":"kitchen","qty":1,"price":8},{"st":"pizza","qty":1,"price":8}]', 16, now() - interval '1 min');
update orders set pizza_start = now() where num = 1;
update orders set kitchen_start = now() where num = 5;
select 'minuti', num, status, round(extract(epoch from order_eta(o) - now())/60) from orders o order by num;
select 'fasce', extract(epoch from prep_for(1))/60, extract(epoch from prep_for(4))/60, extract(epoch from prep_for(9))/60;
select 'stato', takeaway_state()->>'wait_pizza', takeaway_state()->>'wait_kitchen';
set local role anon;
select 'stima carrello 2 pizze', takeaway_estimate((select jsonb_agg(jsonb_build_object('id', i.id, 'qty', 2)) from (select 1) x, lateral (select i.id from menu_items i join menu_sections s on s.id=i.section_id where s.station='pizza' limit 1) i));
rollback;
