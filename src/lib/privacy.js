// Informativa privacy (bozza da far verificare). I dati del titolare arrivano da settings.privacy.
import { esc } from './util.js';

const TXT = {
  it: (o) => `<h1 class="lovelo" style="font-size:26px">Informativa privacy</h1>
<p>Questa pagina spiega come trattiamo i dati che inserisci nel portale dei locali Mama's al Camping Village Conca d'Oro (Reg. UE 2016/679, "GDPR").</p>
<h2>Titolare</h2><p>${o.owner}, ${o.address}, ${o.vat}. Contatto: <a href="mailto:${o.email}">${o.email}</a>.</p>
<h2>Quali dati</h2><ul><li>Per ordini d'asporto e prenotazioni: nome, numero di piazzola, telefono, note (per esempio allergie), lingua.</li><li>Statistiche: solo conteggi anonimi delle pagine viste per lingua. Nessun cookie di profilazione, nessun dato condiviso con terzi per pubblicità.</li></ul>
<h2>Perché</h2><p>Solo per preparare il tuo ordine o tenerti il tavolo (esecuzione della tua richiesta, art. 6.1.b GDPR). Il telefono è obbligatorio: serve solo per avvisarti o richiamarti su quell'ordine o quella prenotazione, mai per pubblicità. Le note sulle allergie servono solo alla cucina per servirti in sicurezza, con il tuo consenso esplicito (art. 9.2.a).</p>
<h2>Per quanto tempo</h2><p>Nome, piazzola, telefono e note vengono <b>cancellati automaticamente a fine settimana</b> (quella dell'ordine o della prenotazione). Restano solo numeri anonimi (quanti ordini, quanti coperti).</p>
<h2>Dove</h2><p>I dati sono conservati da Supabase (fornitore del database, server nell'Unione Europea) e il sito è pubblicato su GitHub Pages. Sul tuo telefono restano solo la lingua scelta, il link ai tuoi ordini e nome, piazzola e numero, per non riscriverli la volta dopo (memoria locale del browser, non cookie).</p>
<h2>I tuoi diritti</h2><p>Puoi chiedere accesso, correzione o cancellazione dei tuoi dati in qualsiasi momento scrivendo a ${o.email} o al ristorante. Puoi anche presentare reclamo al Garante per la protezione dei dati personali (garanteprivacy.it).</p>`,
  de: (o) => `<h1 class="lovelo" style="font-size:26px">Datenschutzhinweise</h1>
<p>Hier erklären wir, wie wir die Daten verarbeiten, die du im Portal der Mama's-Lokale im Camping Village Conca d'Oro eingibst (DSGVO, EU 2016/679).</p>
<h2>Verantwortlicher</h2><p>${o.owner}, ${o.address}, ${o.vat}. Kontakt: <a href="mailto:${o.email}">${o.email}</a>.</p>
<h2>Welche Daten</h2><ul><li>Für Bestellungen und Reservierungen: Name, Stellplatznummer, Telefon, Hinweise (z. B. Allergien), Sprache.</li><li>Statistik: nur anonyme Zählungen der Seitenaufrufe pro Sprache. Keine Tracking-Cookies, keine Weitergabe zu Werbezwecken.</li></ul>
<h2>Wozu</h2><p>Nur um deine Bestellung zuzubereiten oder deinen Tisch freizuhalten (Erfüllung deiner Anfrage, Art. 6 Abs. 1 lit. b DSGVO). Die Telefonnummer ist Pflicht: Wir nutzen sie nur, um dich zu dieser Bestellung oder Reservierung zu erreichen, nie für Werbung. Hinweise zu Allergien nutzt nur die Küche, mit deiner ausdrücklichen Einwilligung (Art. 9 Abs. 2 lit. a).</p>
<h2>Wie lange</h2><p>Name, Stellplatz, Telefon und Hinweise werden <b>am Ende der Woche automatisch gelöscht</b> (der Woche der Bestellung oder Reservierung). Es bleiben nur anonyme Zahlen.</p>
<h2>Wo</h2><p>Die Daten werden bei Supabase (Datenbankanbieter, Server in der EU) gespeichert, die Website liegt auf GitHub Pages. Auf deinem Telefon bleiben nur die Sprache, der Link zu deinen Bestellungen sowie Name, Stellplatz und Nummer, damit du sie nicht erneut eingeben musst (lokaler Browserspeicher, keine Cookies).</p>
<h2>Deine Rechte</h2><p>Du kannst jederzeit Auskunft, Berichtigung oder Löschung verlangen: ${o.email} oder direkt im Restaurant. Beschwerden kannst du an die italienische Datenschutzbehörde (garanteprivacy.it) richten.</p>`,
  nl: (o) => `<h1 class="lovelo" style="font-size:26px">Privacyverklaring</h1>
<p>Hier lees je hoe we omgaan met de gegevens die je invult in het portaal van de Mama's-zaken op Camping Village Conca d'Oro (AVG, EU 2016/679).</p>
<h2>Verwerkingsverantwoordelijke</h2><p>${o.owner}, ${o.address}, ${o.vat}. Contact: <a href="mailto:${o.email}">${o.email}</a>.</p>
<h2>Welke gegevens</h2><ul><li>Voor bestellingen en reserveringen: naam, plaatsnummer, telefoon, opmerkingen (bijv. allergieën), taal.</li><li>Statistieken: alleen anonieme tellingen van bekeken pagina's per taal. Geen trackingcookies, niets gedeeld voor reclame.</li></ul>
<h2>Waarvoor</h2><p>Alleen om je bestelling klaar te maken of je tafel vrij te houden (uitvoering van je verzoek, art. 6.1.b AVG). Je telefoonnummer is verplicht: we gebruiken het alleen om je over die bestelling of reservering te bereiken, nooit voor reclame. Opmerkingen over allergieën gebruikt alleen de keuken, met je uitdrukkelijke toestemming (art. 9.2.a).</p>
<h2>Hoe lang</h2><p>Naam, plaats, telefoon en opmerkingen worden <b>aan het eind van de week automatisch gewist</b> (de week van de bestelling of reservering). Alleen anonieme aantallen blijven over.</p>
<h2>Waar</h2><p>De gegevens worden opgeslagen bij Supabase (databaseleverancier, servers in de EU); de website staat op GitHub Pages. Op je telefoon blijven alleen de taal, de link naar je bestellingen en je naam, plaats en nummer, zodat je ze niet opnieuw hoeft in te vullen (lokale browseropslag, geen cookies).</p>
<h2>Jouw rechten</h2><p>Je kunt altijd inzage, correctie of verwijdering vragen via ${o.email} of in het restaurant. Klachten kun je indienen bij de Italiaanse privacytoezichthouder (garanteprivacy.it).</p>`,
  en: (o) => `<h1 class="lovelo" style="font-size:26px">Privacy notice</h1>
<p>This page explains how we handle the data you enter in the portal of the Mama's venues at Camping Village Conca d'Oro (EU Regulation 2016/679, "GDPR").</p>
<h2>Controller</h2><p>${o.owner}, ${o.address}, ${o.vat}. Contact: <a href="mailto:${o.email}">${o.email}</a>.</p>
<h2>What data</h2><ul><li>For takeaway orders and bookings: name, pitch number, phone, notes (for example allergies), language.</li><li>Statistics: only anonymous counts of pages viewed per language. No tracking cookies, nothing shared for advertising.</li></ul>
<h2>Why</h2><p>Only to prepare your order or keep your table (performing your request, Art. 6(1)(b) GDPR). Your phone number is required: we only use it to contact you about that order or booking, never for advertising. Allergy notes are used only by the kitchen to serve you safely, with your explicit consent (Art. 9(2)(a)).</p>
<h2>How long</h2><p>Name, pitch, phone and notes are <b>deleted automatically at the end of the week</b> (the week of the order or booking). Only anonymous numbers remain.</p>
<h2>Where</h2><p>Data is stored by Supabase (database provider, servers in the EU) and the website is hosted on GitHub Pages. Your phone only stores your language, the link to your orders and your name, pitch and number, so you don't have to retype them (local browser storage, not cookies).</p>
<h2>Your rights</h2><p>You can ask for access, correction or deletion at any time by writing to ${o.email} or at the restaurant. You can also complain to the Italian Data Protection Authority (garanteprivacy.it).</p>`,
  fr: (o) => `<h1 class="lovelo" style="font-size:26px">Politique de confidentialité</h1>
<p>Cette page explique comment nous traitons les données que vous saisissez sur le portail des lieux Mama's au Camping Village Conca d'Oro (Règlement UE 2016/679, « RGPD »).</p>
<h2>Responsable</h2><p>${o.owner}, ${o.address}, ${o.vat}. Contact : <a href="mailto:${o.email}">${o.email}</a>.</p>
<h2>Quelles données</h2><ul><li>Pour les commandes à emporter et les réservations : nom, numéro d'emplacement, téléphone, remarques (par exemple allergies), langue.</li><li>Statistiques : uniquement des comptages anonymes de pages vues par langue. Aucun cookie de suivi, rien n'est partagé à des fins publicitaires.</li></ul>
<h2>Pourquoi</h2><p>Uniquement pour préparer votre commande ou garder votre table (exécution de votre demande, art. 6.1.b RGPD). Le téléphone est obligatoire : il sert uniquement à vous joindre au sujet de cette commande ou réservation, jamais à des fins publicitaires. Les remarques sur les allergies ne servent qu'à la cuisine, avec votre consentement explicite (art. 9.2.a).</p>
<h2>Combien de temps</h2><p>Nom, emplacement, téléphone et remarques sont <b>effacés automatiquement à la fin de la semaine</b> (celle de la commande ou de la réservation). Seuls des chiffres anonymes restent.</p>
<h2>Où</h2><p>Les données sont conservées par Supabase (fournisseur de base de données, serveurs dans l'UE) et le site est hébergé sur GitHub Pages. Votre téléphone ne garde que la langue, le lien vers vos commandes et vos nom, emplacement et numéro, pour ne pas les ressaisir (stockage local du navigateur, pas de cookies).</p>
<h2>Vos droits</h2><p>Vous pouvez demander l'accès, la rectification ou l'effacement à tout moment en écrivant à ${o.email} ou au restaurant. Vous pouvez aussi saisir l'autorité italienne de protection des données (garanteprivacy.it).</p>`,
};
export function privacyHtml(lang, p) {
  const o = { owner: esc(p.owner || '—'), address: esc(p.address || ''), vat: esc(p.vat || ''), email: esc(p.email || '') };
  return (TXT[lang] || TXT.en)(o);
}
