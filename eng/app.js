/**
 * 영단어 저금통 — 앱 동작 (app.js) v1.7 (공부 결과·쓰기 완료 기기 먼저, 서버는 뒤에서 · 2026-12-29)
 * - 예전 머리말 v1.4
 * - v1.5: 🛒 공용 상점 팝업(common/shop-kit.js, 서버 Family.gs fShop·fShopPending), 🔄 코인 환전소
 * - v1.4: 빠른 시작 (common/fast-kit.js) — 저장된 첫 화면·아이 데이터로 먼저 그리고 뒤에서 새로 받기, 서버 미리 깨우기
 * - v1.3: 📚 단어 창고(eBankList·eBankStart), 첫 화면 아이 카드 기록(eHomeCards)
 * - 섹션: CONFIG / STATE / 저장소 / API / DATA 도우미 / 목소리 / 흐름(잠금·아이·부모) / 공부 세션 / 쓰기 / ACTIONS / EVENTS / 시작
 * - 서버: "가족앱 서버"(논술홈런 Code.gs + Chaenggim.gs + Eng.gs). 앱 여는 비밀번호·아이 숫자·⭐는 세 앱이 같이 씀
 * - 코인·저금 단계는 서버가 계산. 화면은 문제를 내고 결과(정답/힌트 정답/틀림/모름/패스)만 모아서 보냄
 */

/** ===== CONFIG ===== */
const CONFIG = {
  APP_NAME: '영단어 저금통',
  // 가족앱 서버 주소 (논술홈런·챙김이와 같은 주소). 비밀값 아님 — 보안은 비밀번호·입장권이 지킴
  GAS_URL: 'https://script.google.com/macros/s/AKfycbzctZ4rIchCJ72gkS3NUZJrEFgo7oE5Wvat1hlJ873sqM0wZwCf7-2TYLhejMrp7d918A/exec',
  TOKEN_KEY: 'eng_family',                           // 가족 입장권 보관 이름
  SHARED_KEYS: ['chaenggim_family', 'nonsul_token'], // 같은 집 다른 앱에서 이미 로그인했으면 그 입장권을 같이 씀
  PENDING_KEY: 'eng_pending',                        // 인터넷이 끊겼을 때 못 보낸 공부 기록
  IDLE_MS: 3 * 60 * 1000,                            // 3분 동안 안 누르면 처음 화면 (거실 아이패드, 형제끼리 못 보게)
  TIMEOUT: 30000,
};

/** ===== STATE ===== */
let DATA = { profiles: [] };
const STATE = {
  view: 'loading',   // loading / lock / profiles / pin / ppw / kid / parent
  role: '', familyToken: '', roleToken: '', lockErr: '',
  tab: 'home', ses: null, pad: null, add: null, oral: null, scoreKid: '', stars: false, store: null,
  pin: { target: null, buf: '', err: '', stage: 'enter', first: '' },
  busy: false, pending: 0,
};
let idleTimer = null;
const app = document.getElementById('app');

/** ===== 저장소 (실패해도 앱은 안 멈춤) ===== */
function safeGet(k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch (e) { return null; } }
function safeSet(k, v, remember = true) { try { (remember ? localStorage : sessionStorage).setItem(k, v); } catch (e) { /* 저장 못 해도 이번 접속은 사용 가능 */ } }
function safeDel(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) { /* 무시 */ } }
function pendingList() { try { return JSON.parse(safeGet(CONFIG.PENDING_KEY) || '[]') || []; } catch (e) { return []; } }
function savePending(list) { if (list.length) safeSet(CONFIG.PENDING_KEY, JSON.stringify(list.slice(-20))); else safeDel(CONFIG.PENDING_KEY); STATE.pending = list.length; }

/** ===== v1.4 빠른 시작: 마지막으로 받은 데이터로 먼저 그리고 뒤에서 새로 받기 (common/fast-kit.js) ===== */
const FAST_APP = 'eng';
function fastGet(key) { return window.FastKit ? FastKit.get(FAST_APP, key, STATE.familyToken) : null; }
function fastSet(key, d) { if (window.FastKit) FastKit.set(FAST_APP, key, STATE.familyToken, d); }
function fastClear() { if (window.FastKit) FastKit.clear(FAST_APP); }
function todayLocal() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function fastFresh(d) { return d && (!d.today || d.today === todayLocal()); }   // 어제 데이터면 쓰지 않음
/** 지금 아이 데이터(첫 화면 목록 빼고)를 기기에 저장 — 공부 기록을 보낸 뒤에도 불러 다음엔 바로 보이게 */
function saveKidCache() { if (STATE.role === 'child' && DATA.me) { const d = Object.assign({}, DATA); delete d.profiles; fastSet('kid_' + DATA.me.id, d); } }
/** 뒤에서 새로 받다가 실패: 입장권 문제면 원래대로, 인터넷 문제면 저장된 화면 그대로 */
function bgError(err) {
  if (err && (err.code === 'AUTH' || err.code === 'ROLE')) return handleError(err);
  console.warn('[빠른 시작] 새 데이터 받기 실패:', err && err.message);
}

