# CC-app

Installeerbare webapp (geen build). Een push naar `main` zet ze via GitHub Pages online op https://ccpropertygroup.github.io.

- Deze repo is **openbaar**: zet er nooit gegevens, mailadressen, bedragen of sleutels in.
- `voor.js` laadt eerst, dan `kern.js` (gegevens, formulieren, tekenen), `cc.js`, `kempenstede.js`, `agenda.js`, `start.js`; `web.js` (module) verbindt met Firebase.
- Gegevens staan in Firestore (project `cc-property-group`, België), één document per item. Collecties: zie bovenaan `kern.js`. Foto's en pdf's: `bestanden/<id>` in stukken van 900 kB. Regels staan in de Firebase-console: enkel de CC-mail mag lezen en schrijven.
- `vendor/firebase.js` is firebase 13.5.1, gebundeld met esbuild (enkel de functies die `web.js` invoert).
- Nieuw bestand toegevoegd? Zet het ook in `VAST` in `sw.js` en verhoog `C`.
- CC is brons, Kempenstede is zilver. Teksten in het Nederlands, met je en jij.
