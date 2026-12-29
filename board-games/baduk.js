/* =====================================================================
 * 바둑 규칙·계가·컴퓨터 상대·퍼즐 (baduk.js) v1.0 — 별정원 보드게임방
 * ---------------------------------------------------------------------
 * 화면(DOM)을 쓰지 않아서 화면 쪽과 계산 일꾼(baduk-worker.js)이 같이 써요.
 *  - 판: n×n (9·13·19). 점 번호 p = y*n + x (y: 위→아래)
 *  - 돌: 0 빈 점, 1 흑(아이, 먼저 둠), 2 백
 *  - 상태: { n, b(배열), turn, ko(바로 되따낼 수 없는 점, 없으면 -1), caps:[0,흑이 딴 돌,백이 딴 돌], passes, ply, mode, target }
 *  - 규칙: 자충수 금지(상대 돌을 따내면 됨), 단순 패(바로 되따내기 금지), 둘 다 쉬면 끝
 *  - 계가: 한국식(집 + 따낸 돌 + 죽은 돌), 백에 덤. 따먹기 바둑(mode 'cap')은 target개를 먼저 따면 이김
 * ===================================================================== */
(function (root) {
  'use strict';
  const other = c => 3 - c;

  /* ---------- 이웃 표 (판 크기마다 한 번만 만듦) ---------- */
  const NB = {};
  function nbrs(n) {
    if (NB[n]) return NB[n];
    const t = [];
    for (let p = 0; p < n * n; p++) {
      const x = p % n, y = (p / n) | 0, a = [];
      if (x > 0) a.push(p - 1); if (x < n - 1) a.push(p + 1); if (y > 0) a.push(p - n); if (y < n - 1) a.push(p + n);
      t.push(a);
    }
    return (NB[n] = t);
  }
  const DIAG = {};
  function diags(n) {
    if (DIAG[n]) return DIAG[n];
    const t = [];
    for (let p = 0; p < n * n; p++) {
      const x = p % n, y = (p / n) | 0, a = [];
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < n && yy >= 0 && yy < n) a.push(yy * n + xx); }
      t.push(a);
    }
    return (DIAG[n] = t);
  }

  /* ---------- 시작 ---------- */
  function starPoints(n) {
    if (n === 9) return [[2, 2], [6, 2], [4, 4], [2, 6], [6, 6]];
    if (n === 13) return [[3, 3], [9, 3], [6, 6], [3, 9], [9, 9]];
    return [[3, 3], [9, 3], [15, 3], [3, 9], [9, 9], [15, 9], [3, 15], [9, 15], [15, 15]];
  }
  // 치석 놓는 순서 (흑이 미리 놓는 돌)
  function handiPoints(n, k) {
    const s = starPoints(n), c = s.find(([x, y]) => x === (n - 1) / 2 && y === (n - 1) / 2);
    const corners = s.filter(([x, y]) => x !== (n - 1) / 2 && y !== (n - 1) / 2);
    const order = [corners[3], corners[0], corners[2], corners[1]];   // 오른쪽 아래·왼쪽 위·왼쪽 아래·오른쪽 위
    const out = order.slice(0, Math.min(k, 4)); if (k >= 5 && c) out.push(c);
    return out.map(([x, y]) => y * n + x);
  }
  function start(n, opt) {
    opt = opt || {};
    const st = { n, b: Array(n * n).fill(0), turn: 1, ko: -1, caps: [0, 0, 0], passes: 0, ply: 0, mode: opt.mode || 'go', target: opt.target || 3, handi: 0 };
    if (opt.handi >= 2) { handiPoints(n, opt.handi).forEach(p => { st.b[p] = 1; }); st.turn = 2; st.handi = opt.handi; }
    return st;
  }
  function fromRows(rows, turn) {
    // rows: ['..X.O', ...] X 흑, O 백, . 빈 점 (정사각형)
    const n = rows.length, b = [];
    rows.forEach(r => r.split('').forEach(ch => b.push(ch === 'X' ? 1 : ch === 'O' ? 2 : 0)));
    return { n, b, turn: turn || 1, ko: -1, caps: [0, 0, 0], passes: 0, ply: 0, mode: 'go', target: 3, handi: 0 };
  }

  /* ---------- 무리(이어진 돌)와 숨구멍 ---------- */
  function group(b, n, p) {
    const c = b[p], N = nbrs(n), stones = [p], libs = new Set(), seen = new Uint8Array(n * n); seen[p] = 1;
    for (let i = 0; i < stones.length; i++) {
      for (const q of N[stones[i]]) {
        if (seen[q]) continue;
        if (b[q] === c) { seen[q] = 1; stones.push(q); } else if (b[q] === 0) libs.add(q);
      }
    }
    return { c, stones, libs: Array.from(libs) };
  }
  // 둘 수 있으면 새 상태, 못 두면 null + 이유(why)
  function tryPlay(st, p) {
    const n = st.n, N = nbrs(n), b = st.b, c = st.turn, o = other(c);
    if (p < 0) return { st: { n, b, turn: o, ko: -1, caps: st.caps, passes: st.passes + 1, ply: st.ply + 1, mode: st.mode, target: st.target, handi: st.handi } };
    if (b[p] !== 0) return { why: 'occupied' };
    if (p === st.ko) return { why: 'ko' };
    const nb = b.slice(); nb[p] = c;
    let captured = [];
    for (const q of N[p]) if (nb[q] === o) { const g = group(nb, n, q); if (!g.libs.length) { g.stones.forEach(s => { nb[s] = 0; }); captured = captured.concat(g.stones); } }
    const mine = group(nb, n, p);
    if (!mine.libs.length) return { why: 'suicide' };
    // 패: 돌 하나를 따냈고, 놓은 돌이 혼자이며 숨구멍이 하나뿐이면 그 자리는 바로 되따낼 수 없음
    const ko = captured.length === 1 && mine.stones.length === 1 && mine.libs.length === 1 ? captured[0] : -1;
    const caps = st.caps.slice(); caps[c] += captured.length;
    return { st: { n, b: nb, turn: o, ko, caps, passes: 0, ply: st.ply + 1, mode: st.mode, target: st.target, handi: st.handi }, captured };
  }
  function legal(st, p) { return !!tryPlay(st, p).st; }
  function legalMoves(st) { const out = []; for (let p = 0; p < st.n * st.n; p++) if (st.b[p] === 0 && legal(st, p)) out.push(p); return out; }
  function atariGroups(b, n, c) {   // c 색에서 숨구멍이 하나 남은 무리들
    const seen = new Uint8Array(n * n), out = [];
    for (let p = 0; p < n * n; p++) { if (b[p] !== c || seen[p]) continue; const g = group(b, n, p); g.stones.forEach(s => { seen[s] = 1; }); if (g.libs.length === 1) out.push(g); }
    return out;
  }
  // 따먹기 바둑에서 끝났나
  function capWinner(st) { if (st.mode !== 'cap') return 0; if (st.caps[1] >= st.target) return 1; if (st.caps[2] >= st.target) return 2; return 0; }

  /* ---------- 빠른 시뮬레이션용 판 (컴퓨터 친구) ---------- */
  // 한 판을 끝까지 빠르게 두는 일. 자기 눈은 메우지 않음.
  function isEyeish(b, n, p, c) {
    const N = nbrs(n)[p]; for (const q of N) if (b[q] !== c) return false;
    const D = diags(n)[p]; let bad = 0; for (const q of D) if (b[q] === other(c)) bad++;
    const edge = N.length < 4;
    return edge ? bad === 0 : bad < 2;
  }
  // 빠른 무리 읽기: 숨구멍을 limit개까지만 셈 (도장 배열을 다시 써서 빠르게)
  const STAMP = {};
  function stamp(n) { let s = STAMP[n]; if (!s) s = STAMP[n] = { g: new Int32Array(n * n), l: new Int32Array(n * n), gen: 1, stk: new Int32Array(n * n) }; s.gen++; return s; }
  function libsUpTo(b, n, p, limit) {
    const N = nbrs(n), c = b[p], S = stamp(n), g = S.gen, stk = S.stk; let sp = 0, cnt = 0, last = -1;
    stk[sp++] = p; S.g[p] = g;
    while (sp) {
      const q = stk[--sp];
      for (const r of N[q]) {
        const v = b[r];
        if (v === 0) { if (S.l[r] !== g) { S.l[r] = g; cnt++; last = r; if (cnt >= limit) return { cnt, last }; } }
        else if (v === c && S.g[r] !== g) { S.g[r] = g; stk[sp++] = r; }
      }
    }
    return { cnt, last };
  }
  function removeGroup(b, n, p) {
    const N = nbrs(n), c = b[p], stk = [p]; let k = 0; b[p] = 0;
    while (stk.length) { const q = stk.pop(); k++; for (const r of N[q]) if (b[r] === c) { b[r] = 0; stk.push(r); } }
    return k;
  }
  function quickLegal(b, n, p, c) {
    const N = nbrs(n)[p], o = other(c);
    for (const q of N) if (b[q] === 0) return true;
    for (const q of N) { if (b[q] === o && libsUpTo(b, n, q, 2).cnt === 1) return true; if (b[q] === c && libsUpTo(b, n, q, 2).cnt >= 2) return true; }
    return false;
  }
  function playoutMove(b, n, c, ko, rnd, last) {
    const N = nbrs(n), o = other(c);
    if (last >= 0) {
      // 방금 둔 수 둘레: 단수 된 상대 돌 따내기, 단수 된 내 돌 달아나기
      for (const q of N[last]) {
        if (b[q] === c) { const L = libsUpTo(b, n, q, 2); if (L.cnt === 1 && L.last !== ko && rnd() < 0.6 && quickLegal(b, n, L.last, c)) { b[L.last] = c; const ok = libsUpTo(b, n, L.last, 3).cnt >= 2; b[L.last] = 0; if (ok) return L.last; } }
      }
      const L0 = b[last] === o ? libsUpTo(b, n, last, 2) : null;
      if (L0 && L0.cnt === 1 && L0.last !== ko && quickLegal(b, n, L0.last, c) && rnd() < 0.8) return L0.last;
    }
    const tot = n * n, s = (rnd() * tot) | 0;
    for (let i = 0; i < tot; i++) {
      const p = (s + i) % tot; if (b[p] || p === ko) continue;
      if (isEyeish(b, n, p, c)) continue;
      if (quickLegal(b, n, p, c)) return p;
    }
    return -1;
  }
  function placeFast(b, n, p, c) {
    const N = nbrs(n)[p], o = other(c); b[p] = c; let cap = 0, lastCap = -1;
    for (const q of N) if (b[q] === o && libsUpTo(b, n, q, 1).cnt === 0) { cap += removeGroup(b, n, q); lastCap = q; }
    let ko = -1; if (cap === 1) { const L = libsUpTo(b, n, p, 2); if (L.cnt === 1 && N.every(q => b[q] !== c)) ko = lastCap; }
    return { cap, ko };
  }
  // 넓이로 센 점수(흑-백, 덤 빼기 전): 돌 + 그 색만 닿는 빈 점
  function areaScore(b, n) {
    const N = nbrs(n); let s = 0;
    for (let p = 0; p < n * n; p++) {
      if (b[p] === 1) s++; else if (b[p] === 2) s--;
      else { let bl = false, wh = false; for (const q of N[p]) { if (b[q] === 1) bl = true; else if (b[q] === 2) wh = true; } if (bl && !wh) s++; else if (wh && !bl) s--; }
    }
    return s;
  }
  function playout(st, rnd, own) {
    const n = st.n, b = Int8Array.from(st.b); let c = st.turn, ko = st.ko, passes = 0, last = -1;
    const caps = st.caps.slice(), lim = n * n * 3;
    for (let i = 0; i < lim && passes < 2; i++) {
      const p = playoutMove(b, n, c, ko, rnd, last);
      if (p < 0) { passes++; ko = -1; last = -1; c = other(c); continue; }
      passes = 0; last = p; const r = placeFast(b, n, p, c); ko = r.ko; caps[c] += r.cap;
      if (st.mode === 'cap' && caps[c] >= st.target) return c === 1 ? 1 : -1;
      c = other(c);
    }
    if (own) for (let p = 0; p < n * n; p++) { let v = b[p] === 1 ? 1 : b[p] === 2 ? -1 : 0; if (!v) { let bl = 0, wh = 0; for (const q of nbrs(n)[p]) { if (b[q] === 1) bl = 1; else if (b[q] === 2) wh = 1; } v = bl && !wh ? 1 : wh && !bl ? -1 : 0; } own[p] += v; }
    if (st.mode === 'cap') return caps[1] > caps[2] ? 1 : caps[2] > caps[1] ? -1 : 0;
    return areaScore(b, n) - (st.komi == null ? 6.5 : st.komi) > 0 ? 1 : -1;
  }
  function rng(seed) {
    let s = (Math.imul((seed >>> 0) ^ 0x9e3779b9, 0x85ebca6b) ^ 0xc2b2ae35) >>> 0 || 1;
    const nx = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    nx(); nx(); nx(); return nx;
  }

  /* ---------- 컴퓨터 친구 ---------- */
  // 쉬운 눈: 따낼 수 있으면 따내고, 내 돌이 단수면 달아나고, 스스로 단수가 되는 수는 피함
  function tactical(st, r) {
    const n = st.n, c = st.turn, o = other(c), b = st.b;
    const caps = atariGroups(b, n, o).sort((a, b) => b.stones.length - a.stones.length);
    for (const g of caps) if (legal(st, g.libs[0])) return { p: g.libs[0], why: 'cap' };
    const mine = atariGroups(b, n, c).sort((a, b) => b.stones.length - a.stones.length);
    for (const g of mine) {
      const p = g.libs[0]; const t = tryPlay(st, p); if (!t.st) continue;
      const ng = group(t.st.b, n, p); if (ng.libs.length >= 2) return { p, why: 'run' };
    }
    return null;
  }
  function selfAtari(st, p) { const t = tryPlay(st, p); if (!t.st) return true; const g = group(t.st.b, st.n, p); return g.libs.length === 1 && g.stones.length > 1 && !(t.captured && t.captured.length); }
  function candidates(st) {
    const n = st.n, b = st.b, c = st.turn, out = [];
    for (let p = 0; p < n * n; p++) { if (b[p] || p === st.ko) continue; if (isEyeish(b, n, p, c)) continue; if (!legal(st, p)) continue; out.push(p); }
    return out;
  }
  // 몬테카를로 나무 찾기 (UCT). ms만큼 생각하거나 iters번 둬 봄
  function mcts(st, iters, ms, r) {
    const cand = candidates(st); if (!cand.length) return { p: -1 };
    const nodes = cand.map(p => ({ p, w: 0, v: 0, st: tryPlay(st, p).st }));
    const t0 = Date.now(), me = st.turn;
    let total = 0;
    for (let i = 0; i < iters; i++) {
      if (ms && (i & 31) === 0 && Date.now() - t0 > ms) break;
      let best = null, bv = -1;
      for (const nd of nodes) { const u = nd.v ? nd.w / nd.v + 1.1 * Math.sqrt(Math.log(total + 1) / nd.v) : 1e9 + r(); if (u > bv) { bv = u; best = nd; } }
      const res = best.st.mode === 'cap' && capWinner(best.st) ? (capWinner(best.st) === 1 ? 1 : -1) : playout(best.st, r);
      best.v++; total++; if ((res > 0 && me === 1) || (res < 0 && me === 2)) best.w++;
    }
    nodes.sort((a, b) => b.v - a.v);
    return { p: nodes[0].p, rate: nodes[0].v ? nodes[0].w / nodes[0].v : 0, total };
  }
  // 끝낼 때가 됐나: 남은 빈 점이 모두 누구 땅인지 정해졌으면 쉼
  function settled(st, r) {
    const n = st.n, own = new Float64Array(n * n), K = 60;
    for (let i = 0; i < K; i++) playout(st, r, own);
    let open = 0;
    for (let p = 0; p < n * n; p++) if (!st.b[p] && Math.abs(own[p] / K) < 0.8) open++;
    return open === 0;
  }
  const CFG = { 3: [1200, 600], 4: [5000, 1500], 5: [20000, 3000] };
  function aiMove(state) {
    const st = state.st, lv = state.level || 2, r = rng(state.seed || 1), n = st.n;
    if (st.komi == null) st.komi = state.komi == null ? 6.5 : state.komi;
    const cand = candidates(st);
    if (!cand.length) return -1;
    if (st.mode !== 'cap' && st.passes >= 1 && settled(st, r)) return -1;   // 상대가 쉬었고 다 정해졌으면 같이 쉼
    if (lv === 1) {
      const t = tactical(st, r); if (t && t.why === 'cap' && r() < 0.5) return t.p;
      const good = cand.filter(p => !selfAtari(st, p)); const a = good.length ? good : cand;
      return a[(r() * a.length) | 0];
    }
    const t = tactical(st, r);
    if (lv === 2) {
      if (t && r() < 0.9) return t.p;
      // 내 돌·상대 돌 가까이 (판 가장자리 첫 줄은 덜 둠)
      const near = cand.filter(p => { const x = p % n, y = (p / n) | 0; if (st.ply < 6 && (x === 0 || y === 0 || x === n - 1 || y === n - 1)) return false; return !selfAtari(st, p) && nbrs(n)[p].concat(diags(n)[p]).some(q => st.b[q]); });
      const a = near.length && st.ply > 2 ? near : cand.filter(p => !selfAtari(st, p) && p % n > 1 && p % n < n - 2 && ((p / n) | 0) > 1 && ((p / n) | 0) < n - 2);
      const pool = a.length ? a : cand; return pool[(r() * pool.length) | 0];
    }
    let [iters, ms] = CFG[lv] || CFG[3];
    if (n >= 13) { iters = Math.min(iters, 4000); ms = Math.min(ms, 1500); }   // 13줄은 계산이 무거워서 박사·마루를 같은 힘으로
    if (t && t.why === 'cap' && lv >= 3) {
      // 큰 돌을 따낼 기회는 우선 고려하되, 몬테카를로가 더 좋은 수를 찾으면 그것을 둠
      const m = mcts(st, iters, ms, r);
      return m.p;
    }
    const m = mcts(st, iters, ms, r);
    if (st.mode !== 'cap' && m.rate < 0.04 && st.ply > n * n / 2) return -1;   // 거의 졌으면 쉬기
    return m.p;
  }

  /* ---------- 계가 ---------- */
  // 죽은 돌 짐작: 여러 번 끝까지 둬 보고 상대 땅이 되는 무리
  function guessDead(st, seed) {
    const n = st.n, r = rng(seed || 7), own = new Float64Array(n * n), K = 160;
    const s2 = Object.assign({}, st, { turn: 1, ko: -1, passes: 0 });
    for (let i = 0; i < K; i++) playout(i % 2 ? s2 : Object.assign({}, s2, { turn: 2 }), r, own);
    const dead = new Uint8Array(n * n), seen = new Uint8Array(n * n);
    for (let p = 0; p < n * n; p++) {
      if (!st.b[p] || seen[p]) continue;
      const g = group(st.b, n, p); g.stones.forEach(s => { seen[s] = 1; });
      const avg = g.stones.reduce((a, s) => a + own[s], 0) / g.stones.length / K;
      const sign = st.b[p] === 1 ? 1 : -1;
      if (avg * sign < -0.35) g.stones.forEach(s => { dead[s] = 1; });
    }
    return dead;
  }
  function toggleDead(st, dead, p) {
    if (!st.b[p]) return dead; const g = group(st.b, st.n, p), v = dead[p] ? 0 : 1, d = dead.slice ? dead.slice() : new Uint8Array(dead);
    // 같은 색으로 둘러싸인 이웃 무리까지 한 번에 (빈 점을 건너 이어진 돌)
    g.stones.forEach(s => { d[s] = v; });
    return d;
  }
  // 한국식 계가: 집(그 색 돌로만 둘러싸인 빈 점, 죽은 돌 자리 포함) + 따낸 돌 + 죽은 돌
  function countScore(st, dead, komi) {
    const n = st.n, N = nbrs(n), b = st.b.slice(), owner = new Int8Array(n * n);
    let deadBy = [0, 0, 0];
    for (let p = 0; p < n * n; p++) if (dead && dead[p] && b[p]) { deadBy[other(b[p])]++; b[p] = 0; }
    const seen = new Uint8Array(n * n); let terr = [0, 0, 0];
    for (let p = 0; p < n * n; p++) {
      if (b[p] || seen[p]) continue;
      const reg = [p], touch = new Set(); seen[p] = 1;
      for (let i = 0; i < reg.length; i++) for (const q of N[reg[i]]) { if (b[q]) touch.add(b[q]); else if (!seen[q]) { seen[q] = 1; reg.push(q); } }
      if (touch.size === 1) { const c = touch.values().next().value; terr[c] += reg.length; reg.forEach(q => { owner[q] = c; }); }
    }
    const k = komi == null ? 6.5 : komi;
    const black = terr[1] + st.caps[1] + deadBy[1], white = terr[2] + st.caps[2] + deadBy[2] + k;
    return { black, white, terr, caps: st.caps.slice(), deadBy, komi: k, owner, winner: black > white ? 1 : white > black ? 2 : 0 };
  }

  /* ---------- 축(사다리) 읽기 ---------- */
  // 공격하는 쪽(atk)이 무리 g를 잡을 수 있나 (단수 → 달아나기를 끝까지)
  function ladderCaptures(st, gp, atk, depth) {
    depth = depth == null ? 40 : depth;
    const n = st.n, g = group(st.b, n, gp); if (st.b[gp] === 0) return true;
    if (g.libs.length === 1) {
      if (st.turn === atk) return legal(st, g.libs[0]);
      // 막는 쪽 차례: 둘러싼 돌을 따내거나 달아나기
      const def = st.turn;
      for (const q of g.stones) for (const nb of nbrs(n)[q]) if (st.b[nb] === atk) { const og = group(st.b, n, nb); if (og.libs.length === 1) { const t = tryPlay(st, og.libs[0]); if (t.st && !ladderCaptures(t.st, gp, atk, depth - 1)) return false; } }
      const t = tryPlay(st, g.libs[0]); if (!t.st) return true;
      const ng = group(t.st.b, n, gp); if (ng.libs.length >= 3) return false; if (ng.libs.length <= 1) return true;
      if (depth <= 0) return false;
      return ladderCaptures(t.st, gp, atk, depth - 1);
    }
    if (g.libs.length === 2 && st.turn === atk) {
      if (depth <= 0) return false;
      for (const l of g.libs) { const t = tryPlay(st, l); if (!t.st) continue; if (group(t.st.b, n, gp).libs.length === 1 && ladderCaptures(t.st, gp, atk, depth - 1)) return true; }
      return false;
    }
    return false;
  }

  /* ---------- 사활 읽기 (작은 구역 안에서 끝까지) ---------- */
  function trueEyes(b, n, tgtStones, c) {
    const set = new Set(tgtStones), N = nbrs(n); let eyes = 0;
    for (let p = 0; p < n * n; p++) { if (b[p]) continue; if (N[p].every(q => b[q] === c && set.has(q))) eyes++; }
    return eyes;
  }
  function lifeSearch(st, tgt, region, atk, depth, memo, lastPass) {
    const n = st.n, c = other(atk);
    if (st.b[tgt] !== c) return true;           // 잡혔음
    const g = group(st.b, n, tgt);
    if (trueEyes(st.b, n, g.stones, c) >= 2) return false;
    if (depth <= 0) return false;
    const key = st.b.join('') + st.turn + st.ko + ':' + depth + (lastPass ? 'p' : '');
    if (memo.has(key)) return memo.get(key);
    const moves = region.filter(p => !st.b[p] && legal(st, p));
    let res;
    if (st.turn === atk) {
      res = false;
      for (const p of moves) { if (lifeSearch(tryPlay(st, p).st, tgt, region, atk, depth - 1, memo, false)) { res = true; break; } }
      if (!res && !lastPass) res = lifeSearch(tryPlay(st, -1).st, tgt, region, atk, depth - 1, memo, true);
    } else {
      res = true;
      for (const p of moves) { if (!lifeSearch(tryPlay(st, p).st, tgt, region, atk, depth - 1, memo, false)) { res = false; break; } }
      if (res) { if (lastPass) res = false; else res = lifeSearch(tryPlay(st, -1).st, tgt, region, atk, depth - 1, memo, true); }
    }
    memo.set(key, res); return res;
  }

  /* ---------- 퍼즐 ---------- */
  const PZ_INFO = {
    capture: { title: '따내기', say: '한 수로 백 돌을 따낼 수 있어. 어디일까?' },
    escape: { title: '단수 탈출', say: '흑 돌이 단수야! 잡히지 않게 살려 봐' },
    life: { title: '살리기', say: '흑 돌이 두 눈을 만들어 살 수 있는 곳을 찾아 봐' },
    kill: { title: '잡기', say: '백 돌이 두 눈을 못 만들게 하는 곳을 찾아 봐' },
    ladder: { title: '축으로 잡기', say: '계속 단수를 쳐서 판 끝까지 몰아 잡아 봐' }
  };
  // 사활 모양(왼쪽 위 귀). X = 안쪽 무리, O = 둘러싼 벽, . = 눈자리(구역), - = 상관없는 빈 점
  const SHAPES = [
    ['X...XO', 'XXXXXO', 'OOOOOO'],                          // 일자 셋 (가운데)
    ['..XO', '.XXO', 'XXOO', 'OOO-'],                        // 꺾인 셋 (귀)
    ['X...XO', 'XX.XXO', 'XXXXXO', 'OOOOOO'],                // 볼록 넷
    ['...XO', '..XXO', 'XXXOO', 'OOO--'],                    // 뭉친 다섯 (귀)
    ['X....XO', 'XXX.XXO', 'OXXXXXO', '-OOOOOO'],            // 다섯 (볼록 하나)
    ['X..XO', 'XX.XO', 'OXXXO', '-OOOO']                     // 꺾인 셋 (변)
  ];
  function shapePuzzle(si, variant, kind) {
    const S = SHAPES[si], n = 9, b = Array(n * n).fill(0), region = [];
    const h = S.length, w = Math.max(...S.map(r => r.length));
    const tr = (x, y) => { // 돌리기·뒤집기 (귀 모양이 다른 귀로)
      let X = x, Y = y; if (variant & 4) { const t = X; X = Y; Y = t; }
      if (variant & 1) X = n - 1 - X; if (variant & 2) Y = n - 1 - Y; return Y * n + X;
    };
    const inner = kind === 'life' ? 1 : 2, wall = other(inner);
    let tgt = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < S[y].length; x++) {
      const ch = S[y][x], p = tr(x, y);
      if (ch === 'X') { b[p] = inner; if (tgt < 0) tgt = p; } else if (ch === 'O') b[p] = wall; else if (ch === '.') region.push(p);
    }
    const st = { n, b, turn: 1, ko: -1, caps: [0, 0, 0], passes: 0, ply: 0, mode: 'go', target: 3, handi: 0, komi: 0 };
    return { st, region, tgt, atk: kind === 'life' ? 2 : 1 };
  }
  function solveShape(si, variant, kind) {
    const P = shapePuzzle(si, variant, kind), { st, region, tgt, atk } = P;
    const ans = [];
    for (const p of region) {
      const t = tryPlay(st, p); if (!t.st) continue;
      const atkWins = lifeSearch(t.st, tgt, region, atk, 18, new Map(), false);
      if (kind === 'life' ? !atkWins : atkWins) ans.push(p);
    }
    return { P, ans };
  }
  function genPuzzle(type, seed, level) {
    const r = rng(seed * 2654435761 + 91); level = level || 1;
    if (type === 'life' || type === 'kill') {
      for (let k = 0; k < 40; k++) {
        const si = (r() * SHAPES.length) | 0, v = (r() * 8) | 0, { P, ans } = solveShape(si, v, type);
        if (!ans.length || ans.length > 2 || ans.length === P.region.length) continue;
        return { type, st: P.st, ans: ans.map(p => [p]), title: PZ_INFO[type].title, say: PZ_INFO[type].say, seed, mark: P.tgt };
      }
      return null;
    }
    const n = 9;
    for (let tr = 0; tr < 3000; tr++) {
      // 무작위로 조금 둔 판에서 문제가 되는 모양 찾기
      let st = start(n); const moves = 10 + ((r() * (8 + level * 6)) | 0);
      for (let i = 0; i < moves; i++) { const c = candidates(st); if (!c.length) break; const p = c[(r() * c.length) | 0]; st = tryPlay(st, p).st; }
      st = Object.assign({}, st, { turn: 1, ko: -1, passes: 0, caps: [0, 0, 0], komi: 6.5 });
      if (type === 'capture') {
        const at = atariGroups(st.b, n, 2).filter(g => legal(st, g.libs[0]) && g.stones.length >= (level >= 3 ? 2 : 1));
        if (at.length !== 1) continue;
        if (atariGroups(st.b, n, 1).length) continue;
        return { type, st, ans: [[at[0].libs[0]]], title: PZ_INFO.capture.title, say: PZ_INFO.capture.say, seed, mark: at[0].stones[0] };
      }
      if (type === 'escape') {
        const mine = atariGroups(st.b, n, 1); if (mine.length !== 1) continue;
        if (atariGroups(st.b, n, 2).some(g => !mine[0].stones.some(s => nbrs(n)[s].includes(g.stones[0])))) continue;
        const gp = mine[0].stones[0], ans = [];
        for (const p of legalMoves(st)) {
          const t = tryPlay(st, p).st; if (t.b[gp] !== 1) continue;
          const g = group(t.b, n, gp); if (g.libs.length < 2) continue;
          if (!ladderCaptures(t, gp, 2, 30)) ans.push(p);
        }
        if (!ans.length || ans.length > 2) continue;
        return { type, st, ans: ans.map(p => [p]), title: PZ_INFO.escape.title, say: PZ_INFO.escape.say, seed, mark: gp };
      }
    }
    return null;
  }
  const DAILY = { 1: ['capture', 'escape', 'capture'], 2: ['capture', 'escape', 'life'], 3: ['escape', 'life', 'kill'], 4: ['life', 'kill', 'escape'], 5: ['life', 'kill', 'kill'] };
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function dailySet(day, pid, level) {
    const base = hash('baduk|' + day + '|' + pid), types = DAILY[Math.max(1, Math.min(5, level || 1))], out = [];
    for (let i = 0; i < 3; i++) { let p = null, k = 0; while (!p && k < 6) p = genPuzzle(types[i], base + i * 7919 + k++ * 104729, level); if (p) out.push(p); }
    return out;
  }

  /* ---------- 배우기 8단계 ----------
   * kind 'libs': 표시한 돌의 숨구멍을 모두 누르기 / 'puzzle': 정답 수 두기 / 'gen': 만든 퍼즐 */
  const R = rows => fromRows(rows);
  const LESSONS = [
    { id: 'b1', title: '숨구멍', icon: '🎈', intro: ['돌 옆 빈 점은 돌이 숨 쉬는 숨구멍이야.', '반짝이는 돌의 숨구멍(풍선)을 모두 눌러 봐!'], items: [
      { kind: 'libs', rows: ['.........', '.........', '.........', '.........', '....O....', '.........', '.........', '.........', '.........'], mark: [4, 4] },
      { kind: 'libs', rows: ['O........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'], mark: [0, 0] },
      { kind: 'libs', rows: ['.........', '.........', '..OO.....', '...X.....', '.........', '.........', '.........', '.........', '.........'], mark: [2, 2] }] },
    { id: 'b2', title: '따내기', icon: '✋', intro: ['숨구멍을 모두 막으면 그 돌을 따내!', '따낸 돌은 내 점수가 돼.'], items: [
      { kind: 'puzzle', rows: ['.........', '.........', '....X....', '...XO....', '....X....', '.........', '.........', '.........', '.........'], ans: [[5, 3]] },
      { kind: 'puzzle', rows: ['OX.......', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'], ans: [[0, 1]] },
      { kind: 'puzzle', rows: ['.........', '..XX.....', '.XOOX....', '..X......', '.........', '.........', '.........', '.........', '.........'], ans: [[3, 3]] }] },
    { id: 'b3', title: '단수에서 달아나기', icon: '🏃', intro: ['숨구멍이 하나만 남은 걸 \'단수\'라고 해.', '단수가 되면 늘어서 숨구멍을 늘려야 살아!'], items: [
      { kind: 'puzzle', rows: ['.........', '.........', '....O....', '...OXO...', '.........', '.........', '.........', '.........', '.........'], ans: [[4, 4]], keep: [4, 3] },
      { kind: 'puzzle', rows: ['.........', '..O......', '.OXO.....', '.........', '.........', '.........', '.........', '.........', '.........'], ans: [[2, 3]], keep: [2, 2] },
      { kind: 'gen', type: 'escape', seed: 4 }] },
    { id: 'b4', title: '이어 붙이기와 끊기', icon: '🔗', intro: ['내 돌끼리 이으면 숨구멍이 많아져서 튼튼해.', '상대 돌이 이어지기 전에 사이를 끊으면 약해져!'], items: [
      { kind: 'puzzle', rows: ['.........', '.........', '..X.X....', '...O.....', '..O......', '.........', '.........', '.........', '.........'], ans: [[3, 2]], join: [[2, 2], [4, 2]] },
      { kind: 'puzzle', rows: ['.........', '.........', '..O.O....', '...X.....', '.........', '.........', '.........', '.........', '.........'], ans: [[3, 2]], cut: true },
      { kind: 'puzzle', rows: ['.........', '..X......', '.X.O.....', '..O......', '.........', '.........', '.........', '.........', '.........'], ans: [[2, 2]], join: [[2, 1], [1, 2]] }] },
    { id: 'b5', title: '축(사다리)', icon: '🪜', intro: ['계속 단수를 쳐서 몰면 판 끝까지 달아나다 잡혀.', '이렇게 계단처럼 모는 걸 \'축\'이라고 해.'], items: [
      { kind: 'gen', type: 'ladder', rows: ['.........', '.........', '.........', '...XX....', '....O....', '....X....', '.........', '.........', '.........'], ans: [[5, 4]], mark: [4, 4] },
      { kind: 'gen', type: 'ladder', rows: ['.........', '.........', '.........', '....XX...', '...XO....', '.........', '.........', '.........', '.........'], ans: [[4, 5]], mark: [4, 4] }] },
    { id: 'b6', title: '못 두는 곳과 패', icon: '🚫', intro: ['숨구멍이 하나도 없는 곳엔 못 둬. 하지만 상대 돌을 따내면 둘 수 있어!', '패: 방금 돌 하나를 따낸 자리는 바로 되따낼 수 없어. 한 수 쉬고 따내.'], items: [
      { kind: 'puzzle', rows: ['.XO......', 'XO.O.....', '.XO......', '.........', '.........', '.........', '.........', '.........', '.........'], ans: [[2, 1]], note: '백 돌에 둘러싸인 빈 점이지만, 거기 두면 백 돌 하나를 따내서 둘 수 있어!' },
      { kind: 'puzzle', rows: ['.........', '.........', '...XO....', '..XO.O...', '...XO....', '.........', '.........', '.........', '.........'], ans: [[4, 3]], note: '단수인 백 돌을 따내 봐. 따낸 뒤 그 자리가 패가 돼!' }] },
    { id: 'b7', title: '집 짓기', icon: '🏠', intro: ['내 돌로 둘러싼 빈 점이 내 \'집\'이야.', '울타리에 뚫린 틈을 막으면 집이 완성돼!'], items: [
      { kind: 'puzzle', rows: ['...X.....', '...X.....', '...X.....', '.........', 'XXXX.....', '.........', '.........', '.........', '.........'], ans: [[3, 3]] },
      { kind: 'puzzle', rows: ['.....X...', '.....X...', '.....X...', '......X..', '..XXX.X..', '.X.......', 'X........', '.........', '.........'], ans: [[5, 4]] }] },
    { id: 'b8', title: '두 눈(살기)', icon: '👀', intro: ['돌 무리 안에 따로 떨어진 빈 점(눈)이 두 개면 절대 안 잡혀.', '눈을 두 개 만들면 살고, 하나뿐이면 잡혀.'], items: [
      { kind: 'shape', si: 0, v: 0, type: 'life' }, { kind: 'shape', si: 1, v: 0, type: 'life' }, { kind: 'shape', si: 0, v: 3, type: 'kill' }] }
  ];
  function lessonItem(li, k) {
    const it = LESSONS[li].items[k], n = 9, at = (x, y) => y * n + x;
    if (it.kind === 'libs') { const st = R(it.rows); const g = group(st.b, n, at(...it.mark)); return { kind: 'libs', st, mark: at(...it.mark), ans: g.libs.map(p => [p]), say: '반짝이는 돌의 숨구멍을 모두 눌러 봐 🎈' }; }
    if (it.kind === 'shape') { const { P, ans } = solveShape(it.si, it.v, it.type); return { kind: 'puzzle', type: it.type, st: P.st, ans: ans.map(p => [p]), mark: P.tgt, say: PZ_INFO[it.type].say }; }
    if (it.kind === 'gen' && it.type !== 'ladder') { const p = genPuzzle(it.type, 9000 + li * 50 + it.seed, 1); return p && Object.assign({ kind: 'puzzle' }, p); }
    const st = Object.assign(R(it.rows), { komi: 0 });
    return { kind: 'puzzle', type: it.type || 'lesson', st, ans: it.ans.map(([x, y]) => [at(x, y)]), mark: it.mark ? at(...it.mark) : (it.keep ? at(...it.keep) : -1), say: it.note || LESSONS[li].intro[LESSONS[li].intro.length - 1], join: it.join && it.join.map(([x, y]) => at(x, y)), cut: it.cut };
  }

  /* ---------- 못 두는 이유 ---------- */
  function reason(why) { return why === 'ko' ? '패야! 바로 되따낼 수 없어. 다른 곳에 한 수 두고 따내' : why === 'suicide' ? '여긴 숨구멍이 없어서 못 둬' : why === 'occupied' ? '이미 돌이 있어' : ''; }

  root.Baduk = { start, fromRows, tryPlay, legal, legalMoves, group, atariGroups, capWinner, aiMove, mcts, guessDead, toggleDead, countScore, areaScore, ladderCaptures, lifeSearch, solveShape, genPuzzle, dailySet, LESSONS, lessonItem, PZ_INFO, SHAPES, starPoints, handiPoints, reason, nbrs, hash, rng, candidates, playout, settled };
})(typeof self !== 'undefined' ? self : this);
