# Genera seed.sql: contenuti iniziali (segnaposto dal design Figma) in 5 lingue.
import json, sys

L = ['it', 'de', 'nl', 'en', 'fr']

def T(it, de=None, nl=None, en=None, fr=None):
    d = {'it': it}
    for k, v in (('de', de), ('nl', nl), ('en', en), ('fr', fr)):
        d[k] = v if v is not None else it
    return d

def j(x):
    return "'" + json.dumps(x, ensure_ascii=False).replace("'", "''") + "'::jsonb"

def s(x):
    return 'null' if x is None else "'" + str(x).replace("'", "''") + "'"

out = ['-- Contenuti iniziali (segnaposto). Generato da make_seed.py', 'begin;',
       'delete from public.events; delete from public.specials; delete from public.menu_items; delete from public.menu_sections; delete from public.venues;']

TURNS = lambda groups, cap: [{'t': t, 'g': g[0], 'cap': cap} for g in groups for t in g]
WEEK = lambda *ranges: {str(d): [list(r) for r in ranges] for d in range(1, 8)}

def hours(spec):
    h = {}
    for days, ranges in spec:
        for d in days:
            h[str(d)] = [list(r) for r in ranges]
    return h

VENUES = [
 dict(id='rest', sort=1, name="Mama's Restaurant", color='#7FA73D', fg='#000000',
      tagline=T('il piacere di stare a tavola', 'die Freude am gemeinsamen Essen', 'het plezier van samen aan tafel', 'the joy of good company at the table', 'le plaisir d\u2019être à table'),
      description=T('Cucina italiana, pizza e vino buono, a pranzo e a cena. Informale, come a casa.',
                    'Italienische Küche, Pizza und guter Wein, mittags und abends. Ungezwungen, wie zu Hause.',
                    'Italiaanse keuken, pizza en goede wijn, voor lunch en diner. Informeel, net als thuis.',
                    'Italian cooking, pizza and good wine, for lunch and dinner. Relaxed, just like home.',
                    'Cuisine italienne, pizza et bon vin, midi et soir. Décontracté, comme à la maison.'),
      short=T('Pizza, cucina italiana e vino buono. A pranzo e a cena.',
              'Pizza, italienische Küche und guter Wein. Mittags und abends.',
              'Pizza, Italiaanse keuken en goede wijn. Lunch en diner.',
              'Pizza, Italian food and good wine. Lunch and dinner.',
              'Pizza, cuisine italienne et bon vin. Midi et soir.'),
      season_from='2027-03-18', season_to='2027-10-15',
      hours=hours([((1, 2, 3, 4, 5), (('12:00', '14:30'), ('18:30', '22:30'))), ((6,), (('12:00', '15:00'), ('18:30', '23:00'))), ((7,), (('12:00', '15:00'), ('18:30', '22:30')))]),
      hero_photo='img/rest_hero.jpg', photos=['img/rest.jpg', 'img/g1.jpg', 'img/g2.jpg'],
      place_note=T('Zona Camping, accanto alla reception e al parco giochi', 'Bereich Camping, neben der Rezeption und dem Spielplatz', 'Zone Camping, naast de receptie en de speeltuin', 'Camping area, next to reception and the playground', 'Zone Camping, à côté de la réception et de l\u2019aire de jeux'),
      walk_minutes=1,
      features={'menu': True, 'wine': True, 'booking': True, 'takeaway': True},
      booking={'enabled': True, 'days_ahead': 30, 'max_people': 12, 'min_notice_min': 60, 'auto_confirm_max': 6, 'closed_dates': [],
               'services': [{'id': 'lunch', 'days': [1, 2, 3, 4, 5, 6, 7], 'slots': TURNS([('12:00', '12:30'), ('13:00', '13:30')], 60)},
                            {'id': 'dinner', 'days': [1, 2, 3, 4, 5, 6, 7], 'slots': TURNS([('18:00', '18:30'), ('19:30', '20:00')], 60)}]}),
 dict(id='river', sort=2, name="Mama's River", color='#276235', fg='#ECE7D1',
      tagline=T('una cena da ricordare', 'ein Abendessen zum Erinnern', 'een diner om te onthouden', 'a dinner to remember', 'un dîner inoubliable'),
      description=T('Cena raccolta sul fiume: piatti curati e vini scelti con calma. Meglio prenotare.',
                    'Ein ruhiges Abendessen am Fluss: sorgfältige Gerichte und mit Bedacht ausgewählte Weine. Reservierung empfohlen.',
                    'Een rustig diner aan de rivier: verzorgde gerechten en met zorg gekozen wijnen. Reserveren aanbevolen.',
                    'A quiet dinner by the river: carefully made dishes and thoughtfully chosen wines. Booking recommended.',
                    'Un dîner intime au bord de la rivière : plats soignés et vins choisis avec soin. Réservation conseillée.'),
      short=T('Cena raccolta sul fiume: piatti curati e vini da scoprire.',
              'Ruhiges Abendessen am Fluss: feine Gerichte und Weine zum Entdecken.',
              'Rustig diner aan de rivier: verfijnde gerechten en wijnen om te ontdekken.',
              'A quiet dinner by the river: fine dishes and wines to discover.',
              'Dîner intime au bord de la rivière : plats soignés et vins à découvrir.'),
      season_from='2027-03-18', season_to='2027-09-30',
      hours=hours([((3, 4, 5, 6, 7), (('17:00', '22:00'),))]),
      hours_note=T('50 coperti: meglio prenotare.', '50 Plätze: am besten reservieren.', '50 plaatsen: reserveren aanbevolen.', '50 seats: booking recommended.', '50 couverts : mieux vaut réserver.'),
      hero_photo='img/river_hero.jpg', photos=['img/river.jpg', 'img/rv_g1.jpg', 'img/rv_g2.jpg', 'img/rv_g3.jpg'],
      place_note=T('Zona River, lungo il Toce', 'Bereich River, am Fluss Toce', 'Zone River, langs de Toce', 'River area, along the river Toce', 'Zone River, le long de la Toce'), walk_minutes=5,
      features={'menu': True, 'wine': True, 'booking': True},
      booking={'enabled': True, 'days_ahead': 30, 'max_people': 10, 'min_notice_min': 60, 'auto_confirm_max': 0, 'closed_dates': [],
               'services': [{'id': 'dinner', 'days': [3, 4, 5, 6, 7], 'slots': TURNS([('18:30', '19:00'), ('20:00', '20:30')], 50)}]}),
 dict(id='pool', sort=3, name="Mama's Pool Bar", color='#45877F', fg='#ECE7D1',
      tagline=T('un tuffo e uno spritz', 'ein Sprung ins Wasser und ein Spritz', 'een duik en een spritz', 'a swim and a spritz', 'un plongeon et un spritz'),
      description=T('Drink, gelati e snack a bordo piscina, dalla mattina al tramonto.',
                    'Drinks, Eis und Snacks am Pool, vom Morgen bis zum Sonnenuntergang.',
                    'Drankjes, ijs en snacks aan het zwembad, van de ochtend tot zonsondergang.',
                    'Drinks, ice cream and snacks by the pool, from morning to sunset.',
                    'Boissons, glaces et snacks au bord de la piscine, du matin au coucher du soleil.'),
      short=T('Drink, gelati e snack a bordo piscina, tutto il giorno.', 'Drinks, Eis und Snacks am Pool, den ganzen Tag.',
              'Drankjes, ijs en snacks aan het zwembad, de hele dag.', 'Drinks, ice cream and snacks by the pool, all day.',
              'Boissons, glaces et snacks au bord de la piscine, toute la journée.'),
      season_from='2027-05-01', season_to='2027-09-30', hours=hours([((1, 2, 3, 4, 5, 6, 7), (('10:00', '19:00'),))]),
      hero_photo='img/pool_hero.jpg', photos=['img/pool.jpg', 'img/pool_g1.jpg', 'img/pool_g2.jpg'],
      place_note=T('Zona Garden, accanto alla piscina', 'Bereich Garden, neben dem Schwimmbad', 'Zone Garden, naast het zwembad', 'Garden area, next to the swimming pool', 'Zone Garden, à côté de la piscine'), walk_minutes=2,
      features={'menu': True}, booking={'enabled': False}),
 dict(id='market', sort=4, name="Mama's Market", color='#B3C43E', fg='#000000',
      tagline=T('tutto quello che serve', 'alles, was man braucht', 'alles wat je nodig hebt', 'everything you need', 'tout ce qu\u2019il faut'),
      description=T('La spesa di ogni giorno a due passi dalla piazzola: fresco, prodotti locali e una bella scelta di vini.',
                    'Der tägliche Einkauf nur ein paar Schritte vom Stellplatz: frische Ware, lokale Produkte und eine schöne Weinauswahl.',
                    'De dagelijkse boodschappen vlak bij je plek: vers, lokale producten en een mooie wijnkeuze.',
                    'Everyday shopping a few steps from your pitch: fresh food, local products and a fine choice of wines.',
                    'Les courses du quotidien à deux pas de votre emplacement : produits frais, locaux et un beau choix de vins.'),
      short=T('La spesa di ogni giorno, prodotti locali e una bella scelta di vini.', 'Der tägliche Einkauf, lokale Produkte und eine schöne Weinauswahl.',
              'Dagelijkse boodschappen, lokale producten en een mooie wijnkeuze.', 'Everyday shopping, local products and a fine choice of wines.',
              'Les courses du quotidien, produits locaux et un beau choix de vins.'),
      season_from='2027-03-18', season_to='2027-10-15', hours=hours([((1, 2, 3, 4, 5, 6, 7), (('08:00', '13:00'), ('15:30', '20:00')))]),
      hours_note=T('Luglio e agosto: orario continuato 08:00 – 20:00', 'Juli und August: durchgehend 08:00 – 20:00', 'Juli en augustus: doorlopend 08:00 – 20:00', 'July and August: open all day 08:00 – 20:00', 'Juillet et août : non-stop 08:00 – 20:00'),
      hero_photo='img/market_hero.jpg', photos=['img/market.jpg'],
      place_note=T('Zona Camping, accanto al Mama\u2019s Restaurant', 'Bereich Camping, neben dem Mama\u2019s Restaurant', 'Zone Camping, naast Mama\u2019s Restaurant', 'Camping area, next to Mama\u2019s Restaurant', 'Zone Camping, à côté du Mama\u2019s Restaurant'), walk_minutes=1,
      features={'aisles': True}, booking={'enabled': False}),
]

