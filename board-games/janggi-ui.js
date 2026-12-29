/* =====================================================================
 * 장기 섬 화면 (janggi-ui.js) v1.0 — 별정원 보드게임방
 * ---------------------------------------------------------------------
 * index.html(겉)의 도구(SCREENS, ACT, kid, Sound, modal, giveStars …)를 그대로 써요.
 * 규칙·컴퓨터 상대·퍼즐은 janggi.js, 컴퓨터 생각은 janggi-worker.js에서 따로 계산.
 *  - 배우기 9단계: 말마다 '별 모으기'(졸·차·포·마·상·궁과 사) + 장군 + 멍군 + 외통
 *  - 미니 장기(궁·사·차·포·졸만), 오늘의 퍼즐 3문제, 컴퓨터 친구 5명, 같이 두기, 퍼즐 더 풀기
 *  - 아이는 항상 초(아래쪽, 초록). 말을 누르면 갈 수 있는 점이 보이고, 그곳을 누르거나 끌어다 놓으면 움직임
 *  - 아이용 기본 규칙: 빅장 끔, 200수가 넘으면 점수 판정(한 덤 1.5), 차림 고정 — 어른 메뉴에서 바꿈
 * ===================================================================== */
(function () {
  'use strict';
  const J = window.Janggi;
  const SP = 56, M = 34, VW = M * 2 + SP * 8, VH = M * 2 + SP * 9;   // 점 사이 56, 바깥 여백 34
  const PX = s => M + J.X(s) * SP, PY = s => M + J.Y(s) * SP;
  const CH_DESC = ['아무 데나 둬, 가끔 잡아', '잡을 수 있으면 잡아', '두 수 앞을 봐, 가끔 실수', '두 수 앞 + 잡고 잡히는 수 끝까지', '네 수 앞까지! 어른 도전용'];
  const JSKIN = {   // 장기 알 바탕 (상점)
    basic: { fill: ['#fff6df', '#f0d9a6'], edge: '#b08a4a' },
    jade: { fill: ['#effbf1', '#bfe8c8'], edge: '#4f9a66' },
    gold: { fill: ['#fff6c4', '#f2c94c'], edge: '#b8860b' }
  };
  const COL = { w: '#0f8a4a', b: '#d12f2f' };      // 초 초록, 한 빨강
  window.JG = null;
  let JG = null;
  const setJG = v => { JG = v; window.JG = v; };

  // 화면용 모양 (판 크기 비율만 다름)
  (function css() {
    if (document.getElementById('jgcss')) return;
    const st = document.createElement('style'); st.id = 'jgcss';
    st.textContent = '.boardwrap.jg{aspect-ratio:' + VW + '/' + VH + ';max-width:min(92vw,560px,calc((100vh - 290px) * ' + (VW / VH).toFixed(3) + '))}' +
      '@media (min-height:900px){.boardwrap.jg{max-width:min(92vw,640px,calc((100vh - 290px) * ' + (VW / VH).toFixed(3) + '))}}' +
      '.jgcap{font-size:22px;letter-spacing:1px}';
    document.head.appendChild(st);
  })();

  /* ---------- 설정 ---------- */
  const A = () => DB.adult;
  const rules = () => ({ bikjang: !!A().jBik, limit: A().jLimit > 0 ? A().jLimit : 100000 });
  function textMode() { const m = A().jText || 'auto'; if (m !== 'auto') return m; const k = kid(); return k && k.age === 'low' ? 'hangul' : 'hanja'; }
  function score(b) { const s = J.score(b); if (A().jDum === false) s.b -= 1.5; return s; }

  /* ---------- 말 그림 ---------- */
  const RAD = { k: 26, r: 22, c: 22, h: 22, e: 22, a: 17, p: 17 };
  function oct(cx, cy, r) { let d = ''; for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; d += (i ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1); } return d + 'Z'; }
  function pieceSvg(p, cx, cy, extraCls, flip) {
    const sk = JSKIN[(kid() && kid().shop.use.janggi) || 'basic'] || JSKIN.basic;
    const t = p.toLowerCase(), c = J.colorOf(p), r = RAD[t], col = COL[c], tm = textMode();
    const big = tm === 'hangul' ? J.name(p) : J.HANJA[p], small = tm === 'hangul' ? J.HANJA[p] : J.name(p);
    const fs = Math.round(r * (tm === 'hangul' ? 0.95 : 1.05)), gid = 'jg' + (kid() && kid().shop.use.janggi || 'basic');
    let s = '<g class="' + (extraCls || '') + '"' + (flip ? ' transform="rotate(180 ' + cx + ' ' + cy + ')"' : '') + '>';
    s += '<path d="' + oct(cx, cy + 2.5, r) + '" fill="rgba(60,40,10,.28)"/>';
    s += '<path d="' + oct(cx, cy, r) + '" fill="url(#' + gid + ')" stroke="' + (c === 'w' ? col : sk.edge) + '" stroke-width="' + (c === 'w' ? 2.6 : 2) + '"/>';
    if (c === 'b') s += '<path d="' + oct(cx, cy, r - 4) + '" fill="none" stroke="' + col + '" stroke-width="1.6"/>';   // 한은 두 줄 테두리
    s += '<text x="' + cx + '" y="' + (cy + fs * 0.32 - (r > 18 ? 3 : 2)) + '" text-anchor="middle" font-size="' + fs + '" font-weight="800" fill="' + col + '" style="font-family:\'Apple SD Gothic Neo\',\'Noto Serif KR\',\'Noto Sans KR\',serif">' + big + '</text>';
    s += '<text x="' + cx + '" y="' + (cy + r * 0.78) + '" text-anchor="middle" font-size="' + Math.max(8, Math.round(r * 0.36)) + '" font-weight="700" fill="' + col + '" opacity=".75">' + small + '</text>';
    return s + '</g>';
  }
  function defs() {
    return '<defs>' + Object.keys(JSKIN).map(id => '<radialGradient id="jg' + id + '" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="' + JSKIN[id].fill[0] + '"/><stop offset="1" stop-color="' + JSKIN[id].fill[1] + '"/></radialGradient>').join('') + '</defs>';
  }
  // 상점 미리보기
  window.janggiPieceSvg = id => {
    const k = kid(), keep = k.shop.use.janggi; k.shop.use.janggi = id;
    const s = '<svg viewBox="0 0 120 64" width="120" height="64">' + defs() + pieceSvg('R', 32, 32) + pieceSvg('k', 88, 32) + '</svg>';
    k.shop.use.janggi = keep; return s;
  };

  /* ---------- 판 그리기 ---------- */
  function drawJ() {
    const T = theme(), st = JG.st, b = st.b, line = T.line, flipTop = JG.mode === 'pvp';
    let s = '<svg viewBox="0 0 ' + VW + ' ' + VH + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="장기판">' + defs();
    s += '<defs><linearGradient id="jgbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + T.omok[0] + '"/><stop offset=".55" stop-color="' + T.omok[1] + '"/><stop offset="1" stop-color="' + T.omok[2] + '"/></linearGradient></defs>';
    s += '<rect width="' + VW + '" height="' + VH + '" rx="18" fill="url(#jgbg)"/>';
    // 궁성 바탕(살짝 밝게) + 줄
    [[0, 2], [7, 9]].forEach(([y0]) => { s += '<rect x="' + (M + 3 * SP) + '" y="' + (M + y0 * SP) + '" width="' + (2 * SP) + '" height="' + (2 * SP) + '" fill="#fff" opacity=".22"/>'; });
    let d = '';
    for (let y = 0; y < 10; y++) d += 'M' + M + ' ' + (M + y * SP) + 'H' + (M + 8 * SP);
    for (let x = 0; x < 9; x++) d += 'M' + (M + x * SP) + ' ' + M + 'V' + (M + 9 * SP);
    J.DLINES.forEach(L => { d += 'M' + PX(L[0]) + ' ' + PY(L[0]) + 'L' + PX(L[2]) + ' ' + PY(L[2]); });
    s += '<path d="' + d + '" stroke="' + line + '" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
    s += '<rect x="' + M + '" y="' + M + '" width="' + 8 * SP + '" height="' + 9 * SP + '" fill="none" stroke="' + line + '" stroke-width="3"/>';
    const ring = (q, col, op, r, cls) => '<circle' + (cls ? ' class="' + cls + '"' : '') + ' cx="' + PX(q) + '" cy="' + PY(q) + '" r="' + (r || 27) + '" fill="' + col + '" opacity="' + op + '"/>';
    if (JG.last) { s += ring(JG.last[0], '#ffd84d', .45, 16); s += ring(JG.last[1], '#ffd84d', .6, 29); }
    if (JG.area != null) s += ring(JG.area, '#2fbf71', .6, 29, 'pulse');
    if (JG.hint) { s += ring(JG.hint[0], '#2fbf71', .55, 29, 'pulse'); s += ring(JG.hint[1], '#2fbf71', .55, 29, 'pulse'); }
    // 장군 받은 궁
    if (JG.mode !== 'lesson' && J.inCheck(st, st.turn)) { const k = J.kingSq(b, st.turn); if (k >= 0) s += ring(k, '#ff3b3b', .7, 31, 'pulse'); }
    if (JG.sel != null) s += ring(JG.sel, '#3a8cff', .35, 30);
    if (JG.mode === 'lesson') {
      JG.rocks.forEach(q => { s += '<text x="' + PX(q) + '" y="' + (PY(q) + 13) + '" text-anchor="middle" font-size="36">🪨</text>'; });
      JG.stars.forEach(q => { s += '<text class="pulse" style="animation-duration:1.6s" x="' + PX(q) + '" y="' + (PY(q) + 12) + '" text-anchor="middle" font-size="34">⭐</text>'; });
    }
    for (let i = 0; i < J.N; i++) {
      const p = b[i]; if (!p || p === 'x') continue;
      const flip = flipTop && J.colorOf(p) === 'b';
      if (JG.anim && JG.anim[1] === i) { const dx = PX(JG.anim[0]) - PX(i), dy = PY(JG.anim[0]) - PY(i); s += '<g data-anim="1" style="transform:translate(' + dx + 'px,' + dy + 'px)">' + pieceSvg(p, PX(i), PY(i), '', flip) + '</g>'; }
      else if (JG.bounce === i) s += '<g class="shake">' + pieceSvg(p, PX(i), PY(i), '', flip) + '</g>';
      else s += pieceSvg(p, PX(i), PY(i), JG.sel === i ? 'lifted' : '', flip);
    }
    (JG.targets || []).forEach(q => { s += b[q] && b[q] !== 'x' ? '<circle cx="' + PX(q) + '" cy="' + PY(q) + '" r="27" fill="none" stroke="#ff8a3d" stroke-width="5" opacity=".9"/>' : '<circle cx="' + PX(q) + '" cy="' + PY(q) + '" r="10" fill="#3a8cff" opacity=".6"/>'; });
    if (JG.best != null) s += '<circle cx="' + PX(JG.best) + '" cy="' + PY(JG.best) + '" r="29" fill="none" stroke="#2fbf71" stroke-width="5"/><text x="' + PX(JG.best) + '" y="' + (PY(JG.best) - 20) + '" text-anchor="middle" font-size="18">⭐</text>';
    if (JG.bubble) s += '<g class="pop"><rect x="' + (VW / 2 - 92) + '" y="' + (VH / 2 - 34) + '" width="184" height="68" rx="34" fill="' + (JG.bubble === '장군!' ? '#ff3b3b' : JG.bubble === '외통!' ? '#f0a500' : '#3a8cff') + '" opacity=".93"/><text x="' + VW / 2 + '" y="' + (VH / 2 + 13) + '" text-anchor="middle" font-size="36" font-weight="900" fill="#fff">' + JG.bubble + '</text></g>';
    return s + '</svg>';
  }
  function redrawJ() {
    const bw = document.getElementById('jbw'); if (!bw) return;
    bw.innerHTML = drawJ(); bw.style.setProperty('--edge', theme().edge);
    const g = bw.querySelector('[data-anim]'); if (g) requestAnimationFrame(() => { g.style.transition = 'transform .22s ease-out'; g.style.transform = 'translate(0px,0px)'; });
    JG.anim = null; JG.bounce = null;
  }
  function sayJ(t, cls) { JG.say = t; JG.sayCls = cls || ''; const el = document.getElementById('bub'); if (el) { el.textContent = t; el.className = 'bub ' + (cls || ''); } }
  function rerenderJ() { const y = scrollY; render(); scrollTo(0, y); }
  function flash(word) { // 판 가운데 큰 말풍선 (장군! / 멍군! / 외통!)
    JG.bubble = word; redrawJ(); clearTimeout(flash.t);
    flash.t = setTimeout(() => { if (JG && JG.bubble === word) { JG.bubble = null; redrawJ(); } }, 1100);
  }

  /* ---------- 손가락 ---------- */
  function bindJ(bw) {
    if (!bw || bw._bound) return; bw._bound = true;
    const sqAt = e => {
      const svg = bw.querySelector('svg'); if (!svg) return -1; const r = svg.getBoundingClientRect();
      const vx = (e.clientX - r.left) / r.width * VW, vy = (e.clientY - r.top) / r.height * VH;
      const x = Math.round((vx - M) / SP), y = Math.round((vy - M) / SP);
      return x < 0 || x > 8 || y < 0 || y > 9 ? -1 : J.at(x, y);   // 가장 가까운 점 (점 둘레 칸 전체가 누르는 자리)
    };
    let downSq = -1;
    bw.addEventListener('pointerdown', e => { if (!canTouch()) return; downSq = sqAt(e); try { bw.setPointerCapture(e.pointerId); } catch (x) { } if (downSq >= 0) pressPoint(downSq, true); });
    bw.addEventListener('pointerup', e => { if (downSq < 0) return; const up = sqAt(e), from = downSq; downSq = -1; if (up >= 0 && up !== from && JG.sel === from) pressPoint(up, false); });
    bw.addEventListener('pointercancel', () => { downSq = -1; });
  }
  function canTouch() { if (!JG || JG.over || JG.busy) return false; if (JG.mode === 'ai') return JG.st.turn === 'w'; return true; }
  function myColor() { return JG.mode === 'pvp' ? JG.st.turn : 'w'; }
  function pressPoint(sq, isDown) {
    const st = JG.st, p = st.b[sq];
    if (JG.mode === 'lesson') return lessonPress(sq);
    if (p && J.colorOf(p) === myColor()) {
      if (JG.sel === sq && !isDown) return;
      JG.sel = sq; JG.targets = Array.from(new Set(J.movesFrom(st, sq).map(m => m.to))); JG.hint = null;
      Sound.play('lift');
      if (!JG.targets.length) sayJ(J.inCheck(st) ? '장군이야! 이 말로는 궁을 못 지켜' : J.eun(J.name(p)) + ' 지금 갈 곳이 없어');
      redrawJ(); return;
    }
    if (JG.sel == null) return;
    if (!JG.targets.includes(sq)) {
      if (isDown) {
        // 갈 수 없는 점을 눌렀으면 짧게 이유를 알려 줌
        const why = J.reason(st, JG.sel, sq);
        if (why && !(p && J.colorOf(p) === myColor())) { JG.bounce = JG.sel; Sound.play('no'); sayJ(why, 'warn'); }
        JG.sel = null; JG.targets = []; redrawJ();
      }
      return;
    }
    const m = J.movesFrom(st, JG.sel).find(x => x.to === sq);
    if (m) tryMove(m);
  }

  /* ---------- 두기 ---------- */
  function tryMove(m) {
    JG.sel = null; JG.targets = []; JG.hint = null; JG.area = null;
    if (JG.mode === 'pz') return puzzleMove(m);
    applyMove(m, true);
    afterMove();
  }
  function applyMove(m, mine) {
    const before = JG.st, wasCheck = J.inCheck(before);
    if (JG.mode === 'ai' || JG.mode === 'pvp') { const j = J.judge(before, m); JG.moves.push({ to: m.to, c: before.turn, s: j.s, t: j.t, n: JG.hist.length + 1 }); }
    JG.hist.push({ st: before, capW: JG.capW.slice(), capB: JG.capB.slice() });
    JG.st = J.make(before, m); JG.last = [m.from, m.to]; JG.anim = [m.from, m.to];
    if (m.cap) (before.turn === 'w' ? JG.capW : JG.capB).push(m.cap);
    Sound.play(m.cap ? 'stone' : mine ? 'stone' : 'stone2');
    if (m.cap) Sound.play('stone2', 70);
    buzz(10);
    JG.escaped = wasCheck;   // 장군을 막아 낸 수인가 (멍군)
  }
  function announce() {
    // 둔 뒤: 상대가 장군을 받았으면 '장군!', 방금 장군을 막았으면 '멍군!'
    const st = JG.st;
    if (J.inCheck(st, st.turn)) {
      Sound.play('janggun'); buzz([20, 40, 20]); flash('장군!');
      const who = JG.mode === 'pvp' ? (st.turn === 'w' ? '초' : '한') + ' 궁이 ' : st.turn === 'w' ? '내 궁이 ' : '';
      sayJ(who + '장군을 받았어! 피하거나 막거나 잡아서 궁을 지켜', st.turn === 'w' || JG.mode === 'pvp' ? 'warn' : 'good');
      return true;
    }
    if (JG.escaped) { Sound.play('meonggun'); flash('멍군!'); JG.escaped = false; }
    if (JG.mode === 'pvp') sayJ((st.turn === 'w' ? '초' : '한') + ' 차례');
    return false;
  }
  function checkEnd() {
    const s = J.status(JG.st, rules());
    if (s === 'pass') {
      const who = JG.st.turn === 'w' ? (JG.mode === 'ai' ? '내가' : '초가') : (JG.mode === 'ai' ? '상대가' : '한이');
      toast(who + ' 둘 수 있는 수가 없어서 한 수 쉬어'); JG.hist.push({ st: JG.st, capW: JG.capW.slice(), capB: JG.capB.slice(), pass: true });
      JG.st = J.make(JG.st, { pass: true }); return checkEnd();
    }
    if (s !== 'play') { endJ(s); return true; }
    return false;
  }
  function afterMove() {
    if (checkEnd()) return;
    const had = announce();
    if (JG.mode === 'pvp') { rerenderJ(); return; }
    if (JG.st.turn === 'b') {
      if (!had) hangTip();
      JG.busy = true; rerenderJ(); aiTurnJ();
    }
  }
  function hangTip() {
    const k = kid(); if (!k.set.helper || !JG.last) return;
    const to = JG.last[1], st = JG.st, p = st.b[to]; if (!p || p.toLowerCase() === 'k') return;
    if (J.attacked(st.b, to, 'b') && !J.attacked(st.b, to, 'w')) sayJ('앗, 그 ' + J.eun(J.name(p)) + ' 잡힐 수도 있어!', 'warn');
  }
  async function aiTurnJ() {
    const t0 = Date.now(), tick = setInterval(() => Sound.play('think'), 650);
    const m = await aiAsk({ st: JG.st, level: JG.lv, seed: Date.now() & 0x7fffffff }, 'janggi');
    await new Promise(r => setTimeout(r, Math.max(0, 600 - (Date.now() - t0))));
    clearInterval(tick);
    if (!JG || JG.mode !== 'ai' || SCR !== 'jboard') return;
    JG.busy = false;
    if (!m) { checkEnd(); rerenderJ(); return; }
    applyMove(m, false);
    if (checkEnd()) return;
    const nm = CHARS[JG.lv - 1].name.split(' ').pop();
    if (!announce()) sayJ(nm + ': ' + (m.cap ? '앗, ' + J.name(m.cap) + ' 잡았다!' : ['네 차례야', '이렇게 둘래', '음, 여기!'][Math.floor(Math.random() * 3)]), '');
    rerenderJ();
  }
  function endJ(s) {
    JG.over = true; JG.busy = false;
    const k = kid(), jg = k.janggi, st = JG.st;
    let winner = '', why = '';
    if (s === 'mate') { winner = st.turn === 'w' ? 'b' : 'w'; Sound.play('oetong'); flash('외통!'); }
    else {
      const sc = score(st.b); winner = sc.w > sc.b ? 'w' : sc.b > sc.w ? 'b' : '';
      why = '<p class="muted">' + (s === 'bikjang' ? '빅장! 두 궁이 마주 봐서 점수로 정했어' : s === 'score' && (st.passes || 0) >= 1 ? '둘 다 둘 수가 없어서 점수로 정했어' : '정한 수(' + rules().limit + '수)를 다 둬서 점수로 정했어') +
        '<br>초 ' + sc.w + '점 · 한 ' + sc.b + '점' + (A().jDum === false ? '' : ' (덤 1.5 포함)') + '</p>';
    }
    const mineCol = JG.mode === 'ai' ? 'w' : winner || 'w';
    const good = JG.moves.filter(m => m.c === mineCol && m.s > 0), pre = good.filter(m => m.s < 100), best = (pre.length ? pre : good).sort((a, b) => b.s - a.s || b.n - a.n)[0];
    JG.best = best ? best.to : null; redrawJ();
    let big, title, line = '', stars = 0, extra = '';
    if (JG.mode === 'ai') {
      jg.played++; if (jg.games.day !== today()) jg.games = { day: today(), n: 0 };
      const cn = CHARS[JG.lv - 1].name;
      if (winner === 'w') {
        jg.wins++; Sound.play('lvl', 500); confetti(); big = '🏆'; title = (s === 'mate' ? '외통! ' : '') + '이겼다!';
        if (JG.mini) { if (!jg.miniWin) { jg.miniWin = today(); extra = '<p class="say">✨ 미니 장기 첫 승리! 이제 큰 장기에 도전해 봐</p>'; } }
        else if (!jg.beaten[JG.lv]) { jg.beaten[JG.lv] = today(); stars += 3; extra = '<p class="say">🏅 ' + esc(cn) + ' 첫 승리 도장!' + (JG.lv < 5 ? '<br>다음 친구 ' + CHARS[JG.lv].face + ' 가 열렸어!' : '') + '</p>'; Sound.play('stamp', 900); }
      } else if (winner) { Sound.play('end', 500); big = CHARS[JG.lv - 1].face; title = '아쉽다! 한 판 더?'; }
      else { Sound.play('end', 500); big = '🤝'; title = '비겼어!'; }
      if (!JG.hinted && jg.games.n < GAMES_STAR_PER_DAY) { jg.games.n++; stars += 1; line = '끝까지 둔 별'; } else if (JG.hinted) line = '힌트를 쓰면 끝까지 둔 별은 없어';
    } else { Sound.play('end', 500); confetti(); big = winner ? '🀄' : '🤝'; title = winner ? (winner === 'w' ? '초' : '한') + ' 승리!' : '비겼어!'; }
    save();
    const praise = best ? '<p class="say">⭐ 가장 잘한 수: ' + best.n + '번째 수 · ' + esc(best.t) + '</p>' : '';
    const back = JG.mode === 'ai' ? (JG.mini ? 'janggi' : 'jChars') : 'janggi';
    setTimeout(() => {
      const got = stars ? giveStars(stars) : 0;
      modal('<div class="big">' + big + '</div><h2>' + title + '</h2>' + why + praise + extra + (got ? '<div class="starline">+' + got + ' ⭐</div>' : (line ? '<p class="muted">' + line + '</p>' : '')) +
        (timeOver() ? '<p class="say">⏰ 오늘 게임 시간을 다 썼어. 내일 또 하자!</p>' : '') +
        '<div class="grid g2" style="margin-top:12px"><button class="btn white" data-a="seeBoard">판 보기</button>' + (timeOver() ? '<button class="btn" data-a="go" data-v="map">섬 지도로</button>' : '<button class="btn green" data-a="jAgain">한 판 더!</button>') + '</div>' +
        '<button class="btn white wide" style="margin-top:10px" data-a="go" data-v="' + back + '">' + (back === 'jChars' ? '다른 친구 고르기' : '장기 섬으로') + '</button>');
    }, 900);
  }

  /* ---------- 퍼즐 ---------- */
  function startPz(kind, list, idx, lessonIdx) {
    const pz = list[idx]; if (!pz) { toast('문제를 못 만들었어. 다시 눌러 줘'); return; }
    setJG({ mode: 'pz', kind, list, idx, lessonIdx, pz, st: pz.st, tries: 0, hintUsed: false, over: false, sel: null, targets: [], hist: [], capW: [], capB: [], moves: [], say: pz.say, sayCls: pz.type === 'escape' ? 'warn' : '' });
    go('jboard');
  }
  function puzzleMove(m) {
    JG.tries++;
    if (JG.pz.ans.some(a => a[0] === m.from && a[1] === m.to)) {
      applyMove(m, true); JG.over = true;
      const first = JG.tries === 1 && !JG.hintUsed; Sound.play(first ? 'first' : 'ok', 180);
      const t = JG.pz.type;
      if (t === 'mate1') { Sound.play('oetong', 260); flash('외통!'); } else if (t === 'check') { Sound.play('janggun', 200); flash('장군!'); } else if (t === 'escape') { Sound.play('meonggun', 200); flash('멍군!'); }
      sayJ(t === 'mate1' ? '외통! 정답 ✨' : first ? '정답! 한 번에 맞혔어 ✨' : '정답! 잘했어 👍', 'good'); rerenderJ();
      setTimeout(() => pzDone(first), 1100);
    } else {
      JG.bounce = m.from; Sound.play('no'); buzz(30);
      if (JG.tries >= 2) { JG.area = JG.pz.ans[0][0]; sayJ('아깝다! 초록 점의 말을 움직여 봐', 'warn'); }
      else sayJ(JG.pz.type === 'check' ? '그 수는 장군이 아니야. 다시!' : JG.pz.type === 'capture' ? '거긴 다시 잡히거나 공짜가 아니야. 다시!' : '그러면 궁이 도망갈 수 있어. 다시!', 'warn');
      redrawJ();
    }
  }
  function pzDone(first) {
    const k = kid(), jg = k.janggi;
    if (JG.kind === 'daily') {
      const d = jg.daily; d.done[JG.idx] = true; d.first[JG.idx] = first;
      const got = giveStars(1); d.got = (d.got || 0) + got; save();
      const nx = d.done.indexOf(false);
      if (nx >= 0) { toast('+' + got + '⭐ 다음 문제!'); startPz('daily', JG.list, nx); return; }
      let msg = '';
      if (d.first.every(Boolean) && !d.bonus) { d.bonus = true; d.got += giveStars(1); if (jg.pz < 5) { jg.pz++; msg = '<p class="say">🎉 세 문제 모두 한 번에! 퍼즐 레벨 ' + jg.pz + '로 올라갔어</p>'; Sound.play('lvl', 300); } }
      save(); confetti(); Sound.play('end');
      modal('<div class="big">🧩</div><h2>오늘의 장기 퍼즐 끝!</h2>' + msg + '<div class="starline">오늘 퍼즐로 모은 별 ⭐ ' + (d.got || 0) + '</div>' + (d.first.every(Boolean) ? '' : '<p class="muted">세 문제를 모두 한 번에 맞히면 ⭐1 더, 퍼즐 레벨도 올라가</p>') + '<button class="btn green wide" data-a="go" data-v="janggi">장기 섬으로</button>');
    } else if (JG.kind === 'lesson') {
      if (JG.idx < JG.list.length - 1) { startPz('lesson', JG.list, JG.idx + 1, JG.lessonIdx); return; }
      lessonComplete(JG.lessonIdx);
    } else { jg.practice++; save(); startPz('practice', [J.genPuzzle(JG.pz.type, Date.now() & 0xffffff, 3)], 0); }
  }

  /* ---------- 배우기 ---------- */
  function startStage(li, si) {
    const L = J.LESSONS[li], sg = L.stages[si], piece = sg.piece || L.piece, b = Array(J.N).fill(''), at = J.at(sg.at[0], sg.at[1]); b[at] = piece;
    setJG({ mode: 'lesson', li, si, piece, pos: at, st: { b, turn: 'w', ply: 0, passes: 0 }, stars: sg.stars.map(p => J.at(p[0], p[1])), rocks: sg.rocks.map(p => J.at(p[0], p[1])), sel: null, targets: [], hist: [], capW: [], capB: [], moves: [], steps: 0, over: false, say: sg.piece ? '이번엔 사로 해 보자! 궁과 똑같이 움직여' : L.intro[0], sayCls: '' });
    go('jboard');
  }
  function lessonPress(sq) {
    const tg = () => J.pieceMoves(JG.piece, JG.pos, JG.rocks, JG.stars);
    if (sq === JG.pos) { JG.sel = sq; JG.targets = tg(); Sound.play('lift'); redrawJ(); return; }
    if (JG.sel == null) { JG.sel = JG.pos; JG.targets = tg(); }
    if (!JG.targets.includes(sq)) {
      JG.bounce = JG.pos; Sound.play('no');
      const b = JG.st.b.slice(); JG.rocks.forEach(q => { b[q] = 'x'; });
      const why = JG.rocks.includes(sq) ? '돌이 있는 곳엔 못 가' : J.reason({ b, turn: 'w', ply: 0, passes: 0 }, JG.pos, sq);
      sayJ((why || J.eun(J.name(JG.piece)) + ' 거기로 못 가') + '. 파란 점을 봐!', 'warn'); redrawJ(); return;
    }
    const from = JG.pos; JG.st.b[from] = ''; JG.pos = sq; JG.steps++;
    JG.st.b[sq] = JG.piece; JG.last = [from, sq]; JG.anim = [from, sq]; JG.sel = null; JG.targets = [];
    Sound.play('stone');
    const k = JG.stars.indexOf(sq);
    if (k >= 0) { JG.stars.splice(k, 1); Sound.play('star', 120); sayJ(JG.stars.length ? '별 획득! ' + JG.stars.length + '개 남았어 ⭐' : '별을 다 모았어! 🎉', 'good'); }
    redrawJ();
    if (!JG.stars.length) { JG.over = true; setTimeout(() => { const L = J.LESSONS[JG.li]; if (JG.si < L.stages.length - 1) { Sound.play('ok'); startStage(JG.li, JG.si + 1); toast('다음 판!'); } else lessonComplete(JG.li); }, 800); }
  }
  function lessonComplete(li) {
    const k = kid(), jg = k.janggi, L = J.LESSONS[li];
    let got = 0; if (!jg.lessons[L.id]) { jg.lessons[L.id] = today(); got = giveStars(2); }
    save(); Sound.play('badge'); confetti();
    const next = J.LESSONS[li + 1], miniNow = !next || (li === 5 && k.age === 'low');
    modal('<div class="big">' + L.icon + '</div><h2>' + esc(L.title) + ' 완료!</h2>' + (got ? '<div class="starline">+' + got + ' ⭐</div>' : '') +
      (miniNow ? '<p class="say">🎉 미니 장기가 열렸어! 차·포·졸만으로 한 판 둬 봐</p>' : '') + (next ? '<p class="say">다음: ' + next.icon + ' ' + esc(next.title) + '</p>' : '<p class="say">배우기를 다 끝냈어! 이제 컴퓨터 친구랑 큰 장기를 둬 봐 🤖</p>') +
      '<div class="grid g2"><button class="btn white" data-a="go" data-v="jLessons">목록</button>' + (next ? '<button class="btn green" data-a="jLesson" data-v="' + (li + 1) + '">다음 단계</button>' : '<button class="btn blue" data-a="go" data-v="jChars">대국하러</button>') + '</div>');
  }

  /* ---------- 열림 조건 ---------- */
  const lessonsDone = () => Object.keys(kid().janggi.lessons).length;
  function miniOpen() { const k = kid(); if (DB.adult.unlockAll) return true; const need = k.age === 'low' ? 6 : 9; return J.LESSONS.slice(0, need).every(L => k.janggi.lessons[L.id]); }
  function bigOpen() { if (DB.adult.unlockAll) return true; return J.LESSONS.every(L => kid().janggi.lessons[L.id]); }

  /* ---------- 화면들 ---------- */
  SCREENS.janggi = function () {
    const k = kid(), jg = k.janggi, ld = lessonsDone(), dl = janggiDailyLeft();
    const mo = miniOpen(), bo = bigOpen();
    return topbar('🀄 장기 섬', 'map', '상대 궁을 외통으로 몰면 이겨') + '<div class="grid menu">' +
      '<button class="btn green" data-a="go" data-v="jLessons"><span class="icon">📘</span><span>배우기<small>' + ld + ' / ' + J.LESSONS.length + ' 단계 · 말 움직이는 법부터</small></span></button>' +
      '<button class="btn" data-a="jDaily"><span class="icon">🧩</span><span>오늘의 퍼즐<small>' + (dl ? '남은 문제 ' + dl + '개 · 레벨 ' + jg.pz : '오늘 퍼즐 끝! 내일 또 나와') + '</small></span>' + (dl ? '<span class="badge">' + dl + '</span>' : '') + '</button>' +
      '<button class="btn' + (mo ? ' pink' : ' gray lock') + '" data-a="' + (mo ? 'go' : 'jLockMini') + '" data-v="jMini"><span class="icon">🐣</span><span>미니 장기<small>' + (mo ? '궁·사·차·포·졸만 · ' + (jg.miniWin ? '이겨 봤어!' : '먼저 여기서 연습') : (k.age === 'low' ? '배우기 6단계까지 끝내면 열려' : '배우기를 다 끝내면 열려')) + '</small></span></button>' +
      '<button class="btn' + (bo ? ' blue' : ' gray lock') + '" data-a="' + (bo ? 'go' : 'jLockBig') + '" data-v="jChars"><span class="icon">🤖</span><span>컴퓨터랑 두기<small>' + (bo ? '캐릭터 5명 · 이긴 친구 ' + Object.keys(jg.beaten).length + '명' : '배우기를 다 끝내면 열려') + '</small></span>' + (bo && jg.miniWin && !Object.keys(jg.beaten).length ? '<span class="badge">✨</span>' : '') + '</button>' +
      '<button class="btn pink" data-a="jPvp"><span class="icon">👫</span><span>같이 두기<small>한 기기로 둘이서 · 위쪽 글자는 거꾸로</small></span></button>' +
      '<button class="btn white" data-a="go" data-v="jPractice"><span class="icon">🔁</span><span>퍼즐 더 풀기<small>별은 없고 연습만</small></span></button></div>';
  };
  SCREENS.jLessons = function () {
    const jg = kid().janggi;
    return topbar('📘 장기 배우기', 'janggi', '하나씩 차례로 열려') + '<div class="grid">' + J.LESSONS.map((L, i) => {
      const done = jg.lessons[L.id], open = i === 0 || jg.lessons[J.LESSONS[i - 1].id] || DB.adult.unlockAll;
      return '<button class="btn ' + (done ? 'green' : open ? '' : 'gray lock') + ' wide" style="justify-content:flex-start;min-height:68px" data-a="' + (open ? 'jLesson' : 'locked') + '" data-v="' + i + '"><span class="icon">' + L.icon + '</span><span style="flex:1;text-align:left">' + (i + 1) + '단계 · ' + esc(L.title) + '</span><span>' + (done ? '✅' : open ? '▶️' : '🔒') + '</span></button>';
    }).join('') + '</div>';
  };
  SCREENS.jMini = function () {
    return topbar('🐣 미니 장기', 'janggi', '마·상 없이 차·포·졸만') + '<div class="grid g2">' + CHARS.slice(0, 2).map((c, i) =>
      '<button class="btn ch" data-a="jMiniGo" data-v="' + c.lv + '"><span class="face">' + c.face + '</span><span class="nm">' + c.name + '</span><span class="lv">' + '★'.repeat(c.lv) + '☆'.repeat(5 - c.lv) + '</span><span class="lv">' + CH_DESC[i] + '</span></button>').join('') + '</div>' +
      '<p class="muted center" style="margin-top:14px">미니 장기에서 한 번 이기면 큰 장기 버튼에 ✨ 표시가 떠</p>';
  };
  SCREENS.jChars = function () {
    const jg = kid().janggi;
    return topbar('🤖 누구랑 둘까?', 'janggi', '이기면 다음 친구가 열려') + '<div class="grid g2">' + CHARS.map((c, i) => {
      const open = i === 0 || jg.beaten[CHARS[i - 1].lv] || DB.adult.unlockAll, won = jg.beaten[c.lv];
      return '<button class="btn ch' + (open ? '' : ' lock') + '" data-a="' + (open ? 'jVsai' : 'locked') + '" data-v="' + c.lv + '">' + (won ? '<span class="stamp">🏅</span>' : '') + '<span class="face">' + (open ? c.face : '❔') + '</span><span class="nm">' + (open ? c.name : '???') + '</span><span class="lv">' + '★'.repeat(c.lv) + '☆'.repeat(5 - c.lv) + '</span><span class="lv">' + (open ? CH_DESC[i] : '앞 친구를 이기면 열려') + '</span></button>';
    }).join('') + '</div>';
  };
  SCREENS.jPractice = function () {
    return topbar('🔁 장기 퍼즐 더 풀기', 'janggi', '별은 없지만 실력이 쑥쑥') + '<div class="grid">' + ['check', 'capture', 'mate1', 'escape'].map((t, i) => '<button class="btn ' + ['green', '', 'blue', 'pink'][i] + ' wide" style="justify-content:flex-start" data-a="jPracticeGo" data-v="' + t + '"><span class="icon">' + ['📣', '🎁', '🏁', '🛡️'][i] + '</span><span>' + J.PZ_INFO[t].title + '</span></button>').join('') + '</div>';
  };
  SCREENS.jboard = function () {
    if (!JG) return SCREENS.janggi();
    let face = '🦉', title, back;
    if (JG.mode === 'ai') { face = CHARS[JG.lv - 1].face; title = JG.mini ? '🐣 미니 장기' : '🀄 장기 대국'; back = JG.mini ? 'jMini' : 'jChars'; }
    else if (JG.mode === 'pvp') { face = '👫'; title = '👫 같이 두기'; back = 'janggi'; }
    else if (JG.mode === 'lesson') { const L = J.LESSONS[JG.li]; title = L.icon + ' ' + L.title; back = 'jLessons'; }
    else { title = JG.kind === 'daily' ? '🧩 오늘의 퍼즐 ' + (JG.idx + 1) + '/3' : JG.kind === 'lesson' ? J.LESSONS[JG.lessonIdx].icon + ' ' + J.LESSONS[JG.lessonIdx].title : '🔁 ' + JG.pz.title; back = JG.kind === 'lesson' ? 'jLessons' : JG.kind === 'practice' ? 'jPractice' : 'janggi'; }
    const who = '<div class="who"><span class="av' + (JG.busy ? ' think' : '') + '">' + face + '</span><div class="bub ' + JG.sayCls + '" id="bub">' + esc(JG.busy ? '음… 생각 중 💭' : JG.say) + '</div></div>';
    const capTxt = a => a.map(p => J.name(p)).join(' ') || '-';
    let tray = '';
    if ((JG.mode === 'ai' || JG.mode === 'pvp') && (JG.capW.length || JG.capB.length)) {
      const sc = score(JG.st.b);
      tray = '<div class="turn" style="font-size:15px;gap:12px;flex-wrap:wrap"><span>' + (JG.mode === 'ai' ? '내가' : '초가') + ' 잡은 말: ' + capTxt(JG.capW) + '</span><span class="muted">' + (JG.mode === 'ai' ? '잡힌 말' : '한이 잡은 말') + ': ' + capTxt(JG.capB) + '</span><span class="muted">점수 초 ' + sc.w + ' · 한 ' + sc.b + '</span></div>';
    }
    let steps = '';
    if (JG.mode === 'lesson') { const L = J.LESSONS[JG.li]; steps = '<div class="lessonstep">' + L.stages.map((_, i) => '<i class="' + (i < JG.si ? 'on' : i === JG.si ? 'now' : '') + '"></i>').join('') + '</div><div class="turn">남은 별 ⭐ ' + JG.stars.length + ' · 움직인 횟수 ' + JG.steps + '</div>'; }
    else if (JG.mode === 'pz' && JG.kind !== 'practice') steps = '<div class="lessonstep">' + JG.list.map((_, i) => '<i class="' + (i < JG.idx ? 'on' : i === JG.idx ? 'now' : '') + '"></i>').join('') + '</div>';
    const plyTxt = JG.mode === 'ai' || JG.mode === 'pvp' ? ' · ' + JG.st.ply + '수' + (rules().limit < 100000 ? '/' + rules().limit : '') : '';
    const turn = JG.over || JG.mode === 'lesson' ? '' : JG.mode === 'pz' ? '<div class="turn">초(초록) 차례 · ' + esc(JG.pz.title) + '</div>' :
      '<div class="turn"><span class="dot" style="background:' + COL[JG.st.turn] + '"></span> ' + (JG.mode === 'pvp' ? (JG.st.turn === 'w' ? '초(초록)' : '한(빨강)') + ' 차례' : JG.st.turn === 'w' ? '내 차례 (초록)' : '상대 차례') + plyTxt + '</div>';
    const snd = '<button class="btn white" data-a="sound" data-sfx="none"><span class="icon">' + (Sound.on() ? '🔊' : '🔇') + '</span>소리</button>', leave = '<button class="btn white" data-a="jLeave"><span class="icon">🚪</span>나가기</button>';
    const bar = JG.mode === 'lesson'
      ? '<div class="bar"><button class="btn white" data-a="jStageRetry"><span class="icon">🔄</span>처음부터</button><button class="btn white" data-a="jLessonHelp"><span class="icon">❓</span>설명</button>' + snd + leave + '</div>'
      : JG.mode === 'pz'
        ? '<div class="bar"><button class="btn white" data-a="jPzHint"><span class="icon">💡</span>힌트</button><button class="btn white" data-a="jPzRetry"><span class="icon">🔄</span>처음부터</button>' + snd + leave + '</div>'
        : '<div class="bar"><button class="btn white" data-a="jUndo"' + (JG.undo <= 0 || JG.over || !JG.hist.length ? ' disabled' : '') + '><span class="icon">↩️</span>무르기 ' + JG.undo + '</button><button class="btn white" data-a="jHint"' + (JG.over ? ' disabled' : '') + '><span class="icon">💡</span>힌트</button>' + snd + leave + '</div>';
    return topbar(title, back) + '<div class="play">' + who + steps + tray + turn + '<div class="boardwrap jg" id="jbw">' + drawJ() + '</div>' + bar + '</div>';
  };
  SCREENS.jboard.after = function () {
    const bw = document.getElementById('jbw'); bindJ(bw); if (bw) bw.style.setProperty('--edge', theme().edge);
    const g = bw && bw.querySelector('[data-anim]'); if (g) requestAnimationFrame(() => { g.style.transition = 'transform .22s ease-out'; g.style.transform = 'translate(0px,0px)'; });
    if (JG) { JG.anim = null; JG.bounce = null; }
    startTicker();
    try { window.AppDrawerButton && window.AppDrawerButton.hide(); } catch (e) { }
  };

  function startGameJ(mode, lv, mini, setup) {
    const st = J.start(setup || '마상마상', !!mini);
    setJG({ mode, lv, mini: !!mini, st, hist: [], undo: A().jUndo == null ? 3 : A().jUndo, hinted: false, over: false, busy: false, sel: null, targets: [], capW: [], capB: [], moves: [], last: null,
      say: mode === 'ai' ? CHARS[lv - 1].name.split(' ').pop() + ': 잘 부탁해! 너는 초(초록), 먼저 둬' : '초(초록) 먼저! 한 번씩 번갈아 둬', sayCls: '' });
    go('jboard');
  }
  function withSetup(fn) {
    // 어른 메뉴에서 '차림 고르기'를 켜면 시작 전에 마·상 자리를 고름
    if (!A().jPick) return fn('마상마상');
    window._jSetupFn = fn;
    modal('<div class="big">🀄</div><h2>차림 고르기</h2><p class="say">마·상을 어디에 둘까? (왼쪽부터)</p><div class="grid g2">' + J.SETUPS.map(s => '<button class="btn white" data-a="jSetup" data-v="' + s + '" style="font-size:20px">' + s + '</button>').join('') + '</div>');
  }
  const stopTime = () => { if (timeOver()) { toast('⏰ 오늘 게임 시간을 다 썼어'); return true; } return false; };

  Object.assign(ACT, {
    jLesson: v => { closeModal(); const i = +v, L = J.LESSONS[i];
      modal('<div class="big">' + L.icon + '</div><h2>' + (i + 1) + '단계 · ' + esc(L.title) + '</h2>' + L.intro.map(t => '<p class="say">🦉 ' + esc(t) + '</p>').join('') + (L.piece ? '<p class="muted">말을 눌러 파란 점으로 옮겨서 별 ⭐을 모두 모아!</p>' : '') + '<button class="btn green wide" data-a="jLessonGo" data-v="' + i + '">해 볼래!</button>'); },
    jLessonGo: v => { closeModal(); const i = +v, L = J.LESSONS[i]; if (L.piece) startStage(i, 0); else startPz('lesson', J.lessonPuzzles(i), 0, i); },
    jLessonHelp: () => { if (!JG) return; const L = J.LESSONS[JG.li]; modal('<div class="big">' + L.icon + '</div><h2>' + esc(L.title) + '</h2>' + L.intro.map(t => '<p class="say">🦉 ' + esc(t) + '</p>').join('') + '<button class="btn green wide" data-a="closeModal">알겠어!</button>'); },
    jStageRetry: () => { if (JG) startStage(JG.li, JG.si); },
    jDaily: () => { const jg = kid().janggi; if (!jg.daily || jg.daily.day !== today()) { jg.daily = { day: today(), done: [false, false, false], first: [false, false, false], bonus: false }; save(); }
      const idx = jg.daily.done.indexOf(false); if (idx < 0) { toast('오늘 장기 퍼즐은 다 풀었어! 내일 새 문제가 나와 🌙'); return; } if (stopTime()) return;
      startPz('daily', J.dailySet(today(), kid().id, jg.pz), idx); },
    jPracticeGo: v => { if (stopTime()) return; startPz('practice', [J.genPuzzle(v, Date.now() & 0xffffff, 3)], 0); },
    jLockMini: (v, b) => { shake(b); toast(kid().age === 'low' ? '배우기 6단계까지 끝내면 열려!' : '배우기 9단계를 다 끝내면 열려!'); },
    jLockBig: (v, b) => { shake(b); toast('배우기 9단계를 다 끝내면 열려!'); },
    jMiniGo: v => { if (stopTime()) return; startGameJ('ai', +v, true); },
    jVsai: v => { if (stopTime()) return; withSetup(s => startGameJ('ai', +v, false, s)); },
    jPvp: () => { if (stopTime()) return; withSetup(s => startGameJ('pvp', 0, false, s)); },
    jSetup: v => { closeModal(); const f = window._jSetupFn; window._jSetupFn = null; if (f) f(v); },
    jAgain: () => { closeModal(); const mode = JG.mode, lv = JG.lv, mini = JG.mini; if (mini) startGameJ(mode, lv, true); else withSetup(s => startGameJ(mode, lv, false, s)); },
    jUndo: (v, b) => {
      if (!JG || JG.over || JG.busy || JG.undo <= 0 || !JG.hist.length) { shake(b); return; }
      // 컴퓨터랑 둘 때는 내 수까지 되돌림 (쉰 수는 같이 되돌림)
      const back1 = () => { const h = JG.hist.pop(); if (!h.pass) JG.moves.pop(); JG.st = h.st; JG.capW = h.capW; JG.capB = h.capB; };
      if (JG.mode === 'ai') { do back1(); while (JG.hist.length && JG.st.turn !== 'w'); } else back1();
      JG.undo--; JG.last = null; JG.sel = null; JG.targets = []; JG.hint = null; JG.bubble = null; Sound.play('lift'); sayJ('한 수 물렀어. 무르기 ' + JG.undo + '번 남았어'); rerenderJ();
    },
    jHint: async (v, b) => {
      if (!JG || JG.over || JG.busy || !canTouch()) { shake(b); return; }
      JG.busy = true; sayJ('힌트 찾는 중… 💡');
      const m = await aiAsk({ st: JG.st, level: 4, seed: 7 }, 'janggi'); JG.busy = false; if (!m) return;
      JG.hint = [m.from, m.to]; if (JG.mode === 'ai') JG.hinted = true; Sound.play('hint');
      sayJ(JG.mode === 'ai' ? '초록 점의 말을 초록 점으로! (힌트를 쓰면 끝까지 둔 별은 없어)' : '초록 점의 말을 초록 점으로!', 'good'); rerenderJ();
    },
    jPzHint: () => { if (!JG || JG.over) return; JG.hintUsed = true; JG.area = JG.pz.ans[0][0]; Sound.play('hint'); sayJ('초록 점의 말을 움직여 봐!', 'good'); redrawJ(); },
    jPzRetry: () => { if (JG) startPz(JG.kind, JG.list, JG.idx, JG.lessonIdx); },
    jLeave: () => {
      if (JG && !JG.over && (JG.mode === 'ai' || JG.mode === 'pvp') && JG.hist.length) { modal('<div class="big">🚪</div><h2>그만 둘까?</h2><p class="say">지금 판은 저장되지 않아.</p><div class="grid g2"><button class="btn white" data-a="closeModal">계속 두기</button><button class="btn pink" data-a="jLeaveYes" data-v="' + (JG.mode === 'ai' ? (JG.mini ? 'jMini' : 'jChars') : 'janggi') + '">나가기</button></div>'); return; }
      const back = !JG ? 'janggi' : JG.mode === 'lesson' ? 'jLessons' : JG.mode === 'pz' ? (JG.kind === 'lesson' ? 'jLessons' : JG.kind === 'practice' ? 'jPractice' : 'janggi') : JG.mode === 'ai' ? (JG.mini ? 'jMini' : 'jChars') : 'janggi';
      setJG(null); go(back);
    },
    jLeaveYes: v => { closeModal(); setJG(null); go(v); }
  });
  // 뒤로 버튼(topbar)으로 대국 중에 나갈 때도 묻기
  const goOld = ACT.go;
  ACT.go = (v, b, e) => { if (SCR === 'jboard' && JG && !JG.over && (JG.mode === 'ai' || JG.mode === 'pvp') && JG.hist.length && v !== 'jboard') { modal('<div class="big">🚪</div><h2>그만 둘까?</h2><p class="say">지금 판은 저장되지 않아.</p><div class="grid g2"><button class="btn white" data-a="closeModal">계속 두기</button><button class="btn pink" data-a="jLeaveYes" data-v="' + v + '">나가기</button></div>'); return; } goOld(v, b, e); };
  window.JanggiUI = { version: '1.0', press: sq => { if (canTouch()) pressPoint(sq, true); } };   // press: 시험용(점 하나 누르기)
})();
