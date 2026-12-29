/* =====================================================================
 * 별정원 동계 올림픽 — 종목 규칙과 컴퓨터 친구 (events.js) v1.0
 * ---------------------------------------------------------------------
 * 화면 없이 계산만 하는 파일이에요. 화면(play.js)과 자동 대결 시험이 같이 써요.
 *  - 컬링·스키점프·스피드스케이팅 500m·봅슬레이·아이스하키(에어하키 방식)
 *  - 공식 규칙을 아이용으로 줄인 내용은 '하계·동계 올림픽 기획서'를 따름
 *  - 단위: 미터·초. 화면은 이 값을 그림으로만 바꿔요.
 * ===================================================================== */
(function (root) {
  'use strict';
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    r.gauss = () => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    return r;
  }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const FRIENDS = [
    { lv: 1, id: 'turtle', name: '아기 거북 느릿', short: '느릿', desc: '천천히, 가끔 실수해' },
    { lv: 2, id: 'squirrel', name: '다람쥐 토리', short: '토리', desc: '꽤 잘해' },
    { lv: 3, id: 'fox', name: '여우 꾀돌이', short: '꾀돌이', desc: '실수가 적어' },
    { lv: 4, id: 'owl', name: '부엉이 박사', short: '박사', desc: '거의 정확해' },
    { lv: 5, id: 'dragon', name: '용 마루', short: '마루', desc: '가장 세! 어른 도전용' }
  ];

  /* =====================================================================
   * 컬링 — 실제: 팀당 8개·10엔드, 하우스 가운데에 상대 최고 스톤보다 가까운 내 스톤 수만큼 점수,
   *        점수 낸 쪽이 다음 엔드 먼저 던짐(마지막 스톤 '해머'는 진 쪽). 쓸기는 마찰을 줄임.
   * 우리: 4엔드, 한 사람 4개씩. 지킴 구역 규칙은 뺌.
   * 좌표: x = 던지는 곳에서 멀어지는 쪽(하우스 가운데 x=TEE), y = 옆(가운데 0)
   * ===================================================================== */
  const Curling = {
    TEE: 28, HALF: 2.2, R: 0.145, HOUSE: 1.83, HOG: 21.6, BACK: 28 + 1.83 + 0.3,
    ENDS: 4, STONES: 4, MU: 0.088, MU_SWEEP: 0.068, CURL: 0.012, VMIN: 1.6, VMAX: 3.6,
    // 스톤 하나 만들기: 던진 속도 v0, 방향 th(라디안, +는 왼쪽), 회전 spin(+1 왼쪽으로 휨, -1 오른쪽)
    throwStone(team, v0, th, spin) { return { team, x: 0, y: 0, vx: v0 * Math.cos(th), vy: v0 * Math.sin(th), spin, moving: true, out: false, thrown: true }; },
    // 한 번 움직이기. sweep: 던진 스톤을 쓸고 있는지
    step(stones, dt, sweep) {
      const C = Curling; let any = false;
      for (const s of stones) {
        if (s.out || !s.moving) continue;
        const v = Math.hypot(s.vx, s.vy); if (v < 0.005) { s.vx = s.vy = 0; s.moving = false; continue; }
        any = true;
        const sw = sweep && s.thrown, mu = sw ? C.MU_SWEEP : C.MU;
        const ux = s.vx / v, uy = s.vy / v;
        // 휘는 힘: 느려질수록 더 휨, 쓸면 덜 휨
        const curl = s.spin ? s.spin * C.CURL * (sw ? 0.55 : 1) / (0.35 + v) : 0;
        const nv = Math.max(0, v - mu * dt);
        s.vx = ux * nv - uy * curl * dt; s.vy = uy * nv + ux * curl * dt;
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (Math.abs(s.y) > C.HALF - C.R || s.x > C.BACK) { s.out = true; s.moving = false; }
      }
      // 부딪힘 (같은 무게, 조금 덜 튕김)
      for (let i = 0; i < stones.length; i++) for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i], b = stones[j]; if (a.out || b.out) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * C.R || d === 0) continue;
        const nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        const ov = (2 * C.R - d) / 2; a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
        if (rel <= 0) continue; const k = rel * 0.93;
        a.vx -= k * nx; a.vy -= k * ny; b.vx += k * nx; b.vy += k * ny; a.moving = b.moving = true; a.thrown = b.thrown = false; a.spin = 0; b.spin = 0; any = true;
      }
      return any;
    },
    // 다 멈출 때까지 (시험·컴퓨터 계산용). 돌려줌: 걸린 시간
    settle(stones, sweepFn) { let t = 0; const dt = 0.04; while (Curling.step(stones, dt, sweepFn ? sweepFn(t) : false) && t < 60) t += dt; Curling.cleanup(stones); return t; },
    cleanup(stones) { for (const s of stones) if (!s.out && !s.moving && s.x < Curling.HOG) s.out = true; },
    dist(s) { return Math.hypot(s.x - Curling.TEE, s.y); },
    inHouse(s) { return !s.out && Curling.dist(s) <= Curling.HOUSE + Curling.R; },
    // 한 엔드 점수: {team, pts}
    endScore(stones) {
      const L = stones.filter(Curling.inHouse).sort((a, b) => Curling.dist(a) - Curling.dist(b));
      if (!L.length) return { team: -1, pts: 0 };
      const t = L[0].team; let n = 0; for (const s of L) { if (s.team !== t) break; n++; }
      return { team: t, pts: n };
    },
    // 혼자 연습·대회용 점수: 가운데 원 3점, 가운데 둘째 원 2점, 바깥 원 1점
    ringPts(s) { if (!Curling.inHouse(s)) return 0; const d = Curling.dist(s) - Curling.R * 0.5; return d <= 0.61 ? 3 : d <= 1.22 ? 2 : 1; },
    CHALLENGE: 6,
    // 던지면 어디서 멈출지 (다른 스톤 없이)
    predict(v0, th, spin) { const s = Curling.throwStone(0, v0, th, spin); Curling.settle([s]); return s; },
    // 목표 지점에 멈추는 속도·방향 찾기 (몇 번 고쳐 가며)
    solveDraw(tx, ty, spin) {
      let v0 = Math.sqrt(2 * Curling.MU * tx), th = Math.atan2(ty, tx);
      for (let k = 0; k < 6; k++) {
        const s = Curling.predict(v0, th, spin); if (s.out && s.x < 1) break;
        const rx = Math.hypot(s.x, s.y) || 1;
        v0 *= Math.sqrt(Math.hypot(tx, ty) / rx); th += Math.atan2(ty, tx) - Math.atan2(s.y, s.x);
      }
      return { v0: clamp(v0, Curling.VMIN, Curling.VMAX), th };
    },
    // 쳐내기: 빠르게 던져서 그 스톤 자리를 지나가게
    solveHit(tx, ty, spin, v0) {
      let th = Math.atan2(ty, tx);
      for (let k = 0; k < 4; k++) { const s = Curling.throwStone(0, v0, th, spin); let t = 0; while (s.x < tx && t < 30) { Curling.step([s], 0.02, false); t += 0.02; if (s.out) break; } th += Math.atan2(ty, tx) - Math.atan2(s.y, s.x); }
      return { v0, th };
    },
    // 컴퓨터 실력: 세기 오차(비율), 방향 오차(라디안), 쳐내기 고르는 확률
    AI: [null, { sv: 0.075, st: 0.024, take: 0.1 }, { sv: 0.045, st: 0.0145, take: 0.4 }, { sv: 0.027, st: 0.0088, take: 0.65 }, { sv: 0.015, st: 0.005, take: 0.85 }, { sv: 0.007, st: 0.0024, take: 0.97 }],
    _drawCache: {},
    aiThrow(lv, team, stones, r, challenge) {
      const A = Curling.AI[lv], C = Curling, spin = r() < 0.5 ? 1 : -1;
      const live = stones.filter(s => C.inHouse(s)).sort((a, b) => C.dist(a) - C.dist(b));
      let plan;
      if (!challenge && live.length && live[0].team !== team && r() < A.take) { const t = live[0]; plan = C.solveHit(t.x, t.y, spin, 3.1); }
      else {
        // 가운데 앞이 막혔으면 살짝 옆으로
        let ty = 0; if (stones.some(s => !s.out && s.x > 20 && s.x < C.TEE && Math.abs(s.y) < 0.35)) ty = spin > 0 ? -0.45 : 0.45;
        const key = ty + ':' + spin; plan = C._drawCache[key] || (C._drawCache[key] = C.solveDraw(C.TEE, ty, spin));
      }
      return C.throwStone(team, plan.v0 * (1 + r.gauss() * A.sv), plan.th + r.gauss() * A.st, spin);
    }
  };

  /* =====================================================================
   * 스키점프 — 실제: K점까지 날면 거리 점수 60점, 1m마다 더하고 뺌. 심판 5명 0~20점에서 최고·최저 빼고 3명 합(최고 60점).
   *           텔레마크 착지가 좋은 점수.
   * 우리: 2번 뛰어 합계, 거리 점수 = 60 + (거리 - 90) × 2, 바람 보정 없음.
   * ===================================================================== */
  const SkiJump = {
    K: 90, JUMPS: 2, FLIGHT: 3.4, TABLE: 12, ZONE: 1.6,
    // 도약 오차(m) → 도약 좋음 0~1
    takeoffQ(err) { return clamp(1 - Math.abs(err) / 4.5, 0, 1) ** 1.3; },
    // 거리: 도약 좋음 q, 공중 균형 s(0~1), 바람 w(-1~1)
    dist(q, s, w) { return Math.round((62 + 32 * q + 22 * s + w * 2) * 2) / 2; },
    distPts(d) { return Math.round((60 + (d - SkiJump.K) * 2) * 10) / 10; },
    // 착지: 'tele' 텔레마크, 'two' 두 발, 'fall' 넘어짐
    styleBase: { tele: 18, two: 15.5, fall: 9 },
    judges(land, s, r) {
      const base = SkiJump.styleBase[land] - (1 - s) * 3; const J = [];
      for (let i = 0; i < 5; i++) J.push(clamp(Math.round((base + (r() - 0.5) * 1.4) * 2) / 2, 0, 20));
      const sorted = J.slice().sort((a, b) => a - b); const pts = sorted[1] + sorted[2] + sorted[3];
      return { J, pts: Math.round(pts * 10) / 10, drop: [sorted[0], sorted[4]] };
    },
    // 착지 시각(공중 시간 끝까지 남은 초) → 착지 종류
    landKind(left) { if (left == null) return 'fall'; if (left > 0.8) return null; if (left > 0.45) return 'two'; if (left >= 0.1) return 'tele'; return 'two'; },
    jumpScore(q, s, w, land, r) { const d = SkiJump.dist(q, s, w) - (land === 'fall' ? 2 : 0); const st = SkiJump.judges(land, s, r); return { d, dp: SkiJump.distPts(d), sp: st.pts, J: st.J, land, total: Math.round((SkiJump.distPts(d) + st.pts) * 10) / 10 }; },
    AI: [null, { te: 2.4, s: 0.45, tele: 0.25, fall: 0.2 }, { te: 1.7, s: 0.6, tele: 0.45, fall: 0.1 }, { te: 1.15, s: 0.74, tele: 0.65, fall: 0.05 }, { te: 0.7, s: 0.86, tele: 0.82, fall: 0.02 }, { te: 0.38, s: 0.94, tele: 0.94, fall: 0.005 }],
    aiJump(lv, w, r) {
      const A = SkiJump.AI[lv]; const q = SkiJump.takeoffQ(r.gauss() * A.te); const s = clamp(A.s + r.gauss() * 0.08, 0, 1);
      const x = r(), land = x < A.fall ? 'fall' : x < A.fall + A.tele ? 'tele' : 'two';
      return Object.assign(SkiJump.jumpScore(q, s, w, land, r), { q, s });
    },
    newWind(r) { return Math.round((r() * 2 - 1) * 10) / 10; }
  };

  /* =====================================================================
   * 스피드스케이팅 500m — 박자에 맞춰 왼발·오른발. 코너는 '몸 숙이기'를 누르고 있기. 마지막 직선에 스퍼트 한 번.
   * 실제처럼 두 레인 동시에 출발 (둘이 하기는 나란히)
   * ===================================================================== */
  const Skate = {
    DIST: 500, BEAT: 0.5, VMAX: 16, PUSH: 1.7, DRAG: 0.045,
    // 코너 구간 (m)
    CORNERS: [[100, 210], [290, 400]], SPURT_FROM: 420,
    inCorner(x) { return Skate.CORNERS.some(c => x >= c[0] && x < c[1]); },
    newState() { return { x: 0, v: 0, last: '', lastBeat: -1, spurt: 0, spurtUsed: false, lean: false, slips: 0 }; },
    // 박자 차이 e(초) → 밀기 힘
    quality(e) { const a = Math.abs(e); return a <= 0.07 ? 1 : a <= 0.15 ? 0.65 : 0.2; },
    // 발 한 번: t = 출발 뒤 시간
    push(st, foot, t) {
      const beat = Math.round(t / Skate.BEAT), e = t - beat * Skate.BEAT;
      if (beat === st.lastBeat) { st.v *= 0.97; st.slips++; return 'double'; }
      let q = Skate.quality(e); if (foot === st.last) { q = 0.1; st.v *= 0.96; st.slips++; }
      if (Skate.inCorner(st.x) && !st.lean) q *= 0.4;
      if (st.spurt > 0) q *= 1.25;
      st.v += Skate.PUSH * q * (1 - st.v / Skate.VMAX) * (st.v < 4 ? 1.6 : 1); st.last = foot; st.lastBeat = beat;
      return q >= 1 ? 'perfect' : q >= 0.65 ? 'good' : 'miss';
    },
    step(st, dt) {
      let drag = Skate.DRAG; if (Skate.inCorner(st.x) && !st.lean) drag *= 2.4;
      st.v = Math.max(0, st.v - st.v * drag * dt); if (st.spurt > 0) st.spurt -= dt; st.x += st.v * dt;
    },
    spurt(st) { if (st.spurtUsed || st.x < Skate.SPURT_FROM) return false; st.spurtUsed = true; st.spurt = 2.5; return true; },
    AI: [null, { e: 0.16, lean: 0.62, miss: 0.28 }, { e: 0.11, lean: 0.84, miss: 0.13 }, { e: 0.075, lean: 0.94, miss: 0.06 }, { e: 0.05, lean: 0.985, miss: 0.025 }, { e: 0.03, lean: 1, miss: 0.006 }],
    // 컴퓨터 한 판 계산 (시험·대회 빈자리용). 돌려줌 시간(초)
    aiRace(lv, r) {
      const A = Skate.AI[lv], st = Skate.newState(); let t = 0, nb = Skate.BEAT * 0.5 + r.gauss() * A.e, foot = 'L'; const dt = 0.02;
      let leanSeg = -1;
      while (st.x < Skate.DIST && t < 120) {
        const ci = Skate.CORNERS.findIndex(c => st.x >= c[0] && st.x < c[1]);
        if (ci !== leanSeg) { leanSeg = ci; st.lean = ci >= 0 && r() < A.lean; }
        if (t >= nb) { if (r() > A.miss) { Skate.push(st, foot, t); foot = foot === 'L' ? 'R' : 'L'; } nb = (Math.round(t / Skate.BEAT) + 1) * Skate.BEAT + r.gauss() * A.e; }
        if (st.x >= Skate.SPURT_FROM && !st.spurtUsed) Skate.spurt(st);
        Skate.step(st, dt); t += dt;
      }
      return Math.round((t - (st.x - Skate.DIST) / Math.max(1, st.v)) * 100) / 100;
    }
  };

  /* =====================================================================
   * 봅슬레이 — 출발에서 양쪽 번갈아 밀기 → '타기' → 코너마다 알맞은 높이 선 맞추기. 2번 타서 시간 합계.
   * 실제는 4번 타서 합계 [확인 필요]. 화면은 2배 빠르게 보여 주고 시간은 진짜 초로 셈.
   * ===================================================================== */
  const Bob = {
    PUSH_ZONE: 50, BOARD_BEST: [42, 50], LEN: 1000, RUNS: 2, SPEEDUP: 2,
    // 코너: [시작, 끝, 알맞은 높이(0 아래~1 위)]
    CORNERS: [[150, 230, 0.72], [300, 360, 0.35], [420, 520, 0.85], [600, 660, 0.3], [720, 820, 0.78], [880, 940, 0.45]],
    target(x) { const c = Bob.CORNERS.find(c => x >= c[0] && x < c[1]); return c ? c[2] : 0.5; },
    newState() { return { x: 0, v: 0, h: 0.5, last: '', boarded: false, hits: 0 }; },
    push(st, side) { if (st.boarded) return; if (side === st.last) { st.v *= 0.98; return; } st.last = side; st.v += 0.62 * (1 - st.v / 11.5); },
    board(st) { if (st.boarded) return; st.boarded = true; const b = Bob.BOARD_BEST; if (st.x < b[0]) st.v *= 0.9 + 0.1 * (st.x / b[0]); },
    // 한 번 움직이기. 돌려줌: 벽에 닿았는지
    step(st, dt) {
      if (!st.boarded) { st.v = Math.max(0, st.v - 0.35 * dt); st.x += st.v * dt; if (st.x >= Bob.PUSH_ZONE) { st.boarded = true; st.v *= 0.95; } return false; }
      const off = Math.abs(st.h - Bob.target(st.x)); let a = 1.35 - 0.0011 * st.v * st.v - off * 2.4; let hit = false;
      if (st.h < 0.04 || st.h > 0.96) { a -= 6; hit = true; }
      st.v = Math.max(3, st.v + a * dt); st.x += st.v * dt; return hit;
    },
    AI: [null, { rate: 4.6, board: 6, err: 0.2, lag: 0.55 }, { rate: 5.4, board: 4, err: 0.15, lag: 0.42 }, { rate: 6.1, board: 2.6, err: 0.11, lag: 0.3 }, { rate: 6.8, board: 1.6, err: 0.075, lag: 0.2 }, { rate: 7.5, board: 0.9, err: 0.045, lag: 0.12 }],
    aiRun(lv, r) {
      const A = Bob.AI[lv], st = Bob.newState(); let t = 0, nt = 0.3, side = 'L'; const dt = 0.02, boardAt = Bob.BOARD_BEST[1] - 2 - Math.abs(r.gauss() * A.board) * (r() < 0.5 ? 1 : -0.3);
      let off = r.gauss() * A.err, offT = 0;
      while (st.x < Bob.LEN && t < 200) {
        if (!st.boarded) { if (t >= nt) { Bob.push(st, side); side = side === 'L' ? 'R' : 'L'; nt += 1 / A.rate * (1 + r.gauss() * 0.08); } if (st.x >= boardAt) Bob.board(st); }
        else { offT += dt; if (offT > 0.6) { offT = 0; off = r.gauss() * A.err; } const tg = Bob.target(st.x + st.v * A.lag * 0.5) + off; st.h += clamp((tg - st.h) * dt / A.lag, -0.03, 0.03); }
        Bob.step(st, dt); t += dt;
      }
      return Math.round((t - (st.x - Bob.LEN) / Math.max(1, st.v)) * 100) / 100;
    }
  };

  /* =====================================================================
   * 아이스하키 (에어하키 방식) — 7점 먼저. 퍽을 7초 넘게 한쪽에 두면 상대 공.
   * 판: 가로 2.0m, 세로 1.0m, 골대는 양 끝 가운데 0.36m
   * ===================================================================== */
  const Hockey = {
    W: 2.0, H: 1.0, GOAL: 0.36, PR: 0.04, MR: 0.075, WIN: 7, HOLD: 7, VMAXP: 4.2, FRIC: 0.25,
    newGame() { return { p: { x: 1, y: 0.5, vx: 0, vy: 0 }, m: [{ x: 0.25, y: 0.5, vx: 0, vy: 0, tx: 0.25, ty: 0.5 }, { x: 1.75, y: 0.5, vx: 0, vy: 0, tx: 1.75, ty: 0.5 }], score: [0, 0], side: -1, sideT: 0, t: 0 }; },
    serve(g, toSide) { g.p.x = toSide === 0 ? 0.55 : 1.45; g.p.y = 0.5; g.p.vx = 0; g.p.vy = 0; g.sideT = 0; },
    // 말렛 움직이기: 목표 지점으로 최대 속도 vmax
    moveMallet(m, i, dt, vmax) {
      const minX = i === 0 ? Hockey.MR : Hockey.W / 2 + Hockey.MR, maxX = i === 0 ? Hockey.W / 2 - Hockey.MR : Hockey.W - Hockey.MR;
      const tx = clamp(m.tx, minX, maxX), ty = clamp(m.ty, Hockey.MR, Hockey.H - Hockey.MR);
      let dx = tx - m.x, dy = ty - m.y; const d = Math.hypot(dx, dy), mx = vmax * dt;
      if (d > mx) { dx *= mx / d; dy *= mx / d; }
      m.vx = dx / dt; m.vy = dy / dt; m.x += dx; m.y += dy;
    },
    // 한 번 움직이기. 돌려줌: 골 넣은 쪽(0 왼쪽 선수, 1 오른쪽 선수) 또는 -1
    step(g, dt) {
      const H = Hockey, p = g.p; g.t += dt;
      const sp = Math.hypot(p.vx, p.vy); if (sp > 0) { const ns = Math.max(0, sp - H.FRIC * dt); p.vx *= ns / sp; p.vy *= ns / sp; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y < H.PR) { p.y = H.PR; p.vy = Math.abs(p.vy) * 0.9; } if (p.y > H.H - H.PR) { p.y = H.H - H.PR; p.vy = -Math.abs(p.vy) * 0.9; }
      const inGoal = Math.abs(p.y - H.H / 2) < H.GOAL / 2;
      if (p.x < H.PR) { if (inGoal) { g.score[1]++; H.serve(g, 0); return 1; } p.x = H.PR; p.vx = Math.abs(p.vx) * 0.9; }
      if (p.x > H.W - H.PR) { if (inGoal) { g.score[0]++; H.serve(g, 1); return 0; } p.x = H.W - H.PR; p.vx = -Math.abs(p.vx) * 0.9; }
      for (const m of g.m) {
        const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy), md = H.PR + H.MR; if (d >= md || d === 0) continue;
        const nx = dx / d, ny = dy / d; p.x = m.x + nx * md; p.y = m.y + ny * md;
        const rvx = p.vx - m.vx, rvy = p.vy - m.vy, rn = rvx * nx + rvy * ny;
        if (rn < 0) { p.vx -= 1.9 * rn * nx; p.vy -= 1.9 * rn * ny; }
        p.vx += m.vx * 0.25; p.vy += m.vy * 0.25;
        const s2 = Math.hypot(p.vx, p.vy); if (s2 > H.VMAXP) { p.vx *= H.VMAXP / s2; p.vy *= H.VMAXP / s2; }
      }
      const side = p.x < H.W / 2 ? 0 : 1; if (side !== g.side) { g.side = side; g.sideT = 0; } else g.sideT += dt;
      if (g.sideT > H.HOLD) { H.serve(g, 1 - side); g.held = side; return -2; }
      return -1;
    },
    // 컴퓨터: 말렛 속도, 판단 간격, 노리는 오차
    AI: [null, { v: 0.9, think: 0.34, err: 0.17, atk: 0.3 }, { v: 1.5, think: 0.23, err: 0.11, atk: 0.5 }, { v: 2.1, think: 0.16, err: 0.07, atk: 0.65 }, { v: 2.7, think: 0.105, err: 0.042, atk: 0.8 }, { v: 2.9, think: 0.05, err: 0.015, atk: 0.8 }],
    // 컴퓨터 생각: i = 말렛 번호(0 왼쪽, 1 오른쪽). goalieOnly면 막기만
    aiThink(g, i, lv, r, st, goalieOnly) {
      const A = Hockey.AI[lv], H = Hockey, m = g.m[i], p = g.p, myGoalX = i === 0 ? 0 : H.W, dir = i === 0 ? 1 : -1;
      const mine = i === 0 ? p.x < H.W / 2 : p.x > H.W / 2;
      const towardMe = (p.vx * dir) < -0.05;
      if (!goalieOnly && mine && (!towardMe || Math.hypot(p.vx, p.vy) < 0.8) && r() < A.atk + 0.1) {
        // 퍽 뒤로 가서 상대 골대 쪽으로 치기
        const gx = H.W - myGoalX, gy = H.H / 2 + r.gauss() * A.err * 2, ax = p.x - gx, ay = p.y - gy, al = Math.hypot(ax, ay) || 1;
        m.tx = p.x + ax / al * 0.02 - dir * 0.01 + r.gauss() * A.err * 0.3; m.ty = p.y + ay / al * 0.02 + r.gauss() * A.err * 0.3;
        st.mode = 'atk';
      } else {
        // 골대와 퍽 사이 지키기
        let py = p.y; if (towardMe && Math.abs(p.vx) > 0.05) { const tt = Math.abs((m.x - p.x) / p.vx); py = p.y + p.vy * Math.min(tt, 0.8); while (py < 0 || py > H.H) py = py < 0 ? -py : 2 * H.H - py; }
        m.tx = myGoalX + dir * 0.14; m.ty = H.H / 2 + clamp(py - H.H / 2, -H.GOAL * 0.8, H.GOAL * 0.8) + r.gauss() * A.err;
        st.mode = 'def';
      }
    },
    // 컴퓨터끼리 한 판 (시험용). 돌려줌: 점수
    aiGame(lvA, lvB, r, maxT) {
      const g = Hockey.newGame(); Hockey.serve(g, r() < 0.5 ? 0 : 1); const st = [{}, {}], lv = [lvA, lvB], nt = [0, 0]; const dt = 1 / 120;
      while (g.score[0] < Hockey.WIN && g.score[1] < Hockey.WIN && g.t < (maxT || 900)) {
        for (let i = 0; i < 2; i++) if (g.t >= nt[i]) { Hockey.aiThink(g, i, lv[i], r, st[i]); nt[i] = g.t + Hockey.AI[lv[i]].think; }
        for (let i = 0; i < 2; i++) Hockey.moveMallet(g.m[i], i, dt, Hockey.AI[lv[i]].v);
        Hockey.step(g, dt);
      }
      return g.score;
    },
    PRACTICE: 60,
    // 1분 골 넣기를 컴퓨터가 할 때 (막는 쪽은 2단계, 막기만)
    aiPractice(lv, r) {
      const g = Hockey.newGame(); Hockey.serve(g, 0); const st = [{}, {}], nt = [0, 0], L = [lv, 2]; const dt = 1 / 120;
      while (g.t < Hockey.PRACTICE) {
        for (let i = 0; i < 2; i++) if (g.t >= nt[i]) { Hockey.aiThink(g, i, L[i], r, st[i], i === 1); nt[i] = g.t + Hockey.AI[L[i]].think; }
        for (let i = 0; i < 2; i++) Hockey.moveMallet(g.m[i], i, dt, Hockey.AI[L[i]].v);
        Hockey.step(g, dt);
      }
      return g.score[0];
    }
  };

  const EVENTS = [
    { id: 'curling', name: '컬링', better: 'high', rule: '4엔드 · 한 사람 4개', how: '스톤을 뒤로 끌어 놓고, 가는 동안 눌러서 쓸어요', soloRule: '6개 던져 하우스 점수' },
    { id: 'skijump', name: '스키점프', better: 'high', rule: '2번 뛰어 합계', how: '끝 초록 칸에서 톡, 공중에선 위아래로 끌고, 땅 앞에서 톡' },
    { id: 'skate', name: '스케이팅', better: 'low', rule: '500m · 박자 맞추기', how: '박자에 맞춰 왼발·오른발, 코너에선 숙이기를 꾹' },
    { id: 'bob', name: '봅슬레이', better: 'low', rule: '2번 타서 합계', how: '양쪽 번갈아 밀고 타기, 코너마다 높이 선에 맞춰 끌기' },
    { id: 'hockey', name: '아이스하키', better: 'high', rule: '7점 먼저', how: '내 말렛을 손가락으로 끌어 퍽을 쳐요', soloRule: '1분 동안 골 넣기' }
  ];
  const API = { rng, clamp, FRIENDS, Curling, SkiJump, Skate, Bob, Hockey, EVENTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.OlyEvents = API;
})(typeof window !== 'undefined' ? window : this);
