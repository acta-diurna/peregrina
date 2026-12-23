// Peregrina の Service Worker：画面のファイルだけを扱う（データ＝GAS への通信は触らない）
// つながるときは新しいものを取り、つながらないときは前回のものを出す
const CACHE = 'peregrina-20261223-2302';
const EXT = 'peregrina-ext';   // 外の文字・アイコン（版が変わっても消さない）
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'reijo.js', 'koyomi.js', 'qr.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== EXT).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // 文字とアイコン（Google Fonts・jsdelivr）は、一度読んだものを圏外でも出す（ためてあればそれを使う）
  if (/^(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net)$/.test(u.hostname)) {
    e.respondWith(caches.open(EXT).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }))));
    return;
  }
  if (u.origin !== location.origin) return;
  // 説明書（大きいので最初には取らない）：開いたときに取り、圏外では前に開いたものを出す
  if (u.pathname.endsWith('/manual.html')) {
    e.respondWith(caches.open(EXT).then(c => fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put('manual.html', r.clone()); return r; }).catch(() => c.match('manual.html').then(r => r || Response.error()))));
    return;
  }
  // 電波が弱いとき（つながっているのに返事が来ない）は、4秒待って前回のものを出す。新しいものは届きしだい次のためにしまう
  const net = fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return r;
  });
  const old = () => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'));
  e.respondWith(new Promise(ok => {
    let done = false; const go = r => { if (!done && r) { done = true; ok(r); } };
    const t = setTimeout(() => old().then(r => { if (r) go(r); }), 4000);
    net.then(r => { clearTimeout(t); go(r); }).catch(() => { clearTimeout(t); old().then(r => go(r || Response.error())); });
  }));
});