for v in VENUES:
    out.append("insert into public.venues (id, sort, name, color, fg, tagline, description, short, season_from, season_to, hours, hours_note, hero_photo, photos, place_note, walk_minutes, features, booking) values ("
               + ', '.join([s(v['id']), str(v['sort']), s(v['name']), s(v['color']), s(v['fg']), j(v['tagline']), j(v['description']), j(v['short']),
                            s(v['season_from']), s(v['season_to']), j(v['hours']), j(v.get('hours_note', {})), s(v['hero_photo']), j(v['photos']),
                            j(v['place_note']), str(v['walk_minutes']), j(v['features']), j(v['booking'])]) + ');')

SEC = {
 'antipasti': T('Antipasti', 'Vorspeisen', 'Voorgerechten', 'Starters', 'Entrées'),
 'primi': T('Primi', 'Erste Gänge', 'Pasta & risotto', 'First courses', 'Premiers plats'),
 'pizze': T('Pizze', 'Pizzen', "Pizza's", 'Pizzas', 'Pizzas'),
 'secondi': T('Secondi', 'Hauptgerichte', 'Hoofdgerechten', 'Main courses', 'Plats'),
 'dolci': T('Dolci', 'Desserts', 'Desserts', 'Desserts', 'Desserts'),
 'aperitivi': T('Aperitivi', 'Aperitifs', 'Aperitieven', 'Aperitifs', 'Apéritifs'),
 'gelati': T('Gelati', 'Eis', 'IJs', 'Ice cream', 'Glaces'),
 'snack': T('Snack', 'Snacks', 'Snacks', 'Snacks', 'Snacks'),
 'bollicine': T('Bollicine', 'Schaumweine', 'Mousserende wijnen', 'Sparkling', 'Bulles'),
 'bianchi': T('Bianchi', 'Weißweine', 'Witte wijnen', 'White wines', 'Vins blancs'),
 'rossi': T('Rossi', 'Rotweine', 'Rode wijnen', 'Red wines', 'Vins rouges'),
}

