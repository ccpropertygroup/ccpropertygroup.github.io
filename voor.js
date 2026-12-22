/* Laadt eerst. Geeft de app dezelfde aanspreekpunten als vroeger in Claude (db, assets, downloads, mcp), nu met Firebase erachter: zie web.js */
window.wacht_op = {};
window.claude = {use: n => (window.wacht_op[n] ||= Promise.withResolvers ? Promise.withResolvers() : (() => { const o = {}; o.promise = new Promise((a, b) => { o.resolve = a; o.reject = b; }); return o; })()).promise};
window.geef = (n, v) => { window.claude.use(n); window.wacht_op[n].resolve(v); };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).catch(() => {});
