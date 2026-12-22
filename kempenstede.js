/* Kempenstede: overzicht, panden, berekening, renovatie, materiaal en foto's */
const STAT = {bekijken: 'Te bekijken', bod: 'Bod gedaan', gekocht: 'Aangekocht', renovatie: 'In renovatie', tekoop: 'Te koop', verkocht: 'Verkocht', verhuurd: 'Verhuurd', afgevallen: 'Afgevallen'};
const BEZIT = ['gekocht', 'renovatie', 'tekoop'], FASE = ['Voor', 'Tijdens', 'Na'];
const kiKop = () => `<div class="top" style="margin-bottom:0"><h1>Kempenstede</h1><button class="btn" data-do="bod">Bereken een bod</button></div>${tabs([['kempenstede', 'Overzicht'], ['kempenstede-panden', 'Panden'], ['kempenstede-kosten', 'Kosten'], ['kempenstede-vast', 'Vaste kosten'], ['kempenstede-jaar', 'Jaar']])}`;

/* ---- rekenen ---- */
function calc(p) {
  const a = num(p.aankoop), reg = a * num(p.reg) / 100, not = num(p.notaris), ren = num(p.reno), onv = ren * num(p.onv) / 100, fin = num(p.fin);
  const kost = a + reg + not + ren + onv + fin, bruto = num(p.verkoop), netto = bruto * (1 - num(p.mak) / 100);
  const winst = netto - kost, bel = Math.max(0, winst) * num(p.bel) / 100, m = num(p.marge) / 100;
  const eigen = kost * num(p.eigen) / 100, lening = kost - eigen, r = num(p.rente) / 1200, n = num(p.jaren) * 12;
  const last = n ? (r ? lening * r / (1 - (1 + r) ** -n) : lening / n) : 0, huur = num(p.huur);
  return {a, bijk: reg + not, ren: ren + onv, fin, kost, bruto, netto, winst, bel, na: winst - bel, marge: kost ? winst / kost : 0,
    max: Math.max(0, (netto / (1 + m) - not - ren - onv - fin) / (1 + num(p.reg) / 100)), eigen, lening, last, huur,
    rend: kost ? huur * 12 / kost : 0, cash: huur - num(p.jaarkost) / 12 - last};
}
const basis = soort => soort === 'huur'
  ? {soort, reg: 12, onv: 0, mak: 0, bel: I('bel', 25), eigen: 30, rente: 4, jaren: 25}
  : {soort: 'flip', reg: I('reg', 6), onv: 0, mak: I('mak', 2), bel: I('bel', 25), eigen: I('eigen', 20), marge: I('marge', 18), rente: 4, jaren: 25};
const vol = p => ({...basis(p.soort), ...p, ...(kladden[p.id] || {})});
const uitgaven = p => som(D.kosten.filter(k => k.pand === p.id), k => k.bedrag);
const budget = p => { const c = calc(vol(p)), uit = uitgaven(p); return {b: c.ren, uit, pc: c.ren ? uit / c.ren : 0}; };
/* werkelijkheid: echte uitgaven zodra ze boven het plan gaan of het pand verkocht is, echte verkoopprijs zodra die gekend is */
function echt(p) {
  const v = vol(p), c = calc(v), uit = uitgaven(p), ren = p.status === 'verkocht' ? (uit || c.ren) : Math.max(uit, c.ren), pr = num(p.verkocht), netto = pr ? pr * (1 - num(v.mak) / 100) : c.netto;
  const kost = c.a + c.bijk + ren + c.fin, winst = netto - kost, na = winst - Math.max(0, winst) * num(v.bel) / 100;
  return {kost, netto, winst, na, marge: kost ? winst / kost : 0, vast: c.a + c.bijk + uit, uit, pr};
}
const heeftPrijs = p => p.soort === 'huur' ? num(p.huur) : num(p.verkocht) || num(p.verkoop);
const budBalk = b => `<div class="bar"><i style="width:${Math.min(100, b.pc * 100)}%;background:${b.pc > 1 ? 'var(--red)' : 'var(--br)'}"></i></div>`;
const renoKaart = p => { const b = budget(p), n = D.taken.filter(t => t.pand === p.id && !t.klaar).length; return `<a class="card" style="margin-bottom:10px" href="#pand-${esc(p.id)}"><b class="kt">${esc(p.adres)}</b>${budBalk(b)}<span class="mut sm">${eur(b.uit)} van ${eur(b.b)} uitgegeven · ${mv(n, 'taak', 'taken')} open</span></a>`; };

