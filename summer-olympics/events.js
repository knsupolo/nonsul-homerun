/* =====================================================================
 * 별정원 하계 올림픽 — 종목 규칙과 컴퓨터 친구 (events.js) v1.0
 * ---------------------------------------------------------------------
 * 화면 없이 계산만 하는 파일이에요. 화면(play.js)과 자동 대결 시험이 같이 써요.
 *  - 점수 매기기, 경기 방식(세트제·결선·시기), 컴퓨터 친구 5단계 실력
 *  - 공식 규칙을 아이용으로 줄인 내용은 기획서 '하계·동계 올림픽 기획서'를 따름
 * ===================================================================== */
(function (root) {
  'use strict';

  /* ---------- 공통: 씨앗 있는 난수 (같은 씨앗이면 같은 결과 → 시험이 흔들리지 않음) ---------- */
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    r.gauss = () => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    return r;
  }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ---------- 컴퓨터 친구 5명 (보드게임방과 같은 친구) ---------- */
  const FRIENDS = [
    { lv: 1, id: 'turtle', name: '아기 거북 느릿', short: '느릿', desc: '천천히, 가끔 실수해' },
    { lv: 2, id: 'squirrel', name: '다람쥐 토리', short: '토리', desc: '꽤 잘해' },
    { lv: 3, id: 'fox', name: '여우 꾀돌이', short: '꾀돌이', desc: '실수가 적어' },
    { lv: 4, id: 'owl', name: '부엉이 박사', short: '박사', desc: '거의 정확해' },
    { lv: 5, id: 'dragon', name: '용 마루', short: '마루', desc: '가장 세! 어른 도전용' }
  ];

  /* =====================================================================
   * 양궁 — 세계양궁 세트제: 한 세트 3발, 이기면 2점·비기면 1점, 먼저 6점(최대 5세트), 5:5면 한 발 슛오프
   * 과녁 반지름 1, 점수 칸 폭 0.1 (가운데 0.1 안 = 10점)
   * ===================================================================== */
  const Archery = {
    ARROWS: 3, WIN: 6, MAX_SETS: 5,
    WIND_DRIFT: 0.045,            // 바람 1칸에 화살이 옆으로 밀리는 거리
    score(r) { return r > 1 ? 0 : 10 - Math.floor((r - 1e-9) / 0.1); },
    // 컴퓨터: 조준 흔들림(sigma)과 바람 읽기(comp: 1이면 완벽히 고려)
    AI: [null, { sigma: 0.40, comp: 0.3 }, { sigma: 0.30, comp: 0.6 }, { sigma: 0.21, comp: 0.8 }, { sigma: 0.14, comp: 0.95 }, { sigma: 0.085, comp: 1 }],
    newWind(r) { return Math.round((r() * 6 - 3) * 2) / 2; },      // -3 ~ 3, 0.5칸 단위
    aiShot(lv, wind, r) {
      const p = Archery.AI[lv], drift = wind * Archery.WIND_DRIFT;
      const x = drift * (1 - p.comp) + r.gauss() * p.sigma, y = r.gauss() * p.sigma;
      const d = Math.hypot(x, y);
      return { x, y, r: d, score: Archery.score(d) };
    },
    // 사람이 쏜 화살: 조준점 + 바람 + 아주 작은 흔들림
    humanShot(ax, ay, wind, r) {
      const x = ax + wind * Archery.WIND_DRIFT + r.gauss() * 0.02, y = ay + r.gauss() * 0.02, d = Math.hypot(x, y);
      return { x, y, r: d, score: Archery.score(d) };
    },
    // 한 세트 결과 → 세트 점수
    setPoints(a, b) { return a > b ? [2, 0] : a < b ? [0, 2] : [1, 1]; },
    // 경기 상태가 끝났는지
    over(sp, sets) { return sp[0] >= Archery.WIN || sp[1] >= Archery.WIN || sets >= Archery.MAX_SETS; },
    // 컴퓨터끼리 한 경기 (시험용)
    simMatch(lvA, lvB, r) {
      const sp = [0, 0]; let sets = 0;
      while (!Archery.over(sp, sets)) {
        const wind = Archery.newWind(r); let a = 0, b = 0;
        for (let i = 0; i < 3; i++) { a += Archery.aiShot(lvA, wind, r).score; b += Archery.aiShot(lvB, wind, r).score; }
        const p = Archery.setPoints(a, b); sp[0] += p[0]; sp[1] += p[1]; sets++;
      }
      if (sp[0] === sp[1]) { // 슛오프: 가운데에 더 가까운 쪽
        const wind = Archery.newWind(r); const a = Archery.aiShot(lvA, wind, r), b = Archery.aiShot(lvB, wind, r);
        return a.r <= b.r ? 0 : 1;
      }
      return sp[0] > sp[1] ? 0 : 1;
    },
    // 대회(여럿)용: 6발 합계
    TOUR_ARROWS: 6
  };

  /* =====================================================================
   * 사격 10m 공기권총 — 결선처럼 소수점 점수(최고 10.9). 10발 합계, 같으면 한 발씩 더
   * 표적 반지름 1, 칸 폭 0.1
   * ===================================================================== */
  const Shooting = {
    SHOTS: 10,
    score(r) { if (r > 1) return 0; return Math.min(10.9, Math.floor((11 - r / 0.1) * 10 + 1e-6) / 10); },
    AI: [null, { sigma: 0.40 }, { sigma: 0.28 }, { sigma: 0.19 }, { sigma: 0.12 }, { sigma: 0.07 }],
    aiShot(lv, r) { const s = Shooting.AI[lv].sigma, x = r.gauss() * s, y = r.gauss() * s, d = Math.hypot(x, y); return { x, y, r: d, score: Shooting.score(d) }; },
    humanShot(ax, ay, r) { const x = ax + r.gauss() * 0.015, y = ay + r.gauss() * 0.015, d = Math.hypot(x, y); return { x, y, r: d, score: Shooting.score(d) }; },
    round1(x) { return Math.round(x * 10) / 10; },
    simMatch(lvA, lvB, r) {
      let a = 0, b = 0;
      for (let i = 0; i < Shooting.SHOTS; i++) { a += Shooting.aiShot(lvA, r).score; b += Shooting.aiShot(lvB, r).score; }
      a = Shooting.round1(a); b = Shooting.round1(b);
      let guard = 0;
      while (a === b && guard++ < 20) { a += Shooting.aiShot(lvA, r).score; b += Shooting.aiShot(lvB, r).score; a = Shooting.round1(a); b = Shooting.round1(b); }
      return a >= b ? 0 : 1;
    }
  };

  /* =====================================================================
   * 달리기 몸 모델 (100m·멀리뛰기 도움닫기 같이 씀)
   * 왼쪽·오른쪽을 번갈아 누를 때마다 앞으로 밀고, 같은 쪽을 두 번 누르면 조금만 밀어요.
   * 1초에 8번 번갈아 누르면 초속 약 9m.
   * ===================================================================== */
  const Run = {
    PUSH: 0.9, SAME: 0.2, DRAG: 0.8, VMAX: 11.5,
    tap(st, side) {            // st: {v, last}
      const good = st.last !== side; st.v = Math.min(Run.VMAX, st.v + (good ? Run.PUSH : Run.SAME)); st.last = side; return good;
    },
    step(st, dt) { st.v = Math.max(0, st.v - st.v * Run.DRAG * dt); },
    // 컴퓨터: 1초에 누르는 수, 출발 반응, 몸 내밀기 성공 확률
    AI: [null, { rate: 5.0, react: 0.32, lean: 0.2 }, { rate: 6.0, react: 0.26, lean: 0.4 }, { rate: 7.0, react: 0.21, lean: 0.6 }, { rate: 8.0, react: 0.18, lean: 0.8 }, { rate: 9.0, react: 0.15, lean: 0.95 }],
    // 컴퓨터가 distance(m)를 뛰는 동안의 시간과 끝 속도 (작은 시간 칸으로 직접 흉내)
    aiRun(lv, distance, r) {
      const p = Run.AI[lv], rate = p.rate * (1 + r.gauss() * 0.04), dt = 1 / 120;
      const st = { v: 0, last: 'R' }; let x = 0, t = 0, next = p.react + Math.abs(r.gauss()) * 0.03;
      while (x < distance && t < 60) {
        t += dt;
        if (t >= next) { Run.tap(st, st.last === 'L' ? 'R' : 'L'); next += 1 / rate * (1 + r.gauss() * 0.06); }
        Run.step(st, dt); x += st.v * dt;
      }
      return { t, v: st.v };
    }
  };

  /* ---------- 100m 달리기 ---------- */
  const Sprint = {
    DIST: 100, LEAN_FROM: 97, LEAN_GAIN: 0.05,
    aiTime(lv, r) {
      const run = Run.aiRun(lv, Sprint.DIST, r); let t = run.t;
      if (r() < Run.AI[lv].lean) t -= Sprint.LEAN_GAIN;
      return Math.round(t * 100) / 100;
    },
    simMatch(lvA, lvB, r) { const a = Sprint.aiTime(lvA, r), b = Sprint.aiTime(lvB, r); return a <= b ? 0 : 1; }
  };

  /* =====================================================================
   * 멀리뛰기 — 30m 도움닫기, 발구름판을 넘으면 파울. 3번 뛰어 가장 먼 기록.
   * 거리 = 속도² × sin(2×각도) ÷ 9.8 × 0.85 − (발구름판에서 떨어진 만큼)
   * ===================================================================== */
  const LongJump = {
    RUNWAY: 30, TRIES: 3, EFF: 0.85, ANGLE_MAX: 70, ANGLE_RATE: 110, // 누르고 있으면 1초에 110도씩 올라감 (45도까지 약 0.4초)
    dist(v, deg, early) { const d = v * v * Math.sin(2 * deg * Math.PI / 180) / 9.8 * LongJump.EFF - early; return Math.max(0, Math.round(d * 100) / 100); },
    AI: [null, { take: 0.55, ang: 15 }, { take: 0.38, ang: 10 }, { take: 0.26, ang: 7 }, { take: 0.16, ang: 4 }, { take: 0.09, ang: 2.5 }],
    // 컴퓨터 한 번 뛰기: 발구름판 앞 take 정도에서 뛰려다 흔들림, 각도는 45도 근처
    aiJump(lv, r) {
      const p = LongJump.AI[lv], run = Run.aiRun(lv, LongJump.RUNWAY, r);
      const aimEarly = p.take * 0.9;                 // 일부러 조금 앞에서 뛰려 함
      const early = aimEarly + r.gauss() * p.take * 0.7;
      if (early < 0) return { foul: true, d: 0 };
      const deg = clamp(45 + r.gauss() * p.ang, 5, LongJump.ANGLE_MAX);
      return { foul: false, d: LongJump.dist(run.v, deg, early), deg, v: run.v };
    },
    best(list) { return list.reduce((m, j) => Math.max(m, j && !j.foul ? j.d : 0), 0); },
    simMatch(lvA, lvB, r) {
      const a = [], b = [];
      for (let i = 0; i < 3; i++) { a.push(LongJump.aiJump(lvA, r)); b.push(LongJump.aiJump(lvB, r)); }
      return LongJump.best(a) >= LongJump.best(b) ? 0 : 1;
    }
  };

  /* =====================================================================
   * 역도 — 인상·용상 각 3번, 무게는 올리기만(성공하면 5kg 이상), 두 최고 기록 합계로 순위,
   * 합계가 같으면 먼저 그 합계를 든 사람이 이김. 한 종목 3번 모두 실패하면 기록 없음.
   * 게이지 바늘이 왔다 갔다 할 때 가운데 초록 칸에서 두 번 멈추면 성공.
   * ===================================================================== */
  const Lift = {
    KINDS: [{ id: 'snatch', name: '인상', min: 30, max: 130, w0: 0.42, wk: 0.0034, base: 30 }, { id: 'cj', name: '용상', min: 50, max: 170, w0: 0.42, wk: 0.0028, base: 50 }],
    STEP: 5,
    zone(kind, kg) { const k = Lift.KINDS[kind]; return Math.max(0.05, k.w0 - (kg - k.base) * k.wk); },      // 초록 칸 넓이(0~1)
    speed(kind, kg) { const k = Lift.KINDS[kind]; return 0.75 + (kg - k.base) * 0.006; },                       // 1초에 끝에서 끝까지 몇 번
    AI: [null, { sigma: 0.16 }, { sigma: 0.11 }, { sigma: 0.075 }, { sigma: 0.05 }, { sigma: 0.032 }],
    // 한 번 멈출 때 성공 확률 (빠를수록 조금 더 어렵게)
    pStop(lv, kind, kg) {
      const s = Lift.AI[lv].sigma * Lift.speed(kind, kg), h = Lift.zone(kind, kg) / 2;
      return erf(h / (s * Math.SQRT2));
    },
    pLift(lv, kind, kg) { const p = Lift.pStop(lv, kind, kg); return p * p; },
    // 컴퓨터가 다음에 들 무게: 성공 확률이 target 이상인 가장 무거운 무게
    aiPick(lv, kind, minKg, target) {
      const k = Lift.KINDS[kind]; let best = minKg;
      for (let kg = minKg; kg <= k.max; kg += Lift.STEP) { if (Lift.pLift(lv, kind, kg) >= target) best = kg; }
      return Math.max(minKg, best);
    },
    // 컴퓨터 한 종목(3번): 결과 목록
    aiSession(lv, kind, r) {
      const out = []; let min = Lift.KINDS[kind].min, best = 0;
      const targets = [0.85, 0.6, 0.45];
      for (let i = 0; i < 3; i++) {
        let kg = Lift.aiPick(lv, kind, min, targets[i]);
        if (best && kg <= best) kg = best + Lift.STEP;
        kg = Math.max(kg, min);
        const ok = r() < Lift.pLift(lv, kind, kg);
        out.push({ kg, ok });
        if (ok) { best = kg; min = kg + Lift.STEP; } else min = kg;
      }
      return out;
    },
    bestOf(list) { return list.reduce((m, a) => a.ok ? Math.max(m, a.kg) : m, 0); },
    total(sn, cj) { const a = Lift.bestOf(sn), b = Lift.bestOf(cj); return a && b ? a + b : 0; },
    simMatch(lvA, lvB, r) {
      const ta = Lift.total(Lift.aiSession(lvA, 0, r), Lift.aiSession(lvA, 1, r)), tb = Lift.total(Lift.aiSession(lvB, 0, r), Lift.aiSession(lvB, 1, r));
      if (ta === tb) return r() < 0.5 ? 0 : 1;
      return ta > tb ? 0 : 1;
    }
  };
  function erf(x) { // 근사식 (Abramowitz-Stegun)
    const s = x < 0 ? -1 : 1; x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  }

  /* ---------- 종목 목록 ---------- */
  const EVENTS = [
    { id: 'archery', name: '양궁', unit: '점', better: 'high', rule: '세트제 · 6점 먼저', how: '누르고 아래로 당겼다가 가운데에서 손을 떼요' },
    { id: 'shooting', name: '사격', unit: '점', better: 'high', rule: '10발 · 소수점 점수', how: '끌어서 조준하고 손을 떼면 쏴요' },
    { id: 'sprint', name: '100m', unit: '초', better: 'low', rule: '왼쪽·오른쪽 번갈아', how: '왼발·오른발 버튼을 번갈아 눌러요' },
    { id: 'lift', name: '역도', unit: 'kg', better: 'high', rule: '인상·용상 합계', how: '바늘이 초록 칸에 오면 두 번 눌러요' },
    { id: 'jump', name: '멀리뛰기', unit: 'm', better: 'high', rule: '3번 중 최고', how: '달리다가 판 앞에서 꾹 눌러 각도 정하고 떼요' }
  ];

  const API = { rng, clamp, FRIENDS, Archery, Shooting, Run, Sprint, LongJump, Lift, EVENTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.OlyEvents = API;
})(typeof window !== 'undefined' ? window : globalThis);
