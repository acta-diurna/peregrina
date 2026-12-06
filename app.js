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
  // 地図のタブから離れたら、寺社の検索を消す（寺社のページを開いて戻ったときは残す）
  if (n !== 'map' && $('s-map').classList.contains('on') && typeof clearSearch === 'function') clearSearch();
  if (n !== 'add' && $('s-add').classList.contains('on') && AF) $('aRes').innerHTML = '';
  if (n === 'add') renderAdd();
  scr.forEach(k => $('s-' + k).classList.toggle('on', k === n));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.go === n));
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
const cache = () => { if (D) LS.set('pg.data', JSON.stringify(D)); };

function renderAll() {
  renderHome(); renderShelf(); renderMap(); if (AF && $('s-add').classList.contains('on')) renderAdd();
  if (curSh && $('ovShrine').classList.contains('on') && !shById(curSh)) $('ovShrine').classList.remove('on');
}
function renderHome() {
  const Y = new Date().getFullYear(), vs = (D && D.visits || []).filter(v => String(v.d).startsWith(Y));
  const gs = (D && D.visits || []).reduce((a, v) => a + (v.g || []).length, 0);
  const yg = vs.reduce((a, v) => a + (v.g || []).length, 0);
  $('hYearLb').textContent = Y + '年の参拝';
  $('hYear').textContent = vs.length;
  const yp = new Set(vs.map(v => (shById(v.s) || {}).p).filter(Boolean)).size;
  $('hFigs').innerHTML = [[yg, '今年の御朱印'], [yp, '今年の都道府県'], [gs, '御朱印 累計']].map(f => `<div class="fig3"><b>${f[0]}</b><span>${f[1]}</span></div>`).join('');
  const books = D ? D.books.length : 0;
  const recent = allG().slice(0, 8);
  $('homeBody').innerHTML = (recent.length
    ? `<h2>最近の御朱印 <small>${gs}体</small></h2><div class="strip">${recent.map(o => `<div>${paper(o.v, o.g)}<div class="cap">${esc((shById(o.v.s) || {}).n || '')}<br>${sdate(o.v.d)}</div></div>`).join('')}</div>`
    : (D && D.visits.length ? '' : `<div class="empty-home"><b>ようこそ、Peregrina へ</b>まだ御朱印の記録はありません。下の ＋ から記録できます。${books ? '' : '先に御朱印帳のタブで御朱印帳を作っておくと便利です。'}</div>`))
    + wishHome();
  fillPhotos($('homeBody'));
}
const later = (id, icon, title, text) => { $(id).innerHTML = `<span class="ti ti-${icon}"></span><b>${title}</b>${text}`; };
later('laterStat', 'chart-bar', '統計', '記録が入るようになってから作ります。');

// ホームの「行きたい寺社」：時期が近いものを上に
function wishHome() {
  const wl = (D ? D.shrines : []).filter(s => s.wish).sort((a, b) => (soon(b.when) ? 1 : 0) - (soon(a.when) ? 1 : 0) || (b.created || 0) - (a.created || 0));
  return `<h2>行きたい寺社 <small>${wl.length ? wl.length + '件' : ''}</small></h2>` + (wl.length
    ? wl.slice(0, 3).map(wishRow).join('') + (wl.length > 3 ? '<button type="button" class="lnk" id="wishAll">すべて見る</button>' : '')
    : '<p class="note" style="margin:0">地図の画面で寺社を検索して、行きたいに入れられます。</p>');
}
document.addEventListener('click', e => { if (e.target.closest('#wishAll')) { go('map'); $('mapChips').querySelector('[data-f=want]').click(); } });

/* ---- 御朱印帳 ---- */
const COLS = ['#28305A', '#7A2A2A', '#3E4A3A', '#1A1A1A', '#B08A3E', '#6B4E7A', '#C9C2B2'];
function renderShelf() {
  const B = D ? D.books : [];
  $('bkCount').textContent = B.length + '冊';
  $('shelf').innerHTML = B.map(b => `<div><button class="cov" data-bk="${esc(b.id)}" style="background:${esc(b.col)}" aria-label="${esc(b.n)}を編集"><span class="ttl">${esc(b.n)}</span></button><div class="cap">${b.st === '満帳' ? '満帳・' : ''}${usedPages(b.id).size}/${b.pages}</div></div>`).join('')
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
// 記録の画面から帳を作ったとき、できた帳（やめたら null）を知らせる
let bookCb = null;
$('bfBack').onclick = () => { $('ovBook').classList.remove('on'); if (bookCb) { const f = bookCb; bookCb = null; f(null); } };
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
    if (bookCb) { const f = bookCb; bookCb = null; f(r.book.id); }
  } catch (err) { if (err.message !== 'AUTH') $('bfErr').textContent = msgOf(err); }
  finally { btn.disabled = false; btn.textContent = '保存する'; }
});

