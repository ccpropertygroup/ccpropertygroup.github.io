# CC-app

## Zuinig werken (minder tokens)

- Zoek eerst met Graphify als die connector aanstaat (`graphify_find`, `graphify_node`, `query_graph`; repo `ccpropertygroup/ccpropertygroup.github.io`) en lees dan enkel dat stuk. Lees nooit alle bestanden in één keer.
- Zonder Graphify: `grep -n` op de naam en lees de regels errond. Schermen heten `V.<naam>`, formulieren `FORM.<naam>`, knoppen staan in `DO` in `start.js`. Routes staan in `ROUTE` in `kern.js`.
- Open `vendor/`, `letters/` en de afbeeldingen nooit als tekst: samen zijn ze ruim 1 MB.
- De regels code zijn lang. Beperk zoekresultaten met `cut -c1-300`.

## Hoe het werkt

Installeerbare webapp (geen build). Een push naar `main` zet ze via GitHub Pages online op https://ccpropertygroup.github.io. De app start uit de kopie op het toestel; enkele seconden later kijkt `sw.js` of er iets nieuws is en vraagt de app om te vernieuwen.

- Deze repo is **openbaar**: zet er nooit gegevens, mailadressen, bedragen of sleutels in.
- `voor.js` laadt eerst, dan `kern.js` (gegevens, formulieren, tekenen), `cc.js`, `kempenstede.js`, `agenda.js`, `geld.js` (klok, btw per kwartaal, geld vooruit, reservekopie), `rit.js` (rit met start en stop, gps), `dossier.js` (bankdossier als pdf), `melden.js` (meldingen aanzetten), `start.js`; `web.js` (module) verbindt met Firebase.
- Gegevens staan in Firestore (project `cc-property-group`, België), één document per item. Collecties: zie bovenaan `kern.js`. Foto's en pdf's: `bestanden/<id>` in stukken van 900 kB. Regels staan in de Firebase-console: enkel de CC-mail mag lezen en schrijven.
- `vendor/firebase.js` is firebase 13.5.1, gebundeld met esbuild (enkel de functies die `web.js` invoert). `vendor/pdf.js` is jsPDF 4.2.1 met de letters Jost, Marcellus en Bodoni Moda, en laadt pas bij het eerste dossier.
- Eigen code aangepast? Dan hoeft er niets in `sw.js`. Nieuw bestand? Zet het in `EIGEN` in `sw.js` en verhoog `C`. Iets veranderd in `vendor/`, `letters/` of een afbeelding? Verhoog `C`.
- Letters staan in `letters/` (geen Google Fonts meer).
- CC is brons, Kempenstede is zilver. Teksten in het Nederlands, met je en jij.
- Agenda en reservekopie lopen via twee Apps Scripts in het CC-account (adressen in `config.js`): `AGENDA` (list_calendars, list_events, create_event, update_event, delete_event) en `KOPIE` (reservekopie, bestand, rit: afstand en adres via de Maps-dienst van Apps Script, die geen extra rechten vraagt). Ze controleren het inlogbewijs van Firebase. Breid de rechten van een bestaand script niet uit: Google toont dan een foutpagina in plaats van de toestemming. Maak liever een nieuw script en gebruik daar Nieuwe implementatie.
- Samsung Internet kleurt donkere sites zelf bij. Daarom staan `color-scheme` (meta en CSS) en een `prefers-color-scheme: dark`-regel in `index.html`; laat die staan.
- Een derde Apps Script (CC lessenrooster) staat los van de app: het leest om de 2 uur een openbaar lessenrooster en houdt daarmee een eigen agenda in het CC-account bij. De app toont die vanzelf, want ze leest alle agenda's van het account. Nieuw schooljaar: `KLAS` in dat script aanpassen.
- Een vierde Apps Script (CC herinneringen) kijkt om de 5 minuten in de agenda's en in Firestore, en stuurt meldingen via Firebase Cloud Messaging naar de toestellen in `toestellen` (aangezet in `melden.js`, getoond door `sw.js`). Op zondagavond stuurt het een melding die in de app het weekoverzicht opent (`V.week` in `cc.js`). Het stuurt geen mails, enkel meldingen. `vendor/melding.js` is het stuk messaging van firebase 13.5.1 en laadt pas als je meldingen aanzet.