# (nome, descrizione, prezzo, allergeni, surgelato, asporto)
D = lambda it, desc, price, al=(), fz=False, ta=False: dict(it=it, desc=desc, price=price, al=list(al), fz=fz, ta=ta)

DESC = {  # traduzioni delle descrizioni
 'Prosciutto crudo stagionato e melone dell\u2019orto': ('Gereifter Rohschinken und Melone aus dem Garten', 'Gerijpte rauwe ham met meloen uit de moestuin', 'Aged cured ham and garden melon', 'Jambon cru affiné et melon du potager'),
 'Con limone e maionese fatta in casa': ('Mit Zitrone und hausgemachter Mayonnaise', 'Met citroen en huisgemaakte mayonaise', 'With lemon and homemade mayonnaise', 'Avec citron et mayonnaise maison'),
 'Pomodoro fresco, basilico e olio extravergine': ('Frische Tomaten, Basilikum und natives Olivenöl extra', 'Verse tomaat, basilicum en extra vergine olijfolie', 'Fresh tomato, basil and extra virgin olive oil', 'Tomate fraîche, basilic et huile d\u2019olive vierge extra'),
 'Il pescato del Lago Maggiore, come lo fa la cucina oggi': ('Fisch aus dem Lago Maggiore, so wie ihn die Küche heute zubereitet', 'Vis uit het Lago Maggiore, zoals de keuken hem vandaag bereidt', 'Fish from Lake Maggiore, the way the kitchen makes it today', 'Le poisson du lac Majeur, préparé comme la cuisine l\u2019entend aujourd\u2019hui'),
 'Verdure di stagione': ('Saisongemüse', 'Seizoensgroenten', 'Seasonal vegetables', 'Légumes de saison'),
 'Mantecato al burro': ('Mit Butter verfeinert', 'Romig afgewerkt met boter', 'Finished with butter', 'Lié au beurre'),
 'Pecorino e pepe nero': ('Pecorino und schwarzer Pfeffer', 'Pecorino en zwarte peper', 'Pecorino and black pepper', 'Pecorino et poivre noir'),
 'Cozze, vongole, gamberi': ('Miesmuscheln, Venusmuscheln, Garnelen', 'Mosselen, venusschelpen, garnalen', 'Mussels, clams, prawns', 'Moules, palourdes, crevettes'),
 'La ricetta della casa': ('Das Rezept des Hauses', 'Het recept van het huis', 'Our house recipe', 'La recette de la maison'),
 'Guanciale, uovo, pecorino': ('Guanciale, Ei, Pecorino', 'Guanciale, ei, pecorino', 'Guanciale, egg, pecorino', 'Guanciale, œuf, pecorino'),
 'Pomodoro, mozzarella, basilico': ('Tomate, Mozzarella, Basilikum', 'Tomaat, mozzarella, basilicum', 'Tomato, mozzarella, basil', 'Tomate, mozzarella, basilic'),
 'Pomodoro, mozzarella, salame piccante': ('Tomate, Mozzarella, scharfe Salami', 'Tomaat, mozzarella, pittige salami', 'Tomato, mozzarella, spicy salami', 'Tomate, mozzarella, salami piquant'),
 'Pomodoro, mozzarella, cotto, funghi': ('Tomate, Mozzarella, Kochschinken, Pilze', 'Tomaat, mozzarella, ham, champignons', 'Tomato, mozzarella, ham, mushrooms', 'Tomate, mozzarella, jambon, champignons'),
 'Pomodoro, bufala, pomodorini, basilico': ('Tomate, Büffelmozzarella, Kirschtomaten, Basilikum', 'Tomaat, buffelmozzarella, kerstomaatjes, basilicum', 'Tomato, buffalo mozzarella, cherry tomatoes, basil', 'Tomate, mozzarella di bufala, tomates cerises, basilic'),
 'Specialità della casa con prodotti ossolani': ('Spezialität des Hauses mit Produkten aus dem Ossolatal', 'Specialiteit van het huis met producten uit de Ossola', 'House speciality with products from the Ossola valley', 'Spécialité de la maison aux produits de l\u2019Ossola'),
 'Mozzarella, salsiccia, friarielli': ('Mozzarella, Salsiccia, Friarielli (Stängelkohl)', 'Mozzarella, worst, friarielli (raapstelen)', 'Mozzarella, sausage, friarielli greens', 'Mozzarella, saucisse, friarielli'),
 'Di manzo, rucola e grana': ('Vom Rind, mit Rucola und Grana', 'Van rund, met rucola en grana', 'Beef with rocket and grana cheese', 'De bœuf, roquette et grana'),
 'Alla griglia con verdure': ('Vom Grill mit Gemüse', 'Gegrild met groenten', 'Grilled, with vegetables', 'Grillé, avec légumes'),
 'Con patatine': ('Mit Pommes frites', 'Met friet', 'With fries', 'Avec frites'),
 'Fatto in casa': ('Hausgemacht', 'Huisgemaakt', 'Homemade', 'Fait maison'),
 'Cioccolato, caramello o fragola': ('Schokolade, Karamell oder Erdbeere', 'Chocolade, karamel of aardbei', 'Chocolate, caramel or strawberry', 'Chocolat, caramel ou fraise'),
 'Sorbetto al limone, vodka, prosecco': ('Zitronensorbet, Wodka, Prosecco', 'Citroensorbet, wodka, prosecco', 'Lemon sorbet, vodka, prosecco', 'Sorbet citron, vodka, prosecco'),
 'Coregone marinato, agrumi e finocchietto': ('Marinierte Renke, Zitrusfrüchte und wilder Fenchel', 'Gemarineerde marene, citrus en venkel', 'Marinated whitefish, citrus and wild fennel', 'Corégone mariné, agrumes et fenouil sauvage'),
 'La ricetta piemontese, servita tiepida': ('Nach piemontesischem Rezept, lauwarm serviert', 'Het Piëmontese recept, lauw geserveerd', 'The Piedmont recipe, served lukewarm', 'La recette piémontaise, servie tiède'),
 'Con mostarde e pane della casa': ('Mit Mostarda und hausgemachtem Brot', 'Met mostarda en huisgebakken brood', 'With mostarda and house bread', 'Avec mostarda et pain maison'),
 'Ravioli piemontesi, burro di montagna': ('Piemontesische Ravioli, Bergbutter', 'Piëmontese ravioli, bergboter', 'Piedmont ravioli, mountain butter', 'Raviolis piémontais, beurre de montagne'),
 'Burro e salvia, verdure dell\u2019orto': ('Butter und Salbei, Gemüse aus dem Garten', 'Boter en salie, groenten uit de moestuin', 'Butter and sage, garden vegetables', 'Beurre et sauge, légumes du potager'),
 'Aperol, prosecco, soda': ('Aperol, Prosecco, Soda', 'Aperol, prosecco, soda', 'Aperol, prosecco, soda', 'Aperol, prosecco, soda'),
 'Sambuco, menta, prosecco': ('Holunder, Minze, Prosecco', 'Vlierbloesem, munt, prosecco', 'Elderflower, mint, prosecco', 'Sureau, menthe, prosecco'),
 'Il limoncino della casa con prosecco': ('Hausgemachter Limoncino mit Prosecco', 'Huisgemaakte limoncino met prosecco', 'House limoncino with prosecco', 'Limoncino maison et prosecco'),
 'Analcolico, per tutti': ('Alkoholfrei, für alle', 'Alcoholvrij, voor iedereen', 'Alcohol-free, for everyone', 'Sans alcool, pour tous'),
 'Cioccolato, crema, pistacchio e altri': ('Schokolade, Vanille, Pistazie und mehr', 'Chocolade, room, pistache en meer', 'Chocolate, custard, pistachio and more', 'Chocolat, crème, pistache et autres'),
 'La coppa della casa': ('Der Eisbecher des Hauses', 'De ijscoupe van het huis', 'Our house sundae', 'La coupe de la maison'),
 'Gelato alla crema ed espresso': ('Vanilleeis mit Espresso', 'Roomijs met espresso', 'Custard ice cream and espresso', 'Glace à la crème et expresso'),
 'Caldo, con patatine': ('Warm, mit Pommes frites', 'Warm, met friet', 'Hot, with fries', 'Chaud, avec frites'),
 'Porzione': ('Portion', 'Portie', 'Portion', 'Portion'),
}

