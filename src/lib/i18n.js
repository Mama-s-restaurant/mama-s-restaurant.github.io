// Testi dell'interfaccia in 5 lingue. I contenuti (menu, eventi...) arrivano dal database.
export const LANGS = ['de', 'nl', 'en', 'it', 'fr'];
export const LOCALE = { it: 'it-IT', de: 'de-DE', nl: 'nl-NL', en: 'en-GB', fr: 'fr-FR' };

const S = {
  back: ['Indietro', 'Zurück', 'Terug', 'Back', 'Retour'],
  home: ['Home', 'Start', 'Home', 'Home', 'Accueil'],
  venues: ['Locali', 'Lokale', 'Zaken', 'Places', 'Lieux'],
  takeaway: ['Asporto', 'Zum Mitnehmen', 'Afhalen', 'Takeaway', 'À emporter'],
  tab_takeaway: ['Asporto', 'Abholen', 'Afhalen', 'Takeaway', 'À emporter'],
  events: ['Eventi', 'Events', 'Evenementen', 'Events', 'Événements'],
  map: ['Mappa', 'Karte', 'Kaart', 'Map', 'Plan'],
  menu: ['Menu', 'Speisekarte', 'Menu', 'Menu', 'Menu'],
  wines: ['Vini', 'Weine', 'Wijnen', 'Wines', 'Vins'],
  book: ['Prenota', 'Reservieren', 'Reserveren', 'Book', 'Réserver'],
  open_now: ['Aperto ora', 'Jetzt geöffnet', 'Nu open', 'Open now', 'Ouvert'],
  closed_now: ['Chiuso ora', 'Jetzt geschlossen', 'Nu gesloten', 'Closed now', 'Fermé'],
  until: ['fino alle {t}', 'bis {t} Uhr', 'tot {t}', 'until {t}', 'jusqu\u2019à {t}'],
  opens_at: ['apre alle {t}', 'öffnet um {t}', 'opent om {t}', 'opens at {t}', 'ouvre à {t}'],
  opens_on: ['apre il {d}', 'öffnet am {d}', 'opent op {d}', 'opens on {d}', 'ouvre le {d}'],
  season_closed: ['Chiuso per la stagione', 'Saisonpause', 'Gesloten tot volgend seizoen', 'Closed for the season', 'Fermé pour la saison'],
  closed: ['chiuso', 'geschlossen', 'gesloten', 'closed', 'fermé'],
  today: ['Oggi', 'Heute', 'Vandaag', 'Today', 'Aujourd\u2019hui'],
  welcome: ['Benvenuti!', 'Willkommen!', 'Welkom!', 'Welcome!', 'Bienvenue !'],
  intro: ['Quattro locali, una sola famiglia. Scopri menu, eventi e prenota il tuo tavolo.',
          'Vier Lokale, eine Familie. Entdecke Speisekarten und Events und reserviere deinen Tisch.',
          'Vier zaken, één familie. Ontdek menu\u2019s en evenementen en reserveer je tafel.',
          'Four places, one family. Discover menus and events, and book your table.',
          'Quatre lieux, une seule famille. Découvrez menus et événements, et réservez votre table.'],
  our_places: ['I nostri locali', 'Unsere Lokale', 'Onze zaken', 'Our places', 'Nos lieux'],
  choose: ['scegli dove andare', 'wohin soll\u2019s gehen?', 'kies waar je heen gaat', 'pick where to go', 'choisissez où aller'],
  whats_on: ['Cosa succede', 'Was ist los', 'Wat is er te doen', 'What\u2019s on', 'Au programme'],
  whats_on_sub: ['questa settimana al Mama\u2019s', 'diese Woche bei Mama\u2019s', 'deze week bij Mama\u2019s', 'this week at Mama\u2019s', 'cette semaine chez Mama\u2019s'],
  see_all: ['Vedi tutti', 'Alle ansehen', 'Bekijk alles', 'See all', 'Tout voir'],
  where_we_are: ['Dove siamo', 'Wo wir sind', 'Waar we zijn', 'Where we are', 'Où nous trouver'],
  in_camping: ['nel Camping Conca d\u2019Oro', 'im Camping Conca d\u2019Oro', 'op Camping Conca d\u2019Oro', 'at Camping Conca d\u2019Oro', 'au Camping Conca d\u2019Oro'],
  walk: ['{n} min', '{n} Min.', '{n} min', '{n} min', '{n} min'],
  map_hint: ['Usa + per ingrandire e trovare la tua piazzola.', 'Mit + vergrößern und deinen Stellplatz finden.', 'Gebruik + om in te zoomen en je plek te vinden.', 'Use + to zoom in and find your pitch.', 'Utilisez + pour zoomer et trouver votre emplacement.'],
  walk_note: ['Tempi a piedi dalla reception. Mappa indicativa.', 'Gehzeit ab der Rezeption. Karte nicht maßstabsgetreu.', 'Looptijd vanaf de receptie. Kaart ter indicatie.', 'Walking time from reception. Map not to scale.', 'Temps à pied depuis la réception. Plan indicatif.'],
  see_full_menu: ['Vedi tutto il menu', 'Ganze Speisekarte', 'Bekijk het hele menu', 'See the full menu', 'Voir tout le menu'],
  wine_list: ['Carta dei vini', 'Weinkarte', 'Wijnkaart', 'Wine list', 'Carte des vins'],
  browse_wines: ['Sfoglia la carta', 'Weinkarte ansehen', 'Bekijk de wijnkaart', 'Browse the list', 'Voir la carte'],
  labels: ['{n} etichette', '{n} Weine', '{n} wijnen', '{n} wines', '{n} vins'],
  glass: ['calice', 'Glas', 'glas', 'glass', 'verre'],
  bottle: ['bottiglia', 'Flasche', 'fles', 'bottle', 'bouteille'],
  hours: ['Orari', 'Öffnungszeiten', 'Openingstijden', 'Opening hours', 'Horaires'],
  svc_bar: ['Bar', 'Bar', 'Bar', 'Bar', 'Bar'],
  svc_breakfast: ['Colazioni', 'Frühstück', 'Ontbijt', 'Breakfast', 'Petit-déjeuner'],
  svc_lunch: ['Pranzo', 'Mittagessen', 'Lunch', 'Lunch', 'Déjeuner'],
  svc_dinner: ['Cena', 'Abendessen', 'Diner', 'Dinner', 'Dîner'],
  svc_pizzeria: ['Pizzeria', 'Pizzeria', 'Pizzeria', 'Pizzeria', 'Pizzeria'],
  period: ['dal {a} al {b}', 'vom {a} bis {b}', 'van {a} t/m {b}', 'from {a} to {b}', 'du {a} au {b}'],
  bar_menu: ['Menu bar', 'Barkarte', 'Barkaart', 'Bar menu', 'Carte du bar'],
  bar_sub: ['dalla colazione all\u2019aperitivo', 'vom Frühstück bis zum Aperitif', 'van ontbijt tot aperitief', 'from breakfast to aperitivo', 'du petit-déjeuner à l\u2019apéritif'],
  see_bar_menu: ['Vedi il menu bar', 'Barkarte ansehen', 'Bekijk de barkaart', 'See the bar menu', 'Voir la carte du bar'],
  the_place: ['Il locale', 'Das Lokal', 'De zaak', 'The place', 'Le lieu'],
  events_here: ['Eventi qui', 'Events hier', 'Evenementen hier', 'Events here', 'Événements ici'],
  specials: ['Specials', 'Specials', 'Specials', 'Specials', 'Suggestions'],
  specials_sub: ['della settimana', 'der Woche', 'van de week', 'of the week', 'de la semaine'],
  while_last: ['finché ce n\u2019è', 'solange der Vorrat reicht', 'zolang de voorraad strekt', 'while they last', 'jusqu\u2019à épuisement'],
  what_you_find: ['Cosa trovi', 'Was es gibt', 'Wat je vindt', 'What you\u2019ll find', 'Ce que vous trouverez'],
  aisle_by_aisle: ['corsia per corsia', 'Gang für Gang', 'gang voor gang', 'aisle by aisle', 'rayon par rayon'],
  allergens: ['Allergeni', 'Allergene', 'Allergenen', 'Allergens', 'Allergènes'],
  allergen_note: ['Tocca un piatto per leggere gli allergeni. Per intolleranze chiedi sempre al personale.',
                  'Tippe auf ein Gericht, um die Allergene zu sehen. Bei Unverträglichkeiten frag bitte immer unser Personal.',
                  'Tik op een gerecht om de allergenen te zien. Vraag bij intoleranties altijd het personeel.',
                  'Tap a dish to see its allergens. For intolerances, always ask our staff.',
                  'Touchez un plat pour voir ses allergènes. En cas d\u2019intolérance, demandez toujours au personnel.'],
  frozen_note: ['* Prodotto surgelato o abbattuto all\u2019origine', '* Tiefgekühltes oder schockgefrostetes Produkt', '* Diepvriesproduct of snel ingevroren', '* Frozen or blast-chilled product', '* Produit surgelé ou congelé'],
  no_allergens: ['Nessun allergene dichiarato', 'Keine deklarierten Allergene', 'Geen allergenen aangegeven', 'No declared allergens', 'Aucun allergène déclaré'],
  sold_out: ['Esaurito', 'Ausverkauft', 'Uitverkocht', 'Sold out', 'Épuisé'],
  order_takeaway: ['Ordina da asporto', 'Zum Mitnehmen bestellen', 'Bestel om af te halen', 'Order takeaway', 'Commander à emporter'],
  // asporto
  to_title: ['Ordina e ritira', 'Bestellen & abholen', 'Bestel & haal af', 'Order & collect', 'Commandez & retirez'],
  to_from: ['dal Mama\u2019s Restaurant', 'im Mama\u2019s Restaurant', 'bij Mama\u2019s Restaurant', 'from Mama\u2019s Restaurant', 'au Mama\u2019s Restaurant'],
  to_wait: ['Adesso serviamo in circa {n} minuti', 'Aktuell ca. {n} Minuten Wartezeit', 'Nu klaar in ongeveer {n} minuten', 'Ready in about {n} minutes right now', 'Prêt en {n} minutes environ en ce moment'],
  to_paused: ['L\u2019asporto è in pausa per qualche minuto: riprova tra poco.', 'Bestellungen sind kurz pausiert: bitte gleich nochmal versuchen.', 'Afhalen is even gepauzeerd: probeer het zo opnieuw.', 'Takeaway is paused for a few minutes: please try again shortly.', 'Les commandes sont en pause quelques minutes : réessayez bientôt.'],
  to_closed: ['Ordini aperti negli orari di pranzo e cena del Mama\u2019s Restaurant.', 'Bestellungen zu den Mittag- und Abendessenszeiten des Mama\u2019s Restaurant.', 'Bestellen kan tijdens lunch en diner van Mama\u2019s Restaurant.', 'Orders open during lunch and dinner hours at Mama\u2019s Restaurant.', 'Commandes ouvertes aux heures du déjeuner et du dîner du Mama\u2019s Restaurant.'],
  to_pizza_only: ['Nel pomeriggio si ordinano solo le pizze.', 'Am Nachmittag sind nur Pizzen bestellbar.', 'In de middag kun je alleen pizza bestellen.', 'In the afternoon you can only order pizzas.', 'L\u2019après-midi, seules les pizzas peuvent être commandées.'],
  summary: ['Riepilogo', 'Übersicht', 'Overzicht', 'Summary', 'Récapitulatif'],
  your_order: ['Il tuo ordine', 'Deine Bestellung', 'Je bestelling', 'Your order', 'Votre commande'],
  almost: ['Quasi fatto!', 'Fast geschafft!', 'Bijna klaar!', 'Almost there!', 'Presque fini !'],
  check_send: ['controlla e invia', 'prüfen und senden', 'controleer en verstuur', 'check and send', 'vérifiez et envoyez'],
  total: ['Totale', 'Summe', 'Totaal', 'Total', 'Total'],
  who: ['Chi passa a ritirare?', 'Wer holt ab?', 'Wie komt het ophalen?', 'Who\u2019s collecting?', 'Qui vient retirer ?'],
  name: ['Nome', 'Name', 'Naam', 'Name', 'Nom'],
  pitch: ['Numero piazzola', 'Stellplatz-Nr.', 'Plaatsnummer', 'Pitch number', 'N° d\u2019emplacement'],
  pitch_short: ['Piazzola', 'Stellplatz', 'Plaats', 'Pitch', 'Emplacement'],
  phone: ['Telefono', 'Telefon', 'Telefoon', 'Phone', 'Téléphone'],
  phone_pre: ['Prefisso', 'Vorwahl', 'Landcode', 'Country code', 'Indicatif'],
  phone_other: ['altro', 'andere', 'anders', 'other', 'autre'],
  phone_hint: ['Lo usiamo solo per avvisarti su questo ordine o tavolo.', 'Nur für Nachrichten zu dieser Bestellung oder Reservierung.', 'Alleen om je te bereiken over deze bestelling of tafel.', 'We only use it to contact you about this order or table.', 'Uniquement pour vous joindre au sujet de cette commande ou table.'],
  kitchen_notes: ['Note per la cucina', 'Hinweise für die Küche', 'Opmerkingen voor de keuken', 'Notes for the kitchen', 'Notes pour la cuisine'],
  kitchen_ph: ['Allergie, senza cipolla…', 'Allergien, ohne Zwiebeln…', 'Allergieën, zonder ui…', 'Allergies, no onion…', 'Allergies, sans oignon…'],
  pay_note: ['<b>Paghi al ritiro</b>, in contanti o con carta, alla cassa del Mama\u2019s Restaurant. Nessuna consegna in piazzola.',
             '<b>Bezahlung bei Abholung</b>, bar oder mit Karte, an der Kasse des Mama\u2019s Restaurant. Keine Lieferung zum Stellplatz.',
             '<b>Betalen bij afhalen</b>, contant of met kaart, aan de kassa van Mama\u2019s Restaurant. Geen bezorging op je plaats.',
             '<b>Pay on collection</b>, cash or card, at the Mama\u2019s Restaurant till. No delivery to your pitch.',
             '<b>Paiement au retrait</b>, en espèces ou par carte, à la caisse du Mama\u2019s Restaurant. Pas de livraison à l\u2019emplacement.'],
  send_order: ['Invia l\u2019ordine', 'Bestellung senden', 'Bestelling versturen', 'Send order', 'Envoyer la commande'],
  we_tell: ['Ti diremo noi tra quanti minuti è pronto.', 'Wir sagen dir, in wie vielen Minuten es fertig ist.', 'Wij laten je weten over hoeveel minuten het klaar is.', 'We\u2019ll tell you how many minutes until it\u2019s ready.', 'Nous vous dirons dans combien de minutes ce sera prêt.'],
  consent: ['Ho letto l\u2019<a href="#/privacy">informativa privacy</a>. Nome, piazzola e telefono si cancellano a fine settimana.',
            'Ich habe die <a href="#/privacy">Datenschutzhinweise</a> gelesen. Name, Stellplatz und Telefon werden am Ende der Woche gelöscht.',
            'Ik heb de <a href="#/privacy">privacyverklaring</a> gelezen. Naam, plaats en telefoon worden aan het eind van de week gewist.',
            'I have read the <a href="#/privacy">privacy notice</a>. Name, pitch and phone are deleted at the end of the week.',
            'J\u2019ai lu la <a href="#/privacy">politique de confidentialité</a>. Nom, emplacement et téléphone sont effacés en fin de semaine.'],
  empty_cart: ['Il carrello è vuoto', 'Der Warenkorb ist leer', 'Je mandje is leeg', 'Your basket is empty', 'Votre panier est vide'],
  vary: ['Modifica ingredienti', 'Zutaten ändern', 'Ingrediënten aanpassen', 'Change ingredients', 'Modifier les ingrédients'],
  v_in: ['Cosa c\u2019è dentro', 'Das ist drauf', 'Dit zit erin', 'What\u2019s in it', 'Ce qu\u2019il contient'],
  v_in_sub: ['Tocca quello che non vuoi. Il prezzo non cambia.', 'Tippe an, was du nicht möchtest. Der Preis bleibt gleich.', 'Tik aan wat je niet wilt. De prijs blijft gelijk.', 'Tap anything you don\u2019t want. The price stays the same.', 'Touchez ce que vous ne voulez pas. Le prix ne change pas.'],
  v_add: ['Aggiungi', 'Extra dazu', 'Extra erbij', 'Add extras', 'Ajouter'],
  v_without: ['senza {x}', 'ohne {x}', 'zonder {x}', 'no {x}', 'sans {x}'],
  v_how_many: ['Quanti ne modifichi?', 'Wie viele ändern?', 'Hoeveel aanpassen?', 'How many to change?', 'Combien en modifier ?'],
  v_save: ['Salva', 'Speichern', 'Opslaan', 'Save', 'Enregistrer'],
  v_all: ['Con queste aggiunte ci sono anche: {x}', 'Mit diesen Extras zusätzlich: {x}', 'Met deze extra\u2019s ook: {x}', 'These extras also contain: {x}', 'Ces ajouts contiennent aussi : {x}'],
  v_trace: ['Hai un\u2019allergia? Togliere un ingrediente non esclude le tracce: avvisa sempre il personale.', 'Allergie? Auch ohne eine Zutat sind Spuren möglich: bitte sag immer unserem Personal Bescheid.', 'Allergie? Ook zonder een ingrediënt zijn sporen mogelijk: meld het altijd aan het personeel.', 'Allergic? Removing an ingredient doesn\u2019t rule out traces: always tell our staff.', 'Allergie ? Retirer un ingrédient n\u2019exclut pas les traces : prévenez toujours le personnel.'],
  add: ['Aggiungi', 'Hinzufügen', 'Toevoegen', 'Add', 'Ajouter'],
  // stato ordine
  order_n: ['Ordine n.', 'Bestellung Nr.', 'Bestelling nr.', 'Order no.', 'Commande n°'],
  st_new: ['Ordine inviato', 'Bestellung gesendet', 'Bestelling verstuurd', 'Order sent', 'Commande envoyée'],
  st_accepted: ['In preparazione', 'Wird zubereitet', 'Wordt bereid', 'Being prepared', 'En préparation'],
  ready_in: ['tra circa {n} minuti', 'in ca. {n} Minuten', 'over ongeveer {n} minuten', 'in about {n} minutes', 'dans {n} minutes environ'],
  st_ready: ['Pronto da ritirare!', 'Abholbereit!', 'Klaar om af te halen!', 'Ready to collect!', 'Prêt à retirer !'],
  st_ready_sub: ['Vieni al bar del Mama\u2019s Restaurant: mostra il numero e paghi lì.', 'Komm zur Bar des Mama\u2019s Restaurant: Nummer zeigen und dort bezahlen.', 'Kom naar de bar van Mama\u2019s Restaurant: laat je nummer zien en betaal daar.', 'Come to the Mama\u2019s Restaurant bar: show your number and pay there.', 'Venez au bar du Mama\u2019s Restaurant : montrez votre numéro et payez sur place.'],
  st_collected: ['Ritirato. Buon appetito!', 'Abgeholt. Guten Appetit!', 'Opgehaald. Eet smakelijk!', 'Collected. Enjoy your meal!', 'Retirée. Bon appétit !'],
  st_rejected: ['Ordine non accettato', 'Bestellung abgelehnt', 'Bestelling niet aangenomen', 'Order not accepted', 'Commande refusée'],
  st_rejected_sub: ['Ci dispiace: passa al ristorante o riprova più tardi.', 'Das tut uns leid: komm im Restaurant vorbei oder versuch es später.', 'Het spijt ons: kom langs bij het restaurant of probeer het later.', 'We\u2019re sorry: drop by the restaurant or try again later.', 'Désolés : passez au restaurant ou réessayez plus tard.'],
  st_cancelled: ['Ordine annullato', 'Bestellung storniert', 'Bestelling geannuleerd', 'Order cancelled', 'Commande annulée'],
  step_sent: ['Inviato', 'Gesendet', 'Verstuurd', 'Sent', 'Envoyée'],
  step_prep: ['In preparazione', 'In Zubereitung', 'In bereiding', 'Preparing', 'En préparation'],
  step_ready: ['Pronto', 'Fertig', 'Klaar', 'Ready', 'Prête'],
  step_done: ['Ritirato', 'Abgeholt', 'Opgehaald', 'Collected', 'Retirée'],
  keep_screen: ['Tieni aperta questa pagina con l\u2019audio acceso: quando l\u2019ordine è pronto il telefono suona e lo schermo diventa verde.',
                'Lass diese Seite mit eingeschaltetem Ton offen: Wenn die Bestellung fertig ist, klingelt das Handy und der Bildschirm wird grün.',
                'Houd deze pagina open met het geluid aan: als je bestelling klaar is, gaat je telefoon af en wordt het scherm groen.',
                'Keep this page open with the sound on: when your order is ready your phone rings and the screen turns green.',
                'Gardez cette page ouverte avec le son activé : quand la commande est prête, le téléphone sonne et l\u2019écran devient vert.'],
  about_at: ['Pronto verso le', 'Fertig gegen', 'Klaar rond', 'Ready around', 'Prêt vers'],
  almost_ready: ['quasi pronto', 'fast fertig', 'bijna klaar', 'almost ready', 'presque prêt'],
  coming: ['Arrivo!', 'Ich komme!', 'Ik kom eraan!', 'On my way!', 'J\u2019arrive !'],
  got_it: ['Ho capito', 'Verstanden', 'Begrepen', 'Got it', 'Compris'],
  see_order: ['Vedi', 'Ansehen', 'Bekijk', 'View', 'Voir'],
  n_started: ['Abbiamo iniziato a preparare il tuo ordine!', 'Wir bereiten deine Bestellung jetzt zu!', 'We zijn met je bestelling begonnen!', 'We\u2019ve started preparing your order!', 'Nous avons commencé à préparer votre commande !'],
  cancel_order: ['Annulla l\u2019ordine', 'Bestellung stornieren', 'Bestelling annuleren', 'Cancel order', 'Annuler la commande'],
  new_order: ['Nuovo ordine', 'Neue Bestellung', 'Nieuwe bestelling', 'New order', 'Nouvelle commande'],
  confirm_cancel: ['Vuoi davvero annullare?', 'Wirklich stornieren?', 'Echt annuleren?', 'Cancel for sure?', 'Vraiment annuler ?'],
  yes_cancel: ['Sì, annulla', 'Ja, stornieren', 'Ja, annuleren', 'Yes, cancel', 'Oui, annuler'],
  no_keep: ['No', 'Nein', 'Nee', 'No', 'Non'],
  // prenotazioni
  book_title: ['Prenota', 'Reservieren', 'Reserveren', 'Book a table', 'Réserver'],
  keep_seat: ['ti teniamo il posto', 'wir halten dir einen Platz frei', 'we houden een plek voor je vrij', 'we\u2019ll keep you a seat', 'on vous garde une place'],
  where_q: ['Dove?', 'Wo?', 'Waar?', 'Where?', 'Où ?'],
  when_q: ['Quando?', 'Wann?', 'Wanneer?', 'When?', 'Quand ?'],
  lunch: ['Pranzo', 'Mittag', 'Lunch', 'Lunch', 'Déjeuner'],
  dinner: ['Cena', 'Abend', 'Diner', 'Dinner', 'Dîner'],
  lunch_dinner: ['Pranzo e cena', 'Mittag und Abend', 'Lunch en diner', 'Lunch and dinner', 'Midi et soir'],
  dinner_only: ['Solo cena', 'Nur abends', 'Alleen diner', 'Dinner only', 'Le soir seulement'],
  time_q: ['A che ora?', 'Um wie viel Uhr?', 'Hoe laat?', 'What time?', 'À quelle heure ?'],
  people_q: ['Quante persone?', 'Wie viele Personen?', 'Hoeveel personen?', 'How many people?', 'Combien de personnes ?'],
  your_data: ['I tuoi dati', 'Deine Angaben', 'Je gegevens', 'Your details', 'Vos coordonnées'],
  notes: ['Note', 'Hinweise', 'Opmerkingen', 'Notes', 'Remarques'],
  notes_ph: ['Seggiolone, allergie, compleanno…', 'Kinderstuhl, Allergien, Geburtstag…', 'Kinderstoel, allergieën, verjaardag…', 'High chair, allergies, birthday…', 'Chaise haute, allergies, anniversaire…'],
  confirm: ['Conferma', 'Bestätigen', 'Bevestigen', 'Confirm', 'Confirmer'],
  persons: ['{n} persone', '{n} Personen', '{n} personen', '{n} people', '{n} personnes'],
  person1: ['1 persona', '1 Person', '1 persoon', '1 person', '1 personne'],
  no_slots: ['Nessun orario disponibile in questo giorno.', 'An diesem Tag ist nichts mehr frei.', 'Op deze dag is niets meer vrij.', 'No times available on this day.', 'Aucun créneau disponible ce jour-là.'],
  big_group: ['Per gruppi più grandi chiedi direttamente al ristorante.', 'Für größere Gruppen frag bitte direkt im Restaurant.', 'Voor grotere groepen: vraag het direct in het restaurant.', 'For larger groups, please ask at the restaurant.', 'Pour les groupes plus nombreux, demandez directement au restaurant.'],
  full: ['completo', 'ausgebucht', 'vol', 'full', 'complet'],
  left: ['{n} posti', '{n} Plätze', '{n} plaatsen', '{n} seats', '{n} places'],
  booked_title: ['A presto, {name}!', 'Bis bald, {name}!', 'Tot straks, {name}!', 'See you soon, {name}!', 'À bientôt, {name} !'],
  booked_sub: ['Il tuo tavolo è prenotato.', 'Dein Tisch ist reserviert.', 'Je tafel is gereserveerd.', 'Your table is booked.', 'Votre table est réservée.'],
  pending_title: ['Richiesta inviata!', 'Anfrage gesendet!', 'Aanvraag verstuurd!', 'Request sent!', 'Demande envoyée !'],
  pending_sub: ['Il ristorante conferma a breve. Questa pagina si aggiorna da sola.', 'Das Restaurant bestätigt in Kürze. Diese Seite aktualisiert sich automatisch.', 'Het restaurant bevestigt binnenkort. Deze pagina wordt vanzelf bijgewerkt.', 'The restaurant will confirm shortly. This page updates by itself.', 'Le restaurant confirme sous peu. Cette page se met à jour toute seule.'],
  b_rejected: ['Purtroppo non abbiamo posto', 'Leider ist kein Platz frei', 'Helaas is er geen plaats', 'Sorry, we\u2019re full', 'Désolés, c\u2019est complet'],
  b_rejected_sub: ['Prova un altro orario o un altro giorno.', 'Versuch eine andere Uhrzeit oder einen anderen Tag.', 'Probeer een ander tijdstip of een andere dag.', 'Try another time or day.', 'Essayez un autre horaire ou un autre jour.'],
  b_cancelled: ['Prenotazione annullata', 'Reservierung storniert', 'Reservering geannuleerd', 'Booking cancelled', 'Réservation annulée'],
  b_arrived: ['Buona cena!', 'Guten Appetit!', 'Eet smakelijk!', 'Enjoy your meal!', 'Bon appétit !'],
  venue_l: ['Locale', 'Lokal', 'Zaak', 'Place', 'Lieu'],
  day_l: ['Giorno', 'Tag', 'Dag', 'Day', 'Jour'],
  time_l: ['Ora', 'Uhrzeit', 'Tijd', 'Time', 'Heure'],
  people_l: ['Persone', 'Personen', 'Personen', 'People', 'Personnes'],
  add_cal: ['Aggiungi al calendario', 'Zum Kalender hinzufügen', 'Aan agenda toevoegen', 'Add to calendar', 'Ajouter au calendrier'],
  cancel_booking: ['Annulla la prenotazione', 'Reservierung stornieren', 'Reservering annuleren', 'Cancel booking', 'Annuler la réservation'],
  late_note: ['Se arrivi con più di 15 minuti di ritardo avvisa il ristorante o la reception.', 'Wenn du mehr als 15 Minuten später kommst, sag bitte im Restaurant oder an der Rezeption Bescheid.', 'Ben je meer dan 15 minuten te laat, laat het restaurant of de receptie het weten.', 'If you\u2019ll be more than 15 minutes late, please let the restaurant or reception know.', 'En cas de retard de plus de 15 minutes, prévenez le restaurant ou la réception.'],
  booking_off: ['Le prenotazioni online non sono attive in questo periodo.', 'Online-Reservierungen sind derzeit nicht möglich.', 'Online reserveren is op dit moment niet mogelijk.', 'Online booking is not available right now.', 'La réservation en ligne n\u2019est pas disponible en ce moment.'],
  // eventi
  all: ['Tutti', 'Alle', 'Alles', 'All', 'Tous'],
  this_week: ['Questa settimana', 'Diese Woche', 'Deze week', 'This week', 'Cette semaine'],
  later: ['Più avanti', 'Demnächst', 'Later', 'Coming up', 'Plus tard'],
  no_events: ['Nessun evento in programma per ora.', 'Im Moment sind keine Events geplant.', 'Er staan nu geen evenementen gepland.', 'No events planned right now.', 'Aucun événement prévu pour le moment.'],
  // vari
  mine: ['I miei ordini e tavoli', 'Meine Bestellungen & Tische', 'Mijn bestellingen & tafels', 'My orders & tables', 'Mes commandes & tables'],
  privacy: ['Privacy', 'Datenschutz', 'Privacy', 'Privacy', 'Confidentialité'],
  error: ['Qualcosa non ha funzionato. Riprova.', 'Da ist etwas schiefgelaufen. Bitte nochmal versuchen.', 'Er ging iets mis. Probeer het opnieuw.', 'Something went wrong. Please try again.', 'Un problème est survenu. Réessayez.'],
  offline: ['Sei offline: controlla la connessione.', 'Du bist offline: bitte Verbindung prüfen.', 'Je bent offline: controleer je verbinding.', 'You\u2019re offline: check your connection.', 'Vous êtes hors ligne : vérifiez la connexion.'],
  loading: ['Un attimo…', 'Einen Moment…', 'Even geduld…', 'One moment…', 'Un instant…'],
  not_found: ['Pagina non trovata', 'Seite nicht gefunden', 'Pagina niet gevonden', 'Page not found', 'Page introuvable'],
  e_takeaway_paused: null, e_takeaway_closed: null,
  e_name_required: ['Scrivi il tuo nome.', 'Bitte gib deinen Namen ein.', 'Vul je naam in.', 'Please enter your name.', 'Indiquez votre nom.'],
  e_pitch_required: ['Scrivi il numero della piazzola.', 'Bitte gib deine Stellplatznummer ein.', 'Vul je plaatsnummer in.', 'Please enter your pitch number.', 'Indiquez votre numéro d\u2019emplacement.'],
  e_phone_required: ['Scrivi il tuo numero di telefono.', 'Bitte gib deine Telefonnummer ein.', 'Vul je telefoonnummer in.', 'Please enter your phone number.', 'Indiquez votre numéro de téléphone.'],
  e_phone_bad: ['Controlla il numero di telefono e il prefisso del Paese.', 'Bitte prüfe Telefonnummer und Ländervorwahl.', 'Controleer je telefoonnummer en de landcode.', 'Please check your phone number and country code.', 'Vérifiez votre numéro de téléphone et l\u2019indicatif du pays.'],
  e_consent_required: ['Conferma di aver letto l\u2019informativa privacy.', 'Bitte bestätige die Datenschutzhinweise.', 'Bevestig dat je de privacyverklaring hebt gelezen.', 'Please confirm you have read the privacy notice.', 'Confirmez avoir lu la politique de confidentialité.'],
  e_too_many_orders: ['Hai già alcuni ordini in corso: aspetta che siano pronti.', 'Du hast schon offene Bestellungen: bitte warte, bis sie fertig sind.', 'Je hebt al lopende bestellingen: wacht tot ze klaar zijn.', 'You already have orders in progress: please wait until they\u2019re ready.', 'Vous avez déjà des commandes en cours : attendez qu\u2019elles soient prêtes.'],
  e_item_sold_out: ['Un piatto è appena finito: lo abbiamo tolto dal carrello.', 'Ein Gericht ist gerade ausverkauft: wir haben es entfernt.', 'Een gerecht is net uitverkocht: we hebben het verwijderd.', 'A dish just sold out: we removed it from your basket.', 'Un plat vient d\u2019être épuisé : nous l\u2019avons retiré du panier.'],
  e_extra_sold_out: ['Un ingrediente aggiunto è appena finito: lo abbiamo tolto, controlla il carrello.', 'Eine Extra-Zutat ist gerade ausgegangen: wir haben sie entfernt, bitte Warenkorb prüfen.', 'Een extra ingrediënt is net op: we hebben het verwijderd, controleer je mandje.', 'An extra ingredient has just run out: we removed it, please check your basket.', 'Un ingrédient ajouté vient de manquer : nous l\u2019avons retiré, vérifiez votre panier.'],
  e_item_not_orderable: ['Il menu è cambiato: controlla il carrello.', 'Die Speisekarte hat sich geändert: bitte Warenkorb prüfen.', 'Het menu is gewijzigd: controleer je mandje.', 'The menu has changed: please check your basket.', 'Le menu a changé : vérifiez votre panier.'],
  e_slot_full: ['Quest\u2019orario si è appena riempito: scegline un altro.', 'Diese Uhrzeit ist gerade voll geworden: bitte eine andere wählen.', 'Dit tijdstip is net volgeboekt: kies een ander.', 'That time has just filled up: please pick another.', 'Ce créneau vient d\u2019être complet : choisissez-en un autre.'],
  e_already_booked: ['C\u2019è già una prenotazione per questa piazzola in questo servizio.', 'Für diesen Stellplatz gibt es schon eine Reservierung.', 'Er is al een reservering voor deze plaats.', 'There\u2019s already a booking for this pitch at this service.', 'Il existe déjà une réservation pour cet emplacement.'],
  e_too_many_people: null, e_pizza_only: null,
};
S.e_takeaway_paused = S.to_paused;
S.e_takeaway_closed = S.to_closed;
S.e_too_many_people = S.big_group;
S.e_pizza_only = S.to_pizza_only;
S.e_empty_order = S.empty_cart;
S.e_bad_qty = S.error;

