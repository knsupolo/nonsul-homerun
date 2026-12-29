/**
 * 논술홈런 — 앱 동작 (app.js) v1.9 (저장+새 데이터 한 번에, 서버 v1.8 thenBoot) · v1.8 (빠른 시작: 저장된 데이터로 먼저 그리고 뒤에서 새로 받기) · v1.7 (👨👩 아빠·엄마 부모 계정, 이모지 고르기, 설정 처음 값, 밝은·어두운 테마, 10분 자동 나가기)
 * - 섹션: CONFIG / STATE / STORAGE / API / 계산 연결 / 흐름(잠금·프로필·쓰기·부모) / RENDER 연결 / EVENTS
 * - CONFIG.GAS_URL이 비어 있으면 체험판(demo-server.js), 채우면 진짜 서버(Code.gs)와 통신
 * - 입장권 3종: 가족(기기에 기억) → 아이(PIN) / 부모(부모 비밀번호). 아이·부모 입장권은 기기에 저장하지 않음
 */

/** ===== CONFIG ===== */
const CONFIG = {
  APP_NAME: '논술홈런',
  GAS_URL: 'https://script.google.com/macros/s/AKfycbzctZ4rIchCJ72gkS3NUZJrEFgo7oE5Wvat1hlJ873sqM0wZwCf7-2TYLhejMrp7d918A/exec',                       // ← 구글 스크립트 웹앱 주소(…/exec)를 여기에. 비밀값 아님(보안은 비밀번호가 지킴)
  TOKEN_KEY: 'nonsul_token',         // 가족 입장권 보관 이름
  DRAFT_KEY: 'nonsul_draft_',        // 쓰다 만 글(초안) 보관 이름 + 프로필 id
  SEEN_KEY: 'nonsul_seen_or_',       // 이미 알려 준 쿠폰(주문) id 목록 + 프로필 id (새 쿠폰 알림용)
  IDLE_MS: 10 * 60 * 1000,           // v1.7: 10분 동안 아무것도 안 누르면 프로필 고르기로 (형제끼리 못 보게)
  PARENT_PICK_KEY: 'nonsul_parent_pick',   // 이 기기에서 마지막으로 고른 부모 (아빠/엄마)
  TIMEOUT: 30000, AI_TIMEOUT: 60000,
};
CONFIG.DEMO = !CONFIG.GAS_URL;

/** ===== STATE ===== */
const STATE = {
  familyToken: '', roleToken: '', role: '',   // role: child / parent
  view: 'loading', lockMode: 'login', lockMsg: '',
  profiles: [],            // 프로필 고르기용 (공개 정보만)
  parents: [], parentPick: '',   // v1.7 부모 계정 목록 [{id,name,emoji,ownPw}] + 로그인 때 고른 사람
  db: null,                // 지금 보는 데이터 {profiles, writings, badgeLog, coupons, levelLog, topics}
  topics: [],
  profileId: '', tab: 'home', parentKid: '',
  pinFor: '', pinTyped: '', pinFirst: '', pinStage: 'enter', pinMsg: '', parentMsg: '',
  topicCards: [], rerollLeft: 1, shopTab: 'items',
  growTab: 'grow', histSeason: '', hist: null, histWant: null, histFilter: 'all', histMore: false,   // v1.4 시즌 기록실
  write: null,             // 쓰는 중인 글 {writingId, topicId, level, parts, drafts[], step, loading}
  modal: '', toast: '', busy: '',
};

/** ===== STORAGE (실패해도 앱은 멈추지 않음) ===== */
function getItem(k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
function setItem(k, v, remember = true) { try { (remember ? localStorage : sessionStorage).setItem(k, v); } catch (e) { /* 저장 못 해도 이번 접속은 사용 가능 */ } }
function removeItem(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) { /* 무시 */ } }
function loadDraft(pid) { try { return JSON.parse(getItem(CONFIG.DRAFT_KEY + pid) || 'null'); } catch (e) { return null; } }
function saveDraft(pid, w) { if (w) setItem(CONFIG.DRAFT_KEY + pid, JSON.stringify({ ...w, loading: false })); }
function clearDraft(pid) { removeItem(CONFIG.DRAFT_KEY + pid); }

/** ===== API: 서버 통신은 이 함수 하나로만 ===== */
async function api(action, payload = {}, timeout = CONFIG.TIMEOUT, thenBoot) {
  const token = STATE.roleToken || STATE.familyToken;
  if (CONFIG.DEMO) { const d = await DemoServer.call(action, payload, token); return thenBoot ? { data: d, boot: null } : d; }
  if (!navigator.onLine) throw new Error('인터넷 연결이 끊겨 있어요. 와이파이를 확인해 주세요.');
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(CONFIG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // application/json 금지(CORS)
      body: JSON.stringify(thenBoot ? { action, token, payload, thenBoot } : { action, token, payload }), signal: ctrl.signal });
    let json; try { json = JSON.parse(await res.text()); }
    catch (e) { throw new Error('서버 응답을 읽을 수 없어요. 웹앱 배포(실행: 나 / 액세스: 모든 사용자)와 주소를 확인해 주세요.'); }
    if (!json.ok) { const err = new Error(json.error || '알 수 없는 오류가 생겼어요.'); err.code = json.code; throw err; }
    return thenBoot ? { data: json.data, boot: json.boot || null } : json.data;   // thenBoot: 저장 결과 + 새 화면 데이터
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('응답이 너무 늦어요. 잠시 후 다시 눌러 주세요.');
    if (err instanceof TypeError) throw new Error('서버에 연결할 수 없어요. 인터넷과 주소를 확인해 주세요.');
    throw err;
  } finally { clearTimeout(timer); }
}

/** 버튼 동작 감싸기: 로딩 표시 + 중복 클릭 방지 + 오류 처리 */
async function run(label, task) {
  if (STATE.busy) return;
  STATE.busy = label || '잠깐만요…'; render();
  try { return await task(); }
  catch (err) { handleError(err); }
  finally { STATE.busy = ''; render(); }
}
function handleError(err) {
  if (err && err.code === 'AUTH') {
    if (STATE.roleToken) { dropRole(); toast('입장 시간이 끝났어요. 다시 들어와 주세요.'); return; }
    if (window.FastKit) FastKit.clear('nonsul');   // 입장권이 끝났으면 저장해 둔 화면 데이터도 버림
    removeItem(CONFIG.TOKEN_KEY); STATE.familyToken = ''; STATE.view = 'lock'; STATE.lockMode = 'login';
    STATE.lockMsg = '다시 로그인해 주세요.'; render(); return;
  }
  toast(err && err.message ? err.message : String(err));
}

/** ===== 계산 연결 (render.js가 부르는 이름들) ===== */
const weekInfo = pid => ({ count: Calc.weekCount(STATE.db, pid) });
const nextBadge = pid => Calc.nextBadge(STATE.db, pid);
const badgeProgress = (pid, b) => Calc.badgeProgress(STATE.db, pid, b);
const growthStats = pid => Calc.growth(STATE.db, pid);
const levelReadiness = pid => Calc.readiness(STATE.db, pid);
const commentsForKid = pid => Calc.comments(STATE.db, pid);
const curProfile = () => STATE.db && Calc.profile(STATE.db, STATE.profileId);
const seasonInfo = pid => Season.status(STATE.db, pid);
const weekPendingOf = pid => Calc.weekPending(STATE.db, pid);
const todayCountOf = pid => Calc.todayCount(STATE.db, pid);

