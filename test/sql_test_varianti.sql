-- Test varianti asporto: prezzi calcolati dal server e richieste non valide rifiutate
\set ON_ERROR_STOP on
begin;
delete from orders;
create temp table x as select
  (select i.id from menu_items i join menu_sections s on s.id = i.section_id where s.venue = 'rest' and i.name->>'it' = 'Margherita') marg,
  (select i.id from menu_items i join menu_sections s on s.id = i.section_id where s.venue = 'rest' and i.name->>'it' = 'Tagliata') tagl,
  (select id from ingredients where name->>'it' = 'Basilico') bas, (select id from ingredients where name->>'it' = 'Funghi') fun,
  (select id from ingredients where name->>'it' = 'Mozzarella di bufala') buf, (select id from ingredients where name->>'it' = 'Tonno') ton;
update ingredients set price = 2 where id = (select buf from x);
update ingredients set available = false where id = (select ton from x);
do $$ declare r x; l jsonb; o jsonb; c text; e text; begin
  select * into r from x;
  l := order_line_var(jsonb_build_object('id', r.marg, 'qty', 2), true, true);
  assert (l->>'price')::numeric = 8 and not l ? 'plus', 'riga semplice invariata';
  l := order_line_var(jsonb_build_object('id', r.marg, 'qty', 2, 'minus', jsonb_build_array(r.bas)), true, true);
  assert (l->>'price')::numeric = 8 and l->'minus'->0->'name'->>'it' = 'Basilico', 'togliere non cambia il prezzo';
  l := order_line_var(jsonb_build_object('id', r.marg, 'qty', 1, 'minus', jsonb_build_array(r.bas), 'plus', jsonb_build_array(r.fun, r.buf, r.fun)), true, true);
  assert (l->>'price')::numeric = 11 and (l->>'base')::numeric = 8 and jsonb_array_length(l->'plus') = 2, 'aggiunte 1 + 2, doppioni ignorati: ' || l::text;
  assert l->>'st' = 'pizza', 'postazione';
  -- non validi: tolto ciò che non c'è, tolto e aggiunto insieme, finito, sezione sbagliata, inesistente
  foreach c in array array[
    jsonb_build_object('id', r.marg, 'qty', 1, 'minus', jsonb_build_array(r.fun))::text,
    jsonb_build_object('id', r.marg, 'qty', 1, 'minus', jsonb_build_array(r.bas), 'plus', jsonb_build_array(r.bas))::text,
    jsonb_build_object('id', r.marg, 'qty', 1, 'plus', jsonb_build_array(r.ton))::text,
    jsonb_build_object('id', r.tagl, 'qty', 1, 'plus', jsonb_build_array(r.fun))::text,
    jsonb_build_object('id', r.marg, 'qty', 1, 'plus', jsonb_build_array(999999))::text,
    jsonb_build_object('id', r.marg, 'qty', 1, 'plus', 'x')::text] loop
    e := null;
    begin perform order_line_var(c::jsonb, true, true); exception when others then e := sqlerrm; end;
    assert e ~ 'item_not_orderable|extra_sold_out', 'doveva essere rifiutata: ' || c || ' -> ' || coalesce(e, 'accettata');
  end loop;
  delete from ingredients where id = r.bas;
  assert not (select r.bas = any(ingredients) from menu_items where id = r.marg), 'eliminato anche dal piatto';
end $$;
-- permessi: l'ospite legge gli ingredienti ma non li cambia e non chiama le funzioni interne
set local role anon;
select 'anon legge', count(*) > 0 from ingredients;
do $$ begin
  begin update ingredients set price = 0; assert false, 'anon non deve scrivere'; exception when insufficient_privilege then null; end;
  begin perform order_line_var('{"id":1,"qty":1}', true, true); assert false, 'funzione interna'; exception when insufficient_privilege then null; end;
  begin perform set_ingredient_available(1, false); assert false, 'solo staff'; exception when insufficient_privilege then null; end;
end $$;
rollback;
\echo varianti ok