/* ---- 寺社 ---- */
const PREFS = ['北海道', '青森', '岩手', '宮城', '秋田', '山形', '福島', '茨城', '栃木', '群馬', '埼玉', '千葉', '東京', '神奈川', '新潟', '富山', '石川', '福井', '山梨', '長野', '岐阜', '静岡', '愛知', '三重', '滋賀', '京都', '大阪', '兵庫', '奈良', '和歌山', '鳥取', '島根', '岡山', '広島', '山口', '徳島', '香川', '愛媛', '高知', '福岡', '佐賀', '長崎', '熊本', '大分', '宮崎', '鹿児島', '沖縄'];
const kindLb = k => k === '寺' ? 'お寺' : k || 'その他';
const SH = () => D ? D.shrines : [];
const shById = id => SH().find(s => s.id === id);
const savedOf = it => SH().find(s => (it.osm && s.osm === it.osm) || (it.qid && s.qid === it.qid));
const visitsOf = id => (D ? D.visits : []).filter(v => v.s === id);
const placeLb = s => [s.p, s.a].filter(Boolean).join('・');
// 時期がこの月か次の月なら「もうすぐ」
const soon = m => { if (!m) return false; const n = new Date().getMonth() + 1; return m === n || m === n % 12 + 1; };
// URL を確かめる：空なら ''、http(s) なら そのまま、「www.～」なら https:// を付ける、それ以外は null
const okUrl = v => { v = String(v || '').trim(); if (!v) return ''; if (!/^https?:\/\//i.test(v) && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v)) v = 'https://' + v; return /^https?:\/\/[^\s]+\.[^\s]+$/i.test(v) ? v : null; };
const prefOpts = v => `<option value="">わからない</option>` + PREFS.map(p => `<option${p === v ? ' selected' : ''}>${p}</option>`).join('');
const monthOpts = v => `<option value="">決めない</option>` + Array.from({ length: 12 }, (_, k) => `<option value="${k + 1}"${+v === k + 1 ? ' selected' : ''}>${k + 1}月ごろ</option>`).join('');
const infoHtml = s => { const r = [['正式名', s.on], ['宗派', s.sh], ['祭神', s.gs], ['創建', s.f]].filter(x => x[1]); return r.length ? `<dl class="info">${r.map(x => `<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl>` : ''; };
const descHtml = s => s.d ? `<p class="desc">${esc(s.d)}</p><div class="src">説明：<a href="${esc(s.dsrc || 'https://ja.wikipedia.org/')}" target="_blank" rel="noopener">Wikipedia</a> より（CC BY-SA）</div>` : '';
const wishRow = s => `<div class="row" data-sh="${esc(s.id)}"><span class="dot o"></span><div class="tx"><div class="t1">${esc(s.n)}</div><div class="t2">${esc(s.want || 'メモなし')}</div></div><div class="nb">${s.when ? `<span class="tag"${soon(s.when) ? '' : ' style="background:var(--surf);color:var(--mute)"'}>${s.when}月ごろ</span><br>` : ''}${esc(s.p || '')}</div></div>`;

let mapF = 'all';
function renderMap() {
  const all = SH();
  $('mCount').textContent = all.length ? all.length + '件' : '';
  const list = all.filter(s => mapF === 'all' || (mapF === 'want' ? s.wish : visitsOf(s.id).length)).slice().sort((a, b) => (b.created || 0) - (a.created || 0));
  $('mapList').innerHTML = list.map(s => { const n = visitsOf(s.id).length; return `<div class="row" data-sh="${esc(s.id)}"><span class="dot${n ? '' : ' o'}"></span><div class="tx"><div class="t1">${esc(s.n)}</div><div class="t2">${esc(kindLb(s.k))}${placeLb(s) ? '・' + esc(placeLb(s)) : ''}${s.wish && s.want ? '・' + esc(s.want) : ''}</div></div><div class="nb">${n ? n + '回' : ''}${s.wish ? (n ? '<br>' : '') + '行きたい' + (s.when ? '<br>' + s.when + '月ごろ' : '') : ''}</div></div>`; }).join('')
    || `<p class="note" style="margin:0">${all.length ? 'ありません。' : 'まだありません。上で寺社を検索して、行きたいに入れたり保存したりできます。'}</p>`;
}
$('mapChips').addEventListener('click', e => { const c = e.target.closest('[data-f]'); if (!c) return; mapF = c.dataset.f; $('mapChips').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); renderMap(); });
document.addEventListener('click', e => { const r = e.target.closest('[data-sh]'); if (r && shById(r.dataset.sh)) openShrine(r.dataset.sh); });

// 検索
let SR = { items: [], hp: '', link: '' }, srSeq = 0;
function clearSearch() { srSeq++; SR = { items: [], hp: '', link: '' }; $('mRes').innerHTML = ''; $('mQ').value = ''; }
$('mForm').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('mQ').value.trim(), box = $('mRes');
  if (!q) { box.innerHTML = ''; $('mQ').focus(); return; }
  const seq = ++srSeq;
  box.innerHTML = `<div class="miss" style="border-style:solid">${/^https?:/i.test(q) ? 'URL を読み込んでいます…' : '探しています…'}</div>`;
  $('mQ').blur();
  try {
    const r = await call('searchShrines', q);
    if (seq !== srSeq) return;
    SR = { items: r.items || [], hp: r.hp || '', link: r.link || '' };
    const via = r.via ? `<div class="src" style="margin-top:8px">${esc(r.via)}</div>` : '';
    if (!SR.items.length) {
      const man = /^https?:/i.test(q) ? '' : q;
      box.innerHTML = via + `<div class="miss">${esc(r.msg || '「' + q + '」は見つかりませんでした。読みや別の呼び名でも試してください。')}<br><button type="button" class="lnk" data-manual="${esc(man)}">${man ? '「' + esc(man) + '」を手で入力する' : '手で入力する'}</button></div>`;
      return;
    }
    box.innerHTML = via + `<div class="res">${SR.items.map((c, i) => { const sv = savedOf(c); return `<div class="row" data-ci="${i}"><div class="tx"><div class="t1">${esc(c.n)}</div><div class="t2">${esc(kindLb(c.k))}・${esc(placeLb(c) || c.desc || '場所不明')}</div></div>${sv ? (visitsOf(sv.id).length ? '<span class="tag">参拝済み</span>' : sv.wish ? '<span class="tag" style="background:var(--surf);color:var(--acc)">行きたい</span>' : '<span class="tag" style="background:var(--surf);color:var(--mute)">保存済み</span>') : ''}</div>`; }).join('')}</div>
      <div class="src">寺社の情報：OpenStreetMap・Wikidata</div>`;
  } catch (err) { if (err.message !== 'AUTH' && seq === srSeq) box.innerHTML = `<div class="miss">${esc(msgOf(err))}</div>`; }
});
$('mRes').addEventListener('click', async e => {
  const m = e.target.closest('[data-manual]');
  if (m) { openForm('manual', { n: m.dataset.manual, hp: SR.hp, refs: SR.link ? [SR.link] : [] }); return; }
  const row = e.target.closest('[data-ci]'); if (!row || row.classList.contains('busy')) return;
  const it = SR.items[+row.dataset.ci]; if (!it) return;
  const sv = savedOf(it); if (sv) { openShrine(sv.id); return; }
  row.classList.add('busy'); const t2 = row.querySelector('.t2'), old = t2.textContent; t2.textContent = 'くわしい情報を調べています…';
  try {
    const d = await call('shrineDetail', it);
    if (SR.hp && !d.hp) d.hp = SR.hp;
    openForm('new', d);
  } catch (err) { if (err.message !== 'AUTH') toast(msgOf(err)); }
  finally { row.classList.remove('busy'); t2.textContent = old; }
});
$('mManual').onclick = () => openForm('manual', { n: '' });

// 寺社の入力（new：検索から、manual：手で入力、edit：保存した寺社を直す）
let FM = null;
function openForm(mode, s) {
  FM = { mode, s: Object.assign({}, s) };
  const x = FM.s, ed = mode === 'edit';
  const head = ed ? '寺社を編集' : mode === 'manual' ? '寺社を手で入力' : '寺社を保存';
  $('wishBody').innerHTML = `<div class="ovh"><button class="ib" id="fmBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><div class="ovt">${head}</div></div>
  <form class="fm" id="shForm" autocomplete="off" novalidate>
  ${mode === 'new' ? '<div class="src" style="margin:0 0 4px">検索結果から自動で入れました（直せます）</div>' : ''}
  <label for="fN">名前</label><input id="fN" value="${esc(x.n || '')}" maxlength="60" placeholder="寺社の名前">
  <label for="fY">読み（なくても可）</label><input id="fY" value="${esc(x.yo || '')}" maxlength="80" placeholder="ひかわじんじゃ">
  <div class="g2" style="margin-top:14px"><div><label for="fK" style="margin-top:0">種類</label><select id="fK">${['神社', '寺', 'その他'].map(k => `<option value="${k}"${k === (x.k || '神社') ? ' selected' : ''}>${kindLb(k)}</option>`).join('')}</select></div><div><label for="fP" style="margin-top:0">都道府県</label><select id="fP">${prefOpts(x.p)}</select></div></div>
  <label for="fA">住所（市区町村から。なくても可）</label><input id="fA" value="${esc(x.a || '')}" maxlength="120">
  ${infoHtml(x)}${descHtml(x)}
  <label for="fU">ホームページ（なくても可）</label><input id="fU" type="url" inputmode="url" value="${esc(x.hp || '')}" placeholder="https://（公式サイトの URL）">
  <div class="src">${mode === 'manual' ? '公式サイトがあれば貼っておくと、寺社のページから開けます。' : x.hp ? '公式サイトの URL です。違っていたら直してください。' : '公式サイトは見つかりませんでした。あれば貼ってください。'}</div>
  ${(x.refs || []).length ? `<div class="src">参考のリンク：${x.refs.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\//, '').slice(0, 40))}</a>`).join('、')}</div>` : ''}
  ${ed ? '' : `<h2 style="margin-top:20px">行きたい</h2>
  <label for="fM" style="margin-top:0">理由・メモ（なくても可）</label><textarea id="fM" maxlength="300" placeholder="東国三社めぐり／限定御朱印が目当て"></textarea>
  <label for="fT">行きたい時期（なくても可）</label><select id="fT">${monthOpts('')}</select>`}
  <div class="err" id="fErr" role="alert"></div>
  ${ed ? '<button class="btn pri" id="fSave" style="width:100%;margin-top:10px">保存する</button>'
      : '<button class="btn pri" id="fSave" style="width:100%;margin-top:10px"><span class="ti ti-star"></span> 行きたいに入れる</button><button type="button" class="btn" id="fOnly" style="width:100%;margin-top:8px">保存だけする</button>'}
  </form>`;
  $('ovWish').classList.add('on'); $('ovWish').scrollTop = 0;
  $('fmBack').onclick = () => $('ovWish').classList.remove('on');
  $('shForm').onsubmit = e => { e.preventDefault(); saveForm(!ed); };
  if ($('fOnly')) $('fOnly').onclick = () => saveForm(false);
  if (mode === 'manual' && !x.n) setTimeout(() => $('fN').focus(), 60);
}
async function saveForm(wish) {
  const x = FM.s, n = $('fN').value.trim(), hp = okUrl($('fU').value);
  if (!n) { $('fErr').textContent = '寺社の名前を入れてください'; $('fN').focus(); return; }
  if (hp === null) { $('fErr').textContent = 'ホームページの URL を確かめてください（https:// から）'; $('fU').focus(); return; }
  const rec = Object.assign({}, x, { n, yo: $('fY').value.trim(), k: $('fK').value, p: $('fP').value, a: $('fA').value.trim(), hp, manual: FM.mode === 'manual' ? true : !!x.manual });
  if (FM.mode !== 'edit') Object.assign(rec, { wish, want: wish ? $('fM').value.trim() : '', when: wish ? +$('fT').value || '' : '' });
  const btns = ['fSave', 'fOnly'].map($).filter(Boolean); btns.forEach(b => b.disabled = true);
  try {
    const r = await call('saveShrine', rec);
    D = r.data; cache(); renderAll();
    $('ovWish').classList.remove('on');
    if (FM.mode === 'edit') { openShrine(r.shrine.id); toast('保存しました'); }
    else { $('mRes').innerHTML = ''; $('mQ').value = ''; toast(wish ? '行きたいに入れました' : '寺社を保存しました'); openShrine(r.shrine.id); }
  } catch (err) { if (err.message !== 'AUTH') $('fErr').textContent = msgOf(err); }
  finally { btns.forEach(b => b.disabled = false); }
}

// 行きたい（理由・時期）を直す
function openWish(id) {
  const s = shById(id); if (!s) return;
  $('wishBody').innerHTML = `<div class="ovh"><button class="ib" id="wBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><div class="ovt">${s.wish ? '行きたいを編集' : '行きたいに入れる'}</div></div>
  <div style="font-family:var(--tf);font-size:22px;line-height:1.25;margin:6px 0 2px">${esc(s.n)}</div>
  <form class="fm" id="wishForm" novalidate>
  <label for="wM">理由・メモ（なくても可）</label><textarea id="wM" maxlength="300" placeholder="東国三社めぐり／限定御朱印が目当て">${esc(s.wish ? s.want || '' : '')}</textarea>
  <label for="wT">行きたい時期（なくても可）</label><select id="wT">${monthOpts(s.wish ? s.when : '')}</select>
  <p class="note" style="margin-top:6px">時期を入れると、その月と前の月にホームの「行きたい寺社」の上のほうに出ます。</p>
  <div class="err" id="wErr" role="alert"></div>
  <button class="btn pri" id="wSave" style="width:100%;margin-top:6px">${s.wish ? '保存する' : '行きたいに入れる'}</button>
  ${s.wish ? '<button type="button" class="btn" id="wDel" style="width:100%;margin-top:8px">行きたいから外す</button>' : ''}
  </form>`;
  $('ovWish').classList.add('on'); $('ovWish').scrollTop = 0;
  const close = () => $('ovWish').classList.remove('on');
  const send = async (w, msg, btn) => {
    btn.disabled = true;
    try { const r = await call('setWish', id, w); D = r.data; cache(); renderAll(); close(); openShrine(id); toast(msg); }
    catch (err) { if (err.message !== 'AUTH') $('wErr').textContent = msgOf(err); }
    finally { btn.disabled = false; }
  };
  $('wBack').onclick = close;
  $('wishForm').onsubmit = e => { e.preventDefault(); send({ want: $('wM').value.trim(), when: +$('wT').value || '' }, s.wish ? '保存しました' : '行きたいに入れました', $('wSave')); };
  if ($('wDel')) $('wDel').onclick = () => send(null, '行きたいから外しました', $('wDel'));
}

// 寺社のページ
function routeUrls(s) {
  if (s.lat != null && s.lon != null) return { g: `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`, a: `https://maps.apple.com/?daddr=${s.lat},${s.lon}&q=${encodeURIComponent(s.n)}` };
  const q = encodeURIComponent(s.n + ' ' + (s.p || '') + (s.a || ''));
  return { g: `https://www.google.com/maps/dir/?api=1&destination=${q}`, a: `https://maps.apple.com/?daddr=${q}` };
}
let curSh = null;
function openShrine(id) {
  const s = shById(id); if (!s) { $('ovShrine').classList.remove('on'); return; }
  curSh = id;
  const vs = visitsOf(id), ru = routeUrls(s);
  $('shrineBody').innerHTML = `<div class="ovh"><button class="ib" id="shBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><span style="flex:1"></span><button type="button" class="dirb" id="shEdit"><span class="ti ti-pencil"></span> 寺社を編集</button></div>
  <div style="font-family:var(--tf);font-size:26px;line-height:1.2;margin:4px 0 2px">${esc(s.n)}</div>
  ${s.yo ? `<div style="font-size:12px;color:var(--mute);margin-bottom:6px">${esc(s.yo)}</div>` : ''}
  <div style="margin:6px 0 4px"><span class="pill">${esc(kindLb(s.k))}</span>${placeLb(s) ? `<span class="pill">${esc(placeLb(s))}</span>` : ''}</div>
  ${infoHtml(s)}${descHtml(s)}
  ${s.manual ? '<div class="src">手で入力した寺社</div>' : ''}
  <div class="kvs" style="margin:14px 0 10px"><a class="btn" href="${ru.g}" target="_blank" rel="noopener"><span class="ti ti-route"></span> Google マップで経路</a><a class="btn" href="${ru.a}" target="_blank" rel="noopener"><span class="ti ti-map-pin"></span> Apple マップで経路</a></div>
  <div style="margin:0 0 14px">${s.hp ? `<a class="btn" href="${esc(s.hp)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;color:inherit"><span class="ti ti-world"></span> ホームページを開く <span class="ti ti-external-link"></span></a>` : ''}
  <button type="button" class="lnk" id="hpT" style="margin-left:${s.hp ? '8px' : '0'}">${s.hp ? 'URL を変える' : 'ホームページの URL を登録'}</button>
  <div id="hpBox" class="fm" hidden><div class="srch"><input id="hpIn" type="url" inputmode="url" value="${esc(s.hp || '')}" placeholder="https://（公式サイトの URL）" aria-label="ホームページの URL"><button type="button" class="btn pri" id="hpSave">保存</button></div>${s.hp ? '<button type="button" class="lnk" id="hpDel">URL を消す</button>' : ''}</div>
  ${(s.refs || []).length ? `<div class="src">参考のリンク：${s.refs.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\//, '').slice(0, 40))}</a>`).join('、')}</div>` : ''}</div>
  ${vs.length ? `<div class="pill" style="background:var(--acc);color:var(--on)">参拝 ${vs.length}回</div>` : ''}
  ${s.wish ? `<div class="miss" style="border-style:solid;border-color:var(--acc)"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-weight:500;color:var(--acc)"><span class="ti ti-star"></span> 行きたい${s.when ? '・' + s.when + '月ごろ' : ''}</b><button type="button" class="lnk" id="wantT" style="padding:0;min-height:32px">編集</button></div><div style="color:var(--mute);margin-top:4px">${esc(s.want || 'メモなし')}</div></div>`
    : `<button type="button" class="btn" id="wantT" style="margin-top:${vs.length ? '8px' : '0'}"><span class="ti ti-star"></span> ${vs.length ? 'また行きたいに入れる' : '行きたいに入れる'}</button>`}
  ${s.before ? `<div class="src" style="margin-top:10px">行く前のメモ：${esc(s.before)}</div>` : ''}
  <h2>この寺社での記録</h2>
  ${visitsHtml(id)}
  ${vs.length ? '<p class="note">参拝の記録がある寺社は消せません。</p>' : '<button type="button" class="btn dng" id="shDel" style="width:100%;margin-top:18px"><span class="ti ti-trash"></span> この寺社を消す</button>'}`;
  $('ovShrine').classList.add('on'); $('ovShrine').scrollTop = 0; fillPhotos($('shrineBody'));
  $('shBack').onclick = () => { $('ovShrine').classList.remove('on'); curSh = null; };
  $('shEdit').onclick = () => openForm('edit', s);
  $('wantT').onclick = () => openWish(id);
  $('hpT').onclick = () => { $('hpBox').hidden = !$('hpBox').hidden; if (!$('hpBox').hidden) $('hpIn').focus(); };
  const setHp = async (u, msg) => {
    try { const r = await call('saveShrine', Object.assign({}, s, { hp: u })); D = r.data; cache(); renderAll(); openShrine(id); toast(msg); }
    catch (err) { if (err.message !== 'AUTH') toast(msgOf(err)); }
  };
  $('hpSave').onclick = () => { const u = okUrl($('hpIn').value); if (u === null) { toast('URL を確かめてください（https:// から）'); $('hpIn').focus(); return; } setHp(u, u ? 'ホームページを登録しました' : 'URL を消しました'); };
  if ($('hpDel')) $('hpDel').onclick = () => setHp('', 'URL を消しました');
  if ($('shDel')) $('shDel').onclick = () => ask('「' + s.n + '」を消します。' + (s.wish ? '行きたいのメモも一緒に消えます。' : '') + '30日のあいだはごみ箱に残ります（戻す画面は御朱印帳の段階で作ります）。', '消す', async () => {
    try { const r = await call('delShrine', id); D = r.data; cache(); renderAll(); $('ovShrine').classList.remove('on'); curSh = null; toast('ごみ箱に入れました'); }
    catch (err) { if (err.message !== 'AUTH') toast(msgOf(err)); }
  });
}

/* ---- 写真（ドライブから読み、端末に取っておく） ---- */
const PC = (() => {
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((ok, ng) => { const r = indexedDB.open('pg-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); }));
  const tx = (mode, fn) => db().then(d => new Promise((ok, ng) => { const t = d.transaction('p', mode), r = fn(t.objectStore('p')); t.oncomplete = () => ok(r && r.result); t.onerror = () => ng(t.error); }));
  return { get: id => tx('readonly', s => s.get(id)).catch(() => null), put: (id, v) => tx('readwrite', s => s.put(v, id)).catch(() => { }) };
})();
const MEM = {}, PEND = {};
// root の中の <img data-pid="…"> に写真を入れる（端末にあればそこから、なければまとめてドライブから）
async function fillPhotos(root) {
  const els = [...(root || document).querySelectorAll('img[data-pid]')].filter(e => !e.getAttribute('src'));
  if (!els.length) return;
  const ids = [...new Set(els.map(e => e.dataset.pid))];
  const need = [];
  await Promise.all(ids.map(async id => { if (MEM[id] || PEND[id]) return; const v = await PC.get(id); if (v) MEM[id] = v; else need.push(id); }));
  for (let i = 0; i < need.length; i += 30) {
    const part = need.slice(i, i + 30);
    part.forEach(id => PEND[id] = 1);
    try { const r = await call('photos', part); Object.keys(r).forEach(id => { MEM[id] = r[id]; PC.put(id, r[id]); }); }
    catch (e) { } finally { part.forEach(id => delete PEND[id]); }
  }
  document.querySelectorAll('img[data-pid]').forEach(e => { if (!e.getAttribute('src') && MEM[e.dataset.pid]) e.src = MEM[e.dataset.pid]; });
}
// 写真を読み込み、回転して、長い辺 max px の JPEG に
async function loadImg(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) { return await new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ng(new Error('この写真は読み込めませんでした')); i.src = URL.createObjectURL(file); }); }
}
function toJpeg(img, rot, max, q) {
  const s = Math.min(1, max / Math.max(img.width, img.height)), w = Math.round(img.width * s), h = Math.round(img.height * s);
  const r = ((rot % 360) + 360) % 360, c = document.createElement('canvas');
  c.width = r % 180 ? h : w; c.height = r % 180 ? w : h;
  const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(r * Math.PI / 180); x.drawImage(img, -w / 2, -h / 2, w, h);
  return c.toDataURL('image/jpeg', q);
}
// 送る形に：標準の画質（長い辺 2000px・0.5MB ほど）と一覧用の小さい写真
function makePhoto(it) {
  let q = 0.82, full = toJpeg(it.img, it.rot, 2000, q);
  while (full.length > 0.75e6 && q > 0.5) { q -= 0.1; full = toJpeg(it.img, it.rot, 2000, q); }
  return { full, thumb: toJpeg(it.img, it.rot, 480, 0.72) };
}
async function fileItems(files) {
  const out = [];
  for (const f of files) { try { out.push({ img: await loadImg(f), url: URL.createObjectURL(f), rot: 0 }); } catch (e) { toast(e.message); } }
  return out;
}
// 写真1枚を送る（送り終えた写真は it.up に覚えておき、やり直しのときに二重に送らない）
async function upload(it) {
  if (it.up) return it.up;
  const p = makePhoto(it);
  const r = await call('putPhoto', p.full, p.thumb);
  MEM[r.t] = p.thumb; PC.put(r.t, p.thumb);
  return (it.up = r);
}
const rotStyle = r => r ? ` style="transform:rotate(${r}deg) scale(${r % 180 ? 0.69 : 1})"` : '';

/* ---- 御朱印の紙・記録の一覧 ---- */
const allG = () => (D ? D.visits : []).slice().sort((a, b) => (b.d > a.d ? 1 : b.d < a.d ? -1 : (b.created || 0) - (a.created || 0))).flatMap(v => (v.g || []).map(g => ({ v, g })));
const usedPages = bid => { const s = new Set(); (D ? D.visits : []).forEach(v => (v.g || []).forEach(g => { if (g.b === bid) s.add(g.p); })); return s; };
const bookById = id => (D ? D.books : []).find(b => b.id === id);
const dmain = d => D && D.prefs && D.prefs.df === 's' ? sdate(d) : wdate(d);
const kdate = s => { const [y, m, d] = s.split('-').map(Number), r = rw(y); return '令和' + (r === 1 ? '元' : kn(r)) + '年' + kn(m) + '月' + kn(d) + '日'; };
const shortName = n => { const s = String(n || '').replace(/^.*\s/, '').replace(/（.*）/, ''); return s.length > 5 ? s.slice(-4) : s; };
function paper(v, g) {
  const s = shById(v.s) || { n: '', k: '' }, lb = esc(s.n) + 'の御朱印 ' + sdate(v.d);
  if (g && g.img) return `<div class="paper" style="cursor:default" aria-label="${lb}"><img data-pid="${esc(g.img.t)}" alt="${lb}"></div>`;
  const c = shortName(s.n) || '御朱印';
  return `<div class="paper" style="cursor:default" aria-label="${lb}"><span class="v hb">奉拝</span><span class="sl${s.k === '寺' ? ' sq' : ''}">${esc(c[0])}</span><span class="v nm">${esc(c)}</span><span class="v dt">${kdate(v.d)}</span></div>`;
}
// 寺社のページの「この寺社での記録」
function visitsHtml(id) {
  const vs = visitsOf(id).slice().sort((a, b) => (b.d > a.d ? 1 : b.d < a.d ? -1 : 0));
  if (!vs.length) return '<p style="color:var(--mute);font-size:14px">まだ参拝の記録はありません。</p>';
  return vs.map(v => `<div style="border-bottom:.5px solid var(--line);padding:10px 0"><div class="t1" style="font-family:var(--tf)">${dmain(v.d)}${v.t ? ' ' + esc(v.t) : ''}</div>
    <div style="font-size:12px;color:var(--mute)">${esc(v.w || '天気なし')}${v.m ? '・' + esc(v.m) : ''}</div>
    ${(v.ph || []).length ? `<div class="exs" style="margin-top:6px">${v.ph.map(x => `<div><img data-pid="${esc(x.t)}" alt="境内の写真"></div>`).join('')}</div>` : ''}
    ${(v.g || []).length ? `<div class="strip" style="margin-top:8px">${v.g.map(g => `<div>${paper(v, g)}<div class="cap">${esc((bookById(g.b) || {}).n || '')} ${g.p}p・¥${g.fee}</div></div>`).join('')}</div>` : '<div style="font-size:13px;color:var(--mute);margin-top:4px">御朱印なし（参拝のみ）</div>'}</div>`).join('');
}
const isMile = n => n > 0 && (n < 50 ? n % 10 === 0 : n % 50 === 0);

/* ---- 記録する ---- */
let AF = null;
function defBook() {
  const B = D ? D.books : [], pb = D && D.prefs && D.prefs.book;
  const b = B.find(x => x.id === pb && x.st !== '満帳') || B.find(x => x.st !== '満帳') || B[0];
  return b ? b.id : '';
}
// この帳の次の空きページ（記録と、入力中のほかの御朱印を除く）
function nextPage(bid, skip) {
  const b = bookById(bid); if (!b) return 1;
  const used = usedPages(bid); AF.rows.forEach(r => { if (r !== skip && r.b === bid && r.p) used.add(+r.p); });
  const mx = used.size ? Math.max(...used) : 0;
  if (mx < b.pages) return mx + 1;
  for (let p = 1; p <= b.pages; p++) if (!used.has(p)) return p;
  return '';
}
function newRow() { const r = { b: defBook(), p: '', fee: D && D.prefs && D.prefs.fee ? +D.prefs.fee : 500, img: null, ex: [] }; r.p = nextPage(r.b, r); return r; }
function resetAdd() {
  AF = { pick: null, rows: [], ph: [] };
  AF.rows.push(newRow());
  $('aQ').value = ''; $('aRes').innerHTML = ''; $('aPick').hidden = true; $('aFind').hidden = false;
  $('aDate').value = today(); $('aTime').value = ''; $('aMemo').value = ''; $('aErr').textContent = '';
  renderAdd();
}
function renderAdd() {
  if (!AF) { resetAdd(); return; }
  // 最近の寺社（参拝した順）と行きたい寺社
  const rec = [...new Set((D ? D.visits : []).slice().sort((a, b) => (b.d > a.d ? 1 : -1)).map(v => v.s))].slice(0, 4);
  SH().filter(s => s.wish && !rec.includes(s.id)).slice(0, 6 - rec.length).forEach(s => rec.push(s.id));
  $('aRecent').innerHTML = rec.map(id => shById(id)).filter(Boolean).map(s => `<button type="button" class="chip" data-rs="${esc(s.id)}">${s.wish ? '<span class="ti ti-star"></span> ' : ''}${esc(shortName(s.n))}</button>`).join('');
  $('aWa').textContent = $('aDate').value ? wdate($('aDate').value) : '';
  renderRows(); renderAPh();
}
function bookOpts(sel) {
  const B = D ? D.books : [];
  return B.map(b => `<option value="${esc(b.id)}"${b.id === sel ? ' selected' : ''}>${esc(b.n)}${b.st === '満帳' ? '（満帳）' : ''}</option>`).join('') + '<option value="__new">＋ 新しい御朱印帳を作る</option>';
}
function renderRows() {
  $('noG').hidden = !AF.rows.length;
  $('gList').innerHTML = AF.rows.length ? AF.rows.map((r, k) => `<div class="gcard"><div><div class="ph">${r.img ? `<img src="${r.img.url}" alt="選んだ御朱印の写真"${rotStyle(r.img.rot)}>` : '<span class="ti ti-camera"></span>'}<input type="file" accept="image/*" data-gi="${k}" aria-label="御朱印の写真を選ぶ"></div>${r.img ? `<button type="button" class="dirb" data-rot="${k}" style="width:100%;margin-top:6px"><span class="ti ti-rotate-clockwise"></span> 回転</button>` : ''}</div>
    <div><div class="g2"><div><label for="gb${k}" style="margin-top:0">御朱印帳</label><select id="gb${k}" data-gb="${k}">${D && D.books.length ? '' : '<option value="">（まだありません）</option>'}${bookOpts(r.b)}</select></div><div><label for="gp${k}" style="margin-top:0">ページ</label><input id="gp${k}" type="number" min="1" inputmode="numeric" value="${r.p}" data-gp="${k}"></div></div>
    <label for="gf${k}">初穂料（円）</label><input id="gf${k}" type="number" min="0" step="100" inputmode="numeric" value="${r.fee}" data-gf="${k}">
    <label>追加の写真（なくても可）</label><div class="exs">${r.ex.map((x, j) => `<div><img src="${x.url}" alt="追加の写真"${rotStyle(x.rot)}><button type="button" class="exx" data-exx="${k}.${j}" aria-label="この写真を外す">×</button></div>`).join('')}<label>＋ 案内の紙・封筒など<input type="file" accept="image/*" multiple data-gex="${k}"></label></div>
    <button type="button" class="btn" data-gx="${k}" style="margin-top:8px;width:100%">この御朱印を外す</button></div></div>`).join('')
    : '<p class="note" style="margin:6px 0 0">御朱印なし（参拝だけ）の記録になります。</p>';
}
function renderAPh() {
  $('aPh').innerHTML = AF.ph.map((x, j) => `<div><img src="${x.url}" alt="境内の写真"${rotStyle(x.rot)}><button type="button" class="exx" data-phx="${j}" aria-label="この写真を外す">×</button></div>`).join('') + '<label>＋ 写真を追加<input type="file" accept="image/*" multiple id="aPhIn"></label>';
}
$('aDate').addEventListener('input', () => renderAdd());
$('addG').onclick = () => { AF.rows.push(newRow()); renderRows(); };
$('noG').onclick = () => { AF.rows = []; renderRows(); };
$('gList').addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.gi != null) { const r = AF.rows[+t.dataset.gi], it = (await fileItems([...t.files]))[0]; if (it) { r.img = it; renderRows(); } return; }
  if (t.dataset.gex != null) { const r = AF.rows[+t.dataset.gex]; r.ex.push(...await fileItems([...t.files])); renderRows(); return; }
  if (t.dataset.gb != null) {
    const r = AF.rows[+t.dataset.gb];
    if (t.value === '__new') {
      bookCb = id => { if (id) { r.b = id; r.p = nextPage(id, r); } renderRows(); };
      openBookForm(null); return;
    }
    r.b = t.value; r.p = nextPage(r.b, r); renderRows();
  }
});
$('gList').addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.gp != null) AF.rows[+t.dataset.gp].p = t.value;
  if (t.dataset.gf != null) AF.rows[+t.dataset.gf].fee = t.value;
});
$('gList').addEventListener('click', e => {
  const rot = e.target.closest('[data-rot]'); if (rot) { const it = AF.rows[+rot.dataset.rot].img; it.rot = (it.rot + 90) % 360; it.up = null; renderRows(); return; }
  const x = e.target.closest('[data-exx]'); if (x) { const [k, j] = x.dataset.exx.split('.').map(Number); AF.rows[k].ex.splice(j, 1); renderRows(); return; }
  const gx = e.target.closest('[data-gx]'); if (gx) { AF.rows.splice(+gx.dataset.gx, 1); renderRows(); }
});
$('aPh').addEventListener('change', async e => { if (e.target.id === 'aPhIn') { AF.ph.push(...await fileItems([...e.target.files])); renderAPh(); } });
$('aPh').addEventListener('click', e => { const x = e.target.closest('[data-phx]'); if (x) { AF.ph.splice(+x.dataset.phx, 1); renderAPh(); } });

// 寺社を選ぶ
let ASR = [], aSeq = 0;
$('aGo').onclick = () => aSearch();
$('aQ').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); aSearch(); } });
async function aSearch() {
  const q = $('aQ').value.trim(), box = $('aRes');
  if (!q) { box.innerHTML = ''; $('aQ').focus(); return; }
  const seq = ++aSeq; box.innerHTML = '<div class="miss" style="border-style:solid">探しています…</div>'; $('aQ').blur();
  // 保存した寺社からも探す
  const own = SH().filter(s => (s.n + (s.yo || '') + (s.on || '')).includes(q)).slice(0, 5);
  try {
    const r = /^https?:/i.test(q) || own.length < 5 ? await call('searchShrines', q) : { items: [] };
    if (seq !== aSeq) return;
    ASR = (r.items || []).filter(c => !own.includes(savedOf(c)));
    const via = r.via ? `<div class="src" style="margin-top:8px">${esc(r.via)}</div>` : '';
    if (!own.length && !ASR.length) {
      const man = /^https?:/i.test(q) ? '' : q;
      box.innerHTML = via + `<div class="miss">${esc(r.msg || '「' + q + '」は見つかりませんでした。')}<br><button type="button" class="lnk" data-amanual="${esc(man)}">${man ? '「' + esc(man) + '」を手で入力する' : '手で入力する'}</button></div>`;
      return;
    }
    box.innerHTML = via + `<div class="res">${own.map(s => `<div class="row" data-rs="${esc(s.id)}"><div class="tx"><div class="t1">${esc(s.n)}</div><div class="t2">${esc(kindLb(s.k))}${placeLb(s) ? '・' + esc(placeLb(s)) : ''}</div></div><span class="tag" style="background:var(--surf);color:var(--mute)">保存済み</span></div>`).join('')}${ASR.map((c, i) => { const sv = savedOf(c); return sv ? `<div class="row" data-rs="${esc(sv.id)}"><div class="tx"><div class="t1">${esc(sv.n)}</div><div class="t2">${esc(kindLb(sv.k))}${placeLb(sv) ? '・' + esc(placeLb(sv)) : ''}</div></div><span class="tag" style="background:var(--surf);color:var(--mute)">保存済み</span></div>` : `<div class="row" data-aci="${i}"><div class="tx"><div class="t1">${esc(c.n)}</div><div class="t2">${esc(kindLb(c.k))}・${esc(placeLb(c) || c.desc || '場所不明')}</div></div></div>`; }).join('')}</div>`;
  } catch (err) { if (err.message !== 'AUTH' && seq === aSeq) box.innerHTML = `<div class="miss">${esc(msgOf(err))}</div>`; }
}
document.addEventListener('click', e => { const c = e.target.closest('#s-add [data-rs]'); if (c) { e.stopPropagation(); pickSaved(c.dataset.rs); } }, true);
$('aRes').addEventListener('click', async e => {
  const m = e.target.closest('[data-amanual]'); if (m) { pickCand({ n: m.dataset.amanual }, 'manual'); return; }
  const row = e.target.closest('[data-aci]'); if (!row || row.classList.contains('busy')) return;
  const it = ASR[+row.dataset.aci]; if (!it) return;
  row.classList.add('busy'); const t2 = row.querySelector('.t2'), old = t2.textContent; t2.textContent = 'くわしい情報を調べています…';
  try { pickCand(await call('shrineDetail', it), 'search'); }
  catch (err) { if (err.message !== 'AUTH') toast(msgOf(err)); }
  finally { row.classList.remove('busy'); t2.textContent = old; }
});
$('aManual').onclick = () => pickCand({ n: $('aQ').value.trim() && !/^https?:/i.test($('aQ').value.trim()) ? $('aQ').value.trim() : '' }, 'manual');
function pickSaved(id) {
  const s = shById(id); if (!s) return;
  AF.pick = { id };
  $('aPick').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div><div class="t1" style="font-family:var(--tf);font-size:18px">${esc(s.n)}</div><div style="font-size:12px;color:var(--mute)">${esc(kindLb(s.k))}${placeLb(s) ? '・' + esc(placeLb(s)) : ''}${s.wish ? '・行きたい（記録すると外れます）' : ''}</div></div><button type="button" class="lnk" id="aRe" style="padding:0;min-height:32px;flex:none">選び直す</button></div>`;
  showPick();
}
function pickCand(o, src) {
  AF.pick = { cand: o, src };
  $('aPick').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="src" style="margin:0">${src === 'manual' ? '手で入力（寺社も保存されます）' : '検索結果から自動で入れました（直せます）'}</span><button type="button" class="lnk" id="aRe" style="padding:0;min-height:32px;flex:none">選び直す</button></div>
  <label for="pN" style="margin-top:6px">名前</label><input id="pN" value="${esc(o.n || '')}" maxlength="60" placeholder="寺社の名前">
  <div class="g2" style="margin-top:10px"><div><label for="pK" style="margin-top:0">種類</label><select id="pK">${['神社', '寺', 'その他'].map(k => `<option value="${k}"${k === (o.k || '神社') ? ' selected' : ''}>${kindLb(k)}</option>`).join('')}</select></div><div><label for="pP" style="margin-top:0">都道府県</label><select id="pP">${prefOpts(o.p)}</select></div></div>
  <label for="pA">住所（なくても可）</label><input id="pA" value="${esc(o.a || '')}" maxlength="120" placeholder="市区町村から">
  ${infoHtml(o)}${descHtml(o)}
  <label for="pU">ホームページ（なくても可）</label><input id="pU" type="url" inputmode="url" value="${esc(o.hp || '')}" placeholder="https://（公式サイトの URL）">`;
  showPick();
  if (src === 'manual') setTimeout(() => $('pN').focus(), 60);
}
function showPick() {
  $('aFind').hidden = true; $('aPick').hidden = false; $('aRes').innerHTML = '';
  $('aRe').onclick = () => { AF.pick = null; $('aPick').hidden = true; $('aFind').hidden = false; $('aQ').focus(); };
}

// 保存する
$('addForm').addEventListener('submit', async e => {
  e.preventDefault();
  const err = m => { $('aErr').textContent = m; };
  err('');
  if (!AF.pick) { err('寺社を選んでください'); $('aQ').focus(); return; }
  let shrine = null;
  if (AF.pick.cand) {
    const n = $('pN').value.trim(), hp = okUrl($('pU').value);
    if (!n) { err('寺社の名前を入れてください'); $('pN').focus(); return; }
    if (hp === null) { err('ホームページの URL を確かめてください（https:// から）'); $('pU').focus(); return; }
    shrine = Object.assign({}, AF.pick.cand, { n, k: $('pK').value, p: $('pP').value, a: $('pA').value.trim(), hp, manual: AF.pick.src === 'manual' });
  }
  const d = $('aDate').value; if (!d) { err('参拝日を入れてください'); $('aDate').focus(); return; }
  if (d > today()) { err('参拝日が未来の日付になっています'); $('aDate').focus(); return; }
  for (const [k, r] of AF.rows.entries()) {
    const b = bookById(r.b);
    if (!b) { err('御朱印帳を選んでください（' + (k + 1) + '体目）'); return; }
    const p = Math.round(+r.p);
    if (!r.p && usedPages(b.id).size >= b.pages) { err('「' + b.n + '」は満帳です。御朱印帳の欄で「＋ 新しい御朱印帳を作る」を選んでください（' + (k + 1) + '体目）'); return; }
    if (!(p >= 1 && p <= b.pages)) { err('「' + b.n + '」は 1〜' + b.pages + ' ページです（' + (k + 1) + '体目）'); $('gp' + k).focus(); return; }
  }
  const btn = $('aSave'), items = AF.ph.concat(...AF.rows.map(r => (r.img ? [r.img] : []).concat(r.ex)));
  btn.disabled = true;
  try {
    if (shrine) { btn.textContent = '寺社を保存しています…'; const r = await call('saveShrine', shrine); D = r.data; AF.pick = { id: r.shrine.id }; }
    let n = 0;
    for (const it of items) { btn.textContent = '写真を送っています ' + (++n) + '/' + items.length + '…'; await upload(it); }
    btn.textContent = '記録を保存しています…';
    const before = allG().length;
    const r = await call('saveVisit', { s: AF.pick.id, d, t: $('aTime').value, m: $('aMemo').value.trim(), ph: AF.ph.map(x => x.up), g: AF.rows.map(x => ({ b: x.b, p: Math.round(+x.p), fee: Math.round(+x.fee) || 0, img: x.img ? x.img.up : null, ex: x.ex.map(y => y.up) })) });
    D = r.data; cache();
    const after = allG().length, ms = [];
    for (let k = after; k > before; k--) if (isMile(k)) { ms.push(k + '体目の御朱印'); break; }
    (r.full || []).forEach(nm => ms.push(nm + ' 満帳'));
    resetAdd(); renderAll(); go('home');
    toast('記録しました' + (r.visit.w ? '（' + r.visit.w + '）' : '') + (ms.length ? '。' + ms.join('・') + '、おめでとうございます' : ''));
  } catch (x) { if (x.message !== 'AUTH') err(msgOf(x) + '（入れた内容はそのまま残っています。もう一度「保存する」を押せます）'); }
  finally { btn.disabled = false; btn.textContent = '保存する'; }
});

/* ---- 合言葉の画面 ---- */
function showKey(msg) {
  $('keyErr').textContent = msg || '';
  $('keyIos').hidden = !isIOS || !!(matchMedia('(display-mode: standalone)').matches || navigator.standalone);
  ['ovSet', 'ovBook', 'ovWel', 'ovShrine', 'ovWish'].forEach(id => $(id).classList.remove('on'));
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
