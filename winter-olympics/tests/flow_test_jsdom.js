// 화면 흐름 시험(jsdom 필요: npm i jsdom). 자동 손으로 5종목과 대회를 끝까지 돌려요. 실행: node flow_test_jsdom.js
// 그리기 반복은 빠르게(가짜 시간 50ms씩) 돌려서 몇 분 걸릴 경기도 금방 끝나요.
const fs = require('fs'), path = require('path'), { JSDOM } = require(process.env.JSDOM || 'jsdom');
const D = path.join(__dirname, '..') + '/';
let html = fs.readFileSync(D + 'index.html', 'utf8');
const inl = (src, file) => { const n = src.replace(/[.\/]/g, '\\$&'); html = html.replace(new RegExp('<script src="' + n + '\\?v=[0-9.]+"[^>]*></script>'), () => '<script>' + fs.readFileSync(file, 'utf8') + '</script>'); };
html = html.replace(/<script src="https:\/\/knsupolo[^>]*><\/script>/, '');
inl('../board-games/avatars.js', D + '../board-games/avatars.js'); inl('friends.js', D + 'friends.js'); inl('events.js', D + 'events.js'); inl('play.js', D + 'play.js'); inl('rank.js', D + 'rank.js');
const errs = []; let fakeT = 0, botFn = null;
const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://knsupolo.github.io/nonsul-homerun/winter-olympics/',
  beforeParse(w) {
    w.localStorage.setItem('boardGames_v1', JSON.stringify({ v: 1, cur: 'kA', kids: [{ id: 'kA', name: '가나', avatar: 'rabbit', age: 'low', stars: { total: 3, day: '', got: 0, spent: 0 } }, { id: 'kB', name: '다라', avatar: 'bear', age: 'high', stars: { total: 5, day: '', got: 0, spent: 0 } }] }));
    w.localStorage.setItem('winterOlympics_v1', JSON.stringify({ v: 1, cur: 'kA', kids: {}, family: {} }));
    w.HTMLCanvasElement.prototype.getContext = function () { return new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop() { } }) : (k in t ? t[k] : () => { }), set: (t, k, v) => { t[k] = v; return true; } }); };
    w.ResizeObserver = class { observe() { } disconnect() { } };
    w.matchMedia = q => ({ matches: /reduce/.test(q), addEventListener() { } });
    w.confirm = () => true; w.alert = () => { };
    w.requestAnimationFrame = cb => setTimeout(() => { fakeT += 50; try { botFn && botFn(); } catch (e) { errs.push('BOT ' + e.message); } cb(fakeT); }, 1);
    w.cancelAnimationFrame = id => clearTimeout(id);
    w.PointerEvent = class extends w.MouseEvent { constructor(t, o) { super(t, o); this.pointerId = (o && o.pointerId) || 1; } };
    w.HTMLElement.prototype.setPointerCapture = () => { }; w.HTMLElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 1000, height: 700, right: 1000, bottom: 700 }; };
    w.addEventListener('error', e => errs.push('ERR ' + e.message));
    w.console.error = (...a) => errs.push('CE ' + a.join(' '));
  } });
