/* Meldingen op dit toestel. De app meldt het toestel aan in toestellen/<id> {wie, token, vooraf (minuten), les, avond, week, geld, nieuw};
   het Apps Script CC herinneringen kijkt om de 5 minuten wat er te melden is en stuurt het via Firebase. sw.js toont de melding. */
const kanMelden = () => 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;
const meldInst = () => { try { return JSON.parse(ls('cc-meld') || 'null'); } catch { return null; } };
const toestelId = () => { let i = ls('cc-toestel'); if (!i) { i = uid(); ls('cc-toestel', i); } return i; };
const VOORAF = [['0', 'Niet'], ['15', '15 minuten vooraf'], ['30', '30 minuten vooraf'], ['60', '1 uur vooraf'], ['120', '2 uur vooraf'], ['180', '3 uur vooraf']];

const SAMSUNG = /SamsungBrowser/.test(navigator.userAgent); // Samsung Internet 31 geeft op de vraag nooit antwoord (gezien op 22 december 2026): daar moet de app via Chrome op het toestel
const HOETOE = SAMSUNG ? 'Samsung Internet laat meldingen van deze app niet door. Open Chrome, ga naar ccpropertygroup.github.io, log in en kies bij de drie puntjes Toevoegen aan startscherm. Zet de meldingen aan in die nieuwe app en verwijder deze.'
  : 'Je toestel laat deze app nog geen meldingen tonen. Houd het CC-icoon ingedrukt, tik op App-info en zet Meldingen aan. Open daarna de app opnieuw, dan gaat de rest vanzelf.';
/* De vraag van het toestel kan onzichtbaar blijven, en sommige browsers melden niet dat het antwoord ja was. Daarom vragen we het intussen ook langs twee andere wegen
   (permissions en pushManager) en zetten we de bevindingen als hulp in toestellen/<id>, zonder token, zodat Claude kan zien waar het vastzit. */
const metGrens = (p, ms) => Promise.race([Promise.resolve(p).catch(e => 'fout ' + (e?.name || '')), new Promise(r => setTimeout(r, ms, 'geen antwoord'))]);
async function meldStaat() {
  const [q, p] = await Promise.all([metGrens(navigator.permissions?.query({name: 'notifications'}).then(x => x.state), 1500), metGrens(navigator.serviceWorker.getRegistration().then(r => r ? r.pushManager.permissionState({userVisibleOnly: true}) : 'geen worker'), 1500)]);
  return {n: Notification.permission, q: String(q), p: String(p)};
}
async function magAl() {
  if (Notification.permission === 'granted') return true; if (Notification.permission === 'denied') return false; const s = await meldStaat(); if (s.q !== 'granted' && s.p !== 'granted') return false;
  try { Object.defineProperty(Notification, 'permission', {configurable: true, get: () => 'granted'}); } catch {} return Notification.permission === 'granted';
}
async function meldHulp(extra) { try { if (meldInst()?.aan) return; const s = await meldStaat(); await db.doc('toestellen/' + toestelId()).set({wie: ik(), op: new Date().toISOString(), hulp: {...s, app: !!staatOp, ua: navigator.userAgent, merk: (navigator.userAgentData?.brands || []).map(b => b.brand + ' ' + b.version).join(', '), ...extra}}); } catch {} }
async function magMelden(zeg) {
  zeg('Wacht op jou…', 'Je toestel vraagt of deze app meldingen mag tonen. Kies Toestaan.'); let klok, hulp, antwoord = 'open'; const t0 = Date.now();
  const vraag = Promise.resolve(Notification.requestPermission()).then(k => { antwoord = k; return k === 'granted' ? k : magAl().then(m => m ? 'granted' : k); }), mag = new Promise(r => { klok = setInterval(async () => { if (Notification.permission === 'denied') r('denied'); else if (await magAl()) r('granted'); }, 1000); });
  hulp = setTimeout(() => { zeg('Wacht op jou…', SAMSUNG ? HOETOE : 'Zie je geen vraag? ' + HOETOE.slice(HOETOE.indexOf('Houd '))); meldHulp({antwoord, sek: 5}); }, 5000);
  let k = 'default'; try { k = await Promise.race([vraag, mag, new Promise(r => setTimeout(r, 12e4, 'default'))]); } finally { clearInterval(klok); clearTimeout(hulp); }
  if (k !== 'granted') meldHulp({antwoord, uit: k, sek: Math.round((Date.now() - t0) / 1000)}); return k;
}
const MELDSTAP = {laden: 1, worker: 2};
async function meldAan(v, stil, zeg = () => {}) {
  if (stil && !await magAl()) throw new Error('geen toestemming');
  if (Notification.permission !== 'granted') { // meteen vragen: na een wachttijd telt de tik niet meer
    const k = await magMelden(zeg); if (k !== 'granted') throw new Error(k === 'default' ? HOETOE : 'Je toestel houdt meldingen van deze app tegen. Zet ze aan bij de instellingen van je toestel, onder Apps (deze app en je browser), en open de app opnieuw. De rest gaat dan vanzelf.');
  }
  zeg('Aanmelden…', 'Je toestel wordt aangemeld. Dat duurt hoogstens een minuut.');
  let token; try { token = await window.meldAdres(); } catch (e) { meldHulp({stap: String(e?.message || '').slice(0, 200), code: String(e?.code || e?.name || '')}); throw new Error(!navigator.onLine ? 'Geen internet. Probeer opnieuw als je verbinding hebt.' : e?.message === 'kan niet' ? 'Dit toestel laat geen meldingen toe voor deze app. Gebruik de app op je startscherm.' : `Het aanmelden van dit toestel lukte niet (stap ${MELDSTAP[e?.message] || 3}). Sluit de app, open ze opnieuw en probeer nog eens. Lukt het dan nog niet, stuur Claude dan een schermafdruk hiervan.${e?.code || e?.name === 'AbortError' ? ' Code: ' + (e.code && typeof e.code === 'string' ? e.code : e.name) : ''}`); }
  const o = {aan: true, vooraf: +v.vooraf, les: v.les !== false, avond: v.avond !== false, week: v.week !== false, geld: v.geld !== false}, wie = ik(), {aan, ...r} = o;
  await db.doc('toestellen/' + toestelId()).set({...r, wie, token, op: new Date().toISOString(), nieuw: !stil});
  ls('cc-meld', JSON.stringify({...o, wie, token, op: Date.now()})); ls('cc-meldwil', '');
}
async function meldUit() { ls('cc-meldwil', ''); await db.doc('toestellen/' + toestelId()).delete().catch(() => {}); ls('cc-meld', JSON.stringify({aan: false})); }
/* bij het openen: is het adres van dit toestel of de gebruiker veranderd, of is het een week geleden, dan opnieuw aanmelden */
async function meldVerver() {
  const wil = ls('cc-meldwil'); if (wil && db && navigator.onLine && kanMelden()) { if (!await magAl()) return meldHulp({antwoord: 'bij openen'}); try { await meldAan(JSON.parse(wil)); melding('Meldingen staan aan. Binnen 10 minuten krijg je een eerste melding.'); teken(true); } catch {} return; }
  const m = meldInst(); if (!m?.aan || !db || !navigator.onLine || !kanMelden() || !await magAl()) return;
  try { const t = await window.meldAdres(); if (t !== m.token || m.wie !== ik() || Date.now() - m.op > 6048e5) await meldAan(m, true); } catch {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && !dlg.open && ls('cc-meldwil')) meldVerver(); });