const IDX = { it: 0, de: 1, nl: 2, en: 3, fr: 4 };

export const ALLERGENS = [
  null,
  ['Glutine', 'Gluten', 'Gluten', 'Gluten', 'Gluten'],
  ['Crostacei', 'Krebstiere', 'Schaaldieren', 'Crustaceans', 'Crustacés'],
  ['Uova', 'Eier', 'Eieren', 'Eggs', 'Œufs'],
  ['Pesce', 'Fisch', 'Vis', 'Fish', 'Poisson'],
  ['Arachidi', 'Erdnüsse', 'Pinda\u2019s', 'Peanuts', 'Arachides'],
  ['Soia', 'Soja', 'Soja', 'Soy', 'Soja'],
  ['Latte', 'Milch', 'Melk', 'Milk', 'Lait'],
  ['Frutta a guscio', 'Schalenfrüchte', 'Noten', 'Tree nuts', 'Fruits à coque'],
  ['Sedano', 'Sellerie', 'Selderij', 'Celery', 'Céleri'],
  ['Senape', 'Senf', 'Mosterd', 'Mustard', 'Moutarde'],
  ['Sesamo', 'Sesam', 'Sesam', 'Sesame', 'Sésame'],
  ['Solfiti', 'Sulfite', 'Sulfieten', 'Sulphites', 'Sulfites'],
  ['Lupini', 'Lupinen', 'Lupine', 'Lupin', 'Lupin'],
  ['Molluschi', 'Weichtiere', 'Weekdieren', 'Molluscs', 'Mollusques'],
];

