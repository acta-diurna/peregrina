// Peregrina の画面（GitHub Pages で配信。データは GAS の doPost へ）
'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const API = window.PG_API || '';
const BUILD = window.PG_BUILD || '';
const LS = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } },
  del: k => { try { localStorage.removeItem(k); } catch (e) { } },
};
let TOK = LS.get('pg.t'), D = null, ME = '';
let toastT;
const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), t.length > 22 ? 3400 : 1800); };
function ask(msg, ok, fn) { $('askMsg').textContent = msg; $('askOk').textContent = ok; $('askBg').classList.add('on'); $('askOk').focus(); $('askOk').onclick = () => { $('askBg').classList.remove('on'); fn(); }; }
$('askNo').onclick = () => $('askBg').classList.remove('on');
$('askBg').addEventListener('click', e => { if (e.target === $('askBg')) $('askBg').classList.remove('on'); });

/* ---- サーバーとのやりとり ---- */
const ERR = { KEY_NG: '合言葉が違います', WAIT: '間違いが続いたので、10分ほど待ってからもう一度入れてください', INVITE_NG: 'このリンクは期限が切れているか、もう使われています', SHORT: '新しい合言葉は8文字以上にしてください' };
async function post(fn, args) {
  if (!API) throw new Error('つなぐ先が設定されていません');
  let r;
  try { r = await fetch(API, { method: 'POST', body: JSON.stringify({ fn, args, t: TOK || '' }) }); }
  catch (e) { throw new Error('OFFLINE'); }
  if (!r.ok) throw new Error('OFFLINE');
  const j = await r.json();
  if (j.error === 'AUTH') { loggedOut('この端末はログアウトされています。合言葉を入れてください。'); throw new Error('AUTH'); }
  if (j.error) throw new Error(j.error);
  if (j.result && j.result.error) throw new Error(j.result.error);
  return j.result;
}
const call = (fn, ...args) => post(fn, args);
const msgOf = e => ERR[e.message] || (e.message === 'OFFLINE' ? 'つながりませんでした。電波のよい所でもう一度試してください' : e.message);
function loggedOut(msg) { TOK = null; LS.del('pg.t'); showKey(msg); }

function devName() {
  const u = navigator.userAgent;
  const ipad = /iPad/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const d = ipad ? 'iPad' : /iPhone/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows の PC' : /Mac/.test(u) ? 'Mac' : '端末';
  const st = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const b = /Edg\//.test(u) ? 'Edge' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox/.test(u) ? 'Firefox' : /Safari/.test(u) ? 'Safari' : '';
  return d + (st ? '（ホーム画面）' : b ? '（' + b + '）' : '');
}
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---- 見た目 ---- */
const SK = [['b', 'B 夜の社', '#141A2E', '#D9B45A'], ['a', 'A 和紙と墨', '#F5EFE3', '#B5322A'], ['c', 'C すっきり白', '#FFFFFF', '#D33A2C'], ['d', 'D モダン', '#F2F2F0', '#E8432F'], ['dg', 'D 黒金', '#0B0B0B', '#C9A452'], ['e', 'E 雑誌風', '#0E0E0E', '#EDEDED'], ['eg', 'E 黒金', '#080808', '#D8B866']];
let skin = LS.get('pg.skin') || 'b';
function applySkin(k) {
  if (!SK.some(s => s[0] === k)) k = 'b';
  skin = k; document.documentElement.dataset.skin = k; LS.set('pg.skin', k);
  const c = SK.find(s => s[0] === k)[2]; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = c;
  renderSkins();
}
const skinsHtml = () => SK.map(k => `<button type="button" class="sk${k[0] === skin ? ' on' : ''}" data-skin="${k[0]}"><div class="sw" style="background:${k[2]}"><i></i><i></i><b style="background:${k[3]}"></b></div><div class="nmz">${k[1]}${k[0] === 'b' ? '（最初）' : ''}</div></button>`).join('');
function renderSkins() { $('skins').innerHTML = skinsHtml(); const w = $('wlSk'); if (w) w.innerHTML = skinsHtml(); }
document.addEventListener('click', e => {
  const s = e.target.closest('[data-skin]'); if (!s || !s.classList.contains('sk')) return;
  applySkin(s.dataset.skin);
  if (TOK) call('savePrefs', { skin: s.dataset.skin }).then(r => { if (D) { D.prefs = r.prefs; cache(); } }).catch(() => { });
});

