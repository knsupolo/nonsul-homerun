/* =====================================================================
 * 장기 규칙·컴퓨터 상대·퍼즐 (janggi.js) v1.0 — 별정원 보드게임방
 * ---------------------------------------------------------------------
 * 화면(DOM)을 쓰지 않아서 화면 쪽과 계산 일꾼(janggi-worker.js)이 같이 써요.
 *  - 판: 가로 9줄 × 세로 10줄, 말은 선이 만나는 점에 놓여요.
 *        칸 번호 s = y*9 + x  (x: 0~8 왼쪽→오른쪽, y: 0~9 위→아래)
 *  - 아이는 항상 초(아래쪽, 대문자, 'w'), 상대는 한(위쪽, 소문자, 'b'). 초가 먼저 둬요.
 *  - 말: K 궁, A 사, R 차, C 포, H 마, E 상, P 졸(한은 병)
 *  - 상태: { b, turn:'w'|'b', ply(둔 수), passes(연속 쉼) }
 *  - 아이용 기본 규칙: 외통으로 이김, 빅장 끔, 200수가 넘으면 점수 판정(한 덤 1.5)
 * ===================================================================== */
(function (root) {
  'use strict';
  const W = 9, H = 10, N = 90;
  const X = s => s % 9, Y = s => (s / 9) | 0, at = (x, y) => y * 9 + x;
  const inB = (x, y) => x >= 0 && x < W && y >= 0 && y < H;
  const colorOf = p => !p ? '' : p === p.toUpperCase() ? 'w' : 'b';
  const other = c => c === 'w' ? 'b' : 'w';
  const low = p => p.toLowerCase();
  const VAL = { r: 1300, c: 700, h: 500, e: 300, a: 300, p: 200, k: 0 };
  const SCORE = { r: 13, c: 7, h: 5, e: 3, a: 3, p: 2, k: 0 };       // 점수 판정용
  const NAMES = { k: '궁', a: '사', r: '차', c: '포', h: '마', e: '상', p: '졸' };
  const name = p => low(p) === 'p' && colorOf(p) === 'b' ? '병' : NAMES[low(p)];
  const HANJA = { K: '楚', k: '漢', A: '士', a: '士', R: '車', r: '車', C: '包', c: '包', H: '馬', h: '馬', E: '象', e: '象', P: '卒', p: '兵' };
  const sqName = s => '(' + X(s) + ',' + Y(s) + ')';
  // 받침에 따라 은/는, 이/가 고르기 (궁은, 사는, 차가, 졸이 …)
  const fin = w => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 !== 0; };
  const eun = w => w + (fin(w) ? '은' : '는'), iga = w => w + (fin(w) ? '이' : '가');

  /* ---------- 궁성 ---------- */
  // 한(위) 궁성: x 3~5, y 0~2 / 초(아래) 궁성: x 3~5, y 7~9
  const inPal = (x, y, c) => x >= 3 && x <= 5 && (c === 'b' ? y >= 0 && y <= 2 : y >= 7 && y <= 9);
  const inAnyPal = (x, y) => inPal(x, y, 'w') || inPal(x, y, 'b');
  // 궁성 대각선 4줄(각 3점)
  const DLINES = [[at(3, 0), at(4, 1), at(5, 2)], [at(5, 0), at(4, 1), at(3, 2)], [at(3, 7), at(4, 8), at(5, 9)], [at(5, 7), at(4, 8), at(3, 9)]];
  const LINES_OF = Array.from({ length: N }, () => []);
  DLINES.forEach(L => L.forEach((s, i) => LINES_OF[s].push([L, i])));
  // 대각선으로 이웃한 점(궁성 선을 따라 한 칸)
  const DNB = Array.from({ length: N }, () => []);
  DLINES.forEach(L => { for (let i = 0; i < 3; i++) for (const j of [i - 1, i + 1]) if (j >= 0 && j < 3) DNB[L[i]].push(L[j]); });

  const ORTH = [[0, -1], [0, 1], [-1, 0], [1, 0]];

  /* ---------- 시작 배치 ---------- */
  // setup: '마상마상' 등 (초 쪽 왼쪽→오른쪽 x=1,2,6,7). 한도 같은 차림을 거울처럼 씀
  const SETUPS = ['마상마상', '마상상마', '상마마상', '상마상마'];
  function start(setup, mini) {
    const b = Array(N).fill('');
    const map = { '마': 'H', '상': 'E' }, sp = (setup || '마상마상').split('').map(ch => map[ch]);
    const put = (p, x, y) => { b[at(x, y)] = p; };
    // 초(아래)
    put('R', 0, 9); put('R', 8, 9); put('A', 3, 9); put('A', 5, 9); put('K', 4, 8); put('C', 1, 7); put('C', 7, 7);
    [0, 2, 4, 6, 8].forEach(x => put('P', x, 6));
    // 한(위)
    put('r', 0, 0); put('r', 8, 0); put('a', 3, 0); put('a', 5, 0); put('k', 4, 1); put('c', 1, 2); put('c', 7, 2);
    [0, 2, 4, 6, 8].forEach(x => put('p', x, 3));
    if (!mini) {
      [1, 2, 6, 7].forEach((x, i) => { put(sp[i], x, 9); put(low(sp[i]), 8 - x, 0); });
    }
    return { b, turn: 'w', ply: 0, passes: 0 };
  }
  function fromPieces(list, turn) {
    // list: [['K',4,8], ['r',0,0], ...]
    const b = Array(N).fill(''); list.forEach(([p, x, y]) => { b[at(x, y)] = p; });
    return { b, turn: turn || 'w', ply: 0, passes: 0 };
  }

  /* ---------- 공격 확인 (빠른 버전) ---------- */
  // c 색 말이 칸 s를 공격하나
  function attacked(b, s, c) {
    const x = X(s), y = Y(s), up = c === 'w';
    const tgtC = b[s] && low(b[s]) === 'c';   // 포는 포를 못 잡음
    const R = up ? 'R' : 'r', Cn = up ? 'C' : 'c', Hh = up ? 'H' : 'h', E = up ? 'E' : 'e', P = up ? 'P' : 'p', K = up ? 'K' : 'k', A = up ? 'A' : 'a';
    // 차·포 (곧은 줄)
    for (const [dx, dy] of ORTH) {
      let xx = x + dx, yy = y + dy, screen = false;
      while (inB(xx, yy)) {
        const p = b[at(xx, yy)];
        if (p) {
          if (!screen) { if (p === R) return true; if (low(p) === 'c') break; screen = true; }
          else { if (p === Cn && !tgtC) return true; break; }
        }
        xx += dx; yy += dy;
      }
    }
    // 차·포 (궁성 대각선)
    for (const [L, i] of LINES_OF[s]) {
      for (const d of [-1, 1]) {
        let j = i + d, screen = false;
        while (j >= 0 && j < 3) {
          const p = b[L[j]];
          if (p) {
            if (!screen) { if (p === R) return true; if (low(p) === 'c') break; screen = true; }
            else { if (p === Cn && !tgtC) return true; break; }
          }
          j += d;
        }
      }
    }
    // 마: 마가 (dx,dy)만큼 뛰어 s에 온다면 마 위치 = s-(dx,dy), 멍에 = 마에서 긴 쪽으로 한 칸
    for (const [dx, dy] of [[1, 2], [-1, 2], [1, -2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]]) {
      const mx = x - dx, my = y - dy; if (!inB(mx, my) || b[at(mx, my)] !== Hh) continue;
      const bx = Math.abs(dy) === 2 ? mx : mx + Math.sign(dx), by = Math.abs(dy) === 2 ? my + Math.sign(dy) : my;
      if (!b[at(bx, by)]) return true;
    }
    // 상: (2,3)·(3,2) 모양, 지나가는 두 점이 비어야 함
    for (const [dx, dy] of [[2, 3], [-2, 3], [2, -3], [-2, -3], [3, 2], [3, -2], [-3, 2], [-3, -2]]) {
      const ex = x - dx, ey = y - dy; if (!inB(ex, ey) || b[at(ex, ey)] !== E) continue;
      const sx = Math.sign(dx), sy = Math.sign(dy);
      let b1, b2;
      if (Math.abs(dy) === 3) { b1 = at(ex, ey + sy); b2 = at(ex + sx, ey + 2 * sy); } else { b1 = at(ex + sx, ey); b2 = at(ex + 2 * sx, ey + sy); }
      if (!b[b1] && !b[b2]) return true;
    }
    // 졸·병: 초 졸은 위(y-1)로 가니까 s 아래(y+1)나 옆에 있으면 공격
    const fy = up ? y + 1 : y - 1;
    if (inB(x, fy) && b[at(x, fy)] === P) return true;
    if (inB(x - 1, y) && b[at(x - 1, y)] === P) return true;
    if (inB(x + 1, y) && b[at(x + 1, y)] === P) return true;
    if (inPal(x, y, other(c))) for (const q of DNB[s]) if (b[q] === P && (up ? Y(q) === y + 1 : Y(q) === y - 1)) return true;
    // 궁·사: 자기 궁성 안에서 한 칸
    if (inPal(x, y, c)) {
      for (const [dx, dy] of ORTH) { const xx = x + dx, yy = y + dy; if (inPal(xx, yy, c)) { const p = b[at(xx, yy)]; if (p === K || p === A) return true; } }
      for (const q of DNB[s]) { const p = b[q]; if (p === K || p === A) return true; }
    }
    return false;
  }
  function kingSq(b, c) { return b.indexOf(c === 'w' ? 'K' : 'k'); }
  function inCheck(st, c) { c = c || st.turn; const k = kingSq(st.b, c); return k >= 0 && attacked(st.b, k, other(c)); }

  /* ---------- 수 만들기 ---------- */
  function pseudo(st, onlyCaps) {
    const b = st.b, c = st.turn, out = [];
    for (let s = 0; s < N; s++) {
      const p = b[s]; if (!p || colorOf(p) !== c) continue;
      const t = low(p), x = X(s), y = Y(s);
      const add = to => { const cap = b[to]; if (cap && colorOf(cap) === c) return; if (onlyCaps && !cap) return; out.push({ from: s, to, p, cap: cap || '' }); };
      if (t === 'r' || t === 'c') {
        for (const [dx, dy] of ORTH) {
          let xx = x + dx, yy = y + dy, screen = false;
          while (inB(xx, yy)) {
            const q = at(xx, yy), o = b[q];
            if (t === 'r') { if (o) { add(q); break; } add(q); }
            else if (!screen) { if (o) { if (low(o) === 'c') break; screen = true; } }
            else { if (o) { if (low(o) !== 'c') add(q); break; } add(q); }
            xx += dx; yy += dy;
          }
        }
        for (const [L, i] of LINES_OF[s]) {
          if (t === 'r') {
            for (const d of [-1, 1]) { let j = i + d; while (j >= 0 && j < 3) { const o = b[L[j]]; add(L[j]); if (o) break; j += d; } }
          } else if (i !== 1) {
            const mid = b[L[1]], far = L[2 - i], o = b[far];
            if (mid && low(mid) !== 'c' && (!o || low(o) !== 'c')) add(far);
          }
        }
      } else if (t === 'h') {
        for (const [dx, dy] of ORTH) {
          const bx = x + dx, by = y + dy; if (!inB(bx, by) || b[at(bx, by)]) continue;
          const opts = dx === 0 ? [[-1, 2 * dy], [1, 2 * dy]] : [[2 * dx, -1], [2 * dx, 1]];
          for (const [ox, oy] of opts) if (inB(x + ox, y + oy)) add(at(x + ox, y + oy));
        }
      } else if (t === 'e') {
        for (const [dx, dy] of ORTH) {
          const bx = x + dx, by = y + dy; if (!inB(bx, by) || b[at(bx, by)]) continue;
          const sides = dx === 0 ? [[-1, dy], [1, dy]] : [[dx, -1], [dx, 1]];
          for (const [sx, sy] of sides) {
            const cx = bx + sx, cy = by + sy; if (!inB(cx, cy) || b[at(cx, cy)]) continue;
            const tx = cx + sx, ty = cy + sy; if (inB(tx, ty)) add(at(tx, ty));
          }
        }
      } else if (t === 'k' || t === 'a') {
        for (const [dx, dy] of ORTH) if (inPal(x + dx, y + dy, c)) add(at(x + dx, y + dy));
        for (const q of DNB[s]) if (inPal(X(q), Y(q), c)) add(q);
      } else if (t === 'p') {
        const fy = c === 'w' ? y - 1 : y + 1;
        if (inB(x, fy)) add(at(x, fy));
        if (inB(x - 1, y)) add(at(x - 1, y));
        if (inB(x + 1, y)) add(at(x + 1, y));
        if (inPal(x, y, other(c))) for (const q of DNB[s]) if (Y(q) === fy) add(q);
      }
    }
    return out;
  }
  function make(st, m) {
    if (m.pass) return { b: st.b, turn: other(st.turn), ply: st.ply + 1, passes: (st.passes || 0) + 1 };
    const b = st.b.slice(); b[m.to] = b[m.from]; b[m.from] = '';
    return { b, turn: other(st.turn), ply: st.ply + 1, passes: 0 };
  }
  function legal(st, onlyCaps) { const c = st.turn; return pseudo(st, onlyCaps).filter(m => !inCheck(make(st, m), c)); }
  function movesFrom(st, s) { return legal(st).filter(m => m.from === s); }
  function kingsFacing(b) {
    const a = kingSq(b, 'w'), k = kingSq(b, 'b'); if (a < 0 || k < 0 || X(a) !== X(k)) return false;
    for (let y = Y(k) + 1; y < Y(a); y++) if (b[at(X(a), y)]) return false;
    return true;
  }
  function score(b) {
    let w = 0, k = 1.5; b.forEach(p => { if (!p) return; if (colorOf(p) === 'w') w += SCORE[low(p)]; else k += SCORE[low(p)]; });
    return { w, b: k };
  }
  // 'play' | 'mate'(둘 차례가 짐) | 'pass'(둘 수가 없어 쉼) | 'score'(점수 판정) | 'bikjang'
  function status(st, opt) {
    opt = opt || {};
    const ms = legal(st);
    if (!ms.length) { if (inCheck(st)) return 'mate'; return (st.passes || 0) >= 1 ? 'score' : 'pass'; }
    if (opt.bikjang && kingsFacing(st.b)) return 'bikjang';
    if (st.ply >= (opt.limit || 200)) return 'score';
    return 'play';
  }

  /* ---------- 못 가는 이유 (아이에게 짧게) ---------- */
  function reason(st, from, to) {
    const b = st.b, p = b[from]; if (!p) return '';
    const t = low(p), c = colorOf(p), fx = X(from), fy = Y(from), tx = X(to), ty = Y(to), dx = tx - fx, dy = ty - fy;
    if (b[to] && colorOf(b[to]) === c) return '거기는 내 말이 있어';
    if (pseudo(st).some(m => m.from === from && m.to === to)) return inCheck(st) ? '장군이야! 먼저 궁을 지켜야 해' : '그렇게 두면 내 궁이 잡혀';
    const fwd = c === 'w' ? -1 : 1;
    if (t === 'k' || t === 'a') return inPal(tx, ty, c) ? eun(name(p)) + ' 선을 따라 한 칸씩만 가' : eun(name(p)) + ' 궁성 밖으로 못 나가';
    if (t === 'p') return dy !== 0 && Math.sign(dy) !== fwd ? eun(name(p)) + ' 뒤로 못 가' : eun(name(p)) + ' 앞이나 옆으로 한 칸씩 가';
    if (t === 'h') {
      if ((Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1)) return '마 앞이 막혔어 (멍에)';
      return '마는 한 칸 곧게, 한 칸 비스듬히 가';
    }
    if (t === 'e') {
      if ((Math.abs(dx) === 2 && Math.abs(dy) === 3) || (Math.abs(dx) === 3 && Math.abs(dy) === 2)) return '상이 가는 길이 막혔어';
      return '상은 한 칸 곧게, 두 칸 비스듬히 가';
    }
    if (t === 'r') return dx && dy ? '차는 곧게만 가 (궁성 안에선 대각선 선도 돼)' : '차는 다른 말을 넘을 수 없어';
    if (t === 'c') {
      if (b[to] && low(b[to]) === 'c') return '포는 포를 못 잡아';
      if (dx && dy) return '포는 곧게 가 (궁성 대각선은 가운데를 넘을 때만)';
      const sx = Math.sign(dx), sy = Math.sign(dy); let n = 0, hasC = false;
      for (let xx = fx + sx, yy = fy + sy; xx !== tx || yy !== ty; xx += sx, yy += sy) { const o = b[at(xx, yy)]; if (o) { n++; if (low(o) === 'c') hasC = true; } }
      if (hasC) return '포는 포를 못 넘어';
      if (n === 0) return '포는 말 하나를 넘어야 움직여';
      return '포는 한 번에 말 하나만 넘을 수 있어';
    }
    return '거기로는 못 가';
  }

  /* ---------- 점수(컴퓨터용) ---------- */
  function posBonus(t, x, y, c) {
    const fy = c === 'w' ? y : 9 - y;            // 내 쪽에서 본 줄(9 = 내 맨 뒷줄)
    const cen = 4 - Math.abs(x - 4);
    if (t === 'p') return (fy <= 4 ? 40 + (4 - fy) * 12 : 0) + (fy <= 2 && x >= 3 && x <= 5 ? 30 : 0) + cen * 3 - (fy <= 0 ? 30 : 0);
    if (t === 'h') return cen * 8 + (fy <= 6 && fy >= 2 ? 15 : 0) - (x === 0 || x === 8 ? 20 : 0);
    if (t === 'e') return cen * 4 + (fy <= 6 ? 10 : 0);
    if (t === 'c') return (fy >= 6 ? 10 : 0) + cen * 3;
    if (t === 'r') return (fy <= 6 ? 10 : 0) + (x === 4 ? 6 : 0);
    if (t === 'k') return x === 4 && (fy === 8) ? 20 : 0;
    if (t === 'a') return x === 4 ? 6 : 0;
    return 0;
  }
  function evalBoard(b, c) {
    let s = 0, wm = 0, bm = 0;
    for (let i = 0; i < N; i++) {
      const p = b[i]; if (!p) continue; const t = low(p), col = colorOf(p);
      const v = VAL[t] + posBonus(t, X(i), Y(i), col);
      if (col === 'w') { s += v; if (t === 'r' || t === 'c' || t === 'h') wm += VAL[t]; } else { s -= v; if (t === 'r' || t === 'c' || t === 'h') bm += VAL[t]; }
    }
    // 끝판 몰아붙이기: 공격할 말이 거의 없는 쪽 궁 가까이 내 말을 모음 (외통을 끝까지 해내게)
    if (wm - bm >= 500 || bm - wm >= 500) {
      const strong = wm > bm ? 'w' : 'b', ek = kingSq(b, other(strong));
      if (ek >= 0) {
        let near = 0;
        for (let i = 0; i < N; i++) { const p = b[i]; if (!p || colorOf(p) !== strong) continue; const t = low(p); if (t === 'k' || t === 'a' || t === 'e') continue; near += 14 - (Math.abs(X(i) - X(ek)) + Math.abs(Y(i) - Y(ek))); }
        s += strong === 'w' ? near * 3 : -near * 3;
      }
    }
    return c === 'w' ? s : -s;
  }
  function order(ms) { const k = m => m.cap ? VAL[low(m.cap)] * 10 - VAL[low(m.p)] + (low(m.cap) === 'k' ? 1e6 : 0) : 0; return ms.sort((a, b) => k(b) - k(a)); }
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
    if (!ms.length) { if (inCheck(st)) return -MATE - depth; if ((st.passes || 0) >= 1) return 0; return -negamax(make(st, { pass: true }), depth - 1, -beta, -alpha, nodes, useQ); }
    if (depth <= 0 || nodes.n > nodes.max) return useQ ? quiesce(st, alpha, beta, nodes, 4) : evalBoard(st.b, st.turn);
    let best = -Infinity;
    for (const m of order(ms)) {
      const v = -negamax(make(st, m), depth - 1, -beta, -alpha, nodes, useQ);
      if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
    }
    return best;
  }
  function rng(seed) {
    let s = (Math.imul((seed >>> 0) ^ 0x9e3779b9, 0x85ebca6b) ^ 0xc2b2ae35) >>> 0 || 1;
    const nx = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    nx(); nx(); nx(); return nx;
  }
  const isMate = (st, m) => { const n = make(st, m); return inCheck(n) && !legal(n).length; };
  function aiMove(state) {
    const st = state.st, lv = state.level || 3, r = rng(state.seed || 1);
    const ms = legal(st); if (!ms.length) return null;
    const pick = a => a[Math.floor(r() * a.length)];
    const mates = ms.filter(m => isMate(st, m));
    if (mates.length && !(lv === 1 && r() < 0.5)) return mates[0];
    if (lv === 1) { const caps = ms.filter(m => m.cap); return caps.length && r() < 0.45 ? pick(caps) : pick(ms); }
    if (lv >= 4) return deepMove(st, ms, lv === 4 ? 2 : 4, lv === 4 ? 30000 : 140000);
    const cfg = { 2: [1, false, 3000, 0.25], 3: [2, false, 12000, 0.08] }[lv];
    if (r() < cfg[3]) return pick(ms);
    const nodes = { n: 0, max: cfg[2] };
    let best = [], bestV = -Infinity;
    for (const m of order(ms.slice())) {
      const v = -negamax(make(st, m), cfg[0] - 1, -Infinity, Infinity, nodes, cfg[1]) + (lv === 2 ? r() * 40 : r() * 15);
      if (v > bestV + 0.001) { bestV = v; best = [m]; }
    }
    return best[0];
  }
  // 부엉이·용: 한 수 앞 → 두 수 앞 → … 차례로 깊게 보고, 정한 계산량 안에서 끝까지 본 깊이의 답을 씀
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
    if (inCheck(n) && !legal(n).length) return { s: 100, t: '외통' };
    let s = 0, t = '';
    if (m.cap) { const v = VAL[low(m.cap)]; const safe = !attacked(n.b, m.to, n.turn); s = v / 20 + (safe ? 20 : 0); t = name(m.cap) + (safe ? ' 공짜로 잡기' : ' 잡기'); }
    if (inCheck(n) && s < 30) { s = 30; t = '장군'; }
    if (inCheck(st) && s < 20) { s = 20; t = '멍군 (장군 막기)'; }
    return { s, t };
  }

  /* ---------- 퍼즐 ---------- */
  const PZ_INFO = {
    check: { title: '장군 걸기', say: '상대 궁을 공격하는 수(장군)를 찾아 봐!' },
    capture: { title: '공짜로 잡기', say: '잡아도 다시 안 잡히는 말이 있어. 찾아 봐!' },
    mate1: { title: '한 수 외통', say: '한 번에 궁이 도망 못 가게 만들어 봐!' },
    escape: { title: '멍군', say: '장군이야! 피하거나 막거나 잡아서 궁을 지켜!' }
  };
  function answers(type, st) {
    const ms = legal(st);
    if (type === 'check') return ms.filter(m => { const n = make(st, m); return inCheck(n) && legal(n).length; });
    if (type === 'mate1') return ms.filter(m => isMate(st, m));
    if (type === 'capture') return ms.filter(m => m.cap && VAL[low(m.cap)] >= 300 && !attacked(make(st, m).b, m.to, 'b'));
    if (type === 'escape') return ms;
    return [];
  }
  function genPuzzle(type, seed, level) {
    const r = rng(seed * 2654435761 + 77), ri = n => Math.floor(r() * n);
    level = level || 1;
    for (let tr = 0; tr < 5000; tr++) {
      const b = Array(N).fill('');
      const put = (p, cond) => {
        for (let k = 0; k < 60; k++) {
          const x = ri(9), y = ri(10), s = at(x, y); if (b[s]) continue;
          const t = low(p), c = colorOf(p);
          if ((t === 'k' || t === 'a') && !inPal(x, y, c)) continue;
          if (t === 'p' && (c === 'w' ? y > 6 : y < 3)) continue;
          if (t === 'e' && (c === 'w' ? y < 4 : y > 5) && r() < 0.7) continue;   // 상은 주로 제 진영
          if (cond && !cond(x, y)) continue;
          b[s] = p; return s;
        }
        return -1;
      };
      const bk = put('k'), wk = put('K');
      if (bk < 0 || wk < 0) continue;
      if (type === 'escape') {
        // 초 궁이 장군을 받은 상태
        if (r() < 0.6) put('A'); put('P'); if (r() < 0.5) put('R');
        const att = ['r', 'c', 'h', 'p'][ri(4)]; put(att, (x, y) => Math.abs(x - X(wk)) + Math.abs(y - Y(wk)) <= 4);
        if (att === 'c') put(['P', 'A', 'e'][ri(3)], (x, y) => x === X(wk) || y === Y(wk));
        if (r() < 0.5) put('a');
        const st = { b, turn: 'w', ply: 0, passes: 0 };
        if (!inCheck(st, 'w') || inCheck(st, 'b')) continue;
        const ans = legal(st); if (ans.length < 1 || ans.length > 4) continue;
        if (kingsFacing(b)) continue;
        return { type, st, ans: ans.map(m => [m.from, m.to]), title: PZ_INFO[type].title, say: PZ_INFO[type].say, seed };
      }
      const near = (x, y) => Math.abs(x - X(bk)) <= 3 && Math.abs(y - Y(bk)) <= 4;
      const wset = type === 'mate1' ? ['R', 'R', 'C', 'H', 'R', 'P', 'C'] : ['R', 'C', 'H', 'E', 'P', 'H', 'C'];
      const nW = type === 'mate1' ? 1 + (r() < 0.6 ? 1 : 0) + (level >= 4 ? 1 : 0) : 2 + ri(2);
      for (let i = 0; i < nW; i++) put(wset[ri(wset.length)], type === 'mate1' ? near : null);
      if (type === 'mate1' || r() < 0.5) put('A');
      const bset = type === 'capture' ? ['h', 'e', 'c', 'r', 'h', 'e', 'a'] : ['a', 'a', 'p', 'e', 'h'];
      const nB = type === 'capture' ? 2 + ri(2) : ri(level >= 3 ? 4 : 3);
      for (let i = 0; i < nB; i++) put(bset[ri(bset.length)], type === 'mate1' ? (x, y) => Math.abs(x - X(bk)) <= 2 && Math.abs(y - Y(bk)) <= 2 : null);
      const st = { b, turn: 'w', ply: 0, passes: 0 };
      if (inCheck(st, 'b') || inCheck(st, 'w') || kingsFacing(b)) continue;
      if (!legal(st).length || !legal({ b, turn: 'b', ply: 0, passes: 0 }).length) continue;
      const ans = answers(type, st), lim = type === 'check' ? 3 : 2;
      if (!ans.length || ans.length > lim) continue;
      if (type !== 'mate1' && answers('mate1', st).length) continue;
      if (type === 'capture' && ans.some(m => low(m.p) === 'k')) continue;
      return { type, st, ans: ans.map(m => [m.from, m.to]), title: PZ_INFO[type].title, say: PZ_INFO[type].say, seed };
    }
    return null;
  }
  const DAILY = { 1: ['check', 'capture', 'check'], 2: ['capture', 'mate1', 'capture'], 3: ['mate1', 'capture', 'mate1'], 4: ['mate1', 'mate1', 'capture'], 5: ['mate1', 'mate1', 'mate1'] };
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function dailySet(day, pid, level) {
    const base = hash('janggi|' + day + '|' + pid), types = DAILY[Math.max(1, Math.min(5, level || 1))], out = [];
    for (let i = 0; i < 3; i++) { let p = null, k = 0; while (!p && k < 6) p = genPuzzle(types[i], base + i * 7919 + k++ * 104729, level); if (p) out.push(p); }
    return out;
  }

  /* ---------- 배우기 ----------
   * 별 모으기 판: 초 말 하나, 별 점들, 돌(막힌 점). 그 말 규칙대로 움직여 별을 모두 모으면 통과.
   * 돌은 못 지나가지만, 포는 돌 하나를 '넘을 말'로 쓸 수 있어요. 마·상은 돌에 길이 막혀요. */
  const LESSONS = [
    { id: 'j1', title: '졸: 앞으로 한 칸', icon: '🪖', piece: 'P', intro: ['졸은 앞이나 옆으로 한 칸씩 가.', '뒤로는 절대 못 가! 상대 궁성 안에선 대각선 선을 따라 앞으로도 갈 수 있어.'],
      stages: [{ at: [4, 6], stars: [[4, 5], [2, 5], [2, 3]], rocks: [] }, { at: [2, 3], stars: [[3, 2], [4, 1], [5, 0]], rocks: [[4, 2]] }] },
    { id: 'j2', title: '차: 곧게 쭉', icon: '🚂', piece: 'R', intro: ['차는 가로·세로로 원하는 만큼 곧게 가. 장기에서 가장 센 말이야!', '돌(🪨)은 넘어갈 수 없어. 궁성 안에선 대각선 선을 따라서도 가.'],
      stages: [{ at: [0, 9], stars: [[0, 4], [6, 4], [6, 8]], rocks: [] }, { at: [4, 5], stars: [[4, 0], [8, 0], [8, 9], [1, 9]], rocks: [[4, 2], [6, 0], [8, 5]] }, { at: [3, 9], stars: [[5, 7], [3, 0]], rocks: [[4, 9], [3, 8]] }] },
    { id: 'j3', title: '포: 넘어가기', icon: '💥', piece: 'C', intro: ['포는 꼭 말 하나를 넘어서 가. 넘을 게 없으면 못 움직여!', '여기선 돌(🪨)을 넘어 봐. 진짜 장기에선 포는 포를 넘지도, 잡지도 못해.'],
      stages: [{ at: [1, 7], stars: [[1, 3], [6, 3]], rocks: [[1, 5], [4, 3]] }, { at: [4, 8], stars: [[4, 3], [8, 3], [8, 7]], rocks: [[4, 6], [6, 3], [8, 5]] }] },
    { id: 'j4', title: '마: 한 칸 곧게, 한 칸 비스듬히', icon: '🐴', piece: 'H', intro: ['마는 한 칸 곧게 가고, 이어서 한 칸 비스듬히 가.', '곧게 가는 첫 칸이 막히면 그쪽으론 못 가. 이걸 \'멍에\'라고 해.'],
      stages: [{ at: [1, 9], stars: [[2, 7], [3, 5], [5, 4]], rocks: [] }, { at: [1, 9], stars: [[3, 8], [4, 6], [6, 5]], rocks: [[1, 8], [3, 7]] }] },
    { id: 'j5', title: '상: 한 칸 곧게, 두 칸 비스듬히', icon: '🐘', piece: 'E', intro: ['상은 한 칸 곧게, 이어서 두 칸 비스듬히 가. 마보다 멀리 뛰어!', '가는 길에 하나라도 막히면 못 가.'],
      stages: [{ at: [2, 9], stars: [[4, 6], [6, 3], [3, 1]], rocks: [] }, { at: [2, 9], stars: [[5, 7], [7, 4], [4, 2]], rocks: [[2, 8], [4, 5]] }] },
    { id: 'j6', title: '궁과 사: 궁성 지키기', icon: '🏯', piece: 'K', intro: ['궁과 사는 궁성(대각선이 그려진 곳) 밖으로 못 나가.', '선을 따라 한 칸씩 가. 대각선 선이 있는 곳에선 대각선으로도 가.'],
      stages: [{ at: [4, 8], stars: [[3, 7], [5, 9], [5, 7]], rocks: [] }, { at: [3, 9], stars: [[4, 8], [5, 7], [3, 7], [5, 9]], rocks: [[4, 9]], piece: 'A' }] },
    { id: 'j7', title: '장군', icon: '📣', puzzle: 'check', intro: ['상대 궁을 공격하는 수를 \'장군\'이라고 해.', '장군을 부르면 상대는 꼭 궁을 지켜야 해.'], seeds: [5, 19, 33] },
    { id: 'j8', title: '멍군', icon: '🛡️', puzzle: 'escape', intro: ['장군을 받으면 궁을 지키는 수를 둬야 해. 이걸 \'멍군\'이라고 해.', '궁이 피하거나, 다른 말로 막거나, 공격한 말을 잡으면 돼.'], seeds: [2, 11, 27] },
    { id: 'j9', title: '외통', icon: '🏁', puzzle: 'mate1', intro: ['장군을 받았는데 피할 곳도, 막을 방법도 없으면 \'외통\'!', '외통을 만들면 이겨.'], seeds: [4, 15, 28] }
  ];
  // 별 모으기 판에서 말 하나가 갈 수 있는 점 (돌은 못 지나감, 포는 돌 하나를 넘음)
  function pieceMoves(piece, s, rocks, stars) {
    const b = Array(N).fill(''); rocks.forEach(q => { b[q] = 'x'; }); b[s] = piece;
    const st = { b, turn: 'w', ply: 0, passes: 0 };
    return pseudo(st).filter(m => m.from === s && !rocks.includes(m.to)).map(m => m.to);
  }
  function lessonPuzzles(li) {
    const L = LESSONS[li];
    return L.seeds.map((s, k) => genPuzzle(L.puzzle, 6000 + li * 100 + s, 1 + k)).filter(Boolean);
  }

  root.Janggi = { eun, iga, W, H, N, X, Y, at, start, fromPieces, legal, pseudo, movesFrom, make, inCheck, status, attacked, kingsFacing, score, reason, aiMove, judge, genPuzzle, dailySet, LESSONS, lessonPuzzles, pieceMoves, colorOf, name, HANJA, VAL, SCORE, PZ_INFO, kingSq, hash, inPal, DLINES, SETUPS, sqName, evalBoard };
})(typeof self !== 'undefined' ? self : this);