/** ===== API: 서버 통신은 이 함수 하나로만 ===== */
async function api(action, payload = {}, tokOver) {   // v1.7 tokOver: 뒤에서 보내는 기록을 그 아이 입장권으로
  if (!navigator.onLine) { const e = new Error('인터넷 연결이 끊겨 있어요. 와이파이를 확인해 주세요.'); e.offline = true; throw e; }
  const token = tokOver || STATE.roleToken || STATE.familyToken;
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), CONFIG.TIMEOUT);
  try {
    const res = await fetch(CONFIG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // application/json 금지(CORS)
      body: JSON.stringify({ action, token, payload }), signal: ctrl.signal, keepalive: !!(tokOver && document.hidden) });
    let json; try { json = JSON.parse(await res.text()); }
    catch (e) { throw new Error('서버 응답을 읽을 수 없어요. 서버 배포(새 버전)를 확인해 주세요.'); }
    if (!json.ok) { const err = new Error(json.error || '알 수 없는 오류가 생겼어요.'); err.code = json.code; throw err; }
    return json.data;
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
    if (STATE.roleToken) { STATE.roleToken = ''; toast('입장 시간이 끝났어요. 다시 들어와 주세요.'); goProfiles(); return; }
    safeDel(CONFIG.TOKEN_KEY); fastClear(); STATE.familyToken = ''; showLock('다시 로그인해 주세요.'); return;
  }
  if (err && err.code === 'ROLE') { toast('이 기능을 쓸 권한이 없어요.'); return; }
  toast(err && err.message ? err.message : String(err));
}
let toastTimer;
function toast(msg) { const el = document.getElementById('toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 3000); }

/** ===== DATA 도우미 (render.js도 씀) ===== */
function addDays(s, n) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const norm = s => String(s || '').toLowerCase().replace(/[\s.'’-]/g, '');
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const activeIds = () => { const o = {}; (DATA.decks || []).forEach(d => { if (d.status === 'active') o[d.id] = true; }); return o; };
function activeWords() { const a = activeIds(); return (DATA.words || []).filter(w => a[w.deckId]); }
const isDue = w => !w.grad && (w.box === 0 || !w.due || w.due <= DATA.today);
function plan() { // 오늘 할 것: 새 단어 + 복습 (오답 노트 단어 먼저, 하루 최대까지)
  const ws = activeWords(), S = DATA.settings;
  const nw = ws.filter(w => w.box === 0).slice(0, S.newMax);
  const rv = ws.filter(w => w.box > 0 && !w.grad && w.due && w.due <= DATA.today).sort((a, b) => (b.note - a.note) || (a.due < b.due ? -1 : 1)).slice(0, S.dailyMax);
  return { nw, rv };
}
function latestDeck() { return (DATA.decks || []).filter(d => d.status === 'active').sort((a, b) => (a.lesson || a.created) < (b.lesson || b.created) ? 1 : -1)[0]; }
function coinBal() { return Math.max(0, ((DATA.coins && DATA.coins.balance) || 0) - (STATE.ses ? STATE.ses.spentLocal : 0)); }
function passLeft() { return DATA.rule.passMax - DATA.today_.pass - (STATE.ses ? STATE.ses.passUsed : 0); }
function starFor(c) { let s = 0; ((DATA.rule && DATA.rule.exchange) || []).forEach(([n, v]) => { if (c >= n) s = v; }); return s; }
const maxHints = q => Math.max(0, Math.min(3, q.w.word.replace(/ /g, '').length - (q.type === 'hint' ? 1 : 0) - 1));
function newId() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

/** ===== 목소리: 👩 여자 / 👨 남자 (기기에 있는 영어 목소리 중에서 고름) ===== */
const VOICE = { list: [], female: null, male: null };
const FEMALE = /samantha|karen|moira|tessa|victoria|allison|ava|susan|zira|serena|fiona|kate|nicky|female|woman|jenny|aria|emma|libby|sonia/i;
const MALE = /daniel|alex|fred|aaron|arthur|gordon|rishi|tom|oliver|david|mark|guy|ryan|male|man\b|reed|evan|nathan|james|george/i;
function loadVoices() {
  try {
    const all = speechSynthesis.getVoices().filter(v => /^en(-|_|$)/i.test(v.lang));
    VOICE.list = all;
    const pref = a => a.find(v => /en[-_]US/i.test(v.lang)) || a[0] || null;
    VOICE.female = pref(all.filter(v => FEMALE.test(v.name) && !/male/i.test(v.name.replace(/female/i, '')))) || pref(all);
    VOICE.male = pref(all.filter(v => MALE.test(v.name) && !FEMALE.test(v.name))) || null;
  } catch (e) { /* 소리 없는 기기 */ }
}
try { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; } catch (e) { /* 무시 */ }
function say(text, who) {
  try {
    who = who || (DATA.settings && DATA.settings.voice) || 'female';
    const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.85;
    const v = who === 'male' ? (VOICE.male || VOICE.female) : VOICE.female;
    if (v) u.voice = v;
    if (who === 'male' && !VOICE.male) u.pitch = 0.6; // 남자 목소리가 없는 기기: 낮은 톤으로
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch (e) { toast('이 기기에서는 발음 듣기가 안 돼요'); }
}

/** ===== 그리기 ===== */
function render() {
  let h = '';
  if (STATE.view === 'loading') h = '<p class="center" style="padding:60px">🐷 저금통을 여는 중…</p>';
  else if (STATE.view === 'lock') h = vLock();
  else if (STATE.view === 'profiles') h = vProfiles();
  else if (STATE.view === 'pin') h = vPin();
  else if (STATE.view === 'ppw') h = vParentPw();
  else if (STATE.view === 'kid') h = vBar() + `<main class="wrap">${vKid()}</main>` + (STATE.ses ? '' : vKidTabs()) + vWritePad() + vStars();
  else if (STATE.view === 'parent') h = vBar() + `<main class="wrap">${vParent()}</main>` + vParentTabs();
  app.innerHTML = h;
  const f = app.querySelector('[data-focus]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
  if (STATE.pad && STATE.pad.step === 'lines') initPad();
}
function vStars() {
  if (!STATE.stars) return '';
  return `<div class="modal" role="dialog" aria-label="내 별"><div class="sheet center"><div style="font-size:54px">⭐</div><h2>내 별 ${esc(DATA.me.stars)}개</h2>
  <p class="muted">이번 주 코인 ${DATA.coins.week}개 → 일요일 밤에 ⭐ ${starFor(DATA.coins.week)}개로 바뀌어요.<br>별은 챙김이·논술홈런의 우리집 상점에서 써요.</p>
  <div class="row" style="justify-content:center;margin-top:12px"><a class="btn ghost" href="../chaenggim/">📅 챙김이</a><a class="btn ghost" href="../">✏️ 논술홈런</a></div>
  <button class="btn big" style="margin-top:12px" data-a="starsClose">닫기</button></div></div>`;
}

/** ===== 흐름: 잠금 → 프로필 → 아이/부모 ===== */
function showLock(msg) { STATE.view = 'lock'; STATE.lockErr = msg || ''; render(); }
async function start() {
  if (window.SoundKit) SoundKit.init({ keys: ['key'], none: ['say', 'sayQ', 'sayEx', 'flip'] }); // v1.6 🔊 숫자판은 "똑", 발음 듣기 버튼은 "톡" 없이 발음만
  if (window.ProfileKit) ProfileKit.init({ api }); // 👤 공용 프로필이 이 앱의 입장권으로 서버에 물어봄
  STATE.pending = pendingList().length;
  let token = safeGet(CONFIG.TOKEN_KEY);
  if (!token) for (const k of CONFIG.SHARED_KEYS) { token = safeGet(k); if (token) { safeSet(CONFIG.TOKEN_KEY, token); break; } } // 다른 가족앱 로그인 같이 쓰기
  STATE.familyToken = token || '';
  if (!STATE.familyToken) { showLock(); return; }
  if (window.FastKit) FastKit.warm(CONFIG.GAS_URL);   // 구글 서버 미리 깨우기
  const c = fastGet('home');   // v1.4 저장된 첫 화면이 있으면 바로 보여 주고 뒤에서 새로 받기
  if (c && c.profiles && c.profiles.length) {
    DATA.profiles = c.profiles; DATA.homeCards = c.homeCards || {};
    goProfiles(); loadFaces();
    loadProfiles(true);
    return;
  }
  await loadProfiles();
}
async function loadProfiles(soft) {
  try {
    const d = await api('profiles'); DATA.profiles = d.profiles || [];
    fastSet('home', { profiles: DATA.profiles, homeCards: DATA.homeCards || {} });
    if (soft) { if (STATE.view === 'profiles') render(); }   // 뒤에서 받을 땐 그사이 아이가 누른 화면을 되돌리지 않음
    else goProfiles();
    loadFaces(); loadHomeCards();
  } catch (err) {
    if (err.code === 'AUTH') { safeDel(CONFIG.TOKEN_KEY); fastClear(); STATE.familyToken = ''; showLock('다시 로그인해 주세요.'); return; }
    if (soft) return bgError(err);
    STATE.view = 'lock'; STATE.lockErr = err.message; render();
  }
}
/** 👤 공용 프로필 사진 받아 오기 (서버에 Family 파일이 없으면 조용히 이모지 그대로) */
function loadFaces() { if (window.ProfileKit) ProfileKit.load().then(() => { if (STATE.view !== 'loading' && !STATE.pad) render(); }); }
/** 첫 화면 아이 카드의 저금 수·연속 날·오늘 양 (서버가 아직 v1.3 전이면 조용히 빈칸) */
function loadHomeCards() { api('eHomeCards').then(d => { DATA.homeCards = d.cards || {}; fastSet('home', { profiles: DATA.profiles, homeCards: DATA.homeCards }); if (STATE.view === 'profiles') render(); }).catch(() => { /* 무시 */ }); }
function goProfiles() { STATE.view = 'profiles'; STATE.roleToken = ''; STATE.role = ''; STATE.ses = null; STATE.pad = null; STATE.oral = null; STATE.add = null; STATE.stars = false; STATE.lockErr = ''; render(); }
async function enterKid(pid, token) {
  STATE.roleToken = token; STATE.role = 'child'; STATE.tab = 'home'; ENG_TOK[pid] = token;   // v1.7 뒤에서 보낼 기록용 (메모리에만)
  const c = fastGet('kid_' + pid);   // v1.4 이 아이의 저장된 데이터가 있으면 바로 보여 주고 뒤에서 새로 받기
  if (fastFresh(c) && c.me && c.me.id === pid) {
    DATA = Object.assign({ profiles: DATA.profiles }, c);
    refreshKidLater(pid);
  } else await bootKid();
  STATE.view = 'kid'; render(); resetIdle();
  if (window.FamilyKit && FamilyKit.autoGuide) setTimeout(() => FamilyKit.autoGuide(kidGuide(pid)), 500); // 사용법 (7일·30일 안 보기 가능)
}
/** 12/28 운용샘: 새 단어가 하루 설정보다 적을 때만, 학년에 맞는 단어 창고에서 부족분을 하루 한 번 채움
 *  · 별정원 공부방과 같은 하루 표시(wdAuto:아이:날짜)를 써서 두 앱에서 겹쳐 담지 않아요
 *  · 학년 → 창고: 초1~2 동전, 초3~4 은화, 초5~6 금화, 중1~2 보석, 중3 왕관, 고등 은행장. 그 단계를 다 배우면 다음 단계에서
 *  · 이미 저금한 단어는 건너뛰고, 서버 기록 구조·하루 새 단어 설정은 그대로예요 */
function engLevelOf(g) { g = String(g || ''); let m = /중\s*([1-3])/.exec(g); if (m) return m[1] === '3' ? 5 : 4; if (/고/.test(g)) return 6; m = /초\s*([1-6])/.exec(g); return m ? Math.ceil(+m[1] / 2) : 1; }
async function autoFill(d, byHand) {
  try {
    if (!d || !d.settings || d.settings.status !== 'active' || !d.me || (d.today_ && d.today_.daily && !byHand)) return d;
    const key = 'wdAuto:' + d.me.id + ':' + d.today; if (!byHand && safeGet(key)) return d;
    const a = {}; (d.decks || []).forEach(x => { if (x.status === 'active') a[x.id] = 1; });
    const fresh = (d.words || []).filter(w => a[w.deckId] && w.box === 0).length, need = Math.min(30, (d.settings.newMax || 10) - fresh);
    safeSet(key, '1');
    if (need <= 0) return d;
    for (let lv = engLevelOf(d.me.grade); lv <= 6; lv++) {
      const L = await api('eBankList', { level: lv });
      const ids = (L.words || []).filter(w => !w.have).slice(0, need).map(w => w.id);
      if (!ids.length) continue;
      const nm = ((L.levels || []).find(x => x.lv === lv) || {}).name || '';
      const r = await api('eBankStart', { ids, title: `🌱 오늘의 새 단어 ${nm} ${+d.today.slice(5, 7)}/${+d.today.slice(8, 10)}`.replace(/\s+/g, ' ') });
      toast(`🌱 ${nm || '단어 창고'}에서 새 단어 ${r.added != null ? r.added : ids.length}개를 채웠어요`);
      return await api('eBoot');
    }
  } catch (e) { /* 채우기를 못 해도 원래 화면은 그대로 */ }
  return d;
}
async function bootKid() {
  DATA = Object.assign({ profiles: DATA.profiles }, await autoFill(await api('eBoot')));
  await flushPending();
  saveKidCache();
}
/** 뒤에서 새 데이터 받기: 공부·쓰기·단어 넣기 중이면 데이터만 바꾸고 화면은 그 일이 끝난 뒤 그림 */
function refreshKidLater(pid) {
  api('eBoot').then(d => autoFill(d)).then(async d => {
    if (STATE.role !== 'child' || !DATA.me || DATA.me.id !== pid) { const x = Object.assign({}, d); fastSet('kid_' + pid, x); return; }
    DATA = Object.assign({ profiles: DATA.profiles }, d);
    await flushPending(); saveKidCache();
    if (!STATE.ses && !STATE.pad && !STATE.add && !STATE.store && !STATE.stars) render();
  }).catch(bgError);
}
async function enterParentMode(token) { // 부모 모드로 (누가 들어왔는지는 입장권에 들어 있어 서버가 기록)
  STATE.roleToken = token; STATE.role = 'parent'; STATE.tab = 'p-home'; await bootParent(); STATE.view = 'parent'; render(); resetIdle();
  if (window.FamilyKit && FamilyKit.autoGuide) setTimeout(() => FamilyKit.autoGuide(parentGuide()), 500);
}
async function bootParent() { DATA = Object.assign({ profiles: DATA.profiles }, await api('eParentBoot')); if (!STATE.scoreKid && DATA.kids[0]) STATE.scoreKid = DATA.kids[0].id; loadShopPending(); }
/** 🛒 부모: 상점 승인 대기 수 (Family.gs v1.2 전이면 조용히 건너뜀) */
function loadShopPending() { api('fShopPending').then(d => { DATA.shopPending = d.orders || []; if (STATE.view === 'parent') render(); }).catch(() => { /* 무시 */ }); }
/** ===== v1.7 기기 먼저 (2026-12-29) =====
 * 공부 결과(eSubmit)·쓰기 완료(eWriteDone)는 화면에 바로 보여 주고, 서버에는 뒤에서 차례대로 보내요. 코인 숫자는 서버가 계산해서 오면 바뀌어요.
 * 인터넷이 안 되면 이 기기에 모아 두었다가(eng_pending) 다시 보내요. 공부 결과는 기록 번호가 같아서 두 번 저장되지 않아요.
 * ⭐ 바꾸기(환전소)·상점은 지금처럼 서버에서 먼저 확인해요 (별이 두 번 쓰이지 않게).
 * 아이 입장권은 기기에 저장하지 않고, 창이 열려 있는 동안 메모리에만 (아이가 나간 뒤에도 남은 기록을 보내려고).
 */
const ENG_TOK = {};
let ENG_CHAIN = Promise.resolve(), ENG_SEQ = 0;
function engQ(f) { const p = ENG_CHAIN.then(f, f); ENG_CHAIN = p.catch(() => {}); return p; }   // 서버로 보내는 일은 한 줄로 차례차례
const isMe = pid => STATE.role === 'child' && DATA.me && DATA.me.id === pid;
const quietHome = () => !STATE.ses && !STATE.pad && !STATE.add && !STATE.store && !STATE.stars;
function applyWrite(r, wid) { if (DATA.today_ && DATA.today_.writes) DATA.today_.writes[wid] = r.countToday; if (DATA.coins) DATA.coins.balance = r.balance; if (DATA.today_) DATA.today_.writeCoins = r.writeCoins; }
function pendAdd(item) { savePending(pendingList().concat([Object.assign({ id: Date.now().toString(36) + '-' + (ENG_SEQ++) }, item)])); }
function flushPending() { // 못 보낸 기록 다시 보내기 (같은 기록 번호라 두 번 저장되지 않음)
  return engQ(async () => {
    const list = pendingList(); if (!list.length) return;
    const done = new Set(); let sent = 0;
    for (const p of list) {
      const key = p.id || JSON.stringify(p.payload);
      const tok = ENG_TOK[p.pid] || (isMe(p.pid) ? STATE.roleToken : '');
      if (!tok) continue;
      const act = p.action || 'eSubmit';
      try {
        const r = await api(act, p.payload, tok); done.add(key); sent++;
        if (isMe(p.pid)) { if (act === 'eSubmit') Object.assign(DATA, pick(r, ['words', 'coins', 'today_', 'sessions'])); else applyWrite(r, p.payload.wordId); saveKidCache(); }
      } catch (e) {
        if (e && e.offline) break;
        if (e && (e.code === 'AUTH' || e.code === 'ROLE')) { delete ENG_TOK[p.pid]; continue; }
        done.add(key);   // 서버가 받지 않은 기록은 빼요
      }
    }
    savePending(pendingList().filter(p => !done.has(p.id || JSON.stringify(p.payload))));
    if (sent) { toast(`못 보냈던 기록 ${sent}개를 저금했어요`); if (STATE.role === 'child' && quietHome()) render(); }
  });
}
setInterval(() => { if (pendingList().length && navigator.onLine) flushPending(); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.hidden && pendingList().length) flushPending(); });
window.addEventListener('pagehide', () => { if (pendingList().length) flushPending(); });
window.appDrawerBeforeLeave = () => Promise.race([ENG_CHAIN.then(() => pendingList().length ? flushPending() : null), new Promise(r => setTimeout(r, 6000))]);   // 앱서랍 단추로 나갈 때 먼저 보내기
const pick = (o, ks) => { const r = {}; ks.forEach(k => { if (o && o[k] !== undefined) r[k] = o[k]; }); return r; };

/** ===== 공부 세션 ===== */
function mkQ(w, kind) {
  const mode = DATA.settings.quizMode;
  let type;
  if (mode === 'listen') type = 'listen';
  else if (kind === 'test' || kind === 'wrong' || w.box >= 2) type = mode === 'hint' ? 'hint' : 'spell';
  else type = 'choice';
  let opts = [];
  if (type === 'choice' || type === 'listen') {
    const pool = shuffle(activeWords().filter(x => x.id !== w.id && x.meaning !== w.meaning)).slice(0, 3);
    opts = shuffle([w, ...pool]).map(x => ({ id: x.id, text: x.meaning, emoji: x.emoji }));
  }
  return { w, type, opts, passed: false };
}
function startSes(kind, ids, round) {
  const ws0 = activeWords();
  let cards = [], ws = [], testKey = '';
  if (ids) ws = ids.map(id => ws0.find(w => w.id === id)).filter(Boolean);
  else if (kind === 'daily') { const p = plan(); cards = p.nw; ws = shuffle([...p.nw, ...p.rv]); }
  else if (kind === 'repeat') { const saved = ws0.filter(w => w.box > 0); ws = shuffle(saved.filter(w => w.note)).concat(shuffle(saved.filter(w => !w.note))).slice(0, 10); ws = shuffle(ws); }
  else if (kind === 'wrong') { ws = shuffle(ws0.filter(w => w.note && !w.writeNeeded)).slice(0, 15); if (!ws.length) { toast('✏️ 쓰기를 먼저 끝낸 오답 단어만 복습할 수 있어요'); return; } }
  else if (kind === 'test') { const d = latestDeck(); if (!d) return toast('시험 볼 단어장이 없어요'); ws = shuffle(ws0.filter(w => w.deckId === d.id)).slice(0, 20); }
  if (kind === 'test') { const d = latestDeck(); testKey = (STATE.ses && STATE.ses.testKey) || `${d ? d.id : 'x'}|${DATA.today}`; }
  if (!ws.length) { toast('지금은 풀 단어가 없어요'); return; }
  STATE.ses = { id: newId(), kind, round: round || 0, testKey, cards, ci: 0, flip: false, phase: cards.length ? 'cards' : 'quiz',
    qs: ws.map(w => mkQ(w, kind)), qi: 0, ans: null, hints: 0, log: [], localO: { right: 0, hint: 0, wrong: 0, unknown: 0, pass: 0 },
    spentLocal: 0, passUsed: 0, startAt: Date.now(), result: null };
  render(); window.scrollTo(0, 0);
}
function answer(out, extra) {
  const s = STATE.ses; if (!s || s.ans) return;
  const q = s.qs[s.qi], w = q.w;
  if (q.passed && (out === 'right' || out === 'hint')) out = 'passRight';
  s.ans = Object.assign({ out, due: isDue(w) }, extra);
  s.log.push({ wordId: w.id, result: out, hints: s.hints, given: (extra && extra.given) || '' });
  const k = out === 'passRight' ? 'hint' : out; s.localO[k] = (s.localO[k] || 0) + 1;
  if (out === 'pass') { s.passUsed++; s.qs.push(Object.assign({}, q, { passed: true })); }
  if (out === 'right') try { navigator.vibrate && navigator.vibrate(30); } catch (e) { /* 무시 */ }
  // v1.6 🔊 효과음 (하하하 별 정원과 같은 소리): 한 번에 정답 딩동댕 / 힌트 정답 딩동 / 틀림·모름 뿅 / 패스 띠링
  if (window.SoundKit) SoundKit.play({ right: 'first', hint: 'ok', passRight: 'ok', wrong: 'no', unknown: 'no', pass: 'hint' }[out] || 'tap');
  render();
}
async function finishSes(complete) {   // v1.7 결과 화면을 바로 보여 주고, 저금(서버)은 뒤에서
  const s = STATE.ses;
  if (!s.log.length) { STATE.ses = null; render(); return; }
  const payload = { sessionId: s.id, kind: s.kind, round: s.round, testKey: s.testKey, complete: !!complete, minutes: Math.round((Date.now() - s.startAt) / 60000), answers: s.log };
  const pid = DATA.me.id, tok = STATE.roleToken; if (tok) ENG_TOK[pid] = tok;
  s.result = { pending: true, o: s.localO }; s.phase = 'done'; render(); window.scrollTo(0, 0);
  if (window.SoundKit) {   // v1.6 한 판 끝 빠라밤 → 다 맞히면 반짝반짝 (오답 극복 띠리링은 서버 결과가 오면)
    SoundKit.play('end'); const o = s.localO || {};
    if (s.log.length >= 5 && !o.wrong && !o.unknown) SoundKit.play('combo', 650);
  }
  engQ(async () => {
    try {
      const r = await api('eSubmit', payload, tok);
      if (isMe(pid)) { Object.assign(DATA, pick(r, ['words', 'coins', 'today_', 'sessions'])); saveKidCache(); }
      if (STATE.ses === s) { s.result = r; s.spentLocal = 0; s.passUsed = 0; if (!STATE.pad) { const y = window.scrollY; render(); window.scrollTo(0, y); }
        if (window.SoundKit && r.overs && r.overs.length) SoundKit.play('badge'); }
      else if (isMe(pid) && quietHome()) render();
    } catch (err) {
      if (err && (err.offline || err.code === 'AUTH')) { pendAdd({ pid, payload }); if (err.code === 'AUTH') delete ENG_TOK[pid]; if (STATE.ses === s) { s.result = { offline: true, o: s.localO }; if (!STATE.pad) render(); } }
      else { toast(err && err.message ? err.message : String(err)); if (STATE.ses === s) { s.result = { o: s.localO, earned: 0, error: true }; if (!STATE.pad) render(); } }
    }
  });
}

/** 프로필을 바꾼 뒤: 목록·화면 다시 받기 */
function afterProfile(msg) {
  run(async () => {
    const d = await api('profiles').catch(() => null); if (d && d.profiles) DATA.profiles = d.profiles;
    if (STATE.role === 'parent') await bootParent(); else if (STATE.role === 'child') await bootKid();
    render(); toast(msg);
  });
}

/** ===== ✏️ 쓰기 팝업 ===== */
function openPad(wordId) {
  const w = (DATA.words || []).find(x => x.id === wordId); if (!w) return;
  const S = DATA.settings, n = Math.max(1, S.traceLines) + Math.max(0, S.writeLines);
  STATE.pad = { w, trace: Math.max(1, S.traceLines), inked: Array(n).fill(false), step: 'lines', count: (DATA.today_.writes || {})[w.id] || 0, err: '' };
  render();
}
function initPad() { // 줄마다 캔버스 하나: 손가락·펜으로 쓰기
  const P = STATE.pad;
  app.querySelectorAll('canvas[data-line]').forEach(cv => {
    const i = +cv.dataset.line, dpr = window.devicePixelRatio || 1;
    const W = cv.clientWidth, H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const guide = () => {
      c.clearRect(0, 0, W, H);
      c.strokeStyle = 'rgba(160,120,150,.35)'; c.lineWidth = 1; c.setLineDash([6, 6]);
      [0.3, 0.72].forEach(y => { c.beginPath(); c.moveTo(0, H * y); c.lineTo(W, H * y); c.stroke(); });
      c.setLineDash([]);
      if (i < P.trace) { // 따라 쓰기: 연회색 단어
        let fs = H * 0.62; c.font = `${fs}px "Andika","Comic Sans MS","Noto Sans KR",sans-serif`;
        while (c.measureText(P.w.word).width > W - 24 && fs > 18) { fs -= 2; c.font = `${fs}px "Andika","Comic Sans MS","Noto Sans KR",sans-serif`; }
        c.fillStyle = 'rgba(150,150,160,.38)'; c.textBaseline = 'alphabetic'; c.fillText(P.w.word, 12, H * 0.72);
      }
      c.strokeStyle = getComputedStyle(document.body).getPropertyValue('--ink') || '#2b1d2b'; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round';
    };
    guide();
    let drawing = false, last = null, dist = 0;
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.onpointerdown = e => { e.preventDefault(); drawing = true; last = pos(e); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ } };
    cv.onpointermove = e => { if (!drawing) return; const p = pos(e); c.beginPath(); c.moveTo(last.x, last.y); c.lineTo(p.x, p.y); c.stroke();
      dist += Math.hypot(p.x - last.x, p.y - last.y); last = p;
      if (!P.inked[i] && dist > Math.max(60, P.w.word.length * 14)) { P.inked[i] = true; padProgress(); } };
    cv.onpointerup = cv.onpointercancel = () => { drawing = false; };
    cv._clear = () => { guide(); dist = 0; P.inked[i] = false; padProgress(); };
  });
}
function padProgress() { // 다시 그리지 않고 버튼·줄 표시만 바꿈 (그린 글씨가 지워지지 않게)
  const P = STATE.pad, done = P.inked.filter(Boolean).length, all = P.inked.length;
  app.querySelectorAll('.line').forEach((el, i) => el.classList.toggle('done', !!P.inked[i]));
  const b = app.querySelector('[data-a=padNext]'); if (b) { b.disabled = done !== all; b.textContent = done === all ? '다 썼어요 → 마지막 확인' : `${all - done}줄 더 써요`; }
}

/** ===== 단어 넣기 ===== */
function newAdd(kid, isParent) {
  const k = isParent ? (DATA.kids.find(x => x.id === kid) || DATA.kids[0]) : null;
  const first = isParent ? DATA.kids[0] && DATA.kids[0].id === k.id : true;
  const fri = (() => { const d = new Date(DATA.today + 'T12:00'); const n = ((5 - d.getDay() + 7) % 7) || 7; return addDays(DATA.today, n); })();
  return { kid: isParent ? k.id : '', mode: 'new', method: 'paste', title: `${md(DATA.today)} ${first ? '과외' : '학원'} 단어`, source: first ? 'tutor' : 'academy', testDate: first ? fri : '', paste: '', rows: [], deckId: '' };
}
/** 📤 올린 양식(CSV·TSV) 읽기: 첫 줄이 '영어/word'면 제목 줄로 보고 건너뜀 */
function parseCsv(txt) {
  const out = []; let row = [], cell = '', q = false;
  const delim = (txt.split('\n')[0].match(/\t/) ? '\t' : txt.split('\n')[0].match(/;/) && !txt.split('\n')[0].match(/,/) ? ';' : ',');
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"' && txt[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; continue; }
    if (c === '"') q = true; else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  const rows = out.map(r => r.map(x => String(x || '').trim())).filter(r => r.some(Boolean));
  if (rows.length && /영어|word|english|단어/i.test(rows[0][0] || '') && !/^[A-Za-z][A-Za-z '\-.]*$/.test(rows[0][1] || '')) rows.shift();
  return rows.map(r => { const word = (r[0] || '').replace(/^\uFEFF/, ''), meaning = r[1] || '';
    return { word, meaning, unclear: !/^[A-Za-z][A-Za-z '\-.]*$/.test(word) || !meaning }; });
}
async function readUpload(file) {
  if (/\.xlsx?$/i.test(file.name)) return toast('엑셀 파일은 [다른 이름으로 저장 → CSV UTF-8]로 저장해서 올려 주세요');
  const buf = await file.arrayBuffer();
  let txt = new TextDecoder('utf-8').decode(buf);
  if (txt.includes('\uFFFD')) try { txt = new TextDecoder('euc-kr').decode(buf); } catch (e) { /* 그대로 */ } // 옛 엑셀 CSV(한글 윈도우)
  const rows = parseCsv(txt).slice(0, 200);
  if (!rows.length) return toast('올린 파일에서 단어를 찾지 못했어요');
  const A = STATE.add; A.rows = A.rows.filter(r => r.word || r.meaning).concat(rows); render();
  toast(`${rows.length}개를 불러왔어요${rows.some(r => r.unclear) ? ' · 노란 줄은 확인해 주세요' : ''}`);
}
function parseLines(txt) { // "ancient 고대의", "borrow - 빌리다", "gather: 모으다", 탭 구분 모두 읽기
  return String(txt || '').split(/\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const m = l.match(/^([A-Za-z][A-Za-z '\-.]*?)\s*[-:=\t,]?\s*([^A-Za-z].*)$/);
    return m ? { word: m[1].trim(), meaning: m[2].trim(), unclear: false } : { word: l.replace(/[^A-Za-z '\-.]/g, '').trim(), meaning: '', unclear: true };
  });
}
async function saveDeck() {
  const A = STATE.add, isP = STATE.role === 'parent';
  const rows = A.rows.map(r => ({ word: String(r.word || '').trim(), meaning: String(r.meaning || '').trim() })).filter(r => r.word || r.meaning);
  if (!rows.length) return toast('단어를 하나 이상 넣어 주세요');
  if (rows.some(r => !r.word || !r.meaning)) return toast('비어 있는 칸을 채워 주세요');
  if (rows.some(r => !/^[A-Za-z][A-Za-z '\-.]*$/.test(r.word))) return toast('영어 칸에는 영어만 넣어 주세요');
  if (!A.title.trim()) return toast('단어장 이름을 넣어 주세요');
  await run(async () => {
    let r;
    if (A.mode === 'review') r = await api('eReviewDeck', { deckId: A.deckId, title: A.title, words: rows });
    else if (isP) r = await api('eParentAddDeck', { profileId: A.kid, title: A.title, source: A.source, testDate: A.testDate, method: A.method, words: rows });
    else r = await api('eAddDeck', { title: A.title, source: A.source, testDate: A.testDate, method: A.method, words: rows });
    const merged = r.merged && r.merged.length ? ` · 이미 있던 단어 ${r.merged.length}개는 합쳤어요` : '';
    toast((A.mode === 'review' ? '확인했어요' : isP ? '저장했어요' : '부모님께 확인을 요청했어요') + merged);
    STATE.add = null;
    if (isP) { await bootParent(); STATE.tab = 'p-home'; } else { await bootKid(); STATE.tab = 'decks'; }
    render();
  });
}

/** ===== 가이드 (❓ 아이 / 📖 부모) ===== */
function kidGuide(pid) {
  return { key: 'eng-kid-' + (pid || (DATA.me && DATA.me.id) || ''), title: '영단어 저금통 쓰는 법', cards: [
    { emoji: '🐷', title: '오늘 저금 시작', text: '홈에서 「오늘 저금 시작」을 눌러요. 새 단어 카드를 보고, 확인 문제를 풀어요.' },
    { emoji: '👩👨', title: '발음 듣기', text: '카드 오른쪽 위 👩(여자) 👨(남자)를 누르면 단어를 읽어 줘요.' },
    { emoji: '🔤', title: '한 글자 보기', text: '스펠링이 막히면 한 글자씩 볼 수 있어요. 1번째는 무료, 2번째 🪙2, 3번째 🪙3.' },
    { emoji: '⏭️', title: '모름 · 패스', text: '모르면 「모름」 → 오답 노트로. 「패스」는 정답을 보고 맨 뒤로 보내요(하루 2번).' },
    { emoji: '✏️', title: '오답 노트 쓰기', text: '틀린 단어는 ✏️ 쓰기를 꼭 해요. 따라 쓰고, 혼자 쓰고, 마지막에 가리고 한 번 치면 끝!' },
    { emoji: '🏅', title: '오답 극복', text: '쓰기를 끝낸 오답 단어를 서로 다른 날 3번 연속 맞히면 극복 🏅' },
    { emoji: '🪙', title: '코인 → ⭐', text: '복습 날에 맞히면 코인이 쌓여요. 같은 단어를 여러 번 풀어도 코인은 한 번만. 📗 내 통장의 🔄 환전소에서 ⭐로 바꾸고, 위 ⭐ 🛒을 눌러 우리집 상점에서 써요.' },
    { emoji: '📗', title: '내 통장', text: '내가 저금한 단어 개수와 기념 도장, 코인 내역을 볼 수 있어요.' },
  ] };
}
function parentGuide() {
  return { key: 'eng-parent', title: '부모 가이드', cards: [
    { emoji: '➕', title: '단어 넣기', text: '「단어 넣기」에서 아이를 고르고, 단어장을 붙여 넣기(한 줄에 "영어 뜻")하면 표로 정리돼요. 이미 있는 단어는 합쳐져요.' },
    { emoji: '🔎', title: '확인 대기', text: '첫째가 직접 넣은 단어장은 「한눈에」 위쪽 노란 카드에서 고치고 확인해야 공부 목록에 나와요.' },
    { emoji: '🗣️', title: '구두 시험', text: '뜻을 불러 주고 ⭕/❌만 누르세요. 틀린 단어는 오답 노트로 가요. 코인은 없어요.' },
    { emoji: '📝', title: '과외 점수', text: '선생님 시험 점수를 넣으면 집 모의 시험 점수와 나란히 보여요.' },
    { emoji: '🪙', title: '코인 규칙', text: '복습 날 정답만 단계·코인이 올라요. 반복 연습·쓰기는 본+2회까지. 하루 최대 80(쓰기 30). 일요일 밤 주간 코인 → ⭐.' },
    { emoji: '⚙️', title: '설정', text: '아이별로 켜기·하루 개수·확인 방식·쓰기 줄 수·목소리·단어 넣기 허용을 바꿀 수 있어요. 코인 조정도 여기서.' },
    { emoji: '📅', title: '챙김이 연결', text: '챙김이 일과에 「📘 영어 단어」를 넣어 두면, 오늘 저금을 끝낼 때 자동으로 ✅ 돼요.' },
  ] };
}

/** ===== ACTIONS: data-a 이름 → 동작 ===== */
const ACTIONS = {
  login: el => run(async () => {
    const pw = el.querySelector('#fpw').value; if (!pw) return showLock('비밀번호를 넣어 주세요.');
    const remember = el.querySelector('#remember').checked;
    try { const d = await api('login', { password: pw }); STATE.familyToken = d.token; safeSet(CONFIG.TOKEN_KEY, d.token, remember); await loadProfiles(); }
    catch (err) { showLock(err.message); }
  }),
  logout: () => run(async () => { try { await api('logout'); } catch (e) { /* 무시 */ } safeDel(CONFIG.TOKEN_KEY); fastClear(); STATE.familyToken = ''; showLock(); }),
  pickKid: (el, ds) => { const k = DATA.profiles.find(x => x.id === ds.id); STATE.pin = { target: ds.id, buf: '', err: '', stage: k && k.hasPin ? 'enter' : 'new', first: '' }; STATE.view = 'pin'; render(); },
  key: (el, ds) => {
    const P = STATE.pin;
    if (ds.d === 'del') P.buf = P.buf.slice(0, -1); else if (P.buf.length < 4) P.buf += ds.d;
    P.err = ''; render();
    if (P.buf.length < 4) return;
    if (P.stage === 'new') { P.first = P.buf; P.buf = ''; P.stage = 'again'; setTimeout(render, 150); return; }
    if (P.stage === 'again' && P.buf !== P.first) { P.buf = ''; P.stage = 'new'; P.err = '두 번 누른 숫자가 달라요. 처음부터 다시!'; setTimeout(render, 150); return; }
    const body = P.stage === 'again' ? { profileId: P.target, newPin: P.buf } : { profileId: P.target, pin: P.buf };
    run(async () => {
      try { const d = await api('enterProfile', body); if (d.needPin) { P.stage = 'new'; P.buf = ''; render(); return; } if (window.SoundKit) SoundKit.play('ok'); const kk = DATA.profiles.find(x => x.id === P.target); if (kk) kk.hasPin = true; await enterKid(P.target, d.token); }
      catch (err) { if (err.code === 'AUTH') throw err; if (window.SoundKit) SoundKit.play('no'); P.buf = ''; P.err = err.message; render(); }
    });
  },
  back: () => goProfiles(),
  // 🧢 부모 입장: 👨 아빠 / 👩 엄마 고르기 → 비밀번호 (세 앱 같은 창, common/parent-kit.js). 부품이 없으면 예전 비밀번호 화면
  parentGo: () => {
    if (window.ParentKit) return ParentKit.login({ api, onEnter: r => run(async () => { await enterParentMode(r.token); }) });
    STATE.view = 'ppw'; STATE.lockErr = ''; render();
  },
  parentEnter: el => run(async () => {
    const pw = el.querySelector('input').value; if (!pw) { STATE.lockErr = '비밀번호를 넣어 주세요.'; render(); return; }
    try { const d = await api('enterParent', { parentPassword: pw }); await enterParentMode(d.token); }
    catch (err) { if (err.code === 'AUTH') throw err; STATE.lockErr = err.message; render(); }
  }),
  lock: () => {
    // 처음 화면으로 + 프로필 목록 새로 받기 (방금 정한 숫자·다른 앱에서 바꾼 것 반영)
    const go = () => { goProfiles(); api('profiles').then(d => { DATA.profiles = d.profiles || DATA.profiles; if (STATE.view === 'profiles') render(); }).catch(() => { /* 인터넷 끊김: 있던 목록 그대로 */ }); loadHomeCards(); };
    if (STATE.ses && STATE.ses.log.length && STATE.ses.phase === 'quiz') { finishSes(false).then(go); return; } go(); },
  resend: () => run(async () => { await flushPending(); render(); }),
  // 👤 공용 프로필 (profile-kit.js): 부모는 전체 편집, 아이는 이모지만 — 챙김이·논술홈런과 같은 창
  profileEdit: async (el, ds) => {
    if (!window.ProfileKit) return toast('프로필 창을 불러오지 못했어요. 새로고침해 주세요');
    document.body.classList.add('busy'); await ProfileKit.load(); document.body.classList.remove('busy'); // 부모 입장권으로 실명까지 받아 옴
    ProfileKit.open({ pid: ds.id, onSaved: pr => afterProfile(`👤 ${pr.nickname} 프로필을 저장했어요 (세 앱 같이)`) });
  },
  myEmoji: () => { if (!window.ProfileKit) return; ProfileKit.openEmoji({ pid: DATA.me.id, current: DATA.me.emoji, onSaved: e => afterProfile(`${e} 이모지를 바꿨어요`) }); },
  // v1.6 🔑 비밀번호 바꾸기 (common/parent-kit.js 창 · 논술홈런과 같은 서버 기능. 서버는 그대로)
  pwChange: () => {
    if (!window.ParentKit || !ParentKit.changePassword) return toast('비밀번호 창을 불러오지 못했어요. 새로고침해 주세요');
    ParentKit.changePassword({ api,
      onParentChanged: m => toast(m ? `🔑 ${m.name} 비밀번호를 바꿨어요. 다음부터 새 비밀번호로 들어와요` : '🔑 부모 비밀번호를 바꿨어요'),
      onFamilyChanged: () => { safeDel(CONFIG.TOKEN_KEY); fastClear(); STATE.familyToken = ''; STATE.roleToken = ''; STATE.role = ''; showLock('🔑 앱 여는 비밀번호를 바꿨어요. 모든 기기에서 새 비밀번호로 들어와 주세요'); },
      onError: err => handleError(err) });
  },
  'kit-guide': () => window.FamilyKit ? FamilyKit.guide(STATE.role === 'parent' ? parentGuide() : kidGuide()) : toast('가이드를 불러오지 못했어요'),
  'kit-clock': () => window.FamilyKit ? FamilyKit.clock() : toast('시계를 불러오지 못했어요'),
  'kit-timer': () => window.FamilyKit ? FamilyKit.timer({ labels: ['영단어', '공부', '독서'] }) : toast('초시계를 불러오지 못했어요'),
  stars: () => { STATE.stars = true; render(); },
  starsClose: () => { STATE.stars = false; render(); },
  tab: (el, ds) => { if (STATE.ses) return; STATE.tab = ds.t; STATE.add = ds.t === 'add' ? newAdd('', false) : null; render(); window.scrollTo(0, 0); if (ds.t === 'store') openStore(DATA.me.id, false);},
  // 🔄 환전소
  exStep: (el, ds) => { const X = DATA.exchange; STATE.exUnits = Math.max(1, Math.min(X.maxUnits, (STATE.exUnits || 1) + Number(ds.d))); const y = window.scrollY; render(); window.scrollTo(0, y); },
  exGo: el => {
    const X = DATA.exchange, n = Math.min(STATE.exUnits || 1, X.maxUnits);
    if (el.dataset.armed !== '1') { el.dataset.armed = '1'; el.textContent = `🪙${n * X.unit} → ⭐${n * X.stars} 정말?`; setTimeout(() => { if (el.isConnected) { el.dataset.armed = ''; el.textContent = '바꾸기'; } }, 3000); return; }
    run(async () => {
      const r = await api('eExchange', { units: n });
      DATA.coins.balance = r.balance; DATA.me.stars = r.myStars; DATA.exchange = r.exchange; STATE.exUnits = 1; saveKidCache();
      const y = window.scrollY; render(); window.scrollTo(0, y); if (window.SoundKit) SoundKit.play('badge'); toast(`🔄 🪙${r.coins} → ⭐${r.stars} 바꿨어요! 🛒 상점에서 써요`);
    });
  },
  // 🛒 공용 상점 팝업 (세 앱 같은 창 common/shop-kit.js): 다른 앱으로 넘어가지 않음
  shopOpen: () => {
    if (!window.ShopKit) return toast('상점을 불러오지 못했어요. 새로고침해 주세요');
    const isP = STATE.role === 'parent';
    ShopKit.open({ api, role: isP ? 'parent' : 'child',
      onChange: stars => { if (!isP && DATA.me) { DATA.me.stars = stars; saveKidCache(); } },
      onClose: () => { if (isP) loadShopPending(); else render(); } });   // 닫으면 위 ⭐ 숫자·승인 대기 수 다시 그림
  },
  say: (el, ds) => say(ds.w, ds.v),
  sayQ: () => say(STATE.ses.qs[STATE.ses.qi].w.word),
  sayEx: () => { const w = STATE.ses.cards[STATE.ses.ci]; say(String(w.ex).replace(/[^A-Za-z ,.?!']/g, ' ').replace(/\s+/g, ' ').trim()); },
  start: (el, ds) => startSes(ds.k),
  quit: () => { const s = STATE.ses; if (s.phase === 'quiz' && s.log.length) finishSes(false); else { STATE.ses = null; render(); } },
  flip: () => { const s = STATE.ses; s.flip = !s.flip; if (s.flip) say(s.cards[s.ci].word); render(); },
  prevCard: () => { const s = STATE.ses; s.ci--; s.flip = false; render(); },
  nextCard: () => { const s = STATE.ses; if (s.ci + 1 < s.cards.length) { s.ci++; s.flip = false; } else s.phase = 'quiz'; render(); },
  pick: (el, ds) => { const q = STATE.ses.qs[STATE.ses.qi], i = +ds.i; answer(q.opts[i].id === q.w.id ? 'right' : 'wrong', { pick: i }); },
  spellGo: () => { const s = STATE.ses, v = document.getElementById('spellIn').value; if (!v.trim()) return toast('영어로 써 주세요');
    const ok = norm(v) === norm(s.qs[s.qi].w.word); answer(ok ? (s.hints ? 'hint' : 'right') : 'wrong', { given: v }); },
  hint: () => { const s = STATE.ses, cost = DATA.rule.hintCost[s.hints + 1] || 0;
    if (cost > coinBal()) return toast(`코인이 모자라요 (🪙${cost} 필요). 「모름」을 눌러도 괜찮아요`);
    s.spentLocal += cost; s.hints++; const v = (document.getElementById('spellIn') || {}).value || ''; render(); const inp = document.getElementById('spellIn'); if (inp) inp.value = v; },
  unknown: () => answer('unknown', { given: '' }),
  pass: () => { if (passLeft() <= 0) return toast('오늘 패스를 다 썼어요'); answer('pass', { given: '' }); },
  nextQ: () => { const s = STATE.ses; if (s.qi + 1 < s.qs.length) { s.qi++; s.ans = null; s.hints = 0; render(); window.scrollTo(0, 0); } else finishSes(true); },
  retest: () => { const s = STATE.ses; const miss = s.log.filter(x => x.result === 'wrong' || x.result === 'unknown').map(x => x.wordId); startSes('test', [...new Set(miss)], s.round + 1); },
  sesEnd: () => { STATE.ses = null; STATE.tab = 'home'; render(); window.scrollTo(0, 0); },
  // ✏️ 쓰기
  write: (el, ds) => openPad(ds.id),
  padClose: () => { STATE.pad = null; render(); },
  padClear: (el, ds) => { const cv = app.querySelector(`canvas[data-line="${ds.i}"]`); if (cv && cv._clear) cv._clear(); },
  padNext: () => { STATE.pad.step = 'check'; STATE.pad.err = ''; render(); },
  padBack: () => { const P = STATE.pad; P.step = 'lines'; P.inked = P.inked.map(() => false); render(); },
  padCheck: () => {
    const P = STATE.pad, v = document.getElementById('padIn').value;
    if (!v.trim()) return toast('영어로 쳐 주세요');
    if (norm(v) !== norm(P.w.word)) { if (window.SoundKit) SoundKit.play('no'); P.err = '조금 달라요. 다시 보고 써 볼까요?'; render(); return; }
    // v1.7 기기 먼저: 바로 도장 쾅! 하고 닫기 → 서버(코인 계산)는 뒤에서
    const wid = P.w.id, body = { wordId: wid, lines: P.inked.length, typed: v }, pid = DATA.me.id, tok = STATE.roleToken; if (tok) ENG_TOK[pid] = tok;
    const w = DATA.words.find(x => x.id === wid); if (w) w.writeNeeded = false;
    STATE.pad = null; render(); if (window.SoundKit) SoundKit.play('stamp');   // v1.6 쓰기 완료: 도장 쾅!
    toast('✏️ 완료!');
    engQ(async () => {
      try {
        const r = await api('eWriteDone', body, tok);
        if (isMe(pid)) { applyWrite(r, wid); saveKidCache(); if (!STATE.pad) render(); }
        if (r.coin) toast(`✏️ 쓰기 코인 🪙+${r.coin}`);
      } catch (err) {
        if (err && (err.offline || err.code === 'AUTH')) { pendAdd({ pid, action: 'eWriteDone', payload: body }); if (err.code === 'AUTH') delete ENG_TOK[pid]; }
        else { const x = DATA.words.find(y => y.id === wid); if (x && isMe(pid)) { x.writeNeeded = true; if (!STATE.pad) render(); } toast(err && err.message ? err.message : String(err)); }
      }
    });
  },
  // 단어 넣기
  method: (el, ds) => { STATE.add.method = ds.m; if (ds.m === 'manual' && !STATE.add.rows.length) STATE.add.rows = [{ word: '', meaning: '' }]; render(); },
  parse: () => { const A = STATE.add, rows = parseLines(A.paste); if (!rows.length) return toast('붙여 넣은 글이 없어요'); A.rows = A.rows.concat(rows); A.paste = ''; render(); if (rows.some(r => r.unclear)) toast('뜻을 못 찾은 줄은 노란색으로 표시했어요'); },
  // 📥 단어 양식 내려받기 (엑셀·구글 시트·Numbers에서 열림. 한글 안 깨지게 BOM 붙임)
  tplDown: () => {
    const csv = '\uFEFF영어,뜻\nancient,고대의\nborrow,빌리다\ngather,모으다\n';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = '영단어_양식.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('양식을 받았어요. A열 영어, B열 뜻으로 채워서 CSV로 저장해 올려요');
  },
  addRow: () => { STATE.add.rows.push({ word: '', meaning: '' }); render(); },
  delRow: (el, ds) => { STATE.add.rows.splice(+ds.i, 1); render(); },
  addKid: (el, ds) => { const keep = STATE.add.rows; STATE.add = newAdd(ds.id, true); STATE.add.rows = keep; render(); },
  saveDeck: () => saveDeck(),
  review: (el, ds) => { const k = DATA.kids.find(x => x.id === ds.kid), d = k.decks.find(x => x.id === ds.id);
    STATE.add = { kid: k.id, mode: 'review', deckId: d.id, title: d.title, method: 'manual', paste: '', rows: k.pendingWords.filter(w => w.deckId === d.id).map(w => ({ word: w.word, meaning: w.meaning })) };
    STATE.tab = 'p-review'; render(); },
  delDeck: () => run(async () => { await api('eDeleteDeck', { deckId: STATE.add.deckId }); STATE.add = null; await bootParent(); STATE.tab = 'p-home'; render(); toast('단어장을 지웠어요'); }),
  // 부모
  ptab: (el, ds) => { STATE.tab = ds.t; STATE.oral = null; STATE.add = ds.t === 'p-add' ? newAdd(DATA.kids[0] && DATA.kids[0].id, true) : null; render(); window.scrollTo(0, 0);
    if (ds.t === 'p-store') openStore((STATE.store && STATE.store.kid) || (DATA.kids[0] && DATA.kids[0].id), true); },
  // 📚 단어 창고
  storeKid: (el, ds) => openStore(ds.id, true),
  storeLv: (el, ds) => loadStoreLevel(+ds.lv),
  storeTopic: (el, ds) => { STATE.store.topic = ds.t; render(); },
  storePick: (el, ds) => { const S = STATE.store, i = S.sel.indexOf(ds.id);
    if (i > -1) S.sel.splice(i, 1); else if (S.sel.length >= S.max) return toast(`한 번에 ${S.max}개까지 고를 수 있어요`); else S.sel.push(ds.id);
    const y = window.scrollY; render(); window.scrollTo(0, y); },
  storeRn: (el, ds) => { const n = +ds.n; if ([5, 10, 20, 30].indexOf(n) < 0) return; STATE.store.rn = n; safeSet('eng_store_rn', String(n)); render(); },
  storeAuto: () => { const S = STATE.store; const pool = shuffle(S.words.filter(w => !w.have && S.sel.indexOf(w.id) < 0 && (!S.topic || w.topic === S.topic)));
    const want = S.rn || 10, room = Math.min(want, S.max - S.sel.length); if (!pool.length) return toast('고를 새 단어가 없어요'); if (room <= 0) return toast(`이미 ${S.max}개를 골랐어요`);
    const got = pool.slice(0, room); S.sel = S.sel.concat(got.map(w => w.id));
    const y = window.scrollY; render(); window.scrollTo(0, y);
    toast(got.length < want ? `🎲 ${got.length}개를 골랐어요 (${got.length < room ? '남은 새 단어가 ' + got.length + '개뿐' : '한 번에 ' + S.max + '개까지'}). 확인하고 「이 묶음 저금 시작」을 눌러요` : `🎲 ${got.length}개를 골랐어요. 확인하고 「이 묶음 저금 시작」을 눌러요`); },
  fillGo: () => run(async () => {
    const d = await autoFill(DATA, true); DATA = Object.assign({ profiles: DATA.profiles }, d); saveKidCache();
    const p = plan(); if (p.nw.length + p.rv.length) startSes('daily'); else { render(); toast('창고에서 채울 새 단어를 못 찾았어요. 「📚 단어 창고」에서 골라요'); }
  }),
  storeClear: () => { STATE.store.sel = []; render(); },
  storeGo: () => run(async () => {
    const S = STATE.store; if (!S.sel.length) return;
    const r = await api(S.parent ? 'eParentBankStart' : 'eBankStart', S.parent ? { profileId: S.kid, ids: S.sel } : { ids: S.sel });
    S.sel = []; S.words = []; 
    if (S.parent) { await bootParent(); toast(`📚 「${r.title}」 ${r.added}개를 넣었어요${r.merged.length ? ` (이미 있던 ${r.merged.length}개 건너뜀)` : ''}`); await loadStoreLevel(S.level); }
    else { await bootKid(); STATE.tab = 'home'; STATE.store = null; render(); window.scrollTo(0, 0); toast(`📚 새 단어 ${r.added}개를 넣었어요! 「오늘 저금 시작」을 눌러요`); }
  }),
  oralKid: (el, ds) => { const k = DATA.kids.find(x => x.id === ds.id); const decks = k.decks.filter(d => d.status === 'active').sort((a, b) => (a.lesson || a.created) < (b.lesson || b.created) ? 1 : -1);
    const ws = shuffle(k.words.filter(w => decks[0] && w.deckId === decks[0].id)).slice(0, 10); if (!ws.length) return toast('단어가 없어요');
    STATE.oral = { kid: k.id, ws, i: 0, res: [], saved: false }; render(); },
  oralMark: (el, ds) => { const O = STATE.oral; O.res.push(ds.r === '1'); O.i++; render();
    if (O.i >= O.ws.length) run(async () => { await api('eOral', { profileId: O.kid, results: O.ws.map((w, i) => ({ wordId: w.id, ok: O.res[i] })) }); O.saved = true; await bootParent(); render(); }); },
  oralEnd: () => { const O = STATE.oral;
    if (O && O.res.length && O.i < O.ws.length) run(async () => { await api('eOral', { profileId: O.kid, results: O.res.map((ok, i) => ({ wordId: O.ws[i].id, ok })) }); await bootParent(); STATE.oral = null; render(); });
    else { STATE.oral = null; render(); } },
  scoreKid: (el, ds) => { STATE.scoreKid = ds.id; render(); },
  scoreSave: el => { const sc = +el.querySelector('#sScore').value, tt = +el.querySelector('#sTotal').value;
    if (!tt || isNaN(sc) || sc < 0 || sc > tt) return toast('맞은 수와 전체 문제 수를 확인해 주세요');
    run(async () => { await api('eAddTest', { profileId: STATE.scoreKid, deckId: el.querySelector('#sDeck').value, score: sc, total: tt, memo: el.querySelector('#sMemo').value }); await bootParent(); render(); toast('점수를 저장했어요'); }); },
  coinAdj: el => { const amt = Math.round(Number(el.querySelector('[name=amt]').value)); if (!amt) return toast('코인 수를 넣어 주세요 (예: 10 또는 -5)');
    run(async () => { await api('eAdjustCoins', { profileId: el.dataset.kid, amount: amt, memo: el.querySelector('[name=memo]').value }); await bootParent(); render(); toast('코인을 조정했어요'); }); },
};

/** 📚 창고 열기: 레벨 목록 받고, 학년에 맞는 레벨을 먼저 펼침 (아이는 지난번 레벨 기억) */
function openStore(kid, isParent) {
  const prev = STATE.store && STATE.store.kid === kid ? STATE.store : null;
  STATE.store = { kid, parent: isParent, levels: prev ? prev.levels : null, level: 0, topic: '', words: [], sel: [], max: 30, rn: [5, 10, 20, 30].indexOf(+safeGet('eng_store_rn')) > -1 ? +safeGet('eng_store_rn') : 10 };
  render();
  run(async () => {
    const d = await api('eBankList', isParent ? { profileId: kid } : {});
    const S = STATE.store; if (!S || S.kid !== kid) return;
    S.levels = d.levels;
    const k = (isParent ? DATA.kids : [DATA.me]).find(x => x && x.id === kid) || {};
    const guess = engLevelOf(k.grade);   // 학년으로 첫 레벨 추측 (12/28 별정원 공부방과 같은 기준)
    const saved = +safeGet('eng_store_lv_' + kid) || 0;
    await loadStoreLevel(saved || guess, true);
  }, true);
}
async function loadStoreLevel(lv, inner) {
  const S = STATE.store; if (!S) return;
  const L = (S.levels || []).find(x => x.lv === lv); if (L && !L.count) return toast('이 레벨은 아직 준비 중이에요');
  S.level = lv; S.topic = ''; S.words = []; S.sel = []; render();
  const job = async () => { const d = await api('eBankList', S.parent ? { profileId: S.kid, level: lv } : { level: lv }); if (STATE.store !== S || S.level !== lv) return; S.words = d.words || []; safeSet('eng_store_lv_' + S.kid, String(lv)); render(); };
  if (inner) await job(); else await run(job, true);
}

/** ===== EVENTS ===== */
app.addEventListener('click', e => {
  const b = e.target.closest('button[data-a], .flash[data-a]'); if (!b || b.disabled) return;
  if (b.tagName === 'BUTTON' && b.type === 'submit' && b.closest('form[data-a]')) return; // 폼 제출은 submit에서
  e.preventDefault(); const f = ACTIONS[b.dataset.a]; if (f) f(b, b.dataset);
});
app.addEventListener('submit', e => { e.preventDefault(); const f = ACTIONS[e.target.dataset.a]; if (f) f(e.target, e.target.dataset); });
app.addEventListener('keydown', e => { const f = e.target.closest && e.target.closest('.flash[data-a]'); if (f && e.target === f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ACTIONS[f.dataset.a](f, f.dataset); } });
app.addEventListener('input', e => {
  const t = e.target, A = STATE.add; if (!A) return;
  if (t.dataset.f) A.rows[+t.dataset.i][t.dataset.f] = t.value;
  else if (t.id === 'pasteBox') A.paste = t.value;
  else if (t.id === 'addTitle') A.title = t.value;
  else if (t.id === 'addTest') A.testDate = t.value;
});
app.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'addSrc' && STATE.add) STATE.add.source = t.value;
  if (t.id === 'addFile' && t.files && t.files[0] && STATE.add) { const f = t.files[0]; t.value = ''; readUpload(f).catch(() => toast('파일을 읽지 못했어요')); }
  if (t.id === 'addTest' && STATE.add) STATE.add.testDate = t.value;
  if (t.dataset.set) { // 부모 설정: 바꾸면 바로 저장
    const v = t.dataset.set === 'canAdd' ? t.value === 'true' : t.value;
    run(async () => { await api('eSetKid', { profileId: t.dataset.kid, [t.dataset.set]: v }); await bootParent(); render(); toast('저장했어요'); }, true);
  }
});
// 거실 아이패드: 3분 동안 안 누르면 처음 화면 (공부 중·쓰기 중·시계 볼 때는 멈춤)
function resetIdle() {
  clearTimeout(idleTimer);
  if (STATE.view !== 'kid' && STATE.view !== 'parent') return;
  idleTimer = setTimeout(() => {
    if (STATE.ses || STATE.pad || (window.FamilyKit && FamilyKit.isOpen()) || (window.ProfileKit && ProfileKit.isOpen()) || (window.ShopKit && ShopKit.isOpen()) || !!document.querySelector('.ptk-bg')) { resetIdle(); return; }
    goProfiles();
  }, CONFIG.IDLE_MS);
}
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, resetIdle, { passive: true }));
window.addEventListener('online', () => { if (pendingList().length) flushPending().then(() => { if (STATE.role === 'child' && quietHome()) render(); }); });

/** ===== 시작 ===== */
start();
