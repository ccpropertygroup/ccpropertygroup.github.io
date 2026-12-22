/* CC: vandaag, uren, kilometers, contacten en documenten. Geldschermen (kosten, vast, facturen, jaar) werken voor beide firma's via S.f. */

/* ---- geld: gedeelde berekeningen ---- */
const RIT = {maand: 1, kwartaal: 3, jaar: 12}, RITN = {maand: 'per maand', kwartaal: 'per kwartaal', jaar: 'per jaar'};
const zonderBtw = k => num(k.bedrag) / (1 + num(k.btw) / 100);
const kostNetto = (k, f) => f === 'CC' ? zonderBtw(k) : num(k.bedrag); // CC trekt btw af; bij Kempenstede tellen we btw als kost
const vastIn = (f, m) => D.vast.filter(v => v.firma === f && m >= v.vanaf && (!v.tot || m <= v.tot) && mndVerschil(v.vanaf, m) % RIT[v.ritme] === 0);
const vastJaar = f => som(D.vast.filter(v => v.firma === f && (!v.tot || v.tot >= vandaag().slice(0, 7))), v => num(v.bedrag) * 12 / RIT[v.ritme]);
const ddaUren = m => D.uren.filter(u => u.voor === 'DDA' && u.datum.startsWith(m));
const fact = m => vind('facturen', m);
const factuurVan = m => { const f = fact(m), u = som(ddaUren(m), x => x.uren), b = u * I('tarief', 0); return {f, m, uren: f?.uren ?? u, nu: u, bedrag: f?.bedrag ?? b, btw: (f?.bedrag ?? b) * I('btw', 21) / 100}; };
const factStatus = x => !x.f ? ['Nog te factureren', 'br'] : x.f.betaald ? ['Betaald ' + kort(x.f.betaald), ''] : x.f.vervalt && x.f.vervalt < vandaag() ? ['Te laat', 'red'] : ['Wacht op betaling', 'mut'];
function maandCC(m) {
  const kos = D.kosten.filter(k => firma(k) === 'CC' && k.datum.startsWith(m));
  return {in: factuurVan(m).bedrag + som(D.inkomsten.filter(i => i.firma === 'CC' && i.datum.startsWith(m)), i => i.bedrag), uit: som(kos, k => kostNetto(k, 'CC')) + som(vastIn('CC', m), k => kostNetto(k, 'CC'))};
}
function maandKI(m) {
  const kos = D.kosten.filter(k => firma(k) === KI && !k.pand && k.datum.startsWith(m));
  return {in: som(D.panden.filter(p => p.status === 'verkocht' && (p.verkoopdatum || '').startsWith(m)), p => echt(p).winst) + som(D.inkomsten.filter(i => i.firma === KI && i.datum.startsWith(m)), i => i.bedrag), uit: som(kos, k => k.bedrag) + som(vastIn(KI, m), k => k.bedrag)};
}

/* ---- vandaag ---- */
const urenBalk = (rows, doel) => {
  const t = P.map(w => som(rows.filter(u => u.wie === w), u => u.uren)), sc = Math.max(doel, t[0] + t[1]) || 1;
  return `<div class="bar"><i style="width:${t[0] / sc * 100}%;background:var(--k)"></i><i style="width:${t[1] / sc * 100}%;background:var(--s)"></i></div><div class="key"><span><i style="background:var(--k)"></i>Kaelan ${uur(t[0])}</span><span><i style="background:var(--s)"></i>Seppe ${uur(t[1])}</span></div>`;
};
function aandacht() {
  const nu = vandaag(), m = nu.slice(0, 7), l = [], ms = [...new Set(D.uren.filter(u => u.voor === 'DDA').map(u => u.datum.slice(0, 7)))].sort();
  for (const x of ms) { const y = factuurVan(x); if (x < m && !y.f) l.push([`${mndNaam(x)} nog factureren aan DDA`, eur(y.bedrag), 'fact:' + x]); }
  for (const f of D.facturen) if (f.vervalt && !f.betaald && f.vervalt < nu) l.push([`Factuur ${f.nummer || mndNaam(f.id)} is niet op tijd betaald`, eur(num(f.bedrag)), 'fact:' + f.id]);
  for (const w of P) { const t = som(D.kosten.filter(k => k.betaald === w && !k.terug), k => k.bedrag); if (t >= .01) l.push([`${w} krijgt nog geld terug`, eur2(t), 'ga:' + (D.kosten.some(k => k.betaald === w && !k.terug && firma(k) === 'CC') ? 'kosten' : 'kempenstede-kosten')]); }
  return l.length ? `<section><h2>Aandacht</h2><ul class="list">${l.slice(0, 5).map(x => rijH(x[2], '<span class="av x">!</span>', x[0], '', x[1], 'br')).join('')}</ul></section>` : '';
}
V.home = () => {
  const nu = vandaag(), m = nu.slice(0, 7), dda = ddaUren(m), tot = som(dda, u => u.uren), doel = I('doel', 0) / 12;
  const straks = afspraken().filter(e => (e.tot || e.d) >= nu).slice(0, 4), reno = D.panden.filter(p => p.status === 'renovatie');
  const open = D.taken.filter(t => !t.klaar).sort(opTijd).slice(0, 8), af = D.taken.filter(t => t.klaar).slice(-15).reverse(), cc = maandCC(m);
  return `<div class="hero" role="img" aria-label="CC Property Group. Buy, renovate, sell."></div>
<p class="mut" style="text-align:center;margin-top:-6px">${lang(nu)}</p>
${klokHtml()}
<div class="q"><button data-do="uur"><span>+</span>Uren</button><button data-do="kost"><span>+</span>Kost</button><button data-do="rit"><span>+</span>Rit</button><button data-do="ag"><span>+</span>Afspraak</button></div>
<div class="acts link2"><a class="btn" href="#contacten">Contacten</a><a class="btn" href="#documenten">Documenten</a></div>
${inst === 'available' && !ls('cc-geenapp') ? '<div class="note" style="margin:18px 0 0"><span>Zet CC Property Group als app op dit toestel.</span><span class="acts"><button class="btn" data-do="geenapp">Later</button><button class="btn p" data-do="installeer">Installeer</button></span></div>' : ''}
${meldVraag()}
${aandacht()}
<div class="two"><section><h2>${uur(tot)} voor DDA in ${fd(nu, {month: 'long'})}</h2>${urenBalk(dda, doel)}<p class="sm" style="margin-top:8px">Te factureren: <b class="br">${eur(tot * I('tarief', 0))}</b> exclusief btw${doel ? ` <span class="mut">· doel ${uur(Math.round(doel))} per maand</span>` : ''}</p><p class="sm">Na kosten blijft er deze maand <b class="${cc.in - cc.uit < 0 ? 'red' : 'br'}">${eur(cc.in - cc.uit)}</b> over in CC.</p></section>
<section><div class="top"><h2>Straks</h2><a class="btn" href="#week">Weekoverzicht</a></div>${straks.length ? straks.map(e => `<div class="stk"><span class="mut sm">${e.d <= nu ? 'vandaag' : e.d === dPlus(nu, 1) ? 'morgen' : kort(e.d)}</span>${evHtml(e)}</div>`).join('') : '<p class="mut">Niets gepland. Zet een afspraak in de agenda.</p>'}</section>
<section><div class="top"><h2>Te doen</h2><button class="btn" data-do="taak">+ Taak</button></div>${open.length ? `<ul class="list">${open.map(t => taakRij(t, 1)).join('')}</ul>` : '<p class="mut">Niets open. Voeg een taak toe voor jezelf of voor Seppe.</p>'}${af.length ? `<details><summary class="mut">Klaar (${af.length})</summary><ul class="list">${af.map(t => taakRij(t, 1)).join('')}</ul></details>` : ''}</section>
<section class="kp" data-f="k"><div class="top"><h2>Kempenstede</h2><a class="btn" href="#kempenstede">Openen</a></div>${reno.length ? reno.map(renoKaart).join('') : '<p class="mut">Geen renovaties bezig.</p>'}</section></div>`;
};

