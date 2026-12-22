/* Kern: getallen, datums, gegevens, opslaan, formulieren, tekenen.
   Gedeelde databank (db, Firestore), één document per item:
   uren, ritten, kosten, vast, inkomsten, facturen/<jjjj-mm>, taken, agenda (nog niet in Google),
   panden, materiaal, fotos, contacten, documenten, plaatsen (namen bij gps-punten), klok/<naam> en klok/rit-<naam> (lopende klok en rit), sync/google, sync/kopie, instellingen/app.
   Twee firma's: CC (brons) en Kempenstede (zilver). Het veld firma zegt bij wie iets hoort; panden zijn altijd van Kempenstede. */
const $ = (s, r = document) => r.querySelector(s);
const main = $('#main'), dlg = $('#dlg'), toast = $('#toast');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const P = ['Kaelan', 'Seppe'], KI = 'Kempenstede', BET = ['CC', KI, ...P], FI3 = ['CC', KI, 'Allebei'];
const CAT = ['Materiaal', 'Gereedschap', 'Vervoer', 'Verzekering', 'Boekhouder en notaris', 'Software', 'Kantoor', 'Bank', 'Andere'];
const VOOR = ['DDA', KI, 'CC intern', 'Andere'];
const COLS = ['uren', 'ritten', 'kosten', 'vast', 'inkomsten', 'facturen', 'taken', 'agenda', 'panden', 'materiaal', 'fotos', 'contacten', 'documenten', 'plaatsen'];

