/* Laadt eerst. Geeft de app dezelfde aanspreekpunten als vroeger in Claude (db, assets, downloads, mcp), nu met Firebase erachter: zie web.js */
/* een punt achter het adres of de vertaalde versie van Google is een ander adres, en daar mag je niet inloggen */
if (location.hostname.includes('ccpropertygroup') && location.hostname !== 'ccpropertygroup.github.io') location.replace('https://ccpropertygroup.github.io/' + location.hash);
window.wacht_op = {};
window.claude = {use: n => (window.wacht_op[n] ||= Promise.withResolvers ? Promise.withResolvers() : (() => { const o = {}; o.promise = new Promise((a, b) => { o.resolve = a; o.reject = b; }); return o; })()).promise};
window.geef = (n, v) => { window.claude.use(n); window.wacht_op[n].resolve(v); };
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker, kijk = () => { if (navigator.onLine && !document.hidden) sw.controller?.postMessage('kijk'); }; let laatst = 0;
  sw.register('sw.js', {updateViaCache: 'none'}).catch(() => {});
  sw.addEventListener('message', e => { if (e.data === 'nieuw') window.melding?.('Er is een nieuwe versie van de app', 'Vernieuw', () => location.reload()); });
  addEventListener('load', () => setTimeout(() => { laatst = Date.now(); kijk(); }, 3000));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - laatst > 6e5) { laatst = Date.now(); kijk(); } });
}
