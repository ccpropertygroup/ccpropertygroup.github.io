/* Rit met start en stop. Zolang de app open is meet de gps; voor stukken waarin ze dicht was, rekent Google Maps de snelste weg (Apps Script, actie rit).
   klok/rit-<naam> {start, voor, lat, lng} is de lopende rit; het spoor {id, km, g: [gaten], l: laatste punt} blijft op het toestel (localStorage). plaatsen {naam, lat, lng} onthoudt namen. */
const ritVan = w => D.klok.find(k => k.id === 'rit-' + w);
const afst = (a, b, c, d) => { const g = Math.PI / 180, x = (d - b) * g * Math.cos((a + c) / 2 * g), y = (c - a) * g; return Math.sqrt(x * x + y * y) * 6371; };
const r5 = x => Math.round(x * 1e5) / 1e5;
let volgId = null, slot = null, ritBezig = '';

function spoorVan(k) {
  let s = null; try { s = JSON.parse(ls('cc-spoor') || 'null'); } catch {}
  if (s?.id !== k.start) s = {id: k.start, km: 0, g: [], l: null};
  if (!s.l && k.lat !== undefined) s.l = [new Date(k.start).getTime(), k.lat, k.lng];
  return s;
}
/* een nieuw punt: gewone verplaatsing telt mee, een gat (langer dan 90 s niets gezien en verder dan 250 m) gaat naar Google Maps */
function punt(k, pos, dwing) {
  const {latitude: a, longitude: b, accuracy: n} = pos.coords, t = pos.timestamp || Date.now(), s = spoorVan(k); if (n > (dwing ? 600 : 80)) return s;
  if (!s.l) s.l = [t, a, b];
  else {
    const d = afst(s.l[1], s.l[2], a, b), dt = Math.max(.5, (t - s.l[0]) / 1000), stil = Math.max(.015, Math.min(n, 80) * .0005);
    if (dt > 90 && d > .25) { s.g.push([s.l[1], s.l[2], a, b].map(r5)); s.l = [t, a, b]; }
    else if (d <= stil) s.l[0] = t;
    else if (d / dt < .07) { s.km += d; s.l = [t, a, b]; }
  }
  ls('cc-spoor', JSON.stringify(s)); document.querySelectorAll('[data-ritkm]').forEach(e => { e.textContent = ritStand(s); }); return s;
}
const ritStand = s => s.km >= .1 ? nf(s.km, 1) + ' km gemeten' : s.l ? 'gps staat aan' : ritBezig === 'start' ? 'locatie zoeken…' : 'geen locatie, alleen de tijd loopt';
/* de beste positie binnen 12 seconden */
const plek = () => new Promise((goed, fout) => {
  if (!navigator.geolocation) return fout({code: 0});
  let best = null, w = null, t = null, af = false;
  const stop = () => { af = true; navigator.geolocation.clearWatch(w); clearTimeout(t); }, klaarM = () => { if (af) return; stop(); best ? goed(best) : fout({code: 3}); };
  const neem = p => { if (af) return; if (!best || p.coords.accuracy < best.coords.accuracy) best = p; if (best.coords.accuracy <= 35) klaarM(); }, mis = e => { if (e.code === 1 && !af) { stop(); fout(e); } }, o = {enableHighAccuracy: true, maximumAge: 5000, timeout: 11000};
  t = setTimeout(klaarM, 12000); w = navigator.geolocation.watchPosition(neem, mis, o); 
  setTimeout(() => { if (!af && !best) navigator.geolocation.getCurrentPosition(neem, mis, {enableHighAccuracy: true, maximumAge: 12e4, timeout: 5000}); }, 5000); // niets nieuws: dan de laatst gekende plaats
});
async function volgRit() {
  const k = ritVan(ik()), aan = k && !document.hidden && navigator.geolocation;
  if (aan && volgId === null) volgId = navigator.geolocation.watchPosition(p => { const r = ritVan(ik()); if (r && ritBezig !== 'stop') punt(r, p); }, () => {}, {enableHighAccuracy: true, maximumAge: 2000});
  if (!aan && volgId !== null) { navigator.geolocation.clearWatch(volgId); volgId = null; }
  if (aan && !slot && navigator.wakeLock) { slot = 'vraag'; try { slot = await navigator.wakeLock.request('screen'); slot.addEventListener('release', () => { slot = null; }); if (!ritVan(ik())) slot.release(); } catch { slot = null; } }
  if (!k && slot?.release) slot.release();
}
document.addEventListener('visibilitychange', volgRit);

