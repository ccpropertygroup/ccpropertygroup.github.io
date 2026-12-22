/* Klok (start en stop), btw per kwartaal, geld vooruit en de wekelijkse reservekopie naar Google Drive */

/* ---- klok ---- één document per persoon: klok/Kaelan, klok/Seppe {start, voor} */
const klokVan = w => D.klok.find(k => k.id === w);
const tijdVan = d => p2(d.getHours()) + ':' + p2(d.getMinutes());
const duur = s => { const m = Math.max(0, Math.floor((Date.now() - new Date(s)) / 6e4)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' u ' + p2(m % 60); };
const sinds = s => { const d = new Date(s), dg = iso(d); return (dg === vandaag() ? '' : dg === dPlus(vandaag(), -1) ? 'gisteren ' : kort(dg) + ' ') + tijdVan(d); };
function klokHtml(wat = 'alles') {
  const w = ik(), uren = wat !== 'rit', rit = wat !== 'uren', k = uren && klokVan(w), r = rit && ritVan(w), stop = (doe, t, b) => `<button class="btn p" data-do="${doe}" ${b ? 'disabled' : ''}><i class="st"></i>${t}</button>`;
  const paneel = (s, t, extra, knop) => `<div class="klok aan"><div><b data-duur="${esc(s)}">${duur(s)}</b><span class="mut sm">${t} ${esc(sinds(s))}${extra}</span></div>${knop}</div>`;
  const kn = [uren && !k && `<button class="btn ${r ? '' : 'p'}" data-do="start"><i></i>Start werk</button>`, rit && !r && `<button class="btn ${k ? '' : 'p'}" data-do="ritstart"><i></i>Start rit</button>`].filter(Boolean);
  const a = D.klok.filter(x => (uren && x.id !== w && P.includes(x.id)) || (rit && x.id.startsWith('rit-') && x.id !== 'rit-' + w));
  return `${k ? paneel(k.start, 'Bezig sinds', '', stop('stop:' + w, 'Stop werk')) : ''}${r ? paneel(r.start, 'Onderweg sinds', ` · <span data-ritkm>${ritStand(spoorVan(r))}</span>`, stop('ritstop', ritBezig === 'stop' ? 'Berekenen…' : 'Stop rit', ritBezig === 'stop')) : ''}${kn.length ? `<div class="kst">${kn.join('')}</div>` : ''}${a.length ? `<p class="mut sm" style="margin-top:10px">${a.map(x => `${esc(x.id.replace('rit-', ''))} is ${x.id.startsWith('rit-') ? 'onderweg' : 'bezig'} sinds ${esc(sinds(x.start))} (<span data-duur="${esc(x.start)}">${duur(x.start)}</span>)`).join('<br>')}</p>` : ''}`;
}
setInterval(() => document.querySelectorAll('[data-duur]').forEach(e => { e.textContent = duur(e.dataset.duur); }), 15000);
async function klokStart() { const w = ik(); if (klokVan(w)) return; if (await zet('klok', w, {start: new Date().toISOString(), voor: ls('cc-voor') || 'DDA'})) melding('Klok gestart om ' + tijdVan(new Date())); }
function klokStop(w) {
  const k = klokVan(w); if (!k) return;
  const r = d => new Date(Math.round(d / 3e5) * 3e5), a = r(new Date(k.start)), b = r(new Date()), dg = iso(a), zelfde = dg === iso(b), u = (b - a) / 36e5;
  formulier('uur', null, {klok: w, wie: w, voor: k.voor || 'DDA', datum: dg, van: tijdVan(a), ...(zelfde && u > 0 ? {tot: tijdVan(b), uren: Math.round(u * 100) / 100} : {}),
    uitleg: zelfde ? 'Afgerond op 5 minuten. Vul je pauze in en wat je gedaan hebt.' : `De klok liep nog van ${lang(dg)}. Vul in wanneer je toen gestopt bent.`});
}

/* ---- btw per kwartaal (enkel CC) ---- een factuur telt op de dag dat ze verstuurd is, niet-gefactureerde uren in de maand van het werk */
const ddaMaanden = () => [...new Set([...D.uren.filter(u => u.voor === 'DDA').map(u => u.datum.slice(0, 7)), ...D.facturen.map(f => f.id)])].sort();
const kwVan = m => m.slice(0, 4) + '-' + Math.ceil(+m.slice(5, 7) / 3);
function btwKw(kw) {
  const [j, q] = kw.split('-').map(Number), ms = [0, 1, 2].map(i => j + '-' + p2((q - 1) * 3 + 1 + i)), k = D.kosten.filter(k => firma(k) === 'CC' && ms.includes(k.datum.slice(0, 7)));
  const uit = som([...k, ...ms.flatMap(m => vastIn('CC', m))], k => num(k.bedrag) - zonderBtw(k)), xs = ddaMaanden().map(factuurVan).filter(x => ms.includes((x.f?.op || x.m).slice(0, 7)));
  return {in: som(xs, x => x.btw), uit, saldo: som(xs, x => x.btw) - uit};
}
function btwHtml() {
  const nu = kwVan(vandaag().slice(0, 7)), r = [1, 2, 3, 4].map(q => ({q, kw: S.j + '-' + q, ...btwKw(S.j + '-' + q)}));
  return `<section><h2>Btw per kwartaal</h2><div class="scroll"><table class="pe"><thead><tr><th></th><th>Op facturen</th><th>Op kosten</th><th>Opzij zetten</th></tr></thead><tbody>${r.map(x => `<tr ${x.kw > nu ? 'class="mut"' : ''}><td>${x.kw === nu ? '<b class="br" style="font-weight:500">' : ''}Kwartaal ${x.q}${x.kw === nu ? '</b>' : ''}</td><td>${eur2(x.in)}</td><td>${eur2(x.uit)}</td><td class="${x.saldo > .004 && x.kw <= nu ? 'br' : ''}">${eur2(x.saldo)}</td></tr>`).join('')}</tbody></table></div><p class="sm mut" style="margin-top:10px">Een min bij Opzij zetten betekent dat je btw terugkrijgt. Dit is een schatting: van auto en restaurant mag je maar een deel aftrekken. Je boekhouder geeft het juiste bedrag.</p></section>`;
}

/* ---- geld vooruit (enkel CC, bedragen met btw) ---- */
function vooruit(doel) {
  const nu = vandaag(), m0 = nu.slice(0, 7), ms = [0, 1, 2, 3].map(i => mndPlus(m0, i)), R = Object.fromEntries(ms.map(m => [m, []])), F = 1 + I('btw', 21) / 100, tar = I('tarief', 0), dl = I('doel', 0) / 12;
  const zetIn = (d, t, s, b) => { const m = d < nu ? m0 : d.slice(0, 7); if (R[m] && Math.abs(b) > .004) R[m].push({t, s, b}); };
  for (const x of ddaMaanden().map(factuurVan)) {
    if (x.f?.betaald) continue;
    if (x.f) { const v = x.f.vervalt || dPlus(x.f.op, 30); zetIn(v, 'Factuur ' + (x.f.nummer || mndNaam(x.m)), v < nu ? 'te laat, te betalen tegen ' + kort(v) : 'te betalen tegen ' + kort(v), x.bedrag + x.btw); }
    else zetIn(dPlus(mndPlus(x.m, 2) + '-01', -1), 'DDA ' + mndNaam(x.m), uur(x.uren) + ', nog te factureren', x.bedrag + x.btw);
  }
  if (doel) for (const m of ms) { const u = Math.max(0, dl - (fact(m) ? dl : som(ddaUren(m), x => x.uren))); zetIn(dPlus(mndPlus(m, 2) + '-01', -1), 'DDA ' + mndNaam(m), `${uur(Math.round(u))} die je nog zou werken`, u * tar * F); }
  for (const i of D.inkomsten) if (i.firma === 'CC' && i.datum > nu) zetIn(i.datum, i.wat, kort(i.datum), num(i.bedrag));
  for (const w of BET.filter(w => w !== 'CC')) zetIn(nu, 'Terug te betalen aan ' + w, '', -som(D.kosten.filter(k => firma(k) === 'CC' && k.betaald === w && !k.terug), k => k.bedrag));
  const drie = [1, 2, 3].map(i => mndPlus(m0, -i)), los = som(D.kosten.filter(k => firma(k) === 'CC' && drie.includes(k.datum.slice(0, 7))), k => k.bedrag) / 3;
  ms.forEach((m, i) => {
    if (i) { for (const v of vastIn('CC', m)) zetIn(m + '-15', v.wat, 'vaste kost', -num(v.bedrag)); zetIn(m + '-15', 'Losse kosten', 'gemiddelde van de laatste 3 maanden', -los); }
    if ([1, 4, 7, 10].includes(+m.slice(5, 7)) && (i || +nu.slice(8) <= 25)) { const v = mndPlus(m, -1), kw = kwVan(v), q = [mndPlus(v, -2), mndPlus(v, -1), v], extra = doel ? som(q.filter(x => x >= m0), x => fact(x) ? 0 : Math.max(0, dl - som(ddaUren(x), y => y.uren))) * tar * (F - 1) : 0, s = btwKw(kw).saldo + extra; zetIn(m + '-20', s < 0 ? 'Btw terug' : 'Btw betalen', `kwartaal ${kw.slice(5)}, schatting`, -s); }
  });
  return ms.map(m => ({m, r: R[m].sort((a, b) => b.b - a.b), t: som(R[m], x => x.b)}));
}
V.vooruit = () => {
  const doel = ls('cc-vooruit') === 'doel' && I('doel', 0) > 0, r = vooruit(doel), heeft = D.inst.saldo !== undefined && D.inst.saldo !== '', s0 = I('saldo', 0); let s = s0; r.forEach(x => { s += x.t; x.s = s; });
  const laag = r.reduce((a, b) => b.s < a.s ? b : a);
  return `${kop('Geld vooruit', '')}${fig([[heeft ? eur(s0) : '–', heeft ? 'op de rekening' + (D.inst.saldoOp ? ' op ' + kort(D.inst.saldoOp) : '') : 'saldo nog niet ingevuld'], [(r[3].s - s0 > 0 ? '+' : '') + eur(r[3].s - s0), 'verschil tot eind ' + fd(r[3].m + '-01', {month: 'long'})], heeft ? [eur(r[3].s), 'eind ' + fd(r[3].m + '-01', {month: 'long'}), r[3].s < 0 ? 'red' : 'br'] : null])}
<div class="acts"><button class="btn ${heeft ? '' : 'p'}" data-do="saldo">${heeft ? 'Pas saldo aan' : 'Vul je saldo in'}</button></div>
${heeft && laag.s < 0 ? `<div class="note" style="margin-top:14px"><span class="red">In ${fd(laag.m + '-01', {month: 'long'})} kom je ${eur(-laag.s)} tekort.</span></div>` : ''}
${I('doel', 0) ? `<div class="seg" style="margin-top:14px">${[['vast', 'Wat nu gekend is'], ['doel', 'Met jullie doel van ' + uur(Math.round(I('doel', 0) / 12)) + ' per maand']].map(x => `<label><input type="radio" name="vz" id="vz-${x[0]}" data-vz="${x[0]}" ${(x[0] === 'doel') === doel ? 'checked' : ''}><span>${x[1]}</span></label>`).join('')}</div>` : ''}
${r.map((x, i) => `<section class="vm"><div class="top"><h2>${i ? mndNaam(x.m)[0].toUpperCase() + mndNaam(x.m).slice(1) : 'Nog in ' + fd(x.m + '-01', {month: 'long'})}</h2>${heeft ? `<strong class="${x.s < 0 ? 'red' : ''}">${eur(x.s)}</strong>` : ''}</div>${x.r.length ? x.r.map(y => `<div class="vr"><span>${esc(y.t)}${y.s ? `<small>${esc(y.s)}</small>` : ''}</span><span class="${y.b < 0 ? '' : 'br'}">${y.b > 0 ? '+' : ''}${eur(y.b)}</span></div>`).join('') + `<div class="vr t"><span>Verschil</span><span class="${x.t < 0 ? 'red' : 'br'}">${x.t > 0 ? '+' : ''}${eur(x.t)}</span></div>` : '<p class="mut">Niets gekend.</p>'}</section>`).join('')}
<p class="sm mut" style="margin-top:18px">Bedragen met btw. We rekenen dat DDA je uren betaalt tegen het einde van de volgende maand. De vaste kosten van deze maand tellen niet meer mee. Lonen en belasting op de winst zitten er niet in, tenzij je ze als vaste kost ingeeft.</p>`;
};
FORM.saldo = () => ({titel: 'Saldo op de rekening', uitleg: 'Neem het bedrag over uit de app van je bank. Pas het af en toe aan, dan blijft het vooruitzicht kloppen.', v: {saldo: D.inst.saldo ?? ''}, velden: [['saldo', 'Saldo van CC vandaag (€)', 'num']],
  check: o => o.saldo === '' ? 'Vul het saldo in. Nul mag ook.' : '', bewaar: n => zet('instellingen', 'app', {...D.inst, saldo: num(n.saldo), saldoOp: vandaag()})});

/* ---- reservekopie ---- elke week vanzelf, zodra iemand de app opent */
const kopieTekst = () => JSON.stringify(Object.fromEntries([...COLS, 'inst'].map(c => [c, D[c]])), null, 1);
let kopieBezig = false;
async function maakKopie(zelf) {
  if (kopieBezig || !mcp || !klaar || !navigator.onLine || (!zelf && D.kopie && Date.now() - new Date(D.kopie.op) < 6048e5)) return;
  if (!zelf && !COLS.some(c => D[c].length)) return;
  kopieBezig = true; if (zelf) melding('Reservekopie maken…');
  try {
    const ids = [...new Set([...D.kosten.map(k => k.bon), ...D.documenten.map(d => d.best), ...D.fotos.map(f => f.asset)].filter(Boolean))];
    const r = await roep('reservekopie', {naam: `CC reservekopie ${vandaag()}.json`, inhoud: kopieTekst(), bestanden: ids}), mist = (r.ontbreekt || []).slice(0, 60); let n = 0;
    for (const id of mist) { const b = await assets.lees(id).catch(() => null); if (!b) continue; const b64 = await new Promise((a, f) => { const l = new FileReader(); l.onload = () => a(l.result.split(',')[1]); l.onerror = f; l.readAsDataURL(b); }); await roep('bestand', {id, type: b.type, b64}); n++; if (zelf) melding(`Bestand ${n} van ${mist.length} bewaard…`); }
    await zet('sync', 'kopie', {op: new Date().toISOString(), door: ik()}); if (zelf) melding('Reservekopie staat in Google Drive');
  } catch (e) { if (zelf) melding(e?.code === 'actie' || e?.code === 'fout' ? 'De reservekopie is niet gelukt. Vraag Claude om het script na te kijken.' : 'De reservekopie is niet gelukt. Probeer het later opnieuw.'); } finally { kopieBezig = false; }
}
main.addEventListener('change', e => { if (e.target.dataset.vz) { ls('cc-vooruit', e.target.dataset.vz); teken(true); } });