let current = 'en';
export function setLang(l) { current = LANGS.includes(l) ? l : 'en'; document.documentElement.lang = current; try { localStorage.setItem('mamas_lang', current); } catch (e) {} }
export function getLang() { return current; }
export function detectLang() {
  try { const s = localStorage.getItem('mamas_lang'); if (LANGS.includes(s)) return s; } catch (e) {}
  for (const l of navigator.languages || [navigator.language || 'en']) {
    const k = (l || '').slice(0, 2).toLowerCase();
    if (LANGS.includes(k)) return k;
  }
  return 'en';
}
export function t(key, vars) {
  const row = S[key];
  let s = row ? (row[IDX[current]] ?? row[0]) : key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll('{' + k + '}', v);
  return s;
}
export function has(key) { return !!S[key]; }
// contenuto multilingua dal database: {it, de, nl, en, fr}
export function tr(obj) {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  return obj[current] || obj.it || obj.en || Object.values(obj)[0] || '';
}
export function allergenName(n, lang = current) { const r = ALLERGENS[n]; return r ? r[IDX[lang]] : ''; }
export function fmtDate(d, opts) { return new Intl.DateTimeFormat(LOCALE[current], { timeZone: 'Europe/Rome', ...opts }).format(d); }
export function errorText(e) {
  const code = String(e?.message || e || '').split(':')[0].trim();
  if (S['e_' + code]) return t('e_' + code);
  if (!navigator.onLine) return t('offline');
  return t('error');
}
