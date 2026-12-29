/**
 * 챙김이 — 앱 동작 (app.js) v1.8 (할 일 버튼 기기 먼저·뒤에서 서버로, 2026-12-29) · v1.6 (저장+새 데이터 한 번에, 서버 v1.8 thenBoot) · v1.5 (빠른 시작: 저장된 오늘 데이터로 먼저 그리고 뒤에서 새로 받기, common/fast-kit.js) · v1.0
 * - 섹션: CONFIG / STATE / 저장소 / API / DATA 도우미 / 흐름(잠금·거실·아이·부모) / ACTIONS / EVENTS / 시작
 * - 서버: "가족앱 서버"(논술홈런 Code.gs + Chaenggim.gs). 앱 여는 비밀번호·아이 숫자·포인트는 논술홈런과 같음
 * - 입장권 3종: 가족(기기에 기억) → 아이(숫자 4개, 12시간) / 부모(부모 비밀번호, 2시간). 아이·부모 입장권은 기기에 저장하지 않음
 * - 화면 그리기는 render.js·theme.js, 이 파일은 "언제 무엇을 서버에 묻고 저장할지"만 담당
 */

/** ===== CONFIG ===== */
const CONFIG = {
  APP_NAME: '챙김이',
  // 가족앱 서버 주소 (논술홈런과 같은 주소). 비밀값 아님 — 보안은 비밀번호·입장권이 지킴
  GAS_URL: 'https://script.google.com/macros/s/AKfycbzctZ4rIchCJ72gkS3NUZJrEFgo7oE5Wvat1hlJ873sqM0wZwCf7-2TYLhejMrp7d918A/exec',
  TOKEN_KEY: 'chaenggim_family',   // 가족 입장권 보관 이름
  DEVICE_KEY: 'chaenggim_device',  // 이 기기 역할: kiosk / parent / 아이 프로필 id
  CHECK_KEY: 'chaenggim_checks',   // 준비물 체크 (이 기기에만)
  IDLE_MS: 3 * 60 * 1000,          // 거실 아이패드: 3분 동안 안 누르면 처음 화면 (형제끼리 못 보게)
  REFRESH_MS: 60 * 1000,           // 1분마다 새로 받아오기 (시각·알림 반영)
  TIMEOUT: 30000,
};

/** ===== STATE ===== */
const DATA = { profiles: [], tasks: [], points: {}, streak: {}, week: {}, plannerRows: {}, routine: {}, dailyItems: {}, bedtime: {}, academies: [], events: [],
  supplies: [], notices: [], shop: [], orders: [], savings: [], bankPlans: {}, breakRate: 0.3, spendable: {}, weekend: false, mult: {}, badges: [], pointLog: [], taskMenu: [], weekStats: [], planDraft: [], planStatus: 'draft',
  dayInfo: { today: '', tomorrow: '' }, goal: { title: '', target: 1 }, familyGoal: { title: '', target: 1, current: 0 }, plansPending: [] };
const STATE = {
  view: 'loading',     // lock / kiosk / app
  lockMode: 'login',   // setup(처음) / login
  who: null,           // 지금 화면의 프로필 id (부모는 'pa')
  role: '',            // child / parent
  familyToken: '', roleToken: '',
  tab: 'today', weekView: 'this', parentKid: '', shopCat: 'snack', bank: null,
  checks: {},
  pin: { target: null, buf: '', err: '', stage: 'enter', first: '' },
  busy: false, bbDraft: null, snoozeUsed: 0,
};
const DEVICE = { role: safeGet(CONFIG.DEVICE_KEY) || '' };
let idleTimer = null, refreshTimer = null;

/** ===== 저장소 (실패해도 앱은 안 멈춤) ===== */
function safeGet(k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch (e) { return null; } }
function safeSet(k, v, remember = true) { try { (remember ? localStorage : sessionStorage).setItem(k, v); } catch (e) { /* 저장 못 해도 이번 접속은 사용 가능 */ } }
function safeDel(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) { /* 무시 */ } }
try { STATE.checks = JSON.parse(safeGet(CONFIG.CHECK_KEY) || '{}') || {}; } catch (e) { STATE.checks = {}; }

/** ===== API: 서버 통신은 이 함수 하나로만 ===== */
async function api(action, payload = {}, thenBoot, tokOver) {   // v1.8 tokOver: 기기 먼저 저장한 기록을 그 아이 입장권으로 보낼 때
  if (!navigator.onLine) { const e = new Error('인터넷 연결이 끊겨 있어요. 와이파이를 확인해 주세요.'); e.offline = true; throw e; }
  const token = tokOver || STATE.roleToken || STATE.familyToken;
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), CONFIG.TIMEOUT);
  try {
    const res = await fetch(CONFIG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // application/json 금지(CORS)
      body: JSON.stringify(thenBoot ? { action, token, payload, thenBoot } : { action, token, payload }), signal: ctrl.signal, keepalive: !!(tokOver && document.hidden) });
    let json; try { json = JSON.parse(await res.text()); }
    catch (e) { throw new Error('서버 응답을 읽을 수 없어요. 서버 배포(새 버전)를 확인해 주세요.'); }
    if (!json.ok) { const err = new Error(json.error || '알 수 없는 오류가 생겼어요.'); err.code = json.code; throw err; }
    return thenBoot ? { data: json.data, boot: json.boot || null } : json.data;   // thenBoot: 저장 결과 + 새 화면 데이터
  } catch (err) {
    if (err.name === 'AbortError') { const e = new Error('응답이 너무 늦어요. 잠시 후 다시 눌러 주세요.'); e.offline = true; throw e; }
    if (err instanceof TypeError) { const e = new Error('서버에 연결할 수 없어요. 인터넷을 확인해 주세요.'); e.offline = true; throw e; }
    throw err;
  } finally { clearTimeout(timer); }
}
/** 버튼 동작 감싸기: 중복 클릭 막기 + 로딩 표시 + 오류 처리 */
async function run(task, quiet) {
  if (STATE.busy) return;
  STATE.busy = true; if (!quiet) document.body.classList.add('busy');
  try { return await task(); }
  catch (err) { handleError(err); }
  finally { STATE.busy = false; document.body.classList.remove('busy'); }
}
function handleError(err) {
  if (err && err.code === 'AUTH') {
    if (STATE.roleToken) { STATE.roleToken = ''; toast('입장 시간이 끝났어요. 다시 들어와 주세요.'); goHome(); return; }
    safeDel(CONFIG.TOKEN_KEY); fastClear(); STATE.familyToken = ''; showLock('다시 로그인해 주세요.'); return;
  }
  if (err && err.code === 'ROLE') { toast('이 기능을 쓸 권한이 없어요.'); return; }
  toast(err && err.message ? err.message : String(err));
}

