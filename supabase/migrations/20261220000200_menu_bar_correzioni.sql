-- Correzioni menu bar (Giulia 20/12): due prezzi = secondo la bottiglia; nomi birre corretti
update public.menu_items i set price_text = replace(i.price_text, ' / ', ' – '),
  description = '{"it":"Prezzo secondo la bottiglia","de":"Preis je nach Flasche","nl":"Prijs afhankelijk van de fles","en":"Price depends on the bottle","fr":"Prix selon la bouteille"}'::jsonb
from public.menu_sections s where s.id = i.section_id and s.kind = 'bar' and i.price_text like '% / %';
update public.menu_items i set name = (replace(replace(i.name::text, 'Kapuzinr', 'Kapuziner'), 'Monchshof', 'Mönchshof'))::jsonb
from public.menu_sections s where s.id = i.section_id and s.kind = 'bar' and (i.name::text like '%Kapuzinr%' or i.name::text like '%Monchshof%');