NAMES = {  # nomi da tradurre (gli altri restano in italiano)
 'Crudo e melone': ('Rohschinken und Melone', 'Rauwe ham en meloen', 'Cured ham and melon', 'Jambon cru et melon'),
 'Sarde fritte': ('Frittierte Sardinen', 'Gefrituurde sardines', 'Fried sardines', 'Sardines frites'),
 'Pesce di lago': ('Fisch aus dem See', 'Vis uit het meer', 'Lake fish', 'Poisson du lac'),
 'Penne all\u2019ortolana': ('Penne mit Gemüse', 'Penne met groenten', 'Penne with vegetables', 'Penne aux légumes'),
 'Risotto asparagi e gamberi': ('Risotto mit Spargel und Garnelen', 'Risotto met asperges en garnalen', 'Asparagus and prawn risotto', 'Risotto asperges et crevettes'),
 'Spaghetti frutti di mare': ('Spaghetti mit Meeresfrüchten', 'Spaghetti met zeevruchten', 'Seafood spaghetti', 'Spaghetti aux fruits de mer'),
 'Lasagne alla bolognese': ('Lasagne Bolognese', 'Lasagne bolognese', 'Lasagne bolognese', 'Lasagnes à la bolognaise'),
 'Tagliata': ('Tagliata (Rindersteak in Scheiben)', 'Tagliata (gesneden biefstuk)', 'Tagliata (sliced steak)', 'Tagliata (bœuf tranché)'),
 'Branzino': ('Wolfsbarsch', 'Zeebaars', 'Sea bass', 'Bar'),
 'Cheeseburger di manzo': ('Rindfleisch-Cheeseburger', 'Runder-cheeseburger', 'Beef cheeseburger', 'Cheeseburger de bœuf'),
 'Carpaccio di lago': ('Seefisch-Carpaccio', 'Carpaccio van meervis', 'Lake fish carpaccio', 'Carpaccio de poisson du lac'),
 'Selezione di formaggi ossolani': ('Auswahl an Käse aus dem Ossolatal', 'Selectie kazen uit de Ossola', 'Selection of Ossola cheeses', 'Sélection de fromages de l\u2019Ossola'),
 'Filetto di persico': ('Barschfilet', 'Baarsfilet', 'Perch fillet', 'Filet de perche'),
 'Coppa gelato 3 gusti': ('Eisbecher, 3 Sorten', 'IJscoupe, 3 smaken', 'Ice cream, 3 scoops', 'Coupe de glace, 3 parfums'),
 'Affogato al caffè': ('Affogato (Eis mit Espresso)', 'Affogato (ijs met espresso)', 'Affogato (ice cream with espresso)', 'Affogato (glace et expresso)'),
 'Toast prosciutto e formaggio': ('Toast mit Schinken und Käse', 'Tosti ham-kaas', 'Ham and cheese toastie', 'Croque jambon-fromage'),
 'Patatine fritte': ('Pommes frites', 'Friet', 'Fries', 'Frites'),
}

