/* Knoppen, invoer en opstarten */
let desk = null, inst = ''; // desk: de installatievraag van de browser
const ga = h => { location.hash = h; };
const DO = {
  mnd: n => { S.m = mndPlus(S.m, +n); S.j = S.m.slice(0, 4); teken(true); }, jr: n => { S.j = String(+S.j + +n); teken(true); }, wk: n => { S.w = +n ? dPlus(S.w, +n * 7) : maandag(vandaag()); teken(true); }, tab: t => { S.tab = t; teken(true); }, ga,
  ...Object.fromEntries(['uur', 'kost', 'rit', 'vast', 'fact', 'ink', 'taak', 'ag', 'gev', 'contact', 'doc', 'mat', 'fotoZ'].map(k => [k, id => formulier(k, id)])),
  installeer: async () => { const p = desk; if (!p) return toestel(); desk = null; inst = ''; p.prompt(); await p.userChoice.catch(() => {}); teken(); },
  meld: () => formulier('meld'), geenmeld: () => { ls('cc-geenmeld', '1'); teken(); }, bod: () => formulier('bod'), geenapp: () => { ls('cc-geenapp', '1'); teken(); }, toestel: () => toestel(),
  ritstart: () => ritStart(), ritstop: () => ritStop(),
  start: () => klokStart(), stop: w => klokStop(w), saldo: () => formulier('saldo'), dossier: () => formulier('dossier', S.pand), vz: k => { ls('cc-vooruit', k); teken(true); },
  pandN: () => formulier('pandE'), pandE: () => formulier('pandE', S.pand), sync: () => haal(), push: () => duw(),
  factuur: m => {
    const r = ddaUren(m).sort((a, b) => (a.datum + a.wie).localeCompare(b.datum + b.wie)), h = som(r, u => u.uren), t = I('tarief', 0), b = h * t, w = b * I('btw', 21) / 100;
    kopie(`Prestaties ${mndNaam(m)}\n\n` + r.map(u => `${fd(u.datum, {day: '2-digit', month: '2-digit'})}  ${u.wie}  ${uur(num(u.uren))}  ${u.wat || ''}`.trimEnd()).join('\n') + `\n\nTotaal: ${uur(h)} × ${eur2(t)} = ${eur2(b)} exclusief btw\nBtw ${nf(I('btw', 21))} %: ${eur2(w)}\nTe betalen: ${eur2(b + w)}`, 'Overzicht gekopieerd. Neem het over in je factuur.');
  },
  terug: async w => { const r = D.kosten.filter(k => firma(k) === S.f && k.betaald === w && !k.terug), t = som(r, k => k.bedrag); for (const k of r) if (!await schrijf('kosten/' + k.id, 'update', {terug: true})) return; melding(`${eur2(t)} terugbetaald aan ${w}`, 'Ongedaan maken', () => r.forEach(k => schrijf('kosten/' + k.id, 'update', {terug: false}))); },
  matkost: () => { const r = D.materiaal.filter(m => m.pand === S.pand && m.klaar && !m.kost), t = som(r, m => num(m.prijs) * (num(m.aantal) || 1)), oud = new Set(D.kosten.map(k => k.id)); formulier('kost', null, {firma: KI, betaald: KI, pand: S.pand, cat: 'Materiaal', wat: r.map(m => (num(m.aantal) > 1 ? nf(num(m.aantal), 0, 2) + ' ' : '') + m.wat).join(', ').slice(0, 120), ...(t ? {bedrag: t} : {})}); S.naKost = () => { if (D.kosten.some(k => !oud.has(k.id) && k.pand === r[0].pand)) { S.naKost = null; r.forEach(m => schrijf('materiaal/' + m.id, 'update', {kost: true})); } }; },
  csv: s => {
    const r = D[s].filter(x => x.datum.startsWith(S.m) && (s !== 'kosten' || firma(x) === S.f)).sort((a, b) => a.datum.localeCompare(b.datum));
    const T = {uren: [['Datum', 'Wie', 'Voor', 'Van', 'Tot', 'Uren', 'Wat', 'Pand'], u => [u.datum, u.wie, u.voor, u.van, u.tot, nf(num(u.uren), 0, 2), u.wat, adres(u.pand)]], ritten: [['Datum', 'Wie', 'Vertrek', 'Aankomst', 'Van', 'Naar', 'Km', 'Voor', 'Waarom'], x => [x.datum, x.wie, x.vertrek, x.aankomst, x.van, x.naar, nf(km(x), 0, 1), x.voor, x.reden]], kosten: [['Datum', 'Wat', 'Soort', 'Bedrag incl. btw', 'Btw %', 'Betaald door', 'Terugbetaald', 'Pand'], k => [k.datum, k.wat, k.cat, nf(num(k.bedrag), 2), k.btw, k.betaald, k.betaald !== firma(k) ? (k.terug ? 'ja' : 'nee') : '', adres(k.pand)]]}[s];
    bewaarAls(`${s === 'kosten' ? S.f : 'CC'} ${s === 'ritten' ? 'kilometers' : s} ${S.m}.csv`, csv([T[0], ...r.map(T[1])]), 'text/csv');
  }
};
main.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; const [f, ...a] = b.dataset.do.split(':'); DO[f](a.join(':') || undefined); });
$('#gear').onclick = () => formulier('inst');
main.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'zoek') { S.zoek = t.value; $('#zl').innerHTML = S.v === 'contacten' ? lijstC() : lijstD(); return; }
  const k = t.dataset.c; if (!k) return; const id = S.pand;
  (kladden[id] ||= {})[k] = k === 'notitie' ? t.value : num(t.value);
  const u = $('#uit'), p = pand(id); if (u && p) u.innerHTML = uitHtml(vol(p));
  clearTimeout(spaar[id]); spaar[id] = setTimeout(() => bewaarKlad(id), 700);
});
async function bewaarKlad(id) { const k = kladden[id]; if (!k || !Object.keys(k).length) return; const d = {...k}; if (await schrijf('panden/' + id, 'update', d)) for (const x in d) if (kladden[id]?.[x] === d[x]) delete kladden[id][x]; }
addEventListener('pagehide', () => Object.keys(kladden).forEach(bewaarKlad));
main.addEventListener('change', e => {
  const t = e.target, s = t.dataset;
  if (s.vink) schrijf(s.vink + '/' + s.id, 'update', {[s.veld]: t.checked});
  if (t.id === 'pst') { const v = t.value; t.blur(); if (v === 'verkocht') { formulier('verkoop', S.pand); teken(true); } else schrijf('panden/' + S.pand, 'update', {status: v, ...(v === 'gekocht' && !pand(S.pand).aankoopdatum ? {aankoopdatum: vandaag()} : {})}); }
  if (t.id === 'sorteer') { S.sort = t.value; t.blur(); teken(true); }
  if (s.foto) fotosOp(t.files, s.foto);
  if (s.soort) { const b = basis(s.soort), {soort, reg, eigen, mak} = b; schrijf('panden/' + S.pand, 'update', {soort, reg, eigen, mak, ...(b.marge ? {marge: b.marge} : {})}); }
});
main.addEventListener('submit', async e => {
  e.preventDefault(); const i = $('#snel'), t = i.value.trim(); if (!t) return;
  const m = t.match(/^(\d+(?:[.,]\d+)?)\s*[x×]?\s+(.+)$/i); i.value = ''; her = true;
  if (!await zet('materiaal', uid(), {pand: S.pand, wat: m ? m[2] : t, aantal: m ? num(m[1]) : 1, prijs: 0, nota: '', klaar: false})) i.value = t;
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && mcp && ls('cc-gc') && Date.now() - laatst > 3e5 && !dlg.open) haal(); });

