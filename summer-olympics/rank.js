/* =====================================================================
 * 우리 집 서버 순위판 (하계·동계 올림픽 같이 쓰는 파일) — 2026-12-30
 *  - 패드·폰에서 한 기록을 가족앱 서버(논술홈런·챙김이·영단어·공부방과 같은 서버)에 모아서 순위판에 합쳐 보여요.
 *  - 로그인은 하나: 같은 사이트의 다른 가족 앱에서 '앱 여는 비밀번호'로 들어온 적이 있으면 그 입장권을 그대로 써요.
 *    처음이면 순위판의 '다른 기기 기록도 합치기'에서 앱 여는 비밀번호를 한 번 넣어요(다른 가족 앱도 같이 열려요).
 *  - 기기마다 자기 줄만 올려요. 다른 기기 기록은 받아서 보기만 하고, 이 기기 기록을 바꾸지 않아요.
 *  - 기록이 하나도 없는 아이는 안 올려요(빈 기기가 서버 기록을 덮지 않게). 서버도 한 번 더 막아요.
 *  - 비밀번호는 저장하지 않아요. 입장권(30일)만 이 기기에 남아요.
 * ===================================================================== */
const OlyRank = (function () {
  const GAS_URL = 'https://script.google.com/macros/s/AKfycbzctZ4rIchCJ72gkS3NUZJrEFgo7oE5Wvat1hlJ873sqM0wZwCf7-2TYLhejMrp7d918A/exec';   // 가족앱 서버 주소 (비밀값 아님)
  const TOKEN_KEYS = ['study_family', 'nonsul_token', 'eng_family', 'chaenggim_family'];   // 같은 집 다른 앱의 가족 입장권
  const DKEY = 'olyDevice_v1';   // 이 기기 이름 (아무 뜻 없는 글자, 하계·동계 같이 씀)
  let APP = '', getKids = () => [], onChange = () => {};
  const S = { rows: null, at: '', err: '', busy: false, timer: null, bad: {} };
  const ls = k => { try { return localStorage.getItem(k) || sessionStorage.getItem(k) || ''; } catch (e) { return ''; } };
  function device() {
    let d = ls(DKEY);
    if (!/^[a-z0-9]{8,40}$/.test(d)) { d = (Math.random().toString(36).slice(2, 12) + Date.now().toString(36)).replace(/[^a-z0-9]/g, ''); try { localStorage.setItem(DKEY, d); } catch (e) {} }
    return d;
  }
  function tokens() { const out = []; TOKEN_KEYS.forEach(k => { const t = ls(k); if (t && !S.bad[t] && out.indexOf(t) < 0) out.push(t); }); return out; }
  async function post(body) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { const e = new Error('인터넷이 끊겨 있어요'); e.code = 'NET'; throw e; }
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 25000);
    try {
      const res = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctrl.signal });
      return JSON.parse(await res.text());
    } catch (err) { const e = new Error('서버에 연결할 수 없어요'); e.code = 'NET'; throw e; }
    finally { clearTimeout(timer); }
  }
  // 가지고 있는 입장권을 차례로 써 봐요. 끝난 입장권은 이번에만 빼고(다른 앱 것은 지우지 않아요)
  async function call(action, payload) {
    for (const t of tokens()) {
      const j = await post({ action, token: t, payload });
      if (j && j.ok) return j.data;
      if (j && j.code === 'AUTH') { S.bad[t] = 1; continue; }
      const e = new Error((j && j.error) || '서버 오류'); e.code = 'SRV'; throw e;
    }
    const e = new Error('입장권이 없어요'); e.code = 'AUTH'; throw e;
  }
  function cacheKey() { return 'olyRankCache_' + APP; }
  function init(app, kidsFn, changeFn) {
    APP = app; getKids = kidsFn; onChange = changeFn || onChange;
    try { const c = JSON.parse(localStorage.getItem(cacheKey()) || 'null'); if (c && Array.isArray(c.rows)) { S.rows = c.rows; S.at = c.at || ''; } } catch (e) {}
    if (tokens().length) sync();
  }
  // 올리고(이 기기 줄) 받기(모든 기기 줄)
  async function sync() {
    if (S.busy || !APP) return; if (!tokens().length) { S.err = 'auth'; onChange(); return; }
    S.busy = true;
    try {
      const kids = getKids().filter(k => k.score > 0).map(k => ({ kid: k.kid, name: k.name, look: JSON.stringify(k.look || {}), data: JSON.stringify({ best: k.best, medals: k.medals, st: k.st }) }));
      if (kids.length) await call('oSave', { app: APP, device: device(), kids });
      const d = await call('oBoard', { app: APP });
      S.rows = (d && d.rows) || []; S.at = new Date().toISOString(); S.err = '';
      try { localStorage.setItem(cacheKey(), JSON.stringify({ rows: S.rows, at: S.at })); } catch (e) {}
    } catch (e) { S.err = e.code === 'AUTH' ? 'auth' : 'net'; }
    S.busy = false; onChange();
  }
  // 경기가 끝나면 조금 있다가 올려요 (연달아 하면 한 번만)
  function soon() { if (!tokens().length) return; clearTimeout(S.timer); S.timer = setTimeout(sync, 4000); }
  async function login(pw) {
    let j; try { j = await post({ action: 'login', payload: { password: String(pw || '') } }); } catch (e) { return '서버에 연결할 수 없어요. 인터넷을 확인해 주세요.'; }
    if (!j || !j.ok || !j.data || !j.data.token) return (j && j.error) || '들어가지 못했어요.';
    try { localStorage.setItem('study_family', j.data.token); } catch (e) { return '이 기기에 입장권을 저장하지 못했어요.'; }
    S.err = ''; await sync(); return '';
  }
  // 합치기: 이름이 같으면 한 사람. 이 기기 줄은 서버 것 대신 지금 기록을 써요.
  // 최고 기록은 기기들 중 가장 좋은 것, 메달·별은 기기마다 더해요.
  function merged(betterFn) {
    const me = device(), map = {}, order = [];
    const add = (name, look, best, medals, st, localKid) => {
      const key = String(name || '').trim(); if (!key) return;
      let g = map[key]; if (!g) { g = map[key] = { name: key, look: look || {}, best: {}, medals: { g: 0, s: 0, b: 0 }, st: 0, kid: '', devices: 0 }; order.push(key); }
      if (localKid) { g.kid = localKid; g.look = look || g.look; }
      g.devices++;
      Object.keys(best || {}).forEach(ev => { const v = Number(best[ev]); if (v > 0 && betterFn(ev, v, g.best[ev])) g.best[ev] = v; });
      const m = medals || {}; g.medals.g += Number(m.g) || 0; g.medals.s += Number(m.s) || 0; g.medals.b += Number(m.b) || 0; g.st += Number(st) || 0;
    };
    getKids().forEach(k => add(k.name, k.look, k.best, k.medals, k.st, k.kid));
    (S.rows || []).forEach(r => { if (r.device === me) return; let d = {}, look = {}; try { d = JSON.parse(r.data) || {}; } catch (e) {} try { look = JSON.parse(r.look) || {}; } catch (e) {} add(r.name, look, d.best, d.medals, d.st, ''); });
    return order.map(k => map[k]);
  }
  function state() { const has = tokens().length > 0; return { linked: has && S.err !== 'auth', rows: S.rows, at: S.at, err: S.err, busy: S.busy, others: (S.rows || []).filter(r => r.device !== device()).length }; }
  return { init, sync, soon, login, merged, state, device };
})();
