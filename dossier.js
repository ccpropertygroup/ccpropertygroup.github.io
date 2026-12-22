/* Bankdossier van een pand als pdf (vendor/pdf.js = jsPDF 4.2.1 met de letters Jost, Marcellus en Bodoni) */
FORM.dossier = id => {
  const p = pand(id), c = calc(vol(p)), d = p.dossier || {}, f = D.fotos.filter(x => x.pand === id).length;
  if (!c.a) { melding('Vul eerst bij Berekening de aankoopprijs in.'); return; }
  return {titel: 'Dossier voor de bank', f: 'k', knop: 'Maak pdf', uitleg: 'Je krijgt een pdf met de cijfers, de planning en foto’s. Je notities en contacten zitten er niet in.', v: {lening: d.lening || Math.round(c.lening), tekst: d.tekst || '', metfoto: 'Ja'},
    velden: [['lening', 'Gevraagde lening (€)', 'num'], ['tekst', 'Toelichting (mag leeg blijven)', 'tekst', 'maxlength="900" placeholder="bv. wat jullie willen doen, waarom dit pand en wie de werken uitvoert"'], f && ['metfoto', 'Foto’s toevoegen', 'seg', ['Ja', 'Nee']]],
    check: n => num(n.lening) < 0 || num(n.lening) > c.kost + .5 ? `De lening kan niet hoger zijn dan de totale kost van ${eur(c.kost)}.` : '',
    async bewaar(n) { const x = {lening: num(n.lening), tekst: n.tekst}; schrijf('panden/' + id, 'update', {dossier: x}); const blob = await maakDossier(id, {...x, foto: n.metfoto === 'Ja'}); setTimeout(() => dossierKlaar(blob, p.adres), 150); }};
};
function dossierKlaar(blob, adres) {
  const naam = 'Dossier ' + adres.replace(/[^\p{L}\p{N} .-]/gu, ' ').replace(/\s+/g, ' ').trim() + '.pdf', best = new File([blob], naam, {type: 'application/pdf'}), deel = navigator.canShare?.({files: [best]});
  dlg.dataset.f = 'k';
  dlg.innerHTML = `<form method="dialog"><h2 id="dt">Het dossier is klaar</h2><p class="mut">Kijk de cijfers na voor je het naar de bank stuurt.</p><div class="acts">${deel ? '<button type="button" class="btn p" id="dd">Deel of mail</button>' : ''}<button type="button" class="btn ${deel ? '' : 'p'}" id="db">Bewaar pdf</button></div><div class="dv"><span></span><button class="btn">Sluiten</button></div></form>`;
  if (deel) $('#dd').onclick = () => navigator.share({files: [best], title: naam}).catch(() => {});
  $('#db').onclick = () => dl.save({filename: naam, data: blob}); dlg.showModal();
}
async function plaatje(id, vh, br) {
  const b = await createImageBitmap(await assets.lees(id)), h = Math.round(br / vh), c = document.createElement('canvas'); c.width = br; c.height = h;
  const s = Math.max(br / b.width, h / b.height); c.getContext('2d').drawImage(b, (br - b.width * s) / 2, (h - b.height * s) / 2, b.width * s, b.height * s); return c.toDataURL('image/jpeg', .82);
}
async function maakDossier(id, o) {
  const {nieuw} = await import('./vendor/pdf.js').catch(() => { throw new Error('Voor de eerste pdf heb je internet nodig.'); }), d = nieuw();
  const p0 = pand(id), p = vol(p0), c = calc(p), hu = p.soort === 'huur', L = 18, R = 192, B = 210, zw = [16, 17, 18], gr = [104, 108, 111], zi = [185, 191, 192], ln = [214, 217, 218], st = [70, 98, 112];
  const lening = o.lening, eigen = c.kost - lening, r = num(p.rente) / 1200, n = num(p.jaren) * 12, last = hu && n ? (r ? lening * r / (1 - (1 + r) ** -n) : lening / n) : 0;
  const t = (s, x, y, {f = 'jost', z = 10.5, k = zw, al = 'left', w} = {}) => { d.setFont(f); d.setFontSize(z); d.setTextColor(...k); d.text(w ? d.splitTextToSize(String(s), w) : String(s), x, y, {align: al, lineHeightFactor: 1.4}); };
  const kopT = (s, x, y, z, k = zw) => { for (const x1 of String(s).split(/(\d+)/).filter(Boolean)) { const f = /\d/.test(x1) ? 'bod' : 'marc'; t(x1, x, y, {f, z, k}); x += d.getTextWidth(x1); } return x; };
  const kopB = (s, z) => String(s).split(/(\d+)/).filter(Boolean).reduce((w, x) => { d.setFont(/\d/.test(x) ? 'bod' : 'marc'); d.setFontSize(z); return w + d.getTextWidth(x); }, 0);
  const lijn = y => { d.setDrawColor(...ln); d.setLineWidth(.25); d.line(L, y, R, y); };
  let y = 0; const nodig = h => { if (y + h > 276) { d.addPage(); y = 24; } };
  const tabel = (titel, rijen) => { nodig(16 + rijen.length * 7.4); kopT(titel, L, y, 15); y += 4; for (const [a, b, vet, uitleg] of rijen) { lijn(y); t(a, L, y + 5.2, {f: vet ? 'jostb' : 'jost'}); if (uitleg) { d.setFont(vet ? 'jostb' : 'jost'); d.setFontSize(10.5); t(uitleg, L + d.getTextWidth(a) + 2.5, y + 5.2, {z: 9, k: gr}); } t(b, R, y + 5.2, {f: vet ? 'jostb' : 'jost', al: 'right'}); y += 7.4; } lijn(y); y += 12; };
  /* kop */
  d.setFillColor(...zw); d.rect(0, 0, B, 25, 'F'); d.setCharSpace(1.1); t('KEMPENSTEDE', L, 15.8, {f: 'marc', z: 17, k: zi}); d.setCharSpace(0); t('Dossier van ' + kortj(vandaag()), R, 15.4, {al: 'right', k: zi});
  y = 41; let z = 27; while (kopB(p.adres, z) > R - L && z > 14) z--; kopT(p.adres, L, y, z); y += 7.5;
  t(pt([p.gemeente, hu ? 'Kopen, renoveren en verhuren' : 'Kopen, renoveren en verkopen', STAT[p.status]]), L, y, {k: gr, z: 11.5}); y += 8;
  const fotos = o.foto ? D.fotos.filter(f => f.pand === id).sort((a, b) => FASE.indexOf(a.fase) - FASE.indexOf(b.fase) || a.id.localeCompare(b.id)) : [], hoofd = fotos.filter(f => f.fase === 'Na')[0] || fotos[0];
  if (hoofd) { const im = await plaatje(hoofd.asset, 174 / 62, 1400).catch(() => null); if (im) { d.addImage(im, 'JPEG', L, y, 174, 62); y += 62 + 11; } } else y += 4;
  /* kerncijfers */
  const heeft = hu ? c.huur : c.bruto, kc = [[eur(c.kost), 'totale kost'], [eur(lening), 'gevraagde lening'], [eur(eigen), `eigen geld (${nf(eigen / c.kost * 100)} %)`], ...(heeft ? [hu ? [eur(c.huur), 'huur per maand'] : [eur(c.na), 'winst na belasting']] : [])];
  d.setDrawColor(...st); d.setLineWidth(.7); d.line(L, y - 4, L + 174, y - 4); kc.forEach((k, i) => { const x = L + i * 174 / kc.length; kopT(k[0].replace('€ ', '€ '), x, y + 5.5, 18); t(k[1], x, y + 11, {z: 9.5, k: gr}); }); y += 23;
  if (o.tekst) { d.setFont('jost'); d.setFontSize(11); const rg = d.splitTextToSize(o.tekst, 174); nodig(rg.length * 5.5 + 8); t(o.tekst, L, y, {z: 11, w: 174}); y += rg.length * 5.45 + 7; }
  tabel('Wat het project kost', [['Aankoop', eur(c.a)], ['Registratiebelasting', eur(c.a * num(p.reg) / 100), 0, nf(num(p.reg), 0, 1) + ' %'], num(p.notaris) && ['Notaris en andere aankoopkosten', eur(num(p.notaris))], ['Renovatie en materiaal', eur(num(p.reno))], num(p.onv) && ['Onvoorzien', eur(num(p.reno) * num(p.onv) / 100), 0, nf(num(p.onv), 0, 1) + ' % van de renovatie'], c.fin && ['Financiering en verzekering', eur(c.fin)], ['Totaal', eur(c.kost), 1]].filter(Boolean));
  tabel('Hoe we het betalen', [['Eigen geld', eur(eigen), 0, nf(eigen / c.kost * 100, 0, 1) + ' %'], ['Lening', eur(lening), 0, hu ? `${nf(num(p.jaren))} jaar aan ${nf(num(p.rente), 0, 2)} %` : nf(lening / c.kost * 100, 0, 1) + ' %'], ['Totaal', eur(c.kost), 1]]);
  if (heeft && hu) tabel('Wat het opbrengt per maand', [['Huur', eur(c.huur)], num(p.jaarkost) && ['Kosten', eur(-num(p.jaarkost) / 12), 0, 'onroerende voorheffing, verzekering, onderhoud'], ['Afbetaling van de lening', eur(-last)], ['Over per maand', eur(c.huur - num(p.jaarkost) / 12 - last), 1], ['Bruto rendement op de totale kost', nf(c.rend * 100, 1) + ' %']].filter(Boolean));
  if (heeft && !hu) tabel('Wat het opbrengt', [['Verwachte verkoopprijs', eur(c.bruto)], num(p.mak) && ['Makelaar', eur(c.netto - c.bruto), 0, nf(num(p.mak), 0, 1) + ' %'], ['Totale kost', eur(-c.kost)], ['Winst voor belasting', eur(c.winst), 0, nf(c.marge * 100, 1) + ' % op de kost'], ['Belasting op de winst', eur(-c.bel), 0, nf(num(p.bel), 0, 1) + ' %'], ['Winst na belasting', eur(c.na), 1]].filter(Boolean));
  if (heeft) {
    if (hu) { const l2 = n ? lening * (r + 1 / 1200) / (1 - (1 + r + 1 / 1200) ** -n) : 0; tabel('Als het tegenvalt', [['Twee maanden per jaar geen huurder', eur(c.huur * 10 / 12 - num(p.jaarkost) / 12 - last), 0, 'over per maand'], ['De rente ligt 1 % hoger', eur(c.huur - num(p.jaarkost) / 12 - l2), 0, 'over per maand']]); }
    else { const a = calc({...p, verkoop: c.bruto * .9}), b = calc({...p, reno: num(p.reno) * 1.2}), e = calc({...p, verkoop: c.bruto * .9, reno: num(p.reno) * 1.2}); tabel('Als het tegenvalt: winst voor belasting', [['Verkoopprijs 10 % lager', eur(a.winst)], ['Renovatie 20 % duurder', eur(b.winst)], ['Allebei samen', eur(e.winst)], c.kost && ['Verkoopprijs waarbij we uit de kosten zijn', eur(c.kost / (1 - num(p.mak) / 100)), 1]].filter(Boolean)); }
  }
  const uit = uitgaven(p0), pl = [p.aankoopdatum && ['Aangekocht op', kortj(p.aankoopdatum)], p.start && ['Start van de werken', kortj(p.start)], p.einde && ['Klaar tegen', kortj(p.einde)], uit && ['Al uitgegeven aan de renovatie', eur(uit), 0, c.ren ? nf(uit / c.ren * 100) + ' % van het budget' : '']].filter(Boolean);
  if (pl.length) tabel('Planning', pl);
  /* foto's: per fase, twee naast elkaar, hoogstens 12 */
  const rest = fotos.filter(f => f !== hoofd || fotos.length > 1).slice(0, 12); let k = 0, fase = '';
  for (const f of rest) {
    const im = await plaatje(f.asset, 1.5, 900).catch(() => null); if (!im) continue;
    if (f.fase !== fase) { if (k % 2) y += 62; k = 0; fase = f.fase; nodig(72); kopT(fase === 'Voor' ? 'Voor de werken' : fase === 'Tijdens' ? 'Tijdens de werken' : 'Na de werken', L, y + 1, 15); y += 6; }
    if (k % 2 === 0) nodig(62); d.addImage(im, 'JPEG', L + (k % 2) * 88.5, y, 85.5, 57); k++; if (k % 2 === 0) y += 61;
  }
  const N = d.getNumberOfPages(); for (let i = 1; i <= N; i++) { d.setPage(i); lijn(284); t(`${p.adres} · Raming van Kempenstede, geen schatting door een expert`, L, 289.5, {z: 8.5, k: gr}); t(`${i} / ${N}`, R, 289.5, {z: 8.5, k: gr, al: 'right'}); }
  d.setProperties({title: 'Dossier ' + p.adres, author: 'Kempenstede'}); return d.output('blob');
}