const staatOp = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); desk = e; inst = 'available'; if (klaar) teken(); });
addEventListener('appinstalled', () => { desk = null; inst = 'installed'; melding('De app staat op dit toestel'); if (klaar) teken(); });
function toestel() {
  dlg.dataset.f = 'c';
  dlg.innerHTML = `<form method="dialog"><h2 id="dt">Op je toestel zetten</h2>
${staatOp || inst === 'installed' ? '<p>De app staat al op dit toestel. Je vindt ze tussen je andere apps.</p>' : desk ? '<button type="button" class="btn p" id="ti">Installeer op dit toestel</button>' : ''}
<h3>Samsung</h3><p>Open dit webadres in <b>Internet</b> en tik op het pijltje naar beneden in de adresbalk. Zie je dat niet, tik dan rechtsonder op <b>⋮</b>, op <b>Toevoegen aan</b> en op <b>Startscherm</b>.</p>
<h3>Computer en Android met Chrome</h3><p>Klik rechts in de adresbalk op het installeericoon, of open <b>⋮</b> en kies <b>App installeren</b>.</p>
<h3>iPhone</h3><p>Open dit webadres in <b>Safari</b>, tik op <b>Deel</b> en kies <b>Zet op beginscherm</b>.</p>
<div class="dv"><span></span><button class="btn">Sluiten</button></div></form>`;
  $('#ti')?.addEventListener('click', () => { DO.installeer(); dlg.close(); });
  if (!dlg.open) dlg.showModal();
}
window.toonBeeld = (src, naam) => { dlg.dataset.f = S.f === KI ? 'k' : 'c'; dlg.innerHTML = `<form method="dialog"><h2 id="dt">${esc(naam)}</h2><img class="bon gr2" src="${esc(src)}" alt=""><div class="dv"><span></span><button class="btn">Sluiten</button></div></form>`; if (!dlg.open) dlg.showModal(); };
window.melding = melding;