/** 주제 카드 3장: 관심사 2 + 넓히기 1 (넓히기 없으면 관심사 3), 최근 2주에 쓴 주제는 빼기 */
function drawTopics(p) {
  const recent = new Set(STATE.db.writings.filter(w => w.profileId === p.id && w.date >= addDays(todayStr(), -14)).map(w => w.topicId));
  const lvOk = t => p.writingLevel >= t.minLv && p.writingLevel <= t.maxLv && (!t.forProfiles || t.forProfiles.split(',').includes(p.id));
  const shuffle = a => a.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  let pool = STATE.topics.filter(t => lvOk(t) && !recent.has(t.id));
  if (pool.length < 3) pool = STATE.topics.filter(lvOk); // 주제가 모자라면 최근 것도 다시
  const mine = shuffle(pool.filter(t => p.interests.includes(t.cat)));
  const wide = shuffle(pool.filter(t => p.wide.includes(t.cat)));
  const pick = p.wide.length ? [...mine.slice(0, 2), ...wide.slice(0, 1)] : mine.slice(0, 3);
  const rest = shuffle(pool.filter(t => !pick.includes(t)));
  while (pick.length < 3 && rest.length) pick.push(rest.shift());
  return pick.map(t => t.id);
}

/** ===== 흐름: 잠금 → 프로필 ===== */
/** ===== v1.8 빠른 시작: 마지막으로 받은 데이터로 먼저 그리고 뒤에서 새로 받기 (common/fast-kit.js) ===== */
const FAST_APP = 'nonsul';
function fastGet(key) { return (window.FastKit && !CONFIG.DEMO) ? FastKit.get(FAST_APP, key, STATE.familyToken) : null; }
function fastSet(key, d) { if (window.FastKit && !CONFIG.DEMO) FastKit.set(FAST_APP, key, STATE.familyToken, d); }
function fastFresh(d) { return d && (!d.today || d.today === todayStr()); }   // 어제 데이터면 쓰지 않음 (날짜가 틀려 보이지 않게)
/** 뒤에서 새로 받다가 실패: 입장권 문제면 원래대로 처리, 인터넷 문제면 저장된 화면 그대로 두고 짧게 알림 */
function bgError(err) {
  if (err && (err.code === 'AUTH' || err.code === 'ROLE')) return handleError(err);
  console.warn('[빠른 시작] 새 데이터 받기 실패:', err && err.message);
  toast('최신 정보를 못 받았어요. 잠시 후 저절로 다시 받아요.');
}

/** ===== 흐름: 잠금 → 프로필 ===== */
async function boot() {
  STATE.familyToken = getItem(CONFIG.TOKEN_KEY);
  if (window.FastKit && !CONFIG.DEMO) FastKit.warm(CONFIG.GAS_URL);   // 구글 서버 미리 깨우기
  if (STATE.familyToken) {
    // 이미 로그인한 기기: 비밀번호 확인(authStatus) 왕복은 건너뜀 (입장권이 없어졌으면 서버가 AUTH로 알려 줌)
    const c = fastGet('profiles');
    if (c && c.profiles && c.profiles.length) {
      STATE.profiles = c.profiles; STATE.parents = c.parents || []; STATE.homeCards = fastGet('homeCards') || STATE.homeCards; STATE.view = 'profiles'; render();
      if (window.ProfileKit) ProfileKit.load().then(() => { if (STATE.view === 'profiles') render(); });
      showProfiles(true).catch(bgError);   // 뒤에서 새 목록
      return;
    }
  }
  STATE.view = 'loading'; render();
  try {
    if (STATE.familyToken) return await showProfiles();
    const s = await api('authStatus');
    if (!s.hasPassword) { STATE.view = 'lock'; STATE.lockMode = 'setup'; return render(); }
    if (!STATE.familyToken) { STATE.view = 'lock'; STATE.lockMode = 'login'; return render(); }
    await showProfiles();
  } catch (err) {
    if (err.code === 'AUTH') return handleError(err);
    STATE.view = 'error'; STATE.lockMsg = err.message; render();
  }
}
/** 첫 화면 아이 카드 숫자 (누적 편수·이번 주·오늘·연속) — 서버 Family.gs fHomeCards. 없거나 실패하면 학년·단계만 보여 줌 */
function loadHomeCards() {
  api('fHomeCards').then(d => { STATE.homeCards = (d && d.w) || {}; fastSet('homeCards', STATE.homeCards); if (STATE.view === 'profiles') render(); }).catch(() => { /* 그냥 넘어감 */ });
}
async function showProfiles(soft) {
  const r = await api('profiles'); STATE.profiles = r.profiles; STATE.parents = r.parents || [];
  fastSet('profiles', { profiles: r.profiles, parents: r.parents || [] });
  if (window.ProfileKit) ProfileKit.load().then(() => { if (STATE.view === 'profiles') render(); });   // 공용 프로필 사진 (없으면 이모지 그대로)
  loadHomeCards();
  if (soft && STATE.view !== 'profiles') return;   // 그사이 아이가 벌써 프로필을 눌렀으면 화면을 되돌리지 않음
  STATE.view = 'profiles'; if (!soft) STATE.modal = ''; render();   // 뒤에서 새로 받을 땐 열어 둔 창을 닫지 않음
}
function dropRole() { // 아이·부모 입장권 버리고 프로필 고르기로
  if (STATE.write && STATE.profileId) saveDraft(STATE.profileId, STATE.write);
  STATE.roleToken = ''; STATE.role = ''; STATE.profileId = ''; STATE.write = null; STATE.db = null; STATE.modal = '';
  STATE.hist = null; STATE.histSeason = ''; STATE.growTab = 'grow'; STATE.histFilter = 'all';   // 다른 아이 기록이 남지 않게
  STATE.view = 'profiles'; render();
  showProfiles(true).catch(handleError);
}
function onLockSubmit(e) {
  e.preventDefault();
  // 주의: run()이 화면을 다시 그리기 전에 입력값을 먼저 꺼내 둔다
  const vals = {}; ['pw1', 'pw2', 'pp1', 'pp2'].forEach(id => { vals[id] = (document.getElementById(id) || {}).value || ''; });
  const v = id => vals[id];
  const remember = document.getElementById('remember').checked;
  const setup = STATE.lockMode === 'setup';
  if (setup && v('pw1') !== v('pw2')) { STATE.lockMsg = '앱 여는 비밀번호 두 개가 서로 달라요.'; return render(); }
  if (setup && v('pp1') !== v('pp2')) { STATE.lockMsg = '부모 비밀번호 두 개가 서로 달라요.'; return render(); }
  run('확인 중…', async () => {
    try {
      const r = setup ? await api('setupPassword', { familyPassword: v('pw1'), parentPassword: v('pp1') }) : await api('login', { password: v('pw1') });
      STATE.familyToken = r.token; removeItem(CONFIG.TOKEN_KEY); setItem(CONFIG.TOKEN_KEY, r.token, remember); STATE.lockMsg = '';
      await showProfiles();
      if (setup) toast('비밀번호를 만들었어요. 잊지 않게 따로 적어 두세요.');
    } catch (err) { STATE.lockMsg = err.message; }
  });
}
function lockApp() {
  if (STATE.familyToken) api('logout').catch(() => {});
  if (window.FastKit) FastKit.clear(FAST_APP);   // v1.8 로그아웃하면 기기에 저장한 화면 데이터도 지움
  removeItem(CONFIG.TOKEN_KEY); STATE.familyToken = ''; STATE.roleToken = ''; STATE.db = null; STATE.view = 'lock'; STATE.lockMode = 'login'; STATE.lockMsg = ''; render();
}