/* ---- weekoverzicht ---- vanaf zaterdag de volgende week, anders deze week; de melding op zondag komt hier uit */
V.week = () => {
  const nu = vandaag(), wd = (dag(nu).getDay() + 6) % 7, ma = dPlus(maandag(nu), wd > 4 ? 7 : 0), zo = dPlus(ma, 6), m = nu.slice(0, 7), a = afspraken();
  const dagen = [0, 1, 2, 3, 4, 5, 6].map(i => dPlus(ma, i)).filter(d => d >= nu).map(d => [d, a.filter(e => e.d <= d && (e.tot || e.d) >= d)]).filter(x => x[1].length), n = som(dagen, x => x[1].length), na = n < 4 ? a.filter(e => e.d > zo).slice(0, 6) : [];
  const dz = D.uren.filter(u => u.datum >= maandag(nu) && u.datum <= nu), dda = ddaUren(m), tk = D.taken.filter(t => !t.klaar).sort(opTijd).slice(0, 10), reno = D.panden.filter(p => p.status === 'renovatie');
  const rij = (d, e) => `<div class="wk ${d === nu ? 'nu' : ''}"><div><b>${dag(d).getDate()}</b>${fd(d, {weekday: 'short'})}</div><div>${e.map(evHtml).join('')}</div></div>`;
  const kw = [1, 4, 7, 10].includes(+zo.slice(5, 7)) && nu <= zo.slice(0, 8) + '25' ? zo.slice(0, 8) + '25' : '';
  return `<p><a href="#home" class="mut">‹ Vandaag</a></p><div class="top" style="margin-top:8px"><div><h1>Jullie week</h1><p class="mut">${fd(ma, {day: 'numeric', month: 'long'})} tot ${fd(zo, {day: 'numeric', month: 'long'})}</p></div></div>
<section style="margin-top:14px">${dagen.length ? dagen.map(x => rij(...x)).join('') : '<p class="mut">Geen lessen of afspraken.</p>'}</section>
${na.length ? `<section><h2>Daarna</h2>${na.map(e => `<div class="stk"><span class="mut sm">${kort(e.d)}</span>${evHtml(e)}</div>`).join('')}</section>` : ''}
${aandacht()}
<div class="two"><section><h2>Uren</h2>${dz.length || dda.length ? `${urenBalk(dda, I('doel', 0) / 12)}<p class="sm" style="margin-top:8px">${uur(som(dda, u => u.uren))} voor DDA in ${fd(nu, {month: 'long'})}, goed voor <b class="br">${eur(som(dda, u => u.uren) * I('tarief', 0))}</b> exclusief btw. Deze week werkten jullie ${uur(som(dz, u => u.uren))}.</p>` : '<p class="mut">Nog geen uren ingevuld deze maand.</p>'}${kw ? `<p class="sm">De btw-aangifte van het vorige kwartaal moet tegen ${fd(kw, {day: 'numeric', month: 'long'})} binnen zijn. <a href="#jaar">Bekijk de schatting</a></p>` : ''}</section>
<section><h2>Te doen</h2>${tk.length ? `<ul class="list">${tk.map(t => taakRij(t, 1)).join('')}</ul>` : '<p class="mut">Niets open.</p>'}</section>
${reno.length ? `<section data-f="k"><h2>Renovaties</h2>${reno.map(renoKaart).join('')}</section>` : ''}</div>`;
};

