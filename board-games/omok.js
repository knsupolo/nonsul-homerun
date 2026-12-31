/* =====================================================================
 * 오목 규칙·컴퓨터 상대·퍼즐 만들기 (omok.js) v1.0  — 별정원 보드게임방
 * ---------------------------------------------------------------------
 * 화면(DOM)을 전혀 쓰지 않아서, 화면 쪽(index.html)과 계산 일꾼(omok-worker.js)이
 * 같은 파일을 같이 씁니다.
 *
 *  - 판: 길이 N*N 숫자 배열. 0 = 빈칸, 1 = 흑(먼저 둠), 2 = 백
 *  - 규칙(rule): 'free' = 자유룰(5개 이상이면 승리)
 *                'renju' = 간단 렌주룰(흑만: 6목 이상은 승리 아님, 3·3·4·4·장목 금지)
 *                'no33'  = 삼삼 금지(흑·백 모두 3·3만 금지, 나머지는 자유룰)
 *  - 컴퓨터 상대: level 1(느릿) ~ 5(마루)
 *  - 퍼즐: 정해진 씨앗(seed)으로 항상 같은 문제가 나오게 만들고, 정답은 규칙으로 검사함
 * ===================================================================== */
(function (root) {
  'use strict';
  const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];

  /* ---------- 기본 도구 ---------- */
  function make(N) { return { N: N, b: new Int8Array(N * N) }; }
  function clone(g) { return { N: g.N, b: Int8Array.from(g.b) }; }
  const inb = (N, x, y) => x >= 0 && y >= 0 && x < N && y < N;
  const other = c => 3 - c;
  function at(g, x, y) { return inb(g.N, x, y) ? g.b[y * g.N + x] : -1; }

  // (x,y)에 c를 두었다고 보고, 한 방향으로 이어진 개수
  function runLen(g, x, y, dx, dy, c) {
    let n = 1, i;
    for (i = 1; at(g, x + dx * i, y + dy * i) === c; i++) n++;
    for (i = 1; at(g, x - dx * i, y - dy * i) === c; i++) n++;
    return n;
  }
  // 여기에 두면 이기나? (판은 바꾸지 않음)
  function winsAt(g, x, y, c, rule) {
    if (at(g, x, y) !== 0) return false;
    for (const [dx, dy] of DIRS) {
      const n = runLen(g, x, y, dx, dy, c);
      if (n === 5) return true;
      if (n > 5 && !(rule === 'renju' && c === 1)) return true;
    }
    return false;
  }
  // 이미 놓인 돌 (x,y)로 다섯 줄이 되었나? → 이긴 줄 좌표 돌려줌
  function fiveLine(g, x, y, rule) {
    const c = at(g, x, y); if (c <= 0) return null;
    for (const [dx, dy] of DIRS) {
      const cells = [[x, y]];
      for (let i = 1; at(g, x + dx * i, y + dy * i) === c; i++) cells.push([x + dx * i, y + dy * i]);
      for (let i = 1; at(g, x - dx * i, y - dy * i) === c; i++) cells.unshift([x - dx * i, y - dy * i]);
      if (cells.length === 5 || (cells.length > 5 && !(rule === 'renju' && c === 1))) return cells;
    }
    return null;
  }
  // c가 두면 바로 이기는 빈칸 목록
  function winPoints(g, c, rule) {
    const out = [], N = g.N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g.b[y * N + x] === 0 && winsAt(g, x, y, c, rule)) out.push([x, y]);
    return out;
  }
  function countWins(g, c, rule) { return winPoints(g, c, rule).length; }

  /* ---------- 렌주룰 금수(흑만) ----------
   * 간단판: 장목(6개 이상), 4·4(한 수로 '넷'이 두 방향 이상), 3·3(한 수로 '열린 셋'이 두 방향 이상).
   * 공식 렌주룰의 '거짓 삼(한쪽이 금수라 사실은 셋이 아닌 경우)' 같은 아주 드문 경우는 따지지 않아요. */
  function dirFive(g, x, y, dx, dy, c) {
    // (x,y)에 c가 놓여 있다고 볼 때, 이 방향 선 위에서 한 수 더 두면 정확히 5가 되는 빈칸 수
    let k = 0;
    for (let i = -4; i <= 4; i++) {
      if (!i) continue;
      const px = x + dx * i, py = y + dy * i;
      if (at(g, px, py) !== 0) continue;
      g.b[py * g.N + px] = c;
      if (runLen(g, px, py, dx, dy, c) === 5) {
        // 그 다섯 안에 (x,y)가 들어 있어야 함
        let ok = false;
        for (let j = -4; j <= 4; j++) { if (px + dx * j === x && py + dy * j === y) { ok = runIncl(g, px, py, dx, dy, c, x, y); break; } }
        if (ok) k++;
      }
      g.b[py * g.N + px] = 0;
    }
    return k;
  }
  function runIncl(g, x, y, dx, dy, c, tx, ty) {
    // (x,y)에서 이어진 줄 안에 (tx,ty)가 있나
    for (let i = 0; at(g, x + dx * i, y + dy * i) === c; i++) if (x + dx * i === tx && y + dy * i === ty) return true;
    for (let i = 1; at(g, x - dx * i, y - dy * i) === c; i++) if (x - dx * i === tx && y - dy * i === ty) return true;
    return false;
  }
  function forbidden(g, x, y, c, only33) {
    // c(없으면 흑)가 (x,y)에 두면 금수인가 → '' 또는 '3·3', '4·4', '장목'
    // only33: 삼삼 금지 규칙(흑·백 모두)일 때 — 3·3만 따지고 4·4·장목은 괜찮음
    c = c || 1;
    if (at(g, x, y) !== 0) return '';
    const N = g.N, i0 = y * N + x;
    g.b[i0] = c;
    let res = '';
    let five = false, over = false;
    for (const [dx, dy] of DIRS) { const n = runLen(g, x, y, dx, dy, c) - 0; if (n === 5) five = true; if (n > 5) over = true; }
    if (five || (over && only33)) { g.b[i0] = 0; return ''; }
    if (over) { g.b[i0] = 0; return '장목'; }
    let fours = 0, threes = 0;
    for (const [dx, dy] of DIRS) {
      const f = dirFive(g, x, y, dx, dy, c);
      if (f >= 1) { fours++; continue; }
      // 열린 셋: 이 방향에서 한 수 더 두면 '열린 넷(이기는 곳 2개)'이 되는 빈칸이 있나
      let open3 = false;
      for (let i = -4; i <= 4 && !open3; i++) {
        if (!i) continue;
        const px = x + dx * i, py = y + dy * i;
        if (at(g, px, py) !== 0) continue;
        g.b[py * N + px] = c;
        if (runLen(g, px, py, dx, dy, c) <= 5 && dirFive(g, x, y, dx, dy, c) >= 2 && straightFour(g, x, y, dx, dy, c)) open3 = true;
        g.b[py * N + px] = 0;
      }
      if (open3) threes++;
    }
    g.b[i0] = 0;
    if (only33) res = threes >= 2 ? '3·3' : '';
    else if (fours >= 2) res = '4·4'; else if (threes >= 2) res = '3·3';
    return res;
  }
  function straightFour(g, x, y, dx, dy, c) {
    // (x,y)를 지나는 이 방향 줄에 c(없으면 흑)가 4개 연속이고 양 끝이 비었나
    c = c || 1;
    const n = runLen(g, x, y, dx, dy, c); if (n !== 4) return false;
    let a = 1; while (at(g, x + dx * a, y + dy * a) === c) a++;
    let b = 1; while (at(g, x - dx * b, y - dy * b) === c) b++;
    return at(g, x + dx * a, y + dy * a) === 0 && at(g, x - dx * b, y - dy * b) === 0;
  }
  function canPlay(g, x, y, c, rule) {
    if (at(g, x, y) !== 0) return false;
    if (rule === 'renju' && c === 1 && forbidden(g, x, y)) return false;
    if (rule === 'no33' && forbidden(g, x, y, c, true)) return false;
    return true;
  }

  /* ---------- 점수 매기기 (다섯 칸 창 방식) ----------
   * 한 줄의 연속 5칸(창) 안에 상대 돌이 없으면, 내 돌 개수만큼 점수를 줌.
   * 열린 셋처럼 양쪽이 트인 모양은 창이 여러 개 겹쳐서 자연히 점수가 높아져요. */
  const W = [0, 1, 12, 120, 2200, 200000];
  function pointScore(g, x, y, c) {
    // 빈칸 (x,y)에 c를 두면 얼마나 좋은가 (그 칸을 지나는 창만 셈)
    let s = 0; const o = other(c);
    for (const [dx, dy] of DIRS) {
      for (let k = -4; k <= 0; k++) {
        let mine = 1, bad = false;
        for (let j = 0; j < 5; j++) {
          const t = k + j; if (t === 0) continue;
          const v = at(g, x + dx * t, y + dy * t);
          if (v === -1 || v === o) { bad = true; break; }
          if (v === c) mine++;
        }
        if (!bad) s += W[mine];
      }
    }
    return s;
  }
  function boardEval(g, c) {
    // 판 전체: c 입장 점수
    const N = g.N, o = other(c); let s = 0;
    for (const [dx, dy] of DIRS) {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const ex = x + dx * 4, ey = y + dy * 4; if (!inb(N, ex, ey)) continue;
        let a = 0, b = 0;
        for (let j = 0; j < 5; j++) { const v = g.b[(y + dy * j) * N + x + dx * j]; if (v === c) a++; else if (v === o) b++; }
        if (a && !b) s += W[a]; else if (b && !a) s -= W[b] * 1.15;
      }
    }
    return s;
  }
  function candidates(g, c, rule, limit) {
    const N = g.N, out = []; let any = false;
    for (let i = 0; i < N * N; i++) if (g.b[i]) { any = true; break; }
    if (!any) { const m = N >> 1; return [[m, m, 1]]; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (g.b[y * N + x]) continue;
      let near = false;
      for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) { const v = at(g, x + dx, y + dy); if (v > 0) { near = true; break; } }
      if (!near) continue;
      if (!canPlay(g, x, y, c, rule)) continue;
      const sc = pointScore(g, x, y, c) + pointScore(g, x, y, other(c)) * 0.92;
      out.push([x, y, sc]);
    }
    out.sort((a, b) => b[2] - a[2]);
    return limit ? out.slice(0, limit) : out;
  }

  /* ---------- 위협 찾기 ---------- */
  function makesOpenFour(g, x, y, c, rule) {
    // 두면 '이기는 곳'이 2개 이상 생기나 (막을 수 없는 넷)
    if (!canPlay(g, x, y, c, rule)) return false;
    g.b[y * g.N + x] = c; const n = countWins(g, c, rule); g.b[y * g.N + x] = 0;
    return n >= 2;
  }
  function openFourPoints(g, c, rule) {
    const out = [], N = g.N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!g.b[y * N + x] && makesOpenFour(g, x, y, c, rule)) out.push([x, y]);
    return out;
  }

  /* ---------- 컴퓨터 상대 ---------- */
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function pick(arr, r) { return arr[Math.floor(r() * arr.length)]; }

  function search(g, c, depth, alpha, beta, rule, nodes) {
    // 흔한 알파-베타 탐색 (c 입장에서 점수)
    nodes.n++;
    const o = other(c);
    const myWin = winPoints(g, c, rule); if (myWin.length) return 900000 + depth;
    if (depth === 0 || nodes.n > nodes.max) { const t = candidates(g, c, rule, 1)[0]; return boardEval(g, c) + (t ? pointScore(g, t[0], t[1], c) * 0.5 : 0); }
    const oppWin = winPoints(g, o, rule);
    let moves;
    if (oppWin.length) { if (oppWin.length > 1) return -800000 - depth; moves = oppWin.filter(p => canPlay(g, p[0], p[1], c, rule)).map(p => [p[0], p[1], 0]); if (!moves.length) return -800000; }
    else moves = candidates(g, c, rule, depth >= 3 ? 7 : 9);
    let best = -Infinity;
    for (const [x, y] of moves) {
      g.b[y * g.N + x] = c;
      const v = -search(g, o, depth - 1, -beta, -alpha, rule, nodes);
      g.b[y * g.N + x] = 0;
      if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
    }
    return best === -Infinity ? 0 : best;
  }

  function aiMove(state) {
    // state: {N, b(배열), c(둘 색), level, rule, seed}
    const g = { N: state.N, b: Int8Array.from(state.b) }, c = state.c, o = other(c), lv = state.level || 3, rule = state.rule || 'free';
    const r = rng(state.seed || (Date.now() & 0xffffffff));
    const cand = candidates(g, c, rule, 0);
    if (!cand.length) return null;
    if (cand.length === 1 && cand[0][2] === 1) return { x: cand[0][0], y: cand[0][1], why: 'center' };
    const myWin = winPoints(g, c, rule).filter(p => canPlay(g, p[0], p[1], c, rule));
    const oppWin = winPoints(g, o, rule);
    const mistake = [0, 0.45, 0.18, 0.05, 0, 0][lv];
    // 1) 이길 수 있으면 이김 (느릿은 가끔 놓침)
    if (myWin.length && !(lv === 1 && r() < 0.3)) return { x: myWin[0][0], y: myWin[0][1], why: 'win' };
    // 2) 상대가 이길 곳이 있으면 막음 (느릿·토리는 가끔 놓침)
    if (oppWin.length) {
      const miss = lv === 1 ? 0.55 : lv === 2 ? 0.15 : 0;
      // 막을 자리가 금수(렌주룰 흑·삼삼 금지)면 막지 못하고 다른 수를 둠 (규칙을 어기지 않음)
      const p = oppWin.find(q => canPlay(g, q[0], q[1], c, rule));
      if (p && r() >= miss) return { x: p[0], y: p[1], why: 'block' };
    }
    // 3) 꾀돌이부터: 열린 넷 만들기
    if (lv >= 3) {
      const myOF = openFourPoints(g, c, rule);
      if (myOF.length) { const p = myOF[0]; return { x: p[0], y: p[1], why: 'open4' }; }
    }
    if (lv <= 2) {
      const top = cand.slice(0, lv === 1 ? 10 : 4);
      if (r() < mistake) return near(cand, lv === 1 ? 14 : 6, r);
      const p = lv === 1 ? pick(top, r) : weighted(top, r);
      return { x: p[0], y: p[1], why: 'shape' };
    }
    // 4) 박사·마루: 넷을 계속 만들어 이기는 길(VCF)이 있으면 그 길로
    if (lv >= 4) {
      const f = vcf(g, c, rule, lv === 4 ? 6 : 10, { n: 0, max: lv === 4 ? 3000 : 12000 });
      if (f) return { x: f[0], y: f[1], why: 'vcf' };
    }
    // 5) 상대가 열린 셋(다음에 열린 넷)을 만들었으면 막기. 막는 자리·내 넷 만드는 자리 중 가장 좋은 곳
    const oppOF = openFourPoints(g, o, rule);
    let pool = cand;
    if (oppOF.length) {
      const key = new Set(oppOF.map(q => q[0] + ',' + q[1]));
      const defend = cand.filter(q => key.has(q[0] + ',' + q[1]) || fourAfter(g, q[0], q[1], c, rule).length);
      if (defend.length) pool = defend;
    }
    if (lv === 3) {
      if (!oppOF.length && r() < mistake) { const p = pick(pool.slice(0, 2), r); return { x: p[0], y: p[1], why: 'shape' }; }
      const p = pool[0]; return { x: p[0], y: p[1], why: 'best' };
    }
    // 6) 박사(4): 꾀돌이처럼 가장 좋아 보이는 수를 두되, 상대에게 넷으로 몰아 이기는 길(VCF)을 주는 수는 피함
    if (lv === 4) {
      for (const q of pool.slice(0, 6)) {
        g.b[q[1] * g.N + q[0]] = c; const bad = vcf(g, o, rule, 8, { n: 0, max: 3000 }); g.b[q[1] * g.N + q[0]] = 0;
        if (!bad) return { x: q[0], y: q[1], why: 'safe' };
      }
      const p = pool[0]; return { x: p[0], y: p[1], why: 'best' };
    }
    // 7) 마루(5): 좋은 후보 몇 개를 몇 수 앞까지 둬 보고 고름. 마루는 상대에게 VCF를 주는 수도 피함
    const depth = lv === 4 ? 2 : 4, nodes = { n: 0, max: lv === 4 ? 6000 : 40000 };
    const top = pool.slice(0, lv === 4 ? 6 : 8);
    let best = null, bestV = -Infinity;
    for (let k = 0; k < top.length; k++) {
      const [x, y, sc] = top[k];
      g.b[y * g.N + x] = c;
      let v = -search(g, o, depth - 1, -Infinity, Infinity, rule, nodes);
      if (lv === 5 && v > -700000) {
        if (vcf(g, o, rule, 8, { n: 0, max: 4000 })) v = -700000;
        else v += openFourPoints(g, c, rule).length * 1500;   // 마루: 다음에 열린 넷을 만들 수 있는 공격 모양을 좋아함
      }
      g.b[y * g.N + x] = 0;
      v += sc * 0.15 - k * 5;   // 같은 값이면 원래 순위가 높은 수
      if (v > bestV) { bestV = v; best = [x, y]; }
    }
    return { x: best[0], y: best[1], why: 'search' };
  }
  // (x,y)에 c를 두면 생기는 '이기는 자리' (그 줄 위에서만 찾음)
  function fourAfter(g, x, y, c, rule) {
    if (!canPlay(g, x, y, c, rule)) return [];
    const N = g.N, out = []; g.b[y * N + x] = c;
    for (const [dx, dy] of DIRS) for (let t = -4; t <= 4; t++) {
      if (!t) continue; const qx = x + dx * t, qy = y + dy * t;
      if (at(g, qx, qy) === 0 && winsAt(g, qx, qy, c, rule) && !out.some(p => p[0] === qx && p[1] === qy)) out.push([qx, qy]);
    }
    g.b[y * N + x] = 0; return out;
  }
  // 넷을 계속 만들어 이기는 길 찾기: 찾으면 첫 수 [x,y], 없으면 null
  function vcf(g, c, rule, depth, nodes) {
    const o = other(c);
    if (winPoints(g, o, rule).length) return null;   // 상대가 바로 이길 수 있으면 넷으로 몰아도 소용없음
    return vcfIn(g, c, o, rule, depth, nodes);
  }
  function vcfIn(g, c, o, rule, depth, nodes) {
    if (depth <= 0 || ++nodes.n > nodes.max) return null;
    const N = g.N;
    for (const [x, y] of candidates(g, c, rule, 24)) {
      const w = fourAfter(g, x, y, c, rule); if (!w.length) continue;
      if (w.length >= 2) return [x, y];
      g.b[y * N + x] = c; const [bx, by] = w[0];
      // 상대는 막아야 함. 막으면서 상대가 넷을 만들면(되받기) 이 길은 포기
      let ok = false;
      if (canPlay(g, bx, by, o, rule)) {
        g.b[by * N + bx] = o;
        const counter = fourAfter(g, bx, by, o, rule).length;
        if (!counter && vcfIn(g, c, o, rule, depth - 1, nodes)) ok = true;
        g.b[by * N + bx] = 0;
      } else ok = true;   // 상대가 막을 수 없는 자리(렌주 금수)
      g.b[y * N + x] = 0;
      if (ok) return [x, y];
    }
    return null;
  }
  function weighted(top, r) { const w = top.map((_, i) => 1 / (i + 1)), s = w.reduce((a, b) => a + b, 0); let t = r() * s; for (let i = 0; i < top.length; i++) { t -= w[i]; if (t <= 0) return top[i]; } return top[0]; }
  function near(cand, n, r) { const p = pick(cand.slice(0, Math.min(cand.length, n)), r); return { x: p[0], y: p[1], why: 'oops' }; }

  /* ---------- 칭찬할 만한 수 찾기 (대국 뒤 '가장 잘한 수') ---------- */
  function judgeMove(before, x, y, c, rule) {
    // before = 두기 전 판. 점수가 높을수록 칭찬할 만함
    const o = other(c);
    const g = clone(before);
    const oppWin = winPoints(g, o, rule);
    g.b[y * g.N + x] = c;
    if (fiveLine(g, x, y, rule)) return { s: 100, t: '다섯 줄 완성' };
    const myWins = countWins(g, c, rule);
    if (myWins >= 2) return { s: 90, t: '막을 수 없는 넷' };
    if (oppWin.some(p => p[0] === x && p[1] === y)) return { s: 70, t: '아슬아슬하게 막기' };
    if (myWins === 1) {
      // 넷 + 열린 셋?
      g.b[y * g.N + x] = 0;
      g.b[y * g.N + x] = c;
      if (openFourPoints(g, c, rule).length) return { s: 80, t: '두 곳 노리기' };
      return { s: 40, t: '넷 만들기' };
    }
    const g2 = clone(before);
    if (openFourPoints(g2, o, rule).length && !openFourPoints(g, o, rule).length) return { s: 50, t: '열린 셋 막기' };
    if (openFourPoints(g, c, rule).length) return { s: 35, t: '열린 셋 만들기' };
    return { s: 0, t: '' };
  }

  /* ---------- 퍼즐 만들기 ----------
   * 종류: win1(한 수로 이기기) block4(넷 막기) open4(열린 넷 만들기) block3(열린 셋 막기) fork(두 곳 노리기)
   * 아이는 항상 흑(●)이고 흑 차례. 판 크기 11. 정답은 규칙으로 계산해서 여러 개일 수도 있음. */
  const PZ_N = 11;
  const PZ_INFO = {
    win1: { title: '한 수로 이기기', say: '흑을 한 번만 더 두면 다섯 줄! 어디일까?' },
    block4: { title: '넷 막기', say: '백이 다음에 이기려고 해. 어디를 막아야 할까?' },
    open4: { title: '열린 넷 만들기', say: '양쪽이 다 열린 넷을 만들면 백이 못 막아. 어디에 둘까?' },
    block3: { title: '열린 셋 막기', say: '백의 셋이 양쪽으로 열려 있어. 지금 막아야 해!' },
    fork: { title: '두 곳 노리기', say: '한 수로 넷과 열린 셋을 같이 만들어 봐!' }
  };
  function placeLine(g, x, y, dx, dy, pat, map) {
    // pat 예: 'XXXX.' — 시작 칸 (x,y)부터 방향대로. 판 밖이면 실패
    for (let i = 0; i < pat.length; i++) { if (!inb(g.N, x + dx * i, y + dy * i)) return false; }
    for (let i = 0; i < pat.length; i++) {
      const ch = pat[i], idx = (y + dy * i) * g.N + x + dx * i, want = map[ch];
      if (want === undefined) continue;
      if (g.b[idx] && g.b[idx] !== want) return false;
      if (want) g.b[idx] = want; else if (g.b[idx]) return false;
    }
    return true;
  }
  function noise(g, r, count) {
    let tries = 0, placed = 0;
    while (placed < count && tries++ < 200) {
      const x = Math.floor(r() * g.N), y = Math.floor(r() * g.N);
      if (g.b[y * g.N + x]) continue;
      g.b[y * g.N + x] = placed % 2 ? 1 : 2; placed++;
    }
  }
  function forcedWin(g, c, rule, depth) {
    // c가 두어서, 상대가 어떻게 막아도 depth번 안에 이기는 수 목록 (넷으로 몰아붙이기만 봄)
    const out = [], o = other(c), N = g.N;
    const cand = candidates(g, c, rule, 0);
    for (const [x, y] of cand) {
      if (fw(g, x, y, c, o, rule, depth)) out.push([x, y]);
    }
    return out;
  }
  function fw(g, x, y, c, o, rule, depth) {
    const N = g.N, i = y * N + x;
    if (!canPlay(g, x, y, c, rule)) return false;
    g.b[i] = c;
    let ok = false;
    if (fiveLine(g, x, y, rule)) ok = true;
    else {
      const wins = winPoints(g, c, rule);
      if (wins.length >= 2 && !winPoints(g, o, rule).length) ok = true;
      else if (wins.length === 1 && depth > 1 && !winPoints(g, o, rule).length) {
        const [bx, by] = wins[0], j = by * N + bx;
        g.b[j] = o;
        if (!winPoints(g, o, rule).length) {
          for (const [nx, ny] of candidates(g, c, rule, 12)) { if (fw(g, nx, ny, c, o, rule, depth - 1)) { ok = true; break; } }
        }
        g.b[j] = 0;
      }
    }
    g.b[i] = 0;
    return ok;
  }
  function answersFor(type, g, rule) {
    if (type === 'win1') return winPoints(g, 1, rule);
    if (type === 'block4') return winPoints(g, 2, rule).filter(p => canPlay(g, p[0], p[1], 1, rule));
    if (type === 'open4') return openFourPoints(g, 1, rule);
    if (type === 'block3') {
      const out = [];
      for (const [x, y] of candidates(g, 1, rule, 0)) {
        g.b[y * g.N + x] = 1;
        if (!winPoints(g, 2, rule).length && !openFourPoints(g, 2, rule).length) out.push([x, y]);
        g.b[y * g.N + x] = 0;
      }
      return out;
    }
    if (type === 'fork') return forcedWin(g, 1, rule, 2);
    return [];
  }
  function validPuzzle(type, g, ans, rule) {
    if (!ans.length || ans.length > (type === 'block3' ? 3 : 2)) return false;
    // 이미 다섯이 있으면 안 됨
    for (let i = 0; i < g.b.length; i++) if (g.b[i] && fiveLine(g, i % g.N, Math.floor(i / g.N), rule)) return false;
    const bw = countWins(g, 1, rule), ww = countWins(g, 2, rule);
    if (type === 'win1') return ww === 0;
    if (type === 'block4') return bw === 0 && ww === 1;
    if (type === 'open4') return bw === 0 && ww === 0 && openFourPoints(g, 2, rule).length === 0;
    if (type === 'block3') return bw === 0 && ww === 0 && openFourPoints(g, 1, rule).length === 0 && openFourPoints(g, 2, rule).length > 0;
    if (type === 'fork') return bw === 0 && ww === 0 && openFourPoints(g, 1, rule).length === 0 && openFourPoints(g, 2, rule).length === 0;
    return false;
  }
  const TEMPL = {
    win1: [['XXXX.'], ['XX.XX'], ['X.XXX'], ['.XXXX', 'O']],
    block4: [['OOOO.'], ['OO.OO'], ['O.OOO'], ['XOOOO.']],
    open4: [['..XXX..'], ['.XX.X..'], ['..X.XX.'], ['..XXX..']],
    block3: [['..OOO..'], ['.OO.O..'], ['..O.OO.'], ['..OOO..']]
  };
  function genPuzzle(type, seed, opt) {
    opt = opt || {}; const rule = opt.rule || 'free';
    const r = rng(seed * 2654435761 + 97);
    for (let tries = 0; tries < 400; tries++) {
      const g = make(PZ_N);
      const [dx, dy] = pick(DIRS, r);
      let ok = true;
      if (type === 'fork') {
        // 줄 A: O X X X T . (T에 두면 넷, 한쪽은 백이 막음)  줄 B: . . X X T . . (T에 두면 열린 셋)
        const tx = 3 + Math.floor(r() * 5), ty = 3 + Math.floor(r() * 5);
        const others = DIRS.filter(d => d !== DIRS.find(q => q[0] === dx && q[1] === dy));
        const [ex, ey] = pick(others, r);
        ok = placeLine(g, tx - dx * 4, ty - dy * 4, dx, dy, 'OXXX..', { O: 2, X: 1, '.': 0 }) &&
             placeLine(g, tx - ex * 3, ty - ey * 3, ex, ey, '.XX..', { X: 1, '.': 0 });
        if (ok) g.b[ty * PZ_N + tx] = 0;
        // 백도 비슷한 돌 수가 되게
        if (ok) noise(g, r, 3 + Math.floor(r() * 3));
        if (ok) { let wcount = 0, bcount = 0; for (const v of g.b) { if (v === 1) bcount++; else if (v === 2) wcount++; } let guard = 0; while (wcount < bcount - 1 && guard++ < 50) { const x = Math.floor(r() * PZ_N), y = Math.floor(r() * PZ_N); if (!g.b[y * PZ_N + x] && Math.abs(x - tx) + Math.abs(y - ty) > 3) { g.b[y * PZ_N + x] = 2; wcount++; } } }
      } else {
        const t = pick(TEMPL[type], r);
        const pat = t[0], len = pat.length;
        const sx = Math.floor(r() * PZ_N), sy = Math.floor(r() * PZ_N);
        ok = placeLine(g, sx, sy, dx, dy, pat, { X: 1, O: 2, '.': 0 });
        if (ok && t[1] === 'O') ok = placeLine(g, sx - dx, sy - dy, dx, dy, 'O', { O: 2 });
        if (ok && !opt.clean) noise(g, r, 2 + Math.floor(r() * 5));
        if (ok) { // 흑·백 돌 수 비슷하게 맞추기
          let wc = 0, bc = 0; for (const v of g.b) { if (v === 1) bc++; else if (v === 2) wc++; }
          let guard = 0; while (Math.abs(wc - bc) > 1 && guard++ < 60) { const x = Math.floor(r() * PZ_N), y = Math.floor(r() * PZ_N); if (g.b[y * PZ_N + x]) continue; let close = false; for (let k = -1; k <= len; k++) { if (Math.abs(x - (sx + dx * k)) <= 1 && Math.abs(y - (sy + dy * k)) <= 1) close = true; } if (close) continue; if (wc < bc) { g.b[y * PZ_N + x] = 2; wc++; } else { g.b[y * PZ_N + x] = 1; bc++; } }
        }
      }
      if (!ok) continue;
      const ans = answersFor(type, g, rule);
      if (!validPuzzle(type, g, ans, rule)) continue;
      return { type: type, N: PZ_N, b: Array.from(g.b), ans: ans, title: PZ_INFO[type].title, say: PZ_INFO[type].say, seed: seed };
    }
    return null;
  }
  function checkAnswer(pz, x, y) { return pz.ans.some(p => p[0] === x && p[1] === y); }

  /* ---------- 배우기 (4단계, 늘 같은 문제) ---------- */
  const LESSONS = [
    { id: 'l1', title: '다섯 줄 만들기', icon: '✋', intro: ['오목은 내 돌을 가로, 세로, 대각선으로 다섯 개 먼저 이으면 이겨!', '흑이 먼저 두고, 한 번씩 번갈아 둬.'], items: [['win1', 11, true], ['win1', 23, true], ['win1', 37, false]] },
    { id: 'l2', title: '막기', icon: '🛡️', intro: ['상대가 넷을 만들면 바로 막아야 해.', '막지 않으면 다음 차례에 져.'], items: [['block4', 5, true], ['block4', 19, true], ['block4', 41, false]] },
    { id: 'l3', title: '열린 셋', icon: '🚪', intro: ['양쪽이 비어 있는 셋을 열린 셋이라고 해.', '열린 셋은 한 수 더 두면 막을 수 없는 넷이 돼. 그래서 내 것은 키우고, 상대 것은 미리 막아!'], items: [['open4', 7, true], ['open4', 29, false], ['block3', 13, false]] },
    { id: 'l4', title: '두 곳 노리기', icon: '🎯', intro: ['한 수로 넷과 열린 셋을 같이 만들면, 상대는 하나밖에 못 막아.', '이걸 4·3이라고 불러. 오목 고수의 비밀 무기야!'], items: [['fork', 3, false], ['fork', 17, false]] }
  ];
  function lessonPuzzle(li, k) { const it = LESSONS[li].items[k]; return genPuzzle(it[0], 1000 + li * 100 + it[1], { clean: it[2] }); }

  /* ---------- 오늘의 퍼즐 (레벨별 3문제) ---------- */
  const DAILY = { 1: ['win1', 'block4', 'win1'], 2: ['win1', 'block4', 'open4'], 3: ['block4', 'open4', 'block3'], 4: ['open4', 'block3', 'fork'], 5: ['block3', 'fork', 'fork'] };
  function dailySet(dateStr, pid, level) {
    const base = hash(dateStr + '|' + pid);
    const types = DAILY[Math.max(1, Math.min(5, level || 1))];
    const out = [];
    for (let i = 0; i < 3; i++) { let p = null, k = 0; while (!p && k < 8) p = genPuzzle(types[i], base + i * 7919 + k++ * 104729); if (p) out.push(p); }
    return out;
  }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  root.Omok = { make, clone, at, winsAt, fiveLine, winPoints, forbidden, canPlay, aiMove, judgeMove, openFourPoints, genPuzzle, checkAnswer, LESSONS, lessonPuzzle, dailySet, PZ_INFO, hash };
})(typeof self !== 'undefined' ? self : this);