def tr(it, table):
    t = table.get(it)
    return T(it, *t) if t else T(it)

MENU = {
 ('rest', 'menu'): [
   ('antipasti', [D('Crudo e melone', 'Prosciutto crudo stagionato e melone dell\u2019orto', 12),
                  D('Sarde fritte', 'Con limone e maionese fatta in casa', 10, (4, 1, 3), True, True),
                  D('Bruschetta', 'Pomodoro fresco, basilico e olio extravergine', 9, (1,), False, True),
                  D('Pesce di lago', 'Il pescato del Lago Maggiore, come lo fa la cucina oggi', 13, (4,), True)]),
   ('primi', [D('Penne all\u2019ortolana', 'Verdure di stagione', 13, (1, 9), False, True),
              D('Risotto asparagi e gamberi', 'Mantecato al burro', 16, (2, 7), True, True),
              D('Gnocchi cacio e pepe', 'Pecorino e pepe nero', 14, (1, 7, 3), True, True),
              D('Spaghetti frutti di mare', 'Cozze, vongole, gamberi', 18, (1, 2, 14), True, True),
              D('Lasagne alla bolognese', 'La ricetta della casa', 13, (1, 3, 7, 9), True, True),
              D('Spaghetti carbonara', 'Guanciale, uovo, pecorino', 12, (1, 3, 7), False, True)]),
   ('pizze', [D('Margherita', 'Pomodoro, mozzarella, basilico', 8, (1, 7), False, True),
              D('Diavola', 'Pomodoro, mozzarella, salame piccante', 10, (1, 7), False, True),
              D('Prosciutto e funghi', 'Pomodoro, mozzarella, cotto, funghi', 10, (1, 7), False, True),
              D('Bufalina', 'Pomodoro, bufala, pomodorini, basilico', 11, (1, 7), False, True),
              D('Ossolana', 'Specialità della casa con prodotti ossolani', 13, (1, 7), False, True),
              D('Salsiccia e friarielli', 'Mozzarella, salsiccia, friarielli', 13, (1, 7), False, True)]),
   ('secondi', [D('Tagliata', 'Di manzo, rucola e grana', 20, (7,), False, True),
                D('Branzino', 'Alla griglia con verdure', 18, (4,), False, True),
                D('Cheeseburger di manzo', 'Con patatine', 16, (1, 7, 11, 10), True, True)]),
   ('dolci', [D('Tiramisù', 'Fatto in casa', 5, (1, 3, 7), False, True),
              D('Panna cotta', 'Cioccolato, caramello o fragola', 5, (7,), False, True),
              D('Sgroppino', 'Sorbetto al limone, vodka, prosecco', 7, (7, 12))])],
 ('river', 'menu'): [
   ('antipasti', [D('Carpaccio di lago', 'Coregone marinato, agrumi e finocchietto', 16, (4,)),
                  D('Vitello tonnato', 'La ricetta piemontese, servita tiepida', 15, (3, 4, 10)),
                  D('Selezione di formaggi ossolani', 'Con mostarde e pane della casa', 14, (1, 7, 12))]),
   ('primi', [D('Plin al Bettelmatt', 'Ravioli piemontesi, burro di montagna', 17, (1, 3, 7))]),
   ('secondi', [D('Filetto di persico', 'Burro e salvia, verdure dell\u2019orto', 19, (4, 7))]),
   ('dolci', [D('Tiramisù', 'Fatto in casa', 6, (1, 3, 7))])],
 ('pool', 'menu'): [
   ('aperitivi', [D('Aperol spritz', 'Aperol, prosecco, soda', 6.5, (12,)), D('Hugo spritz', 'Sambuco, menta, prosecco', 6.5, (12,)),
                  D('Limoncino spritz', 'Il limoncino della casa con prosecco', 6.5, (12,)), D('Virgin spritz', 'Analcolico, per tutti', 6.5)]),
   ('gelati', [D('Coppa gelato 3 gusti', 'Cioccolato, crema, pistacchio e altri', 6, (7, 8)), D('Coppa Conca d\u2019Oro', 'La coppa della casa', 8, (7, 8)),
               D('Affogato al caffè', 'Gelato alla crema ed espresso', 8, (3, 7))]),
   ('snack', [D('Toast prosciutto e formaggio', 'Caldo, con patatine', 6, (1, 7)), D('Patatine fritte', 'Porzione', 5)])],
}