/* ---- uren ---- */
const TU = () => tabs([['uren', 'Uren'], ['kilometers', 'Kilometers']]);
const urenRij = u => rijH('uur:' + u.id, av(u.wie), u.wat || u.voor, pt([u.voor, u.van && u.tot ? u.van + '–' + u.tot : '', adres(u.pand)]), uur(num(u.uren)));
V.uren = () => {
  const r = nieuwst(D.uren.filter(u => u.datum.startsWith(S.m))), dda = r.filter(u => u.voor === 'DDA'), x = factuurVan(S.m), b = som(dda, u => u.uren) * I('tarief', 0), st = factStatus(x);
  const j = S.m.slice(0, 4), jaar = som(D.uren.filter(u => u.voor === 'DDA' && u.datum.startsWith(j)), u => u.uren), doel = I('doel', 0);
  return `<div class="top"><h1>Uren</h1>${mnd()}</div>${TU()}${klokHtml('uren')}<div style="height:14px"></div>
${fig([[uur(som(r, u => u.uren)), 'samen deze maand'], [eur(b), 'voor DDA, excl. btw', 'br'], [eur(b * (1 + I('btw', 21) / 100)), `met ${nf(I('btw', 21))} % btw`]])}
${urenBalk(r, 0)}
${doel ? `<p class="sm mut" style="margin-top:10px">${j}: ${uur(jaar)} van ${uur(doel)} voor DDA, nog ${uur(Math.max(0, doel - jaar))} te gaan.</p>` : ''}
${dda.length ? `<div class="acts" style="margin-top:16px"><button class="btn" data-do="factuur:${S.m}">Kopieer voor factuur</button><button class="btn" data-do="fact:${S.m}">${st[0]}</button>${dl ? '<button class="btn" data-do="csv:uren">Download lijst</button>' : ''}</div>` : ''}
${r.length ? perDag(r, urenRij) : '<div style="margin-top:22px">' + leeg('Nog geen uren in ' + mndNaam(S.m), 'Noteer wie er werkte, voor wie en hoelang. De app telt alles op voor de factuur.', 'Uren toevoegen', 'uur') + '</div>'}${fab('uur', 'Uren')}`;
};
FORM.uur = (id, v) => {
  const o = vind('uren', id), kl = !o && v?.klok;
  return {titel: o ? 'Uren wijzigen' : kl ? 'Klok gestopt' : 'Uren toevoegen', uitleg: kl ? v.uitleg : '', extra: kl ? [['Wis de klok zonder te bewaren', async () => { if (await schrijf('klok/' + kl, 'delete')) { dlg.close(); melding('Klok gewist'); } }]] : null, v: o || {wie: ik(), datum: vandaag(), voor: S.f === KI ? KI : ls('cc-voor') || 'DDA', pand: S.v === 'pand' ? S.pand : ''},
    velden: [['wie', 'Wie', 'seg', o || kl ? P : [...P, 'Beiden']], ['voor', 'Voor wie', 'seg', VOOR], ['datum', 'Datum', 'date'], [['van', 'Van', 'time'], ['tot', 'Tot', 'time'], ['pauze', 'Pauze (min)', 'num']], ['uren', 'Aantal uren', 'num', 'placeholder="bv. 7,5"'], ['wat', 'Wat heb je gedaan', 'text', 'placeholder="bv. badkamer afgebroken"'], ['pand', 'Pand', 'sel', pandKeuze()]],
    bij(f, e) { toon(f, 'pand', f.voor.value === KI); if (!e || !['van', 'tot', 'pauze'].includes(e.target.name)) return; const a = f.van.value, b = f.tot.value; if (!a || !b) return; const m = t => +t.slice(0, 2) * 60 + +t.slice(3), d = (m(b) - m(a) + 1440) % 1440 - num(f.pauze.value); f.uren.value = nf(Math.max(0, d / 60), 0, 2); },
    check: o => !o.datum ? 'Kies een datum.' : num(o.uren) <= 0 ? 'Vul het aantal uren in, of van en tot.' : num(o.uren) > 24 ? 'Meer dan 24 uur op een dag kan niet.' : '',
    async bewaar(n) { if (n.voor !== KI) n.pand = ''; n.uren = num(n.uren); n.pauze = num(n.pauze); ls('cc-voor', n.voor); if (o) return zet('uren', id, n); for (const w of n.wie === 'Beiden' ? P : [n.wie]) if (!await zet('uren', uid(), {...n, wie: w})) return false; if (kl) schrijf('klok/' + kl, 'delete'); S.m = n.datum.slice(0, 7); melding(uur(n.uren) + ' genoteerd' + (n.wie === 'Beiden' ? ' voor allebei' : '')); },
    wis: o && (() => wis('uren', o, 'Uren'))};
};

