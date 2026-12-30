window.__seiriRun=function(){// カウンター整理表（食べログノート用）: データ → 見やすい表のHTML
// norm = {date, open:"11:00", close:"20:30", made:"8:40",
//         seats:[{name,type,blocked}], bookings:[{from,to,name,n,seats:[...],status,req,memo}]}
// ===== 最適な配席（12/27 工藤さん「誰でもボタン一つで最適解の配席」）=====
// list: [{k, a, e, n, seats, cs, q, fix}]（a・e は分）  names: 表にある席の名前
// 返り値: {seats:{k:[席]}, left:[入らなかった k], toC:[テーブル→カウンターにした k], moved:数}
function seiriOpt(list, names, opt) {
  opt = opt || {};
  var seed = 12345, rnd = function () { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }; // 同じ予約なら、どのタブレットでも同じ並びになるように
  var has = {}; names.forEach(function (s) { has[s] = 1; });
  var C = []; for (var i = 1; i <= 20; i++) if (has['C' + i]) C.push('C' + i);
  var hv = function (a) { return a.every(function (s) { return has[s]; }); };
  var isC = function (s) { return /^C([1-9]|1\d|20)$/.test(s); };
  var KR = names.filter(function (s) { return /^個室/.test(s); }); // 個室（半個室の指定がある組だけに使う）
  var T2 = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T9'], T4 = ['T10', 'T11', 'T12', 'T13', 'T14', 'T15', 'T16', 'T17'];
  var B2 = [['T1', 'T2', 'T3', 'T4'], ['T5', 'T6', 'T7']];
  function runs(k) { var o = []; B2.forEach(function (bl) { for (var s = 0; s + k <= bl.length; s++) o.push(bl.slice(s, s + k)); }); return o; }
  function tCands(b) { // テーブルの置き方 [席, 点]（点が小さいほど良い）
    var n = b.n, o = [];
    var add = function (s, c) { if (hv(s)) o.push({ s: s, c: c }); };
    if (n <= 2) { T2.forEach(function (t) { add([t], t === 'T9' ? 0.5 : 0); }); add(['T8'], 1); T4.forEach(function (t) { add([t], n === 1 ? 4 : 3); }); add(['T18'], n === 1 ? 4.5 : 3.5); }
    else if (n === 3) { add(['T8'], 0); T4.forEach(function (t) { add([t], 1); }); add(['T18'], 1.5); runs(2).forEach(function (r) { add(r, 3); }); }
    else if (n === 4) { T4.forEach(function (t) { add([t], 0); }); add(['T18'], 0.5); runs(2).forEach(function (r) { add(r, 2); }); }
    else if (n === 5) { add(['T7', 'T18'], 0); add(['T18'], 1); add(['T16'], 1.5); add(['T17'], 1.5); T4.slice(0, 6).forEach(function (t) { add([t], 2.5); }); runs(3).forEach(function (r) { add(r, 3); }); }
    else if (n === 6) { add(['T7', 'T18'], 0); runs(3).forEach(function (r) { add(r, 2); }); add(['T6', 'T7', 'T18'], 2.5); }
    else if (n <= 8) { add(['T6', 'T7', 'T18'], 0); add(['T1', 'T2', 'T3', 'T4'], 2); add(['T5', 'T6', 'T7', 'T18'], 3); }
    else if (n <= 10) add(['T5', 'T6', 'T7', 'T18'], 0);
    return o;
  }
  function cCands(n, base) { // カウンター: 2名以上はペアの頭から（奇数人数はペアの終わりにそろえるのも可）
    var o = [];
    if (n > C.length) return o;
    for (var s = 0; s + n <= C.length; s++) {
      var c = n === 1 ? 0 : (s % 2 === 0 ? 0 : (n >= 3 && (s + n) % 2 === 0 ? 1.5 : 6));
      o.push({ s: C.slice(s, s + n), c: c + base });
    }
    return o;
  }
  // 予約ごとの置き場所の候補
  var day0 = Math.min.apply(null, list.map(function (b) { return b.a; }).concat([660]));
  function mk(x) { // 置き場所の候補をつくる
    var b = x.b, cur = x.cur, onC = cur.length && cur.every(isC), wantT = /テーブル|個室/.test(b.cs || '') || /テーブル/.test(b.q || '');
    x.fix = false; x.toC = [];
    x.c = onC ? cCands(b.n, 0) : tCands(b);
    if (!onC && /個室/.test(b.cs || '') && KR.length) x.c = KR.map(function (k) { return { s: [k], c: 0 }; }).concat(x.c.map(function (o) { return { s: o.s, c: o.c + 10 }; })); // 半個室の指定は個室を先に
    x.sp = onC && b.n >= 2 && b.n <= C.length; // 満席でつながった席がない時だけ、近くの席に分けて座る
    var ck = cur.slice().sort().join();
    if (!x.c.some(function (o) { return o.s.slice().sort().join() === ck; })) x.c.push({ s: cur, c: 15 });
    if (!onC && b.n <= 2 && !wantT) x.toC = cCands(b.n, 40).map(function (o) { o.toC = 1; return o; });
  }
  var items = list.map(function (b) {
    var cur = b.seats.slice(), x = { b: b, k: b.k, a: b.a, e: b.e, n: b.n, cur: cur, toC: [] };
    var onC = cur.length && cur.every(isC);
    x.hard = !cur.length || cur.some(function (s) { return /個室|^C0$/.test(s); }) || (!onC && cur.some(isC));
    if (b.fix || x.hard) { x.fix = true; x.c = [{ s: cur, c: 0 }]; return x; }
    mk(x); return x;
  });
  // 動かさない組どうしが同じ席で重なっていたら、まだ来店していない方は動かしてよいことにする
  items.forEach(function (x) {
    if (!x.fix || x.hard || !x.b.soft) return;
    var hit = items.some(function (y) { return y !== x && y.fix && y.a < x.e && x.a < y.e && y.cur.some(function (n) { return x.cur.indexOf(n) >= 0; }) && (!y.b.soft || y.hard || items.indexOf(y) < items.indexOf(x)); });
    if (hit) mk(x);
  });
  var fixed = items.filter(function (x) { return x.fix; });
  var big = function (x) { return x.n >= 5 && !x.cur.every(isC) ? 1 : 0; }; // 大人数のテーブル（T18起点）を先に決める
  var byT = function (p, q) { return p.a - q.a || q.n - p.n || p.cur.join().localeCompare(q.cur.join()); };
  var movT = items.filter(function (x) { return !x.fix; }).sort(byT);
  var movB = movT.slice().sort(function (p, q) { return big(q) - big(p) || byT(p, q); });
  var mate = function (s) { var m = /^C(\d+)$/.exec(s); if (!m) return null; var i = +m[1]; return 'C' + (i % 2 ? i + 1 : i - 1); };
  // 席ごとの使っている時間 occ[席] = [{a,e,n,len}]
  function solve(allowC, noise, limit, useSp, plain, ord) {
    var mov = ord || movT, occ = {}, pick = {}, steps = 0, total = 0;
    var put = function (s, it) { s.forEach(function (n) { (occ[n] = occ[n] || []).push({ a: it.a, e: it.e, n: it.n, len: s.length, k: it.k }); }); };
    var take = function (s, it) { s.forEach(function (n) { var o = occ[n]; for (var j = o.length - 1; j >= 0; j--) if (o[j].k === it.k) { o.splice(j, 1); break; } }); };
    var free = function (s, it) { return s.every(function (n) { return !(occ[n] || []).some(function (o) { return o.a < it.e && it.a < o.e; }); }); };
    fixed.forEach(function (x) { put(x.cur, x); });
    function cost(o, it) {
      if (plain === 2) return o.c + (noise ? rnd() * noise : 0);
      var c = o.c, g = 0;
      o.s.forEach(function (n) { var le = day0; (occ[n] || []).forEach(function (p) { if (p.e <= it.a && p.e > le) le = p.e; }); g += Math.min(it.a - le, 180) / 90; });
      if (!plain) c += g / o.s.length;
      o.s.forEach(function (n) { // ペアの片方だけ使うとき、となりに別の組がいれば相席
        var m = mate(n); if (!m || o.s.indexOf(m) >= 0) return;
        (occ[m] || []).forEach(function (p) { if (p.a < it.e && it.a < p.e) c += (p.len === 1 && o.s.length === 1) ? 3 : 1; });
      });
      o.s.forEach(function (n) { if (it.cur.indexOf(n) >= 0) c -= 0.15; });
      if (noise) c += rnd() * noise;
      return c;
    }
    function opts(it) {
      var all = it.c.concat(allowC && (allowC === true || allowC[it.k]) ? it.toC : []);
      var l = all.filter(function (o) { return free(o.s, it); });
      if (useSp && it.sp && !l.some(function (o) { return !o.toC && o.c < 15; })) { var w = split(it, free); if (w) l.push(w); }
      return l.map(function (o) { return { o: o, v: cost(o, it) }; }).sort(function (p, q) { return p.v - q.v; });
    }
    var stack = [];
    var i = 0;
    while (i < mov.length) {
      if (++steps > limit) return null;
      if (stack.length === i) { stack.push({ l: opts(mov[i]), j: 0 }); }
      var f = stack[i];
      if (f.cur) { take(f.cur.o.s, mov[i]); total -= f.cur.v; f.cur = null; }
      if (f.j >= f.l.length) { stack.pop(); i--; if (i < 0) return null; continue; }
      f.cur = f.l[f.j++]; put(f.cur.o.s, mov[i]); total += f.cur.v; pick[mov[i].k] = f.cur.o; i++;
    }
    return { pick: pick, cost: total };
  }
  function split(it, free) { // 空いている席がいちばん近くに集まっている所（はばが一番せまい所）
    var fr = C.filter(function (n) { return free([n], it); }), bw = null;
    for (var j = 0; j + it.n <= fr.length; j++) { var g = fr.slice(j, j + it.n), w = C.indexOf(g[g.length - 1]) - C.indexOf(g[0]); if (!bw || w < bw.w) bw = { s: g, w: w }; }
    return bw ? { s: bw.s, c: 25 + bw.w, sp: 1 } : null;
  }
  function greedy(list2, allowC) { // 入らない組があっても、入る組は全部入れる
    var occ = {}, pick = {}, left = [];
    var free = function (s, it) { return s.every(function (n) { return !(occ[n] || []).some(function (o) { return o.a < it.e && it.a < o.e; }); }); };
    fixed.forEach(function (x) { x.cur.forEach(function (n) { (occ[n] = occ[n] || []).push(x); }); });
    list2.forEach(function (it) {
      var all = it.c.concat(allowC ? it.toC : []).filter(function (o) { return free(o.s, it); }).sort(function (p, q) { return p.c - q.c; });
      if (!all.length && it.sp) { var w = split(it, free); if (w) all = [w]; }
      if (!all.length) { left.push(it); return; }
      pick[it.k] = all[0]; all[0].s.forEach(function (n) { (occ[n] = occ[n] || []).push(it); });
    });
    return { pick: pick, left: left };
  }
  // カウンターとテーブルは別々に解く（席がかぶらないので、片方の行き詰まりがもう片方をじゃましない）
  // それぞれ、まっすぐ3回＋ゆらぎを入れて何回もやり直し、全員入った中で点数が一番いい並びを使う
  var T0 = Date.now(), res = { seats: {}, left: [], toC: [], moved: 0, how: [] };
  function run(vars, tries) {
    for (var vi = 0; vi < vars.length; vi++) {
      var v = vars[vi], best = null;
      for (var r = 0; r < (tries || 150) && Date.now() - T0 < 6000 && !best; r++) best = solve(v[0], r > 2 ? 1.5 : 0, r > 2 ? 4000 : 60000, v[1], r % 3, v[2]);
      if (!best) continue;
      var bs = score(best.pick, v[2]);
      for (var r2 = 0; r2 < (opt.tries || 45) && Date.now() - T0 < 8000; r2++) {
        var s2 = solve(v[0], 1.5, 3000, v[1], r2 % 3, v[2]);
        if (s2) { var c2 = score(s2.pick, v[2]); if (c2 < bs) { best = s2; bs = c2; } }
      }
      res.how.push(vi);
      return best.pick;
    }
    return null;
  }
  var onCi = function (x) { return x.cur.every(isC); };
  var tabT = movT.filter(function (x) { return !onCi(x); }), tabB = movB.filter(function (x) { return !onCi(x); });
  var forced = [], tp = null, nf = function (x) { return forced.indexOf(x.k) < 0; }, tT = tabT;
  for (var it2 = 0; it2 < 8 && !tp; it2++) { // テーブルが満席: 入らなかった2名以下の組だけカウンターへ（少しずつ）
    tT = tabT.filter(nf);
    tp = tT.length ? run([[false, false, tabB.filter(nf)], [false, false, tT]], it2 ? 40 : 150) : {};
    if (!tp) { // 入らなかった組の代わりに、同じ時間の「指定なし・2名以下」の組をカウンターへ（時間が一番近い組から）
      var add = 0;
      greedy(tT, false).left.forEach(function (l) {
        var c = tT.filter(function (x) { return x.toC.length && nf(x) && x.a < l.e && l.a < x.e; }).sort(function (p, q) { return Math.abs(p.a - l.a) - Math.abs(q.a - l.a) || q.a - p.a; })[0];
        if (c) { forced.push(c.k); add++; }
      });
      if (!add) break;
    }
  }
  if (!tp) { var gt = greedy(tT, false); tp = gt.pick; gt.left.forEach(function (x) { res.left.push(x.k); tp[x.k] = { s: x.cur }; }); }
  var cnt = movT.filter(onCi).concat(movT.filter(function (x) { return forced.indexOf(x.k) >= 0; }).map(function (x) { return Object.assign({}, x, { c: [] }); }))
    .sort(byT);
  var okC = {}; forced.forEach(function (k) { okC[k] = 1; });
  var cp = cnt.length ? run([[okC, false, cnt], [okC, true, cnt]]) : {};
  if (!cp) { var gc = greedy(cnt, true); cp = gc.pick; gc.left.forEach(function (x) { res.left.push(x.k); cp[x.k] = { s: x.cur }; }); }
  movT.forEach(function (it) { var o = cp[it.k] || tp[it.k]; res.seats[it.k] = o.s.slice(); if (o.toC) res.toC.push(it.k); });
  res.ms = Date.now() - T0;
  fixed.forEach(function (x) { res.seats[x.k] = x.cur.slice(); });
  items.forEach(function (x) { if (res.seats[x.k].slice().sort().join() !== x.cur.slice().sort().join()) res.moved++; });
  res.noK = items.filter(function (x) { return /個室/.test(x.b.cs || '') && !res.seats[x.k].some(function (n) { return /^個室/.test(n); }); }).map(function (x) { return x.k; });
  function score(pick, list2) { // 置いた結果の点数（同じ物差しで比べる）
    var occ = {}, tot = 0;
    fixed.forEach(function (x) { x.cur.forEach(function (n) { (occ[n] = occ[n] || []).push({ a: x.a, e: x.e, len: x.cur.length }); }); });
    list2.slice().sort(byT).forEach(function (it) {
      var o = pick[it.k], c = o.c, g = 0;
      o.s.forEach(function (n) { var le = day0; (occ[n] || []).forEach(function (p) { if (p.e <= it.a && p.e > le) le = p.e; }); g += Math.min(it.a - le, 180) / 90; });
      c += g / o.s.length;
      o.s.forEach(function (n) { var m = mate(n); if (!m || o.s.indexOf(m) >= 0) return; (occ[m] || []).forEach(function (p) { if (p.a < it.e && it.a < p.e) c += (p.len === 1 && o.s.length === 1) ? 3 : 1; }); });
      o.s.forEach(function (n) { if (it.cur.indexOf(n) >= 0) c -= 0.15; });
      tot += c; o.s.forEach(function (n) { (occ[n] = occ[n] || []).push({ a: it.a, e: it.e, len: o.s.length }); });
    });
    return tot;
  }
  return res;
}
function seiriBuild(norm) {
  const toM = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 整理表の「＋新規のお客さん」で足した枠（このタブレット・共有で保存。食べログには入らない）
  let adds = {}; try { adds = JSON.parse(localStorage.getItem('seiri-add-' + norm.date) || '{}') || {}; } catch (e) { const m = window.__seiriLs || {}; adds = m['seiri-add-' + norm.date] || {}; }
  const manual = Object.keys(adds).filter(id => adds[id] && adds[id].seats && adds[id].seats.length).map(id => Object.assign({ kids: 0, tel: '', req: '', memo: '' }, adds[id], { status: 'MANUAL', manual: id }));
  norm.bookings.forEach(b => { if (!b.seats) b.seats = []; });
  norm.seats.forEach(s => { if (s.name === 'T18') s.blocked = false; }); // T18は食べログでネット受付を止めているだけ。店では4名席（T7とつなげて6名）として使う（12/19）
  const live = norm.bookings.concat(manual).filter(b => !/CANCEL/.test(b.status || '') && b.seats.length);
  live.forEach((b, i) => { b.id = i; });
  // 席が決まっていない予約（食べログノートの未配席）は表に入らないので、上に一覧で出す
  const noSeat = norm.bookings.filter(b => !/CANCEL/.test(b.status || '') && !(b.seats || []).length).sort((x, y) => toM(x.from) - toM(y.from));
  const isCounter = s => /カウンター/.test(s.type);

  const arrange = norm.arrange !== false; // 当日だけ並べ直す。ほかの日は食べログのまま
  const C2T = 'none'; // カウンターの予約はカウンターで組む（11/24 工藤さん）。'want'ならテーブル希望だけテーブルへ
  // ---- 大人数（5〜8名）のテーブル予約の行き先（12/27 工藤さん）----
  // 窓側は T5・T6・T7・T18 が並ぶ。T18を起点に、T7をつけて6名、T6もつけて8名。5名はT18に椅子1つ（T7があいていればT7+T18）
  // T18にいる小さい組は先によける先を決めておく（bigEv）。T6・T7にいる2名卓の組は、下の2名卓の並べ直しでよける
  const bigPlan = new Map(), bigEv = new Map(), bigEvOf = new Map();
  (function () {
    if (!arrange || !['T6', 'T7', 'T18'].every(n => norm.seats.some(s => s.name === n))) return;
    const cN = new Set(norm.seats.filter(isCounter).map(s => s.name));
    const P2 = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9'];
    const has = nm => norm.seats.some(x => x.name === nm && (!x.blocked || nm === 'T18'));
    const sim = o => bigEv.get(o) || bigPlan.get(o) || o.seats;
    const ovl = (o, x, y) => toM(o.from) < y && x < toM(o.to);
    live.filter(b => b.n >= 5 && b.n <= 8 && !b.seats.some(n => cN.has(n)))
      .sort((x, y) => y.n - x.n || toM(x.from) - toM(y.from)).forEach(b => {
        const t = b.n >= 6 ? (b.n >= 7 ? ['T6', 'T7', 'T18'] : ['T7', 'T18']) : ['T7', 'T18']; // 5名もまずT7+T18で（入らなければあとでT18だけに）
        const a = toM(b.from), e = toM(b.to);
        const inT = live.filter(o => o !== b && ovl(o, a, e) && sim(o).some(n => t.includes(n)));
        if (inT.some(o => bigPlan.has(o) || bigEv.has(o))) return; // ほかの大人数とかぶる時間はそのまま
        if (b.n === 5 && inT.some(o => sim(o).includes('T18'))) return; // 5名は T18 があいているときだけ
        const ev = new Map();
        for (const o of inT.filter(o => !sim(o).every(n => P2.includes(n)))) {
          if (sim(o).length !== 1 || o.n > 4) return;
          const pool = (o.n <= 2 ? ['T1', 'T2', 'T3', 'T4', 'T5', 'T9'] : []).concat(o.n <= 3 ? ['T8'] : [], ['T10', 'T11', 'T12', 'T13', 'T14', 'T15', 'T16', 'T17']).filter(n => has(n) && !t.includes(n));
          const x = toM(o.from), y = toM(o.to);
          const nt = pool.find(n => !live.some(q => q !== o && q !== b && ovl(q, x, y) && sim(q).includes(n)) && !Array.from(ev.entries()).some(([q, ts]) => ovl(q, x, y) && ts.includes(n)));
          if (!nt) return;
          ev.set(o, [nt]);
        }
        ev.forEach((v, o) => bigEv.set(o, v)); bigPlan.set(b, t); bigEvOf.set(b, Array.from(ev.keys()));
      });
  })();
  // ---- 2名テーブル（T1〜T9）の団体を T1〜T4 / T5〜T8 の中にまとめる（当日だけ）----
  // T1〜T8は2名掛けが並び、4と5の間に柱。T9は離れているので団体には使わない。
  const tNow = new Map(); let tMoved = 0, tOk = true;
  (function () {
    const POOL = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9'].filter(n => norm.seats.some(s => s.name === n));
    if (!arrange || POOL.length < 9) return;
    const BLOCKS = [[0, 1, 2, 3], [4, 5, 6]]; // T1〜T4・T5〜T7（12/19からT8は離れた3名席）
    function attempt() {
      tNow.clear(); tMoved = 0;
      const inPool = b => !bigPlan.has(b) && !bigEv.has(b) && b.seats.length && b.seats.every(n => POOL.includes(n)) && !(b.seats.length === 1 && b.seats[0] === 'T8' && b.n <= 3);
      const fixed = live.filter(b => !inPool(b) && (bigPlan.get(b) || bigEv.get(b) || b.seats).some(n => POOL.includes(n)))
        .map(b => ({ s: toM(b.from), e: toM(b.to), idx: (bigPlan.get(b) || bigEv.get(b) || b.seats).map(n => POOL.indexOf(n)).filter(i => i >= 0) }));
      const tb = live.filter(inPool).map(b => ({ b, s: toM(b.from), e: toM(b.to), k: Math.max(b.seats.length, Math.ceil(b.n / 2)), orig: b.seats.map(n => POOL.indexOf(n)) }))
        .sort((a, c) => c.k - a.k || a.s - c.s);
      const pl = [];
      const busy = (i, x) => fixed.some(f => f.s < x.e && x.s < f.e && f.idx.includes(i)) || pl.some(p => p.x.s < x.e && x.s < p.x.e && p.at.includes(i));
      function cand(x) {
        const out = [];
        if (x.k === 1) for (let i = 0; i < 9; i++) out.push([i]);
        else BLOCKS.forEach(bl => { for (let st = 0; st + x.k <= bl.length; st++) out.push(bl.slice(st, st + x.k)); });
        return out.filter(a => a.every(i => !busy(i, x)))
          .map(a => ({ a, keep: a.filter(i => x.orig.includes(i)).length, far: x.k === 1 && a[0] === 8 ? 1 : 0,
            bump: x.k > 1 ? tb.filter(y => y !== x && !pl.some(p => p.x === y) && y.s < x.e && x.s < y.e && y.orig.some(i => a.includes(i))).length : 0 }))
          .sort((p, q) => p.bump - q.bump || q.keep - p.keep || p.far - q.far || p.a[0] - q.a[0]);
      }
      let steps = 0;
      function dfs(i) {
        if (i === tb.length) return true;
        if (++steps > 20000) return false;
        for (const c of cand(tb[i])) { pl.push({ x: tb[i], at: c.a }); if (dfs(i + 1)) return true; pl.pop(); }
        return false;
      }
      if (tb.length > 0 && !tb.some(x => x.k > 4) && dfs(0)) {
        pl.forEach(p => { const ns = p.at.slice().sort((a, c) => a - c).map(i => POOL[i]); if (ns.join() !== p.x.b.seats.join()) { tNow.set(p.x.b, ns); tMoved++; } });
        return true;
      }
      // 大人数のためにT6・T7をあけている時は、入りきらなければやり直す
      return !tb.some(x => x.k > 1) && !Array.from(bigPlan.values()).some(t => t.some(n => POOL.includes(n)));
    }
    // 大人数を1組ずつ足して、2名卓が入りきるか確かめる（入らない組は元の席のまま。5名はT18だけで試す）
    const plans = Array.from(bigPlan.entries()), evAll = new Map(bigEv);
    const setEv = (b, on) => (bigEvOf.get(b) || []).forEach(x => { if (on) bigEv.set(x, evAll.get(x)); else bigEv.delete(x); });
    bigPlan.clear(); bigEv.clear();
    const base = attempt();
    for (const [b, t] of plans) {
      const opts = (b.n === 5 ? [t, ['T18']] : [t]).filter(o => base || !o.some(n => POOL.includes(n)));
      let done = false;
      for (const o of opts) { bigPlan.set(b, o); setEv(b, true); if (!base || attempt()) { done = true; break; } }
      if (!done) { bigPlan.delete(b); setEv(b, false); }
    }
    if (base) attempt(); else { tNow.clear(); tMoved = 0; tOk = false; }
  })();

  // ---- 大人数のテーブル予約を行き先（T18 / T7+T18 / T6+T7+T18）へ（12/19・12/27 工藤さん）----
  (function () {
    if (!arrange) return;
    const seatOf = o => tNow.get(o) || o.seats;
    const ov = (o, x, y) => toM(o.from) < y && x < toM(o.to);
    bigPlan.forEach((tgt, b) => {
      const a = toM(b.from), e = toM(b.to);
      if (seatOf(b).slice().sort().join() === tgt.slice().sort().join()) return;
      // 並べ直しでよけきれなかった組が残っていたら動かさない
      if (live.some(o => o !== b && !bigEv.has(o) && ov(o, a, e) && seatOf(o).some(n => tgt.includes(n)))) return;
      bigEv.forEach((ts, o) => { if (ov(o, a, e) && seatOf(o).some(n => tgt.includes(n))) tNow.set(o, ts); });
      let fin = tgt;
      // 5名で、その時間T7もあいていれば T7+T18 の6名席にして使う
      if (b.n === 5 && !live.some(o => o !== b && ov(o, a, e) && seatOf(o).includes('T7'))) fin = ['T7', 'T18'];
      tNow.set(b, fin);
    });
  })();

  // ---- カウンターの予約を、空いているテーブルへ振る（当日だけ）----
  // テーブルを先に埋めて、カウンターはゆったり。T16はあけておく。個室は使わない。
  // 「テーブル希望」と書いてある予約を先に。1〜2名は2名卓(T1〜T9)→なければ4名卓、3〜4名は4名卓。
  const toT = new Set();
  (function () {
    if (!arrange) return;
    const T2 = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9'], T4 = ['T10', 'T11', 'T12', 'T13', 'T14', 'T15', 'T17', 'T18'];
    const has = n => norm.seats.some(s => s.name === n && !s.blocked);
    const cName = new Set(norm.seats.filter(isCounter).map(s => s.name));
    const occ = {};
    live.forEach(b => { if (b.seats.every(n => cName.has(n))) return; (tNow.get(b) || b.seats).forEach(n => (occ[n] = occ[n] || []).push([toM(b.from), toM(b.to)])); });
    const free = (t, a, e) => has(t) && !(occ[t] || []).some(x => x[0] < e && a < x[1]);
    const txt = b => (b.req || '') + ' ' + (b.memo || '');
    const wantT = b => /テーブル/.test(txt(b)), wantC = b => /カウンター/.test(txt(b)) && !wantT(b);
    const list = live.filter(b => b.seats.length && b.seats.every(n => cName.has(n)) && b.n <= 4 && !wantC(b) && (C2T === 'want' ? wantT(b) : C2T !== 'none'))
      .sort((x, y) => (wantT(y) - wantT(x)) || (y.n - x.n) || (toM(x.from) - toM(y.from)));
    list.forEach(b => {
      const a = toM(b.from), e = toM(b.to);
      const pool = b.n <= 2 ? T2.concat(T4) : T4;
      // すき間が少ない卓（前の予約の終わりにぴったり続く卓）を優先
      const cand = pool.filter(t => free(t, a, e)).map(t => {
        const prevEnd = Math.max(-1, ...(occ[t] || []).filter(x => x[1] <= a).map(x => x[1]));
        const nextSt = Math.min(9999, ...(occ[t] || []).filter(x => x[0] >= e).map(x => x[0]));
        return { t, big: b.n <= 2 && T4.includes(t) ? 1 : 0, gap: (prevEnd < 0 ? 600 : a - prevEnd) + (nextSt > 9000 ? 600 : nextSt - e) };
      }).sort((p, q) => p.big - q.big || p.gap - q.gap || pool.indexOf(p.t) - pool.indexOf(q.t));
      if (!cand.length) return;
      const t = cand[0].t;
      (occ[t] = occ[t] || []).push([a, e]); tNow.set(b, [t]); toT.add(b);
    });
  })();

  // ---- カウンターの並べ直し ----
  const used = new Set(live.flatMap(b => b.seats));
  const cSeats = norm.seats.filter(s => isCounter(s) && (!s.blocked || used.has(s.name))).map(s => s.name);
  const N = cSeats.length;
  const onC0 = live.filter(b => b.seats.includes('C0'));
  const cBook = live.filter(b => !toT.has(b) && !b.seats.includes('C0') && b.seats.some(n => cSeats.includes(n)))
    .map((b, i) => ({ ...b, s: toM(b.from), e: toM(b.to), k: Math.max(1, Math.min(b.n, N)), orig: b.seats.map(n => cSeats.indexOf(n)), key: i }))
    .sort((a, b) => a.s - b.s || b.k - a.k || Math.min(...a.orig) - Math.min(...b.orig));
  const placed = []; // {b, start}
  const overlaps = (a, b) => a.s < b.e && b.s < a.e;
  function seatBusy(seat, b) { return placed.some(p => p.start <= seat && seat < p.start + p.b.k && overlaps(p.b, b)); }
  function cands(b) {
    const out = [];
    for (let st = 0; st + b.k <= N; st++) {
      let ok = true;
      for (let x = st; x < st + b.k; x++) if (seatBusy(x, b)) { ok = false; break; }
      if (!ok) continue;
      const gap = (st === 0 || !seatBusy(st - 1, b) ? 1 : 0) + (st + b.k === N || !seatBusy(st + b.k, b) ? 1 : 0);
      let keep = 0; for (let x = st; x < st + b.k; x++) if (b.orig.includes(x)) keep++;
      out.push({ st, gap, keep });
    }
    // 1席だけぽつんと空く穴を作らない（2名の組が入れなくなるため）
    out.forEach(o => {
      const holeL = o.st >= 1 && !seatBusy(o.st - 1, b) && (o.st - 1 === 0 || seatBusy(o.st - 2, b));
      const holeR = o.st + b.k < N && !seatBusy(o.st + b.k, b) && (o.st + b.k + 1 === N || seatBusy(o.st + b.k + 1, b));
      o.hole = (holeL ? 1 : 0) + (holeR ? 1 : 0);
    });
    if (mode === 'pair') { // 2席で1組（C1+C2・C3+C4…）。2名以上はペアの頭から、1名は空いているペアをひとりで（足りない時だけ相席）
      out.forEach(o => {
        if (b.k >= 2) o.al = o.st % 2 === 0 ? 0 : 3;
        else { const pt = o.st % 2 === 0 ? o.st + 1 : o.st - 1; o.al = (pt >= N || !seatBusy(pt, b) ? 0 : 1) + (o.st % 2 === 0 ? 0 : 1); }
      });
      return out.sort((p, q) => p.al - q.al || q.keep - p.keep || p.st - q.st);
    }
    if (mode === 'slot0' || mode === 'slot1') { // 2席ずつの「区切り」にそろえて置く（穴だらけにならない）
      const par = mode === 'slot0' ? 0 : 1;
      out.forEach(o => {
        if (b.k >= 2) o.al = ((o.st - par) % 2 + 2) % 2 === 0 ? 0 : 1;
        else { const pt = ((o.st - par) % 2 + 2) % 2 === 0 ? o.st + 1 : o.st - 1; o.al = (pt < 0 || pt >= N || seatBusy(pt, b)) ? 0 : 1; }
      });
      return out.sort((p, q) => p.al - q.al || q.keep - p.keep || p.hole - q.hole || p.st - q.st);
    }
    if (mode === 'gap') return out.sort((p, q) => q.gap - p.gap || q.keep - p.keep || p.st - q.st);
    if (mode === 'keep') return out.sort((p, q) => q.keep - p.keep || p.hole - q.hole || p.st - q.st);
    return out.sort((p, q) => p.hole - q.hole || p.st - q.st);
  }
  let steps = 0, ok = true, mode = 'gap';
  function dfs(i) {
    if (i === cBook.length) return true;
    if (++steps > (mode === 'gap' ? 3000 : 20000)) return false;
    const b = cBook[i];
    for (const c of cands(b)) {
      placed.push({ b, start: c.st });
      if (dfs(i + 1)) return true;
      placed.pop();
    }
    return false;
  }
  let solved = false;
  // いくつかの置き方を試して、点数が一番いいものを使う
  let bestSet = null, bestSc = -1;
  const scoreOf = () => placed.reduce((a, p) => { let k = 0; for (let x = p.start; x < p.start + p.b.k; x++) if (p.b.orig.includes(x)) k++; return a + k; }, 0);
  const PAIR = cSeats[0] === 'C1'; // 2席で1組（12/19 工藤さん）
  for (const m of (arrange ? (PAIR ? ['pair'] : ['gap', 'slot1', 'slot0', 'pack']) : [])) {
    mode = m; steps = 0; placed.length = 0;
    if (dfs(0)) { solved = true; const sc = scoreOf(); if (sc > bestSc) { bestSc = sc; bestSet = placed.map(p => ({ ...p })); } if (m === 'gap') break; }
  }
  if (solved) { placed.length = 0; bestSet.forEach(p => placed.push(p)); }
  // 全部をきれいに並べきれないとき（満席・人数オーバー）も、1日まるごとあきらめない。
  // 来店の早い順に、隣同士で入る場所へ1組ずつ入れる。入らない組だけ食べログの席のまま（赤）にする。
  const cLeft = [];
  if (!solved && arrange) {
    let best = null;
    const orders = [cBook, cBook.slice().sort((a, b) => b.k - a.k || a.s - b.s), cBook.slice().sort((a, b) => (b.e - b.s) * b.k - (a.e - a.s) * a.k)];
    for (const ord of orders) for (const m of (PAIR ? ['pair'] : ['pack', 'slot0', 'slot1', 'gap'])) {
      mode = m; placed.length = 0; const left = [];
      ord.forEach(b => { const c = cands(b); if (c.length) placed.push({ b, start: c[0].st }); else left.push(b); });
      const lp = left.reduce((x, b) => x + b.k, 0);
      if (!best || lp < best.lp) best = { lp, set: placed.map(p => ({ ...p })), left };
      if (!lp) break;
    }
    placed.length = 0; best.set.forEach(p => placed.push(p)); best.left.forEach(b => cLeft.push(b));
    solved = true;
  }
  // 仕上げ: 1組ずつ「もっと良い場所」へ動かす（隣を1席あける・元の席に近づける）。2席1組のときはしない
  if (solved && !PAIR) {
    const freeFor = (p, st) => { for (let x = st; x < st + p.b.k; x++) if (placed.some(q => q !== p && q.start <= x && x < q.start + q.b.k && overlaps(q.b, p.b))) return false; return true; };
    const nbFree = (p, x) => x < 0 || x >= N || !placed.some(q => q !== p && q.start <= x && x < q.start + q.b.k && overlaps(q.b, p.b));
    const score = () => placed.reduce((a, p) => { let k = 0; for (let x = p.start; x < p.start + p.b.k; x++) if (p.b.orig.includes(x)) k++; return a + 4 * nbFree(p, p.start - 1) + 4 * nbFree(p, p.start + p.b.k) + k; }, 0);
    let best = score();
    for (let pass = 0; pass < 30; pass++) {
      let improved = false;
      for (const p of placed) {
        const cur = p.start;
        for (let st = 0; st + p.b.k <= N; st++) {
          if (st === cur || !freeFor(p, st)) continue;
          const old = p.start; p.start = st;
          const sc = score();
          if (sc > best) { best = sc; improved = true; } else p.start = old;
        }
      }
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
        const p = placed[i], q = placed[j];
        if (p.start === q.start && p.b.k === q.b.k) continue;
        const a = p.start, c = q.start;
        p.start = c; q.start = a;
        if (c + p.b.k <= N && a + q.b.k <= N && freeFor(p, p.start) && freeFor(q, q.start)) {
          const sc = score();
          if (sc > best) { best = sc; improved = true; continue; }
        }
        p.start = a; q.start = c;
      }
      if (!improved) break;
    }
  }
  cLeft.forEach(b => placed.push({ b, start: Math.min(...b.orig.filter(i => i >= 0)), split: true }));
  if (!solved) { // 並べきれないとき: そのままの席で出す
    ok = !arrange; placed.length = 0;
    cBook.forEach(b => placed.push({ b, start: Math.min(...b.orig), split: true }));
  }
  const moves = [];
  placed.forEach(p => {
    const now = cSeats.slice(p.start, p.start + p.b.k);
    p.now = p.split ? p.b.seats : now;
    if (p.now.join() !== p.b.seats.join()) moves.push(p);
  });
  moves.sort((a, b) => a.b.s - b.b.s);
  const cNow = new Map(); placed.forEach(p => { const o = live.find(b => b.id === p.b.id); if (o) cNow.set(o, p.now); });
  const seatsNow = b => tNow.get(b) || cNow.get(b) || b.seats;
  const cSeatsAll = ['C0'].concat(cSeats);


  // ---- 時間軸 ----
  const t0 = Math.floor(Math.min(toM(norm.open), ...live.map(b => toM(b.from))) / 60) * 60;
  const t1 = Math.ceil(Math.max(toM(norm.close), ...live.map(b => toM(b.to))) / 60) * 60;
  const PX = 1.6, RH = 28, LW = 52; // 1分=1.6px
  const W = (t1 - t0) * PX;
  const hhmm = m => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  const pc = m => ((m - t0) / (t1 - t0) * 100).toFixed(3) + '%';
  let curN = 1; // いま描いている表の行数（縦の％計算用）
  const pr = r => (r / curN * 100).toFixed(3) + '%';
  function axis() {
    let h = '';
    for (let m = t0; m <= t1; m += 30) h += `<div class="tk${m % 60 ? ' half' : ''}" style="left:${pc(m)}">${m % 60 ? '' : hhmm(m)}</div>`;
    return `<div class="axis"><div class="trk">${h}</div></div>`;
  }
  function grid(rows) {
    curN = Math.max(rows.length, 1);
    let lines = '';
    for (let m = t0; m <= t1; m += 30) lines += `<div class="vl${m % 60 ? ' half' : ''}" style="left:${pc(m)}"></div>`;
    const stripes = rows.map((r, i) => `<div class="row${i % 2 ? ' odd' : ''}${r === 'C0' ? ' c0' : ''}${zoneOf(r)}" style="top:${pr(i)};height:${pr(1)}"><div class="lab">${esc(r)}</div><div class="lab r">${esc(r)}</div></div>`).join('');
    return { head: stripes, lines, rows };
  }
  // 来店時刻が同じで名字も同じ組は黄色にする（受付の取り違え防止）
  const sameCnt = {}; live.forEach(b => { const k = b.from + '|' + b.name.split(' ')[0]; sameCnt[k] = (sameCnt[k] || 0) + 1; });
  const isSame = b => sameCnt[b.from + '|' + b.name.split(' ')[0]] > 1;
  // 卓の分け方（12/22 工藤さん）: 食べログ・ヒトサラ・新規枠で行の背景を分ける
  function zoneOf(r) {
    const m = /^([CT])(\d+)$/.exec(r);
    if (/^個室/.test(r)) return ' zh';
    if (!m) return '';
    const k = m[1], n = +m[2];
    if (k === 'C') return n >= 3 && n <= 10 ? ' zt' : n >= 11 && n <= 18 ? ' zh' : (n === 1 || n === 2 || n === 19 || n === 20) ? ' zs' : '';
    return (n <= 4 || (n >= 10 && n <= 12)) ? ' zt' : ((n >= 5 && n <= 8) || (n >= 13 && n <= 15) || n === 18) ? ' zh' : (n === 9 || n === 16 || n === 17) ? ' zs' : '';
  }
  function box(b, top, h, cls, sub) {
    const r0 = top / RH, rn = h / RH;
    cls = cls === 'warn' ? 'warn' : (b.n <= 1 ? 'p1' : b.n === 2 ? 'p2' : 'p3');
    if (b.ht) cls += ' hito';
    if (isSame(b)) cls += ' same';
    return `<div class="bx ${cls}${rn > 1 ? ' tall' : ''}" data-id="${b.id}" data-cs="${esc(b.cs || '')}"${b.ht ? ' data-ht="1"' : ''} data-k="${esc(b.from + '|' + b.name + '|' + b.n)}" data-q="${esc((b.req || '') + (b.memo ? (b.req ? ' ／' : '') + 'メモ: ' + b.memo : ''))}" data-a="${toM(b.from)}" data-b="${toM(b.to)}" data-t="${esc(b.from + '〜' + b.to)}" data-r="${r0}" data-s="${rn}" data-p="${b.n}" data-fn="${esc((b.dn || b.name).replace(/\s+/g, ' ').trim())}" data-tel="${esc(b.tel || '')}" style="left:calc(${pc(toM(b.from))} + 1px);top:calc(${pr(r0)} + 2px);width:calc(${pc(t0 + toM(b.to) - toM(b.from))} - 3px);height:calc(${pr(rn)} - 4px)">
      ${b.ht ? '<span class="ht">ヒ</span>' : ''}<span class="nm">${esc((b.dn || b.name).split(' ')[0])}</span><span class="pp">${b.n}名</span>${b.cs ? `<span class="cs">指<span class="ck">${esc(/カウンター/.test(b.cs) ? 'カ' : /個室/.test(b.cs) ? '半' : /テーブル/.test(b.cs) ? 'テ' : '')}</span></span>` : ''}${b.req || (b.manual && b.memo) ? '<span class="rq">★</span>' : ''}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</div>`;
  }
  function arrRow(list) { // 30分ごと・1時間ごとの来店人数と合計（時間の下にそろえる）
    const sum = (f, w) => list.filter(b => toM(b.from) >= f && toM(b.from) < f + w).reduce((a, b) => a + b.n, 0);
    let h30 = '', h60 = '';
    for (let m = t0; m < t1; m += 30) { const p = sum(m, 30); h30 += `<div class="ac" style="left:${pc(m)};width:${pc(t0 + 30)}">${p || ''}</div>`; }
    for (let m = t0; m < t1; m += 60) { const p = sum(m, 60); h60 += `<div class="ac h" style="left:${pc(m)};width:${pc(t0 + 60)}">${p || ''}</div>`; }
    const tot = list.reduce((a, b) => a + b.n, 0);
    return `<div class="arr"><div class="arl">30分ごと</div><div class="trk">${h30}</div></div>`
      + `<div class="arr"><div class="arl">1時間ごと</div><div class="trk">${h60}</div></div>`
      + `<div class="arr tot"><div class="arl">合計</div><div class="trk"><div class="ac" style="left:0;justify-content:flex-start;padding-left:8px;border:0">${list.length}組　${tot}名</div></div></div>`;
  }
  function chart(g, inner, n, cls, foot, ph) {
    return `<div class="chart"><div class="cin">${axis()}<div class="plot ${cls}" data-n="${n}" data-rows="${esc(g.rows.join('|'))}" style="height:${n * RH}px;--ph:${ph || 118}mm">${g.head}<div class="trk">${g.lines}${inner}</div></div>${foot || ''}</div></div>`;
  }

  // カウンター
  const cRows = ['C0'].concat(cSeats), CO = RH; // C0＝非常席（いちばん上）
  const cGrid = grid(cRows); let cHtml = '';
  onC0.forEach(b => { cHtml += box(b, 0, RH, 'st', ''); });
  placed.forEach(p => {
    const moved = p.now.join() !== p.b.seats.join();
    if (p.split) {
      const idx = p.b.seats.map(n => cSeats.indexOf(n)).filter(i => i >= 0).sort((a, c) => a - c);
      const cont = idx.every((v, j) => j === 0 || v === idx[j - 1] + 1);
      if (cont) { cHtml += box(p.b, CO + idx[0] * RH, idx.length * RH, arrange ? 'warn' : 'st', ''); return; }
      idx.forEach(i => { cHtml += box(p.b, CO + i * RH, RH, arrange ? 'warn' : 'st', p.b.seats.join('+')); });
      return;
    }
    cHtml += box(p.b, CO + p.start * RH, p.b.k * RH, 'st', '');
  });

  // テーブル・個室（そのまま）
  const tSeats = norm.seats.filter(s => !isCounter(s)).map(s => s.name);
  if (tSeats.includes('T7') && tSeats.includes('T18')) { tSeats.splice(tSeats.indexOf('T18'), 1); tSeats.splice(tSeats.indexOf('T7') + 1, 0, 'T18'); } // T18はT7の隣（12/19）
  const tGrid = grid(tSeats); let tHtml = '';
  live.filter(b => seatsNow(b).some(n => tSeats.includes(n))).forEach(b => {
    const ts = tNow.get(b) || b.seats;
    const idx = ts.map(n => tSeats.indexOf(n)).filter(i => i >= 0).sort((a, c) => a - c);
    const contiguous = idx.every((v, j) => j === 0 || v === idx[j - 1] + 1);
    if (contiguous) tHtml += box(b, idx[0] * RH, idx.length * RH, 'st', toT.has(b) ? 'カウンターから' : idx.length > 1 ? ts.join('+') : '');
    else idx.forEach(i => { tHtml += box(b, i * RH, RH, 'st', '🔗' + ts.join('+') + 'で' + b.n + '名'); });
  });

  // 空き枠: 20時までに1時間半（90分）空いている席に、赤線の空白枠
  const FREE_END = toM('20:00'), FREE_LEN = 90;
  function freeHtml(rows, occ) {
    let h = '';
    rows.forEach((nm, i) => {
      const busy = (occ[nm] || []).slice().sort((a, c) => a[0] - c[0]);
      let t = Math.ceil(toM(norm.open) / 30) * 30;
      while (t + FREE_LEN <= FREE_END) {
        const hit = busy.find(x => x[0] < t + FREE_LEN && t < x[1]);
        if (hit) { t = Math.ceil(hit[1] / 30) * 30; continue; }
        h += `<div class="free" style="left:calc(${pc(t)} + 1px);top:calc(${pr(i)} + 2px);width:calc(${pc(t0 + FREE_LEN)} - 3px);height:calc(${pr(1)} - 4px)"></div>`;
        t += FREE_LEN;
      }
    });
    return h;
  }
  const occC = {}, occT = {};
  const addOcc = (o, names, b) => names.forEach(n => (o[n] = o[n] || []).push([toM(b.from), toM(b.to)]));
  placed.forEach(p => addOcc(occC, p.now, p.b));
  live.forEach(b => addOcc(occT, (tNow.get(b) || b.seats), b));
  onC0.forEach(b => addOcc(occC, ['C0'], b));
  curN = Math.max(cRows.length, 1); const freeC = freeHtml(cRows, occC);
  curN = Math.max(tSeats.length, 1); const freeT = freeHtml(tSeats, occT);
  const people = live.reduce((a, b) => a + b.n, 0);
  const nowSeat = {}; placed.forEach(p => { nowSeat[p.b.from + p.b.name] = p.now; }); tNow.forEach((v, b) => { nowSeat[b.from + b.name] = v; });
  const reqs = live.filter(b => b.req || b.memo).sort((a, b) => toM(a.from) - toM(b.from));
  const moveRows = moves.map(p => `<tr><td>${esc(p.b.from)}</td><td>${esc(p.b.name.split(' ')[0])} 様</td><td>${p.b.n}名</td><td class="o">${esc(p.b.seats.join('・'))}</td><td>→</td><td class="n">${esc(p.now.join('・'))}</td></tr>`).join('');
  const reqRows = reqs.map(b => `<tr><td>${esc(b.from)}</td><td>${esc(b.name.replace(/\s+/g, ' ').trim())} 様</td><td>${b.n}名</td><td>${esc((nowSeat[b.from + b.name] || b.seats).join('・'))}</td><td>${esc((b.req || '') + (b.memo ? ' ／メモ: ' + b.memo : ''))}</td></tr>`).join('');
  // 時間別の来店人数（30分ごと）
  const isC = b => seatsNow(b).some(n => cSeatsAll.includes(n));
  const reqC = reqs.filter(b => seatsNow(b).some(n => cSeatsAll.includes(n))), reqT = reqs.filter(b => seatsNow(b).some(n => tSeats.includes(n)));
  const reqBox = list => list.length ? `<div class="rqb"><div class="rqh">要望・メモのある予約（${list.length}組）</div><table>${list.map(b => `<tr><td>${esc(b.from)}</td><td>${esc(b.name.split(' ')[0])} 様</td><td>${b.n}名</td><td class="st">${esc(seatsNow(b).join('・'))}</td><td>${esc((b.req || '') + (b.memo ? ' ／メモ: ' + b.memo : ''))}</td></tr>`).join('')}</table></div>` : '';
  const phOf = list => list.length ? Math.max(78, 112 - list.length * 6) : 118;
  let hourRows = '', mx = 0;
  const slots = [];
  for (let m = t0; m < t1; m += 30) {
    const arr = live.filter(b => toM(b.from) >= m && toM(b.from) < m + 30);
    const inn = live.filter(b => toM(b.from) <= m && m < toM(b.to));
    const sl = { m, g: arr.length, p: arr.reduce((a, b) => a + b.n, 0), pc: arr.filter(isC).reduce((a, b) => a + b.n, 0), in: inn.reduce((a, b) => a + b.n, 0) };
    sl.k = arr.reduce((a, b) => a + Math.min(b.kids || 0, b.n), 0); sl.ad = sl.p - sl.k; // ご飯は大人の人数で炊く（子どもは横に表示だけ）
    sl.pt = sl.p - sl.pc; mx = Math.max(mx, sl.p); slots.push(sl);
  }
  // 釜：前（円卓）16個まで・後ろ20個まで。ふだんは前から、11:00だけ後ろから。点火は来店の15分前
  slots.filter(x => x.p).forEach(x => {
    hourRows += `<tr data-m="${x.m}"><td>${hhmm(x.m)}</td><td class="r">${x.g || ''}</td><td class="r b">${x.ad}</td><td class="r kc">${x.k || ''}</td><td class="r tot">${x.p}</td><td class="memo"></td></tr>`;
  });
  const wd = '日月火水木金土'[new Date(norm.date + 'T00:00:00').getDay()];
  const [, mo, da] = norm.date.split('-').map(Number);

  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">${norm.child ? '<link rel="manifest" href="manifest.json"><link rel="apple-touch-icon" href="apple-touch-icon.png"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="整理表"><meta name="apple-mobile-web-app-status-bar-style" content="default"><meta name="theme-color" content="#c47a00">' : ''}<title>カウンター整理表 ${norm.date}</title>
<style>
@page{size:A4 landscape;margin:8mm}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{-webkit-print-color-adjust:exact;print-color-adjust:exact;font-family:"Hiragino Kaku Gothic ProN","Yu Gothic","Meiryo",sans-serif;margin:0;padding:14px;color:#222;background:#fff}
h1{font-size:20px;margin:0 0 2px}
.meta{font-size:12px;color:#555;margin-bottom:8px}
.bar{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px;align-items:center}
.bar button{font-size:14px;padding:6px 14px;border:1px solid #c47a00;background:#f7a823;color:#fff;border-radius:6px;cursor:pointer;font-weight:bold}
.bar button.sec{background:#fff;color:#c47a00}
h2{font-size:15px;margin:12px 0 4px;border-left:5px solid #f7a823;padding-left:6px}
.chart{overflow-x:auto;overflow-y:hidden;touch-action:pan-x pan-y}
.cin{min-width:${LW * 2 + W}px}
.axis{position:relative;height:18px;font-size:11px;color:#444}
.trk{position:absolute;left:${LW}px;right:${LW}px;top:0;bottom:0}
.plot{position:relative}
.tk{position:absolute;top:0;transform:translateX(-50%)}
.row{position:absolute;left:0;right:0;border-bottom:1px solid #e3e3e3}
.row.odd{background:#fafafa}
.row.zt{background:#fff3e3}.row.zt.odd{background:#ffeccf}.row.zt .lab{background:#ffd9a6}.row.zh{background:#f4ecff}.row.zh.odd{background:#ece0ff}.row.zh .lab{background:#dcc8fb}.row.zs{background:#eaf6ea}.row.zs.odd{background:#ddf0dd}.row.zs .lab{background:#bfe3bf}
.lab{position:absolute;left:0;width:${LW}px;height:100%;display:flex;align-items:center;padding-left:4px;font-size:12px;font-weight:bold;border-right:1px solid #bbb;background:#f2f2f2}
.lab.r{left:auto;right:0;border-right:0;border-left:1px solid #bbb}
.arr{position:relative;height:24px;border-top:1px solid #bbb;border-bottom:1px solid #bbb;background:#fff8ea}
.arl{position:absolute;left:0;width:${LW}px;height:100%;display:flex;align-items:center;padding-left:3px;font-size:10px;font-weight:bold;background:#f2f2f2;border-right:1px solid #bbb}
.arr:first-of-type,.plot+.arr{border-top:2px solid #444}
.ac.h{font-size:17px;color:#7a2e00;border-left:1px solid #666}
.arr.tot .ac{font-size:16px;color:#222}
.ac{position:absolute;top:0;height:100%;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:bold;color:#c45a00;border-left:1px dashed #9a9a9a}
.bx{touch-action:pan-y;cursor:grab;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}
.bx.held{outline:3px solid #ffd400;outline-offset:1px;transform:scale(1.03);z-index:5}
.bx.drag{opacity:.85;box-shadow:0 4px 12px rgba(0,0,0,.4);z-index:5}
.bx.ed{outline:3px dashed #ffd400;outline-offset:-3px}
.bx.nw{box-shadow:inset 0 0 0 3px #ff6d00}.bx.nw .nm::before{content:"新";background:#ff6d00;color:#fff;font-weight:bold;border-radius:3px;padding:0 3px;margin-right:3px}
.nwn{background:#fff1e0;border:2px solid #ff6d00;border-radius:8px;padding:6px 10px;margin:6px 0;font-size:15px;font-weight:bold;color:#7a3300;line-height:1.6}
#upd{font-weight:bold;font-size:14px}
#sp .ad .h1b{display:block;width:100%;font-size:19px;font-weight:bold;padding:10px;margin:6px 0;background:#e3f2fd;border:2px solid #1565c0;color:#0d47a1;border-radius:8px}#sp.h1 .h1b{background:#1565c0;color:#fff}#sp .ad .hq{display:none}#sp.h1 .ad .hq{display:block}#sp.h1 .ad .nmw,#sp.h1 .ad .row2{display:none}#sp .ad .hqb{display:flex;flex-wrap:wrap;gap:6px}#sp .ad .hqb button{font-size:17px;padding:8px 10px;min-width:64px}#sp .ad .hqb button.on{background:#1565c0;color:#fff;border-color:#1565c0}
#sp .ad label{display:block;font-weight:bold;margin:8px 0 3px}#sp .ad input,#sp .ad select{font-size:18px;padding:6px;width:100%;box-sizing:border-box}#sp .ad .nb{display:flex;flex-wrap:wrap;gap:6px}#sp .ad .nb button{font-size:18px;min-width:48px;padding:8px}#sp .ad .nb button.on{background:#ff6d00;color:#fff;border-color:#ff6d00}#sp .ad .row2{display:flex;gap:8px}#sp .ad .row2>div{flex:1}#upd.old{color:#c62828}
.bx.ov{outline:3px solid #ff2d2d;outline-offset:-3px}
.hint{font-size:12px;color:#666}
.edn{color:#b00;font-weight:bold;font-size:12px}
.bx.arr{opacity:.3}
#sp .mn{max-width:480px}#sp .mb.mg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#sp .mb.mg button{min-height:88px;font-size:18px;font-weight:bold;padding:6px;line-height:1.25}#sp h3 .tl{font-size:17px;color:#1e5fa8;white-space:nowrap}#sp .mb{display:flex;flex-direction:column;gap:10px;margin-top:10px}#sp .mb button{font-size:19px;padding:14px;border-radius:10px;border:2px solid #999;background:#fff}#sp .mb .ok{background:#1e7a3c;border-color:#0f4d24;color:#fff}
.rqb{margin-top:4px;border:2px solid #c45a00;border-radius:4px;padding:2px 6px;background:#fff8ef}.rqh{font-weight:bold;color:#c45a00;font-size:13px}.rqb table{border-collapse:collapse;width:100%}.rqb td{font-size:13px;padding:1px 6px;border-top:1px solid #eedcc8;vertical-align:top;white-space:nowrap}.rqb td:last-child{white-space:normal;width:100%}.rqb td.st{font-weight:bold}
#sp{position:fixed;inset:0;z-index:100;background:rgba(0,0,0,.45);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:16px}
#sp .cd{background:#fff;border-radius:10px;max-width:760px;width:100%;padding:14px 16px;font-size:15px;color:#222}
#sp h3{margin:0 0 4px;font-size:19px}#sp .sm{font-size:13px;color:#555;margin:0 0 8px}#sp a.tel{display:block;margin:0 0 10px;padding:10px 12px;border:2px solid #1e5fa8;border-radius:8px;color:#1e5fa8;font-size:20px;font-weight:700;text-decoration:none;text-align:center}
#sp .gl{font-weight:bold;margin:10px 0 4px}#sp .gs{display:flex;flex-wrap:wrap;gap:6px}
#sp .st{min-width:64px;min-height:46px;border:2px solid #999;border-radius:8px;background:#fff;font-size:15px;padding:2px 6px;line-height:1.15;color:#222}
#sp .st small{display:block;font-size:11px;color:#b00}
#sp .st.on{background:#1f5fbf;border-color:#123d80;color:#fff}#sp .st.on small{color:#ffd400}
#sp .st.bz{background:#f1f1f1;border-style:dashed}
#sp .now{margin:10px 0 0;font-weight:bold}#sp .ft{display:flex;gap:10px;justify-content:flex-end;margin-top:12px}
#sp .ft button{font-size:17px;padding:10px 22px;border-radius:8px;border:2px solid #999;background:#fff}#sp .ft .ok{background:#1e7a3c;border-color:#0f4d24;color:#fff}
@media print{#sp{display:none}}
.bx.cxl{background:#fff!important;color:#c00000!important;border:2px solid #c00000!important;opacity:.8;background-image:repeating-linear-gradient(135deg,transparent 0 6px,rgba(200,0,0,.15) 6px 12px)!important}.bx.cxl .nm::before{content:'キャンセル ';font-weight:bold}
.bx.park{display:none}
#tray{position:fixed;left:0;right:0;bottom:0;background:#fff8d6;border-top:3px solid #c47a00;padding:8px 12px;z-index:50;display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:15px}#tray .chip{font-size:16px;padding:10px 14px;border:2px solid #c47a00;border-radius:8px;background:#fff;font-weight:bold}
#sp .mb .pk{text-align:left}#sp .ft .unpark{margin-right:auto}
.bx.tm{outline:2px dashed #0b4f8a;outline-offset:-2px}.bx.gone{opacity:.55;background-image:repeating-linear-gradient(45deg,transparent 0 6px,rgba(255,255,255,.5) 6px 12px)}
#sp .tmr{display:flex;gap:16px;margin:12px 0}#sp .tmr label{font-size:17px;font-weight:bold}#sp .tmr select{font-size:22px;padding:6px 10px;margin-left:6px}
.free{position:absolute;border:2px solid #e00000;border-radius:4px;background:transparent;pointer-events:none}
.vl{position:absolute;top:0;bottom:0;border-left:1px solid #888}
.vl.half{border-left:1px dashed #9a9a9a}
.bx{position:absolute;border-radius:5px;padding:0 5px;font-size:12px;line-height:1.2;overflow:hidden;display:flex;flex-wrap:nowrap;align-items:center;gap:0 4px;white-space:nowrap}
.bx .nm{flex-shrink:0}
.bx.tall{flex-wrap:wrap;align-content:center}
.bx .sub{overflow:hidden;text-overflow:clip}
.bx.p1{background:#1f5fbf;border:2px solid #123d80;color:#fff}
.bx.p2{background:#1e7a3c;border:2px solid #0f4d24;color:#fff}
.bx.p3{background:#5b3a9e;border:2px solid #3a2368;color:#fff}
.bx.hito{background:#ead9ff;border:2px solid #7b3fd1;color:#3a1677}.bx.hito .pp,.bx.hito .sub{color:#3a1677}.bx .ht{display:inline-block;background:#7b3fd1;color:#fff;font-weight:bold;font-size:12px;border-radius:3px;padding:0 3px;margin-right:3px;line-height:1.4}
.bx.warn{background:#c62828;border:2px solid #7f1414;color:#fff}
.bx.same{background:#ffe100;border:2px solid #b38f00;color:#000}.bx.same .pp,.bx.same .sub{color:#000}.bx.same .rq{color:#c00000}
.nm{font-weight:bold;font-size:1.1em}
.pp{color:inherit}
.bx .pp,.bx .sub{color:#fff;opacity:.9}
.bx .rq{color:#ffd400}
.bx .elb{display:inline-block;font-size:11px;font-weight:bold;background:#0d47a1;color:#fff;border-radius:3px;padding:0 3px;margin-left:3px;line-height:1.4}
.bx.el{box-shadow:inset 0 0 0 3px #0d47a1}
.bx .wmb{display:inline-block;font-size:11px;font-weight:bold;background:#fff;color:#333;border-radius:3px;padding:0 3px;margin-left:3px;line-height:1.4;text-shadow:none}
.bx.hl{outline:4px solid #00b0ff;outline-offset:1px;z-index:4}
.bx.vip{background:linear-gradient(135deg,#ff1f7a 0%,#ff8a00 55%,#ffd400 100%)!important;color:#fff!important;border:3px solid #ffd700!important;box-shadow:0 0 0 2px #b8860b,0 0 12px 3px rgba(255,40,140,.75)!important;text-shadow:0 1px 2px rgba(0,0,0,.55);z-index:3}
.bx.vip.el{box-shadow:inset 0 0 0 3px #0d47a1,0 0 12px 3px rgba(255,40,140,.75)!important}
.bx .vpb{display:inline-block;font-size:11px;font-weight:bold;background:#fff;color:#d4006a;border:1px solid #ffd700;border-radius:3px;padding:0 3px;margin-left:3px;line-height:1.4;text-shadow:none}
@media screen{.bx.vip{animation:vipg 1.6s ease-in-out infinite alternate}@keyframes vipg{from{filter:brightness(1)}to{filter:brightness(1.18)}}}
.row.c0{background:repeating-linear-gradient(45deg,#f3e6e6 0 6px,#fff 6px 12px)}
.row.c0 .lab{color:#c62828;font-weight:bold}
.row.c0 .lab:not(.r)::after{content:" 非常";font-size:9px}
.bx .cs{display:inline-block;font-size:11px;font-weight:bold;background:#fff;color:#333;border-radius:3px;padding:0 3px;margin-left:3px;line-height:1.4}
.bx.csx{outline:3px solid #ff1744;outline-offset:-1px}
.bx.csx .cs{background:#ff1744;color:#fff}
.bx .cs .ck{display:none}
.bx.csx .cs .ck{display:inline}
.bx.csx .cs::after{content:"！"}
@media print{.bx.csx{outline:2px solid #000}}
.rq{color:#d33;font-weight:bold}
.sub{font-size:10px;color:#555}
.legend{font-size:11px;color:#444;margin:4px 0}
.legend span{display:inline-block;width:14px;height:10px;border-radius:3px;vertical-align:middle;margin:0 3px 0 10px}
table{border-collapse:collapse;font-size:12px;margin-top:4px}
td,th{border:1px solid #ccc;padding:3px 8px;text-align:left}
th{background:#f2f2f2}
td.o{color:#999;text-decoration:line-through}
td.n{color:#1d7a3a;font-weight:bold}
.pg{page-break-before:always;break-before:page}
.cols{display:flex;gap:12px;align-items:flex-start}
.cols>.c1{flex:0 0 66%}
.big1{font-size:26px}
.bigt{border-collapse:collapse;width:100%}
.bigt td,.bigt th{border:1px solid #777;color:#111;padding:2px 10px;font-size:17px;text-align:right;white-space:nowrap}
.bigt th{font-size:14px;text-align:center;background:#333;color:#fff}
.bigt td:first-child{text-align:left;font-weight:bold;font-size:19px}
.bigt td.b{font-size:24px;color:#8a1c00}
.bigt .bw{width:28%}
.bigt .hb{height:16px}
.bigt td.k{font-size:22px;font-weight:bold;color:#0b4f8a;text-align:center}
.bigt td.f{font-size:20px;font-weight:bold;text-align:center}
.bigt .ov{display:block;font-size:11px;color:#666;font-weight:normal}
.bigt .memo{width:56%}
.bigt td.kc{font-size:18px;color:#555}.bigt td.tot{font-size:18px;color:#222}
.bigt small.kid{font-size:12px;color:#666;font-weight:normal;margin-left:4px}
.flow{font-size:13px;border:2px solid #0b4f8a;border-radius:4px;padding:3px 8px;margin:0 0 4px;background:#f2f7fc}
.cols>.c3{flex:1}
.note{font-size:10px;color:#666;margin-top:2px}
.p3t td,.p3t th{padding:1px 5px;font-size:11px;white-space:nowrap}
.c3 .p3t td:last-child{white-space:normal}
.hr{margin-bottom:6px}
td.r{text-align:right}
td.b{font-weight:bold}
.hb{height:10px;min-width:0;background:#c0392b;border-radius:2px}
.ng{color:#d33;font-weight:bold}
@media print{.bar,#tray,.nwn,#addBtn{display:none!important}.bx.nw .nm::before{content:none}.bx.ed{outline:none}body{padding:0}h1{font-size:17px}.meta{margin-bottom:2px}.legend{margin:1px 0}.chart{overflow:visible}.cin{min-width:0}.plot.pc,.plot.pt{height:var(--ph,118mm)!important}.rqb td{font-size:11px;padding:0 4px}.ng{font-size:12px}.bx{font-size:12px}.big1{font-size:20px;margin-bottom:4px}.bigt td,.bigt th{font-size:15px;padding:0 8px;line-height:1.35}.bigt td:first-child{font-size:16px}.bigt td.b{font-size:21px}
.bigt td.tot{font-size:21px;font-weight:bold;color:#000}.bigt .hb{height:10px}h2{margin:4px 0 2px}.cols>.c1{flex:0 0 60%}}
#alerts{position:sticky;top:0;z-index:60;background:#1f1d1a;color:#fff;margin:-14px -14px 8px;padding:8px 14px;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-size:15px}
#alerts:empty{display:none}
#alerts .clk{font-size:20px;margin-right:2px}
#alerts .lb{font-size:12px;font-weight:bold;padding:2px 8px;border-radius:99px;color:#fff}
#alerts .lb.so{background:#ff8c00;color:#000}#alerts .lb.la{background:#e53935}#alerts .lb.fr{background:#2e7d32}
#alerts .ch{font-size:15px;font-weight:bold;padding:6px 10px;border-radius:8px;border:2px solid;background:#fff;cursor:pointer}
#alerts .ch.so{border-color:#ff8c00;color:#8a4b00}#alerts .lb.sh{background:#d50000;font-size:14px}#alerts .ch.sh{border-color:#d50000;color:#b71c1c;background:#ffebee}#alerts .ch.la{border-color:#e53935;color:#b71c1c}
#alerts .fs{font-size:14px;background:#2b3a2d;border-radius:6px;padding:3px 8px}#alerts .tg{font-size:14px;font-weight:bold;padding:5px 10px;border-radius:8px;border:1px solid #fff;background:transparent;color:#fff;cursor:pointer}
#alerts .nw{background:#fff8d6;color:#5a3d00;border-radius:8px;padding:4px 2px 4px 10px;font-size:14px;display:inline-flex;gap:4px;align-items:center}#alerts .nw.del{background:#ffe3e3;color:#8a0000}
#alerts .nx{border:0;background:transparent;font-size:20px;line-height:1;cursor:pointer;color:inherit;padding:2px 8px}
#alerts .rt{margin-left:auto;display:flex;gap:6px}#alerts .rt button.dupa{font-size:16px;padding:8px 12px}#alerts .rt button.dupa.hot{background:#c62828;border-color:#c62828;color:#fff}#sp .du .it{border:1px solid #ddd;border-radius:8px;padding:8px;margin:8px 0}#sp .du .it b{color:#c62828}#sp .du .sg{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}#sp .du .sg button{font-size:16px;padding:8px 10px;background:#e8f5e9;border:2px solid #2e7d32;border-radius:8px}#sp .du .sg button.sw{background:#fff3e0;border-color:#ef6c00}#sp .du .no{color:#777;font-size:14px;margin-top:4px}#alerts .rt button.adda{background:#ff6d00;border-color:#ff6d00;font-size:17px;padding:8px 16px}#alerts .nxa{font-size:14px;font-weight:bold;padding:5px 12px;border-radius:8px;border:2px solid #fff8d6;background:transparent;color:#fff8d6;cursor:pointer}#addBtn{display:none}
#alerts .rt button{font-size:14px;padding:6px 12px;border-radius:6px;border:1px solid #fff;background:transparent;color:#fff;font-weight:bold;cursor:pointer}
#alerts .rt button:disabled{opacity:.35;cursor:default}
@keyframes blinkSo{50%{box-shadow:0 0 0 5px #ff8c00}}@keyframes blinkLa{50%{box-shadow:0 0 0 5px #e53935}}
.bx.soon{box-shadow:0 0 0 2px #ff8c00;animation:blinkSo 1.2s infinite;z-index:4}
.bx.late{box-shadow:0 0 0 2px #e53935;animation:blinkLa 1.2s infinite;z-index:4}
@media (prefers-reduced-motion:reduce){.bx.soon{animation:none;box-shadow:0 0 0 4px #ff8c00}.bx.late{animation:none;box-shadow:0 0 0 4px #e53935}}
.nowl{position:absolute;top:0;bottom:0;width:0;border-left:2px solid #e53935;z-index:6;pointer-events:none}
.bigt tr.nowr td{background:#ffe9a8}.bigt tr.nextr td{background:#fff6d9}
.bigt tr.nowr td:first-child::after{content:' いま';font-size:12px;color:#c62828}.bigt tr.nextr td:first-child::after{content:' 次';font-size:12px;color:#8a6d00}
.y4{margin-top:22px}.y4 .hint4{font-size:13px;color:#666;margin:0 0 6px}
.y4 .cl4{display:flex;gap:6px;overflow-x:auto;overflow-y:hidden;touch-action:pan-x pan-y;padding-bottom:6px;align-items:stretch}
.y4 .sl{flex:0 0 112px;border:2px solid #ddd;border-radius:8px;padding:4px;display:flex;flex-direction:column;gap:4px;background:#fff}
.y4 .sl.now{background:#ffe9a8;border-color:#e0b000}.y4 .sl.next{background:#fff6d9}
.y4 .tm{font-size:22px;font-weight:bold;text-align:center;line-height:1.15;border-bottom:2px solid #ccc;padding-bottom:3px}.y4 .tm small{display:block;font-size:12px;font-weight:normal;color:#555}
.y4 .ar{font-size:12px;font-weight:bold;color:#555;text-align:center;margin-top:2px}
.y4 .sc{width:100%;font:inherit;font-size:18px;font-weight:bold;padding:4px 10px;border-radius:8px;border:3px solid #1f5fbf;background:#fff;color:#111;cursor:pointer;display:inline-flex;flex-direction:column;align-items:center;line-height:1.15;min-height:46px;justify-content:center}
.y4 .sc.p2{border-color:#1e7a3c}.y4 .sc.p3{border-color:#5b3a9e}
.y4 .sc .sn{white-space:nowrap}.y4 .sc small{white-space:nowrap;font-size:11px;font-weight:normal;color:#444}
.y4 .sc.came{opacity:.3}.y4 .sc.late{box-shadow:0 0 0 3px #e53935}
@media print{.y4{break-before:page;page-break-before:always;margin-top:0}.y4 .hint4{display:none}.y4 .cl4{flex-wrap:wrap;overflow:visible;gap:4px}.y4 .sl{flex:0 0 calc(11.11% - 4px);box-sizing:border-box;padding:2px;gap:2px;break-inside:avoid;border-width:1px}.y4 .sl.now,.y4 .sl.next{background:#fff;border-color:#ddd}.y4 .tm{font-size:16px}.y4 .tm small{font-size:10px}.y4 .ar{font-size:10px}.y4 .sc{font-size:13px;min-height:0;padding:1px 3px;border-width:2px;border-radius:5px}.y4 .sc small{font-size:9px}.y4 .sc.late{box-shadow:none}}
@media print{#alerts,.nowl{display:none!important}.bx.soon,.bx.late{animation:none;box-shadow:none}.bigt tr.nowr td,.bigt tr.nextr td{background:none}.bigt tr.nowr td:first-child::after,.bigt tr.nextr td:first-child::after{content:none}}
</style></head><body>
<div class="bar">${norm.navJs ? `<button class="sec" onclick="${norm.navJs}(-1)">◀ 前の日</button><button class="sec" onclick="${norm.navJs}(0)">今日</button><button class="sec" onclick="${norm.navJs}(1)">次の日 ▶</button><input type="date" value="${norm.date}" onchange="${norm.navJs}(this.value)" style="font-size:15px;padding:4px">` : ''}<button onclick="window.print()">PDFにする／印刷</button><button id="optBtn" style="background:#2e7d32">✨ 最適な配席にする</button><button id="fixBtn" style="background:#c62828">この席で確定</button><button class="sec" id="unfixBtn" style="display:none">確定をやめて組み直す</button><span id="fixNote" style="font-weight:bold;color:#c62828"></span><button class="sec" id="undoBtn" style="display:none" onclick="${norm.navJs ? norm.navJs + '(\'' + norm.date + '\')' : 'location.reload()'}">動かしたのを元に戻す</button><span class="hint">予約の枠をタップ →「ご来店」で薄くなります／「席の変更」で席の移動・追加・減らす、「時間短縮（帰った）」「時間変更」「予約キャンセル」もここからできます。長押しでつかんで動かすこともできます</span><button id="addBtn" style="background:#ff6d00">＋新規のお客さん</button><span id="upd"></span><button class="sec" id="shBtn">🔗 共有</button><span id="shSt" style="font-weight:bold"></span><button class="sec" onclick="${norm.reloadJs || 'location.reload()'}">${norm.child ? '読み直す' : '食べログノートに戻る'}</button></div>
${noSeat.length ? `<div style="background:#ffe9e9;border:2px solid #d00;border-radius:8px;padding:6px 10px;margin:6px 0;font-size:15px;font-weight:bold;color:#900;line-height:1.6">⚠ 席が決まっていない予約（未配席）${noSeat.length}組：${noSeat.map(b => esc(b.from.slice(0, 5)) + ' ' + esc(b.name.split(' ')[0]) + '様 ' + b.n + '名').join('　／　')}<br><span style="font-weight:normal;font-size:13px">下の表には入っていません。食べログノートで席を入れると表に出ます。</span></div>` : ''}<h1>① カウンター　${mo}月${da}日（${wd}）${arrange ? '' : '<span style="font-size:15px;color:#c45a00">　食べログのまま（並べ直しは当日だけ）</span>'}</h1>
<div class="meta">${live.length}組 ${people}名　／　${esc(norm.made || '')} 時点の食べログノートから作成${norm.autoNote ? '（' + esc(norm.autoNote) + '）' : ''}　／　${arrange ? 'カウンターは時間そのまま・隣同士に並べ直し済み（食べログ側は書き換えていません）' : 'カウンターも食べログの席のままです'}</div>
${ok ? '' : '<div class="ng">※ この日はカウンターがいっぱいで、全員を隣同士に並べきれませんでした。赤い枠は元の席のままです。</div>'}
<div class="legend zl"><b>行の色：</b><span style="background:#ffd9a6"></span>食べログの枠<span style="background:#dcc8fb"></span>ヒトサラの枠<span style="background:#bfe3bf"></span>新規枠（電話・予約なし）<span class="ht" style="width:auto;height:auto;background:#7b3fd1;color:#fff;font-weight:bold;padding:0 3px">ヒ</span>ヒトサラから入った予約</div><div class="legend"><span style="background:#1f5fbf"></span>1名<span style="background:#1e7a3c"></span>2名<span style="background:#5b3a9e"></span>3名以上<span style="background:none;color:#d4a000">★</span>要望あり<span style="background:none;width:auto;color:#333;font-weight:bold">指</span>お客さんが席を指定（赤「指カ！」＝ちがう席）<span style="background:#ffe100;border:1px solid #b38f00"></span>同じ時刻に同じ名字</div>
${chart(cGrid, cHtml, cRows.length, 'pc', arrRow(live.filter(b => seatsNow(b).some(n => cSeatsAll.includes(n)))))}
<div class="pg"></div>
<h1>② テーブル・個室　${mo}月${da}日（${wd}）</h1>
<div class="meta">${arrange ? (toT.size ? 'カウンターの予約から' + toT.size + '組を空いているテーブルへ移しました（T16はあけています）／' : '') + (tMoved ? '2名テーブルの団体は T1〜T4・T5〜T8 の中にまとめ直し済み（' + tMoved + '組）／' : '') + '食べログ側の席は書き換えていません' : '食べログのままの席です'}</div>${tOk ? '' : '<div class="ng">※ 2名テーブルの団体を T1〜T4・T5〜T8 にまとめきれなかったので、食べログの席のままです。</div>'}
<div class="legend zl"><b>行の色：</b><span style="background:#ffd9a6"></span>食べログの枠<span style="background:#dcc8fb"></span>ヒトサラの枠<span style="background:#bfe3bf"></span>新規枠（電話・予約なし）<span class="ht" style="width:auto;height:auto;background:#7b3fd1;color:#fff;font-weight:bold;padding:0 3px">ヒ</span>ヒトサラから入った予約</div><div class="legend"><span style="background:#1f5fbf"></span>1名<span style="background:#1e7a3c"></span>2名<span style="background:#5b3a9e"></span>3名以上<span style="background:none;color:#d4a000">★</span>要望あり<span style="background:none;width:auto;color:#333;font-weight:bold">指</span>お客さんが席を指定（赤「指カ！」＝ちがう席）<span style="background:#ffe100;border:1px solid #b38f00"></span>同じ時刻に同じ名字</div>
${chart(tGrid, tHtml, tSeats.length, 'pt', arrRow(live.filter(b => seatsNow(b).some(n => tSeats.includes(n)))))}
<div class="pg"></div>
<h1 class="big1">③ 時間別の来店人数　${mo}月${da}日（${wd}）　${live.length}組 ${people}名</h1>
<div class="cols"><div class="c1">
<table class="bigt"><tr><th>来店</th><th>組</th><th>大人</th><th>子ども</th><th>合計</th><th class="memo">メモ（正の字・追加・気づいたこと）</th></tr>${hourRows}</table>
<div class="note">大人＝その30分に来る大人の人数＝炊く個数／子ども＝子どもの人数（炊く数には入れません）／合計＝大人＋子ども</div>
</div><div class="c3">
<h2>要望・メモのある予約（${reqs.length}組）</h2>
${reqs.length ? `<table class="p3t"><tr><th>時間</th><th>お名前</th><th>人数</th><th>席</th><th>内容</th></tr>${reqRows}</table>` : '<div class="meta">ありません</div>'}
</div></div>
<script>
(function(){
  var DATE='${norm.date}',T0=${t0},T1=${t1},MADE='${esc(norm.made || '')}',CHILD=${norm.child ? 1 : 0},C2T='${C2T}',BLK=${JSON.stringify(['C0'].concat(norm.seats.filter(s => s.blocked).map(s => s.name)))};
  var cur=null,lastY=0,timer=null;
  // 時間の変更（帰った・時間を変える）: このiPadに保存して、開き直し・自動更新でも同じにする
  var TKEY='seiri-time-'+DATE;
  function tmGet(){try{return JSON.parse(localStorage.getItem(TKEY)||'{}');}catch(e){return window.__seiriTm||{};}}
  function tmSave(o){window.__seiriTm=o;try{localStorage.setItem(TKEY,JSON.stringify(o));}catch(e){}}
  function hm(m){return Math.floor(m/60)+':'+String(m%60).padStart(2,'0');}
  function pcx(m){return ((m-T0)/(T1-T0)*100).toFixed(3)+'%';}
  function setBoxTime(b,a,e){b.setAttribute('data-a',a);b.setAttribute('data-b',e);
    if(!b.hasAttribute('data-t0'))b.setAttribute('data-t0',b.getAttribute('data-t'));
    b.setAttribute('data-t',hm(a)+'〜'+hm(e));
    b.style.left='calc('+pcx(a)+' + 1px)';b.style.width='calc('+pcx(T0+e-a)+' - 3px)';}
  function applyTimes(){var o=tmGet();document.querySelectorAll('.plot .bx').forEach(function(b){var v=o[b.getAttribute('data-k')];
    if(!b.hasAttribute('data-a0')){b.setAttribute('data-a0',b.getAttribute('data-a'));b.setAttribute('data-b0',b.getAttribute('data-b'));}
    if(v){setBoxTime(b,v[0],v[1]);b.classList.toggle('gone',!!v[2]);b.classList.add('tm');}});}
  applyTimes();
  // キャンセル（来なかった・時間切れ）: このiPadに保存。赤い枠で残し、席は空いている扱い
  var CKEY='seiri-cx-'+DATE;
  function cxList(){try{return JSON.parse(localStorage.getItem(CKEY)||'[]');}catch(e){return window.__seiriCx||[];}}
  function cxSave(a){window.__seiriCx=a;try{localStorage.setItem(CKEY,JSON.stringify(a));}catch(e){}}
  function cxPaint(){var a=cxList();document.querySelectorAll('.plot .bx').forEach(function(b){b.classList.toggle('cxl',a.indexOf(b.getAttribute('data-k'))>=0);});}
  cxPaint();
  setTimeout(function(){if(document.querySelector('.bx.tm,.bx.cxl'))overlaps();},50);
  // ほかの予約と時間・席がかぶるか（キャンセルは数えない）
  function clashes(id,seats,a,e){var out=[];document.querySelectorAll('.plot .bx').forEach(function(o){if(o.getAttribute('data-id')===id||o.classList.contains('cxl')||o.classList.contains('park'))return;
    var oa=+o.getAttribute('data-a'),oe=+o.getAttribute('data-b');if(!(oa<e&&a<oe))return;
    if(seatsOfBox(o).some(function(n){return seats.indexOf(n)>=0;})){var nm=((o.querySelector('.nm')||{}).textContent||'')+' 様（'+o.getAttribute('data-t')+(o.classList.contains('arr')?'・来店済み':'')+'）';if(out.indexOf(nm)<0)out.push(nm);}});return out;}
  function capOf(x){if(/^C\\d+$/.test(x))return 1;if(x==='T8')return 3;if(x==='T18')return 4;if(/^T[1-9]$/.test(x))return 2;if(/^T1[67]$/.test(x))return 5;if(/^T\\d+$/.test(x))return 4;return 99;}
  function capOk(seats,n){var c=seats.reduce(function(s,x){return s+capOf(x);},0);return c>=n||window.confirm(n+'名なのに、えらんだ席は'+c+'名分です（'+seats.join('+')+'）。\\nこのままでいいですか？');}
  function clashOk(list){return !list.length||window.confirm('この席は\\n'+list.join('\\n')+'\\nと時間がかぶっています。このまま置いて大丈夫ですか？');}
  function rowsOf(pl){return pl.getAttribute('data-rows').split('|');}
  function place(bx,pl,r,s){var n=+pl.getAttribute('data-n');
    var trk=pl.querySelector('.trk');if(bx.parentNode!==trk)trk.appendChild(bx);
    bx.style.top='calc('+(r/n*100)+'% + 2px)';bx.style.height='calc('+(s/n*100)+'% - 4px)';
    bx.setAttribute('data-r',r);bx.setAttribute('data-s',s);bx.classList.toggle('tall',s>1);
    var names=rowsOf(pl).slice(r,r+s),sub=bx.querySelector('.sub');
    if(!sub){sub=document.createElement('span');sub.className='sub';bx.appendChild(sub);}
    sub.textContent=names.join('+');}
  function overlaps(){document.querySelectorAll('.plot').forEach(function(pl){pl.querySelectorAll('.bx.cxl,.bx.park').forEach(function(b){b.classList.remove('ov');});var bs=[].slice.call(pl.querySelectorAll('.bx:not(.cxl):not(.park)'));
    bs.forEach(function(b){b.classList.remove('ov');});
    bs.forEach(function(a,i){var ar=a.getBoundingClientRect(),r0=+a.getAttribute('data-r'),s0=+a.getAttribute('data-s');
      bs.slice(i+1).forEach(function(b){var br=b.getBoundingClientRect(),r1=+b.getAttribute('data-r'),s1=+b.getAttribute('data-s');
        if(r0<r1+s1&&r1<r0+s0&&ar.left<br.right-2&&br.left<ar.right-2){a.classList.add('ov');b.classList.add('ov');}});});});}
  function edited(){var u=document.getElementById('undoBtn');if(u)u.style.display='';
    var m=document.querySelector('.meta');if(m&&!document.querySelector('.edn')){var e=document.createElement('div');e.className='edn';e.textContent='※ 手で動かした枠があります（黄色の点線）。動かした席は保存されます。下の来店人数の行は動かす前の数です。食べログ側の席は変わっていません。';m.parentNode.insertBefore(e,m.nextSibling);}}
  function follow(){if(!cur||!cur.moved)return;cur.bx.style.transform='translateY('+(lastY+window.scrollY-cur.py)+'px)';}



  // ===== ダブり探し: 同じ席で時間が重なっている組を見つけて、空き席・入れ替えの案を出す =====
  function dupInfo(){var m={};uniqBoxes().forEach(function(b){if(b.classList.contains('cxl')||b.classList.contains('park'))return;var id=b.getAttribute('data-id');
      m[id]={id:id,b:b,a:+b.getAttribute('data-a'),e:+b.getAttribute('data-b'),n:+b.getAttribute('data-p')||1,s:seatsOf(id),arr:b.classList.contains('arr')};});return m;}
  function dupList(){var m=dupInfo(),ids=Object.keys(m),out=[];
    for(var i=0;i<ids.length;i++)for(var j=i+1;j<ids.length;j++){var x=m[ids[i]],y=m[ids[j]];if(!(x.a<y.e&&y.a<x.e))continue;
      var sh=x.s.filter(function(q){return y.s.indexOf(q)>=0&&q!=='C0';});if(sh.length)out.push({x:x,y:y,sh:sh});}
    return out;}
  function freeFor(m,seats,a,e,ign){return Object.keys(m).every(function(k){var o=m[k];if(ign.indexOf(k)>=0)return true;if(!(o.a<e&&a<o.e))return true;return !o.s.some(function(q){return seats.indexOf(q)>=0;});});}
  function dupCands(m,x,ign){var isC=x.s.length&&x.s.every(function(q){return /^C/.test(q);}),out=[];
    if(isC){var rows=[];for(var i=1;i<=20;i++)rows.push('C'+i);var need=Math.max(x.s.length,1);
      for(var st=0;st+need<=rows.length;st++){var c=rows.slice(st,st+need);if(c.join()===x.s.join())continue;if(!freeFor(m,c,x.a,x.e,ign))continue;out.push({s:c,sc:(need>=2&&st%2===0?0:need>=2?2:1)});}
      out.sort(function(p,q){return p.sc-q.sc;});}
    else if(x.s.length===1){var all=[];document.querySelectorAll('.plot').forEach(function(pl){if(pl.classList.contains('pc'))return;rowsOf(pl).forEach(function(r){all.push(r);});});
      all.forEach(function(r){if(r===x.s[0]||capOf(r)<x.n)return;if(!freeFor(m,[r],x.a,x.e,ign))return;out.push({s:[r],sc:capOf(r)-x.n+(/^個室/.test(r)?3:0)});});
      out.sort(function(p,q){return p.sc-q.sc;});}
    return out.slice(0,2);}
  function dupSwaps(m,x,y){var out=[];Object.keys(m).forEach(function(k){var z=m[k];if(k===x.id||k===y.id||z.arr)return;if(z.s.length!==y.s.length)return;
      var yc=/^C/.test(y.s[0]),zc=/^C/.test(z.s[0]);if(yc!==zc)return;if(!yc&&capOf(z.s[0])<y.n)return;if(!yc&&capOf(y.s[0])<z.n)return;
      if(freeFor(m,z.s,y.a,y.e,[y.id,z.id])&&freeFor(m,y.s,z.a,z.e,[y.id,z.id,x.id])&&!(z.a<x.e&&x.a<z.e&&z.s.some(function(q){return x.s.indexOf(q)>=0;})))out.push(z);});
    return out.slice(0,1);}
  function soonFree(m,o){var dur=Math.max(30,o.e-o.a),cs=o.b.getAttribute('data-cs')||'',c0=o.s.length&&o.s.every(function(q){return /^C/.test(q);}),rowsC=[],rowsT=[],sets=[],res=[],used={},out=[];
    document.querySelectorAll('.plot').forEach(function(pl){rowsOf(pl).forEach(function(r){if(r==='C0')return;if(pl.classList.contains('pc'))rowsC.push(r);else rowsT.push(r);});});
    var wantC=/カウンター/.test(cs)||(!/テーブル|個室/.test(cs)&&c0),wantT=/テーブル|個室/.test(cs)||(!/カウンター/.test(cs)&&!c0);if(!cs&&!o.s.length){wantC=true;wantT=true;}
    if(wantC)for(var st=0;st+o.n<=rowsC.length;st++){if(o.n>=2&&st%2)continue;sets.push(rowsC.slice(st,st+o.n));}
    if(wantT){rowsT.forEach(function(r){if(capOf(r)>=o.n)sets.push([r]);});if(o.n>=5&&o.n<=6)sets.push(['T7','T18']);if(o.n>=7&&o.n<=8)sets.push(['T6','T7','T18']);}
    sets.forEach(function(c){if(!c.every(function(q){return rowsC.indexOf(q)>=0||rowsT.indexOf(q)>=0;}))return;var t=o.a;
      for(var g=0;g<8&&t<o.a+180;g++){var hit=Object.keys(m).filter(function(k){var x=m[k];return k!==o.id&&x.a<t+dur&&t<x.e&&x.s.some(function(q){return c.indexOf(q)>=0;});});
        if(!hit.length){res.push({c:c,t:t,w:c.reduce(function(s2,q){return s2+(/^C/.test(q)?1:capOf(q));},0)-o.n});return;}
        t=Math.max.apply(null,hit.map(function(k){return m[k].e;}));}});
    res.sort(function(p,q){return p.t-q.t||p.w-q.w;});res.forEach(function(r){if(out.length<2&&!used[r.c.join()]){used[r.c.join()]=1;out.push(r);}});return out;}
  function shortList(){var m=dupInfo(),out=[],seen={},td=isToday(),nw=nowM(),live=function(o){return !o.arr&&(!td||o.e>nw);};
    dupList().forEach(function(d){var x=d.x,y=d.y,mvF=(y.arr&&!x.arr)||(!x.arr&&x.a>y.a)?[x,y]:[y,x];
      if(mvF.some(function(o){return !o.arr&&dupCands(m,o,[o.id]).length;})||dupSwaps(m,mvF[1],mvF[0]).length)return;
      var o=mvF[0];if(!live(o)||seen[o.id])return;seen[o.id]=1;out.push({o:o,why:'席が足りない'});});
    uniqBoxes().forEach(function(b){if(b.classList.contains('cxl'))return;var id=b.getAttribute('data-id');if(seen[id])return;
      var o={id:id,b:b,a:+b.getAttribute('data-a'),e:+b.getAttribute('data-b'),n:+b.getAttribute('data-p')||1,s:seatsOf(id),arr:b.classList.contains('arr')};if(!live(o))return;
      if(b.classList.contains('park')){seen[id]=1;out.push({o:o,why:'一時保管'});}else if(o.s.indexOf('C0')>=0){seen[id]=1;out.push({o:o,why:'非常席'});}});
    out.forEach(function(p){p.fr=soonFree(m,p.o);});return out.sort(function(p,q){return p.o.a-q.o.a;});}
  function dupMove(id,seats){var b=boxesOf(id)[0];if(!b)return;snap();render(id,seats);edited();overlaps();if(typeof arrPaint==='function')arrPaint();trayPaint();}
  function dupOpen(){var old=document.getElementById('sp');if(old)old.parentNode.removeChild(old);
    var e=function(v){return String(v).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
    var m=dupInfo(),L=dupList(),acts=[],h='<div class="cd du"><h3>🔍 ダブり探し</h3>';
    function nm(o){return e(o.b.getAttribute('data-fn')||'')+' 様 '+o.n+'名 '+hm(o.a)+'〜'+hm(o.e);}
    if(!L.length)h+='<p>ダブっている席はありません。</p>';
    else h+='<p class="sm">同じ席で時間が重なっている組が '+L.length+'件 あります。緑のボタンで空いている席へ動かします。</p>';
    L.forEach(function(d){var x=d.x,y=d.y;
      // 来店済み・先に来る方を残し、もう一方を動かす案を先に出す
      var mvF=(y.arr&&!x.arr)||(!x.arr&&x.a>y.a)?[x,y]:[y,x];
      h+='<div class="it"><b>'+e(d.sh.join('+'))+'</b> がダブっています<br>・'+nm(x)+'（'+e(x.s.join('+'))+'）<br>・'+nm(y)+'（'+e(y.s.join('+'))+'）<div class="sg">';var any=0;
      mvF.forEach(function(o){if(o.arr)return;dupCands(m,o,[o.id]).forEach(function(c){acts.push({id:o.id,s:c.s});any=1;h+='<button data-a="'+(acts.length-1)+'">'+e((o.b.getAttribute('data-fn')||'').split(' ')[0])+' 様 → '+e(c.s.join('+'))+' が空いています　動かす</button>';});});
      if(!any){var o2=mvF[0];dupSwaps(m,mvF[1],o2).forEach(function(z){acts.push({id:o2.id,s:z.s,sw:z.id,ss:o2.s});any=1;h+='<button class="sw" data-a="'+(acts.length-1)+'">入れ替え：'+e((o2.b.getAttribute('data-fn')||'').split(' ')[0])+' 様 ⇄ '+e((z.b.getAttribute('data-fn')||'').split(' ')[0])+' 様（'+e(z.s.join('+'))+'）</button>';});}
      h+='</div>'+(any?'':'<div class="no">空いている席が見つかりません。時間変更か一時保管で調整してください。</div>')+'</div>';});
    h+='<div class="ft"><button class="cx">とじる</button></div></div>';
    var sp=document.createElement('div');sp.id='sp';sp.dataset.t=Date.now();sp.innerHTML=h;document.body.appendChild(sp);
    sp.addEventListener('click',function(ev){var t=ev.target.closest('button');if(ev.target===sp&&Date.now()-sp.dataset.t<600)return;if(ev.target===sp||(t&&t.classList.contains('cx'))){sp.parentNode.removeChild(sp);return;}if(!t)return;
      var a=acts[+t.getAttribute('data-a')];if(!a)return;sp.parentNode.removeChild(sp);
      if(a.sw){snap();render(a.id,a.s);render(a.sw,a.ss);edited();overlaps();if(typeof arrPaint==='function')arrPaint();trayPaint();}else dupMove(a.id,a.s);
      setTimeout(function(){if(dupList().length)dupOpen();},120);});}
  // ===== ＋新規のお客さん: 整理表の中で枠を足す（食べログには入らない・共有中はほかのタブレットにも出る） =====
  var ADDK='seiri-add-'+DATE;
  function addGet(){return lsGet(ADDK,{})||{};}
  function manIdOf(k){var a=addGet(),r=null;Object.keys(a).forEach(function(i){var x=a[i];if(x&&(x.from+'|'+x.name+'|'+x.n)===k)r=i;});return r;}
  function manPaint(){document.querySelectorAll('.plot .bx').forEach(function(b){if(manIdOf(b.getAttribute('data-k'))){b.classList.add('nw','man');b.classList.remove('ed');}});}
  manPaint();
  function addOpen(){var old=document.getElementById('sp');if(old)old.parentNode.removeChild(old);
    var now=jstNow(),st=isToday()?Math.ceil(now.m/15)*15:(T0+60);if(st<T0)st=T0;if(st>T1-30)st=T1-30;
    var opts='';for(var m=T0;m<T1;m+=15)opts+='<option value="'+m+'"'+(m===st?' selected':'')+'>'+hm(m)+'</option>';
    var groups=[];document.querySelectorAll('.plot').forEach(function(pl){groups.push({lab:pl.classList.contains('pc')?'カウンター':'テーブル・個室',rows:rowsOf(pl)});});
    var sp=document.createElement('div');sp.id='sp';sp.dataset.t=Date.now();var n=2,sel=[];
    var h='<div class="cd ad"><h3>＋新規のお客さん</h3><p class="sm">整理表にだけ枠を足します（食べログノートには入りません）。共有中のタブレットにも出ます。</p>'
      +'<button class="h1b">⏱ 1時間枠（時間・人数・席を押すだけ）</button>'
      +'<div class="hq"><label>何時の枠？（60分）</label><div class="hqb">'+(function(){var o='';for(var m=T0;m<=T1-60;m+=30)o+='<button class="hqt'+(m===st?' on':'')+'" data-m="'+m+'">'+hm(m)+'</button>';return o;})()+'</div></div>'
      +'<div class="nmw"><label>お名前</label><input id="adN" value="" placeholder="お名前（例：やまだ）" autocomplete="off">'
      +'<label>メモ</label><input id="adM" value="" placeholder="例：電話予約・誕生日・子ども椅子" autocomplete="off"></div>'
      +'<label>人数</label><div class="nb">'+[1,2,3,4,5,6,7,8].map(function(i){return '<button class="np'+(i===n?' on':'')+'" data-n="'+i+'">'+i+'名</button>';}).join('')+'</div>'
      +'<div class="row2"><div><label>来店時刻</label><select id="adA">'+opts+'</select></div><div><label>いる時間</label><select id="adL"><option value="60">60分</option><option value="90" selected>90分</option><option value="120">120分</option></select></div></div>'
      +'<label>席（タップで選ぶ・いくつでも。点線は同じ時間に別の予約）</label>';
    groups.forEach(function(g){h+='<div class="gl">'+g.lab+'</div><div class="gs">';g.rows.forEach(function(r){h+='<button class="st" data-n="'+r.replace(/"/g,'&quot;')+'">'+r+'<small></small></button>';});h+='</div>';});
    h+='<div class="now"></div><div class="ft"><button class="cx">やめる</button><button class="ok">この枠を足す</button></div></div>';
    sp.innerHTML=h;document.body.appendChild(sp);
    function span(){var a=+sp.querySelector('#adA').value;return [a,Math.min(T1,a+ +sp.querySelector('#adL').value)];}
    function paint(){var t=span(),bz={};document.querySelectorAll('.plot .bx').forEach(function(o){if(o.classList.contains('cxl')||o.classList.contains('park'))return;var oa=+o.getAttribute('data-a'),oe=+o.getAttribute('data-b');
        if(oa<t[1]&&t[0]<oe){var nm=(o.querySelector('.nm')||{}).textContent||'';seatsOfBox(o).forEach(function(x){bz[x]=nm;});}});
      [].forEach.call(sp.querySelectorAll('.st'),function(b){var r=b.getAttribute('data-n');b.classList.toggle('on',sel.indexOf(r)>=0);b.classList.toggle('bz',!!bz[r]&&sel.indexOf(r)<0);b.querySelector('small').textContent=bz[r]||'';});
      [].forEach.call(sp.querySelectorAll('.np'),function(b){b.classList.toggle('on',+b.getAttribute('data-n')===n);});
      sp.querySelector('.now').textContent='えらんだ席: '+(sel.length?sel.join('+'):'なし')+'　'+hm(t[0])+'〜'+hm(t[1])+'　'+n+'名';}
    paint();sp.querySelector('#adA').onchange=paint;sp.querySelector('#adL').onchange=paint;
    sp.addEventListener('click',function(ev){var t=ev.target.closest('button');if(ev.target===sp&&Date.now()-sp.dataset.t<600)return;if(ev.target===sp||(t&&t.classList.contains('cx'))){sp.parentNode.removeChild(sp);return;}if(!t)return;
      if(t.classList.contains('np')){n=+t.getAttribute('data-n');paint();return;}
      if(t.classList.contains('h1b')){sp.classList.add('h1');sp.querySelector('#adL').value='60';var a0=sp.querySelector('#adA');a0.value=String(Math.min(+a0.value,T1-60));[].forEach.call(sp.querySelectorAll('.hqt'),function(x){x.classList.toggle('on',x.getAttribute('data-m')===a0.value);});paint();return;}
      if(t.classList.contains('hqt')){sp.querySelector('#adA').value=t.getAttribute('data-m');[].forEach.call(sp.querySelectorAll('.hqt'),function(x){x.classList.toggle('on',x===t);});paint();return;}
      if(t.classList.contains('st')){var r=t.getAttribute('data-n'),i=sel.indexOf(r);if(i>=0)sel.splice(i,1);else sel.push(r);paint();return;}
      if(t.classList.contains('ok')){if(!sel.length){alert('席を1つ以上えらんでください');return;}
        var all=[];groups.forEach(function(g){g.rows.forEach(function(r){if(sel.indexOf(r)>=0)all.push(r);});});
        var tt=span();if(!capOk(all,n))return;if(!clashOk(clashes('',all,tt[0],tt[1])))return;
        var nm=(sp.querySelector('#adN').value||'').replace(/\\s+/g,' ').trim()||(sp.classList.contains('h1')?'1時間枠':'新規'),a=addGet(),fr=hm(tt[0])+':00',base=nm,c=2,keys={};
        uniqBoxes().forEach(function(b){keys[b.getAttribute('data-k')]=1;});while(keys[fr+'|'+nm+'|'+n]){nm=base+c;c++;}
        var id='m'+Date.now().toString(36),before=items();a[id]={from:fr,to:hm(tt[1])+':00',name:nm,n:n,seats:all};var mm=(sp.querySelector('#adM').value||'').trim();if(mm)a[id].memo=mm;lsSet(ADDK,a);
        var mv=lsGet(MKEY,{});mv[fr+'|'+nm+'|'+n]=all.slice().sort();lsSet(MKEY,mv);
        UNDO.push({b:before,a:items()});if(UNDO.length>20)UNDO.shift();sp.parentNode.removeChild(sp);
        shPush();if(window.__seiriRedraw)window.__seiriRedraw();}});}
  document.getElementById('addBtn').onclick=addOpen;
  function addEdit(k){var id=manIdOf(k);if(!id)return;var a=addGet(),x=a[id];if(!x)return;
    var nn=window.prompt('お名前',x.dn||x.name||'');if(nn===null)return;var mm=window.prompt('メモ（例：電話予約・誕生日・子ども椅子）',x.memo||'');if(mm===null)return;
    var before=items();nn=nn.replace(/\\s+/g,' ').trim();mm=mm.trim();if(nn&&nn!==x.name)x.dn=nn;else delete x.dn;if(mm)x.memo=mm;else delete x.memo;a[id]=x;lsSet(ADDK,a);
    UNDO.push({b:before,a:items()});if(UNDO.length>20)UNDO.shift();shPush();if(window.__seiriRedraw)window.__seiriRedraw();}
  function addDel(k,nm){var id=manIdOf(k);if(!id)return;if(!confirm(nm+' 様の枠を消しますか？（整理表で足した枠です）'))return;
    var before=items(),a=addGet();delete a[id];lsSet(ADDK,a);var mv=lsGet(MKEY,{});delete mv[k];lsSet(MKEY,mv);
    UNDO.push({b:before,a:items()});shPush();if(window.__seiriRedraw)window.__seiriRedraw();}
  // 名前を押したとき: 来店チェック／席を変える
  var ELKEY='seiri-el-'+DATE;function elGet(){return lsGet(ELKEY,{});}
  function elPaint(){var o=elGet();document.querySelectorAll('.plot .bx').forEach(function(b){var v=o[b.getAttribute('data-k')],on=!!v,t=b.querySelector('.elb');b.classList.toggle('el',on);
    if(on&&!t){t=document.createElement('span');t.className='elb';var nm=b.querySelector('.nm');if(nm&&nm.nextSibling)b.insertBefore(t,nm.nextSibling);else b.appendChild(t);}if(t){if(on)t.textContent='☎入電';else t.parentNode.removeChild(t);}});}
  var VPKEY='seiri-vip-'+DATE;function vpGet(){return lsGet(VPKEY,{});}
  function vpPaint(){var o=vpGet();document.querySelectorAll('.plot .bx').forEach(function(b){var v=o[b.getAttribute('data-k')],on=!!v,t=b.querySelector('.vpb');b.classList.toggle('vip',on);
    if(on&&!t){t=document.createElement('span');t.className='vpb';var nm=b.querySelector('.nm');if(nm&&nm.nextSibling)b.insertBefore(t,nm.nextSibling);else b.appendChild(t);}if(t){if(on)t.textContent='★';else t.parentNode.removeChild(t);}});}
  var WMKEY='seiri-wm-'+DATE;function wmGet(){return lsGet(WMKEY,{});}
  function wmPaint(){var o=wmGet();document.querySelectorAll('.plot .bx').forEach(function(b){var v=o[b.getAttribute('data-k')],t=b.querySelector('.wmb');
    if(v&&!t){t=document.createElement('span');t.className='wmb';var pp=b.querySelector('.pp');if(pp&&pp.nextSibling)b.insertBefore(t,pp.nextSibling);else b.appendChild(t);}if(t){if(v)t.textContent='📝';else t.parentNode.removeChild(t);}});}
  // メニューを開いている組の枠を全部光らせる（離れた席をつないで使う組がわかるように）
  setInterval(function(){if(!document.getElementById('sp'))document.querySelectorAll('.bx.hl').forEach(function(b){b.classList.remove('hl');});},400);
  var AKEY='seiri-arr-'+DATE;
  function arrList(){try{return JSON.parse(localStorage.getItem(AKEY)||'[]');}catch(e){return window.__seiriArr||[];}}
  function arrSave(a){window.__seiriArr=a;try{localStorage.setItem(AKEY,JSON.stringify(a));}catch(e){}}
  function csKind(n){return /^C\\d+$/.test(n)?'C':/個室/.test(n)?'K':'T';}
  function csPaint(){var done={};document.querySelectorAll('.plot .bx[data-cs]').forEach(function(b){var cs=b.getAttribute('data-cs'),id=b.getAttribute('data-id');if(!cs||b.classList.contains('park')){b.classList.remove('csx');return;}
    if(!(id in done)){var want=/カウンター/.test(cs)?'C':/個室/.test(cs)?'K':/テーブル/.test(cs)?'T':'';var ss=seatsOf(id);done[id]=!!want&&ss.length>0&&ss.some(function(n){return csKind(n)!==want;});}
    b.classList.toggle('csx',done[id]);});}
  function arrPaint(){csPaint();elPaint();vpPaint();wmPaint();var a=arrList();document.querySelectorAll('.plot .bx').forEach(function(b){b.classList.toggle('arr',a.indexOf(b.getAttribute('data-k'))>=0);});}
  arrPaint();

  // 確定: 今の席をこのiPadに保存し、開き直しても自動更新でも同じ並びにする
  var FKEY='seiri-fix-'+DATE;
  function fixGet(){try{return JSON.parse(localStorage.getItem(FKEY)||'null');}catch(e){return window.__seiriFix||null;}}
  function fixSet(v){window.__seiriFix=v;try{if(v)localStorage.setItem(FKEY,JSON.stringify(v));else localStorage.removeItem(FKEY);}catch(e){}}
  function allIds(){var o={};document.querySelectorAll('.plot .bx').forEach(function(b){o[b.getAttribute('data-id')]=b.getAttribute('data-k');});return o;}
  function rearm(){if(!window.__seiriGo)return;clearTimeout(window.__seiriTimer);window.__seiriTimer=setTimeout(function(){window.__seiriAuto=true;window.__seiriGo(DATE);},300000);}
  function fixUi(){var f=fixGet(),n=document.getElementById('fixNote'),u=document.getElementById('unfixBtn'),b=document.getElementById('fixBtn');
    if(n)n.textContent=f?'確定済み（'+f.at+'）':'';if(u)u.style.display=f?'':'none';if(b)b.textContent=f?'今の席で確定し直す':'この席で確定';}
  // 最初に組んだ席（動かしたかどうかの見比べ用）
  var BASE={};document.querySelectorAll('.plot .bx').forEach(function(b){var k=b.getAttribute('data-k');if(!BASE[k])BASE[k]=seatsOf(b.getAttribute('data-id')).slice().sort();});
  (function applyFix(){var f=fixGet();if(!f||!f.seats)return;var ids=allIds(),changed=0;
    Object.keys(ids).forEach(function(id){var k=ids[id],want=f.seats[k];if(!want)return;
      if(seatsOf(id).slice().sort().join()!==want.slice().sort().join()){render(id,want);changed++;}});
    document.querySelectorAll('.plot .bx.ed').forEach(function(b){b.classList.remove('ed');});
    var news=Object.keys(ids).filter(function(id){return !f.seats[ids[id]];}).length;
    overlaps();
    var m=document.querySelector('.meta');if(m){var e=document.createElement('div');e.className='edn';e.textContent='※ '+f.at+' に確定した席で表示しています。食べログ側の席は変わっていません。';m.parentNode.insertBefore(e,m.nextSibling);}})();
  fixUi();
  // 動かした席・一時置きを保存（開き直し・自動更新・ほかのタブレットでも同じにする）
  var MKEY='seiri-mv-'+DATE,PKEY='seiri-pk-'+DATE;
  function idOfK(k){var bs=document.querySelectorAll('.plot .bx');for(var i=0;i<bs.length;i++)if(bs[i].getAttribute('data-k')===k)return bs[i].getAttribute('data-id');return null;}
  (function applyMoves(){var mv=lsGet(MKEY,{}),pk=lsGet(PKEY,[]),n=0;
    Object.keys(mv).forEach(function(k){var id=idOfK(k);if(id&&mv[k]&&mv[k].length&&seatsOf(id).slice().sort().join()!==mv[k].slice().sort().join()){render(id,mv[k]);n++;}});
    pk.forEach(function(k){var id=idOfK(k);if(id)boxesOf(id).forEach(function(b){b.classList.add('park');});});
    if(n||pk.length){overlaps();setTimeout(trayPaint,0);}})();
  // 確定のあとに入った予約: 確定した並びは動かさず、空いている席へ入れる（空きがなければ一時置き）。「新」の印をつける
  (function placeNew(){var f=fixGet();if(!f||!f.seats)return;f.nw=f.nw||{};var mv=lsGet(MKEY,{}),pk=lsGet(PKEY,[]),cx=cxList(),ch=0;
    var rowsC=[],rowsT=[];document.querySelectorAll('.plot').forEach(function(pl){if(pl.classList.contains('pc'))rowsC=rowsC.concat(rowsOf(pl));else rowsT=rowsT.concat(rowsOf(pl));});
    var T2=['T1','T2','T3','T4','T5','T6','T7','T8','T9'],T4=['T10','T11','T12','T13','T14','T15','T16','T17','T18'],BLOCKS=[['T1','T2','T3','T4'],['T5','T6','T7']];
    var news=uniqBoxes().filter(function(b){var k=b.getAttribute('data-k');return !f.seats[k]&&!mv[k]&&pk.indexOf(k)<0&&cx.indexOf(k)<0;})
      .sort(function(x,y){return (+y.getAttribute('data-p'))-(+x.getAttribute('data-p'))||(+x.getAttribute('data-a'))-(+y.getAttribute('data-a'));});
    var wait={};news.forEach(function(b){wait[b.getAttribute('data-id')]=1;});
    news.forEach(function(b){var id=b.getAttribute('data-id'),k=b.getAttribute('data-k'),a=+b.getAttribute('data-a'),e=+b.getAttribute('data-b'),n=+b.getAttribute('data-p')||1,cur0=seatsOf(id);delete wait[id];
      var bz={};document.querySelectorAll('.plot .bx').forEach(function(o){var oi=o.getAttribute('data-id');if(oi===id||wait[oi]||o.classList.contains('cxl')||o.classList.contains('park'))return;var oa=+o.getAttribute('data-a'),oe=+o.getAttribute('data-b');if(oa<e&&a<oe)seatsOfBox(o).forEach(function(x){bz[x]=1;});});
      var ok=function(x){return !bz[x]&&BLK.indexOf(x)<0&&rowsC.concat(rowsT).indexOf(x)>=0;};
      var q=b.getAttribute('data-q')||'',isC=cur0.every(function(x){return rowsC.indexOf(x)>=0;}),wantC=/カウンター/.test(q)&&!/テーブル/.test(q),want=null;
      var allT2=cur0.length&&cur0.every(function(x){return T2.indexOf(x)>=0;}),enough=isC?cur0.length>=n:cur0.reduce(function(t,x){return t+capOf(x);},0)>=n;
      if(cur0.length&&enough&&cur0.every(function(x){return !bz[x];}))want=cur0;
      if(!want&&!isC&&allT2&&(cur0.length>1||n>2)){var L=Math.max(cur0.length,Math.ceil(n/2));BLOCKS.forEach(function(bl){for(var st=0;!want&&st+L<=bl.length;st++){var c=bl.slice(st,st+L);if(c.every(ok))want=c;}});}
      if(!want&&n<=4&&(!isC||(C2T==='want'&&/テーブル/.test(q)))){var pool=n<=2?T2.concat(T4):n===3?T4.concat(['T8']):T4;for(var i=0;i<pool.length;i++)if(ok(pool[i])){want=[pool[i]];break;}
        if(!want&&n>2){var L2=Math.ceil(n/2);BLOCKS.forEach(function(bl){for(var st=0;!want&&st+L2<=bl.length;st++){var c=bl.slice(st,st+L2);if(c.every(ok))want=c;}});}}
      if(!want&&!isC&&n>=7&&n<=8&&ok('T6')&&ok('T7')&&ok('T18'))want=['T6','T7','T18'];
      if(!want&&!isC&&n===5&&ok('T18'))want=ok('T7')?['T7','T18']:['T18'];
      if(!want&&!isC&&n===5){var P5=['T16','T17'];for(var i5=0;i5<P5.length;i5++)if(ok(P5[i5])){want=[P5[i5]];break;}}
      if(!want&&!isC&&n===6&&ok('T7')&&ok('T18'))want=['T7','T18'];
      if(!want&&!isC&&n>=6&&n<=8){var P6=['T10','T11','T12','T13','T14','T15','T16','T17','T18'].filter(ok);if(P6.length>=2){for(var i6=0;!want&&i6+1<P6.length;i6++){if(+P6[i6+1].slice(1)===+P6[i6].slice(1)+1)want=[P6[i6],P6[i6+1]];}if(!want)want=[P6[0],P6[1]];}}
      if(!want&&isC){var need=Math.max(1,Math.min(n,rowsC.length)),best=null,o0=rowsC.indexOf(cur0[0]);
        for(var st=0;st+need<=rowsC.length;st++){var c=rowsC.slice(st,st+need);if(!c.every(ok))continue;
          var hn=+String(c[0]).slice(1),sc;
          if(hn>=1){var lastN=+String(c[need-1]).slice(1),pt=lastN%2?'C'+(lastN+1):'C'+(lastN-1);sc=need>=2?(hn%2?4:0)+(need%2&&ok(pt)?1:0):(ok(pt)||rowsC.indexOf(pt)<0?2:0)+(hn%2?1:0);}
          else sc=(st===0||ok(rowsC[st-1])?1:0)+(st+need===rowsC.length||ok(rowsC[st+need])?1:0);
          var d=o0>=0?Math.abs(st-o0):st;
          if(!best||sc>best.sc||(sc===best.sc&&d<best.d))best={c:c,sc:sc,d:d};}
        if(best)want=best.c;}
      f.nw[k]=1;ch++;
      if(want){if(want.slice().sort().join()!==cur0.slice().sort().join())render(id,want);f.seats[k]=want;}
      else{pk.push(k);boxesOf(id).forEach(function(x){x.classList.add('park');});}});
    if(ch){fixSet(f);lsSet(PKEY,pk);}
    var msg=[];Object.keys(f.nw).forEach(function(k){var id=idOfK(k);if(!id||cx.indexOf(k)>=0)return;var bs=boxesOf(id),b0=bs[0];bs.forEach(function(x){x.classList.add('nw');x.classList.remove('ed');});
      msg.push((b0.getAttribute('data-fn')||'')+' 様 '+(b0.getAttribute('data-p')||'')+'名 '+(b0.getAttribute('data-t')||'')+' → '+(b0.classList.contains('park')?'一時置き（空き席なし・下から席を選んでください）':seatsOf(id).join('+')));});
    if(msg.length){var m=document.querySelector('.meta');if(m){var el=document.createElement('div');el.className='nwn';el.innerHTML='🆕 確定のあとに入った予約（空いている席に入れました・オレンジの枠）<br>'+msg.map(function(t){return String(t).replace(/[&<>]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;'}[c];});}).join('<br>');m.parentNode.insertBefore(el,m.nextSibling);}}
    if(ch){overlaps();setTimeout(trayPaint,0);setTimeout(function(){if(typeof shPush==='function')shPush();},300);}})();
  // 画面を描いたときの席と一時置きを覚えておく。保存するときは、それから変わった組だけを書き換える
  // （ほかのタブレットで動かされて、まだ描き直していない組を、古い画面の席で上書きしないため）
  var DRAWN={},DPK={};function drawnSet(){DRAWN={};DPK={};uniqBoxes().forEach(function(b){var k=b.getAttribute('data-k');DRAWN[k]=seatsOf(b.getAttribute('data-id')).slice().sort().join();if(b.classList.contains('park'))DPK[k]=1;});}drawnSet();
  function saveLocal(){var mv=lsGet(MKEY,{}),pk=lsGet(PKEY,[]);uniqBoxes().forEach(function(b){var k=b.getAttribute('data-k'),id=b.getAttribute('data-id'),cs=seatsOf(id).slice().sort(),pkd=b.classList.contains('park');
      if(DRAWN[k]!==cs.join()){if(BASE[k]&&cs.join()!==BASE[k].join())mv[k]=cs;else delete mv[k];DRAWN[k]=cs.join();}
      if(!!DPK[k]!==pkd){var i=pk.indexOf(k);if(pkd&&i<0)pk.push(k);if(!pkd&&i>=0)pk.splice(i,1);if(pkd)DPK[k]=1;else delete DPK[k];}});
    lsSet(MKEY,mv);lsSet(PKEY,pk);}
  (function(){var u=document.getElementById('undoBtn');if(u)u.onclick=function(){if(!confirm('手で動かした席と一時置きを、ぜんぶ元に戻しますか？'))return;var b=items();lsSet(MKEY,{});lsSet(PKEY,[]);UNDO.push({b:b,a:items()});shPush();if(window.__seiriRedraw)window.__seiriRedraw();else location.reload();};
    if(Object.keys(lsGet(MKEY,{})).length||lsGet(PKEY,[]).length)u.style.display='';})();
  document.getElementById('fixBtn').onclick=function(){var ids=allIds(),seats={};Object.keys(ids).forEach(function(id){seats[ids[id]]=seatsOf(id);});
    var d=new Date(Date.now()+9*3600e3);fixSet({at:(d.getUTCMonth()+1)+'/'+d.getUTCDate()+' '+d.getUTCHours()+':'+String(d.getUTCMinutes()).padStart(2,'0'),seats:seats});
    document.querySelectorAll('.plot .bx.ed').forEach(function(b){b.classList.remove('ed');});var x=document.querySelector('.edn');if(x)x.parentNode.removeChild(x);
    var u=document.getElementById('undoBtn');if(u)u.style.display='none';fixUi();rearm();saveLocal();shPush();alert('この席で確定しました。閉じて開き直しても、この並びで出ます'+(shPin()?'（共有中のタブレットすべて）':'（このiPadだけ）')+'。');};
  document.getElementById('unfixBtn').onclick=function(){if(!confirm('確定をやめて、席を最初から組み直しますか？'))return;fixSet(null);lsSet(MKEY,{});lsSet(PKEY,[]);shPush(function(){if(window.__seiriRedraw)window.__seiriRedraw();else if(window.__seiriGo)window.__seiriGo(DATE);else location.reload();});return;if(window.__seiriGo)window.__seiriGo(DATE);else location.reload();};
  // ===== ✨ 最適な配席にする: 全員が入るきれいな並びを組み直して、そのまま確定（12/27 工藤さん）=====
  var OPT=${seiriOpt.toString()};
  document.getElementById('optBtn').onclick=function(){
    if(!confirm('全員が入るように、席をいちばんきれいな並びに組み直して確定します。\\n来店済みの組と、もう時間が始まっている組は動かしません。\\nよろしいですか？'))return;
    var ob=this;ob.disabled=true;ob.textContent='組み直し中…';setTimeout(function(){try{optRun();}finally{ob.disabled=false;ob.textContent='✨ 最適な配席にする';}},40);};
  function optRun(){
    var names=[];document.querySelectorAll('.plot').forEach(function(pl){rowsOf(pl).forEach(function(n){if(n!=='C0'&&names.indexOf(n)<0)names.push(n);});});
    var arr=arrList(),cx=cxList(),td=isToday(),now=nowM(),list=[],byK={},f0=fixGet(),hands=[];
    uniqBoxes().forEach(function(b){var k=b.getAttribute('data-k'),id=b.getAttribute('data-id');if(cx.indexOf(k)>=0||b.classList.contains('cxl'))return;
      var a=+b.getAttribute('data-a'),e=+b.getAttribute('data-b');byK[k]={id:id,b:b};
      var hand=!!(f0&&f0.seats&&f0.seats[k])&&!b.classList.contains('park')&&seatsOf(id).length>0&&seatsOf(id).slice().sort().join()!==f0.seats[k].slice().sort().join();
      if(hand&&arr.indexOf(k)<0&&!(td&&a<=now))hands.push(k);
      list.push({k:k,a:a,e:e,n:+b.getAttribute('data-p')||1,seats:seatsOf(id),cs:b.getAttribute('data-cs')||'',q:b.getAttribute('data-q')||'',fix:arr.indexOf(k)>=0||(td&&a<=now)||hand,soft:arr.indexOf(k)<0});});
    var r;try{r=OPT(list,names,{});}catch(err){alert('組み直しでエラーが出ました。今の並びのままです。\\n'+err);return;}
    snap();var n=0;
    list.forEach(function(x){var s=r.seats[x.k];if(!s||!s.length)return;var cur=seatsOf(byK[x.k].id);if(cur.slice().sort().join()!==s.slice().sort().join()||byK[x.k].b.classList.contains('park')){render(byK[x.k].id,s);n++;}});
    edited();overlaps();arrPaint();trayPaint();
    var ids=allIds(),seats={};Object.keys(ids).forEach(function(id){seats[ids[id]]=seatsOf(id);});
    var d=new Date(Date.now()+9*3600e3);fixSet({at:(d.getUTCMonth()+1)+'/'+d.getUTCDate()+' '+d.getUTCHours()+':'+String(d.getUTCMinutes()).padStart(2,'0'),seats:seats});
    document.querySelectorAll('.plot .bx.ed').forEach(function(b){b.classList.remove('ed');});var x=document.querySelector('.edn');if(x)x.parentNode.removeChild(x);
    var u=document.getElementById('undoBtn');if(u)u.style.display='none';fixUi();rearm();setTimeout(function(){saveLocal();shPush();},80);
    var nm=function(k){var b=byK[k]&&byK[k].b;return b?(b.getAttribute('data-fn')||'')+' 様 '+(b.getAttribute('data-p')||'')+'名 '+(b.getAttribute('data-t')||''):k;};
    var msg='最適な並びにして、確定しました（'+n+'組の席を動かしました）。';
    var hk=hands.filter(function(k){var s=r.seats[k],c=seatsOf(byK[k].id);return s&&s.slice().sort().join()===c.slice().sort().join();});
    if(hk.length)msg+='\\n\\n確定のあとに手で動かした組は、そのままにしました（'+hk.length+'組）。';
    if(r.toC.length)msg+='\\n\\nテーブルが満席なので、カウンターにした組:\\n'+r.toC.map(nm).join('\\n');
    if(r.noK&&r.noK.length)msg+='\\n\\n半個室の指定なのに、個室があいていなかった組（手で直してください）:\\n'+r.noK.map(nm).join('\\n');
    if(r.left.length)msg+='\\n\\n席が足りず入りきらなかった組（赤い枠・手で直してください）:\\n'+r.left.map(nm).join('\\n');
    alert(msg);}
  function openMenu(bx){var id=bx.getAttribute('data-id'),k=bx.getAttribute('data-k'),came=arrList().indexOf(k)>=0;
    var nm=bx.getAttribute('data-fn')||(bx.querySelector('.nm')||{}).textContent||'',p=+bx.getAttribute('data-p')||1,tt=bx.getAttribute('data-t')||'',q=bx.getAttribute('data-q')||'',tel=bx.getAttribute('data-tel')||'';
    var old=document.getElementById('sp');if(old)old.parentNode.removeChild(old);
    document.querySelectorAll('.bx.hl').forEach(function(x){x.classList.remove('hl');});if(boxesOf(id).length>1)boxesOf(id).forEach(function(x){x.classList.add('hl');});
    var sp=document.createElement('div');sp.id='sp';sp.dataset.t=Date.now();
    var e=function(x){return String(x).replace(/[&<>]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;'}[c];});};
    var tt2=String(tt).replace(/(\\d\\d:\\d\\d):\\d\\d/g,'$1');
    sp.innerHTML='<div class="cd mn"><h3>'+e(nm)+' 様　'+p+'名　'+e(tt2)+(tel?'　<span class="tl">📞 '+e(tel)+'</span>':'')+'</h3><p class="sm">席: '+e(seatsOf(id).join('+'))+(bx.getAttribute('data-cs')?'　<b style="color:'+(bx.classList.contains('csx')?'#d50000':'#333')+'">指定：'+e(bx.getAttribute('data-cs'))+(bx.classList.contains('csx')?'（ちがう席にいます）':'')+'</b>':'　指定なし')+(bx.getAttribute('data-ht')?'　<b style="color:#7b3fd1">ヒトサラから</b>':'')+(came?'　<b style="color:#1e7a3c">来店済み</b>':'')+'</p>'+(q?'<p class="sm" style="color:#c45a00">'+e(q)+'</p>':'')
      +(wmGet()[k]?'<p class="sm" style="font-weight:bold">📝 メモ：'+e(wmGet()[k])+'</p>':'')+(vpGet()[k]?'<p class="sm" style="color:#d4006a;font-weight:bold">★ 特別なお客さん：'+e(vpGet()[k])+'</p>':'')+(elGet()[k]?'<p class="sm" style="color:#0d47a1;font-weight:bold">☎ 入電あり：'+e(elGet()[k])+'（キャンセル・消すはできません）</p>':'')+'<div class="mb mg"><button class="arr1 '+(came?'':'ok')+'">'+(came?'来店を<br>取り消す':'ご来店')+'</button><button class="gone1">時間短縮<br>（帰った）</button>'+'<button class="tm1">時間変更</button>'+(tmGet()[k]?'<button class="tm0">予約どおりの<br>時間に戻す</button>':'')+'<button class="seat">席の変更</button><button class="park1">一時保管</button>'+(elGet()[k]?'<button class="el0" style="color:#0d47a1;border-color:#0d47a1">入電ありを<br>外す</button>':'<button class="el1" style="color:#0d47a1;border-color:#0d47a1">☎ 入電あり</button>')+(vpGet()[k]?'<button class="vp0" style="color:#d4006a;border-color:#d4006a">特別を<br>外す</button>':'<button class="vp1" style="color:#fff;background:linear-gradient(135deg,#ff1f7a,#ff8a00);border-color:#ffd700">★ 特別な<br>お客さん</button>')+(manIdOf(k)?'':'<button class="wm1">📝 メモ'+(wmGet()[k]?'を<br>直す':'を<br>書く')+'</button>')+(manIdOf(k)?'<button class="ed1">名前・メモ<br>を直す</button><button class="del1" style="color:#c00000;border-color:#c00000">この枠を<br>消す</button>':'')+'<button class="cx1" style="color:#c00000;border-color:#c00000">'+(cxList().indexOf(k)>=0?'キャンセルを<br>取り消す':'予約<br>キャンセル')+'</button><button class="cx">閉じる</button></div></div>';
    document.body.appendChild(sp);
    sp.addEventListener('click',function(ev){var t=ev.target.closest('button');if(ev.target===sp&&Date.now()-sp.dataset.t<600)return;
      if(ev.target===sp||(t&&t.classList.contains('cx'))){sp.parentNode.removeChild(sp);return;}if(!t)return;
      if(t.classList.contains('arr1')){snap();var a=arrList(),i=a.indexOf(k);if(i>=0)a.splice(i,1);else a.push(k);arrSave(a);arrPaint();sp.parentNode.removeChild(sp);return;}
      if(t.classList.contains('seat')){sp.parentNode.removeChild(sp);openPanel(bx);return;}
      if(t.classList.contains('gone1')){var d=new Date(Date.now()+9*3600e3),nw=d.getUTCHours()*60+d.getUTCMinutes();nw=Math.ceil(nw/5)*5;
        var a=+bx.getAttribute('data-a');if(nw<=a){alert('まだ来店時刻（'+hm(a)+'）より前です。時刻を選ぶときは「時間を変える」を使ってください。');return;}
        sp.parentNode.removeChild(sp);timeSet(id,k,a,nw,1);return;}
      if(t.classList.contains('tm1')){sp.parentNode.removeChild(sp);openTime(bx);return;}
      if(t.classList.contains('ext1')){var a2=+bx.getAttribute('data-a'),e2=Math.min(T1,+bx.getAttribute('data-b')+15);if(!clashOk(clashes(id,seatsOf(id),a2,e2)))return;sp.parentNode.removeChild(sp);timeSet(id,k,a2,e2,0);return;}
      if((t.classList.contains('del1')||(t.classList.contains('cx1')&&cxList().indexOf(k)<0))&&elGet()[k]){alert('入電ありの予約です（'+elGet()[k]+'）。キャンセル・消すはできません。\\n先に「入電ありを外す」を押してください。');return;}
      if(t.classList.contains('wm1')){var wv=window.prompt('メモ（ほかのタブレットにも出ます。空にすると消えます）',wmGet()[k]||'');if(wv===null)return;snap();var wo=wmGet();wv=String(wv).trim();if(wv)wo[k]=wv;else delete wo[k];lsSet(WMKEY,wo);wmPaint();sp.parentNode.removeChild(sp);return;}
      if(t.classList.contains('vp1')){var vv=window.prompt('特別なお客さんのメモ（例：オーナーのお知り合い）。空のままでもOK','');if(vv===null)return;snap();var vo=vpGet();vo[k]=String(vv).trim()||'特別なお客さん';lsSet(VPKEY,vo);vpPaint();sp.parentNode.removeChild(sp);return;}
      if(t.classList.contains('vp0')){if(!confirm('特別なお客さんの印を外しますか？'))return;snap();var vo2=vpGet();delete vo2[k];lsSet(VPKEY,vo2);vpPaint();sp.parentNode.removeChild(sp);return;}
      if(t.classList.contains('el1')){var v=window.prompt('入電の内容（例：15分遅れます）。空のままでもOK','');if(v===null)return;snap();var eo=elGet();eo[k]=String(v).trim()||'入電あり';lsSet(ELKEY,eo);elPaint();sp.parentNode.removeChild(sp);return;}
      if(t.classList.contains('el0')){if(!confirm('入電ありを外しますか？\\n外すとキャンセル・消すができるようになります。'))return;snap();var eo2=elGet();delete eo2[k];lsSet(ELKEY,eo2);elPaint();sp.parentNode.removeChild(sp);return;}
      if(t.classList.contains('del1')){sp.parentNode.removeChild(sp);addDel(k,nm);return;}
      if(t.classList.contains('ed1')){sp.parentNode.removeChild(sp);addEdit(k);return;}
      if(t.classList.contains('park1')){sp.parentNode.removeChild(sp);parkSet(id,true);return;}
      if(t.classList.contains('cx1')){var c=cxList(),j=c.indexOf(k);
        if(j<0){if(!confirm(nm+' 様（'+tt+'）をキャンセルにしますか？\\n赤い枠で残り、この席は空いている扱いになります。食べログの予約は変わりません。'))return;c.push(k);}else c.splice(j,1);
        snap();cxSave(c);cxPaint();sp.parentNode.removeChild(sp);overlaps();return;}
      if(t.classList.contains('tm0')){snap();var o=tmGet();delete o[k];tmSave(o);boxesOf(id).forEach(function(b){setBoxTime(b,+b.getAttribute('data-a0'),+b.getAttribute('data-b0'));b.classList.remove('gone','tm');});
        sp.parentNode.removeChild(sp);overlaps();return;}});}
  function timeSet(id,k,a,e,gone){snap();var o=tmGet();o[k]=[a,e,gone?1:0];tmSave(o);
    boxesOf(id).forEach(function(b){setBoxTime(b,a,e);b.classList.toggle('gone',!!gone);b.classList.add('tm');});overlaps();}
  function openTime(bx){var id=bx.getAttribute('data-id'),k=bx.getAttribute('data-k'),a=+bx.getAttribute('data-a'),e=+bx.getAttribute('data-b');
    var nm=bx.getAttribute('data-fn')||(bx.querySelector('.nm')||{}).textContent||'',p=+bx.getAttribute('data-p')||1,t0=bx.getAttribute('data-t0')||bx.getAttribute('data-t');
    var old=document.getElementById('sp');if(old)old.parentNode.removeChild(old);
    var sp=document.createElement('div');sp.id='sp';sp.dataset.t=Date.now();
    function opts(lo,hi,v){var h='';for(var m=lo;m<=hi;m+=15)h+='<option value="'+m+'"'+(m===v?' selected':'')+'>'+hm(m)+'</option>';if((v-lo)%15)h+='<option value="'+v+'" selected>'+hm(v)+'</option>';return h;}
    sp.innerHTML='<div class="cd mn"><h3>'+nm+' 様　'+p+'名</h3><p class="sm">予約: '+t0+'　15分きざみで選べます。整理表の中だけの変更で、食べログの予約は変わりません。</p>'
      +'<div class="tmr"><label>来店<select class="sa">'+opts(T0,T1-15,a)+'</select></label><label>お帰り<select class="se">'+opts(T0+15,T1,e)+'</select></label></div>'
      +'<div class="ft"><button class="cx">やめる</button><button class="ok">この時間にする</button></div></div>';
    document.body.appendChild(sp);
    sp.addEventListener('click',function(ev){var t=ev.target.closest('button');if(ev.target===sp&&Date.now()-sp.dataset.t<600)return;if(ev.target===sp||(t&&t.classList.contains('cx'))){sp.parentNode.removeChild(sp);return;}if(!t)return;
      if(t.classList.contains('ok')){var na=+sp.querySelector('.sa').value,ne=+sp.querySelector('.se').value;if(ne<=na){alert('お帰りは来店より後の時刻にしてください');return;}
        if(na===a&&ne===e){sp.parentNode.removeChild(sp);return;}if(!clashOk(clashes(id,seatsOf(id),na,ne)))return;sp.parentNode.removeChild(sp);timeSet(id,k,na,ne,0);}});}
  // タップで席を選び直す（複数の席も選べる）
  function boxesOf(id){return [].slice.call(document.querySelectorAll('.bx[data-id="'+id+'"]'));}
  function seatsOfBox(b){var pl=b.closest('.plot'),r=+b.getAttribute('data-r'),s=+b.getAttribute('data-s');return rowsOf(pl).slice(r,r+s);}
  function seatsOf(id){var out=[];boxesOf(id).forEach(function(b){seatsOfBox(b).forEach(function(n){if(out.indexOf(n)<0)out.push(n);});});return out;}
  function busyMap(bx){var a=+bx.getAttribute('data-a'),e=+bx.getAttribute('data-b'),id=bx.getAttribute('data-id'),m={};
    document.querySelectorAll('.plot .bx').forEach(function(o){if(o.getAttribute('data-id')===id||o.classList.contains('cxl')||o.classList.contains('park'))return;var oa=+o.getAttribute('data-a'),oe=+o.getAttribute('data-b');
      if(oa<e&&a<oe){var nm=(o.querySelector('.nm')||{}).textContent||'';seatsOfBox(o).forEach(function(n){m[n]=nm;});}});return m;}
  function render(id,seats){var old=boxesOf(id),tpl=old[0];if(!tpl)return;
    old.forEach(function(b){b.parentNode.removeChild(b);});
    document.querySelectorAll('.plot').forEach(function(pl){var rows=rowsOf(pl),idx=seats.map(function(n){return rows.indexOf(n);}).filter(function(i){return i>=0;}).sort(function(x,y){return x-y;});
      var runs=[];idx.forEach(function(i){var l=runs[runs.length-1];if(l&&l[0]+l[1]===i)l[1]++;else runs.push([i,1]);});
      runs.forEach(function(rn){var b=tpl.cloneNode(true);b.classList.remove('held','drag','ov','park');place(b,pl,rn[0],rn[1]);b.querySelector('.sub').textContent=seats.length>1?seats.join('+'):'';b.classList.add('ed');});});}
  // 重なった所をタップ: その位置の組をぜんぶ出して選ぶ
  function pickAt(bx,x,y){var pl=bx.closest('.plot'),hits=[].slice.call(pl.querySelectorAll('.bx:not(.park)')).filter(function(b){var r=b.getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;});
    var ids=[],list=[];hits.forEach(function(b){var i=b.getAttribute('data-id');if(ids.indexOf(i)<0){ids.push(i);list.push(b);}});
    if(list.length<2){openMenu(bx);return;}
    var old=document.getElementById('sp');if(old)old.parentNode.removeChild(old);
    var sp=document.createElement('div');sp.id='sp';sp.dataset.t=Date.now();
    var e=function(v){return String(v).replace(/[&<>]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;'}[c];});};
    sp.innerHTML='<div class="cd mn"><h3>どちらの組ですか？</h3><p class="sm">ここには'+list.length+'組が重なっています。</p><div class="mb">'+list.map(function(b,i){return '<button class="pk" data-i="'+i+'">'+e(b.getAttribute('data-fn')||'')+' 様　'+(b.getAttribute('data-p')||'')+'名　'+e(b.getAttribute('data-t')||'')+'　'+e(seatsOf(b.getAttribute('data-id')).join('+'))+'</button>';}).join('')+'<button class="cx">閉じる</button></div></div>';
    document.body.appendChild(sp);
    sp.addEventListener('click',function(ev){var t=ev.target.closest('button');if(ev.target===sp&&Date.now()-sp.dataset.t<600)return;if(ev.target===sp||(t&&t.classList.contains('cx'))){sp.parentNode.removeChild(sp);return;}if(!t)return;
      if(t.classList.contains('pk')){sp.parentNode.removeChild(sp);openMenu(list[+t.getAttribute('data-i')]);}});}
  // 一時置き: 枠を表からよけて、画面下の「一時置き」に並べる。タップで席を選んで戻す
  function parkSet(id,on){snap();boxesOf(id).forEach(function(b){b.classList.toggle('park',on);});if(on)edited();overlaps();trayPaint();}
  function trayPaint(){var tr=document.getElementById('tray');if(!tr){tr=document.createElement('div');tr.id='tray';document.body.appendChild(tr);
      tr.addEventListener('click',function(ev){var c=ev.target.closest('.chip');if(!c)return;var b=boxesOf(c.getAttribute('data-id'))[0];if(b)openPanel(b);});}
    var seen=[],h='';document.querySelectorAll('.plot .bx.park').forEach(function(b){var i=b.getAttribute('data-id');if(seen.indexOf(i)>=0)return;seen.push(i);
      h+='<button class="chip" data-id="'+i+'">'+(b.getAttribute('data-fn')||'')+' 様 '+(b.getAttribute('data-p')||'')+'名 '+(b.getAttribute('data-t')||'')+'</button>';});
    tr.innerHTML=seen.length?'<b>一時置き（タップで席を選ぶ）</b>'+h:'';tr.style.display=seen.length?'':'none';document.body.style.paddingBottom=seen.length?'90px':'';}
  function openPanel(bx){var id=bx.getAttribute('data-id'),cur0=seatsOf(id),sel=cur0.slice(),bz=busyMap(bx);
    var nm=bx.getAttribute('data-fn')||(bx.querySelector('.nm')||{}).textContent||'',p=+bx.getAttribute('data-p')||1,tt=bx.getAttribute('data-t')||'';
    var old=document.getElementById('sp');if(old)old.parentNode.removeChild(old);
    var sp=document.createElement('div');sp.id='sp';
    sp.dataset.t=Date.now();var html='<div class="cd"><h3>'+nm+' 様　'+p+'名　'+tt+'</h3><p class="sm">座る席をタップして選んでください（いくつでも選べます）。もう一度タップで外れます。点線の席は同じ時間に別の予約があります。</p>';
    var groups=[];document.querySelectorAll('.plot').forEach(function(pl){groups.push({lab:pl.classList.contains('pc')?'カウンター':'テーブル・個室',rows:rowsOf(pl)});});
    groups.forEach(function(g){html+='<div class="gl">'+g.lab+'</div><div class="gs">';g.rows.forEach(function(n){html+='<button class="st" data-n="'+n.replace(/"/g,'&quot;')+'">'+n+(bz[n]?'<small>'+bz[n]+'</small>':'')+'</button>';});html+='</div>';});
    html+='<div class="now"></div><div class="ft">'+(bx.classList.contains('park')?'<button class="unpark">元の席に戻す</button>':'')+'<button class="cx">やめる</button><button class="ok">この席にする</button></div></div>';
    sp.innerHTML=html;document.body.appendChild(sp);
    function paint(){[].forEach.call(sp.querySelectorAll('.st'),function(b){var n=b.getAttribute('data-n');b.classList.toggle('on',sel.indexOf(n)>=0);b.classList.toggle('bz',!!bz[n]&&sel.indexOf(n)<0);});
      sp.querySelector('.now').textContent='えらんだ席: '+(sel.length?sel.join('+'):'なし')+'（今: '+cur0.join('+')+'）';}
    paint();
    sp.addEventListener('click',function(ev){var t=ev.target.closest('button');if(ev.target===sp&&Date.now()-sp.dataset.t<600)return;if(ev.target===sp||(t&&t.classList.contains('cx'))){sp.parentNode.removeChild(sp);return;}if(!t)return;
      if(t.classList.contains('unpark')){sp.parentNode.removeChild(sp);parkSet(id,false);return;}
      if(t.classList.contains('st')){var n=t.getAttribute('data-n'),i=sel.indexOf(n);if(i>=0)sel.splice(i,1);else sel.push(n);paint();return;}
      if(t.classList.contains('ok')){if(!sel.length){alert('席を1つ以上えらんでください');return;}
        var all=[];groups.forEach(function(g){g.rows.forEach(function(n){if(sel.indexOf(n)>=0)all.push(n);});});
        if(all.slice().sort().join()===cur0.slice().sort().join()){sp.parentNode.removeChild(sp);return;}if(!capOk(all,+bx.getAttribute('data-p')||1))return;if(!clashOk(clashes(id,all,+bx.getAttribute('data-a'),+bx.getAttribute('data-b'))))return;sp.parentNode.removeChild(sp);snap();render(id,all);edited();overlaps();arrPaint();trayPaint();}});}
  // ===== 営業中のお知らせ（退席10分前・未着・空く席・新しい予約）と1つ戻す =====
  function jstNow(){var d=new Date(Date.now()+9*3600e3);return {ds:d.toISOString().slice(0,10),m:d.getUTCHours()*60+d.getUTCMinutes()};}
  function nowM(){return window.__seiriNow!=null?window.__seiriNow:jstNow().m;}
  function isToday(){return window.__seiriToday!=null?!!window.__seiriToday:jstNow().ds===DATE;}
  function lsGet(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){var m=window.__seiriLs||{};return k in m?m[k]:d;}}
  function lsSet(k,v){window.__seiriLs=window.__seiriLs||{};window.__seiriLs[k]=v;try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
  function esc2(x){return String(x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function uniqBoxes(){var seen={},out=[];document.querySelectorAll('.plot .bx').forEach(function(b){var i=b.getAttribute('data-id');if(seen[i])return;seen[i]=1;out.push(b);});return out;}
  function surname(b){return (b.querySelector('.nm')||{}).textContent||'';}
  // 音（iPadは画面を1回さわってから鳴らせる）
  var SKEY='seiri-sound';
  function soundOn(){return lsGet(SKEY,1)!==0;}
  document.addEventListener('pointerdown',function(){var C=window.AudioContext||window.webkitAudioContext;if(!C)return;try{if(!window.__seiriAC)window.__seiriAC=new C();if(window.__seiriAC.state==='suspended')window.__seiriAC.resume();}catch(e){}},true);
  function beep(n){var A=window.__seiriAC;if(!A||!soundOn())return;try{for(var i=0;i<(n||2);i++){var o=A.createOscillator(),g=A.createGain(),t=A.currentTime+i*0.35;o.type='sine';o.frequency.value=880;o.connect(g);g.connect(A.destination);g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.4,t+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t+0.25);o.start(t);o.stop(t+0.3);}}catch(e){}}
  var BKEY='seiri-beep-'+DATE,SEENKEY='seiri-seen-'+DATE,NEWSKEY='seiri-news-'+DATE,NDKEY='seiri-nd-'+DATE;
  function ndList(){return lsGet(NDKEY,[]);}function nid(x){return x.t+'|'+x.s;}
  // 新しい予約・キャンセル: 前に開いたとき（自動更新を含む）との差を出す
  (function diff(){var now={};uniqBoxes().forEach(function(b){var k=b.getAttribute('data-k'),p=k.split('|');now[k]=p[0]+' '+String(p[1]||'').split(' ')[0]+' 様 '+(p[2]||'')+'名（'+(b.classList.contains('park')?'一時置き':seatsOf(b.getAttribute('data-id')).join('+'))+'）';});
    var prev=lsGet(SEENKEY,null),news=lsGet(NEWSKEY,[]),add=0;
    if(prev){Object.keys(now).forEach(function(k){if(!prev[k]){news.push({t:'new',s:now[k],at:hm(nowM())});add++;}});Object.keys(prev).forEach(function(k){if(!now[k]){news.push({t:'del',s:prev[k],at:hm(nowM())});add++;}});}
    lsSet(SEENKEY,now);lsSet(NEWSKEY,news.slice(-20));if(add)beep(1);})();
  // 1つ戻す
  // 1つ戻す（自分が変えた所だけを戻す。ほかのタブレットの変更は戻さない。描き直しても覚えておく）
  if(window.__seiriUndoDate!==DATE){window.__seiriUndo=[];window.__seiriUndoDate=DATE;}
  var UNDO=window.__seiriUndo;
  function snap(){var e={b:items(),a:null};UNDO.push(e);if(UNDO.length>20)UNDO.shift();setTimeout(function(){saveLocal();e.a=items();tick();shPush();},30);}
  function undo(){var e=UNDO.pop();if(!e)return;var a=e.a||items(),b=e.b,ks={},need='';
    Object.keys(a).concat(Object.keys(b)).forEach(function(k){if(!same(a[k],b[k]))ks[k]=1;});
    Object.keys(ks).forEach(function(k){var w=setItem(k,k in b?b[k]:null);if(w==='full')need='full';else if(w&&!need)need='lite';});
    shPush();if(need==='full'){if(window.__seiriRedraw)window.__seiriRedraw();}else{lite();trayPaint();}}
  // ④ 時間ごとの来店予定（30分ごと・席ごと）
  function nsort(a,b){var x=a.replace(/\\d+/g,function(d){return ('000'+d).slice(-4);}),y=b.replace(/\\d+/g,function(d){return ('000'+d).slice(-4);});return x<y?-1:x>y?1:0;}
  function r4(){var el=document.getElementById('yotei');if(!el)return;var arr=arrList(),cx=cxList(),sl={},n=nowM(),today=isToday();
    uniqBoxes().forEach(function(b){var k=b.getAttribute('data-k');if(cx.indexOf(k)>=0||b.classList.contains('park'))return;
      var id=b.getAttribute('data-id'),a=+b.getAttribute('data-a'),m=a-a%30,c=[],t=[];
      boxesOf(id).forEach(function(x){var L=x.closest('.plot.pc')?c:t;seatsOfBox(x).forEach(function(s){if(L.indexOf(s)<0)L.push(s);});});
      c.sort(nsort);t.sort(nsort);
      (sl[m]=sl[m]||[]).push({id:id,c:c,t:t,nm:surname(b),p:+b.getAttribute('data-p'),came:arr.indexOf(k)>=0,late:b.classList.contains('late')});});
    var ms=Object.keys(sl).map(Number).sort(function(x,y){return x-y;}),nowM30=n-n%30,h='';
    if(!ms.length){el.innerHTML='<div class="meta">予約はありません</div>';return;}
    function chip(g,list){var p=g.p<=1?'p1':g.p===2?'p2':'p3';return '<button class="sc '+p+(g.came?' came':'')+(g.late&&!g.came?' late':'')+'" data-id="'+esc2(g.id)+'"><span>'+list.map(function(x){return '<span class="sn">'+esc2(x)+'</span>';}).join('・')+'</span><small>'+esc2(g.nm)+' '+g.p+'名</small></button>';}
    ms.forEach(function(m){var G=sl[m].slice().sort(function(x,y){return nsort((x.t[0]||x.c[0]||''),(y.t[0]||y.c[0]||''));}),
      ppl=G.reduce(function(s,g){return s+g.p;},0),done=G.filter(function(g){return g.came;}),
      T=G.filter(function(g){return g.t.length;}),C=G.filter(function(g){return g.c.length;});
      var cls=today&&m===nowM30?' now':(today&&m===nowM30+30?' next':'');
      h+='<div class="sl'+cls+'"'+(cls===' now'?' id="y4now"':'')+'><div class="tm">'+hm(m)+'<small>'+G.length+'組 '+ppl+'名'+(done.length?'<br>来店 '+done.length+'組':'')+'</small></div>'
        +(T.length?'<div class="ar">テーブル</div>'+T.map(function(g){return chip(g,g.t);}).join(''):'')
        +(C.length?'<div class="ar">カウンター</div>'+C.map(function(g){return chip(g,g.c);}).join(''):'')+'</div>';});
    var sx=(el.querySelector('.cl4')||{}).scrollLeft||0,first=!el.querySelector('.cl4');
    el.innerHTML='<div class="cl4">'+h+'</div>';var cl=el.querySelector('.cl4'),nw=document.getElementById('y4now');
    if(first&&nw)cl.scrollLeft=Math.max(0,nw.offsetLeft-cl.offsetLeft-8);else cl.scrollLeft=sx;}
  document.addEventListener('click',function(ev){var t=ev.target.closest&&ev.target.closest('#yotei .sc');if(!t)return;
    var b=boxesOf(t.getAttribute('data-id'))[0];if(!b)return;var k=b.getAttribute('data-k');snap();var a=arrList(),i=a.indexOf(k);if(i>=0)a.splice(i,1);else a.push(k);arrSave(a);arrPaint();r4();});
  // 20秒ごとに見直す
  function tick(){var bar=document.getElementById('alerts');
    if(!bar){bar=document.createElement('div');bar.id='alerts';document.body.insertBefore(bar,document.body.firstChild);bar.addEventListener('click',onBar);}
    var today=isToday(),n=nowM(),soon=[],late=[],free=[],emptyNow=0,news=lsGet(NEWSKEY,[]);
    document.querySelectorAll('.plot .bx.soon,.plot .bx.late').forEach(function(b){b.classList.remove('soon','late');});
    document.querySelectorAll('.nowl').forEach(function(l){l.parentNode.removeChild(l);});
    document.querySelectorAll('.bigt tr.nowr,.bigt tr.nextr').forEach(function(r){r.classList.remove('nowr','nextr');});
    if(today){var arr=arrList(),cx=cxList(),beeped=lsGet(BKEY,[]),ring=false;
      uniqBoxes().forEach(function(b){var k=b.getAttribute('data-k'),id=b.getAttribute('data-id');if(cx.indexOf(k)>=0||b.classList.contains('park')||b.classList.contains('gone'))return;
        var a=+b.getAttribute('data-a'),e=+b.getAttribute('data-b'),came=arr.indexOf(k)>=0,key=null;
        if(n>=e-10&&n<e+15){soon.push(b);boxesOf(id).forEach(function(x){x.classList.add('soon');});key='A|'+k+'|'+e;}
        else if(!came&&n>=a+10&&n<e){late.push(b);boxesOf(id).forEach(function(x){x.classList.add('late');});key='B|'+k;}
        if(key&&beeped.indexOf(key)<0){beeped.push(key);ring=true;}});
      if(ring){lsSet(BKEY,beeped.slice(-300));beep(2);}
      var occ={};document.querySelectorAll('.plot .bx').forEach(function(b){if(cx.indexOf(b.getAttribute('data-k'))>=0||b.classList.contains('park'))return;var a=+b.getAttribute('data-a'),e=+b.getAttribute('data-b');seatsOfBox(b).forEach(function(s){(occ[s]=occ[s]||[]).push([a,e]);});});
      document.querySelectorAll('.plot').forEach(function(pl){rowsOf(pl).forEach(function(s){if(s==='C0')return;var L=occ[s]||[],c=L.filter(function(x){return x[0]<=n&&n<x[1];});
        if(!c.length){emptyNow++;return;}var e=Math.max.apply(null,c.map(function(x){return x[1];}));
        if(e<=n+30)free.push({s:s,e:e,nx:L.some(function(x){return x[0]>=e&&x[0]<e+30;})});});});
      free.sort(function(x,y){return x.e-y.e;});
      if(n>=T0&&n<=T1)document.querySelectorAll('.plot .trk').forEach(function(t){var l=document.createElement('div');l.className='nowl';l.style.left=pcx(n);t.appendChild(l);});
      var rows=[].slice.call(document.querySelectorAll('.bigt tr[data-m]')),hit=-1;rows.forEach(function(r,i){var m=+r.getAttribute('data-m');if(m<=n&&n<m+30)hit=i;});
      if(hit>=0){rows[hit].classList.add('nowr');if(rows[hit+1])rows[hit+1].classList.add('nextr');}
      else{var nx=rows.filter(function(r){return +r.getAttribute('data-m')>n;})[0];if(nx)nx.classList.add('nextr');}}
    r4();
    var h='';
    if(today){h+='<b class="clk">'+hm(n)+'</b>';
      var OP=window.__seiriOpen=window.__seiriOpen||{};
      function grp(key,cls,label,items,unit){if(!items.length)return '';var big=items.length>3,open=!big||OP[key];
        return '<span class="lb '+cls+'">'+label+'</span>'+(big?'<button class="tg" data-g="'+key+'">'+items.length+unit+(open?' ▲':' ▼')+'</button>':'')+(open?items.join(''):'');}
      h+=grp('so','so','退席10分前',soon.map(function(b){var e=+b.getAttribute('data-b');return '<button class="ch so" data-id="'+esc2(b.getAttribute('data-id'))+'">'+esc2(seatsOf(b.getAttribute('data-id')).join('+'))+' '+esc2(surname(b))+' 様 '+(e>n?'あと'+(e-n)+'分':(n===e?'時間です':(n-e)+'分すぎ'))+'</button>';}),'組');
      h+=grp('la','la','未着',late.map(function(b){return '<button class="ch la" data-id="'+esc2(b.getAttribute('data-id'))+'">'+esc2(seatsOf(b.getAttribute('data-id')).join('+'))+' '+esc2(surname(b))+' 様 '+hm(+b.getAttribute('data-a'))+'</button>';}),'組');
      var fr=free.filter(function(f){return !f.nx;});
      h+='<span class="lb fr">いま空き '+emptyNow+'席</span>'+grp('fr','fr','30分以内に空く',fr.map(function(f){return '<span class="fs">'+esc2(f.s)+' '+hm(f.e)+'</span>';}),'席');}
    var SL=[];try{SL=shortList();}catch(err){}
    if(SL.length){h+='<span class="lb sh">席が足りない '+SL.length+'組</span>';SL.forEach(function(p){var o=p.o;h+='<button class="ch sh" data-id="'+esc2(o.id)+'">'+hm(o.a)+' '+esc2(surname(o.b))+' 様 '+o.n+'名（'+p.why+'）'+(p.fr.length?' → 早く空く席 '+p.fr.map(function(r){return esc2(r.c.join('+'))+' '+(r.t<=o.a?'いま空き':hm(r.t));}).join('・'):' → 空く席なし')+'</button>';});}
    var nd=ndList(),nvis=0;news.forEach(function(x,i){if(nd.indexOf(nid(x))>=0)return;nvis++;h+='<span class="nw '+x.t+'">'+(x.t==='new'?'新しい予約':'食べログでキャンセル')+'（'+esc2(x.at)+'）：'+esc2(x.s)+'<button class="nx" data-i="'+i+'" aria-label="消す">×</button></span>';});
    if(nvis>1)h+='<button class="nxa">通知をまとめて消す</button>';
    var dn=dupList().length;h+='<span class="rt"><button class="dupa'+(dn?' hot':'')+'">🔍 ダブり探し'+(dn?' '+dn+'件':'')+'</button><button class="adda">＋新規のお客さん</button><button class="und"'+(UNDO.length?'':' disabled')+'>↩ 1つ戻す</button>'+(today?'<button class="snd">'+(soundOn()?'🔔 音あり':'🔕 音なし')+'</button>':'')+'</span>';
    bar.innerHTML=h;}
  function onBar(ev){var t=ev.target.closest('button');if(!t)return;
    if(t.classList.contains('ch')){var b=boxesOf(t.getAttribute('data-id'))[0];if(b)openMenu(b);return;}
    if(t.classList.contains('nx')){var a=lsGet(NEWSKEY,[]),x=a[+t.getAttribute('data-i')];if(x){var d=ndList();if(d.indexOf(nid(x))<0)d.push(nid(x));lsSet(NDKEY,d);}tick();shPush();return;}
    if(t.classList.contains('nxa')){var d2=ndList();lsGet(NEWSKEY,[]).forEach(function(x){if(d2.indexOf(nid(x))<0)d2.push(nid(x));});lsSet(NDKEY,d2);tick();shPush();return;}
    if(t.classList.contains('adda')){addOpen();return;}
    if(t.classList.contains('dupa')){dupOpen();return;}
    if(t.classList.contains('und')){undo();return;}
    if(t.classList.contains('tg')){var g=t.getAttribute('data-g'),O=window.__seiriOpen=window.__seiriOpen||{};O[g]=!O[g];tick();return;}
    if(t.classList.contains('snd')){lsSet(SKEY,soundOn()?0:1);if(soundOn())beep(1);tick();return;}}
  clearInterval(window.__seiriTick);window.__seiriTick=setInterval(tick,20000);setTimeout(tick,60);
  // ---- タブレット共有（Supabase） ----
  var SHU='https://qflnjyqkuczadlutvrxs.supabase.co',SHK='sb_publishable_3dbrAMr925n4HB31i-hdbg_P-SE3FLB',SYK='seiri-sync-'+DATE;
  function shPin(){return lsGet('seiri-pin','');}
  function rpc(fn,args){return fetch(SHU+'/rest/v1/rpc/'+fn,{method:'POST',headers:{'apikey':SHK,'Authorization':'Bearer '+SHK,'Content-Type':'application/json'},body:JSON.stringify(args)}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json();});}
  function items(){var o={};arrList().forEach(function(k){o['a:'+k]=1;});cxList().forEach(function(k){o['c:'+k]=1;});var t=tmGet();Object.keys(t).forEach(function(k){o['t:'+k]=t[k];});
    var mv=lsGet(MKEY,{});Object.keys(mv).forEach(function(k){o['m:'+k]=mv[k];});lsGet(PKEY,[]).forEach(function(k){o['p:'+k]=1;});var f=fixGet();if(f)o.fix=f;var ad=addGet();Object.keys(ad).forEach(function(i){if(ad[i])o['x:'+i]=ad[i];});ndList().forEach(function(k){o['n:'+k]=1;});var el=elGet();Object.keys(el).forEach(function(k){o['e:'+k]=el[k];});var vp=vpGet();Object.keys(vp).forEach(function(k){o['v:'+k]=vp[k];});var wm=wmGet();Object.keys(wm).forEach(function(k){o['w:'+k]=wm[k];});return o;}
  function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
  function syGet(){return lsGet(SYK,{rev:0,last:null});}
  function shSt(t,c){var e=document.getElementById('shSt');if(e){e.textContent=t;e.style.color=c||'#1e7a3c';}}
  var shBusy=false,shAgain=false,shCbs=[];
  function shPush(cb){if(cb)shCbs.push(cb);var pin=shPin();if(!pin){var q=shCbs;shCbs=[];q.forEach(function(f){f();});return;}
    if(shBusy){shAgain=true;return;}var sy=syGet();if(!sy.last){var q2=shCbs;shCbs=[];q2.forEach(function(f){f();});return;}
    var cur=items(),diff={},n=0;Object.keys(cur).forEach(function(k){if(!same(cur[k],sy.last[k])){diff[k]=cur[k];n++;}});Object.keys(sy.last).forEach(function(k){if(!(k in cur)&&sy.last[k]!=null){diff[k]=null;n++;}});
    if(!n){var q3=shCbs;shCbs=[];q3.forEach(function(f){f();});return;}
    shBusy=true;rpc('seiri_set',{p_pin:pin,p_d:DATE,p_items:diff}).then(function(r){shBusy=false;if(r===-1){shBad();return;}
      var s2=syGet();s2.last=s2.last||{};Object.keys(diff).forEach(function(k){if(diff[k]==null)delete s2.last[k];else s2.last[k]=diff[k];});lsSet(SYK,s2);shSt('🔗 共有中');
      var q=shCbs;shCbs=[];q.forEach(function(f){f();});if(shAgain){shAgain=false;shPush();}})
    .catch(function(){shBusy=false;shSt('🔗 つながっていません（あとで送ります）','#c62828');var q=shCbs;shCbs=[];q.forEach(function(f){f();});});}
  function shBad(){window.__seiriBadAt=Date.now();shSt('🔗 暗証番号が通りません（1分ごとにやり直します。ちがうときは「🔗 共有」で入れ直し）','#c62828');}
  function setItem(k,v){var c=k.charAt(0),key=k.slice(2);
    if(k==='fix'){fixSet(v||null);return 'full';}
    if(c==='a'){var a=arrList(),i=a.indexOf(key);if(v&&i<0)a.push(key);if(!v&&i>=0)a.splice(i,1);arrSave(a);return 'lite';}
    if(c==='c'){var x=cxList(),j=x.indexOf(key);if(v&&j<0)x.push(key);if(!v&&j>=0)x.splice(j,1);cxSave(x);return 'lite';}
    if(c==='t'){var o=tmGet();if(v)o[key]=v;else delete o[key];tmSave(o);return 'lite';}
    if(c==='m'){var m=lsGet(MKEY,{});if(v)m[key]=v;else delete m[key];lsSet(MKEY,m);return 'full';}
    if(c==='x'){var ad=addGet();if(v)ad[key]=v;else delete ad[key];lsSet(ADDK,ad);return 'full';}
    if(c==='e'){var eo=elGet();if(v)eo[key]=v;else delete eo[key];lsSet(ELKEY,eo);return 'lite';}
    if(c==='v'){var vo=vpGet();if(v)vo[key]=v;else delete vo[key];lsSet(VPKEY,vo);return 'lite';}
    if(c==='w'){var wo=wmGet();if(v)wo[key]=v;else delete wo[key];lsSet(WMKEY,wo);return 'lite';}
    if(c==='n'){var d=ndList(),r=d.indexOf(key);if(v&&r<0)d.push(key);if(!v&&r>=0)d.splice(r,1);lsSet(NDKEY,d);return 'lite';}
    if(c==='p'){var p=lsGet(PKEY,[]),q=p.indexOf(key);if(v&&q<0)p.push(key);if(!v&&q>=0)p.splice(q,1);lsSet(PKEY,p);return 'full';}
    return '';}
  function lite(){document.querySelectorAll('.plot .bx').forEach(function(b){if(b.hasAttribute('data-a0'))setBoxTime(b,+b.getAttribute('data-a0'),+b.getAttribute('data-b0'));b.classList.remove('gone','tm');});
    applyTimes();cxPaint();arrPaint();overlaps();tick();}
  var shWantFull=false;
  function busyUi(){return !!document.getElementById('sp')||!!cur;}
  function full(){if(busyUi()){shWantFull=true;return;}shWantFull=false;if(window.__seiriRedraw)window.__seiriRedraw();}
  function shPull(){var pin=shPin();if(!pin)return;if(window.__seiriBadAt&&Date.now()-window.__seiriBadAt<60000)return;var sy=syGet();
    rpc('seiri_pull',{p_pin:pin,p_d:DATE,p_since:sy.last?sy.rev:0,p_snap_at:window.__seiriSnapAt||null}).then(function(r){
      if(!r||r.err){shBad();return;}window.__seiriBadAt=0;var first=!sy.last,s2=syGet(),need='';s2.last=s2.last||{};
      if(first){var loc=items(),remote={};}
      (r.marks||[]).forEach(function(m){if(first)remote[m.k]=1;var v=m.v==null?null:m.v,mine=items()[m.k];
        if(!same(v,mine===undefined?null:mine)){var w=setItem(m.k,v);if(w==='full')need='full';else if(w&&!need)need='lite';}
        if(v==null)delete s2.last[m.k];else s2.last[m.k]=v;});
      s2.rev=Math.max(s2.rev||0,r.rev||0);lsSet(SYK,s2);
      if(first){var add=0;Object.keys(loc).forEach(function(k){if(!remote[k]){setItem(k,loc[k]);add++;}});if(add){need=need||'lite';}}
      shSt('🔗 共有中');
      if(r.snap&&window.__seiriOnSnap){if(!busyUi())window.__seiriOnSnap(r.snap,r.snap_at);return;}
      if(need==='full')full();else if(need==='lite')lite();
      if(first)shPush();})
    .catch(function(){shSt('🔗 つながっていません','#c62828');});}
  document.getElementById('shBtn').onclick=function(){var pin=shPin();
    if(pin&&!window.__seiriBadAt){if(confirm('このタブレットの共有をやめますか？（印はこのタブレットに残ります）')){lsSet('seiri-pin','');shSt('⚠ 共有していません','#c62828');}return;}
    var v=window.prompt('タブレット共有の暗証番号（6桁）を入れてください','');if(!v)return;v=String(v).replace(/[^0-9]/g,'');
    window.__seiriBadAt=0;lsSet('seiri-pin',v);lsSet(SYK,{rev:0,last:null});shSt('🔗 つないでいます…','#555');
    if(window.__seiriPushSnap)window.__seiriPushSnap();shPull();};
  // 最終更新の時刻。古くなったら赤。食べログノートのタブレットは開き直したらすぐ読み直す
  function madeAge(){var t=(MADE.split(' ')[1]||'').split(':');if(t.length<2||!isToday())return 0;return jstNow().m-(+t[0]*60+ +t[1]);}
  function updPaint(){var u=document.getElementById('upd');if(!u)return;var ag=madeAge(),old=ag>=10;u.className=old?'old':'';
    u.textContent='最終更新 '+(MADE.split(' ')[1]||'')+(old?(CHILD?'（更新が止まっています。食べログノートのタブレットの画面をつけてください）':'（読み直しています…）'):'');
    if(old&&!CHILD&&window.__seiriGo&&!busyUi()&&document.visibilityState!=='hidden'&&!window.__seiriReloading){window.__seiriReloading=1;setTimeout(function(){window.__seiriReloading=0;},60000);window.__seiriAuto=true;window.__seiriGo(DATE);}}
  updPaint();clearInterval(window.__seiriUpd);window.__seiriUpd=setInterval(updPaint,30000);
  document.addEventListener('visibilitychange',function(){if(document.visibilityState!=='visible')return;
    if(!CHILD&&window.__seiriGo&&madeAge()>=2&&!busyUi()){window.__seiriAuto=true;window.__seiriGo(DATE);return;}shPull();updPaint();});
  clearInterval(window.__seiriSh);window.__seiriSh=setInterval(function(){if(shWantFull&&!busyUi()){full();return;}shPull();},5000);
  var SEIRI_VER='1798602014437';
  function verCheck(){var s=document.createElement('script');s.src='https://replus-tanaoroshi.vercel.app/seiri/ver.js?'+Date.now();
    s.onerror=function(){s.parentNode&&s.parentNode.removeChild(s);};
    s.onload=function(){s.parentNode&&s.parentNode.removeChild(s);var L=window.__seiriLatest;if(!L||L===SEIRI_VER||busyUi()||shBusy)return;
      var t=0;try{t=+(sessionStorage.getItem('seiri-vr')||0);}catch(e){}if(Date.now()-t<600000)return;try{sessionStorage.setItem('seiri-vr',String(Date.now()));}catch(e){}
      if(CHILD)location.reload();else if(window.__seiriGo){window.__seiriAuto=true;window.__seiriGo(DATE);}};
    document.head.appendChild(s);}
  clearInterval(window.__seiriVer);window.__seiriVer=setInterval(verCheck,120000);setTimeout(verCheck,8000);
  if(shPin()){shSt('🔗 共有中');setTimeout(shPull,200);}else if(!CHILD){shSt('⚠ 共有していません（来店チェックがほかのタブレットに出ません）→「🔗 共有」に暗証番号','#c62828');}
  var HOLD=500;
  function cancel(){clearTimeout(cur&&cur.ht);clearInterval(timer);if(cur){cur.bx.classList.remove('drag','held');cur.bx.style.transform='';}cur=null;}
  document.addEventListener('pointerdown',function(ev){var bx=ev.target.closest&&ev.target.closest('.bx');if(!bx||!bx.closest('.plot'))return;
    var br=bx.getBoundingClientRect();cur={bx:bx,py:ev.clientY+window.scrollY,sy:ev.clientY,sx:ev.clientX,grab:ev.clientY-br.top,moved:false,held:false,id:ev.pointerId};lastY=ev.clientY;
    cur.ht=setTimeout(function(){if(!cur)return;cur.held=true;cur.bx.classList.add('held');try{cur.bx.setPointerCapture(cur.id);}catch(e){}
      if(navigator.vibrate)navigator.vibrate(30);
      timer=setInterval(function(){if(!cur||!cur.moved)return;var h=window.innerHeight;
        if(lastY>h-70){window.scrollBy(0,14);follow();}else if(lastY<70){window.scrollBy(0,-14);follow();}},16);},HOLD);});
  document.addEventListener('touchmove',function(ev){if(cur&&cur.held)ev.preventDefault();},{passive:false});
  document.addEventListener('pointermove',function(ev){if(!cur)return;lastY=ev.clientY;
    if(!cur.held){if(Math.abs(ev.clientY-cur.sy)>8||Math.abs(ev.clientX-cur.sx)>8)cancel();return;}
    if(!cur.moved&&Math.abs(ev.clientY+window.scrollY-cur.py)<6)return;
    if(!cur.moved){cur.moved=true;cur.bx.classList.add('drag');}follow();});
  function end(ev){clearTimeout(cur&&cur.ht);clearInterval(timer);if(!cur)return;var c=cur;cur=null;c.bx.classList.remove('drag','held');c.bx.style.transform='';if(!c.held&&!c.moved&&!c.cx){pickAt(c.bx,c.sx,c.sy);return;}if(!c.held||!c.moved)return;
    var y=lastY,tg=null;document.querySelectorAll('.plot').forEach(function(pl){var r=pl.getBoundingClientRect();if(y>=r.top-10&&y<=r.bottom+10)tg=pl;});
    if(!tg)return;
    var src=c.bx.closest('.plot'),s=+c.bx.getAttribute('data-s'),p=+c.bx.getAttribute('data-p')||1;
    if(tg!==src){s=tg.classList.contains('pc')?Math.max(1,p):(p>4?2:1);}
    var n=+tg.getAttribute('data-n'),rect=tg.getBoundingClientRect(),rh=rect.height/n;
    var r=Math.max(0,Math.min(n-s,Math.round((y-c.grab-rect.top)/rh)));
    if(tg===src&&r===+c.bx.getAttribute('data-r'))return;
    var nm=(c.bx.querySelector('.nm')||{}).textContent||'',from=rowsOf(src).slice(+c.bx.getAttribute('data-r'),+c.bx.getAttribute('data-r')+(+c.bx.getAttribute('data-s'))).join('+'),to=rowsOf(tg).slice(r,r+s).join('+');
    var cl=clashes(c.bx.getAttribute('data-id'),rowsOf(tg).slice(r,r+s),+c.bx.getAttribute('data-a'),+c.bx.getAttribute('data-b'));
    setTimeout(function(){if(!window.confirm(nm+' 様を\\n'+from+' → '+to+'\\nに移しますか？'+(cl.length?'\\n\\n※ '+cl.join('、')+' と時間がかぶっています。かぶったままで大丈夫ですか？':'')))return;
      snap();place(c.bx,tg,r,s);c.bx.classList.add('ed');edited();overlaps();},30);}
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',function(){if(cur&&!cur.held)cancel();else end();});
})();
</script>
</body></html>`;
}

(async () => {
  const Q = `query SeatSelection($date: Date!) { seats { id name displayOrder seatType { name } onlineBookingBlockings(date: $date) { id } } calendarDate(date: $date) { officeHour { dinnerTimeFrom dinnerTimeTo lunchTimeFrom lunchTimeTo } } bookings(visitDate: $date) { edges { node { id bookingStatus timeFrom timeTo numberOfPeople numberOfChildren telephoneNumber lastNameKana firstNameKana lastName firstName seats { name } requestsAndComments memo bookingRoute choiceSeat { seatTypeName } } } } }`;
  if (location.host !== 'owner.tabelog.com') { alert('食べログノート（owner.tabelog.com）を開いてから押してください'); return; }
  const m = location.pathname.match(/(\d{4}-\d{2}-\d{2})/);
  const jst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const date = window.__seiriDate || (m ? m[1] : jst);
  const auto = !!window.__seiriAuto; // 自動更新のときは画面を隠さず、スクロール位置を保つ
  window.__seiriDate = null; window.__seiriAuto = false;
  clearTimeout(window.__seiriTimer);
  const a = [...document.querySelectorAll('a[href*="tabelog.com/"]')].map(x => (x.href.match(/tabelog\.com\/[a-z]+\/A\d+\/A\d+\/(\d+)/) || [])[1]).find(Boolean);
  let rid = a || window.__seiriRid;
  if (!rid) { // 画面にリンクが出ていないときは、店舗トップから拾う
    try { const t = await (await fetch('/owner_rst/top/', { credentials: 'include' })).text(); rid = (t.match(/tabelog\.com\/[a-z]+\/A\d+\/A\d+\/(\d+)/) || [])[1]; } catch (e) {}
  }
  if (!rid) { alert('お店の番号が読み取れませんでした。食べログノートのタイムスケジュールを開いて、画面がすべて出てからもう一度押してください'); return; }
  window.__seiriRid = rid;
  // 日付を変えて読み直す（整理表の画面の中から呼ぶ）
  window.__seiriGo = function (v) {
    let d = v;
    if (typeof v === 'number') { if (v === 0) d = jst; else { const t = new Date(date + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + v); d = t.toISOString().slice(0, 10); } }
    window.__seiriDate = d;
    const s = document.createElement('script'); s.src = 'https://replus-tanaoroshi.vercel.app/seiri/seiri.js?' + Date.now(); document.body.appendChild(s);
  };
  // 1か月分、指定の時間帯にかかる予約を調べる（中休みにしてよいかの確認用）
  window.__seiriMonth = async function () {
    const def = date.slice(0, 7) + ' 15:00-17:00';
    const ans = window.prompt('調べる月と時間帯を入れてください（例: 2026-12 15:00-17:00）', def);
    if (!ans) return;
    const mm = ans.match(/(\d{4})-(\d{1,2})\s+(\d{1,2}):(\d{2})\s*[-〜~]\s*(\d{1,2}):(\d{2})/);
    if (!mm) { alert('書き方がちがいます。例: 2026-12 15:00-17:00'); return; }
    const y = +mm[1], mo = +mm[2], f = +mm[3] * 60 + +mm[4], t = +mm[5] * 60 + +mm[6];
    const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    const QM = `query SeatSelection($date: Date!) { bookings(visitDate: $date) { edges { node { bookingStatus timeFrom timeTo numberOfPeople lastNameKana lastName seats { name } } } } }`;
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;overflow:auto;padding:16px;font:15px sans-serif;color:#222';
    box.innerHTML = '<p>調べています… <span id="smp">0</span>/' + days + '日</p>'; document.body.appendChild(box);
    const tm = x => +x.slice(0, 2) * 60 + +x.slice(3, 5);
    const lines = [], esc = x => String(x).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    let hitN = 0, hitP = 0, err = '';
    for (let d = 1; d <= days; d++) {
      const ds = y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      try {
        const r = await fetch('/graphql', { method: 'POST', credentials: 'include', headers: { 'accept': 'application/graphql-response+json,application/json;q=0.9', 'content-type': 'application/json', 'x-restaurant-id': rid, 'x-from': location.origin }, body: JSON.stringify({ operationName: 'SeatSelection', variables: { date: ds }, query: QM }) });
        const j = await r.json(); if (!j.data) throw new Error(JSON.stringify(j.errors || j).slice(0, 120));
        const bs = j.data.bookings.edges.map(e => e.node).filter(n => !/CANCEL/.test(n.bookingStatus || '') && tm(n.timeFrom) < t && tm(n.timeTo) > f)
          .sort((a, b) => tm(a.timeFrom) - tm(b.timeFrom));
        if (bs.length) { hitN += bs.length; hitP += bs.reduce((a, n) => a + n.numberOfPeople, 0);
          lines.push(ds.slice(5) + '（' + '日月火水木金土'[new Date(ds + 'T00:00:00').getDay()] + '） ' + bs.length + '組: ' + bs.map(n => n.timeFrom.slice(0, 5) + '〜' + n.timeTo.slice(0, 5) + ' ' + (n.lastNameKana || n.lastName || '') + '様 ' + n.numberOfPeople + '名 ' + (n.seats || []).map(s => s.name).join('+')).join(' ／ ')); }
      } catch (e) { err = String(e.message || e); lines.push(ds.slice(5) + ' 読めませんでした'); }
      const c = document.getElementById('smp'); if (c) c.textContent = d;
    }
    const head = y + '年' + mo + '月 ' + mm[3] + ':' + mm[4] + '〜' + mm[5] + ':' + mm[6] + ' にかかる予約: ' + hitN + '組 ' + hitP + '名';
    const txt = head + '\n' + (lines.length ? lines.join('\n') : '（ありません）');
    box.innerHTML = '<h2 style="font-size:20px;margin:0 0 8px">' + esc(head) + '</h2>' + (err ? '<p style="color:#c00">一部読めませんでした: ' + esc(err) + '</p>' : '')
      + '<p><button id="smc" style="font-size:15px;padding:6px 14px">この結果をコピー</button> <button id="smx" style="font-size:15px;padding:6px 14px">閉じる</button></p>'
      + '<pre style="white-space:pre-wrap;font:15px/1.7 sans-serif">' + esc(lines.length ? lines.join('\n') : 'この時間帯にかかる予約はありません。') + '</pre>';
    document.getElementById('smx').onclick = () => box.remove();
    document.getElementById('smc').onclick = () => { navigator.clipboard.writeText(txt).then(() => alert('コピーしました。つむぎに貼りつけて送ってください'), () => alert('コピーできませんでした。画面の文字を長押しで選んでコピーしてください')); };
  };
  // iPadでも動くように、別窓は使わず今の画面を整理表に切り替える
  const w = window;
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(255,255,255,.9);display:flex;align-items:center;justify-content:center;font:18px sans-serif';
  ov.textContent = '整理表を作っています…'; if (!auto) document.body.appendChild(ov);
  const sx = window.scrollX, sy = window.scrollY;
  try {
    const r = await fetch('/graphql', { method: 'POST', credentials: 'include', headers: { 'accept': 'application/graphql-response+json,application/json;q=0.9', 'content-type': 'application/json', 'x-restaurant-id': rid, 'x-from': location.origin }, body: JSON.stringify({ operationName: 'SeatSelection', variables: { date }, query: Q }) });
    const j = await r.json();
    if (!j.data) throw new Error(JSON.stringify(j.errors || j).slice(0, 200));
    const d = j.data, oh = d.calendarDate && d.calendarDate.officeHour || {};
    const now = new Date(Date.now() + 9 * 3600e3);
    const norm = {
      date, arrange: date === jst, navJs: 'window.__seiriGo', open: oh.lunchTimeFrom || oh.dinnerTimeFrom || '11:00', close: oh.dinnerTimeTo || oh.lunchTimeTo || '21:00',
      made: (now.getUTCMonth() + 1) + '/' + now.getUTCDate() + ' ' + now.getUTCHours() + ':' + String(now.getUTCMinutes()).padStart(2, '0'),
      reloadJs: "clearTimeout(window.__seiriTimer);location.href='/tn/time-schedule/" + date + "?r='+Date.now()",
      autoNote: '5分ごとに自動で更新',
      seats: d.seats.slice().sort((x, y) => x.displayOrder - y.displayOrder).map(s => ({ name: s.name, type: s.seatType.name, blocked: (s.onlineBookingBlockings || []).length > 0 })),
      bookings: d.bookings.edges.map(e => e.node).map(n => ({ from: n.timeFrom, to: n.timeTo, name: (n.lastNameKana || n.lastName || '') + ' ' + (n.firstNameKana || n.firstName || ''), n: n.numberOfPeople, kids: n.numberOfChildren || 0, tel: n.telephoneNumber || '', seats: (n.seats || []).map(s => s.name), status: n.bookingStatus, req: n.requestsAndComments, memo: n.memo, cs: (n.choiceSeat && n.choiceSeat.seatTypeName) || '', ht: n.bookingRoute === 'OTHER_NET' ? 1 : 0 }))
    };
    norm.parent = true; window.__seiriNorm = norm;
    // 開いたまま描き直す（ほかのタブレットで席を動かしたときなど）
    window.__seiriRedraw = function () { const x = window.scrollX, y = window.scrollY; w.document.open(); w.document.write(seiriBuild(window.__seiriNorm)); w.document.close(); window.scrollTo(x, y); };
    // 共有中なら、その日の予約をSupabaseへ送る（ほかのタブレットは食べログを開かなくても見られる）
    window.__seiriPushSnap = function () {
      let pin = ''; try { pin = JSON.parse(localStorage.getItem('seiri-pin') || '""'); } catch (e) {}
      if (!pin) return;
      const n = window.__seiriNorm, data = {}; Object.keys(n).forEach(k => { if (!/^(navJs|reloadJs|autoNote|parent)$/.test(k)) data[k] = n[k]; });
      fetch('https://qflnjyqkuczadlutvrxs.supabase.co/rest/v1/rpc/seiri_push', { method: 'POST', headers: { 'apikey': 'sb_publishable_3dbrAMr925n4HB31i-hdbg_P-SE3FLB', 'Authorization': 'Bearer sb_publishable_3dbrAMr925n4HB31i-hdbg_P-SE3FLB', 'Content-Type': 'application/json' }, body: JSON.stringify({ p_pin: pin, p_d: n.date, p_data: data }) })
        .then(r => r.json()).then(t => { if (t) window.__seiriSnapAt = t; }).catch(() => {});
    };
    const html = seiriBuild(norm);
    w.document.open(); w.document.write(html); w.document.close();
    if (auto) window.scrollTo(sx, sy);
    window.__seiriPushSnap();
    // 開いている間は5分ごとに読み直す
    window.__seiriTimer = setTimeout(() => { window.__seiriAuto = true; window.__seiriGo(date); }, 5 * 60 * 1000);
  } catch (e) { if (auto) { window.__seiriTimer = setTimeout(() => { window.__seiriAuto = true; window.__seiriGo(date); }, 60 * 1000); return; } ov.style.color = '#c00'; ov.innerHTML = '<p style="font:16px sans-serif;padding:20px;color:#c00">読み込めませんでした。食べログノートにログインしているか確かめてください。<br><small>' + String(e.message || e).replace(/</g, '&lt;') + '</small><br><button onclick="this.parentNode.parentNode.remove()">閉じる</button></p>'; }
})();
};window.__seiriRun();