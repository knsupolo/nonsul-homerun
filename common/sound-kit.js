/**
 * sound-kit.js — 🔊 효과음 (논술홈런·챙김이·영단어 저금통 같이 씀) v1.0
 *
 * 하하하 별 정원과 같은 소리예요. 소리 파일 없이 브라우저가 직접 짧은 소리를 만들어요.
 *   - 버튼을 누르면 "톡", 정답 "딩동", 한 번에 정답 "딩동댕", 틀리면 부드러운 "뿅",
 *     한 판 끝 "빠라밤", 레벨 업 "빠밤!", 뱃지 "띠리링", 도장 "쾅!"
 *   - 아이패드·아이폰: 처음 화면을 누를 때 소리 장치를 깨우고, 무음 모드에서도 효과음이 나게 함(iOS 17 이상)
 *   - 소리 켜기/끄기는 이 기기에 저장해요. 세 앱이 같이 써요(한 곳에서 끄면 세 앱 모두 꺼짐).
 *
 * 쓰는 법
 *   <script src="../common/sound-kit.js?v=1.0"></script>  (앱 스크립트보다 먼저)
 *   SoundKit.init({ keys: ['pinKey'], none: ['say'] })  // data-act / data-a 이름별 소리: keys = 숫자판 소리, none = 소리 없음
 *   SoundKit.play('ok')        // tap key ok first no hint combo end lvl badge stamp
 *   SoundKit.on()              // 켜져 있으면 true
 *   SoundKit.toggleHtml(cls)   // 켜기/끄기 버튼 HTML (누르면 알아서 바뀜)
 * 버튼에 data-sfx="none" 을 붙이면 그 버튼은 "톡" 소리를 안 내요. data-sfx="badge" 처럼 다른 소리를 정할 수도 있어요.
 */
