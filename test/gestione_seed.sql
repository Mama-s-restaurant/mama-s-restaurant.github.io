-- Dati FINTI per provare la Gestione in locale: utenti, corrispettivi 2026 e 2027 inventati
insert into auth.users(id,email,pw) values ('aaaaaaaa-0000-0000-0000-000000000001','gestione@x.it','password1'),('aaaaaaaa-0000-0000-0000-000000000002','admin@x.it','password1') on conflict do nothing;
insert into profiles(user_id,display_name,role,email) select id,split_part(email,'@',1),'admin',email from auth.users where email in ('gestione@x.it','admin@x.it') on conflict do nothing;
insert into gestione_access(user_id) values ('aaaaaaaa-0000-0000-0000-000000000001');
update venues set season_from='2027-03-18', season_to='2027-10-15';
insert into gst_takings(day,venue,iva10,iva4,iva5,iva22,invoiced)
  select d, v, case when v='market' then 300+(extract(doy from d)::int*37)%400 else 1500+(extract(doy from d)::int*53)%2500 end, case when v='market' then 180.55 else 0 end, case when v='market' and extract(day from d)=3 then 1.8 else 0 end, case when v='market' then 410.2 else 0 end, case when v='bar_rest' and extract(day from d)=10 then 110 else 0 end
  from generate_series(date '2026-03-26', date '2026-09-30', '1 day') d, unnest(array['bar_rest','market']) v;
insert into gst_takings(day,venue,iva10,iva4,iva22)
  select d, v, case v when 'market' then 320 when 'rest' then 1700+(extract(doy from d)::int*53)%1900 when 'river' then 640.5 else 380 end, case when v='market' then 190.35 else 0 end, case when v='market' then 420.1 else 0 end
  from generate_series(date '2027-03-18', date '2027-06-09', '1 day') d, unnest(array['rest','river','pool','market']) v where d <> '2027-05-04' and (v<>'pool' or d >= '2027-05-01');
