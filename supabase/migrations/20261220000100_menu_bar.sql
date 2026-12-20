-- Menu bar del Mama's Restaurant (sezioni kind='bar', non ordinabili da asporto). Idempotente.

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Caffetteria", "de": "Kaffeebar", "nl": "Koffie", "en": "Coffee", "fr": "Cafés"}'::jsonb, '{}'::jsonb, 0, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Caffetteria')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Caffè espresso", "de": "Espresso", "nl": "Espresso", "en": "Espresso", "fr": "Café expresso"}'::jsonb, '{}'::jsonb, 1.20, null, array[]::smallint[], false, 0),
  ('{"it": "Caffè decaffeinato", "de": "Entkoffeinierter Espresso", "nl": "Cafeïnevrije koffie", "en": "Decaffeinated coffee", "fr": "Café décaféiné"}'::jsonb, '{}'::jsonb, 1.70, null, array[]::smallint[], false, 1),
  ('{"it": "Caffè corretto", "de": "Espresso mit Schuss", "nl": "Koffie met likeur", "en": "Liqueur coffee", "fr": "Café arrosé"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 2),
  ('{"it": "Caffè americano", "de": "Filterkaffee", "nl": "Caffè americano", "en": "Americano", "fr": "Café américain"}'::jsonb, '{}'::jsonb, 1.50, null, array[]::smallint[], false, 3),
  ('{"it": "Caffè d''orzo", "de": "Gerstenkaffee", "nl": "Gerstekoffie", "en": "Barley coffee", "fr": "Café d''orge"}'::jsonb, '{}'::jsonb, 1.70, null, array[]::smallint[], false, 4),
  ('{"it": "Cappuccino", "de": "Cappuccino", "nl": "Cappuccino", "en": "Cappuccino", "fr": "Cappuccino"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 5),
  ('{"it": "Maxi cappuccino", "de": "Maxi-Cappuccino", "nl": "Maxi cappuccino", "en": "Maxi cappuccino", "fr": "Maxi cappuccino"}'::jsonb, '{"it": "Doppio cappuccino", "de": "Doppelter Cappuccino", "nl": "Dubbele cappuccino", "en": "Double cappuccino", "fr": "Double cappuccino"}'::jsonb, 5.00, null, array[]::smallint[], false, 6),
  ('{"it": "Cappuccino decaffeinato", "de": "Cappuccino koffeinfrei", "nl": "Cappuccino zonder cafeïne", "en": "Decaf cappuccino", "fr": "Cappuccino décaféiné"}'::jsonb, '{}'::jsonb, 2.50, null, array[]::smallint[], false, 7),
  ('{"it": "Caffè marocchino", "de": "Marokkanischer Kaffee", "nl": "Marokkaanse koffie", "en": "Moroccan coffee", "fr": "Café marocain"}'::jsonb, '{}'::jsonb, 2.70, null, array[]::smallint[], false, 8),
  ('{"it": "Caffè con gelato", "de": "Kaffee mit Eis", "nl": "Koffie met ijs", "en": "Coffee with ice cream", "fr": "Café avec de la glace"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 9),
  ('{"it": "Caffè shakerato", "de": "Geschüttelter Eiskaffee", "nl": "Geschudde koffie", "en": "Iced espresso", "fr": "Café frappé"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 10),
  ('{"it": "Latte macchiato", "de": "Latte macchiato", "nl": "Latte macchiato", "en": "Latte macchiato", "fr": "Latte macchiato"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 11),
  ('{"it": "Cioccolata", "de": "Schokolade", "nl": "Warme chocolademelk", "en": "Hot chocolate", "fr": "Chocolat chaud"}'::jsonb, '{}'::jsonb, 3.50, null, array[]::smallint[], false, 12),
  ('{"it": "Cioccolata con panna", "de": "Schokolade mit Sahne", "nl": "Chocolademelk met slagroom", "en": "Hot chocolate with cream", "fr": "Chocolat chaud à la crème fouettée"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 13),
  ('{"it": "Tè", "de": "Tee", "nl": "Thee", "en": "Tea", "fr": "Thé"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 14),
  ('{"it": "Camomilla", "de": "Kamillentee", "nl": "Kamillethee", "en": "Chamomile tea", "fr": "Camomille"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 15),
  ('{"it": "Infuso dolce/fruttato", "de": "Süßer/fruchtiger Aufguss", "nl": "Zoete/fruitige infusie", "en": "Sweet/fruity infusion", "fr": "Infusion douce/fruitée"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 16),
  ('{"it": "Infuso amaro/erbe", "de": "Bitterer Aufguss/Kräuter", "nl": "Bittere infusie/kruiden", "en": "Bitter/herbal infusion", "fr": "Infusion amère/aux herbes"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 17)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Bevande", "de": "Getränke", "nl": "Dranken", "en": "Drinks", "fr": "Boissons"}'::jsonb, '{}'::jsonb, 1, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Bevande')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Acqua 50 cl.", "de": "Wasser 50 cl", "nl": "Water 50 cl", "en": "Water 50 cl", "fr": "Eau 50 cl"}'::jsonb, '{}'::jsonb, 2.00, null, array[]::smallint[], false, 0),
  ('{"it": "Coca Cola", "de": "Coca Cola", "nl": "Coca Cola", "en": "Coca Cola", "fr": "Coca Cola"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 1),
  ('{"it": "Fanta", "de": "Fanta", "nl": "Fanta", "en": "Fanta", "fr": "Fanta"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 2),
  ('{"it": "Sprite", "de": "Sprite", "nl": "Sprite", "en": "Sprite", "fr": "Sprite"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 3),
  ('{"it": "Acqua tonica", "de": "Tonic Water", "nl": "Tonic", "en": "Tonic water", "fr": "Eau tonique"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 4),
  ('{"it": "Lemonsoda", "de": "Lemonsoda", "nl": "Lemonsoda", "en": "Lemonsoda", "fr": "Lemonsoda"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 5),
  ('{"it": "Tè freddo limone/pesca", "de": "Eistee Zitrone/Pfirsich", "nl": "IJsthee citroen/perzik", "en": "Iced tea lemon/peach", "fr": "Thé glacé citron/pêche"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 6),
  ('{"it": "Succhi di frutta", "de": "Fruchtsäfte", "nl": "Vruchtensappen", "en": "Fruit juices", "fr": "Jus de fruits"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 7)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Birre alla spina", "de": "Biere vom Fass", "nl": "Bier van de tap", "en": "Draught beer", "fr": "Bières à la pression"}'::jsonb, '{}'::jsonb, 2, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Birre alla spina')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Angelo Poretti 20 cl.", "de": "Angelo Poretti 20 cl.", "nl": "Angelo Poretti 20 cl.", "en": "Angelo Poretti 20 cl.", "fr": "Angelo Poretti 20 cl."}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 0),
  ('{"it": "Angelo Poretti 40 cl.", "de": "Angelo Poretti 40 cl.", "nl": "Angelo Poretti 40 cl.", "en": "Angelo Poretti 40 cl.", "fr": "Angelo Poretti 40 cl."}'::jsonb, '{}'::jsonb, 5.00, null, array[]::smallint[], false, 1),
  ('{"it": "Grimbergen Blanche 25 cl.", "de": "Grimbergen Blanche 25 cl.", "nl": "Grimbergen Blanche 25 cl.", "en": "Grimbergen Blanche 25 cl.", "fr": "Grimbergen Blanche 25 cl."}'::jsonb, '{}'::jsonb, 3.50, null, array[]::smallint[], false, 2),
  ('{"it": "Grimbergen Blanche 50 cl.", "de": "Grimbergen Blanche 50 cl.", "nl": "Grimbergen Blanche 50 cl.", "en": "Grimbergen Blanche 50 cl.", "fr": "Grimbergen Blanche 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 3),
  ('{"it": "Tucher Weizen 30 cl.", "de": "Tucher Weizen 30 cl.", "nl": "Tucher Weizen 30 cl.", "en": "Tucher Weizen 30 cl.", "fr": "Tucher Weizen 30 cl."}'::jsonb, '{}'::jsonb, 3.50, null, array[]::smallint[], false, 4),
  ('{"it": "Tucher Weizen 50 cl.", "de": "Tucher Weizen 50 cl.", "nl": "Tucher Weizen 50 cl.", "en": "Tucher Weizen 50 cl.", "fr": "Tucher Weizen 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 5)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Birre in bottiglia", "de": "Flaschenbiere", "nl": "Bieren op fles", "en": "Bottled beer", "fr": "Bières en bouteille"}'::jsonb, '{}'::jsonb, 3, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Birre in bottiglia')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Genesi Pilsner 50 cl.", "de": "Genesi Pilsner 50 cl.", "nl": "Genesi Pilsner 50 cl.", "en": "Genesi Pilsner 50 cl.", "fr": "Genesi Pilsner 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 0),
  ('{"it": "Caparbia American Pale Ale 50 cl.", "de": "Caparbia American Pale Ale 50 cl.", "nl": "Caparbia American Pale Ale 50 cl.", "en": "Caparbia American Pale Ale 50 cl.", "fr": "Caparbia American Pale Ale 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 1),
  ('{"it": "Calipsa Indian Pale Ale 50 cl.", "de": "Calipsa Indian Pale Ale 50 cl.", "nl": "Calipsa Indian Pale Ale 50 cl.", "en": "Calipsa Indian Pale Ale 50 cl.", "fr": "Calipsa Indian Pale Ale 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 2),
  ('{"it": "Mönchshof Bockbier rossa/ambrata 50 cl.", "de": "Mönchshof Bockbier rot/bernsteinfarben 50 cl", "nl": "Mönchshof Bockbier rood/amber 50 cl", "en": "Mönchshof Bockbier red/amber 50 cl", "fr": "Mönchshof Bockbier rousse/ambrée 50 cl"}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 3),
  ('{"it": "Mönchshof Radler lemon 50 cl.", "de": "Mönchshof Radler lemon 50 cl.", "nl": "Mönchshof Radler lemon 50 cl.", "en": "Mönchshof Radler lemon 50 cl.", "fr": "Mönchshof Radler lemon 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 4),
  ('{"it": "Kapuziner Weissbier 50 cl.", "de": "Kapuziner Weissbier 50 cl.", "nl": "Kapuziner Weissbier 50 cl.", "en": "Kapuziner Weissbier 50 cl.", "fr": "Kapuziner Weissbier 50 cl."}'::jsonb, '{}'::jsonb, 6.50, null, array[]::smallint[], false, 5),
  ('{"it": "Angelo Poretti Zero 33 cl.", "de": "Angelo Poretti Zero 33 cl.", "nl": "Angelo Poretti Zero 33 cl.", "en": "Angelo Poretti Zero 33 cl.", "fr": "Angelo Poretti Zero 33 cl."}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 6)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Aperitivi", "de": "Aperitifs", "nl": "Aperitieven", "en": "Aperitifs", "fr": "Apéritifs"}'::jsonb, '{}'::jsonb, 4, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Aperitivi')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Martini bianco/rosso", "de": "Martini Bianco/Rosso", "nl": "Martini bianco/rosso", "en": "Martini Bianco/Rosso", "fr": "Martini blanc/rouge"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 0),
  ('{"it": "Campari soda", "de": "Campari soda", "nl": "Campari soda", "en": "Campari soda", "fr": "Campari soda"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 1),
  ('{"it": "Aperol spritz", "de": "Aperol spritz", "nl": "Aperol spritz", "en": "Aperol spritz", "fr": "Aperol spritz"}'::jsonb, '{"it": "Aperol, prosecco e soda", "de": "Aperol, Prosecco und Sodawasser", "nl": "Aperol, prosecco en spuitwater", "en": "Aperol, prosecco and soda", "fr": "Aperol, prosecco et soda"}'::jsonb, 6.50, null, array[]::smallint[], false, 2),
  ('{"it": "Campari spritz", "de": "Campari spritz", "nl": "Campari spritz", "en": "Campari spritz", "fr": "Campari spritz"}'::jsonb, '{"it": "Bitter Campari, prosecco e soda", "de": "Bitter Campari, Prosecco und Soda", "nl": "Bitter Campari, prosecco en spuitwater", "en": "Campari bitter, prosecco and soda", "fr": "Bitter Campari, prosecco et soda"}'::jsonb, 6.50, null, array[]::smallint[], false, 3),
  ('{"it": "Martini Royal", "de": "Martini Royal", "nl": "Martini Royal", "en": "Martini Royal", "fr": "Martini Royal"}'::jsonb, '{"it": "Martini Bianco, prosecco e soda", "de": "Martini Bianco, Prosecco und Soda", "nl": "Martini Bianco, prosecco en spuitwater", "en": "Martini Bianco, prosecco and soda", "fr": "Martini Bianco, prosecco et soda"}'::jsonb, 6.50, null, array[]::smallint[], false, 4),
  ('{"it": "Hugo spritz", "de": "Hugo spritz", "nl": "Hugo spritz", "en": "Hugo spritz", "fr": "Hugo spritz"}'::jsonb, '{"it": "Sambuco, prosecco, soda, lime e menta", "de": "Holunder, Prosecco, Sodawasser, Limette und Minze", "nl": "Vlierbloesem, prosecco, spuitwater, limoen en munt", "en": "Elderflower, prosecco, soda water, lime and mint", "fr": "Sureau, prosecco, soda, citron vert et menthe"}'::jsonb, 6.50, null, array[]::smallint[], false, 5),
  ('{"it": "Limoncino spritz", "de": "Limoncino spritz", "nl": "Limoncino spritz", "en": "Limoncino spritz", "fr": "Limoncino spritz"}'::jsonb, '{"it": "Limoncino, prosecco e soda", "de": "Limoncino, Prosecco und Sodawasser", "nl": "Limoncino, prosecco en spuitwater", "en": "Limoncino, prosecco and soda", "fr": "Limoncino, prosecco et soda"}'::jsonb, 6.50, null, array[]::smallint[], false, 6)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Analcolici", "de": "Alkoholfreie Getränke", "nl": "Alcoholvrij", "en": "Non-alcoholic drinks", "fr": "Sans alcool"}'::jsonb, '{}'::jsonb, 5, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Analcolici')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Crodino", "de": "Crodino", "nl": "Crodino", "en": "Crodino", "fr": "Crodino"}'::jsonb, '{}'::jsonb, 3.00, null, array[]::smallint[], false, 0),
  ('{"it": "Hugolino", "de": "Hugolino", "nl": "Hugolino", "en": "Hugolino", "fr": "Hugolino"}'::jsonb, '{"it": "Hugo analcolico, prosecco analcolico, soda", "de": "Hugo alkoholfrei, Prosecco alkoholfrei, Soda", "nl": "Alcoholvrije Hugo, alcoholvrije prosecco, spuitwater", "en": "Non-alcoholic Hugo, non-alcoholic prosecco, soda", "fr": "Hugo sans alcool, prosecco sans alcool, soda"}'::jsonb, 6.50, null, array[]::smallint[], false, 1),
  ('{"it": "Virgin spritz", "de": "Virgin spritz", "nl": "Virgin spritz", "en": "Virgin spritz", "fr": "Virgin spritz"}'::jsonb, '{"it": "Aperol/Campari analcolico, prosecco analcolico, soda", "de": "Alkoholfreier Aperol/Campari, alkoholfreier Prosecco, Sodawasser", "nl": "Alcoholvrije Aperol/Campari, alcoholvrije prosecco, spuitwater", "en": "Non-alcoholic Aperol/Campari, non-alcoholic prosecco, soda", "fr": "Aperol/Campari sans alcool, prosecco sans alcool, soda"}'::jsonb, 6.50, null, array[]::smallint[], false, 2),
  ('{"it": "Virgin mojito", "de": "Virgin mojito", "nl": "Virgin mojito", "en": "Virgin mojito", "fr": "Virgin mojito"}'::jsonb, '{"it": "Lime, menta, zucchero, Lemonsoda", "de": "Limette, Minze, Zucker, Lemonsoda", "nl": "Limoen, munt, suiker, Lemonsoda", "en": "Lime, mint, sugar, Lemonsoda", "fr": "Citron vert, menthe, sucre, Lemonsoda"}'::jsonb, 6.50, null, array[]::smallint[], false, 3),
  ('{"it": "Virgin tonic", "de": "Virgin tonic", "nl": "Virgin tonic", "en": "Virgin tonic", "fr": "Virgin tonic"}'::jsonb, '{"it": "Gin analcolico, acqua tonica", "de": "Alkoholfreier Gin, Tonic Water", "nl": "Alcoholvrije gin, tonic", "en": "Non-alcoholic gin, tonic water", "fr": "Gin sans alcool, eau tonique"}'::jsonb, 6.50, null, array[]::smallint[], false, 4)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Cocktail", "de": "Cocktails", "nl": "Cocktails", "en": "Cocktails", "fr": "Cocktails"}'::jsonb, '{}'::jsonb, 6, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Cocktail')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Americano", "de": "Americano", "nl": "Americano", "en": "Americano", "fr": "Americano"}'::jsonb, '{"it": "Martini rosso, Bitter Campari e soda", "de": "Martini Rosso, Bitter Campari und Sodawasser", "nl": "Martini Rosso, Bitter Campari en spuitwater", "en": "Martini Rosso, Campari bitter and soda", "fr": "Martini rouge, Bitter Campari et soda"}'::jsonb, 6.00, null, array[]::smallint[], false, 0),
  ('{"it": "Negroni", "de": "Negroni", "nl": "Negroni", "en": "Negroni", "fr": "Negroni"}'::jsonb, '{"it": "Gin, Bitter Campari, vermouth", "de": "Gin, Bitter Campari, Wermut", "nl": "Gin, Bitter Campari, vermout", "en": "Gin, Campari bitter, vermouth", "fr": "Gin, Bitter Campari, vermouth"}'::jsonb, 7.00, null, array[]::smallint[], false, 1),
  ('{"it": "Vodka lemon/orange", "de": "Vodka lemon/orange", "nl": "Vodka lemon/orange", "en": "Vodka lemon/orange", "fr": "Vodka lemon/orange"}'::jsonb, '{}'::jsonb, 7.00, null, array[]::smallint[], false, 2),
  ('{"it": "Gin tonic", "de": "Gin tonic", "nl": "Gin tonic", "en": "Gin tonic", "fr": "Gin tonic"}'::jsonb, '{"it": "Prezzo secondo la bottiglia", "de": "Preis je nach Flasche", "nl": "Prijs afhankelijk van de fles", "en": "Price depends on the bottle", "fr": "Prix selon la bouteille"}'::jsonb, 7.00, '€ 7 – € 8', array[]::smallint[], false, 3),
  ('{"it": "Cuba libre", "de": "Cuba libre", "nl": "Cuba libre", "en": "Cuba libre", "fr": "Cuba libre"}'::jsonb, '{}'::jsonb, 7.00, null, array[]::smallint[], false, 4),
  ('{"it": "Tequila sunrise", "de": "Tequila sunrise", "nl": "Tequila sunrise", "en": "Tequila sunrise", "fr": "Tequila sunrise"}'::jsonb, '{"it": "Tequila, succo d''arancia, granatina", "de": "Tequila, Orangensaft, Grenadine", "nl": "Tequila, sinaasappelsap, grenadine", "en": "Tequila, orange juice, grenadine", "fr": "Tequila, jus d’orange, grenadine"}'::jsonb, 7.00, null, array[]::smallint[], false, 5),
  ('{"it": "Caipiroska", "de": "Caipiroska", "nl": "Caipiroska", "en": "Caipiroska", "fr": "Caipiroska"}'::jsonb, '{"it": "Lime o fragola, vodka, soda", "de": "Limette oder Erdbeere, Wodka, Sodawasser", "nl": "Limoen of aardbei, wodka, spuitwater", "en": "Lime or strawberry, vodka, soda", "fr": "Citron vert ou fraise, vodka, soda"}'::jsonb, 8.00, null, array[]::smallint[], false, 6),
  ('{"it": "Caipirinha", "de": "Caipirinha", "nl": "Caipirinha", "en": "Caipirinha", "fr": "Caipirinha"}'::jsonb, '{"it": "Lime o fragola, cachaça, soda", "de": "Limette oder Erdbeere, Cachaça, Sodawasser", "nl": "Limoen of aardbei, cachaça, spuitwater", "en": "Lime or strawberry, cachaça, soda", "fr": "Citron vert ou fraise, cachaça, soda"}'::jsonb, 8.00, null, array[]::smallint[], false, 7),
  ('{"it": "Mojito", "de": "Mojito", "nl": "Mojito", "en": "Mojito", "fr": "Mojito"}'::jsonb, '{"it": "Rum bianco, lime, menta, zucchero, soda", "de": "Weißer Rum, Limette, Minze, Zucker, Soda", "nl": "Witte rum, limoen, munt, suiker, spuitwater", "en": "White rum, lime, mint, sugar, soda", "fr": "Rhum blanc, citron vert, menthe, sucre, soda"}'::jsonb, 8.00, null, array[]::smallint[], false, 8)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Liquori", "de": "Liköre und Spirituosen", "nl": "Likeuren", "en": "Liqueurs", "fr": "Liqueurs"}'::jsonb, '{}'::jsonb, 7, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Liquori')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Amari nazionali", "de": "Italienische Kräuterbitter", "nl": "Italiaanse bitters", "en": "Italian bitter liqueurs", "fr": "Amers italiens"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 0),
  ('{"it": "Grappe Marzadro", "de": "Grappa Marzadro", "nl": "Grappa Marzadro", "en": "Marzadro grappas", "fr": "Grappas Marzadro"}'::jsonb, '{}'::jsonb, 5.00, null, array[]::smallint[], false, 1),
  ('{"it": "Grappe Marzadro Giare Riserva", "de": "Grappa Marzadro Giare Riserva", "nl": "Grappa Marzadro Giare Riserva", "en": "Marzadro Giare Riserva grappas", "fr": "Grappas Marzadro Giare Riserva"}'::jsonb, '{}'::jsonb, 7.00, null, array[]::smallint[], false, 2),
  ('{"it": "Limoncino", "de": "Limoncino", "nl": "Limoncino", "en": "Limoncino", "fr": "Limoncino"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 3),
  ('{"it": "Baileys", "de": "Baileys", "nl": "Baileys", "en": "Baileys", "fr": "Baileys"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 4),
  ('{"it": "Vodka", "de": "Vodka", "nl": "Vodka", "en": "Vodka", "fr": "Vodka"}'::jsonb, '{}'::jsonb, 4.00, null, array[]::smallint[], false, 5),
  ('{"it": "Brandy", "de": "Brandy", "nl": "Brandy", "en": "Brandy", "fr": "Brandy"}'::jsonb, '{"it": "Prezzo secondo la bottiglia", "de": "Preis je nach Flasche", "nl": "Prijs afhankelijk van de fles", "en": "Price depends on the bottle", "fr": "Prix selon la bouteille"}'::jsonb, 4.00, '€ 4 – € 7', array[]::smallint[], false, 6),
  ('{"it": "Cognac", "de": "Cognac", "nl": "Cognac", "en": "Cognac", "fr": "Cognac"}'::jsonb, '{"it": "Prezzo secondo la bottiglia", "de": "Preis je nach Flasche", "nl": "Prijs afhankelijk van de fles", "en": "Price depends on the bottle", "fr": "Prix selon la bouteille"}'::jsonb, 5.00, '€ 5 – € 8', array[]::smallint[], false, 7),
  ('{"it": "Rum", "de": "Rum", "nl": "Rum", "en": "Rum", "fr": "Rum"}'::jsonb, '{"it": "Prezzo secondo la bottiglia", "de": "Preis je nach Flasche", "nl": "Prijs afhankelijk van de fles", "en": "Price depends on the bottle", "fr": "Prix selon la bouteille"}'::jsonb, 5.00, '€ 5 – € 8', array[]::smallint[], false, 8),
  ('{"it": "Whiskey", "de": "Whiskey", "nl": "Whiskey", "en": "Whiskey", "fr": "Whiskey"}'::jsonb, '{"it": "Prezzo secondo la bottiglia", "de": "Preis je nach Flasche", "nl": "Prijs afhankelijk van de fles", "en": "Price depends on the bottle", "fr": "Prix selon la bouteille"}'::jsonb, 5.00, '€ 5 – € 8', array[]::smallint[], false, 9)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Gelati", "de": "Eis", "nl": "IJs", "en": "Ice cream", "fr": "Glaces"}'::jsonb, '{}'::jsonb, 8, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Gelati')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Coppa gelato", "de": "Eisbecher", "nl": "IJscoupe", "en": "Ice cream cup", "fr": "Coupe de glace"}'::jsonb, '{"it": "3 gusti e panna", "de": "3 Sorten und Sahne", "nl": "3 smaken en slagroom", "en": "3 flavours and whipped cream", "fr": "3 parfums et crème chantilly"}'::jsonb, 6.00, null, array[7]::smallint[], false, 0),
  ('{"it": "Sgroppino", "de": "Sgroppino", "nl": "Sgroppino", "en": "Sgroppino", "fr": "Sgroppino"}'::jsonb, '{"it": "Gelato al limone con prosecco o vodka", "de": "Zitroneneis mit Prosecco oder Wodka", "nl": "Citroenijs met prosecco of wodka", "en": "Lemon ice cream with prosecco or vodka", "fr": "Glace au citron avec du prosecco ou de la vodka"}'::jsonb, 7.00, null, array[12]::smallint[], false, 1),
  ('{"it": "Affogato al caffè", "de": "Affogato al caffè", "nl": "Affogato met koffie", "en": "Coffee affogato", "fr": "Affogato au café"}'::jsonb, '{"it": "Gelato con caffè e panna montata", "de": "Eis mit Kaffee und Schlagsahne", "nl": "IJs met koffie en slagroom", "en": "Ice cream with coffee and whipped cream", "fr": "Glace au café et crème fouettée"}'::jsonb, 8.00, null, array[7]::smallint[], false, 2),
  ('{"it": "Affogato al cioccolato", "de": "Affogato mit Schokolade", "nl": "Affogato met chocolade", "en": "Chocolate affogato", "fr": "Affogato au chocolat"}'::jsonb, '{"it": "Gelato con cioccolata calda e panna montata", "de": "Eis mit heißer Schokolade und Schlagsahne", "nl": "IJs met warme chocolade en slagroom", "en": "Ice cream with hot chocolate and whipped cream", "fr": "Glace avec chocolat chaud et crème fouettée"}'::jsonb, 8.00, null, array[7]::smallint[], false, 3),
  ('{"it": "Coppa Conca d''Oro", "de": "Coppa Conca d''Oro", "nl": "Coppa Conca d''Oro", "en": "Coppa Conca d''Oro", "fr": "Coupe Conca d''Oro"}'::jsonb, '{"it": "Gelato alla vaniglia, fragole e panna montata", "de": "Vanilleeis, Erdbeeren und Schlagsahne", "nl": "Vanille-ijs, aardbeien en slagroom", "en": "Vanilla ice cream, strawberries and whipped cream", "fr": "Glace à la vanille, fraises et crème fouettée"}'::jsonb, 8.00, null, array[7]::smallint[], false, 4),
  ('{"it": "Coppa Black Cherry", "de": "Becher Black Cherry", "nl": "Coupe Black Cherry", "en": "Black Cherry sundae", "fr": "Coupe Black Cherry"}'::jsonb, '{"it": "Vaniglia con amarene e panna montata", "de": "Vanilleeis mit Amarenakirschen und Schlagsahne", "nl": "Vanille met amarenekersen en slagroom", "en": "Vanilla with black cherries and whipped cream", "fr": "Vanille aux griottes et crème fouettée"}'::jsonb, 8.00, null, array[7]::smallint[], false, 5),
  ('{"it": "Smoothie", "de": "Smoothie", "nl": "Smoothie", "en": "Smoothie", "fr": "Smoothie"}'::jsonb, '{}'::jsonb, 5.00, null, array[7]::smallint[], true, 6)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Snack bar", "de": "Snackbar", "nl": "Snackbar", "en": "Snack bar", "fr": "Snack-bar"}'::jsonb, '{"it": "Dalle 8:00 alle 18:00: panini e insalate.", "de": "Von 8:00 bis 18:00 Uhr: Sandwiches und Salate.", "nl": "Van 8.00 tot 18.00 uur: broodjes en salades.", "en": "From 8:00 a.m. to 6:00 p.m.: sandwiches and salads.", "fr": "De 8 h 00 à 18 h 00 : sandwichs et salades."}'::jsonb, 9, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Snack bar')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "Modena", "de": "Modena", "nl": "Modena", "en": "Modena", "fr": "Modena"}'::jsonb, '{"it": "Cotto e mozzarella", "de": "Kochschinken und Mozzarella", "nl": "Gekookte ham en mozzarella", "en": "Cooked ham and mozzarella", "fr": "Jambon cuit et mozzarella"}'::jsonb, 7.00, null, array[1,7]::smallint[], false, 0),
  ('{"it": "Capri", "de": "Capri", "nl": "Capri", "en": "Capri", "fr": "Capri"}'::jsonb, '{"it": "Pomodoro e mozzarella", "de": "Tomaten und Mozzarella", "nl": "Tomaat en mozzarella", "en": "Tomato and mozzarella", "fr": "Tomate et mozzarella"}'::jsonb, 7.00, null, array[1,7]::smallint[], false, 1),
  ('{"it": "Parma", "de": "Parma", "nl": "Parma", "en": "Parma", "fr": "Parma"}'::jsonb, '{"it": "Crudo e mozzarella", "de": "Rohschinken und Mozzarella", "nl": "Rauwe ham en mozzarella", "en": "Cured ham and mozzarella", "fr": "Jambon cru et mozzarella"}'::jsonb, 7.00, null, array[1,7]::smallint[], false, 2),
  ('{"it": "Feriolo maxi toast", "de": "Feriolo maxi toast", "nl": "Feriolo maxi toast", "en": "Feriolo maxi toast", "fr": "Feriolo maxi toast"}'::jsonb, '{"it": "Cotto ed Edamer", "de": "Gekochter Schinken und Edamer", "nl": "Gekookte ham en Edammer kaas", "en": "Cooked ham and Edam cheese", "fr": "Jambon cuit et Edam"}'::jsonb, 6.00, null, array[1,7]::smallint[], false, 3),
  ('{"it": "Club sandwich", "de": "Club sandwich", "nl": "Club sandwich", "en": "Club sandwich", "fr": "Club sandwich"}'::jsonb, '{"it": "Toast, pollo, insalata, pomodoro, bacon e maionese", "de": "Toast, Hühnchen, Salat, Tomate, Speck und Mayonnaise", "nl": "Toast, kip, sla, tomaat, spek en mayonaise", "en": "Toast, chicken, lettuce, tomato, bacon and mayonnaise", "fr": "Pain grillé, poulet, salade, tomate, bacon et mayonnaise"}'::jsonb, 12.00, null, array[1,3]::smallint[], false, 4),
  ('{"it": "Insalata greca", "de": "Griechischer Salat", "nl": "Griekse salade", "en": "Greek salad", "fr": "Salade grecque"}'::jsonb, '{"it": "Lattuga, pomodoro, cipolla rossa, cetrioli, feta, olive", "de": "Kopfsalat, Tomaten, rote Zwiebeln, Gurken, Feta, Oliven", "nl": "Sla, tomaat, rode ui, komkommer, feta, olijven", "en": "Lettuce, tomato, red onion, cucumbers, feta, olives", "fr": "Laitue, tomate, oignon rouge, concombre, feta, olives"}'::jsonb, 12.00, null, array[7]::smallint[], false, 5),
  ('{"it": "Insalata mediterranea", "de": "Mediterraner Salat", "nl": "Mediterrane salade", "en": "Mediterranean salad", "fr": "Salade méditerranéenne"}'::jsonb, '{"it": "Insalata verde, mozzarella di bufala, pomodori secchi, carciofi, olive taggiasche", "de": "Grüner Salat, Büffelmozzarella, getrocknete Tomaten, Artischocken, Taggiasca-Oliven", "nl": "Groene salade, buffelmozzarella, zongedroogde tomaten, artisjokken, Taggiasca-olijven", "en": "Green salad, buffalo mozzarella, sun-dried tomatoes, artichokes, Taggiasca olives", "fr": "Salade verte, mozzarella de bufflonne, tomates séchées, artichauts, olives Taggiasca"}'::jsonb, 12.00, null, array[7]::smallint[], false, 6),
  ('{"it": "Caesar salad", "de": "Caesar salad", "nl": "Caesar salad", "en": "Caesar salad", "fr": "Caesar salad"}'::jsonb, '{"it": "Lattuga, pollo, crostini di pane, scaglie di parmigiano e salsa Caesar", "de": "Kopfsalat, Hähnchen, Croutons, Parmesanflocken und Caesar-Dressing", "nl": "Sla, kip, croutons, Parmezaanse kaasvlokken en Caesar-dressing", "en": "Lettuce, chicken, croutons, Parmesan shavings and Caesar dressing", "fr": "Laitue, poulet, croûtons, copeaux de parmesan et sauce César"}'::jsonb, 12.00, null, array[1,3,4,7,9]::smallint[], false, 7),
  ('{"it": "Insalata caprese", "de": "Caprese-Salat", "nl": "Caprese-salade", "en": "Caprese salad", "fr": "Salade caprese"}'::jsonb, '{"it": "Pomodoro e mozzarella di bufala", "de": "Tomaten und Büffelmozzarella", "nl": "Tomaat en buffelmozzarella", "en": "Tomato and buffalo mozzarella", "fr": "Tomate et mozzarella di bufala"}'::jsonb, 10.00, null, array[7]::smallint[], false, 8),
  ('{"it": "Insalata Mama''s", "de": "Mama''s Salat", "nl": "Mama''s salade", "en": "Mama''s salad", "fr": "Salade Mama''s"}'::jsonb, '{"it": "Lattuga, tonno, uova sode, pomodori, patate, fagiolini*, acciughe e olive", "de": "Kopfsalat, Thunfisch, hartgekochte Eier, Tomaten, Kartoffeln, grüne Bohnen*, Sardellen und Oliven", "nl": "Sla, tonijn, hardgekookte eieren, tomaten, aardappelen, sperziebonen*, ansjovis en olijven", "en": "Lettuce, tuna, hard-boiled eggs, tomatoes, potatoes, green beans*, anchovies and olives", "fr": "Laitue, thon, œufs durs, tomates, pommes de terre, haricots verts*, anchois et olives"}'::jsonb, 13.00, null, array[3,4]::smallint[], false, 9)
) as v(name, description, price, price_text, allergens, frozen, sort);

with s as (
  insert into public.menu_sections (venue, kind, name, note, sort, visible)
  select 'rest', 'bar', '{"it": "Colazioni", "de": "Frühstück", "nl": "Ontbijt", "en": "Breakfast", "fr": "Petits-déjeuners"}'::jsonb, '{"it": "Dalle 8:00 alle 10:30.", "de": "Von 8:00 bis 10:30 Uhr.", "nl": "Van 8.00 tot 10.30 uur.", "en": "From 8:00 a.m. to 10:30 a.m.", "fr": "De 8 h 00 à 10 h 30."}'::jsonb, 10, true
  where not exists (select 1 from public.menu_sections where venue = 'rest' and kind = 'bar' and name->>'it' = 'Colazioni')
  returning id)
insert into public.menu_items (section_id, name, description, price, price_text, allergens, frozen, takeaway, sort)
select s.id, v.name, v.description, v.price, v.price_text, v.allergens, v.frozen, false, v.sort
from s, (values
  ('{"it": "English breakfast", "de": "English breakfast", "nl": "English breakfast", "en": "English breakfast", "fr": "English breakfast"}'::jsonb, '{"it": "Bevanda calda e fredda (caffè americano o cappuccino; succo d''arancia, mela o ACE), uova strapazzate, bacon, pomodori, pane tostato, marmellata, burro e Nutella", "de": "Warmes und kaltes Getränk (Filterkaffee oder Cappuccino; Orangensaft, Apfelsaft oder ACE-Saft), Rührei, Speck, Tomaten, Toast, Marmelade, Butter und Nutella", "nl": "Warme en koude drank (filterkoffie of cappuccino; sinaasappelsap, appelsap of ACE-sap), roerei, spek, tomaten, geroosterd brood, jam, boter en Nutella", "en": "Hot and cold beverage (Americano or cappuccino; orange, apple or ACE juice), scrambled eggs, bacon, tomatoes, toast, jam, butter and Nutella", "fr": "Boisson chaude et froide (café américain ou cappuccino ; jus d’orange, de pomme ou ACE), œufs brouillés, bacon, tomates, pain grillé, confiture, beurre et Nutella"}'::jsonb, 11.00, null, array[1,3,7]::smallint[], false, 0),
  ('{"it": "Continental breakfast", "de": "Continental breakfast", "nl": "Continental breakfast", "en": "Continental breakfast", "fr": "Continental breakfast"}'::jsonb, '{"it": "Bevanda calda e fredda (caffè americano o cappuccino; succo d''arancia, mela o ACE), prosciutto cotto, formaggio, insalata, pomodori, frutta fresca, frutta sciroppata, pane tostato, marmellata, burro e Nutella", "de": "Warmes und kaltes Getränk (Filterkaffee oder Cappuccino; Orangensaft, Apfelsaft oder ACE-Saft), gekochter Schinken, Käse, Salat, Tomaten, frisches Obst, Obst in Sirup, Toast, Marmelade, Butter und Nutella", "nl": "Warme en koude drank (filterkoffie of cappuccino; sinaasappelsap, appelsap of ACE-sap), gekookte ham, kaas, sla, tomaten, vers fruit, fruit op siroop, geroosterd brood, jam, boter en Nutella", "en": "Hot and cold beverage (Americano or cappuccino; orange, apple or ACE juice), cooked ham, cheese, salad, tomatoes, fresh fruit, fruit in syrup, toast, jam, butter and Nutella", "fr": "Boisson chaude et froide (café américain ou cappuccino ; jus d’orange, de pomme ou ACE), jambon cuit, fromage, salade, tomates, fruits frais, fruits au sirop, pain grillé, confiture, beurre et Nutella"}'::jsonb, 11.00, null, array[1,7]::smallint[], false, 1),
  ('{"it": "Italian breakfast", "de": "Italian breakfast", "nl": "Italian breakfast", "en": "Italian breakfast", "fr": "Italian breakfast"}'::jsonb, '{"it": "Bevanda calda e fredda (caffè americano o cappuccino; succo d''arancia, mela o ACE), pane tostato, marmellata, burro e Nutella", "de": "Warmes und kaltes Getränk (Filterkaffee oder Cappuccino; Orangensaft, Apfelsaft oder ACE-Saft), Toast, Marmelade, Butter und Nutella", "nl": "Warme en koude drank (filterkoffie of cappuccino; sinaasappelsap, appelsap of ACE-sap), geroosterd brood, jam, boter en Nutella", "en": "Hot and cold beverage (Americano or cappuccino; orange, apple or ACE juice), toast, jam, butter and Nutella", "fr": "Boisson chaude et froide (café américain ou cappuccino ; jus d’orange, de pomme ou ACE), pain grillé, confiture, beurre et Nutella"}'::jsonb, 6.00, null, array[1,7]::smallint[], false, 2)
) as v(name, description, price, price_text, allergens, frozen, sort);