async function start(h) {
  if (h?.S) Object.assign(S, h.S, {sheet: null, naKost: null});
  if (h?.S?.v && !location.hash) teken(true); else { const t = h?.S?.tab; route(); if (t && S.v === 'pand') { S.tab = t; teken(true); } }
  const u = await Promise.race([window.claude?.use?.('user') ?? null, new Promise(r => setTimeout(r, 8000, null))]).catch(() => null);
  eigenaar = await u?.isOwner?.().catch(() => false) ?? false;
  db = await window.claude?.use?.('db') ?? null;
  if (!db) { fout = 'De gegevens zijn nu niet bereikbaar. Log opnieuw in.'; teken(); return; }
  let straks = 0; const heb = new Set(), t = setTimeout(() => { if (!klaar) { fout = 'De gegevens laden traag. Controleer je verbinding.'; teken(); } }, 10000);
  const er = () => { clearTimeout(t); fout = 'De verbinding met de gegevens is weg. Sluit de app en open ze opnieuw.'; teken(); };
  const ok = k => { heb.add(k); if (heb.size >= COLS.length + 4 && !klaar) { klaar = true; clearTimeout(t); fout = ''; if (h?.sheet) { teken(); formulier(h.sheet.type, h.sheet.id, h.sheet.v); return; } } if (klaar) { S.naKost?.(); straks ||= setTimeout(() => { straks = 0; teken(); }, 30); } }; // wijzigingen die samen binnenkomen: één keer tekenen
  for (const c of [...COLS, 'klok']) db.collection(c).onSnapshot(s => { D[c] = s.docs.map(d => ({...d.data(), id: d.id})); if (c === 'klok') volgRit(); ok(c); }, er);
  db.doc('instellingen/app').onSnapshot(s => { D.inst = s.data() || {}; ok('inst'); }, er);
  db.doc('sync/google').onSnapshot(s => { D.goog = s.data() || null; ok('goog'); }, er);
  db.doc('sync/kopie').onSnapshot(s => { D.kopie = s.data() || null; ok('kopie'); }, er);
  window.claude.use('assets').then(a => { assets = a; if (klaar) teken(); }).catch(() => {});
  window.claude.use('downloads').then(a => { dl = a; if (klaar) teken(); }).catch(() => {});
  setTimeout(meldVerver, ls('cc-meldwil') ? 1500 : 8000);
  window.claude.use('mcp').then(a => { mcp = a; if (a) { ls('cc-gc', '1'); haal(); setTimeout(() => maakKopie(), 25000); } }).catch(() => {});
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({S: {...S, naKost: null, sheet: null}, sheet: S.sheet && $('form', dlg) ? {...S.sheet, v: lees()} : null}));
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