/* ---- 日付 ---- */
const KN = '〇一二三四五六七八九';
const kn = n => n < 10 ? KN[n] : n === 10 ? '十' : n < 20 ? '十' + KN[n % 10] : KN[Math.floor(n / 10)] + '十' + (n % 10 ? KN[n % 10] : '');
const today = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
const rw = y => y - 2018;
const wdate = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); const r = rw(y); return '令和' + (r === 1 ? '元' : r) + '年' + m + '月' + d + '日'; };
const sdate = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return y + '.' + m + '.' + d; };

/* ---- 画面の切り替え ---- */
const scr = ['home', 'map', 'add', 'book', 'stat'];
function go(n) {
  scr.forEach(k => $('s-' + k).classList.toggle('on', k === n));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.go === n));
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
const cache = () => { if (D) LS.set('pg.data', JSON.stringify(D)); };

function renderAll() { renderHome(); renderShelf(); }
function renderHome() {
  const Y = new Date().getFullYear(), vs = (D && D.visits || []).filter(v => String(v.d).startsWith(Y));
  const gs = (D && D.visits || []).reduce((a, v) => a + (v.g || []).length, 0);
  const yg = vs.reduce((a, v) => a + (v.g || []).length, 0);
  $('hYearLb').textContent = Y + '年の参拝';
  $('hYear').textContent = vs.length;
  $('hFigs').innerHTML = [[yg, '今年の御朱印'], [0, '今年の都道府県'], [gs, '御朱印 累計']].map(f => `<div class="fig3"><b>${f[0]}</b><span>${f[1]}</span></div>`).join('');
  const books = D ? D.books.length : 0;
  $('homeBody').innerHTML = `<div class="empty-home"><b>ようこそ、Peregrina へ</b>まだ御朱印の記録はありません。${books ? '御朱印帳は ' + books + ' 冊あります。' : '下の御朱印帳のタブから、御朱印帳を作れます。'}<br>御朱印の記録・地図・統計は、これから順に使えるようにします。</div>`;
}
const later = (id, icon, title, text) => { $(id).innerHTML = `<span class="ti ti-${icon}"></span><b>${title}</b>${text}`; };
later('laterMap', 'map-2', '地図', '行った寺社・行きたい寺社の地図は、記録の画面のあとに作ります。');
later('laterAdd', 'plus', '記録する', '御朱印の記録（写真・寺社の検索・天気）は、次に作ります。');
later('laterStat', 'chart-bar', '統計', '記録が入るようになってから作ります。');