/** ===== DATA 도우미 (render.js에서도 씀) ===== */
function nowMin() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
function me() { return DATA.profiles.find(p => p.id === STATE.who) || DATA.profiles[0] || { id: '', role: 'child', emoji: '🙂', nickname: '', autonomyLevel: 1 }; }
function tasksOf(pid) { return DATA.tasks.filter(t => t.profileId === pid).sort((a, b) => toMin(a.start) - toMin(b.start)); }
// 지금 할 일: 하는 중인 일 → 시작 시각이 지난 안 끝난 일 → 다음 일
function currentTask(pid, now) {
  const open = tasksOf(pid).filter(t => ['todo', 'doing', 'redo', 'snoozed'].includes(t.status) && t.category !== 'academy' || (t.category === 'academy' && t.status === 'todo' && toMin(t.start) <= now + 20 && toMin(t.start) + t.estimate > now));
  const doing = open.find(t => t.status === 'doing');
  if (doing) return doing;
  const ready = open.filter(t => t.status !== 'snoozed' || toMin(t.snoozeUntil || t.start) <= now);
  return ready.find(t => toMin(t.start) <= now) || ready[0] || null;
}
// 그날 준비물: 매일 챙길 것 + 매주 반복 + 날짜 지정
function suppliesFor(pid, ds) {
  const d = new Date(ds + 'T00:00:00'), out = [];
  const schoolDay = d.getDay() >= 1 && d.getDay() <= 5 && !DATA.events.some(e => e.noClass && e.start <= ds && e.end >= ds && (!e.profileId || e.profileId === pid));
  if (schoolDay) (DATA.dailyItems[pid] || []).forEach(item => out.push({ item, why: '매일' }));
  DATA.supplies.filter(s => s.profileId === pid).forEach(s => {
    if (s.ruleType === 'weekly' && s.weekdays.includes(d.getDay()) && schoolDay) out.push({ item: s.item, why: '매주 ' + WEEK[d.getDay()] + '요일' });
    if (s.ruleType === 'once' && s.date === ds) out.push({ item: s.item, why: '학교 안내' });
  });
  return out;
}
function weekDays(view) {
  const base = new Date(); const back = (base.getDay() + 6) % 7 + (view === 'last' ? 7 : 0);
  return [0, 1, 2, 3, 4].map(i => addDays(i - back));
}
// 주간 플래너 칸은 서버가 계산해서 줌 → { 할일key: { 요일: {plan, start, done, status, place} } }
function plannerCells(pid, view) { return ((DATA.week[pid] || {})[view]) || {}; }
function pendingPts(pid) { return tasksOf(pid).filter(t => t.status === 'review' && !t.none).reduce((n, t) => n + (t.points || 0), 0); }
function nextDeparture(pid, now) {
  for (const t of tasksOf(pid).filter(x => x.category === 'academy' && x.status === 'todo')) {
    const a = DATA.academies.find(v => v.id === t.academyId);
    if (!a) continue;
    const time = a.place === 'out' ? (a.leaveAt || a.start) : a.start;
    const left = toMin(time) - now;
    if (left > -15) return { task: t, academy: a, time, left };
  }
  return null;
}
function inboxCount() { return DATA.tasks.filter(t => t.status === 'review').length + (DATA.plansPending || []).length + shopWaiting().length; }
// 부모가 처리할 상점 주문: 사기 신청(requested) + 쿠폰 쓰기 신청(useRequested)
function shopWaiting() { return (DATA.orders || []).filter(o => o.status === 'requested' || o.status === 'useRequested'); }
function ordersOf(pid) { return (DATA.orders || []).filter(o => o.profileId === pid); }

// 서버에서 받은 묶음을 화면용 DATA에 넣기
function setData(d, pid) {
  ['profiles', 'tasks', 'points', 'streak', 'week', 'plannerRows', 'routine', 'dailyItems', 'bedtime', 'academies', 'events', 'supplies', 'notices',
    'parents', 'me', 'shop', 'orders', 'savings', 'bankPlans', 'breakRate', 'spendable', 'weekend', 'mult', 'beta', 'timeLog', 'dayInfoBy', 'badges', 'pointLog', 'taskMenu', 'menuAll', 'weekStats', 'goal', 'familyGoal', 'plansPending']
    .forEach(k => { if (d[k] !== undefined) DATA[k] = d[k]; });
  // 둘째·셋째는 적립 배율(1.2·1.5배)이 붙어서, 화면의 "+점수"도 실제로 받는 점수로 보여 줌
  if (d.tasks) DATA.tasks.forEach(t => { const m = (DATA.mult || {})[t.profileId] || 1; if (t.points) t.points = Math.round(t.points * m); });
  if (pid && d.planBy && d.planBy[pid]) {
    const pl = d.planBy[pid];
    // 아이가 계획을 고치는 중이면(초안) 서버 값으로 덮지 않음
    if (!(STATE.planEditing && DATA.planDate === pl.date && pl.status === 'draft')) DATA.planDraft = pl.items;
    DATA.planStatus = pl.status; DATA.planDate = pl.date; DATA.planReturned = pl.returned; DATA.planNote = pl.note; DATA.planBy = pl.decidedBy || '';
  }
  if (pid && d.dayInfoBy && d.dayInfoBy[pid]) DATA.dayInfo = d.dayInfoBy[pid];
  STATE.snoozeUsed = d.snoozeUsed || 0;
  if (d.tasks) outReplay();   // v1.8 아직 서버에 안 간 할 일 기록은 받은 데이터 위에 다시 반영
}

/** ===== 화면 전환 ===== */
function show(view) {
  STATE.view = view;
  if (view !== 'app') { document.body.dataset.theme = 'basic'; delete document.body.dataset.sport; } // 잠금·거실 화면은 늘 기본 테마
  $('lockView').hidden = view !== 'lock';
  $('kioskView').hidden = view !== 'kiosk';
  $('appView').hidden = view !== 'app';
  if (view === 'lock') renderLock(STATE.lockMsg || '');
  if (view === 'kiosk') renderKiosk();
  if (view === 'app') renderApp();
  window.scrollTo(0, 0);
}
function renderApp() {
  applyTheme(); // 테마(기본/야구/축구/농구)와 팀 색 먼저 입히기 — theme.js
  renderTopbar(); renderTabbar();
  const pages = { today: pageToday, plan: pagePlan, week: pageWeek, shop: pageShop, me: pageMe, inbox: pageInbox, kids: pageKids, setup: pageSetup };
  // 🧪 베타 기간 띠 (오늘·확인함 맨 위)
  const beta = DATA.beta && DATA.beta.on && (STATE.tab === 'today' || STATE.tab === 'inbox')
    ? `<div class="beta-bar">🧪 베타 테스트 중 · ${DATA.beta.open.slice(5).replace('-', '/')} 정식 오픈 · 못 한 일은 🌱 연습으로 보여요</div>` : '';
  try { $('page').innerHTML = beta + (pages[STATE.tab] || pageToday)(); }
  catch (err) { $('page').innerHTML = `<div class="card p-5">화면을 그리다 문제가 생겼어요: ${esc(err.message)}</div>`; console.error(err); }
}
function refresh() { if (STATE.view === 'app') renderApp(); else if (STATE.view === 'kiosk') renderKiosk(); }

/** ===== 흐름 1) 잠금 ===== */
async function showLock(msg) {
  STATE.lockMsg = msg || ''; STATE.familyToken = ''; STATE.roleToken = '';
  try { const s = await api('authStatus'); STATE.lockMode = s.hasPassword ? 'login' : 'setup'; }
  catch (e) { STATE.lockMsg = e.message; }
  show('lock');
}
async function afterLogin(token, remember) {
  STATE.familyToken = token; safeSet(CONFIG.TOKEN_KEY, token, remember);
  await loadKiosk();
  if (!DEVICE.role) { show('kiosk'); openModal(deviceModal()); return; }
  goHome(true);
}