/* ---- kilometers ---- */
const km = r => num(r.km) * (r.retour ? 2 : 1);
V.ritten = () => {
  const r = nieuwst(D.ritten.filter(x => x.datum.startsWith(S.m))), t = som(r, km), v = I('kmtarief', 0), j = S.m.slice(0, 4);
  return `<div class="top"><h1>Kilometers</h1>${mnd()}</div>${TU()}${klokHtml('rit')}<div style="height:14px"></div>
${fig([[nf(t) + ' km', 'deze maand', 'br'], v ? [eur2(t * v), `aan ${eur2(v)} per km`] : null, [nf(som(D.ritten.filter(x => x.datum.startsWith(j)), km)) + ' km', 'in ' + j]])}
${VOOR.map(w => [w, som(r.filter(x => x.voor === w), km)]).filter(x => x[1]).map(x => `<div class="cat"><span>${esc(x[0])}</span><div class="bar"><i style="width:${x[1] / t * 100}%;background:var(--br)"></i></div><span>${nf(x[1])} km</span></div>`).join('')}
${dl && r.length ? '<div class="acts" style="margin-top:14px"><button class="btn" data-do="csv:ritten">Download lijst</button></div>' : ''}
${r.length ? perDag(r, x => rijH('rit:' + x.id, av(x.wie), `${x.van} → ${x.naar}`, pt([x.vertrek && x.aankomst ? x.vertrek + '–' + x.aankomst : '', x.voor, x.retour ? 'heen en terug' : '', x.reden]), nf(km(x)) + ' km')) : leeg('Nog geen ritten in ' + mndNaam(S.m), 'Noteer van waar naar waar je rijdt en waarom. De afstand van een rit die je al eens deed, vult de app zelf in.', 'Rit toevoegen', 'rit')}${fab('rit', 'Rit')}`;
};
FORM.rit = (id, v) => {
  const kl = !vind('ritten', id) && v?.klok, o = vind('ritten', id), pl = D.ritten.flatMap(r => [r.van, r.naar]), l = nieuwst(D.ritten)[0];
  return {titel: o ? 'Rit wijzigen' : kl ? 'Rit gestopt' : 'Rit toevoegen', uitleg: kl ? v.uitleg : '', extra: kl ? [['Wis de rit zonder te bewaren', async () => { if (await schrijf('klok/' + kl, 'delete')) { ls('cc-spoor', ''); dlg.close(); melding('Rit gewist'); } }]] : null, v: o ? {...o, retour: o.retour ? 'Heen en terug' : 'Enkel'} : {wie: ik(), datum: vandaag(), voor: S.f === KI ? KI : ls('cc-voor') || 'DDA', retour: 'Heen en terug', van: l?.van || ''},
    velden: [['wie', 'Wie reed', 'seg', P], ['datum', 'Datum', 'date'], [['van', 'Van', 'lijst', pl], ['naar', 'Naar', 'lijst', pl]], ['km', kl ? 'Kilometers' : 'Kilometers, enkel', 'num'], [['vertrek', 'Vertrek', 'time'], ['aankomst', 'Aankomst', 'time']], ['retour', 'Rit', 'seg', ['Enkel', 'Heen en terug']], ['voor', 'Voor wie', 'seg', VOOR], ['reden', 'Waarom', 'text', 'placeholder="bv. werf, bezichtiging, bank"']],
    bij(f, e) { if (!e || (kl && f.km.value) || !['van', 'naar'].includes(e.target.name)) return; const a = f.van.value.trim().toLowerCase(), b = f.naar.value.trim().toLowerCase(), r = a && b && D.ritten.find(r => [[a, b], [b, a]].some(([x, y]) => r.van.toLowerCase() === x && r.naar.toLowerCase() === y)); if (r && !f.km.dataset.zelf) f.km.value = nf(num(r.km), 0, 1); },
    check: o => !o.van || !o.naar ? 'Vul van en naar in.' : num(o.km) <= 0 ? 'Vul het aantal kilometers in.' : !o.datum ? 'Kies een datum.' : '',
    async bewaar(n) { n.km = num(n.km); n.retour = n.retour !== 'Enkel'; if (!await zet('ritten', id || uid(), n)) return false; if (kl) { schrijf('klok/' + kl, 'delete'); ls('cc-spoor', ''); onthoudPlaats(n.van, v.plek.van); onthoudPlaats(n.naar, v.plek.naar); } if (!o) { S.m = n.datum.slice(0, 7); melding(nf(km(n)) + ' km genoteerd'); } }, wis: o && (() => wis('ritten', o, 'Rit'))};
};

