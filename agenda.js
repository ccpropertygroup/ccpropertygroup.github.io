/* Agenda: lezen en schrijven in Google Agenda via het Apps Script in het CC-account; sync/google is de kopie voor als er geen internet is */
const CAL = 'Kaelan & Seppe', GC = '';
const HER = {'Eenmalig': '', 'Elke week': 'FREQ=WEEKLY', 'Om de 2 weken': 'FREQ=WEEKLY;INTERVAL=2', 'Elke maand': 'FREQ=MONTHLY'};
const afspraken = () => [
  ...(D.goog?.items || []).map(e => ({...e, g: 1})),
  ...D.agenda.filter(e => !e.gid).map(e => ({id: e.id, t: e.wat, d: e.datum, s: e.van || '', e: e.tot || '', l: e.waar || '', wie: e.wie, los: 1}))
].map(e => ({...e, wie: e.wie || (/seppe/i.test(e.t) && /kaelan/i.test(e.t) ? 'Beiden' : /seppe/i.test(e.t) ? 'Seppe' : /kaelan/i.test(e.t) ? 'Kaelan' : '')}))
  .sort((a, b) => (a.d + a.s).localeCompare(b.d + b.s));
const evHtml = e => { const kan = e.los || (mcp && e.k); return `<${kan ? `button data-do="${e.los ? 'ag' : 'gev'}:${esc(e.id)}"` : 'div'} class="ev ${e.wie === 'Seppe' ? 's' : e.wie ? 'k' : ''}"><b>${esc(e.t)}</b><span class="mut sm">${esc(pt([e.s ? e.s + (e.e ? '–' + e.e : '') : 'Hele dag', e.l, e.los && mcp ? 'nog niet in Google Agenda' : '']))}</span></${kan ? 'button' : 'div'}>`; };
V.agenda = () => {
  const nu = vandaag(), a = afspraken(), los = D.agenda.filter(e => !e.gid).length;
  const st = bezig ? 'Bijwerken…' : syncT || (D.goog?.op ? 'Google Agenda bijgewerkt op ' + fd(new Date(D.goog.op), {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : mcp ? 'Google Agenda is nog niet gekoppeld aan deze app.' : 'Google Agenda is nog niet gekoppeld. Afspraken blijven in de app staan.');
  return `<div class="top"><h1>Agenda</h1>${stap('wk', `${kort(S.w)} – ${kort(dPlus(S.w, 6))}`)}</div>
<div class="note"><span>${esc(st)}</span><span class="acts">${mcp && los ? `<button class="btn p" data-do="push">Zet ${los} in Google Agenda</button>` : ''}${mcp ? `<button class="btn" data-do="sync">${D.goog ? 'Bijwerken' : 'Koppel Google Agenda'}</button>` : ''}</span></div>
${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = dPlus(S.w, i), e = a.filter(x => x.d <= d && (x.tot || x.d) >= d), t = D.taken.filter(x => !x.klaar && x.tegen === d); return `<div class="wk ${d === nu ? 'nu' : ''}"><div><b>${dag(d).getDate()}</b>${fd(d, {weekday: 'short'})}</div><div>${e.map(evHtml).join('')}${t.map(x => `<button class="ev t" data-do="taak:${esc(x.id)}"><b>${esc(x.wat)}</b><span class="mut sm">Taak${x.wie ? ' van ' + esc(x.wie) : ''}</span></button>`).join('')}${e.length || t.length ? '' : '<span class="mut sm" style="display:block;padding-top:8px">Vrij</span>'}</div></div>`; }).join('')}
${S.w !== maandag(nu) ? '<button class="btn" data-do="wk:0" style="margin-top:14px">Naar deze week</button>' : ''}${fab('ag', 'Afspraak')}`;
};
const tijdFout = o => !o.wat ? 'Vul in wat er gepland is.' : !o.datum ? 'Kies een datum.' : o.van && o.tot && o.tot <= o.van ? 'Het einde moet na het begin vallen.' : !o.van && o.tot ? 'Vul ook het beginuur in.' : '';
FORM.ag = id => {
  const o = vind('agenda', id), nu = vandaag();
  return {titel: o ? 'Afspraak wijzigen' : 'Afspraak toevoegen', v: o || {wie: ik(), her: 'Eenmalig', datum: S.v === 'agenda' && (nu < S.w || nu > dPlus(S.w, 6)) ? S.w : nu},
    velden: [['wat', 'Wat', 'text', 'placeholder="bv. werk, bezichtiging, bank"'], ['wie', 'Wie', 'seg', [...P, 'Beiden']], ['datum', 'Datum', 'date'], [['van', 'Van', 'time'], ['tot', 'Tot', 'time']], ['waar', 'Waar', 'text'], [['her', 'Herhalen', 'sel', Object.keys(HER)], ['eind', 'Herhalen tot en met', 'date']]],
    bij: f => toon(f, 'eind', f.her.value !== 'Eenmalig'), check: o => tijdFout(o) || (HER[o.her] && o.eind && o.eind < o.datum ? 'De einddatum valt voor de eerste keer.' : ''),
    async bewaar(n) { if (!HER[n.her]) n.eind = ''; const x = id || uid(); if (!await zet('agenda', x, n)) return false; S.w = maandag(n.datum); if (mcp && ls('cc-gc')) duw({...n, id: x}); else melding(mcp ? 'Bewaard. Koppel Google Agenda om ze ook daar te zetten.' : 'Afspraak bewaard'); },
    wis: o && (() => wis('agenda', o, 'Afspraak'))};
};
const tijden = o => { const eind = o.tot || (o.van ? (+o.van.slice(0, 2) >= 23 ? '23:59' : p2(+o.van.slice(0, 2) + 1) + o.van.slice(2, 5)) : ''); return o.van ? {startTime: `${o.datum}T${o.van.slice(0, 5)}:00`, endTime: `${o.datum}T${eind.slice(0, 5)}:00`} : {allDay: true, startTime: o.datum + 'T00:00:00', endTime: dPlus(o.eindd && o.eindd > o.datum ? o.eindd : o.datum, 1) + 'T00:00:00'}; };
FORM.gev = id => {
  const e = D.goog?.items.find(x => x.id === id); if (!e || !mcp) return;
  return {titel: 'Afspraak wijzigen', uitleg: e.r ? 'Dit is een herhaalde afspraak. Je wijzigt alleen deze keer.' : '', v: {wat: e.t, datum: e.d, van: e.s, tot: e.e, waar: e.l},
    velden: [['wat', 'Wat', 'text'], ['datum', 'Datum', 'date'], [['van', 'Van', 'time'], ['tot', 'Tot', 'time']], ['waar', 'Waar', 'text']], check: tijdFout,
    async bewaar(n) { try { await roep('update_event', {calendarId: e.k, eventId: id, summary: n.wat, location: n.waar, ...tijden({...n, eindd: n.datum === e.d ? e.tot : ''})}); } catch (x) { throw new Error(gcFout(x)); } melding('Aangepast in Google Agenda'); S.w = maandag(n.datum); haal(); },
    wis: async () => { try { await roep('delete_event', {calendarId: e.k, eventId: id}); melding('Verwijderd uit Google Agenda'); haal(); } catch (x) { melding(gcFout(x)); } }};
};
async function roep(t, i) {
  const r = await mcp.callTool(GC, t, i), p = r?.payload; if (p !== undefined && p !== null) { if (typeof p !== 'string') return p; try { return JSON.parse(p); } catch { return {}; } }
  const b = r?.content?.find?.(c => c.type === 'text'); try { return b ? JSON.parse(b.text) : {}; } catch { return {}; }
}
const gcFout = e => ({offline: 'Geen internet. Je ziet de agenda zoals ze laatst was.', toegang: 'Log opnieuw in om de agenda bij te werken.', cc: 'De agenda “Kaelan & Seppe” staat niet in dit Google-account.'}[e?.code] || 'Google Agenda reageert nu niet. Probeer het later opnieuw.');
async function kalenders() { const l = (await roep('list_calendars', {})).calendars || []; if (!l.some(c => c.summary === CAL)) throw {code: 'cc'}; return l; }
let laatst = 0, nogDuwen = false; // nogDuwen: er kwam een afspraak bij terwijl de agenda net bijwerkte
async function haal() {
  if (bezig || !mcp) return; bezig = true; syncT = ''; if (S.v === 'agenda') teken();
  try {
    const van = dPlus(maandag(vandaag()), -14), tot = dPlus(vandaag(), 120), items = [];
    for (const c of (await kalenders()).filter(c => !c.id.includes('#holiday'))) {
      let pageToken, n = 0; const k = c.summary === CAL ? c.id : '';
      do {
        const r = await roep('list_events', {calendarId: c.id, startTime: van + 'T00:00:00', endTime: tot + 'T00:00:00', pageSize: 250, orderBy: 'startTime', ...(pageToken ? {pageToken} : {})});
        for (const e of r.events || []) if (e.status !== 'cancelled') {
          const s = e.start || {}, x = e.end || {}, b = {id: e.id, t: (e.summary || 'Afspraak').slice(0, 200), l: (e.location || '').slice(0, 120), k, r: e.recurringEventId ? 1 : 0};
          if (s.date) { const l = dPlus(x.date || dPlus(s.date, 1), -1); items.push({...b, d: s.date, tot: l > s.date ? l : '', s: '', e: ''}); }
          else if (s.dateTime) { const p = new Date(s.dateTime), q = new Date(x.dateTime || s.dateTime), h = y => p2(y.getHours()) + ':' + p2(y.getMinutes()); items.push({...b, d: iso(p), tot: iso(q) > iso(p) ? iso(q) : '', s: h(p), e: h(q)}); }
        }
        pageToken = r.nextPageToken;
      } while (pageToken && ++n < 6);
    }
    ls('cc-gc', '1'); laatst = Date.now();
    if (!D.goog || JSON.stringify(D.goog.items) !== JSON.stringify(items.slice(0, 700)) || Date.now() - new Date(D.goog.op) > 6e5) await zet('sync', 'google', {op: new Date().toISOString(), items: items.slice(0, 700)});
  } catch (e) { syncT = gcFout(e); } finally { bezig = false; if (S.v === 'agenda' || S.v === 'home') teken(); if (nogDuwen) setTimeout(duw, 0); }
}
async function duw(nieuw) {
  if (bezig) { nogDuwen = true; return; } if (!mcp) return; nogDuwen = false; bezig = true; syncT = ''; teken(); let n = 0;
  try {
    const c = (await kalenders()).find(c => c.summary === CAL), los = D.agenda.filter(e => !e.gid && e.id !== nieuw?.id); if (nieuw) los.push(nieuw);
    for (const e of los) {
      const naam = e.wie === 'Beiden' ? 'Kaelan en Seppe' : e.wie, hr = HER[e.her], tot = e.eind ? ';UNTIL=' + e.eind.replace(/-/g, '') + (e.van ? 'T225959Z' : '') : '';
      const r = await roep('create_event', {calendarId: c.id, summary: naam + ' – ' + e.wat, ...tijden(e), ...(e.waar ? {location: e.waar} : {}), ...(hr ? {recurrenceData: ['RRULE:' + hr + tot]} : {}), colorId: e.wie === 'Seppe' ? '7' : e.wie === 'Kaelan' ? '5' : '8'});
      await schrijf('agenda/' + e.id, 'update', {gid: r.id || 'ja'}); n++;
    }
    if (n) melding(n === 1 ? 'In Google Agenda gezet' : n + ' afspraken in Google Agenda gezet');
  } catch (e) { syncT = gcFout(e); } finally { bezig = false; }
  if (syncT) { teken(); return; }
  await haal();
  if (!syncT) for (const e of D.agenda.filter(e => e.gid)) schrijf('agenda/' + e.id, 'delete');
}
