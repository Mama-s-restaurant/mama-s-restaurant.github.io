-- Test: telefono obbligatorio e attesa impostata dal bar
\set ON_ERROR_STOP on
begin;
delete from orders; update settings set wait_manual = null, wait_manual_at = null, takeaway_open = true;
update venues set season_from = null, season_to = null, services = '[{"kind":"lunch","hours":{"1":[["00:00","23:59"]],"2":[["00:00","23:59"]],"3":[["00:00","23:59"]],"4":[["00:00","23:59"]],"5":[["00:00","23:59"]],"6":[["00:00","23:59"]],"7":[["00:00","23:59"]]}}]' where id = 'rest';
insert into auth.users(id,email) values ('22222222-2222-2222-2222-222222222222','cucina@x') on conflict do nothing;
insert into profiles(user_id,display_name,role) values ('22222222-2222-2222-2222-222222222222','Cucina','staff') on conflict do nothing;
do $$ declare p jsonb; r jsonb; e text; o orders; pz bigint; it jsonb; a int; begin
  assert norm_phone('0039 333-123 45 67') = '+393331234567' and norm_phone('+49 151 23456789') = '+4915123456789', 'normalizza';
  assert norm_phone('3331234567') is null and norm_phone('ciao') is null and norm_phone(null) is null and norm_phone('+49') is null, 'scarta';
  select i.id into pz from menu_items i join menu_sections s on s.id = i.section_id where s.venue = 'rest' and i.name->>'it' = 'Margherita';
  it := jsonb_build_array(jsonb_build_object('id', pz, 'qty', 1));
  p := jsonb_build_object('name','Lukas','pitch','B1','consent',true,'items',it);
  begin perform place_order(p); e := 'accettato'; exception when others then e := sqlerrm; end; assert e = 'phone_required', e;
  begin perform place_order(p || '{"phone":"12345678"}'); e := 'accettato'; exception when others then e := sqlerrm; end; assert e = 'phone_bad', e;
  begin perform book_table('{"venue":"rest","day":"2027-05-01","service":"dinner","time":"18:00","people":2,"name":"Jan","pitch":"C1","consent":true}'); e := 'accettato'; exception when others then e := sqlerrm; end; assert e = 'phone_required', e;
  r := place_order(p || '{"phone":"0049 151 23456789"}');
  select * into o from orders where token = (r->>'token')::uuid;
  assert o.phone = '+4915123456789' and o.promised_at is null, 'salvato in formato internazionale, attesa automatica';
  delete from orders;
  -- attesa a mano
  begin perform set_wait(40); e := 'accettato'; exception when others then e := sqlerrm; end; assert e = 'forbidden', 'solo lo staff: ' || e;
  perform set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222"}', true);
  a := (takeaway_state()->>'wait')::int;
  perform set_wait(40);
  assert (takeaway_state()->>'wait')::int = 40 and (takeaway_state()->>'manual')::boolean and (takeaway_state()->>'wait_auto')::int = a, takeaway_state()::text;
  assert takeaway_estimate(it) = 40, 'carrello piccolo = minuti del bar: ' || takeaway_estimate(it);
  assert takeaway_estimate(jsonb_build_array(jsonb_build_object('id', pz, 'qty', 5))) = 45, 'carrello grande aggiunge la differenza: ' || takeaway_estimate(jsonb_build_array(jsonb_build_object('id', pz, 'qty', 5)));
  r := place_order(p || '{"phone":"+4915123456789"}');
  select * into o from orders where token = (r->>'token')::uuid;
  assert o.wait_min = 40 and (order_status(o.token)->>'ready_at')::timestamptz = now() + interval '40 min', 'dopo l''invio stesso orario';
  update orders set pizza_start = now() where id = o.id;
  assert (order_status(o.token)->>'ready_at')::timestamptz = now() + interval '40 min', 'anche in preparazione';
  update orders set promised_at = now() - interval '1 min' where id = o.id;
  assert (order_status(o.token)->>'ready_at')::timestamptz = now() + interval '10 min', 'orario passato: torna il calcolo';
  update orders set pizza_ready = now() where id = o.id;
  assert (order_status(o.token)->>'status') = 'ready' and (order_status(o.token)->>'ready_at')::timestamptz = now(), 'pronto';
  perform set_wait(2); assert (takeaway_state()->>'wait')::int = 5, 'minimo 5';
  update settings set wait_manual_at = now() - interval '1 day';
  assert not (takeaway_state()->>'manual')::boolean and manual_wait() is null, 'il giorno dopo torna automatica';
  perform set_wait(30); perform set_wait(null); assert not (takeaway_state()->>'manual')::boolean, 'ritorno al calcolo';
end $$;
rollback;
\echo telefono e attesa: tutto ok