/* ---- overzicht ---- */
V.ki = () => {
  const j = vandaag().slice(0, 4), bez = D.panden.filter(p => BEZIT.includes(p.status)), ver = D.panden.filter(p => p.status === 'verkocht' && (p.verkoopdatum || '').startsWith(j)), hu = D.panden.filter(p => p.status === 'verhuurd');
  const metP = bez.filter(heeftPrijs), winst = som(metP, p => p.soort === 'huur' ? 0 : echt(p).na), deel = I('aandeel', 49) / 100, doel = I('flips', 0), t = D.taken.filter(t => t.pand && !t.klaar && pand(t.pand)).sort(opTijd).slice(0, 6);
  if (!D.panden.length) return `${kiKop()}${leeg('Hier volgen jullie Kempenstede op', 'Begin met een pand dat jullie bekijken. Je ziet meteen wat eraan overblijft, en later volg je er de renovatie, het materiaal en de foto’s van op.', 'Eerste pand toevoegen', 'pandN')}`;
  return `${kiKop()}${fig([[eur(som(bez, p => echt(p).vast)), `zit in ${mv(bez.length, 'pand', 'panden')}`], [eur(winst), 'verwachte winst na belasting', 'br'], [eur(winst * deel), `daarvan voor CC (${nf(deel * 100)} %)`], [ver.length + (doel ? ' / ' + nf(doel) : ''), 'verkocht in ' + j], hu.length ? [eur(som(hu, p => num(p.huur))), 'huur per maand'] : null])}
<section style="margin-top:0"><h2>Waar staat elk pand</h2>${Object.entries(STAT).map(([k, l]) => { const r = D.panden.filter(p => p.status === k); return r.length ? `<div class="pl"><span class="mut">${l}</span><div>${r.map(p => `<a class="chip" href="#pand-${esc(p.id)}">${esc(p.adres)}</a>`).join('')}</div></div>` : ''; }).join('')}</section>
${planning()}
<div class="two"><section><h2>Renovaties bezig</h2>${D.panden.filter(p => p.status === 'renovatie').map(renoKaart).join('') || '<p class="mut">Zet een pand op “In renovatie” en je volgt het hier op.</p>'}</section>
<section><h2>Te doen</h2>${t.length ? `<ul class="list">${t.map(x => taakRij(x, 1)).join('')}</ul>` : '<p class="mut">Geen open taken bij panden.</p>'}</section></div>${fab('pandN', 'Pand')}`;
};
function planning() {
  const r = D.panden.filter(p => p.start && p.einde && p.einde >= p.start && !['verkocht', 'afgevallen'].includes(p.status) && p.einde >= dPlus(vandaag(), -60)).sort((a, b) => a.start.localeCompare(b.start));
  if (!r.length) return '';
  const m0 = [vandaag(), ...r.map(p => p.start)].sort()[0].slice(0, 7), m1 = [mndPlus(vandaag().slice(0, 7), 4), ...r.map(p => p.einde.slice(0, 7))].sort().pop(), n = Math.min(24, mndVerschil(m0, m1) + 1), a = dag(m0 + '-01').getTime(), b = dag(mndPlus(m0, n) + '-01').getTime(), w = s => Math.min(100, Math.max(0, (dag(s).getTime() - a) / (b - a) * 100)), st = n > 12 ? 3 : n > 7 ? 2 : 1;
  return `<section><h2>Planning</h2><div class="gt"><div class="gm">${Array.from({length: n}, (_, i) => `<span>${i % st ? '' : fd(mndPlus(m0, i) + '-01', {month: 'short'})}</span>`).join('')}</div>${r.map(p => `<a href="#pand-${esc(p.id)}"><span class="sm">${esc(p.adres)} <span class="mut">${kort(p.start)} – ${kort(p.einde)}</span></span><div class="gb"><i style="left:${w(p.start)}%;width:${Math.max(1.5, w(dPlus(p.einde, 1)) - w(p.start))}%" class="${p.einde < vandaag() ? 'laat' : ''}"></i><u style="left:${w(vandaag())}%"></u></div></a>`).join('')}</div></section>`;
}