/* ---- getallen en datums ---- */
const num = v => {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  let t = String(v ?? '').replace(/[^\d,.\-]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return parseFloat(t) || 0;
};
const NF = {}, DF = {}; // een Intl-object maken is traag, dus elk soort maar één keer
const nf = (n, d = 0, m = d) => (NF[d + '-' + m] ||= new Intl.NumberFormat('nl-BE', {minimumFractionDigits: d, maximumFractionDigits: m})).format(n);
const eur = n => { n = Math.round(n); return (n < 0 ? '−' : '') + '€ ' + nf(Math.abs(n)); };
const eur2 = n => (n < 0 ? '−' : '') + '€ ' + nf(Math.abs(n), 2);
const uur = n => nf(n, 0, 2) + ' u';
const p2 = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const vandaag = () => iso(new Date());
const dag = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d || 1); };
const fd = (s, o) => (DF[JSON.stringify(o)] ||= new Intl.DateTimeFormat('nl-BE', o)).format(typeof s === 'string' ? dag(s) : s);
const lang = s => fd(s, {weekday: 'long', day: 'numeric', month: 'long'});
const kort = s => fd(s, {day: 'numeric', month: 'short'});
const kortj = s => fd(s, {day: 'numeric', month: 'short', year: 'numeric'});
const mndNaam = m => fd(m + '-01', {month: 'long', year: 'numeric'});
const mndPlus = (m, n) => { const d = dag(m + '-01'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
const mndVerschil = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7);
const dPlus = (s, n) => { const d = dag(s); d.setDate(d.getDate() + n); return iso(d); };
const maandag = s => { const d = dag(s); return dPlus(s, -((d.getDay() + 6) % 7)); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const som = (a, f) => a.reduce((t, x) => t + num(f(x)), 0);
const mv = (n, e, m) => n + ' ' + (n === 1 ? e : m);

/* ---- toestand ---- */
const S = {h: 'home', v: 'home', nav: 'home', f: 'CC', m: vandaag().slice(0, 7), j: vandaag().slice(0, 4), w: maandag(vandaag()), pand: null, tab: 'calc', sort: 'status', zoek: '', sheet: null};
const D = {inst: {}, goog: null, kopie: null, klok: []}; COLS.forEach(c => D[c] = []);
let db = null, assets = null, dl = null, mcp = null, eigenaar = false, klaar = false, fout = '', wacht = false, her = false, syncT = '', bezig = false;
const kladden = {}, rij = {}, spaar = {};
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const ik = () => ls('cc-ik') || (eigenaar ? 'Kaelan' : 'Seppe');
const I = (k, d) => D.inst[k] === undefined || D.inst[k] === '' ? d : num(D.inst[k]);
const vind = (c, id) => D[c].find(x => x.id === id);
const pand = id => vind('panden', id);
const adres = id => pand(id)?.adres || '';
const firma = k => k.firma || (k.pand ? KI : 'CC');

/* ---- opslaan ---- */
function melding(t, knop, doe) {
  toast.innerHTML = '<span></span>' + (knop ? '<button type="button"></button>' : '');
  toast.firstChild.textContent = t;
  if (knop) { toast.lastChild.textContent = knop; toast.lastChild.onclick = () => { toast.hidden = true; doe(); }; }
  toast.hidden = false; try { toast.hidePopover(); } catch {} try { toast.showPopover(); } catch {} clearTimeout(melding.t); melding.t = setTimeout(() => toast.hidden = true, knop ? 7000 : 3500);
}
function schrijf(pad, soort, data) {
  if (!db) { melding('Niet opgeslagen: de gegevens zijn nu niet bereikbaar.'); return Promise.resolve(false); }
  const job = (rij[pad] || Promise.resolve()).then(() => soort === 'delete' ? db.doc(pad).delete() : db.doc(pad)[soort](data)).then(() => true, e => {
    melding(e?.code === 'permission-denied' ? 'Niet opgeslagen: log opnieuw in met de CC-mail.' : e?.code === 'resource-exhausted' ? 'Niet opgeslagen: de gratis opslag is vol voor vandaag.' : 'Niet opgeslagen. Probeer het opnieuw.');
    return false;
  });
  return rij[pad] = job;
}
const zet = (col, id, o) => { const {id: _, ...d} = o; for (const k in d) if (d[k] === undefined) delete d[k]; return schrijf(col + '/' + id, 'set', d); };
async function wis(col, o, naam) { if (await schrijf(col + '/' + o.id, 'delete')) melding(naam + ' verwijderd', 'Ongedaan maken', () => zet(col, o.id, o)); }

/* ---- stukjes html ---- */
const pijl = r => `<svg class="i" viewBox="0 0 24 24"><path d="${r ? 'm10 6 6 6-6 6' : 'm14 6-6 6 6 6'}"/></svg>`;
const av = w => `<span class="av ${w === 'Seppe' ? 's' : w === 'Kaelan' ? '' : w === 'Beiden' ? 'b' : 'x'}">${w === 'Beiden' ? '' : w === 'CC' ? 'CC' : w === KI ? 'KI' : esc((w || '?')[0].toUpperCase())}</span>`;
const leeg = (t, u, k, doe) => `<div class="leeg"><b>${t}</b>${u}${k ? `<button class="btn p" data-do="${doe}">${k}</button>` : ''}</div>`;
const stap = (f, l, t) => `<div class="mnd"><button class="ico" data-do="${f}:-1" aria-label="Vorige">${pijl()}</button><b>${l}</b><button class="ico" data-do="${f}:1" aria-label="Volgende">${pijl(1)}</button></div>`;
const mnd = () => stap('mnd', mndNaam(S.m));
const jaarK = () => stap('jr', S.j);
const fab = (doe, t) => `<button class="btn p fab" data-do="${doe}">+ ${t}</button>`;
const tabs = l => `<div class="tabs">${l.map(([h, t]) => `<a href="#${h}" ${S.h === h ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</div>`;
const fig = l => `<div class="fig">${l.filter(Boolean).map(([w, t, k]) => `<div><strong class="${k || ''}">${w}</strong><span>${t}</span></div>`).join('')}</div>`;
const perDag = (rows, f) => { let d = '', h = ''; for (const r of rows) { if (r.datum !== d) { h += (d ? '</ul>' : '') + `<p class="day">${lang(r.datum)}</p><ul class="list">`; d = r.datum; } h += f(r); } return h + (d ? '</ul>' : ''); };
const nieuwst = a => [...a].sort((x, y) => (y.datum + y.id).localeCompare(x.datum + x.id));
const rijH = (doe, l, b, s, n, k = '') => `<li><button class="row" data-do="${esc(doe)}">${l}<span><b>${esc(b)}</b>${s ? `<small>${esc(s)}</small>` : ''}</span><span class="n ${k}">${n}</span></button></li>`;
const pt = a => a.filter(Boolean).join(' · ');
const taakRij = (t, metPand) => `<li class="vink ${t.klaar ? 'k' : ''}"><input type="checkbox" id="t-${esc(t.id)}" data-vink="taken" data-id="${esc(t.id)}" data-veld="klaar" ${t.klaar ? 'checked' : ''} aria-label="Klaar"><button class="row" style="grid-template-columns:1fr auto" data-do="taak:${esc(t.id)}"><span><b>${esc(t.wat)}</b><small>${esc(pt([metPand ? adres(t.pand) : '', t.wie, t.tegen ? 'tegen ' + kort(t.tegen) : '']))}</small></span>${t.tegen && !t.klaar && t.tegen < vandaag() ? '<span class="red sm">te laat</span>' : ''}</button></li>`;
const opTijd = (a, b) => (a.klaar ? 1 : 0) - (b.klaar ? 1 : 0) || (a.tegen || '9').localeCompare(b.tegen || '9');

/* ---- tekenen ---- */
const V = {}, ROUTE = {home: ['home', 'home'], week: ['week', 'home'], uren: ['uren', 'uren'], kilometers: ['ritten', 'uren'], kosten: ['kosten', 'geld'], vast: ['vast', 'geld'], facturen: ['facturen', 'geld'], jaar: ['jaar', 'geld'], vooruit: ['vooruit', 'geld'], agenda: ['agenda', 'agenda'], contacten: ['contacten', ''], documenten: ['documenten', ''],
  kempenstede: ['ki', 'ki'], 'kempenstede-panden': ['panden', 'ki'], 'kempenstede-kosten': ['kosten', 'ki'], 'kempenstede-vast': ['vast', 'ki'], 'kempenstede-jaar': ['jaar', 'ki']};
const LAAD = main.innerHTML;
function teken(dwing) {
  const f = document.activeElement, typt = main.contains(f) && f.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea,select');
  if (!dwing && typt && !her) { wacht = true; return; }
  const foc = typt && her ? f.id : ''; wacht = her = false;
  document.querySelectorAll('#nav a').forEach(a => a.dataset.v === S.nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.body.dataset.f = S.f === KI ? 'k' : 'c';
  const y = scrollY, tx = $('.tabs')?.scrollLeft || 0;
  main.innerHTML = (fout && S.v !== 'home' ? `<div class="note">${esc(fout)}</div>` : '') + (klaar || fout ? V[S.v]() : LAAD) + (fout && S.v === 'home' ? `<div class="note" style="margin-top:20px">${esc(fout)}</div>` : '');
  if ($('.tabs')) $('.tabs').scrollLeft = tx;
  if (dwing !== 'boven') scrollTo(0, y); else scrollTo(0, 0);
  if (foc) document.getElementById(foc)?.focus();
}
addEventListener('focusout', () => setTimeout(() => wacht && teken(), 60));
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home';
  S.zoek = '';
  if (h.startsWith('pand-')) { const id = h.slice(5); if (S.pand !== id) S.tab = 'calc'; Object.assign(S, {h: 'kempenstede-panden', v: 'pand', nav: 'ki', pand: id}); }
  else { const r = ROUTE[h] || ROUTE.home; Object.assign(S, {h: ROUTE[h] ? h : 'home', v: r[0], nav: r[1]}); }
  S.f = S.nav === 'ki' ? KI : 'CC';
  teken('boven');
  const t = $('.tabs [aria-current]'); if (t) t.parentNode.scrollLeft = t.offsetLeft - 60;
}
addEventListener('hashchange', route);

/* ---- formulieren ---- */
function veld(f, v) {
  const [k, l, t, o] = f, id = 'f-' + k, w = v[k] ?? '';
  if (t === 'seg') return `<fieldset class="f"><legend>${l}</legend><div class="seg">${o.map((x, i) => `<label><input type="radio" id="${id}-${i}" name="${k}" value="${esc(x)}" ${x === w ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div></fieldset>`;
  if (t === 'sel') return `<div class="f"><label for="${id}">${l}</label><select id="${id}" name="${k}">${o.map(x => { const [a, b] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(a)}" ${String(a) === String(w) ? 'selected' : ''}>${esc(b)}</option>`; }).join('')}</select></div>`;
  if (t === 'foto' || t === 'best') { const im = w && t === 'foto' ? `<img class="bon" data-b="${esc(w)}" alt="${esc(l)}">` : ''; return assets ? `<div class="f"><label for="${id}">${l}</label>${im}<input type="file" id="${id}" name="${k}" ${t === 'foto' ? 'accept="image/*"' : 'accept="application/pdf,image/*"'}></div>` : im ? `<div class="f"><label>${l}</label>${im}</div>` : ''; }
  if (t === 'beeld') return w ? `<img class="bon gr2" data-b="${esc(w)}" alt="${esc(l)}">` : '';
  if (t === 'tekst') return `<div class="f"><label for="${id}">${l}</label><textarea id="${id}" name="${k}" rows="3" ${o || ''}>${esc(w)}</textarea></div>`;
  if (t === 'num') return `<div class="f"><label for="${id}">${l}</label><input id="${id}" name="${k}" inputmode="decimal" autocomplete="off" value="${esc(w === '' ? '' : typeof w === 'number' ? nf(w, w % 1 ? 2 : 0) : w)}" ${o || ''}></div>`;
  if (t === 'lijst') return `<div class="f"><label for="${id}">${l}</label><input id="${id}" name="${k}" list="${id}-l" autocomplete="off" value="${esc(w)}"><datalist id="${id}-l">${[...new Set(o)].filter(Boolean).slice(0, 40).map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>`;
  return `<div class="f"><label for="${id}">${l}</label><input id="${id}" name="${k}" type="${t || 'text'}" autocomplete="off" value="${esc(w)}" ${o || ''}></div>`;
}
const lees = () => { const o = {}; for (const e of $('form', dlg).elements) if (e.name && e.type !== 'file') { if (e.type === 'radio') { if (e.checked) o[e.name] = e.value; } else o[e.name] = e.value.trim(); } return o; };
const toon = (f, k, aan) => { const e = f.elements[k]; const x = e?.closest ? e.closest('.f') : e?.[0]?.closest('.f'); if (x) x.hidden = !aan; };
const FORM = {};
function formulier(type, id, v) {
  const F = FORM[type](id, v); if (!F) return;
  S.sheet = {type, id}; const w = {...F.v, ...(v || {})};
  dlg.dataset.f = F.f || (S.f === KI ? 'k' : 'c');
  dlg.innerHTML = `<form method="dialog" novalidate><h2 id="dt">${esc(F.titel)}</h2>${F.uitleg ? `<p class="mut sm">${esc(F.uitleg)}</p>` : ''}${F.velden.filter(Boolean).map(f => Array.isArray(f[0]) ? `<div class="tw">${f.map(x => veld(x, w)).join('')}</div>` : veld(f, w)).join('')}${F.extra ? `<div class="acts">${F.extra.map((x, i) => `<button type="button" class="btn" data-x="${i}">${esc(x[0])}</button>`).join('')}</div>` : ''}<p class="red sm" id="fe" role="alert" hidden></p><div class="dv">${F.wis ? '<button type="button" class="btn r" id="fw">Verwijder</button>' : '<button type="button" class="btn" id="fx">Annuleer</button>'}<button class="btn p" id="fo">${F.knop || 'Bewaar'}</button></div></form>`;
  const form = $('form', dlg), wrong = t => { if (!form.isConnected) return melding(t); const e = $('#fe'); e.textContent = t; e.hidden = false; };
  $('#fx')?.addEventListener('click', () => dlg.close());
  $('#fw')?.addEventListener('click', () => { dlg.close(); F.wis(); });
  dlg.querySelectorAll('[data-x]').forEach(b => b.onclick = () => F.extra[b.dataset.x][1]());
  F.bij?.(form); form.addEventListener('input', e => F.bij?.(form, e));
  form.addEventListener('submit', async e => {
    e.preventDefault(); const o = lees(), t = F.check?.(o, form); if (t) return wrong(t);
    const b = $('#fo'); b.disabled = true; b.textContent = 'Bezig…';
    const terug = () => { b.disabled = false; b.textContent = F.knop || 'Bewaar'; };
    try { if (await F.bewaar(o, form) === false) return terug(); if (form.isConnected) dlg.close(); } catch (x) { terug(); wrong(x?.message || 'Dat lukte niet. Probeer het opnieuw.'); }
  });
  if (!dlg.open) dlg.showModal();
}
dlg.addEventListener('close', () => { S.sheet = null; dlg.innerHTML = ''; setTimeout(() => S.naKost = null, 4000); });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
const pandKeuze = () => [['', 'Geen pand'], ...D.panden.map(p => [p.id, p.adres])];

/* ---- foto's en bestanden ---- */
async function verklein(f) {
  const b = await createImageBitmap(f).catch(() => null); if (!b) throw new Error('Deze foto kan ik niet lezen. Kies een JPG of PNG.');
  const s = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * s); c.height = Math.round(b.height * s); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', .82));
}
async function laadOp(f) {
  try { const pdf = f.type === 'application/pdf'; return (await assets.upload(pdf ? f : await verklein(f), {type: pdf ? 'application/pdf' : 'image/jpeg'})).id; }
  catch (x) { throw new Error('Het bestand is niet bewaard: ' + (x?.message || 'probeer opnieuw')); }
}
const kopie = async (t, m) => { try { await navigator.clipboard.writeText(t); melding(m || 'Gekopieerd'); } catch { melding('Kopiëren lukt hier niet.'); } };
const csv = r => '\ufeff' + r.map(x => x.map(c => '"' + String(c ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"').join(';')).join('\r\n');
const bewaarAls = async (naam, tekst, type) => { try { await dl.save({filename: naam, data: new Blob([tekst], {type})}); } catch {} };
