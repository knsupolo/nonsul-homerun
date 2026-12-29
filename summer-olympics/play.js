/* =====================================================================
 * 별정원 하계 올림픽 — 경기 화면 (play.js) v1.0
 * ---------------------------------------------------------------------
 * 종목마다 '한 번 하기'(화살 한 발, 총 한 발, 한 번 들기, 한 번 뛰기, 한 번 달리기)를
 * 캔버스에 그리고, 끝나면 결과를 돌려줘요(Promise). 경기 방식(세트·순서)은 index.html이 정해요.
 * 규칙·점수 계산은 events.js(OlyEvents)를 그대로 써요.
 * ===================================================================== */
(function () {
  'use strict';
  const E = window.OlyEvents;
  const C = { paper: '#F3E7D3', cream: '#FFF8EC', wood: '#E8BE84', woodD: '#B98B57', line: '#7A5426', green: '#2F7D5B', greenL: '#9CC77A', honey: '#E9A23B', ink: '#3B2A1A', ink2: '#7A6450', red: '#C23B2E', blue: '#3E7CA8', sky: '#CFE7F0', sand: '#E9CE95' };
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
  const tri = t => { const f = t % 2; return f < 1 ? f : 2 - f; };   // 0→1→0 왕복

  /* =====================================================================
   * 양궁: 화살 한 발
   * opts: { stage, wind, help:'low'|'mid'|'high', marks:[{x,y,color}], rng }
   * ===================================================================== */
  function Archery(opts) {
    const S = opts.stage, r = opts.rng || E.rng(Date.now());
    const sc = { kind: 'archery', marks: opts.marks || [], msg: '', pull: 0, full: false, aim: null, t: 0, holdT: 0, fly: null, done: null, wait: null };
    let helpK = 1; sc.setHelpLevel = h => { opts.help = h; helpK = h === 'low' ? 0.5 : h === 'mid' ? 0.75 : 1; }; sc.setHelpLevel(opts.help);
    const geo = (W, H) => ({ cx: W * 0.5, cy: H * 0.46, R: Math.min(W * 0.36, H * 0.36) });
    function sway() { const amp = (0.05 + Math.min(0.28, Math.max(0, sc.holdT - 3) * 0.05)) * helpK, t = sc.t; return { x: amp * (Math.sin(1.3 * t) * 0.7 + Math.sin(2.9 * t + 1) * 0.3), y: amp * (Math.sin(1.7 * t + 2) * 0.7 + Math.sin(3.3 * t) * 0.3) }; }
    sc.update = dt => { sc.t += dt; if (sc.full) sc.holdT += dt; if (sc.fly) { sc.fly.k += dt / (reduceMotion() ? 0.01 : 0.35); if (sc.fly.k >= 1) { const f = sc.fly; sc.fly = null; sc.marks.push({ x: f.x, y: f.y, color: f.color }); setTimeout(() => f.cb(), 450); } } };
    sc.draw = (ctx, W, H) => {
      fieldBg(ctx, W, H, 0.55);
      const g = geo(W, H);
      // 과녁 받침
      ctx.fillStyle = C.woodD; ctx.fillRect(g.cx - g.R * 0.08, g.cy, g.R * 0.16, H - g.cy);
      const cols = ['#ffffff', '#ffffff', '#2b2b2b', '#2b2b2b', '#3a8bd8', '#3a8bd8', '#e64545', '#e64545', '#f6c935', '#f6c935'];
      for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.arc(g.cx, g.cy, g.R * (1 - i * 0.1), 0, 7); ctx.fillStyle = cols[i]; ctx.fill(); ctx.strokeStyle = i < 2 ? '#9aa0a6' : 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.stroke(); }
      ctx.strokeStyle = '#3B2A1A'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(g.cx - 4, g.cy); ctx.lineTo(g.cx + 4, g.cy); ctx.moveTo(g.cx, g.cy - 4); ctx.lineTo(g.cx, g.cy + 4); ctx.stroke();
      for (const m of sc.marks) { const x = g.cx + m.x * g.R, y = g.cy + m.y * g.R; ctx.fillStyle = m.color || C.ink; ctx.beginPath(); ctx.arc(x, y, Math.max(5, g.R * 0.03), 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
      // 바람 칩 (시안 B: 크림 칩 + 바람 그림)
      { const w = opts.wind || 0, txt = w === 0 ? '바람 없음' : '바람 ' + (w < 0 ? '왼쪽 ' : '오른쪽 ') + Math.abs(w);
        ctx.font = '700 15px Jua, "Noto Sans KR", sans-serif'; const tw = ctx.measureText(txt).width, cw = tw + 52, ch = 34, cx0 = W - cw - 12, cy0 = 10;
        ctx.fillStyle = C.cream; rr(ctx, cx0, cy0, cw, ch, 17); ctx.fill(); ctx.strokeStyle = C.woodD; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; const ix = cx0 + 12, iy = cy0 + 9;
        ctx.beginPath(); ctx.moveTo(ix, iy + 5); ctx.lineTo(ix + 11, iy + 5); ctx.arc(ix + 11, iy + 2, 3, Math.PI / 2, -Math.PI, true); ctx.moveTo(ix, iy + 11); ctx.lineTo(ix + 14, iy + 11); ctx.arc(ix + 14, iy + 14, 3, -Math.PI / 2, Math.PI, false); ctx.stroke();
        if (w !== 0) { const ax = ix + 6, ay = iy + 20; ctx.fillStyle = C.red; ctx.beginPath(); ctx.moveTo(ax + Math.sign(w) * 6, ay); ctx.lineTo(ax - Math.sign(w) * 4, ay - 4); ctx.lineTo(ax - Math.sign(w) * 4, ay + 4); ctx.fill(); }
        label(ctx, txt, cx0 + 32 + tw / 2, cy0 + ch / 2 + 1, 15, C.ink); }
      if (sc.fly) { const f = sc.fly, k = f.k, x = g.cx + f.x * g.R, y = g.cy + f.y * g.R, sx = W * 0.5, sy = H + 20; ctx.strokeStyle = C.ink; ctx.lineWidth = 4; ctx.beginPath(); const px = sx + (x - sx) * k, py = sy + (y - sy) * k; ctx.moveTo(px, py); ctx.lineTo(px + (sx - x) * 0.08, py + (sy - y) * 0.08); ctx.stroke(); }
      // 당기기 막대 + 조준경
      if (sc.aim && !sc.fly && !sc.wait) {
        const bx = 24, by = H * 0.2, bh = H * 0.55; ctx.fillStyle = 'rgba(255,248,236,.9)'; rr(ctx, bx, by, 22, bh, 11); ctx.fill(); ctx.fillStyle = sc.full ? C.green : C.honey; rr(ctx, bx, by + bh * (1 - sc.pull), 22, bh * sc.pull, 11); ctx.fill();
        label(ctx, sc.full ? '조준!' : '당겨요', bx + 11, by - 16, 15, C.ink);
        if (sc.full) {
          const s = sway(), ax = sc.aim.x + s.x, ay = sc.aim.y + s.y, x = g.cx + ax * g.R, y = g.cy + ay * g.R, rad = g.R * 0.16;
          ctx.strokeStyle = C.line; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.moveTo(x - rad * 1.4, y); ctx.lineTo(x - rad * 0.4, y); ctx.moveTo(x + rad * 0.4, y); ctx.lineTo(x + rad * 1.4, y); ctx.moveTo(x, y - rad * 1.4); ctx.lineTo(x, y - rad * 0.4); ctx.moveTo(x, y + rad * 0.4); ctx.lineTo(x, y + rad * 1.4); ctx.stroke();
          if (opts.help === 'low') { const lx = x + w * E.Archery.WIND_DRIFT * g.R; ctx.setLineDash([5, 5]); ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lx, y); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(lx, y, 5, 0, 7); ctx.fill(); }
          if (sc.holdT > 3) label(ctx, '팔이 떨려요! 얼른 쏴요', W / 2, H - 30, 17, C.red);
        }
      } else if (!sc.fly && !sc.wait && sc.done) bubble(ctx, '화면을 누르고 아래로 쭉 당긴 다음, 가운데에 오면 손을 떼요', W / 2, H - 34, 17);
      if (sc.msg) bubble(ctx, sc.msg, W / 2, H * 0.14, 22);
    };
    sc.down = p => { if (sc.fly || sc.wait || !sc.done) return; sc.start = p; sc.aim = { x: (r() - 0.5) * 0.5, y: (r() - 0.5) * 0.5 }; sc.pull = 0; sc.full = false; sc.holdT = 0; sc.msg = ''; };
    sc.move = p => {
      if (!sc.start || sc.fly) return; const g = geo(S.W, S.H);
      if (!sc.full) { sc.pull = E.clamp((p.y - sc.start.y) / (S.H * 0.18), 0, 1); if (sc.pull >= 1) { sc.full = true; sc.fullAt = p; sc.aim0 = { x: sc.aim.x, y: sc.aim.y }; } }
      else { sc.aim.x = E.clamp(sc.aim0.x + (p.x - sc.fullAt.x) / g.R * 0.9, -1.3, 1.3); sc.aim.y = E.clamp(sc.aim0.y + (p.y - sc.fullAt.y) / g.R * 0.9, -1.3, 1.3); }
    };
    sc.up = (p, cancel) => {
      if (!sc.start) return; sc.start = null;
      if (!sc.full || cancel) { sc.aim = null; sc.msg = cancel ? '' : '조금 더 당겨야 쏠 수 있어요'; return; }
      const s = sway(), shot = E.Archery.humanShot(sc.aim.x + s.x, sc.aim.y + s.y, opts.wind || 0, r); sc.aim = null; sc.full = false;
      const cb = sc.done; sc.done = null;
      sc.fly = { x: shot.x, y: shot.y, k: 0, color: opts.color || C.blue, cb: () => { sc.msg = shot.score === 0 ? '과녁 밖! 0점' : shot.score + '점!'; cb(shot); } };
    };
    // 사람 한 발
    sc.shoot = () => new Promise(res => { sc.done = res; });
    // 컴퓨터(또는 계산된) 한 발 보여 주기
    sc.show = (shot, color, who) => new Promise(res => { sc.msg = ''; sc.wait = true; setTimeout(() => { sc.fly = { x: shot.x, y: shot.y, k: 0, color: color || C.red, cb: () => { sc.msg = (who ? who + ' ' : '') + (shot.score === 0 ? '0점' : shot.score + '점'); sc.wait = false; res(shot); } }; }, reduceMotion() ? 50 : 500); });
    sc.setWind = w => { opts.wind = w; }; sc.getWind = () => opts.wind || 0;
    sc.clear = () => { sc.marks.length = 0; sc.msg = ''; };
    sc.say = m => { sc.msg = m; };
    S.scene = sc; return sc;
  }

  /* =====================================================================
   * 사격: 한 발. 끌어서 조준(조준점은 손가락 위쪽), 떼면 발사. '숨 참기'는 한 발에 한 번 3초.
   * ===================================================================== */
  function Shooting(opts) {
    const S = opts.stage, r = opts.rng || E.rng(Date.now());
    const sc = { kind: 'shooting', marks: opts.marks || [], msg: '', aim: null, t: 0, hold: 0, breathT: 0, breathUsed: false, done: null, wait: false, flash: 0 };
    let helpK = 1; sc.setHelpLevel = h => { opts.help = h; helpK = h === 'low' ? 0.6 : h === 'mid' ? 0.8 : 1; }; sc.setHelpLevel(opts.help);
    const geo = (W, H) => ({ cx: W * 0.5, cy: H * 0.47, R: Math.min(W * 0.34, H * 0.4) });
    const drift = { x: 0, y: 0, vx: 0, vy: 0 };
    function sway() {
      const beat = Math.pow(Math.max(0, Math.sin(sc.t * 7.5)), 8) * 0.06; const breath = sc.breathT > 0 ? 0.35 : 1;
      const k = (0.045 + Math.min(0.12, Math.max(0, sc.hold - 5) * 0.02)) * helpK * breath;
      return { x: (Math.sin(sc.t * 1.1) * 0.6 + drift.x) * k * 1.6, y: (Math.sin(sc.t * 1.5 + 1) * 0.6 + drift.y) * k * 1.6 - beat * helpK * breath };
    }
    sc.update = dt => { sc.t += dt; if (sc.aim) sc.hold += dt; if (sc.breathT > 0) sc.breathT -= dt; drift.vx += (r() - 0.5) * dt * 4 - drift.x * dt * 2; drift.vy += (r() - 0.5) * dt * 4 - drift.y * dt * 2; drift.x += drift.vx * dt; drift.y += drift.vy * dt; drift.vx *= 0.98; drift.vy *= 0.98; if (sc.flash > 0) sc.flash -= dt; };
    sc.draw = (ctx, W, H) => {
      ctx.fillStyle = '#E9DCC4'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = C.woodD; ctx.fillRect(0, H * 0.86, W, H * 0.14);
      const g = geo(W, H);
      ctx.fillStyle = '#FFFDF7'; rr(ctx, g.cx - g.R * 1.12, g.cy - g.R * 1.12, g.R * 2.24, g.R * 2.24, 14); ctx.fill(); ctx.strokeStyle = C.woodD; ctx.lineWidth = 3; ctx.stroke();
      for (let i = 1; i <= 10; i++) { const rad = g.R * (1 - (i - 1) * 0.1); ctx.beginPath(); ctx.arc(g.cx, g.cy, rad, 0, 7); ctx.fillStyle = i >= 7 ? '#1f1f1f' : '#FFFDF7'; ctx.fill(); ctx.strokeStyle = i >= 7 ? 'rgba(255,255,255,.7)' : '#3B2A1A'; ctx.lineWidth = 1.2; ctx.stroke(); if (i < 9) { label(ctx, String(i), g.cx + rad - g.R * 0.05, g.cy, Math.max(10, g.R * 0.05), i >= 7 ? '#fff' : C.ink, 'center', false); } }
      for (const m of sc.marks) { const x = g.cx + m.x * g.R, y = g.cy + m.y * g.R; ctx.fillStyle = m.color || C.honey; ctx.beginPath(); ctx.arc(x, y, Math.max(5, g.R * 0.035), 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
      if (sc.aim && !sc.wait) {
        const s = sway(), x = g.cx + (sc.aim.x + s.x) * g.R, y = g.cy + (sc.aim.y + s.y) * g.R, rad = g.R * 0.12;
        ctx.strokeStyle = C.red; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.moveTo(x - rad * 1.6, y); ctx.lineTo(x + rad * 1.6, y); ctx.moveTo(x, y - rad * 1.6); ctx.lineTo(x, y + rad * 1.6); ctx.stroke();
        if (sc.hold > 5) label(ctx, '손이 떨려요! 지금 쏴요', W / 2, H * 0.93, 17, '#fff');
      } else if (!sc.wait && sc.done) bubble(ctx, '표적 아래를 누르고 끌어서 조준, 손을 떼면 쏴요', W / 2, H * 0.93, 16);
      if (sc.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (sc.flash * 2) + ')'; ctx.fillRect(0, 0, W, H); }
      if (sc.msg) bubble(ctx, sc.msg, W / 2, H * 0.09, 22);
    };
    function toAim(p) { const g = geo(S.W, S.H); return { x: E.clamp((p.x - g.cx) / g.R, -1.4, 1.4), y: E.clamp((p.y - 90 - g.cy) / g.R, -1.4, 1.4) }; }
    sc.down = p => { if (sc.wait || !sc.done) return; sc.aim = toAim(p); sc.hold = 0; sc.msg = ''; };
    sc.move = p => { if (sc.aim) sc.aim = toAim(p); };
    sc.up = (p, cancel) => {
      if (!sc.aim) return; if (cancel) { sc.aim = null; return; }
      const s = sway(), shot = E.Shooting.humanShot(sc.aim.x + s.x, sc.aim.y + s.y, r); sc.aim = null; sc.flash = 0.25;
      sc.marks.push({ x: shot.x, y: shot.y, color: opts.color || C.honey }); sc.msg = shot.score.toFixed(1) + '점';
      const cb = sc.done; sc.done = null; setTimeout(() => cb(shot), 650);
    };
    sc.breath = () => { if (sc.breathUsed || !sc.done) return false; sc.breathUsed = true; sc.breathT = 3; return true; };
    sc.shoot = () => new Promise(res => { sc.breathUsed = false; sc.done = res; });
    sc.show = (shot, color, who) => new Promise(res => { sc.wait = true; setTimeout(() => { sc.flash = 0.2; sc.marks.push({ x: shot.x, y: shot.y, color: color || C.blue }); sc.msg = (who ? who + ' ' : '') + shot.score.toFixed(1) + '점'; setTimeout(() => { sc.wait = false; res(shot); }, 650); }, reduceMotion() ? 50 : 450); });
    sc.clear = () => { sc.marks.length = 0; sc.msg = ''; };
    sc.say = m => { sc.msg = m; };
    S.scene = sc; return sc;
  }

  /* =====================================================================
   * 달리기 장면 (100m 한 경주 / 멀리뛰기 한 번 뛰기)
   * runners: [{ name, svg, human: 0|1|null, lv, help }]
   * 버튼은 controls(DOM)에 만들어요.
   * ===================================================================== */
  function Race(opts) {
    const S = opts.stage, r = opts.rng || E.rng(Date.now()), jump = !!opts.jump;
    const DIST = jump ? E.LongJump.RUNWAY : E.Sprint.DIST, VIEW = jump ? 22 : 26;
    const runners = opts.runners.map((u, i) => Object.assign({ lane: i, x: 0, st: { v: 0, last: 'R' }, fin: false, time: 0, dq: false, falses: 0, lean: false, leanT: 0, next: 0, sched: null }, u));
    const humans = runners.filter(u => u.human !== null && u.human !== undefined);
    const sc = { t: 0, phase: 'ready', go: 0, msg: '', callT: 0, done: null, jumpSt: null, runners, kind: jump ? 'jump' : 'sprint' };
    // 컴퓨터 달리기 계획
    runners.forEach(u => { if (u.lv) { const p = E.Run.AI[u.lv]; u.rate = p.rate * (1 + r.gauss() * 0.04); u.react = p.react + Math.abs(r.gauss()) * 0.03; u.leanOk = r() < p.lean; } });
    const ctl = opts.controls; ctl.innerHTML = '';
    function mkBtn(txt, cls, on, onUp) { const b = document.createElement('button'); b.className = 'btn ' + cls; b.innerHTML = txt; b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('down'); on(); }); const off = e => { b.classList.remove('down'); onUp && onUp(); }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); return b; }
    humans.forEach((u, hi) => {
      const pad = document.createElement('div'); pad.className = 'runpad ' + (humans.length === 1 ? 'solo' : hi === 0 ? 'p1' : 'p2');
      const L = mkBtn('왼발', 'foot', () => tap(u, 'L')), R = mkBtn('오른발', 'foot', () => tap(u, 'R'));
      let extra;
      if (jump) extra = mkBtn('꾹 눌러 뛰기', 'leap', () => jumpDown(u), () => jumpUp(u));
      else extra = mkBtn('몸 내밀기', 'lean', () => lean(u));
      u.extraBtn = extra; extra.disabled = !jump; if (!jump) extra.classList.add('off');
      if (humans.length === 1) { pad.appendChild(L); pad.appendChild(extra); pad.appendChild(R); } else { const nm = document.createElement('span'); nm.className = 'padname'; nm.textContent = u.name; pad.appendChild(nm); pad.appendChild(L); pad.appendChild(R); pad.appendChild(extra); }
      ctl.appendChild(pad);
    });
    function tap(u, side) {
      if (u.fin || u.dq || (jump && sc.jumpSt)) return;
      if (sc.phase === 'set' || sc.phase === 'ready') { falseStart(u); return; }
      if (sc.phase !== 'go') return;
      if (u.help === 'low') side = u.st.last === 'L' ? 'R' : 'L';
      E.Run.tap(u.st, side); if (!u.started) { u.started = true; }
    }
    function falseStart(u) {
      if (sc.phase !== 'set') return; u.falses++;
      if (u.falses >= 2) { u.dq = true; sc.msg = u.name + ' 부정 출발 두 번 — 실격'; }
      else { sc.msg = '부정 출발! (' + u.name + ') 한 번 더 그러면 실격이에요'; }
      sc.phase = 'ready'; sc.callT = 0; runners.forEach(v => { v.x = 0; v.st.v = 0; });
      setTimeout(() => { if (sc.phase === 'ready') startCalls(); }, 1400);
    }
    function lean(u) { if (sc.phase !== 'go' || u.fin || u.lean) return; if (u.x < 90) return; u.lean = true; u.leanAt = u.x; }
    function jumpDown(u) { if (sc.phase !== 'go' || sc.jumpSt || u.fin) return; sc.jumpSt = { u, deg: 0, hold: true, startX: u.x }; }
    function jumpUp(u) { const j = sc.jumpSt; if (!j || !j.hold) return; j.hold = false; takeoff(j); }
    function takeoff(j) {
      const u = j.u, early = DIST - u.x;
      if (early < 0) { j.foul = true; j.res = { foul: true, d: 0, v: u.st.v }; sc.msg = '발구름판을 넘었어요 — 파울'; }
      else { const d = E.LongJump.dist(u.st.v, Math.max(3, j.deg), early); j.res = { foul: false, d, deg: Math.round(j.deg), v: u.st.v }; }
      j.fly = 0; j.vx = u.st.v;
    }
    function startCalls() { sc.phase = 'set'; sc.msg = '제자리에…'; sc.callT = 0; sc.goAt = 1.6 + r() * 1.2; }
    sc.update = dt => {
      sc.t += dt;
      if (sc.phase === 'set') { sc.callT += dt; if (sc.callT > 0.8) sc.msg = '차렷…'; if (sc.callT > sc.goAt) { sc.phase = 'go'; sc.go = 0; sc.msg = '땅!'; runners.forEach(u => { if (u.lv) u.next = u.react; }); if (jump) humans.forEach(u => { u.extraBtn.disabled = false; }); } }
      if (sc.phase !== 'go') return;
      sc.go += dt; if (sc.go > 0.8 && sc.msg === '땅!') sc.msg = '';
      for (const u of runners) {
        if (u.fin || u.dq) continue;
        if (u.lv && sc.go >= u.next) { E.Run.tap(u.st, u.st.last === 'L' ? 'R' : 'L'); u.next += 1 / u.rate * (1 + r.gauss() * 0.06); }
        if (jump && sc.jumpSt && sc.jumpSt.u === u) continue;
        E.Run.step(u.st, dt); u.x += u.st.v * dt;
        if (!jump && !u.lean && u.x >= 90 && u.human !== undefined && u.human !== null) { u.extraBtn.disabled = false; u.extraBtn.classList.remove('off'); }
        if (!jump && u.x >= DIST) {
          let t = sc.go - (u.x - DIST) / Math.max(0.1, u.st.v);
          if ((u.lv && u.leanOk) || (u.lean && u.leanAt >= E.Sprint.LEAN_FROM)) t -= E.Sprint.LEAN_GAIN;
          u.fin = true; u.time = Math.round(t * 100) / 100;
        }
        if (jump && u.x > DIST + 0.6 && !sc.jumpSt) { sc.jumpSt = { u, deg: 0, hold: false, foul: true, res: { foul: true, d: 0, v: u.st.v }, fly: 0, vx: u.st.v }; sc.msg = '발구름판을 지나쳤어요 — 파울'; }
      }
      if (jump && sc.jumpSt) {
        const j = sc.jumpSt;
        if (j.hold) { j.deg = Math.min(E.LongJump.ANGLE_MAX, j.deg + E.LongJump.ANGLE_RATE * dt); j.u.st.v = Math.max(0, j.u.st.v - j.u.st.v * E.Run.DRAG * dt); j.u.x += j.u.st.v * dt; if (j.u.x > DIST + 0.6) { j.hold = false; takeoff(j); } }
        else if (j.fly !== undefined && j.fly !== null) {
          j.fly += dt / (reduceMotion() ? 0.01 : 1.1);
          if (j.fly >= 1 && !j.ended) { j.ended = true; if (!j.res.foul) sc.msg = j.res.d.toFixed(2) + 'm!'; const cb = sc.done; sc.done = null; ctl.innerHTML = ''; setTimeout(() => cb && cb(j.res), 1100); }
        }
      }
      if (!jump) {
        const hm = humans.every(u => u.fin || u.dq), all = runners.every(u => u.fin || u.dq);
        if ((hm && all) || (hm && sc.go > 40)) {
          if (sc.phase === 'go') { sc.phase = 'end'; runners.forEach(u => { if (!u.fin && !u.dq) { u.fin = true; u.time = Math.round(E.Sprint.aiTime(u.lv || 1, r) * 100) / 100; } }); const cb = sc.done; sc.done = null; ctl.innerHTML = ''; setTimeout(() => cb && cb(runners.map(u => ({ name: u.name, human: u.human, lv: u.lv, time: u.dq ? null : u.time, dq: u.dq }))), 900); }
        }
      }
    };
    sc.draw = (ctx, W, H) => {
      // 카메라: 사람 중 가장 앞선 사람 따라가기
      const lead = humans.length ? Math.max(...humans.map(u => u.x)) : Math.max(...runners.map(u => u.x));
      const cam = E.clamp(lead - VIEW * 0.35, -2, (jump ? DIST + 10 : DIST + 6) - VIEW), px = W / VIEW;
      const X = m => (m - cam) * px;
      ctx.fillStyle = C.sky; ctx.fillRect(0, 0, W, H * 0.22); ctx.fillStyle = '#D9C9A8'; ctx.fillRect(0, H * 0.16, W, H * 0.06);
      for (let i = 0; i < 40; i++) { const x = ((i * 70 - cam * px * 0.4) % (W + 70) + W + 70) % (W + 70) - 35; ctx.fillStyle = ['#C8623F', '#3E7CA8', '#E9A23B', '#2F7D5B'][i % 4]; ctx.beginPath(); ctx.arc(x, H * 0.18, 7, 0, 7); ctx.fill(); }
      const top = H * 0.24, bot = Math.max(H * 0.6, H - 118), n = jump ? 1 : runners.length, lh = (bot - top) / n;
      ctx.fillStyle = '#C8623F'; ctx.fillRect(0, top, W, bot - top);
      if (jump) { ctx.fillStyle = 'rgba(233,162,59,.55)'; ctx.fillRect(X(DIST - 5), top, X(DIST) - X(DIST - 5), bot - top); label(ctx, '여기서 꾹!', X(DIST - 2.5), bot - 22, 15, '#fff'); const p0 = X(DIST + 0.2); ctx.fillStyle = C.sand; ctx.fillRect(p0, top, W, bot - top); ctx.fillStyle = '#fff'; ctx.fillRect(X(DIST) - 4, top, 8, bot - top); label(ctx, '발구름판', X(DIST), top + 16, 14, '#fff'); for (let m = 1; m <= 9; m++) { ctx.fillStyle = 'rgba(59,42,26,.35)'; ctx.fillRect(X(DIST + m), bot - 18, 2, 18); label(ctx, m + 'm', X(DIST + m), bot - 28, 12, C.ink, 'center', false); } }
      for (let i = 0; i <= n; i++) { ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(0, top + i * lh - 1.5, W, 3); }
      for (let m = 0; m <= DIST; m += 10) { if (jump && m === DIST) continue; ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(X(m) - 1, top, 2, bot - top); label(ctx, m + 'm', X(m) + 18, top + 12, 12, '#fff', 'center', false); }
      if (!jump) { for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#fff' : C.ink; ctx.fillRect(X(DIST) - 6, top + k * (bot - top) / 8, 12, (bot - top) / 8); } }
      const list = jump ? [sc.jumpSt ? sc.jumpSt.u : humans[0] || runners[0]] : runners;
      list.forEach((u, i) => {
        const cy = top + lh * (i + 0.55); let x = X(u.x), y = cy, size = Math.min(lh * 0.85, 76);
        if (jump && sc.jumpSt && sc.jumpSt.fly !== undefined && sc.jumpSt.fly !== null && sc.jumpSt.res) {
          const j = sc.jumpSt, d = j.res.foul ? 0.5 : j.res.d + (DIST - j.u.x), k = Math.min(1, j.fly); x = X(j.u.x + d * k); y = cy - Math.sin(Math.PI * k) * Math.min(H * 0.25, d * px * 0.25);
          if (k >= 1 && !j.res.foul) { ctx.fillStyle = C.ink; ctx.fillRect(X(DIST + j.res.d) - 2, cy + size * 0.3, 4, 16); }
        }
        const bob = u.st.v > 0.5 && !(jump && sc.jumpSt && sc.jumpSt.fly != null) ? Math.sin(sc.t * 18 + i) * 3 : 0;
        drawImg(ctx, u.svg, x, y + bob, size);
        if (!jump) label(ctx, u.name + (u.dq ? ' · 실격' : u.fin ? ' · ' + u.time.toFixed(2) + '초' : ''), Math.max(70, Math.min(W - 80, x)), cy - size * 0.55, 14, '#fff');
        if (jump && sc.jumpSt && sc.jumpSt.hold) { const j = sc.jumpSt, rad = 60; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, rad, -Math.PI / 2 + 0, 0); ctx.stroke(); const a = -j.deg * Math.PI / 180; ctx.strokeStyle = C.honey; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); ctx.stroke(); label(ctx, Math.round(j.deg) + '°', x + rad + 22, y - 20, 18, '#fff'); }
      });
      // 속도 막대(사람)
      humans.forEach((u, hi) => { const w = Math.min(220, W * 0.22), bx = hi === 0 ? 16 : W - w - 16, by = 10; ctx.fillStyle = 'rgba(255,248,236,.92)'; rr(ctx, bx, by, w, 16, 8); ctx.fill(); ctx.fillStyle = C.green; rr(ctx, bx, by, w * Math.min(1, u.st.v / 11), 16, 8); ctx.fill(); label(ctx, u.name + ' 빠르기', bx + w / 2, by + 30, 13, C.ink); });
      if (jump && sc.phase === 'go' && !sc.jumpSt) { const u = humans[0]; if (u) label(ctx, '발구름판까지 ' + Math.max(0, DIST - u.x).toFixed(1) + 'm', W / 2, H * 0.3, 18, '#fff'); }
      if (sc.msg) bubble(ctx, sc.msg, W / 2, H * 0.4, 24);
    };
    sc.run = () => new Promise(res => { sc.done = res; setTimeout(startCalls, 500); });
    S.scene = sc; return sc;
  }

  /* =====================================================================
   * 역도: 한 번 들기. 바늘이 초록 칸에 왔을 때 화면(또는 버튼)을 눌러 두 번 멈춰요.
   * opts: { stage, kind:0|1, kg, help, svg, name, controls }
   * ===================================================================== */
  function Lift(opts) {
    const S = opts.stage, L = E.Lift;
    const sc = { t: 0, step: 0, stops: [], msg: '', done: null, lift: 0, lights: null, ai: null };
    let zone = L.zone(opts.kind, opts.kg), spd = L.speed(opts.kind, opts.kg);
    if (opts.help === 'low') zone = Math.min(0.6, zone * 1.25);
    const ctl = opts.controls; ctl.innerHTML = '';
    const big = document.createElement('button'); big.className = 'btn green liftbtn'; big.textContent = '지금!'; big.addEventListener('pointerdown', e => { e.preventDefault(); stop(); }); if (ctl) ctl.appendChild(big);
    const needle = () => tri(sc.t * spd * 2); sc.needle = needle; sc.zone = () => zone; sc.kind = 'lift';
    function stop() {
      if (!sc.done || sc.step > 1) return; const p = needle(), ok = Math.abs(p - 0.5) <= zone / 2; sc.stops.push({ p, ok });
      if (sc.step === 0) { if (!ok) return finish(false); sc.step = 1; sc.msg = '번쩍! 이제 버텨요'; sc.t = Math.random() * 0.5; }
      else finish(ok);
    }
    function finish(ok) { sc.step = 2; sc.lights = ok ? [1, 1, 1] : [0, 0, 0]; sc.msg = ok ? '성공! ' + opts.kg + 'kg' : '아쉬워요, 실패'; ctl.innerHTML = ''; const cb = sc.done; sc.done = null; setTimeout(() => cb({ kg: opts.kg, ok }), 1300); }
    sc.update = dt => { if (sc.done && sc.step < 2) sc.t += dt; sc.lift += ((sc.step >= 1 ? (sc.lights && !sc.lights[0] ? 0.3 : 1) : 0) - sc.lift) * Math.min(1, dt * 8); };
    sc.draw = (ctx, W, H) => {
      ctx.fillStyle = '#E9DCC4'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = C.wood; ctx.fillRect(W * 0.2, H * 0.72, W * 0.6, H * 0.06); ctx.fillStyle = C.woodD; ctx.fillRect(W * 0.2, H * 0.78, W * 0.6, H * 0.03);
      const cx = W / 2, by = H * 0.6 - sc.lift * H * 0.3, size = Math.min(H * 0.32, 150);
      drawImg(ctx, opts.svg, cx, H * 0.6, size);
      ctx.fillStyle = '#5a5a5a'; ctx.fillRect(cx - W * 0.22, by - 5, W * 0.44, 10);
      const plates = Math.min(6, 1 + Math.floor(opts.kg / 30));
      for (let i = 0; i < plates; i++) { ctx.fillStyle = ['#C23B2E', '#3E7CA8', '#E9A23B', '#2F7D5B', '#3B2A1A', '#C23B2E'][i]; const h = H * (0.16 - i * 0.012); ctx.fillRect(cx - W * 0.2 + i * 14, by - h / 2, 12, h); ctx.fillRect(cx + W * 0.2 - 12 - i * 14, by - h / 2, 12, h); }
      label(ctx, (opts.kind === 0 ? '인상 ' : '용상 ') + opts.kg + 'kg', cx, H * 0.08, 24, C.ink);
      // 게이지
      if (sc.step < 2) {
        const gw = Math.min(W * 0.6, 520), gx = cx - gw / 2, gy = H * 0.86, gh = 26; ctx.fillStyle = C.cream; rr(ctx, gx, gy, gw, gh, 13); ctx.fill(); ctx.strokeStyle = C.woodD; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = C.green; rr(ctx, gx + gw * (0.5 - zone / 2), gy, gw * zone, gh, 8); ctx.fill();
        const p = needle(); ctx.fillStyle = C.ink; ctx.fillRect(gx + gw * p - 3, gy - 10, 6, gh + 20);
        label(ctx, sc.step === 0 ? '① 들어 올리기' : '② 버티기', cx, gy - 24, 18, C.ink);
      }
      if (sc.lights) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(cx + (i - 1) * 46, H * 0.18, 16, 0, 7); ctx.fillStyle = sc.lights[i] ? '#ffffff' : C.red; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.stroke(); }
      if (sc.msg) bubble(ctx, sc.msg, cx, H * 0.3, 22);
      else if (sc.done && sc.step === 0) bubble(ctx, '바늘이 초록 칸에 오면 눌러요', cx, H * 0.3, 18);
    };
    sc.down = () => stop();
    sc.go = () => new Promise(res => { sc.done = res; });
    // 계산된 결과 보여 주기(컴퓨터·대회)
    sc.show = (att, who) => new Promise(res => { ctl.innerHTML = ''; sc.msg = (who ? who + ' ' : '') + att.kg + 'kg 도전'; sc.step = 1; setTimeout(() => { sc.step = 2; sc.lights = att.ok ? [1, 1, 1] : [0, 0, 0]; sc.msg = (who ? who + ' ' : '') + (att.ok ? '성공' : '실패'); setTimeout(() => res(att), 1000); }, reduceMotion() ? 50 : 700); });
    S.scene = sc; return sc;
  }

  window.OlyPlay = { Stage, Archery, Shooting, Race, Lift, C };
})();
