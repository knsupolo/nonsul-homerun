/* =====================================================================
 * 체스 규칙·컴퓨터 상대·퍼즐 (chess.js) v1.0 — 별정원 보드게임방
 * ---------------------------------------------------------------------
 * 화면(DOM)을 쓰지 않아서 화면 쪽과 계산 일꾼(chess-worker.js)이 같이 써요.
 *  - 판: 길이 64 배열. 0번 = 맨 위 왼쪽(a8), 63번 = 맨 아래 오른쪽(h1)
 *  - 말: 흰색은 대문자 'PNBRQK', 검은색은 소문자 'pnbrqk', 빈칸 ''
 *  - 상태: { b, turn:'w'|'b', castle:'KQkq', ep:-1(앙파상 칸), half(50수), ply }
 *  - 아이는 항상 흰색(아래쪽, 먼저 둠)
 * ===================================================================== */
(function (root) {
  'use strict';
  const FILES = 'abcdefgh';
  const sqName = s => FILES[s & 7] + (8 - (s >> 3));
  const sqOf = n => (8 - +n[1]) * 8 + FILES.indexOf(n[0]);
  const colorOf = p => !p ? '' : p === p.toUpperCase() ? 'w' : 'b';
  const other = c => c === 'w' ? 'b' : 'w';
  const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const NAME = { p: '폰', n: '나이트', b: '비숍', r: '룩', q: '퀸', k: '킹' };

  function start() {
    const b = Array(64).fill('');
    'rnbqkbnr'.split('').forEach((p, i) => { b[i] = p; b[56 + i] = p.toUpperCase(); b[8 + i] = 'p'; b[48 + i] = 'P'; });
    return { b, turn: 'w', castle: 'KQkq', ep: -1, half: 0, ply: 0 };
  }
  function fromPieces(list, turn) {
    // list: [['K','e1'], ['q','d8'], ...]
    const b = Array(64).fill(''); list.forEach(([p, n]) => { b[sqOf(n)] = p; });
    return { b, turn: turn || 'w', castle: '', ep: -1, half: 0, ply: 0 };
  }
  const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const RD = [[-1, 0], [1, 0], [0, -1], [0, 1]], BD = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ok = (r, f) => r >= 0 && r < 8 && f >= 0 && f < 8;

  // c 색이 칸 s를 공격하나
  function attacked(b, s, c) {
    const r = s >> 3, f = s & 7;
    // 폰
    const pr = c === 'w' ? r + 1 : r - 1, P = c === 'w' ? 'P' : 'p';
    for (const df of [-1, 1]) if (ok(pr, f + df) && b[pr * 8 + f + df] === P) return true;
    const N = c === 'w' ? 'N' : 'n', K = c === 'w' ? 'K' : 'k';
    for (const [dr, df] of KN) if (ok(r + dr, f + df) && b[(r + dr) * 8 + f + df] === N) return true;
    for (const [dr, df] of KG) if (ok(r + dr, f + df) && b[(r + dr) * 8 + f + df] === K) return true;
    const R = c === 'w' ? 'R' : 'r', Q = c === 'w' ? 'Q' : 'q', B = c === 'w' ? 'B' : 'b';
    for (const [dr, df] of RD) { let rr = r + dr, ff = f + df; while (ok(rr, ff)) { const p = b[rr * 8 + ff]; if (p) { if (p === R || p === Q) return true; break; } rr += dr; ff += df; } }
    for (const [dr, df] of BD) { let rr = r + dr, ff = f + df; while (ok(rr, ff)) { const p = b[rr * 8 + ff]; if (p) { if (p === B || p === Q) return true; break; } rr += dr; ff += df; } }
    return false;
  }
  function kingSq(b, c) { const K = c === 'w' ? 'K' : 'k'; return b.indexOf(K); }
  function inCheck(st, c) { c = c || st.turn; const k = kingSq(st.b, c); return k >= 0 && attacked(st.b, k, other(c)); }

  function pseudo(st, onlyCaps) {
    const b = st.b, c = st.turn, out = [];
    for (let s = 0; s < 64; s++) {
      const p = b[s]; if (!p || colorOf(p) !== c) continue;
      const t = p.toLowerCase(), r = s >> 3, f = s & 7;
      const add = (to, extra) => { const cap = b[to]; if (cap && colorOf(cap) === c) return; if (onlyCaps && !cap && !(extra && (extra.ep || extra.promo))) return; out.push(Object.assign({ from: s, to, p, cap: cap || '' }, extra || {})); };
      if (t === 'p') {
        const dir = c === 'w' ? -1 : 1, r1 = r + dir, last = c === 'w' ? 0 : 7, startR = c === 'w' ? 6 : 1;
        if (ok(r1, f) && !b[r1 * 8 + f]) {
          if (r1 === last) ['q', 'r', 'b', 'n'].forEach(q => add(r1 * 8 + f, { promo: q })); else if (!onlyCaps) add(r1 * 8 + f);
          if (r === startR && !b[(r + 2 * dir) * 8 + f] && !onlyCaps) add((r + 2 * dir) * 8 + f, { dbl: true });
        }
        for (const df of [-1, 1]) {
          if (!ok(r1, f + df)) continue; const to = r1 * 8 + f + df, cap = b[to];
          if (cap && colorOf(cap) !== c) { if (r1 === last) ['q', 'r', 'b', 'n'].forEach(q => add(to, { promo: q })); else add(to); }
          else if (to === st.ep) add(to, { ep: true, cap: c === 'w' ? 'p' : 'P' });
        }
      } else if (t === 'n' || t === 'k') {
        for (const [dr, df] of (t === 'n' ? KN : KG)) if (ok(r + dr, f + df)) add((r + dr) * 8 + f + df);
        if (t === 'k' && !onlyCaps) {
          const home = c === 'w' ? 60 : 4, o = other(c);
          if (s === home && !attacked(b, s, o)) {
            const KS = c === 'w' ? 'K' : 'k', QS = c === 'w' ? 'Q' : 'q', R = c === 'w' ? 'R' : 'r';
            if (st.castle.includes(KS) && !b[s + 1] && !b[s + 2] && b[s + 3] === R && !attacked(b, s + 1, o) && !attacked(b, s + 2, o)) add(s + 2, { castle: 'K' });
            if (st.castle.includes(QS) && !b[s - 1] && !b[s - 2] && !b[s - 3] && b[s - 4] === R && !attacked(b, s - 1, o) && !attacked(b, s - 2, o)) add(s - 2, { castle: 'Q' });
          }
        }
      } else {
        const dirs = t === 'r' ? RD : t === 'b' ? BD : RD.concat(BD);
        for (const [dr, df] of dirs) { let rr = r + dr, ff = f + df; while (ok(rr, ff)) { const to = rr * 8 + ff; if (b[to]) { if (colorOf(b[to]) !== c) add(to); break; } add(to); rr += dr; ff += df; } }
      }
    }
    return out;
  }
  function make(st, m) {
    const b = st.b.slice(), c = st.turn;
    b[m.to] = m.promo ? (c === 'w' ? m.promo.toUpperCase() : m.promo) : b[m.from]; b[m.from] = '';
    if (m.ep) b[m.to + (c === 'w' ? 8 : -8)] = '';
    if (m.castle === 'K') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = ''; }
    if (m.castle === 'Q') { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = ''; }
    let cs = st.castle;
    if (cs) {
      const rm = ch => { cs = cs.replace(ch, ''); };
      if (m.p === 'K') { rm('K'); rm('Q'); } if (m.p === 'k') { rm('k'); rm('q'); }
      [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']].forEach(([sq, ch]) => { if (m.from === sq || m.to === sq) rm(ch); });
    }
    return { b, turn: other(c), castle: cs, ep: m.dbl ? (m.from + m.to) / 2 : -1, half: (m.cap || m.p.toLowerCase() === 'p') ? 0 : st.half + 1, ply: st.ply + 1 };
  }
  function legal(st, onlyCaps) { const c = st.turn; return pseudo(st, onlyCaps).filter(m => { const n = make(st, m); return !inCheck(n, c); }); }
  function movesFrom(st, s) { return legal(st).filter(m => m.from === s); }
  function status(st) {
    // 'play' | 'mate' | 'stalemate' | 'draw'
    const ms = legal(st);
    if (!ms.length) return inCheck(st) ? 'mate' : 'stalemate';
    if (st.half >= 100) return 'draw';
    const pcs = st.b.filter(Boolean).map(p => p.toLowerCase()).sort().join('');
    if (pcs === 'kk' || pcs === 'bkk' || pcs === 'kkn') return 'draw';
    return 'play';
  }

  /* ---------- 점수 ---------- */
  // 칸 점수(흰색 기준, 0번=a8). 가운데·앞으로 나간 말을 조금 더 쳐 줌
  const PST = {
    p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20]
  };
  function evalBoard(b, c) {
    let s = 0, wm = 0, bm = 0, wk = -1, bk = -1;
    for (let i = 0; i < 64; i++) {
      const p = b[i]; if (!p) continue; const t = p.toLowerCase();
      if (p === t) { s -= VAL[t] + PST[t][(7 - (i >> 3)) * 8 + (i & 7)]; if (t !== 'p') bm += VAL[t]; if (t === 'k') bk = i; }
      else { s += VAL[t] + PST[t][i]; if (t !== 'p') wm += VAL[t]; if (t === 'k') wk = i; }
    }
    // 끝판 몰아붙이기: 말이 거의 없는 쪽의 킹을 가장자리로 밀고, 내 킹을 가까이 (체크메이트를 끝까지 해내게)
    if (wk >= 0 && bk >= 0 && (wm <= 330 || bm <= 330)) {
      const cd = q => Math.max(3 - (q >> 3), (q >> 3) - 4) + Math.max(3 - (q & 7), (q & 7) - 4);
      const kd = Math.abs((wk >> 3) - (bk >> 3)) + Math.abs((wk & 7) - (bk & 7));
      if (wm - bm >= 400) s += cd(bk) * 12 + (14 - kd) * 5;
      if (bm - wm >= 400) s -= cd(wk) * 12 + (14 - kd) * 5;
    }
    return c === 'w' ? s : -s;
  }
  function order(ms) { return ms.sort((a, b) => (b.cap ? VAL[b.cap.toLowerCase()] * 10 - VAL[b.p.toLowerCase()] : 0) + (b.promo ? 800 : 0) - ((a.cap ? VAL[a.cap.toLowerCase()] * 10 - VAL[a.p.toLowerCase()] : 0) + (a.promo ? 800 : 0))); }
  const MATE = 100000;
  function quiesce(st, alpha, beta, nodes, qd) {
    nodes.n++;
    const stand = evalBoard(st.b, st.turn);
    if (stand >= beta) return beta; if (stand > alpha) alpha = stand;
    if (qd <= 0 || nodes.n > nodes.max) return alpha;
    for (const m of order(legal(st, true))) {
      const v = -quiesce(make(st, m), -beta, -alpha, nodes, qd - 1);
      if (v >= beta) return beta; if (v > alpha) alpha = v;
    }
    return alpha;
  }
  function negamax(st, depth, alpha, beta, nodes, useQ) {
    nodes.n++;
    const ms = legal(st);
    if (!ms.length) return inCheck(st) ? -MATE - depth : 0;
    if (st.half >= 100) return 0;
    if (depth <= 0 || nodes.n > nodes.max) return useQ ? quiesce(st, alpha, beta, nodes, 4) : evalBoard(st.b, st.turn);
    let best = -Infinity;
    for (const m of order(ms)) {
      const v = -negamax(make(st, m), depth - 1, -beta, -alpha, nodes, useQ);
      if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
    }
    return best;
  }
  function rng(seed) { // 작은 씨앗 숫자도 고르게 섞이도록 먼저 뒤섞음
    let s = (Math.imul((seed >>> 0) ^ 0x9e3779b9, 0x85ebca6b) ^ 0xc2b2ae35) >>> 0 || 1;
    const nx = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    nx(); nx(); nx(); return nx;
  }

  function aiMove(state) {
    const st = state.st, lv = state.level || 3, r = rng(state.seed || 1);
    const ms = legal(st); if (!ms.length) return null;
    const pick = a => a[Math.floor(r() * a.length)];
    // 바로 체크메이트할 수 있으면 (느릿은 가끔 놓침)
    const mates = ms.filter(m => { const n = make(st, m); return !legal(n).length && inCheck(n); });
    if (mates.length && !(lv === 1 && r() < 0.5)) return mates[0];
    if (lv === 1) {
      const caps = ms.filter(m => m.cap);
      return caps.length && r() < 0.45 ? pick(caps) : pick(ms);
    }
    // 부엉이·용: 한 수 앞 → 두 수 앞 → … 차례로 깊게 보고, 계산량 안에서 끝까지 본 깊이의 답만 씀
    // (예전엔 계산량이 바닥나면 뒤쪽 후보를 대충 보고 골라서, 용이 부엉이보다 약했음)
    if (lv >= 4) return deepMove(st, ms, lv === 4 ? 3 : 4, lv === 4 ? 40000 : 150000);
    const cfg = { 2: [1, false, 2000, 0.25], 3: [2, false, 8000, 0.08] }[lv];
    if (r() < cfg[3]) return pick(ms);
    const nodes = { n: 0, max: cfg[2] };
    let best = [], bestV = -Infinity;
    for (const m of order(ms.slice())) {
      const v = -negamax(make(st, m), cfg[0] - 1, -Infinity, Infinity, nodes, cfg[1]) + (lv === 2 ? r() * 30 : lv === 3 ? r() * 12 : r() * 4);
      if (v > bestV + 0.001) { bestV = v; best = [m]; }
    }
    return best[0];
  }

  function deepMove(st, ms, maxD, budget) {
    const nodes = { n: 0, max: budget };
    let list = order(ms.slice()), best = list[0];
    for (let d = 1; d <= maxD; d++) {
      let alpha = -Infinity, bm = null; const sc = [];
      for (const m of list) {
        const v = -negamax(make(st, m), d - 1, -Infinity, -alpha, nodes, true);
        if (nodes.n > nodes.max) { bm = null; break; }
        sc.push([m, v]); if (v > alpha) { alpha = v; bm = m; }
      }
      if (!bm) break;
      best = bm;
      if (alpha >= MATE) break;
      sc.sort((a, b) => b[1] - a[1]); list = sc.map(x => x[0]).concat(list.filter(m => !sc.some(x => x[0] === m)));
    }
    return best;
  }

  /* ---------- 잘한 수 ---------- */
  function judge(st, m) {
    const n = make(st, m);
    if (!legal(n).length && inCheck(n)) return { s: 100, t: '체크메이트' };
    let s = 0, t = '';
    if (m.cap) { const v = VAL[m.cap.toLowerCase()]; const safe = !attacked(n.b, m.to, n.turn); s = v / 10 + (safe ? 20 : 0); t = NAME[m.cap.toLowerCase()] + (safe ? ' 공짜로 잡기' : ' 잡기'); }
    if (m.promo) { s = Math.max(s, 60); t = '폰 승진'; }
    if (inCheck(n)) { if (s < 30) { s = Math.max(s, 30); t = '체크(장군)'; } }
    if (m.castle) { s = Math.max(s, 25); t = '캐슬링'; }
    return { s, t };
  }

  /* ---------- 퍼즐 ---------- */
  const PZ_INFO = {
    check: { title: '체크 걸기', say: '상대 킹을 공격하는 수를 찾아 봐! (체크 = 장군)' },
    capture: { title: '공짜로 잡기', say: '잡아도 다시 안 잡히는 말이 있어. 찾아 봐!' },
    mate1: { title: '한 수 체크메이트', say: '한 번에 킹이 도망 못 가게 만들어 봐!' }
  };
  function answers(type, st) {
    const ms = legal(st);
    if (type === 'check') return ms.filter(m => inCheck(make(st, m)) && legal(make(st, m)).length);
    if (type === 'mate1') return ms.filter(m => { const n = make(st, m); return inCheck(n) && !legal(n).length; });
    if (type === 'capture') return ms.filter(m => m.cap && VAL[m.cap.toLowerCase()] >= 300 && !attacked(make(st, m).b, m.to, 'b') && !(m.promo && m.promo !== 'q'));
    return [];
  }
  function genPuzzle(type, seed, level) {
    const r = rng(seed * 2654435761 + 31), rs = () => Math.floor(r() * 64);
    level = level || 1;
    for (let t = 0; t < 4000; t++) {
      const b = Array(64).fill(''); const put = (p, cond) => { for (let k = 0; k < 40; k++) { const s = rs(); if (b[s]) continue; if (p.toLowerCase() === 'p' && ((s >> 3) === 0 || (s >> 3) === 7)) continue; if (cond && !cond(s)) continue; b[s] = p; return s; } return -1; };
      const edge = s => (s >> 3) <= 1 || (s & 7) === 0 || (s & 7) === 7;
      const bk = put('k', type === 'mate1' ? s => (s >> 3) === 0 || (s & 7) === 0 || (s & 7) === 7 : null);
      const wk = put('K', s => Math.abs((s >> 3) - (bk >> 3)) > 1 || Math.abs((s & 7) - (bk & 7)) > 1);
      if (bk < 0 || wk < 0) continue;
      const wset = type === 'mate1' ? ['Q', 'R', 'R', 'B', 'N', 'Q'] : ['Q', 'R', 'B', 'N', 'N', 'B', 'P'];
      const nW = type === 'mate1' ? 1 + (r() < 0.6 ? 1 : 0) + (level >= 4 ? 1 : 0) : 2 + Math.floor(r() * 2);
      for (let i = 0; i < nW; i++) put(wset[Math.floor(r() * wset.length)]);
      const bset = type === 'capture' ? ['n', 'b', 'r', 'q', 'n', 'b'] : ['p', 'p', 'n', 'b', 'r'];
      const nB = type === 'capture' ? 2 + Math.floor(r() * 2) : Math.floor(r() * (level >= 3 ? 4 : 3));
      for (let i = 0; i < nB; i++) put(bset[Math.floor(r() * bset.length)], type === 'mate1' ? s => Math.abs((s >> 3) - (bk >> 3)) <= 2 && Math.abs((s & 7) - (bk & 7)) <= 2 : null);
      const st = { b, turn: 'w', castle: '', ep: -1, half: 0, ply: 0 };
      if (inCheck(st, 'b') || inCheck(st, 'w')) continue;
      if (!legal(st).length) continue;
      if (!legal({ b, turn: 'b', castle: '', ep: -1, half: 0, ply: 0 }).length) continue;
      const ans = answers(type, st);
      const lim = type === 'check' ? 3 : 2;
      if (!ans.length || ans.length > lim) continue;
      if (type !== 'mate1' && answers('mate1', st).length) continue;   // 더 쉬운 답(메이트)이 있으면 다른 문제로
      if (type === 'capture' && ans.some(m => m.p.toLowerCase() === 'k')) continue;
      return { type, st, ans: ans.map(m => [m.from, m.to]), title: PZ_INFO[type].title, say: PZ_INFO[type].say, seed };
    }
    return null;
  }
  const DAILY = { 1: ['check', 'capture', 'check'], 2: ['capture', 'mate1', 'capture'], 3: ['mate1', 'capture', 'mate1'], 4: ['mate1', 'mate1', 'capture'], 5: ['mate1', 'mate1', 'mate1'] };
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function dailySet(day, pid, level) {
    const base = hash('chess|' + day + '|' + pid), types = DAILY[Math.max(1, Math.min(5, level || 1))], out = [];
    for (let i = 0; i < 3; i++) { let p = null, k = 0; while (!p && k < 6) p = genPuzzle(types[i], base + i * 7919 + k++ * 104729, level); if (p) out.push(p); }
    return out;
  }

  /* ---------- 배우기: 말 하나로 별 모으기 + 체크·메이트 ----------
   * 별 모으기 판: piece(흰 말) 하나, 별 칸들, 돌(막힌 칸). 그 말 규칙대로 움직여 별을 모두 모으면 통과.
   * 폰은 앞으로만, 별이 대각선 앞에 있으면 '잡듯이' 대각선으로 갈 수 있고, 끝 줄에 닿으면 퀸으로 바뀜. */
  const LESSONS = [
    { id: 'c1', title: '룩: 곧게 쭉', icon: '🏰', piece: 'R', intro: ['룩은 가로·세로로 원하는 만큼 곧게 가.', '돌(🪨)은 넘어갈 수 없어!'], stages: [{ at: 'a1', stars: ['a6', 'f6', 'f2'], rocks: [] }, { at: 'd4', stars: ['d8', 'h8', 'h1', 'b1'], rocks: ['d6', 'f1', 'h5'] }] },
    { id: 'c2', title: '비숍: 대각선', icon: '⛪', piece: 'B', intro: ['비숍은 대각선으로만 가.', '처음 선 색깔 칸에서 평생 안 바뀌어!'], stages: [{ at: 'c1', stars: ['f4', 'h6', 'e3'], rocks: [] }, { at: 'f1', stars: ['b5', 'd7', 'h3', 'c4'], rocks: ['e2', 'f5'] }] },
    { id: 'c3', title: '퀸: 가장 센 말', icon: '👸', piece: 'Q', intro: ['퀸은 룩 + 비숍! 가로·세로·대각선 다 갈 수 있어.'], stages: [{ at: 'd1', stars: ['d7', 'a4', 'h4', 'e8'], rocks: ['d5'] }, { at: 'a8', stars: ['h1', 'h8', 'c3', 'f6', 'b2'], rocks: ['d5', 'g7'] }] },
    { id: 'c4', title: '나이트: 껑충', icon: '🐴', piece: 'N', intro: ['나이트는 ㄱ자로 뛰어(두 칸 가고 옆으로 한 칸).', '유일하게 다른 말을 뛰어넘을 수 있어!'], stages: [{ at: 'b1', stars: ['c3', 'e4', 'f6'], rocks: ['b2', 'c2'] }, { at: 'g1', stars: ['h3', 'f4', 'd5', 'b6', 'c8'], rocks: ['g2', 'f3', 'e4'] }] },
    { id: 'c5', title: '킹: 한 칸씩', icon: '🤴', piece: 'K', intro: ['킹은 어느 쪽이든 한 칸씩만 가.', '킹이 잡히면 지니까 가장 소중한 말이야.'], stages: [{ at: 'e1', stars: ['e3', 'g4', 'f6'], rocks: ['e2', 'f2'] }] },
    { id: 'c6', title: '폰: 앞으로!', icon: '🪖', piece: 'P', intro: ['폰은 앞으로 한 칸. 처음에만 두 칸 갈 수 있어.', '잡을 때는 대각선 앞으로! 끝까지 가면 퀸이 돼 👑'], stages: [{ at: 'd2', stars: ['d4', 'e5', 'e8'], rocks: [] }, { at: 'b2', stars: ['c3', 'c5', 'b6', 'b8'], rocks: ['c4'] }] },
    { id: 'c7', title: '체크', icon: '⚠️', puzzle: 'check', intro: ['상대 킹을 공격하는 수를 체크(장군)라고 해.', '체크를 당하면 꼭 막거나 피해야 해.'], seeds: [7, 21] },
    { id: 'c8', title: '체크메이트', icon: '🏁', puzzle: 'mate1', intro: ['킹이 체크를 당했는데 피할 곳도, 막을 방법도 없으면 체크메이트!', '체크메이트를 하면 이겨.'], seeds: [3, 14, 29] }
  ];
  function pieceMoves(piece, s, rocks, stars) {
    // 별 모으기 판에서 말 하나가 갈 수 있는 칸 (돌은 못 지나감)
    const r = s >> 3, f = s & 7, out = [], blocked = q => rocks.includes(q);
    const t = piece.toLowerCase();
    if (t === 'p') {
      if (r > 0 && !blocked(s - 8)) { out.push(s - 8); if (r === 6 && !blocked(s - 16)) out.push(s - 16); }
      for (const df of [-1, 1]) { const q = s - 8 + df; if (r > 0 && ok(r - 1, f + df) && stars.includes(q)) out.push(q); }
      return out;
    }
    if (t === 'n' || t === 'k') { for (const [dr, df] of (t === 'n' ? KN : KG)) if (ok(r + dr, f + df) && !blocked((r + dr) * 8 + f + df)) out.push((r + dr) * 8 + f + df); return out; }
    const dirs = t === 'r' ? RD : t === 'b' ? BD : RD.concat(BD);
    for (const [dr, df] of dirs) { let rr = r + dr, ff = f + df; while (ok(rr, ff) && !blocked(rr * 8 + ff)) { out.push(rr * 8 + ff); rr += dr; ff += df; } }
    return out;
  }
  function lessonPuzzles(li) {
    const L = LESSONS[li];
    return L.seeds.map((s, k) => genPuzzle(L.puzzle, 5000 + li * 100 + s, 1 + k)).filter(Boolean);
  }

  root.Chess = { start, fromPieces, legal, movesFrom, make, inCheck, status, attacked, aiMove, judge, genPuzzle, dailySet, LESSONS, lessonPuzzles, pieceMoves, sqName, sqOf, colorOf, NAME, VAL, PZ_INFO, kingSq, hash };
})(typeof self !== 'undefined' ? self : this);
