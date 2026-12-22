-- Menu bar unito al menu del Restaurant (Giulia 22/12): le sezioni del bar vengono dopo i Dolci, nell'elenco unico.
-- Restano kind='bar', cioè non ordinabili da asporto. Idempotente.
update public.menu_sections s set sort = o.n
from (values ('Caffetteria', 101), ('Colazioni', 102), ('Bevande', 103), ('Birre alla spina', 104), ('Birre in bottiglia', 105), ('Aperitivi', 106),
             ('Analcolici', 107), ('Cocktail', 108), ('Liquori', 109), ('Gelati', 110), ('Snack bar', 111)) o(name, n)
where s.venue = 'rest' and s.kind = 'bar' and s.name->>'it' = o.name;
