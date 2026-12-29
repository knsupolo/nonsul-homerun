/* =====================================================================
 * 체스 섬 화면 (chess-ui.js) v1.0 — 별정원 보드게임방
 * ---------------------------------------------------------------------
 * index.html(겉)의 도구(SCREENS, ACT, kid, Sound, modal, giveStars …)를 그대로 써요.
 * 규칙·컴퓨터 상대·퍼즐은 chess.js, 컴퓨터 생각은 chess-worker.js에서 따로 계산.
 *  - 배우기 8단계: 말마다 '별 모으기'(룩·비숍·퀸·나이트·킹·폰) + 체크 + 체크메이트
 *  - 오늘의 퍼즐 3문제(레벨 1~5): 체크 걸기 / 공짜로 잡기 / 한 수 체크메이트
 *  - 컴퓨터 친구 5명, 같이 두기, 퍼즐 더 풀기
 *  - 아이는 항상 흰색(아래쪽). 말을 누르면 갈 수 있는 곳이 보이고, 그곳을 누르거나 끌어다 놓으면 움직임
 * ===================================================================== */
(function () {
  'use strict';
  const C = window.Chess;
  const CH_DESC = ['아무 데나 둬, 가끔 잡아', '잡을 수 있으면 잡아', '두 수 앞을 봐', '세 수 앞을 봐', '네 수 앞까지! 어른 도전용'];
  const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const SQ = 60, VB = SQ * 8;
  window.CG = null;
  let CG = null;
  const setCG = v => { CG = v; window.CG = v; };

  /* ---------- 말 그림 ---------- */
  function pieceSvg(p, x, y, size, extraCls) {
    const sk = chessSkin(), w = p === p.toUpperCase(), t = p.toLowerCase(), cx = x + SQ / 2, cy = y + SQ / 2;
    size = size || 46;
    if (sk.map) {   // 동물 말: 동그란 받침 + 동물
      return '<g class="' + (extraCls || '') + '"><circle cx="' + cx + '" cy="' + (cy + 1) + '" r="25" fill="' + (w ? '#fff7e0' : '#3d3a5c') + '" stroke="' + (w ? '#f0a500' : '#15132b') + '" stroke-width="3"/>' +
        '<text x="' + cx + '" y="' + (cy + 11) + '" text-anchor="middle" font-size="30">' + sk.map[t.toUpperCase()] + '</text>' +
        (t === 'k' ? '<text x="' + (cx + 16) + '" y="' + (cy - 12) + '" text-anchor="middle" font-size="16">👑</text>' : '') + '</g>';
    }
    const fill = sk.wf ? (w ? sk.wf : sk.bf) : (w ? '#ffffff' : '#222'), stroke = sk.ws ? (w ? sk.ws : sk.bs) : (w ? '#333' : '#000');
    return '<g class="' + (extraCls || '') + '"><text x="' + cx + '" y="' + (cy + size * 0.36) + '" text-anchor="middle" font-size="' + size + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (w ? 1.6 : 1.2) + '" paint-order="stroke" style="font-family:\'Apple Symbols\',\'Segoe UI Symbol\',\'Noto Sans Symbols 2\',\'DejaVu Sans\',serif">' + GLYPH[t] + '\uFE0E</text></g>';
  }
  window.chessPieceSvg = id => {
    const keep = kid().shop.use.chess; kid().shop.use.chess = id;
    const s = '<svg viewBox="0 0 120 64" width="120" height="64">' + pieceSvg('N', 0, 2) + pieceSvg('k', 60, 2) + '</svg>';
    kid().shop.use.chess = keep; return s;
  };

  /* ---------- 판 그리기 ---------- */
  function drawChess() {
    const T = theme(), st = CG.st, b = st.b; let s = '<svg viewBox="0 0 ' + VB + ' ' + VB + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="체스판">';
    for (let i = 0; i < 64; i++) {
      const x = (i & 7) * SQ, y = (i >> 3) * SQ, light = ((i >> 3) + (i & 7)) % 2 === 0;
      s += '<rect x="' + x + '" y="' + y + '" width="' + SQ + '" height="' + SQ + '" fill="' + (light ? T.chess[0] : T.chess[1]) + '"/>';
    }
    // 칸 이름(왼쪽 숫자, 아래 글자) — 배우면서 칸 이름도 익히게
    for (let i = 0; i < 8; i++) {
      s += '<text x="3" y="' + (i * SQ + 13) + '" font-size="11" font-weight="700" fill="' + (i % 2 ? T.chess[0] : T.chess[1]) + '">' + (8 - i) + '</text>';
      s += '<text x="' + (i * SQ + SQ - 9) + '" y="' + (VB - 4) + '" font-size="11" font-weight="700" fill="' + (i % 2 ? T.chess[1] : T.chess[0]) + '">' + 'abcdefgh'[i] + '</text>';
    }
    const tint = (sq, col, op) => '<rect x="' + (sq & 7) * SQ + '" y="' + (sq >> 3) * SQ + '" width="' + SQ + '" height="' + SQ + '" fill="' + col + '" opacity="' + op + '"/>';
    if (CG.last) { s += tint(CG.last[0], '#ffd84d', .42); s += tint(CG.last[1], '#ffd84d', .55); }
    if (CG.area != null) s += '<rect class="pulse" x="' + (CG.area & 7) * SQ + '" y="' + (CG.area >> 3) * SQ + '" width="' + SQ + '" height="' + SQ + '" fill="#2fbf71" opacity=".6"/>';
    if (CG.hint) { s += '<rect class="pulse" x="' + (CG.hint[0] & 7) * SQ + '" y="' + (CG.hint[0] >> 3) * SQ + '" width="' + SQ + '" height="' + SQ + '" fill="#2fbf71" opacity=".55"/>'; s += '<rect class="pulse" x="' + (CG.hint[1] & 7) * SQ + '" y="' + (CG.hint[1] >> 3) * SQ + '" width="' + SQ + '" height="' + SQ + '" fill="#2fbf71" opacity=".55"/>'; }
    // 체크 당한 킹
    if (CG.mode !== 'lesson') { const turn = st.turn; if (C.inCheck(st, turn)) { const k = C.kingSq(b, turn); s += '<circle class="pulse" cx="' + ((k & 7) * SQ + SQ / 2) + '" cy="' + ((k >> 3) * SQ + SQ / 2) + '" r="29" fill="#ff3b3b" opacity=".7"/>'; } }
    if (CG.sel != null) s += tint(CG.sel, '#3a8cff', .38);
    // 별 모으기: 별·돌
    if (CG.mode === 'lesson') {
      CG.rocks.forEach(q => { s += '<text x="' + ((q & 7) * SQ + SQ / 2) + '" y="' + ((q >> 3) * SQ + SQ / 2 + 14) + '" text-anchor="middle" font-size="38">🪨</text>'; });
      CG.stars.forEach(q => { s += '<text class="pulse" style="animation-duration:1.6s" x="' + ((q & 7) * SQ + SQ / 2) + '" y="' + ((q >> 3) * SQ + SQ / 2 + 13) + '" text-anchor="middle" font-size="36">⭐</text>'; });
    }
    // 말
    for (let i = 0; i < 64; i++) {
      const p = b[i]; if (!p) continue;
      const x = (i & 7) * SQ, y = (i >> 3) * SQ;
      if (CG.anim && CG.anim[1] === i) { const dx = ((CG.anim[0] & 7) - (i & 7)) * SQ, dy = ((CG.anim[0] >> 3) - (i >> 3)) * SQ; s += '<g data-anim="1" style="transform:translate(' + dx + 'px,' + dy + 'px)">' + pieceSvg(p, x, y) + '</g>'; }
      else if (CG.bounce === i) s += '<g class="shake">' + pieceSvg(p, x, y) + '</g>';
      else s += pieceSvg(p, x, y, null, CG.sel === i ? 'lifted' : '');
    }
    // 갈 수 있는 곳
    (CG.targets || []).forEach(q => {
      const cx = (q & 7) * SQ + SQ / 2, cy = (q >> 3) * SQ + SQ / 2;
      s += b[q] ? '<circle cx="' + cx + '" cy="' + cy + '" r="27" fill="none" stroke="#ff8a3d" stroke-width="5" opacity=".85"/>' : '<circle cx="' + cx + '" cy="' + cy + '" r="10" fill="#3a8cff" opacity=".55"/>';
    });
    if (CG.best != null) s += '<circle cx="' + ((CG.best & 7) * SQ + SQ / 2) + '" cy="' + ((CG.best >> 3) * SQ + SQ / 2) + '" r="28" fill="none" stroke="#2fbf71" stroke-width="5"/><text x="' + ((CG.best & 7) * SQ + SQ / 2) + '" y="' + ((CG.best >> 3) * SQ + 14) + '" text-anchor="middle" font-size="18">⭐</text>';
    return s + '</svg>';
  }
  function redrawC() {
    const bw = document.getElementById('cbw'); if (!bw) return;
    bw.innerHTML = drawChess(); bw.style.setProperty('--edge', theme().edge);
    const g = bw.querySelector('[data-anim]'); if (g) { requestAnimationFrame(() => { g.style.transition = 'transform .2s ease-out'; g.style.transform = 'translate(0px,0px)'; }); }
    CG.anim = null; CG.bounce = null;
  }
  function sayC(t, cls) { CG.say = t; CG.sayCls = cls || ''; const el = document.getElementById('bub'); if (el) { el.textContent = t; el.className = 'bub ' + (cls || ''); } }
  function rerenderC() { const y = scrollY; render(); scrollTo(0, y); }

  /* ---------- 손가락 ---------- */
  function bindC(bw) {
    if (!bw || bw._bound) return; bw._bound = true;
    const sqAt = e => { const svg = bw.querySelector('svg'); if (!svg) return -1; const r = svg.getBoundingClientRect(); const f = Math.floor((e.clientX - r.left) / r.width * 8), rr = Math.floor((e.clientY - r.top) / r.height * 8); return f < 0 || f > 7 || rr < 0 || rr > 7 ? -1 : rr * 8 + f; };
    let downSq = -1;
    bw.addEventListener('pointerdown', e => { if (!canTouch()) return; downSq = sqAt(e); try { bw.setPointerCapture(e.pointerId); } catch (x) { } if (downSq >= 0) pressSquare(downSq, true); });
    bw.addEventListener('pointerup', e => { if (downSq < 0) return; const up = sqAt(e); const from = downSq; downSq = -1; if (up >= 0 && up !== from && CG.sel === from) pressSquare(up, false); });
    bw.addEventListener('pointercancel', () => { downSq = -1; });
  }
  function canTouch() { if (!CG || CG.over || CG.busy) return false; if (CG.mode === 'ai') return CG.st.turn === 'w'; return true; }
  function myColor() { return CG.mode === 'pvp' ? CG.st.turn : 'w'; }
  function pressSquare(sq, isDown) {
    const st = CG.st, p = st.b[sq];
    if (CG.mode === 'lesson') return lessonPress(sq);
    // 내 말을 누르면 고르기
    if (p && C.colorOf(p) === myColor()) {
      if (CG.sel === sq && !isDown) return;
      CG.sel = sq; CG.targets = Array.from(new Set(C.movesFrom(st, sq).map(m => m.to))); CG.hint = null;
      Sound.play('lift'); if (!CG.targets.length) sayC(C.NAME[p.toLowerCase()] + '은(는) 지금 갈 곳이 없어'); redrawC(); return;
    }
    if (CG.sel == null) return;
    if (!CG.targets.includes(sq)) { if (isDown) { CG.sel = null; CG.targets = []; redrawC(); } return; }
    const opts = C.movesFrom(st, CG.sel).filter(m => m.to === sq);
    if (opts.length > 1) return askPromo(opts);
    tryMove(opts[0]);
  }
  function askPromo(opts) {
    window._promo = opts;
    modal('<div class="big">👑</div><h2>폰이 끝까지 왔어!</h2><p class="say">무엇으로 바꿀까? (퀸이 가장 세)</p><div class="grid g2">' +
      ['q', 'r', 'b', 'n'].map(t => '<button class="btn ' + (t === 'q' ? 'green' : 'white') + '" data-a="cPromo" data-v="' + t + '" style="font-size:22px">' + GLYPH[t] + '\uFE0E ' + C.NAME[t] + '</button>').join('') + '</div>');
  }

  /* ---------- 두기 ---------- */
  function tryMove(m) {
    CG.sel = null; CG.targets = []; CG.hint = null; CG.area = null;
    if (CG.mode === 'pz') return puzzleMove(m);
    applyMove(m, true);
    afterMove();
  }
  function applyMove(m, mine) {
    const before = CG.st;
    if (CG.mode === 'ai' || CG.mode === 'pvp') { const j = C.judge(before, m); CG.moves.push({ to: m.to, c: before.turn, s: j.s, t: j.t, n: CG.hist.length + 1 }); }
    CG.hist.push({ st: before, capW: CG.capW.slice(), capB: CG.capB.slice() });
    CG.st = C.make(before, m); CG.last = [m.from, m.to]; CG.anim = [m.from, m.to];
    if (m.cap) { (before.turn === 'w' ? CG.capW : CG.capB).push(m.cap); }
    if (m.castle) Sound.play('ok'); else if (m.cap) Sound.play('stone'); else Sound.play(mine ? 'stone' : 'stone2');
    if (m.promo) Sound.play('badge', 150);
    buzz(10);
  }
  function afterMove() {
    const st = CG.st, s = C.status(st);
    if (s !== 'play') return endC(s);
    if (CG.mode === 'pvp') { announce(); rerenderC(); return; }
    if (st.turn === 'b') { // 컴퓨터 차례
      if (C.inCheck(st, 'b')) sayC('체크! 멋지다 ✨', 'good'); else hangTip();
      CG.busy = true; rerenderC(); aiTurnC();
    }
  }
  function hangTip() {
    // 방금 옮긴 내 말이 그냥 잡힐 자리면 살짝 알려 줌 (도움 켠 아이만)
    const k = kid(); if (!k.set.helper || !CG.last) return;
    const to = CG.last[1], st = CG.st, p = st.b[to]; if (!p || p.toLowerCase() === 'k') return;
    if (C.attacked(st.b, to, 'b') && !C.attacked(st.b, to, 'w')) sayC('앗, 그 ' + C.NAME[p.toLowerCase()] + '은(는) 잡힐 수도 있어!', 'warn');
  }
  function announce() {
    const st = CG.st;
    if (C.inCheck(st, st.turn)) { Sound.play('warn', 150); buzz([20, 40, 20]); sayC((CG.mode === 'pvp' ? (st.turn === 'w' ? '흰색' : '검은색') + ' 킹이 ' : '') + '체크! 킹을 지켜야 해 (피하기·막기·잡기)', 'warn'); return true; }
    if (CG.mode === 'pvp') sayC((st.turn === 'w' ? '흰색' : '검은색') + ' 차례');
    return false;
  }
  async function aiTurnC() {
    const t0 = Date.now(), tick = setInterval(() => Sound.play('think'), 650);
    const m = await aiAsk({ st: CG.st, level: CG.lv, seed: Date.now() & 0x7fffffff }, 'chess');
    await new Promise(r => setTimeout(r, Math.max(0, 600 - (Date.now() - t0))));
    clearInterval(tick);
    if (!CG || CG.mode !== 'ai' || SCR !== 'cboard') return;
    CG.busy = false;
    if (!m) { endC(C.status(CG.st)); return; }
    applyMove(m, false);
    const s = C.status(CG.st); if (s !== 'play') return endC(s);
    const nm = CHARS[CG.lv - 1].name.split(' ').pop();
    if (!announce()) sayC(nm + ': ' + (m.cap ? '앗, ' + C.NAME[m.cap.toLowerCase()] + ' 잡았다!' : m.castle ? '캐슬링!' : ['네 차례야', '이렇게 둘래', '음, 여기!'][Math.floor(Math.random() * 3)]), '');
    rerenderC();
  }
  function endC(s) {
    CG.over = true; CG.busy = false;
    const k = kid(), ch = k.chess, st = CG.st;
    const winner = s === 'mate' ? (st.turn === 'w' ? 'b' : 'w') : '';
    const mineCol = CG.mode === 'ai' ? 'w' : winner || 'w';
    const good = CG.moves.filter(m => m.c === mineCol && m.s > 0), pre = good.filter(m => m.s < 100), best = (pre.length ? pre : good).sort((a, b) => b.s - a.s || b.n - a.n)[0];
    CG.best = best ? best.to : null; redrawC();
    let big, title, line = '', stars = 0, extra = '';
    const why = s === 'stalemate' ? '<p class="muted">스테일메이트: 둘 수 있는 수가 없는데 체크는 아니라서 비겼어</p>' : s === 'draw' ? '<p class="muted">더 이상 체크메이트를 할 수 없어서 비겼어</p>' : '';
    if (CG.mode === 'ai') {
      ch.played++; if (ch.games.day !== today()) ch.games = { day: today(), n: 0 };
      const cn = CHARS[CG.lv - 1].name;
      if (winner === 'w') { ch.wins++; Sound.play('lvl'); confetti(); big = '🏆'; title = '체크메이트! 이겼다!';
        if (!ch.beaten[CG.lv]) { ch.beaten[CG.lv] = today(); stars += 3; extra = '<p class="say">🏅 ' + esc(cn) + ' 첫 승리 도장!' + (CG.lv < 5 ? '<br>다음 친구 ' + CHARS[CG.lv].face + ' 가 열렸어!' : '') + '</p>'; Sound.play('stamp', 700); } }
      else if (winner) { Sound.play('end'); big = CHARS[CG.lv - 1].face; title = '아쉽다! 한 판 더?'; }
      else { Sound.play('end'); big = '🤝'; title = '비겼어!'; }
      if (!CG.hinted && ch.games.n < GAMES_STAR_PER_DAY) { ch.games.n++; stars += 1; line = '끝까지 둔 별'; } else if (CG.hinted) line = '힌트를 쓰면 끝까지 둔 별은 없어';
    } else { Sound.play('end'); confetti(); big = winner === 'w' ? '♔' : winner === 'b' ? '♚' : '🤝'; title = winner ? (winner === 'w' ? '흰색' : '검은색') + ' 승리!' : '비겼어!'; }
    save();
    const praise = best ? '<p class="say">⭐ 가장 잘한 수: ' + best.n + '번째 수 · ' + esc(best.t) + '</p>' : '';
    setTimeout(() => {
      const got = stars ? giveStars(stars) : 0;
      modal('<div class="big">' + big + '</div><h2>' + title + '</h2>' + why + praise + extra + (got ? '<div class="starline">+' + got + ' ⭐</div>' : (line ? '<p class="muted">' + line + '</p>' : '')) +
        (timeOver() ? '<p class="say">⏰ 오늘 게임 시간을 다 썼어. 내일 또 하자!</p>' : '') +
        '<div class="grid g2" style="margin-top:12px"><button class="btn white" data-a="seeBoard">판 보기</button>' + (timeOver() ? '<button class="btn" data-a="go" data-v="map">섬 지도로</button>' : '<button class="btn green" data-a="cAgain">한 판 더!</button>') + '</div>' +
        '<button class="btn white wide" style="margin-top:10px" data-a="go" data-v="' + (CG.mode === 'ai' ? 'cChars' : 'chess') + '">' + (CG.mode === 'ai' ? '다른 친구 고르기' : '체스 섬으로') + '</button>');
    }, 700);
  }

  /* ---------- 퍼즐 ---------- */
  function startPz(kind, list, idx, lessonIdx) {
    const pz = list[idx];
    setCG({ mode: 'pz', kind, list, idx, lessonIdx, pz, st: pz.st, tries: 0, hintUsed: false, over: false, sel: null, targets: [], hist: [], capW: [], capB: [], moves: [], say: pz.say, sayCls: '' });
    go('cboard');
  }
  function puzzleMove(m) {
    CG.tries++;
    if (CG.pz.ans.some(a => a[0] === m.from && a[1] === m.to)) {
      applyMove(m, true); CG.over = true;
      const first = CG.tries === 1 && !CG.hintUsed; Sound.play(first ? 'first' : 'ok', 180);
      sayC(CG.pz.type === 'mate1' ? '체크메이트! 정답 ✨' : first ? '정답! 한 번에 맞혔어 ✨' : '정답! 잘했어 👍', 'good'); rerenderC();
      setTimeout(() => pzDone(first), 1000);
    } else {
      CG.bounce = m.from; Sound.play('no'); buzz(30);
      if (CG.tries >= 2) { CG.area = CG.pz.ans[0][0]; sayC('아깝다! 초록 칸의 말을 움직여 봐', 'warn'); }
      else sayC(CG.pz.type === 'check' ? '그 수는 체크가 아니야. 다시!' : CG.pz.type === 'capture' ? '거긴 잡히거나 공짜가 아니야. 다시!' : '그러면 킹이 도망갈 수 있어. 다시!', 'warn');
      redrawC();
    }
  }
  function pzDone(first) {
    const k = kid(), ch = k.chess;
    if (CG.kind === 'daily') {
      const d = ch.daily; d.done[CG.idx] = true; d.first[CG.idx] = first;
      const got = giveStars(1); d.got = (d.got || 0) + got; save();
      if (CG.idx < 2) { toast('+' + got + '⭐ 다음 문제!'); startPz('daily', CG.list, CG.idx + 1); return; }
      let msg = '';
      if (d.first.every(Boolean) && !d.bonus) { d.bonus = true; d.got += giveStars(1); if (ch.pz < 5) { ch.pz++; msg = '<p class="say">🎉 세 문제 모두 한 번에! 퍼즐 레벨 ' + ch.pz + '로 올라갔어</p>'; Sound.play('lvl', 300); } }
      save(); confetti(); Sound.play('end');
      modal('<div class="big">🧩</div><h2>오늘의 체스 퍼즐 끝!</h2>' + msg + '<div class="starline">오늘 퍼즐로 모은 별 ⭐ ' + (d.got || 0) + '</div>' + (d.first.every(Boolean) ? '' : '<p class="muted">세 문제를 모두 한 번에 맞히면 ⭐1 더, 퍼즐 레벨도 올라가</p>') + '<button class="btn green wide" data-a="go" data-v="chess">체스 섬으로</button>');
    } else if (CG.kind === 'lesson') {
      if (CG.idx < CG.list.length - 1) { startPz('lesson', CG.list, CG.idx + 1, CG.lessonIdx); return; }
      lessonComplete(CG.lessonIdx);
    } else { ch.practice++; save(); startPz('practice', [C.genPuzzle(CG.pz.type, Date.now() & 0xffffff, 3)], 0); }
  }

  /* ---------- 배우기 ---------- */
  function startStage(li, si) {
    const L = C.LESSONS[li], sg = L.stages[si], b = Array(64).fill(''), at = C.sqOf(sg.at); b[at] = L.piece;
    setCG({ mode: 'lesson', li, si, piece: L.piece, pos: at, st: { b, turn: 'w', castle: '', ep: -1, half: 0, ply: 0 }, stars: sg.stars.map(C.sqOf), rocks: sg.rocks.map(C.sqOf), sel: null, targets: [], hist: [], capW: [], capB: [], moves: [], steps: 0, over: false, say: L.intro[0], sayCls: '' });
    go('cboard');
  }
  function lessonPress(sq) {
    if (sq === CG.pos) { CG.sel = sq; CG.targets = C.pieceMoves(CG.piece, CG.pos, CG.rocks, CG.stars); Sound.play('lift'); redrawC(); return; }
    if (CG.sel == null) { CG.sel = CG.pos; CG.targets = C.pieceMoves(CG.piece, CG.pos, CG.rocks, CG.stars); }
    if (!CG.targets.includes(sq)) { CG.bounce = CG.pos; Sound.play('no'); sayC(C.NAME[CG.piece.toLowerCase()] + '은(는) 거기로 못 가. 파란 점을 봐!', 'warn'); redrawC(); return; }
    const from = CG.pos; CG.st.b[from] = ''; CG.pos = sq; CG.steps++;
    if (CG.piece === 'P' && (sq >> 3) === 0) { CG.piece = 'Q'; Sound.play('badge', 150); sayC('끝까지 왔다! 폰이 퀸으로 변신 👑', 'good'); }
    CG.st.b[sq] = CG.piece; CG.last = [from, sq]; CG.anim = [from, sq]; CG.sel = null; CG.targets = [];
    Sound.play('stone');
    const k = CG.stars.indexOf(sq);
    if (k >= 0) { CG.stars.splice(k, 1); Sound.play('star', 120); if (!CG.say.includes('변신')) sayC(CG.stars.length ? '별 획득! ' + CG.stars.length + '개 남았어 ⭐' : '별을 다 모았어! 🎉', 'good'); }
    redrawC();
    if (!CG.stars.length) { CG.over = true; setTimeout(() => { const L = C.LESSONS[CG.li]; if (CG.si < L.stages.length - 1) { Sound.play('ok'); startStage(CG.li, CG.si + 1); toast('다음 판!'); } else lessonComplete(CG.li); }, 800); }
  }
  function lessonComplete(li) {
    const k = kid(), ch = k.chess, L = C.LESSONS[li];
    let got = 0; if (!ch.lessons[L.id]) { ch.lessons[L.id] = today(); got = giveStars(2); }
    save(); Sound.play('badge'); confetti();
    const next = C.LESSONS[li + 1];
    modal('<div class="big">' + L.icon + '</div><h2>' + esc(L.title) + ' 완료!</h2>' + (got ? '<div class="starline">+' + got + ' ⭐</div>' : '') + (next ? '<p class="say">다음: ' + next.icon + ' ' + esc(next.title) + '</p>' : '<p class="say">배우기를 다 끝냈어! 이제 컴퓨터랑 두어 봐 🤖</p>') +
      '<div class="grid g2"><button class="btn white" data-a="go" data-v="cLessons">목록</button>' + (next ? '<button class="btn green" data-a="cLesson" data-v="' + (li + 1) + '">다음 단계</button>' : '<button class="btn blue" data-a="go" data-v="cChars">대국하러</button>') + '</div>');
  }

  /* ---------- 화면들 ---------- */
  SCREENS.chess = function () {
    const k = kid(), ch = k.chess, ld = Object.keys(ch.lessons).length, dl = chessDailyLeft();
    return topbar('♞ 체스 섬', 'map', '상대 킹을 체크메이트하면 이겨') + '<div class="grid menu">' +
      '<button class="btn green" data-a="go" data-v="cLessons"><span class="icon">📘</span><span>배우기<small>' + ld + ' / ' + C.LESSONS.length + ' 단계 · 말 움직이는 법부터</small></span></button>' +
      '<button class="btn" data-a="cDaily"><span class="icon">🧩</span><span>오늘의 퍼즐<small>' + (dl ? '남은 문제 ' + dl + '개 · 레벨 ' + ch.pz : '오늘 퍼즐 끝! 내일 또 나와') + '</small></span>' + (dl ? '<span class="badge">' + dl + '</span>' : '') + '</button>' +
      '<button class="btn blue" data-a="go" data-v="cChars"><span class="icon">🤖</span><span>컴퓨터랑 두기<small>캐릭터 5명 · 이긴 친구 ' + Object.keys(ch.beaten).length + '명</small></span></button>' +
      '<button class="btn pink" data-a="cPvp"><span class="icon">👫</span><span>같이 두기<small>한 기기로 둘이서</small></span></button>' +
      '<button class="btn white" data-a="go" data-v="cPractice"><span class="icon">🔁</span><span>퍼즐 더 풀기<small>별은 없고 연습만</small></span></button></div>';
  };
  SCREENS.cLessons = function () {
    const ch = kid().chess;
    return topbar('📘 체스 배우기', 'chess', '하나씩 차례로 열려') + '<div class="grid">' + C.LESSONS.map((L, i) => {
      const done = ch.lessons[L.id], open = i === 0 || ch.lessons[C.LESSONS[i - 1].id] || DB.adult.unlockAll;
      return '<button class="btn ' + (done ? 'green' : open ? '' : 'gray lock') + ' wide" style="justify-content:flex-start;min-height:68px" data-a="' + (open ? 'cLesson' : 'locked') + '" data-v="' + i + '"><span class="icon">' + L.icon + '</span><span style="flex:1;text-align:left">' + (i + 1) + '단계 · ' + esc(L.title) + '</span><span>' + (done ? '✅' : open ? '▶️' : '🔒') + '</span></button>';
    }).join('') + '</div>';
  };
  SCREENS.cChars = function () {
    const ch = kid().chess;
    return topbar('🤖 누구랑 둘까?', 'chess', '이기면 다음 친구가 열려') + '<div class="grid g2">' + CHARS.map((c, i) => {
      const open = i === 0 || ch.beaten[CHARS[i - 1].lv] || DB.adult.unlockAll, won = ch.beaten[c.lv];
      return '<button class="btn ch' + (open ? '' : ' lock') + '" data-a="' + (open ? 'cVsai' : 'locked') + '" data-v="' + c.lv + '">' + (won ? '<span class="stamp">🏅</span>' : '') + '<span class="face">' + (open ? c.face : '❔') + '</span><span class="nm">' + (open ? c.name : '???') + '</span><span class="lv">' + '★'.repeat(c.lv) + '☆'.repeat(5 - c.lv) + '</span><span class="lv">' + (open ? CH_DESC[i] : '앞 친구를 이기면 열려') + '</span></button>';
    }).join('') + '</div>';
  };
  SCREENS.cPractice = function () {
    return topbar('🔁 체스 퍼즐 더 풀기', 'chess', '별은 없지만 실력이 쑥쑥') + '<div class="grid">' + ['check', 'capture', 'mate1'].map((t, i) => '<button class="btn ' + ['green', '', 'blue'][i] + ' wide" style="justify-content:flex-start" data-a="cPracticeGo" data-v="' + t + '"><span class="icon">' + ['⚠️', '🎁', '🏁'][i] + '</span><span>' + C.PZ_INFO[t].title + '</span></button>').join('') + '</div>';
  };
  SCREENS.cboard = function () {
    if (!CG) return SCREENS.chess();
    let face = '🦉', title, back;
    if (CG.mode === 'ai') { face = CHARS[CG.lv - 1].face; title = '♞ 체스 대국'; back = 'cChars'; }
    else if (CG.mode === 'pvp') { face = '👫'; title = '👫 같이 두기'; back = 'chess'; }
    else if (CG.mode === 'lesson') { const L = C.LESSONS[CG.li]; title = L.icon + ' ' + L.title; back = 'cLessons'; }
    else { title = CG.kind === 'daily' ? '🧩 오늘의 퍼즐 ' + (CG.idx + 1) + '/3' : CG.kind === 'lesson' ? C.LESSONS[CG.lessonIdx].icon + ' ' + C.LESSONS[CG.lessonIdx].title : '🔁 ' + CG.pz.title; back = CG.kind === 'lesson' ? 'cLessons' : CG.kind === 'practice' ? 'cPractice' : 'chess'; }
    const who = '<div class="who"><span class="av' + (CG.busy ? ' think' : '') + '">' + face + '</span><div class="bub ' + CG.sayCls + '" id="bub">' + esc(CG.busy ? '음… 생각 중 💭' : CG.say) + '</div></div>';
    const tray = (CG.mode === 'ai' || CG.mode === 'pvp') && (CG.capW.length || CG.capB.length) ? '<div class="turn" style="font-size:15px;gap:14px"><span>내가 잡은 말 ' + (CG.capW.map(p => GLYPH[p.toLowerCase()] + '\uFE0E').join('') || '-') + '</span><span class="muted">잡힌 말 ' + (CG.capB.map(p => GLYPH[p.toLowerCase()] + '\uFE0E').join('') || '-') + '</span></div>' : '';
    let steps = '';
    if (CG.mode === 'lesson') { const L = C.LESSONS[CG.li]; steps = '<div class="lessonstep">' + L.stages.map((_, i) => '<i class="' + (i < CG.si ? 'on' : i === CG.si ? 'now' : '') + '"></i>').join('') + '</div><div class="turn">남은 별 ⭐ ' + CG.stars.length + ' · 움직인 횟수 ' + CG.steps + '</div>'; }
    else if (CG.mode === 'pz' && CG.kind !== 'practice') steps = '<div class="lessonstep">' + CG.list.map((_, i) => '<i class="' + (i < CG.idx ? 'on' : i === CG.idx ? 'now' : '') + '"></i>').join('') + '</div>';
    const turn = CG.over || CG.mode === 'lesson' ? '' : CG.mode === 'pz' ? '<div class="turn">흰색 차례 · ' + esc(CG.pz.title) + '</div>' : '<div class="turn"><span class="dot ' + (CG.st.turn === 'w' ? 'w' : 'b') + '"></span> ' + (CG.mode === 'pvp' ? (CG.st.turn === 'w' ? '흰색' : '검은색') + ' 차례' : CG.st.turn === 'w' ? '내 차례 (흰색)' : '상대 차례') + '</div>';
    const bar = CG.mode === 'lesson'
      ? '<div class="bar"><button class="btn white" data-a="cStageRetry"><span class="icon">🔄</span>처음부터</button><button class="btn white" data-a="cLessonHelp"><span class="icon">❓</span>설명</button><button class="btn white" data-a="sound" data-sfx="none"><span class="icon">' + (Sound.on() ? '🔊' : '🔇') + '</span>소리</button><button class="btn white" data-a="cLeave"><span class="icon">🚪</span>나가기</button></div>'
      : CG.mode === 'pz'
        ? '<div class="bar"><button class="btn white" data-a="cPzHint"><span class="icon">💡</span>힌트</button><button class="btn white" data-a="cPzRetry"><span class="icon">🔄</span>처음부터</button><button class="btn white" data-a="sound" data-sfx="none"><span class="icon">' + (Sound.on() ? '🔊' : '🔇') + '</span>소리</button><button class="btn white" data-a="cLeave"><span class="icon">🚪</span>나가기</button></div>'
        : '<div class="bar"><button class="btn white" data-a="cUndo"' + (CG.undo <= 0 || CG.over || !CG.hist.length ? ' disabled' : '') + '><span class="icon">↩️</span>무르기 ' + CG.undo + '</button><button class="btn white" data-a="cHint"' + (CG.over ? ' disabled' : '') + '><span class="icon">💡</span>힌트</button><button class="btn white" data-a="sound" data-sfx="none"><span class="icon">' + (Sound.on() ? '🔊' : '🔇') + '</span>소리</button><button class="btn white" data-a="cLeave"><span class="icon">🚪</span>나가기</button></div>';
    return topbar(title, back) + '<div class="play">' + who + steps + tray + turn + '<div class="boardwrap" id="cbw">' + drawChess() + '</div>' + bar + '</div>';
  };
  SCREENS.cboard.after = function () {
    const bw = document.getElementById('cbw'); bindC(bw); if (bw) bw.style.setProperty('--edge', theme().edge);
    const g = bw && bw.querySelector('[data-anim]'); if (g) requestAnimationFrame(() => { g.style.transition = 'transform .2s ease-out'; g.style.transform = 'translate(0px,0px)'; });
    if (CG) { CG.anim = null; CG.bounce = null; }
    startTicker();
    try { window.AppDrawerButton && window.AppDrawerButton.hide(); } catch (e) { }
  };

  function startGameC(mode, lv) {
    setCG({ mode, lv, st: C.start(), hist: [], undo: 3, hinted: false, over: false, busy: false, sel: null, targets: [], capW: [], capB: [], moves: [], last: null,
      say: mode === 'ai' ? CHARS[lv - 1].name.split(' ').pop() + ': 잘 부탁해! 너는 흰색, 먼저 둬 ♙' : '흰색 먼저! 한 번씩 번갈아 둬', sayCls: '' });
    go('cboard');
  }
  const stopTime = () => { if (timeOver()) { toast('⏰ 오늘 게임 시간을 다 썼어'); return true; } return false; };

  Object.assign(ACT, {
    cLesson: v => { closeModal(); const i = +v, L = C.LESSONS[i];
      modal('<div class="big">' + L.icon + '</div><h2>' + (i + 1) + '단계 · ' + esc(L.title) + '</h2>' + L.intro.map(t => '<p class="say">🦉 ' + esc(t) + '</p>').join('') + (L.piece ? '<p class="muted">말을 눌러 파란 점으로 옮겨서 별 ⭐을 모두 모아!</p>' : '') + '<button class="btn green wide" data-a="cLessonGo" data-v="' + i + '">해 볼래!</button>'); },
    cLessonGo: v => { closeModal(); const i = +v, L = C.LESSONS[i]; if (L.piece) startStage(i, 0); else startPz('lesson', C.lessonPuzzles(i), 0, i); },
    cLessonHelp: () => { if (!CG) return; const L = C.LESSONS[CG.li]; modal('<div class="big">' + L.icon + '</div><h2>' + esc(L.title) + '</h2>' + L.intro.map(t => '<p class="say">🦉 ' + esc(t) + '</p>').join('') + '<button class="btn green wide" data-a="closeModal">알겠어!</button>'); },
    cStageRetry: () => { if (CG) startStage(CG.li, CG.si); },
    cDaily: () => { const ch = kid().chess; if (!ch.daily || ch.daily.day !== today()) { ch.daily = { day: today(), done: [false, false, false], first: [false, false, false], bonus: false }; save(); }
      const idx = ch.daily.done.indexOf(false); if (idx < 0) { toast('오늘 체스 퍼즐은 다 풀었어! 내일 새 문제가 나와 🌙'); return; } if (stopTime()) return;
      startPz('daily', C.dailySet(today(), kid().id, ch.pz), idx); },
    cPracticeGo: v => { if (stopTime()) return; startPz('practice', [C.genPuzzle(v, Date.now() & 0xffffff, 3)], 0); },
    cVsai: v => { if (stopTime()) return; startGameC('ai', +v); },
    cPvp: () => { if (stopTime()) return; startGameC('pvp'); },
    cAgain: () => { closeModal(); startGameC(CG.mode, CG.lv); },
    cPromo: v => { closeModal(); const m = (window._promo || []).find(x => x.promo === v); if (m) tryMove(m); },
    cUndo: (v, b) => {
      if (!CG || CG.over || CG.busy || CG.undo <= 0 || !CG.hist.length) { shake(b); return; }
      const n = CG.mode === 'ai' ? Math.min(2, CG.hist.length) : 1;
      for (let i = 0; i < n; i++) { const h = CG.hist.pop(); CG.moves.pop(); CG.st = h.st; CG.capW = h.capW; CG.capB = h.capB; }
      CG.undo--; CG.last = null; CG.sel = null; CG.targets = []; CG.hint = null; Sound.play('lift'); sayC('한 수 물렀어. 무르기 ' + CG.undo + '번 남았어'); rerenderC();
    },
    cHint: async (v, b) => {
      if (!CG || CG.over || CG.busy || !canTouch()) { shake(b); return; }
      CG.busy = true; sayC('힌트 찾는 중… 💡');
      const m = await aiAsk({ st: CG.st, level: 4, seed: 7 }, 'chess'); CG.busy = false; if (!m) return;
      CG.hint = [m.from, m.to]; if (CG.mode === 'ai') CG.hinted = true; Sound.play('hint');
      sayC((CG.mode === 'ai' ? '초록 칸의 말을 초록 칸으로! (힌트를 쓰면 끝까지 둔 별은 없어)' : '초록 칸의 말을 초록 칸으로!'), 'good'); rerenderC();
    },
    cPzHint: () => { if (!CG || CG.over) return; CG.hintUsed = true; CG.area = CG.pz.ans[0][0]; Sound.play('hint'); sayC('초록 칸의 말을 움직여 봐!', 'good'); redrawC(); },
    cPzRetry: () => { if (CG) startPz(CG.kind, CG.list, CG.idx, CG.lessonIdx); },
    cLeave: () => {
      if (CG && !CG.over && (CG.mode === 'ai' || CG.mode === 'pvp') && CG.hist.length) { modal('<div class="big">🚪</div><h2>그만 둘까?</h2><p class="say">지금 판은 저장되지 않아.</p><div class="grid g2"><button class="btn white" data-a="closeModal">계속 두기</button><button class="btn pink" data-a="cLeaveYes" data-v="' + (CG.mode === 'ai' ? 'cChars' : 'chess') + '">나가기</button></div>'); return; }
      const back = !CG ? 'chess' : CG.mode === 'lesson' ? 'cLessons' : CG.mode === 'pz' ? (CG.kind === 'lesson' ? 'cLessons' : CG.kind === 'practice' ? 'cPractice' : 'chess') : CG.mode === 'ai' ? 'cChars' : 'chess';
      setCG(null); go(back);
    },
    cLeaveYes: v => { closeModal(); setCG(null); go(v); }
  });
  // 뒤로 버튼(topbar)으로 대국 중에 나갈 때도 묻기
  const goOld = ACT.go;
  ACT.go = (v, b, e) => { if (SCR === 'cboard' && CG && !CG.over && (CG.mode === 'ai' || CG.mode === 'pvp') && CG.hist.length && v !== 'cboard') { modal('<div class="big">🚪</div><h2>그만 둘까?</h2><p class="say">지금 판은 저장되지 않아.</p><div class="grid g2"><button class="btn white" data-a="closeModal">계속 두기</button><button class="btn pink" data-a="cLeaveYes" data-v="' + v + '">나가기</button></div>'); return; } goOld(v, b, e); };
  window.ChessUI = { version: '1.0', press: sq => { if (canTouch()) pressSquare(sq, true); } };   // press: 시험용(칸 하나 누르기)
})();
