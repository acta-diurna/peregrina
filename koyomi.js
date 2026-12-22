/* 参拝日の暦：六曜・日の干支・祝日・行事・天赦日・一粒万倍日。計算だけで出す（ネットは使わない）
   新月は Meeus『天文アルゴリズム』49章、太陽の黄経は25章の簡単な式（数分〜15分ほどのずれ）。時刻は日本時間 */
(function () {
  const R = Math.PI / 180, sin = x => Math.sin(x * R), n360 = x => ((x % 360) + 360) % 360;
  // 年月日 → ユリウス日（その日の正午）
  const jdn = (y, m, d) => { const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045; };
  const ymd = n => { const a = n + 32044, b = Math.floor((4 * a + 3) / 146097), c = a - Math.floor(146097 * b / 4), d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153); return [100 * b + d - 4800 + Math.floor(m / 10), m + 3 - 12 * Math.floor(m / 10), e - Math.floor((153 * m + 2) / 5) + 1]; };
  // k 番目の新月（2000年1月6日が k=0）の時刻（ユリウス日）
  function newMoon(k) {
    const T = k / 1236.85, T2 = T * T, T3 = T2 * T, T4 = T3 * T;
    let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.00000015 * T3 + 0.00000000073 * T4;
    const E = 1 - 0.002516 * T - 0.0000074 * T2;
    const M = 2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3;
    const Mp = 201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4;
    const F = 160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4;
    const O = 124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3;
    jde += -0.4072 * sin(Mp) + 0.17241 * E * sin(M) + 0.01608 * sin(2 * Mp) + 0.01039 * sin(2 * F) + 0.00739 * E * sin(Mp - M) - 0.00514 * E * sin(Mp + M)
      + 0.00208 * E * E * sin(2 * M) - 0.00111 * sin(Mp - 2 * F) - 0.00057 * sin(Mp + 2 * F) + 0.00056 * E * sin(2 * Mp + M) - 0.00042 * sin(3 * Mp)
      + 0.00042 * E * sin(M + 2 * F) + 0.00038 * E * sin(M - 2 * F) - 0.00024 * E * sin(2 * Mp - M) - 0.00017 * sin(O) - 0.00007 * sin(Mp + 2 * M)
      + 0.00004 * sin(2 * Mp - 2 * F) + 0.00004 * sin(3 * M) + 0.00003 * sin(Mp + M - 2 * F) + 0.00003 * sin(2 * Mp + 2 * F) - 0.00003 * sin(Mp + M + 2 * F)
      + 0.00003 * sin(Mp - M + 2 * F) - 0.00002 * sin(Mp - M - 2 * F) - 0.00002 * sin(3 * Mp + M) + 0.00002 * sin(4 * Mp);
    return jde - 0.0008;   // 力学時 → 世界時（ΔT ≒ 70秒）
  }
  // 太陽の黄経（度）
  function sunLon(jd) {
    const T = (jd - 2451545) / 36525, M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
    return n360(280.46646 + 36000.76983 * T + 0.0003032 * T * T + C - 0.00569 - 0.00478 * sin(125.04 - 1934.136 * T));
  }
  const day0 = n => n - 0.5 - 9 / 24;                 // 日本時間でその日が始まる時刻（ユリウス日）
  const jstDay = jd => Math.floor(jd + 0.5 + 9 / 24); // 時刻 → 日本時間の日
  const nmDay = k => jstDay(newMoon(k));
  // 新月 k から始まる月の、旧暦の月の番号（閏月は 0 を返す）
  function monthNo(k) {
    const a = sunLon(day0(nmDay(k))), b = sunLon(day0(nmDay(k + 1)));
    const ia = Math.floor(a / 30), ib = Math.floor(b / 30);
    if (ia === ib) return 0;                          // 中気がない → 閏月
    return ((ib + 1) % 12) + 1;                       // 雨水（330°）を含む月が1月、春分（0°）が2月…
  }
  function lunar(n) {
    let k = Math.floor((n - 2451550.1) / 29.530588861);
    while (nmDay(k) > n) k--;
    while (nmDay(k + 1) <= n) k++;
    let m = monthNo(k), leap = false;
    if (!m) { leap = true; let j = k - 1; while (!(m = monthNo(j)) && j > k - 3) j--; }
    return { m, d: n - nmDay(k) + 1, leap };
  }
  const RK = ['大安', '赤口', '先勝', '友引', '先負', '仏滅'];
  const KAN = '甲乙丙丁戊己庚辛壬癸', SHI = '子丑寅卯辰巳午未申酉戌亥';
  const kanshi = n => { const i = (n + 49) % 60; return { i, s: KAN[i % 10] + SHI[i % 12], b: i % 12 }; };
  // 節月（立春からの月。0 = 寅月）。その日のうちに節に入れば、その日から
  const setsu = n => Math.floor(n360(sunLon(day0(n + 1)) - 315) / 30);
  const MAN = [['丑', '午'], ['酉', '寅'], ['子', '卯'], ['卯', '辰'], ['巳', '午'], ['酉', '午'], ['子', '未'], ['卯', '申'], ['酉', '午'], ['酉', '戌'], ['亥', '子'], ['卯', '子']];
  const TEN = ['戊寅', '甲午', '戊申', '甲子'];
  // 黄経 deg に入る日（日本時間）
  function termDay(y, deg, m0) {
    for (let n = jdn(y, m0, 1) - 5; n < jdn(y, m0, 1) + 40; n++) { const a = sunLon(day0(n)), b = sunLon(day0(n + 1)); if (n360(b - deg) < n360(a - deg) && n360(b - deg) < 5) return n; }
    return null;
  }
  // 祝日
  const nthMon = (y, m, k) => { const n1 = jdn(y, m, 1), w = (n1 + 1) % 7; return n1 + ((8 - w) % 7) + 7 * (k - 1); };   // w: 0=日
  function holidays(y) {
    const H = new Map(), put = (n, s) => { if (n) H.set(n, s); }, J = (m, d) => jdn(y, m, d);
    put(J(1, 1), '元日'); put(y >= 2000 ? nthMon(y, 1, 2) : J(1, 15), '成人の日'); put(J(2, 11), '建国記念の日');
    if (y >= 2020) put(J(2, 23), '天皇誕生日'); else if (y >= 1989 && y <= 2018) put(J(12, 23), '天皇誕生日');
    put(termDay(y, 0, 3), '春分の日'); put(J(4, 29), y >= 2007 ? '昭和の日' : 'みどりの日'); put(J(5, 3), '憲法記念日');
    if (y >= 2007) put(J(5, 4), 'みどりの日'); put(J(5, 5), 'こどもの日');
    put(y === 2020 ? J(7, 23) : y === 2021 ? J(7, 22) : y >= 2003 ? nthMon(y, 7, 3) : J(7, 20), '海の日');
    if (y >= 2016) put(y === 2020 ? J(8, 10) : y === 2021 ? J(8, 8) : J(8, 11), '山の日');
    put(y >= 2003 ? nthMon(y, 9, 3) : J(9, 15), '敬老の日'); put(termDay(y, 180, 9), '秋分の日');
    put(y === 2020 ? J(7, 24) : y === 2021 ? J(7, 23) : y >= 2000 ? nthMon(y, 10, 2) : J(10, 10), y >= 2020 ? 'スポーツの日' : '体育の日');
    put(J(11, 3), '文化の日'); put(J(11, 23), '勤労感謝の日');
    if (y === 2019) { put(J(4, 30), '国民の休日'); put(J(5, 1), '天皇の即位の日'); put(J(5, 2), '国民の休日'); put(J(10, 22), '即位礼正殿の儀'); }
    // 国民の休日（祝日にはさまれた日）と振替休日
    [...H.keys()].forEach(n => { if (H.has(n + 2) && !H.has(n + 1) && (n + 2) % 7 !== 6) H.set(n + 1, '国民の休日'); });
    [...H.keys()].sort((a, b) => a - b).forEach(n => { if ((n + 1) % 7 === 0) { let t = n + 1; while (H.has(t)) t++; H.set(t, '振替休日'); } });
    return H;
  }
  const HC = {};
  function events(y, m, d, n) {
    const out = [];
    if (m === 1 && d <= 7) out.push('初詣');
    const rs = termDay(y, 315, 2); if (rs && n === rs - 1) out.push('節分');
    if (m === 3 && d === 3) out.push('桃の節句');
    const sp = termDay(y, 0, 3), au = termDay(y, 180, 9);
    if (sp && Math.abs(n - sp) <= 3) out.push(n === sp ? 'お彼岸の中日' : '春のお彼岸');
    if (au && Math.abs(n - au) <= 3) out.push(n === au ? 'お彼岸の中日' : '秋のお彼岸');
    if (m === 6 && d === 30) out.push('夏越の大祓');
    if (m === 7 && d === 7) out.push('七夕');
    if (m === 8 && d >= 13 && d <= 16) out.push('お盆');
    if (m === 11 && d === 15) out.push('七五三');
    if (m === 12 && d === 31) out.push('大晦日');
    return out;
  }
  // 'YYYY-MM-DD' → { rk 六曜, ks 干支, hol 祝日, ev 行事[], luck 吉日[], lm/ld 旧暦 }
  const CACHE = {};
  function koyomi(s) {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    if (CACHE[s]) return CACHE[s];
    const [y, m, d] = s.split('-').map(Number), n = jdn(y, m, d);
    const lu = lunar(n), k = kanshi(n), st = setsu(n), luck = [];
    if (TEN[Math.floor(((st + 12) % 12) / 3)] === k.s) luck.push('天赦日');
    if (MAN[st].includes(SHI[k.b])) luck.push('一粒万倍日');
    const H = HC[y] || (HC[y] = holidays(y));
    return (CACHE[s] = { rk: RK[(lu.m + lu.d) % 6], ks: k.s, hol: H.get(n) || '', ev: events(y, m, d, n), luck, lm: lu.m, ld: lu.d, leap: lu.leap });
  }
  const api = { koyomi, _: { jdn, ymd, lunar, newMoon, sunLon, holidays, termDay } };
  if (typeof window !== 'undefined') window.KOYOMI = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