async function ritStart() {
  const w = ik(), id = 'rit-' + w; if (ritVan(w) || ritBezig) return; ritBezig = 'start';
  const p = plek().catch(e => e), nu = new Date(); ls('cc-spoor', '');
  if (!await zet('klok', id, {start: nu.toISOString(), voor: ls('cc-voor') || 'DDA'})) { ritBezig = ''; return; }
  melding('Rit gestart om ' + tijdVan(nu)); const pos = await p; ritBezig = ''; teken(true);
  if (pos?.coords) { const k = ritVan(w); if (k) { punt(k, pos, true); await schrijf('klok/' + id, 'update', {lat: r5(pos.coords.latitude), lng: r5(pos.coords.longitude)}); } }
  else melding(pos?.code === 1 ? 'Je locatie staat uit voor deze app. De tijd loopt wel, de kilometers vul je zelf in.' : 'Je locatie is niet gevonden. De tijd loopt wel, de kilometers vul je zelf in.');
}
const plaatsBij = (a, b) => D.plaatsen.map(p => [afst(a, b, p.lat, p.lng), p]).filter(x => x[0] < .15).sort((x, y) => x[0] - y[0])[0]?.[1];
async function ritStop() {
  const w = ik(), k = ritVan(w); if (!k || ritBezig) return; ritBezig = 'stop'; teken(true);
  const eind = new Date(), begin = new Date(k.start), min = (eind - begin) / 6e4; let pos = null, s = spoorVan(k), van = '', naar = '', km = '', uit = '', start = k.lat !== undefined ? [k.lat, k.lng] : null;
  try { pos = await plek(); s = punt(k, pos, true); } catch {}
  if (!pos && s.l && Date.now() - s.l[0] < 12e4) pos = {coords: {latitude: s.l[1], longitude: s.l[2]}};
  const hier = pos ? [r5(pos.coords.latitude), r5(pos.coords.longitude)] : null;
  const gaten = [...s.g].sort((a, b) => afst(...b) - afst(...a)), vraag = gaten.slice(0, 12), rest = gaten.slice(12); let r = {}, schat = rest.length > 0;
  if (mcp && navigator.onLine && (vraag.length || hier || start)) r = await roep('rit', {legs: vraag, van: start, naar: hier}).catch(() => ({}));
  const weg = som(vraag.map((g, i) => { const x = r.km?.[i]; if (x === null || x === undefined) schat = true; return x ?? afst(...g) * 1.3; }), x => x) + som(rest, g => afst(...g) * 1.3), tot = s.km + weg;
  if (start) van = plaatsBij(...start)?.naam || r.van || ''; if (hier) naar = plaatsBij(...hier)?.naam || r.naar || '';
  if (!start && !s.km) uit = 'Je locatie was niet gekend bij de start. Vul de kilometers zelf in.';
  else if (!hier && !s.km) uit = 'Je locatie is nu niet gevonden. Vul de kilometers zelf in.';
  else if (start && hier && afst(...start, ...hier) < .3 && tot < 1 && min > 10) uit = 'Je bent terug waar je vertrok, dus de app kent de afstand niet. Vul de kilometers in, of stop de volgende keer op je bestemming.';
  else { km = Math.round(tot * 10) / 10; uit = schat ? 'De kilometers zijn geschat, want Google Maps was niet bereikbaar. Kijk ze na.' : weg < tot * .05 ? 'Kilometers gemeten met gps.' : s.km < tot * .2 ? 'Kilometers berekend langs de snelste weg, want de app stond niet open tijdens het rijden.' : 'Kilometers deels gemeten met gps en deels berekend langs de snelste weg.'; }
  ritBezig = ''; teken(true);
  formulier('rit', null, {klok: 'rit-' + w, wie: w, voor: k.voor || 'DDA', datum: iso(begin), vertrek: tijdVan(begin), aankomst: tijdVan(eind), van, naar, km, retour: 'Enkel', uitleg: uit, plek: {van: start, naar: hier}});
}
/* onthoud hoe jullie een plaats noemen, zodat ze de volgende keer vanzelf verschijnt */
function onthoudPlaats(naam, p) { if (!naam || !p) return; const o = plaatsBij(...p); if (o?.naam === naam) return; zet('plaatsen', o?.id || uid(), {naam, lat: o?.lat ?? p[0], lng: o?.lng ?? p[1]}); }