WINES = {
 'rest': [('bollicine', [('Franciacorta Brut', 'Lombardia · Chardonnay, Pinot nero', 38, None), ('Prosecco Superiore DOCG', 'Veneto · Glera', 26, 6)]),
          ('bianchi', [('Erbaluce di Caluso', 'Piemonte · Erbaluce', 24, 5), ('Roero Arneis', 'Piemonte · Arneis', 25, 5), ('Gewürztraminer', 'Alto Adige', 30, None)]),
          ('rossi', [('Prünent', 'Ossola · Nebbiolo', 36, None), ('Barbera d\u2019Asti', 'Piemonte · Barbera', 24, 5), ('Nebbiolo Langhe', 'Piemonte · Nebbiolo', 32, 6)])],
 'river': [('bollicine', [('Alta Langa Brut', 'Piemonte · Pinot nero', 42, None)]),
           ('bianchi', [('Erbaluce di Caluso', 'Piemonte · Erbaluce', 24, 5)]),
           ('rossi', [('Prünent', 'Ossola · Nebbiolo', 36, None), ('Nebbiolo Langhe', 'Piemonte · Nebbiolo', 32, 6)])],
}

AISLES = [
 (T('Pane e colazione', 'Brot und Frühstück', 'Brood en ontbijt', 'Bread and breakfast', 'Pain et petit-déjeuner'),
  T('Pane fresco ogni mattina, brioche, latte', 'Jeden Morgen frisches Brot, Croissants, Milch', 'Elke ochtend vers brood, croissants, melk', 'Fresh bread every morning, croissants, milk', 'Pain frais chaque matin, viennoiseries, lait')),
 (T('Frutta e verdura', 'Obst und Gemüse', 'Groente en fruit', 'Fruit and vegetables', 'Fruits et légumes'),
  T('Fresca, anche dell\u2019Ossola', 'Frisch, auch aus dem Ossolatal', 'Vers, ook uit de Ossola', 'Fresh, some from the Ossola valley', 'Frais, aussi de l\u2019Ossola')),
 (T('Salumi e formaggi', 'Wurst und Käse', 'Vleeswaren en kaas', 'Cold cuts and cheese', 'Charcuterie et fromages'),
  T('Al banco, tagliati al momento', 'An der Theke, frisch aufgeschnitten', 'Aan de toonbank, vers gesneden', 'At the counter, freshly sliced', 'Au comptoir, tranchés à la demande')),
 (T('Vini e birre', 'Wein und Bier', 'Wijn en bier', 'Wine and beer', 'Vins et bières'),
  T('Etichette locali e bollicine', 'Lokale Weine und Schaumweine', 'Lokale wijnen en bubbels', 'Local labels and sparkling wines', 'Vins locaux et bulles')),
 (T('Dispensa', 'Vorratsregal', 'Voorraadkast', 'Pantry', 'Épicerie'),
  T('Pasta, conserve, snack', 'Nudeln, Konserven, Snacks', 'Pasta, conserven, snacks', 'Pasta, preserves, snacks', 'Pâtes, conserves, snacks')),
 (T('Campeggio e casa', 'Camping und Haushalt', 'Kamperen en huishouden', 'Camping and household', 'Camping et maison'),
  T('Gas, ghiaccio, detersivi, creme solari', 'Gas, Eis, Reinigungsmittel, Sonnencreme', 'Gas, ijs, schoonmaakmiddelen, zonnebrand', 'Gas, ice, detergents, sun cream', 'Gaz, glace, détergents, crèmes solaires')),
]

