/* =====================================================================
 * 바둑 섬 화면 (baduk-ui.js) v1.0 — 별정원 보드게임방
 * ---------------------------------------------------------------------
 * index.html(겉)의 도구(SCREENS, ACT, kid, Sound, modal, giveStars, theme, stoneSkin …)를 그대로 써요.
 * 규칙·계가·퍼즐은 baduk.js, 컴퓨터 생각은 baduk-worker.js에서 따로 계산.
 *  - 배우기 8단계, 따먹기 바둑(먼저 N개 따면 이김), 9줄·13줄 컴퓨터 친구, 같이 두기(9·13·19줄), 오늘의 퍼즐, 퍼즐 더 풀기
 *  - 아이는 흑(먼저 둠). 누르는 동안 반투명 돌이 보이고 떼면 놓임. '두 번 눌러 두기'를 켠 아이는 한 번 더 눌러 확정
 *  - 색은 모두 겉의 판 테마(theme)·돌 모양(stoneSkin)과 버튼 모양(.btn)을 따라서, 화면 개편 때 여기 색은 거의 안 고쳐도 돼요.
 * ===================================================================== */
(function () {
  'use strict';
  const B = window.Baduk;
  const CH_DESC = ['아무 데나 둬, 가끔 따내', '따낼 수 있으면 따내고 단수면 달아나', '짧게 여러 번 끝까지 둬 봐', '더 많이 끝까지 둬 봐', '가장 많이 둬 봐! 어른 도전용'];
  window.BG = null;
  let BG = null;
  const setBG = v => { BG = v; window.BG = v; };
  const A = () => DB.adult;
  const komiOf = handi => handi ? 0 : (A().bDum == null ? 6.5 : +A().bDum);
  const at = (x, y) => y * BG.st.n + x;

  /* ---------- 판 그리기 ---------- */
  const geo = n => { const S = n <= 9 ? 44 : n <= 13 ? 34 : 26, M = Math.round(S * 0.75); return { S, M, V: M * 2 + S * (n - 1) }; };
  function drawB() {
    const st = BG.st, n = st.n, { S, M, V } = geo(n), b = st.b, T = theme(), SK = stoneSkin(), R = S * 0.47;
    const X = p => M + (p % n) * S, Y = p => M + ((p / n) | 0) * S;
    const gr = (id, c) => '<radialGradient id="' + id + '" cx="35%" cy="30%" r="72%"><stop offset="0" stop-color="' + c[0] + '"/><stop offset=".6" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></radialGradient>';
    let s = '<svg viewBox="0 0 ' + V + ' ' + V + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="바둑판">';
    s += '<defs>' + gr('bgb', SK.b) + gr('bgw', SK.w) + '<linearGradient id="bwood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + T.omok[0] + '"/><stop offset=".5" stop-color="' + T.omok[1] + '"/><stop offset="1" stop-color="' + T.omok[2] + '"/></linearGradient></defs>';
    s += '<rect width="' + V + '" height="' + V + '" rx="18" fill="url(#bwood)"/>';
    let d = ''; for (let i = 0; i < n; i++) { const q = M + i * S; d += 'M' + M + ' ' + q + 'H' + (M + S * (n - 1)) + 'M' + q + ' ' + M + 'V' + (M + S * (n - 1)); }
    s += '<path d="' + d + '" stroke="' + T.line + '" stroke-width="1.6" fill="none" opacity=".85"/>';
    s += '<rect x="' + M + '" y="' + M + '" width="' + S * (n - 1) + '" height="' + S * (n - 1) + '" fill="none" stroke="' + T.ink + '" stroke-width="2.6"/>';
    B.starPoints(n).forEach(([x, y]) => { s += '<circle cx="' + (M + x * S) + '" cy="' + (M + y * S) + '" r="' + (S * 0.1) + '" fill="' + T.ink + '"/>'; });
    if (BG.ghost != null) { const gx = X(BG.ghost), gy = Y(BG.ghost); s += '<path d="M' + M + ' ' + gy + 'H' + (M + S * (n - 1)) + 'M' + gx + ' ' + M + 'V' + (M + S * (n - 1)) + '" stroke="#ff8a3d" stroke-width="3" opacity=".5"/>'; }
    // 계가: 집 칠하기
    const sc = BG.sc || (BG.phase === 'score' ? B.countScore(st, BG.dead, BG.komi) : null);
    if (sc) for (let p = 0; p < n * n; p++) { const o = sc.owner[p]; if (!o) continue; const w = S * 0.42; s += '<rect x="' + (X(p) - w / 2) + '" y="' + (Y(p) - w / 2) + '" width="' + w + '" height="' + w + '" rx="4" fill="' + (o === 1 ? '#1f8a4c' : '#2f6fe0') + '" opacity=".75"/>'; }
    // 숨구멍 풍선 (배우기 1단계)
    if (BG.libsFound) BG.libsFound.forEach(p => { s += '<text x="' + X(p) + '" y="' + (Y(p) + S * 0.22) + '" text-anchor="middle" font-size="' + (S * 0.62) + '">🎈</text>'; });
    if (BG.markP != null && b[BG.markP]) s += '<circle class="pulse" cx="' + X(BG.markP) + '" cy="' + Y(BG.markP) + '" r="' + (R + 5) + '" fill="#ffc83d" opacity=".75"/>';
    for (let p = 0; p < n * n; p++) {
      const v = b[p]; if (!v) continue;
      const cx = X(p), cy = Y(p), isNew = BG.newAt === p, dead = BG.phase === 'score' && BG.dead && BG.dead[p];
      s += '<g class="' + (isNew ? 'st-new' : '') + '" opacity="' + (dead ? .38 : 1) + '"><circle cx="' + (cx + 1.6) + '" cy="' + (cy + 2.4) + '" r="' + R + '" fill="rgba(60,30,0,.35)"/><circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="url(#bg' + (v === 1 ? 'b' : 'w') + ')"' + (v === 2 ? ' stroke="#b9b6ad" stroke-width="1"' : ' stroke="rgba(255,255,255,.35)" stroke-width="1"') + '/>' +
        (SK.face ? '<text x="' + cx + '" y="' + (cy + R * 0.38) + '" text-anchor="middle" font-size="' + (R * 1.05) + '">' + SK.face[v - 1] + '</text>' : '') + '</g>';
      if (dead) s += '<path d="M' + (cx - R * .5) + ' ' + (cy - R * .5) + 'L' + (cx + R * .5) + ' ' + (cy + R * .5) + 'M' + (cx + R * .5) + ' ' + (cy - R * .5) + 'L' + (cx - R * .5) + ' ' + (cy + R * .5) + '" stroke="#ff3b3b" stroke-width="3" stroke-linecap="round"/>';
    }
    if (BG.last != null && BG.last >= 0 && b[BG.last]) s += '<circle cx="' + X(BG.last) + '" cy="' + Y(BG.last) + '" r="' + (S * 0.13) + '" fill="' + (b[BG.last] === 1 ? '#ff8a3d' : '#ff5a5a') + '"/>';
    // 단수 알림: 내 돌이 단수면 남은 숨구멍에 빨간 점
    (BG.atari || []).forEach(p => { s += '<circle class="pulse" cx="' + X(p) + '" cy="' + Y(p) + '" r="' + (S * 0.2) + '" fill="#ff3b3b" opacity=".85"/>'; });
    if (BG.hint != null) s += '<circle class="pulse" cx="' + X(BG.hint) + '" cy="' + Y(BG.hint) + '" r="' + (R + 2) + '" fill="#ffc83d" opacity=".85"/>';
    if (BG.area != null) s += '<rect class="pulse" x="' + (X(BG.area) - S * 1.5) + '" y="' + (Y(BG.area) - S * 1.5) + '" width="' + S * 3 + '" height="' + S * 3 + '" rx="14" fill="#ffc83d" opacity=".45"/>';
    if (BG.best != null) s += '<circle cx="' + X(BG.best) + '" cy="' + Y(BG.best) + '" r="' + (R + 6) + '" fill="none" stroke="#2fbf71" stroke-width="5"/><text x="' + X(BG.best) + '" y="' + (Y(BG.best) - R - 8) + '" text-anchor="middle" font-size="' + (S * 0.5) + '">⭐</text>';
    const gh = BG.pending != null ? BG.pending : BG.ghost;
    if (gh != null && !b[gh]) { const col = BG.mode === 'pvp' ? st.turn : 1; s += '<circle cx="' + X(gh) + '" cy="' + Y(gh) + '" r="' + R + '" fill="url(#bg' + (col === 1 ? 'b' : 'w') + ')" opacity="' + (BG.pending != null ? .75 : .5) + '"' + (BG.pending != null ? ' class="pulse"' : '') + '/>'; }
    if (BG.bounce != null) s += '<g class="st-bounce"><circle cx="' + X(BG.bounce) + '" cy="' + Y(BG.bounce) + '" r="' + R + '" fill="url(#bg' + (BG.mode === 'pvp' ? (st.turn === 1 ? 'b' : 'w') : 'b') + ')"/></g>';
    if (BG.bubble) s += '<g class="pop"><rect x="' + (V / 2 - 90) + '" y="' + (V / 2 - 32) + '" width="180" height="64" rx="32" fill="' + (BG.bubble === '단수!' ? '#ff3b3b' : '#3a8cff') + '" opacity=".92"/><text x="' + V / 2 + '" y="' + (V / 2 + 12) + '" text-anchor="middle" font-size="34" font-weight="900" fill="#fff">' + BG.bubble + '</text></g>';
    return s + '</svg>';
  }
  function redrawB() { const bw = document.getElementById('dbw'); if (!bw) return; bw.innerHTML = drawB(); bw.style.setProperty('--edge', theme().edge); BG.newAt = null; BG.bounce = null; }
  function sayB(t, cls) { BG.say = t; BG.sayCls = cls || ''; const el = document.getElementById('bub'); if (el) { el.textContent = t; el.className = 'bub ' + (cls || ''); } }
  function rerenderB() { const y = scrollY; render(); scrollTo(0, y); }
  function flash(word) { BG.bubble = word; redrawB(); clearTimeout(flash.t); flash.t = setTimeout(() => { if (BG && BG.bubble === word) { BG.bubble = null; redrawB(); } }, 1000); }

  /* ---------- 손가락 ---------- */
  function bindB(bw) {
    if (!bw || bw._bound) return; bw._bound = true;
    const pt = e => {
      const svg = bw.querySelector('svg'); if (!svg || !BG) return null; const n = BG.st.n, { S, M, V } = geo(n), r = svg.getBoundingClientRect();
      const vx = (e.clientX - r.left) / r.width * V, vy = (e.clientY - r.top) / r.height * V, x = Math.round((vx - M) / S), y = Math.round((vy - M) / S);
      if (x < 0 || y < 0 || x >= n || y >= n) return null; if (Math.hypot(vx - (M + x * S), vy - (M + y * S)) > S * .72) return null; return y * n + x;
    };
    let down = false;
    bw.addEventListener('pointerdown', e => { if (!canTouch()) return; down = true; try { bw.setPointerCapture(e.pointerId); } catch (x) { } setGhost(pt(e)); });
    bw.addEventListener('pointermove', e => { if (!down) return; const p = pt(e); if (p !== BG.ghost) setGhost(p); });
    bw.addEventListener('pointerup', e => { if (!down) return; down = false; const p = pt(e) != null ? pt(e) : BG.ghost; BG.ghost = null; if (p == null) { redrawB(); return; } tapPoint(p); });
    bw.addEventListener('pointercancel', () => { down = false; if (BG) { BG.ghost = null; redrawB(); } });
  }
  function setGhost(p) {
    if (BG.phase === 'score' || BG.mode === 'libs') { BG.ghost = null; return; }
    if (p != null && BG.st.b[p]) p = null; const ch = p !== BG.ghost; BG.ghost = p; if (ch) { if (p != null) Sound.play('lift'); redrawB(); }
  }
  function canTouch() { if (!BG || BG.busy) return false; if (BG.phase === 'score') return true; if (BG.over) return false; if (BG.mode === 'ai') return BG.st.turn === 1; return true; }
  function tapPoint(p) {
    if (BG.phase === 'score') { if (BG.st.b[p]) { BG.dead = B.toggleDead(BG.st, BG.dead, p); Sound.play('tap'); redrawB(); updateScoreSay(); } return; }
    if (BG.mode === 'libs') return libsTap(p);
    if (BG.st.b[p]) { redrawB(); return; }
    if (kid().set.confirm) {
      if (BG.pending === p) { BG.pending = null; place(p); return; }
      BG.pending = p; rerenderB(); return;
    }
    place(p);
  }

  /* ---------- 두기 ---------- */
  function place(p) {
    BG.pending = null; BG.hint = null; BG.area = null;
    if (BG.mode === 'pz') return puzzleTap(p);
    const t = B.tryPlay(BG.st, p);
    if (!t.st) { BG.bounce = p; Sound.play('no'); buzz(30); sayB(B.reason(t.why), 'warn'); redrawB(); return; }
    apply(t, p, true);
    afterMove();
  }
  function apply(t, p, mine) {
    BG.hist.push({ st: BG.st }); BG.st = Object.assign(t.st, { komi: BG.komi }); BG.last = p; BG.newAt = p;
    if (p >= 0) Sound.play(mine ? 'stone' : 'stone2');
    if (t.captured && t.captured.length) { Sound.play('capture', 90); buzz([10, 30, 10]); if (BG.st.ko >= 0) setTimeout(() => flash('패!'), 120); }
    BG.moves.push({ p, c: 3 - BG.st.turn, cap: t.captured ? t.captured.length : 0, n: BG.hist.length });
    markAtari();
  }
  function markAtari() {
    // 도움을 켠 아이: 내(흑) 돌이 단수면 남은 숨구멍에 빨간 점 + 소리
    const k = kid(); BG.atari = [];
    if (!k.set.helper || A().bAtari === false || BG.mode === 'pz') return;
    const me = BG.mode === 'pvp' ? BG.st.turn : 1;
    const gs = B.atariGroups(BG.st.b, BG.st.n, me); if (!gs.length) return;
    BG.atari = gs.map(g => g.libs[0]);
    Sound.play('atari', 220);
  }
  function afterMove() {
    if (checkEnd()) return;
    if (BG.atari.length) { flash('단수!'); sayB('단수야! 빨간 점이 마지막 숨구멍이야. 늘어서 달아나 봐', 'warn'); }
    if (BG.mode === 'pvp') { if (!BG.atari.length) sayB((BG.st.turn === 1 ? '흑' : '백') + ' 차례'); rerenderB(); return; }
    if (BG.st.turn === 2) { BG.busy = true; rerenderB(); aiTurnB(); }
  }
  function checkEnd() {
    const w = B.capWinner(BG.st); if (w) { endB(w, null); return true; }
    if (BG.st.passes >= 2) { startScoring(); return true; }
    return false;
  }
  async function aiTurnB() {
    const t0 = Date.now(), tick = setInterval(() => Sound.play('think'), 700);
    const m = await aiAsk({ st: BG.st, level: BG.lv, seed: Date.now() & 0x7fffffff, komi: BG.komi }, 'baduk');
    await new Promise(r => setTimeout(r, Math.max(0, 600 - (Date.now() - t0))));
    clearInterval(tick);
    if (!BG || BG.mode !== 'ai' || SCR !== 'bboard') return;
    BG.busy = false;
    const p = m == null ? -1 : m;
    const t = B.tryPlay(BG.st, p); if (!t.st) { apply(B.tryPlay(BG.st, -1), -1, false); } else apply(t, p, false);
    const nm = CHARS[BG.lv - 1].name.split(' ').pop();
    if (checkEnd()) return;
    if (p < 0) { Sound.play('tap'); sayB(nm + ': 나는 쉴게. 너도 쉬면 집을 세어 볼 거야'); }
    else if (BG.atari.length) { flash('단수!'); sayB(nm + ': 단수야! 빨간 점을 봐', 'warn'); }
    else sayB(nm + ': ' + (t.captured && t.captured.length ? '앗, 돌 ' + t.captured.length + '개 땄다!' : ['네 차례야', '여기 둘래', '음, 여기!'][Math.floor(Math.random() * 3)]), '');
    rerenderB();
  }

  /* ---------- 계가 ---------- */
  function startScoring() {
    BG.phase = 'score'; BG.busy = true; sayB('집을 세는 중… 🧮'); rerenderB();
    setTimeout(() => {
      BG.dead = B.guessDead(BG.st, 7); BG.busy = false;
      updateScoreSay(); rerenderB();
    }, 60);
  }
  function updateScoreSay() { const sc = B.countScore(BG.st, BG.dead, BG.komi); sayB('흐린 돌은 잡힌 돌이야. 잘못됐으면 돌을 눌러서 고쳐 줘. 지금 흑 ' + sc.black + ' · 백 ' + sc.white); }
  function finishScore() {
    const sc = B.countScore(BG.st, BG.dead, BG.komi); BG.sc = sc; BG.phase = 'done';
    // 숫자가 하나씩 올라가는 소리
    let k = 0; const n = Math.min(12, Math.round(sc.black / 3)); const iv = setInterval(() => { Sound.play('tick'); if (++k >= n) clearInterval(iv); }, 70);
    setTimeout(() => endB(sc.winner, sc), n * 70 + 200);
  }

  function endB(winner, sc) {
    BG.over = true; BG.busy = false;
    const k = kid(), bd = k.baduk;
    const mine = BG.moves.filter(m => m.c === 1 && m.cap > 0).sort((a, b) => b.cap - a.cap)[0];
    BG.best = mine ? mine.p : null; redrawB();
    const why = sc ? '<p class="muted">흑: 집 ' + sc.terr[1] + ' + 딴 돌 ' + (sc.caps[1] + sc.deadBy[1]) + ' = ' + sc.black + '<br>백: 집 ' + sc.terr[2] + ' + 딴 돌 ' + (sc.caps[2] + sc.deadBy[2]) + (sc.komi ? ' + 덤 ' + sc.komi : '') + ' = ' + sc.white + '</p>'
      : '<p class="muted">돌 ' + BG.st.target + '개를 먼저 땄어! (흑 ' + BG.st.caps[1] + ' · 백 ' + BG.st.caps[2] + ')</p>';
    let big, title, line = '', stars = 0, extra = '';
    if (BG.mode === 'ai') {
      bd.played++; if (bd.games.day !== today()) bd.games = { day: today(), n: 0 };
      const cn = CHARS[BG.lv - 1].name, key = BG.cap ? 'cap' : String(BG.st.n);
      bd.beaten[key] = bd.beaten[key] || {};
      if (winner === 1) {
        bd.wins++; Sound.play('lvl', 300); confetti(); big = '🏆'; title = '이겼다!';
        if (!bd.beaten[key][BG.lv] && !BG.handi) { bd.beaten[key][BG.lv] = today(); stars += 3; extra = '<p class="say">🏅 ' + esc(cn) + ' 첫 승리 도장! (' + (BG.cap ? '따먹기' : BG.st.n + '줄') + ')' + (BG.lv < (BG.cap ? 3 : 5) ? '<br>다음 친구 ' + CHARS[BG.lv].face + ' 가 열렸어!' : '') + (key === '9' && BG.lv === 3 ? '<br>✨ 13줄 바둑이 열렸어!' : '') + '</p>'; Sound.play('stamp', 800); }
      } else if (winner === 2) { Sound.play('end', 300); big = CHARS[BG.lv - 1].face; title = '아쉽다! 한 판 더?'; }
      else { Sound.play('end', 300); big = '🤝'; title = '비겼어!'; }
      if (!BG.hinted && bd.games.n < GAMES_STAR_PER_DAY) { bd.games.n++; stars += 1; line = '끝까지 둔 별'; } else if (BG.hinted) line = '힌트를 쓰면 끝까지 둔 별은 없어';
    } else { Sound.play('end', 300); confetti(); big = winner ? (winner === 1 ? '⚫' : '⚪') : '🤝'; title = winner ? (winner === 1 ? '흑' : '백') + ' 승리!' : '비겼어!'; }
    save();
    const praise = mine ? '<p class="say">⭐ 가장 잘한 수: ' + mine.n + '번째 수 · 돌 ' + mine.cap + '개 따내기</p>' : '';
    const back = BG.mode === 'ai' ? (BG.cap ? 'bCap' : 'bChars') : 'baduk';
    setTimeout(() => {
      const got = stars ? giveStars(stars) : 0;
      modal('<div class="big">' + big + '</div><h2>' + title + '</h2>' + why + praise + extra + (got ? '<div class="starline">+' + got + ' ⭐</div>' : (line ? '<p class="muted">' + line + '</p>' : '')) +
        (timeOver() ? '<p class="say">⏰ 오늘 게임 시간을 다 썼어. 내일 또 하자!</p>' : '') +
        '<div class="grid g2" style="margin-top:12px"><button class="btn white" data-a="seeBoard">판 보기</button>' + (timeOver() ? '<button class="btn" data-a="go" data-v="map">섬 지도로</button>' : '<button class="btn green" data-a="bAgain">한 판 더!</button>') + '</div>' +
        '<button class="btn white wide" style="margin-top:10px" data-a="go" data-v="' + back + '">' + (back === 'baduk' ? '바둑 섬으로' : '다른 친구 고르기') + '</button>');
    }, 700);
  }

  /* ---------- 퍼즐·배우기 ---------- */
  function startPz(kind, list, idx, lessonIdx) {
    const pz = list[idx]; if (!pz) { toast('문제를 못 만들었어. 다시 눌러 줘'); return; }
    const isLibs = pz.kind === 'libs';
    setBG({ mode: isLibs ? 'libs' : 'pz', kind, list, idx, lessonIdx, pz, st: Object.assign({}, pz.st, { komi: 0 }), komi: 0, tries: 0, hintUsed: false, over: false, hist: [], moves: [], atari: [], markP: pz.mark != null && pz.mark >= 0 ? pz.mark : null, libsFound: isLibs ? [] : null, say: pz.say, sayCls: '' });
    go('bboard');
  }
  function libsTap(p) {
    const ans = BG.pz.ans.map(a => a[0]);
    if (BG.libsFound.includes(p)) return;
    if (!ans.includes(p)) { BG.bounce = p; Sound.play('no'); sayB(BG.st.b[p] ? '돌이 아니라 돌 옆 빈 점을 눌러 봐' : '거긴 반짝이는 돌과 붙어 있지 않아', 'warn'); redrawB(); return; }
    BG.libsFound.push(p); Sound.play('star'); const left = ans.length - BG.libsFound.length;
    sayB(left ? '숨구멍 찾았다! ' + left + '개 남았어 🎈' : '숨구멍 ' + ans.length + '개를 다 찾았어! 🎉', 'good'); redrawB();
    if (!left) { BG.over = true; setTimeout(() => pzDone(true), 900); }
  }
  function puzzleTap(p) {
    BG.tries++;
    const t = B.tryPlay(BG.st, p);
    if (!t.st) { BG.bounce = p; Sound.play('no'); sayB(B.reason(t.why), 'warn'); redrawB(); return; }
    if (BG.pz.ans.some(a => a[0] === p)) {
      apply(t, p, true); BG.over = true; BG.atari = [];
      const first = BG.tries === 1 && !BG.hintUsed; Sound.play(first ? 'first' : 'ok', 180);
      sayB(first ? '정답! 한 번에 맞혔어 ✨' : '정답! 잘했어 👍', 'good'); rerenderB();
      setTimeout(() => pzDone(first), 1100);
    } else {
      BG.bounce = p; Sound.play('no'); buzz(30);
      if (BG.tries >= 2) { BG.area = BG.pz.ans[0][0]; sayB('아깝다! 노란 곳 근처를 잘 봐', 'warn'); }
      else { const ty = BG.pz.type; sayB(ty === 'capture' ? '그 수로는 따낼 수 없어. 숨구멍을 세어 봐!' : ty === 'escape' ? '그러면 아직 잡힐 수 있어. 다시!' : ty === 'life' ? '그러면 눈이 두 개가 안 돼. 다시!' : ty === 'kill' ? '그러면 백이 두 눈을 만들어. 다시!' : ty === 'ladder' ? '반대쪽에서 단수를 쳐 봐!' : '다시 해 볼까?', 'warn'); }
      redrawB();
    }
  }
  function pzDone(first) {
    const k = kid(), bd = k.baduk;
    if (BG.kind === 'daily') {
      const d = bd.daily; d.done[BG.idx] = true; d.first[BG.idx] = first;
      const got = giveStars(1); d.got = (d.got || 0) + got; save();
      const nx = d.done.indexOf(false);
      if (nx >= 0) { toast('+' + got + '⭐ 다음 문제!'); startPz('daily', BG.list, nx); return; }
      let msg = '';
      if (d.first.every(Boolean) && !d.bonus) { d.bonus = true; d.got += giveStars(1); if (bd.pz < 5) { bd.pz++; msg = '<p class="say">🎉 세 문제 모두 한 번에! 퍼즐 레벨 ' + bd.pz + '로 올라갔어</p>'; Sound.play('lvl', 300); } }
      save(); confetti(); Sound.play('end');
      modal('<div class="big">🧩</div><h2>오늘의 바둑 퍼즐 끝!</h2>' + msg + '<div class="starline">오늘 퍼즐로 모은 별 ⭐ ' + (d.got || 0) + '</div>' + (d.first.every(Boolean) ? '' : '<p class="muted">세 문제를 모두 한 번에 맞히면 ⭐1 더, 퍼즐 레벨도 올라가</p>') + '<button class="btn green wide" data-a="go" data-v="baduk">바둑 섬으로</button>');
    } else if (BG.kind === 'lesson') {
      if (BG.idx < BG.list.length - 1) { startPz('lesson', BG.list, BG.idx + 1, BG.lessonIdx); return; }
      lessonComplete(BG.lessonIdx);
    } else { bd.practice++; save(); startPz('practice', [B.genPuzzle(BG.pz.type, Date.now() & 0xffffff, 3)], 0); }
  }
  function lessonComplete(li) {
    const k = kid(), bd = k.baduk, L = B.LESSONS[li];
    let got = 0; if (!bd.lessons[L.id]) { bd.lessons[L.id] = today(); got = giveStars(2); }
    save(); Sound.play('badge'); confetti();
    const next = B.LESSONS[li + 1];
    modal('<div class="big">' + L.icon + '</div><h2>' + esc(L.title) + ' 완료!</h2>' + (got ? '<div class="starline">+' + got + ' ⭐</div>' : '') +
      (li === 3 ? '<p class="say">🎉 따먹기 바둑이 열렸어! 돌 ' + (A().bCap || 3) + '개를 먼저 따면 이겨</p>' : '') + (next ? '<p class="say">다음: ' + next.icon + ' ' + esc(next.title) + '</p>' : '<p class="say">배우기를 다 끝냈어! 이제 9줄 바둑으로 컴퓨터 친구랑 둬 봐 🤖</p>') +
      '<div class="grid g2"><button class="btn white" data-a="go" data-v="bLessons">목록</button>' + (next ? '<button class="btn green" data-a="bLesson" data-v="' + (li + 1) + '">다음 단계</button>' : '<button class="btn blue" data-a="go" data-v="bChars">대국하러</button>') + '</div>');
  }

  /* ---------- 열림 조건 ---------- */
  const done = id => !!kid().baduk.lessons[id];
  const capOpen = () => DB.adult.unlockAll || done('b4');
  const nineOpen = () => DB.adult.unlockAll || B.LESSONS.every(L => done(L.id));
  const thirteenOpen = () => DB.adult.unlockAll || !!((kid().baduk.beaten['9'] || {})[3]);

  /* ---------- 화면들 ---------- */
  SCREENS.baduk = function () {
    const k = kid(), bd = k.baduk, ld = Object.keys(bd.lessons).length, dl = badukDailyLeft(), co = capOpen(), no = nineOpen();
    const won = key => Object.keys(bd.beaten[key] || {}).length;
    return topbar('⚪ 바둑 섬', 'map', '집을 더 많이 지으면 이겨') + '<div class="grid menu">' +
      '<button class="btn green" data-a="go" data-v="bLessons"><span class="icon">📘</span><span>배우기<small>' + ld + ' / ' + B.LESSONS.length + ' 단계 · 숨구멍부터</small></span></button>' +
      '<button class="btn" data-a="bDaily"><span class="icon">🧩</span><span>오늘의 퍼즐<small>' + (dl ? '남은 문제 ' + dl + '개 · 레벨 ' + bd.pz : '오늘 퍼즐 끝! 내일 또 나와') + '</small></span>' + (dl ? '<span class="badge">' + dl + '</span>' : '') + '</button>' +
      '<button class="btn' + (co ? ' pink' : ' gray lock') + '" data-a="' + (co ? 'go' : 'bLockCap') + '" data-v="bCap"><span class="icon">✋</span><span>따먹기 바둑<small>' + (co ? '돌 ' + (A().bCap || 3) + '개를 먼저 따면 이겨 · 이긴 친구 ' + won('cap') + '명' : '배우기 4단계까지 끝내면 열려') + '</small></span></button>' +
      '<button class="btn' + (no ? ' blue' : ' gray lock') + '" data-a="' + (no ? 'go' : 'bLockNine') + '" data-v="bChars"><span class="icon">🤖</span><span>컴퓨터랑 두기<small>' + (no ? '9줄' + (thirteenOpen() ? '·13줄' : '') + ' · 이긴 친구 ' + (won('9') + won('13')) + '명' : '배우기를 다 끝내면 열려') + '</small></span></button>' +
      '<button class="btn white" data-a="bPvpPick"><span class="icon">👫</span><span>같이 두기<small>한 기기로 둘이서 · 9·13·19줄</small></span></button>' +
      '<button class="btn white" data-a="go" data-v="bPractice"><span class="icon">🔁</span><span>퍼즐 더 풀기<small>별은 없고 연습만</small></span></button></div>';
  };
  SCREENS.bLessons = function () {
    const bd = kid().baduk;
    return topbar('📘 바둑 배우기', 'baduk', '하나씩 차례로 열려') + '<div class="grid">' + B.LESSONS.map((L, i) => {
      const d = bd.lessons[L.id], open = i === 0 || bd.lessons[B.LESSONS[i - 1].id] || DB.adult.unlockAll;
      return '<button class="btn ' + (d ? 'green' : open ? '' : 'gray lock') + ' wide" style="justify-content:flex-start;min-height:68px" data-a="' + (open ? 'bLesson' : 'locked') + '" data-v="' + i + '"><span class="icon">' + L.icon + '</span><span style="flex:1;text-align:left">' + (i + 1) + '단계 · ' + esc(L.title) + '</span><span>' + (d ? '✅' : open ? '▶️' : '🔒') + '</span></button>';
    }).join('') + '</div>';
  };
  function charGrid(key, maxLv, act) {
    const bt = kid().baduk.beaten[key] || {};
    return '<div class="grid g2">' + CHARS.slice(0, maxLv).map((c, i) => {
      const open = i === 0 || bt[CHARS[i - 1].lv] || DB.adult.unlockAll, won = bt[c.lv];
      return '<button class="btn ch' + (open ? '' : ' lock') + '" data-a="' + (open ? act : 'locked') + '" data-v="' + c.lv + '">' + (won ? '<span class="stamp">🏅</span>' : '') + '<span class="face">' + (open ? c.face : '❔') + '</span><span class="nm">' + (open ? c.name : '???') + '</span><span class="lv">' + '★'.repeat(c.lv) + '☆'.repeat(5 - c.lv) + '</span><span class="lv">' + (open ? CH_DESC[i] : '앞 친구를 이기면 열려') + '</span></button>';
    }).join('') + '</div>';
  }
  SCREENS.bChars = function () {
    const n = SARG === '13' && thirteenOpen() ? 13 : 9;
    const tabs = '<div class="seg" style="margin-bottom:12px"><button class="btn' + (n === 9 ? ' on' : '') + '" data-a="go" data-v="bChars:9">9줄</button><button class="btn' + (n === 13 ? ' on' : '') + (thirteenOpen() ? '' : ' lock') + '" data-a="' + (thirteenOpen() ? 'go' : 'bLock13') + '" data-v="bChars:13">13줄' + (thirteenOpen() ? '' : ' 🔒') + '</button></div>';
    return topbar('🤖 누구랑 둘까?', 'baduk', n + '줄 · 이기면 다음 친구가 열려' + (A().bHandi >= 2 ? ' · 내가 ' + A().bHandi + '점 먼저 놓고 시작' : '')) + tabs + charGrid(String(n), 5, n === 13 ? 'bVsai13' : 'bVsai9') +
      (n === 13 ? '<p class="muted center" style="margin-top:12px">13줄은 계산이 오래 걸려서 박사와 마루가 비슷한 힘이야</p>' : '');
  };
  SCREENS.bCap = function () {
    return topbar('✋ 따먹기 바둑', 'baduk', '돌 ' + (A().bCap || 3) + '개를 먼저 따면 이겨') + charGrid('cap', 3, 'bCapGo') + '<p class="muted center" style="margin-top:14px">집 세기 없이 따내기만! 단수를 잘 보면 이길 수 있어</p>';
  };
  SCREENS.bPractice = function () {
    return topbar('🔁 바둑 퍼즐 더 풀기', 'baduk', '별은 없지만 실력이 쑥쑥') + '<div class="grid">' + ['capture', 'escape', 'life', 'kill'].map((t, i) => '<button class="btn ' + ['green', '', 'blue', 'pink'][i] + ' wide" style="justify-content:flex-start" data-a="bPracticeGo" data-v="' + t + '"><span class="icon">' + ['✋', '🏃', '👀', '🎯'][i] + '</span><span>' + B.PZ_INFO[t].title + '</span></button>').join('') + '</div>';
  };
  SCREENS.bboard = function () {
    if (!BG) return SCREENS.baduk();
    let face = '🦉', title, back;
    if (BG.mode === 'ai') { face = CHARS[BG.lv - 1].face; title = BG.cap ? '✋ 따먹기 바둑' : '⚪ ' + BG.st.n + '줄 바둑'; back = BG.cap ? 'bCap' : 'bChars'; }
    else if (BG.mode === 'pvp') { face = '👫'; title = '👫 같이 두기 ' + BG.st.n + '줄'; back = 'baduk'; }
    else { title = BG.kind === 'daily' ? '🧩 오늘의 퍼즐 ' + (BG.idx + 1) + '/3' : BG.kind === 'lesson' ? B.LESSONS[BG.lessonIdx].icon + ' ' + B.LESSONS[BG.lessonIdx].title : '🔁 ' + (BG.pz.title || '퍼즐'); back = BG.kind === 'lesson' ? 'bLessons' : BG.kind === 'practice' ? 'bPractice' : 'baduk'; }
    const who = '<div class="who"><span class="av' + (BG.busy ? ' think' : '') + '">' + face + '</span><div class="bub ' + BG.sayCls + '" id="bub">' + esc(BG.busy && BG.phase !== 'score' ? '음… 생각 중 💭' : BG.say) + '</div></div>';
    const steps = (BG.mode === 'pz' || BG.mode === 'libs') && BG.kind !== 'practice' ? '<div class="lessonstep">' + BG.list.map((_, i) => '<i class="' + (i < BG.idx ? 'on' : i === BG.idx ? 'now' : '') + '"></i>').join('') + '</div>' : '';
    let turn = '';
    if (BG.mode === 'ai' || BG.mode === 'pvp') {
      const st = BG.st, capTxt = '딴 돌 흑 ' + st.caps[1] + ' · 백 ' + st.caps[2] + (BG.cap ? ' (먼저 ' + st.target + '개)' : '');
      turn = '<div class="turn">' + (BG.phase === 'score' ? '🧮 집 세기' : BG.over ? '' : '<span class="dot ' + (st.turn === 1 ? 'b' : 'w') + '"></span> ' + (BG.mode === 'pvp' ? (st.turn === 1 ? '흑' : '백') + ' 차례' : st.turn === 1 ? '내 차례 (흑)' : '상대 차례')) + ' · ' + capTxt + '</div>';
    } else if (!BG.over) turn = '<div class="turn"><span class="dot b"></span> 흑 차례' + (BG.pz.title ? ' · ' + esc(BG.pz.title) : '') + '</div>';
    const pend = BG.pending != null ? '<div class="confirm"><button class="btn white" data-a="bCancelPend">다른 곳</button><button class="btn green" data-a="bConfirmPend">✔ 여기 둘래요</button></div>' : '';
    const snd = '<button class="btn white" data-a="sound" data-sfx="none"><span class="icon">' + (Sound.on() ? '🔊' : '🔇') + '</span>소리</button>', leave = '<button class="btn white" data-a="bLeave"><span class="icon">🚪</span>나가기</button>';
    let bar;
    if (BG.phase === 'score') bar = '<div class="bar" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button class="btn white" data-a="bResume"><span class="icon">↩️</span>더 둘래</button><button class="btn green" data-a="bScoreOk"' + (BG.busy ? ' disabled' : '') + '><span class="icon">🧮</span>다 됐어, 세기!</button></div>';
    else if (BG.mode === 'pz' || BG.mode === 'libs') bar = '<div class="bar"><button class="btn white" data-a="bPzHint"' + (BG.mode === 'libs' ? ' disabled' : '') + '><span class="icon">💡</span>힌트</button><button class="btn white" data-a="bPzRetry"><span class="icon">🔄</span>처음부터</button>' + snd + leave + '</div>';
    else bar = '<div class="bar" style="grid-template-columns:repeat(5,minmax(0,1fr))"><button class="btn white" data-a="bUndo"' + (BG.undo <= 0 || BG.over || !BG.hist.length ? ' disabled' : '') + '><span class="icon">↩️</span>무르기 ' + BG.undo + '</button><button class="btn white" data-a="bHint"' + (BG.over || BG.cap ? ' disabled' : '') + '><span class="icon">💡</span>힌트</button><button class="btn white" data-a="bPass"' + (BG.over || BG.cap ? ' disabled' : '') + '><span class="icon">✋</span>쉬기</button>' + snd + leave + '</div>';
    return topbar(title, back) + '<div class="play">' + who + steps + turn + '<div class="boardwrap" id="dbw">' + drawB() + '</div>' + pend + bar + '</div>';
  };
  SCREENS.bboard.after = function () {
    const bw = document.getElementById('dbw'); bindB(bw); if (bw) bw.style.setProperty('--edge', theme().edge);
    if (BG) { BG.newAt = null; BG.bounce = null; }
    startTicker();
    try { window.AppDrawerButton && window.AppDrawerButton.hide(); } catch (e) { }
  };

  function startGameB(mode, lv, n, cap) {
    const handi = mode === 'ai' && !cap && A().bHandi >= 2 ? +A().bHandi : 0, komi = cap ? 0 : komiOf(handi);
    const st = Object.assign(B.start(n, { mode: cap ? 'cap' : 'go', target: +(A().bCap || 3), handi }), { komi });
    const nm = mode === 'ai' ? CHARS[lv - 1].name.split(' ').pop() : '';
    setBG({ mode, lv, cap: !!cap, st, komi, handi, hist: [], undo: A().bUndo == null ? 3 : +A().bUndo, hinted: false, over: false, busy: false, pending: null, ghost: null, last: null, atari: [], moves: [], phase: 'play',
      say: mode === 'ai' ? nm + ': 잘 부탁해! ' + (handi ? '너는 흑, ' + handi + '점 먼저 놓았으니 내가 먼저 둘게' : '너는 흑, 먼저 둬') : '흑 먼저! 한 번씩 번갈아 둬', sayCls: '' });
    go('bboard');
    if (handi && mode === 'ai') { BG.busy = true; setTimeout(() => { if (BG && BG.st.turn === 2) aiTurnB(); }, 400); }
  }
  const stopTime = () => { if (timeOver()) { toast('⏰ 오늘 게임 시간을 다 썼어'); return true; } return false; };

  Object.assign(ACT, {
    bLesson: v => { closeModal(); const i = +v, L = B.LESSONS[i];
      modal('<div class="big">' + L.icon + '</div><h2>' + (i + 1) + '단계 · ' + esc(L.title) + '</h2>' + L.intro.map(t => '<p class="say">🦉 ' + esc(t) + '</p>').join('') + '<button class="btn green wide" data-a="bLessonGo" data-v="' + i + '">해 볼래!</button>'); },
    bLessonGo: v => { closeModal(); const i = +v, list = B.LESSONS[i].items.map((_, k) => B.lessonItem(i, k)).filter(Boolean); startPz('lesson', list, 0, i); },
    bDaily: () => { const bd = kid().baduk; if (!bd.daily || bd.daily.day !== today()) { bd.daily = { day: today(), done: [false, false, false], first: [false, false, false], bonus: false }; save(); }
      const idx = bd.daily.done.indexOf(false); if (idx < 0) { toast('오늘 바둑 퍼즐은 다 풀었어! 내일 새 문제가 나와 🌙'); return; } if (stopTime()) return;
      toast('문제 준비 중… 🧩', 900); setTimeout(() => startPz('daily', B.dailySet(today(), kid().id, bd.pz), idx), 30); },
    bPracticeGo: v => { if (stopTime()) return; startPz('practice', [B.genPuzzle(v, Date.now() & 0xffffff, 3)], 0); },
    bLockCap: (v, b) => { shake(b); toast('배우기 4단계(이어 붙이기)까지 끝내면 열려!'); },
    bLockNine: (v, b) => { shake(b); toast('배우기 8단계를 다 끝내면 열려!'); },
    bLock13: (v, b) => { shake(b); toast('9줄에서 여우 꾀돌이를 이기면 13줄이 열려!'); },
    bVsai9: v => { if (stopTime()) return; startGameB('ai', +v, 9, false); },
    bVsai13: v => { if (stopTime()) return; startGameB('ai', +v, 13, false); },
    bCapGo: v => { if (stopTime()) return; startGameB('ai', +v, 9, true); },
    bPvpPick: () => { if (stopTime()) return; modal('<div class="big">👫</div><h2>판 크기 고르기</h2><p class="say">처음이면 9줄이 좋아</p><div class="grid g3">' + [9, 13, 19].map(n => '<button class="btn ' + (n === 9 ? 'green' : 'white') + '" data-a="bPvp" data-v="' + n + '" style="font-size:20px">' + n + '줄</button>').join('') + '</div><button class="btn pink wide" style="margin-top:10px" data-a="bPvpCap">✋ 따먹기로 둘래</button>'); },
    bPvp: v => { closeModal(); startGameB('pvp', 0, +v, false); },
    bPvpCap: () => { closeModal(); startGameB('pvp', 0, 9, true); },
    bAgain: () => { closeModal(); startGameB(BG.mode, BG.lv, BG.st.n, BG.cap); },
    bCancelPend: () => { if (BG) { BG.pending = null; rerenderB(); } },
    bConfirmPend: () => { if (BG && BG.pending != null) { const p = BG.pending; BG.pending = null; place(p); } },
    bPass: (v, b) => {
      if (!BG || BG.over || BG.busy || !canTouch() || BG.cap) { shake(b); return; }
      modal('<div class="big">✋</div><h2>한 수 쉴까?</h2><p class="say">둘 곳이 더 없을 때 쉬어. 둘 다 쉬면 집을 세.</p><div class="grid g2"><button class="btn white" data-a="closeModal">계속 둘래</button><button class="btn green" data-a="bPassYes">쉴래</button></div>');
    },
    bPassYes: () => { closeModal(); if (!BG) return; apply(B.tryPlay(BG.st, -1), -1, true); Sound.play('tap'); sayB('한 수 쉬었어'); afterMove(); if (!BG.over && BG.phase !== 'score') rerenderB(); },
    bResume: () => { if (!BG) return; BG.phase = 'play'; BG.dead = null; BG.st = Object.assign({}, BG.st, { passes: 0 }); sayB('더 두자! ' + (BG.st.turn === 1 ? '흑' : '백') + ' 차례'); rerenderB(); if (BG.mode === 'ai' && BG.st.turn === 2) { BG.busy = true; aiTurnB(); } },
    bScoreOk: () => { if (BG && BG.phase === 'score' && !BG.busy) finishScore(); },
    bUndo: (v, b) => {
      if (!BG || BG.over || BG.busy || BG.undo <= 0 || !BG.hist.length) { shake(b); return; }
      const back1 = () => { const h = BG.hist.pop(); BG.moves.pop(); BG.st = h.st; };
      if (BG.mode === 'ai') { do back1(); while (BG.hist.length && BG.st.turn !== 1); } else back1();
      BG.undo--; BG.last = null; BG.pending = null; BG.hint = null; BG.bubble = null; markAtari(); Sound.play('lift'); sayB('한 수 물렀어. 무르기 ' + BG.undo + '번 남았어'); rerenderB();
    },
    bHint: async (v, b) => {
      if (!BG || BG.over || BG.busy || !canTouch() || BG.cap) { shake(b); return; }
      BG.busy = true; sayB('힌트 찾는 중… 💡');
      const m = await aiAsk({ st: BG.st, level: 4, seed: 7, komi: BG.komi }, 'baduk'); BG.busy = false;
      if (m == null || m < 0) { sayB('지금은 쉬어도 괜찮아 보여 ✋', 'good'); rerenderB(); return; }
      BG.hint = m; if (BG.mode === 'ai') BG.hinted = true; Sound.play('hint');
      sayB(BG.mode === 'ai' ? '노란 곳에 둬 봐! (힌트를 쓰면 끝까지 둔 별은 없어)' : '노란 곳에 둬 봐!', 'good'); rerenderB();
    },
    bPzHint: () => { if (!BG || BG.over || BG.mode !== 'pz') return; BG.hintUsed = true; BG.hint = BG.pz.ans[0][0]; Sound.play('hint'); sayB('노란 곳에 둬 봐!', 'good'); redrawB(); },
    bPzRetry: () => { if (BG) startPz(BG.kind, BG.list, BG.idx, BG.lessonIdx); },
    bLeave: () => {
      if (BG && !BG.over && (BG.mode === 'ai' || BG.mode === 'pvp') && BG.hist.length) { modal('<div class="big">🚪</div><h2>그만 둘까?</h2><p class="say">지금 판은 저장되지 않아.</p><div class="grid g2"><button class="btn white" data-a="closeModal">계속 두기</button><button class="btn pink" data-a="bLeaveYes" data-v="' + (BG.mode === 'ai' ? (BG.cap ? 'bCap' : 'bChars') : 'baduk') + '">나가기</button></div>'); return; }
      const back = !BG ? 'baduk' : BG.mode === 'ai' ? (BG.cap ? 'bCap' : 'bChars') : BG.mode === 'pvp' ? 'baduk' : BG.kind === 'lesson' ? 'bLessons' : BG.kind === 'practice' ? 'bPractice' : 'baduk';
      setBG(null); go(back);
    },
    bLeaveYes: v => { closeModal(); setBG(null); go(v); }
  });
  const goOld = ACT.go;
  ACT.go = (v, b, e) => { if (SCR === 'bboard' && BG && !BG.over && (BG.mode === 'ai' || BG.mode === 'pvp') && BG.hist.length && v !== 'bboard') { modal('<div class="big">🚪</div><h2>그만 둘까?</h2><p class="say">지금 판은 저장되지 않아.</p><div class="grid g2"><button class="btn white" data-a="closeModal">계속 두기</button><button class="btn pink" data-a="bLeaveYes" data-v="' + v + '">나가기</button></div>'); return; } goOld(v, b, e); };
  window.BadukUI = { version: '1.0', press: p => { if (canTouch()) tapPoint(p); } };   // press: 시험용(점 하나 누르기)
})();