/** ===== v1.5 빠른 시작: 마지막으로 받은 데이터로 먼저 그리고 뒤에서 새로 받기 (common/fast-kit.js) ===== */
const FAST_APP = 'chaenggim';
function fastGet(key) { return (window.FastKit && !CONFIG.DEMO) ? FastKit.get(FAST_APP, key, STATE.familyToken) : null; }
function fastSet(key, d) { if (window.FastKit && !CONFIG.DEMO) FastKit.set(FAST_APP, key, STATE.familyToken, d); }   // setData가 점수에 배율을 곱하기 전에 저장해야 함
function fastClear() { if (window.FastKit) FastKit.clear(FAST_APP); }
function todayLocal() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function fastFresh(d) { return d && d.today === todayLocal() ? d : null; }   // 오늘 데이터만 씀 (할 일이 날짜마다 다름)
const quietNow = () => !STATE.busy && !$('modalRoot').innerHTML && !STATE.planEditing;   // 창이 열려 있거나 계획 고치는 중이면 화면을 다시 그리지 않음
/** 뒤에서 새로 받다가 실패: 입장권 문제면 원래대로, 인터넷 문제면 저장된 화면 그대로 (1분 뒤 자동으로 다시 받음) */
function bgError(err) {
  if (err && (err.code === 'AUTH' || err.code === 'ROLE')) return handleError(err);
  console.warn('[빠른 시작] 새 데이터 받기 실패:', err && err.message);
}

/** ===== 흐름 2) 거실 화면 (가족 입장권) ===== */
async function loadKiosk() { const d = await api('cKiosk'); fastSet('kiosk', d); setData(d); if (window.ProfileKit) ProfileKit.load().then(() => { if (STATE.view === 'kiosk') renderKiosk(); }); return d; }
async function goHome(loaded) { // loaded = 방금 거실 데이터를 받았으면 true (같은 요청을 두 번 안 보냄)
  closeModal(); STATE.roleToken = ''; STATE.role = ''; STATE.who = null; STATE.planEditing = false;
  try {
    if (!loaded) await loadKiosk();
    show('kiosk');
    // v1.4: 부모 폰이어도 처음엔 첫 화면 (부모 비밀번호 창으로 바로 넘어가지 않음 — 사용자 요청)
    if (DEVICE.role && DEVICE.role !== 'kiosk' && DATA.profiles.some(p => p.id === DEVICE.role)) openPin(DEVICE.role);
  } catch (e) { handleError(e); }
}
function openPin(pid) {
  const p = DATA.profiles.find(x => x.id === pid);
  if (!p) return;
  if (p.status === 'paused') return toast(`${p.nickname}는 아직 쉬는 중이에요. 부모님이 시작하면 열려요 🙂`);
  STATE.pin = { target: pid, buf: '', err: '', stage: p.hasPin ? 'enter' : 'new', first: '' };
  openModal(pinModal(p, '', ''));
}
function openParent(err) {
  // v1.3 세 앱 같은 부모 입장 창 (👨 아빠 / 👩 엄마 고르기 → 같은 비밀번호 규칙) — common/parent-kit.js
  if (window.ParentKit && !err) { closeModal(); return ParentKit.login({ api, onEnter: r => run(async () => { await enterParentMode(r.token, r.parentId); }) }); }
  openModal(parentModal(err)); setTimeout(() => { const el = $('parentPw'); if (el) el.focus(); }, 50);
}

/** ===== 흐름 3) 아이 화면 (아이 입장권) ===== */
async function enterKid(pid, token) {
  STATE.roleToken = token; STATE.role = 'child'; STATE.who = pid; STATE.tab = 'today'; STATE.weekView = 'this'; STATE.planEditing = false;
  OUT_TOK[pid] = token; if (outOf(pid).length) outFlush();   // v1.8 남아 있던 기록 먼저 보내기
  closeModal(); await loadKid(true); show('app');
  if (window.FamilyKit) setTimeout(() => FamilyKit.autoGuide(Object.assign(kidGuide(), { icon: '❓' })), 500); // 사용법 (7일·30일 안 보기 가능)
}
async function loadKid(first) {
  const pid = STATE.who;
  const c = first && fastFresh(fastGet('kid_' + pid));   // v1.5 처음 들어갈 때 저장된 오늘 데이터가 있으면 바로 보여 주고 뒤에서 새로 받기
  if (c && !c.paused) {
    setData(c, pid);
    api('cBoot').then(d => {
      if (!d.paused) fastSet('kid_' + pid, d);
      if (STATE.role !== 'child' || STATE.who !== pid) return;   // 그사이 나갔으면 그대로
      if (d.paused) { toast('아직 쉬는 중이에요'); goHome(); return; }
      setData(d, pid); if (STATE.view === 'app' && quietNow()) renderApp();
    }).catch(bgError);
    return;
  }
  const d = await api('cBoot');
  if (d.paused) { toast('아직 쉬는 중이에요'); goHome(); return; }
  fastSet('kid_' + pid, d); setData(d, pid);
}
/** ===== 흐름 4) 부모 화면 (부모 입장권) ===== */
async function enterParentMode(token, parentId) {
  STATE.parentId = parentId || ''; STATE.roleToken = token; STATE.role = 'parent'; STATE.who = 'pa'; STATE.tab = 'inbox'; STATE.weekView = 'this';
  closeModal(); await loadParent(true); show('app');
  if (window.FamilyKit) setTimeout(() => FamilyKit.autoGuide(Object.assign(parentGuide(), { icon: '📖' })), 500);
}
async function loadParent(first) {
  const c = first && fastFresh(fastGet('parent'));   // v1.5 부모 화면도 저장된 오늘 데이터로 먼저 (부모 비밀번호는 매번 확인한 뒤)
  if (c) {
    applyParent(c);
    api('cParentBoot').then(d => { fastSet('parent', d); if (STATE.role !== 'parent') return; applyParent(d); if (STATE.view === 'app' && quietNow()) renderApp(); }).catch(bgError);
    return;
  }
  const d = await api('cParentBoot'); fastSet('parent', d); applyParent(d);
}
function applyParent(d) {
  setData(d);
  const who = (DATA.parents || []).find(x => x.id === (d.me || STATE.parentId)); // 들어온 사람 (아빠·엄마)
  DATA.profiles = d.profiles.concat([{ id: 'pa', role: 'parent', nickname: who ? who.name : '부모', emoji: who ? who.emoji : '🧢', color: '#334155' }]);
}
async function reload() { if (STATE.role === 'child') await loadKid(); else if (STATE.role === 'parent') await loadParent(); }
/** 서버에 보내고 → 새로 받아서 → 다시 그리기 */
function send(action, payload, after) {
  return run(async () => {
    // v1.6 저장하고 새 데이터 받기를 서버 한 번 왕복으로 (서버 v1.8 thenBoot). 서버가 옛 버전이면 예전처럼 따로 다시 받음
    const kid = STATE.role === 'child', par = STATE.role === 'parent';
    const x = await api(action, payload, kid ? 'cBoot' : par ? 'cParentBoot' : '');
    const r = (kid || par) ? x.data : x;
    if (kid && x.boot && !x.boot.paused) { fastSet('kid_' + STATE.who, x.boot); setData(x.boot, STATE.who); }
    else if (par && x.boot) { fastSet('parent', x.boot); applyParent(x.boot); }
    else await reload();
    renderApp(); playFor(action, r, payload); if (after) after(r); return r;
  });
}
/** ===== v1.8 기기 먼저 (2026-12-29) =====
 * 자주 누르는 할 일 버튼(시작·다 했어요·오늘은 없어요·미루기·출발)은 이 기기 화면에 바로 반영하고, 서버에는 뒤에서 보내요.
 * - 부모님 알림(확인 요청·출발)이 늦지 않게, 기다렸다 모아 보내지 않고 바로 뒤에서 보내요. 인터넷이 안 되면 이 기기에 모아 두었다가 다시 보내요.
 * - ⭐ 점수를 쓰는 일(상점·쿠폰·별 은행)은 지금처럼 서버에서 먼저 확인해요 (별이 두 번 쓰이지 않게).
 * - 점수는 서버가 다시 계산해요 (화면의 +점수는 미리 보기). 받은 결과가 다르면 서버 값으로 바뀌어요.
 * - 아이 입장권은 기기에 저장하지 않고, 이 창이 열려 있는 동안 메모리에만 들고 있어요 (아이가 나간 뒤에도 남은 기록을 보내려고).
 */