sec_sort = 0
def add_section(venue, kind, name, note=None):
    global sec_sort
    sec_sort += 1
    out.append(f"insert into public.menu_sections (venue, kind, name, note, sort) values ({s(venue)}, {s(kind)}, {j(name)}, {j(note or {})}, {sec_sort});")
    return f"(select id from public.menu_sections where venue={s(venue)} and kind={s(kind)} and sort={sec_sort})"

for (venue, kind), secs in MENU.items():
    for key, items in secs:
        note = None
        if key == 'pizze':
            note = T('Pizza senza glutine disponibile · Ogni ingrediente extra € 1', 'Glutenfreie Pizza erhältlich · Jede Extra-Zutat € 1',
                     'Glutenvrije pizza verkrijgbaar · Elk extra ingrediënt € 1', 'Gluten-free pizza available · Each extra topping € 1',
                     'Pizza sans gluten disponible · Chaque ingrédient en plus 1 €')
        sid = add_section(venue, kind, SEC[key], note)
        for i, d in enumerate(items):
            out.append("insert into public.menu_items (section_id, name, description, price, allergens, frozen, takeaway, sort) values ("
                       f"{sid}, {j(tr(d['it'], NAMES))}, {j(tr(d['desc'], DESC))}, {d['price']}, '{{{','.join(map(str, d['al']))}}}', {str(d['fz']).lower()}, {str(d['ta']).lower()}, {i});")

for venue, secs in WINES.items():
    for key, wines in secs:
        sid = add_section(venue, 'wine', SEC[key])
        for i, (n, sub, b, c) in enumerate(wines):
            out.append(f"insert into public.menu_items (section_id, name, description, price, price_glass, allergens, sort) values ({sid}, {j(T(n))}, {j(T(sub))}, {b}, {c if c else 'null'}, '{{12}}', {i});")

sid = add_section('market', 'aisle', T('Corsie', 'Gänge', 'Gangpaden', 'Aisles', 'Rayons'))
for i, (n, d) in enumerate(AISLES):
    out.append(f"insert into public.menu_items (section_id, name, description, sort) values ({sid}, {j(n)}, {j(d)}, {i});")