/** ===== 아이 입장 (PIN) ===== */
function pickProfile(id) {
  const p = STATE.profiles.find(x => x.id === id);
  Object.assign(STATE, { pinFor: id, pinTyped: '', pinFirst: '', pinMsg: '', pinStage: p.hasPin ? 'enter' : 'new', view: 'pin' }); render();
}
function onPinKey(k) {
  if (STATE.busy) return;
  if (k === 'back') STATE.pinTyped = STATE.pinTyped.slice(0, -1);
  else if (STATE.pinTyped.length < 4) STATE.pinTyped += k;
  STATE.pinMsg = ''; render();
  if (STATE.pinTyped.length < 4) return;
  const typed = STATE.pinTyped; STATE.pinTyped = '';
  if (STATE.pinStage === 'new') { STATE.pinFirst = typed; STATE.pinStage = 'confirm'; return render(); }
  if (STATE.pinStage === 'confirm' && typed !== STATE.pinFirst) { STATE.pinStage = 'new'; STATE.pinMsg = '두 번 누른 숫자가 달라요. 처음부터 다시!'; return render(); }
  run('들어가는 중…', async () => {
    try {
      const r = await api('enterProfile', STATE.pinStage === 'confirm' ? { profileId: STATE.pinFor, newPin: typed } : { profileId: STATE.pinFor, pin: typed });
      if (r.needPin) { STATE.pinStage = 'new'; return; }
      if (window.SoundKit) SoundKit.play('ok');
      STATE.roleToken = r.token; STATE.role = 'child'; STATE.profileId = STATE.pinFor;
      await loadKid(true);
    } catch (err) { if (err.code) throw err; if (window.SoundKit) SoundKit.play('no'); STATE.pinMsg = err.message; }
  });
}
async function loadKid(first) {
  const pid = STATE.profileId;
  if (first) {   // v1.8 처음 들어갈 때: 이 아이의 저장된 데이터가 있으면 바로 보여 주고 뒤에서 새로 받기
    const c = fastGet('kid_' + pid);
    if (fastFresh(c)) { applyKid(c, true); refreshKidLater(pid); return; }
  }
  const d = await api('wBoot'); fastSet('kid_' + pid, d); applyKid(d, first);
}
function refreshKidLater(pid) {
  api('wBoot').then(d => {
    fastSet('kid_' + pid, d);
    if (STATE.role !== 'child' || STATE.profileId !== pid) return;   // 그사이 나갔으면 화면은 그대로
    STATE.db = d; STATE.topics = d.topics;
    if (!STATE.modal) showNewCoupons(pid);   // 새로 생긴 쿠폰 알림
    render();
  }).catch(bgError);
}
function applyKid(d, first) {
  STATE.db = d; STATE.topics = d.topics; STATE.hist = null;   // 점수가 바뀌었을 수 있어 기록실 다시 불러오기
  const p = curProfile();
  if (first) {
    STATE.view = 'kid'; STATE.tab = 'home'; STATE.rerollLeft = 1; STATE.topicCards = drawTopics(p);
    const dr = loadDraft(p.id); STATE.write = dr && dr.topicId && dr.level === p.writingLevel ? dr : null;
    showNewCoupons(p.id);
    if (!STATE.modal) firstGuide();
  }
}
/** 부모님이 사 줬거나(승인) 책을 다 읽어서 새로 생긴 쿠폰이 있으면 들어올 때 한 번 알려 줌 */
function showNewCoupons(pid) {
  let seen = null; try { seen = JSON.parse(getItem(CONFIG.SEEN_KEY + pid) || 'null'); } catch (e) { seen = null; }
  const mine = (STATE.db.orders || []).filter(o => o.profileId === pid);
  const fresh = seen ? mine.filter(o => o.status === 'owned' && !seen.includes(o.id)) : [];   // 처음 기기는 알림 없이 기억만
  if (fresh.length) STATE.modal = renderNewCoupons(fresh);
  setItem(CONFIG.SEEN_KEY + pid, JSON.stringify(mine.filter(o => o.status !== 'requested').map(o => o.id)));
}