const OUT_KEY = 'chaenggim_out_v1';
const LOCAL_ACTS = { cStart: 1, cDone: 1, cNone: 1, cSnooze: 1, cDepart: 1 };
const OUT_TOK = {};
let outBusy = null, outRetry = null, outSeq = 0;
function outList() { try { const a = JSON.parse(localStorage.getItem(OUT_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function outSave(a) { try { if (a.length) localStorage.setItem(OUT_KEY, JSON.stringify(a.slice(-60))); else localStorage.removeItem(OUT_KEY); } catch (e) { /* 저장 공간이 꽉 차도 화면은 계속 */ } }
function outOf(pid) { return outList().filter(o => o.pid === pid); }
function nowHmLocal() { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
// 서버(Chaenggim.gs)와 같은 규칙으로 화면 데이터만 먼저 바꿈. 할 수 없는 상태면 null (그땐 원래대로 서버에서 먼저)
function localPatch(action, taskId, at) {
  const t = DATA.tasks.find(x => x.id === taskId); if (!t) return null;
  const now = at || nowHmLocal(), pid = t.profileId, r = {};
  const pointTasks = () => DATA.tasks.filter(x => x.profileId === pid && (x.points > 0 || x.noneOk));
  if (action === 'cStart') {
    if (['todo', 'snoozed', 'redo'].indexOf(t.status) === -1) return null;
    t.status = 'doing'; t.startedAt = now; r.fast = 0;
  } else if (action === 'cDone' || action === 'cDepart') {
    if (action === 'cDone' && ['doing', 'todo', 'snoozed', 'redo'].indexOf(t.status) === -1) return null;
    if (action === 'cDepart' && t.status === 'done') return null;
    t.doneAt = now;
    if (action === 'cDepart' || t.category === 'academy') { t.status = 'done'; r.done = true; return r; }
    t.actual = Math.max(1, toMin(now) - toMin(t.startedAt || t.start));
    if (t.needCheck) { t.status = 'review'; r.review = true; r.allDone = pointTasks().every(x => x.status === 'done' || x.status === 'review'); }
    else { t.status = 'done'; r.review = false; r.points = t.points || 0; if (r.points && DATA.points) DATA.points[pid] = (Number(DATA.points[pid]) || 0) + r.points; r.allDone = false; }
  } else if (action === 'cNone') {
    if (!t.noneOk || ['done', 'review'].indexOf(t.status) > -1) return null;
    t.status = 'review'; t.none = true; t.doneAt = now; r.done = true;
  } else if (action === 'cSnooze') {
    if (['todo', 'redo'].indexOf(t.status) === -1 || (STATE.snoozeUsed || 0) >= 2) return null;
    r.until = fromMin(Math.max(toMin(now), toMin(t.start)) + 15);
    t.status = 'snoozed'; t.snoozeUntil = r.until; STATE.snoozeUsed = (STATE.snoozeUsed || 0) + 1;
  } else return null;
  return r;
}
function outReplay() { outList().forEach(o => { try { localPatch(o.action, (o.payload || {}).taskId, o.hm); } catch (e) { /* 무시 */ } }); }
// 아이 화면에서 누른 일: 기기 먼저 → 뒤에서 서버로
function sendLocal(action, payload, after) {
  if (STATE.role !== 'child' || !LOCAL_ACTS[action] || CONFIG.DEMO || !STATE.roleToken) return send(action, payload, after);
  const pid = STATE.who, hm = nowHmLocal();
  const r = localPatch(action, payload.taskId, hm);
  if (!r) return send(action, payload, after);
  OUT_TOK[pid] = STATE.roleToken;
  const a = outList(); a.push({ id: Date.now().toString(36) + '-' + (outSeq++), pid, action, payload, day: todayLocal(), hm }); outSave(a);
  renderApp(); playFor(action, r, payload); if (after) after(r); outPill(); outFlush();
  return Promise.resolve(r);
}
function outDrop(id) { outSave(outList().filter(o => o.id !== id)); }
function outFlush() {
  if (outBusy) return outBusy;
  clearTimeout(outRetry);
  outBusy = (async () => {
    const reloadFor = {};
    for (let guard = 0; guard < 80; guard++) {
      const op = outList().find(o => OUT_TOK[o.pid]); if (!op) break;
      let x;
      try { x = await api(op.action, op.payload, 'cBoot', OUT_TOK[op.pid]); }
      catch (e) {
        if (e && e.offline) { outRetry = setTimeout(outFlush, 30000); break; }   // 인터넷이 되면 다시
        if (e && (e.code === 'AUTH' || e.code === 'ROLE')) { delete OUT_TOK[op.pid]; continue; }   // 그 아이가 다시 들어오면 보냄
        outDrop(op.id); reloadFor[op.pid] = true;
        if (!/이미 (시작했거나 )?끝낸/.test((e && e.message) || '')) toast('서버가 받지 않은 기록이 있어요: ' + ((e && e.message) || ''));
        continue;
      }
      outDrop(op.id);
      const mine = STATE.role === 'child' && STATE.who === op.pid, d = (x && x.data) || {};
      if (mine && op.action === 'cStart' && d.fast) toast(`⚡ 바로 시작 보너스 +${d.fast}점`);
      if (mine && op.action === 'cDone' && d.allDone && !d.review) toast('🏆 오늘 할 일을 다 했어요!');
      if (x && x.boot && !x.boot.paused) {
        fastSet('kid_' + op.pid, x.boot); delete reloadFor[op.pid];
        if (mine && !outOf(op.pid).length) { setData(x.boot, op.pid); if (STATE.view === 'app' && quietNow()) renderApp(); }
      } else reloadFor[op.pid] = true;
    }
    for (const pid of Object.keys(reloadFor)) {   // 서버가 받지 않았으면 그 아이 화면을 서버 값으로 다시
      if (outOf(pid).length || !OUT_TOK[pid]) continue;
      try { const d = await api('cBoot', {}, '', OUT_TOK[pid]); if (!d.paused) fastSet('kid_' + pid, d);
        if (STATE.role === 'child' && STATE.who === pid && !d.paused) { setData(d, pid); if (STATE.view === 'app' && quietNow()) renderApp(); } } catch (e) { /* 1분 뒤 새로 받음 */ }
    }
  })().finally(() => { outBusy = null; outPill(); });
  outPill();
  return outBusy;
}
// 💾 보내는 중 표시 (누르면 지금 보내기)
function outPill() {
  let el = document.getElementById('outPill'); const n = outList().length;
  if (!n) { if (el) el.hidden = true; return; }
  if (!el) { el = document.createElement('button'); el.id = 'outPill'; el.type = 'button'; el.className = 'out-pill';
    el.addEventListener('click', () => { Object.keys(OUT_TOK).length ? outFlush() : toast('아이가 들어오면 남은 기록을 보내요'); }); document.body.appendChild(el); }
  el.hidden = false; el.textContent = outBusy ? `💾 저장 중 ${n}` : `💾 저장 ${n}`;
  el.setAttribute('aria-label', `서버에 아직 안 간 기록 ${n}개, 눌러서 지금 보내기`);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && outList().length) outFlush(); });
window.addEventListener('pagehide', () => { if (outList().length) outFlush(); });
window.addEventListener('online', () => { if (outList().length) outFlush(); });
window.appDrawerBeforeLeave = () => outList().length ? Promise.race([outFlush(), new Promise(r => setTimeout(r, 6000))]) : null;   // 앱서랍 단추로 나갈 때 먼저 보내기
/** v1.7 🔊 효과음 (common/sound-kit.js · 하하하 별 정원과 같은 소리). 서버 일이 잘 끝났을 때 일 이름별 소리 */
const SEND_SFX = {
  cDone: r => isBB() ? '' : r.review ? 'hint' : r.allDone ? 'lvl' : 'ok',   // 종목 테마는 테마 소리가 따로 남
  cBag: r => r.review ? 'hint' : isBB() ? '' : r.allDone ? 'lvl' : 'ok',
  cStart: r => r.fast ? 'first' : '',
  cNone: 'ok', cSnooze: 'hint', cDepart: 'ok', cPlanSubmit: 'ok', cPlanDecide: (r, p) => p.ok ? 'ok' : 'hint',
  cReview: (r, p) => p.ok ? 'ok' : 'hint', cReviewAll: 'combo', cBagParent: 'ok', cReflect: 'end', cNoticeAdd: 'ok',
  cShopBuy: 'badge', cCouponUse: 'ok', cOrderDecide: (r, p) => p.ok ? 'ok' : 'hint', cOrderCancel: 'hint',
  cBankOpen: 'combo', cBankBreak: 'hint', cSetKid: 'ok'
};
function playFor(action, r, payload) {
  if (!window.SoundKit) return; const f = SEND_SFX[action]; if (!f) return;
  try { const n = typeof f === 'function' ? f(r || {}, payload || {}) : f; if (n) SoundKit.play(n); } catch (e) { /* 소리가 안 나도 앱은 계속 */ }
}
function refreshAfterProfile(msg) { run(async () => { await reload(); renderApp(); toast(msg); }); }
function saveMySettings(patch, after) { send('cMySettings', patch, after); }
function openBag(pid, parent) {
  const t = bagTask(pid); if (!t) return toast('오늘은 가방 싸기 할 일이 없어요');
  STATE.bag = { pid, taskId: t.id, parent, items: (t.items || []).map(x => ({ t: x.t, ok: !!x.ok, s: !!x.s })) }; // s = 부모님 추천 (아이가 받으면 내 목록)
  openModal(bagModal());
}

/** ===== 작은 창·알림 ===== */
function openModal(html) { $('modalRoot').innerHTML = html; }
function closeModal() { $('modalRoot').innerHTML = ''; }
function toast(msg) {
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
  $('toastRoot').innerHTML = ''; $('toastRoot').appendChild(el);
  clearTimeout(toast.t); toast.t = setTimeout(() => el.remove(), 2800);
}
function saveChecks() { // 오래된 체크(3일 전)는 지움
  const keep = ymd(addDays(-2)); Object.keys(STATE.checks).forEach(k => { if (k.slice(0, 10) < keep) delete STATE.checks[k]; });
  safeSet(CONFIG.CHECK_KEY, JSON.stringify(STATE.checks));
}

/** ===== ACTIONS: data-act 이름별 동작 ===== */
const ACTIONS = {
  'open-kid': id => openPin(id),
  'open-parent': () => openParent(),
  'pin': n => {
    const s = STATE.pin; if (s.buf.length >= 4 || STATE.busy) return;
    s.buf += n; s.err = '';
    const p = DATA.profiles.find(x => x.id === s.target);
    if (s.buf.length < 4) return openModal(pinModal(p, s.buf, ''));
    const typed = s.buf;
    if (s.stage === 'new') { s.first = typed; s.stage = 'confirm'; s.buf = ''; return openModal(pinModal(p, '', '')); }
    if (s.stage === 'confirm' && typed !== s.first) { s.stage = 'new'; s.buf = ''; s.first = ''; return openModal(pinModal(p, '', '두 번 누른 숫자가 달라요. 처음부터 다시!')); }
    openModal(pinModal(p, typed, ''));
    run(async () => {
      try {
        const r = await api('enterProfile', s.stage === 'confirm' ? { profileId: p.id, newPin: typed } : { profileId: p.id, pin: typed });
        if (r.needPin) { s.stage = 'new'; s.buf = ''; return openModal(pinModal(p, '', '')); }
        if (window.SoundKit) SoundKit.play('ok');
        await enterKid(p.id, r.token);
      } catch (e) {
        if (e.code === 'AUTH') throw e;
        if (window.SoundKit) SoundKit.play('no');
        s.buf = ''; openModal(pinModal(p, '', e.message));
      }
    });
  },
  'pin-del': () => { const s = STATE.pin; s.buf = s.buf.slice(0, -1); openModal(pinModal(DATA.profiles.find(x => x.id === s.target), s.buf, '')); },
  'close-modal': () => closeModal(),
  'modal-bg': (id, el, e) => { if (e.target === el) closeModal(); },
  'go-home': () => goHome(),  // 버튼에서 부를 땐 새로 받아 옴
  'tab': id => { STATE.tab = id; renderApp(); window.scrollTo(0, 0); },
  'week-view': id => { STATE.weekView = id; renderApp(); },
  'parent-kid': id => { STATE.parentKid = id; renderApp(); },

  // 할 일
  'task-open': id => { const t = DATA.tasks.find(x => x.id === id); if (!t) return; if (t.key === 'bag') return openBag(t.profileId, false); openModal(taskModal(t)); },
  'task-start': id => { closeModal(); sendLocal('cStart', { taskId: id }, r => toast(r.fast ? `⚡ 바로 시작! +${r.fast}점` : '좋아요, 시작! 끝나면 "다 했어요"를 눌러요')); },
  'task-done': id => {
    closeModal(); const t = DATA.tasks.find(x => x.id === id);
    if (t && t.key === 'bag') return openBag(t.profileId, false); // 가방은 챙길 것 목록 창에서 끝냄
    sendLocal('cDone', { taskId: id }, r => {
      toast(r.review ? '👀 부모님께 확인 요청을 보냈어요' : `🎉 +${r.points || 0}점`);
      if (isBB()) bbFx(!!r.allDone, r.allDone ? SP().w.win.slice(3) + ' 🏆' : `${t ? t.title : ''} 끝! ${r.review ? SP().w.reviewWait : '+' + (r.points || 0) + '점'}`);
      else if (r.allDone) toast('🏆 오늘 할 일을 다 했어요!');
    });
  },
  'task-none': id => closeModal() || sendLocal('cNone', { taskId: id }, () => toast('🙅 "오늘은 없어요"를 부모님께 보냈어요')),
  'task-snooze': id => sendLocal('cSnooze', { taskId: id }, r => toast(`💤 ${r.until}에 다시 알려 줄게요`)),
  'depart': id => closeModal() || sendLocal('cDepart', { taskId: id }, () => toast('🚪 잘 다녀와요! 엄마·아빠에게 "출발했어요"를 보냈어요')),

  // 준비물 (이 기기에만 기억)
  'supply': k => { STATE.checks[k] = !STATE.checks[k]; saveChecks(); renderApp(); },

  // 내일 계획 (보내기 전까지는 이 화면에서만 바뀜)
  'plan-time': (id, el) => { const x = DATA.planDraft.find(v => v.id === id); STATE.planEditing = true; x.start = fromMin(Math.min(22 * 60, Math.max(12 * 60, toMin(x.start) + 15 * Number(el.dataset.d)))); renderApp(); },
  'plan-est': (id, el) => { const x = DATA.planDraft.find(v => v.id === id); STATE.planEditing = true; x.estimate = Math.min(180, Math.max(5, x.estimate + 5 * Number(el.dataset.d))); renderApp(); },
  'plan-del': id => { STATE.planEditing = true; DATA.planDraft = DATA.planDraft.filter(x => x.id !== id); renderApp(); },
  'plan-add': () => openModal(addPlanModal()),
  'plan-pick': key => {
    const m = DATA.taskMenu.find(x => x.key === key);
    const last = DATA.planDraft.filter(x => x.category !== 'play' && x.category !== 'life').reduce((mx, x) => Math.max(mx, toMin(x.start) + Number(x.estimate)), 15 * 60);
    STATE.planEditing = true;
    DATA.planDraft.push({ id: 'n' + Date.now(), key, title: m.title, category: m.category, place: 'home', start: fromMin(Math.min(21 * 60, Math.ceil(last / 15) * 15)), estimate: m.est, locked: false });
    closeModal(); toast(`${CAT[m.category].emoji} ${m.title} 넣었어요`); renderApp();
  },
  'plan-submit': () => send('cPlanSubmit', { items: DATA.planDraft }, () => { STATE.planEditing = false; toast('📨 부모님께 보냈어요'); }),
  'plan-load': () => { STATE.planEditing = false; run(async () => { await reload(); renderApp(); toast('📋 기본 계획으로 되돌렸어요'); }); },
  'plan-approve': id => send('cPlanDecide', { planId: id, ok: true }, () => toast('✅ 승인했어요. 아이에게 +5점')),
  'plan-return': id => send('cPlanDecide', { planId: id, ok: false, note: '계획을 다시 짜 볼까요?' }, () => toast('↩️ 다시 짜 달라고 보냈어요')),

  // 부모 확인
  'review-ok': id => { const t = DATA.tasks.find(x => x.id === id); send('cReview', { taskId: id, ok: true }, () => toast(t && t.none ? '✅ 오늘은 숙제 없음으로 확인했어요' : `✅ 확인! +${t ? t.points : 0}점`)); },
  'review-all': () => send('cReviewAll', {}, r => toast(`✅ ${r.count}개 모두 확인했어요`)),
  'review-redo': id => {
    const t = DATA.tasks.find(x => x.id === id);
    if (t && t.none) return send('cReview', { taskId: id, ok: false }, () => toast('↩️ 아이 화면에 "숙제가 있어요"가 보여요'));
    openModal(redoModal(id));
  },
  'redo-pick': (id, el) => { closeModal(); send('cReview', { taskId: id, ok: false, reason: el.dataset.reason }, () => toast('↩️ 아이 화면에 "' + el.dataset.reason + '"이 보여요')); },

  // 🎒 가방 (STATE.bag = { pid, taskId, parent, items } — 저장 전까지 이 화면에서만 바뀜)
  'bag-check': i => { const x = STATE.bag.items[Number(i)]; if (x) x.ok = !x.ok; openModal(bagModal()); },
  'bag-del': i => { STATE.bag.items.splice(Number(i), 1); openModal(bagModal()); },
  'bag-sug': t => { const b = STATE.bag, had = b.items.find(x => x.t === t);
    if (had) had.s = !!b.parent; else if (b.items.length < 15) b.items.push({ t, ok: false, s: !!b.parent }); // 아이가 누르면 내 목록, 부모가 누르면 추천
    openModal(bagModal()); },
  'bag-parent': pid => openBag(pid, true),
  'bag-save': () => { const b = STATE.bag; closeModal(); if (b.parent) send('cBagParent', { profileId: b.pid, items: b.items.filter(x => x.s) }, () => toast('🎒 추천을 보냈어요. 아이가 확인하고 넣어요'));
    else send('cBag', { taskId: b.taskId, items: b.items }, () => toast('🎒 저장했어요')); },
  'bag-done': () => { const b = STATE.bag; closeModal(); send('cBag', { taskId: b.taskId, items: b.items, finish: true }, r => {
    toast(r.review ? '👀 부모님께 확인 요청을 보냈어요' : `🎒 가방 끝! +${r.points || 0}점`);
    if (isBB() && !r.review) bbFx(!!r.allDone, r.allDone ? SP().w.win.slice(3) + ' 🏆' : '가방 챙기기 끝!'); }); },

  // 👤 공용 프로필 (profile-kit.js): 부모는 전체 편집, 아이는 이모지만
  'profile-edit': async id => {
    if (!window.ProfileKit) return toast('프로필 창을 불러오지 못했어요. 새로고침해 주세요');
    document.body.classList.add('busy'); await ProfileKit.load(); document.body.classList.remove('busy'); // 부모 입장권으로 실명까지 받아 옴
    ProfileKit.open({ pid: id, onSaved: pr => refreshAfterProfile(`👤 ${pr.nickname} 프로필을 저장했어요 (세 앱 같이)`) });
  },
  'my-emoji': () => { if (!window.ProfileKit) return; ProfileKit.openEmoji({ pid: STATE.who, current: me().emoji, onSaved: e => refreshAfterProfile(`${e} 이모지를 바꿨어요`) }); },

  // 🛒 우리집 상점 팝업 (세 앱 같은 창, 공용 부품 shop-kit.js)
  'shop-kit': () => {
    if (!window.ShopKit) return toast('상점을 불러오지 못했어요. 새로고침해 주세요');
    const isP = me().role === 'parent', pid = STATE.who;
    ShopKit.open({ api, role: isP ? 'parent' : 'child',
      onChange: stars => { if (!isP && DATA.points) { DATA.points[pid] = stars; renderTopbar(); } },
      onClose: changed => { if (changed) reload().then(() => renderApp()).catch(() => { /* 다음에 새로 받음 */ }); } });
  },
  // 🕐 시계 · ⏱ 초시계 · 가이드 (공용 부품 family-kit.js)
  'kit-clock': () => window.FamilyKit ? FamilyKit.clock() : toast('시계를 불러오지 못했어요. 새로고침해 주세요'),
  'kit-guide': () => window.FamilyKit ? FamilyKit.guide(me().role === 'parent' ? parentGuide() : kidGuide()) : toast('가이드를 불러오지 못했어요'),
  'kit-timer': () => {
    if (!window.FamilyKit) return toast('초시계를 불러오지 못했어요. 새로고침해 주세요');
    const doing = tasksOf(STATE.who).find(t => t.status === 'doing' && t.category !== 'academy');
    FamilyKit.timer({ labels: ['공부', '독서', '숙제', '학습태블릿'], task: doing ? { id: doing.id, title: doing.title } : null,
      onSave: (min, label, finish) => send('cTimeLog', { minutes: min, label, taskId: finish && doing ? doing.id : '', finish: finish && !!doing }, r =>
        toast(finish ? (r.review ? `⏱ ${min}분! 부모님께 확인 요청을 보냈어요` : `⏱ ${min}분! +${r.points || 0}점`) : `⏱ ${label} ${min}분 기록했어요`)) });
  },

  // ⭐ 우리집 상점 (논술홈런과 같은 점수·쿠폰)
  'shop-cat': id => { STATE.shopCat = id; renderApp(); },
  'shop-pick': id => { const it = DATA.shop.find(x => x.id === id); if (it) openModal(buyModal(it)); },
  'shop-buy': id => { const it = DATA.shop.find(x => x.id === id); closeModal(); send('cShopBuy', { shopId: id }, () => toast(`${it ? it.emoji : '🛍️'} 신청했어요! 부모님이 승인하면 쿠폰함에 들어와요`)); },
  'order-cancel': id => send('cOrderCancel', { orderId: id }, () => toast('↩️ 취소했어요')),
  'coupon-use': id => { const o = DATA.orders.find(x => x.id === id); send('cCouponUse', { orderId: id }, () => toast(`🎟️ ${o ? o.title : '쿠폰'} 쓰고 싶다고 부모님께 보냈어요`)); },
  'order-ok': id => { const o = DATA.orders.find(x => x.id === id); send('cOrderDecide', { orderId: id, ok: true }, r => toast(r.theme ? '🎨 테마를 열어 줬어요' : o && o.status === 'useRequested' ? '🎟️ 쿠폰을 썼어요' : '🛍️ 승인했어요. 점수가 빠지고 쿠폰함에 들어갔어요')); },
  'order-no': id => { const o = DATA.orders.find(x => x.id === id); send('cOrderDecide', { orderId: id, ok: false }, () => toast(o && o.status === 'useRequested' ? '↩️ 쿠폰을 돌려줬어요 (다음에 쓰기)' : '다음에 하기로 했어요')); },
  'bank-pick': id => { const pl = DATA.bankPlans[id]; if (!pl) return; STATE.bank = { plan: id, amount: Math.max(pl.min, Math.min(500, Math.floor((DATA.spendable[STATE.who] || 0) / 50) * 50)) }; openModal(bankModal()); },
  'bank-amt': d => { const b = STATE.bank, pl = DATA.bankPlans[b.plan]; b.amount = Math.max(pl.min, Math.min(DATA.spendable[STATE.who] || 0, b.amount + Number(d))); openModal(bankModal()); },
  'bank-open': () => { const b = STATE.bank; closeModal(); send('cBankOpen', { plan: b.plan, amount: b.amount }, () => toast(`🏦 ${b.amount}점을 넣었어요. 만기에 이자와 함께 돌아와요`)); },
  'bank-break-ask': id => openModal(bankBreakModal(id)),
  'bank-break': id => { closeModal(); send('cBankBreak', { savingId: id }, r => toast(`🔨 적금을 깼어요. ⭐ ${r.paid}점이 돌아왔어요${r.interest ? ` (이자 +${r.interest})` : ''}`)); },

  // 기록·뱃지·회고
  'badge': id => { if (window.SoundKit) SoundKit.play('badge'); openModal(badgeModal(DATA.badges.find(b => b.id === id))); },
  'open-reflect': () => openModal(reflectModal()),

  // 부모 설정
  'set-level': (n, el) => { const k = (el && el.dataset.pid && DATA.profiles.find(p => p.id === el.dataset.pid)) || parentKid(); if (k) send('cSetKid', { profileId: k.id, autonomyLevel: Number(n) }, () => toast(`${LEVELS[n - 1].emoji} ${LEVELS[n - 1].name} 단계로 바꿨어요`)); },
  'kid-start': id => send('cSetKid', { profileId: id, status: 'active' }, () => toast('▶️ 시작했어요! 오늘 할 일은 요일별 계획에서 만들어져요')),
  'notify-test': () => send('cNotifyTest', {}, r => toast(r.home && r.parent ? '📲 보냈어요! 거실 아이패드·부모 폰을 확인해 주세요' : '알림 주제가 없어요. 편집기에서 setupChaenggim을 실행해 주세요')),
  'notice-open': id => openModal(noticeModal(id)),

  // 이 기기
  'open-settings': () => openModal(deviceModal()),
  // v1.7 🔑 비밀번호 바꾸기 (common/parent-kit.js 창 · 논술홈런과 같은 서버 기능. 서버는 그대로)
  'pw-change': () => {
    if (!window.ParentKit || !ParentKit.changePassword) return toast('비밀번호 창을 불러오지 못했어요. 새로고침해 주세요');
    const who = (DATA.parents || []).find(x => x.id === STATE.parentId) || null;
    ParentKit.changePassword({ api, me: who,
      onParentChanged: m => toast(m ? `🔑 ${m.name} 비밀번호를 바꿨어요. 다음부터 새 비밀번호로 들어와요` : '🔑 부모 비밀번호를 바꿨어요'),
      onFamilyChanged: () => { safeDel(CONFIG.TOKEN_KEY); fastClear(); STATE.familyToken = ''; STATE.roleToken = ''; closeModal(); showLock('🔑 앱 여는 비밀번호를 바꿨어요. 모든 기기에서 새 비밀번호로 들어와 주세요'); },
      onError: err => handleError(err) });
  },
  'set-device': id => { DEVICE.role = id; safeSet(CONFIG.DEVICE_KEY, id); closeModal(); toast('이 기기: ' + (deviceLabels()[id] || id)); goHome(); },
  'demo-toast': msg => toast(msg),
  'lock-now': () => { run(async () => { try { await api('logout'); } catch (e) { /* 무시 */ } }, true); safeDel(CONFIG.TOKEN_KEY); fastClear(); closeModal(); showLock(''); },
};
Object.assign(ACTIONS, THEME_ACTIONS); // ⚾ 테마 동작 합치기 (theme.js)

/** ===== EVENTS: 모든 클릭·입력을 한 곳에서 ===== */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) { try { fn(el.dataset.id, el, e); } catch (err) { console.error(err); toast('문제가 생겼어요: ' + err.message); } }
});
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault();
  const fd = new FormData(f);
  const v = id => ($(id) ? $(id).value : '');
  if (f.dataset.form === 'lock') {
    const pw = v('familyPw');
    if (!pw) return renderLock('앱 여는 비밀번호를 넣어 주세요');
    run(async () => { try { const r = await api('login', { password: pw }); await afterLogin(r.token, $('rememberMe').checked); } catch (err) { renderLock(err.message); } });
  }
  if (f.dataset.form === 'setup') {
    if (v('pw1').length < 6 || v('pp1').length < 6) return renderLock('비밀번호는 6자 이상이에요');
    if (v('pw1') !== v('pw2') || v('pp1') !== v('pp2')) return renderLock('한 번 더 넣은 비밀번호가 달라요');
    if (v('pw1') === v('pp1')) return renderLock('앱 여는 비밀번호와 부모 비밀번호는 달라야 해요');
    run(async () => { try { const r = await api('setupPassword', { familyPassword: v('pw1'), parentPassword: v('pp1') }); await afterLogin(r.token, true); } catch (err) { renderLock(err.message); } });
  }
  if (f.dataset.form === 'parent') {
    const pw = v('parentPw'); if (!pw) return openParent('부모 비밀번호를 넣어 주세요');
    run(async () => { try { const r = await api('enterParent', { parentPassword: pw }); await enterParentMode(r.token); } catch (err) { if (err.code === 'AUTH') throw err; openParent(err.message); } });
  }
  if (f.dataset.form === 'plan-add') {
    const title = String(fd.get('title') || '').trim();
    if (!title) return toast('할 일 이름을 적어 주세요');
    STATE.planEditing = true;
    DATA.planDraft.push({ id: 'n' + Date.now(), title, category: fd.get('category'), place: 'home', start: fd.get('start') || '20:00', estimate: Number(fd.get('estimate')) || 20, locked: false });
    closeModal(); renderApp();
  }
  if (f.dataset.form === 'notice') {
    const pid = f.dataset.id;
    closeModal(); send('cNoticeAdd', { profileId: pid, week: fd.get('week'), memo: fd.get('memo'), link: fd.get('link') }, () => toast('📎 올렸어요'));
  }
  if (f.dataset.form === 'bag-add') {
    const t = String(fd.get('item') || '').trim().slice(0, 20); if (!t || !STATE.bag) return;
    if (STATE.bag.items.length >= 15) return toast('15개까지 적을 수 있어요');
    if (!STATE.bag.items.some(x => x.t === t)) STATE.bag.items.push({ t, ok: false, s: !!STATE.bag.parent });
    openModal(bagModal()); const inp = document.querySelector('form[data-form=bag-add] input'); if (inp) inp.focus();
    return;
  }
  if (f.dataset.form === 'reflect') {
    const text = ['good', 'bad'].map(k => fd.get(k)).filter(Boolean).join(' / ');
    closeModal(); send('cReflect', { mood: fd.get('mood') || '', text }, () => toast('🌙 저장했어요. 오늘도 수고했어! 🔥'));
  }
});
// 거실 아이패드: 3분 동안 아무것도 안 누르면 처음 화면으로 (형제가 서로 화면을 못 보게)
function resetIdle() {
  clearTimeout(idleTimer);
  if ((window.FamilyKit && FamilyKit.isOpen()) || (window.ShopKit && ShopKit.isOpen())) return; // 🕐 시계·가이드·🛒 상점을 보는 동안은 거실 화면으로 안 넘어감
  if (DEVICE.role === 'kiosk' && STATE.view === 'app') idleTimer = setTimeout(goHome, CONFIG.IDLE_MS);
}
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, resetIdle, { passive: true }));
document.addEventListener('familykit:open', () => clearTimeout(idleTimer));
document.addEventListener('familykit:close', () => { resetIdle(); if (STATE.view === 'app') renderTopbar(); }); // 초시계 도는 중 표시 새로
// 1분마다 새로 받아오기 (창을 열고 있거나, 다시 앱으로 돌아왔을 때)
function autoRefresh() {
  if (document.hidden || STATE.busy || $('modalRoot').innerHTML || STATE.planEditing) return;
  if (STATE.view === 'kiosk') run(async () => { await loadKiosk(); renderKiosk(); }, true);
  else if (STATE.view === 'app') { if (outList().length) outFlush(); run(async () => { await reload(); renderApp(); }, true); }   // 보내지 않은 기록은 setData가 다시 반영
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) autoRefresh(); });

