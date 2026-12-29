/* =====================================================================
 * 별정원 동계 올림픽 — 경기 화면 (play.js) v1.0
 * ---------------------------------------------------------------------
 * 종목마다 '한 번 하기'(스톤 한 개, 점프 한 번, 한 바퀴, 한 번 타기, 하키 한 판)를
 * 캔버스에 그리고, 끝나면 결과를 돌려줘요(Promise). 경기 방식(세트·순서)은 index.html이 정해요.
 * 규칙·점수 계산은 events.js(OlyEvents)를 그대로 써요.
 * ===================================================================== */
(function () {
  'use strict';
  const E = window.OlyEvents;
  const C = { paper: '#F3E7D3', cream: '#FFF8EC', wood: '#E8BE84', woodD: '#B98B57', line: '#7A5426', green: '#2F7D5B', greenL: '#9CC77A', honey: '#E9A23B', ink: '#3B2A1A', ink2: '#7A6450', red: '#C23B2E', blue: '#3E7CA8', sky: '#CFE7F0', sand: '#E9CE95', ice: '#EEF5F7', ice2: '#DCEAF0', ring1: '#3D7EA6', ring2: '#C0533A', stoneA: '#E9C46A', stoneB: '#C0533A', snow: '#F7FBFC' };
  const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const imgCache = {};
  function svgImg(svg) { if (imgCache[svg]) return imgCache[svg]; const im = new Image(); const src = svg.indexOf('xmlns=') > 0 ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src); imgCache[svg] = im; return im; }

  /* ---------- 무대: 캔버스 하나와 그리기 반복 ---------- */
  function Stage(host) {
    const cv = document.createElement('canvas'); cv.className = 'stage-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '경기 화면'); host.appendChild(cv);
    const ctx = cv.getContext('2d'); const S = { cv, ctx, W: 0, H: 0, scene: null, raf: 0, last: 0, host };
    function fit() { const r = host.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); S.W = r.width; S.H = r.height; cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px'; ctx.setTransform(d, 0, 0, d, 0, 0); }
    fit(); S.ro = new ResizeObserver(fit); S.ro.observe(host);
    function loop(t) { const dt = Math.min(0.05, S.last ? (t - S.last) / 1000 : 0); S.last = t; if (S.scene) { S.scene.update && S.scene.update(dt); ctx.clearRect(0, 0, S.W, S.H); S.scene.draw(ctx, S.W, S.H); } S.raf = requestAnimationFrame(loop); }
    S.raf = requestAnimationFrame(loop);
    const pt = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, id: e.pointerId }; };
    cv.addEventListener('pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { } S.scene && S.scene.down && S.scene.down(pt(e)); });
    cv.addEventListener('pointermove', e => { S.scene && S.scene.move && S.scene.move(pt(e)); });
    cv.addEventListener('pointerup', e => { S.scene && S.scene.up && S.scene.up(pt(e)); });
    cv.addEventListener('pointercancel', e => { S.scene && S.scene.up && S.scene.up(pt(e), true); });
    S.destroy = () => { cancelAnimationFrame(S.raf); S.ro.disconnect(); cv.remove(); S.scene = null; };
    return S;
  }

  /* ---------- 그리기 도우미 ---------- */
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function label(ctx, txt, x, y, size, color, align, bold) { ctx.font = (bold === false ? '' : '700 ') + size + 'px Jua, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'; ctx.fillStyle = color || C.ink; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y); }
  function bubble(ctx, txt, x, y, size) { ctx.font = '700 ' + size + 'px Jua, "Noto Sans KR", sans-serif'; const w = ctx.measureText(txt).width + size * 1.4, h = size * 1.9; ctx.fillStyle = 'rgba(255,248,236,.96)'; rr(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill(); ctx.strokeStyle = C.woodD; ctx.lineWidth = 3; ctx.stroke(); label(ctx, txt, x, y + 1, size, C.ink); }
  function fieldBg(ctx, W, H, horizon) { ctx.fillStyle = C.sky; ctx.fillRect(0, 0, W, H * horizon); ctx.fillStyle = C.greenL; ctx.fillRect(0, H * horizon, W, H); ctx.fillStyle = 'rgba(47,125,91,.18)'; for (let i = 0; i < 8; i++) ctx.fillRect(0, H * horizon + i * H * 0.08, W, H * 0.04); }
  function drawImg(ctx, svg, x, y, s) { const im = svgImg(svg); if (im.complete && im.naturalWidth) ctx.drawImage(im, x - s / 2, y - s / 2, s, s); else { ctx.fillStyle = C.cream; ctx.beginPath(); ctx.arc(x, y, s / 2, 0, 7); ctx.fill(); } }
  // 버튼 만들기 (누르기·떼기를 따로 받을 수 있게)
  function mkBtn(host, cls, html, onDown, onUp) {
    const b = document.createElement('button'); b.className = 'btn ' + (cls || ''); b.innerHTML = html; b.type = 'button';
    b.addEventListener('pointerdown', e => { e.preventDefault(); if (b.disabled) return; b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch (x) { } onDown && onDown(e); });
    const up = e => { if (!b.classList.contains('down')) return; b.classList.remove('down'); onUp && onUp(e); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    host.appendChild(b); return b;
  }
  function disc(ctx, x, y, r, fill, stroke, lw) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); } }

  /* =====================================================================
   * 컬링 — 왼쪽은 길게 줄인 얼음 길, 오른쪽은 크게 보이는 하우스 (시안 B 배치)
   * ===================================================================== */
  function Curling(opts) {
    const S = opts.stage, CU = E.Curling, ctl = opts.controls;
    const sc = { kind: 'curling', stones: [], msg: '', aim: null, moving: false, sweep: false, spin: 1, help: 'high', done: null, colors: opts.colors || [C.stoneA, C.stoneB], speed: 3.2, pred: null, waiting: null };
    sc.setHelpLevel = h => { sc.help = h; };
    const LANE_END = CU.TEE - 2.3;
    const lay = (W, H) => { const hs = Math.min(H - 24, W * 0.4), hx = W - hs - 12, hy = (H - hs) / 2; return { hs, hx, hy, lx0: 12, lx1: hx - 16, ly0: hy + hs * 0.18, ly1: hy + hs * 0.82 }; };
    function scr(x, y, L) {
      if (x < LANE_END) { const lh = L.ly1 - L.ly0; return { x: L.lx0 + 34 + (x / LANE_END) * (L.lx1 - L.lx0 - 40), y: (L.ly0 + L.ly1) / 2 - y / (CU.HALF * 2) * lh, r: Math.max(6, CU.R / (CU.HALF * 2) * lh * 1.6), lane: true }; }
      const s = L.hs / 4.6; return { x: L.hx + L.hs / 2 + (x - CU.TEE) * s, y: L.hy + L.hs / 2 - y * s, r: CU.R * s, lane: false };
    }
    function stoneAt(ctx, s, L, ghost) {
      if (s.out) return; const p = scr(s.x, s.y, L); if (!p.lane && (s.x < CU.TEE - 2.3 || s.x > CU.TEE + 2.3)) return;
      ctx.globalAlpha = ghost ? 0.45 : 1; disc(ctx, p.x, p.y, p.r, sc.colors[s.team], C.ink, 2.5); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x - p.r * 0.4, p.y); ctx.lineTo(p.x + p.r * 0.4, p.y); ctx.stroke(); ctx.globalAlpha = 1;
    }
    sc.update = dt => {
      if (!sc.moving) return; let t = dt * sc.speed;
      while (t > 0) { const h = Math.min(0.02, t); t -= h; if (!CU.step(sc.stones, h, sc.sweep)) { CU.cleanup(sc.stones); sc.moving = false; break; } }
      if (!sc.moving) { sc.sweep = false; ctl.innerHTML = ''; const cb = sc.waiting; sc.waiting = null; setTimeout(() => cb && cb(), 500); }
    };
    sc.draw = (ctx, W, H) => {
      const L = lay(W, H);
      ctx.fillStyle = C.ice; ctx.fillRect(0, 0, W, H);
      // 얼음 길
      ctx.fillStyle = '#F7FBFC'; rr(ctx, L.lx0, L.ly0, L.lx1 - L.lx0, L.ly1 - L.ly0, 10); ctx.fill(); ctx.strokeStyle = C.woodD; ctx.lineWidth = 3; ctx.stroke();
      const cy = (L.ly0 + L.ly1) / 2; ctx.setLineDash([8, 8]); ctx.strokeStyle = 'rgba(61,126,166,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L.lx0 + 20, cy); ctx.lineTo(L.lx1, cy); ctx.stroke(); ctx.setLineDash([]);
      const hog = scr(CU.HOG, 0, L); ctx.strokeStyle = C.ring2; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hog.x, L.ly0); ctx.lineTo(hog.x, L.ly1); ctx.stroke(); label(ctx, '이 선은 넘어야 해요', hog.x, L.ly1 + 14, 12, C.ink2);
      // 하우스
      const hc = scr(CU.TEE, 0, L), s = L.hs / 4.6;
      ctx.fillStyle = '#F7FBFC'; rr(ctx, L.hx, L.hy, L.hs, L.hs, 16); ctx.fill(); ctx.strokeStyle = C.woodD; ctx.lineWidth = 3; ctx.stroke();
      ctx.save(); rr(ctx, L.hx, L.hy, L.hs, L.hs, 16); ctx.clip();
      disc(ctx, hc.x, hc.y, 1.83 * s, C.ring1); disc(ctx, hc.x, hc.y, 1.22 * s, '#ffffff'); disc(ctx, hc.x, hc.y, 0.61 * s, C.ring2); disc(ctx, hc.x, hc.y, 0.15 * s, '#ffffff');
      ctx.strokeStyle = 'rgba(59,42,26,.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hc.x, L.hy); ctx.lineTo(hc.x, L.hy + L.hs); ctx.moveTo(L.hx, hc.y); ctx.lineTo(L.hx + L.hs, hc.y); ctx.stroke();
      if (sc.pred && !sc.moving) stoneAt(ctx, Object.assign({ team: sc.curTeam }, sc.pred), L, true);
      for (const st of sc.stones) if (st.x >= CU.TEE - 2.3) stoneAt(ctx, st, L);
      ctx.restore();
      for (const st of sc.stones) if (st.x < LANE_END) stoneAt(ctx, st, L);
      if (sc.done && !sc.moving) { const st0 = scr(0, 0, L); stoneAt(ctx, { team: sc.curTeam, x: 0, y: 0 }, L); if (!sc.aim) { ctx.strokeStyle = C.green; ctx.lineWidth = 3; ctx.setLineDash([5, 5]); disc(ctx, st0.x, st0.y, st0.r + 8, null, C.green, 3); ctx.setLineDash([]); label(ctx, '← 끌어서 던지기', st0.x + 30, st0.y + st0.r + 20, 14, C.green); } }
      // 조준선
      if (sc.aim && sc.aim.ok) {
        const st = scr(0, 0, L); ctx.strokeStyle = C.ring1; ctx.lineWidth = 3; ctx.setLineDash([8, 8]); ctx.beginPath();
        if (sc.help !== 'low' && sc.path) { sc.path.forEach((q, i) => { const p = scr(q[0], q[1], L); if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }); }
        else { ctx.moveTo(st.x, st.y); const k = (L.lx1 - L.lx0) * 0.45; ctx.lineTo(st.x + k, st.y - Math.tan(sc.aim.th) * k * 8); }
        ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(st.x, st.y); ctx.lineTo(sc.aim.px, sc.aim.py); ctx.stroke();
        // 세기 막대
        const bx = L.lx0 + 6, by = L.ly1 + 22, bw = Math.min(220, L.lx1 - L.lx0 - 12); ctx.fillStyle = C.cream; rr(ctx, bx, by, bw, 16, 8); ctx.fill(); ctx.strokeStyle = C.woodD; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = sc.aim.p > 0.62 ? C.red : C.green; rr(ctx, bx, by, bw * sc.aim.p, 16, 8); ctx.fill(); label(ctx, sc.aim.p > 0.62 ? '세게 (쳐내기)' : '살살 (하우스로)', bx + bw + 8, by + 8, 14, C.ink, 'left');
      }
      if (sc.msg) bubble(ctx, sc.msg, (L.lx0 + L.lx1) / 2, Math.max(22, L.ly0 - 72), 19);
      if (sc.done && !sc.moving && !sc.aim) bubble(ctx, '아무 데나 누르고 왼쪽으로 끌어 세기, 위아래로 방향 → 놓기', (L.lx0 + L.lx1) / 2, L.ly0 - 26, 16);
      if (sc.moving && sc.canSweep) label(ctx, sc.sweep ? '쓸는 중! 더 멀리, 덜 휘어요' : '누르고 있으면 쓸어요', (L.lx0 + L.lx1) / 2, L.ly0 - 24, 16, sc.sweep ? C.green : C.ink2);
    };
    const toLane = p => { const L = lay(S.W, S.H); return { L, st: scr(0, 0, L) }; };
    sc.down = p => {
      if (sc.moving) { if (sc.canSweep) sc.sweep = true; return; }
      if (!sc.done) return; const { st } = toLane(p); sc.aim = { sx: p.x, sy: p.y, px: st.x, py: st.y, p: 0, th: 0, ok: false }; sc.msg = '';
    };
    sc.move = p => {
      if (!sc.aim) return; const { L, st } = toLane(p); const lw = L.lx1 - L.lx0, lh = L.ly1 - L.ly0;
      // 고무줄처럼: 스톤에서 손가락 쪽 반대로 던져요
      const dx = Math.max(0, sc.aim.sx - p.x), dy = p.y - sc.aim.sy;
      sc.aim.p = E.clamp(dx / Math.max(140, lw * 0.32), 0, 1); sc.aim.px = st.x - Math.min(st.x - L.lx0 + 20, 8 + sc.aim.p * 60); sc.aim.py = st.y + E.clamp(dy, -lh / 2, lh / 2) * 0.4; sc.aim.th = E.clamp(dy / (lh * 1.2), -1, 1) * 0.075; sc.aim.ok = sc.aim.p > 0.05;
      const v0 = CU.VMIN + sc.aim.p * (CU.VMAX - CU.VMIN);
      if (sc.help !== 'low') { const s = CU.throwStone(sc.curTeam, v0, sc.aim.th, sc.spin), path = [[0, 0]]; let t = 0; while (CU.step([s], 0.05, false) && t < 40) { t += 0.05; if (Math.round(t * 20) % 10 === 0) path.push([s.x, s.y]); } path.push([s.x, s.y]); sc.path = path; sc.pred = sc.help === 'high' && !s.out ? { x: s.x, y: s.y } : null; } else { sc.path = null; sc.pred = null; }
    };
    sc.up = (p, cancel) => {
      if (sc.moving) { sc.sweep = false; return; }
      if (!sc.aim) return; const a = sc.aim; sc.aim = null; sc.pred = null; sc.path = null;
      if (cancel || !a.ok) { sc.msg = '누른 채 왼쪽으로 더 끌었다가 놓아요'; return; }
      const v0 = CU.VMIN + a.p * (CU.VMAX - CU.VMIN); launch(CU.throwStone(sc.curTeam, v0, a.th, sc.spin), true);
    };
    function launch(stone, human) {
      sc.stones.push(stone); sc.moving = true; sc.canSweep = human; sc.msg = '';
      const cb = sc.done; sc.done = null; ctl.innerHTML = '';
      if (human) { const pad = document.createElement('div'); pad.className = 'runpad'; pad.style.marginLeft = 'auto'; ctl.appendChild(pad); mkBtn(pad, 'sweepbtn', '쓸기 (누르고 있기)', () => { sc.sweep = true; }, () => { sc.sweep = false; }); }
      sc.waiting = cb;
    }
    function spinPad() {
      ctl.innerHTML = ''; const pad = document.createElement('div'); pad.className = 'runpad'; ctl.appendChild(pad);
      const L = mkBtn(pad, sc.spin > 0 ? '' : 'white', '↺ 왼쪽 회전', () => { sc.spin = 1; spinPad(); });
      const R = mkBtn(pad, sc.spin < 0 ? '' : 'white', '오른쪽 회전 ↻', () => { sc.spin = -1; spinPad(); });
      L.style.minWidth = R.style.minWidth = '130px';
    }
    // 사람 한 번
    sc.throwHuman = team => new Promise(res => { sc.curTeam = team; sc.done = () => res(); spinPad(); });
    // 컴퓨터 한 번 (계산된 스톤)
    sc.throwAI = stone => new Promise(res => { sc.curTeam = stone.team; sc.msg = ''; setTimeout(() => { sc.done = () => res(); launch(stone, false); }, reduceMotion() ? 50 : 450); });
    sc.clear = () => { sc.stones = []; sc.msg = ''; };
    sc.say = m => { sc.msg = m; };
    S.scene = sc; return sc;
  }

  /* =====================================================================
   * 스키점프 — 옆에서 본 점프대. 출발 → 끝 초록 칸에서 톡 → 공중에서 위아래로 끌어 균형 → 땅 앞에서 톡
   * ===================================================================== */
  function SkiJump(opts) {
    const S = opts.stage, SJ = E.SkiJump, ctl = opts.controls, r = opts.rng;
    const sc = { kind: 'skijump', phase: 'idle', msg: '', t: 0, help: 'high', wind: 0 };
    sc.setHelpLevel = h => { sc.help = h; };
    const T_IN = 2.6, IN_LEN = 60, IDEAL = -1;
    const drop = d => 0.52 * d - 0.0017 * d * d;          // 착지 언덕 (m 아래로)
    function world(sc) {
      if (sc.phase === 'ready' || sc.phase === 'inrun') { const u = sc.phase === 'ready' ? 0 : Math.min(1, sc.t / T_IN), x = -IN_LEN + IN_LEN * (u * u * 0.55 + u * 0.45); return { x, y: x < -8 ? 0.58 * x + 3.6 : x * 0.13 }; }
      const k = Math.min(1, sc.ft / SJ.FLIGHT), d = sc.D * k, h = (sc.phase === 'flight' ? 1 : 1) * Math.sin(Math.PI * k) * (5 + sc.D * 0.04) * (1 - k * 0.2);
      return { x: d, y: drop(d) - h };
    }
    sc.update = dt => {
      sc.t += dt;
      if (sc.phase === 'inrun' && sc.t >= T_IN) { if (sc.human) takeoff(4.5); else sc.phase = 'flight'; }
      if (sc.phase === 'flight') {
        sc.ft += dt;
        if (sc.human) {
          sc.gust += (r.gauss() * 1.4 * (sc.help === 'low' ? 1.3 : sc.help === 'mid' ? 1 : 0.75) + sc.wind * 0.2 - sc.gust * 0.8) * dt;
          sc.a = E.clamp(sc.a + sc.gust * dt * 2.2, -1.2, 1.2);
          const ok = Math.abs(sc.a) < 0.3 ? 1 : Math.abs(sc.a) < 0.6 ? 0.5 : 0; sc.sAcc += ok * dt;
          sc.D = SJ.dist(sc.q, Math.min(1, sc.sAcc / Math.max(0.3, sc.ft) * 0.6 + sc.sAcc / SJ.FLIGHT * 0.4), sc.wind);
        }
        if (sc.ft >= SJ.FLIGHT) land();
      }
    };
    function takeoff(err) {
      sc.q = SJ.takeoffQ(err); sc.phase = 'flight'; sc.ft = 0; sc.a = 0; sc.gust = 0; sc.sAcc = 0; sc.D = SJ.dist(sc.q, 0.5, sc.wind);
      sc.msg = sc.q > 0.85 ? '완벽한 도약!' : sc.q > 0.55 ? '좋은 도약' : err > 0 && err >= 4.5 ? '늦었어요!' : '도약이 조금 빗나갔어요';
      setTimeout(() => { if (sc.phase === 'flight') sc.msg = ''; }, 900);
    }
    function land() {
      if (sc.phase !== 'flight') return; sc.phase = 'landed';
      const land = sc.human ? (sc.land || 'fall') : sc.res.land;
      const res = sc.human ? Object.assign(SJ.jumpScore(sc.q, Math.min(1, sc.sAcc / SJ.FLIGHT), sc.wind, land, r), { q: sc.q }) : sc.res;
      sc.res = res; sc.D = res.d; ctl.innerHTML = '';
      sc.msg = (sc.who ? sc.who + ' ' : '') + res.d.toFixed(1) + 'm · ' + (land === 'tele' ? '텔레마크 착지!' : land === 'two' ? '두 발 착지' : '넘어졌어요');
      const cb = sc.cb; sc.cb = null; setTimeout(() => cb && cb(res), reduceMotion() ? 300 : 2600);
    }
    sc.draw = (ctx, W, H) => {
      const me = sc.phase === 'idle' ? { x: -IN_LEN, y: 0 } : world(sc), sx = W / 70, cx = me.x - 22, cy = me.y - (H / sx) * 0.42;
      const X = x => (x - cx) * sx, Y = y => (y - cy) * sx;
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#DFEEF3'); g.addColorStop(1, '#F7F1E6'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // 먼 산
      ctx.fillStyle = '#C9DCE4'; ctx.beginPath(); ctx.moveTo(0, H * 0.55); for (let i = 0; i <= 8; i++) ctx.lineTo(W * i / 8, H * (0.42 + ((i * 37) % 11) / 60) - ((cx * 0.3) % 20)); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
      // 도약대(나무 기둥) + 언덕
      ctx.fillStyle = C.snow; ctx.strokeStyle = C.woodD; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(0), Y(0));
      for (let d = 0; d <= 160; d += 4) ctx.lineTo(X(d), Y(drop(d))); ctx.lineTo(X(160), H + 10); ctx.lineTo(X(0), H + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = C.line; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(X(-IN_LEN), Y(0.58 * -IN_LEN + 3.6)); ctx.lineTo(X(-8), Y(0.58 * -8 + 3.6)); ctx.lineTo(X(0), Y(0)); ctx.stroke();
      ctx.fillStyle = C.wood; for (let x = -IN_LEN; x < 0; x += 10) ctx.fillRect(X(x) - 3, Y(x < -8 ? 0.58 * x + 3.6 : x * 0.13), 6, H);
      // 초록 칸
      if (sc.phase === 'inrun' && sc.human && sc.help !== 'low') { ctx.fillStyle = 'rgba(47,125,91,.55)'; ctx.fillRect(X(IDEAL - SJ.ZONE), Y(IDEAL * 0.13) - 10, (SJ.ZONE * 2) * sx, 12); }
      // 거리 표시
      for (let d = 60; d <= 130; d += 10) { const k = d === SJ.K; ctx.fillStyle = k ? C.red : C.ring1; ctx.fillRect(X(d) - 2, Y(drop(d)) - (k ? 26 : 14), 4, k ? 26 : 14); label(ctx, (k ? 'K ' : '') + d + 'm', X(d), Y(drop(d)) + 16, 13, k ? C.red : C.ink2); }
      if (sc.D && sc.phase === 'landed') { ctx.fillStyle = C.honey; disc(ctx, X(sc.D), Y(drop(sc.D)), 7, C.honey, C.ink, 2); }
      // 선수
      const ang = sc.phase === 'flight' ? -0.35 + (sc.a || 0) * 0.6 : sc.phase === 'landed' ? (sc.res && sc.res.land === 'fall' ? 1.2 : 0.4) : 0.52;
      ctx.save(); ctx.translate(X(me.x), Y(me.y)); ctx.rotate(ang);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-26, 4); ctx.lineTo(26, 4); ctx.stroke();
      ctx.fillStyle = opts.color || C.ring1; rr(ctx, -6, -30, 12, 32, 6); ctx.fill(); ctx.restore();
      if (opts.svg) drawImg(ctx, opts.svg, X(me.x) - 2, Y(me.y) - 46, 36);
      // 균형 막대
      if (sc.phase === 'flight' && sc.human) {
        const bx = W - 56, by = H * 0.18, bh = H * 0.5; ctx.fillStyle = C.cream; rr(ctx, bx, by, 28, bh, 14); ctx.fill(); ctx.strokeStyle = C.woodD; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = 'rgba(47,125,91,.6)'; ctx.fillRect(bx + 3, by + bh / 2 - bh * 0.125, 22, bh * 0.25);
        const my = by + bh / 2 + (sc.a / 1.2) * bh / 2; disc(ctx, bx + 14, my, 11, Math.abs(sc.a) < 0.3 ? C.green : C.honey, C.ink, 2);
        label(ctx, '균형', bx + 14, by - 14, 14, C.ink);
        label(ctx, '위아래로 끌어서 초록 칸에!', W / 2, H - 30, 16, C.ink);
        if (sc.ft > SJ.FLIGHT - 1) bubble(ctx, sc.land ? '착지 준비 완료' : '지금 톡! 착지', W / 2, H * 0.28, 20);
      }
      if (sc.phase === 'ready' && sc.human) bubble(ctx, '화면을 톡 눌러 출발!', W / 2, H * 0.3, 20);
      if (sc.phase === 'inrun' && sc.human) bubble(ctx, '끝 초록 칸에 오면 톡!', W / 2, H * 0.22, 18);
      if (sc.wind) label(ctx, (sc.wind > 0 ? '앞바람 ' : '뒷바람 ') + Math.abs(sc.wind).toFixed(1) + (sc.wind > 0 ? ' (조금 더 멀리)' : ' (조금 덜 멀리)'), 16, 26, 15, C.ink, 'left');
      if (sc.phase === 'landed' && sc.res && sc.res.J) {
        const J = sc.res.J, sorted = J.slice().sort((a, b) => a - b); let lo = false, hi = false;
        const bw = 54, x0 = W / 2 - (bw + 8) * 2.5; label(ctx, '심판 5명 (가장 높은·낮은 점수는 빼요)', W / 2, H * 0.62, 15, C.ink);
        J.forEach((v, i) => { let drop = false; if (!lo && v === sorted[0]) { lo = drop = true; } else if (!hi && v === sorted[4]) { hi = drop = true; } ctx.globalAlpha = drop ? 0.4 : 1; ctx.fillStyle = C.cream; rr(ctx, x0 + i * (bw + 8), H * 0.66, bw, 40, 10); ctx.fill(); ctx.strokeStyle = C.woodD; ctx.lineWidth = 2; ctx.stroke(); label(ctx, v.toFixed(1), x0 + i * (bw + 8) + bw / 2, H * 0.66 + 21, 18, C.ink); ctx.globalAlpha = 1; });
        label(ctx, '거리 ' + sc.res.dp + '점 + 자세 ' + sc.res.sp + '점 = ' + sc.res.total + '점', W / 2, H * 0.66 + 64, 18, C.green);
      }
      if (sc.msg) bubble(ctx, sc.msg, W / 2, H * 0.12, 21);
    };
    let lastY = null;
    sc.down = p => {
      if (!sc.human) return;
      if (sc.phase === 'ready') { sc.phase = 'inrun'; sc.t = 0; sc.msg = ''; return; }
      if (sc.phase === 'inrun') { const x = world(sc).x; takeoff(x - IDEAL); return; }
      if (sc.phase === 'flight') { lastY = p.y; const left = SJ.FLIGHT - sc.ft, k = SJ.landKind(left); if (sc.ft > SJ.FLIGHT - 1 && !sc.land) { if (k) sc.land = k; } }
    };
    sc.move = p => { if (sc.phase !== 'flight' || lastY == null) return; sc.a = E.clamp(sc.a + (p.y - lastY) / S.H * 2.6, -1.2, 1.2); lastY = p.y; };
    sc.up = () => { lastY = null; };
    // 사람 한 번
    sc.jump = (p, wind) => new Promise(res => { Object.assign(sc, { human: true, phase: 'ready', t: 0, wind, land: null, res: null, D: 0, who: '', cb: res, msg: '' }); opts.svg = p.svg; ctl.innerHTML = ''; });
    // 계산된 점프 보여 주기
    sc.show = (res, p, wind) => new Promise(done => { Object.assign(sc, { human: false, phase: 'inrun', t: 0, wind, res, D: res.d, q: res.q, who: p.name, msg: p.name + ' 출발', cb: done, a: 0 }); opts.svg = p.svg; sc.ft = 0; });
    sc.say = m => { sc.msg = m; };
    S.scene = sc; return sc;
  }

  /* =====================================================================
   * 스피드스케이팅 500m — 위에서 본 링크. 두 레인 동시에. 가운데 박자 원에 맞춰 발 누르기
   * runners: [{ name, svg, human: 0|1|null, lv, color }]
   * ===================================================================== */
  function Skate(opts) {
    const S = opts.stage, SK = E.Skate, ctl = opts.controls, r = opts.rng, runners = opts.runners;
    const sc = { kind: 'skate', phase: 'ready', t: 0, go: 0, msg: '', runners };
    const humans = runners.filter(u => u.human !== null && u.human !== undefined);
    runners.forEach((u, i) => { u.st = SK.newState(); u.lane = i % 2; u.fin = false; u.fb = ''; u.fbT = 0; if (u.lv) { u.nb = SK.BEAT * 0.5; u.foot = 'L'; u.seg = -2; } });
    // 조작판
    ctl.innerHTML = '';
    humans.forEach(u => {
      const pad = document.createElement('div'); pad.className = 'runpad' + (humans.length === 1 ? ' solo' : ''); ctl.appendChild(pad);
      if (humans.length > 1) { const n = document.createElement('span'); n.className = 'padname'; n.textContent = u.name; pad.appendChild(n); }
      const tap = f => { if (sc.phase !== 'go' || u.fin) return; const q = SK.push(u.st, f, sc.go); u.fb = q === 'perfect' ? '딱 맞아!' : q === 'good' ? '좋아' : q === 'double' ? '박자 한 번에 한 발' : u.st.last === f && q === 'miss' ? '빗나감' : '빗나감'; if (q === 'miss' && f === u.st.last) u.fb = '같은 발!'; u.fbT = 0.6; };
      u.btnL = mkBtn(pad, 'foot', '왼발', () => tap('L'));
      u.btnX = mkBtn(pad, 'lean', '숙이기 (꾹)', () => { if (u.st.x >= SK.SPURT_FROM) { if (SK.spurt(u.st)) { u.fb = '스퍼트!'; u.fbT = 0.8; u.btnX.disabled = true; } } else u.st.lean = true; }, () => { u.st.lean = false; });
      u.btnR = mkBtn(pad, 'foot', '오른발', () => tap('R'));
    });
    sc.update = dt => {
      sc.t += dt;
      if (sc.phase === 'ready') { if (sc.t > 0.9) sc.msg = '차렷…'; if (sc.t > 1.9) { sc.phase = 'go'; sc.go = 0; sc.msg = '출발!'; } return; }
      if (sc.phase !== 'go') return;
      sc.go += dt; if (sc.go > 0.8 && sc.msg === '출발!') sc.msg = '';
      for (const u of runners) {
        if (u.fin) continue;
        if (u.lv) {
          const A = SK.AI[u.lv], ci = SK.CORNERS.findIndex(c => u.st.x >= c[0] && u.st.x < c[1]);
          if (ci !== u.seg) { u.seg = ci; u.st.lean = ci >= 0 && r() < A.lean; }
          if (sc.go >= u.nb) { if (r() > A.miss) { SK.push(u.st, u.foot, sc.go); u.foot = u.foot === 'L' ? 'R' : 'L'; } u.nb = (Math.round(sc.go / SK.BEAT) + 1) * SK.BEAT + r.gauss() * A.e; }
          if (u.st.x >= SK.SPURT_FROM && !u.st.spurtUsed) SK.spurt(u.st);
        }
        SK.step(u.st, dt); if (u.fbT > 0) u.fbT -= dt;
        if (u.btnX) { const fin = u.st.x >= SK.SPURT_FROM - 20; u.btnX.innerHTML = fin ? '스퍼트!' : '숙이기 (꾹)'; u.btnX.classList.toggle('spurt', fin); if (!fin && SK.inCorner(u.st.x + 15)) u.btnX.classList.add('hint'); else u.btnX.classList.remove('hint'); }
        if (u.st.x >= SK.DIST) { u.fin = true; u.time = Math.round((sc.go - (u.st.x - SK.DIST) / Math.max(1, u.st.v)) * 100) / 100; }
      }
      const hm = humans.every(u => u.fin), all = runners.every(u => u.fin);
      if (all || (hm && sc.go > 150)) {
        sc.phase = 'end'; runners.forEach(u => { if (!u.fin) { u.fin = true; u.time = SK.aiRace(u.lv || 1, r); } });
        const cb = sc.done; sc.done = null; ctl.innerHTML = ''; setTimeout(() => cb && cb(runners.map(u => ({ name: u.name, human: u.human, lv: u.lv, time: u.time }))), 900);
      }
    };
    // 링크 위 자리: 직선 100 · 코너 110 · 직선 80 · 코너 110 · 직선 100
    function pos(x, lane, G) {
      const segs = [[0, 100, 's', 1], [100, 210, 'c', 1], [210, 290, 's', -1], [290, 400, 'c', -1], [400, 500, 's', 1]];
      const R = G.r + (lane ? G.lw : 0), seg = segs.find(s => x >= s[0] && x < s[1]) || segs[4], k = E.clamp((x - seg[0]) / (seg[1] - seg[0]), 0, 1.05);
      if (seg[2] === 's') { if (seg[3] > 0) return { x: G.cx - G.L / 2 + G.L * k, y: G.cy + R, a: 0 }; return { x: G.cx + G.L / 2 - G.L * k, y: G.cy - R, a: Math.PI }; }
      const th = seg[3] > 0 ? Math.PI / 2 - Math.PI * k : -Math.PI / 2 - Math.PI * k, ox = seg[3] > 0 ? G.cx + G.L / 2 : G.cx - G.L / 2;
      return { x: ox + Math.cos(th) * R, y: G.cy + Math.sin(th) * R, a: th - Math.PI / 2 };
    }
    sc.draw = (ctx, W, H) => {
      ctx.fillStyle = C.ice; ctx.fillRect(0, 0, W, H);
      const bottom = humans.length ? 120 : 20, avH = H - bottom - 20, r0 = Math.min(avH * 0.36, W * 0.14), G = { cx: W / 2, cy: 10 + avH / 2, r: r0, lw: Math.max(14, r0 * 0.22), L: Math.min(W * 0.5, W - 4 * r0 - 60) };
      // 트랙
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = G.lw * 2.4; ctx.beginPath(); ctx.moveTo(G.cx - G.L / 2, G.cy + G.r + G.lw / 2); ctx.lineTo(G.cx + G.L / 2, G.cy + G.r + G.lw / 2);
      ctx.arc(G.cx + G.L / 2, G.cy, G.r + G.lw / 2, Math.PI / 2, -Math.PI / 2, true); ctx.lineTo(G.cx - G.L / 2, G.cy - G.r - G.lw / 2); ctx.arc(G.cx - G.L / 2, G.cy, G.r + G.lw / 2, -Math.PI / 2, Math.PI / 2, true); ctx.stroke();
      ctx.strokeStyle = 'rgba(61,126,166,.35)'; ctx.lineWidth = 2; [0, 1, 2].forEach(i => { const R = G.r - G.lw * 0.5 + i * G.lw; ctx.beginPath(); ctx.moveTo(G.cx - G.L / 2, G.cy + R); ctx.lineTo(G.cx + G.L / 2, G.cy + R); ctx.arc(G.cx + G.L / 2, G.cy, R, Math.PI / 2, -Math.PI / 2, true); ctx.lineTo(G.cx - G.L / 2, G.cy - R); ctx.arc(G.cx - G.L / 2, G.cy, R, -Math.PI / 2, Math.PI / 2, true); ctx.stroke(); });
      const fin = pos(499.9, 0, G); ctx.strokeStyle = C.ring2; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(fin.x, fin.y - G.lw * 0.6); ctx.lineTo(fin.x, fin.y + G.lw * 1.6); ctx.stroke(); label(ctx, '결승', fin.x, fin.y + G.lw * 2.3, 14, C.ring2);
      // 박자 원
      const ph = sc.phase === 'go' ? (sc.go % SK.BEAT) / SK.BEAT : 0.5, near = Math.min(ph, 1 - ph);
      disc(ctx, G.cx, G.cy, G.r * 0.42, C.cream, C.woodD, 3); disc(ctx, G.cx, G.cy, G.r * 0.42 * (0.35 + 0.65 * (1 - ph)), near < 0.14 ? 'rgba(47,125,91,.85)' : 'rgba(61,126,166,.35)');
      label(ctx, near < 0.14 ? '지금!' : '박자', G.cx, G.cy, 18, near < 0.14 ? '#fff' : C.ink);
      // 선수
      runners.forEach((u, i) => { const p = pos(Math.min(u.st.x, 500), u.lane, G); disc(ctx, p.x, p.y, G.lw * 0.6, u.color || C.ring1, C.ink, 2.5); if (u.svg) drawImg(ctx, u.svg, p.x, p.y, G.lw * 0.95);
        if (u.fbT > 0 && u.fb) bubble(ctx, u.fb, p.x, p.y + (u.lane ? 1 : -1) * G.lw * 1.6, 15); });
      // 기록판
      runners.forEach((u, i) => { const tx = 14, ty = 14 + i * 28; ctx.fillStyle = C.cream; rr(ctx, tx, ty, 210, 24, 12); ctx.fill(); ctx.strokeStyle = C.woodD; ctx.lineWidth = 1.5; ctx.stroke();
        label(ctx, u.name + '  ' + Math.round(Math.min(u.st.x, 500)) + 'm  ' + (u.fin ? u.time.toFixed(2) + '초' : (u.st.v * 3.6).toFixed(0) + 'km/h'), tx + 10, ty + 12, 14, C.ink, 'left'); });
      if (humans.some(u => !u.fin && SK.inCorner(u.st.x + 12) && !u.st.lean)) label(ctx, '코너! 숙이기를 꾹 누르고 있어요', W / 2, G.cy + G.r + G.lw * 3.3, 16, C.red);
      if (sc.msg) bubble(ctx, sc.msg, W / 2, G.cy - G.r * 0.75, 22);
    };
    sc.run = () => new Promise(res => { sc.done = res; });
    S.scene = sc; return sc;
  }

  /* =====================================================================
   * 봅슬레이 — 위에서 본 얼음 길이 아래로 지나가요. 출발: 양쪽 번갈아 밀기 → 타기. 그다음 손가락 좌우로 높이 맞추기
   * ===================================================================== */
  function Bob(opts) {
    const S = opts.stage, B = E.Bob, ctl = opts.controls;
    const sc = { kind: 'bob', phase: 'ready', t: 0, sim: 0, msg: '', st: B.newState(), help: 'high', hitT: 0 };
    sc.setHelpLevel = h => { sc.help = h; };
    function pushPad() {
      ctl.innerHTML = ''; const pad = document.createElement('div'); pad.className = 'runpad solo'; ctl.appendChild(pad);
      mkBtn(pad, 'foot', '◀ 밀기', () => { if (sc.phase === 'go') B.push(sc.st, 'L'); });
      sc.boardBtn = mkBtn(pad, 'lean', '타기!', () => { if (sc.phase === 'go' && !sc.st.boarded) { B.board(sc.st); sc.msg = sc.st.x >= B.BOARD_BEST[0] ? '딱 좋게 탔어요!' : '조금 일찍 탔어요'; setTimeout(() => sc.msg = '', 900); ctl.innerHTML = ''; } });
      mkBtn(pad, 'foot', '밀기 ▶', () => { if (sc.phase === 'go') B.push(sc.st, 'R'); });
    }
    sc.update = dt => {
      sc.t += dt;
      if (sc.phase === 'ready') { if (sc.t > 1.6) { sc.phase = 'go'; sc.msg = '밀어요! 번갈아 빠르게'; } return; }
      if (sc.phase !== 'go') return;
      let t = dt * (sc.st.boarded ? B.SPEEDUP : 1);
      while (t > 0) { const h = Math.min(0.02, t); t -= h; sc.sim += h; const was = sc.st.boarded; if (B.step(sc.st, h)) { sc.hitT = 0.3; sc.hits++; } if (!was && sc.st.boarded) { ctl.innerHTML = ''; if (!sc.msg) sc.msg = '손가락을 좌우로 끌어 초록 선에 맞춰요'; setTimeout(() => sc.msg = '', 1800); } if (sc.st.x >= B.LEN) break; }
      if (sc.hitT > 0) sc.hitT -= dt;
      if (sc.st.x >= B.LEN) { sc.phase = 'end'; const time = Math.round((sc.sim - (sc.st.x - B.LEN) / Math.max(1, sc.st.v)) * 100) / 100; sc.msg = time.toFixed(2) + '초!'; const cb = sc.done; sc.done = null; setTimeout(() => cb && cb({ time }), 1200); }
    };
    sc.draw = (ctx, W, H) => {
      ctx.fillStyle = '#DDE9EE'; ctx.fillRect(0, 0, W, H);
      const tw = Math.min(W * 0.52, 460), tx = (W - tw) / 2, sy = H * 0.74, ppm = 7, st = sc.st;
      // 얼음 길 (한 줄씩 그려 코너 색과 초록 선을 보여 줌)
      for (let y = 0; y < H; y += 6) {
        const xm = st.x + (sy - y) / ppm; if (xm < 0) { ctx.fillStyle = '#EFE3CF'; ctx.fillRect(tx, y, tw, 6); continue; } const tg = B.target(xm), cn = tg !== 0.5;
        ctx.fillStyle = cn ? '#E6F0F4' : '#F4F9FB'; ctx.fillRect(tx, y, tw, 6);
        ctx.fillStyle = cn ? '#9FC3D6' : '#C9DCE4'; ctx.fillRect(tx - 14, y, 14, 6); ctx.fillRect(tx + tw, y, 14, 6);
        if (sc.help !== 'low' || cn) { ctx.fillStyle = 'rgba(47,125,91,.45)'; ctx.fillRect(tx + tw * (tg - 0.1), y, tw * 0.2, 6); }
        if (Math.abs(xm - B.LEN) < 1) { ctx.fillStyle = C.ring2; ctx.fillRect(tx, y, tw, 6); }
        if (Math.abs(xm - B.PUSH_ZONE) < 0.6) { ctx.fillStyle = C.honey; ctx.fillRect(tx, y, tw, 4); }
      }
      // 썰매
      const bx = tx + tw * st.h; ctx.save(); ctx.translate(bx, sy); if (sc.hitT > 0) ctx.rotate(Math.sin(sc.t * 60) * 0.06);
      ctx.fillStyle = opts.color || C.ring2; rr(ctx, -18, -34, 36, 68, 14); ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
      if (opts.svg) drawImg(ctx, opts.svg, bx, sy - 4, 32);
      // 다음 코너 알림
      const nc = B.CORNERS.find(c => c[0] > st.x && c[0] - st.x < 140);
      if (nc && st.boarded) { const side = nc[2] > 0.5 ? '오른쪽 위로' : '왼쪽 아래로'; bubble(ctx, '곧 코너: ' + (nc[2] > 0.5 ? '오른쪽' : '왼쪽') + ' 높이', W / 2, 26, 16); }
      // 속도·거리
      ctx.fillStyle = C.cream; rr(ctx, 12, 12, 190, 52, 14); ctx.fill(); ctx.strokeStyle = C.woodD; ctx.lineWidth = 2; ctx.stroke();
      label(ctx, (st.v * 3.6).toFixed(0) + ' km/h', 24, 30, 18, C.ink, 'left'); label(ctx, Math.round(st.x) + ' / ' + B.LEN + 'm · ' + sc.sim.toFixed(1) + '초', 24, 52, 14, C.ink2, 'left');
      if (sc.hitT > 0) bubble(ctx, '쿵! 벽에 닿았어요', bx, sy - 70, 16);
      if (!st.boarded && sc.phase === 'go' && st.x > B.BOARD_BEST[0] - 6) bubble(ctx, '지금 타기!', W / 2, H * 0.4, 20);
      if (sc.msg) bubble(ctx, sc.msg, W / 2, H * 0.18, 20);
    };
    let lx = null;
    sc.down = p => { if (sc.st.boarded) lx = p.x; };
    sc.move = p => { if (lx == null || !sc.st.boarded) return; const tw = Math.min(S.W * 0.52, 460); sc.st.h = E.clamp(sc.st.h + (p.x - lx) / tw * 1.15, 0, 1); lx = p.x; };
    sc.up = () => { lx = null; };
    sc.run = p => new Promise(res => { opts.svg = p.svg; sc.done = res; sc.hits = 0; pushPad(); });
    sc.say = m => { sc.msg = m; };
    S.scene = sc; return sc;
  }

  /* =====================================================================
   * 아이스하키 (에어하키 방식) — 왼쪽은 첫 선수, 오른쪽은 둘째 선수(또는 컴퓨터)
   * opts.sides: [{ name, svg, human:bool, lv, color }, ...]  practice: 1분 동안 골 넣기(오른쪽은 막기만)
   * ===================================================================== */
  function Hockey(opts) {
    const S = opts.stage, HK = E.Hockey, r = opts.rng, sides = opts.sides;
    const sc = { kind: 'hockey', g: HK.newGame(), msg: '', pause: 1.2, ptr: {}, think: [0, 0], ai: [{}, {}], over: false, timeLeft: opts.practice ? HK.PRACTICE : null };
    HK.serve(sc.g, opts.practice ? 0 : (r() < 0.5 ? 0 : 1)); sc.msg = opts.practice ? '1분 동안 골을 많이 넣어요!' : '7점 먼저 넣으면 이겨요';
    const geo = (W, H) => { const rw = Math.min(W - 24, (H - 24) * 2), rh = rw / 2; return { rw, rh, ox: (W - rw) / 2, oy: (H - rh) / 2, s: rw / HK.W }; };
    sc.update = dt => {
      if (sc.over) return;
      if (sc.pause > 0) { sc.pause -= dt; if (sc.pause <= 0) sc.msg = ''; return; }
      if (sc.timeLeft != null) { sc.timeLeft -= dt; if (sc.timeLeft <= 0) return finish(); }
      let t = Math.min(dt, 0.05);
      while (t > 0) {
        const h = Math.min(1 / 120, t); t -= h; const g = sc.g;
        for (let i = 0; i < 2; i++) if (!sides[i].human && g.t >= sc.think[i]) { HK.aiThink(g, i, sides[i].lv, r, sc.ai[i], opts.practice && i === 1); sc.think[i] = g.t + HK.AI[sides[i].lv].think; }
        for (let i = 0; i < 2; i++) HK.moveMallet(g.m[i], i, h, sides[i].human ? 6 : HK.AI[sides[i].lv].v);
        const ev = HK.step(g, h);
        if (opts.practice && ev !== -1) HK.serve(g, 0);
        if (ev >= 0) { sc.msg = '골! ' + sides[ev].name; sc.pause = 1.1; opts.onGoal && opts.onGoal(g.score.slice()); if (!opts.practice && g.score[ev] >= HK.WIN) return finish(); break; }
        if (ev === -2) { sc.msg = '7초 넘게 잡고 있어서 상대 공'; sc.pause = 1.0; break; }
      }
    };
    function finish() { sc.over = true; sc.msg = opts.practice ? '끝! ' + sc.g.score[0] + '골' : sides[sc.g.score[0] > sc.g.score[1] ? 0 : 1].name + ' 승리!'; const cb = sc.done; sc.done = null; setTimeout(() => cb && cb({ score: sc.g.score.slice() }), 1300); }
    sc.draw = (ctx, W, H) => {
      ctx.fillStyle = '#E7D3B0'; ctx.fillRect(0, 0, W, H);
      const G = geo(W, H), X = x => G.ox + x * G.s, Y = y => G.oy + y * G.s;
      ctx.fillStyle = C.ice; rr(ctx, G.ox, G.oy, G.rw, G.rh, G.rh * 0.18); ctx.fill(); ctx.strokeStyle = C.woodD; ctx.lineWidth = 6; ctx.stroke();
      ctx.strokeStyle = C.ring2; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(X(1), G.oy); ctx.lineTo(X(1), G.oy + G.rh); ctx.stroke();
      ctx.strokeStyle = C.ring1; ctx.lineWidth = 3; disc(ctx, X(1), Y(0.5), 0.15 * G.s, null, C.ring1, 3); [0.32, 1.68].forEach(x => disc(ctx, X(x), Y(0.5), 0.12 * G.s, null, 'rgba(61,126,166,.5)', 2));
      [[0, -1], [HK.W, 1]].forEach(([x, d]) => { ctx.fillStyle = C.ink; ctx.fillRect(X(x) - (d < 0 ? 8 : 0), Y(0.5 - HK.GOAL / 2), 8, HK.GOAL * G.s); });
      const g = sc.g;
      g.m.forEach((m, i) => { disc(ctx, X(m.x), Y(m.y), HK.MR * G.s, sides[i].color || (i ? C.ring2 : C.ring1), C.ink, 3); disc(ctx, X(m.x), Y(m.y), HK.MR * G.s * 0.45, 'rgba(255,255,255,.6)'); });
      disc(ctx, X(g.p.x), Y(g.p.y), HK.PR * G.s, '#2b2b2b', '#000', 2);
      // 점수판
      sides.forEach((p, i) => { const x = i ? G.ox + G.rw - 70 : G.ox + 70; if (p.svg) drawImg(ctx, p.svg, x + (i ? 34 : -34), G.oy - 4 > 30 ? G.oy - 18 : 22, 30); });
      label(ctx, g.score[0] + ' : ' + g.score[1], W / 2, Math.max(20, G.oy - 16), 24, C.ink);
      if (sc.timeLeft != null) label(ctx, '남은 시간 ' + Math.max(0, Math.ceil(sc.timeLeft)) + '초', W / 2, H - 14, 15, C.ink);
      if (g.sideT > HK.HOLD - 2.5 && sc.pause <= 0) label(ctx, '빨리 쳐요! ' + Math.max(0, HK.HOLD - g.sideT).toFixed(1) + '초', g.side ? G.ox + G.rw * 0.75 : G.ox + G.rw * 0.25, G.oy + 22, 15, C.red);
      if (sc.msg) bubble(ctx, sc.msg, W / 2, G.oy + G.rh * 0.3, 22);
    };
    const toWorld = p => { const G = geo(S.W, S.H); return { x: (p.x - G.ox) / G.s, y: (p.y - G.oy) / G.s }; };
    sc.down = p => { const w = toWorld(p), side = w.x < HK.W / 2 ? 0 : 1; if (!sides[side].human) return; sc.ptr[p.id] = side; const m = sc.g.m[side]; m.tx = w.x; m.ty = w.y; };
    sc.move = p => { const side = sc.ptr[p.id]; if (side == null) return; const w = toWorld(p), m = sc.g.m[side]; m.tx = w.x; m.ty = w.y; };
    sc.up = p => { delete sc.ptr[p && p.id]; };
    sc.play = () => new Promise(res => { sc.done = res; });
    S.scene = sc; return sc;
  }

  window.OlyPlay = { Stage, Curling, SkiJump, Skate, Bob, Hockey, C };
})();