const meldVraag = () => staatOp && kanMelden() && !meldInst() && !ls('cc-geenmeld') ? '<div class="note" style="margin:18px 0 0"><span>Krijg een melding voor je afspraken, de btw en late facturen.</span><span class="acts"><button class="btn" data-do="geenmeld">Later</button><button class="btn p" data-do="meld">Zet aan</button></span></div>' : '';
FORM.meld = () => {
  if (!kanMelden()) { melding('Dit toestel laat hier geen meldingen toe. Gebruik de app op je startscherm.'); return; }
  const m = meldInst() || {}, jn = b => b === false ? 'Nee' : 'Ja', k = ik() === 'Kaelan';
  return {titel: 'Meldingen op dit toestel', f: 'c', uitleg: `Je krijgt meldingen voor ${ik()} en voor jullie allebei. Zet ze op elk toestel apart aan.`,
    v: {aan: m.aan === false ? 'Uit' : 'Aan', vooraf: String(m.vooraf ?? 60), les: jn(m.les), avond: jn(m.avond), week: jn(m.week), geld: jn(m.geld)},
    velden: [['aan', 'Meldingen', 'seg', ['Aan', 'Uit']], ['vooraf', 'Voor een afspraak begint', 'sel', VOORAF], k && ['les', 'Ook voor je lessen en examens', 'seg', ['Ja', 'Nee']], ['avond', 'Om 20 uur: wat staat er morgen op het programma', 'seg', ['Ja', 'Nee']], ['week', 'Op zondagavond: jullie weekoverzicht', 'seg', ['Ja', 'Nee']], ['geld', 'Btw, facturen en een vergeten klok', 'seg', ['Ja', 'Nee']]],
    bij: f => ['vooraf', 'les', 'avond', 'week', 'geld'].forEach(x => toon(f, x, f.aan.value === 'Aan' && (x !== 'les' || f.vooraf.value !== '0'))),
    async bewaar(n, f) {
      if (n.aan === 'Uit') { await meldUit(); melding('Meldingen staan uit op dit toestel'); teken(true); return; }
      const u = $('p.mut', f), t = u.textContent, zeg = (knop, uitleg) => { if (f.isConnected) { $('#fo').textContent = knop; u.textContent = uitleg; } };
      const wil = {vooraf: n.vooraf, les: n.les !== 'Nee', avond: n.avond === 'Ja', week: n.week === 'Ja', geld: n.geld === 'Ja'}; ls('cc-meldwil', JSON.stringify(wil)); // lukt het pas later, dan meldt meldVerver het toestel aan
      try { await meldAan(wil, false, zeg); } catch (e) { u.textContent = t; throw e; }
      melding('Meldingen staan aan. Binnen 10 minuten krijg je een eerste melding.'); teken(true);
    }};
};