/** v1.2 별 은행 실시간 이자: 적금 카드가 보이면 1초마다 숫자만 바꿈 (화면 전체를 다시 그리지 않음) */
setInterval(() => {
  document.querySelectorAll('[data-live]').forEach(el => {
    const v = { amount: +el.dataset.amt, rate: +el.dataset.rate, start: el.dataset.start, end: el.dataset.end };
    const i = Bank.liveInterest(v); el.textContent = (v.amount + i).toFixed(3);
    const ie = document.querySelector(`[data-live-i="${el.dataset.live}"]`); if (ie) ie.textContent = i.toFixed(3);
  });
}, 1000);

/** ===== 시작 ===== */
(function start() {
  $('demoPill').hidden = true;
  if (window.SoundKit) SoundKit.init({ keys: ['pin', 'pin-del'], none: ['modal-bg', 'bb-fx-close'] }); // v1.7 숫자판은 "똑", 배경 누르기는 소리 없음
  if (window.ProfileKit) ProfileKit.init({ api }); // 👤 공용 프로필이 이 앱의 입장권으로 서버에 물어봄
  STATE.familyToken = safeGet(CONFIG.TOKEN_KEY) || '';
  refreshTimer = setInterval(autoRefresh, CONFIG.REFRESH_MS);
  outPill();   // v1.8 지난번에 못 보낸 기록이 있으면 표시
  if (!STATE.familyToken) { showLock(''); return; }
  if (window.FastKit && !CONFIG.DEMO) FastKit.warm(CONFIG.GAS_URL);   // v1.5 구글 서버 미리 깨우기
  const c = fastFresh(fastGet('kiosk'));
  if (c) {   // v1.5 저장된 오늘 거실 화면으로 바로 시작하고, 뒤에서 새로 받기
    setData(c);
    if (window.ProfileKit) ProfileKit.load().then(() => { if (STATE.view === 'kiosk') renderKiosk(); });
    if (!DEVICE.role) { show('kiosk'); openModal(deviceModal()); } else goHome(true);
    loadKiosk().then(() => { if (STATE.view === 'kiosk' && quietNow()) renderKiosk(); }).catch(bgError);
    return;
  }
  run(async () => {
    try { await loadKiosk(); } catch (e) { if (e.code === 'AUTH') throw e; STATE.lockMsg = e.message; show('lock'); return; }
    if (!DEVICE.role) { show('kiosk'); openModal(deviceModal()); return; }
    goHome(true); // 처음 열 때 cKiosk는 한 번만 (v1.4)
  }, true);
})();