/* ---- geldschermen ---- */
const kop = (t, r) => S.f === KI ? `${kiKop()}<div class="top"><h2>${t}</h2>${r}</div>` : `<div class="top"><h1>${t}</h1>${r}</div>${tabs([['kosten', 'Kosten'], ['vast', 'Vaste kosten'], ['facturen', 'Facturen'], ['vooruit', 'Vooruit'], ['jaar', 'Jaar']])}`;
const kostRij = k => rijH('kost:' + k.id, av(k.betaald), k.wat || k.cat, pt([k.cat, adres(k.pand), k.bon ? 'foto' : '', k.betaald !== firma(k) && !k.terug ? 'nog terug te betalen' : '']), eur2(num(k.bedrag)));
V.kosten = () => {
  const f = S.f, al = D.kosten.filter(k => firma(k) === f), r = nieuwst(al.filter(k => k.datum.startsWith(S.m))), va = vastIn(f, S.m), alles = [...r, ...va], t = som(alles, k => k.bedrag), btw = som(alles, k => num(k.bedrag) - zonderBtw(k));
  const cats = CAT.map(c => [c, som(alles.filter(k => k.cat === c), k => k.bedrag)]).filter(c => c[1]).sort((a, b) => b[1] - a[1]), mx = cats[0]?.[1] || 1;
  const terug = BET.filter(w => w !== f).map(w => [w, som(al.filter(k => k.betaald === w && !k.terug), k => k.bedrag)]).filter(x => x[1]);
  return `${kop('Kosten', mnd())}${fig([[eur2(t), 'deze maand, incl. btw', 'br'], [eur2(btw), 'waarvan btw'], ...terug.map(x => [eur2(x[1]), 'nog terug aan ' + x[0]])])}
${cats.map(c => `<div class="cat"><span>${esc(c[0])}</span><div class="bar"><i style="width:${c[1] / mx * 100}%;background:var(--br)"></i></div><span>${eur2(c[1])}</span></div>`).join('')}
${terug.length || (dl && r.length) ? `<div class="acts" style="margin-top:14px">${terug.map(x => `<button class="btn" data-do="terug:${x[0]}">${x[0]} is terugbetaald</button>`).join('')}${dl && r.length ? '<button class="btn" data-do="csv:kosten">Download lijst</button>' : ''}</div>` : ''}
${va.length ? `<p class="day">Vaste kosten deze maand</p><ul class="list">${va.map(v => rijH('vast:' + v.id, '<span class="av x">↻</span>', v.wat, pt([v.cat, RITN[v.ritme]]), eur2(num(v.bedrag)))).join('')}</ul>` : ''}
${r.length ? perDag(r, kostRij) : va.length ? '' : leeg('Nog geen kosten in ' + mndNaam(S.m), 'Geef een uitgave in en neem meteen een foto van het bonnetje. Zo raakt er niets kwijt voor de boekhouder.', 'Kost toevoegen', 'kost')}${fab('kost', 'Kost')}`;
};
FORM.kost = (id, v) => {
  const o = vind('kosten', id), fi = o ? firma(o) : v?.firma || (S.f === KI ? KI : 'CC');
  return {titel: o ? 'Kost wijzigen' : 'Kost toevoegen', f: fi === KI ? 'k' : 'c', v: o ? {...o, firma: fi, terug: o.terug ? 'Ja' : 'Nee'} : {datum: vandaag(), btw: 21, cat: 'Materiaal', betaald: fi, terug: 'Nee', firma: fi, pand: S.v === 'pand' ? S.pand : ''},
    velden: [['firma', 'Kost van', 'seg', ['CC', KI]], [['bedrag', 'Bedrag incl. btw (€)', 'num', 'placeholder="0,00"'], ['btw', 'Btw', 'sel', [[21, '21 %'], [12, '12 %'], [6, '6 %'], [0, '0 %']]]], ['wat', 'Wat', 'text', 'placeholder="bv. gipsplaten"'], [['datum', 'Datum', 'date'], ['cat', 'Soort', 'sel', CAT]], ['pand', 'Pand', 'sel', pandKeuze()], ['betaald', 'Betaald door', 'seg', BET], ['terug', 'Al terugbetaald', 'seg', ['Nee', 'Ja']], ['bon', 'Foto van het bonnetje', 'foto']],
    bij(f, e) { const w = f.firma.value; toon(f, 'pand', w === KI); if (e?.target.name === 'firma' && !P.includes(f.betaald.value)) f.betaald.value = w; toon(f, 'terug', f.betaald.value !== w); },
    check: o => num(o.bedrag) <= 0 ? 'Vul het bedrag in.' : !o.datum ? 'Kies een datum.' : '',
    async bewaar(n, f) { n.bedrag = num(n.bedrag); n.btw = num(n.btw); n.terug = n.terug === 'Ja' && n.betaald !== n.firma; if (n.firma !== KI) n.pand = ''; n.bon = o?.bon || ''; const b = f.bon?.files?.[0]; if (b) n.bon = await laadOp(b); if (!await zet('kosten', id || uid(), n)) return false; if (b && o?.bon) assets.delete(o.bon).catch(() => {}); if (!o) { S.m = n.datum.slice(0, 7); melding(eur2(n.bedrag) + ' bewaard'); } },
    wis: o && (() => wis('kosten', o, 'Kost'))};
};
V.vast = () => {
  const r = D.vast.filter(v => v.firma === S.f).sort((a, b) => num(b.bedrag) * 12 / RIT[b.ritme] - num(a.bedrag) * 12 / RIT[a.ritme]), t = vastJaar(S.f), pl = S.f === 'CC' ? I('kostplan', 0) : 0, nu = vandaag().slice(0, 7);
  return `${kop('Vaste kosten', '')}${fig([[eur(t / 12), 'gemiddeld per maand', 'br'], [eur(t), 'per jaar'], pl ? [eur(pl - t), 'nog vrij binnen begroting', pl < t ? 'red' : ''] : null])}
${pl ? `<div class="bar"><i style="width:${Math.min(100, t / pl * 100)}%;background:${t > pl ? 'var(--red)' : 'var(--br)'}"></i></div><p class="sm mut" style="margin-bottom:18px">Begroot in jullie plan: ${eur(pl)} per jaar.</p>` : ''}
${r.length ? `<ul class="list">${r.map(v => rijH('vast:' + v.id, '<span class="av x">↻</span>', v.wat, pt([v.cat, 'vanaf ' + mndNaam(v.vanaf), v.tot ? (v.tot < nu ? 'gestopt in ' : 'tot ') + mndNaam(v.tot) : '']), `${eur2(num(v.bedrag))}<small>${RITN[v.ritme]}</small>`)).join('')}</ul>` : leeg('Nog geen vaste kosten', 'Verzekering, boekhouder, autolening, gsm: geef ze één keer in en de app telt ze elke maand vanzelf mee.', 'Vaste kost toevoegen', 'vast')}${fab('vast', 'Vaste kost')}`;
};
FORM.vast = id => {
  const o = vind('vast', id);
  return {titel: o ? 'Vaste kost wijzigen' : 'Vaste kost toevoegen', v: o || {firma: S.f, btw: 21, ritme: 'maand', cat: 'Verzekering', vanaf: vandaag().slice(0, 7)},
    velden: [['firma', 'Kost van', 'seg', ['CC', KI]], ['wat', 'Wat', 'text', 'placeholder="bv. autoverzekering"'], [['bedrag', 'Bedrag incl. btw (€)', 'num'], ['btw', 'Btw', 'sel', [[21, '21 %'], [12, '12 %'], [6, '6 %'], [0, '0 %']]]], ['ritme', 'Hoe vaak', 'seg', ['maand', 'kwartaal', 'jaar']], ['cat', 'Soort', 'sel', CAT], [['vanaf', 'Eerste keer', 'month'], ['tot', 'Laatste keer (leeg = loopt door)', 'month']]],
    check: o => !o.wat ? 'Vul in wat het is.' : num(o.bedrag) <= 0 ? 'Vul het bedrag in.' : !/^\d{4}-\d\d$/.test(o.vanaf) ? 'Kies de eerste maand (jjjj-mm).' : o.tot && o.tot < o.vanaf ? 'De laatste keer valt voor de eerste.' : '',
    bewaar: n => zet('vast', id || uid(), {...n, bedrag: num(n.bedrag), btw: num(n.btw)}), wis: o && (() => wis('vast', o, 'Vaste kost'))};
};
V.facturen = () => {
  const ms = [...new Set([...D.uren.filter(u => u.voor === 'DDA').map(u => u.datum.slice(0, 7)), ...D.facturen.map(f => f.id)])].filter(m => m.startsWith(S.j)).sort().reverse(), xs = ms.map(factuurVan), ink = nieuwst(D.inkomsten.filter(i => i.firma === 'CC' && i.datum.startsWith(S.j)));
  const wacht = xs.filter(x => x.f && !x.f.betaald), nog = xs.filter(x => !x.f), bet = xs.filter(x => x.f?.betaald), metB = a => som(a, x => x.bedrag + x.btw);
  return `${kop('Facturen', jaarK())}${fig([[eur(metB(wacht)), 'nog te ontvangen', 'br'], [eur(metB(nog)), 'nog te factureren'], [eur(metB(bet)), 'betaald in ' + S.j]])}<p class="sm mut" style="margin:-10px 0 16px">Bedragen met btw. Maak de echte factuur in jullie boekhoudprogramma en volg ze hier op.</p>
${xs.length ? `<ul class="list">${xs.map(x => { const st = factStatus(x); return rijH('fact:' + x.m, '<span class="av x">F</span>', mndNaam(x.m) + (x.f?.nummer ? ' · ' + x.f.nummer : ''), pt([uur(x.uren) + ' voor DDA', st[0], x.f && Math.abs(x.nu - x.uren) > .01 ? `uren zijn nu ${uur(x.nu)}` : '']), eur2(x.bedrag + x.btw), st[1]); }).join('')}</ul>` : leeg('Nog niets te factureren in ' + S.j, 'Zodra je uren voor DDA noteert, verschijnt hier per maand wat je kan factureren.', 'Uren toevoegen', 'uur')}
<section><div class="top"><h2>Andere inkomsten</h2><button class="btn" data-do="ink">+ Inkomst</button></div>${ink.length ? `<ul class="list">${ink.map(i => rijH('ink:' + i.id, '<span class="av x">+</span>', i.wat, kortj(i.datum), eur2(num(i.bedrag)))).join('')}</ul>` : '<p class="mut">Bijvoorbeeld een uitkering van Kempenstede.</p>'}</section>`;
};
FORM.fact = m => {
  const x = factuurVan(m), o = x.f, n = D.facturen.filter(f => f.id.startsWith(m.slice(0, 4))).length + 1;
  return {titel: 'Factuur ' + mndNaam(m), uitleg: `${uur(x.uren)} × ${eur2(I('tarief', 0))} = ${eur2(x.bedrag)} exclusief btw, ${eur2(x.bedrag + x.btw)} met btw.`, v: o ? {vervalt: '', betaald: '', ...o} : {nummer: `${m.slice(0, 4)}-${String(n).padStart(3, '0')}`, op: vandaag(), vervalt: dPlus(vandaag(), 30)},
    velden: [['nummer', 'Factuurnummer', 'text'], [['op', 'Verstuurd op', 'date'], ['vervalt', 'Te betalen tegen', 'date']], ['betaald', 'Betaald op (leeg = nog niet)', 'date']],
    extra: [['Kopieer overzicht', () => DO.factuur(m)], ...(o && !o.betaald ? [['Vandaag betaald', () => { $('#f-betaald').value = vandaag(); }]] : []), ...(o && Math.abs(x.nu - x.uren) > .01 ? [[`Neem ${uur(x.nu)} over`, async () => { if (await schrijf('facturen/' + m, 'update', {uren: x.nu, bedrag: x.nu * I('tarief', 0)})) { dlg.close(); melding('Uren bijgewerkt'); } }]] : [])],
    check: o => !o.op ? 'Kies wanneer de factuur verstuurd is.' : '', bewaar: n => zet('facturen', m, {...n, uren: x.uren, bedrag: x.bedrag}), wis: o && (() => wis('facturen', o, 'Factuur'))};
};
FORM.ink = id => {
  const o = vind('inkomsten', id);
  return {titel: o ? 'Inkomst wijzigen' : 'Inkomst toevoegen', v: o || {firma: S.f, datum: vandaag()}, velden: [['wat', 'Wat', 'text', `placeholder="${S.f === KI ? 'bv. huur' : 'bv. uitkering Kempenstede'}"`], [['bedrag', 'Bedrag zonder btw (€)', 'num'], ['datum', 'Datum', 'date']]],
    check: o => !o.wat ? 'Vul in wat het is.' : num(o.bedrag) <= 0 ? 'Vul het bedrag in.' : !o.datum ? 'Kies een datum.' : '', bewaar: n => zet('inkomsten', id || uid(), {firma: o?.firma || S.f, ...n, bedrag: num(n.bedrag)}), wis: o && (() => wis('inkomsten', o, 'Inkomst'))};
};
V.jaar = () => {
  const ki = S.f === KI, r = Array.from({length: 12}, (_, i) => { const m = S.j + '-' + p2(i + 1); return {m, ...(ki ? maandKI(m) : maandCC(m))}; }), a = som(r, x => x.in), u = som(r, x => x.uit), w = a - u, bel = Math.max(0, w) * I('bel', 25) / 100, mx = Math.max(1, ...r.map(x => Math.max(Math.abs(x.in), x.uit)));
  const ink = ki ? nieuwst(D.inkomsten.filter(i => i.firma === KI && i.datum.startsWith(S.j))) : [];
  return `${kop('Jaar', jaarK())}${fig([[eur(a), ki ? 'winst op panden en inkomsten' : 'inkomsten', 'br'], [eur(u), ki ? 'algemene kosten' : 'kosten'], [eur(w), 'over voor belasting', w < 0 ? 'red' : ''], [eur(w - bel), `na ${nf(I('bel', 25))} % belasting`], ki ? [eur((w - bel) * I('aandeel', 49) / 100), `deel van CC (${nf(I('aandeel', 49))} %)`] : null])}
<div class="key" style="margin-bottom:8px"><span><i style="background:var(--br)"></i>${ki ? 'Winst en inkomsten' : 'Inkomsten'}</span><span><i style="background:#7d6f8f"></i>Kosten</span></div>
${r.map(x => `<div class="jr ${x.m === vandaag().slice(0, 7) ? 'nu' : ''}"><span>${fd(x.m + '-01', {month: 'short'})}</span><div><div class="bar"><i style="width:${Math.max(0, x.in) / mx * 100}%;background:var(--br)"></i></div><div class="bar"><i style="width:${x.uit / mx * 100}%;background:#7d6f8f"></i></div></div><b class="${x.in - x.uit < 0 ? 'red' : ''}">${x.in || x.uit ? eur(x.in - x.uit) : '–'}</b></div>`).join('')}
${ki ? '' : btwHtml()}
<p class="sm mut" style="margin-top:14px">${ki ? 'De winst van een pand telt in de maand van verkoop, met btw als kost gerekend. Huur of andere inkomsten voeg je hieronder toe.' : 'Alles zonder btw. Vaste kosten zijn meegeteld. Autokosten zijn niet altijd volledig aftrekbaar, dus de belasting is een schatting.'}</p>
${ki ? `<section><div class="top"><h2>Andere inkomsten</h2><button class="btn" data-do="ink">+ Inkomst</button></div>${ink.length ? `<ul class="list">${ink.map(i => rijH('ink:' + i.id, '<span class="av x">+</span>', i.wat, kortj(i.datum), eur2(num(i.bedrag)))).join('')}</ul>` : '<p class="mut">Bijvoorbeeld huur.</p>'}</section>` : ''}`;
};