/* ---- lijst ---- */
V.panden = () => {
  const o = Object.keys(STAT), hu = p => p.soort === 'huur', wa = p => heeftPrijs(p) ? (hu(p) ? -1e8 : echt(p).na) : -1e9, ma = p => heeftPrijs(p) ? (hu(p) ? -10 : echt(p).marge) : -99;
  const by = {status: (a, b) => o.indexOf(a.status) - o.indexOf(b.status) || a.adres.localeCompare(b.adres), winst: (a, b) => wa(b) - wa(a), marge: (a, b) => ma(b) - ma(a), nieuw: (a, b) => b.id.localeCompare(a.id)}, r = [...D.panden].sort(by[S.sort]);
  return `${kiKop()}${r.length ? `<div class="top"><span class="mut">${mv(r.length, 'pand', 'panden')}</span><select class="st" id="sorteer" aria-label="Sorteer">${[['status', 'Volgens status'], ['winst', 'Hoogste winst eerst'], ['marge', 'Hoogste marge eerst'], ['nieuw', 'Nieuwste eerst']].map(x => `<option value="${x[0]}" ${S.sort === x[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></div>
<div class="cards">${r.map(p => { const c = calc(vol(p)), e = echt(p), h = hu(p), foto = D.fotos.filter(f => f.pand === p.id).sort((a, b) => FASE.indexOf(b.fase) - FASE.indexOf(a.fase) || b.id.localeCompare(a.id))[0]; return `<a class="card" href="#pand-${esc(p.id)}">${foto ? `<img class="kf" data-b="${esc(foto.asset)}" alt="">` : ''}<span class="chip">${esc(STAT[p.status] || '')}</span><h3>${esc(p.adres)}</h3><span class="mut">${esc(p.gemeente || '')}</span><dl><div><dt>Aankoop</dt><dd>${eur(c.a)}</dd></div><div style="text-align:right">${heeftPrijs(p) ? `<dt>${h ? 'Over per maand' : `Winst na belasting · ${nf(e.marge * 100)} %`}</dt><dd class="${(h ? c.cash : e.na) < 0 ? 'red' : 'br'}">${eur(h ? c.cash : e.na)}</dd>` : `<dt>Totale kost</dt><dd>${eur(c.kost)}</dd>`}</div></dl></a>`; }).join('')}</div>` : leeg('Nog geen panden', 'Voeg een pand toe dat jullie bekijken. Vul de prijs en de renovatie in en je ziet meteen wat eraan overblijft.', 'Pand toevoegen', 'pandN')}${fab('pandN', 'Pand')}`;
};

/* ---- één pand ---- */
V.pand = () => {
  const p0 = pand(S.pand); if (!p0) return `<p class="mut">Dit pand bestaat niet meer. <a href="#kempenstede-panden">Terug naar de panden</a></p>`;
  const p = vol(p0), t = ([k, l]) => `<button data-do="tab:${k}" aria-pressed="${S.tab === k}">${l}</button>`;
  return `<p><a href="#kempenstede-panden" class="mut">‹ Panden</a></p><div class="top" style="margin:10px 0 0"><div><h1>${esc(p.adres)}</h1><p class="mut">${esc(p.gemeente || '')}${/^https:\/\//.test(p.link || '') ? `${p.gemeente ? ' · ' : ''}<a href="${esc(p.link)}" target="_blank" rel="noopener">Bekijk advertentie</a>` : ''}</p></div><div class="acts"><select class="st" id="pst" aria-label="Status">${Object.entries(STAT).map(([k, l]) => `<option value="${k}" ${p.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn" data-do="pandE">Wijzig</button><button class="btn" data-do="dossier">Dossier</button></div></div>
<div class="tabs">${[['calc', 'Berekening'], ['reno', 'Renovatie'], ['mat', 'Materiaal'], ['foto', 'Foto’s'], ['not', 'Notities']].map(t).join('')}</div>${PT[S.tab](p, p0)}`;
};
const PT = {
  calc(p, p0) {
    const hu = p.soort === 'huur', v = (k, l, e, h) => `<label for="c-${k}">${l}${h ? `<small>${h}</small>` : ''}</label><div class="in"><input id="c-${k}" data-c="${k}" inputmode="decimal" autocomplete="off" value="${esc(p[k] === undefined || p[k] === '' ? '' : nf(num(p[k]), 0, 2))}" placeholder="0"><span>${e}</span></div>`;
    return `<div class="calc"><div class="uit" id="uit">${uitHtml(p)}</div><div>
<div class="seg" style="margin:0 0 16px"><label><input type="radio" name="soort" id="s-flip" data-soort="flip" ${hu ? '' : 'checked'}><span>Verkopen</span></label><label><input type="radio" name="soort" id="s-huur" data-soort="huur" ${hu ? 'checked' : ''}><span>Verhuren</span></label></div>
<div class="vel">${v('aankoop', 'Aankoopprijs', '€')}${v('reg', 'Registratiebelasting', '%', '12 % in Vlaanderen, 6 % als erkend beroepsverkoper')}${v('notaris', 'Notaris en andere aankoopkosten', '€')}${v('reno', 'Renovatie en materiaal', '€')}${v('onv', 'Onvoorzien', '%', 'boven op de renovatie')}${v('fin', 'Financiering en verzekering', '€')}
${hu ? v('huur', 'Huur per maand', '€') + v('jaarkost', 'Kosten per jaar', '€', 'onroerende voorheffing, verzekering, onderhoud') + v('eigen', 'Eigen geld', '%') + v('rente', 'Rente lening', '%') + v('jaren', 'Looptijd', 'jaar') : v('verkoop', 'Verkoopprijs', '€') + v('mak', 'Makelaar', '%') + v('bel', 'Belasting op winst', '%') + v('eigen', 'Eigen geld', '%') + v('marge', 'Gewenste marge', '%', 'voor de hoogste aankoopprijs')}</div></div></div>${planEcht(p0)}`;
  },
  reno(p, p0) {
    const b = budget(p0), t = D.taken.filter(x => x.pand === p.id).sort(opTijd), k = nieuwst(D.kosten.filter(x => x.pand === p.id)), u = D.uren.filter(x => x.pand === p.id);
    return `<h2>${eur(b.uit)} van ${eur(b.b)} uitgegeven</h2>${budBalk(b)}<p class="sm ${b.pc > 1 ? 'red' : 'mut'}">${b.b ? (b.pc > 1 ? eur(b.uit - b.b) + ' boven budget' : 'Nog ' + eur(b.b - b.uit) + ' over') : 'Vul bij Berekening het renovatiebudget in.'}</p>
${p.start || p.einde ? `<p class="sm mut">${[p.start ? 'Start ' + kortj(p.start) : '', p.einde ? 'klaar tegen ' + kortj(p.einde) : ''].filter(Boolean).join(', ')}${p.einde && p.status === 'renovatie' ? (p.einde < vandaag() ? ' <span class="red">(over tijd)</span>' : ` (nog ${mv(Math.round((dag(p.einde) - dag(vandaag())) / 864e5), 'dag', 'dagen')})`) : ''}</p>` : '<p class="sm mut">Zet via Wijzig een start- en einddatum, dan verschijnt dit pand in de planning.</p>'}
${u.length ? `<p class="sm mut">Jullie werkten hier al ${uur(som(u, x => x.uren))}.</p>` : ''}
<div class="two"><section><div class="top"><h2>Taken <span class="mut">${t.filter(x => x.klaar).length}/${t.length}</span></h2><button class="btn" data-do="taak">+ Taak</button></div>${t.length ? `<ul class="list">${t.map(x => taakRij(x)).join('')}</ul>` : '<p class="mut">Nog geen taken voor dit pand.</p>'}</section>
<section><div class="top"><h2>Uitgaven</h2><button class="btn" data-do="kost">+ Kost</button></div>${k.length ? `<ul class="list">${k.map(kostRij).join('')}</ul>` : '<p class="mut">Nog geen uitgaven voor dit pand.</p>'}</section></div>`;
  },
  mat(p) {
    const r = D.materiaal.filter(m => m.pand === p.id).sort((a, b) => (a.klaar ? 1 : 0) - (b.klaar ? 1 : 0) || a.id.localeCompare(b.id)), prijs = m => num(m.prijs) * (num(m.aantal) || 1), nog = r.filter(m => !m.klaar), klaarM = r.filter(m => m.klaar && !m.kost);
    return `<form class="snel" data-snel="materiaal"><input id="snel" aria-label="Materiaal toevoegen" placeholder="bv. 12 gipsplaten" autocomplete="off" enterkeyhint="done"><button class="btn p">Voeg toe</button></form>
${r.length ? `<p class="mut sm" style="margin:12px 0">Nog ${mv(nog.length, 'ding', 'dingen')} te kopen${som(nog, prijs) ? `, geschat op ${eur(som(nog, prijs))}` : ''}.</p><ul class="list">${r.map(m => `<li class="vink ${m.klaar ? 'k' : ''}"><input type="checkbox" id="m-${esc(m.id)}" data-vink="materiaal" data-id="${esc(m.id)}" data-veld="klaar" ${m.klaar ? 'checked' : ''} aria-label="Gekocht"><button class="row" style="grid-template-columns:1fr auto" data-do="mat:${esc(m.id)}"><span><b>${esc((num(m.aantal) > 1 ? nf(num(m.aantal), 0, 2) + ' × ' : '') + m.wat)}</b>${m.nota || m.kost ? `<small>${esc(pt([m.nota, m.kost ? 'als kost ingegeven' : '']))}</small>` : ''}</span><span class="n">${m.prijs ? eur2(prijs(m)) : ''}</span></button></li>`).join('')}</ul>${klaarM.length ? `<div class="acts" style="margin-top:14px"><button class="btn" data-do="matkost">Geef ${mv(klaarM.length, 'gekocht ding', 'gekochte dingen')} in als kost</button></div>` : ''}` : '<p class="mut" style="margin-top:14px">Zet hier wat er nodig is. In de winkel vink je het af, en Seppe ziet meteen wat al gekocht is.</p>'}`;
  },
  foto(p) {
    const r = D.fotos.filter(f => f.pand === p.id);
    return FASE.map(f => { const x = r.filter(y => y.fase === f).sort((a, b) => a.id.localeCompare(b.id)); return `<section style="margin-top:8px"><div class="top"><h2>${f === 'Voor' ? 'Voor de werken' : f === 'Tijdens' ? 'Tijdens de werken' : 'Na de werken'} <span class="mut">${x.length || ''}</span></h2>${assets ? `<label class="btn op">+ Foto’s<input type="file" id="fo-${f}" accept="image/*" multiple data-foto="${f}"></label>` : ''}</div>${x.length ? `<div class="fg">${x.map(y => `<button data-do="fotoZ:${esc(y.id)}" aria-label="Foto van ${kortj(y.datum)}"><img data-b="${esc(y.asset)}" alt=""></button>`).join('')}</div>` : '<p class="mut">Nog geen foto’s.</p>'}</section>`; }).join('');
  },
  not: p => { const d = D.documenten.filter(x => x.pand === p.id); return `<textarea class="nt" id="c-notitie" data-c="notitie" aria-label="Notities" placeholder="Staat van het dak, contact van de eigenaar, afspraken met de aannemer…">${esc(p.notitie || '')}</textarea><p class="mut sm" style="margin-top:6px">Wordt vanzelf bewaard.</p><section><div class="top"><h2>Documenten</h2><button class="btn" data-do="doc">+ Document</button></div>${d.length ? `<ul class="list">${d.map(docRij).join('')}</ul>` : '<p class="mut">Compromis, EPC, plannen: bewaar ze hier bij het pand.</p>'}</section>`; }
};
function planEcht(p) {
  const c = calc(vol(p)), e = echt(p); if (p.soort === 'huur' || !(e.uit || e.pr) || !heeftPrijs(p)) return '';
  const r = (l, a, b, om) => { const v = b - a; return `<tr><td>${l}</td><td>${eur(a)}</td><td>${eur(b)}</td><td class="${Math.round(v) === 0 ? 'mut' : (om ? v > 0 : v < 0) ? 'red' : 'br'}">${Math.round(v) > 0 ? '+' : ''}${eur(v)}</td></tr>`; };
  return `<section><h2>Plan en werkelijkheid</h2><div class="scroll"><table class="pe"><thead><tr><th></th><th>Plan</th><th>${p.status === 'verkocht' ? 'Echt' : 'Nu'}</th><th>Verschil</th></tr></thead><tbody>${r('Renovatie', c.ren, e.uit, 1)}${e.pr ? r('Verkoop na makelaar', c.netto, e.netto) : ''}${r('Winst voor belasting', c.winst, e.winst)}${r('Winst na belasting', c.na, e.na)}</tbody></table></div>${p.status === 'verkocht' ? '' : '<p class="sm mut">De winst zakt zodra de uitgaven boven het budget gaan.</p>'}</section>`;
}
function uitHtml(p) {
  const c = calc(p), hu = p.soort === 'huur', sc = Math.max(c.kost, hu ? 0 : c.netto) || 1, w = x => Math.max(0, x / sc * 100) + '%';
  const kl = ['#b9bfc0', '#77716a', '#c99b64', '#6d8796'], de = [['Aankoop', c.a], ['Belasting en notaris', c.bijk], ['Renovatie', c.ren], ['Financiering', c.fin]];
  const kostB = `<div class="stf"><span>Kost</span><div class="bar">${de.map((d, i) => `<i style="width:${w(d[1])};background:${kl[i]}"></i>`).join('')}</div>${hu || !c.bruto ? '' : `<span>Verkoop</span><div class="bar"><i style="width:${w(c.netto)};background:var(--brl)"></i></div>`}</div><div class="key">${de.map((d, i) => `<span><i style="background:${kl[i]}"></i>${d[0]}</span>`).join('')}</div>`;
  const r = (a, b, k = '') => `<tr><td>${a}</td><td class="${k}">${b}</td></tr>`;
  if (!(hu ? c.huur : c.bruto)) return `<span class="mut">Totale kost</span><strong class="gr">${eur(c.kost)}</strong><p class="mut" style="margin-bottom:14px">Vul de ${hu ? 'huur per maand' : 'verkoopprijs'} in om ${hu ? 'te zien wat er overblijft' : 'de winst te zien'}.</p>${kostB}`;
  if (hu) return `<span class="mut">Over per maand, na de lening</span><strong class="gr ${c.cash < 0 ? 'red' : 'br'}">${eur(c.cash)}</strong><p class="mut" style="margin-bottom:14px">Bruto rendement ${nf(c.rend * 100, 1)} %</p>${kostB}<table>${r('Totale kost', eur(c.kost))}${r('Eigen geld nodig', eur(c.eigen))}${r('Lening', eur(c.lening))}${r('Afbetaling per maand', eur(c.last))}${r('Huur per jaar', eur(c.huur * 12))}</table>`;
  const d = I('aandeel', 49);
  const kies = ['bekijken', 'bod'].includes(p.status) && c.max > 0, v = c.max - c.a;
  return `${kies ? `<div class="hb"><span class="mut">Hoogste bod voor ${nf(num(p.marge), 0, 1)} % marge</span><strong>${eur(c.max)}</strong>${c.a ? `<small class="${v < -500 ? 'red' : 'mut'}">${Math.abs(v) <= 500 ? 'gelijk aan je aankoopprijs' : eur(Math.abs(v)) + (v < 0 ? ' onder' : ' boven') + ' je aankoopprijs'}</small>` : ''}</div>` : ''}<span class="mut">Winst na belasting</span><strong class="gr ${c.na < 0 ? 'red' : 'br'}">${eur(c.na)}</strong><p class="mut" style="margin-bottom:14px">Marge ${nf(c.marge * 100, 1)} % op de kost, voor belasting</p>${kostB}<table>${r('Totale kost', eur(c.kost))}${r('Verkoop na makelaar', eur(c.netto))}${r('Winst voor belasting', eur(c.winst), c.winst < 0 ? 'red' : '')}${r('Belasting', eur(c.bel))}${c.na > 0 ? r(`Deel van CC (${nf(d)} %)`, eur(c.na * d / 100)) : ''}${r('Eigen geld nodig', eur(c.eigen))}${kies ? '' : r(`Hoogste aankoopprijs voor ${nf(num(p.marge), 0, 1)} % marge`, '<b class="br">' + eur(c.max) + '</b>')}</table>`;
}

/* ---- snel een bod berekenen, zonder pand ---- marge telt op de totale kost, voor belasting; winst is wat er na belasting overblijft */
function hoogstBod(o) {
  const b = {...basis('flip'), ...o}, w = calc({...b, aankoop: 0}), inE = o.hoe === 'Winst in €';
  const ruw = inE ? (w.netto - num(o.winst) / (1 - Math.min(99, num(b.bel)) / 100) - num(o.notaris) - w.ren) / (1 + num(b.reg) / 100) : calc({...b, aankoop: 0}).max;
  const bod = Math.max(0, Math.floor(ruw / 500) * 500); return {bod, ...calc({...b, aankoop: bod})};
}
FORM.bod = () => ({titel: 'Wat mag je bieden?', f: 'k', knop: 'Bewaar als pand', v: {...basis('flip'), hoe: 'Marge in %', onv: 10, winst: '', ...JSON.parse(ls('cc-bod') || '{}')},
  velden: [[['verkoop', 'Verkoopprijs (€)', 'num'], ['reno', 'Renovatie (€)', 'num']], ['hoe', 'Wat wil je eraan verdienen', 'seg', ['Marge in %', 'Winst in €']], ['marge', 'Marge op de totale kost (%)', 'num'], ['winst', 'Winst na belasting (€)', 'num'], [['notaris', 'Notaris en andere (€)', 'num'], ['onv', 'Onvoorzien (%)', 'num']], [['reg', 'Registratie (%)', 'num'], ['mak', 'Makelaar (%)', 'num']], ['adres', 'Adres, als je het wil bewaren', 'text']],
  bij(f) {
    const o = lees(), eu = o.hoe === 'Winst in €'; toon(f, 'marge', !eu); toon(f, 'winst', eu);
    let u = $('#bodu', f); if (!u) { u = document.createElement('div'); u.id = 'bodu'; u.className = 'hb'; u.setAttribute('aria-live', 'polite'); $('#dt', f).after(u); }
    const vul = num(o.verkoop) > 0 && (!eu || num(o.winst) > 0), r = vul && hoogstBod(o);
    u.innerHTML = !vul ? `<span class="mut">Hoogste bod</span><strong>–</strong><small class="mut">Vul de verkoopprijs${eu ? ', de renovatie en je winst' : ' en de renovatie'} in.</small>` : r.bod ? `<span class="mut">Hoogste bod</span><strong>${eur(r.bod)}</strong><small class="mut">${eur(r.bijk)} belasting en notaris, ${eur(r.ren)} renovatie. Alles samen kost het ${eur(r.kost)} en blijft er ${eur(r.na)} winst over na belasting, daarvan ${eur(r.na * I('aandeel', 49) / 100)} voor CC.</small>` : '<span class="mut">Hoogste bod</span><strong class="red">€ 0</strong><small class="mut">Met deze cijfers hou je die winst niet over, zelfs als het pand niets kost.</small>';
  },
  check: o => num(o.verkoop) <= 0 ? 'Vul de verkoopprijs in.' : !o.adres ? 'Vul het adres in om dit als pand te bewaren.' : '',
  async bewaar(n) { const r = hoogstBod(n), x = uid(), g = k => num(n[k]); ls('cc-bod', JSON.stringify({hoe: n.hoe, notaris: g('notaris'), onv: g('onv')})); if (!await zet('panden', x, {...basis('flip'), adres: n.adres, aankoop: r.bod, verkoop: g('verkoop'), reno: g('reno'), notaris: g('notaris'), onv: g('onv'), reg: g('reg'), mak: g('mak'), marge: n.hoe === 'Winst in €' ? Math.round(r.marge * 1000) / 10 : g('marge'), status: 'bekijken'})) return false; location.hash = 'pand-' + x; }});

/* ---- formulieren ---- */
FORM.pandE = id => {
  const o = pand(id);
  return {titel: o ? 'Pand wijzigen' : 'Pand toevoegen', f: 'k', v: o || {doel: 'Verkopen'},
    velden: [['adres', 'Adres', 'text', 'placeholder="Straat en nummer"'], ['gemeente', 'Gemeente', 'text'], !o && ['doel', 'Wat doen we ermee', 'seg', ['Verkopen', 'Verhuren']], !o && [['aankoop', 'Aankoopprijs (€)', 'num'], ['reno', 'Renovatie (€)', 'num'], ['verkoop', 'Verkoopprijs (€)', 'num']], ['link', 'Link naar de advertentie', 'url', 'placeholder="https://"'], [['start', 'Start renovatie', 'date'], ['einde', 'Klaar tegen', 'date']], o && [['aankoopdatum', 'Aangekocht op', 'date'], ['verkoopdatum', 'Verkocht op', 'date']], o && ['verkocht', 'Echte verkoopprijs (€)', 'num']],
    bij(f) { if (!o) toon(f, 'verkoop', f.doel.value === 'Verkopen'); },
    check: n => !n.adres ? 'Vul het adres in.' : n.link && !/^https:\/\//.test(n.link) ? 'De link moet met https:// beginnen.' : n.start && n.einde && n.einde < n.start ? 'Het einde valt voor de start.' : '',
    async bewaar(n) { if (o) return schrijf('panden/' + id, 'update', {...n, verkocht: num(n.verkocht)}); const {doel, ...r} = n, x = uid(), hu = doel === 'Verhuren'; if (!await zet('panden', x, {...basis(hu ? 'huur' : 'flip'), ...r, aankoop: num(n.aankoop), reno: num(n.reno), verkoop: hu ? 0 : num(n.verkoop), status: 'bekijken'})) return false; location.hash = 'pand-' + x; },
    wis: o && (() => { wis('panden', o, 'Pand'); location.hash = 'kempenstede-panden'; })};
};
FORM.verkoop = id => {
  const o = pand(id);
  return {titel: 'Verkocht', f: 'k', uitleg: 'De app rekent hiermee de echte winst uit en zet ze in het jaaroverzicht.', v: {verkocht: num(o.verkocht) || num(o.verkoop) || '', verkoopdatum: o.verkoopdatum || vandaag()}, velden: [[['verkocht', 'Echte verkoopprijs (€)', 'num'], ['verkoopdatum', 'Verkocht op', 'date']]],
    check: n => num(n.verkocht) <= 0 ? 'Vul de verkoopprijs in.' : !n.verkoopdatum ? 'Kies een datum.' : '', bewaar: n => schrijf('panden/' + id, 'update', {status: 'verkocht', verkocht: num(n.verkocht), verkoopdatum: n.verkoopdatum})};
};
FORM.mat = id => {
  const o = vind('materiaal', id); if (!o) return;
  return {titel: 'Materiaal wijzigen', f: 'k', v: o, velden: [['wat', 'Wat', 'text'], [['aantal', 'Aantal', 'num'], ['prijs', 'Prijs per stuk (€)', 'num']], ['nota', 'Nota', 'text', 'placeholder="bv. winkel, maat, kleur"']], check: n => n.wat ? '' : 'Vul in wat je nodig hebt.', bewaar: n => schrijf('materiaal/' + id, 'update', {...n, aantal: num(n.aantal) || 1, prijs: num(n.prijs)}), wis: () => wis('materiaal', o, 'Materiaal')};
};
FORM.fotoZ = id => {
  const o = vind('fotos', id); if (!o) return;
  return {titel: 'Foto van ' + kortj(o.datum), f: 'k', v: {...o, bk: o.asset}, velden: [['bk', 'Foto', 'beeld'], ['fase', 'Wanneer', 'seg', FASE], ['nota', 'Nota', 'text']], bewaar: n => schrijf('fotos/' + id, 'update', n), wis: async () => { if (await schrijf('fotos/' + id, 'delete')) melding('Foto verwijderd', 'Ongedaan maken', () => zet('fotos', id, o)); }};
};
async function fotosOp(files, fase) {
  const p = S.pand; let n = 0, t = [...files].slice(0, 30);
  for (const f of t) { melding(`Foto ${n + 1} van ${t.length} opladen…`); try { const a = await laadOp(f); if (!await zet('fotos', uid(), {pand: p, fase, asset: a, datum: vandaag(), nota: ''})) return; n++; } catch (x) { melding(x.message); return; } }
  melding(mv(n, 'foto', 'foto’s') + ' bewaard');
}
