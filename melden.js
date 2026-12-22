/* Meldingen op dit toestel. De app meldt het toestel aan in toestellen/<id> {wie, token, vooraf (minuten), les, avond, week, geld, nieuw};
   het Apps Script CC herinneringen kijkt om de 5 minuten wat er te melden is en stuurt het via Firebase. sw.js toont de melding. */
const kanMelden = () => 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;
const meldInst = () => { try { return JSON.parse(ls('cc-meld') || 'null'); } catch { return null; } };
const toestelId = () => { let i = ls('cc-toestel'); if (!i) { i = uid(); ls('cc-toestel', i); } return i; };
const VOORAF = [['0', 'Niet'], ['15', '15 minuten vooraf'], ['30', '30 minuten vooraf'], ['60', '1 uur vooraf'], ['120', '2 uur vooraf'], ['180', '3 uur vooraf']];

const MELDSTAP = {laden: 1, worker: 2};
async function meldAan(v, stil, zeg = () => {}) {
  if (Notification.permission !== 'granted') {
    let k = 'denied'; if (!stil) { zeg('Wacht op jou…', 'Je toestel vraagt of deze app meldingen mag tonen. Kies Toestaan. Zie je geen vraag? Kijk dan bovenaan bij het webadres naar een belletje en tik erop.'); k = await Promise.race([Notification.requestPermission(), new Promise(r => setTimeout(r, 9e4, 'wacht'))]); }
    if (k !== 'granted') throw new Error(k === 'wacht' ? 'Je toestel kreeg geen antwoord op de vraag of de app meldingen mag tonen. Zet meldingen voor deze app aan bij de instellingen van je toestel, onder Apps of Sites, en probeer opnieuw.' : 'Je toestel houdt meldingen van deze app tegen. Zet ze aan bij de instellingen van je toestel, onder Apps of Sites, en probeer opnieuw.');
  }
  zeg('Aanmelden…', 'Je toestel wordt aangemeld. Dat duurt hoogstens een minuut.');
  let token; try { token = await window.meldAdres(); } catch (e) { throw new Error(!navigator.onLine ? 'Geen internet. Probeer opnieuw als je verbinding hebt.' : e?.message === 'kan niet' ? 'Dit toestel laat geen meldingen toe voor deze app. Gebruik de app op je startscherm.' : `Het aanmelden van dit toestel lukte niet (stap ${MELDSTAP[e?.message] || 3}). Sluit de app, open ze opnieuw en probeer nog eens. Lukt het dan nog niet, stuur Claude dan een schermafdruk hiervan.${e?.code || e?.name === 'AbortError' ? ' Code: ' + (e.code && typeof e.code === 'string' ? e.code : e.name) : ''}`); }
  const o = {aan: true, vooraf: +v.vooraf, les: v.les !== false, avond: v.avond !== false, week: v.week !== false, geld: v.geld !== false}, wie = ik(), {aan, ...r} = o;
  await db.doc('toestellen/' + toestelId()).set({...r, wie, token, op: new Date().toISOString(), nieuw: !stil});
  ls('cc-meld', JSON.stringify({...o, wie, token, op: Date.now()}));
}
async function meldUit() { await db.doc('toestellen/' + toestelId()).delete().catch(() => {}); ls('cc-meld', JSON.stringify({aan: false})); }
/* bij het openen: is het adres van dit toestel of de gebruiker veranderd, of is het een week geleden, dan opnieuw aanmelden */
async function meldVerver() {
  const m = meldInst(); if (!m?.aan || !db || !navigator.onLine || !kanMelden() || Notification.permission !== 'granted') return;
  try { const t = await window.meldAdres(); if (t !== m.token || m.wie !== ik() || Date.now() - m.op > 6048e5) await meldAan(m, true); } catch {}
}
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
      try { await meldAan({vooraf: n.vooraf, les: n.les !== 'Nee', avond: n.avond === 'Ja', week: n.week === 'Ja', geld: n.geld === 'Ja'}, false, zeg); } catch (e) { u.textContent = t; throw e; }
      melding('Meldingen staan aan. Binnen 10 minuten krijg je een eerste melding.'); teken(true);
    }};
};