/* ---- 御朱印帳 ---- */
const COLS = ['#28305A', '#7A2A2A', '#3E4A3A', '#1A1A1A', '#B08A3E', '#6B4E7A', '#C9C2B2'];
function renderShelf() {
  const B = D ? D.books : [];
  $('bkCount').textContent = B.length + '冊';
  $('shelf').innerHTML = B.map(b => `<div><button class="cov" data-bk="${esc(b.id)}" style="background:${esc(b.col)}" aria-label="${esc(b.n)}を編集"><span class="ttl">${esc(b.n)}</span></button><div class="cap">${b.st === '満帳' ? '満帳・' : ''}0/${b.pages}</div></div>`).join('')
    + `<div><button class="cov" id="bkAdd" style="background:transparent;border:1px dashed var(--line);color:var(--mute);font-size:13px;display:grid;place-items:center;align-content:center;gap:6px" aria-label="御朱印帳を追加"><span class="ti ti-plus" style="font-size:22px"></span>追加</button></div>`;
  $('bkAdd').onclick = () => openBookForm(null);
}
$('shelf').addEventListener('click', e => { const b = e.target.closest('[data-bk]'); if (b) openBookForm(b.dataset.bk); });
let bf = { id: null, col: COLS[0] };
function bookSug() { const y = new Date().getFullYear(), k = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'], n = D ? D.books.length : 0; return [y + '年度', y + '年', '令和' + kn(rw(y)) + '年', (k[n] || n + 1) + '冊目']; }
function openBookForm(id) {
  const b = id && D ? D.books.find(x => x.id === id) : null;
  bf = { id: b ? b.id : null, col: b ? b.col : COLS[(D ? D.books.length : 0) % COLS.length] };
  $('bfHead').textContent = b ? '御朱印帳を編集' : '御朱印帳を追加';
  $('bfName').value = b ? b.n : ''; $('bfFrom').value = b ? b.from : ''; $('bfDate').value = b ? b.d : today();
  $('bfPages').value = b ? b.pages : 24; $('bfSt').value = b ? b.st : '使用中'; $('bfErr').textContent = '';
  $('bfSug').innerHTML = bookSug().map(s => `<button type="button" class="chip" data-sug="${esc(s)}">${esc(s)}</button>`).join('');
  renderCols();
  $('ovBook').classList.add('on'); $('ovBook').scrollTop = 0;
}
const colChip = (c, on, attr) => `<button type="button" class="chip" ${attr}="${c}" aria-label="表紙の色 ${c}" aria-pressed="${on}" style="width:40px;height:40px;padding:0;background:${c};border:${on ? '2px solid var(--acc)' : '.5px solid var(--line)'};outline:${on ? '2px solid var(--bg)' : 'none'};outline-offset:-4px"></button>`;
function renderCols() { $('bfCol').innerHTML = COLS.map(c => colChip(c, c === bf.col, 'data-col')).join(''); }
$('bfSug').addEventListener('click', e => { const c = e.target.closest('[data-sug]'); if (c) { $('bfName').value = c.dataset.sug; $('bfErr').textContent = ''; } });
$('bfCol').addEventListener('click', e => { const c = e.target.closest('[data-col]'); if (c) { bf.col = c.dataset.col; renderCols(); } });
$('bfBack').onclick = () => $('ovBook').classList.remove('on');
$('bookForm').addEventListener('submit', async e => {
  e.preventDefault();
  const n = $('bfName').value.trim(), pages = Math.round(+$('bfPages').value);
  if (!n) { $('bfErr').textContent = '名前を入れてください'; $('bfName').focus(); return; }
  if (!(pages >= 1 && pages <= 200)) { $('bfErr').textContent = 'ページ数は1〜200にしてください'; $('bfPages').focus(); return; }
  const btn = $('bfSave'); btn.disabled = true; btn.textContent = '保存しています…';
  try {
    const r = await call('saveBook', { id: bf.id, n, from: $('bfFrom').value.trim(), d: $('bfDate').value, pages, col: bf.col, st: $('bfSt').value });
    D = r.data; cache(); renderAll();
    $('ovBook').classList.remove('on'); toast(bf.id ? '保存しました' : '御朱印帳を追加しました');
  } catch (err) { if (err.message !== 'AUTH') $('bfErr').textContent = msgOf(err); }
  finally { btn.disabled = false; btn.textContent = '保存する'; }
});

/* ---- 合言葉の画面 ---- */
function showKey(msg) {
  $('keyErr').textContent = msg || '';
  $('keyIos').hidden = !isIOS || !!(matchMedia('(display-mode: standalone)').matches || navigator.standalone);
  ['ovSet', 'ovBook', 'ovWel'].forEach(id => $(id).classList.remove('on'));
  $('ovKey').classList.add('on'); window.scrollTo(0, 0);
  setTimeout(() => { try { $('keyIn').focus(); } catch (e) { } }, 60);
}
$('keyForm').addEventListener('submit', async e => {
  e.preventDefault();
  const k = $('keyIn').value.trim();
  if (!k) { $('keyErr').textContent = '合言葉を入れてください'; $('keyIn').focus(); return; }
  const b = $('keyGo'); b.disabled = true; b.textContent = '確かめています…';
  try {
    const r = await call('login', k, devName());
    if (r.error) throw new Error(r.error);
    TOK = r.t; LS.set('pg.t', TOK); $('keyIn').value = '';
    $('ovKey').classList.remove('on');
    await boot();
  } catch (err) { $('keyErr').textContent = msgOf(err); }
  finally { b.disabled = false; b.textContent = 'はじめる'; }
});

/* ---- はじめての案内（見た目 → 最初の御朱印帳） ---- */
let WL = {};
function openWel(step) {
  const y = new Date().getFullYear();
  WL = { step: step || 1, col: COLS[0], name: y + '年度', pages: 24 };
  renderWel(); $('ovWel').classList.add('on'); $('ovWel').scrollTop = 0; window.scrollTo(0, 0);
}
function renderWel() {
  const dots = `<div class="wdots" aria-hidden="true">${[1, 2].map(k => `<i class="${k === WL.step ? 'on' : ''}"></i>`).join('')}</div>`;
  const y = new Date().getFullYear();
  if (WL.step === 1) {
    $('welBody').innerHTML = `${dots}<h2 style="margin-top:8px">ようこそ</h2><p style="font-size:14px;margin:0 0 12px">はじめに、見た目を選びましょう。あとから設定でいつでも変えられます。</p><div class="skins" id="wlSk"></div>
    <button type="button" class="btn pri" id="wlNext" style="width:100%;margin-top:16px">次へ</button><button type="button" class="lnk" id="wlSkip" style="width:100%">飛ばす</button>`;
    renderSkins();
    $('wlNext').onclick = $('wlSkip').onclick = () => { WL.step = 2; renderWel(); };
    return;
  }
  $('welBody').innerHTML = `${dots}<h2 style="margin-top:8px">最初の御朱印帳</h2><p style="font-size:14px;margin:0">記録した御朱印を入れる帳を1冊作ります。手元の御朱印帳に合わせても、「${y}年度」のように年ごとにまとめても構いません。</p>
  <form class="fm" id="wlBook" novalidate><label for="wlN">名前</label><input id="wlN" value="${esc(WL.name)}" maxlength="20"><div class="chips" id="wlSug" style="margin-top:8px">${bookSug().map(s => `<button type="button" class="chip" data-ws="${esc(s)}">${esc(s)}</button>`).join('')}</div>
  <label for="wlP">ページ数</label><input id="wlP" type="number" min="1" max="200" inputmode="numeric" value="${WL.pages}">
  <label>表紙の色</label><div class="chips" id="wlCol">${COLS.map(c => colChip(c, c === WL.col, 'data-wc')).join('')}</div>
  <div class="wprev" id="wlPrev"></div>
  <div class="err" id="wlErr" role="alert"></div>
  <button class="btn pri" id="wlGo" style="width:100%;margin-top:8px">作ってはじめる</button><button type="button" class="lnk" id="wlSkip" style="width:100%">あとで作る</button></form>`;
  const prev = () => { $('wlPrev').innerHTML = `<div class="cov" style="background:${WL.col}"><span class="ttl">${esc($('wlN').value || ' ')}</span></div>`; }; prev();
  $('wlN').oninput = () => { WL.name = $('wlN').value; prev(); };
  $('wlP').oninput = () => { WL.pages = $('wlP').value; };
  $('wlSug').onclick = e => { const b = e.target.closest('[data-ws]'); if (b) { $('wlN').value = WL.name = b.dataset.ws; prev(); } };
  $('wlCol').onclick = e => { const b = e.target.closest('[data-wc]'); if (b) { WL.col = b.dataset.wc; renderWel(); } };
  $('wlSkip').onclick = () => endWel('');
  $('wlBook').onsubmit = async e => {
    e.preventDefault();
    const n = $('wlN').value.trim(), p = Math.round(+$('wlP').value);
    if (!n) { $('wlErr').textContent = '名前を入れてください'; $('wlN').focus(); return; }
    if (!(p >= 1 && p <= 200)) { $('wlErr').textContent = 'ページ数は1〜200にしてください'; $('wlP').focus(); return; }
    const b = $('wlGo'); b.disabled = true; b.textContent = '作っています…';
    try {
      const r = await call('saveBook', { n, pages: p, col: WL.col, d: today(), st: '使用中' });
      D = r.data; cache();
      await endWel('御朱印帳「' + n + '」を作りました。', r.book.id);
    } catch (err) { if (err.message !== 'AUTH') $('wlErr').textContent = msgOf(err); b.disabled = false; b.textContent = '作ってはじめる'; }
  };
}
async function endWel(msg, bookId) {
  const p = { welcomed: '1', skin };
  if (bookId) p.book = bookId;
  try { const r = await call('savePrefs', p); D.prefs = r.prefs; cache(); } catch (e) { if (e.message === 'AUTH') return; }
  $('ovWel').classList.remove('on'); renderAll(); go('home');
  toast('ようこそ。' + msg + '御朱印の記録は、次の段階で使えるようになります');
}

/* ---- 設定 ---- */
$('gear').onclick = () => { renderSkins(); $('ovSet').classList.add('on'); $('ovSet').scrollTop = 0; loadDevs(); $('verInfo').textContent = '画面の版：' + (BUILD || '手元'); };
$('setBack').onclick = () => { $('ovSet').classList.remove('on'); clearQr(); };
const ago = t => { const d = Math.floor((Date.now() - t) / 864e5); return d <= 0 ? '今日' : d === 1 ? 'きのう' : d + '日前'; };
const devIcon = n => /iPhone|Android/.test(n) ? 'device-mobile' : /iPad/.test(n) ? 'device-ipad' : 'device-desktop';
async function loadDevs() {
  try {
    const list = await call('devices');
    $('devList').innerHTML = list.map(d => `<div class="setrow devrow"><div><span class="ti ti-${devIcon(d.n)}"></span> ${esc(d.n)}<small>${d.me ? '今使っている端末' : '最後に使った日：' + ago(d.last)}</small></div>${d.me ? '<span class="ok-tag">この端末</span>' : `<button class="dirb" data-dev="${esc(d.id)}" data-dn="${esc(d.n)}">ログアウト</button>`}</div>`).join('');
  } catch (e) { if (e.message !== 'AUTH') $('devList').innerHTML = `<p class="note" style="margin:0">${esc(msgOf(e))}</p>`; }
}
$('devList').addEventListener('click', e => {
  const b = e.target.closest('[data-dev]'); if (!b) return;
  ask('「' + b.dataset.dn + '」をログアウトします。その端末でまた使うには、合言葉かリンクが要ります。', 'ログアウト', async () => {
    try { await call('logout', b.dataset.dev); toast(b.dataset.dn + ' をログアウトしました'); loadDevs(); } catch (err) { if (err.message !== 'AUTH') toast(msgOf(err)); }
  });
});
$('meOut').onclick = () => ask('この端末からログアウトします。また使うときは合言葉を入れます。', 'ログアウト', async () => {
  try { await call('logout', ''); } catch (e) { }
  LS.del('pg.data'); D = null; loggedOut('ログアウトしました。');
});
async function inviteLink() { const r = await call('invite'); return { url: location.origin + location.pathname + '#i=' + r.code, exp: r.exp }; }
$('devLink').onclick = async () => {
  try {
    const { url } = await inviteLink();
    if (navigator.share && isIOS) { try { await navigator.share({ title: 'Peregrina', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    await navigator.clipboard.writeText(url); toast('リンクをコピーしました。5分のうちに、ほかの端末で開いてください');
  } catch (e) { if (e.message !== 'AUTH') toast(msgOf(e)); }
};
let qrT = null;
function clearQr() { clearTimeout(qrT); $('qrBox').innerHTML = ''; }
function loadQrLib() { return window.qrcode ? Promise.resolve() : new Promise((ok, ng) => { const s = document.createElement('script'); s.src = 'qr.js'; s.onload = ok; s.onerror = () => ng(new Error('QR の部品を読み込めませんでした')); document.head.appendChild(s); }); }
$('devQr').onclick = async () => {
  if ($('qrBox').innerHTML) { clearQr(); return; }
  try {
    const [{ url }] = await Promise.all([inviteLink(), loadQrLib()]);
    const q = window.qrcode(0, 'M'); q.addData(url); q.make();
    $('qrBox').innerHTML = `<div class="qrbox"><div style="background:#fff;padding:10px;border-radius:8px;line-height:0">${q.createSvgTag({ cellSize: 5, margin: 0, scalable: false })}</div><div>ほかの端末のカメラで読み取ってください。5分たつか設定を閉じると消えます。</div></div>`;
    clearTimeout(qrT); qrT = setTimeout(clearQr, 300000);
  } catch (e) { if (e.message !== 'AUTH') toast(msgOf(e)); }
};
$('pwOpen').onclick = () => { $('pwForm').hidden = !$('pwForm').hidden; if (!$('pwForm').hidden) $('pwOld').focus(); };
$('pwForm').addEventListener('submit', e => {
  e.preventDefault();
  const o = $('pwOld').value, n = $('pwNew').value.trim(), n2 = $('pwNew2').value.trim();
  if (!o) { $('pwErr').textContent = '今の合言葉を入れてください'; return; }
  if (n.length < 8) { $('pwErr').textContent = '新しい合言葉は8文字以上にしてください'; return; }
  if (n !== n2) { $('pwErr').textContent = '新しい合言葉が2回で違っています'; return; }
  ask('合言葉を変えます。すべての端末がログアウトし、新しい合言葉の入れ直しになります。', '変える', async () => {
    try { await call('changeKey', o, n); ['pwOld', 'pwNew', 'pwNew2'].forEach(id => $(id).value = ''); $('pwForm').hidden = true; loggedOut('合言葉を変えました。新しい合言葉を入れてください。'); }
    catch (err) { if (err.message !== 'AUTH') $('pwErr').textContent = msgOf(err); }
  });
});

/* ---- 起動 ---- */
async function boot() {
  const c = LS.get('pg.data');
  if (c && !D) { try { D = JSON.parse(c); renderAll(); } catch (e) { } }
  try {
    const r = await call('boot');
    D = r.data; ME = r.me; cache();
    if (D.prefs && D.prefs.skin && D.prefs.skin !== skin) applySkin(D.prefs.skin);
    renderAll();
    if (!D.prefs || !D.prefs.welcomed) openWel(1);
  } catch (e) {
    if (e.message === 'AUTH') return;
    if (D) toast('つながらないので、前回読み込んだ内容を出しています');
    else { $('homeBody').innerHTML = `<div class="empty-home"><b>つながりませんでした</b>${esc(msgOf(e))}</div>`; }
  }
}
async function start() {
  applySkin(skin); renderHome();
  const m = /#i=([0-9a-f]+)/.exec(location.hash);
  if (m) {
    history.replaceState(null, '', location.pathname + location.search);
    try { const r = await call('join', m[1], devName()); if (r.error) throw new Error(r.error); TOK = r.t; LS.set('pg.t', TOK); LS.del('pg.data'); D = null; toast('この端末を登録しました'); }
    catch (e) { if (!TOK) { showKey(msgOf(e) + '。合言葉を入れてください。'); return; } }
  }
  if (!TOK) { showKey(); return; }
  boot();
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
start();
}