SPECIALS = [
 ('rest', T('Risotto al Bettelmatt e mirtilli', 'Risotto mit Bettelmatt-Käse und Heidelbeeren', 'Risotto met Bettelmatt-kaas en bosbessen', 'Bettelmatt cheese and blueberry risotto', 'Risotto au Bettelmatt et myrtilles'), '16'),
 ('rest', T('Filetto di persico in burro e salvia', 'Barschfilet in Salbeibutter', 'Baarsfilet in salieboter', 'Perch fillet in butter and sage', 'Filet de perche au beurre et à la sauge'), '19'),
 ('rest', T('Pizza Ossolana con violino di capra', 'Pizza Ossolana mit Ziegenschinken', 'Pizza Ossolana met geitenham', 'Pizza Ossolana with cured goat ham', 'Pizza Ossolana au jambon de chèvre'), '14'),
 ('river', T('Tartare di trota del Toce, mela verde', 'Forellentatar aus dem Toce, grüner Apfel', 'Tartaar van forel uit de Toce, groene appel', 'Toce trout tartare, green apple', 'Tartare de truite du Toce, pomme verte'), '18'),
 ('river', T('Plin al Bettelmatt e burro di montagna', 'Plin mit Bettelmatt-Käse und Bergbutter', 'Plin met Bettelmatt-kaas en bergboter', 'Plin pasta with Bettelmatt cheese and mountain butter', 'Plin au Bettelmatt et beurre de montagne'), '17'),
]
for i, (v, n, p) in enumerate(SPECIALS):
    out.append(f"insert into public.specials (venue, name, price_text, sort) values ({s(v)}, {j(n)}, {s(p)}, {i});")

EVENTS = [
 ('river', '2027-06-18', '19:00', T('Degustazione vini del Piemonte', 'Weinprobe: Weine aus dem Piemont', 'Wijnproeverij: wijnen uit Piëmont', 'Piedmont wine tasting', 'Dégustation de vins du Piémont'),
  T('Su prenotazione · € 35 a persona', 'Mit Reservierung · € 35 pro Person', 'Op reservering · € 35 per persoon', 'Booking required · € 35 per person', 'Sur réservation · 35 € par personne'), True),
 ('rest', '2027-06-19', '21:00', T('Musica live in terrazza', 'Live-Musik auf der Terrasse', 'Livemuziek op het terras', 'Live music on the terrace', 'Musique live en terrasse'),
  T('Ingresso libero', 'Eintritt frei', 'Vrij entree', 'Free entry', 'Entrée libre'), False),
 ('pool', '2027-06-20', '17:30', T('Aperitivo al tramonto', 'Aperitivo bei Sonnenuntergang', 'Aperitivo bij zonsondergang', 'Sunset aperitivo', 'Apéritif au coucher du soleil'),
  T('Spritz & stuzzichini', 'Spritz & Häppchen', 'Spritz & hapjes', 'Spritz & nibbles', 'Spritz & amuse-bouches'), False),
 ('rest', '2027-06-23', '19:00', T('Serata pizza e birra artigianale', 'Pizza- und Craft-Beer-Abend', 'Avond met pizza en speciaalbier', 'Pizza and craft beer night', 'Soirée pizza et bière artisanale'),
  T('Birre del territorio', 'Biere aus der Region', 'Bieren uit de streek', 'Local beers', 'Bières du terroir'), True),
 ('river', '2027-06-26', '19:30', T('Cena con il produttore', 'Abendessen mit dem Winzer', 'Diner met de wijnmaker', 'Dinner with the winemaker', 'Dîner avec le vigneron'),
  T('Menu degustazione abbinato', 'Degustationsmenü mit Weinbegleitung', 'Proeverijmenu met bijpassende wijnen', 'Tasting menu with wine pairing', 'Menu dégustation avec accords'), True),
]
for v, d, t, ti, no, bk in EVENTS:
    out.append(f"insert into public.events (venue, day, time, title, note, bookable) values ({s(v)}, {s(d)}, {s(t)}, {j(ti)}, {j(no)}, {str(bk).lower()});")

out.append("update public.settings set takeaway_note = " + j(T(
    'Niente consegna: ritiri e paghi alla cassa del Mama\u2019s Restaurant.',
    'Keine Lieferung: Abholung und Bezahlung an der Kasse des Mama\u2019s Restaurant.',
    'Geen bezorging: ophalen en betalen aan de kassa van Mama\u2019s Restaurant.',
    'No delivery: pick up and pay at the Mama\u2019s Restaurant till.',
    'Pas de livraison : retrait et paiement à la caisse du Mama\u2019s Restaurant.')) +
    ", privacy = " + j({'owner': '[Ragione sociale della società]', 'address': '[Indirizzo sede legale]', 'vat': '[P. IVA]', 'email': 'info@mamasrestaurant.eu'}) + " where id = 1;")
out.append('commit;')
open(sys.argv[1], 'w').write('\n'.join(out) + '\n')
print('ok', len(out))