/* ---- contacten en documenten ---- */
const TC = () => tabs([['contacten', 'Contacten'], ['documenten', 'Documenten']]);
const zoekv = () => `<input class="zoek" id="zoek" type="search" placeholder="Zoeken" aria-label="Zoeken" value="${esc(S.zoek)}">`;
const past = (...t) => !S.zoek || t.join(' ').toLowerCase().includes(S.zoek.toLowerCase());
const telL = t => 'tel:' + String(t).replace(/[^\d+]/g, '');
const lijstC = () => { const r = D.contacten.filter(c => past(c.naam, c.rol, c.tel, c.mail, c.nota)).sort((a, b) => a.naam.localeCompare(b.naam)); return r.length ? `<ul class="list">${r.map(c => `<li class="ct"><button class="row" data-do="contact:${esc(c.id)}"><span class="av x">${esc(c.naam[0].toUpperCase())}</span><span><b>${esc(c.naam)}</b><small>${esc(pt([c.rol, c.firma === 'Allebei' ? '' : c.firma, c.nota]))}</small></span></button><div class="acts">${c.tel ? `<a class="btn" href="${esc(telL(c.tel))}">Bel ${esc(c.tel)}</a>` : ''}${/^[^\s@]+@[^\s@]+$/.test(c.mail || '') ? `<a class="btn" href="mailto:${esc(c.mail)}">${esc(c.mail)}</a>` : ''}</div></li>`).join('')}</ul>` : '<p class="mut">Niets gevonden.</p>'; };
V.contacten = () => `<div class="top"><h1>Contacten</h1></div>${TC()}${D.contacten.length ? zoekv() + `<div id="zl">${lijstC()}</div>` : leeg('Nog geen contacten', 'Notaris, bank, boekhouder, leveranciers. Eén keer ingeven en jullie bellen of mailen hen allebei met één tik.', 'Contact toevoegen', 'contact')}${fab('contact', 'Contact')}`;
FORM.contact = id => {
  const o = vind('contacten', id);
  return {titel: o ? 'Contact wijzigen' : 'Contact toevoegen', v: o || {firma: 'Allebei'}, velden: [['naam', 'Naam', 'text'], ['rol', 'Wat doet die', 'text', 'placeholder="bv. notaris, bank, loodgieter"'], [['tel', 'Telefoon', 'tel'], ['mail', 'E-mail', 'email']], ['firma', 'Voor', 'seg', FI3], ['nota', 'Nota', 'text']],
    check: o => !o.naam ? 'Vul een naam in.' : o.mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.mail) ? 'Dit e-mailadres klopt niet.' : '', bewaar: n => zet('contacten', id || uid(), n), wis: o && (() => wis('contacten', o, 'Contact'))};
};
const SRT = ['Oprichting', 'Plan', 'Contract', 'Verzekering', 'Bank', 'Keuring en attest', 'Andere'];
const docL = d => d.best ? '#documenten' : /^https:\/\//.test(d.url || '') ? d.url : '';
const docRij = d => `<li class="dc"><a class="row" href="${esc(docL(d))}" ${d.best ? `data-best="${esc(d.best)}" data-naam="${esc(d.titel)}"` : 'target="_blank" rel="noopener"'}><span class="av x">${d.best ? 'P' : '↗'}</span><span><b>${esc(d.titel)}</b><small>${esc(pt([d.firma === 'Allebei' ? '' : d.firma, adres(d.pand), d.nota]))}</small></span></a><button class="ico" data-do="doc:${esc(d.id)}" aria-label="Wijzig ${esc(d.titel)}"><svg class="i" viewBox="0 0 24 24"><path d="m5 19 1-4L16 5l3 3L9 18z"/></svg></button></li>`;
const lijstD = () => { const r = D.documenten.filter(d => past(d.titel, d.soort, d.nota, adres(d.pand))); return r.length ? SRT.map(s => { const x = r.filter(d => d.soort === s).sort((a, b) => a.titel.localeCompare(b.titel)); return x.length ? `<p class="day">${s}</p><ul class="list">${x.map(docRij).join('')}</ul>` : ''; }).join('') : '<p class="mut">Niets gevonden.</p>'; };
V.documenten = () => `<div class="top"><h1>Documenten</h1></div>${TC()}${D.documenten.length ? zoekv() + `<div id="zl">${lijstD()}</div>` : leeg('Nog geen documenten', 'Bewaar hier de link naar jullie statuten, plannen en polissen, of laad een pdf of foto op.', 'Document toevoegen', 'doc')}${fab('doc', 'Document')}`;
FORM.doc = id => {
  const o = vind('documenten', id);
  return {titel: o ? 'Document wijzigen' : 'Document toevoegen', v: o || {firma: S.v === 'pand' ? KI : 'CC', soort: 'Contract', pand: S.v === 'pand' ? S.pand : ''}, velden: [['titel', 'Naam', 'text', 'placeholder="bv. statuten CC"'], ['url', 'Link', 'url', 'placeholder="https://"'], ['best', o?.best ? 'Of vervang het bestand (pdf of foto)' : 'Of een bestand (pdf of foto)', 'best'], ['soort', 'Soort', 'sel', SRT], ['firma', 'Van', 'seg', FI3], ['pand', 'Pand', 'sel', pandKeuze()], ['nota', 'Nota', 'text']],
    bij: f => toon(f, 'pand', f.firma.value !== 'CC'),
    check: (n, f) => !n.titel ? 'Geef het document een naam.' : n.url && !/^https:\/\//.test(n.url) ? 'De link moet met https:// beginnen.' : !n.url && !o?.best && !f.best?.files?.length ? 'Plak een link of kies een bestand.' : '',
    async bewaar(n, f) { n.best = o?.best || ''; if (n.firma === 'CC') n.pand = ''; const b = f.best?.files?.[0]; if (b) n.best = await laadOp(b); if (!await zet('documenten', id || uid(), n)) return false; if (b && o?.best) assets.delete(o.best).catch(() => {}); }, wis: o && (() => wis('documenten', o, 'Document'))};
};
FORM.taak = id => {
  const o = vind('taken', id);
  return {titel: o ? 'Taak wijzigen' : 'Taak toevoegen', v: o || {wie: ik(), pand: S.v === 'pand' ? S.pand : ''}, velden: [['wat', 'Wat moet er gebeuren', 'text', 'placeholder="bv. offerte vragen"'], ['wie', 'Wie', 'seg', [...P, 'Beiden']], ['tegen', 'Tegen wanneer', 'date'], D.panden.length && ['pand', 'Pand van Kempenstede', 'sel', pandKeuze()]],
    check: o => o.wat ? '' : 'Vul in wat er moet gebeuren.', bewaar: n => zet('taken', id || uid(), {pand: '', klaar: o?.klaar || false, ...n}), wis: o && (() => wis('taken', o, 'Taak'))};
};
FORM.inst = () => ({titel: 'Instellingen', f: 'c', uitleg: D.kopie?.op ? `Laatste reservekopie in Google Drive: ${fd(new Date(D.kopie.op), {day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'})}.` : '', v: {ik: ik(), btw: 21, reg: 6, mak: 2, bel: 25, eigen: 20, marge: 18, aandeel: 49, ...D.inst},
  velden: [['ik', 'Wie gebruikt dit toestel', 'seg', P], [['tarief', 'Uurtarief DDA (€)', 'num'], ['btw', 'Btw (%)', 'num']], [['doel', 'Doel uren DDA per jaar', 'num'], ['kostplan', 'Begrote kosten CC per jaar (€)', 'num']], [['kmtarief', 'Vergoeding per km (€)', 'num', 'placeholder="leeg = niet tonen"'], ['bel', 'Belasting op winst (%)', 'num']], [['aandeel', 'Deel CC in Kempenstede (%)', 'num'], ['flips', 'Doel flips dit jaar', 'num']], [['reg', 'Registratie (%)', 'num'], ['mak', 'Makelaar (%)', 'num']], [['eigen', 'Eigen geld (%)', 'num'], ['marge', 'Gewenste marge (%)', 'num']]],
  extra: [['Meldingen op dit toestel', () => { dlg.close(); setTimeout(() => formulier('meld'), 50); }], ['Op je toestel zetten', () => { dlg.close(); setTimeout(toestel, 50); }], ...(mcp ? [['Maak nu een reservekopie', () => { dlg.close(); maakKopie(true); }]] : []), ...(dl ? [['Download reservekopie', () => bewaarAls(`CC reservekopie ${vandaag()}.json`, kopieTekst(), 'application/json')]] : []), ['Zet reservekopie terug', () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => terugzetten(i.files[0]); i.click(); }], ['Uitloggen', () => window.uitloggen()]],
  async bewaar(n) { const {ik: w, ...r} = n; ls('cc-ik', w); for (const k in r) r[k] = num(r[k]); if (Object.keys(r).some(k => r[k] !== num(D.inst[k])) && !await zet('instellingen', 'app', {...D.inst, ...r})) return false; teken(true); meldVerver(); }});