/** ===== 쓰기 흐름 ===== */
function startWrite(topicId) {
  const p = curProfile();
  STATE.write = { writingId: '', topicId, level: p.writingLevel, parts: {}, drafts: [], step: 'edit', loading: false };
  STATE.tab = 'write'; saveDraft(p.id, STATE.write); render(); window.scrollTo(0, 0);
}
async function submitDraft() {
  const W = STATE.write; const L = lvInfo(W.level);
  if (charLen(W.parts) < Math.ceil(L.min / 2)) return toast(`조금만 더 써 볼까요? 최소 ${Math.ceil(L.min / 2)}자는 있어야 코치가 읽을 수 있어요.`);
  if (W.loading) return;
  W.loading = true; render();
  try {
    const r = await api('wSubmitDraft', { writingId: W.writingId, topicId: W.topicId, parts: W.parts }, CONFIG.AI_TIMEOUT);
    W.writingId = r.writingId; W.drafts.push(r.draft); W.step = 'coach'; if (window.SoundKit) SoundKit.play('hint');   // 코치 도착: 띠링
    if (r.draft.aiStatus === 'fallback') toast('AI 코치가 쉬는 중이라 기본 코치가 봤어요.');
  } catch (err) { handleError(err); }
  finally { W.loading = false; saveDraft(STATE.profileId, W); render(); }
  const c = document.querySelector('.coach'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function finishWrite() {
  run('기록하는 중…', async () => {
    // 12/29 끝내기 + 새 화면 데이터를 서버 한 번 왕복으로 (서버 thenBoot). 서버가 옛 버전이면 예전처럼 따로 다시 받음
    const x = await api('wFinish', { writingId: STATE.write.writingId }, CONFIG.TIMEOUT, 'wBoot'); const g = x.data;
    clearDraft(STATE.profileId); STATE.write = null; STATE.tab = 'home';
    if (x.boot) { fastSet('kid_' + STATE.profileId, x.boot); applyKid(x.boot, false); } else await loadKid(false);
    STATE.topicCards = drawTopics(curProfile());
    STATE.modal = renderCelebrate(g);
    if (window.SoundKit) { SoundKit.play('stamp'); SoundKit.play('end', 450); }   // 안타! 도장 쾅 → 빠라밤
    window.scrollTo(0, 0);
  });
}

/** ===== 부모 ===== */
function onParentSubmit(e) {
  e.preventDefault();
  if (STATE.parents.length && !STATE.parentPick) { STATE.parentMsg = '아빠·엄마 중 누구인지 먼저 골라 주세요.'; return render(); }
  const pw = document.getElementById('ppw').value; // 화면이 다시 그려지기 전에 꺼내 둠
  run('확인 중…', async () => {
    try {
      const parentId = STATE.parentPick || undefined;
      const r = await api('enterParent', { parentPassword: pw, parentId });
      if (parentId) setItem(CONFIG.PARENT_PICK_KEY, parentId);
      STATE.roleToken = r.token; STATE.role = 'parent'; await loadParent(true); STATE.view = 'parent'; STATE.parentMsg = ''; firstGuide();
    } catch (err) { if (err.code) throw err; STATE.parentMsg = err.message; }
  });
}
async function loadParent(first) {
  if (first) {   // v1.8 부모 화면도 저장된 데이터로 먼저 (부모 비밀번호는 매번 확인한 뒤)
    const c = fastGet('parent');
    if (fastFresh(c)) {
      applyParent(c);
      api('wParentBoot').then(d => { fastSet('parent', d); if (STATE.role === 'parent') { applyParent(d, true); render(); } }).catch(bgError);
      return;
    }
  }
  const d = await api('wParentBoot'); fastSet('parent', d); applyParent(d);
}
function applyParent(d, keepHist) {
  STATE.db = d; STATE.topics = d.topics; if (!keepHist) STATE.hist = null;
  if (!d.profiles.some(p => p.id === STATE.parentKid)) STATE.parentKid = d.profiles[0] ? d.profiles[0].id : '';
}
/** v1.9 저장하고 새 데이터 받기를 서버 한 번 왕복으로 (서버 v1.8 thenBoot). 서버가 옛 버전이면 예전처럼 따로 다시 받음 */
async function saveAndReload(action, payload, timeout) {
  const child = STATE.role === 'child';
  const r = await api(action, payload, timeout || CONFIG.TIMEOUT, child ? 'wBoot' : 'wParentBoot');
  if (r.boot && child) { fastSet('kid_' + STATE.profileId, r.boot); applyKid(r.boot, false); }
  else if (r.boot) { fastSet('parent', r.boot); applyParent(r.boot); }
  else if (child) await loadKid(false); else await loadParent();
  playFor(action, r.data, payload);
  return r.data;
}
/** v1.9.1 🔊 효과음 (common/sound-kit.js · 하하하 별 정원과 같은 소리). 서버 일이 잘 끝났을 때 일 이름별 소리 */
let LV_UP = false;   // 단계 올림(빠밤!) / 내림 구분
const SEND_SFX = {
  wConfirm: r => (r.badges || []).length ? 'badge' : 'ok', wReply: r => (r.badges || []).length ? 'badge' : 'ok',
  wComment: 'ok', wReject: 'hint', wReadLog: r => r.canFinish ? 'lvl' : 'ok', wReadConfirm: (r, p) => p.ok ? 'badge' : 'hint',
  wSetLevel: () => LV_UP ? 'lvl' : 'hint', wBookRequest: 'ok', wRest: 'ok', wResetPin: 'ok', wParentSave: 'ok', wSetSeason: 'ok', wAddTopic: 'ok'
};
function playFor(action, r, payload) {
  if (!window.SoundKit) return; const f = SEND_SFX[action]; if (!f) return;
  try { const n = typeof f === 'function' ? f(r || {}, payload || {}) : f; if (n) SoundKit.play(n); } catch (e) { /* 소리가 안 나도 앱은 계속 */ }
}
function parentDo(label, action, payload, msg) {
  return run(label, async () => { await saveAndReload(action, payload); if (msg) toast(msg); });
}
function kidDo(label, action, payload, msg) {
  STATE.modal = '';
  return run(label, async () => { await saveAndReload(action, payload); if (msg) toast(msg); });
}
/** 한 번 더 묻는 창: "예"를 누르면 같은 동작을 data-yes로 다시 부름 */
function renderAsk(title, body, act, id, yes) {
  return `<div class="modal-bg" data-act="closeModalBg"><div class="modal" role="dialog" aria-label="${esc(title)}">
    <h2 class="display">${esc(title)}</h2><p>${esc(body)}</p>
    <div class="btn-row"><button class="btn btn-main" data-act="${act}" data-id="${esc(id)}" data-yes="1">${esc(yes)}</button><button class="btn btn-ghost" data-act="closeModal">아니요</button></div></div></div>`;
}

/** ===== RENDER 연결: 상태에 맞는 화면 하나를 그림 ===== */
function render() {
  const root = document.getElementById('app'); let html = ''; STATE.histWant = null;
  const v = STATE.view;
  if (v === 'loading') html = '<div class="lock"><div class="lock-card"><div class="ball"></div><p class="sub">불러오는 중…</p></div></div>';
  else if (v === 'error') html = `<div class="lock"><div class="lock-card"><div class="ball"></div><p class="err">${esc(STATE.lockMsg)}</p><button class="btn btn-main wide" data-act="retry">다시 시도</button></div></div>`;
  else if (v === 'lock') html = renderLock(STATE.lockMode, STATE.lockMsg);
  else if (v === 'profiles') html = renderProfiles();
  else if (v === 'pin') html = renderPin(STATE.profiles.find(x => x.id === STATE.pinFor), STATE.pinTyped, STATE.pinMsg, STATE.pinStage);
  else if (v === 'parentLogin') html = renderParentLogin(STATE.parentMsg);
  else if (v === 'parent' && STATE.db) html = renderParent();
  else if (v === 'kid' && STATE.db) {
    const p = curProfile(); const t = STATE.tab;
    const inner = t === 'write' && STATE.write ? renderWrite(p) : t === 'list' ? renderList(p) : t === 'badges' ? renderBadges(p)
      : t === 'shop' ? renderShop(p) : t === 'read' ? renderReading(p) : t === 'growth' ? renderGrowth(p) : renderKidHome(p);
    html = renderKidShell(p, inner);
  }
  const busy = STATE.busy ? `<div class="busy" role="status"><span class="ball sm spin"></span> ${esc(STATE.busy)}</div>` : '';
  root.innerHTML = html + (STATE.modal || '') + busy + (STATE.toast ? `<div class="toast" role="status">${esc(STATE.toast)}</div>` : '');
  loadHistory();
}
/** v1.6 사용법 카드 (아이 ❓ / 부모 📖). 처음 들어올 때 한 번 자동으로 보여 줌 */
const KID_GUIDE = { key: 'nonsul-kid', title: '논술홈런 사용법', cards: [
  { emoji: '✏️', title: '하루 한 타석', text: '홈에서 주제를 골라 글을 써요. 하루에 3편까지 쓸 수 있어요.' },
  { emoji: '🧢', title: '코치의 힌트', text: '코치에게 보내면 힌트를 줘요. 힌트를 보고 직접 고치면 +3점!' },
  { emoji: '📮', title: '부모님 확인', text: '다 쓰면 부모님께 가요. 부모님이 "인정"하면 ⭐ 점수가 들어와요.' },
  { emoji: '🎯', title: '주 목표와 연속', text: '이번 주 목표를 채우면 +40점! 몇 주 연속으로 채우면 보너스가 더 커져요.' },
  { emoji: '🏪', title: '우리집 상점', text: '위쪽 ⭐를 누르면 상점이에요. 사고 싶은 걸 고르면 부모님이 사 줘요. 쿠폰은 주말에 써요.' },
  { emoji: '🏦', title: '별 은행', text: '점수를 적금에 넣으면 이자가 붙어요. 끝까지 기다리면 이자를 다 받아요!' },
  { emoji: '📚', title: '독서 기록', text: '책장에서 책을 골라 매일 몇 쪽까지 읽었는지 적어요. 다 읽으면 🍪 간식 쿠폰!' },
  { emoji: '⏱', title: '시계와 초시계', text: '🕐는 큰 시계, ⏱는 초시계예요. 켜 두면 화면이 꺼지지 않아요.' },
] };
const PARENT_GUIDE = { key: 'nonsul-parent', title: '부모 가이드', cards: [
  { emoji: '✅', title: '글 인정하기', text: '맨 위 "인정 기다리는 글"에서 읽고 ✅ 인정. 아쉬우면 이유를 적어 "다시 써 보자"로 돌려보내요. 인정한 글만 점수·누적·연속에 들어가요.' },
  { emoji: '💬', title: '칭찬 + 질문 댓글', text: '최근 글을 눌러 칭찬 한 줄과 질문 하나를 남겨요. 아이가 답하면 +2점이에요.' },
  { emoji: '🏪', title: '상점 요청', text: '"사 주기"를 누르면 그때 점수가 빠지고 쿠폰이 생겨요. 아이가 주말에 쿠폰을 쓰면 "사용 완료"로 도장을 찍어요.' },
  { emoji: '📚', title: '책장과 다 읽음', text: '책장에 추천 책을 넣고(누구에게 고르기), 아이 신청 책을 승인해요. 다 읽음을 확인하면 🍪 5,000원 쿠폰이 자동으로 가요.' },
  { emoji: '📊', title: '점수 리포트', text: '최근 4주 번 점수·쓴 점수를 보고 2주마다 상품 가격을 조정해요. 특별한 일은 점수 조정으로 더하거나 빼요(배율 없음).' },
  { emoji: '🛌', title: '휴식권·쉬기', text: '아프거나 바쁜 주는 휴식권으로 연속을 지켜 줘요. 길게 쉴 때는 아이 설정에서 ⏸️ 잠시 쉬기.' },
  { emoji: '👨‍👩', title: '아빠·엄마 따로 들어오기', text: '부모 모드에 들어올 때 아빠·엄마를 골라요. 댓글·인정·상점·독서 확인에 누가 했는지 이름이 남아요. 각자 비밀번호는 아래 "비밀번호 바꾸기"에서 만들어요.' },
  { emoji: '↺', title: '처음 값·테마', text: '설정 칸 옆 "↺ 처음 값"을 누르면 처음 설정으로 바뀌고, "↻ 다시 실행"으로 바로 되돌릴 수 있어요. 저장을 눌러야 적용돼요. 🌓 버튼으로 밝은·어두운·시간 맞춤 테마를 골라요.' },
  { emoji: '📅', title: '시즌(학기) 바꾸기', text: '새 학기에 시즌 설정의 시작·끝 날짜를 바꾸면 보너스가 처음부터 다시 시작되고, 지난 시즌은 🏆 시즌 기록실에 남아요. 학년은 아이 설정에서 올려요.' },
] };
function firstGuide() {   // 처음 한 번만 자동으로
  const g = STATE.role === 'parent' ? PARENT_GUIDE : KID_GUIDE;
  if (window.FamilyKit) setTimeout(() => { if (!STATE.modal) FamilyKit.autoGuide(Object.assign({}, g, { icon: STATE.role === 'parent' ? '📖' : '❓' })); }, 600); // 7일·30일 안 보기 가능
}
/** v1.4 시즌 기록실: 화면에 기록실이 있으면 그 시즌 점수 내역을 한 번 불러옴 (불러온 건 기억) */
function loadHistory() {
  const w = STATE.histWant; if (!w || !STATE.roleToken) return;
  if (STATE.hist && STATE.hist.key === w.key) return;
  STATE.hist = { key: w.key, loading: true, points: [] };
  api(w.parent ? 'wHistoryAll' : 'wHistory', { profileId: w.pid, start: w.start, end: w.end })
    .then(r => { if (STATE.hist && STATE.hist.key === w.key) { STATE.hist = { key: w.key, loading: false, points: r.points || [] }; render(); } })
    .catch(err => { STATE.hist = { key: w.key, loading: false, points: [] }; handleError(err); });
}
/** v1.5 별 은행 실시간 이자: 화면에 적금 카드가 있으면 1초마다 숫자만 바꿈 (전체를 다시 그리지 않음) */
setInterval(() => {
  document.querySelectorAll('[data-live]').forEach(el => {
    const v = { amount: +el.dataset.amt, rate: +el.dataset.rate, start: el.dataset.start, end: el.dataset.end };
    const i = Bank.liveInterest(v); el.textContent = (v.amount + i).toFixed(3);
    const ie = document.querySelector(`[data-live-i="${el.dataset.live}"]`); if (ie) ie.textContent = i.toFixed(3);
  });
}, 1000);
let toastTimer = 0;
function toast(msg) { STATE.toast = msg; render(); clearTimeout(toastTimer); toastTimer = setTimeout(() => { STATE.toast = ''; const t = document.querySelector('.toast'); if (t) t.remove(); }, 3000); }

/** ===== v1.7 화면 테마 (기기마다 localStorage 'familyTheme') =====
 * mode: system(기기 설정) / time(시간 맞춤: day시~night시 밝게) / light / dark
 * index.html 머리에도 같은 계산이 있어 처음 켤 때 번쩍이지 않음 */
function themePref() {
  let t = {}; try { t = JSON.parse(localStorage.getItem(THEME_KEY) || '{}') || {}; } catch (e) { t = {}; }
  return { mode: ['system', 'time', 'light', 'dark'].includes(t.mode) ? t.mode : 'system', day: Number.isInteger(t.day) ? t.day : 7, night: Number.isInteger(t.night) ? t.night : 19 };
}
function applyTheme() {
  const t = themePref(); const h = new Date().getHours();
  const v = t.mode === 'light' || t.mode === 'dark' ? t.mode : t.mode === 'time' ? ((t.day < t.night ? h >= t.day && h < t.night : h >= t.day || h < t.night) ? 'light' : 'dark') : '';
  if (v) document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme;
}
function setTheme(patch) { try { localStorage.setItem(THEME_KEY, JSON.stringify(Object.assign(themePref(), patch))); } catch (e) { /* 저장 못 해도 이번엔 적용 */ } applyTheme(); }
setInterval(applyTheme, 60000);   // 시간 맞춤: 1분마다 확인
/** ===== v1.7 설정 처음 값 ===== */
function fieldDefault(btn, quiet) {
  const input = document.getElementById(btn.dataset.for); if (!input) return false;
  const def = btn.dataset.def; if (String(input.value) === String(def)) { if (!quiet) defNote(input.form, '이미 처음 값이에요.'); return false; }
  if (input.tagName === 'SELECT' && ![...input.options].some(o => o.value === def)) input.insertAdjacentHTML('afterbegin', `<option value="${esc(def)}">${esc(def)}</option>`);
  btn.dataset.prev = input.value; input.value = def; input.classList.add('changed');
  btn.dataset.act = 'fieldRedo'; btn.textContent = '↻ 다시 실행'; btn.title = '바꾸기 전 값(' + btn.dataset.prev + ')으로 되돌리기';
  if (!quiet) defNote(input.form, `↺ 처음 값(${def})으로 바꿨어요. 저장을 눌러야 적용돼요.`);
  return true;
}
function fieldRedo(btn) {
  const input = document.getElementById(btn.dataset.for); if (!input) return;
  input.value = btn.dataset.prev; input.classList.remove('changed');
  btn.dataset.act = 'fieldDefault'; btn.textContent = '↺ 처음 값'; btn.title = '처음 값: ' + btn.dataset.def;
  defNote(input.form, '↻ 바꾸기 전 값으로 되돌렸어요.');
}
function defNote(form, msg) {   // 알림(toast)은 화면을 다시 그려 입력 칸이 원래대로 돌아가므로, 폼 안에 글로 보여 줌
  const n = form && form.querySelector('.def-note'); if (n) { n.textContent = msg; n.hidden = false; } else if (form && form.dataset.shop) form.querySelector('input').title = msg;
}

/** ===== EVENTS ===== */
const byId = (arr, id) => (arr || []).find(x => x.id === id);
const ACTIONS = {
  retry: () => boot(),
  lockApp: () => lockApp(),
  pickProfile: el => pickProfile(el.dataset.id),
  pickParent: () => { const last = getItem(CONFIG.PARENT_PICK_KEY); STATE.parentPick = STATE.parents.some(x => x.id === last) ? last : '';
    STATE.parentMsg = ''; STATE.view = 'parentLogin'; render(); const i = document.getElementById('ppw'); if (i && !i.disabled) i.focus(); },
  profileOpen: el => {   // 👤 공용 프로필 편집 (챙김이·영단어 저금통과 같은 한 줄)
    if (!window.ProfileKit) return toast('프로필 창을 불러오지 못했어요. 새로고침해 주세요.');
    run('불러오는 중…', async () => { await ProfileKit.load(); ProfileKit.open({ pid: el.dataset.id, onSaved: pr => parentDo('새로 고치는 중…', 'wParentBoot', {}, `👤 ${pr.nickname || ''} 프로필을 저장했어요 (세 앱 같이)`) }); });
  },
  pickParentWho: el => { STATE.parentPick = el.dataset.id; STATE.parentMsg = ''; render(); const i = document.getElementById('ppw'); if (i) i.focus(); },
  /* v1.7 테마 */
  themeOpen: () => { STATE.modal = renderTheme(); render(); },
  themeSet: el => { setTheme({ mode: el.dataset.mode }); STATE.modal = renderTheme(); render(); },
  /* v1.7 설정 처음 값: 입력 칸만 바꾸고(저장 전), 같은 버튼이 "↻ 다시 실행"이 되어 바로 되돌릴 수 있음 */
  fieldDefault: el => fieldDefault(el),
  fieldRedo: el => fieldRedo(el),
  formDefault: el => { const f = document.getElementById(el.dataset.form); if (!f) return;
    let n = 0; f.querySelectorAll('[data-act="fieldDefault"]').forEach(b => { if (fieldDefault(b, true)) n++; });
    defNote(f, n ? `↺ ${n}칸을 처음 값으로 바꿨어요. 저장을 눌러야 적용돼요. (칸마다 ↻ 다시 실행으로 되돌리기)` : '이미 모두 처음 값이에요.'); },
  shopAllDefault: () => run('가격 되돌리는 중…', async () => {
    const D = STATE.db.defaults || { shop: {} }; const list = (STATE.db.shopAll || []).filter(x => D.shop[x.id] !== undefined && D.shop[x.id] !== x.cost);
    for (const x of list) await api('shopSave', { id: x.id, cost: D.shop[x.id] });
    await loadParent(); toast(`상품 ${list.length}개 가격을 처음 값으로 돌렸어요.`); }),
  defaultsSave: el => { if (!el.dataset.yes) { STATE.modal = renderAsk('지금 설정을 처음 값으로?', '아이 설정·시즌·상품 가격의 지금 값이 새 "처음 값"이 돼요. 예전 처음 값은 사라져요.', 'defaultsSave', '', '네, 저장'); return render(); }
    STATE.modal = ''; parentDo('저장 중…', 'wDefaultsSave', {}, '지금 설정을 "처음 값"으로 저장했어요.'); },
  pinKey: el => onPinKey(el.dataset.k),
  backToProfiles: () => dropRole(),
  tab: el => { if (STATE.write && STATE.tab === 'write') saveDraft(STATE.profileId, STATE.write); STATE.tab = el.dataset.tab; render(); window.scrollTo(0, 0); },
  reroll: () => { if (!STATE.rerollLeft) return; STATE.rerollLeft--; STATE.topicCards = drawTopics(curProfile()); render(); },
  startWrite: el => startWrite(el.dataset.id),
  resumeDraft: () => { STATE.write = loadDraft(STATE.profileId); if (STATE.write) { STATE.tab = 'write'; render(); } },
  leaveWrite: () => { saveDraft(STATE.profileId, STATE.write); STATE.tab = 'home'; render(); toast('초안을 저장했어요. 홈에서 이어 쓸 수 있어요.'); },
  submitDraft: () => submitDraft(),
  rewrite: () => { STATE.write.step = 'edit'; saveDraft(STATE.profileId, STATE.write); render(); const t = document.querySelector('.paper'); if (t) t.focus(); },
  finishWrite: () => finishWrite(),
  closeModal: () => { STATE.modal = ''; render(); },
  closeModalBg: (el, e) => { if (e.target === el) { STATE.modal = ''; render(); } },
  openWriting: el => {
    const w = byId(STATE.db.writings, el.dataset.id);
    if (w.comment && !w.comment.seen) { w.comment.seen = true; api('wSeen', { writingId: w.id }).catch(() => {}); }
    STATE.modal = renderWritingDetail(w, false); render();
  },
  openWritingParent: el => { STATE.modal = renderWritingDetail(byId(STATE.db.writings, el.dataset.id), true); render(); },
  /* ---- 상점 (아이) ---- */
  shopTab: el => { STATE.shopTab = el.dataset.tab; render(); },
  growTab: el => { STATE.growTab = el.dataset.tab; render(); },
  /* ---- v1.6 공용 시계·초시계·가이드 (family-kit.js) ---- */
  kitClock: () => window.FamilyKit ? FamilyKit.clock() : toast('시계를 불러오지 못했어요. 새로고침해 주세요.'),
  kitGuide: () => window.FamilyKit ? FamilyKit.guide(STATE.role === 'parent' ? PARENT_GUIDE : KID_GUIDE) : toast('사용법을 불러오지 못했어요. 새로고침해 주세요.'),
  kitTimer: () => {
    if (!window.FamilyKit) return toast('초시계를 불러오지 못했어요. 새로고침해 주세요.');
    FamilyKit.timer({ labels: ['글쓰기', '책 읽기', '공부'], task: null,
      onSave: (min, label) => {
        if (label === '책 읽기') { STATE.tab = 'read'; render(); toast(`📚 ${min}분 읽었어요! 오늘 몇 쪽까지 읽었는지 기록해요`); }
        else toast(`⏱ ${label} ${min}분! 잘했어요 👍`);
      } });
  },
  histFilter: el => { STATE.histFilter = el.dataset.f; STATE.histMore = false; render(); },
  histMore: () => { STATE.histMore = true; render(); },
  buy: el => { const it = byId(STATE.db.shop, el.dataset.id); if (!it) return;
    if (!el.dataset.yes) { STATE.modal = renderAsk(`${it.emoji} ${it.title}`, `⭐ ${it.cost.toLocaleString()}점으로 살까요? 부모님이 승인하면 점수가 빠지고 쿠폰이 생겨요.`, 'buy', it.id, '사 주세요!'); return render(); }
    kidDo('보내는 중…', 'shopBuy', { shopId: it.id }, '부모님께 사 달라고 보냈어요! 📮'); },
  useCoupon: el => { const o = byId(STATE.db.orders, el.dataset.id); if (!o) return;
    if (!el.dataset.yes) { STATE.modal = renderAsk(`${o.emoji} ${o.title}`, '지금 이 쿠폰을 쓸까요? 부모님이 확인하면 "사용 완료" 도장이 찍혀요.', 'useCoupon', o.id, '쓸래요!'); return render(); }
    kidDo('보내는 중…', 'couponUse', { orderId: o.id, demoAnyDay: CONFIG.DEMO }, '부모님께 쿠폰을 쓴다고 알렸어요! 🎉'); },
  cancelOrder: el => kidDo('취소하는 중…', 'orderCancel', { orderId: el.dataset.id }, '취소했어요.'),
  bankBreak: el => { const v = byId(STATE.db.savings, el.dataset.id); if (!v) return;
    const brk = Bank.breakInterest(v, STATE.db.breakRate ?? 0.3); const full = Math.round(v.amount * v.rate);
    if (!el.dataset.yes) { STATE.modal = renderAsk('적금 깨기', `지금 깨면 ⭐ ${v.amount + brk} (이자 +${brk})를 받아요. ${v.end.slice(5).replace('-', '/')}까지 기다리면 ⭐ ${v.amount + full} (이자 +${full})! 정말 깰까요?`, 'bankBreak', v.id, '깰래요'); return render(); }
    kidDo('깨는 중…', 'bankBreak', { savingId: v.id }, `⭐ ${v.amount + brk}점이 돌아왔어요.`); },
  // 🛒 우리집 상점 팝업 (세 앱 같은 창, 공용 부품 shop-kit.js). 아래 🏪 상점 탭도 그대로 있음
  shopKit: () => {
    if (!window.ShopKit) return toast('상점을 불러오지 못했어요. 새로고침해 주세요.');
    const isP = STATE.role === 'parent';
    ShopKit.open({ api, role: isP ? 'parent' : 'child',
      onClose: changed => { if (!changed) return; (isP ? loadParent(false) : loadKid(false)).then(() => render()).catch(() => { /* 다음에 새로 받음 */ }); } });
  },
  goWallet: () => { STATE.modal = ''; STATE.tab = 'shop'; STATE.shopTab = 'wallet'; render(); window.scrollTo(0, 0); },
  /* ---- 독서 (아이) ---- */
  readStart: el => kidDo('시작하는 중…', 'wReadStart', { bookId: el.dataset.id }, '읽기 시작! 읽은 쪽을 매일 기록해요 📖'),
  readDrop: el => { if (!el.dataset.yes) { STATE.modal = renderAsk('그만 읽기', '이 책을 그만 읽을까요? 나중에 책장에서 다시 시작할 수 있어요.', 'readDrop', el.dataset.id, '그만 읽을래요'); return render(); }
    kidDo('바꾸는 중…', 'wReadDrop', { readingId: el.dataset.id }, '다른 재미있는 책을 골라 봐요!'); },
  /* ---- 부모: 상점·독서 ---- */
  orderOk: el => run('승인 중…', async () => { const r = await saveAndReload('orderDecide', { orderId: el.dataset.id, ok: true }); toast(r.status === 'used' ? '테마를 열어 줬어요! (챙김이에서 바로 써요)' : '사 줬어요. 아이 쿠폰 지갑에 들어갔어요.'); }),
  orderNo: el => parentDo('돌려주는 중…', 'orderDecide', { orderId: el.dataset.id, ok: false }, '다음에 사기로 했어요. 점수는 그대로예요.'),
  useOk: el => parentDo('확인 중…', 'orderDecide', { orderId: el.dataset.id, ok: true }, '쿠폰에 "사용 완료" 도장!'),
  useNo: el => parentDo('돌려주는 중…', 'orderDecide', { orderId: el.dataset.id, ok: false }, '쿠폰을 아이 지갑으로 돌려줬어요.'),
  shopToggle: el => parentDo('바꾸는 중…', 'shopSave', { id: el.dataset.id, active: !!el.dataset.on }, el.dataset.on ? '상품을 다시 올렸어요.' : '상품을 내렸어요.'),
  bookOk: el => parentDo('넣는 중…', 'wBookDecide', { bookId: el.dataset.id, ok: true }, '책장에 넣었어요. 아이가 읽기 시작할 수 있어요.'),
  bookNo: el => parentDo('바꾸는 중…', 'wBookDecide', { bookId: el.dataset.id, ok: false }, '다른 책을 함께 골라 봐요.'),
  bookHide: el => parentDo('빼는 중…', 'wBookSave', { id: el.dataset.id, hide: true }, '책장에서 뺐어요.'),
  readOk: el => parentDo('확인 중…', 'wReadConfirm', { readingId: el.dataset.id, ok: true }, '다 읽음 확인! 🍪 간식 5,000원 쿠폰을 보냈어요.'),
  readNo: el => parentDo('돌려주는 중…', 'wReadConfirm', { readingId: el.dataset.id, ok: false }, '"읽는 중"으로 돌려보냈어요.'),
  parentKid: el => { STATE.parentKid = el.dataset.id; render(); },
  confirmWriting: el => run('인정하는 중…', async () => {
    const r = await saveAndReload('wConfirm', { writingId: el.dataset.id }); STATE.modal = '';
    const b = (r.badges || []).map(x => badgeById(x)).filter(Boolean);
    toast([`인정했어요! ⭐ +${r.points}점`, b.length ? `뱃지 ${b.map(x => x.emoji + x.name).join(', ')}` : '', (r.bonus || []).length ? `보너스 ${r.bonus.join(', ')}` : ''].filter(Boolean).join(' · '));
  }),
  toggleRest: el => run('바꾸는 중…', async () => {
    const r = await saveAndReload('wRest', { profileId: STATE.parentKid, monday: el.dataset.m, on: !!el.dataset.on });
    toast(el.dataset.on ? `휴식권을 썼어요. 이 주는 연속이 안 끊겨요.${(r.bonus || []).length ? ' 보너스: ' + r.bonus.join(', ') : ''}` : '휴식권을 돌려받았어요.');
  }),
  levelUp: () => changeLevel(1), levelDown: () => changeLevel(-1),
  resetPin: () => parentDo('초기화 중…', 'wResetPin', { profileId: STATE.parentKid }, '숫자 비밀번호를 지웠어요. 아이가 다음에 들어올 때 새로 만들어요.'),
  toggleStatus: () => { const k = byId(STATE.db.profiles, STATE.parentKid); parentDo('바꾸는 중…', 'wUpdateProfile', { profileId: k.id, fields: { status: k.status === 'paused' ? 'active' : 'paused' } }, k.status === 'paused' ? `${k.nickname} 시작!` : `${k.nickname} 잠시 쉬기`); },
  resetDemo: () => { DemoServer.reset(); if (STATE.profileId) clearDraft(STATE.profileId); dropRole(); toast('체험 데이터를 처음 상태로 되돌렸어요.'); },
  parentLogout: () => lockApp(),
};
function changeLevel(d) {
  const k = byId(STATE.db.profiles, STATE.parentKid); const to = Math.min(6, Math.max(1, k.writingLevel + d));
  if (to === k.writingLevel) return;
  LV_UP = d > 0;
  parentDo('바꾸는 중…', 'wSetLevel', { profileId: k.id, toLevel: to }, d > 0 ? `${k.nickname} Lv.${to} ${lvInfo(to).name}(으)로 올렸어요!` : `Lv.${to}에서 다시 연습해요.`);
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.act]; if (fn) fn(el, e);
});
document.addEventListener('submit', e => {
  const f = e.target; const val = id => (document.getElementById(id) || {}).value || '';
  if (f.id === 'lockForm') return onLockSubmit(e);
  e.preventDefault();
  if (f.id === 'parentForm') return onParentSubmit(e);
  if (f.id === 'commentForm') {
    const id = f.dataset.id; const praise = val('cPraise'), question = val('cQuestion');
    return run('저장 중…', async () => {
      await saveAndReload('wComment', { writingId: id, praise, question });
      STATE.modal = renderWritingDetail(byId(STATE.db.writings, id), true); toast('댓글을 남겼어요. 아이 홈에 "새 댓글"로 떠요.');
    });
  }
  if (f.id === 'replyForm') {
    const id = f.dataset.id; const text = val('replyText');
    return run('보내는 중…', async () => {
      const g = await saveAndReload('wReply', { writingId: id, text });
      STATE.modal = renderWritingDetail(byId(STATE.db.writings, id), false);
      const b = (g.badges || []).map(x => BADGES.find(y => y.id === x)).filter(Boolean);
      toast(b.length ? `+2점! 그리고 ${b[0].emoji} ${b[0].name} 뱃지 발견!` : '답장 완료! +2점');
    });
  }
  if (f.id === 'kidForm') {
    return parentDo('저장 중…', 'wUpdateProfile', { profileId: STATE.parentKid, fields: { nickname: val('kNick'), emoji: val('kEmoji'), grade: val('kGrade'), goal: val('kGoal'), multiplier: val('kMult') } }, '아이 설정을 저장했어요.');
  }
  if (f.id === 'parentMeForm') {   // v1.7 부모 이름·이모지 (둘 다 저장)
    const rows = (STATE.db.parents || []).map(x => ({ id: x.id, name: (f.querySelector(`[data-pname="${x.id}"]`) || {}).value, emoji: val('pe_' + x.id) }));
    return run('저장 중…', async () => { for (const r of rows) await api('wParentSave', r); await loadParent(); STATE.parents = STATE.db.parents || STATE.parents; toast('부모 이름·이모지를 저장했어요.'); });
  }
  if (f.id === 'adjForm') {
    const delta = Number(val('adjDelta')); if (!delta) return toast('더하거나 뺄 점수를 써 주세요.');
    return parentDo('저장 중…', 'wAdjustPoints', { profileId: STATE.parentKid, delta, memo: val('adjMemo') || '부모 조정' }, `점수를 ${delta > 0 ? '+' : ''}${delta} 조정했어요.`);
  }
  if (f.dataset.shop) {
    const cost = Number(new FormData(f).get('cost'));
    return parentDo('저장 중…', 'shopSave', { id: f.dataset.shop, cost }, '가격을 바꿨어요.');
  }
  if (f.id === 'shopAddForm') {
    return parentDo('저장 중…', 'shopSave', { emoji: val('saEmoji'), title: val('saTitle'), cost: val('saCost'), category: val('saCat') }, '상품을 추가했어요.');
  }
  if (f.id === 'bookAddForm') {
    return parentDo('저장 중…', 'wBookSave', { title: val('bkTitle'), pages: val('bkPages'), author: val('bkAuthor'), forProfiles: val('bkFor') }, '책장에 넣었어요.');
  }
  if (f.id === 'bankForm') {
    const plan = val('bPlan'), amount = Number(val('bAmt'));
    return kidDo('넣는 중…', 'bankOpen', { plan, amount }, '적금에 넣었어요! 만기에 이자와 함께 돌아와요 🐣');
  }
  if (f.id === 'bookReqForm') {
    return kidDo('보내는 중…', 'wBookRequest', { title: val('rqTitle'), pages: val('rqPages'), author: val('rqAuthor') }, '부모님께 책을 신청했어요! 📮');
  }
  if (f.dataset.read) {
    const page = Number(new FormData(f).get('page')); const id = f.dataset.read;
    return run('기록하는 중…', async () => { const r = await saveAndReload('wReadLog', { readingId: id, page });
      toast(r.canFinish ? '🎉 마지막 쪽까지 읽었어요! 느낀 점을 써 줘요' : `오늘 ${r.today}쪽 읽었어요! 📖`); });
  }
  if (f.dataset.finish) {
    const feeling = new FormData(f).get('feeling') || ''; const id = f.dataset.finish;
    return kidDo('보내는 중…', 'wReadFinish', { readingId: id, feeling }, '부모님께 다 읽었다고 알렸어요! 🍪 쿠폰을 기다려요');
  }
  if (f.id === 'rejectForm') {
    const id = f.dataset.id; const reason = val('rejectText');
    return run('돌려보내는 중…', async () => { await saveAndReload('wReject', { writingId: id, reason }); STATE.modal = ''; toast('아이에게 "다시 써 보자"로 보냈어요.'); });
  }
  if (f.id === 'seasonForm') {
    const body = { name: val('sName'), start: val('sStart'), end: val('sEnd'), finalCount: STATE.db.season.finalCount, finalWeeks: val('sWeeks'), upStreak: val('sUp'), rest: val('sRest') };
    return parentDo('저장 중…', 'wSetSeason', body, '시즌 설정을 저장했어요.');
  }
  if (f.id === 'topicForm') {
    return parentDo('저장 중…', 'wAddTopic', { category: val('tCat'), question: val('tQ'), minLevel: val('tMin'), maxLevel: val('tMax') }, '주제를 추가했어요.');
  }
  if (f.id === 'pwForm') {
    if (val('npw1') !== val('npw2')) return toast('새 비밀번호 두 개가 서로 달라요.');
    const body = { which: val('pwWhich'), currentPassword: val('cpw'), newPassword: val('npw1') };
    return run('바꾸는 중…', async () => {
      const r = await api('changePassword', body); if (window.SoundKit) SoundKit.play('ok');
      if (r.relogin) { lockApp(); toast('앱 여는 비밀번호를 바꿨어요. 모든 기기에서 새 비밀번호로 들어와 주세요.'); }
      else { const me = (STATE.db.parents || []).find(x => x.id === STATE.db.me); toast(me ? `${me.name} 비밀번호를 바꿨어요. 다음부터 ${me.name}은(는) 새 비밀번호로 들어와요.` : '부모 비밀번호를 바꿨어요.'); }
    });
  }
});
document.addEventListener('change', e => {   // v1.4 시즌 기록실: 시즌 고르기
  const t = e.target; if (!t.dataset) return;
  if (t.dataset.change === 'themeDay' || t.dataset.change === 'themeNight') { setTheme(t.dataset.change === 'themeDay' ? { day: +t.value } : { night: +t.value }); STATE.modal = renderTheme(); return render(); }
  if (t.dataset.change !== 'histSeason') return;
  STATE.histSeason = t.value; STATE.histMore = false; render();
});
document.addEventListener('input', e => { // 쓰는 중: 글자 수만 다시 그리고 초안 저장 (전체를 다시 그리면 커서가 튐)
  const t = e.target; if (!t.dataset || !t.dataset.part || !STATE.write) return;
  STATE.write.parts[t.dataset.part] = t.value; saveDraft(STATE.profileId, STATE.write);
  const box = document.getElementById('countBox'); if (box) box.outerHTML = renderCount(STATE.write);
});

/** 10분 동안 아무것도 안 누르면 프로필 고르기로 (초안은 이미 저장되어 있음) */
let idleTimer = 0;
function resetIdle() {
  clearTimeout(idleTimer);
  if ((window.FamilyKit && FamilyKit.isOpen()) || (window.ShopKit && ShopKit.isOpen())) return;   // 🕐 시계·가이드·🛒 상점을 보는 동안은 자동으로 나가지 않음
  idleTimer = setTimeout(() => { if (STATE.roleToken) { dropRole(); toast('10분 동안 쉬어서 자동으로 나갔어요.'); } }, CONFIG.IDLE_MS);
}
document.addEventListener('familykit:open', () => clearTimeout(idleTimer));
document.addEventListener('familykit:close', () => { resetIdle(); render(); });   // 초시계 도는 중 표시 새로
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, resetIdle, { passive: true }));

if (window.ProfileKit) ProfileKit.init({ api });   // 공용 프로필이 이 앱의 입장권으로 서버에 물어봄
document.addEventListener('familyprofile:changed', () => { if (!STATE.busy) render(); });
if (window.SoundKit) SoundKit.init({ keys: ['pinKey'], none: ['say'] });   // v1.9.1 🔊 숫자판은 "똑"
boot(); resetIdle();