const w = dom.window, doc = w.document, sleep = ms => new Promise(r => setTimeout(r, ms)), q = s => doc.querySelector(s);
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const pd = el => el.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true })), pu = el => el.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true }));
let rs = 12345; const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
const log = []; let footSide = 0;
botFn = () => {
  const ho = q('#hoGo'); if (ho) { click(ho); return; }
  const cd0 = q('#cDone'); if (cd0) { log.push('CEREMONY cere=' + q('.ov').classList.contains('cere') + ' ' + q('.sheet').textContent.replace(/\s+/g, ' ').slice(0, 260)); click(cd0); return; }
  const P = w.eval('PLAY'); if (!P || !P.stage.scene) return; const sc = P.stage.scene, E = w.OlyEvents;
  if (sc.kind === 'curling') {
    if (sc.moving) { if (sc.canSweep) { if (rnd() < 0.05) sc.down({ x: 500, y: 300 }); else if (rnd() < 0.05) sc.up({}); } return; }
    if (sc.done && !sc.aim) { const p = 0.3 + rnd() * 0.08, th = (rnd() - 0.5) * 0.04; const px = 400 - p * Math.max(140, 560 * 0.32), py = 350 + th / 0.075 * 256 * 1.2; sc.down({ x: 400, y: 350 }); sc.move({ x: px, y: py }); sc.up({}); }
  } else if (sc.kind === 'skijump' && sc.human) {
    if (sc.phase === 'ready') sc.down({ x: 500, y: 300 });
    else if (sc.phase === 'inrun' && sc.t > 2.45 + rnd() * 0.12) sc.down({ x: 500, y: 300 });
    else if (sc.phase === 'flight') { sc.down({ x: 500, y: 300 }); sc.move({ x: 500, y: 300 - sc.a * 200 }); sc.up(); if (sc.ft > E.SkiJump.FLIGHT - 0.35 && !sc.land) sc.down({ x: 500, y: 300 }); }
  } else if (sc.kind === 'skate' && sc.phase === 'go') {
    const ph = sc.go % E.Skate.BEAT; if (ph < 0.05 || ph > E.Skate.BEAT - 0.02) {
      sc.runners.filter(u => u.human !== null && u.human !== undefined && !u.fin).forEach(u => { if (u.lastPressBeat === Math.round(sc.go / E.Skate.BEAT)) return; u.lastPressBeat = Math.round(sc.go / E.Skate.BEAT); const b = u.st.last === 'L' ? u.btnR : u.btnL; pd(b); pu(b);
        if (E.Skate.inCorner(u.st.x + 5) && !u.st.lean && u.st.x < E.Skate.SPURT_FROM) pd(u.btnX); if (!E.Skate.inCorner(u.st.x) && u.st.lean && !E.Skate.inCorner(u.st.x + 5)) pu(u.btnX); if (u.st.x > E.Skate.SPURT_FROM + 5 && !u.st.spurtUsed) { pu(u.btnX); pd(u.btnX); pu(u.btnX); } });
    }
  } else if (sc.kind === 'bob' && sc.phase === 'go') {
    if (!sc.st.boarded) { const fs = [...doc.querySelectorAll('#ctl .foot')]; if (fs.length) { const b = fs[footSide++ % 2]; pd(b); pu(b); } if (sc.st.x > 44) { const bb = q('#ctl .lean'); bb && (pd(bb), pu(bb)); } }
    else { const tg = E.Bob.target(sc.st.x + 8); sc.st.h += (tg + (rnd() - 0.5) * 0.1 - sc.st.h) * 0.3; }
  } else if (sc.kind === 'hockey') {
    const g = sc.g; [0, 1].forEach(i => { if (!sc.ptr || !Object.values(sc.ptr).length) { } }); const m = g.m[0]; m.tx = g.p.x - 0.05; m.ty = g.p.y + (rnd() - 0.5) * 0.05;
    if (P.stage.scene.g && w.eval('PLAY') && sc.g) { const m1 = g.m[1]; if (doc.querySelector('#hud') && sc.ptr !== undefined && sc.__h2) { m1.tx = g.p.x + 0.05; m1.ty = g.p.y; } }
  }
  const rd = q('#rDone'); if (rd) { log.push(q('.sheet').textContent.replace(/\s+/g, ' ').slice(0, 220)); click(rd); }
  const cd = q('#cDone'); if (cd) { log.push('CEREMONY cere=' + q('.ov').classList.contains('cere') + ' ' + q('.sheet').textContent.replace(/\s+/g, ' ').slice(0, 260)); click(cd); }
};
async function until(f, ms) { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout'); await sleep(50); } }
setInterval(() => { try { botFn(); } catch (e) { } }, 200);
(async () => {
  try {
    await sleep(300);
    console.log('home?', !!q('.evgrid'), 'cards', doc.querySelectorAll('.ev').length, [...doc.querySelectorAll('.ev b')].map(b => b.textContent).join('/'), 'title', q('.ttl').firstChild.textContent);
    const list = process.argv[2] === 'tour' ? [] : [['curling', 'solo'], ['curling', 'ai', 2], ['skijump', 'solo'], ['skijump', 'ai', 3], ['skate', 'ai', 3], ['skate', 'pvp', 'kB'], ['bob', 'solo'], ['bob', 'ai', 2], ['hockey', 'solo'], ['hockey', 'ai', 1]];
    for (const [ev, mode, arg] of list) {
      const t0 = Date.now(); w.eval(`quick('${ev}','${mode}',${typeof arg === 'string' ? "'" + arg + "'" : arg})`);
      await sleep(200); await until(() => !w.eval('PLAY') && !q('.ov'), 300000);
      console.log('done', ev, mode, ((Date.now() - t0) / 1000).toFixed(1) + 's', '| ' + log[log.length - 1]);
    }
    w.eval("TOURSET={kids:['kA','kB'],ai:[2],ev:['curling','skijump','skate','bob','hockey']}; tournament()");
    await sleep(300); await until(() => !w.eval('PLAY') && !q('.ov'), 900000);
    console.log('tour log:'); log.slice(-6).forEach(l => console.log(' -', l));
    const O = JSON.parse(w.localStorage.getItem('winterOlympics_v1')); console.log('OLY kids', JSON.stringify(O.kids).slice(0, 600));
    const bg = JSON.parse(w.localStorage.getItem('boardGames_v1')); console.log('board-games stars untouched', bg.kids.map(k => k.name + ':' + JSON.stringify(k.stars)).join(' '));
    console.log('now view', w.eval('VIEW'), 'rank rows', doc.querySelectorAll('.rkrow').length);
  } catch (e) { console.log('FAIL', e.message, w.eval('PLAY') && w.eval('PLAY.stage.scene && PLAY.stage.scene.kind'), q('.ov') && q('.ov').textContent.slice(0, 100)); }
  console.log('errors', errs.slice(0, 10)); process.exit(0);
})();