/* Reservekopie: vult aan wat ontbreekt en laat bestaande gegevens staan. Foto's en bestanden zitten er niet in. */
async function terugzetten(f) {
  let k; try { k = JSON.parse(await f.text()); if (!COLS.some(c => Array.isArray(k[c]))) throw 0; } catch { return melding('Dit is geen reservekopie van deze app.'); }
  const nieuw = COLS.flatMap(c => (Array.isArray(k[c]) ? k[c] : []).filter(x => x && typeof x.id === 'string' && /^[\w-]{1,80}$/.test(x.id) && !vind(c, x.id)).map(x => [c, x]));
  const inst = k.inst && !Object.keys(D.inst).length;
  if (!nieuw.length && !inst) return melding('Alles uit deze reservekopie staat al in de app.');
  dlg.dataset.f = 'c';
  dlg.innerHTML = `<form method="dialog"><h2 id="dt">Reservekopie terugzetten</h2><p>${nieuw.length ? mv(nieuw.length, 'item ontbreekt', 'items ontbreken') + ' in de app. ' + (nieuw.length === 1 ? 'Het wordt' : 'Ze worden') + ' toegevoegd.' : 'De instellingen worden teruggezet.'} Wat er al staat, blijft zoals het is.</p><div class="dv"><button class="btn">Annuleer</button><button type="button" class="btn p" id="rz">Zet terug</button></div></form>`;
  if (!dlg.open) dlg.showModal();
  $('#rz').onclick = async () => { $('#rz').disabled = true; let n = 0; if (inst) await zet('instellingen', 'app', k.inst); for (const [c, x] of nieuw) { if (await zet(c, x.id, x)) n++; } dlg.close(); melding(n ? mv(n, 'item', 'items') + ' teruggezet' : 'Instellingen teruggezet'); };
}
