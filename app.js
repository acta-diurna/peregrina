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
function ask(msg, ok, fn, soft) { $('askOk').style.cssText = soft ? '' : 'background:#C8402F;border-color:#C8402F;color:#fff'; $('askMsg').textContent = msg; $('askOk').textContent = ok; $('askBg').classList.add('on'); $('askOk').focus(); $('askOk').onclick = () => { $('askBg').classList.remove('on'); fn(); }; }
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
const SK = [['b', '夜の社', '#141A2E', '#D9B45A'], ['a', '和紙と墨', '#F5EFE3', '#B5322A'], ['c', 'すっきり白', '#FFFFFF', '#D33A2C'], ['d', 'モダン', '#F2F2F0', '#E8432F'], ['dg', 'モダン（黒金）', '#0B0B0B', '#C9A452'], ['e', '雑誌風', '#0E0E0E', '#EDEDED'], ['eg', '雑誌風（黒金）', '#080808', '#D8B866']];
let skin = LS.get('pg.skin') || 'b';
function applySkin(k) {
  if (!SK.some(s => s[0] === k)) k = 'b';
  skin = k; document.documentElement.dataset.skin = k; LS.set('pg.skin', k);
  const c = SK.find(s => s[0] === k)[2]; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = c;
  renderSkins();
}
const skinsHtml = () => SK.map(k => `<button type="button" class="sk${k[0] === skin ? ' on' : ''}" data-skin="${k[0]}"><div class="sw" style="background:${k[2]}"><i></i><i></i><b style="background:${k[3]}"></b></div><div class="nmz">${k[1]}</div></button>`).join('');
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
// 和暦：令和は 2019/5/1 から、平成は 1989/1/8 から（年だけのときはその年の終わりの元号）
const era = (y, m, d) => { const n = y * 1e4 + (m || 12) * 100 + (d || 31); return n >= 20190501 ? ['令和', y - 2018] : n >= 19890108 ? ['平成', y - 1988] : ['昭和', y - 1925]; };
const wyear = (y, m, d, k) => { const [e, n] = era(y, m, d); return e + (n === 1 ? '元' : k ? kn(n) : n) + '年'; };
const wdate = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return wyear(y, m, d) + m + '月' + d + '日'; };
const sdate = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return y + '.' + m + '.' + d; };

/* ---- 画面の切り替え ---- */
const scr = ['home', 'map', 'add', 'book', 'stat'];
function go(n) {
  // 上に重ねた画面が残っていると、移った先が隠れてしまうので閉じる
  document.querySelectorAll('.ov.on:not(.wel)').forEach(o => o.classList.remove('on'));
  // 地図のタブから離れたら、寺社の検索を消す（寺社のページを開いて戻ったときは残す）
  if (n !== 'map' && $('s-map').classList.contains('on') && typeof clearSearch === 'function') clearSearch();
  if (n !== 'add' && $('s-add').classList.contains('on') && AF) { $('aRes').innerHTML = ''; if (AF.edit) AF = null; }
  if (n === 'add') { renderAdd(); if (!$('bulkBody').hidden) { if (!BK.book || !bookById(BK.book)) BK.book = defBook(); renderBulk(); } }
  scr.forEach(k => $('s-' + k).classList.toggle('on', k === n));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.go === n));
  window.scrollTo(0, 0);
  if (n === 'map' && !$('mvPin').hidden) initMap();
}
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
  const n = b.dataset.go;
  // 開いている御朱印帳のタブをもう一度押すと本棚へ。編集の途中で ＋ を押すと新しい記録
  if (n === 'book' && $('s-book').classList.contains('on')) showShelf();
  if (n === 'add' && AF && (AF.edit || AF.nophoto)) resetAdd();
  go(n);
});
const cache = () => { if (D) LS.set('pg.data', JSON.stringify(D)); };

function renderAll() {
  renderHome(); renderShelf(); renderMap(); renderStat(); if ($('ovFind').classList.contains('on')) { renderFindF(); renderFindRes(); } if (AF && $('s-add').classList.contains('on')) renderAdd();
  // 開いている画面も今のデータで描き直す
  if (!$('openView').hidden) { if (bookById(bk.id)) openBook(bk.id, null); else showShelf(); }
  if ($('ovShrine').classList.contains('on')) { if (curSh && shById(curSh)) openShrine(curSh, true); else $('ovShrine').classList.remove('on'); }
  if ($('ovG').classList.contains('on')) { if (curG && findG(curG)) openG(curG, true); else $('ovG').classList.remove('on'); }
  if ($('ovDay').classList.contains('on') && curDay) openDay(curDay, true);
  if ($('ovDays').classList.contains('on')) openDays();
  if ($('ovPlans').classList.contains('on')) openPlans(true);
  if ($('ovPlan').classList.contains('on') && curPlan) openPlan(curPlan, true);
  if ($('ovCal').classList.contains('on')) drawCal();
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
  $('homeBody').innerHTML = pendHtml() + planHome() + (recent.length
    ? `<h2>最近の御朱印 <small>${gs}体</small></h2><div class="strip">${recent.map(o => `<div>${paper(o.v, o.g)}<div class="cap">${esc((shById(o.v.s) || {}).n || '')}<br>${sdate(o.v.d)}</div></div>`).join('')}</div>`
    : (D && D.visits.length || QUEUE.length ? '' : `<div class="empty-home"><b>ようこそ、Peregrina へ</b>まだ御朱印の記録はありません。下の ＋ から記録できます。${books ? '' : '先に御朱印帳のタブで御朱印帳を作っておくと便利です。'}</div>`))
    + rjHome() + wishHome();
  fillPhotos($('homeBody')); fillFc($('homeBody'));
}
const later = (id, icon, title, text) => { $(id).innerHTML = `<span class="ti ti-${icon}"></span><b>${title}</b>${text}`; };
/* ---- 統計（暦年。今年・去年・全期間） ---- */
let stYr = 'this';
const ymd = d => String(d || '').split('-').map(Number);
const WD = '日月火水木金土';
function renderStat() {
  const Y = new Date().getFullYear(), V = D ? D.visits : [];
  const yk = stYr === 'this' ? String(Y) : stYr === 'last' ? String(Y - 1) : 'all';
  yearCard(Y); rjStat(); daysStat(yk);
  $('yrChips').innerHTML = [['this', '今年'], ['last', '去年'], ['all', '全期間']].map(y => `<button type="button" class="chip${y[0] === stYr ? ' on' : ''}" data-yr="${y[0]}" aria-pressed="${y[0] === stYr}">${y[1]}${y[0] !== 'all' ? '（' + (y[0] === 'this' ? Y : Y - 1) + '）' : ''}</button>`).join('');
  const vs = V.filter(v => yk === 'all' || String(v.d).startsWith(yk));
  const S = id => shById(id) || {};
  const gn = vs.reduce((a, v) => a + (v.g || []).length, 0);
  kyoStat(vs);
  const pf = new Set(vs.map(v => S(v.s).p).filter(Boolean));
  const sh = new Set(vs.map(v => v.s));
  $('stFigs').innerHTML = [[vs.length, '参拝'], [gn, '御朱印'], [sh.size, '寺社'], [pf.size + '<small style="font-size:13px;color:var(--mute)"> / 47</small>', '都道府県']].map(f => `<div class="fig3"><b>${f[0]}</b><span>${f[1]}</span></div>`).join('');
  // 棒：今年・去年は月別、全期間は年別（記録のない年も間に入れる）
  let lb, pick;
  if (yk === 'all') {
    const ys = V.map(v => +String(v.d).slice(0, 4)).filter(Boolean);
    const a = Math.min(Y - 4, ...ys), b = Math.max(Y, ...ys);
    lb = Array.from({ length: Math.min(b - a + 1, 30) }, (_, k) => String(b - Math.min(b - a, 29) + k));
    pick = l => V.filter(v => String(v.d).startsWith(l));
  } else {
    lb = Array.from({ length: 12 }, (_, k) => String(k + 1));
    pick = l => vs.filter(v => ymd(v.d)[1] === +l);
  }
  const vals = lb.map(l => pick(l).length), gv = lb.map(l => pick(l).reduce((a, v) => a + (v.g || []).length, 0));
  const mx = Math.max(1, ...vals, ...gv);
  $('stBarT').textContent = (yk === 'all' ? '年別' : '月別') + 'の参拝と御朱印';
  $('stMax').textContent = vs.length ? 'いちばん多い月：参拝 ' + Math.max(...vals) + '回' : '';
  const h = n => n ? `style="height:${Math.max(4, Math.round(n / mx * 85))}%"` : '';
  $('bars').innerHTML = vals.map((n, k) => `<div title="${lb[k]}${yk === 'all' ? '年' : '月'} 参拝 ${n}・御朱印 ${gv[k]}"><i class="${n ? '' : 'z'}" ${h(n)}></i><i class="g2b${gv[k] ? '' : ' z'}" ${h(gv[k])}></i></div>`).join('');
  $('bx').innerHTML = lb.map((l, k) => `<span>${yk !== 'all' || lb.length <= 8 ? l : k % 2 ? '' : "'" + l.slice(2)}</span>`).join('');
  // 都道府県
  $('stPref').textContent = pf.size + ' / 47';
  const cnt = {}; vs.forEach(v => { const p = S(v.s).p || '不明'; cnt[p] = (cnt[p] || 0) + 1; });
  const rk = Object.entries(cnt).sort((a, b) => b[1] - a[1] || PREFS.indexOf(a[0]) - PREFS.indexOf(b[0])).slice(0, 8), m2 = Math.max(1, ...rk.map(r => r[1]));
  $('prefRank').innerHTML = rk.length ? rk.map(r => `<div class="hb2"><span>${esc(r[0])}</span><div class="tr"><i style="width:${Math.round(r[1] / m2 * 100)}%"></i></div><b>${r[1]}</b></div>`).join('') : '<p class="note">まだありません。</p>';
  // 神社とお寺（そのほかは数に入れて、ラベルにだけ出す）
  const jn = vs.filter(v => S(v.s).k === '神社').length, tr = vs.filter(v => S(v.s).k === '寺').length, ot = vs.length - jn - tr, tot = Math.max(1, vs.length);
  $('split').innerHTML = vs.length ? `<i style="width:${jn / tot * 100}%"></i><i style="width:${tr / tot * 100}%"></i>` : '';
  $('splitLb').innerHTML = `<span>神社 ${jn}回</span>${ot ? `<span>そのほか ${ot}回</span>` : ''}<span>お寺 ${tr}回</span>`;
  // よく行く寺社
  const sc = {}; vs.forEach(v => { sc[v.s] = (sc[v.s] || 0) + 1; });
  const sr = Object.entries(sc).filter(r => shById(r[0])).sort((a, b) => b[1] - a[1]).slice(0, 5), m3 = Math.max(1, ...sr.map(r => r[1]));
  $('shRank').innerHTML = sr.length ? sr.map((r, k) => `<div class="hb2" data-sh="${esc(r[0])}" role="button" tabindex="0" style="cursor:pointer;grid-template-columns:8em minmax(0,1fr) 2.6em"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${k + 1}. ${esc(S(r[0]).n)}</span><div class="tr"><i style="width:${Math.round(r[1] / m3 * 100)}%"></i></div><b>${r[1]}回</b></div>`).join('') : '<p class="note">まだありません。</p>';
  // 曜日と季節
  const wd = [0, 0, 0, 0, 0, 0, 0], ss = [0, 0, 0, 0];
  vs.forEach(v => { const [y, m, d] = ymd(v.d); if (!y) return; wd[new Date(y, m - 1, d).getDay()]++; ss[m >= 3 && m <= 5 ? 0 : m >= 6 && m <= 8 ? 1 : m >= 9 && m <= 11 ? 2 : 3]++; });
  const wmx = Math.max(1, ...wd), smx = Math.max(1, ...ss);
  $('wkGrid').innerHTML = WD.split('').map((c, k) => `<div><div class="c" style="--a:${Math.round(wd[k] / wmx * 70)}">${wd[k]}</div>${c}</div>`).join('');
  $('ssGrid').innerHTML = ['春 3–5月', '夏 6–8月', '秋 9–11月', '冬 12–2月'].map((c, k) => `<div><div class="c" style="--a:${Math.round(ss[k] / smx * 70)};aspect-ratio:2/1">${ss[k]}</div>${c}</div>`).join('');
  const wtop = Math.max(...wd), stop = Math.max(...ss);
  $('wkNote').textContent = vs.length ? 'いちばん多いのは' + wd.map((n, k) => n === wtop ? WD[k] : '').filter(Boolean).join('・') + '曜日、季節は' + ['春', '夏', '秋', '冬'].filter((_, k) => ss[k] === stop).join('・') + '。' : 'この期間の参拝はまだありません。';
}
/* ---- 霊場・巡礼 ---- */
// 組み込みの霊場は reijo.js（window.REIJO。tools/make-reijo.js で作る）。札所は [番号, 名前, 緯度, 経度, 都道府県, Wikidata]
// 設定は D.rj（on：一覧に出す霊場、my：自分で作った霊場、link：札所と寺社を手で結んだもの）。まだ設定がなければ関東の霊場を出す
const RJB = () => (window.REIJO || []).map(r => ({ id: r.id, n: r.n, area: r.area, sub: r.sub, k: r.k, stops: r.stops.map(s => ({ no: s[0], n: s[1], lat: s[2], lon: s[3], p: s[4], key: s[5] })) }));
const RJS = () => { const x = (D && D.rj) || {}, off = x.off || [], on = (x.on || []).slice(); RJB().forEach(r => { if (r.area === 'kanto' && !on.includes(r.id) && !off.includes(r.id)) on.push(r.id); }); return { on, off, my: x.my || [], link: x.link || {} }; };
function rjAll() {
  const my = RJS().my.map(m => ({ id: m.id, n: m.n, area: 'my', sub: '自分で作った霊場', my: true, k: 'その他', stops: m.stops.map(([no, sid]) => { const s = shById(sid) || {}; return { no, n: s.n || '（消した寺社）', lat: s.lat == null ? null : s.lat, lon: s.lon == null ? null : s.lon, p: s.p || '', key: sid, sid }; }) }));
  return RJB().concat(my);
}
const rjOn = () => { const on = RJS().on, all = rjAll(); return on.map(id => all.find(r => r.id === id)).filter(Boolean); };
const rjNorm = s => String(s || '').replace(/[\s　]/g, '').replace(/[（(].*?[)）]/g, '').replace(/^(一之宮|一宮)/, '');
// 札所 → 保存した寺社：手で結んだもの → 自分の霊場 → Wikidata の番号 → 名前が似ていて 500m 以内（位置がなければ名前と都道府県）
function stopShrine(r, st) {
  const lk = RJS().link[r.id + '|' + st.key];
  if (lk === '') return null;
  if (lk) return shById(lk) || null;
  if (st.sid) return shById(st.sid) || null;
  const all = SH(), q = all.find(s => s.qid && s.qid === st.key);
  if (q) return q;
  const a = rjNorm(st.n);
  if (a.length < 2) return null;
  return all.find(s => { const b = rjNorm(s.n); if (b.length < 2 || !(b.includes(a) || a.includes(b))) return false; if (st.lat != null && s.lat != null) return meters(s, st) < 500; return !!(st.p && s.p === st.p); }) || null;
}
const firstVisit = sid => { let d = ''; (D ? D.visits : []).forEach(v => { if (v.s === sid && (!d || v.d < d)) d = v.d; }); return d; };
// 進み具合：番号ごとに数える（一宮のように1つの国に2社あるときは、どちらか行けば済み）
function rjProg(r) {
  const nos = [], by = {};
  const rows = r.stops.map(st => { const sh = stopShrine(r, st), d = sh ? firstVisit(sh.id) : ''; const x = Object.assign({}, st, { sh, d }); if (!by[st.no]) { by[st.no] = []; nos.push(st.no); } by[st.no].push(x); return x; });
  const doneNos = nos.filter(no => by[no].some(x => x.d));
  const dn = rows.filter(x => x.d), dates = dn.map(x => x.d).sort(), last = dn.slice().sort((a, b) => a.d < b.d ? 1 : -1)[0];
  const sids = [...new Set(rows.filter(x => x.sh).map(x => x.sh.id))];
  const gN = (D ? D.visits : []).filter(v => sids.includes(v.s)).reduce((a, v) => a + (v.g || []).length, 0);
  return { rows, total: nos.length, done: doneNos.length, first: dates[0] || '', last, next: nos.find(no => !doneNos.includes(no)), by, gN, doneNos };
}
const rjSnap = () => { const o = {}; try { rjOn().forEach(r => o[r.id] = rjProg(r).done); } catch (e) { } return o; };
// 増えた霊場：結願（fin。おめでとうに入れる）と進み具合（prog）
function rjDiff(before) {
  const out = { fin: [], prog: [] };
  try { rjOn().forEach(r => { const p = rjProg(r), b = before[r.id] || 0; if (p.done > b) (p.done === p.total ? out.fin : out.prog).push(p.done === p.total ? r.n + ' 結願' : r.n + ' ' + p.done + ' / ' + p.total); }); } catch (e) { }
  return out;
}
const unitOf = r => r.id.startsWith('ichi') ? '国' : 'か所';
const noLb = (r, no) => /^\d+$/.test(no) ? '第' + no + '番' : no + (r.id.startsWith('ichi') ? '国' : '');
function rjCard(r, p) {
  const pct = p.total ? Math.round(p.done / p.total * 100) : 0, fin = p.total && p.done === p.total;
  const nx = p.next != null ? p.by[p.next][0] : null;
  const sub = fin ? '結願 ' + sdate(p.last.d) : p.done ? 'あと ' + (p.total - p.done) + unitOf(r) + (nx ? '・次は ' + noLb(r, p.next) + ' ' + nx.n : '') : nx ? '最初は ' + noLb(r, p.next) + ' ' + nx.n : '';
  return `<button type="button" class="rjc${p.done && !fin ? ' on' : ''}" data-rj="${esc(r.id)}"><span class="rjh"><span>${esc(r.n)}</span>${fin ? '<span class="tag ok">結願</span>' : `<b>${p.done} / ${p.total}</b>`}</span>
    <span class="rjbar"><i style="width:${pct}%"></i></span><small>${esc(sub)}</small></button>`;
}
// 統計の画面：巡り中を上に、3つまで
function rjStat() {
  const L = rjOn().map(r => [r, rjProg(r)]);
  const rank = p => p.done && p.done < p.total ? 2 : p.done ? 0 : 1;
  L.sort((a, b) => rank(b[1]) - rank(a[1]) || b[1].done / b[1].total - a[1].done / a[1].total);
  $('stRj').innerHTML = L.length ? L.slice(0, 3).map(x => rjCard(x[0], x[1])).join('') : '<p class="note">霊場を追加すると、ここに進み具合が出ます。</p>';
}
$('stRj').addEventListener('click', e => { const b = e.target.closest('[data-rj]'); if (b) openRj('one', b.dataset.rj); });
$('rjAll').onclick = () => openRj('list');
const RV = { v: 'list', id: '', f: 'all', sort: 'no', q: '', mk: null, here: null, st: '', lq: '' };
function openRj(v, id) { RV.v = v; if (id) RV.id = id; if (v === 'one') RV.sort = 'no'; renderRj(); $('ovRj').classList.add('on'); $('ovRj').scrollTop = 0; }
async function saveRj(ch, msg) {
  const cur = RJS(), x = Object.assign({ on: cur.on, off: cur.off, my: cur.my, link: cur.link }, ch);
  if (ch.on) x.off = cur.off.filter(id => !ch.on.includes(id)).concat(cur.on.filter(id => !ch.on.includes(id) && !/^m/.test(id)));
  try { const r = await call('saveReijo', x); D = r.data; cache(); renderAll(); renderRj(); if (msg) toast(msg); return true; }
  catch (e) { if (e.message !== 'AUTH') toast(msgOf(e)); return false; }
}
// 入力欄を描き直しても、打っている場所を残す
function keepInput(id, fn) { const i = $(id); i.oninput = e => { fn(e.target.value); const pos = e.target.selectionStart; renderRj(); const j = $(id); j.focus(); try { j.setSelectionRange(pos, pos); } catch (_) { } }; }
function renderRj() {
  const head = t => `<div class="ovh"><button class="ib" id="rjBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><div class="ovt" style="flex:1">${esc(t)}</div></div>`;
  const box = $('rjBody');
  if (RV.v === 'list') {
    const L = rjOn().map(r => [r, rjProg(r)]);
    const go = L.filter(x => x[1].done && x[1].done < x[1].total), fin = L.filter(x => x[1].total && x[1].done === x[1].total), not = L.filter(x => !x[1].done);
    const sec = (t, a) => a.length ? `<div class="rjsec">${t}</div>` + a.map(x => rjCard(x[0], x[1])).join('') : '';
    box.innerHTML = head('霊場・巡礼') + `<div class="chips" style="margin-top:4px">${[['all', 'すべて'], ['go', '巡り中'], ['fin', '結願']].map(c => `<button type="button" class="chip${RV.f === c[0] ? ' on' : ''}" data-rf="${c[0]}">${c[1]}</button>`).join('')}</div>
      ${RV.f !== 'fin' ? sec('巡り中', go) : ''}${RV.f !== 'go' ? sec('結願', fin) : ''}${RV.f === 'all' ? sec('まだ', not) : ''}
      ${!L.length ? '<p class="note">一覧に出している霊場はありません。</p>' : RV.f === 'go' && !go.length ? '<p class="note">巡り中の霊場はありません。</p>' : RV.f === 'fin' && !fin.length ? '<p class="note">結願した霊場はまだありません。</p>' : ''}
      <button type="button" class="rjadd" id="rjAdd"><span class="ti ti-plus"></span> 霊場を追加（関東の外・自分で作る）</button>
      <p class="note">札所の一覧は Wikidata と Wikipedia から作りました。参拝を記録した寺社が札所と同じなら「済」になります。違う寺社と思われているときは、霊場を開いて札所を押すと、どの寺社か選び直せます。</p>`;
  } else if (RV.v === 'one') {
    const r = rjAll().find(x => x.id === RV.id);
    if (!r) { RV.v = 'list'; return renderRj(); }
    const p = rjProg(r), pct = p.total ? p.done / p.total : 0, C = 2 * Math.PI * 22, on = RJS().on.includes(r.id);
    let rows = p.rows.slice();
    if (RV.sort === 'not') rows = rows.filter(x => !p.doneNos.includes(x.no));
    if (RV.sort === 'near' && RV.here) rows = rows.filter(x => x.lat != null).sort((a, b) => meters(RV.here, a) - meters(RV.here, b));
    box.innerHTML = head(r.n) + `<div class="note" style="margin:-2px 0 8px">${esc(r.sub || '')}</div>
      <div class="rjtop"><svg width="58" height="58" viewBox="0 0 58 58" aria-hidden="true"><circle cx="29" cy="29" r="22" fill="none" stroke="var(--hline)" stroke-width="7"/><circle cx="29" cy="29" r="22" fill="none" stroke="var(--acc)" stroke-width="7" stroke-dasharray="${(C * pct).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 29 29)"/><text x="29" y="33" text-anchor="middle" font-size="12" fill="currentColor">${Math.round(pct * 100)}%</text></svg>
      <div><div><b class="rjbig">${p.done}</b> / ${p.total} ${unitOf(r)}${p.done === p.total && p.total ? ' <span class="tag ok">結願</span>' : ''}</div><div class="note" style="margin:0">${p.first ? 'はじめ ' + sdate(p.first) + '・' : ''}御朱印 ${p.gN}体</div></div></div>
      ${rjMap(r, p)}
      <div class="chips">${[['no', '番号順'], ['not', 'まだの所'], ['near', '近い順']].map(c => `<button type="button" class="chip${RV.sort === c[0] ? ' on' : ''}" data-rs="${c[0]}">${c[1]}</button>`).join('')}</div>
      ${RV.sort === 'near' && !RV.here ? '<p class="note">今の場所を調べています…</p>' : ''}
      <div class="rjl">${rows.map(x => { const dn = !!x.d, sh = x.sh; return `<div class="rjr" data-st="${esc(x.key)}" role="button" tabindex="0"><span class="rjno${dn ? ' on' : ''}">${esc(/^\d+$/.test(x.no) ? x.no : x.no.slice(0, 2))}</span><div class="tx"><div>${esc(x.n)}</div><small>${esc([x.p, dn ? sdate(x.d) : sh ? '保存済み・まだ' : 'まだ', RV.sort === 'near' && RV.here && x.lat != null ? (meters(RV.here, x) / 1000).toFixed(1) + 'km' : ''].filter(Boolean).join('・'))}</small></div>
        ${dn ? '<span class="tag ok">済</span>' : sh && sh.wish ? '<span class="tag"><span class="ti ti-star"></span> 行きたい寺社</span>' : r.my ? '' : `<button type="button" class="tag tb" data-sw="${esc(x.key)}">行きたい寺社に追加</button>`}</div>`; }).join('') || '<p class="note">まだの所はありません。</p>'}</div>
      ${p.done < p.total && !r.my ? '<button type="button" class="btn" id="rjWishAll" style="width:100%;margin-top:12px"><span class="ti ti-star"></span> まだの所を全部、行きたい寺社に追加</button>' : ''}
      ${r.my ? '<div class="g2" style="margin-top:12px"><button type="button" class="btn" id="rjEdit"><span class="ti ti-pencil"></span> 編集</button><button type="button" class="btn dng" id="rjDel"><span class="ti ti-trash"></span> この霊場を消す</button></div>' : on ? '<button type="button" class="lnk" id="rjOff" style="width:100%;margin-top:10px">この霊場を一覧から外す（記録は消えません）</button>' : '<button type="button" class="btn pri" id="rjOn" style="width:100%;margin-top:10px">この霊場を一覧に入れる</button>'}`;
  } else if (RV.v === 'add') {
    const on = RJS().on, q = RV.q.trim(), hit = r => !q || (r.n + r.sub).includes(q);
    const item = r => { const d = rjProg(r).done; return `<div class="rjr"><div class="tx"><div>${esc(r.n)}</div><small>${esc(r.sub || '')}・${new Set(r.stops.map(s => s.no)).size}${unitOf(r)}${d ? '・行った札所 ' + d : ''}</small></div>${on.includes(r.id) ? `<button type="button" class="tag tb" data-rj="${esc(r.id)}">入っています</button>` : `<button type="button" class="tag tb" data-ron="${esc(r.id)}">＋ 追加</button>`}</div>`; };
    const B = RJB().filter(hit), off = RJS().my.filter(m => !on.includes(m.id));
    box.innerHTML = head('霊場を追加') + `<div class="fm"><input id="rjQ" value="${esc(RV.q)}" placeholder="霊場の名前で探す" aria-label="霊場の名前で探す"></div>
      <div class="rjsec">関東（最初から入っています）</div><div class="rjl">${B.filter(r => r.area === 'kanto').map(item).join('') || '<p class="note">見つかりません。</p>'}</div>
      <div class="rjsec">関東の外（行くときに追加）</div><div class="rjl">${B.filter(r => r.area === 'out').map(item).join('') || '<p class="note">見つかりません。</p>'}</div>
      <div class="rjsec">自分で作る</div>${off.length ? '<div class="rjl">' + rjAll().filter(r => r.my && !on.includes(r.id)).map(item).join('') + '</div>' : ''}<button type="button" class="rjadd" id="rjMake"><span class="ti ti-plus"></span> 保存した寺社から霊場を作る（七福神めぐりなど）</button>
      <p class="note">「行った札所」は、もう参拝の記録がある札所の数です。追加すると、その分は最初から済みになります。ここにない霊場は、自分で作ってください。</p>`;
    keepInput('rjQ', v => RV.q = v);
  } else if (RV.v === 'make') {
    const M = RV.mk, q = (M.q || '').trim();
    const cand = SH().filter(s => !M.stops.includes(s.id) && (!q || (s.n + (s.yo || '')).includes(q))).slice(0, 30);
    box.innerHTML = head(M.id ? '霊場を編集' : '霊場を作る') + `<div class="fm"><label for="rjN">名前</label><input id="rjN" value="${esc(M.n)}" maxlength="40" placeholder="川越七福神めぐり"></div>
      <div class="rjsec">札所（上から 1番、2番…）</div>
      <div class="rjl">${M.stops.map((id, i) => { const s = shById(id) || { n: '（消した寺社）' }; return `<div class="rjr"><span class="rjno">${i + 1}</span><div class="tx">${esc(s.n)}</div><button type="button" class="ib" data-mu="${i}" aria-label="上へ"${i ? '' : ' disabled'}><span class="ti ti-arrow-up"></span></button><button type="button" class="ib" data-mx="${i}" aria-label="外す"><span class="ti ti-x"></span></button></div>`; }).join('') || '<p class="note">下の保存した寺社から選んでください。</p>'}</div>
      <div class="rjsec">保存した寺社から選ぶ</div>
      <div class="fm"><input id="rjMQ" value="${esc(M.q || '')}" placeholder="寺社の名前で探す" aria-label="寺社の名前で探す"></div>
      <div class="rjl">${cand.map(s => `<button type="button" class="rjr" data-ma="${esc(s.id)}"><span class="ti ti-plus" style="color:var(--acc)"></span><div class="tx"><div>${esc(s.n)}</div><small>${esc(placeLb(s))}</small></div></button>`).join('') || '<p class="note">見つかりません。地図の画面で寺社を保存すると選べます。</p>'}</div>
      <button type="button" class="btn pri" id="rjMSave" style="width:100%;margin-top:14px">保存する</button>`;
    $('rjN').oninput = e => M.n = e.target.value;
    keepInput('rjMQ', v => M.q = v);
  } else if (RV.v === 'link') {
    const r = rjAll().find(x => x.id === RV.id), st = r && r.stops.find(s => s.key === RV.st);
    if (!st) { RV.v = 'one'; return renderRj(); }
    const cur = stopShrine(r, st), q = (RV.lq || '').trim();
    const L = SH().filter(s => !q || (s.n + (s.yo || '')).includes(q)).map(s => ({ s, m: st.lat != null && s.lat != null ? meters(s, st) : null })).sort((a, b) => (a.m == null) - (b.m == null) || a.m - b.m).slice(0, 30);
    box.innerHTML = head(noLb(r, st.no) + ' ' + st.n) + `<p class="note">${esc(r.n)}の${esc(noLb(r, st.no))}がどの寺社か、保存した寺社から選びます。${cur ? '今は「' + esc(cur.n) + '」になっています。' : '今はどの寺社にもなっていません。'}</p>
      ${cur ? '<div class="g2"><button type="button" class="btn" id="rjOpen">寺社のページを開く</button><button type="button" class="btn" id="rjUnlink">この寺社ではない</button></div>' : r.my ? '' : '<button type="button" class="btn pri" id="rjSaveSt" style="width:100%"><span class="ti ti-star"></span> この札所を寺社として保存して行きたい寺社に追加</button>'}
      <div class="rjsec">保存した寺社から選ぶ${st.lat != null ? '（近い順）' : ''}</div>
      <div class="fm"><input id="rjLQ" value="${esc(RV.lq || '')}" placeholder="寺社の名前で探す" aria-label="寺社の名前で探す"></div>
      <div class="rjl">${L.map(x => `<button type="button" class="rjr" data-lk="${esc(x.s.id)}"><div class="tx"><div>${esc(x.s.n)}</div><small>${esc([placeLb(x.s), x.m != null ? (x.m < 1000 ? x.m + 'm' : (x.m / 1000).toFixed(1) + 'km') : ''].filter(Boolean).join('・'))}</small></div>${cur && cur.id === x.s.id ? '<span class="tag ok">今の寺社</span>' : ''}</button>`).join('') || '<p class="note">見つかりません。</p>'}</div>`;
    keepInput('rjLQ', v => RV.lq = v);
  }
  $('rjBack').onclick = () => {
    if (RV.v === 'one' || RV.v === 'add') RV.v = 'list';
    else if (RV.v === 'make') RV.v = RV.mk && RV.mk.id ? 'one' : 'add';
    else if (RV.v === 'link') RV.v = 'one';
    else { $('ovRj').classList.remove('on'); return; }
    renderRj(); $('ovRj').scrollTop = 0;
  };
}
// 札所の位置を、霊場の範囲に合わせた小さな図に（地図の絵は使わない。済みは朱、まだは灰色）
function rjMap(r, p) {
  const pts = p.rows.filter(x => x.lat != null);
  if (pts.length < 2) return '';
  const la = pts.map(x => x.lat), lo = pts.map(x => x.lon), k = Math.cos((Math.min(...la) + Math.max(...la)) / 2 * Math.PI / 180);
  const x0 = Math.min(...lo) * k, x1 = Math.max(...lo) * k, y0 = Math.min(...la), y1 = Math.max(...la), W = 320, H = 180, pad = 12;
  const s = Math.min((W - pad * 2) / Math.max(1e-6, x1 - x0), (H - pad * 2) / Math.max(1e-6, y1 - y0));
  const ox = (W - (x1 - x0) * s) / 2, oy = (H - (y1 - y0) * s) / 2;
  const P = x => [ox + (x.lon * k - x0) * s, H - (oy + (x.lat - y0) * s)];
  const seq = p.rows.filter(x => x.lat != null && /^\d+$/.test(x.no)).map(P);
  return `<svg class="rjmap" viewBox="0 0 ${W} ${H}" role="img" aria-label="札所の位置。済みは朱、まだは灰色">${seq.length > 1 ? `<polyline points="${seq.map(q => q.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--hline)" stroke-width="1.2"/>` : ''}${pts.filter(x => !x.d).concat(pts.filter(x => x.d)).map(x => { const [cx, cy] = P(x); return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${x.d ? 5 : 4}" fill="${x.d ? '#c0463a' : '#8a8f9e'}"><title>${esc(noLb(r, x.no) + ' ' + x.n)}</title></circle>`; }).join('')}</svg>`;
}
// 札所を寺社として保存する（行きたいに入れるとき）。Wikidata の番号があれば、くわしい情報も取りに行く
async function saveStop(st, r) {
  let det = { n: st.n, k: r.k || 'その他', p: st.p, lat: st.lat, lon: st.lon, qid: /^Q\d+$/.test(st.key) ? st.key : '' };
  if (det.qid) { try { const x = await call('shrineDetail', { qid: det.qid, n: st.n, k: det.k, p: st.p, lat: st.lat, lon: st.lon }); if (x && !x.error) det = Object.assign({}, det, x, { qid: det.qid }); } catch (e) { if (e.message === 'AUTH') throw e; } }
  det.n = det.n || st.n; if (det.lat == null) { det.lat = st.lat; det.lon = st.lon; }
  const x = await call('saveShrine', Object.assign({}, det, { manual: !det.osm && !det.qid }));
  if (x.error) throw new Error(x.error);
  D = x.data; return x.shrine;
}
async function wishStop(r, st) {
  let sh = stopShrine(r, st);
  if (!sh) sh = await saveStop(st, r);
  if (!sh.wish) { const x = await call('setWish', sh.id, {}); if (x.error) throw new Error(x.error); D = x.data; sh = x.shrine; }
  cache(); return sh;
}
$('rjBody').addEventListener('click', async e => {
  const t = e.target.closest('[data-rf],[data-rj],[data-rs],[data-sw],[data-st],[data-ron],[data-mu],[data-mx],[data-ma],[data-lk],#rjAdd,#rjMake,#rjWishAll,#rjOn,#rjOff,#rjEdit,#rjDel,#rjMSave,#rjOpen,#rjUnlink,#rjSaveSt');
  if (!t || t.disabled) return;
  const d = t.dataset, r = rjAll().find(x => x.id === RV.id);
  if (d.rf) { RV.f = d.rf; renderRj(); }
  else if (d.rj) { openRj('one', d.rj); }
  else if (d.rs) {
    RV.sort = d.rs; renderRj();
    if (d.rs === 'near' && !RV.here) {
      if (!navigator.geolocation) { toast('今の場所がわかりません'); RV.sort = 'no'; renderRj(); return; }
      navigator.geolocation.getCurrentPosition(p => { RV.here = { lat: p.coords.latitude, lon: p.coords.longitude }; renderRj(); }, () => { toast('今の場所がわかりませんでした'); RV.sort = 'no'; renderRj(); }, { timeout: 10000, maximumAge: 300000 });
    }
  }
  else if (d.sw) {
    const st = r.stops.find(s => s.key === d.sw); t.disabled = true; t.textContent = '入れています…';
    try { const sh = await wishStop(r, st); renderAll(); renderRj(); toast('「' + sh.n + '」を行きたい寺社に追加しました'); } catch (x) { if (x.message !== 'AUTH') toast(msgOf(x)); renderRj(); }
  }
  else if (d.st) { RV.v = 'link'; RV.st = d.st; RV.lq = ''; renderRj(); $('ovRj').scrollTop = 0; }
  else if (t.id === 'rjAdd') { RV.v = 'add'; RV.q = ''; renderRj(); $('ovRj').scrollTop = 0; }
  else if (d.ron) { const nm = (rjAll().find(x => x.id === d.ron) || {}).n; await saveRj({ on: RJS().on.concat(d.ron) }, '「' + nm + '」を追加しました'); }
  else if (t.id === 'rjOn') { await saveRj({ on: RJS().on.concat(r.id) }, '一覧に入れました'); }
  else if (t.id === 'rjOff') ask('「' + r.n + '」を一覧から外します。参拝の記録は消えません。あとで「霊場を追加」から戻せます。', '外す', async () => { if (await saveRj({ on: RJS().on.filter(x => x !== r.id) }, '一覧から外しました')) { RV.v = 'list'; renderRj(); } });
  else if (t.id === 'rjWishAll') {
    const p = rjProg(r), todo = p.rows.filter(x => !p.doneNos.includes(x.no) && !(x.sh && x.sh.wish));
    if (!todo.length) { toast('まだの所は、もう全部行きたい寺社に入っています'); return; }
    const nw = todo.filter(x => !x.sh).length;
    ask('まだの ' + todo.length + unitOf(r).replace('国', 'か所') + 'を行きたい寺社に追加します。' + (nw ? 'そのうち ' + nw + 'か所はまだ保存していないので、寺社として保存します（1か所に数秒かかります）。' : ''), '入れる', async () => {
      const b = $('rjWishAll'); let n = 0;
      if (b) b.disabled = true;
      try { for (const x of todo) { n++; const bb = $('rjWishAll'); if (bb) bb.textContent = '入れています ' + n + ' / ' + todo.length + '…'; await wishStop(r, x); } toast(todo.length + 'か所を行きたい寺社に追加しました'); }
      catch (x) { if (x.message !== 'AUTH') toast((n > 1 ? (n - 1) + 'か所は入れました。' : '') + msgOf(x)); }
      renderAll(); renderRj();
    });
  }
  else if (t.id === 'rjMake') { RV.mk = { n: '', stops: [], q: '' }; RV.v = 'make'; renderRj(); $('ovRj').scrollTop = 0; }
  else if (t.id === 'rjEdit') { const m = RJS().my.find(x => x.id === r.id); RV.mk = { id: m.id, n: m.n, stops: m.stops.map(x => x[1]), q: '' }; RV.v = 'make'; renderRj(); $('ovRj').scrollTop = 0; }
  else if (t.id === 'rjDel') ask('「' + r.n + '」を消します。参拝の記録と寺社は消えません。', '消す', async () => { if (await saveRj({ my: RJS().my.filter(x => x.id !== r.id), on: RJS().on.filter(x => x !== r.id) }, '霊場を消しました')) { RV.v = 'list'; renderRj(); } });
  else if (d.mu) { const M = RV.mk.stops, i = +d.mu; [M[i - 1], M[i]] = [M[i], M[i - 1]]; renderRj(); }
  else if (d.mx) { RV.mk.stops.splice(+d.mx, 1); renderRj(); }
  else if (d.ma) { RV.mk.stops.push(d.ma); renderRj(); }
  else if (t.id === 'rjMSave') {
    const M = RV.mk; if (!M.n.trim()) { toast('名前を入れてください'); $('rjN').focus(); return; }
    if (!M.stops.length) { toast('札所にする寺社を選んでください'); return; }
    const one = { id: M.id || '', n: M.n.trim(), stops: M.stops.map((id, i) => [String(i + 1), id]) };
    const keep = RJS().my.map(x => x.id), my = M.id ? RJS().my.map(x => x.id === M.id ? one : x) : RJS().my.concat(one);
    t.disabled = true;
    if (await saveRj({ my }, M.id ? '保存しました' : '「' + one.n + '」を作りました')) { const nw = RJS().my.find(x => !keep.includes(x.id)); RV.id = M.id || (nw && nw.id) || RV.id; RV.v = 'one'; renderRj(); $('ovRj').scrollTop = 0; }
    else t.disabled = false;
  }
  else if (d.lk) { const link = Object.assign({}, RJS().link, { [RV.id + '|' + RV.st]: d.lk }); if (await saveRj({ link }, 'この寺社にしました')) { RV.v = 'one'; renderRj(); } }
  else if (t.id === 'rjUnlink') { const link = Object.assign({}, RJS().link, { [RV.id + '|' + RV.st]: '' }); if (await saveRj({ link }, 'この札所の寺社を外しました')) { RV.v = 'one'; renderRj(); } }
  else if (t.id === 'rjOpen') { const st = r.stops.find(s => s.key === RV.st), sh = st && stopShrine(r, st); if (sh) openShrine(sh.id); }
  else if (t.id === 'rjSaveSt') {
    const st = r.stops.find(s => s.key === RV.st); t.disabled = true; t.textContent = '保存しています…';
    try { const sh = await wishStop(r, st); renderAll(); RV.v = 'one'; renderRj(); toast('「' + sh.n + '」を保存して、行きたい寺社に追加しました'); } catch (x) { if (x.message !== 'AUTH') toast(msgOf(x)); renderRj(); }
  }
});
// 寺社のページ：入っている霊場（一覧に出していない霊場も）
function rjOfShrine(id) {
  const hits = [];
  rjAll().forEach(r => r.stops.forEach(st => { const sh = stopShrine(r, st); if (sh && sh.id === id) hits.push([r, st]); }));
  if (!hits.length) return '';
  const dn = !!firstVisit(id), on = RJS().on;
  return '<h2>霊場</h2><div class="rjl">' + hits.map(([r, st]) => `<button type="button" class="rjr" data-orj="${esc(r.id)}"><div class="tx"><div>${esc(r.n)} ${esc(noLb(r, st.no))}</div>${on.includes(r.id) ? '' : '<small>一覧に出していない霊場</small>'}</div>${dn ? '<span class="tag ok">済</span>' : '<span class="tag">まだ</span>'}</button>`).join('') + '</div>';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-orj]'); if (b) openRj('one', b.dataset.orj); });

// ホーム：巡り中の霊場（2つまで。押すと霊場の画面）
document.addEventListener('click', e => { if (e.target.closest('[data-gomap]')) go('map'); });
function rjHome() {
  let L = [];
  try { L = rjOn().map(r => [r, rjProg(r)]).filter(x => x[1].done && x[1].done < x[1].total).sort((a, b) => b[1].done / b[1].total - a[1].done / a[1].total).slice(0, 2); } catch (e) { return ''; }
  if (!L.length) return '';
  return '<h2>巡り中の霊場 <small><button type="button" class="lnk" data-orjl="1" style="padding:0;min-height:0">すべて</button></small></h2>' + L.map(([r, p]) => { const nx = p.next != null ? p.by[p.next][0] : null; return `<button type="button" class="rjc" data-orj="${esc(r.id)}"><span class="rjh"><span>${esc(r.n)}</span><b>${p.done} / ${p.total}</b></span><span class="rjbar"><i style="width:${Math.round(p.done / p.total * 100)}%"></i></span><small>${nx ? '次は ' + esc(noLb(r, p.next) + ' ' + nx.n) : ''}</small></button>`; }).join('');
}
document.addEventListener('click', e => { if (e.target.closest('[data-orjl]')) openRj('list'); });

/* ---- 年のふりかえり ---- */
// 統計の上：12月は今年のふりかえりを大きく。記録のある前の年は小さいボタンで
function yearCard(Y) {
  const V = D ? D.visits : [], ys = [...new Set(V.map(v => +String(v.d).slice(0, 4)).filter(Boolean))].sort((a, b) => b - a);
  const dec = new Date().getMonth() === 11 && ys.includes(Y), past = ys.filter(y => y < Y);
  $('yrCard').innerHTML = (dec ? `<button type="button" class="yrbig" data-yv="${Y}"><span class="ti ti-sparkles"></span><span><b>${Y}年のふりかえり</b><small>今年の参拝と御朱印をまとめました</small></span><span class="ti ti-chevron-right"></span></button>` : '')
    + (past.length ? `<div class="chips" style="margin-top:6px"><span style="font-size:12px;color:var(--mute);align-self:center">ふりかえり</span>${past.map(y => `<button type="button" class="chip" data-yv="${y}">${y}年</button>`).join('')}</div>` : '');
}
$('yrCard').addEventListener('click', e => { const b = e.target.closest('[data-yv]'); if (b) openYear(+b.dataset.yv); });
// その年の数字とひとこと
function yearData(y) {
  const all = (D ? D.visits : []).slice().sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : (a.created || 0) - (b.created || 0));
  const yk = String(y), vs = all.filter(v => String(v.d).startsWith(yk)), S = id => shById(id) || {};
  const gs = vs.flatMap(v => (v.g || []).map(g => ({ v, g })));
  const pf = new Set(vs.map(v => S(v.s).p).filter(Boolean)), shs = new Set(vs.map(v => v.s));
  const first = {}; all.forEach(v => { if (!first[v.s]) first[v.s] = v.d; });
  const pfirst = {}; all.forEach(v => { const p = S(v.s).p; if (p && !pfirst[p]) pfirst[p] = v.d; });
  const cnt = (arr, key) => { const c = {}; arr.forEach(x => { const k = key(x); c[k] = (c[k] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]); };
  const hl = [];
  const top = cnt(vs, v => v.s)[0];
  if (top && top[1] >= 2 && shById(top[0])) hl.push(['いちばん通った寺社', S(top[0]).n + '・' + top[1] + '回']);
  const newSh = [...shs].filter(id => String(first[id]).startsWith(yk)).length;
  if (newSh) hl.push(['はじめての寺社', newSh + '社']);
  const newPf = [...pf].filter(p => String(pfirst[p]).startsWith(yk)).sort((a, b) => PREFS.indexOf(a) - PREFS.indexOf(b));
  if (newPf.length) hl.push(['はじめての都道府県', newPf.slice(0, 6).join('・') + (newPf.length > 6 ? ' ほか' : '')]);
  const day = cnt(vs, v => v.d)[0];
  if (day && day[1] >= 2) { const [, m, d] = day[0].split('-').map(Number); hl.push(['いちばん多く回った日', m + '月' + d + '日・' + day[1] + '社']); }
  const mon = cnt(vs, v => ymd(v.d)[1])[0];
  if (mon && mon[1] >= 2) hl.push(['参拝の多かった月', mon[0] + '月・' + mon[1] + '回']);
  // 節目：これまでの御朱印を古い順に数えて、この年に入った節目
  let n = 0, mile = null;
  all.forEach(v => (v.g || []).forEach(() => { n++; if (isMile(n) && String(v.d).startsWith(yk)) mile = { n, v }; }));
  if (mile) hl.push(['節目', mile.n + '体目の御朱印（' + S(mile.v.s).n + '）']);
  // 満帳：その帳の最後の御朱印がこの年
  const full = (D ? D.books : []).filter(b => b.st === '満帳' && (() => { let last = ''; all.forEach(v => (v.g || []).forEach(g => { if (g.b === b.id && v.d > last) last = v.d; })); return last.startsWith(yk); })());
  if (full.length) hl.push(['満帳', full.map(b => b.n).join('・')]);
  const jn = vs.filter(v => S(v.s).k === '神社').length, tr = vs.filter(v => S(v.s).k === '寺').length;
  if (jn || tr) hl.push(['神社とお寺', '神社 ' + jn + '回・お寺 ' + tr + '回']);
  const pv = all.filter(v => String(v.d).startsWith(String(y - 1)));
  if (pv.length) { const df = vs.length - pv.length; hl.push(['去年とくらべて', '参拝 ' + (df > 0 ? '+' + df : df === 0 ? '同じ' : df) + (df ? '回' : '') + '（' + (y - 1) + '年は ' + pv.length + '回）']); }
  if (gs.length) { const a = gs[0], b = gs[gs.length - 1]; hl.push(['最初と最後の御朱印', S(a.v.s).n + '（' + sdate(a.v.d) + '）→ ' + S(b.v.s).n + '（' + sdate(b.v.d) + '）']); }
  // 並べる御朱印：お気に入りを先に、多いときは年の中から均等に。並びは日付の順
  const withImg = gs.filter(x => x.g.img), fav = withImg.filter(x => x.g.fav), rest = withImg.filter(x => !x.g.fav), MAX = 24;
  let pick = fav.slice(0, MAX);
  if (pick.length < MAX) { const k = MAX - pick.length, step = rest.length / k; pick = pick.concat(rest.length <= k ? rest : Array.from({ length: k }, (_, i) => rest[Math.floor(i * step)])); }
  pick.sort((a, b) => a.v.d < b.v.d ? -1 : a.v.d > b.v.d ? 1 : 0);
  return { y, vs, gs, figs: [[vs.length, '参拝'], [gs.length, '御朱印'], [shs.size, '寺社'], [pf.size, '都道府県']], hl, pick };
}
function openYear(y) {
  const Y = yearData(y);
  $('yearBody').innerHTML = `<div class="ovh"><button class="ib" id="yrBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><div class="ovt">${y}年のふりかえり</div></div>
  <p class="note" style="margin-top:2px">${wyear(y, 12, 31)}（${y}年）の参拝と御朱印です。</p>
  <div class="figs" style="grid-template-columns:repeat(4,minmax(0,1fr))">${Y.figs.map(f => `<div class="fig3"><b>${f[0]}</b><span>${f[1]}</span></div>`).join('')}</div>
  ${Y.pick.length ? `<h2>この年の御朱印${Y.gs.length > Y.pick.length ? ` <small>${Y.gs.length}体から ${Y.pick.length}体</small>` : ''}</h2><div class="ycol">${Y.pick.map(x => `<div class="paper"><img data-pid="${esc(x.g.img.t)}" alt="${esc((shById(x.v.s) || {}).n || '')}の御朱印 ${sdate(x.v.d)}"></div>`).join('')}</div>` : ''}
  ${Y.hl.length ? `<h2>ひとこと</h2><div class="yhl">${Y.hl.map(h => `<div><small>${esc(h[0])}</small><span>${esc(h[1])}</span></div>`).join('')}</div>` : ''}
  ${Y.vs.length ? '<button type="button" class="btn pri" id="yrImg" style="width:100%;margin-top:16px"><span class="ti ti-photo-down"></span> 画像にして保存・送る</button><p class="note">1枚の画像を作ります。写真に保存したり、LINE などで送ったりできます。</p>' : '<p class="note">この年の記録はありません。</p>'}`;
  $('ovYear').classList.add('on'); $('ovYear').scrollTop = 0; window.scrollTo(0, 0);
  $('yrBack').onclick = () => $('ovYear').classList.remove('on');
  if ($('yrImg')) $('yrImg').onclick = () => yearImage(Y).catch(e => toast(msgOf(e)));
  fillPhotos($('yearBody'));
}
// ふりかえりの画像（1080×1350）：今の見た目の色で、数字・御朱印・ひとことを1枚に
async function yearImage(Y) {
  const b = $('yrImg'); b.disabled = true; b.textContent = '画像を作っています…';
  try {
    await fillPhotos($('yearBody'));
    const cs = getComputedStyle(document.body), cv = k => cs.getPropertyValue(k).trim();
    const C = { bg: cv('--page') || '#141a2e', ink: cv('--ink') || '#eee', mute: cv('--mute') || '#999', acc: cv('--acc') || '#d8b25a', surf: cv('--surf') || '#222', paper: cv('--paper') || '#f1ebdc', sumi: cv('--sumi') || '#222' };
    const TF = '"Shippori Mincho","Yu Mincho","Hiragino Mincho ProN",serif', SF = '-apple-system,"Hiragino Sans","Yu Gothic UI","Noto Sans JP",sans-serif';
    try { await document.fonts.load('48px "Shippori Mincho"'); } catch (e) { }
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), rr = (X, Y2, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(X, Y2, w, h, r) : x.rect(X, Y2, w, h); };
    x.fillStyle = C.bg; x.fillRect(0, 0, W, H);
    x.fillStyle = C.acc; x.font = '500 64px ' + TF; x.textBaseline = 'top'; x.fillText(Y.y + '年のふりかえり', 70, 70);
    x.fillStyle = C.mute; x.font = '28px ' + SF; x.fillText(wyear(Y.y, 12, 31) + '・御朱印と参拝の記録', 72, 152);
    // 数字
    const fw = (W - 140 - 3 * 20) / 4;
    Y.figs.forEach((f, i) => { const X = 70 + i * (fw + 20); x.fillStyle = C.surf; rr(X, 210, fw, 130, 18); x.fill(); x.fillStyle = C.acc; x.font = '500 56px ' + SF; x.textAlign = 'center'; x.fillText(String(f[0]), X + fw / 2, 228); x.fillStyle = C.mute; x.font = '26px ' + SF; x.fillText(f[1], X + fw / 2, 296); x.textAlign = 'left'; });
    // 御朱印（6列で、最大3段）
    const pick = Y.pick.slice(0, 18), cols = 6, gap = 14, pw = (W - 140 - gap * (cols - 1)) / cols, ph = pw * 16 / 11, top = 380;
    const imgs = await Promise.all(pick.map(p => new Promise(ok => { const s = MEM[p.g.img.t]; if (!s) return ok(null); const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = s; })));
    pick.forEach((p, i) => {
      const X = 70 + (i % cols) * (pw + gap), Y2 = top + Math.floor(i / cols) * (ph + gap), im = imgs[i];
      x.save(); rr(X, Y2, pw, ph, 8); x.clip(); x.fillStyle = C.paper; x.fillRect(X, Y2, pw, ph);
      if (im) { const s = Math.max(pw / im.width, ph / im.height), w = im.width * s, h = im.height * s; x.drawImage(im, X + (pw - w) / 2, Y2 + (ph - h) / 2, w, h); }
      x.restore();
    });
    const rows = Math.ceil(pick.length / cols);
    let yy = top + (rows ? rows * (ph + gap) + 16 : 0);
    // ひとこと（入るだけ）
    for (const h of Y.hl) {
      if (yy + 96 > H - 90) break;
      x.fillStyle = C.mute; x.font = '26px ' + SF; x.fillText(h[0], 72, yy);
      x.fillStyle = C.ink; x.font = '34px ' + TF; let t = h[1]; while (x.measureText(t).width > W - 144 && t.length > 2) t = t.slice(0, -2) + '…'; x.fillText(t, 72, yy + 34);
      yy += 96;
    }
    x.fillStyle = C.acc; x.font = '28px ' + TF; x.textAlign = 'right'; x.fillText('Peregrina', W - 70, H - 70); x.textAlign = 'left';
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9));
    await saveFile(blob, 'peregrina-' + Y.y + '.jpg');
  } finally { b.disabled = false; b.innerHTML = '<span class="ti ti-photo-down"></span> 画像にして保存・送る'; }
}
$('yrChips').addEventListener('click', e => { const c = e.target.closest('[data-yr]'); if (c) { stYr = c.dataset.yr; renderStat(); } });
document.addEventListener('keydown', e => { const r = e.target.closest && e.target.closest('.hb2[data-sh]'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openShrine(r.dataset.sh); } });

/* ---- 探す（ホームの右上の虫めがね） ---- */
const FD = { mode: 'g', q: '', y: '', m: '', p: '', k: '', b: '', fav: false, asc: false, view: LS.get('pg.fview') === 'list' ? 'list' : 'grid' };
const norm = t => String(t || '').replace(/[\s　・（）()]/g, '').toLowerCase();
function openFind() {
  $('findBody').innerHTML = `<div class="ovh"><button class="ib" id="fdBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><div class="ovt">探す</div></div>
  <div class="seg" id="fdMode"><button type="button" data-fm="g">御朱印</button><button type="button" data-fm="v">参拝</button></div>
  <div class="fm"><input id="fdQ" type="search" placeholder="寺社名・読み・メモ" value="${esc(FD.q)}" aria-label="寺社名・読み・メモで探す" enterkeyhint="search"></div>
  <div class="fdf" id="fdF"></div>
  <div class="fdbar"><span id="fdN"></span><span style="flex:1"></span><button type="button" class="dirb" id="fdSort"></button><button type="button" class="dirb" id="fdView"></button></div>
  <div id="fdRes"></div>`;
  $('ovFind').classList.add('on'); $('ovFind').scrollTop = 0;
  $('fdBack').onclick = () => $('ovFind').classList.remove('on');
  $('fdQ').addEventListener('input', e => { FD.q = e.target.value; renderFindRes(); });
  $('fdQ').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
  $('fdMode').onclick = e => { const b = e.target.closest('[data-fm]'); if (b) { FD.mode = b.dataset.fm; renderFindF(); renderFindRes(); } };
  $('fdF').addEventListener('change', e => { const t = e.target; if (t.dataset.ff) { FD[t.dataset.ff] = t.value; renderFindRes(); } });
  $('fdF').addEventListener('click', e => { if (e.target.closest('#fdFav')) { FD.fav = !FD.fav; renderFindF(); renderFindRes(); } });
  $('fdSort').onclick = () => { FD.asc = !FD.asc; renderFindRes(); };
  $('fdView').onclick = () => { FD.view = FD.view === 'grid' ? 'list' : 'grid'; LS.set('pg.fview', FD.view); renderFindRes(); };
  renderFindF(); renderFindRes();
}
function renderFindF() {
  const V = D ? D.visits : [];
  $('fdMode').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.fm === FD.mode); b.setAttribute('aria-pressed', b.dataset.fm === FD.mode); });
  const ys = [...new Set(V.map(v => String(v.d).slice(0, 4)).filter(Boolean))].sort().reverse();
  const ps = [...new Set(V.map(v => (shById(v.s) || {}).p).filter(Boolean))].sort((a, b) => PREFS.indexOf(a) - PREFS.indexOf(b));
  const wa = D && D.prefs && D.prefs.df === 's';
  const sel = (f, lbl, opts) => `<select data-ff="${f}" aria-label="${lbl}"><option value="">${lbl}</option>${opts.map(o => `<option value="${esc(o[0])}"${String(FD[f]) === String(o[0]) ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  const yl = y => { const w = wyear(+y); return wa ? y + '年（' + w + '）' : w + '（' + y + '年）'; };
  $('fdF').innerHTML = sel('y', 'すべての年', ys.map(y => [y, yl(y)]))
    + sel('m', 'すべての月', Array.from({ length: 12 }, (_, i) => [i + 1, (i + 1) + '月']))
    + sel('p', 'すべての都道府県', ps.map(p => [p, p]))
    + sel('k', '神社とお寺', [['神社', '神社'], ['寺', 'お寺']])
    + (FD.mode === 'g' ? sel('b', 'すべての御朱印帳', (D ? D.books : []).map(b => [b.id, b.n])) + `<button type="button" class="chip${FD.fav ? ' on' : ''}" id="fdFav" aria-pressed="${FD.fav}"><span class="ti ti-heart${FD.fav ? '-filled' : ''}"></span> お気に入り</button>` : '');
}
function findHits() {
  const n = norm(FD.q), V = D ? D.visits : [];
  const okV = v => { const s = shById(v.s) || {}; return !(FD.y && !String(v.d).startsWith(FD.y)) && !(FD.m && ymd(v.d)[1] !== +FD.m) && !(FD.p && s.p !== FD.p) && !(FD.k && s.k !== FD.k); };
  const tx = v => { const s = shById(v.s) || {}; return (s.n || '') + (s.yo || '') + (s.on || '') + (v.m || ''); };
  let out = [];
  if (FD.mode === 'g') V.forEach(v => { if (!okV(v)) return; (v.g || []).forEach(g => { if (FD.b && g.b !== FD.b) return; if (FD.fav && !g.fav) return; if (n && !norm(tx(v) + (g.m || '')).includes(n)) return; out.push({ v, g }); }); });
  else out = V.filter(v => okV(v) && (!n || norm(tx(v) + (v.g || []).map(g => g.m || '').join('')).includes(n))).map(v => ({ v }));
  const c = (a, b) => (a.v.d < b.v.d ? -1 : a.v.d > b.v.d ? 1 : (a.v.created || 0) - (b.v.created || 0) || (a.g && b.g ? a.g.p - b.g.p : 0));
  out.sort((a, b) => c(a, b) * (FD.asc ? 1 : -1));
  return out;
}
function renderFindRes() {
  const h = findHits(), sn = v => esc((shById(v.s) || {}).n || '');
  $('fdN').textContent = h.length + (FD.mode === 'g' ? '体' : '件');
  $('fdSort').innerHTML = `<span class="ti ti-arrows-sort"></span> ${FD.asc ? '古い順' : '新しい順'}`;
  $('fdView').hidden = FD.mode !== 'g';
  $('fdView').innerHTML = FD.view === 'grid' ? '<span class="ti ti-list"></span> 1行ずつ' : '<span class="ti ti-layout-grid"></span> 写真で並べる';
  if (!h.length) { $('fdRes').innerHTML = `<p class="note">${D && D.visits.length ? '見つかりませんでした。言葉や絞り込みを変えてみてください。' : 'まだ記録がありません。'}</p>`; return; }
  if (FD.mode === 'g' && FD.view === 'grid') $('fdRes').innerHTML = `<div class="fgrid">${h.map(x => `<div>${paper(x.v, x.g)}<div class="cap">${sn(x.v)}</div><div class="cap" style="margin-top:0">${sdate(x.v.d)}</div></div>`).join('')}</div>`;
  else if (FD.mode === 'g') $('fdRes').innerHTML = h.map(x => `<div class="row" data-g="${esc(x.g.id)}" role="button" tabindex="0"><div class="fth">${paper(x.v, x.g, 'plain')}</div><div class="tx"><div class="t1">${sn(x.v)}${x.g.fav ? ' <span class="ti ti-heart-filled" style="color:var(--acc);font-size:13px" aria-label="お気に入り"></span>' : ''}</div><div class="t2">${dmain(x.v.d)}・${esc((bookById(x.g.b) || {}).n || '')} ${pLb(x.g)}ページ</div></div></div>`).join('');
  else $('fdRes').innerHTML = h.map(x => { const v = x.v, g = (v.g || [])[0]; return `<div class="row" data-sh="${esc(v.s)}" role="button" tabindex="0"><div class="fth">${g ? paper(v, g, 'plain') : '<div class="paper nog"><span class="ti ti-building-community"></span></div>'}</div><div class="tx"><div class="t1">${sn(v)}</div><div class="t2">${dmain(v.d)}${v.w ? '・' + esc(v.w) : ''}${v.m ? '・' + esc(v.m) : ''}</div></div><div class="nb">${(v.g || []).length ? '御朱印 ' + v.g.length : '参拝だけ'}</div></div>`; }).join('');
  fillPhotos($('fdRes'));
}
$('findBtn').onclick = openFind;

// ホームの「行きたい寺社」：時期が近いものを上に
function wishHome() {
  const wl = (D ? D.shrines : []).filter(s => s.wish).sort((a, b) => (soon(b.when) ? 1 : 0) - (soon(a.when) ? 1 : 0) || (b.created || 0) - (a.created || 0));
  return `<h2>行きたい寺社 <small>${wl.length ? wl.length + '件' : ''}</small></h2>` + (wl.length
    ? wl.slice(0, 3).map(wishRow).join('') + (wl.length > 3 ? '<button type="button" class="lnk" id="wishAll">すべて見る</button>' : '')
    : '<p class="note" style="margin:0">まだありません。地図で寺社を探して、行きたい寺社に追加できます。<button type="button" class="lnk" data-gomap="1" style="display:block;padding:0">地図で寺社を探す</button></p>');
}
document.addEventListener('click', e => { if (e.target.closest('#wishAll')) { go('map'); $('mapChips').querySelector('[data-f=want]').click(); } });

/* ---- 御朱印帳 ---- */
const COLS = ['#28305A', '#7A2A2A', '#3E4A3A', '#1A1A1A', '#B08A3E', '#6B4E7A', '#C9C2B2'];
function renderShelf() {
  const B = D ? D.books : [];
  $('bkCount').textContent = B.length + '冊';
  $('shelf').innerHTML = B.map(b => `<div><button class="cov" data-bk="${esc(b.id)}" style="background:${esc(b.col)}" aria-label="${esc(b.n)}を開く">${b.cov ? `<img data-pid="${esc(b.cov.t)}" alt="">` : ''}<span class="ttl">${esc(b.n)}</span></button><div class="cap">${b.st === '満帳' ? '満帳・' : ''}${usedPages(b.id).size}/${b.pages}</div></div>`).join('')
    + `<div><button class="cov" id="bkAdd" style="background:transparent;border:1px dashed var(--line);color:var(--mute);font-size:13px;display:grid;place-items:center;align-content:center;gap:6px" aria-label="御朱印帳を追加"><span class="ti ti-plus" style="font-size:22px"></span>追加</button></div>`;
  $('bkAdd').onclick = () => openBookForm(null);
  fillPhotos($('shelf'));
}
$('shelf').addEventListener('click', e => { const b = e.target.closest('[data-bk]'); if (b) openBook(b.dataset.bk, 0); });
let bf = { id: null, col: COLS[0] };
function bookSug() { const y = new Date().getFullYear(), k = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'], n = D ? D.books.length : 0; return [y + '年度', y + '年', '令和' + kn(rw(y)) + '年', (k[n] || n + 1) + '冊目']; }
function openBookForm(id) {
  const b = id && D ? D.books.find(x => x.id === id) : null;
  bf = { id: b ? b.id : null, col: b ? b.col : COLS[(D ? D.books.length : 0) % COLS.length], cov: b && b.cov ? oldItem(b.cov) : null };
  $('bfHead').textContent = b ? '御朱印帳を編集' : '御朱印帳を追加';
  $('bfName').value = b ? b.n : ''; $('bfFrom').value = b ? b.from : ''; $('bfDate').value = b ? b.d : today();
  $('bfPages').value = b ? b.pages : 24; $('bfAuto').checked = !b || b.ord !== 'hand'; $('bfSt').value = b ? b.st : '使用中'; $('bfErr').textContent = ''; $('bfDel').hidden = !b;
  $('bfSug').innerHTML = bookSug().map(s => `<button type="button" class="chip" data-sug="${esc(s)}">${esc(s)}</button>`).join('');
  renderCols();
  $('ovBook').classList.add('on'); $('ovBook').scrollTop = 0;
}
const colChip = (c, on, attr) => `<button type="button" class="chip" ${attr}="${c}" aria-label="表紙の色 ${c}" aria-pressed="${on}" style="width:40px;height:40px;padding:0;background:${c};border:${on ? '2px solid var(--acc)' : '.5px solid var(--line)'};outline:${on ? '2px solid var(--bg)' : 'none'};outline-offset:-4px"></button>`;
function renderCols() { $('bfCol').innerHTML = COLS.map(c => colChip(c, c === bf.col, 'data-col')).join(''); renderCov(); }
function renderCov() {
  $('bfCov').innerHTML = `<div class="cov" style="background:${esc(bf.col)}">${bf.cov ? phImg(bf.cov, '表紙の写真') : ''}<span class="ttl">${esc($('bfName').value.trim() || '御朱印帳')}</span></div>
    <div class="bfb"><label class="dirb"><span class="ti ti-photo"></span> ${bf.cov ? '写真を変える' : '写真を選ぶ'}<input type="file" accept="image/*" id="bfCovIn"></label>${bf.cov ? '<button type="button" class="dirb" id="bfCovRot"><span class="ti ti-rotate-clockwise"></span> 回転</button><button type="button" class="dirb" id="bfCovX"><span class="ti ti-x"></span> 写真を外す（色だけに）</button>' : ''}</div>`;
  fillPhotos($('bfCov'));
}
$('bfCov').addEventListener('change', async e => { if (e.target.id === 'bfCovIn') { const it = (await fileItems([...e.target.files]))[0]; if (it) { bf.cov = it; renderCov(); } } });
$('bfCov').addEventListener('click', e => {
  if (e.target.closest('#bfCovX')) { bf.cov = null; renderCov(); return; }
  const r = e.target.closest('#bfCovRot'); if (r) { r.disabled = true; turn(bf.cov).then(renderCov).catch(x => { r.disabled = false; if (x.message !== 'AUTH') toast(msgOf(x)); }); }
});
$('bfName').addEventListener('input', () => { const t = $('bfCov').querySelector('.ttl'); if (t) t.textContent = $('bfName').value.trim() || '御朱印帳'; });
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
    if (bf.cov && !bf.cov.up) { btn.textContent = '写真を送っています…'; await upload(bf.cov); btn.textContent = '保存しています…'; }
    const r = await call('saveBook', { id: bf.id, n, from: $('bfFrom').value.trim(), d: $('bfDate').value, pages, col: bf.col, st: $('bfSt').value, cov: bf.cov ? bf.cov.up : null, ord: $('bfAuto').checked ? 'date' : 'hand' });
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
const wishRow = s => `<div class="row" data-sh="${esc(s.id)}"><span class="dot o"></span><div class="tx"><div class="t1">${esc(s.n)}</div><div class="t2">${esc(s.want || '')}</div></div><div class="nb">${s.when ? `<span class="tag"${soon(s.when) ? '' : ' style="background:var(--surf);color:var(--mute)"'}>${s.when}月ごろ</span><br>` : ''}${esc(s.p || '')}</div></div>`;

let mapF = 'all';
function renderMap() {
  const all = SH();
  fillMapF();
  $('mCount').textContent = all.length ? all.length + '件' : '';
  const list = shownShrines().slice().sort((a, b) => (b.created || 0) - (a.created || 0));
  const noPos = list.filter(s => s.lat == null).length;
  $('mapNote').textContent = (noPos ? '位置がわからない寺社が ' + noPos + '件あり、地図には出ていません（寺社のページの「地図で位置を決める」から入れられます）。' : '') + '拡大すると、まだ行っていない近くの寺社も薄いピンで出ます。地図にない寺社は、その場所を長押しすると追加できます。';
  drawPins(); renderPref(); if (here) renderNear();
  $('mapList').innerHTML = list.map(s => { const n = visitsOf(s.id).length; return `<div class="row" data-sh="${esc(s.id)}"><span class="dot${n ? '' : ' o'}"></span><div class="tx"><div class="t1">${esc(s.n)}</div><div class="t2">${esc(kindLb(s.k))}${placeLb(s) ? '・' + esc(placeLb(s)) : ''}${s.wish && s.want ? '・' + esc(s.want) : ''}</div></div><div class="nb">${n ? n + '回' : ''}${s.wish ? (n ? '<br>' : '') + '行きたい寺社' + (s.when ? '<br>' + s.when + '月ごろ' : '') : ''}</div></div>`; }).join('')
    || `<p class="note" style="margin:0">${all.length ? 'ありません。' : 'まだありません。上の検索で寺社を探して、行きたい寺社に追加したり、保存したりできます。'}</p>`;
}
$('mapChips').addEventListener('click', e => { const c = e.target.closest('[data-f]'); if (!c) return; mapF = c.dataset.f; $('mapChips').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); renderMap(); });
['mfY', 'mfK', 'mfB'].forEach(id => $(id).addEventListener('change', () => renderMap()));

/* ---- 地図（Leaflet＋OpenStreetMap の標準の地図） ---- */
// ピン：色で状態（行った＝朱、行きたい＝金、保存だけ＝灰）、形で種類（神社＝鳥居、お寺＝卍）。近くのまだ行っていない寺社は薄いピン
const SHU = '#C8402F', KIN = '#C9A452', HAI = '#8C8C8C';
const symSvg = (k, c) => k === '神社' ? `<g stroke="${c}" stroke-width="1.6" stroke-linecap="round" fill="none"><path d="M-5.5 -4 Q0 -5.4 5.5 -4"/><path d="M-4 -1.4 H4"/><path d="M-3 -4.4 V5 M3 -4.4 V5"/></g>` : k === '寺' ? `<text y="3.9" text-anchor="middle" font-size="10.5" fill="${c}" font-family="serif">卍</text>` : `<circle r="2.4" fill="${c}"/>`;
const pinSvg = (k, col, faint, sz) => `<svg width="${sz}" height="${sz}" viewBox="-11 -11 22 22" aria-hidden="true"><circle r="9.5" fill="${faint ? '#fff' : col}" stroke="${faint ? '#777' : '#fff'}" stroke-width="${faint ? 1.2 : 1.6}"${faint ? ' stroke-dasharray="2.5 2" opacity=".9"' : ''}/>${symSvg(k, faint ? '#666' : '#fff')}</svg>`;
const kindGuess = n => /神社|神宮|大社|宮$|社$|稲荷|八幡|天満|権現/.test(n) ? '神社' : /寺|院|堂|庵|不動|観音|大師/.test(n) ? '寺' : 'その他';
let LM = null, LP = null, LN = null, LH = null, here = null, mapFit = false;
function leaflet() {
  if (window.L) return Promise.resolve();
  return new Promise((ok, ng) => {
    const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(c);
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'; s.onload = ok; s.onerror = () => ng(new Error('地図の部品を読み込めませんでした。電波のよい所でもう一度開いてください')); document.head.appendChild(s);
  });
}
const osmTiles = () => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' });
async function initMap() {
  if (LM) { LM.invalidateSize(); return; }
  try { await leaflet(); } catch (e) { $('mapNote').textContent = e.message; return; }
  if (LM) return;
  LM = L.map('lmap', { zoomSnap: 0.5 }).setView([36.4, 138.4], 5);
  osmTiles().addTo(LM); LM.attributionControl.setPrefix(false);
  LN = L.layerGroup().addTo(LM); LP = L.layerGroup().addTo(LM); LH = L.layerGroup().addTo(LM);
  LM.on('zoomend', () => drawPins()); LM.on('moveend', nearSoon);
  // 長押し（PC は右クリック）で、その場所に寺社を足す
  LM.on('contextmenu', e => pressAdd(e.latlng));
  drawPins();
}
let pressMk = null;
async function pressAdd(ll) {
  if (pressMk) pressMk.remove();
  pressMk = L.marker(ll, { interactive: false, icon: L.divIcon({ className: 'pin', html: pinSvg('神社', KIN, true, 26), iconSize: [26, 26], iconAnchor: [13, 13] }) }).addTo(LM);
  if (navigator.vibrate) navigator.vibrate(10);
  const lat = Math.round(ll.lat * 1e6) / 1e6, lon = Math.round(ll.lng * 1e6) / 1e6;
  let pl = { p: '', a: '' };
  toast('この場所の住所を調べています…');
  try { pl = await call('placeAt', lat, lon); } catch (e) { if (e.message === 'AUTH') { pressMk.remove(); return; } }
  openForm('manual', { n: '', lat, lon, p: pl.p, a: pl.a, pin: true });
}
function fillMapF() {
  const y = $('mfY'), b = $('mfB'), yv = y.value, bv = b.value;
  y.innerHTML = '<option value="">すべての年</option>' + [...new Set((D ? D.visits : []).map(v => v.d.slice(0, 4)))].sort().reverse().map(x => `<option value="${x}">${x}年</option>`).join('');
  b.innerHTML = '<option value="">すべての御朱印帳</option>' + (D ? D.books : []).map(x => `<option value="${esc(x.id)}">${esc(x.n)}</option>`).join('');
  y.value = yv; b.value = bv; if (y.value !== yv) y.value = ''; if (b.value !== bv) b.value = '';
}
const mapSel = () => { const fy = $('mfY').value, fk = $('mfK').value, fb = $('mfB').value; return { fy, fk, fb, r: !!(fy || fb) }; };
const vMatch = (s, f) => visitsOf(s.id).filter(v => (!f.fy || v.d.startsWith(f.fy)) && (!f.fb || (v.g || []).some(g => g.b === f.fb)));
function shownShrines() {
  const f = mapSel();
  return SH().filter(s => {
    if (f.fk && s.k !== f.fk) return false;
    const w = vMatch(s, f).length > 0;
    return mapF === 'went' ? w : mapF === 'want' ? !f.r && s.wish : w || !f.r;
  });
}
function drawPins() {
  if (!LM) return;
  LP.clearLayers();
  const f = mapSel(), z = LM.getZoom(), list = shownShrines().filter(s => s.lat != null);
  list.forEach(s => {
    const col = vMatch(s, f).length ? SHU : s.wish ? KIN : HAI, lb = z >= 12 ? `<span class="pl">${esc(fullNm(s.n))}</span>` : '';
    L.marker([s.lat, s.lon], { title: s.n, alt: s.n, riseOnHover: true, icon: L.divIcon({ className: 'pin', html: pinSvg(s.k, col, false, 26) + lb, iconSize: [26, 26], iconAnchor: [13, 13] }) }).on('click', () => openShrine(s.id)).addTo(LP);
  });
  if (!mapFit && list.length) { mapFit = true; LM.fitBounds(L.latLngBounds(list.map(s => [s.lat, s.lon])).pad(0.25), { maxZoom: 13 }); }
  const near = z >= 14 && mapF !== 'went' && !f.r;
  $('mapLg').innerHTML = `<span>${pinSvg('神社', SHU, false, 20)}行った寺社</span><span>${pinSvg('神社', KIN, false, 20)}行きたい寺社</span><span>${pinSvg('寺', SHU, false, 20)}お寺</span>${near ? `<span>${pinSvg('神社', '', true, 20)}まだ行っていない寺社</span>` : ''}`;
  nearSoon();
}
// 拡大したとき（14 以上）：地図の真ん中のまわりの寺社を OpenStreetMap（Photon）から
let nearT = null, nearSeq = 0;
function nearSoon() { clearTimeout(nearT); nearT = setTimeout(loadNear, 450); }
async function loadNear() {
  if (!LM) return;
  const f = mapSel(), seq = ++nearSeq;
  if (LM.getZoom() < 14 || mapF === 'went' || f.r) { LN.clearLayers(); return; }
  const c = LM.getCenter(), km = Math.min(3, LM.distance(c, LM.getBounds().getNorthEast()) / 1000);
  let j;
  try { j = await (await fetch(`https://photon.komoot.io/reverse?lat=${c.lat.toFixed(5)}&lon=${c.lng.toFixed(5)}&limit=50&radius=${km.toFixed(2)}&osm_tag=amenity:place_of_worship`)).json(); }
  catch (e) { return; }
  if (seq !== nearSeq) return;
  LN.clearLayers();
  (j.features || []).forEach(ft => {
    const p = ft.properties || {}; if (!p.name) return;
    const osm = String(p.osm_type || '').charAt(0) + p.osm_id, k = kindGuess(p.name), [lon, lat] = ft.geometry.coordinates;
    if (SH().some(s => s.osm === osm) || (f.fk && k !== f.fk)) return;
    L.marker([lat, lon], { title: p.name, alt: p.name, icon: L.divIcon({ className: 'pin', html: pinSvg(k, '', true, 22) + `<span class="pl" style="left:22px;top:3px;color:#555">${esc(fullNm(p.name))}</span>`, iconSize: [22, 22], iconAnchor: [11, 11] }) })
      .on('click', async () => {
        toast('「' + p.name + '」のくわしい情報を調べています…');
        try { openForm('new', await call('shrineDetail', { osm, n: p.name, k, p: '', a: '', lat, lon })); }
        catch (e) { if (e.message !== 'AUTH') toast(msgOf(e)); }
      }).addTo(LN);
  });
}
// 現在地：真ん中に移し、近くの行きたい寺社を近い順に
$('mHere').onclick = () => {
  if (!navigator.geolocation) { toast('この端末では現在地がわかりません'); return; }
  toast('現在地を調べています…');
  navigator.geolocation.getCurrentPosition(p => {
    here = { lat: p.coords.latitude, lon: p.coords.longitude };
    if (LM) { LM.setView([here.lat, here.lon], 14); LH.clearLayers(); L.marker([here.lat, here.lon], { interactive: false, icon: L.divIcon({ className: 'here', iconSize: [16, 16] }) }).addTo(LH); }
    renderNear();
  }, () => toast('現在地がわかりませんでした（位置情報の許可を確かめてください）'), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
};
function renderNear() {
  if (!here) { $('nearBox').innerHTML = ''; return; }
  const km = s => meters(here, s) / 1000;
  const wl = SH().filter(s => s.wish && s.lat != null).sort((a, b) => km(a) - km(b)).slice(0, 10);
  $('nearBox').innerHTML = `<h2 style="margin-top:14px">近くの行きたい寺社 <small>現在地から近い順</small></h2>` + (wl.map(s => { const k = km(s); return `<div class="row" data-sh="${esc(s.id)}"><span class="dot o"></span><div class="tx"><div class="t1">${esc(s.n)}</div><div class="t2">${esc(s.want || '')}</div></div><div class="nb">約${k < 10 ? k.toFixed(1) : Math.round(k)}km</div></div>`; }).join('') || '<p class="note">位置のわかる行きたい寺社はまだありません。</p>') + '<button type="button" class="lnk" id="hereOff">現在地の表示をやめる</button>';
  $('hereOff').onclick = () => { here = null; if (LH) LH.clearLayers(); renderNear(); };
}
// 都道府県の制覇：1回でも参拝した都道府県を塗る
const PTILE = [['北海道', 11, 0], ['青森', 11, 1], ['秋田', 10, 2], ['岩手', 11, 2], ['石川', 7, 3], ['富山', 8, 3], ['新潟', 9, 3], ['山形', 10, 3], ['宮城', 11, 3], ['福井', 7, 4], ['岐阜', 8, 4], ['長野', 9, 4], ['群馬', 10, 4], ['福島', 11, 4], ['島根', 2, 5], ['鳥取', 3, 5], ['兵庫', 4, 5], ['京都', 5, 5], ['滋賀', 6, 5], ['愛知', 7, 5], ['山梨', 8, 5], ['埼玉', 9, 5], ['栃木', 10, 5], ['茨城', 11, 5], ['山口', 1, 6], ['広島', 2, 6], ['岡山', 3, 6], ['大阪', 4, 6], ['奈良', 5, 6], ['三重', 6, 6], ['静岡', 7, 6], ['神奈川', 8, 6], ['東京', 9, 6], ['千葉', 10, 6], ['佐賀', 0, 7], ['福岡', 1, 7], ['愛媛', 3, 7], ['香川', 4, 7], ['和歌山', 5, 7], ['長崎', 0, 8], ['熊本', 1, 8], ['大分', 2, 8], ['高知', 3, 8], ['徳島', 4, 8], ['鹿児島', 1, 9], ['宮崎', 2, 9], ['沖縄', 0, 10]];
function renderPref() {
  const cnt = {}; (D ? D.visits : []).forEach(v => { const p = (shById(v.s) || {}).p; if (p) cnt[p] = (cnt[p] || 0) + 1; });
  const wp = new Set(SH().filter(s => s.wish && s.p).map(s => s.p)), vp = Object.keys(cnt);
  $('prefProg').innerHTML = `${vp.length} <span>/ 47 都道府県</span>`;
  $('tiles').innerHTML = Array.from({ length: 132 }, (_, k) => { const c = k % 12, r = Math.floor(k / 12), p = PTILE.find(q => q[1] === c && q[2] === r); return p ? `<div class="tl${cnt[p[0]] ? ' v' : wp.has(p[0]) ? ' w' : ''}" title="${p[0]}${cnt[p[0]] ? '：参拝 ' + cnt[p[0]] + '回' : ''}">${p[0].slice(0, 2)}</div>` : '<div></div>'; }).join('');
  $('prefList').innerHTML = vp.length ? `<h2>参拝した都道府県</h2>` + vp.sort((a, b) => cnt[b] - cnt[a] || PREFS.indexOf(a) - PREFS.indexOf(b)).map(p => `<div class="row"><div class="tx"><div class="t1">${esc(p)}</div></div><div class="nb">${cnt[p]}回</div></div>`).join('') : '<p class="note">参拝を記録すると、その都道府県が塗られます。</p>';
}
$('mvSeg').addEventListener('click', e => {
  const b = e.target.closest('[data-mv]'); if (!b) return;
  $('mvSeg').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  $('mvPin').hidden = b.dataset.mv !== 'pin'; $('mvPref').hidden = b.dataset.mv !== 'pref';
  if (b.dataset.mv === 'pin') initMap(); else renderPref();
});
// 寺社の位置を地図で決める（寺社のページから）
let PM = null, pkId = null;
async function openPick(id) {
  const s = shById(id); if (!s) return;
  pkId = id; $('pkErr').textContent = ''; $('pkHead').textContent = s.lat != null ? '地図の位置を直す' : '地図で位置を決める';
  $('ovPick').classList.add('on'); $('ovPick').scrollTop = 0;
  try { await leaflet(); } catch (e) { $('pkErr').textContent = e.message; return; }
  if (!PM) { PM = L.map('pmap', { zoomSnap: 0.5 }).setView([36.4, 138.4], 5); osmTiles().addTo(PM); PM.attributionControl.setPrefix(false); }
  PM.invalidateSize();
  if (s.lat != null) { PM.setView([s.lat, s.lon], 17); return; }
  PM.setView(LM ? LM.getCenter() : [36.4, 138.4], LM ? Math.max(LM.getZoom(), 5) : 5);
  // 名前と住所で探して、近くから始める
  try {
    const j = await (await fetch('https://photon.komoot.io/api/?q=' + encodeURIComponent([s.n, s.a, s.p].filter(Boolean).join(' ')) + '&limit=1&bbox=122%2C24%2C154%2C46')).json();
    const ft = (j.features || [])[0]; if (ft && pkId === id) PM.setView([ft.geometry.coordinates[1], ft.geometry.coordinates[0]], 16);
  } catch (e) { }
}
$('pkBack').onclick = () => $('ovPick').classList.remove('on');
$('pkHere').onclick = () => navigator.geolocation && navigator.geolocation.getCurrentPosition(p => PM && PM.setView([p.coords.latitude, p.coords.longitude], 17), () => toast('現在地がわかりませんでした'), { enableHighAccuracy: true, timeout: 12000 });
$('pkSave').onclick = async () => {
  const s = shById(pkId); if (!s || !PM) return;
  if (PM.getZoom() < 13) { $('pkErr').textContent = 'もう少し拡大して、寺社の場所に合わせてください'; return; }
  const c = PM.getCenter(), btn = $('pkSave'); btn.disabled = true;
  try { const r = await call('saveShrine', Object.assign({}, s, { lat: c.lat, lon: c.lng })); D = r.data; cache(); $('ovPick').classList.remove('on'); renderAll(); toast('地図の位置を保存しました'); }
  catch (e) { if (e.message !== 'AUTH') $('pkErr').textContent = msgOf(e); }
  finally { btn.disabled = false; }
};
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
    box.innerHTML = via + `<div class="res">${SR.items.map((c, i) => { const sv = savedOf(c); return `<div class="row" data-ci="${i}"><div class="tx"><div class="t1">${esc(c.n)}</div><div class="t2">${esc(kindLb(c.k))}・${esc(placeLb(c) || c.desc || '場所不明')}</div></div>${sv ? (visitsOf(sv.id).length ? '<span class="tag">参拝済み</span>' : sv.wish ? '<span class="tag" style="background:var(--surf);color:var(--acc)">行きたい寺社</span>' : '<span class="tag" style="background:var(--surf);color:var(--mute)">保存済み</span>') : ''}</div>`; }).join('')}</div>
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
  const head = ed ? '寺社を編集' : x.pin ? 'この場所に寺社を追加' : mode === 'manual' ? '寺社を手で入力' : '寺社を保存';
  $('wishBody').innerHTML = `<div class="ovh"><button class="ib" id="fmBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><div class="ovt">${head}</div></div>
  <form class="fm" id="shForm" autocomplete="off" novalidate>
  ${mode === 'new' ? '<div class="src" style="margin:0 0 4px">検索結果から自動で入れました（直せます）</div>' : ''}
  ${x.pin ? '<div class="src" style="margin:0 0 4px">地図で長押しした場所に置きます。都道府県と住所は場所から入れました（直せます）</div>' : ''}
  <label for="fN">名前</label><input id="fN" value="${esc(x.n || '')}" maxlength="60" placeholder="寺社の名前">
  <label for="fY">読み（なくても可）</label><input id="fY" value="${esc(x.yo || '')}" maxlength="80" placeholder="ひかわじんじゃ">
  <div class="g2" style="margin-top:14px"><div><label for="fK" style="margin-top:0">種類</label><select id="fK">${['神社', '寺', 'その他'].map(k => `<option value="${k}"${k === (x.k || '神社') ? ' selected' : ''}>${kindLb(k)}</option>`).join('')}</select></div><div><label for="fP" style="margin-top:0">都道府県</label><select id="fP">${prefOpts(x.p)}</select></div></div>
  <label for="fA">住所（市区町村から。なくても可）</label><input id="fA" value="${esc(x.a || '')}" maxlength="120">
  ${infoHtml(x)}${descHtml(x)}
  ${linkFields(x, 'f')}
  ${(x.refs || []).length ? `<div class="src">参考のリンク：${x.refs.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\//, '').slice(0, 40))}</a>`).join('、')}</div>` : ''}
  ${ed ? '' : `<h2 style="margin-top:20px">行きたい寺社</h2>
  <label for="fM" style="margin-top:0">理由・メモ（なくても可）</label><textarea id="fM" maxlength="300" placeholder="東国三社めぐり／限定御朱印が目当て"></textarea>
  <label for="fT">行きたい時期（なくても可）</label><select id="fT">${monthOpts('')}</select>`}
  <div class="err" id="fErr" role="alert"></div>
  ${ed ? '<button class="btn pri" id="fSave" style="width:100%;margin-top:10px">保存する</button>'
      : '<button class="btn pri" id="fSave" style="width:100%;margin-top:10px"><span class="ti ti-star"></span> 行きたい寺社に追加</button><button type="button" class="btn" id="fOnly" style="width:100%;margin-top:8px">保存だけする</button>'}
  </form>`;
  $('ovWish').classList.add('on'); $('ovWish').scrollTop = 0;
  $('fmBack').onclick = () => { $('ovWish').classList.remove('on'); if (pressMk) { pressMk.remove(); pressMk = null; } };
  $('shForm').onsubmit = e => { e.preventDefault(); saveForm(!ed); };
  if ($('fOnly')) $('fOnly').onclick = () => saveForm(false);
  if (mode === 'manual' && !x.n) setTimeout(() => $('fN').focus(), 60);
}
async function saveForm(wish) {
  const x = FM.s, n = $('fN').value.trim(), LK = readLinks('f');
  if (!n) { $('fErr').textContent = '寺社の名前を入れてください'; $('fN').focus(); return; }
  if (LK.err) { $('fErr').textContent = LK.err; $(LK.id).focus(); return; }
  const rec = Object.assign({}, x, { n, yo: $('fY').value.trim(), k: $('fK').value, p: $('fP').value, a: $('fA').value.trim(), hp: LK.hp, ig: LK.ig, tw: LK.tw, manual: FM.mode === 'manual' ? true : !!x.manual });
  if (FM.mode !== 'edit') Object.assign(rec, { wish, want: wish ? $('fM').value.trim() : '', when: wish ? +$('fT').value || '' : '' });
  const btns = ['fSave', 'fOnly'].map($).filter(Boolean); btns.forEach(b => b.disabled = true);
  try {
    const r = await call('saveShrine', rec);
    D = r.data; cache(); renderAll();
    $('ovWish').classList.remove('on');
    if (pressMk) { pressMk.remove(); pressMk = null; }
    if (FM.mode === 'edit') { openShrine(r.shrine.id); toast('保存しました'); }
    else { $('mRes').innerHTML = ''; $('mQ').value = ''; toast(wish ? '行きたい寺社に追加しました' : '寺社を保存しました'); openShrine(r.shrine.id); }
  } catch (err) { if (err.message !== 'AUTH') $('fErr').textContent = msgOf(err); }
  finally { btns.forEach(b => b.disabled = false); }
}

// 行きたい（理由・時期）を直す
function openWish(id) {
  const s = shById(id); if (!s) return;
  $('wishBody').innerHTML = `<div class="ovh"><button class="ib" id="wBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><div class="ovt">${s.wish ? '行きたい寺社の内容を編集' : '行きたい寺社に追加'}</div></div>
  <div style="font-family:var(--tf);font-size:22px;line-height:1.25;margin:6px 0 2px">${esc(s.n)}</div>
  <form class="fm" id="wishForm" novalidate>
  <label for="wM">理由・メモ（なくても可）</label><textarea id="wM" maxlength="300" placeholder="東国三社めぐり／限定御朱印が目当て">${esc(s.wish ? s.want || '' : '')}</textarea>
  <label for="wT">行きたい時期（なくても可）</label><select id="wT">${monthOpts(s.wish ? s.when : '')}</select>
  <p class="note" style="margin-top:6px">時期を入れると、その月と前の月にホームの「行きたい寺社」の上のほうに出ます。</p>
  <div class="err" id="wErr" role="alert"></div>
  <button class="btn pri" id="wSave" style="width:100%;margin-top:6px">${s.wish ? '保存する' : '行きたい寺社に追加'}</button>
  ${s.wish ? '<button type="button" class="btn" id="wDel" style="width:100%;margin-top:8px">行きたい寺社から外す</button>' : ''}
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
  $('wishForm').onsubmit = e => { e.preventDefault(); send({ want: $('wM').value.trim(), when: +$('wT').value || '' }, s.wish ? '保存しました' : '行きたい寺社に追加しました', $('wSave')); };
  if ($('wDel')) $('wDel').onclick = () => send(null, '行きたい寺社から外しました', $('wDel'));
}

// 寺社のページ
function routeUrls(s) {
  if (s.lat != null && s.lon != null) return { g: `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`, a: `https://maps.apple.com/?daddr=${s.lat},${s.lon}&q=${encodeURIComponent(s.n)}` };
  const q = encodeURIComponent(s.n + ' ' + (s.p || '') + (s.a || ''));
  return { g: `https://www.google.com/maps/dir/?api=1&destination=${q}`, a: `https://maps.apple.com/?daddr=${q}` };
}
let curSh = null;
// 寺社のページの「予定に追加」：これからの予定と日にちが未定の予定から選ぶか、新しく作る
const planOpen = () => PLANS().filter(p => !p.d || p.d >= today()).sort((a, b) => (a.d || '9') < (b.d || '9') ? -1 : 1);
function planPick(id) {
  const P = planOpen(), lb = p => esc(planNm(p)) + '（' + (p.d ? +p.d.slice(5, 7) + '月' + +p.d.slice(8) + '日' : '日にちは未定') + '）';
  return P.filter(p => p.s.includes(id)).map(p => `<button type="button" class="lnk" data-ppo="${esc(p.id)}" style="display:block"><span class="ti ti-flag"></span> 予定：${lb(p)}</button>`).join('')
    + '<button type="button" class="btn" id="ppT" style="margin-top:8px"><span class="ti ti-calendar-plus"></span> 参拝の予定に追加</button>'
    + `<div id="ppB" hidden style="margin-top:8px"><div style="font-size:12px;color:var(--mute)">どの予定に追加しますか？</div><div class="chips">${P.filter(p => !p.s.includes(id)).map(p => `<button type="button" class="chip" data-pp="${esc(p.id)}">${lb(p)}</button>`).join('')}<button type="button" class="chip" data-pp="new">＋ 新しい予定を作る</button></div></div>`;
}
function openShrine(id, keep) {
  const s = shById(id); if (!s) { $('ovShrine').classList.remove('on'); return; }
  const y = $('ovShrine').scrollTop;
  if (!keep) raise('ovShrine');
  curSh = id;
  const vs = visitsOf(id), ru = routeUrls(s);
  $('shrineBody').innerHTML = `<div class="ovh"><button class="ib" id="shBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><span style="flex:1"></span><button type="button" class="dirb" id="shEdit"><span class="ti ti-pencil"></span> 寺社を編集</button></div>
  <div style="font-family:var(--tf);font-size:26px;line-height:1.2;margin:4px 0 2px">${esc(s.n)}</div>
  ${s.yo ? `<div style="font-size:12px;color:var(--mute);margin-bottom:6px">${esc(s.yo)}</div>` : ''}
  <div style="margin:6px 0 4px"><span class="pill">${esc(kindLb(s.k))}</span>${placeLb(s) ? `<span class="pill">${esc(placeLb(s))}</span>` : ''}</div>
  ${infoHtml(s)}${descHtml(s)}
  ${s.manual ? '<div class="src">手で入力した寺社</div>' : ''}
  <div class="kvs" style="margin:14px 0 10px"><a class="btn" href="${ru.g}" target="_blank" rel="noopener"><span class="ti ti-route"></span> Google マップで経路</a><a class="btn" href="${ru.a}" target="_blank" rel="noopener"><span class="ti ti-map-pin"></span> Apple マップで経路</a></div>
  <button type="button" class="lnk" id="posT" style="margin:-6px 0 6px;padding-left:0"><span class="ti ti-map-pin-cog"></span> ${s.lat != null ? '地図の位置を直す' : '地図で位置を決める（今は位置がわかりません）'}</button>
  <div style="margin:0 0 14px">${linksHtml(s)}
  <button type="button" class="lnk" id="hpT" style="padding-left:0">${s.hp || s.ig || s.tw ? 'ホームページ・SNS のリンクを変える' : 'ホームページ・SNS のリンクを登録'}</button>
  <div id="hpBox" class="fm" hidden>${linkFields(s, 'hp')}<div class="err" id="hpErr" role="alert"></div><button type="button" class="btn" id="hpFind" style="width:100%;margin-top:10px"><span class="ti ti-search"></span> 空いている欄を Wikidata などから探す</button><button type="button" class="btn pri" id="hpSave" style="width:100%;margin-top:8px">保存する</button></div>
  ${(s.refs || []).length ? `<div class="src">参考のリンク：${s.refs.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\//, '').slice(0, 40))}</a>`).join('、')}</div>` : ''}</div>
  ${vs.length ? `<div class="pill" style="background:var(--acc);color:var(--on)">参拝 ${vs.length}回</div>` : ''}
  ${s.wish ? `<div class="miss" style="border-style:solid;border-color:var(--acc)"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-weight:500;color:var(--acc)"><span class="ti ti-star"></span> 行きたい寺社${s.when ? '・' + s.when + '月ごろ' : ''}</b><button type="button" class="lnk" id="wantT" style="padding:0;min-height:32px">編集</button></div><div style="color:var(--mute);margin-top:4px">${esc(s.want || '')}</div></div>`
    : `<button type="button" class="btn" id="wantT" style="margin-top:${vs.length ? '8px' : '0'}"><span class="ti ti-star"></span> ${vs.length ? 'また行きたい寺社に追加する' : '行きたい寺社に追加'}</button>`}
  ${planPick(id)}
  <button type="button" class="btn pri" id="shRec" style="width:100%;margin-top:10px"><span class="ti ti-rubber-stamp"></span> ${s.wish && !vs.length ? '行った！ 参拝と御朱印を記録する' : 'この寺社の参拝を記録する'}</button>
  ${s.before ? `<div class="src" style="margin-top:10px">行く前のメモ：${esc(s.before)}</div>` : ''}
  ${rjOfShrine(id)}
  <h2>この寺社での記録</h2>
  ${visitsHtml(id)}
  <button type="button" class="btn dng" id="shDel" style="width:100%;margin-top:18px"><span class="ti ti-trash"></span> ${vs.length ? 'この寺社を記録ごと消す' : 'この寺社を消す'}</button>`;
  if (!keep) $('ovShrine').classList.remove('on'); $('ovShrine').classList.add('on'); $('ovShrine').scrollTop = keep ? y : 0; fillPhotos($('shrineBody'));
  $('shBack').onclick = () => { $('ovShrine').classList.remove('on'); curSh = null; };
  $('shEdit').onclick = () => openForm('edit', s);
  $('posT').onclick = () => openPick(id);
  $('wantT').onclick = () => openWish(id);
  $('shRec').onclick = () => recordAt(id);
  $('ppT').onclick = () => { if (!planOpen().some(p => !p.s.includes(id))) { openPlanForm(null, { s: [id] }); return; } $('ppB').hidden = !$('ppB').hidden; };
  $('ppB').onclick = async e => {
    const b = e.target.closest('[data-pp]'); if (!b) return;
    if (b.dataset.pp === 'new') { openPlanForm(null, { s: [id] }); return; }
    const p = planById(b.dataset.pp); if (!p) return; $('ppB').querySelectorAll('button').forEach(x => x.disabled = true);
    try { const r = await call('savePlan', { id: p.id, d: p.d, n: p.n, m: p.m, s: p.s.concat(id) }); D = r.data; cache(); renderAll(); toast('「' + planNm(r.plan) + '」に追加しました'); }
    catch (x) { $('ppB').querySelectorAll('button').forEach(y => y.disabled = false); if (x.message !== 'AUTH') toast(msgOf(x)); }
  };
  $('shrineBody').querySelectorAll('[data-ppo]').forEach(b => b.onclick = () => openPlan(b.dataset.ppo));
  $('hpT').onclick = () => { $('hpBox').hidden = !$('hpBox').hidden; };
  $('hpFind').onclick = e => findLinks(s, 'hp', e.currentTarget);
  $('hpSave').onclick = async () => {
    const L = readLinks('hp'); if (L.err) { $('hpErr').textContent = L.err; $(L.id).focus(); return; }
    $('hpSave').disabled = true;
    try { const r = await call('saveShrine', Object.assign({}, s, L)); D = r.data; cache(); renderAll(); openShrine(id, true); toast('リンクを保存しました'); }
    catch (err) { if ($('hpSave')) $('hpSave').disabled = false; if (err.message !== 'AUTH') toast(msgOf(err)); }
  };
  const nv = vs.length, ng = vs.reduce((a, v) => a + (v.g || []).length, 0);
  if ($('shDel')) $('shDel').onclick = () => ask('「' + s.n + '」を消します。' + (nv ? '参拝 ' + nv + ' 件' + (ng ? 'と御朱印 ' + ng + ' 体' : '') + 'も一緒にごみ箱に入ります（写真も）。' : '') + (s.wish ? '行きたい寺社のメモも一緒に消えます。' : '') + '30日のあいだは設定の「ごみ箱」から' + (nv ? 'まとめて' : '') + '元に戻せます。', nv ? '記録ごと消す' : '消す', async () => {
    try { const r = await call('delShrine', id, nv > 0); D = r.data; cache(); renderAll(); $('ovShrine').classList.remove('on'); curSh = null; toast('ごみ箱に入れました'); }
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
// cr：切り抜く範囲（回転したあとの写真に対する割合 {x, y, w, h}）。なければ全体
// 写真を回転・切り抜きしたキャンバス。cr.q（回転したあとの写真に対する四隅の割合。左上・右上・右下・左下）があれば、台形をまっすぐな長方形に直す
function photoCanvas(img, rot, max, cr, ad) { const c = rawCanvas(img, rot, max, cr); if (ad) adjCanvas(c, ad); return c; }
/* 明るさ・色の補正。ad = {g:[赤,緑,青の倍率], b:明るさ, w:色あい（＋で黄色く）, k:くっきり}（b・w は -100〜100、k は 0〜100） */
function adjLut(ad) {
  const g = ad.g || [1, 1, 1], ex = Math.pow(2, -(ad.b || 0) / 100), wm = [1 + (ad.w || 0) * 0.0016, 1 + (ad.w || 0) * 0.0004, 1 - (ad.w || 0) * 0.0022], k = 1 + (ad.k || 0) * 0.009;
  return [0, 1, 2].map(c => { const t = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { let v = 255 * Math.pow(Math.min(1, i * g[c] * wm[c] / 255), ex); if (v < 235) v = Math.min(235, (v - 235) * k + 235); t[i] = v; } return t; });
}
function adjCanvas(c, ad) {
  const x = c.getContext('2d'), im = x.getImageData(0, 0, c.width, c.height), d = im.data, [r, g, b] = adjLut(ad);
  for (let i = 0; i < d.length; i += 4) { d[i] = r[d[i]]; d[i + 1] = g[d[i + 1]]; d[i + 2] = b[d[i + 2]]; }
  x.putImageData(im, 0, 0);
}
// おまかせ：写真の中の明るい所（御朱印の紙）を、少し温かい白になるようにそろえる
function autoAd(img, rot, cr) {
  const c = rawCanvas(img, rot, 260, cr), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, P = [];
  for (let i = 0; i < d.length; i += 4) P.push([d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11, d[i], d[i + 1], d[i + 2]]);
  P.sort((a, b) => a[0] - b[0]);
  const m = P.slice(Math.floor(P.length * .6), Math.max(1, Math.floor(P.length * .95))), av = [1, 2, 3].map(j => m.reduce((a, p) => a + p[j], 0) / Math.max(1, m.length)), T = [244, 240, 230];
  return { g: av.map((v, j) => Math.round(Math.max(.8, Math.min(3.2, T[j] / Math.max(1, v))) * 1000) / 1000), b: 0, w: 0, k: 15 };
}
const adNone = a => !a || (!a.b && !a.w && !a.k && (!a.g || a.g.every(v => v === 1)));
function rawCanvas(img, rot, max, cr) {
  const r = ((rot % 360) + 360) % 360, RW = r % 180 ? img.height : img.width, RH = r % 180 ? img.width : img.height;
  const k = cr || { x: 0, y: 0, w: 1, h: 1 }, cw = k.w * RW, ch = k.h * RH;
  const s = Math.min(1, max / Math.max(cw, ch)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(cw * s)); c.height = Math.max(1, Math.round(ch * s));
  if (!k.q) {
    const x = c.getContext('2d'); x.translate(-k.x * RW * s + RW * s / 2, -k.y * RH * s + RH * s / 2); x.rotate(r * Math.PI / 180);
    x.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s);
    return c;
  }
  // 元の写真を同じ縮尺で回転して描き、出来上がりの1点ずつ、元の写真のどこかを射影変換で求めて色を取る（となりの4点をまぜる）
  const sw = Math.max(1, Math.round(RW * s)), sh = Math.max(1, Math.round(RH * s)), src = document.createElement('canvas');
  src.width = sw; src.height = sh;
  const sx = src.getContext('2d'); sx.translate(sw / 2, sh / 2); sx.rotate(r * Math.PI / 180);
  sx.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s);
  const S = sx.getImageData(0, 0, sw, sh).data, W = c.width, H = c.height, x = c.getContext('2d'), out = x.createImageData(W, H), O = out.data;
  const P = k.q.map(p => [p[0] * sw, p[1] * sh]), m = sq2quad(P);
  for (let v = 0; v < H; v++) {
    const fv = 0.004 + 0.992 * (v + 0.5) / H;   // ふちに机が細く残らないよう、ごくわずか内側を取る
    for (let u = 0; u < W; u++) {
      const fu = 0.004 + 0.992 * (u + 0.5) / W, z = m[6] * fu + m[7] * fv + 1;
      let px = (m[0] * fu + m[1] * fv + m[2]) / z - 0.5, py = (m[3] * fu + m[4] * fv + m[5]) / z - 0.5;
      if (px < 0) px = 0; else if (px > sw - 1) px = sw - 1;
      if (py < 0) py = 0; else if (py > sh - 1) py = sh - 1;
      const x0 = px | 0, y0 = py | 0, x1 = x0 < sw - 1 ? x0 + 1 : x0, y1 = y0 < sh - 1 ? y0 + 1 : y0, ax = px - x0, ay = py - y0;
      const i00 = (y0 * sw + x0) * 4, i10 = (y0 * sw + x1) * 4, i01 = (y1 * sw + x0) * 4, i11 = (y1 * sw + x1) * 4, o = (v * W + u) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const a = S[i00 + ch] + (S[i10 + ch] - S[i00 + ch]) * ax, b = S[i01 + ch] + (S[i11 + ch] - S[i01 + ch]) * ax;
        O[o + ch] = a + (b - a) * ay;
      }
      O[o + 3] = 255;
    }
  }
  x.putImageData(out, 0, 0);
  return c;
}
// 正方形 (0,0)(1,0)(1,1)(0,1) を四隅 P（左上・右上・右下・左下）へ移す射影変換 [a,b,c,d,e,f,g,h]
function sq2quad(P) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = P;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) return [x1 - x0, x3 - x0, x0, y1 - y0, y3 - y0, y0, 0, 0];
  const dn = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / dn, h = (dx1 * dy3 - dx3 * dy1) / dn;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h];
}
// 四隅から、直したあとの大きさ（回転したあとの写真に対する割合）を決める：向かい合う辺の長さの平均
function quadCr(q, RW, RH) {
  const P = q.map(p => [p[0] * RW, p[1] * RH]), L = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
  const w = (L(0, 1) + L(3, 2)) / 2, h = (L(0, 3) + L(1, 2)) / 2, xs = q.map(p => p[0]), ys = q.map(p => p[1]);
  return { q, x: Math.min(...xs), y: Math.min(...ys), w: w / RW, h: h / RH };
}
function toJpeg(img, rot, max, q, cr, ad) { return photoCanvas(img, rot, max, cr, ad).toDataURL('image/jpeg', q); }
// 送る形に：標準の画質（長い辺 2000px・0.5MB ほど）と一覧用の小さい写真
function makePhoto(it) {
  const cv = photoCanvas(it.img, it.rot, 2000, it.cr, it.ad);   // 台形を直すのは時間がかかるので1回だけ
  let q = 0.82, full = cv.toDataURL('image/jpeg', q);
  while (full.length > 0.75e6 && q > 0.5) { q -= 0.1; full = cv.toDataURL('image/jpeg', q); }
  return { full, thumb: toJpeg(it.img, it.rot, 480, 0.72, it.cr, it.ad) };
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
// 保存してある写真を、入力中の写真と同じ形にする（送り直さない。回転したときだけ大きい写真を読んで作り直す）
const oldItem = x => ({ src: x, up: x, url: '', rot: 0, img: null });
const phImg = (it, alt) => it.prev ? `<img src="${it.prev}" alt="${alt}">` : `<img ${it.url ? `src="${it.url}"` : `data-pid="${esc(it.src.t)}"`} alt="${alt}"${rotStyle(it.rot)}>`;
// 大きい写真（詳細・回転のとき）。端末に取っておく
async function fullPhoto(f) {
  if (MEM[f]) return MEM[f];
  const c = await PC.get(f); if (c) return (MEM[f] = c);
  const r = await call('photos', [f]);
  if (r[f]) { MEM[f] = r[f]; PC.put(f, r[f]); }
  return r[f] || null;
}
function fillFull(root) { root.querySelectorAll('img[data-full]').forEach(async e => { try { const u = await fullPhoto(e.dataset.full); if (u && e.isConnected) e.src = u; } catch (x) { } }); }
const urlImg = u => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ng(new Error('写真を読み込めませんでした')); i.src = u; });
async function ensureImg(it) {
  if (it.img) return;
  const u = await fullPhoto(it.src.f);
  if (!u) throw new Error('写真を読み込めませんでした');
  it.img = await urlImg(u);
}
async function turn(it) { await ensureImg(it); it.rot = (it.rot + 90) % 360; it.up = null; it.cr = null; it.prev = it.ad ? toJpeg(it.img, it.rot, 480, 0.8, null, it.ad) : null; }
// 切り抜く：写真の上に枠を出し、四隅か枠の中を引っぱって紙の部分に合わせる。決めたら true
let cropEl = null;
function cropPhoto(it, adj) {   // adj：明るさ・色から始める
  if (!cropEl) {
    cropEl = document.createElement('div'); cropEl.className = 'crop';
    cropEl.innerHTML = '<div class="cmode" style="margin:0 0 6px"><button type="button" id="cTc">切り抜き</button><button type="button" id="cTa">明るさ・色</button></div><div class="ct" id="cT"></div><div class="cst" id="cSt"><canvas id="cCv"></canvas><div class="cbx" id="cBx"><i class="ch" data-h="tl"></i><i class="ch" data-h="tr"></i><i class="ch" data-h="bl"></i><i class="ch" data-h="br"></i></div><svg class="cq" id="cQ"></svg></div>'
      + '<div class="cadj" id="cAdj"><div class="cbt" style="margin-top:0"><button type="button" class="btn" id="cAuto"><span class="ti ti-sparkles"></span> おまかせで直す</button><button type="button" class="btn" id="cOrg" aria-pressed="false">元の写真を見る</button></div>'
      + [['b', '明るさ', '暗く', '明るく', -100], ['w', '色あい', '青く', '黄色く', -100], ['k', 'くっきり', '弱く', '強く', 0]].map(s => '<label class="csl"><b>' + s[1] + '</b><small>' + s[2] + '</small><input type="range" min="' + s[4] + '" max="100" step="1" data-ad="' + s[0] + '" aria-label="' + s[1] + '"><small>' + s[3] + '</small></label>').join('') + '<button type="button" class="clnk" id="cOff">補正をやめる（元の色に戻す）</button></div>'
      + '<div class="cmode" id="cMode"><button type="button" id="cMr">長方形で切り抜く</button><button type="button" id="cMq">四隅を合わせて斜めを直す</button></div>'
      + '<div class="cbt" id="cTool"><button type="button" class="btn" id="cRot"><span class="ti ti-rotate-clockwise"></span> 回転</button><button type="button" class="btn" id="cAll"><span class="ti ti-maximize"></span> 全体に戻す</button></div>'
      + '<div class="cbt"><button type="button" class="btn" id="cNo">やめる</button><button type="button" class="btn pri" id="cOk">決める</button></div>';
    document.body.appendChild(cropEl);
  }
  return new Promise(done => {
    // R：長方形の枠（表示の px）。Q：四隅（左上・右上・右下・左下、表示の px）。quad：四隅の形か
    let rot = it.rot || 0, R, Q, dw, dh, drag = null, quad = !!(it.cr && it.cr.q);
    let ad = it.ad ? Object.assign({}, it.ad) : null, col = false, org = false, base = null;
    const full = () => [[0, 0], [dw, 0], [dw, dh], [0, dh]];
    const show = () => {
      $('cTc').className = col ? '' : 'on'; $('cTa').className = col ? 'on' : ''; $('cAdj').style.display = col ? '' : 'none'; $('cMode').style.display = $('cTool').style.display = col ? 'none' : '';
      if (col) { $('cBx').style.display = $('cQ').style.display = 'none'; return; }
      $('cT').textContent = quad ? '四隅を御朱印の紙の角に合わせてください。斜めに撮った写真をまっすぐに直します' : '四隅を引っぱって、御朱印の紙の部分に合わせてください';
      $('cMr').className = quad ? '' : 'on'; $('cMq').className = quad ? 'on' : '';
      $('cBx').style.display = quad ? 'none' : ''; $('cQ').style.display = quad ? '' : 'none';
      if (quad) {
        const pts = Q.map(p => p[0] + ',' + p[1]).join(' '), big = 9999;
        $('cQ').setAttribute('width', dw); $('cQ').setAttribute('height', dh);
        $('cQ').innerHTML = '<path fill="rgba(0,0,0,.6)" fill-rule="evenodd" d="M' + -big + ',' + -big + 'H' + big + 'V' + big + 'H' + -big + 'Z M' + Q.map(p => p[0] + ',' + p[1]).join(' L') + 'Z"/>'
          + '<polygon points="' + pts + '" fill="none" stroke="#fff" stroke-width="2"/>'
          + Q.map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="11" fill="rgba(255,255,255,.25)" stroke="#fff" stroke-width="3"/>').join('');
      } else { const b = $('cBx').style; b.left = R.x + 'px'; b.top = R.y + 'px'; b.width = R.w + 'px'; b.height = R.h + 'px'; }
    };
    const draw = cr => {
      // 角のつまみが画面の外に出ないよう、まわりに少し余白をとる（iPhone の上下の切り欠きの分も）
      const sw = Math.min(innerWidth - 56, 420), cs = getComputedStyle(cropEl), sh = Math.max(160, innerHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 240);
      const r90 = rot % 180 !== 0, iw = r90 ? it.img.height : it.img.width, ih = r90 ? it.img.width : it.img.height, s = Math.min(sw / iw, sh / ih);
      dw = Math.round(iw * s); dh = Math.round(ih * s);
      const cv = $('cCv'), pr = window.devicePixelRatio || 1; cv.width = dw * pr; cv.height = dh * pr; cv.style.width = dw + 'px'; cv.style.height = dh + 'px';
      const x = cv.getContext('2d'); x.setTransform(pr, 0, 0, pr, 0, 0); x.translate(dw / 2, dh / 2); x.rotate(rot * Math.PI / 180);
      x.drawImage(it.img, -it.img.width * s / 2, -it.img.height * s / 2, it.img.width * s, it.img.height * s);
      if (!adNone(ad)) adjCanvas(cv, ad);
      $('cSt').style.width = dw + 'px'; $('cSt').style.height = dh + 'px';
      R = cr && !cr.q ? { x: cr.x * dw, y: cr.y * dh, w: cr.w * dw, h: cr.h * dh } : { x: 0, y: 0, w: dw, h: dh };
      Q = cr && cr.q ? cr.q.map(p => [p[0] * dw, p[1] * dh]) : full();
      show();
    };
    cropEl.classList.add('on'); draw(it.cr);
    const st = $('cSt'), MIN = 40;
    const inQ = (px, py) => { let c = false; for (let i = 0, j = 3; i < 4; j = i++) { const [xi, yi] = Q[i], [xj, yj] = Q[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c; } return c; };
    // 押した場所に一番近い角をつかむ（44px 以内）。角の外側や写真のふちの外を押しても動かせるように、画面全体で受ける
    cropEl.onpointerdown = e => {
      if (col || e.target.closest('button')) return;
      const r = st.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      const cs = quad ? { 0: Q[0], 1: Q[1], 2: Q[2], 3: Q[3] } : { tl: [R.x, R.y], tr: [R.x + R.w, R.y], bl: [R.x, R.y + R.h], br: [R.x + R.w, R.y + R.h] };
      let h = '', best = 44;
      for (const k in cs) { const d = Math.hypot(px - cs[k][0], py - cs[k][1]); if (d < best) { best = d; h = k; } }
      if (!h) { if (quad ? inQ(px, py) : px >= R.x && px <= R.x + R.w && py >= R.y && py <= R.y + R.h) h = 'm'; else return; }
      e.preventDefault(); drag = { h, x: e.clientX, y: e.clientY, r: Object.assign({}, R), q: Q.map(p => p.slice()) };
      try { cropEl.setPointerCapture(e.pointerId); } catch (_) { }
    };
    cropEl.onpointermove = e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, o = drag.r, cl = (v, a, b) => Math.max(a, Math.min(b, v));
      if (quad) {
        if (drag.h === 'm') {
          const xs = drag.q.map(p => p[0]), ys = drag.q.map(p => p[1]);
          const mx = cl(dx, -Math.min(...xs), dw - Math.max(...xs)), my = cl(dy, -Math.min(...ys), dh - Math.max(...ys));
          Q = drag.q.map(p => [p[0] + mx, p[1] + my]);
        } else { const i = +drag.h; Q = drag.q.map(p => p.slice()); Q[i] = [cl(drag.q[i][0] + dx, 0, dw), cl(drag.q[i][1] + dy, 0, dh)]; }
      } else if (drag.h === 'm') R = { x: cl(o.x + dx, 0, dw - o.w), y: cl(o.y + dy, 0, dh - o.h), w: o.w, h: o.h };
      else {
        let l = o.x, t = o.y, rr = o.x + o.w, bb = o.y + o.h;
        if (drag.h[1] === 'l') l = Math.max(0, Math.min(rr - MIN, l + dx)); else rr = Math.min(dw, Math.max(l + MIN, rr + dx));
        if (drag.h[0] === 't') t = Math.max(0, Math.min(bb - MIN, t + dy)); else bb = Math.min(dh, Math.max(t + MIN, bb + dy));
        R = { x: l, y: t, w: rr - l, h: bb - t };
      }
      show();
    };
    cropEl.onpointerup = cropEl.onpointercancel = () => { drag = null; };
    // 形を切り替えるときは、今の枠をそのまま引きつぐ
    $('cMr').onclick = () => { if (!quad) return; const xs = Q.map(p => p[0]), ys = Q.map(p => p[1]); R = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; quad = false; show(); };
    $('cMq').onclick = () => { if (quad) return; Q = [[R.x, R.y], [R.x + R.w, R.y], [R.x + R.w, R.y + R.h], [R.x, R.y + R.h]]; quad = true; show(); };
    // 明るさ・色：切り抜いたあとの写真で見ながら直す
    const paint = () => {
      const cv = $('cCv'); cv.width = base.width; cv.height = base.height; cv.getContext('2d').drawImage(base, 0, 0);
      if (!org && !adNone(ad)) adjCanvas(cv, ad);
      $('cOrg').setAttribute('aria-pressed', org); $('cOrg').textContent = org ? '直したほうを見る' : '元の写真を見る';
      $('cAdj').querySelectorAll('[data-ad]').forEach(i => { i.value = ad ? ad[i.dataset.ad] || 0 : 0; });
      $('cOff').disabled = $('cOrg').disabled = adNone(ad);
    };
    $('cTa').onclick = () => {
      if (col) return; const cr = getCr(); if (cr === false) return;
      col = true; org = false; show(); $('cT').textContent = 'まず「おまかせで直す」を。足りなければ、つまみで合わせてください';
      const cs = getComputedStyle(cropEl), sw = Math.min(innerWidth - 56, 420), sh = Math.max(150, innerHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 370), pr = Math.min(2, window.devicePixelRatio || 1);
      const one = rawCanvas(it.img, rot, 1200, cr), s = Math.min(sw / one.width, sh / one.height); base = document.createElement('canvas'); base.width = Math.round(one.width * s * pr); base.height = Math.round(one.height * s * pr); base.getContext('2d').drawImage(one, 0, 0, base.width, base.height);
      const W = one.width * s + 'px', H = one.height * s + 'px'; $('cCv').style.width = $('cSt').style.width = W; $('cCv').style.height = $('cSt').style.height = H;
      paint();
    };
    if (adj) queueMicrotask(() => $('cTa').onclick());
    $('cTc').onclick = () => { if (!col) return; const cr = getCr(), q0 = quad; col = false; draw(cr); quad = q0; if (quad && !(cr && cr.q)) Q = [[R.x, R.y], [R.x + R.w, R.y], [R.x + R.w, R.y + R.h], [R.x, R.y + R.h]]; show(); };
    $('cAuto').onclick = () => { ad = autoAd(it.img, rot, getCr() || null); org = false; paint(); };
    $('cOrg').onclick = () => { org = !org; paint(); };
    $('cOff').onclick = () => { ad = null; org = false; paint(); };
    $('cAdj').querySelectorAll('[data-ad]').forEach(i => i.oninput = () => { ad = Object.assign({ g: [1, 1, 1], b: 0, w: 0, k: 0 }, ad); ad[i.dataset.ad] = +i.value; org = false; paint(); });
    $('cRot').onclick = () => { rot = (rot + 90) % 360; draw(null); };
    $('cAll').onclick = () => { R = { x: 0, y: 0, w: dw, h: dh }; Q = full(); show(); };
    const end = v => { cropEl.classList.remove('on'); done(v); };
    $('cNo').onclick = () => end(false);
    // 今の枠を、写真に対する割合に（全体なら null、狭すぎるときは false）
    const getCr = () => {
      let cr;
      // 四隅がほぼ長方形のままなら、長方形の切り抜きとして扱う（直す計算をしない）
      const rectQ = Math.abs(Q[0][1] - Q[1][1]) < 2 && Math.abs(Q[3][1] - Q[2][1]) < 2 && Math.abs(Q[0][0] - Q[3][0]) < 2 && Math.abs(Q[1][0] - Q[2][0]) < 2;
      if (quad && !rectQ) {
        const xs = Q.map(p => p[0]), ys = Q.map(p => p[1]);
        if (Math.max(...xs) - Math.min(...xs) < MIN || Math.max(...ys) - Math.min(...ys) < MIN) { toast('四隅をもう少し広げてください'); return false; }
        const r90 = rot % 180 !== 0, RW = r90 ? it.img.height : it.img.width, RH = r90 ? it.img.width : it.img.height;
        cr = quadCr(Q.map(p => [p[0] / dw, p[1] / dh]), RW, RH);
      } else {
        const b = quad ? { x: Q[0][0], y: Q[0][1], w: Q[1][0] - Q[0][0], h: Q[3][1] - Q[0][1] } : R;
        cr = { x: b.x / dw, y: b.y / dh, w: b.w / dw, h: b.h / dh };
        if (cr.x < 0.005 && cr.y < 0.005 && cr.w > 0.99 && cr.h > 0.99) cr = null;
      }
      return cr;
    };
    $('cOk').onclick = () => {
      const cr = getCr(); if (cr === false) return;
      if (adNone(ad)) ad = null;
      const same = (a, b) => !a && !b || a && b && !a.q === !b.q && (a.q ? a.q.every((p, i) => Math.abs(p[0] - b.q[i][0]) < 0.002 && Math.abs(p[1] - b.q[i][1]) < 0.002) : ['x', 'y', 'w', 'h'].every(k => Math.abs(a[k] - b[k]) < 0.002));
      if (rot === (it.rot || 0) && same(it.cr, cr) && JSON.stringify(it.ad || null) === JSON.stringify(ad)) { end(false); return; }
      it.rot = rot; it.cr = cr; it.ad = ad; end(true);
    };
  });
}
// 入力中の写真（記録・編集）を切り抜く。変えたら送り直す
async function cropItem(it) {
  await ensureImg(it);
  if (!(await cropPhoto(it))) return false;
  it.up = null; it.prev = it.cr || it.ad ? toJpeg(it.img, it.rot, 480, 0.8, it.cr, it.ad) : null;
  return true;
}
// 写真を大きく見る
function viewPhoto(t, f) {
  $('phvImg').src = MEM[t] || ''; $('phvMsg').textContent = '読み込んでいます…'; $('phv').classList.add('on');
  fullPhoto(f).then(u => { if (u) $('phvImg').src = u; $('phvMsg').textContent = ''; }).catch(e => { $('phvMsg').textContent = msgOf(e); });
}
$('phv').onclick = () => { $('phv').classList.remove('on'); $('phvImg').removeAttribute('src'); };
document.addEventListener('click', e => {
  const i = e.target.closest('img[data-vf],img[data-full]'); if (!i || !i.dataset.pid) return;
  viewPhoto(i.dataset.pid, i.dataset.vf || i.dataset.full);
});

/* ---- 御朱印の紙・記録の一覧 ---- */
const allG = () => (D ? D.visits : []).slice().sort((a, b) => (b.d > a.d ? 1 : b.d < a.d ? -1 : (b.created || 0) - (a.created || 0))).flatMap(v => (v.g || []).map(g => ({ v, g })));
var QUEUE = [];   // 圏外でためた記録（下の「圏外のとき」）
// 御朱印が使うページ（「2ページ分」なら p と p+1）と、表に出すページの書き方
const gps = g => g.two ? [+g.p, +g.p + 1] : [+g.p];
const pLb = g => g.two ? g.p + '・' + (+g.p + 1) : String(g.p);
const usedPages = bid => { const s = new Set(); (D ? D.visits : []).forEach(v => (v.g || []).forEach(g => { if (g.b === bid) gps(g).forEach(p => s.add(p)); })); QUEUE.forEach(q => q.g.forEach(g => { if (g.b === bid) gps(g).forEach(p => s.add(p)); })); return s; };
const bookById = id => (D ? D.books : []).find(b => b.id === id);
const dmain = d => D && D.prefs && D.prefs.df === 's' ? sdate(d) : wdate(d);
const kdate = s => { const [y, m, d] = s.split('-').map(Number); return wyear(y, m, d, true) + kn(m) + '月' + kn(d) + '日'; };
// 選ぶボタンなどの名前：山号とかっこ書きだけ外す（縮めると「川越氷川神社」と「氷川神社」の見分けがつかない）
const fullNm = n => String(n || '').replace(/^.*\s/, '').replace(/（.*）/, '');
const shortName = n => { const s = String(n || '').replace(/^.*\s/, '').replace(/（.*）/, ''); return s.length > 5 ? s.slice(-4) : s; };
// 御朱印の紙。o：''（押すと詳細）・'big'（詳細の大きい画像）・'plain'（押しても何もしない）
function paper(v, g, o) {
  const s = shById(v.s) || { n: '', k: '' }, lb = esc(s.n) + 'の御朱印 ' + sdate(v.d);
  const half = o === 'hl' || o === 'hr', at = g && (!o || half) ? ` data-g="${esc(g.id)}" role="button" tabindex="0"` : '';
  const cls = half ? ' ' + o : g && g.two && o !== 'big' ? ' two' : '';
  if (g && g.img) return `<div class="paper${cls}"${at} aria-label="${lb}"><img data-pid="${esc(g.img.t)}"${o === 'big' ? ` data-full="${esc(g.img.f)}"` : ''} alt="${lb}"></div>`;
  const c = shortName(s.n) || '御朱印';
  return `<div class="paper"${at} aria-label="${lb}"><span class="v hb">奉拝</span><span class="sl${s.k === '寺' ? ' sq' : ''}">${esc(c[0])}</span><span class="v nm">${esc(c)}</span><span class="v dt">${kdate(v.d)}</span></div>`;
}
// 寺社のページの「この寺社での記録」
function visitsHtml(id) {
  const vs = visitsOf(id).slice().sort((a, b) => (b.d > a.d ? 1 : b.d < a.d ? -1 : 0));
  if (!vs.length) return '<p style="color:var(--mute);font-size:14px">まだ参拝の記録はありません。</p>';
  return vs.map(v => `<div class="vrow"><div class="vh"><div class="t1" style="font-family:var(--tf)">${dmain(v.d)}${v.t ? ' ' + esc(v.t) : ''}</div><button type="button" class="dirb" data-ev="${esc(v.id)}"><span class="ti ti-pencil"></span> 編集</button></div>
    <div style="font-size:12px;color:var(--mute)">${esc(v.w || '天気なし')}${v.m ? '・' + esc(v.m) : ''}</div>
    ${(v.ph || []).length ? `<div class="exs" style="margin-top:6px">${v.ph.map(x => `<div><img data-pid="${esc(x.t)}" data-vf="${esc(x.f)}" alt="境内の写真"></div>`).join('')}</div>` : ''}
    ${(v.g || []).length ? `<div class="strip" style="margin-top:8px">${v.g.map(g => `<div>${paper(v, g)}<div class="cap">${esc((bookById(g.b) || {}).n || '')} ${pLb(g)}ページ・¥${g.fee}</div></div>`).join('')}</div>` : '<div style="font-size:13px;color:var(--mute);margin-top:4px">御朱印なし（参拝だけ）</div>'}</div>`).join('');
}
const isMile = n => n > 0 && (n < 50 ? n % 10 === 0 : n % 50 === 0);

/* ---- 御朱印帳を開いてめくる ---- */
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const bk = { id: '', cur: 0, n: 0, busy: false, th: 0, rtl: LS.get('pg.rtl') !== '0', spread: LS.get('pg.spread') !== '0' };
const findG = id => { for (const v of (D ? D.visits : [])) { const g = (v.g || []).find(y => y.id === id); if (g) return { v, g }; } return null; };
const gAt = k => { for (const v of (D ? D.visits : [])) { const g = (v.g || []).find(y => y.b === bk.id && gps(y).includes(k + 1)); if (g) return { v, g }; } return null; };
const pageHtml = k => {
  if (k < 0 || k >= bk.n) return '<div class="nopage"></div>';
  const x = gAt(k), firstHalf = x && x.g.p === k + 1;
  const o = x && x.g.two ? ((firstHalf === bk.rtl) ? 'hr' : 'hl') : '';
  return (x ? paper(x.v, x.g, o) : '<div class="empty">空きページ</div>') + `<span class="pno">${k + 1}</span>`;
};
const units = () => bk.spread ? Math.ceil(bk.n / 2) : bk.n;
const first = u => bk.spread ? u * 2 : u;
const sgn = () => bk.rtl ? 1 : -1;
function showShelf() { $('shelfView').hidden = false; $('openView').hidden = true; bk.id = ''; }
// 帳を開く。page：開くページ（0 から）。null なら今のページのまま
function openBook(id, page) {
  const b = bookById(id); if (!b) return;
  const pr = D.prefs || {};
  if (pr.rtl) bk.rtl = pr.rtl === '1';
  if (pr.spread) bk.spread = pr.spread === '1';
  const keep = page == null && bk.id === id;
  const sp = keep ? first(bk.cur) : Math.max(0, Math.min(b.pages - 1, page || 0));
  bk.id = id; bk.n = b.pages; bk.busy = false;
  bk.cur = Math.min(bk.spread ? Math.floor(sp / 2) : sp, units() - 1);
  $('bkTitle').textContent = b.n;
  $('bkSub').textContent = [b.from ? b.from + 'で受けた' : '', b.d ? dmain(b.d) + 'から' : '', b.pages + 'ページ中 ' + usedPages(id).size + 'ページ使用', b.st === '満帳' ? '満帳' : ''].filter(Boolean).join('・');
  $('shelfView').hidden = true; $('openView').hidden = false;
  bookIdle();
}
function pageCap() {
  const a = first(bk.cur), nm = k => { const x = gAt(k); return x ? fullNm((shById(x.v.s) || {}).n) : ''; };
  if (!bk.spread) return (a + 1) + ' / ' + bk.n + ' ページ' + (nm(a) ? '・' + nm(a) : '');
  const b = Math.min(a + 1, bk.n - 1), ga = gAt(a), gb = gAt(b), ns = [a, b].filter((k, i) => i === 0 || (k !== a && !(ga && gb && ga.g === gb.g))).map(nm).filter(Boolean);
  return (a + 1) + (b > a ? '–' + (b + 1) : '') + ' / ' + bk.n + ' ページ' + (ns.length ? '・' + ns.join('、') : '');
}
function setLeaf(th) {
  bk.th = th; $('leaf').style.transform = `rotateY(${sgn() * th}deg)`;
  const k = Math.sin(th * Math.PI / 180);
  $('lfS').style.opacity = (k * .9).toFixed(3); $('lfS2').style.opacity = (k * .6).toFixed(3);
  const u = $('hL').querySelector('.ushade'); if (u) u.style.opacity = (k * .8).toFixed(3);
}
function layout() { $('book').className = 'book ' + (bk.rtl ? 'rtl' : 'ltr') + ' ' + (bk.spread ? 'spread' : 'single'); $('leaf').style.transformOrigin = bk.rtl ? 'right center' : 'left center'; }
// めくっていないとき：紙は display:none で消し、中身も空にする（iPhone の Safari で紙が残って見えたため）
function bookIdle() {
  layout(); $('leaf').className = 'leaf'; $('leaf').style.transform = ''; $('lfF').innerHTML = ''; $('lfB').innerHTML = '';
  const a = first(bk.cur);
  if (bk.spread) { $('hS').innerHTML = pageHtml(a); $('hL').innerHTML = pageHtml(a + 1) + '<div class="ushade"></div>'; }
  else { $('hS').innerHTML = ''; $('hL').innerHTML = pageHtml(a) + '<div class="ushade"></div>'; }
  $('pn').textContent = pageCap();
  const nx = bk.spread ? '次の見開き' : '次のページ', pv = bk.spread ? '前の見開き' : '前のページ';
  const L = bk.rtl ? { t: nx, d: 1 } : { t: pv, d: -1 }, R = bk.rtl ? { t: pv, d: -1 } : { t: nx, d: 1 };
  $('pgL').innerHTML = `<span class="ti ti-chevron-left"></span> ${L.t}`; $('pgL').dataset.d = L.d;
  $('pgR').innerHTML = `${R.t} <span class="ti ti-chevron-right"></span>`; $('pgR').dataset.d = R.d;
  [$('pgL'), $('pgR')].forEach(b => { const t = bk.cur + (+b.dataset.d); b.style.opacity = t < 0 || t >= units() ? .35 : 1; });
  $('dirT').innerHTML = `<span class="ti ti-arrows-left-right"></span> ${bk.rtl ? '右開き' : '左開き'}`;
  $('modeT').innerHTML = `<span class="ti ti-${bk.spread ? 'book' : 'file'}"></span> ${bk.spread ? '見開き' : '1ページ'}`;
  fillPhotos($('book'));
}
function prep(d) {
  const t = bk.cur + d; if (t < 0 || t >= units()) return false;
  $('leaf').className = 'leaf on'; const a = first(bk.cur);
  if (bk.spread) {
    if (d === 1) { $('hS').innerHTML = pageHtml(a); $('hL').innerHTML = pageHtml(a + 3) + '<div class="ushade"></div>'; $('lfF').innerHTML = pageHtml(a + 1); $('lfB').innerHTML = pageHtml(a + 2); }
    else { $('hS').innerHTML = pageHtml(a - 2); $('hL').innerHTML = pageHtml(a + 1) + '<div class="ushade"></div>'; $('lfF').innerHTML = pageHtml(a - 1); $('lfB').innerHTML = pageHtml(a); }
  } else {
    $('lfB').innerHTML = '<div class="blank"></div>';
    if (d === 1) { $('hL').innerHTML = pageHtml(t) + '<div class="ushade"></div>'; $('lfF').innerHTML = pageHtml(bk.cur); }
    else { $('hL').innerHTML = pageHtml(bk.cur) + '<div class="ushade"></div>'; $('lfF').innerHTML = pageHtml(t); }
  }
  fillPhotos($('book'));
  setLeaf(d === 1 ? 0 : 180); return true;
}
// 離したあとは、残りの角度に合わせた短い時間で動き終える
function finish(d, done) {
  const lf = $('leaf'); bk.busy = true;
  const to = done ? (d === 1 ? 180 : 0) : (d === 1 ? 0 : 180), sec = 0.16 + 0.34 * Math.abs(to - (bk.th || 0)) / 180;
  lf.style.transitionDuration = sec.toFixed(2) + 's';
  const end = () => { if (!bk.busy) return; bk.busy = false; if (done) bk.cur += d; bookIdle(); };
  if (RM.matches) { end(); return; }
  void lf.offsetWidth; lf.classList.add('anim'); setLeaf(to);
  lf.addEventListener('transitionend', end, { once: true }); setTimeout(end, sec * 1000 + 120);
}
function bounce() { const b = $('book'); if (b.animate && !RM.matches) b.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${sgn() * -6}px)` }, { transform: 'translateX(0)' }], { duration: 220 }); toast(bk.cur === 0 ? '最初のページです' : '最後のページです'); }
function flip(d) { if (bk.busy) return; if (!prep(d)) { bounce(); return; } if (RM.matches) { bk.cur += d; bookIdle(); return; } requestAnimationFrame(() => finish(d, true)); }
const bkPref = (k, v) => { LS.set('pg.' + k, v); if (D) { D.prefs[k] = v; cache(); } call('savePrefs', { [k]: v }).catch(() => { }); };
$('modeT').onclick = () => { if (bk.busy) return; const a = first(bk.cur); bk.spread = !bk.spread; bk.cur = bk.spread ? Math.floor(a / 2) : a; bkPref('spread', bk.spread ? '1' : '0'); bookIdle(); };
$('dirT').onclick = () => { if (bk.busy) return; bk.rtl = !bk.rtl; bkPref('rtl', bk.rtl ? '1' : '0'); bookIdle(); };
$('pgL').onclick = () => flip(+$('pgL').dataset.d);
$('pgR').onclick = () => flip(+$('pgR').dataset.d);
$('bkBack').onclick = () => showShelf();
$('bkEdit').onclick = () => openBookForm(bk.id);
$('bookwrap').addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); flip((e.key === 'ArrowLeft') === bk.rtl ? 1 : -1); } });
// 指でめくる：12px 動くまでは始めない。紙は指の動きに比例。48px 未満のずれではめくれない
{
  let st = null, dragged = false;
  const W = () => $('book').clientWidth, wrap = $('bookwrap');
  wrap.addEventListener('pointerdown', e => { if (bk.busy || e.button > 0) return; st = { x: e.clientX, y: e.clientY, d: 0, p: 0, id: e.pointerId, lx: e.clientX, lt: performance.now(), v: 0, raf: 0 }; dragged = false; });
  wrap.addEventListener('pointermove', e => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.d) {
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy)) return;
      const d = dx * sgn() > 0 ? 1 : -1;
      if (!prep(d)) { st = null; bounce(); return; }
      st.d = d; dragged = true; try { wrap.setPointerCapture(e.pointerId); } catch (_) { }
    }
    const now = performance.now(), dt = Math.max(16, now - st.lt);
    st.v = 0.7 * st.v + 0.3 * ((e.clientX - st.lx) / dt); st.lx = e.clientX; st.lt = now; st.dx = dx;
    const trav = W() * (bk.spread ? 0.85 : 1);
    st.p = dx * sgn() * st.d < 0 ? 0 : Math.min(1, Math.abs(dx) / trav);
    if (!st.raf) st.raf = requestAnimationFrame(() => { if (st) { st.raf = 0; setLeaf(st.d === 1 ? st.p * 180 : 180 - st.p * 180); } });
  });
  const up = e => {
    if (!st || e.pointerId !== st.id) return;
    const s0 = st; st = null; if (s0.raf) cancelAnimationFrame(s0.raf);
    if (!s0.d) return;
    setLeaf(s0.d === 1 ? s0.p * 180 : 180 - s0.p * 180);
    const fl = s0.v * sgn() * s0.d, far = Math.abs(s0.dx || 0) >= 48;
    finish(s0.d, far && ((s0.p > .3 && fl > -0.15) || (s0.p > .15 && fl > 0.6)));
  };
  wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  wrap.addEventListener('click', e => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);
}

/* ---- 御朱印の詳細 ---- */
let curG = null;
const dboth = d => D && D.prefs && D.prefs.df === 's' ? sdate(d) + '（' + wdate(d) + '）' : wdate(d) + '（' + sdate(d) + '）';
document.addEventListener('click', e => { const p = e.target.closest('[data-g]'); if (p && findG(p.dataset.g)) openG(p.dataset.g); });
document.addEventListener('keydown', e => { const p = e.target.closest && e.target.closest('[data-g]'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openG(p.dataset.g); } });
document.addEventListener('click', e => { const b = e.target.closest('[data-ev]'); if (b) editVisit(b.dataset.ev); });
function openG(id, keep) {
  const x = findG(id); if (!x) { $('ovG').classList.remove('on'); return; }
  const y = $('ovG').scrollTop;
  if (!keep) raise('ovG');
  curG = id;
  const { v, g } = x, s = shById(v.s) || { n: '' }, b = bookById(g.b) || { n: '（なし）' };
  const list = allG(), k = list.findIndex(o => o.g.id === id);
  const nb = d => { const o = list[k + d]; return o ? `data-gn="${esc(o.g.id)}"` : 'disabled style="opacity:.35"'; };
  $('gBody').innerHTML = `<div class="ovh" style="justify-content:space-between;margin-right:-10px"><button class="ib" id="gBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><div style="display:flex;align-items:center;gap:2px"><button type="button" class="dirb" id="gEdit" style="font-size:13px;min-height:36px;padding:4px 14px"><span class="ti ti-pencil"></span> 編集</button>${g.img ? '<button class="ib" id="gShare" aria-label="画像にして送る"><span class="ti ti-share"></span></button>' : ''}<button class="ib favb${g.fav ? ' on' : ''}" id="gFav" aria-label="お気に入り" aria-pressed="${!!g.fav}"><span class="ti ti-heart${g.fav ? '-filled' : ''}"></span></button></div></div>
  <div class="gd">${paper(v, g, 'big')}</div>
  <div style="font-family:var(--tf);font-size:24px;line-height:1.25">${esc(s.n)}</div>
  <div style="font-size:13px;color:var(--mute);margin:2px 0 14px">${esc(placeLb(s))}</div>
  <dl class="kv">
   <dt>参拝日</dt><dd>${dboth(v.d)}${v.t ? ' ' + esc(v.t) : ''}${koyoTags(v.d)}</dd>
   <dt>天気</dt><dd>${esc(v.w || 'なし')}</dd>
   <dt>御朱印帳</dt><dd>${esc(b.n)}・${pLb(g)}ページ${g.two ? '（見開き）' : ''}</dd>
   <dt>初穂料</dt><dd>¥${(+g.fee || 0).toLocaleString()}</dd>
   ${v.g.length > 1 ? `<dt>この参拝</dt><dd>御朱印 ${v.g.length}体</dd>` : ''}
   ${g.m ? `<dt>メモ</dt><dd>${esc(g.m)}</dd>` : ''}
   ${v.m ? `<dt>参拝のメモ</dt><dd>${esc(v.m)}</dd>` : ''}
  </dl>
  ${dayBtn(v)}
  ${(g.ex || []).length ? `<div style="font-size:13px;color:var(--mute);margin-top:14px">追加の写真 ${g.ex.length}枚</div><div class="exs">${g.ex.map(p => `<div><img data-pid="${esc(p.t)}" data-vf="${esc(p.f)}" alt="追加の写真"></div>`).join('')}</div>` : ''}
  ${g.img ? '<button type="button" class="btn" id="gAd" style="width:100%;margin-top:16px"><span class="ti ti-sparkles"></span> 写真の明るさ・切り抜きを直す</button>' : ''}
  <div class="g2" style="margin-top:${g.img ? 8 : 16}px"><button class="btn" id="gShrine"><span class="ti ti-building-community"></span> 寺社のページ</button><button class="btn" id="gBook"><span class="ti ti-book-2"></span> 御朱印帳で見る</button></div>
  <div class="nav2" style="margin-top:12px"><button class="btn" ${nb(-1)}><span class="ti ti-chevron-left"></span> 新しい御朱印</button><button class="btn" ${nb(1)}>古い御朱印 <span class="ti ti-chevron-right"></span></button></div>
  <p class="note">写真の差し替え、ページや初穂料を直す・消すのは「編集」から。参拝日や境内などの写真は <button type="button" class="lnk" data-ev="${esc(v.id)}" style="padding:0;min-height:0;font-size:inherit">参拝を編集</button> から直せます。写真を押すと大きく見られます。</p>`;
  if (!keep) $('ovG').classList.remove('on'); $('ovG').classList.add('on'); $('ovG').scrollTop = keep ? y : 0;
  fillPhotos($('gBody')); fillFull($('gBody'));
  $('gBack').onclick = () => { $('ovG').classList.remove('on'); curG = null; };
  $('gEdit').onclick = () => editG(id);
  if ($('gAd')) $('gAd').onclick = () => fixPhoto(id);
  if ($('gShare')) $('gShare').onclick = () => openShare(id);
  if ($('gDay')) $('gDay').onclick = () => openDay(v.d);
  $('gFav').onclick = async () => {
    g.fav = !g.fav; openG(id, true);
    try { const r = await call('setFav', id, g.fav); D = r.data; cache(); toast(g.fav ? 'お気に入りにしました' : 'お気に入りから外しました'); }
    catch (err) { g.fav = !g.fav; openG(id, true); if (err.message !== 'AUTH') toast(msgOf(err)); }
  };
  $('gShrine').onclick = () => { if ($('ovShrine').classList.contains('on') && curSh === v.s) { $('gBack').onclick(); return; } openShrine(v.s); };   // 寺社のページから来たときは、そこへ戻る
  $('gBook').onclick = () => { ['ovG', 'ovShrine', 'ovFind'].forEach(o => $(o).classList.remove('on')); go('book'); openBook(g.b, g.p - 1); };
  $('gBody').querySelectorAll('[data-gn]').forEach(b => b.onclick = () => openG(b.dataset.gn));
}

/* ---- 御朱印の写真だけ直す：明るさ・色の画面を開き、「決める」で保存まで行う ---- */
async function fixPhoto(id) {
  const x = findG(id), b = $('gAd'); if (!x || !b || b.disabled) return;
  const lb = t => { if ($('gAd')) { $('gAd').disabled = true; $('gAd').textContent = t; } };
  lb('写真を開いています…');
  try {
    const it = oldItem(x.g.img); await ensureImg(it);
    if (await cropPhoto(it, true) && (it.cr || it.rot || !adNone(it.ad))) {
      it.up = null; lb('写真を送っています…'); await upload(it); lb('保存しています…');
      const g = (findG(id) || x).g, r = await call('saveGoshuin', id, { b: g.b, p: g.p, two: !!g.two, fee: +g.fee || 0, m: g.m || '', fav: !!g.fav, img: it.up, ex: g.ex || [], v: '' });
      D = r.data; cache(); renderAll(); toast('写真を直しました'); return;
    }
  } catch (e) { if (e.message !== 'AUTH') toast(msgOf(e)); }
  if (curG === id && $('ovG').classList.contains('on')) openG(id, true);
}

/* ---- 御朱印を直す ---- */
function editG(id) {
  const x = findG(id); if (!x) return;
  const { v, g } = x, s = shById(v.s) || { n: '' };
  const E = { img: g.img ? oldItem(g.img) : null, ex: (g.ex || []).map(oldItem) };
  const others = D.visits.filter(o => o !== v).sort((a, b) => (b.d > a.d ? 1 : b.d < a.d ? -1 : 0)).slice(0, 60);
  const B = D.books;
  $('editBody').innerHTML = `<div class="ovh"><button class="ib" id="egBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><div class="ovt">御朱印を編集</div></div>
  <form class="fm" id="egForm" novalidate>
  <div class="src" style="margin:4px 0 0">${esc(s.n)}・${dmain(v.d)}</div>
  <div class="gcard"><div><div class="ph" id="egPh"></div><button type="button" class="dirb" id="egCrop" style="width:100%;margin-top:6px"><span class="ti ti-crop"></span> 切り抜く・明るさ</button><button type="button" class="dirb" id="egRot" style="width:100%;margin-top:6px"><span class="ti ti-rotate-clockwise"></span> 回転</button></div>
  <div><div style="font-size:13px;color:var(--mute)">写真を押すと差し替えられます</div><div style="font-size:13px;color:var(--mute);margin-top:10px">追加の写真</div><div class="exs" id="egEx"></div></div></div>
  <div class="g2"><div><label for="egB">御朱印帳</label><select id="egB">${B.map(b => `<option value="${esc(b.id)}"${b.id === g.b ? ' selected' : ''}>${esc(b.n)}${b.st === '満帳' ? '（満帳）' : ''}</option>`).join('')}</select></div><div><label for="egP">ページ</label><input id="egP" type="number" min="1" inputmode="numeric" value="${g.p}"></div></div>
  <div class="src" id="egPN"></div>
  <label for="egF">初穂料（円）</label><input id="egF" type="number" min="0" step="100" inputmode="numeric" value="${+g.fee || 0}">
  <label for="egM">メモ</label><textarea id="egM" maxlength="300" placeholder="限定の御朱印・書いてくださった方など">${esc(g.m || '')}</textarea>
  ${(bookById(g.b) || {}).ord !== 'hand' ? '<p class="note" style="margin-top:4px">この御朱印帳は参拝日順に自動で並ぶので、ページはあとで並べ直されます。自分で決めたいときは、御朱印帳の「並べ替え」を使ってください。</p>' : ''}
  <label class="ckb"><input type="checkbox" id="egTwo"${g.two ? ' checked' : ''}> 見開き（2ページ分。次のページも使う）</label>
  <label class="ckb"><input type="checkbox" id="egFav"${g.fav ? ' checked' : ''}> お気に入り</label>
  <label for="egV">参拝</label><select id="egV"><option value="">この参拝のまま（${esc(fullNm(s.n))}・${sdate(v.d)}）</option>${others.map(o => `<option value="${esc(o.id)}">別の参拝へ移す：${esc(fullNm((shById(o.s) || {}).n))}・${sdate(o.d)}</option>`).join('')}</select>
  <div class="err" id="egErr" role="alert"></div>
  <button class="btn pri" id="egSave" style="width:100%;margin-top:14px">保存する</button>
  <button type="button" class="btn dng" id="egDel" style="width:100%;margin-top:8px"><span class="ti ti-trash"></span> この御朱印を消す</button>
  <p class="note">消した御朱印は設定の「ごみ箱」に入り、30日のあいだは元に戻せます。</p>
  </form>`;
  const close = () => $('ovEdit').classList.remove('on');
  const drawPh = () => {
    $('egPh').innerHTML = (E.img ? phImg(E.img, '御朱印の写真') : '<span class="ti ti-camera"></span>') + '<input type="file" accept="image/*" id="egImg" aria-label="写真を差し替える">';
    $('egRot').hidden = $('egCrop').hidden = !E.img;
    $('egImg').onchange = async e => { const it = (await fileItems([...e.target.files]))[0]; if (it) { E.img = it; drawPh(); } };
    fillPhotos($('egPh'));
  };
  const drawEx = () => {
    $('egEx').innerHTML = E.ex.map((p, k) => `<div>${phImg(p, '追加の写真')}<button type="button" class="exx" data-exx="${k}" aria-label="この写真を外す">×</button></div>`).join('') + '<label>＋ 追加<input type="file" accept="image/*" multiple id="egExIn"></label>';
    $('egExIn').onchange = async e => { E.ex.push(...await fileItems([...e.target.files])); drawEx(); };
    fillPhotos($('egEx'));
  };
  const pn = () => {
    const b = bookById($('egB').value), p = Math.round(+$('egP').value), two = $('egTwo').checked, ps = two ? [p, p + 1] : [p];
    const os = []; for (const w of D.visits) for (const y of w.g || []) if (y !== g && y.b === b.id && gps(y).some(q => ps.includes(q))) os.push({ v: w, g: y });
    const o = os[0], swap = os.length === 1 && o.g.p === p && !!o.g.two === two;
    $('egPN').textContent = ps[ps.length - 1] > b.pages ? '「' + b.n + '」は ' + b.pages + ' ページまでです' : !os.length ? '' : swap ? pLb(o.g) + 'ページには ' + ((shById(o.v.s) || {}).n || '') + ' の御朱印があります。保存すると入れ替えます' : ps.join('・') + 'ページには、もう御朱印があります（見開きの御朱印とは入れ替えられません）';
  };
  drawPh(); drawEx(); pn();
  $('ovEdit').classList.add('on'); $('ovEdit').scrollTop = 0;
  $('egBack').onclick = close;
  $('egCrop').onclick = async () => { const b = $('egCrop'); b.disabled = true; try { if (await cropItem(E.img)) drawPh(); } catch (err) { if (err.message !== 'AUTH') toast(msgOf(err)); } finally { b.disabled = false; } };
  $('egRot').onclick = async () => { const b = $('egRot'); b.disabled = true; try { await turn(E.img); drawPh(); } catch (err) { if (err.message !== 'AUTH') toast(msgOf(err)); } finally { b.disabled = false; } };
  $('egEx').onclick = e => { const b = e.target.closest('[data-exx]'); if (b) { E.ex.splice(+b.dataset.exx, 1); drawEx(); } };
  $('egB').onchange = () => {
    const bid = $('egB').value;
    if (bid === g.b) $('egP').value = g.p;
    else { const u = usedPages(bid), b = bookById(bid), mx = u.size ? Math.max(...u) : 0; let p = mx < b.pages ? mx + 1 : ''; if (!p) for (let k = 1; k <= b.pages; k++) if (!u.has(k)) { p = k; break; } $('egP').value = p; }
    pn();
  };
  $('egP').oninput = pn; $('egTwo').onchange = pn;
  $('egForm').onsubmit = async e => {
    e.preventDefault();
    const b = bookById($('egB').value), p = Math.round(+$('egP').value), err = m => { $('egErr').textContent = m; };
    if (!(p >= 1 && p <= b.pages)) { err('「' + b.n + '」は 1〜' + b.pages + ' ページです'); $('egP').focus(); return; }
    if ($('egTwo').checked && p + 1 > b.pages) { err('見開きなので ' + p + '・' + (p + 1) + ' ページを使います。「' + b.n + '」は ' + b.pages + ' ページまでです'); $('egP').focus(); return; }
    const btn = $('egSave'), items = (E.img ? [E.img] : []).concat(E.ex);
    btn.disabled = true; err('');
    try {
      let n = 0;
      for (const it of items) { if (!it.up) btn.textContent = '写真を送っています ' + (++n) + '…'; await upload(it); }
      btn.textContent = '保存しています…';
      const to = $('egV').value;
      const r = await call('saveGoshuin', id, { b: b.id, p, two: $('egTwo').checked, fee: Math.round(+$('egF').value) || 0, m: $('egM').value.trim(), fav: $('egFav').checked, img: E.img ? E.img.up : null, ex: E.ex.map(y => y.up), v: to });
      D = r.data; cache(); close(); renderAll();
      const ms = [];
      if (r.swapped) ms.push(p + 'ページの御朱印と入れ替えました');
      if (to) { const w = D.visits.find(o => o.id === to); ms.push('「' + fullNm((shById(w.s) || {}).n) + '・' + sdate(w.d) + '」の参拝へ移しました'); }
      (r.full || []).forEach(nm => ms.push(nm + ' 満帳'));
      toast(ms.join('。') || '保存しました');
    } catch (x) { if (x.message !== 'AUTH') err(msgOf(x)); }
    finally { btn.disabled = false; btn.textContent = '保存する'; }
  };
  $('egDel').onclick = () => ask((s.n || '') + ' の御朱印（「' + (bookById(g.b) || {}).n + '」' + pLb(g) + 'ページ）を消します。30日のあいだは設定の「ごみ箱」から元に戻せます。', '消す', async () => {
    try { const r = await call('delGoshuin', id); D = r.data; cache(); close(); $('ovG').classList.remove('on'); renderAll(); toast('ごみ箱に入れました'); }
    catch (x) { if (x.message !== 'AUTH') $('egErr').textContent = msgOf(x); }
  });
}

/* ---- 御朱印帳を消す ---- */
$('bfDel').onclick = () => {
  const b = bookById(bf.id); if (!b) return;
  const n = allG().filter(o => o.g.b === b.id).length;
  if (n) { $('bfErr').textContent = '御朱印が ' + n + ' 体入っているので消せません。先に御朱印を別の御朱印帳へ移すか、消してください。'; return; }
  ask('御朱印帳「' + b.n + '」を消します。30日のあいだは設定の「ごみ箱」から元に戻せます。', '消す', async () => {
    try { const r = await call('delBook', b.id); D = r.data; cache(); $('ovBook').classList.remove('on'); if (bk.id === b.id) showShelf(); renderAll(); toast('ごみ箱に入れました'); }
    catch (err) { if (err.message !== 'AUTH') $('bfErr').textContent = msgOf(err); }
  });
};

/* ---- 帳の並べ替え：長押しして引っぱる（押して選び、行き先を押しても動かせる）。「完了」でまとめて保存 ---- */
const SO = { sel: -1, just: false, pages: [], dirty: false };
function openSort() {
  const b = bookById(bk.id); if (!b) return;
  SO.pages = Array.from({ length: b.pages }, (_, k) => { const x = gAt(k); return x ? x.g.id : null; });
  SO.sel = -1; SO.dirty = false;
  renderSort(); $('ovSort').classList.add('on'); $('ovSort').scrollTop = 0;
}
function renderSort() {
  const b = bookById(bk.id);
  $('sortBody').innerHTML = `<div class="ovh"><button class="ib" id="soBack" aria-label="やめる"><span class="ti ti-chevron-left"></span></button><div style="flex:1;font-family:var(--tf);font-size:18px">並べ替え<small style="display:block;font-size:12px;color:var(--mute);font-family:inherit">${esc(b.n)}</small></div><button class="btn pri" id="soDone" style="min-height:38px;padding:6px 18px">完了</button></div>
  <p class="note" style="margin:6px 0 12px">${SO.sel < 0 ? '御朱印を長押しして、動かしたいページまで引っぱります。押して選び、行き先のページを押しても動かせます。御朱印があるページに置くと入れ替わります。' : (SO.sel + 1) + 'ページを選んでいます。行き先のページを押してください（もう一度押すとやめます）。'}</p>
  <div class="sgrid">${SO.pages.map((gid, k) => { const x = gid && findG(gid); return `<div class="sp${SO.sel === k ? ' sel' : ''}${x ? '' : ' em'}" data-sp="${k}" role="button" tabindex="0" aria-label="${k + 1}ページ・${x ? esc((shById(x.v.s) || {}).n) : '空き'}">${x ? paper(x.v, x.g, 'plain') : '<div class="spe">空き</div>'}<span>${k + 1}</span></div>`; }).join('')}</div>`;
  fillPhotos($('sortBody'));
  $('soBack').onclick = () => { if (!SO.dirty) { $('ovSort').classList.remove('on'); return; } ask('並べ替えた内容を保存せずに戻ります。', '保存せずに戻る', () => $('ovSort').classList.remove('on')); };
  $('soDone').onclick = async () => {
    if (!SO.dirty) { $('ovSort').classList.remove('on'); return; }
    const map = {}; SO.pages.forEach((gid, k) => { if (gid && map[gid] == null) map[gid] = k + 1; });
    const btn = $('soDone'); btn.disabled = true; btn.textContent = '保存しています…';
    try { const r = await call('setPages', bk.id, map); D = r.data; cache(); $('ovSort').classList.remove('on'); renderAll(); toast(b.ord === 'hand' ? '並べ替えを保存しました' : '並べ替えを保存しました。この御朱印帳は参拝日順の自動の並びをやめました（御朱印帳の編集で戻せます）'); }
    catch (err) { if (err.message !== 'AUTH') toast(msgOf(err)); btn.disabled = false; btn.textContent = '完了'; }
  };
}
// 2ページ分の御朱印は2ページまとめて動かす。入れ替えは同じ大きさで同じページから始まるときだけ
function movePage(a, c) {
  const ga = SO.pages[a]; if (!ga || a === c) { renderSort(); return; }
  const n = SO.pages.length, sa = SO.pages.indexOf(ga), len = SO.pages.filter(x => x === ga).length;
  c = Math.min(c, n - len); if (c === sa) { renderSort(); return; }
  const put = (gid, s, l) => { for (let i = 0; i < l; i++) SO.pages[s + i] = gid; };
  const others = [...new Set(SO.pages.slice(c, c + len).filter(x => x && x !== ga))], o = others[0];
  if (!others.length) { put(null, sa, len); put(ga, c, len); }
  else if (others.length === 1 && SO.pages.indexOf(o) === c && SO.pages.filter(x => x === o).length === len && (c + len <= sa || sa + len <= c)) { put(o, sa, len); put(ga, c, len); }
  else { toast('見開きの御朱印は2ページ使うので、ここには動かせません。空いているページか、ほかの見開きの御朱印のところへ動かしてください'); renderSort(); return; }
  SO.dirty = true;
  const lb = (s, l) => l > 1 ? (s + 1) + '・' + (s + 2) : String(s + 1);
  toast(o ? lb(sa, len) + 'ページと' + lb(c, len) + 'ページを入れ替えました' : lb(sa, len) + 'ページを' + lb(c, len) + 'ページへ動かしました');
  renderSort();
}
{
  let lp = null;
  const ov = $('ovSort');
  const mv = (x, y) => {
    lp.g.style.left = (x - lp.g.offsetWidth / 2) + 'px'; lp.g.style.top = (y - lp.g.offsetHeight / 2) + 'px';
    ov.querySelectorAll('.sp.over').forEach(n => n.classList.remove('over'));
    const u = document.elementFromPoint(x, y), t = u && u.closest('[data-sp]');
    lp.over = t ? +t.dataset.sp : -1; if (t && lp.over !== lp.k) t.classList.add('over');
  };
  ov.addEventListener('pointerdown', e => {
    const c = e.target.closest('[data-sp]'); if (!c || c.classList.contains('em') || e.button > 0) return;
    lp = { k: +c.dataset.sp, x: e.clientX, y: e.clientY, id: e.pointerId, drag: false, el: c, over: -1 };
    lp.t = setTimeout(() => {
      if (!lp) return; lp.drag = true; c.classList.add('lift');
      const g = c.cloneNode(true); g.classList.remove('lift', 'sel'); g.classList.add('ghost'); g.style.width = c.offsetWidth + 'px'; document.body.appendChild(g); lp.g = g; mv(lp.x, lp.y);
      try { c.setPointerCapture(lp.id); } catch (_) { }
      if (navigator.vibrate) navigator.vibrate(10);
    }, 350);
  });
  ov.addEventListener('pointermove', e => { if (!lp || e.pointerId !== lp.id) return; if (!lp.drag) { if (Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) { clearTimeout(lp.t); lp = null; } return; } e.preventDefault(); mv(e.clientX, e.clientY); });
  ov.addEventListener('touchmove', e => { if (lp && lp.drag) e.preventDefault(); }, { passive: false });
  ov.addEventListener('contextmenu', e => { if (e.target.closest('[data-sp]')) e.preventDefault(); });
  const end = e => {
    if (!lp || e.pointerId !== lp.id) return; clearTimeout(lp.t);
    const L = lp; lp = null; if (!L.drag) return;
    L.g.remove(); L.el.classList.remove('lift'); SO.just = true; setTimeout(() => { SO.just = false; }, 400); SO.sel = -1;
    if (L.over >= 0 && L.over !== L.k) movePage(L.k, L.over); else renderSort();
  };
  ov.addEventListener('pointerup', end); ov.addEventListener('pointercancel', end);
  ov.addEventListener('click', e => {
    const c = e.target.closest('[data-sp]'); if (!c) return; if (SO.just) { SO.just = false; return; }
    const k = +c.dataset.sp;
    if (SO.sel < 0) { if (c.classList.contains('em')) return; SO.sel = k; renderSort(); }
    else if (SO.sel === k) { SO.sel = -1; renderSort(); }
    else { const a = SO.sel; SO.sel = -1; movePage(a, k); }
  });
  ov.addEventListener('keydown', e => { const c = e.target.closest && e.target.closest('[data-sp]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); c.click(); } });
}
$('bkSort').onclick = openSort;

/* ---- ごみ箱（設定の中） ---- */
function trName(t) {
  const shn = id => { const s = shById(id) || ((D.trash || []).find(u => u.k === 's' && u.x.id === id) || {}).x; return s ? s.n : '寺社'; };
  if (t.k === 's') { const vs = t.vs || [], g = vs.reduce((a, v) => a + (v.g || []).length, 0); return '寺社：' + t.x.n + (vs.length ? '（参拝' + vs.length + '件' + (g ? '・御朱印' + g + '体' : '') + 'も）' : ''); }
  if (t.k === 'b') return '御朱印帳：' + t.x.n;
  if (t.k === 'v') return '参拝：' + shn(t.x.s) + '・' + sdate(t.x.d) + ((t.x.g || []).length ? '（御朱印' + t.x.g.length + '体も）' : '');
  const b = bookById(t.x.b) || ((D.trash || []).find(u => u.k === 'b' && u.x.id === t.x.b) || {}).x;
  return '御朱印：' + shn(t.v.s) + '・' + sdate(t.v.d) + (b ? '（' + b.n + ' ' + pLb(t.x) + 'ページ）' : '');
}
function renderTrash() {
  const tr = (D ? D.trash || [] : []).filter(t => Date.now() - t.at < 30 * 864e5).slice().sort((a, b) => b.at - a.at);
  $('trCount').textContent = tr.length ? tr.length + '件' : '';
  $('trList').innerHTML = tr.length ? tr.map(t => `<div class="trrow"><div>${esc(trName(t))}<small>${/前$/.test(ago(t.at)) ? ago(t.at) + 'に' : ago(t.at)}消した・あと${Math.max(1, 30 - Math.floor((Date.now() - t.at) / 864e5))}日で消えます</small></div><button type="button" class="dirb" data-tr="${esc(t.id || 't' + t.at)}" data-tn="${esc(trName(t))}">元に戻す</button></div>`).join('')
    : '<p style="font-size:14px;color:var(--mute);margin:0">ごみ箱は空です。</p>';
}
$('trList').addEventListener('click', async e => {
  const b = e.target.closest('[data-tr]'); if (!b || b.disabled) return;
  b.disabled = true; b.textContent = '戻しています…';
  try { const r = await call('restoreTrash', b.dataset.tr); D = r.data; cache(); renderAll(); renderTrash(); toast(b.dataset.tn + ' を元に戻しました' + ((r.notes || []).length ? '。' + r.notes.join('。') : '')); }
  catch (err) { if (err.message !== 'AUTH') toast(msgOf(err)); b.disabled = false; b.textContent = '元に戻す'; }
});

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
  const used = usedPages(bid); AF.rows.forEach(r => { if (r !== skip && r.b === bid && r.p) gps(r).forEach(q => used.add(q)); });
  const mx = used.size ? Math.max(...used) : 0;
  if (mx < b.pages) return mx + 1;
  for (let p = 1; p <= b.pages; p++) if (!used.has(p)) return p;
  return '';
}
// auto：ページを自分で入れていない（データが変わったら、その時の空きページに入れ直す）
function newRow() { const r = { b: defBook(), p: '', fee: D && D.prefs && D.prefs.fee ? +D.prefs.fee : 500, img: null, ex: [], auto: true }; r.p = nextPage(r.b, r); return r; }
function refreshRows() {
  if (!AF || AF.edit) return;
  AF.rows.forEach(r => { if (!bookById(r.b)) { r.b = defBook(); r.auto = true; } if (r.auto) r.p = ''; });
  AF.rows.forEach(r => { if (r.auto) r.p = nextPage(r.b, r); });
}
function resetAdd() {
  AF = { pick: null, rows: [], ph: [] };
  AF.rows.push(newRow());
  $('aQ').value = ''; $('aRes').innerHTML = ''; $('aPick').hidden = true; $('aFind').hidden = false;
  $('aDate').value = today(); $('aTime').value = ''; $('aMemo').value = ''; $('aErr').textContent = '';
  editMode(false);
  renderAdd();
}
// 記録するタブの中身：ふだんは写真から始める記録（bulkBody）。参拝の編集と写真なしの記録のときだけ addForm を出す
function editMode(on, nophoto) {
  $('bulkBody').hidden = on; $('addForm').hidden = !on; $('aEditH').hidden = !on; $('aHead').hidden = true; $('aDel').hidden = !on || !!nophoto;
  $('aEditT').textContent = nophoto ? '参拝だけ記録する（写真なし）' : '参拝を編集'; $('aGBox').hidden = !!nophoto;
}
// 写真なしで記録する（参拝だけ。境内などの写真とメモは入れられる）
function noPhotoForm(sid) {
  resetAdd(); AF.rows = []; AF.nophoto = true; editMode(true, true);
  if (sid || BK.preset) pickSaved(sid || BK.preset);
  if (BK.presetD) $('aDate').value = BK.presetD;
  BK.preset = null; BK.presetD = ''; renderAdd(); window.scrollTo(0, 0);
}
// 寺社のページの「参拝を記録する」：その寺社で記録を始める（選んだ写真はまとめて1回の参拝にする）
function recordAt(id, d, pid) {
  $('ovShrine').classList.remove('on'); curSh = null;
  BK.preset = id || null; BK.presetD = d || ''; PLAN_REC = pid || ''; resetAdd(); go('add');
}
// 予定から記録したとき：保存したら予定に戻って「次は○○」を出す（その予定の寺社を記録したときだけ）
let PLAN_REC = '';
function backToPlan(sids, gid) {
  const p = PLAN_REC && planById(PLAN_REC), id = PLAN_REC; PLAN_REC = '';
  if (!p || !sids.some(x => p.s.includes(x))) return false;
  go('home'); openPlan(id, false, gid || ''); return true;
}
// 参拝を直す：記録するときと同じ画面に、今の中身を入れて開く。終わったら元の画面へ戻る
function curTab() { return scr.find(k => $('s-' + k).classList.contains('on')) || 'home'; }
function editVisit(vid) {
  const v = (D ? D.visits : []).find(x => x.id === vid); if (!v) return;
  const back = { tab: curTab(), sh: $('ovShrine').classList.contains('on') ? curSh : null, g: $('ovG').classList.contains('on') ? curG : null, shTop: OVO.indexOf($('ovShrine')) > OVO.indexOf($('ovG')),
    under: OVO.map(o => o.id).filter(k => ['ovFind', 'ovRj', 'ovDay', 'ovDays', 'ovYear', 'ovCal', 'ovPlans', 'ovPlan'].includes(k)) };
  ['ovShrine', 'ovG'].forEach(id => $(id).classList.remove('on'));
  AF = { edit: vid, back, pick: null, ph: (v.ph || []).map(oldItem),
    rows: (v.g || []).map(g => ({ id: g.id, b: g.b, p: g.p, two: !!g.two, fee: g.fee, m: g.m || '', fav: !!g.fav, img: g.img ? oldItem(g.img) : null, ex: (g.ex || []).map(oldItem) })) };
  $('aQ').value = ''; $('aRes').innerHTML = ''; $('aErr').textContent = '';
  $('aDate').value = v.d; $('aTime').value = v.t || ''; $('aMemo').value = v.m || '';
  editMode(true);
  pickSaved(v.s);
  go('add');
}
function leaveEdit() {
  if (AF.nophoto) { resetAdd(); renderBulk(); window.scrollTo(0, 0); return; }
  const b = AF.back; resetAdd(); renderAll(); go(b.tab);
  // 下に開いていた画面（探す・霊場・めぐりなど）も戻す
  (b.under || []).forEach(k => { $(k).classList.add('on'); if (k === 'ovFind') { renderFindF(); renderFindRes(); } if (k === 'ovDay') openDay(curDay, true); if (k === 'ovDays') openDays(); if (k === 'ovRj') renderRj(); });
  const L = [() => { if (b.sh && shById(b.sh)) openShrine(b.sh); }, () => { if (b.g && findG(b.g)) openG(b.g); }]; if (b.shTop) L.reverse(); L.forEach(f => f());   // 前と同じ重なりで
}
$('aCancel').onclick = () => leaveEdit();
$('aDel').onclick = () => {
  const v = D.visits.find(x => x.id === AF.edit); if (!v) return;
  const n = (v.g || []).length;
  ask((n ? 'この参拝と御朱印' + n + '体を消します。' : 'この参拝を消します。') + '30日のあいだは設定の「ごみ箱」から元に戻せます。', '消す', async () => {
    try { const r = await call('delVisit', v.id); D = r.data; cache(); leaveEdit(); toast('ごみ箱に入れました'); }
    catch (err) { if (err.message !== 'AUTH') $('aErr').textContent = msgOf(err); }
  });
};
function renderAdd() {
  if (!AF) { resetAdd(); return; }
  // 最近の寺社（参拝した順）と行きたい寺社
  const rec = [...new Set((D ? D.visits : []).slice().sort((a, b) => (b.d > a.d ? 1 : -1)).map(v => v.s))].slice(0, 4);
  SH().filter(s => s.wish && !rec.includes(s.id)).slice(0, 6 - rec.length).forEach(s => rec.push(s.id));
  $('aRecent').innerHTML = rec.map(id => shById(id)).filter(Boolean).map(s => `<button type="button" class="chip" data-rs="${esc(s.id)}">${s.wish ? '<span class="ti ti-star"></span> ' : ''}${esc(fullNm(s.n))}</button>`).join('');
  $('aWa').textContent = $('aDate').value ? wdate($('aDate').value) : '';
  refreshRows(); renderRows(); renderAPh();
}
function bookOpts(sel) {
  const B = D ? D.books : [];
  return B.map(b => `<option value="${esc(b.id)}"${b.id === sel ? ' selected' : ''}>${esc(b.n)}${b.st === '満帳' ? '（満帳）' : ''}</option>`).join('') + '<option value="__new">＋ 新しい御朱印帳を作る</option>';
}
function renderRows() {
  $('noG').hidden = !AF.rows.length;
  $('gList').innerHTML = AF.rows.length ? AF.rows.map((r, k) => `<div class="gcard"><div><div class="ph">${r.img ? phImg(r.img, '選んだ御朱印の写真') : '<span class="ti ti-camera"></span>'}<input type="file" accept="image/*" data-gi="${k}" aria-label="御朱印の写真を選ぶ"></div>${r.img ? `<button type="button" class="dirb" data-crop="${k}" style="width:100%;margin-top:6px"><span class="ti ti-crop"></span> 切り抜く・明るさ</button><button type="button" class="dirb" data-rot="${k}" style="width:100%;margin-top:6px"><span class="ti ti-rotate-clockwise"></span> 回転</button>` : ''}</div>
    <div><div class="g2"><div><label for="gb${k}" style="margin-top:0">御朱印帳</label><select id="gb${k}" data-gb="${k}">${D && D.books.length ? '' : '<option value="">（まだありません）</option>'}${bookOpts(r.b)}</select></div><div><label for="gp${k}" style="margin-top:0">ページ</label><input id="gp${k}" type="number" min="1" inputmode="numeric" value="${r.p}" data-gp="${k}"></div></div>
    <label class="ckb" style="margin-top:6px"><input type="checkbox" data-g2="${k}"${r.two ? ' checked' : ''}> 見開き（2ページ分。次のページも使う）</label>
    <label for="gf${k}">初穂料（円）</label><input id="gf${k}" type="number" min="0" step="100" inputmode="numeric" value="${r.fee}" data-gf="${k}">
    <label>追加の写真（なくても可）</label><div class="exs">${r.ex.map((x, j) => `<div>${phImg(x, '追加の写真')}<button type="button" class="exx" data-exx="${k}.${j}" aria-label="この写真を外す">×</button></div>`).join('')}<label>＋ 案内の紙・封筒など<input type="file" accept="image/*" multiple data-gex="${k}"></label></div>
    <button type="button" class="btn" data-gx="${k}" style="margin-top:8px;width:100%">この御朱印を消す</button></div></div>`).join('')
    : '<p class="note" style="margin:6px 0 0">御朱印なし（参拝だけ）の記録になります。</p>';
  fillPhotos($('gList'));
}
function renderAPh() {
  $('aPh').innerHTML = AF.ph.map((x, j) => `<div>${phImg(x, '境内などの写真')}<button type="button" class="exx" data-phx="${j}" aria-label="この写真を外す">×</button></div>`).join('') + '<label>＋ 写真を追加<input type="file" accept="image/*" multiple id="aPhIn"></label>';
  fillPhotos($('aPh'));
}
$('aDate').addEventListener('input', () => renderAdd());
$('addG').onclick = () => { AF.rows.push(newRow()); renderRows(); };
$('noG').onclick = () => { AF.rows = []; renderRows(); };
$('gList').addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.gi != null) { const r = AF.rows[+t.dataset.gi], it = (await fileItems([...t.files]))[0]; if (it) { r.img = it; renderRows(); } return; }
  if (t.dataset.g2 != null) { const r = AF.rows[+t.dataset.g2]; r.two = t.checked; if (r.two && usedPages(r.b).has(+r.p + 1)) toast((+r.p + 1) + 'ページはもう使われています。ページを確かめてください'); return; }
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
  if (t.dataset.gp != null) { const r = AF.rows[+t.dataset.gp]; r.p = t.value; r.auto = false; }
  if (t.dataset.gf != null) AF.rows[+t.dataset.gf].fee = t.value;
});
$('gList').addEventListener('click', e => {
  const cb = e.target.closest('[data-crop]'); if (cb) { cb.disabled = true; cropItem(AF.rows[+cb.dataset.crop].img).then(c => { if (c) renderRows(); else cb.disabled = false; }).catch(x => { cb.disabled = false; if (x.message !== 'AUTH') toast(msgOf(x)); }); return; }
  const rot = e.target.closest('[data-rot]'); if (rot) { const it = AF.rows[+rot.dataset.rot].img; rot.disabled = true; turn(it).then(renderRows).catch(x => { rot.disabled = false; if (x.message !== 'AUTH') toast(msgOf(x)); }); return; }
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
  $('aPick').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div><div class="t1" style="font-family:var(--tf);font-size:18px">${esc(s.n)}</div><div style="font-size:12px;color:var(--mute)">${esc(kindLb(s.k))}${placeLb(s) ? '・' + esc(placeLb(s)) : ''}${s.wish ? '・行きたい寺社（記録すると外れます）' : ''}</div></div><button type="button" class="lnk" id="aRe" style="padding:0;min-height:32px;flex:none">選び直す</button></div>`;
  showPick();
}
function pickCand(o, src) {
  AF.pick = { cand: o, src };
  $('aPick').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="src" style="margin:0">${src === 'manual' ? '手で入力（寺社も保存されます）' : '検索結果から自動で入れました（直せます）'}</span><button type="button" class="lnk" id="aRe" style="padding:0;min-height:32px;flex:none">選び直す</button></div>
  <label for="pN" style="margin-top:6px">名前</label><input id="pN" value="${esc(o.n || '')}" maxlength="60" placeholder="寺社の名前">
  <div class="g2" style="margin-top:10px"><div><label for="pK" style="margin-top:0">種類</label><select id="pK">${['神社', '寺', 'その他'].map(k => `<option value="${k}"${k === (o.k || '神社') ? ' selected' : ''}>${kindLb(k)}</option>`).join('')}</select></div><div><label for="pP" style="margin-top:0">都道府県</label><select id="pP">${prefOpts(o.p)}</select></div></div>
  <label for="pA">住所（なくても可）</label><input id="pA" value="${esc(o.a || '')}" maxlength="120" placeholder="市区町村から">
  ${infoHtml(o)}${descHtml(o)}
  <label for="pU">ホームページ（なくても可）</label><input id="pU" type="url" inputmode="url" value="${esc(o.hp || '')}" placeholder="https://（ホームページの URL）">`;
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
    if (r.two && p + 1 > b.pages) { err('見開きなので ' + p + '・' + (p + 1) + ' ページを使います。「' + b.n + '」は ' + b.pages + ' ページまでです（' + (k + 1) + '体目）'); $('gp' + k).focus(); return; }
  }
  const btn = $('aSave'), items = AF.ph.concat(...AF.rows.map(r => (r.img ? [r.img] : []).concat(r.ex)));
  btn.disabled = true;
  // 電波がないとき（新しい記録だけ）：この端末にためて、つながったら送る
  const keep = async () => {
    btn.textContent = '下書きに残しています…';
    try { await enqueue(AF.pick.id ? null : shrine, { d, t: $('aTime').value, m: $('aMemo').value.trim() }); }
    catch (x) { err('この端末に下書きとして残せませんでした（' + msgOf(x) + '）'); return; }
    resetAdd(); renderAll(); renderPend(); go('home');
    toast('電波がないので下書きに残しました。つながったら自動で保存します');
  };
  if (!AF.edit && navigator.onLine === false) { try { await keep(); } finally { btn.disabled = false; btn.textContent = '保存する'; } return; }
  try {
    if (shrine) { btn.textContent = '寺社を保存しています…'; const r = await call('saveShrine', shrine); D = r.data; AF.pick = { id: r.shrine.id }; }
    let n = 0;
    for (const it of items) { btn.textContent = '写真を送っています ' + (++n) + '/' + items.length + '…'; await upload(it); }
    btn.textContent = '記録を保存しています…';
    const before = allG().length, rjB = rjSnap();
    const r = await call('saveVisit', { id: AF.edit || '', s: AF.pick.id, d, t: $('aTime').value, m: $('aMemo').value.trim(), ph: AF.ph.map(x => x.up), g: AF.rows.map(x => ({ id: x.id || '', b: x.b, p: Math.round(+x.p), two: !!x.two, fee: Math.round(+x.fee) || 0, m: x.m || '', fav: !!x.fav, img: x.img ? x.img.up : null, ex: x.ex.map(y => y.up) })) });
    D = r.data; cache();
    if (AF.edit) {
      const vid = AF.edit, gone = (D.trash || []).filter(t => t.k === 'g' && t.v && t.v.id === vid && Date.now() - t.at < 60000).length;
      leaveEdit();
      toast('保存しました' + (r.visit.w ? '（' + r.visit.w + '）' : '') + (gone ? '。消した御朱印はごみ箱に入れました' : '') + ((r.full || []).length ? '。' + r.full.join('・') + ' 満帳' : ''));
      return;
    }
    const after = allG().length, ms = [];
    for (let k = after; k > before; k--) if (isMile(k)) { ms.push(k + '体目の御朱印'); break; }
    (r.full || []).forEach(nm => ms.push(nm + ' 満帳'));
    const rp = rjDiff(rjB); ms.push(...rp.fin);
    resetAdd(); renderAll(); if (!backToPlan([r.visit.s])) go('home');
    toast('記録しました' + (r.visit.w ? '（' + r.visit.w + '）' : '') + (ms.length ? '。' + ms.join('・') + '、おめでとうございます' : '') + (rp.prog.length ? '。' + rp.prog.join('・') : ''));
    if (QUEUE.length) flushQueue();
  } catch (x) {
    if (x.message === 'OFFLINE' && !AF.edit) { await keep(); return; }
    if (x.message !== 'AUTH') err(msgOf(x) + '（入れた内容はそのまま残っています。もう一度「保存する」を押せます）'); }
  finally { btn.disabled = false; btn.textContent = '保存する'; }
});

/* ---- まとめて登録：写真の撮影日と位置 → 参拝ごとにまとめる → 寺社と日付を確かめて保存 ---- */
// 途中の内容は、この端末に下書きとして取っておく（写真もそのまま。送るのは保存するときだけ）
// JPEG の Exif から撮影日と位置を読む（読めなければ空）
async function exifOf(file) {
  try {
    const v = new DataView(await file.slice(0, 262144).arrayBuffer());
    if (v.getUint16(0) !== 0xFFD8) return {};
    let o = 2, t = -1;
    while (o + 10 < v.byteLength) {
      const m = v.getUint16(o), len = v.getUint16(o + 2);
      if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break;
      if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) { t = o + 10; break; }
      o += 2 + len;
    }
    if (t < 0) return {};
    const le = v.getUint16(t) === 0x4949, u16 = p => v.getUint16(p, le), u32 = p => v.getUint32(p, le);
    const ifd = p => { const n = u16(t + p), out = {}; for (let i = 0; i < n; i++) { const e = t + p + 2 + i * 12; out[u16(e)] = e; } return out; };
    const str = e => { const n = u32(e + 4), p = n <= 4 ? e + 8 : t + u32(e + 8); let s = ''; for (let i = 0; i < n - 1; i++) s += String.fromCharCode(v.getUint8(p + i)); return s; };
    const rats = e => { const p = t + u32(e + 8); return [0, 1, 2].map(i => u32(p + i * 8) / (u32(p + i * 8 + 4) || 1)); };
    const out = {}, i0 = ifd(u32(t + 4));
    if (i0[0x8769]) {
      const ex = ifd(u32(i0[0x8769] + 8)), e = ex[0x9003] || ex[0x9004];
      const m = e && /^(\d{4}):(\d\d):(\d\d)(?: (\d\d:\d\d))?/.exec(str(e));
      if (m && +m[1] > 1990) { out.shot = m[1] + '-' + m[2] + '-' + m[3]; if (m[4] && m[4] !== '00:00') out.tm = m[4]; }
    }
    if (i0[0x8825]) {
      const g = ifd(u32(i0[0x8825] + 8));
      if (g[2] && g[4]) {
        const dm = a => a[0] + a[1] / 60 + a[2] / 3600;
        let la = dm(rats(g[2])), lo = dm(rats(g[4]));
        if (g[1] && str(g[1]) === 'S') la = -la;
        if (g[3] && str(g[3]) === 'W') lo = -lo;
        if (la && lo) { out.lat = +la.toFixed(6); out.lon = +lo.toFixed(6); }
      }
    }
    return out;
  } catch (e) { return {}; }
}
const meters = (a, b) => { const r = x => x * Math.PI / 180, h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2; return Math.round(12742e3 * Math.asin(Math.sqrt(h))); };
const DRAFT = (() => {
  let p = null;
  const db = () => p || (p = new Promise((ok, ng) => { const r = indexedDB.open('pg-draft', 1); r.onupgradeneeded = () => r.result.createObjectStore('d'); r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); }));
  return {
    get: () => db().then(d => new Promise(ok => { const q = d.transaction('d').objectStore('d').get('bulk'); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); })).catch(() => null),
    put: v => db().then(d => new Promise(ok => { const t = d.transaction('d', 'readwrite'); t.objectStore('d').put(v, 'bulk'); t.oncomplete = t.onerror = () => ok(); })).catch(() => { }),
  };
})();
const newUi = () => ({ q: '', res: null, man: false, busy: false, near: false });
let BK = { ph: [], gs: [], book: '', sel: null, saving: false }, bkT = null;
function bkStore() {
  clearTimeout(bkT);
  bkT = setTimeout(() => DRAFT.put({ ph: BK.ph, gs: BK.gs.map(g => Object.assign({}, g, { ui: undefined })), book: BK.book, retry: !!BK.retry }), 300);
  renderDraft();
}
const bkPh = id => BK.ph.find(p => p.id === id);
const shOf = g => g.sh ? (g.sh.id ? shById(g.sh.id) : g.sh.cand) : null;
// 参拝の時刻：参拝日に撮った写真のうち、いちばん早い時刻（1日のめぐりの順番に使う）
const gTime = g => g.ids.map(bkPh).filter(p => p && p.tm && p.shot === g.d).map(p => p.tm).sort()[0] || '';
const gNeed = g => !shOf(g) || !g.d;
function renderDraft() {
  const n = BK.gs.length, m = BK.gs.filter(gNeed).length;
  if ($('draftNote')) $('draftNote').innerHTML = n ? `<button type="button" class="lnk" id="draftGo" style="padding:6px 0">記録の下書き ${n}件${m ? '（要確認 ' + m + '件）' : ''}の続きを確かめる</button>` : '';
}
document.addEventListener('click', e => { if (e.target.closest('#draftGo')) openBulk(); });
function openBulk() {
  if (!BK.book || !bookById(BK.book)) BK.book = defBook();
  if (AF && (AF.edit || AF.nophoto)) resetAdd();
  go('add');
  // 前の下書きで、近くの寺社をまだ探していないもの
  BK.gs.filter(g => g.lat != null && !g.cands).reduce((p, g) => p.then(() => findNear(g)), Promise.resolve());
}
const keepScroll = fn => { const y = window.scrollY; fn(); window.scrollTo(0, y); };
const rerender = () => { if ($('s-add').classList.contains('on') && !$('bulkBody').hidden) keepScroll(renderBulk); };

// 写真を足す：撮影日と位置を読んで、同じ撮影日で 300m 以内の写真を1回の参拝にまとめる（位置がない写真は撮影日だけで）
// into：そのカード（参拝）に足す。なければ撮影日と場所で、今あるカードか新しいカードにまとめる
async function bulkAdd(files, into) {
  if (!files.length) return;
  const add = [], st = $('bkLoad');
  for (const [i, f] of files.entries()) {
    if (st) st.textContent = '写真を読み込んでいます ' + (i + 1) + '/' + files.length + '…';
    let th;
    let iw = 0, ih = 0;
    try { const im = await loadImg(f); th = toJpeg(im, 0, 240, 0.7); iw = im.width; ih = im.height; if (im.close) im.close(); }
    catch (e) { toast('読み込めない写真がありました'); continue; }
    const x = await exifOf(f);
    const p = { id: 'p' + Date.now().toString(36) + i, blob: f, th, rot: 0, shot: x.shot || '', tm: x.tm || '', lat: x.lat, lon: x.lon, up: null, w: iw, h: ih };
    autoTwo(p); add.push(p);
  }
  BK.ph.push(...add);
  const gs = [], near = [];
  let joined = 0;
  if (into != null && BK.gs[into]) {   // 「この参拝に写真を足す」
    const g = BK.gs[into]; g.ids.push(...add.map(p => p.id)); joined = add.length;
    if (!g.shot) { const sh = add.find(p => p.shot); if (sh) g.shot = sh.shot; }
    BK.preset = null; BK.presetD = '';
  } else if (BK.preset && shById(BK.preset)) {   // 寺社のページから：選んだ写真は全部その寺社の1回の参拝
    const sh = add.find(p => p.shot), here = add.find(p => p.lat != null) || {};
    if (add.length) gs.push({ ids: add.map(p => p.id), shot: sh ? sh.shot : '', lat: here.lat, lon: here.lon, sh: { id: BK.preset }, src: 'saved', d: BK.presetD || (sh ? sh.shot : today()), cands: null, ui: newUi() });
    BK.preset = null; BK.presetD = '';
  } else ((days, onD) => { BK.presetD = ''; add.forEach(p => {
    // 同じ参拝：撮影日が同じで、場所がわからないか 300m 以内。撮影日のない写真は、撮影日のない一番新しいカードへ
    //（別の日に同じ寺社へ行ったときは撮影日が違うので、別の参拝になる）
    // 一緒に選んだ写真の撮影日が1つだけなら、撮影日のない写真（保存し直した写真など）もその日の写真と考える
    const all = BK.gs.concat(gs).reverse(), sd = p.shot || (days.length === 1 ? days[0] : '');   // onD：カレンダーで選んだ日
    const g = onD ? all.find(x => x.d === onD && (p.lat == null || x.lat == null || meters(p, x) < 300)) : sd ? all.find(x => x.shot === sd && (p.lat == null || x.lat == null || meters(p, x) < 300)) : all.find(x => !x.shot);
    if (g) {
      g.ids.push(p.id);
      if (!gs.includes(g)) { joined++; if (g.lat == null && p.lat != null && !g.sh) { g.lat = p.lat; g.lon = p.lon; near.push(g); } }
    }
    else gs.push({ ids: [p.id], shot: sd, lat: p.lat, lon: p.lon, sh: null, src: '', d: onD || (sd && sd <= today() ? sd : ''), cands: null, ui: newUi() });
  }); })([...new Set(add.map(p => p.shot).filter(Boolean))], BK.presetD || '');
  // 位置のない写真で、今日撮ったか撮影日がわからないもの：その場で記録していると考えて、今の場所から近くの寺社を探す
  const noLoc = gs.filter(g => !g.sh && g.lat == null && (!g.shot || g.shot === today()));
  if (noLoc.length && navigator.geolocation) {
    if (st) st.textContent = '今の場所を調べています…';
    const pos = await new Promise(ok => navigator.geolocation.getCurrentPosition(p => ok(p.coords), () => ok(null), { enableHighAccuracy: true, timeout: 10000, maximumAge: 120000 }));
    if (pos) noLoc.forEach(g => { g.lat = +pos.latitude.toFixed(6); g.lon = +pos.longitude.toFixed(6); g.here = true; if (!g.d) g.d = today(); });
    if (st) st.textContent = '';
  }
  BK.gs.push(...gs);
  bkStore(); keepScroll(renderBulk);
  if (joined && !gs.length) toast(into != null || BK.gs.length === 1 ? '写真 ' + joined + '枚を、この参拝に追加しました' : BK.gs.length > 1 ? '写真 ' + joined + '枚を、同じ日の参拝に追加しました' : '写真 ' + joined + '枚を、この参拝に追加しました');
  else if (gs.length > 1 || joined) toast('写真 ' + add.length + '枚を ' + (joined ? '今の参拝と ' : '') + gs.length + '回の参拝にまとめました');
  for (const g of near.concat(gs.filter(x => x.lat != null && !x.sh))) await findNear(g);
}
// 近くの寺社：保存した寺社（250m 以内）と OpenStreetMap。200m 以内に見つかれば、その寺社と撮影日を入れておく
// 境内の建物の名前（本殿・舞殿など）。寺社そのものより後ろに並べる
const PART = /^(本殿|拝殿|幣殿|舞殿|神楽殿|社務所|授与所|手水舎|祖霊社|若宮|本堂|鐘楼|鐘楼堂|山門|楼門|中門|仁王門|鳥居|宝物殿|.*遙拝所|.*祈祷所|.*祈祷殿)$/;
async function findNear(g) {
  g.ui = g.ui || newUi(); g.ui.near = true; rerender();
  const own = SH().filter(s => s.lat != null && meters(s, g) < 250).map(s => ({ id: s.id, n: s.n, m: meters(s, g) }));
  let it = [];
  try { it = (await call('nearShrines', g.lat, g.lon)).items || []; } catch (e) { if (e.message === 'AUTH') return; }
  const list = own.slice();
  it.forEach(c => { const sv = savedOf(c); if (sv) { if (!list.some(o => o.id === sv.id)) list.push({ id: sv.id, n: sv.n, m: c.m }); } else if (!own.some(o => rjNorm(o.n) === rjNorm(c.n))) list.push({ cand: c, n: c.n, m: c.m }); });   // 手で入力した寺社と同じ名前の候補は出さない
  // 並べ方：行ったことのある寺社 → 保存した寺社・霊場の札所（名の知れた寺社）を近い順より少し前に → 近い順
  const stops = rjAll().filter(r => !r.my).flatMap(r => r.stops).filter(s => s.lat != null && meters(s, g) < 800);
  const known = c => stops.some(s => { const a = rjNorm(s.n), b = rjNorm(c.n); return a.length > 1 && b.length > 1 && (a.includes(b) || b.includes(a)); });
  list.forEach(c => { c.went = !!(c.id && firstVisit(c.id)); c.star = c.went || !!c.id || known(c); c.part = !c.id && PART.test(c.n); c.sc = c.went ? c.m - 10000 : c.star ? c.m - 200 : c.part ? c.m + 1000 : c.m; });
  list.sort((a, b) => a.sc - b.sc);
  g.cands = list.slice(0, 6); g.ui.near = false;
  const top = g.cands[0], close = list.filter(c => c.m <= 150).length;
  // 自動で決めるのは、行ったことのある寺社か、150m 以内に候補が1つだけのとき
  if (!g.sh && top && ((top.went && top.m <= 250) || (close === 1 && top.m <= 150))) { g.sh = top.id ? { id: top.id } : { cand: top.cand }; g.src = 'loc'; if (!g.d && g.shot) g.d = g.shot; }
  else if (!g.sh && top) g.ui.pickNear = true;
  bkStore(); rerender();
}

// 切り抜いた写真の小さい写真を、今の向きで作り直す
function reThumb(p) { loadImg(p.blob).then(im => { p.th = toJpeg(im, p.rot, 240, 0.7, p.cr, p.ad); if (im.close) im.close(); bkStore(); rerender(); }).catch(() => { }); }
function bulkThumb(p) {
  return `<button type="button" data-bsel="${p.id}" class="${BK.sel === p.id ? 'sel' : ''}" aria-label="写真${BK.sel === p.id ? '（選択中）' : ''}"><img src="${p.th}" alt=""${rotStyle(p.thr ? 0 : p.rot)}>${p.lat != null ? '<span class="lc" title="場所のわかる写真" aria-label="場所のわかる写真"><span class="ti ti-map-pin"></span></span>' : ''}${p.kind === 'ph' ? '<span class="lc" style="left:2px;right:auto">境内</span>' : p.two ? '<span class="lc" style="left:2px;right:auto">見開き</span>' : ''}</button>`;
}
function shLine(g) {
  const s = shOf(g), src = { loc: '位置情報から（近くの寺社）', manual: '手で入力', search: '検索から', saved: '保存した寺社' }[g.src] || '';
  return `<div class="bsh"><div>${esc(s.n)}<small>${src}${s.k ? '・' + esc(kindLb(s.k)) : ''}${s.p ? '・' + esc(s.p) : ''}</small></div><button type="button" class="dirb" data-bchg="${BK.gs.indexOf(g)}">変える</button></div>`;
}
// 最近の寺社（参拝した順）と行きたい寺社。記録のカードと「写真なしで記録」で使う
function recentIds() {
  const rec = [...new Set((D ? D.visits : []).slice().sort((a, b) => (b.d > a.d ? 1 : -1)).map(v => v.s))].slice(0, 4);
  SH().filter(s => s.wish && !rec.includes(s.id)).slice(0, 6 - rec.length).forEach(s => rec.push(s.id));
  return rec.filter(id => shById(id));
}
const isG = p => p && p.kind !== 'ph';   // 御朱印の写真か（境内などの写真は kind 'ph'）
// 横長の御朱印の写真は見開き（2ページ分）にする。自分で切り替えたもの（twoHand）はそのまま
function autoTwo(p) {
  if (!p || p.twoHand || !isG(p) || !p.w || !p.h) return;
  const r = ((p.rot % 360) + 360) % 360, k = p.cr || { w: 1, h: 1 }, w = (r % 180 ? p.h : p.w) * k.w, h = (r % 180 ? p.w : p.h) * k.h;
  p.two = w > h * 1.15;
}
// このカードの寺社と参拝日が、もう保存した参拝と同じなら、その参拝（保存するとそこへ足す）
function sameVisit(g) {
  if (!g.sh || !g.d || !D) return null;
  const sv = g.sh.id ? shById(g.sh.id) : savedOf(g.sh.cand);
  return sv ? D.visits.find(v => v.s === sv.id && v.d === g.d) || null : null;
}
// 保存した寺社のうち、名前・読みに打った文字が入っているもの（すぐに出す。押すとその寺社になる）
function savedChips(gi, q) {
  q = String(q || '').trim(); if (!q) return '';
  const L = SH().filter(s => (s.n + ' ' + (s.yo || '')).includes(q)).slice(0, 8);
  return L.length ? `<div style="font-size:12px;color:var(--mute);margin-top:6px">保存した寺社</div><div class="chips">${L.map(s => `<button type="button" class="chip" data-brs="${gi}|${esc(s.id)}">${s.wish ? '<span class="ti ti-star"></span> ' : ''}${esc(s.n)}</button>`).join('')}</div>` : '<div class="note" style="margin-top:6px">保存した寺社にはありません。検索ボタンで探せます。</div>';
}
// 最近行った寺社と行きたい寺社の見出し（中身に合わせる）
function recLb(ids) { const w = ids.filter(id => (shById(id) || {}).wish).length; return !w ? '最近行った寺社' : w === ids.length ? '行きたい寺社' : '最近行った寺社・行きたい寺社（★）'; }
function cardHtml(g, gi) {
  const u = g.ui = g.ui || newUi(), need = gNeed(g);
  const selHere = BK.sel && g.ids.includes(BK.sel), sp = selHere ? bkPh(BK.sel) : null;
  const cands = g.cands && g.cands.length ? `<div class="chips">${g.cands.map((c, j) => { const on = g.sh && (c.id ? g.sh.id === c.id : g.sh.cand === c.cand); return `<button type="button" class="chip${on ? ' on' : ''}" data-bcd="${gi}:${j}">${c.went ? '<span class="ti ti-check"></span> ' : c.star ? '<span class="ti ti-star"></span> ' : ''}${esc(fullNm(c.n))}<small>${c.m}m</small></button>`; }).join('')}</div>` : '';
  const rec = recentIds().filter(id => !(g.cands || []).some(c => c.id === id));
  const recBox = rec.length ? `<div style="font-size:12px;color:var(--mute);margin-top:8px">${recLb(rec)}</div><div class="chips">${rec.map(id => { const x = shById(id); return `<button type="button" class="chip" data-brs="${gi}|${esc(id)}">${x.wish ? '<span class="ti ti-star"></span> ' : ''}${esc(fullNm(x.n))}</button>`; }).join('')}</div>` : '';
  let shBox;
  if (shOf(g)) shBox = shLine(g);
  else if (u.man) shBox = `<div class="fm"><input id="bmn${gi}" value="${esc(u.q)}" placeholder="寺社の名前" aria-label="寺社の名前" maxlength="60"><div class="g2" style="margin-top:6px"><select id="bmk${gi}" aria-label="種類">${['神社', '寺', 'その他'].map(k => `<option value="${k}">${kindLb(k)}</option>`).join('')}</select><select id="bmp${gi}" aria-label="都道府県">${prefOpts('')}</select></div><button type="button" class="btn pri" data-bmok="${gi}" style="width:100%;margin-top:6px">この名前にする</button><button type="button" class="lnk" data-bmx="${gi}">検索に戻る</button></div>`;
  else shBox = recBox + `<div class="fm" style="margin-top:8px"><div class="srch"><input id="bq${gi}" value="${esc(u.q)}" placeholder="ほかの寺社を名前・読みで検索" enterkeyhint="search" data-bqi="${gi}" aria-label="寺社を検索"><button type="button" class="btn" data-bgo="${gi}" aria-label="検索"><span class="ti ti-search"></span></button></div><div id="bsv${gi}">${savedChips(gi, u.q)}</div>
    ${u.busy ? '<div class="miss" style="border-style:solid">探しています…</div>' : u.res ? (u.res.length ? `<div class="res">${u.res.map((c, j) => `<div class="row" data-bpk="${gi}:${j}"><div class="tx"><div class="t1">${esc(c.n)}</div><div class="t2">${esc(c.sub)}</div></div>${c.id ? '<span class="tag" style="background:var(--surf);color:var(--mute)">保存済み</span>' : ''}</div>`).join('')}</div>` : `<div class="miss">「${esc(u.q)}」は見つかりませんでした。</div>`) : ''}
    <button type="button" class="lnk" data-bman="${gi}">見つからないときは手で入力する</button></div>`;
  const noShot = !g.shot && g.d && g.d === today();
  const dNote = g.d && g.d === g.shot ? (g.shot === today() ? '（今日撮った写真）' : '（写真の撮影日。参拝日と違えば直してください）') : noShot ? '' : g.d ? '' : g.shot ? '' : '撮影日はわかりません。参拝日を入れてください';
  const shotBtn = g.shot && g.d !== g.shot ? `<button type="button" class="dirb" data-bshot="${gi}">撮影日 ${sdate(g.shot)} にする</button>` : '';
  const todayBtn = g.d !== today() ? `<button type="button" class="dirb" data-btoday="${gi}">今日にする</button>` : '';
  const nG = g.ids.filter(id => isG(bkPh(id))).length, nP = g.ids.length - nG;
  const fee = g.fee != null && g.fee !== '' ? g.fee : (D && D.prefs && D.prefs.fee ? D.prefs.fee : 500);
  const more = g.more ? `<div class="fm" style="margin-top:6px"><label for="bf${gi}" style="margin-top:4px">初穂料（1体あたり・円）</label><input id="bf${gi}" type="number" min="0" step="100" inputmode="numeric" value="${esc(String(fee))}" data-bfee="${gi}">
    <label for="bm${gi}">メモ（なくても可）</label><textarea id="bm${gi}" maxlength="1000" data-bm="${gi}" placeholder="紅葉が見頃。限定の御朱印をいただいた">${esc(g.m || '')}</textarea>
    <p class="note" style="margin-top:6px">境内などの写真や見開きの御朱印は、上の写真を押して選ぶと切り替えられます（横長の写真は最初から見開きにしています）。</p></div>` : '';
  return `<div class="bcard${need ? ' need' : ''}">
  <div class="bhead"><span>${BK.gs.length > 1 ? '参拝 ' + (gi + 1) + '・' : ''}御朱印 ${nG}体${nP ? '・境内などの写真 ' + nP + '枚' : ''}</span>${need ? '<span class="need-tag">要確認</span>' : '<span class="ok-tag">OK</span>'}</div>
  <div class="bth">${g.ids.map(id => bulkThumb(bkPh(id))).join('')}<label class="badd" aria-label="この参拝に写真を追加"><span class="ti ti-plus"></span><small>追加</small><input type="file" accept="image/*" multiple data-badd="${gi}"></label></div>
  ${sp ? `<div class="bact"><button type="button" class="dirb" data-bcrop="1"><span class="ti ti-crop"></span> 切り抜く・明るさ</button><button type="button" class="dirb" data-brot="1"><span class="ti ti-rotate-clockwise"></span> 回転</button><button type="button" class="dirb" data-bkind="1"><span class="ti ti-${isG(sp) ? 'photo' : 'rubber-stamp'}"></span> ${isG(sp) ? '境内などの写真にする' : '御朱印にする'}</button>${isG(sp) ? `<button type="button" class="dirb" data-btwo="1"><span class="ti ti-book-2"></span> ${sp.two ? '見開きをやめる（1ページ）' : '見開きにする（2ページ分）'}</button>` : ''}${g.ids.length > 1 ? '<button type="button" class="dirb" data-bout="1"><span class="ti ti-arrows-split"></span> 別の参拝に分ける</button>' : ''}<button type="button" class="dirb" data-bdel="1"><span class="ti ti-x"></span> この写真を外す</button></div>` : ''}
  <label style="display:block;font-size:12px;color:var(--mute);margin-top:8px">寺社${u.near ? '（近くの寺社を探しています…）' : g.cands && g.cands.length ? (g.sh ? '（近くの寺社）' : '（近くの寺社から、御朱印を受けた所を選んでください）') : ''}</label>
  ${cands}${shBox}
  <label style="display:block;font-size:12px;color:var(--mute);margin-top:10px" for="bd${gi}">参拝日</label>
  <div class="fm"><input type="date" id="bd${gi}" data-bd="${gi}" value="${g.d}" max="${today()}"${noShot || !g.d ? ' style="border-color:var(--acc)"' : ''}></div>
  <div style="font-size:12px;color:var(--mute);margin-top:4px">${g.d ? wdate(g.d) + (gTime(g) ? ' ' + gTime(g) : '') : ''}${dNote}</div>${g.d ? koyoTags(g.d) : ''}
  ${noShot ? '<div class="note" style="margin-top:4px;color:var(--acc)"><span class="ti ti-alert-circle"></span> 写真に撮影日がないので、今日にしています。前に受けた御朱印なら、参拝日を直してください。</div>' : ''}
  ${sameVisit(g) ? `<div class="note" style="margin-top:6px;color:var(--acc)"><span class="ti ti-link"></span> この日の参拝はもう記録してあります（御朱印 ${(sameVisit(g).g || []).length}体）。保存すると、その参拝に追加します。別の日なら参拝日を直してください。</div>` : ''}
  ${shotBtn || todayBtn ? `<div class="bact">${todayBtn}${shotBtn}</div>` : ''}
  <button type="button" class="lnk" data-bmore="${gi}" style="margin-top:6px">${g.more ? 'くわしい入力を閉じる' : 'くわしく入れる（初穂料・メモ）'}</button>${more}
  ${g.ids.length > 1 || gi < BK.gs.length - 1 || (BK.sel && !selHere) ? `<div class="bact">${g.ids.length > 1 ? `<button type="button" class="dirb" data-bsplit="${gi}"><span class="ti ti-arrows-split"></span> 1枚ずつ別の参拝に分ける</button>` : ''}${gi < BK.gs.length - 1 ? `<button type="button" class="dirb" data-bmerge="${gi}"><span class="ti ti-arrows-join"></span> 次の参拝とまとめる</button>` : ''}${BK.sel && !selHere ? `<button type="button" class="dirb" data-bmove="${gi}" style="border-color:var(--acc);color:var(--acc)"><span class="ti ti-arrow-move-down"></span> 選んだ写真をここへ移す</button>` : ''}</div>` : ''}
  </div>`;
}
// 保存に使うページ：最後に使ったページの次から順に、足りなければ前の空きページ
function freePages(bid) {
  const b = bookById(bid); if (!b) return [];
  const used = usedPages(bid), mx = used.size ? Math.max(...used) : 0, out = [];
  for (let p = mx + 1; p <= b.pages; p++) out.push(p);
  for (let p = 1; p <= mx; p++) if (!used.has(p)) out.push(p);
  return out;
}
// 記録の画面（記録するタブ）：写真を選ぶ → 参拝ごとのカード → 保存。写真なしの記録と、参拝の編集は下の addForm
function renderBulk() {
  const pick = (id, label, pri) => `<label class="btn${pri ? ' pri' : ''}" style="display:flex;gap:8px;align-items:center;justify-content:center;position:relative;overflow:hidden${pri ? ';padding:16px;font-size:16px' : ''}"><span class="ti ti-camera-plus"></span> ${label}<input type="file" accept="image/*" multiple id="${id}" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label>`;
  const H = `<div style="display:flex;align-items:center;gap:8px;margin-top:6px"><h2 style="margin:0;flex:1">参拝を記録する</h2>${BK.gs.length && !BK.saving ? '<button type="button" class="dirb" id="bkDrop">やめる</button>' : ''}</div>`;
  if (!BK.gs.length) {
    $('bulkBody').innerHTML = H + `<div class="miss" style="text-align:center;padding:24px 16px;margin-top:12px"><span class="ti ti-rubber-stamp" style="font-size:34px;color:var(--acc)"></span>
    ${BK.preset && shById(BK.preset) ? `<p style="margin:8px 0 14px"><b>${esc(shById(BK.preset).n)}</b> の参拝を記録します。<br>御朱印の写真を撮るか、選んでください（何枚でも1回の参拝になります）。<br><button type="button" class="lnk" id="bkUnpre">ほかの寺社にする</button></p>` : BK.presetD ? `<p style="margin:8px 0 14px"><b>${dmain(BK.presetD)}</b> の参拝を記録します。<br>御朱印の写真を撮るか、選んでください。寺社は次の画面で選びます。<br><button type="button" class="lnk" id="bkUnpre">日にちを決めずに記録する</button></p>` : '<p style="margin:8px 0 14px">御朱印の写真を撮るか、選んでください。<br>1枚でも何十枚でも、撮影日と場所から参拝ごとにまとめます。</p>'}
    ${pick('bkFiles', '御朱印の写真を撮る・選ぶ', true)}<div class="note" id="bkLoad" style="margin-top:10px"></div></div>
    <button type="button" class="lnk" id="bkNoPh" style="width:100%;margin-top:6px">参拝だけ記録する（写真なし）</button>
    <p class="note">その場で撮った写真は、近くの寺社を候補に出します。家であとから撮った写真は、参拝日を直してください。途中でやめても、この端末に下書きとして残ります。</p>`;
  } else {
    const need = BK.gs.filter(gNeed).length, ok = BK.gs.filter(g => !gNeed(g));
    const n = ok.reduce((a, g) => a + g.ids.filter(id => isG(bkPh(id))).length, 0);
    const b = bookById(BK.book), fp = b ? freePages(b.id) : [];
    const pre = BK.preset && shById(BK.preset) ? '<b>' + esc(shById(BK.preset).n) + '</b>' + (BK.presetD ? '（' + dmain(BK.presetD) + '）' : '') : BK.presetD ? '<b>' + dmain(BK.presetD) + '</b>' : '';
    $('bulkBody').innerHTML = H + `${pre ? `<div class="miss" style="border-style:solid;border-color:var(--acc);margin-top:8px;padding:10px 12px;font-size:14px">前の記録の途中です。${pre} の参拝は、下の「ほかの参拝の写真を追加」から写真を選んでください。</div>` : ''}${BK.gs.length > 1 ? `<div class="miss" style="border-style:solid;margin-top:8px;padding:10px 12px"><p style="font-size:14px;margin:0">写真 ${BK.ph.length}枚を、撮影日と場所から <b>${BK.gs.length}回の参拝</b>に分けました。</p>${BK.saving ? '' : '<button type="button" class="btn" id="bkAll" style="width:100%;margin-top:8px"><span class="ti ti-arrows-join"></span> 全部を1回の参拝にまとめる</button>'}</div>` : ''}
    <p class="note" style="margin-top:4px">寺社と参拝日を確かめてください。写真を押すと、切り抜き・明るさ・回転や、見開き・境内などの写真への切り替えができます（横長の写真は最初から見開きです）。</p>
    ${autoBtn()}
    ${BK.gs.map(cardHtml).join('')}
    <div style="margin-top:12px">${pick('bkMore', 'ほかの参拝の写真を追加', false)}<p class="note" style="margin:6px 0 0">同じ参拝の写真は、カードの「＋追加」から。ここから追加した写真も、撮影日が同じなら同じ参拝にまとめます。</p><span class="note" id="bkLoad" style="display:block;margin-top:6px"></span></div>
    <div class="bulkbar">
     <div class="setrow" style="padding-top:0"><div>入れる御朱印帳<small>${b ? (fp.length ? (b.ord !== 'hand' ? '参拝日順に自動で並べます（空き ' + fp.length + 'ページ）' : '参拝日の古い順に ' + fp[0] + 'ページ目から並べます（空き ' + fp.length + 'ページ）') : '空きページがありません') : '御朱印帳を選んでください'}</small></div><select id="bkBook" aria-label="入れる御朱印帳">${D && D.books.length ? '' : '<option value="">（まだありません）</option>'}${bookOpts(BK.book)}</select></div>
     ${need && ok.length ? `<p style="font-size:13px;color:var(--mute);margin:8px 0">要確認の ${need}件は下書きに残り、あとで続きから確かめられます。</p>` : '<div style="height:8px"></div>'}
     <button type="button" class="btn pri" id="bkSave" style="width:100%"${ok.length && !BK.saving ? '' : ' disabled'}>${BK.saving ? '保存しています…' : ok.length ? (BK.gs.length === 1 ? 'この参拝' : ok.length + '回の参拝') + (n ? '（御朱印 ' + n + '体）' : '') + 'を保存' : '寺社と参拝日を入れると保存できます'}</button>
     ${BK.retry ? '<p class="note" style="margin:6px 0 0">電波がなかったので下書きに残しています。つながったら自動で保存します。</p>' : ''}
    </div>`;
  }
  if ($('bkDrop')) $('bkDrop').onclick = () => ask('記録の途中の写真 ' + BK.ph.length + '枚を外して、最初に戻ります。保存した記録は消えません。', '写真を外してやめる', () => { BK = { ph: [], gs: [], book: BK.book, sel: null, saving: false }; bkStore(); renderBulk(); });
  if ($('bkNoPh')) $('bkNoPh').onclick = () => noPhotoForm();
  if ($('bkAll')) $('bkAll').onclick = () => {
    const G = BK.gs, a = G[0], w = G.find(g => g.sh), dd = G.find(g => g.d), cc = G.find(g => g.cands && g.cands.length);
    a.ids = G.reduce((x, g) => x.concat(g.ids), []);
    if (w) { a.sh = w.sh; a.src = w.src; }
    if (!a.d && dd) a.d = dd.d;
    if (cc) a.cands = cc.cands;
    if (a.lat == null) { const l = G.find(g => g.lat != null); if (l) { a.lat = l.lat; a.lon = l.lon; } }
    BK.gs = [a]; BK.sel = null; bkStore(); renderBulk(); toast('1回の参拝にまとめました。寺社と参拝日を確かめてください');
  };
  if ($('bkAuto')) $('bkAuto').onclick = autoAll;
  if ($('bkUnpre')) $('bkUnpre').onclick = () => { BK.preset = null; BK.presetD = ''; renderBulk(); };
  [$('bkFiles'), $('bkMore')].forEach(el => { if (el) el.onchange = e => { bulkAdd([...e.target.files]); e.target.value = ''; }; });
}
// 選んだ御朱印の写真を、まとめておまかせで明るさ・色を直す（境内などの写真はそのまま）
const autoPh = () => BK.gs.flatMap(g => g.ids.map(bkPh)).filter(isG);
const autoBtn = () => { const L = autoPh(); if (!L.length || BK.saving) return ''; const on = L.every(p => p.ad); return `<button type="button" class="dirb" id="bkAuto" style="margin:6px 0 2px"><span class="ti ti-${on ? 'arrow-back-up' : 'sparkles'}"></span> ${on ? '明るさ・色を元に戻す' : '御朱印の写真の明るさ・色をおまかせで直す' + (L.length > 1 ? '（' + L.length + '枚）' : '')}</button>`; };
async function autoAll() {
  const L = autoPh(), on = L.every(p => p.ad), b = $('bkAuto'); b.disabled = true; b.textContent = '写真を直しています…';
  try { for (const p of L) { if (!on && p.ad) continue; const im = await loadImg(p.blob); p.ad = on ? null : autoAd(im, p.rot, p.cr); p.up = null; p.th = toJpeg(im, p.rot, 240, 0.7, p.cr, p.ad); p.thr = true; p.w = im.width; p.h = im.height; if (im.close) im.close(); } }
  catch (e) { toast(msgOf(e)); }
  bkStore(); rerender(); toast(on ? '元の明るさ・色に戻しました' : '明るさ・色を直しました');
}
async function bSearch(gi) {
  const g = BK.gs[gi], q = $('bq' + gi).value.trim(); g.ui.q = q;
  if (!q) return;
  g.ui.busy = true; rerender();
  const own = SH().filter(s => (s.n + (s.yo || '') + (s.on || '')).includes(q)).slice(0, 5).map(s => ({ id: s.id, n: s.n, sub: kindLb(s.k) + (placeLb(s) ? '・' + placeLb(s) : '') }));
  let more = [];
  try { more = ((await call('searchShrines', q)).items || []).map(c => { const sv = savedOf(c); return sv ? { id: sv.id, n: sv.n, sub: kindLb(sv.k) + (placeLb(sv) ? '・' + placeLb(sv) : '') } : { cand: c, n: c.n, sub: kindLb(c.k) + '・' + (placeLb(c) || c.desc || '場所不明') }; }); }
  catch (e) { if (e.message !== 'AUTH') toast(msgOf(e)); }
  g.ui.res = own.concat(more.filter(c => !c.id || !own.some(o => o.id === c.id))).slice(0, 10);
  g.ui.busy = false; rerender();
}
$('bulkBody').addEventListener('input', e => { const t = e.target; if (t.dataset.bqi != null) { BK.gs[+t.dataset.bqi].ui.q = t.value; const b = $('bsv' + t.dataset.bqi); if (b) b.innerHTML = savedChips(+t.dataset.bqi, t.value); } if (t.dataset.bfee != null) { BK.gs[+t.dataset.bfee].fee = t.value; bkStore(); } if (t.dataset.bm != null) { BK.gs[+t.dataset.bm].m = t.value; bkStore(); } });
$('bulkBody').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.bqi != null) { e.preventDefault(); bSearch(+e.target.dataset.bqi); } });
$('bulkBody').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.badd != null) { bulkAdd([...t.files], +t.dataset.badd); t.value = ''; return; }
  // 参拝日：iPhone はカレンダーを回している途中にも change が来る。描き直すとカレンダーが閉じて勝手に決まってしまうので、入力欄から離れてから描き直す
  if (t.dataset.bd != null) { BK.gs[+t.dataset.bd].d = t.value; bkStore(); if (document.activeElement === t) bdLater = true; else rerender(); }
  if (t.id === 'bkBook') {
    if (t.value === '__new') { bookCb = id => { if (id) BK.book = id; bkStore(); rerender(); }; openBookForm(null); return; }
    BK.book = t.value; bkStore(); rerender();
  }
});
let bdLater = false;
$('bulkBody').addEventListener('focusout', e => { if (e.target.dataset && e.target.dataset.bd != null && bdLater) { bdLater = false; setTimeout(rerender, 300); } });
$('bulkBody').addEventListener('click', e => {
  const t = e.target.closest('[data-bsel],[data-bchg],[data-bman],[data-bmx],[data-bmok],[data-bgo],[data-bpk],[data-bcd],[data-bshot],[data-bsplit],[data-bmerge],[data-bmove],[data-brot],[data-bcrop],[data-bout],[data-bdel],[data-brs],[data-btoday],[data-bmore],[data-bkind],[data-btwo],#bkSave');
  if (!t || BK.saving) return;
  const d = t.dataset, G = BK.gs, at = k => G[+k];
  const holder = () => G.find(g => g.ids.includes(BK.sel));
  if (d.bsel) BK.sel = BK.sel === d.bsel ? null : d.bsel;
  else if (d.bchg) { const g = at(d.bchg); g.ui.q = (shOf(g) || {}).n || ''; g.sh = null; g.src = ''; g.ui.res = null; }
  else if (d.bman) { const g = at(d.bman); g.ui.q = ($('bq' + d.bman) || {}).value || g.ui.q; g.ui.man = true; }
  else if (d.bmx) at(d.bmx).ui.man = false;
  else if (d.bmok) {
    const k = d.bmok, nm = $('bmn' + k).value.trim();
    if (!nm) { toast('寺社の名前を入れてください'); $('bmn' + k).focus(); return; }
    const g = at(k); g.sh = { cand: { n: nm, k: $('bmk' + k).value, p: $('bmp' + k).value, manual: true } }; g.src = 'manual'; g.ui.man = false;
  }
  else if (d.bgo) { bSearch(+d.bgo); return; }
  else if (d.bpk) { const [k, j] = d.bpk.split(':').map(Number), g = G[k], c = g.ui.res[j]; g.sh = c.id ? { id: c.id } : { cand: c.cand }; g.src = c.id ? 'saved' : 'search'; g.ui.res = null; }
  else if (d.bcd) { const [k, j] = d.bcd.split(':').map(Number), g = G[k], c = g.cands[j]; g.sh = c.id ? { id: c.id } : { cand: c.cand }; g.src = 'loc'; if (!g.d && g.shot) g.d = g.shot; }
  else if (d.bshot) { const g = at(d.bshot); g.d = g.shot; }
  else if (d.btoday) at(d.btoday).d = today();
  else if (d.brs) { const [k, id] = d.brs.split('|'), g = at(k); g.sh = { id }; g.src = 'saved'; g.ui.res = null; }
  else if (d.bmore) { const g = at(d.bmore); g.more = !g.more; }
  else if (d.bkind) { const p = bkPh(BK.sel); p.kind = isG(p) ? 'ph' : ''; if (p.kind) p.two = false; else autoTwo(p); }
  else if (d.btwo) { const p = bkPh(BK.sel); p.two = !p.two; p.twoHand = true; }
  else if (d.bsplit) { const k = +d.bsplit, g = G[k]; const rest = g.ids.slice(1).map(id => Object.assign({}, g, { ids: [id], ui: newUi() })); g.ids = [g.ids[0]]; G.splice(k + 1, 0, ...rest); }
  else if (d.bmerge) { const k = +d.bmerge, a = G[k], b = G[k + 1]; a.ids = a.ids.concat(b.ids); if (!a.sh && b.sh) { a.sh = b.sh; a.src = b.src; } if (!a.d) a.d = b.d; if (!a.cands) a.cands = b.cands; G.splice(k + 1, 1); }
  else if (d.bmove) { const id = BK.sel; G.forEach(g => g.ids = g.ids.filter(x => x !== id)); G[+d.bmove].ids.push(id); BK.gs = G.filter(g => g.ids.length); BK.sel = null; }
  else if (d.brot) { const p = bkPh(BK.sel); p.rot = (p.rot + 90) % 360; p.up = null; if (p.thr) { p.cr = null; reThumb(p); } autoTwo(p); }
  else if (d.bcrop) {
    const p = bkPh(BK.sel);
    loadImg(p.blob).then(async im => {
      const it = { img: im, rot: p.rot, cr: p.cr, ad: p.ad };
      if (await cropPhoto(it)) { p.rot = it.rot; p.cr = it.cr; p.ad = it.ad; p.up = null; p.th = toJpeg(im, p.rot, 240, 0.7, p.cr, p.ad); p.thr = true; p.w = im.width; p.h = im.height; autoTwo(p); bkStore(); rerender(); }
      if (im.close) im.close();
    }).catch(x => toast(msgOf(x)));
    return;
  }
  else if (d.bout) { const g = holder(), k = G.indexOf(g), p = bkPh(BK.sel); g.ids = g.ids.filter(x => x !== p.id); G.splice(k + 1, 0, Object.assign({}, g, { ids: [p.id], ui: newUi() })); BK.sel = null; }
  else if (d.bdel) { const id = BK.sel; G.forEach(g => g.ids = g.ids.filter(x => x !== id)); BK.gs = G.filter(g => g.ids.length); BK.ph = BK.ph.filter(p => p.id !== id); BK.sel = null; }
  else if (t.id === 'bkSave') { bulkSave(); return; }
  bkStore(); rerender();
});
// 保存：確かめ終わった参拝を、参拝日の古い順に1件ずつ（寺社 → 写真 → 参拝）。保存できた参拝から下書きを外す
async function bulkSave() {
  const b = bookById(BK.book);
  if (!b) { toast('入れる御朱印帳を選んでください'); return; }
  const done = BK.gs.filter(g => !gNeed(g)).sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : 0);
  if (done.some(g => g.d > today())) { toast('参拝日が未来の日付になっている参拝があります'); return; }
  const gph = g => g.ids.map(bkPh).filter(isG), n = done.reduce((a, g) => a + gph(g).length, 0), fp = freePages(b.id);
  const need = done.reduce((a, g) => a + gph(g).reduce((x, p) => x + (p.two ? 2 : 1), 0), 0);
  // 使うページを先に決める（2ページ分は続いた空きページ）
  const plan = new Map(), free = fp.slice();
  for (const g of done) for (const p of gph(g)) {
    if (!p.two) { if (free.length) plan.set(p.id, free.shift()); continue; }
    const pair = (x, i) => free[i + 1] === x + 1 && x + 1 <= b.pages;
    let k = free.findIndex((x, i) => x % 2 === 1 && pair(x, i)); if (k < 0) k = free.findIndex(pair);   // 見開きは向かい合うページ（奇数から）を先に
    if (k >= 0) { plan.set(p.id, free[k]); free.splice(k, 2); }
  }
  if (plan.size < n) { toast('「' + b.n + '」の空きページが足りません（空き ' + fp.length + 'ページ・必要 ' + need + 'ページ' + (need > n ? '。見開きは続いた空きが要ります' : '') + '）。ページ数を増やすか、別の御朱印帳を選んでください'); return; }
  BK.saving = true; BK.retry = false; BK.sel = null; rerender();
  const btn = () => $('bkSave'), before = allG().length, full = [], rjB = rjSnap();
  let cnt = 0, saved = 0, firstV = '';
  try {
    for (const g of done) {
      cnt++;
      const lb = t => { if (btn()) btn().textContent = t + '（' + cnt + '/' + done.length + '）…'; };
      let sid = g.sh.id;
      if (!sid) {
        const c = g.sh.cand, sv = savedOf(c);
        if (sv) sid = sv.id;
        else {
          lb('寺社を調べています');
          let det = c;
          if (!c.manual && (c.osm || c.qid)) { try { det = await call('shrineDetail', c); } catch (e) { if (e.message === 'AUTH') throw e; } }
          const r = await call('saveShrine', Object.assign({}, det, { manual: !!c.manual })); D = r.data; sid = r.shrine.id;
          g.sh = { id: sid };
        }
      }
      const gg = [], ph = [], fee = g.fee != null && g.fee !== '' ? Math.round(+g.fee) || 0 : D.prefs && D.prefs.fee ? +D.prefs.fee : 500;
      for (const id of g.ids) {
        const p = bkPh(id);
        if (!p.up) { lb('写真を送っています'); const it = { img: await loadImg(p.blob), rot: p.rot, cr: p.cr, ad: p.ad }; try { p.up = await upload(it); } finally { if (it.img.close) it.img.close(); } bkStore(); }
        if (isG(p)) gg.push({ b: b.id, p: plan.get(p.id), two: !!p.two, fee, img: p.up, ex: [] }); else ph.push(p.up);
      }
      lb('記録を保存しています');
      const same = D.visits.find(v => v.s === sid && v.d === g.d);
      const r = await call('saveVisit', same ? { id: same.id, add: true, s: sid, d: g.d, m: (g.m || '').trim(), ph, g: gg } : { s: sid, d: g.d, t: gTime(g), m: (g.m || '').trim(), ph, g: gg });
      D = r.data; cache(); full.push(...(r.full || [])); saved++; if (!firstV && gg.length) firstV = r.visit.id;
      BK.gs = BK.gs.filter(x => x !== g); BK.ph = BK.ph.filter(x => !g.ids.includes(x.id)); bkStore();
    }
  } catch (e) {
    BK.saving = false;
    if (e.message === 'OFFLINE') { BK.retry = true; bkStore(); renderAll(); rerender(); toast((saved ? saved + '回の参拝は保存しました。' : '') + '電波がないので下書きに残しました。つながったら自動で保存します'); return; }
    renderAll(); rerender();
    if (e.message !== 'AUTH') toast((saved ? saved + '回の参拝は保存しました。' : '') + msgOf(e) + '（残りは下書きにあります。もう一度「保存」を押せます）');
    return;
  }
  BK.saving = false;
  const sids = done.map(g => g.sh.id);
  const after = allG().length, ms = [];
  for (let x = after; x > before; x--) if (isMile(x)) { ms.push(x + '体目の御朱印'); break; }
  full.forEach(nm => ms.push(nm + ' 満帳'));
  const rp = rjDiff(rjB); ms.push(...rp.fin);
  renderAll();
  if (!BK.gs.length) { renderBulk(); if (n) { const fv = D.visits.find(v => v.id === firstV), p0 = fv && fv.g[0] ? fv.g[0].p : fp[0]; if (!backToPlan(sids, fv && fv.g[0] ? fv.g[0].id : '')) { go('book'); openBook(b.id, p0 - 1); } } else if (!backToPlan(sids)) go('home'); }
  else rerender();
  if (full.length && !BK.gs.length) ask('「' + b.n + '」が満帳になりました。おめでとうございます。この帳の御朱印を全部並べた、1枚の画像を作りますか？（あとから御朱印帳の画面でも作れます）', '画像を作る', () => openOut(b.id, 'img'), true);
  toast(saved + '回の参拝（御朱印 ' + n + '体）を保存しました' + (BK.gs.length ? '。要確認 ' + BK.gs.length + '件は下書きに残っています' : '') + (ms.length ? '。' + ms.join('・') + '、おめでとうございます' : '') + (rp.prog.length ? '。' + rp.prog.join('・') : ''));
}
DRAFT.get().then(x => { if (x && Array.isArray(x.gs) && x.gs.length) { BK = { ph: x.ph || [], gs: x.gs.map(g => Object.assign(g, { ui: newUi() })), book: x.book || '', sel: null, saving: false, retry: !!x.retry }; if ($('s-add').classList.contains('on')) rerender(); } renderDraft(); });

/* ---- 使い方（説明書）：manual.html（tools/make-manual.js が作る）を、設定からアプリの中に出す ---- */
let manOk = false;
async function openManual() {
  $('ovMan').classList.add('on');
  if (manOk) return;
  $('ovMan').scrollTop = 0; $('manBody').innerHTML = '<p class="note">読み込んでいます…</p>';
  try {
    const r = await fetch('manual.html'); if (!r.ok) throw new Error();
    const d = new DOMParser().parseFromString(await r.text(), 'text/html'), m = d.querySelector('main'); if (!m || !m.querySelector('section')) throw new Error();
    // アプリの見た目と混ざらないよう、別の囲い（shadow）に入れる。色だけ、選んでいる見た目に合わせる
    const h = document.createElement('div'), s = h.attachShadow({ mode: 'open' }), st = document.createElement('style');
    st.textContent = d.querySelector('style').textContent.replace('body{', ':host{display:block;') + ':host{--p:transparent;--i:inherit;--l:var(--line);--m:var(--mute);--c:var(--surf);--a:var(--acc)}main{padding:0 0 40px}h1,nav{display:none}section:first-of-type{margin-top:0;border-top:0}';
    s.append(st, document.importNode(m, true));
    $('manBody').replaceChildren(h); manOk = true;
    // 目次：上の固定した帯に出す。押すとその章へ、読み進めると今の章に色が付く
    const nav = $('manNav'), ov = $('ovMan'), secs = [...s.querySelectorAll('section')], top = x => x.getBoundingClientRect().top - $('manBar').getBoundingClientRect().bottom;
    nav.innerHTML = [...s.querySelectorAll('nav a')].map((a, i) => `<button type="button" class="chip" data-ms="${i}">${esc(a.textContent)}</button>`).join('');
    let cur = -1;
    const mark = () => {
      let i = 0; secs.forEach((x, k) => { if (top(x) <= 40) i = k; });
      if (ov.scrollTop + ov.clientHeight >= ov.scrollHeight - 4) i = secs.length - 1;
      if (i === cur) return; cur = i;
      nav.querySelectorAll('.chip').forEach((b, k) => { b.classList.toggle('on', k === i); if (k === i) { b.setAttribute('aria-current', 'true'); nav.scrollLeft = b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2; } else b.removeAttribute('aria-current'); });
    };
    nav.onclick = e => { const b = e.target.closest('[data-ms]'); if (b) { ov.scrollTop += top(secs[+b.dataset.ms]); mark(); } };
    ov.onscroll = mark; mark();
  } catch (e) {
    $('manBody').innerHTML = '<p>説明書を読み込めませんでした。電波のある所で、もう一度開いてください（一度開くと、圏外でも見られます）。</p><button type="button" class="btn" id="mnRe" style="width:100%">もう一度読み込む</button>';
    $('mnRe').onclick = openManual;
  }
}
$('manOpen').onclick = openManual;
$('mnBack').onclick = () => $('ovMan').classList.remove('on');

/* ---- 合言葉の画面 ---- */
function showKey(msg) {
  $('keyErr').textContent = msg || '';
  $('keyIos').hidden = !isIOS || !!(matchMedia('(display-mode: standalone)').matches || navigator.standalone);
  ['ovSet', 'ovBook', 'ovWel', 'ovShrine', 'ovWish', 'ovG', 'ovEdit', 'ovSort', 'ovPick', 'ovYear', 'ovRj', 'ovPlans', 'ovPlan', 'ovPform', 'ovCal', 'ovOut', 'ovMan'].forEach(id => $(id).classList.remove('on'));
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
  $('welBody').innerHTML = `${dots}<h2 style="margin-top:8px">最初の御朱印帳</h2><p style="font-size:14px;margin:0">記録した御朱印を入れる御朱印帳を1冊作ります。手元の御朱印帳に合わせても、「${y}年度」のように年ごとにまとめても構いません。</p>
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
  toast('ようこそ。' + msg + '＋ から御朱印を記録できます');
}

/* ---- 設定 ---- */
$('gear').onclick = () => { renderSkins(); $('ovSet').classList.add('on'); $('ovSet').scrollTop = 0; loadDevs(); renderTrash(); renderPrefsUI(); loadBks(); renderPend(); $('zipBox').innerHTML = ''; zipBlob = null; $('verInfo').textContent = '画面の版：' + (BUILD || '手元'); };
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

/* ---- 設定：表示と記録 ---- */
function savePref(k, v) {
  if (D) { D.prefs = D.prefs || {}; D.prefs[k] = v; cache(); }
  call('savePrefs', { [k]: v }).then(r => { if (D) { D.prefs = r.prefs; cache(); } }).catch(e => { if (e.message !== 'AUTH') toast(msgOf(e)); });
}
function renderPrefsUI() {
  const P = D && D.prefs || {};
  const on = (id, attr, val) => $(id).querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset[attr] === String(val)); b.setAttribute('aria-pressed', b.dataset[attr] === String(val)); });
  on('stDate', 'df', P.df === 's' ? 's' : 'w'); on('stKy', 'ky', LS.get('pg.koyo') === '0' ? 0 : 1); on('stDir', 'sd', bk.rtl ? 1 : 0); on('stSpread', 'ss', bk.spread ? 1 : 0);
  $('stDateEx').textContent = '例：' + dboth(today());
  $('stFee').value = P.fee != null && P.fee !== '' ? P.fee : 500;
  const B = D ? D.books : [], cur = defBook();
  $('stBook').innerHTML = B.length ? B.filter(b => b.st !== '満帳' || b.id === cur).map(b => `<option value="${esc(b.id)}"${b.id === cur ? ' selected' : ''}>${esc(b.n)}</option>`).join('') : '<option value="">（まだありません）</option>';
  $('stBook').disabled = !B.length;
}
$('ovSet').addEventListener('click', e => {
  const t = e.target.closest('[data-df],[data-sd],[data-ss],[data-ky]'); if (!t) return;
  if (t.dataset.ky) { LS.set('pg.koyo', t.dataset.ky); renderAll(); }
  if (t.dataset.df) { savePref('df', t.dataset.df); renderAll(); }
  if (t.dataset.sd) { bk.rtl = t.dataset.sd === '1'; bkPref('rtl', bk.rtl ? '1' : '0'); if (!$('openView').hidden) bookIdle(); }
  if (t.dataset.ss) { const s = t.dataset.ss === '1'; if (s !== bk.spread) { const a = first(bk.cur); bk.spread = s; bk.cur = s ? Math.floor(a / 2) : a; bkPref('spread', s ? '1' : '0'); if (!$('openView').hidden) bookIdle(); } }
  renderPrefsUI();
});
$('stFee').addEventListener('change', e => {
  const n = Math.round(+e.target.value);
  if (!(n >= 0 && n <= 999999) || e.target.value === '') { toast('初穂料は 0〜999999 円で入れてください'); renderPrefsUI(); return; }
  savePref('fee', String(n)); toast('初穂料の初期値を ' + n + ' 円にしました');
});
$('stBook').addEventListener('change', e => { if (e.target.value) { savePref('book', e.target.value); toast('記録するときは「' + ((bookById(e.target.value) || {}).n || '') + '」から選びます'); } });

/* ---- 控え（バックアップ） ---- */
const hhmm = t => { const d = new Date(t); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
function renderBks(list) {
  $('bkList').innerHTML = list.length ? list.map(b => `<div class="setrow"><div>${sdate(b.d)} の控え${b.pre ? '（戻す前）' : ''}<small>参拝 ${b.nv}件・御朱印 ${b.ng}体・${hhmm(b.at)}に作成</small></div><button type="button" class="dirb" data-bkr="${esc(b.id)}" data-bkd="${esc(sdate(b.d))}">この時点に戻す</button></div>`).join('')
    : '<p style="font-size:14px;color:var(--mute);margin:0">まだ控えはありません（記録があれば、次にアプリを開いたときに作ります）。</p>';
}
async function loadBks() {
  try { renderBks((await call('backups')).list); } catch (e) { if (e.message !== 'AUTH') $('bkList').innerHTML = `<p class="note" style="margin:0">${esc(msgOf(e))}</p>`; }
}
$('bkList').addEventListener('click', e => {
  const b = e.target.closest('[data-bkr]'); if (!b) return;
  ask(b.dataset.bkd + ' の控えに戻します。それより後の記録は消えます（今の記録も控えに入れておくので、あとで取り消せます）。', '戻す', async () => {
    b.disabled = true; b.textContent = '戻しています…';
    try {
      const r = await call('restoreBackup', b.dataset.bkr);
      D = r.data; cache(); renderAll(); renderBks(r.list); renderTrash(); renderPrefsUI();
      toast(b.dataset.bkd + ' の控えに戻しました' + (r.photos ? '。写真 ' + Math.ceil(r.photos / 2) + '枚をドライブのゴミ箱から戻しました' : ''));
    } catch (x) { if (x.message !== 'AUTH') toast(msgOf(x)); b.disabled = false; b.textContent = 'この時点に戻す'; }
  });
});
$('bkNow').onclick = async () => {
  const b = $('bkNow'); b.disabled = true;
  try { renderBks((await call('backupNow')).list); toast('控えを作りました'); } catch (e) { if (e.message !== 'AUTH') toast(msgOf(e)); } finally { b.disabled = false; }
};

/* ---- 書き出し：CSV と ZIP ---- */
const fileSafe = s => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0, 40) || '無題';
const byDate = (a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.created || 0) - (b.created || 0));
function csvText(vs) {
  const rows = [['参拝日', '時刻', '寺社', '読み', '種類', '都道府県', '住所', '天気', '参拝のメモ', '御朱印帳', 'ページ', '初穂料', 'お気に入り', '御朱印のメモ']];
  vs.slice().sort(byDate).forEach(v => {
    const s = shById(v.s) || {};
    ((v.g || []).length ? v.g : [null]).forEach(g => rows.push([v.d, v.t || '', s.n || '', s.yo || '', kindLb(s.k), s.p || '', s.a || '', v.w || '', v.m || '',
      g ? (bookById(g.b) || {}).n || '' : '', g ? pLb(g) : '', g ? g.fee : '', g && g.fav ? '★' : '', g ? g.m || '' : '']));
  });
  return '﻿' + rows.map(r => r.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
}
// ファイルを渡す：iPhone・iPad は共有シート（「"ファイル"に保存」など）、ほかはダウンロード
async function saveFile(blob, name) {
  const f = new File([blob], name, { type: blob.type });
  if (isIOS && navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const stamp = () => today().replace(/-/g, '');
$('csvBtn').onclick = () => {
  const vs = D ? D.visits : [];
  if (!vs.length) { toast('まだ記録がありません'); return; }
  saveFile(new Blob([csvText(vs)], { type: 'text/csv' }), 'Peregrina-記録-' + stamp() + '.csv');
};
// ZIP（圧縮しない形。JPEG はもう縮んでいるので）
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC_T[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function makeZip(files) {
  const enc = new TextEncoder(), parts = [], cen = [], dt = new Date();
  const tm = (dt.getHours() << 11) | (dt.getMinutes() << 5) | (dt.getSeconds() >> 1), dd = ((dt.getFullYear() - 1980) << 9) | ((dt.getMonth() + 1) << 5) | dt.getDate();
  let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), crc = crc32(f.data), n = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(10, tm, true); h.setUint16(12, dd, true);
    h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, nm.length, true);
    parts.push(h.buffer, nm, f.data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, tm, true); c.setUint16(14, dd, true);
    c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    cen.push(c.buffer, nm);
    off += 30 + nm.length + n;
  }
  const cs = cen.reduce((a, b) => a + b.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, e.buffer], { type: 'application/zip' });
}
// その参拝たちの写真（標準の画質）に、ZIP の中での名前を付ける
function zipPhotos(vs) {
  const out = [], used = {};
  const add = (x, base) => { if (!x || !x.f) return; let nm = base, k = 2; while (used[nm]) nm = base + '-' + k++; used[nm] = 1; out.push({ id: x.f, name: nm + '.jpg' }); };
  vs.slice().sort(byDate).forEach(v => {
    const b = '写真/' + String(v.d).slice(0, 4) + '/' + v.d + '_' + fileSafe((shById(v.s) || {}).n);
    (v.g || []).forEach((g, i) => { add(g.img, b + '_御朱印' + (i + 1)); (g.ex || []).forEach((x, j) => add(x, b + '_御朱印' + (i + 1) + '_追加' + (j + 1))); });
    (v.ph || []).forEach((x, i) => add(x, b + '_境内' + (i + 1)));
  });
  return out;
}
const ZIP_ALL_MAX = 150;   // 写真がこれより多いときは年ごとだけ
let zipBlob = null;
$('zipBtn').onclick = () => {
  const vs = D ? D.visits : [];
  if (!vs.length) { toast('まだ記録がありません'); return; }
  if ($('zipBox').innerHTML && !zipBusy) { $('zipBox').innerHTML = ''; zipBlob = null; return; }
  const ys = [...new Set(vs.map(v => String(v.d).slice(0, 4)))].sort().reverse(), all = zipPhotos(vs).length;
  $('zipBox').innerHTML = `<div class="miss" style="border-style:solid;margin-top:8px"><div style="font-size:14px;margin-bottom:8px">どの記録を ZIP にしますか？</div><div class="chips">`
    + (all <= ZIP_ALL_MAX ? `<button type="button" class="chip" data-zy="all">全部（写真 ${all}枚）</button>` : '')
    + ys.map(y => `<button type="button" class="chip" data-zy="${y}">${y}年（写真 ${zipPhotos(vs.filter(v => String(v.d).startsWith(y))).length}枚）</button>`).join('')
    + `</div>${all > ZIP_ALL_MAX ? '<p class="note" style="margin:6px 0 0">写真が多いので、年ごとに分けて作ります。</p>' : ''}<div id="zipMsg" class="note" style="margin:6px 0 0"></div></div>`;
};
let zipBusy = false;
$('zipBox').addEventListener('click', async e => {
  const sv = e.target.closest('#zipSave'); if (sv && zipBlob) { saveFile(zipBlob.blob, zipBlob.name); return; }
  const c = e.target.closest('[data-zy]'); if (!c || zipBusy) return;
  const y = c.dataset.zy, vs = (D ? D.visits : []).filter(v => y === 'all' || String(v.d).startsWith(y)), list = zipPhotos(vs);
  zipBusy = true; zipBlob = null; $('zipBox').querySelectorAll('[data-zy]').forEach(b => b.disabled = true);
  const msg = t => { const m = $('zipMsg'); if (m) m.innerHTML = t; };
  try {
    const files = [], b64 = s => { const t = atob(String(s).replace(/^data:[^,]*,/, '')), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };
    const enc = new TextEncoder();
    files.push({ name: '記録.csv', data: enc.encode(csvText(vs)) });
    files.push({ name: 'data.json', data: enc.encode(JSON.stringify(D)) });
    const got = {};
    for (const x of list) { const v = await PC.get(x.id); if (v) got[x.id] = v; }
    const need = list.map(x => x.id).filter(id => !got[id]);
    for (let i = 0; i < need.length; i += 6) {
      msg('写真を読み込んでいます… ' + Math.min(list.length, list.length - need.length + i + 6) + ' / ' + list.length);
      Object.assign(got, await call('photos', need.slice(i, i + 6)));
    }
    let miss = 0;
    list.forEach(x => { if (got[x.id]) files.push({ name: x.name, data: b64(got[x.id]) }); else miss++; });
    msg('ZIP を作っています…');
    await new Promise(r => setTimeout(r, 30));
    const blob = makeZip(files), name = 'Peregrina-' + (y === 'all' ? '全部' : y + '年') + '-' + stamp() + '.zip';
    zipBlob = { blob, name };
    msg(`できました（${(blob.size / 1048576).toFixed(1)}MB${miss ? '。読めなかった写真 ' + miss + '枚' : ''}）<br><button type="button" class="btn pri" id="zipSave" style="width:100%;margin-top:8px"><span class="ti ti-download"></span> ${esc(name)} を保存</button>`);
  } catch (x) { if (x.message !== 'AUTH') msg(esc(msgOf(x))); }
  finally { zipBusy = false; $('zipBox').querySelectorAll('[data-zy]').forEach(b => b.disabled = false); }
});

/* ---- 圏外のとき：1件ずつの記録を端末にためて、つながったら送る ---- */
// IndexedDB pg-queue。写真は送る形（標準の画質と小さい写真の data URL）にしてためる。送った写真は up に番号を入れ、やり直しで二重に送らない
const QDB = (() => {
  let p = null;
  const db = () => p || (p = new Promise((ok, ng) => { const r = indexedDB.open('pg-queue', 1); r.onupgradeneeded = () => r.result.createObjectStore('q', { keyPath: 'qid' }); r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); }));
  const run = (mode, f) => db().then(d => new Promise((ok, ng) => { const t = d.transaction('q', mode), r = f(t.objectStore('q')); t.oncomplete = () => ok(r && r.result); t.onerror = () => ng(t.error); }));
  return { all: () => run('readonly', s => s.getAll()).then(x => x || []), put: e => run('readwrite', s => s.put(e)), del: id => run('readwrite', s => s.delete(id)) };
})();
const qReady = QDB.all().then(l => { QUEUE = l.sort((a, b) => a.at - b.at); renderHome(); renderPend(); }).catch(() => { });
const qName = e => e.sh ? e.sh.n : (shById(e.s) || {}).n || '寺社';
async function enqueue(shrine, v) {
  const P = it => { if (it.up) return { up: it.up }; const m = makePhoto(it); return { full: m.full, thumb: m.thumb }; };
  const e = { qid: 'q' + Date.now() + Math.random().toString(36).slice(2, 6), at: Date.now(), sh: shrine, s: shrine ? '' : AF.pick.id, d: v.d, t: v.t, m: v.m,
    ph: AF.ph.map(P), g: AF.rows.map(x => ({ b: x.b, p: Math.round(+x.p), two: !!x.two, fee: Math.round(+x.fee) || 0, m: x.m || '', fav: !!x.fav, img: x.img ? P(x.img) : null, ex: x.ex.map(P) })), err: '' };
  await QDB.put(e); QUEUE.push(e);
}
function renderPend() { const n = QUEUE.length; $('pendNote').textContent = n ? '（まだ保存していない記録：' + n + '件）' : ''; }
function pendHtml() {
  if (!QUEUE.length) return '';
  const th = P => P ? (P.thumb ? `<img src="${P.thumb}" alt="">` : P.up ? `<img data-pid="${esc(P.up.t)}" alt="">` : '') : '';
  return `<h2>まだ保存していない記録（圏外で記録したもの） <small>${QUEUE.length}件</small></h2>` + QUEUE.map(e => `<div class="row qrow"><div class="fth"><div class="paper${(e.g[0] && e.g[0].img) ? '' : ' nog'}">${th(e.g[0] && e.g[0].img) || '<span class="ti ti-building-community"></span>'}</div></div><div class="tx"><div class="t1">${esc(qName(e))} <span class="tag">未保存</span></div><div class="t2">${dmain(e.d)}・${e.g.length ? '御朱印 ' + e.g.length + '体' : '参拝だけ'}</div>${e.err ? `<div class="t2" style="color:var(--acc)">${esc(e.err)}</div><div style="margin-top:4px;display:flex;gap:8px"><button type="button" class="dirb" data-qre="${esc(e.qid)}">もう一度保存する</button><button type="button" class="dirb" data-qx="${esc(e.qid)}">捨てる</button></div>` : ''}</div></div>`).join('')
    + `<p class="note" style="margin:4px 0 0">${navigator.onLine === false ? '電波が戻ったら自動で保存します。' : '<button type="button" class="lnk" id="qGo" style="padding:0;min-height:32px">今すぐ保存する</button>'}</p>`;
}
// 送れなかった記録のページが埋まっていたら、空いているページに動かす
function fixQPages(e) {
  const taken = {};
  e.g.forEach(g => {
    const bo = bookById(g.b); if (!bo) return;
    const s = taken[g.b] || (taken[g.b] = usedPagesOf(g.b, e));
    const fits = p => gps({ p, two: g.two }).every(q => q <= bo.pages && !s.has(q));
    if (!fits(g.p)) { for (let p = 1; p <= bo.pages; p++) if (fits(p)) { g.p = p; break; } }
    gps(g).forEach(q => s.add(q));
  });
}
const usedPagesOf = (bid, skip) => { const s = new Set(); (D ? D.visits : []).forEach(v => (v.g || []).forEach(g => { if (g.b === bid) gps(g).forEach(p => s.add(p)); })); QUEUE.forEach(q => { if (q !== skip) q.g.forEach(g => { if (g.b === bid) gps(g).forEach(p => s.add(p)); }); }); return s; };
document.addEventListener('click', async e => {
  if (e.target.closest('#qGo')) { flushQueue(true); return; }
  const r = e.target.closest('[data-qre]');
  if (r) { const q = QUEUE.find(x => x.qid === r.dataset.qre); if (q) { try { D = await call('getData'); cache(); } catch (x) { if (x.message !== 'AUTH') toast(msgOf(x)); return; } fixQPages(q); q.err = ''; await QDB.put(q); flushQueue(true); } return; }
  const x = e.target.closest('[data-qx]');
  if (x) ask('このまだ保存していない記録を捨てます。写真も消え、元に戻せません。', '捨てる', async () => { await QDB.del(x.dataset.qx); QUEUE = QUEUE.filter(q => q.qid !== x.dataset.qx); renderHome(); renderPend(); });
});
let flushing = false;
async function flushQueue(byHand) {
  await qReady;
  if (flushing || !TOK || !QUEUE.length) return;
  flushing = true;
  let sent = 0, gs = 0, off = false;
  try {
    for (const e of QUEUE.slice()) {
      try {
        if (!e.s) {
          const ex = !e.sh.manual && savedOf(e.sh);
          if (ex) e.s = ex.id; else { const r = await call('saveShrine', e.sh); D = r.data; e.s = r.shrine.id; }
          await QDB.put(e);
        }
        const up = async P => {
          if (!P) return null;
          if (!P.up) { const r = await call('putPhoto', P.full, P.thumb); MEM[r.t] = P.thumb; PC.put(r.t, P.thumb); P.up = r; delete P.full; await QDB.put(e); }
          return P.up;
        };
        const ph = []; for (const p of e.ph) ph.push(await up(p));
        const g = [];
        for (const x of e.g) { const img = await up(x.img), ex = []; for (const y of x.ex) ex.push(await up(y)); g.push({ id: '', b: x.b, p: x.p, two: !!x.two, fee: x.fee, m: x.m, fav: x.fav, img, ex }); }
        const r = await call('saveVisit', { id: '', s: e.s, d: e.d, t: e.t, m: e.m, ph, g });
        D = r.data; cache();
        await QDB.del(e.qid); QUEUE = QUEUE.filter(q => q !== e); sent++; gs += e.g.length;
      } catch (x) {
        if (x.message === 'OFFLINE') { off = true; break; }
        if (x.message === 'AUTH') break;
        e.err = msgOf(x); await QDB.put(e);
      }
    }
  } finally { flushing = false; renderAll(); renderPend(); }
  if (sent) toast('圏外で記録した ' + sent + '件を保存しました' + (gs ? '（御朱印 ' + gs + '体）' : '') + (QUEUE.length ? '。保存できなかった記録がホームにあります' : ''));
  else if (byHand && off) toast(msgOf(new Error('OFFLINE')));
}
window.addEventListener('online', () => { flushQueue(); if (BK.retry && !BK.saving) bulkSave(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible' || navigator.onLine === false) return; if (QUEUE.length) flushQueue(); if (BK.retry && !BK.saving) bulkSave(); });

/* ---- 起動 ---- */
async function boot() {
  const c = LS.get('pg.data');
  if (c && !D) { try { D = JSON.parse(c); renderAll(); } catch (e) { } }
  try {
    const r = await call('boot');
    D = r.data; ME = r.me; cache();
    if (D.prefs && D.prefs.skin && D.prefs.skin !== skin) applySkin(D.prefs.skin);
    if (D.prefs && D.prefs.rtl) { bk.rtl = D.prefs.rtl === '1'; LS.set('pg.rtl', D.prefs.rtl); }
    if (D.prefs && D.prefs.spread) { bk.spread = D.prefs.spread === '1'; LS.set('pg.spread', D.prefs.spread); }
    renderAll();
    flushQueue();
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
/* ---- 参拝日の暦（koyomi.js で計算。この端末で出さない設定は localStorage pg.koyo = '0'） ---- */
const KY = d => window.KOYOMI && LS.get('pg.koyo') !== '0' ? KOYOMI.koyomi(d) : null;
function koyoTags(d) {
  const k = d && KY(d); if (!k) return '';
  const t = [].concat(k.hol ? [[k.hol, 'h']] : [], k.ev.map(e => [e, 'h']), [[k.rk, k.rk === '大安' ? 'g' : '']], k.luck.map(e => [e, 'g']), [[k.ks, '']]);
  return '<span class="kyo">' + t.map(x => '<span class="ky' + (x[1] ? ' ' + x[1] : '') + '">' + esc(x[0]) + '</span>').join('') + '</span>';
}
// 統計の「暦で見る」：その期間の参拝を六曜・吉日・行事で数える
function kyoStat(vs) {
  if (!window.KOYOMI || LS.get('pg.koyo') === '0' || !vs.length) { $('stKyo').innerHTML = ''; return; }
  const c = { 大安: 0, 一粒万倍日: 0, 天赦日: 0, 初詣: 0, 祝日: 0 };
  vs.forEach(v => { const k = KY(v.d); if (!k) return; if (k.rk === '大安') c.大安++; k.luck.forEach(l => c[l]++); if (k.ev.includes('初詣')) c.初詣++; if (k.hol) c.祝日++; });
  // 初詣：今年（なければ去年）までさかのぼって、続けて行った年数
  const ys = new Set((D ? D.visits : []).filter(v => { const k = KY(v.d); return k && k.ev.includes('初詣'); }).map(v => +v.d.slice(0, 4)));
  let y = new Date().getFullYear(); if (!ys.has(y)) y--; let run = 0; while (ys.has(y)) { run++; y--; }
  const R = [['大安の参拝', c.大安 + '回'], ['一粒万倍日の参拝', c.一粒万倍日 + '回'], ['天赦日の参拝', c.天赦日 + '回'], ['祝日の参拝', c.祝日 + '回'], ['初詣', c.初詣 + '回' + (run > 1 ? '（' + run + '年続けて）' : '')]];
  $('stKyo').innerHTML = '<h2>暦で見る</h2>' + R.map(r => '<div class="kyr"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>').join('');
}

/* ---- 1日のめぐり ---- */
// 同じ日の参拝を、時刻の順（時刻がなければ記録した順）に
const dayVs = d => (D ? D.visits : []).map((v, i) => [v, i]).filter(x => x[0].d === d)
  .sort((a, b) => { const ta = a[0].t || '99:99', tb = b[0].t || '99:99'; return ta < tb ? -1 : ta > tb ? 1 : a[1] - b[1]; }).map(x => x[0]);
const dayKm = vs => { let m = 0, p = null; vs.forEach(v => { const s = shById(v.s); if (s && s.lat != null) { if (p) m += meters(p, s); p = s; } }); return m / 1000; };
const kmLb = k => k < 0.05 ? '0km' : k < 10 ? k.toFixed(1) + 'km' : Math.round(k) + 'km';
const wdayOf = d => { const [y, m, dd] = d.split('-').map(Number); return '日月火水木金土'[new Date(y, m - 1, dd).getDay()]; };
// 上の画面へ出す（同じ重なりの中で、あとに置いたものが上になる）
// 重ねる画面は、あとから開いたものを上に（DOM の順ではなく開いた順。閉じたら外す）
// 下で開いたままの画面をもう一度開くときは、on を外して付け直すと上に来る
const OVO = [];
// もう開いている画面を一番上へ（御朱印の詳細 → 寺社のページ → 別の御朱印、のように行き来するとき）
function raise(id) { const e = $(id), i = OVO.indexOf(e); if (i < 0 || i === OVO.length - 1) return; OVO.splice(i, 1); OVO.push(e); OVO.forEach((o, k) => o.style.zIndex = 21 + k); }
const ovObs = new MutationObserver(ms => { ms.forEach(m => { const e = m.target, was = /(^| )on( |$)/.test(m.oldValue || ''), now = e.classList.contains('on'); if (now === was) return; const i = OVO.indexOf(e); if (i >= 0) OVO.splice(i, 1); if (now) OVO.push(e); else e.style.zIndex = ''; }); OVO.forEach((e, i) => e.style.zIndex = 21 + i); });
document.querySelectorAll('.ov:not(.wel)').forEach(o => ovObs.observe(o, { attributes: true, attributeFilter: ['class'], attributeOldValue: true }));

// 位置の点を、縦横の比を保って W×H に収める
function projPts(pts, W, H, pad) {
  const la = pts.map(x => x.lat), lo = pts.map(x => x.lon), k = Math.cos((Math.min(...la) + Math.max(...la)) / 2 * Math.PI / 180);
  const x0 = Math.min(...lo) * k, x1 = Math.max(...lo) * k, y0 = Math.min(...la), y1 = Math.max(...la);
  const s = Math.min((W - pad * 2) / Math.max(1e-6, x1 - x0), (H - pad * 2) / Math.max(1e-6, y1 - y0));
  const ox = (W - (x1 - x0) * s) / 2, oy = (H - (y1 - y0) * s) / 2;
  return x => [ox + (x.lon * k - x0) * s, H - (oy + (x.lat - y0) * s)];
}
// 番号つきのピンの地図（Leaflet が読めないときは位置関係の図）
let NUMM = {};
async function numMap(el, pts, line) {
  if (NUMM[el.id]) { NUMM[el.id].remove(); delete NUMM[el.id]; }
  if (!pts.length) { el.hidden = true; return; }
  el.hidden = false;
  const acc = getComputedStyle(document.body).getPropertyValue('--acc').trim() || '#c9a452';
  try { await leaflet(); } catch (e) {
    const W = 320, H = 200, P = projPts(pts, W, H, 22), q = pts.map(P);
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="めぐった順の位置">' + (line && q.length > 1 ? '<polyline points="' + q.map(v => v.map(n => n.toFixed(1)).join(',')).join(' ') + '" fill="none" stroke="' + acc + '" stroke-width="2" stroke-dasharray="5 4"/>' : '')
      + pts.map((p, i) => p.me ? '<circle cx="' + q[i][0] + '" cy="' + q[i][1] + '" r="6" fill="#3b82f6" stroke="#fff" stroke-width="2"/>' : '<g><circle cx="' + q[i][0] + '" cy="' + q[i][1] + '" r="10" fill="#c0463a"/><text x="' + q[i][0] + '" y="' + (q[i][1] + 4) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">' + p.no + '</text></g>').join('') + '</svg>';
    return;
  }
  if (!el.isConnected) return;
  el.innerHTML = '';
  const m = L.map(el, { zoomControl: false, scrollWheelZoom: false });
  NUMM[el.id] = m;
  osmTiles().addTo(m);
  const ll = pts.map(p => [p.lat, p.lon]);
  if (line && ll.length > 1) { L.polyline(ll, { color: '#fff', weight: 7, opacity: .85, interactive: false }).addTo(m); L.polyline(ll, { color: '#c0463a', weight: 3.5, dashArray: '8 6', interactive: false }).addTo(m); }
  pts.forEach(p => L.marker([p.lat, p.lon], { interactive: false, icon: L.divIcon({ className: 'npin' + (p.me ? ' me' : ''), html: '<span>' + (p.me ? '' : p.no) + '</span>', iconSize: p.me ? [18, 18] : [24, 24] }) }).addTo(m));
  if (ll.length === 1) m.setView(ll[0], 15); else m.fitBounds(ll, { padding: [30, 30], maxZoom: 16 });
}
function dayBtn(v) {
  const vs = dayVs(v.d); if (vs.length < 2) return '';
  const gN = vs.reduce((a, x) => a + (x.g || []).length, 0);
  return '<button type="button" class="dayb" id="gDay"><span class="ti ti-route"></span><span><b>この日のめぐり</b><small>' + vs.length + '社・御朱印 ' + gN + '体</small></span><span class="ti ti-chevron-right"></span></button>';
}
let curDay = null;
function openDay(d, keep) {
  const vs = dayVs(d); if (!vs.length || (keep && vs.length < 2)) { $('ovDay').classList.remove('on'); return; }
  curDay = d; const y0 = $('ovDay').scrollTop;
  const gN = vs.reduce((a, v) => a + (v.g || []).length, 0), km = dayKm(vs), w = (vs.find(v => v.w) || {}).w;
  const [, m, dd] = d.split('-').map(Number);
  const pts = []; vs.forEach((v, i) => { const s = shById(v.s); if (s && s.lat != null) pts.push({ lat: s.lat, lon: s.lon, no: i + 1 }); });
  $('dayBody').innerHTML = '<div class="ovh" style="justify-content:space-between;margin-right:-10px"><button class="ib" id="dayBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><button type="button" class="dirb" id="dayImg" style="font-size:13px;min-height:36px;padding:4px 14px"><span class="ti ti-share"></span> 画像にして送る</button></div>'
    + '<div style="font-family:var(--tf);font-size:24px;line-height:1.25">' + m + '月' + dd + '日のめぐり</div>'
    + '<div style="font-size:13px;color:var(--mute);margin-top:2px">' + wdate(d) + '（' + wdayOf(d) + '）' + (w ? '・' + esc(w) : '') + '</div>' + koyoTags(d)
    + '<div class="daymap" id="dayMap"></div>'
    + '<div class="figs">' + [[vs.length, '寺社'], [gN, '御朱印'], [pts.length > 1 ? '約' + kmLb(km) : '―', '移動']].map(f => '<div class="fig3"><b>' + f[0] + '</b><span>' + f[1] + '</span></div>').join('') + '</div>'
    + '<div style="margin-top:6px">' + vs.map((v, i) => { const s = shById(v.s) || { n: '' }, g = (v.g || [])[0]; return '<div class="row" data-dv="' + i + '" role="button" tabindex="0"><span class="dnum">' + (i + 1) + '</span><div class="tx"><div class="t1">' + esc(s.n) + (v.t ? ' <small style="font-size:12px;color:var(--mute)">' + esc(v.t) + '</small>' : '') + '</div><div class="t2">' + ((v.g || []).length ? '御朱印 ' + v.g.length + '体' : '参拝だけ') + (s.p ? '・' + esc(s.p) : '') + '</div></div>' + (g && g.img ? '<div class="dth"><img data-pid="' + esc(g.img.t) + '" alt=""></div>' : '') + '</div>'; }).join('') + '</div>'
    + '<p class="note">移動は、寺社のあいだのまっすぐの距離を足したおよその長さです。時刻のない参拝は、記録した順に並べています。</p>';
  if (!keep) $('ovDay').classList.remove('on'); $('ovDay').classList.add('on'); $('ovDay').scrollTop = keep ? y0 : 0;
  fillPhotos($('dayBody'));
  numMap($('dayMap'), pts, true);
  $('dayBack').onclick = () => $('ovDay').classList.remove('on');
  $('dayImg').onclick = () => dayImage(d).catch(e => toast(msgOf(e)));
  $('dayBody').querySelectorAll('[data-dv]').forEach(r => r.onclick = () => { const v = vs[+r.dataset.dv], g = (v.g || [])[0]; if (g) { openG(g.id); } else { openShrine(v.s); } });
}
const imgOf = src => new Promise(ok => { if (!src) return ok(null); const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
const colorsNow = () => { const cs = getComputedStyle(document.body), cv = k => cs.getPropertyValue(k).trim(); return { bg: cv('--page') || cv('--bg') || '#141a2e', ink: cv('--ink') || '#eee', mute: cv('--mute') || '#999', acc: cv('--acc') || '#d8b25a', surf: cv('--surf') || '#222', paper: cv('--paper') || '#f1ebdc', sumi: cv('--sumi') || '#222' }; };
const TFONT = '"Shippori Mincho","Yu Mincho","Hiragino Mincho ProN",serif', SFONT = '-apple-system,"Hiragino Sans","Yu Gothic UI","Noto Sans JP",sans-serif';
const fitText = (x, t, w) => { t = String(t); if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…'; };
// めぐりの画像（1080×1350）
async function dayImage(d) {
  const b = $('dayImg'); b.disabled = true;
  try {
    const vs = dayVs(d), C = colorsNow(), [, m, dd] = d.split('-').map(Number);
    try { await document.fonts.load('48px "Shippori Mincho"'); } catch (e) { }
    await fillPhotos($('dayBody'));
    const Wd = 1080, H = 1350, c = document.createElement('canvas'); c.width = Wd; c.height = H;
    const x = c.getContext('2d'), rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, r) : x.rect(X, Y, w, h); };
    x.fillStyle = C.bg; x.fillRect(0, 0, Wd, H); x.textBaseline = 'top';
    x.fillStyle = C.acc; x.font = '500 64px ' + TFONT; x.fillText(m + '月' + dd + '日のめぐり', 70, 70);
    const w = (vs.find(v => v.w) || {}).w, k = KY(d);
    x.fillStyle = C.mute; x.font = '28px ' + SFONT; x.fillText(fitText(x, wdate(d) + '（' + wdayOf(d) + '）' + (w ? '・' + w : '') + (k && (k.hol || k.ev[0]) ? '・' + (k.hol || k.ev[0]) : ''), Wd - 140), 72, 152);
    // 位置の図
    const pts = []; vs.forEach((v, i) => { const s = shById(v.s); if (s && s.lat != null) pts.push({ lat: s.lat, lon: s.lon, no: i + 1 }); });
    let y = 215;
    if (pts.length > 1) {
      x.fillStyle = C.surf; rr(70, y, Wd - 140, 380, 22); x.fill();
      const P = projPts(pts, Wd - 140, 380, 50), q = pts.map(p => { const v = P(p); return [v[0] + 70, v[1] + y]; });
      x.strokeStyle = C.acc; x.lineWidth = 5; x.setLineDash([14, 12]); x.beginPath(); q.forEach((v, i) => i ? x.lineTo(v[0], v[1]) : x.moveTo(v[0], v[1])); x.stroke(); x.setLineDash([]);
      q.forEach((v, i) => { x.fillStyle = '#c0463a'; x.beginPath(); x.arc(v[0], v[1], 26, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.font = '700 28px ' + SFONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(pts[i].no), v[0], v[1] + 1); x.textAlign = 'left'; x.textBaseline = 'top'; });
      y += 410;
    }
    // 数字
    const gN = vs.reduce((a, v) => a + (v.g || []).length, 0), F = [[vs.length, '寺社'], [gN, '御朱印'], [pts.length > 1 ? '約' + kmLb(dayKm(vs)) : '―', '移動']], fw = (Wd - 140 - 2 * 20) / 3;
    F.forEach((f, i) => { const X = 70 + i * (fw + 20); x.fillStyle = C.surf; rr(X, y, fw, 120, 18); x.fill(); x.fillStyle = C.acc; x.font = '500 50px ' + SFONT; x.textAlign = 'center'; x.fillText(String(f[0]), X + fw / 2, y + 16); x.fillStyle = C.mute; x.font = '26px ' + SFONT; x.fillText(f[1], X + fw / 2, y + 78); x.textAlign = 'left'; });
    y += 150;
    // 寺社の一覧（入るだけ）
    const ims = await Promise.all(vs.map(v => { const g = (v.g || [])[0]; return imgOf(g && g.img ? MEM[g.img.t] : null); }));
    for (let i = 0; i < vs.length; i++) {
      if (y + 96 > H - 100) { x.fillStyle = C.mute; x.font = '26px ' + SFONT; x.fillText('ほか ' + (vs.length - i) + '社', 130, y + 10); break; }
      const v = vs[i], s = shById(v.s) || { n: '' };
      x.fillStyle = '#c0463a'; x.beginPath(); x.arc(96, y + 40, 24, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.font = '700 26px ' + SFONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(i + 1), 96, y + 41); x.textAlign = 'left'; x.textBaseline = 'top';
      x.fillStyle = C.ink; x.font = '38px ' + TFONT; x.fillText(fitText(x, s.n, Wd - 340), 140, y + 6);
      x.fillStyle = C.mute; x.font = '24px ' + SFONT; x.fillText([v.t, (v.g || []).length ? '御朱印 ' + v.g.length + '体' : '参拝だけ'].filter(Boolean).join('・'), 140, y + 54);
      const im = ims[i]; if (im) { const pw = 62, ph = 84, X = Wd - 70 - pw; x.save(); rr(X, y - 2, pw, ph, 6); x.clip(); const sc = Math.max(pw / im.width, ph / im.height); x.drawImage(im, X + (pw - im.width * sc) / 2, y - 2 + (ph - im.height * sc) / 2, im.width * sc, im.height * sc); x.restore(); }
      y += 100;
    }
    x.fillStyle = C.acc; x.font = '28px ' + TFONT; x.textAlign = 'right'; x.fillText('Peregrina', Wd - 70, H - 70); x.textAlign = 'left';
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9));
    await saveFile(blob, 'peregrina-' + d + '.jpg');
  } finally { b.disabled = false; }
}
// めぐった日（2社以上の日）
const tourDays = () => { const by = {}; (D ? D.visits : []).forEach(v => { (by[v.d] = by[v.d] || []).push(v); }); return Object.keys(by).filter(d => by[d].length > 1).sort().reverse(); };
function dayCard(d) {
  const vs = dayVs(d), gN = vs.reduce((a, v) => a + (v.g || []).length, 0), [, m, dd] = d.split('-').map(Number), k = KY(d);
  const th = []; vs.forEach(v => (v.g || []).forEach(g => { if (g.img && th.length < 8) th.push(g.img.t); }));
  return '<button type="button" class="dcard" data-day="' + esc(d) + '"><span class="dh"><b>' + d.slice(0, 4) + '年' + m + '月' + dd + '日（' + wdayOf(d) + (k && k.hol ? '・祝' : '') + '）</b><small>' + vs.length + '社・' + gN + '体</small></span><span class="dr" style="display:block">' + vs.map(v => esc((shById(v.s) || { n: '' }).n)).join(' → ') + '</span>' + (th.length ? '<span class="dts">' + th.map(t => '<span class="dth"><img data-pid="' + esc(t) + '" alt=""></span>').join('') + '</span>' : '') + '</button>';
}
function daysStat(yk) {
  const L = tourDays().filter(d => yk === 'all' || d.startsWith(yk));
  $('stDays').innerHTML = L.length ? '<h2>めぐった日 <small>' + L.length + '日' + (L.length > 3 ? '・<button type="button" class="lnk" id="daysAll" style="padding:0">すべて</button>' : '') + '</small></h2>' + L.slice(0, 3).map(dayCard).join('') : '';
  fillPhotos($('stDays'));
}
let DYF = '';
function openDays() {
  const all = tourDays(), ys = [...new Set(all.map(d => d.slice(0, 4)))];
  if (DYF && !ys.includes(DYF)) DYF = '';
  const L = all.filter(d => !DYF || d.startsWith(DYF));
  $('daysBody').innerHTML = '<div class="ovh"><button class="ib" id="daysBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><div class="ovt">めぐった日</div></div>'
    + '<p class="note" style="margin-top:0">同じ日に2社以上めぐった日を、新しい順に並べています。</p>'
    + (ys.length > 1 ? '<div class="chips">' + [['', 'すべて']].concat(ys.map(y => [y, y + '年'])).map(c => '<button type="button" class="chip' + (c[0] === DYF ? ' on' : '') + '" data-dyf="' + c[0] + '">' + c[1] + '</button>').join('') + '</div>' : '')
    + (L.length ? L.map(dayCard).join('') : '<p class="note">まだありません。</p>');
  $('ovDays').classList.add('on');
  fillPhotos($('daysBody'));
  $('daysBack').onclick = () => $('ovDays').classList.remove('on');
}
$('daysBody').addEventListener('click', e => { const f = e.target.closest('[data-dyf]'); if (f) { DYF = f.dataset.dyf; openDays(); return; } const c = e.target.closest('[data-day]'); if (c) openDay(c.dataset.day); });
$('stDays').addEventListener('click', e => { if (e.target.closest('#daysAll')) { openDays(); return; } const c = e.target.closest('[data-day]'); if (c) openDay(c.dataset.day); });

/* ---- 御朱印を画像にして送る ---- */
const SHO = { f: LS.get('pg.shf') === 'sq' ? 'sq' : 'v', n: true, d: true, m: false };
let shareCv = null;
async function goshuinCanvas(gid) {
  const o = findG(gid); if (!o) return null;
  const { v, g } = o, s = shById(v.s) || { n: '' }, C = colorsNow();
  try { await document.fonts.load('48px "Shippori Mincho"'); } catch (e) { }
  const im = await imgOf(await fullPhoto(g.img.f).catch(() => null) || MEM[g.img.t]);
  const sq = SHO.f === 'sq', Wd = 1080, H = sq ? 1080 : 1350, c = document.createElement('canvas'); c.width = Wd; c.height = H;
  const x = c.getContext('2d'); x.textBaseline = 'top';
  const memo = SHO.m ? (g.m || v.m || '') : '', dl = SHO.d ? [wdate(v.d), v.w].filter(Boolean).join('・') : '';
  const draw = (X, Y, w, h) => { if (!im) return; const sc = Math.min(w / im.width, h / im.height), iw = im.width * sc, ih = im.height * sc, ix = X + (w - iw) / 2, iy = Y + (h - ih) / 2; x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 24; x.shadowOffsetY = 6; x.fillStyle = '#fff'; x.fillRect(ix, iy, iw, ih); x.restore(); x.drawImage(im, ix, iy, iw, ih); };
  const wrap = (t, w, max) => { const out = []; let l = ''; for (const ch of String(t)) { if (x.measureText(l + ch).width > w) { out.push(l); l = ch; if (out.length === max) break; } else l += ch; } if (out.length < max && l) out.push(l); if (out.length === max && out.join('').length < String(t).length) out[max - 1] = fitText(x, out[max - 1] + '…', w); return out; };
  if (!sq) {
    x.fillStyle = C.bg; x.fillRect(0, 0, Wd, H);
    const tH = (SHO.n ? 90 : 0) + (dl ? 50 : 0) + (memo ? 110 : 0);
    draw(80, 80, Wd - 160, H - 160 - tH - (tH ? 40 : 0) - 40);
    let y = H - 120 - tH;
    if (SHO.n) { x.fillStyle = C.acc; x.font = '500 60px ' + TFONT; x.fillText(fitText(x, s.n, Wd - 160), 80, y); y += 90; }
    if (dl) { x.fillStyle = C.mute; x.font = '30px ' + SFONT; x.fillText(fitText(x, dl, Wd - 160), 82, y); y += 50; }
    if (memo) { x.fillStyle = C.ink; x.font = '30px ' + SFONT; wrap(memo, Wd - 160, 2).forEach((l, i) => x.fillText(l, 82, y + 8 + i * 44)); }
    x.fillStyle = C.acc; x.font = '26px ' + TFONT; x.textAlign = 'right'; x.fillText('Peregrina', Wd - 70, H - 64); x.textAlign = 'left';
  } else {
    x.fillStyle = '#F3EEE2'; x.fillRect(0, 0, Wd, H);
    const wide = im && im.width > im.height * 1.15, ink = '#1E1B18', sub = '#7A6E62';
    if (wide) {
      const tH = (SHO.n ? 80 : 0) + (dl ? 46 : 0) + (memo ? 46 : 0);
      draw(80, 80, Wd - 160, H - 200 - tH);
      let y = H - 90 - tH;
      if (SHO.n) { x.fillStyle = ink; x.font = '500 56px ' + TFONT; x.fillText(fitText(x, s.n, Wd - 160), 80, y); y += 80; }
      if (dl) { x.fillStyle = sub; x.font = '28px ' + SFONT; x.fillText(fitText(x, dl, Wd - 160), 82, y); y += 46; }
      if (memo) { x.fillStyle = ink; x.font = '28px ' + SFONT; x.fillText(fitText(x, memo, Wd - 160), 82, y); }
    } else {
      const cols = (SHO.n ? 1 : 0) + (SHO.d ? 1 : 0), tw = cols * 80 + (cols ? 30 : 0);
      draw(90, 90, Wd - 180 - tw, H - 180 - (memo ? 70 : 0));
      const vt = (t, X, Y, size, font, col, maxH) => { x.fillStyle = col; x.font = size + 'px ' + font; x.textAlign = 'center'; let yy = Y; for (const ch of String(t)) { if (yy + size > Y + maxH) break; const r = /[ー－―〜～]/.test(ch); if (r) { x.save(); x.translate(X, yy + size / 2); x.rotate(Math.PI / 2); x.fillText(ch, 0, -size / 2); x.restore(); } else x.fillText(ch, X, yy); yy += size * 1.08; } x.textAlign = 'left'; };
      let X = Wd - 90 - 40;
      if (SHO.n) { vt(fullNm(s.n) || s.n, X, 100, 64, TFONT, ink, H - 200); X -= 90; }
      if (SHO.d) vt(kdate(v.d), X, 104, 30, TFONT, sub, H - 200);
      if (memo) { x.fillStyle = ink; x.font = '28px ' + SFONT; x.fillText(fitText(x, memo, Wd - 180), 90, H - 120); }
    }
    if (!wide && SHO.d && v.w) { x.fillStyle = sub; x.font = '24px ' + SFONT; x.fillText(v.w, 90, H - 60); }
    x.fillStyle = '#9C8E7A'; x.font = '24px ' + TFONT; x.textAlign = 'right'; x.fillText('Peregrina', Wd - 60, H - 52); x.textAlign = 'left';
  }
  return c;
}
async function openShare(gid) {
  const o = findG(gid); if (!o || !o.g.img) return;
  const hasMemo = !!(o.g.m || o.v.m);
  $('shareBody').innerHTML = '<div class="ovh"><button class="ib" id="svBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><div class="ovt">画像にして送る</div></div>'
    + '<div class="seg" id="shF"><button type="button" data-shf="v">縦長</button><button type="button" data-shf="sq">正方形</button></div>'
    + '<div class="shpv"><span class="note" id="shWait">画像を作っています…</span><img id="shImg" alt="送る画像の見本" hidden></div>'
    + '<div class="shopt"><label><input type="checkbox" data-sho="n"' + (SHO.n ? ' checked' : '') + '> 寺社名</label><label><input type="checkbox" data-sho="d"' + (SHO.d ? ' checked' : '') + '> 参拝日・天気</label>' + (hasMemo ? '<label><input type="checkbox" data-sho="m"' + (SHO.m ? ' checked' : '') + '> メモ</label>' : '') + '</div>'
    + '<button type="button" class="btn pri" id="shGo" style="width:100%;margin-top:10px"><span class="ti ti-share"></span> 保存・送る</button>'
    + '<p class="note">画像はこの端末の中で作ります。写真に保存したり、LINE などで送ったりできます（どこかに投稿はしません）。</p>';
  $('ovShare').classList.add('on'); $('ovShare').scrollTop = 0;
  const seg = () => $('shF').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.shf === SHO.f); b.setAttribute('aria-pressed', b.dataset.shf === SHO.f); });
  let n = 0;
  const redraw = async () => { const my = ++n; $('shGo').disabled = true; const c = await goshuinCanvas(gid); if (my !== n || !c) return; shareCv = c; $('shImg').src = c.toDataURL('image/jpeg', 0.8); $('shImg').hidden = false; $('shWait').hidden = true; $('shGo').disabled = false; };
  seg(); redraw();
  $('svBack').onclick = () => $('ovShare').classList.remove('on');
  $('shF').onclick = e => { const b = e.target.closest('[data-shf]'); if (b && b.dataset.shf !== SHO.f) { SHO.f = b.dataset.shf; LS.set('pg.shf', SHO.f); seg(); redraw(); } };
  $('shareBody').querySelectorAll('[data-sho]').forEach(i => i.onchange = () => { SHO[i.dataset.sho] = i.checked; redraw(); });
  $('shGo').onclick = async () => {
    if (!shareCv) return;
    const blob = await new Promise(ok => shareCv.toBlob(ok, 'image/jpeg', 0.92));
    await saveFile(blob, 'peregrina-' + (fullNm((shById(o.v.s) || {}).n) || 'goshuin') + '-' + o.v.d + '.jpg');
  };
}

/* ---- 行きたい寺社を回る順番（地図アプリに経由地つきで渡す） ---- */
const RT = { src: 'wish', sel: new Set(), items: {}, step: 'pick', order: [], mode: 'walking' };
function routeItems() {
  const out = [];
  if (RT.src === 'wish') SH().filter(s => s.wish && s.lat != null).forEach(s => out.push({ key: 's:' + s.id, n: s.n, sub: placeLb(s), lat: s.lat, lon: s.lon }));
  else rjOn().forEach(r => { const p = rjProg(r); if (p.done === p.total) return; p.rows.forEach((st, i) => { if (st.lat == null || p.doneNos.includes(st.no)) return; out.push({ key: 'r:' + r.id + ':' + i, n: st.sh ? st.sh.n : st.n, sub: r.n + ' ' + noLb(r, st.no), lat: st.lat, lon: st.lon }); }); });
  if (here) out.sort((a, b) => meters(here, a) - meters(here, b));
  out.forEach(x => RT.items[x.key] = x);
  return out;
}
// 近い所から順にたどり、2-opt で交差をほどく（出発点があればそこから。なければ一番短くなる所から）
function routeOrder(P, start) {
  const dist = (a, b) => meters(a, b);
  const len = o => { let s = start ? dist(start, o[0]) : 0; for (let i = 1; i < o.length; i++) s += dist(o[i - 1], o[i]); return s; };
  const nn = (first, rest) => { const o = first ? [first] : [], left = rest.slice(); let cur = first || start; while (left.length) { let bi = 0; left.forEach((p, i) => { if (dist(cur, p) < dist(cur, left[bi])) bi = i; }); cur = left.splice(bi, 1)[0]; o.push(cur); } return o; };
  let best = null;
  if (start) best = nn(null, P); else P.forEach(f => { const o = nn(f, P.filter(p => p !== f)); if (!best || len(o) < len(best)) best = o; });
  let imp = true, guard = 0;
  while (imp && guard++ < 50) { imp = false; for (let i = start ? 0 : 1; i < best.length - 1; i++) for (let j = i + 1; j < best.length; j++) { const o = best.slice(0, i).concat(best.slice(i, j + 1).reverse(), best.slice(j + 1)); if (len(o) + 1 < len(best)) { best = o; imp = true; } } }
  return best;
}
const ll = p => p.lat.toFixed(6) + ',' + p.lon.toFixed(6);
function gmapUrl(pts) {
  const o = pts[0], dst = pts[pts.length - 1], w = pts.slice(1, -1);
  return 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent(ll(o)) + '&destination=' + encodeURIComponent(ll(dst)) + (w.length ? '&waypoints=' + encodeURIComponent(w.map(ll).join('|')) : '') + '&travelmode=' + RT.mode;
}
function openRoute() {
  RT.plan = null;
  RT.step = 'pick'; RT.sel = new Set(); $('ovRoute').classList.add('on'); renderRoute();
}
function renderRoute() {
  const B = $('routeBody'), back = '<div class="ovh"><button class="ib" id="rtBack" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><div class="ovt">' + (RT.step === 'pick' ? '回る寺社を選ぶ' : '回る順番') + '</div></div>';
  const need = here ? 1 : 2;
  if (RT.step === 'pick') {
    const hasRj = rjOn().some(r => { const p = rjProg(r); return p.done < p.total; });
    if (!hasRj) RT.src = 'wish';
    const L = routeItems();
    [...RT.sel].forEach(k => { if (!RT.items[k]) RT.sel.delete(k); });
    B.innerHTML = back + (hasRj ? '<div class="seg" id="rtSrc"><button type="button" data-rs2="wish"' + (RT.src === 'wish' ? ' class="on"' : '') + '>行きたい寺社</button><button type="button" data-rs2="rj"' + (RT.src === 'rj' ? ' class="on"' : '') + '>霊場のまだの所</button></div>' : '')
      + (here ? '<p class="note" style="margin-top:0">現在地から近い順です。現在地から出発します。</p>' : '<p class="note" style="margin-top:0">現在地を使うと、近い順に並び、現在地から出発する順番になります。<button type="button" class="lnk" id="rtHere" style="padding:0">現在地を使う</button></p>')
      + (L.length ? L.map(x => '<label class="rtck"><input type="checkbox" data-rk="' + esc(x.key) + '"' + (RT.sel.has(x.key) ? ' checked' : '') + '><span><b>' + esc(x.n) + '</b><small>' + esc(x.sub || '') + (here ? '・' + kmLb(meters(here, x) / 1000) : '') + '</small></span></label>').join('')
        : '<p class="note">' + (RT.src === 'wish' ? '場所のわかる行きたい寺社がまだありません。地図で寺社を探して、行きたい寺社に追加できます。' : '場所のわかる、まだの札所がありません。') + '</p>')
      + '<div class="rtbar"><button type="button" class="btn pri" id="rtGo" style="width:100%"' + (RT.sel.size < need ? ' disabled' : '') + '>' + (RT.sel.size ? RT.sel.size + 'か所の順番を決める' : (need === 1 ? '1か所以上' : '2か所以上') + '選んでください') + '</button></div>';
    $('rtBack').onclick = () => $('ovRoute').classList.remove('on');
    if ($('rtSrc')) $('rtSrc').onclick = e => { const b = e.target.closest('[data-rs2]'); if (b && b.dataset.rs2 !== RT.src) { RT.src = b.dataset.rs2; RT.sel = new Set(); renderRoute(); } };
    if ($('rtHere')) $('rtHere').onclick = () => { if (!navigator.geolocation) { toast('この端末では現在地がわかりません'); return; } toast('現在地を調べています…'); navigator.geolocation.getCurrentPosition(p => { here = { lat: p.coords.latitude, lon: p.coords.longitude }; renderRoute(); }, () => toast('現在地がわかりませんでした（位置情報の許可を確かめてください）'), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }); };
    B.querySelectorAll('[data-rk]').forEach(i => i.onchange = () => { if (i.checked) RT.sel.add(i.dataset.rk); else RT.sel.delete(i.dataset.rk); const g = $('rtGo'); g.disabled = RT.sel.size < need; g.textContent = RT.sel.size ? RT.sel.size + 'か所の順番を決める' : (need === 1 ? '1か所以上' : '2か所以上') + '選んでください'; });
    $('rtGo').onclick = () => { const P = [...RT.sel].map(k => RT.items[k]).filter(Boolean); if (P.length < need) return; RT.order = routeOrder(P, here); RT.step = 'order'; renderRoute(); };
    return;
  }
  const S = RT.order, P = (here ? [Object.assign({ me: true }, here)] : []).concat(S);
  let tot = 0; for (let i = 1; i < P.length; i++) tot += meters(P[i - 1], P[i]);
  const legs = S.map((p, i) => { const prev = i ? S[i - 1] : here; return prev ? meters(prev, p) / 1000 : null; });
  const chunks = []; if (RT.mode !== 'transit') for (let i = 0; i < P.length - 1; i += 10) chunks.push(P.slice(i, i + 11));
  B.innerHTML = back + '<div class="daymap" id="rtMap"></div>'
    + '<div class="seg" id="rtMode">' + [['walking', '歩き'], ['transit', '電車'], ['driving', '車']].map(m => '<button type="button" data-rm="' + m[0] + '"' + (RT.mode === m[0] ? ' class="on"' : '') + '>' + m[1] + '</button>').join('') + '</div>'
    + (here ? '<div class="rtrow"><span class="dnum" style="background:#3b82f6"></span><div class="tx"><div class="t1">現在地</div></div></div>' : '')
    + S.map((p, i) => '<div class="rtrow"><span class="dnum">' + (i + 1) + '</span><div class="tx"><div class="t1">' + esc(p.n) + '</div><div class="t2">' + (legs[i] != null ? 'ひとつ前から ' + kmLb(legs[i]) : '出発') + (p.sub ? '・' + esc(p.sub) : '') + '</div></div>'
      + (RT.mode === 'transit' && (i || here) ? '<button type="button" class="dirb" data-leg="' + i + '" style="font-size:12px;min-height:32px;padding:2px 10px">経路</button>' : '')
      + '<button type="button" class="ib" data-mv="' + i + ':-1" aria-label="ひとつ前へ"' + (i ? '' : ' disabled') + '><span class="ti ti-arrow-up"></span></button><button type="button" class="ib" data-mv="' + i + ':1" aria-label="ひとつ後へ"' + (i < S.length - 1 ? '' : ' disabled') + '><span class="ti ti-arrow-down"></span></button></div>').join('')
    + '<p class="note">合計 約' + kmLb(tot / 1000) + '（寺社のあいだのまっすぐの距離）。矢印で順番を入れ替えられます。</p>'
    + (RT.mode === 'transit' ? '<p class="note">電車のときは、地図アプリが経由地を使えないので、「経路」で1区間ずつ開きます。</p>'
      : chunks.map((c, i) => '<a class="btn pri" style="display:block;width:100%;margin-top:8px;text-align:center;text-decoration:none" target="_blank" rel="noopener" href="' + esc(gmapUrl(c)) + '"><span class="ti ti-map-2"></span> Google マップで開く' + (chunks.length > 1 ? '（' + (here ? Math.max(1, i * 10) : i * 10 + 1) + '〜' + Math.min(S.length, here ? i * 10 + 10 : i * 10 + 11) + 'か所目）' : '') + '</a>').join('')
        + '<p class="note">Google マップのアプリが入っていないと、経由地は3か所までになることがあります。</p>')
    + (RT.plan ? '<button type="button" class="btn" id="rtNear" style="width:100%;margin-top:8px"><span class="ti ti-route"></span> 近い順に並べ直す</button><button type="button" class="btn" id="rtKeep" style="width:100%;margin-top:8px">この順番を予定に保存</button>' : '<button type="button" class="btn" id="rtRe" style="width:100%;margin-top:8px">選び直す</button>');
  numMap($('rtMap'), P.map(p => p.me ? p : Object.assign({}, p, { no: S.indexOf(p) + 1 })), true);
  $('rtBack').onclick = () => { if (RT.plan) { $('ovRoute').classList.remove('on'); return; } RT.step = 'pick'; renderRoute(); };
  if (RT.plan) {
    $('rtNear').onclick = () => { RT.order = routeOrder(S, here); renderRoute(); };
    $('rtKeep').onclick = async e => {
      const p = planById(RT.plan), b = e.currentTarget; if (!p) return; b.disabled = true;
      // 位置のわからない寺社は最後に残す
      const o = S.map(x => x.key); p.s.forEach(x => { if (!o.includes(x)) o.push(x); });
      try { const r = await call('savePlan', Object.assign({}, p, { s: o })); D = r.data; cache(); $('ovRoute').classList.remove('on'); renderAll(); toast('回る順番を保存しました'); }
      catch (x) { b.disabled = false; if (x.message !== 'AUTH') toast(msgOf(x)); }
    };
  } else $('rtRe').onclick = () => { RT.step = 'pick'; renderRoute(); };
  $('rtMode').onclick = e => { const b = e.target.closest('[data-rm]'); if (b && b.dataset.rm !== RT.mode) { RT.mode = b.dataset.rm; renderRoute(); } };
  B.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { const [i, d] = b.dataset.mv.split(':').map(Number), j = i + d; [S[i], S[j]] = [S[j], S[i]]; renderRoute(); });
  B.querySelectorAll('[data-leg]').forEach(b => b.onclick = () => { const i = +b.dataset.leg; window.open(gmapUrl([i ? S[i - 1] : here, S[i]]), '_blank', 'noopener'); });
}
$('routeBtn').onclick = () => openRoute();

/* ---- 公式 SNS のリンク ---- */
// 入れた文字を Instagram・X の URL に（@名前 でもよい）。空なら ''、違うものは null
function snsUrl(k, v) {
  v = String(v || '').trim(); if (!v) return '';
  const m = k === 'ig' ? /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([\w.]{1,30})\/?(?:[?#].*)?$/i.exec(v) || /^@?([\w.]{1,30})$/.exec(v) : /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/(\w{1,15})\/?(?:[?#].*)?$/i.exec(v) || /^@?(\w{1,15})$/.exec(v);
  return m ? (k === 'ig' ? 'https://www.instagram.com/' + m[1] + '/' : 'https://x.com/' + m[1]) : null;
}
const extA = (u, icon, t) => `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;color:inherit"><span class="ti ti-${icon}"></span> ${t}</a>`;
const linksHtml = s => `<div class="lks">${s.hp ? extA(s.hp, 'world', 'ホームページ') : ''}${s.ig ? extA(s.ig, 'brand-instagram', 'Instagram') : ''}${s.tw ? extA(s.tw, 'brand-x', 'X') : ''}${extA('https://x.com/search?q=' + encodeURIComponent(s.n + ' 御朱印') + '&f=live', 'search', 'X で「御朱印」を検索')}</div>`;
const linkFields = (s, p) => `<label for="${p}Hp">ホームページ（なくても可）</label><input id="${p}Hp" type="url" inputmode="url" value="${esc(s.hp || '')}" placeholder="https://（ホームページの URL）">
  <label for="${p}Ig">Instagram（なくても可）</label><input id="${p}Ig" inputmode="url" autocapitalize="off" value="${esc(s.ig || '')}" placeholder="URL か @名前">
  <label for="${p}Tw">X（なくても可）</label><input id="${p}Tw" inputmode="url" autocapitalize="off" value="${esc(s.tw || '')}" placeholder="URL か @名前">`;
// 入力を読む。間違いがあれば {err, id}
function readLinks(p) {
  const hp = okUrl($(p + 'Hp').value), ig = snsUrl('ig', $(p + 'Ig').value), tw = snsUrl('tw', $(p + 'Tw').value);
  if (hp === null) return { err: 'ホームページの URL を確かめてください（https:// から）', id: p + 'Hp' };
  if (ig === null) return { err: 'Instagram の URL か @名前を確かめてください', id: p + 'Ig' };
  if (tw === null) return { err: 'X の URL か @名前を確かめてください', id: p + 'Tw' };
  return { hp, ig, tw };
}
// 空いている欄だけを、OpenStreetMap と Wikidata から探して入れる
async function findLinks(s, p, btn) {
  btn.disabled = true;
  try {
    const r = await call('shrineDetail', { n: s.n, k: s.k, p: s.p, a: s.a, lat: s.lat, lon: s.lon, osm: s.osm, qid: s.qid });
    let n = 0; [['Hp', 'hp'], ['Ig', 'ig'], ['Tw', 'tw']].forEach(([f, k]) => { const e = $(p + f); if (e && !e.value.trim() && r[k]) { e.value = r[k]; n++; } });
    toast(n ? n + '件見つかりました。確かめてから保存してください' : '新しいリンクは見つかりませんでした');
  } catch (e) { if (e.message !== 'AUTH') toast(msgOf(e)); }
  finally { btn.disabled = false; }
}

/* ---- 参拝の予定（data.json の plans） ---- */
const PLANS = () => (D && D.plans) || [];
const planById = id => PLANS().find(p => p.id === id);
const planSh = p => p.s.map(shById).filter(Boolean);
const planNm = p => p.n || planSh(p).slice(0, 2).map(s => fullNm(s.n)).join('・') + (planSh(p).length > 2 ? ' ほか' : '') || '参拝の予定';
const addDays = (d, n) => { const [y, m, dd] = d.split('-').map(Number), t = new Date(y, m - 1, dd + n); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
const daysTo = d => { const f = x => { const [y, m, dd] = x.split('-').map(Number); return Date.UTC(y, m - 1, dd); }; return Math.round((f(d) - f(today())) / 864e5); };
const mdw = d => { const [, m, dd] = d.split('-').map(Number); return m + '月' + dd + '日（' + wdayOf(d) + '）'; };
const planWhen = p => !p.d ? '日にちは未定' : daysTo(p.d) === 0 ? '今日' : daysTo(p.d) === 1 ? '明日' : daysTo(p.d) > 0 ? 'あと' + daysTo(p.d) + '日' : '終わった予定';
// 記録済みか：日にちが未定の予定は、予定を作ったあとに記録した参拝を数える
const planDone = (p, sid) => D.visits.some(v => v.s === sid && (p.d ? v.d === p.d : (v.created || 0) > (p.created || Date.now())));
// 天気の予報（Open-Meteo。16日先まで。無料・登録なし）
const FCW = [[0, '快晴'], [1, '晴れ'], [2, '晴れ時々くもり'], [3, 'くもり'], [48, '霧'], [57, '霧雨'], [67, '雨'], [77, '雪'], [82, 'にわか雨'], [86, 'にわか雪'], [99, '雷雨']], FC = {};
async function forecast(p) {
  const s = planSh(p).find(x => x.lat != null), n = p.d ? daysTo(p.d) : -1;
  if (!s || n < 0) return '';
  if (n > 15) return '天気の予報は、16日前から出ます';
  const k = p.d + '|' + s.lat.toFixed(2) + ',' + s.lon.toFixed(2);
  if (FC[k] && Date.now() - FC[k].at < 36e5) return FC[k].t;
  try {
    const j = await (await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + s.lat.toFixed(3) + '&longitude=' + s.lon.toFixed(3) + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTokyo&start_date=' + p.d + '&end_date=' + p.d)).json(), q = j.daily;
    if (!q || q.weather_code[0] == null) return '天気の予報はまだありません';
    const w = FCW.find(x => q.weather_code[0] <= x[0]), r = q.precipitation_probability_max && q.precipitation_probability_max[0];
    const t = '予報：' + (w ? w[1] : '') + ' ' + Math.round(q.temperature_2m_max[0]) + '°/' + Math.round(q.temperature_2m_min[0]) + '°' + (r != null ? '・降水 ' + r + '%' : '');
    FC[k] = { at: Date.now(), t }; return t;
  } catch (e) { return '天気の予報を読めませんでした'; }
}
const planSub = p => (p.d ? mdw(p.d) + '・' : '') + planSh(p).length + 'か所';
// ホーム：次の予定と、予定・カレンダーへの入口
function planHome() {
  const L = PLANS().filter(p => p.d && p.d >= today()).sort((a, b) => a.d < b.d ? -1 : 1), p = L[0], k = p && KY(p.d);
  return (p ? `<button type="button" class="dayb plc" data-plan="${esc(p.id)}"><span class="ti ti-flag"></span><span><small class="plw">${daysTo(p.d) === 0 ? '今日の予定' : '次の予定・' + planWhen(p)}</small><b>${esc(planNm(p))}</b><small>${planSub(p)}${k ? '・' + k.rk : ''}</small><small data-fc="${esc(p.id)}"></small></span><span class="ti ti-chevron-right"></span></button>` : '')
    + `<div class="kvs" style="margin-top:12px"><button type="button" class="btn" data-open="cal"><span class="ti ti-calendar"></span> カレンダー</button><button type="button" class="btn" data-open="plans"><span class="ti ti-flag"></span> 参拝の予定${PLANS().length ? '' : 'を作る'}</button></div>`;
}
function fillFc(root) { root.querySelectorAll('[data-fc]').forEach(async e => { const p = planById(e.dataset.fc); if (!p) return; const t = await forecast(p); if (e.isConnected) e.textContent = t; }); }
$('homeBody').addEventListener('click', e => {
  const p = e.target.closest('[data-plan]'); if (p) { openPlan(p.dataset.plan); return; }
  const o = e.target.closest('[data-open]'); if (o) { if (o.dataset.open === 'cal') openCal(); else if (PLANS().length) openPlans(); else openPlanForm(null); }
});
const ovHead = (id, t, right) => `<div class="ovh"><button class="ib" id="${id}" aria-label="戻る"><span class="ti ti-chevron-left"></span></button><div class="ovt" style="flex:1">${t}</div>${right || ''}</div>`;
const showOv = (id, keep, y) => { if (!keep) $(id).classList.remove('on'); $(id).classList.add('on'); $(id).scrollTop = keep ? y : 0; };
function openPlans(keep) {
  const y = $('ovPlans').scrollTop, t = today(), P = PLANS();
  const up = P.filter(p => p.d && p.d >= t).sort((a, b) => a.d < b.d ? -1 : 1), un = P.filter(p => !p.d), old = P.filter(p => p.d && p.d < t).sort((a, b) => a.d < b.d ? 1 : -1);
  const row = p => `<div class="row" data-plan="${esc(p.id)}" role="button" tabindex="0"><div class="tx"><div class="t1">${esc(planNm(p))}</div><div class="t2">${planSub(p)}</div></div><span class="tag" style="background:var(--surf);color:var(--mute)">${planWhen(p)}</span></div>`;
  const sec = (h, L) => L.length ? `<h2>${h} <small>${L.length}件</small></h2>` + L.map(row).join('') : '';
  $('plansBody').innerHTML = ovHead('plsBack', '参拝の予定') + '<button type="button" class="btn pri" id="plsNew" style="width:100%"><span class="ti ti-plus"></span> 予定を作る</button>'
    + (P.length ? sec('これから', up) + sec('日にちは未定', un) + sec('終わった予定', old) : '<p class="note">まだありません。行く日と寺社を決めておくと、天気の予報や回る順番をまとめて見られます。</p>');
  showOv('ovPlans', keep, y);
  $('plsBack').onclick = () => $('ovPlans').classList.remove('on');
  $('plsNew').onclick = () => openPlanForm(null);
  $('plansBody').querySelectorAll('[data-plan]').forEach(r => { r.onclick = () => openPlan(r.dataset.plan); r.onkeydown = e => { if (e.key === 'Enter') openPlan(r.dataset.plan); }; });
}
let curPlan = null;
let planG = '';   // 予定から記録した御朱印（「御朱印帳で見る」に使う）
function openPlan(id, keep, gid) {
  const p = planById(id); if (!p) { $('ovPlan').classList.remove('on'); return; }
  const y = $('ovPlan').scrollTop, S = planSh(p), can = !p.d || p.d <= today(); curPlan = id; if (!keep) planG = gid || '';
  const left = S.filter(s => !planDone(p, s.id)), nx = can && left.length < S.length ? left[0] : null, lastG = planG && findG(planG);
  const pts = S.map((s, i) => ({ s, i })).filter(x => x.s.lat != null).map(x => ({ lat: x.s.lat, lon: x.s.lon, no: x.i + 1 }));
  $('planBody').innerHTML = ovHead('plBack', '参拝の予定', '<button type="button" class="dirb" id="plEdit"><span class="ti ti-pencil"></span> 編集</button>')
    + `<div class="plw" style="font-size:13px">${planWhen(p)}</div><div style="font-family:var(--tf);font-size:24px;line-height:1.25">${esc(planNm(p))}</div>`
    + (p.d ? `<div style="font-size:14px;color:var(--mute);margin-top:4px">${wdate(p.d)}（${wdayOf(p.d)}）</div>${koyoTags(p.d)}<div class="fcl" data-fc="${esc(id)}"></div>` : '<p class="note" style="margin:4px 0 0">「編集」で日にちを決めると、天気の予報と暦が出ます。</p>')
    + (nx || lastG || (can && S.length && !left.length) ? '<div class="miss" style="border-style:solid;border-color:var(--acc);margin-top:12px"><div style="font-size:14px">' + (left.length ? '記録したのは ' + (S.length - left.length) + ' / ' + S.length + 'か所' : '<span class="ti ti-check"></span> 全部記録しました') + '</div>'
      + (nx ? `<button type="button" class="btn pri" data-prec="${esc(nx.id)}" style="width:100%;margin-top:10px"><span class="ti ti-rubber-stamp"></span> 次は ${esc(fullNm(nx.n))}を記録する</button>` : '')
      + (!left.length && p.d && S.length > 1 ? '<button type="button" class="btn" id="plDay" style="width:100%;margin-top:8px"><span class="ti ti-route"></span> この日のめぐりを見る</button>' : '')
      + (lastG ? '<button type="button" class="btn" id="plBk" style="width:100%;margin-top:8px"><span class="ti ti-book-2"></span> 今の御朱印を御朱印帳で見る</button>' : '') + '</div>' : '')
    + '<div class="daymap" id="planMap"></div>'
    + S.map((s, i) => `<div class="rtrow"><span class="dnum">${i + 1}</span><div class="tx" data-psh="${esc(s.id)}" role="button" tabindex="0"><div class="t1">${esc(s.n)}</div><div class="t2">${esc(placeLb(s) || '場所はわかりません')}</div></div>${planDone(p, s.id) ? '<span class="ok-tag">記録済み</span>' : can ? `<button type="button" class="dirb" data-prec="${esc(s.id)}">記録する</button>` : ''}</div>`).join('')
    + (p.m ? `<p style="white-space:pre-wrap;font-size:14px;margin:12px 0 0">${esc(p.m)}</p>` : '')
    + (pts.length ? `<button type="button" class="btn pri" id="plRoute" style="width:100%;margin-top:16px"><span class="ti ti-route"></span> ${pts.length > 1 ? '回る順番・地図アプリで開く' : '地図アプリで経路を開く'}</button>` : '')
    + (p.d && p.d >= today() ? '<button type="button" class="btn" id="plIcs" style="width:100%;margin-top:8px"><span class="ti ti-calendar-plus"></span> 端末のカレンダーに入れる</button><p class="note">カレンダーに入れておくと、前の日の夕方6時に通知が出ます。</p>' : '')
    + '<button type="button" class="btn dng" id="plDel" style="width:100%;margin-top:14px"><span class="ti ti-trash"></span> この予定を消す</button>';
  showOv('ovPlan', keep, y);
  numMap($('planMap'), pts, true); fillFc($('planBody'));
  $('plBack').onclick = () => { $('ovPlan').classList.remove('on'); curPlan = null; };
  $('plEdit').onclick = () => openPlanForm(id);
  $('planBody').querySelectorAll('[data-psh]').forEach(b => b.onclick = () => openShrine(b.dataset.psh));
  $('planBody').querySelectorAll('[data-prec]').forEach(b => b.onclick = () => recordAt(b.dataset.prec, p.d, id));
  if ($('plDay')) $('plDay').onclick = () => openDay(p.d);
  if ($('plBk')) $('plBk').onclick = () => { go('book'); openBook(lastG.g.b, lastG.g.p - 1); };
  if ($('plRoute')) $('plRoute').onclick = () => {
    if (pts.length === 1) { window.open(routeUrls(S.find(s => s.lat != null)).g, '_blank', 'noopener'); return; }
    RT.plan = id; RT.step = 'order'; RT.order = S.filter(s => s.lat != null).map(s => ({ key: s.id, n: s.n, sub: placeLb(s), lat: s.lat, lon: s.lon }));
    $('ovRoute').classList.remove('on'); $('ovRoute').classList.add('on'); renderRoute(); $('ovRoute').scrollTop = 0;
  };
  if ($('plIcs')) $('plIcs').onclick = () => saveFile(new Blob([planIcs(p)], { type: 'text/calendar' }), 'peregrina-' + p.d + '.ics');
  $('plDel').onclick = () => ask('「' + planNm(p) + '」の予定を消します。元には戻せません（寺社や参拝の記録は消えません）。', '予定を消す', async () => {
    try { const r = await call('delPlan', id); D = r.data; cache(); $('ovPlan').classList.remove('on'); curPlan = null; renderAll(); toast('予定を消しました'); }
    catch (e) { if (e.message !== 'AUTH') toast(msgOf(e)); }
  });
}
// カレンダー用のファイル（.ics）：終日の予定。前の日の18時に知らせる
function planIcs(p) {
  const e = t => String(t).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n'), S = planSh(p);
  // 1行 75 バイトまで（漢字は3バイト）なので、折り返す
  const fold = l => { let o = '', n = 0; for (const ch of l) { const b = new TextEncoder().encode(ch).length; if (n + b > 73) { o += '\r\n '; n = 1; } o += ch; n += b; } return o; };
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Peregrina//JP', 'BEGIN:VEVENT', 'UID:' + p.id + '@peregrina', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''),
    'DTSTART;VALUE=DATE:' + p.d.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + addDays(p.d, 1).replace(/-/g, ''), 'SUMMARY:' + e(planNm(p)), 'DESCRIPTION:' + e(S.map((s, i) => (i + 1) + '. ' + s.n).join('\n') + (p.m ? '\n' + p.m : ''))];
  if (S[0] && placeLb(S[0])) L.push('LOCATION:' + e(S[0].n + '（' + placeLb(S[0]) + '）'));
  L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT6H', 'DESCRIPTION:' + e('明日は ' + planNm(p)), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}
let PF = null;
function openPlanForm(id, init) {
  const p = id ? planById(id) : null;
  PF = { id, s: p ? planSh(p).map(s => s.id) : (init && init.s) || [], res: null, busy: false };
  $('pformBody').innerHTML = ovHead('pfBack', p ? '予定を編集' : '予定を作る') + `<form class="fm" id="pfForm" autocomplete="off" novalidate>
  <label for="pfD">行く日（未定なら空のまま）</label><input type="date" id="pfD" value="${esc(p ? p.d : (init && init.d) || '')}"><div id="pfK"></div>
  <label>行く寺社</label><div id="pfS"></div>
  <div class="srch" style="margin-top:8px"><input id="pfQ" type="search" placeholder="ほかの寺社を名前・読みで検索" enterkeyhint="search" aria-label="寺社を検索"><button type="button" class="btn" id="pfGo" aria-label="検索"><span class="ti ti-search"></span></button></div><div id="pfR"></div>
  <label for="pfN">予定の名前（なくても可）</label><input id="pfN" maxlength="40" value="${esc(p ? p.n : '')}" placeholder="鎌倉めぐり">
  <label for="pfM">メモ（なくても可）</label><textarea id="pfM" maxlength="500" placeholder="9時に北鎌倉駅。御朱印の受付は16時まで">${esc(p ? p.m : '')}</textarea>
  <div class="err" id="pfE" role="alert"></div><button class="btn pri" id="pfSave" style="width:100%;margin-top:8px">保存する</button></form>`;
  showOv('ovPform'); drawPf();
  const ky = () => { $('pfK').innerHTML = $('pfD').value ? koyoTags($('pfD').value) : ''; }; ky(); $('pfD').oninput = $('pfD').onchange = ky;
  $('pfBack').onclick = () => $('ovPform').classList.remove('on');
  const find = async () => {
    const q = $('pfQ').value.trim(); if (!q) return;
    const own = SH().filter(s => (s.n + ' ' + (s.yo || '')).includes(q)).slice(0, 6).map(s => ({ id: s.id, n: s.n, sub: placeLb(s) }));
    PF.res = own; PF.busy = true; drawPfR();
    try { const r = await call('searchShrines', q); (r.items || []).forEach(c => { const sv = savedOf(c); if (sv ? !PF.res.some(x => x.id === sv.id) : true) PF.res.push(sv ? { id: sv.id, n: sv.n, sub: placeLb(sv) } : { c, n: c.n, sub: placeLb(c) || c.desc || '' }); }); }
    catch (e) { if (e.message !== 'AUTH') toast(msgOf(e)); }
    PF.busy = false; drawPfR();
  };
  $('pfGo').onclick = find; $('pfQ').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); find(); } };
  $('pfR').onclick = async e => {
    const b = e.target.closest('[data-pr]'); if (!b || PF.busy) return; const c = PF.res[+b.dataset.pr]; let sid = c.id;
    if (!sid) {
      PF.busy = true; drawPfR('寺社を調べています…');
      try { let d = c.c; try { d = await call('shrineDetail', c.c); } catch (x) { if (x.message === 'AUTH') throw x; } const r = await call('saveShrine', Object.assign({}, d, { wish: true })); D = r.data; cache(); sid = r.shrine.id; renderAll(); toast('行きたい寺社にも追加しました'); }
      catch (x) { PF.busy = false; drawPfR(); if (x.message !== 'AUTH') toast(msgOf(x)); return; }
      PF.busy = false;
    }
    if (!PF.s.includes(sid)) PF.s.push(sid); PF.res = null; $('pfQ').value = ''; drawPf(); drawPfR();
  };
  $('pfS').onclick = e => {
    const b = e.target.closest('[data-pf]'); if (!b) return; const [k, i] = b.dataset.pf.split(':'), n = +i, A = PF.s;
    if (k === 'add') A.push(i); else if (k === 'x') A.splice(n, 1); else { const j = k === 'up' ? n - 1 : n + 1; [A[n], A[j]] = [A[j], A[n]]; }
    drawPf();
  };
  $('pfForm').onsubmit = async e => {
    e.preventDefault(); const b = $('pfSave');
    if (!PF.s.length) { $('pfE').textContent = '行く寺社を1か所以上選んでください'; return; }
    b.disabled = true; $('pfE').textContent = '';
    try { const r = await call('savePlan', { id: PF.id || undefined, d: $('pfD').value, n: $('pfN').value, m: $('pfM').value, s: PF.s }); D = r.data; cache(); $('ovPform').classList.remove('on'); renderAll(); openPlan(r.plan.id); toast('予定を保存しました'); }
    catch (x) { if (x.message !== 'AUTH') $('pfE').textContent = msgOf(x); }
    finally { b.disabled = false; }
  };
}
function drawPf() {
  const A = PF.s, W = SH().filter(s => s.wish && !A.includes(s.id));
  $('pfS').innerHTML = (A.length ? A.map((id, i) => { const s = shById(id) || { n: '' }; return `<div class="rtrow"><span class="dnum">${i + 1}</span><div class="tx"><div class="t1">${esc(s.n)}</div><div class="t2">${esc(s.p || '')}</div></div><button type="button" class="ib" data-pf="up:${i}" aria-label="ひとつ前へ"${i ? '' : ' disabled'}><span class="ti ti-arrow-up"></span></button><button type="button" class="ib" data-pf="dn:${i}" aria-label="ひとつ後へ"${i < A.length - 1 ? '' : ' disabled'}><span class="ti ti-arrow-down"></span></button><button type="button" class="ib" data-pf="x:${i}" aria-label="外す"><span class="ti ti-x"></span></button></div>`; }).join('') : '<p class="note" style="margin:0">まだ選んでいません。</p>')
    + (W.length ? `<div style="font-size:12px;color:var(--mute);margin-top:10px">行きたい寺社から選ぶ</div><div class="chips">${W.map(s => `<button type="button" class="chip" data-pf="add:${esc(s.id)}">＋ ${esc(s.n)}</button>`).join('')}</div>` : '');
}
function drawPfR(msg) {
  const R = PF.res;
  $('pfR').innerHTML = (R ? (R.length ? '<div class="res">' + R.slice(0, 10).map((c, i) => `<div class="row" data-pr="${i}" role="button" tabindex="0"><div class="tx"><div class="t1">${esc(c.n)}</div><div class="t2">${esc(c.sub)}</div></div>${c.id ? '<span class="tag" style="background:var(--surf);color:var(--mute)">保存済み</span>' : ''}</div>`).join('') + '</div>' : PF.busy ? '' : '<p class="note">見つかりませんでした。</p>') : '') + (PF.busy ? `<p class="note">${msg || '探しています…'}</p>` : '');
}

/* ---- 参拝カレンダー ---- */
const CL = { y: 0, m: 0, mode: 'm', sel: '' };
const ymdS = (y, m, d) => y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
function calDays(pre) { const by = {}; (D ? D.visits : []).forEach(v => { if (v.d.startsWith(pre)) (by[v.d] = by[v.d] || []).push(v); }); return by; }
const calSum = by => { const L = Object.values(by).flat(); return '参拝 ' + L.length + '回・御朱印 ' + L.reduce((a, v) => a + (v.g || []).length, 0) + '体'; };
function openCal(d) {
  if (d || !CL.y) { const [y, m] = (d || today()).split('-').map(Number); CL.y = y; CL.m = m; }
  CL.sel = ''; CL.mode = 'm'; drawCal(); showOv('ovCal');
}
function calMove(n) { if (CL.mode === 'y') CL.y += n; else { const k = CL.y * 12 + CL.m - 1 + n; CL.y = Math.floor(k / 12); CL.m = k % 12 + 1; } CL.sel = ''; drawCal(); }
function drawCal() {
  const { y, m, mode } = CL, pre = mode === 'y' ? y + '-' : ymdS(y, m, 1).slice(0, 8), by = calDays(pre), T = today();
  let H = ovHead('clBack', '参拝カレンダー', mode === 'm' ? '<button type="button" class="dirb" id="clImg"><span class="ti ti-share"></span> 画像</button>' : '')
    + `<div class="seg" id="clMode"><button type="button" data-cm="m"${mode === 'm' ? ' class="on"' : ''} aria-pressed="${mode === 'm'}">月</button><button type="button" data-cm="y"${mode === 'y' ? ' class="on"' : ''} aria-pressed="${mode === 'y'}">年</button></div>`
    + `<div class="clh"><button type="button" class="ib" id="clP" aria-label="前へ"><span class="ti ti-chevron-left"></span></button><b>${y}年${mode === 'm' ? m + '月' : ''}</b><button type="button" class="ib" id="clN" aria-label="次へ"><span class="ti ti-chevron-right"></span></button></div>`;
  if (mode === 'm') {
    const f = new Date(y, m - 1, 1).getDay(), n = new Date(y, m, 0).getDate();
    H += '<div class="cal" id="calG">' + '日月火水木金土'.split('').map((w, i) => `<span class="cw${i === 0 ? ' su' : i === 6 ? ' sa' : ''}">${w}</span>`).join('') + '<i></i>'.repeat(f);
    for (let d = 1; d <= n; d++) {
      const s = ymdS(y, m, d), vs = by[s] ? dayVs(s) : [], gs = vs.flatMap(v => v.g || []), im = gs.find(g => g.img), k = KY(s), w = (f + d - 1) % 7, pl = PLANS().some(p => p.d === s);
      H += `<button type="button" class="cd${s === T ? ' td' : ''}${s === CL.sel ? ' on' : ''}" data-cd="${s}" aria-label="${m}月${d}日${vs.length ? '・参拝 ' + vs.length + '回' : ''}${pl ? '・予定あり' : ''}"><span class="n${w === 0 || (k && k.hol) ? ' su' : w === 6 ? ' sa' : ''}">${d}${pl ? '<em class="ti ti-flag"></em>' : ''}${k && k.luck.length ? '<em>★</em>' : ''}</span>`
        + (im ? `<span class="ct"><img data-pid="${esc(im.img.t)}" alt="">${gs.length > 1 ? '<b>' + gs.length + '</b>' : ''}</span>` : vs.length ? '<span class="cv"><span class="ti ti-rubber-stamp"></span></span>' : k ? `<span class="rk">${k.rk}</span>` : '') + '</button>';
    }
    H += `</div><p class="cls">${calSum(by)}</p>` + (window.KOYOMI && LS.get('pg.koyo') !== '0' ? '<p class="note" style="margin-top:2px">★ 一粒万倍日・天赦日　<span class="ti ti-flag"></span> 予定</p>' : '<p class="note" style="margin-top:2px"><span class="ti ti-flag"></span> 予定</p>') + '<div id="clSel"></div>';
  } else {
    H += '<div class="cyr">' + Array.from({ length: 12 }, (_, i) => {
      const p2 = ymdS(y, i + 1, 1).slice(0, 8), L = Object.keys(by).filter(d => d.startsWith(p2)), f = new Date(y, i, 1).getDay(), n = new Date(y, i + 1, 0).getDate(), c = L.reduce((a, d) => a + by[d].length, 0);
      return `<button type="button" data-cy="${i + 1}"><b>${i + 1}月</b><small>${c ? c + '回' : ''}</small><span class="cdt">${'<i class="o"></i>'.repeat(f)}${Array.from({ length: n }, (_, d) => `<i${by[ymdS(y, i + 1, d + 1)] ? ' class="v"' : ''}></i>`).join('')}</span></button>`;
    }).join('') + `</div><p class="cls">${calSum(by)}</p>`;
  }
  $('calBody').innerHTML = H; fillPhotos($('calBody')); if (CL.sel) calSel(CL.sel);
  $('clBack').onclick = () => $('ovCal').classList.remove('on');
  $('clP').onclick = () => calMove(-1); $('clN').onclick = () => calMove(1);
  $('clMode').onclick = e => { const b = e.target.closest('[data-cm]'); if (b && b.dataset.cm !== CL.mode) { CL.mode = b.dataset.cm; CL.sel = ''; drawCal(); } };
  $('calBody').querySelectorAll('[data-cy]').forEach(b => b.onclick = () => { CL.m = +b.dataset.cy; CL.mode = 'm'; drawCal(); });
  if ($('clImg')) $('clImg').onclick = () => calImage().catch(e => toast(msgOf(e)));
  const G = $('calG'); if (!G) return;
  let sx = null, sy = 0, moved = false;
  G.ontouchstart = e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; moved = false; };
  G.ontouchend = e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8) { moved = true; e.preventDefault(); calMove(dx < 0 ? 1 : -1); } };
  G.onclick = e => { const b = e.target.closest('[data-cd]'); if (!b || moved) return; CL.sel = CL.sel === b.dataset.cd ? '' : b.dataset.cd; G.querySelectorAll('.cd').forEach(x => x.classList.toggle('on', x.dataset.cd === CL.sel)); calSel(CL.sel, true); };
}
// 押した日の中身：参拝・予定・暦
function calSel(s, sc) {
  const B = $('clSel'); if (!B) return; if (!s) { B.innerHTML = ''; return; }
  const vs = dayVs(s), P = PLANS().filter(p => p.d === s);
  B.innerHTML = `<div class="clb"><b>${mdw(s)}</b>${koyoTags(s)}` + vs.map((v, i) => { const g = (v.g || [])[0], sh = shById(v.s) || { n: '' }; return `<div class="row" data-cv="${i}" role="button" tabindex="0"><div class="tx"><div class="t1">${esc(sh.n)}</div><div class="t2">${(v.g || []).length ? '御朱印 ' + v.g.length + '体' : '参拝だけ'}</div></div>${g && g.img ? `<div class="dth"><img data-pid="${esc(g.img.t)}" alt=""></div>` : ''}</div>`; }).join('')
    + (vs.length > 1 ? '<button type="button" class="btn" id="clDay" style="width:100%;margin-top:8px"><span class="ti ti-route"></span> この日のめぐりを見る</button>' : '')
    + P.map(p => `<div class="row" data-cp="${esc(p.id)}" role="button" tabindex="0"><div class="tx"><div class="t1"><span class="ti ti-flag"></span> ${esc(planNm(p))}</div><div class="t2">予定・${planSh(p).length}か所</div></div></div>`).join('')
    + (s >= today() ? '<button type="button" class="btn" id="clNew" style="width:100%;margin-top:8px"><span class="ti ti-plus"></span> この日に予定を作る</button>' : vs.length ? '' : '<p class="note" style="margin:6px 0 0">この日の参拝の記録はありません。</p>')
    + (s <= today() ? '<button type="button" class="btn' + (vs.length ? '' : ' pri') + '" id="clRec" style="width:100%;margin-top:8px"><span class="ti ti-rubber-stamp"></span> ' + (vs.length ? 'ほかの参拝をこの日に記録する' : 'この日の参拝を記録する') + '</button>' : '') + '</div>';
  fillPhotos(B);
  B.querySelectorAll('[data-cv]').forEach(r => r.onclick = () => { const v = vs[+r.dataset.cv], g = (v.g || [])[0]; if (g) openG(g.id); else openShrine(v.s); });
  B.querySelectorAll('[data-cp]').forEach(r => r.onclick = () => openPlan(r.dataset.cp));
  if ($('clDay')) $('clDay').onclick = () => openDay(s);
  if ($('clRec')) $('clRec').onclick = () => recordAt('', s);
  if ($('clNew')) $('clNew').onclick = () => openPlanForm(null, { d: s });
  if (sc) B.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
// 1か月のカレンダーを1枚の画像に（1080×1350）
async function calImage() {
  const b = $('clImg'); b.disabled = true;
  try {
    const { y, m } = CL, by = calDays(ymdS(y, m, 1).slice(0, 8)), C = colorsNow(), W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    try { await document.fonts.load('48px "Shippori Mincho"'); } catch (e) { }
    await fillPhotos($('calBody'));
    const x = c.getContext('2d'); x.fillStyle = C.bg; x.fillRect(0, 0, W, H); x.textBaseline = 'top';
    x.fillStyle = C.acc; x.font = '500 72px ' + TFONT; x.fillText(y + '年' + m + '月', 60, 60);
    x.fillStyle = C.mute; x.font = '30px ' + SFONT; x.fillText(calSum(by), 62, 152);
    const f = new Date(y, m - 1, 1).getDay(), n = new Date(y, m, 0).getDate(), rows = Math.ceil((f + n) / 7), gw = (W - 120 - 6 * 10) / 7, gh = Math.min(200, (H - 270 - 90 - rows * 10) / rows);
    x.textAlign = 'center'; '日月火水木金土'.split('').forEach((w, i) => { x.fillStyle = i === 0 ? '#d0564a' : C.mute; x.font = '24px ' + SFONT; x.fillText(w, 60 + i * (gw + 10) + gw / 2, 218); });
    for (let d = 1; d <= n; d++) {
      const k = f + d - 1, X = 60 + (k % 7) * (gw + 10), Y = 262 + Math.floor(k / 7) * (gh + 10), vs = by[ymdS(y, m, d)] || [], gs = vs.flatMap(v => v.g || []), g = gs.find(q => q.img);
      x.fillStyle = C.surf; x.fillRect(X, Y, gw, gh);
      const im = await imgOf(g ? MEM[g.img.t] : null);
      if (im) { x.save(); x.beginPath(); x.rect(X, Y, gw, gh); x.clip(); const s = Math.max(gw / im.width, gh / im.height); x.drawImage(im, X + (gw - im.width * s) / 2, Y + (gh - im.height * s) / 2, im.width * s, im.height * s); x.restore(); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(X, Y, 42, 34); }
      x.fillStyle = im ? '#fff' : vs.length ? C.acc : C.mute; x.font = (vs.length ? '700 ' : '') + '24px ' + SFONT; x.fillText(String(d), X + 21, Y + 6);
      if (gs.length > 1) { x.fillStyle = '#c0463a'; x.beginPath(); x.arc(X + gw - 22, Y + gh - 22, 18, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '700 22px ' + SFONT; x.fillText(String(gs.length), X + gw - 22, Y + gh - 33); }
      else if (!im && vs.length) { x.fillStyle = C.acc; x.font = '22px ' + SFONT; x.fillText('参拝', X + gw / 2, Y + gh / 2); }
    }
    x.fillStyle = C.acc; x.font = '28px ' + TFONT; x.textAlign = 'right'; x.fillText('Peregrina', W - 60, H - 60);
    await saveFile(await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9)), 'peregrina-' + ymdS(y, m, 1).slice(0, 7) + '.jpg');
  } finally { b.disabled = false; }
}

/* ---- 御朱印帳を PDF・1枚の画像にする（端末の中で作る） ---- */
const PO = { kind: 'pdf', per: 1, cover: true, n: true, d: true, w: true, m: false };
let poRun = 0;
const bookGs = id => allG().filter(o => o.g.b === id).sort((a, b) => a.g.p - b.g.p);
// 1ページに入れる御朱印を決める。見開きは4体のとき横1段を使う
function poPages(L) {
  const P = PO.cover ? [{ cover: true }] : []; let cur = null, used = 0;
  L.forEach(o => {
    const wide = PO.per === 4 && o.g.two; if (wide && used % 2) used++;
    if (!cur || used + (wide ? 2 : 1) > PO.per) { cur = { it: [] }; P.push(cur); used = 0; }
    cur.it.push({ o, at: used, wide }); used += wide ? 2 : 1;
  });
  return P;
}
// A4（595×842）の1ページを、倍率 k で描く。get(g) が写真を返す
async function poDraw(pg, b, L, k, get) {
  const c = document.createElement('canvas'); c.width = Math.round(595 * k); c.height = Math.round(842 * k);
  const x = c.getContext('2d'); x.scale(k, k); x.fillStyle = '#fff'; x.fillRect(0, 0, 595, 842); x.textBaseline = 'top'; x.textAlign = 'center';
  if (pg.cover) {
    x.fillStyle = b.col; x.fillRect(147, 130, 300, 420);
    const im = b.cov ? await get(b.cov) : null; if (im) { const s = Math.max(300 / im.width, 420 / im.height); x.save(); x.beginPath(); x.rect(147, 130, 300, 420); x.clip(); x.drawImage(im, 297 - im.width * s / 2, 340 - im.height * s / 2, im.width * s, im.height * s); x.restore(); }
    x.fillStyle = '#1e1b18'; x.font = '500 34px ' + TFONT; x.fillText(fitText(x, b.n, 480), 297, 590);
    x.fillStyle = '#6f665c'; x.font = '14px ' + SFONT; const ds = L.map(o => o.v.d).sort();
    [b.from ? b.from + 'で受けた御朱印帳' : '', ds.length ? wdate(ds[0]) + ' 〜 ' + wdate(ds[ds.length - 1]) : '', '御朱印 ' + L.length + '体'].filter(Boolean).forEach((t, i) => x.fillText(t, 297, 645 + i * 24));
    return c;
  }
  const M = 40, cols = PO.per === 4 ? 2 : 1, rows = PO.per === 1 ? 1 : 2, gap = 18, cw = (595 - M * 2 - gap * (cols - 1)) / cols, ch = (842 - M * 2 - gap * (rows - 1)) / rows, fs = PO.per === 1 ? 20 : PO.per === 2 ? 16 : 13;
  for (const i of pg.it) {
    const { v, g } = i.o, s = shById(v.s) || { n: '' }, X = M + (i.at % cols) * (cw + gap), Y = M + Math.floor(i.at / cols) * (ch + gap), w = i.wide ? 595 - M * 2 : cw;
    const T = [], memo = PO.m ? String(g.m || v.m || '').replace(/\s+/g, ' ') : '';
    if (PO.n && s.n) T.push([s.n, '500 ' + fs + 'px ' + TFONT, '#1e1b18', fs * 1.5]);
    const dl = [PO.d ? wdate(v.d) : '', PO.w ? v.w || '' : ''].filter(Boolean).join('・'); if (dl) T.push([dl, fs * .62 + 'px ' + SFONT, '#6f665c', fs * 1.05]);
    if (memo) T.push([memo, fs * .62 + 'px ' + SFONT, '#3a352f', fs * 1.05]);
    const th = T.reduce((a, t) => a + t[3], 0), ih = ch - th - (th ? 8 : 0), im = g.img ? await get(g.img) : null; let bot = Y + ih;
    if (im) { const q = Math.min(w / im.width, ih / im.height), dw = im.width * q, dh = im.height * q; x.imageSmoothingQuality = 'high'; x.drawImage(im, X + (w - dw) / 2, Y + (ih - dh) / 2, dw, dh); bot = Y + (ih + dh) / 2; }
    else { x.strokeStyle = '#ccc'; x.strokeRect(X + w * .2, Y, w * .6, ih); x.fillStyle = '#999'; x.font = '12px ' + SFONT; x.fillText('写真なし', X + w / 2, Y + ih / 2); }
    let ty = bot + 8; T.forEach(t => { x.fillStyle = t[2]; x.font = t[1]; x.fillText(fitText(x, t[0], w), X + w / 2, ty); ty += t[3]; });
  }
  return c;
}
// JPEG を並べただけの PDF（A4 縦）
function pdfOf(jpgs) {
  const enc = new TextEncoder(), parts = [], off = []; let len = 0;
  const put = s => { const u = typeof s === 'string' ? enc.encode(s) : s; parts.push(u); len += u.length; }, obj = (n, s) => { off[n] = len; put(n + ' 0 obj\n' + s + '\nendobj\n'); };
  put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10]));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Count ' + jpgs.length + ' /Kids [' + jpgs.map((_, i) => 3 + i * 3 + ' 0 R').join(' ') + '] >>');
  jpgs.forEach((j, i) => {
    const n = 3 + i * 3, ct = 'q 595 0 0 842 0 0 cm /I Do Q';
    obj(n, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /I ' + (n + 1) + ' 0 R >> >> /Contents ' + (n + 2) + ' 0 R >>');
    off[n + 1] = len; put(n + 1 + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + j.w + ' /Height ' + j.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + j.u.length + ' >>\nstream\n'); put(j.u); put('\nendstream\nendobj\n');
    obj(n + 2, '<< /Length ' + ct.length + ' >>\nstream\n' + ct + '\nendstream');
  });
  const x = len, N = 3 + jpgs.length * 3;
  put('xref\n0 ' + N + '\n0000000000 65535 f \n' + Array.from({ length: N - 1 }, (_, i) => String(off[i + 1]).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + N + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF\n');
  return new Blob(parts, { type: 'application/pdf' });
}
const jpgBlob = (c, q) => new Promise(ok => c.toBlob(ok, 'image/jpeg', q));
async function poThumbs(L, b) { const h = document.createElement('div'); h.innerHTML = L.filter(o => o.g.img).map(o => `<img data-pid="${esc(o.g.img.t)}">`).join('') + (b.cov ? `<img data-pid="${esc(b.cov.t)}">` : ''); await fillPhotos(h); }
// 1枚の画像：帳の御朱印を全部並べる
async function poSheet(b, L) {
  const n = L.reduce((a, o) => a + (o.g.two ? 2 : 1), 0), cols = n <= 4 ? 2 : n <= 9 ? 3 : n <= 20 ? 4 : n <= 36 ? 6 : 8, W = 1600, P = 70, gap = 20, cw = (W - P * 2 - gap * (cols - 1)) / cols, ih = cw * 16 / 11, cap = (PO.n ? 34 : 0) + (PO.d ? 28 : 0), C = colorsNow();
  let k = 0; const at = L.map(o => { const s = o.g.two ? 2 : 1; if (k % cols + s > cols) k += cols - k % cols; const r = k; k += s; return r; }), rows = Math.ceil(k / cols), H = Math.round(220 + rows * (ih + cap + gap) + 90), c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.fillStyle = C.bg; x.fillRect(0, 0, W, H); x.textBaseline = 'top'; x.fillStyle = C.acc; x.font = '500 76px ' + TFONT; x.fillText(fitText(x, b.n, W - P * 2), P, 60);
  const ds = L.map(o => o.v.d).sort(); x.fillStyle = C.mute; x.font = '30px ' + SFONT; x.fillText('御朱印 ' + L.length + '体・' + sdate(ds[0]) + ' 〜 ' + sdate(ds[ds.length - 1]), P + 2, 156);
  for (let i = 0; i < L.length; i++) {
    const { v, g } = L[i], X = P + (at[i] % cols) * (cw + gap), Y = 220 + Math.floor(at[i] / cols) * (ih + cap + gap), w = g.two ? cw * 2 + gap : cw, im = await imgOf(g.img ? MEM[g.img.t] : null);
    x.fillStyle = C.paper; x.fillRect(X, Y, w, ih);
    if (im) { const s = Math.min(w / im.width, ih / im.height), dw = im.width * s, dh = im.height * s; x.drawImage(im, X + (w - dw) / 2, Y + (ih - dh) / 2, dw, dh); }
    x.textAlign = 'center'; if (PO.n) { x.fillStyle = C.ink; x.font = '24px ' + TFONT; x.fillText(fitText(x, (shById(v.s) || {}).n || '', w), X + w / 2, Y + ih + 7); } if (PO.d) { x.fillStyle = C.mute; x.font = '19px ' + SFONT; x.fillText(sdate(v.d), X + w / 2, Y + ih + (PO.n ? 38 : 7)); } x.textAlign = 'left';
  }
  x.fillStyle = C.acc; x.font = '32px ' + TFONT; x.textAlign = 'right'; x.fillText('Peregrina', W - P, H - 66);
  return c;
}
function openOut(bid, kind) {
  const b = bookById(bid); if (!b) return; const L = bookGs(bid);
  if (!L.length) { toast('この御朱印帳には、まだ御朱印がありません'); return; }
  if (kind) PO.kind = kind;
  const ck = (k, t) => `<label><input type="checkbox" data-po="${k}"${PO[k] ? ' checked' : ''}> ${t}</label>`, pdf = () => PO.kind === 'pdf';
  const draw = async () => {
    const my = ++poRun, P = poPages(L); let out = null;
    $('outBody').innerHTML = ovHead('ouBack', '御朱印帳を書き出す') + `<p class="note" style="margin-top:0">「${esc(b.n)}」・御朱印 ${L.length}体</p>
    <div class="seg" id="ouK"><button type="button" data-ok="pdf"${pdf() ? ' class="on"' : ''}>PDF（印刷用）</button><button type="button" data-ok="img"${pdf() ? '' : ' class="on"'}>1枚の画像</button></div>
    ${pdf() ? `<label style="font-size:13px;color:var(--mute)">1ページに入れる数</label><div class="seg" id="ouP">${[1, 2, 4].map(n => `<button type="button" data-op="${n}"${PO.per === n ? ' class="on"' : ''}>${n}体</button>`).join('')}</div>` : ''}
    <div class="shopt">${pdf() ? ck('cover', '表紙') : ''}${ck('n', '寺社名')}${ck('d', '参拝日')}${pdf() ? ck('w', '天気') + ck('m', 'メモ') : ''}</div>
    <div class="oupv" id="ouV"><span class="note">見本を作っています…</span></div>
    <p class="note" id="ouN">${pdf() ? 'A4・' + P.length + 'ページ' : ''}</p>
    <button type="button" class="btn pri" id="ouGo" style="width:100%"${pdf() ? '' : ' disabled'}>${pdf() ? '<span class="ti ti-file-type-pdf"></span> PDF を作る' : '<span class="ti ti-share"></span> 保存・送る'}</button>
    <p class="note">この端末の中で作ります。${pdf() ? '写真を1枚ずつ読むので、御朱印が多いと少し時間がかかります。' : '写真に保存したり、LINE などで送ったりできます。'}</p>`;
    $('ouBack').onclick = () => { poRun++; $('ovOut').classList.remove('on'); };
    $('ouK').onclick = e => { const t = e.target.closest('[data-ok]'); if (t && t.dataset.ok !== PO.kind) { PO.kind = t.dataset.ok; draw(); } };
    if ($('ouP')) $('ouP').onclick = e => { const t = e.target.closest('[data-op]'); if (t && +t.dataset.op !== PO.per) { PO.per = +t.dataset.op; draw(); } };
    $('outBody').querySelectorAll('[data-po]').forEach(i => i.onchange = () => { PO[i.dataset.po] = i.checked; draw(); });
    $('ouGo').onclick = async () => {
      if (out) { await saveFile(out, 'peregrina-' + b.n.replace(/[\\/:*?"<>|\s]/g, '') + (pdf() ? '.pdf' : '.jpg')); return; }
      if (!pdf()) return;
      const go = $('ouGo'); go.disabled = true; const J = [];
      try {
        for (let i = 0; i < P.length; i++) {
          go.textContent = 'PDF を作っています（' + (i + 1) + '/' + P.length + '）…';
          const c = await poDraw(P[i], b, L, 2.6, async f => { const u = await fullPhoto(f.f); if (!u) throw new Error('写真を読み込めませんでした'); return imgOf(u); });
          J.push({ w: c.width, h: c.height, u: new Uint8Array(await (await jpgBlob(c, .86)).arrayBuffer()) });
          if (my !== poRun) return;
        }
        out = pdfOf(J); $('ouN').textContent = 'できました：A4・' + P.length + 'ページ・' + (out.size / 1048576).toFixed(1) + 'MB';
        go.innerHTML = '<span class="ti ti-share"></span> PDF を保存・送る'; go.disabled = false;
      } catch (e) { if (my !== poRun) return; go.disabled = false; go.textContent = 'もう一度作る'; if (e.message !== 'AUTH') toast(msgOf(e)); }
    };
    try { await document.fonts.load('48px "Shippori Mincho"'); } catch (e) { }
    await poThumbs(L, b); if (my !== poRun) return;
    if (pdf()) {
      const S = []; for (const p of P.slice(0, 5)) { S.push((await poDraw(p, b, L, .9, f => imgOf(MEM[f.t]))).toDataURL('image/jpeg', .8)); if (my !== poRun) return; }
      $('ouV').innerHTML = S.map((u, i) => `<img src="${u}" alt="${i + 1}ページ目の見本">`).join('') + (P.length > 5 ? `<span class="note">ほか ${P.length - 5}ページ</span>` : '');
    } else {
      const c = await poSheet(b, L), bl = await jpgBlob(c, .9); if (my !== poRun) return;
      out = bl; $('ouV').innerHTML = `<img class="one" src="${c.toDataURL('image/jpeg', .8)}" alt="画像の見本">`; $('ouN').textContent = c.width + '×' + c.height + '・' + (bl.size / 1048576).toFixed(1) + 'MB'; $('ouGo').disabled = false;
    }
  };
  draw(); showOv('ovOut');
}
$('bkOut').onclick = () => openOut(bk.id);

start();
}
// iPhone：キーボードを閉じたあと画面がずれたままになることがあるので、入力が終わったら位置を整える
document.addEventListener('focusout', () => setTimeout(() => {
  const a = document.activeElement;
  if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) window.scrollTo(window.scrollX, window.scrollY);
}, 60));