(function () {
  if (window.SoundKit) return;
  const KEY = 'familySound_v1';
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const put = v => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* 그냥 넘어감 */ } };
  let ON = get() !== '0';                 // 처음엔 켜짐
  let AC = null, unlockEl = null, pendingTap = null;
  const opt = { keys: new Set(), none: new Set() };

  /* ===== 소리 장치 ===== */
  function actx() {
    if (!ON) return null;
    try {
      if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); }
      if (AC.state !== 'running') AC.resume();
      clearTimeout(actx.t); actx.t = setTimeout(() => { try { if (AC && AC.state === 'running') AC.suspend(); } catch (e) { /* 무시 */ } }, 10000);  // 10초 쉬면 소리 장치 잠재우기
      return AC;
    } catch (e) { return null; }
  }
  // 아이패드·아이폰 소리 깨우기 (별 정원과 같은 방법)
  const SILENT = 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
  function unlockAudio() {
    try { if (navigator.audioSession && navigator.audioSession.type !== 'ambient') navigator.audioSession.type = 'ambient'; /* 12/28: '음악 재생'으로 잡히면 플레이어가 떠서 '효과음'으로 */ } catch (e) { /* 무시 */ }
    if (!ON) return; const c = actx(); if (!c) return;
    try { const b = c.createBuffer(1, 1, 22050), src = c.createBufferSource(); src.buffer = b; src.connect(c.destination); src.start(0); } catch (e) { /* 무시 */ }
    noPlayer();
  }
  // 아이폰·아이패드가 이 앱을 '음악 재생'으로 보지 않게 재생 정보를 비워요 (12/28: 잠금화면·다이내믹 아일랜드 플레이어 없애기)
  // 예전엔 소리 없는 오디오 파일을 틀어 소리를 깨웠는데, 그러면 플레이어가 떠서 Web Audio만 써요
  function noPlayer() {
    try {
      const m = navigator.mediaSession; if (!m) return;
      m.metadata = null; m.playbackState = 'none';
      ['play', 'pause', 'stop', 'seekbackward', 'seekforward', 'seekto', 'previoustrack', 'nexttrack'].forEach(a => { try { m.setActionHandler(a, null); } catch (e) { /* 무시 */ } });
    } catch (e) { /* 무시 */ }
  }
  ['touchend', 'pointerup', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, unlockAudio, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (document.hidden && AC) try { AC.suspend(); } catch (e) { /* 무시 */ } });

  /* ===== 소리 모음 (하하하 별 정원과 같은 음) ===== */
  function note(c, f, at, dur, o) {
    o = o || {}; const os = c.createOscillator(), g = c.createGain(), t = c.currentTime + at, v = o.vol || .16;
    os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t); if (o.slide) os.frequency.exponentialRampToValueAtTime(f * o.slide, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    os.connect(g); g.connect(c.destination); os.start(t); os.stop(t + dur + .05);
  }
  const SFX = {
    tap: c => note(c, 700, 0, .08, { type: 'triangle', vol: .07, slide: 1.35 }),                       // 버튼: 톡
    key: c => note(c, 560, 0, .06, { type: 'triangle', vol: .06 }),                                    // 숫자판
    ok: c => { note(c, 784, 0, .16); note(c, 1175, .1, .3); },                                          // 정답·완료: 딩동
    first: c => { note(c, 784, 0, .13); note(c, 988, .08, .13); note(c, 1319, .16, .34); },             // 한 번에 정답: 딩동댕
    no: c => note(c, 392, 0, .22, { type: 'triangle', vol: .09, slide: .8 }),                            // 오답: 부드러운 뿅 (무섭지 않게)
    hint: c => { note(c, 1047, 0, .1, { type: 'triangle', vol: .08 }); note(c, 1397, .07, .14, { type: 'triangle', vol: .08 }); },
    combo: c => [1047, 1319, 1568, 2093].forEach((f, i) => note(c, f, i * .06, .2, { type: 'triangle', vol: .1 })), // 반짝반짝
    end: c => [523, 659, 784, 1047].forEach((f, i) => note(c, f, i * .12, .32, { vol: .14 })),          // 한 판 끝
    lvl: c => { [523, 659, 784, 1047, 1319].forEach((f, i) => note(c, f, i * .1, .26, { type: 'square', vol: .05 })); note(c, 1568, .52, .7, { vol: .15 }); note(c, 1047, .52, .7, { vol: .1 }); }, // 레벨 업 빠밤!
    badge: c => [1568, 2093, 1760, 2349].forEach((f, i) => note(c, f, i * .08, .26, { vol: .1 })),     // 뱃지: 띠리링
    stamp: c => { note(c, 170, 0, .14, { vol: .28, slide: .5 }); note(c, 880, .1, .18, { type: 'triangle', vol: .1 }); note(c, 1320, .18, .24, { type: 'triangle', vol: .1 }); } // 도장 쾅!
  };
  function raw(n) { const c = actx(); if (!c || !SFX[n]) return; try { SFX[n](c); } catch (e) { /* 소리가 안 나도 앱은 계속 */ } }
  // 다른 소리를 내면, 같은 순간 누른 버튼의 "톡"은 빼요 (소리가 겹치지 않게)
  function play(n, delay) {
    if (n !== 'tap' && n !== 'key' && pendingTap) { clearTimeout(pendingTap); pendingTap = null; }
    if (delay) setTimeout(() => raw(n), delay); else raw(n);
  }

  /* ===== 버튼 누를 때 "톡" (모든 버튼, 앱 코드 수정 없이) ===== */
  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target.closest('[data-soundkit],button,[data-act],[data-a],[role=button]') : null;
    if (!t) return;
    if (t.dataset.soundkit === 'toggle') { setOn(!ON); if (ON) raw('tap'); refreshToggles(); return; }
    if (!ON || t.disabled) return;
    const act = t.dataset.act || t.dataset.a || '';
    let n = t.dataset.sfx || (opt.keys.has(act) ? 'key' : 'tap');
    if (n === 'none' || opt.none.has(act)) return;
    if (n === 'tap' || n === 'key') { clearTimeout(pendingTap); pendingTap = setTimeout(() => { pendingTap = null; raw(n); }, 0); }
    else raw(n);
  }, true);

  /* ===== 켜기/끄기 ===== */
  function setOn(v) { ON = !!v; put(ON); if (!ON && AC) try { AC.suspend(); } catch (e) { /* 무시 */ } }
  const label = () => ON ? '🔊 소리 켜짐 (누르면 끄기)' : '🔇 소리 꺼짐 (누르면 켜기)';
  function toggleHtml(cls) { return `<button type="button" class="${cls || ''}" data-soundkit="toggle" aria-pressed="${ON}">${label()}</button>`; }
  function refreshToggles() { document.querySelectorAll('[data-soundkit=toggle]').forEach(b => { b.textContent = label(); b.setAttribute('aria-pressed', String(ON)); }); }

  function init(o) { o = o || {}; (o.keys || []).forEach(k => opt.keys.add(k)); (o.none || []).forEach(k => opt.none.add(k)); }

  window.SoundKit = { init, play, on: () => ON, set: setOn, toggleHtml };
})();
