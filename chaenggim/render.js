/**
 * 챙김이 화면 그리기 — render.js
 * - 이 파일은 "보여 주기"만 한다. 데이터 바꾸기·버튼 동작은 app.js.
 * - 버튼에는 data-act="동작이름" data-id="대상" 을 붙이고, app.js가 한 곳에서 처리한다.
 * - 사용자 입력은 반드시 esc()를 거쳐 넣는다 (XSS 방지).
 */

/** ===== 공통 도우미 ===== */
const $ = id => document.getElementById(id);
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const toMin = hhmm => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };
const fromMin = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function addDays(n) { const d = new Date(); d.setDate(d.getDate() + n); return d; }
function korDate(d) { return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`; }
function dday(dateStr) {
  const a = new Date(ymd(new Date()) + 'T00:00:00'), b = new Date(dateStr + 'T00:00:00');
  const n = Math.round((b - a) / 86400000);
  return n === 0 ? 'D-DAY' : n > 0 ? 'D-' + n : 'D+' + (-n);
}

// 할 일 종류 (색은 index.html의 --c-종류)
const CAT = {
  homework: { label: '숙제', emoji: '📘' }, study: { label: '공부', emoji: '✏️' }, reading: { label: '독서', emoji: '📚' },
  play: { label: '놀이', emoji: '🏸' }, academy: { label: '학원·활동', emoji: '🚪' }, life: { label: '생활', emoji: '🏠' },
};
const STATUS = {
  todo: { label: '할 일', ico: '' }, doing: { label: '하는 중', ico: '⏳' }, review: { label: '확인 대기', ico: '👀' },
  done: { label: '완료', ico: '✓' }, redo: { label: '다시 하기', ico: '↩️' }, snoozed: { label: '15분 미룸', ico: '💤' },
};
// 성장 단계는 이것 하나만 쓴다 (포인트 레벨 Lv.1~30은 2026-12-07 사용자 결정으로 없앰)
const LEVELS = [
  { n: 1, name: '함께 하기', emoji: '🌱', desc: '계획은 내가 짜고 부모님이 승인, 완료도 부모님이 확인해요' },
  { n: 2, name: '조금씩 혼자', emoji: '🌿', desc: '꼭 해야 할 일만 부모님이 확인해요' },
  { n: 3, name: '스스로', emoji: '🌳', desc: '내 계획이 바로 적용되고, 일주일에 한 번 같이 봐요' },
  { n: 4, name: '자기주도 마스터', emoji: '🏆', desc: '알림도 내가 정해요. 중학생 준비 완료!' },
];
// 장소 표시: 돌봄에서 할 일 / 돌봄에서 못 해서 집으로 옮긴 일
const placeChip = x => x.movedFrom === 'care' ? `<span class="chip" style="background:var(--warn-soft);color:var(--warn)">🏫→🏠 돌봄에서 못 함</span>`
  : x.place === 'care' ? `<span class="chip" style="background:#e8f1fb;color:#2f6fb2">🏫 돌봄</span>` : '';
// 학원·활동 출발 카드 (출발 60분 전부터 보임, 15분 전부터 노란색)
function departCard(pid, now, big) {
  const d = nextDeparture(pid, now);
  if (!d || d.left > 60) return '';
  const a = d.academy, soon = d.left <= 15;
  const when = d.left <= 0 ? '지금 출발할 시간!' : `${d.left}분 뒤 ${a.place === 'out' ? '출발' : '시작'}`;
  return `<div class="card p-4" style="${soon ? 'background:var(--sun-soft);border-color:var(--sun)' : ''}">
    <div class="flex items-center justify-between gap-2"><b class="${big ? 'display text-xl' : ''}">🚪 ${esc(a.name)} ${a.place === 'out' ? `${d.time} 출발` : `${a.start} 시작 (집)`}</b><span class="chip" style="background:#fff;color:#7a5600">${when}</span></div>
    <p class="sub text-sm mt-1">🎒 챙길 것: ${a.prep.map(esc).join(', ')}</p>
    ${a.place === 'out' && !big ? `<button class="btn btn-sun w-full mt-3" data-act="depart" data-id="${d.task ? d.task.id : ''}">🚪 출발! (엄마·아빠에게 알려요)</button>` : ''}
  </div>`;
}
const catStyle = c => `--cat:var(--c-${c})`;
/** 👨👩 누가 했는지: 'dad' → '👨 아빠' (예전 공용 비밀번호로 했으면 '부모님') */
function byWho(id) { const x = (DATA.parents || []).find(p => p.id === id); return x ? `${esc(x.emoji)} ${esc(x.name)}` : '부모님'; }
/** 👤 사진이 있으면 동그란 사진, 없으면 이모지 (공용 프로필 profile-kit.js) */
function face(p, size) { return window.ProfileKit ? ProfileKit.avatar(p, size) : esc(p.emoji || '🙂'); }
const catChip = c => `<span class="chip" style="background:color-mix(in srgb,var(--c-${c}) 14%,white);color:var(--c-${c})">${CAT[c].emoji} ${CAT[c].label}</span>`;

/** ===== 1) 잠금 화면 ===== */
function renderLock(msg = '') {
  if (STATE.lockMode === 'setup') { $('lockView').innerHTML = `
  <div class="center-wrap"><div class="card w-full max-w-sm p-7 text-center">
    <div class="text-5xl mb-2">🌱</div><h1 class="display text-3xl">처음이에요!</h1>
    <p class="sub text-sm mt-1 mb-4">비밀번호 두 개를 만들어요 (6자 이상)</p>
    <form data-form="setup" class="flex flex-col gap-3 text-left" novalidate>
      <label class="text-sm font-bold">앱 여는 비밀번호 <span class="sub">(아이들도 아는 현관 비밀번호)</span><input id="pw1" type="password" class="input mt-1" autocomplete="new-password"></label>
      <input id="pw2" type="password" class="input" placeholder="앱 여는 비밀번호 한 번 더" autocomplete="new-password">
      <label class="text-sm font-bold mt-2">부모 비밀번호 <span class="sub">(엄마·아빠만)</span><input id="pp1" type="password" class="input mt-1" autocomplete="new-password"></label>
      <input id="pp2" type="password" class="input" placeholder="부모 비밀번호 한 번 더" autocomplete="new-password">
      <p class="text-sm min-h-[1.25rem]" style="color:var(--warn)" role="alert">${esc(msg)}</p>
      <button class="btn btn-main w-full" type="submit">만들기</button>
    </form></div></div>`; return; }
  $('lockView').innerHTML = `
  <div class="center-wrap">
    <div class="card w-full max-w-sm p-7 text-center">
      <div class="text-5xl mb-2">🌱</div>
      <h1 class="display text-4xl">챙김이</h1>
      <p class="sub text-sm mt-1 mb-5">오늘 할 일을 같이 챙겨 주는 우리집 비서</p>
      <form data-form="lock" class="flex flex-col gap-3" novalidate>
        <input id="familyPw" type="password" class="input" placeholder="앱 여는 비밀번호" autocomplete="current-password">
        <label class="flex items-center gap-2 text-sm min-h-[44px] sub justify-center">
          <input id="rememberMe" type="checkbox" class="w-5 h-5" checked> 이 기기 기억하기
        </label>
        <p class="text-sm min-h-[1.25rem]" style="color:var(--warn)" role="alert">${esc(msg)}</p>
        <button class="btn btn-main w-full" type="submit">열기</button>
      </form>
      <p class="text-xs sub mt-4">논술홈런과 같은 앱 여는 비밀번호예요</p>
    </div>
  </div>`;
}

/** ===== 2) 거실 비서 모드 (아이패드 미니) ===== */
/** 첫 화면 그림: 체크 표시가 하나씩 켜지는 할 일 판 + 자명종 (챙김이 꾸밈) */
function chaenggimArt() {
  return `<svg class="cgart" viewBox="0 0 220 150" role="img" aria-label="할 일을 하나씩 챙기는 체크 판과 시계">
  <rect x="38" y="22" width="112" height="122" rx="16" fill="#2e7d5b"/><rect x="48" y="34" width="92" height="102" rx="10" fill="#fff"/>
  <rect x="76" y="14" width="36" height="16" rx="6" fill="#1f5c42"/>
  ${[0, 1, 2].map(i => `<g class="ck ck${i + 1}"><rect x="58" y="${48 + i * 28}" width="18" height="18" rx="5" fill="#e3f4ea" stroke="#2e7d5b" stroke-width="2"/>
    <path d="M61 ${57 + i * 28} l5 5 l9 -11" fill="none" stroke="#2e7d5b" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></g>
    <rect x="84" y="${53 + i * 28}" width="${46 - i * 8}" height="8" rx="4" fill="#cfe3d7"/>`).join('')}
  <g class="clk"><circle cx="174" cy="96" r="30" fill="#ffcc33"/><circle cx="174" cy="96" r="23" fill="#fff"/>
    <path d="M174 96 V80 M174 96 L186 102" stroke="#1d2a24" stroke-width="4" stroke-linecap="round"/>
    <circle cx="154" cy="70" r="8" fill="#f5a400"/><circle cx="194" cy="70" r="8" fill="#f5a400"/></g></svg>`;
}
/** ===== 2) 거실 첫 화면 (영단어 저금통 첫 화면과 같은 짜임: 그림·이름·아이 카드 세로·부모 버튼) ===== */
function renderKiosk() {
  const now = nowMin();
  const kids = DATA.profiles.filter(p => p.role === 'child');
  const d = new Date();
  $('kioskView').innerHTML = `
  <main class="homeC"><div class="hin">
    <div class="htools"><button class="kit-btn" data-act="kit-clock" aria-label="큰 시계">🕐</button><button class="kit-btn" data-act="open-settings" aria-label="이 기기 설정">⚙️</button></div>
    ${chaenggimArt()}
    <h1 class="htitle display">챙김이</h1>
    <p class="htag"><b class="display hclock">${fromMin(now)}</b> · ${korDate(d)} · 오늘도 하나씩 챙겨 볼까요?</p>
    ${kioskTodayStrip()}
    <div class="hlist">${kids.map(k => kioskKid(k, now)).join('')}</div>
    <button class="hparent" data-act="open-parent">👨‍👩‍👧 부모 모드 (아빠 · 엄마)</button>
    <p class="hfoot">내 카드를 누르고 숫자 4개 · ${DEVICE.role === 'kiosk' ? '3분 동안 안 누르면 여기로 돌아와요 · ' : ''}논술홈런 · 영단어 저금통과 같은 ⭐ 별 지갑</p>
  </div></main>`;
}
function kioskTodayStrip() {
  const first = DATA.profiles.find(p => p.role === 'child' && p.status === 'active');
  const sup = first ? ((bagTask(first.id) || {}).items || []).filter(x => !x.s) : []; // 직접 적은 가방 목록
  const ev = DATA.events.filter(e => e.end >= ymd(new Date())).slice(0, 2);
  return `<div class="hstrip">
    <span class="chip" style="background:var(--sun-soft);color:#7a5600">🎒 내일 가방 ${sup.length ? sup.length + '개' : '아직 안 적음'}</span>
    ${ev.map(e => `<span class="chip" style="background:var(--brand-soft);color:var(--brand)">📅 ${esc(e.title)} ${dday(e.start)}</span>`).join('')}
  </div>`;
}
/** 아이 카드 (한 줄에 1명): 사진·이름·학년·오늘 한 일·연속 + 지금 할 일 한 줄 */
function kioskKid(k, now) {
  if (k.status === 'paused') {
    return `<button class="hcard off" data-act="open-kid" data-id="${k.id}"><span class="hav">${face(k, 60)}</span>
      <span class="hinfo"><span class="display hname">${esc(k.nickname)}</span><span class="hsub">${esc(k.grade || '')} · 곧 시작해요</span></span><span class="hb off">쉬는 중</span></button>`;
  }
  const t = currentTask(k.id, now);
  const tasks = tasksOf(k.id);
  const done = tasks.filter(x => x.status === 'done' || x.status === 'review').length; // 확인 대기도 "한 것"으로 셈
  const late = t && t.status !== 'doing' && toMin(t.start) < now ? now - toMin(t.start) : 0;
  const sub = [k.grade, `오늘 ${done}/${tasks.length}`, DATA.streak[k.id] ? `${DATA.streak[k.id]}일 연속 🔥` : ''].filter(Boolean).join(' · ');
  const badge = !t ? '<span class="hb on">오늘 끝 ✓</span>' : t.status === 'doing' ? '<span class="hb on">하는 중</span>' : late ? `<span class="hb warn">${late}분 지남</span>` : `<span class="hb">${t.start}</span>`;
  return `<button class="hcard${late ? ' late' : ''}" data-act="open-kid" data-id="${k.id}" style="--c:${esc(k.color || '#2e7d5b')}"><span class="hav">${face(k, 60)}</span>
    <span class="hinfo"><span class="display hname">${esc(k.nickname)}</span><span class="hsub">${esc(sub)}</span>
      ${t ? `<span class="hnow">${t.status === 'doing' ? '⏳' : '⏰'} ${CAT[t.category].emoji} ${esc(t.title)}</span>` : '<span class="hnow">🎉 오늘 할 일 끝!</span>'}
      ${kioskDepart(k.id, now)}</span>${badge}</button>`;
}

function kioskDepart(pid, now) {
  const d = nextDeparture(pid, now);
  if (!d || d.left > 120) return '';
  return `<span class="hnow" style="color:${d.left <= 15 ? 'var(--warn)' : '#7a5600'}">🚪 ${d.time} ${esc(d.academy.name)} ${d.academy.place === 'out' ? '출발' : '시작'} · ${d.left <= 0 ? '지금!' : d.left + '분 뒤'}</span>`;
}

/** ===== 3) 위쪽 막대 + 아래 탭 ===== */
function renderTopbar() {
  const p = me();
  const isParent = p.role === 'parent';
  if (isBB(p)) { $('topbar').innerHTML = bbTopbar(p); return; } // 🏟️ 종목 테마: 전광판
  $('topbar').innerHTML = `
  <div class="flex items-center justify-between h-16 gap-2 sm:gap-3">
    <button class="btn btn-ghost btn-sm whitespace-nowrap shrink-0" data-act="go-home" aria-label="처음 화면으로">${DEVICE.role === 'kiosk' ? '🏠<span class="hidden sm:inline"> 거실</span>' : '↩︎<span class="hidden sm:inline"> 나가기</span>'}</button>
    <div class="flex items-center gap-2 font-extrabold min-w-0 flex-1">
      ${isParent ? `<span class="text-2xl">${p.emoji}</span>` : face(p, 34)}<span class="display text-xl truncate">${esc(p.nickname)}${isParent ? ' 모드' : ''}</span>
      ${isParent ? '' : `<span class="hidden sm:inline-flex"><span class="chip" style="background:var(--brand-soft);color:var(--brand)">${LEVELS[p.autonomyLevel - 1].emoji} ${LEVELS[p.autonomyLevel - 1].name}</span></span>`}
    </div>
    ${isParent ? `<div class="flex items-center gap-1 shrink-0">${kitIcons(true)}<button class="kit-btn" data-act="shop-kit" aria-label="상점 승인">🛒</button><button class="kit-btn" data-act="open-settings" aria-label="이 기기 설정">⚙️</button></div>`
      : `<div class="flex items-center gap-1 sm:gap-2 shrink-0">${kitIcons(false)}<button class="text-right leading-tight whitespace-nowrap" data-act="shop-kit" aria-label="내 별 · 우리집 상점" style="background:none;border:0;cursor:pointer;padding:0"><div class="display text-lg" style="color:var(--brand)">⭐ ${DATA.points[p.id] || 0} 🛒</div>${pendingPts(p.id) ? `<div class="text-xs font-bold" style="color:var(--review)">+${pendingPts(p.id)} 대기</div>` : ''}</button></div>`}
  </div>`;
}
/** 위쪽 작은 아이콘: ❓/📖 가이드 · 🕐 큰 시계 · ⏱ 초시계 (공용 부품 family-kit.js) */
function kitIcons(isParent, dark) {
  const c = 'kit-btn' + (dark ? ' dark' : '');
  const run = window.FamilyKit && FamilyKit.timerRunning() ? ' running' : '';
  return `<button class="${c}" data-act="kit-guide" aria-label="${isParent ? '부모 가이드' : '사용법'}">${isParent ? '📖' : '❓'}</button>`
    + `<button class="${c}" data-act="kit-clock" aria-label="큰 시계">🕐</button>`
    + (isParent ? '' : `<button class="${c}${run}" data-act="kit-timer" aria-label="초시계">⏱</button>`);
}
function renderTabbar() {
  const p = me();
  const tabs = p.role === 'parent'
    ? [['inbox', '📥', '확인함', inboxCount()], ['kids', '📅', '주간 플래너', 0], ['setup', '🛠️', '설정', 0]]
    : [['today', '☀️', '오늘', 0], ['plan', '🧭', '내일 계획', DATA.planStatus === 'draft' ? 1 : 0], ['week', '📅', '플래너', 0], ['shop', '🛍️', '상점', 0], ['me', '⭐', '내 기록', 0]];
  $('tabbar').innerHTML = `<div class="tabbar-in">${tabs.map(([id, ico, label, n]) => `
    <button class="tab" data-act="tab" data-id="${id}" ${STATE.tab === id ? 'aria-current="page"' : ''}>
      <span class="ico">${ico}</span>${label}${n ? `<span class="dot">${n}</span>` : ''}
    </button>`).join('')}</div>`;
}

/** ===== 4) 아이: 오늘 ===== */
function pageToday() {
  const p = me(), now = nowMin();
  const tasks = tasksOf(p.id);
  const t = currentTask(p.id, now);
  const done = tasks.filter(x => x.status === 'done' || x.status === 'review').length;
  const pct = Math.round(done / tasks.length * 100);
  return `
  <div class="split">
    <div class="sticky-col flex flex-col gap-4">
      ${nowCard(t, now)}
      ${departCard(p.id, now, false)}
      ${careCard(p.id)}
      ${isBB(p) ? bbGameCard(p.id, tasks, t) : `<div class="card p-4">
        <div class="flex justify-between items-baseline"><b>오늘 진행</b><span class="display text-xl" style="color:var(--brand)">${done}/${tasks.length}</span></div>
        <div class="progress mt-2"><i style="width:${pct}%"></i></div>
        <p class="sub text-sm mt-2">${pct === 100 ? '🎉 오늘 할 일을 모두 끝냈어요! +10점 보너스' : `다 하면 보너스 +10점 · 🔥 지금 ${DATA.streak[p.id]}일 연속`}</p>
      </div>`}
      ${tomorrowMini(p.id)}
    </div>
    <div>
      <h2 class="display text-2xl mb-3 bb-on-grass">${isBB(p) ? SP(p).w.lineup : '오늘 타임라인'} <span class="sub text-base">${korDate(new Date())}</span></h2>
      <div class="tl">${tasks.map(x => tlItem(x, t)).join('')}</div>
      <button class="btn btn-ghost w-full mt-4" data-act="open-reflect">🌙 하루 마무리 1분</button>
    </div>
  </div>`;
}
// 오늘 돌봄에서 한 일 요약 (돌봄에선 챙김이를 못 쓰니, 집에 와서 확인)
function careCard(pid) {
  const care = tasksOf(pid).filter(x => x.place === 'care' || x.movedFrom === 'care');
  if (!care.length) return '';
  const ok = care.filter(x => x.place === 'care' && (x.status === 'done' || x.status === 'review')).length;
  const left = care.filter(x => x.movedFrom === 'care' && x.status !== 'done' && x.status !== 'review');
  return `<div class="card p-4" style="${left.length ? 'border-color:var(--warn)' : ''}">
    <div class="flex justify-between items-baseline"><b>🏫 오늘 돌봄</b><span class="display text-xl" style="color:${left.length ? 'var(--warn)' : 'var(--brand)'}">${ok}/${care.length}</span></div>
    <p class="sub text-sm mt-1">${left.length ? `못 한 일 ${left.length}개는 집에서 <b>먼저</b> 해요. 끝내면 자유시간이 열려요.` : '돌봄에서 할 일을 다 했어요! 👏'}</p>
  </div>`;
}
function nowCard(t, now) {
  const bb = isBB();
  if (!t) return `<div class="now" style="background:var(--brand-soft);border-color:var(--brand)"><div class="display now-title">${bb ? SP().w.endAll : '🎉 오늘 할 일을 다 했어요!'}</div><p class="mt-2">내일 계획을 짜 볼까요?</p></div>`;
  const late = t.status !== 'doing' && toMin(t.start) < now ? now - toMin(t.start) : 0;
  const doing = t.status === 'doing';
  // 종목 테마 말 바꾸기 (규칙은 같고 말·모양만 다름) — theme.js SPORTS
  const N = bb ? SP().w.now : null;
  const W = bb ? { label: doing ? N.doing : N.ready, start: N.start, snooze: N.snooze, done: N.done, at: N.at }
               : { label: doing ? '⏳ 지금 하는 중' : '지금 할 일', start: '▶ 시작하기', snooze: '💤 15분만', done: '✅ 다 했어요', at: '시작' };
  return `<div class="now${bb ? ' bb-bat' : ''}">${bb ? `<span class="bb-order">${bbOrder(tasksOf(t.profileId), t) ? SP().w.order(bbOrder(tasksOf(t.profileId), t)) : SP().w.breakT}</span>` : ''}
    ${late >= 10 ? `<div class="alert-bar mb-3">⏰ 시작 시간이 ${late}분 지났어요 · 알림 ${t.remindCount || 1}/6번째</div>` : ''}
    <div class="flex items-center gap-2 flex-wrap">${catChip(t.category)}${placeChip(t)}${t.required ? '<span class="chip" style="background:#fff;color:var(--sub)">🔒 꼭 하기</span>' : ''}${t.points ? `<span class="chip" style="background:#fff;color:#7a5600">+${t.points}점</span>` : ''}</div>
    <div class="sub text-sm font-bold mt-3">${W.label}</div>
    <div class="display now-title mt-1">${esc(t.title)}</div>
    <div class="sub mt-1">${t.start} ${W.at} · 예상 ${t.estimate}분${doing ? ` · ${Math.max(1, now - toMin(t.startedAt || t.start))}분째` : ''}</div>
    <div class="grid gap-2 mt-4" style="grid-template-columns:${doing ? '1fr' : t.noneOk ? '1fr 1fr' : '2fr 1fr'}">
      ${doing ? `<button class="btn btn-main" style="min-height:56px;font-size:18px" data-act="task-done" data-id="${t.id}">${W.done}</button>
           ${t.noneOk ? `<button class="btn btn-ghost" style="min-height:44px" data-act="task-none" data-id="${t.id}">🙅 알림장을 보니 오늘은 없어요</button>` : ''}`
        : `<button class="btn btn-sun" style="min-height:56px;font-size:18px;${t.noneOk ? 'grid-column:1/-1' : ''}" data-act="task-start" data-id="${t.id}">${W.start}</button>
           <button class="btn btn-ghost" style="min-height:56px" data-act="task-snooze" data-id="${t.id}">${W.snooze}</button>
           ${t.noneOk ? `<button class="btn btn-ghost" style="min-height:56px" data-act="task-none" data-id="${t.id}">🙅 오늘은 없어요</button>` : ''}`}
    </div>
    ${doing ? '' : `<p class="sub text-xs mt-2">${bb ? '타임은' : '미루기는'} 하루 2번까지 쓸 수 있어요 (남은 ${2 - (STATE.snoozeUsed || 0)}번)</p>`}
  </div>`;
}
function tlItem(x, cur) {
  const st = STATUS[x.status];
  const isNow = cur && cur.id === x.id;
  const cls = x.status === 'done' ? 'is-done' : isNow ? 'is-now' : '';
  if (isBB()) return bbTlItem(x, isNow, cls);
  const ico = x.status === 'done' ? `<div class="status-ico" style="background:var(--brand);border-color:var(--brand);color:#fff">✓</div>`
    : x.status === 'review' ? `<div class="status-ico" style="background:var(--review-soft);border-color:var(--review)">👀</div>`
    : `<div class="status-ico">${st.ico || CAT[x.category].emoji}</div>`;
  const tail = x.status === 'review' && x.none ? `<span class="chip" style="background:var(--review-soft);color:var(--review)">🙅 오늘은 없음 · 확인 대기</span>`
    : x.status === 'review' ? `<span class="chip" style="background:var(--review-soft);color:var(--review)">부모님 확인 대기</span>`
    : x.status === 'redo' ? `<span class="chip" style="background:var(--warn-soft);color:var(--warn)">다시 하기</span>`
    : x.status === 'doing' ? `<span class="chip" style="background:var(--sun-soft);color:#7a5600">하는 중</span>`
    : x.status === 'snoozed' ? `<span class="chip" style="background:#eef2f7;color:var(--sub)">💤 미룸</span>`
    : x.status === 'done' && x.checkedBy ? `<span class="chip" style="background:var(--brand-soft);color:var(--brand)">✅ ${byWho(x.checkedBy)} 확인</span>` : '';
  return `<div class="tl-item"><div class="tl-time">${x.start}</div>
    <div class="tl-card ${cls}" style="${catStyle(x.category)}${canOpen(x) ? ';cursor:pointer' : ''}" ${canOpen(x) ? `data-act="task-open" data-id="${x.id}" role="button" tabindex="0"` : ''}>${ico}
      <div class="flex-1"><div class="tl-title font-extrabold">${x.required ? '🔒 ' : ''}${esc(x.title)}</div>
      <div class="sub text-xs mt-0.5">${x.category === 'academy' ? academyLine(x) : `${CAT[x.category].label} · 예상 ${x.estimate}분${x.actual ? ` · 실제 ${x.actual}분` : ''}${x.doneAt ? ` · ${x.doneAt} 끝` : ''}${x.points ? ` · +${x.points}점` : ''}`}</div>
      ${tail || placeChip(x) ? `<div class="mt-1 flex flex-wrap gap-1">${placeChip(x)}${tail}</div>` : ''}${x.status === 'redo' && x.redoReason ? `<div class="text-xs mt-1" style="color:var(--warn)">💬 ${x.checkedBy ? byWho(x.checkedBy) + ': ' : ''}${esc(x.redoReason)}</div>` : ''}</div>
    </div></div>`;
}
function academyLine(x) {
  const a = DATA.academies.find(v => v.id === x.academyId);
  if (!a) return '학원·활동';
  return `${a.place === 'out' ? `${a.leaveAt} 출발 · ` : '집으로 와요 · '}${a.start}~${a.end} · 챙길 것 ${a.prep.map(esc).join(', ')}`;
}
function tomorrowMini(pid) {
  const tmr = addDays(1);
  const ev = DATA.events.filter(e => e.start <= ymd(tmr) && e.end >= ymd(tmr));
  const bag = ((bagTask(pid) || {}).items || []).filter(x => !x.s);
  return `<div class="card p-4">
    <div class="flex justify-between items-center"><b>내일 ${korDate(tmr)}</b><button class="btn btn-soft btn-sm" data-act="tab" data-id="week">주간 플래너</button></div>
    <p class="mt-2 text-sm">🕒 ${esc(DATA.dayInfo.tomorrow)}</p>
    ${ev.map(e => `<p class="mt-1 text-sm font-bold" style="color:var(--review)">📅 ${esc(e.title)}</p>`).join('')}
    <p class="mt-1 text-sm">🎒 ${bag.length ? bag.map(x => (x.ok ? '✅' : '') + esc(x.t)).join(', ') : '가방 목록은 아직 안 적었어요'}</p>
  </div>`;
}

/** ===== 5) 아이: 내일 계획 짜기 ===== */
function pagePlan() {
  const tmr = DATA.planDate ? new Date(DATA.planDate + 'T00:00:00') : addDays(1); // 다음 등교일 (금요일엔 월요일)
  const items = DATA.planDraft.slice().sort((a, b) => toMin(a.start) - toMin(b.start));
  const total = items.reduce((s, x) => s + Number(x.estimate || 0), 0);
  const st = DATA.planStatus;
  const banner = DATA.planReturned && st === 'draft' ? `<div class="card p-4" style="background:var(--warn-soft);border-color:transparent"><b style="color:var(--warn)">↩️ ${DATA.planBy ? byWho(DATA.planBy) + '가' : '부모님이'} 다시 짜 달래요</b>${DATA.planNote ? `<p class="text-sm mt-1">💬 ${esc(DATA.planNote)}</p>` : ''}</div>`
    : st === 'pending' ? `<div class="card p-4" style="background:var(--review-soft);border-color:transparent"><b style="color:var(--review)">👀 부모님 승인 기다리는 중</b><p class="sub text-sm mt-1">승인이 안 나도 하교 시간이 되면 기본 일과대로 알려 줄게요.</p></div>`
    : st === 'approved' ? `<div class="card p-4" style="background:var(--brand-soft);border-color:transparent"><b style="color:var(--brand)">✅ ${DATA.planBy ? byWho(DATA.planBy) + '가 ' : ''}승인 완료! +5점</b><p class="sub text-sm mt-1">내일은 이 계획대로 챙겨 줄게요.</p></div>` : '';
  return `
  <div class="split">
    <div class="flex flex-col gap-4">
      <div><h2 class="display text-2xl">내일 계획 짜기</h2><p class="sub">${korDate(tmr)} · ${esc(DATA.dayInfo.tomorrow)}</p></div>
      ${banner}
      <div class="flex flex-col gap-2">${items.map(planRow).join('')}</div>
      ${st === 'draft' ? `<button class="btn btn-ghost w-full" data-act="plan-add">＋ 할 일 고르기 (메뉴)</button>` : ''}
    </div>
    <div class="sticky-col flex flex-col gap-4">
      <div class="card p-4">
        <b>한눈에 보기</b>
        ${planBars(items)}
        <p class="sub text-sm mt-3">예상 시간 합계 <b class="text-[var(--ink)]">${Math.floor(total / 60)}시간 ${total % 60}분</b></p>
        ${planTip()}
      </div>
      ${st === 'draft' ? `<button class="btn btn-main w-full" style="min-height:56px;font-size:17px" data-act="plan-submit">📨 부모님께 보내기 (+5점)</button>
        <button class="btn btn-ghost w-full" data-act="plan-load">📋 기본 계획으로 되돌리기</button>` : ''}
      <p class="sub text-xs">🔒 표시는 부모님이 정한 꼭 해야 할 일이에요. 지울 수는 없지만 시간은 바꿀 수 있어요.</p>
    </div>
  </div>`;
}
function planRow(x) {
  // 아이용: 시각 입력칸 대신 [−][+] 버튼 (시작 15분 단위, 예상 5분 단위)
  const ed = DATA.planStatus === 'draft';
  const step = (act, label, val, unit) => `<div class="flex items-center gap-1">
    <span class="sub text-xs" style="width:30px">${label}</span>
    <button class="btn btn-ghost btn-sm" style="min-width:40px;padding:0" data-act="${act}" data-id="${x.id}" data-d="-1" ${ed ? '' : 'disabled'} aria-label="${label} 줄이기">−</button>
    <span class="display text-lg text-center" style="min-width:62px">${val}${unit}</span>
    <button class="btn btn-ghost btn-sm" style="min-width:40px;padding:0" data-act="${act}" data-id="${x.id}" data-d="1" ${ed ? '' : 'disabled'} aria-label="${label} 늘리기">+</button></div>`;
  return `<div class="tl-card" style="${catStyle(x.category)};flex-direction:column;align-items:stretch;gap:8px">
    <div class="flex items-start gap-2"><div class="flex-1"><div class="font-extrabold">${x.locked ? '🔒 ' : ''}${esc(x.title)}</div><div class="mt-1 flex flex-wrap gap-1">${catChip(x.category)}${placeChip(x)}</div></div>
    ${ed && !x.locked ? `<button class="btn btn-ghost btn-sm" data-act="plan-del" data-id="${x.id}" aria-label="지우기">🗑️</button>` : ''}</div>
    <div class="flex flex-wrap gap-x-4 gap-y-2">${step('plan-time', '시작', x.start, '')}${step('plan-est', '걸림', x.estimate, '분')}</div>
  </div>`;
}
function planBars(items) {
  // 15:00~22:00을 막대 하나로 보여 주기
  const s = 15 * 60, e = 22 * 60;
  return `<div class="relative mt-3" style="height:34px;background:var(--bg);border-radius:10px;overflow:hidden">
    ${items.map(x => { const a = Math.max(0, toMin(x.start) - s), w = Number(x.estimate || 0);
      return `<i title="${esc(x.title)}" style="position:absolute;top:4px;bottom:4px;left:${a / (e - s) * 100}%;width:${w / (e - s) * 100}%;background:var(--c-${x.category});border-radius:6px"></i>`; }).join('')}
  </div><div class="flex justify-between text-xs sub mt-1"><span>15시</span><span>18시</span><span>22시</span></div>`;
}

/** ===== 6) 주간 플래너 (아이·부모 같이 씀) ===== */
const PSTAT = {
  ok: { ico: '✅', bg: 'var(--brand-soft)', fg: 'var(--brand)' },
  late: { ico: '🟠', bg: 'var(--sun-soft)', fg: '#7a5600' },
  miss: { ico: '✖', bg: 'var(--warn-soft)', fg: 'var(--warn)' },
  none: { ico: '🙅', bg: '#eef2f7', fg: 'var(--sub)' },
  review: { ico: '👀', bg: 'var(--review-soft)', fg: 'var(--review)' },
  now: { ico: '⏰', bg: 'var(--sun-soft)', fg: 'var(--warn)' },
  plan: { ico: '', bg: 'transparent', fg: 'var(--sub)' },
  practice: { ico: '🌱', bg: '#eef7f0', fg: '#4f7a5f' }, // 🧪 베타 기간에 못 한 일 (벌점·연속 끊김 없음)
};
function pageWeek() {
  const p = me();
  return `
  <div class="flex flex-col gap-4">
    ${plannerCard(p.id)}
    <div class="split" style="gap:16px">
      <div class="flex flex-col gap-4">${weekReport(p.id, false)}</div>
      <div class="flex flex-col gap-4">${supplyCheckCard(p.id)}${noticeCard(p.id, false)}</div>
    </div>
  </div>`;
}
function plannerCard(pid) {
  const v = STATE.weekView;
  const cells = plannerCells(pid, v);
  const rows = DATA.plannerRows[pid] || [];
  const days = weekDays(v);
  const today = ymd(new Date());
  const menu = k => DATA.taskMenu.find(m => m.key === k) || { title: k, category: 'study' };
  const bb = isBB();
  const cell = c => {
    if (!c) return '<td class="pl-empty"></td>';
    const st = PSTAT[c.status];
    if (bb && c.status !== 'plan') { const l2 = c.status === 'late' ? `${toMin(c.start) - toMin(c.plan)}분 늦게` : c.done ? c.done : `계획 ${c.plan}`;
      const okc = c.status === 'ok' ? 'background:#e3f1e9;color:#1f6b45' : `background:${st.bg};color:${st.fg}`;
      return `<td style="${okc}"><div class="font-extrabold">${bbPstat(c.status)}</div><div class="pl-sub">${l2}</div></td>`; }
    const line1 = c.status === 'plan' ? `<span class="sub">${c.plan}</span>`
      : c.status === 'miss' ? `${st.ico} 못 함` : c.status === 'practice' ? `${st.ico} 연습` : c.status === 'none' ? `${st.ico} 없음`
      : c.status === 'now' ? `${st.ico} 지금` : `${st.ico} ${c.done || ''}`;
    const line2 = c.status === 'plan' ? (c.place === 'care' ? '🏫 돌봄' : '🏠 집')
      : c.status === 'late' ? `계획 ${c.plan} · ${toMin(c.start) - toMin(c.plan)}분 늦음` : `계획 ${c.plan}`;
    return `<td style="background:${st.bg};color:${st.fg}"><div class="font-extrabold">${line1}</div><div class="pl-sub">${line2}</div></td>`;
  };
  return `<div class="card p-4">
    <div class="flex justify-between items-center flex-wrap gap-2">
      <h2 class="display text-2xl">${bb ? `${SP().w.record} <span class="sub text-base">${SP().w.avg} ${bbStats(pid).avg}</span>` : '📅 주간 플래너'}</h2>
      <div class="seg" role="group" aria-label="주">${[['this', '이번 주'], ['last', '지난주']].map(([id, l]) => `<button class="seg-btn" data-act="week-view" data-id="${id}" aria-pressed="${v === id}">${l}</button>`).join('')}</div>
    </div>
    <div class="overflow-x-auto mt-3"><table class="planner">
      <thead><tr><th class="pl-head">할 일</th>${days.map(d => `<th class="${ymd(d) === today ? 'pl-today' : ''}">${WEEK[d.getDay()]}<span class="pl-date">${d.getMonth() + 1}/${d.getDate()}</span></th>`).join('')}</tr></thead>
      <tbody>
        ${rows.map(k => `<tr><th class="pl-head">${CAT[menu(k).category].emoji} ${esc(menu(k).title)}</th>${days.map(d => cell(cells[k] && cells[k][d.getDay()])).join('')}</tr>`).join('')}
        <tr><th class="pl-head">🚪 학원·활동</th>${days.map(d => { const ac = DATA.academies.filter(a => a.profileId === pid && a.weekdays.includes(d.getDay()));
          return `<td>${ac.map(a => `<div class="font-bold">${esc(a.name)}</div><div class="pl-sub">${a.leaveAt ? a.leaveAt + ' 출발' : a.start + ' 집'}</div>`).join('') || ''}</td>`; }).join('')}</tr>
      </tbody></table></div>
    <p class="sub text-xs mt-2">${bb ? '⚾ 안타 = 제시간에 시작해서 끝냄 · 내야안타 = 10분 넘게 늦었지만 끝냄 · K 삼진 = 못 함 · 휴식 = 숙제 없는 날 · 판독 중 = 부모님 확인 대기 · 회색 = 계획' : `✅ 제시간 · 🟠 10분 넘게 늦게 시작 · ✖ 못 함 · 🙅 숙제 없음 · 👀 확인 대기 · 회색 = 계획`}</p>
  </div>`;
}
// 주간 리포트: 제시간 시작률, 못 한 일, 예상 vs 실제
function weekReport(pid, parent) {
  const cells = plannerCells(pid, STATE.weekView);
  const all = Object.values(cells).flatMap(o => Object.values(o)).filter(c => ['ok', 'late', 'miss', 'none', 'review'].includes(c.status));
  const ok = all.filter(c => c.status === 'ok').length, late = all.filter(c => c.status === 'late').length;
  const miss = all.filter(c => c.status === 'miss').length, none = all.filter(c => c.status === 'none').length;
  const done = all.length - miss - none;
  const onTime = ok + late + miss ? Math.round(ok / (ok + late + miss) * 100) : 0;
  const byKey = {};
  Object.entries(cells).forEach(([k, o]) => Object.values(o).forEach(c => { if (c.start && c.done) { (byKey[k] = byKey[k] || []).push(toMin(c.done) - toMin(c.start)); } }));
  const worst = Object.entries(cells).map(([k, o]) => [k, Object.values(o).filter(c => c.status === 'late' || c.status === 'miss').length]).sort((a, b) => b[1] - a[1])[0];
  const name = k => (DATA.taskMenu.find(m => m.key === k) || { title: k }).title;
  return `<div class="card p-4"><b>${parent ? '📊 주간 리포트' : '📊 나의 한 주'} <span class="sub text-sm">${STATE.weekView === 'last' ? '지난주' : '이번 주 지금까지'}</span></b>
    <div class="grid grid-cols-3 gap-2 mt-3 text-center">
      <div class="p-2 rounded-xl" style="background:var(--brand-soft)"><div class="display text-2xl" style="color:var(--brand)">${done}/${all.length - none}</div><div class="text-xs sub">해낸 일</div></div>
      <div class="p-2 rounded-xl" style="background:var(--sun-soft)"><div class="display text-2xl" style="color:#7a5600">${onTime}%</div><div class="text-xs sub">제시간 시작</div></div>
      <div class="p-2 rounded-xl" style="background:var(--warn-soft)"><div class="display text-2xl" style="color:var(--warn)">${miss}</div><div class="text-xs sub">못 한 일</div></div>
    </div>
    <div class="flex flex-col gap-2 mt-3">${Object.entries(byKey).map(([k, arr]) => { const avg = Math.round(arr.reduce((a, b) => a + b, 0) / arr.length), est = (DATA.taskMenu.find(m => m.key === k) || {}).est || avg, mx = 70;
      return `<div class="bar-row"><span class="font-bold text-sm">${esc(name(k))}</span><div class="flex flex-col gap-1"><div class="bar" style="width:${Math.min(100, est / mx * 100)}%;background:var(--line)"></div><div class="bar" style="width:${Math.min(100, avg / mx * 100)}%;background:${avg > est * 1.15 ? 'var(--warn)' : 'var(--brand)'}"></div></div></div>`; }).join('')}</div>
    <p class="sub text-xs mt-2">회색=예상 시간, 색=실제 평균 · 빨강은 예상보다 15% 넘게 걸림</p>
    ${worst && worst[1] ? `<p class="text-sm mt-2">💡 <b>${esc(name(worst[0]))}</b>, ${worst[1]}번 늦게 시작하거나 못 했어요. ${parent ? '계획 시각을 같이 다시 정해 보세요.' : '내일은 알림 오면 바로 시작해 볼까?'}</p>` : ''}
  </div>`;
}
function noticeCard(pid, parent) {
  const list = DATA.notices.filter(n => n.profileId === pid);
  return `<div class="card p-4"><div class="flex justify-between items-center"><b>📎 이번 주 학교 안내</b>${parent ? `<button class="btn btn-soft btn-sm" data-act="notice-open" data-id="${pid}">＋ 올리기</button>` : ''}</div>
    ${list.map(n => `<p class="sub text-sm mt-2">${esc(n.week)} · 참고만</p>
      ${n.link ? `<a class="chip mt-2" style="background:var(--bg);border:1px solid var(--line);padding:8px 10px;display:inline-flex" href="${esc(n.link)}" target="_blank" rel="noopener noreferrer">🔗 원본 보기 (밴드·드라이브)</a>` : ''}
      ${n.memo ? `<p class="text-sm mt-2">📝 ${esc(n.memo)}</p>` : ''}`).join('') || '<p class="sub text-sm mt-2">아직 올린 안내가 없어요</p>'}
  </div>`;
}
function supplyCheckCard(pid) { // v1.2.1: 아이가 직접 적은 가방 목록 (추천은 눌러야 들어감)
  const t = bagTask(pid), mine = t ? (t.items || []).filter(x => !x.s) : [];
  const n = mine.filter(x => x.ok).length;
  return `<div class="card p-4">
    <div class="flex justify-between items-baseline"><b>🎒 내일 가방 싸기</b>${mine.length ? `<span class="display text-xl" style="color:var(--brand)">${n}/${mine.length}</span>` : ''}</div>
    <p class="sub text-sm mb-3">챙길 것만 직접 적고, 가방에 넣으면 ✅ 눌러요</p>
    ${t ? `<div class="flex flex-wrap gap-2">${bagChips(t)}</div>
      <button class="btn btn-main w-full mt-3" data-act="task-open" data-id="${t.id}">✏️ 적고 체크하기</button>`
      : '<p class="sub text-sm">오늘은 가방 싸기 할 일이 없어요 🙌</p>'}
  </div>`;
}

/** ===== 7) 아이: 내 기록 ===== */
function pageMe() {
  const p = me();
  const pts = DATA.points[p.id] || 0;
  const lv = LEVELS[p.autonomyLevel - 1];
  return `
  <div class="split">
    <div class="flex flex-col gap-4">
      ${isBB(p) ? bbPlayerCard(p) : ''}
      <button class="card p-3 flex items-center gap-3 text-left" data-act="my-emoji">${face(p, 48)}<div class="flex-1"><b>${esc(p.nickname)}</b><div class="sub text-sm">내 이모지 바꾸기 → (사진은 부모님이 바꿔요)</div></div></button>
      <div class="card p-5" style="background:linear-gradient(135deg,var(--brand-soft),#fff)">
        <div class="flex items-center gap-4">
          <div class="display" style="font-size:54px;color:var(--brand);line-height:1">⭐ ${pts}</div>
          <div><div class="font-extrabold">${lv.emoji} ${lv.name}</div><div class="sub text-sm">🔥 ${DATA.streak[p.id]}일 연속 달성 중</div>
          ${pendingPts(p.id) ? `<div class="text-sm font-bold mt-1" style="color:var(--review)">👀 +${pendingPts(p.id)}점 확인 대기 · 부모님이 확인하면 들어와요</div>` : ''}</div>
        </div>
        <div class="mt-4"><div class="flex justify-between text-sm"><b>🎯 ${esc(DATA.goal.title)}</b><span>${Math.round(pts / DATA.goal.target * 100)}%</span></div>
        <div class="progress mt-1"><i style="width:${Math.min(100, pts / DATA.goal.target * 100)}%;background:var(--sun)"></i></div></div>
        <div class="mt-3"><div class="flex justify-between text-sm"><b>👨‍👩‍👧‍👦 가족 공동 목표: ${esc(DATA.familyGoal.title)}</b><span>${DATA.familyGoal.current}/${DATA.familyGoal.target}</span></div>
        <div class="progress mt-1"><i style="width:${DATA.familyGoal.current / DATA.familyGoal.target * 100}%;background:var(--review)"></i></div></div>
      </div>
      <div class="card p-4">
        <b>나의 자립 단계</b>
        <div class="grid grid-cols-4 gap-2 mt-3">${LEVELS.map(l => `<div class="text-center p-2 rounded-xl" style="${l.n === lv.n ? 'background:var(--brand-soft);outline:2px solid var(--brand)' : 'opacity:.5'}"><div class="text-2xl">${l.emoji}</div><div class="text-xs font-bold mt-1">${l.name}</div></div>`).join('')}</div>
        <p class="sub text-sm mt-3">${lv.desc}</p>
        <p class="text-sm mt-1">다음 단계 기준: <b>4주 동안 제시간 시작 80%</b> · 부모님이 확인하고 올려 줘요</p>
      </div>
      <div class="card p-4"><b>이번 주 예상 vs 실제 시간</b>
        <div class="flex flex-col gap-2 mt-3">${DATA.weekStats.map(s => {
          const mx = 240; return `<div class="bar-row"><span class="font-bold">${esc(s.subject)}</span><div class="flex flex-col gap-1">
          <div class="bar" style="width:${s.estimate / mx * 100}%;background:var(--line)"></div>
          <div class="bar" style="width:${s.actual / mx * 100}%;background:${s.actual > s.estimate * 1.15 ? 'var(--warn)' : 'var(--brand)'}"></div></div></div>`; }).join('')}</div>
        <p class="sub text-xs mt-2">회색=예상, 색=실제 · 빨강은 예상보다 15% 넘게 걸린 과목</p>
      </div>
    </div>
    <div class="flex flex-col gap-4">
      ${themeCard(p)}
      <div class="card p-4"><b>뱃지</b>
        <div class="grid gap-2 mt-3" style="grid-template-columns:repeat(auto-fill,minmax(96px,1fr))">${DATA.badges.map(b => {
          const next = b.levels[b.got] || b.levels[b.levels.length - 1];
          return `<button class="card badge-tile ${b.got ? '' : 'locked'}" data-act="badge" data-id="${b.id}"><span class="em">${b.emoji}</span><span class="text-xs font-extrabold">${b.hidden ? '???' : esc(b.name)}</span>
          <span class="sub" style="font-size:11px">${b.hidden ? '조건 비밀' : `${b.progress}/${next}`}</span></button>`; }).join('')}</div>
      </div>
      <button class="card p-4 text-left" data-act="tab" data-id="shop"><b>🛍️ 우리집 상점</b>
        <div class="sub text-sm mt-1">쓸 수 있는 점수 ⭐ ${DATA.spendable[p.id] ?? pts} · 쿠폰 ${ordersOf(p.id).filter(o => o.status === 'owned').length}장 · 적금 ${(DATA.savings || []).filter(v => v.profileId === p.id && v.status === 'active').length}개 →</div></button>
      <div class="card p-4"><b>포인트 통장</b>${DATA.pointLog.filter(l => l.profileId === p.id).map(l => `<div class="flex justify-between py-2 border-b text-sm" style="border-color:var(--line)"><span>${esc(l.reason)}<br><span class="sub text-xs">${esc(l.when)}</span></span><b style="color:${l.delta > 0 ? 'var(--brand)' : 'var(--warn)'}">${l.delta > 0 ? '+' : ''}${l.delta}</b></div>`).join('')}</div>
    </div>
  </div>`;
}

/** ===== 8) 부모: 확인함 ===== */
function pageInbox() {
  const reviews = DATA.tasks.filter(t => t.status === 'review');
  const kidOf = id => DATA.profiles.find(p => p.id === id) || { emoji: '🙂', nickname: '아이' };
  const plans = DATA.plansPending || [];
  return `
  <div class="split">
    <div class="flex flex-col gap-4">
      <div class="flex justify-between items-center"><h2 class="display text-2xl">👀 확인 대기 ${reviews.length}</h2>
        ${reviews.length > 1 ? `<button class="btn btn-main btn-sm" data-act="review-all">모두 ✅</button>` : ''}</div>
      ${reviews.map(t => { const kid = kidOf(t.profileId); return `<div class="card p-4">
        <div class="flex items-center gap-2 text-sm sub">${kid.emoji} ${esc(kid.nickname)} · ${catChip(t.category)}${t.none ? `` : ` · 예상 ${t.estimate}분 → 실제 ${t.actual || '?'}분`}</div>
        <div class="font-extrabold text-lg mt-2">${esc(t.title)}${t.none ? ' — 🙅 오늘은 없대요' : ''}</div>
        ${t.none ? `<p class="sub text-sm mt-1">숙제가 없다고 했어요. 알림장·밴드를 보고 확인해 주세요.</p>` : `<p class="sub text-sm mt-1">계획 ${t.start}${t.doneAt ? ` → ${t.doneAt}에 끝냄` : ''}</p>`}
        ${t.childNote ? `<p class="sub text-sm mt-1">💬 "${esc(t.childNote)}"</p>` : ''}
        <div class="grid grid-cols-2 gap-2 mt-3"><button class="btn btn-main" data-act="review-ok" data-id="${t.id}">${t.none ? '✅ 맞아요' : `✅ 확인 +${t.points}`}</button><button class="btn btn-ghost" data-act="review-redo" data-id="${t.id}">${t.none ? '↩️ 있어요' : '↩️ 다시 하기'}</button></div>
      </div>`; }).join('') || `<div class="card p-5 sub text-center">확인할 일이 없어요 👍</div>`}
      <p class="sub text-xs">확인을 눌러야 포인트가 들어가요. 늦게 확인해도 괜찮아요.</p>
    </div>
    <div class="flex flex-col gap-4">
      <h2 class="display text-2xl">🧭 계획 승인 ${plans.length}</h2>
      ${plans.map(pl => { const kid = kidOf(pl.profileId); return `<div class="card p-4"><div class="sub text-sm">${kid.emoji} ${esc(kid.nickname)} · ${esc(pl.date.slice(5).replace('-', '/'))} 계획</div>
        <div class="flex flex-col gap-1 mt-2">${pl.items.slice().sort((a, b) => toMin(a.start) - toMin(b.start)).map(x => `<div class="flex gap-2 text-sm"><b style="width:46px">${x.start}</b><span>${x.locked ? '🔒' : '🆕'} ${esc(x.title)} <span class="sub">(${x.estimate}분 · ${x.place === 'care' ? '돌봄' : '집'})</span></span></div>`).join('')}</div>
        ${planBars(pl.items)}
        <div class="grid grid-cols-2 gap-2 mt-3"><button class="btn btn-main btn-sm" data-act="plan-approve" data-id="${pl.id}">✅ 승인 (+5점)</button><button class="btn btn-ghost btn-sm" data-act="plan-return" data-id="${pl.id}">↩️ 다시 짜 줘</button></div></div>`; }).join('')
        || `<div class="card p-5 sub text-center">아직 보낸 계획이 없어요 (아이 화면 → 내일 계획 → 보내기)</div>`}
      <h2 class="display text-2xl">🛍️ 상점 ${shopWaiting().length}</h2>
      ${shopWaiting().map(o => { const kid = kidOf(o.profileId); const use = o.status === 'useRequested';
        return `<div class="card p-4 flex items-center gap-3"><span class="text-3xl">${o.emoji}</span><div class="flex-1 min-w-0"><b>${esc(o.title)}</b>
          <div class="sub text-sm">${kid.emoji} ${esc(kid.nickname)} · ${use ? '🎟️ 지금 쓰고 싶어요' : `사고 싶어요 · ⭐ ${o.cost} (지금 ${DATA.points[o.profileId] || 0}점)`}</div></div>
        <button class="btn btn-main btn-sm" data-act="order-ok" data-id="${o.id}">${use ? '써도 돼' : '승인'}</button><button class="btn btn-ghost btn-sm" data-act="order-no" data-id="${o.id}">${use ? '다음에' : '거절'}</button></div>`; }).join('') || `<div class="card p-5 sub text-center">신청이 없어요</div>`}
      <p class="sub text-xs">승인할 때 점수가 빠져요. 쿠폰은 토·일에만 쓸 수 있어요. 상품·가격은 시트 Shop 탭(또는 논술홈런 부모 화면)에서 바꿔요.</p>
    </div>
  </div>`;
}

/** ===== 9) 부모: 주간 플래너 (한눈에 확인) ===== */
function pageKids() {
  const k = parentKid();
  const paused = DATA.profiles.filter(p => p.role === 'child' && p.status === 'paused');
  if (!k) return `<div class="card p-5 sub text-center">운영 중인 아이가 없어요. 아래에서 시작해 주세요.</div>${paused.map(pausedCard).join('')}`;
  return `
  <div class="flex flex-col gap-4">
    <div class="flex gap-2 flex-wrap">${DATA.profiles.filter(p => p.role === 'child').map(p => `<button class="chip" style="padding:8px 14px;font-size:15px;${p.id === k.id ? 'background:var(--brand);color:#fff' : 'background:#fff;border:1px solid var(--line);opacity:.6'}" data-act="${p.status === 'paused' ? 'demo-toast' : 'parent-kid'}" data-id="${p.status === 'paused' ? esc(p.nickname) + '는 아래에서 시작할 수 있어요' : p.id}">${p.emoji} ${esc(p.nickname)}${p.status === 'paused' ? ' (준비 중)' : ''}</button>`).join('')}</div>
    ${plannerCard(k.id)}
    <div class="split" style="gap:16px">
      <div class="flex flex-col gap-4">${weekReport(k.id, true)}
        <div class="card p-4"><b>${k.emoji} ${esc(k.nickname)}</b> <span class="sub text-sm">${LEVELS[k.autonomyLevel - 1].emoji} ${LEVELS[k.autonomyLevel - 1].name} · ⭐ ${DATA.points[k.id]}${pendingPts(k.id) ? ` (+${pendingPts(k.id)} 대기)` : ''} · 🔥 ${DATA.streak[k.id]}일</span>
          <p class="sub text-sm mt-1">${k.autonomyLevel < 4 ? `🌿 다음 단계(${LEVELS[k.autonomyLevel].name})는 부모님이 설정에서 올려 줘요. 기준: 4주 동안 제시간 시작 80%` : '🏆 가장 높은 단계예요'}</p></div>
      </div>
      <div class="flex flex-col gap-4">${bagCard(k.id)}${noticeCard(k.id, true)}
        ${paused.map(pausedCard).join('')}
      </div>
    </div>
  </div>`;
}

function pausedCard(p) {
  return `<div class="card p-4"><div class="flex items-center gap-3"><span class="text-4xl" style="opacity:.6">${p.emoji}</span><div class="flex-1"><b>${esc(p.nickname)}</b> <span class="sub text-sm">${esc(p.grade || '')}</span><div class="sub text-sm">쉬는 중 · 요일별 계획을 시트(C_Routine)에 넣은 뒤 시작해요</div></div><button class="btn btn-soft btn-sm" data-act="kid-start" data-id="${p.id}">▶️ 시작하기</button></div></div>`;
}
function parentKid() {
  const act = DATA.profiles.filter(p => p.role === 'child' && p.status === 'active');
  return act.find(p => p.id === STATE.parentKid) || act[0] || null;
}

/** ===== 10) 부모: 설정 ===== */
// 알림 규칙표 (PRD 2-5와 같은 내용). [아이콘, 설명]
const NOTIFY_RULES = {
  kid: [
    ['⏰', '집에서 할 일 시작 시각 → 안 하면 10분 뒤·20분 뒤 다시 (돌봄 시간엔 안 울림)'],
    ['💤', '미루기(15분)를 누르면 그 시각에 다시'],
    ['🚪', '학원·활동 출발 10분 전 + 출발 시각 (챙길 것 함께) · 집 과외는 시작 10분 전 + 시작'],
    ['🎒', '아침 07:00·07:10: 오늘 챙길 것 (등교일만)'],
  ],
  parent: [
    ['👀', '아이가 "다 했어요"·"오늘은 없어요"를 누르면 바로'],
    ['🧭', '내일 계획이 오면 · 🛍️ 상점 신청·🎟️ 쿠폰 쓰기가 오면'],
    ['🚪', '"출발!"을 누르면 "출발했어요" · 출발 시각 5분이 지나도 안 누르면'],
    ['⏰', '점수 있는 할 일을 20분 넘게 시작 안 하면'],
  ],
};
/** 설정에서 고른 아이 (쉬는 아이도 고를 수 있음) */
function setupKid() {
  const kids = DATA.profiles.filter(p => p.role === 'child');
  return kids.find(p => p.id === STATE.parentKid) || kids.find(p => p.status === 'active') || kids[0] || null;
}
function pageSetup() {
  const kids = DATA.profiles.filter(p => p.role === 'child');
  const k = setupKid() || { id: '', nickname: '아이', emoji: '🙂', autonomyLevel: 1, status: 'paused' };
  const lv = LEVELS[(k.autonomyLevel || 1) - 1];
  const mult = (DATA.mult || {})[k.id] || 1;
  return `
  <div class="flex flex-col gap-4">
    <div class="card p-3">
      <div class="sub text-xs mb-2">누구 설정을 볼까요?</div>
      <div class="grid gap-2" style="grid-template-columns:repeat(${Math.max(1, kids.length)},1fr)">${kids.map(p => `<button class="btn ${p.id === k.id ? 'btn-main' : 'btn-ghost'}" style="min-height:56px;flex-direction:column;gap:0" data-act="parent-kid" data-id="${p.id}" aria-pressed="${p.id === k.id}">
        ${face(p, 34)}<span class="text-sm">${esc(p.nickname)}</span>${p.status === 'paused' ? '<span style="font-size:11px;opacity:.75">쉬는 중</span>' : ''}</button>`).join('')}</div>
    </div>
    <div class="split">
      <div class="flex flex-col gap-4">
        <div class="card p-4"><div class="flex items-center justify-between gap-2"><b class="flex items-center gap-2">${face(k, 30)} ${esc(k.nickname)} 상태</b>
          ${k.status === 'paused' ? `<button class="btn btn-main btn-sm" data-act="kid-start" data-id="${k.id}">▶️ 시작하기</button>` : '<span class="chip" style="background:var(--brand-soft);color:var(--brand)">▶️ 운영 중</span>'}</div>
          <p class="sub text-sm mt-2">${esc(k.grade || '')} · ⭐ ${DATA.points[k.id] ?? 0}점 · 🔥 연속 ${DATA.streak[k.id] ?? 0}일${mult > 1 ? ` · 💪 적립 ×${mult}` : ''}</p>
          <button class="btn btn-soft w-full mt-3" data-act="profile-edit" data-id="${k.id}">👤 프로필 바꾸기 (사진·이모지·닉네임·이름·학년) — 세 앱 같이</button>
          <p class="sub text-sm mt-2">😴 잘 시간 ${esc((DATA.bedtime || {})[k.id] || '21:30')} 이후엔 알림을 보내지 않아요</p></div>
        <div class="card p-4"><b>🌱 자립 단계</b><p class="sub text-sm">지금: ${lv.emoji} ${lv.name}</p>
          <div class="grid grid-cols-4 gap-2 mt-2">${LEVELS.map(l => `<button class="btn btn-sm ${l.n === k.autonomyLevel ? 'btn-main' : 'btn-ghost'}" style="flex-direction:column;min-height:60px;gap:0" data-act="set-level" data-id="${l.n}" data-pid="${k.id}" aria-label="${l.name}"><span class="text-xl">${l.emoji}</span><span class="text-xs">${l.name}</span></button>`).join('')}</div>
          <p class="sub text-xs mt-2">${k.autonomyLevel < 4 ? `다음 단계(${LEVELS[k.autonomyLevel].name}) 기준: 4주 동안 제시간 시작 80%` : '🏆 가장 높은 단계예요'}</p></div>
        <div class="card p-4"><b>🔁 요일별 기본 계획</b><p class="sub text-sm">계획을 안 보내거나 승인 전이면 이대로 알려 줘요</p>
          ${[1, 2, 3, 4, 5].map(w => `<div class="py-2 border-b text-sm" style="border-color:var(--line)"><b>${WEEK[w]}</b> ${((DATA.routine[k.id] || {})[w] || []).map(([key, t, pl]) => `<span class="chip" style="background:var(--bg);color:var(--ink);margin:2px">${pl === 'care' ? '🏫' : '🏠'} ${t} ${esc(((DATA.menuAll || DATA.taskMenu).find(m => m.key === key) || {}).title || key)}</span>`).join('') || '<span class="sub">없음</span>'}</div>`).join('')}
          <p class="sub text-xs mt-2">✏️ 구글 시트 C_Routine 탭에서 고쳐요 (다음 날부터 반영)</p></div>
      </div>
      <div class="flex flex-col gap-4">
        <div class="sub text-xs font-bold" style="margin-bottom:-6px">👨‍👩‍👧‍👦 가족 공통</div>
        <button class="card p-4 text-left" data-act="kit-guide"><b>📖 부모 가이드</b><div class="sub text-sm mt-1">확인함·계획 승인·상점·시트로 일과 고치기·알림을 그림 카드로 봐요 →</div></button>
        <div class="card p-4"><b>📋 할 일 메뉴</b><p class="sub text-sm">내용·진도는 적지 않아요. 이름·예상 시간·포인트만</p>
          ${DATA.taskMenu.map(m => `<div class="flex items-center gap-2 py-2 border-b text-sm" style="border-color:var(--line)"><span>${CAT[m.category].emoji}</span><span class="flex-1 font-bold">${esc(m.title)}${m.noneOk ? ' <span class="chip" style="background:#eef2f7;color:var(--sub)">🙅 없어요 가능</span>' : ''}</span><span class="sub text-xs">${m.est}분 · +${m.points}${m.needCheck ? ' · 확인' : ''}</span></div>`).join('')}
          <p class="sub text-xs mt-3">✏️ 메뉴·학원은 구글 시트의 C_Menu · C_Academies 탭에서 고쳐요.</p>
        </div>
        <div class="card p-4"><b>🔔 알림 — 누가 무엇을 받나</b>
          <p class="sub text-xs mt-1">조용한 시간: 돌봄 중(집 기기로는 안 보냄) · 아이별 잘 시간 ~ 07:00 · 밤 22:00 이후 모두</p>
          <div class="mt-3 text-sm"><b>🧒 아이 (거실 아이패드·아이 폰 — ntfy 거실 주제)</b>
            <ul class="mt-1 flex flex-col gap-1">${NOTIFY_RULES.kid.map(r => `<li class="flex gap-2"><span>${r[0]}</span><span class="flex-1">${r[1]}</span></li>`).join('')}</ul></div>
          <div class="mt-3 text-sm"><b>🧢 엄마·아빠 폰</b>
            <ul class="mt-1 flex flex-col gap-1">${NOTIFY_RULES.parent.map(r => `<li class="flex gap-2"><span>${r[0]}</span><span class="flex-1">${r[1]}</span></li>`).join('')}</ul></div>
          <button class="btn btn-soft w-full mt-3" data-act="notify-test">📲 알림 시험 보내기 (거실·부모 둘 다)</button>
        </div>
        <div class="card p-4"><b>🔑 비밀번호 바꾸기</b><p class="sub text-sm">앱 여는 비밀번호·내 부모 비밀번호를 바꿔요. 세 앱(챙김이·논술홈런·영단어 저금통)이 같이 바뀌어요</p>
          <button class="btn btn-soft w-full mt-2" data-act="pw-change">🔑 비밀번호 바꾸기</button></div>
        <div class="card p-4"><b>🔊 소리</b><p class="sub text-sm">버튼 "톡"·완료 "딩동"·다 했을 때 "빠밤!" 같은 효과음이에요. 이 기기에서 세 앱이 같이 켜지고 꺼져요</p>
          ${window.SoundKit ? SoundKit.toggleHtml('btn btn-ghost w-full mt-2') : '<p class="sub text-xs mt-2">소리 부품을 불러오지 못했어요. 새로고침해 주세요</p>'}</div>
        <div class="card p-4"><b>📱 이 기기</b><p class="sub text-sm">지금: ${DEVICE_LABEL[DEVICE.role] || '정하지 않음'}</p><button class="btn btn-ghost w-full mt-2" data-act="open-settings">이 기기 역할 바꾸기</button></div>
      </div>
    </div>
  </div>`;
}

/** ===== 11) 작은 창(모달) ===== */
function modalHtml(inner) { return `<div class="modal-bg" data-act="modal-bg"><div class="modal" role="dialog" aria-modal="true">${inner}</div></div>`; }

function pinModal(p, buf, err) {
  return modalHtml(`<div class="text-center">
    <div class="text-5xl">${face(p, 64)}</div><div class="display text-2xl mt-1">${esc(p.nickname)}</div>
    <p class="sub text-sm">${STATE.pin.stage === 'new' ? '🆕 처음이에요! 내 숫자 4개를 정해요' : STATE.pin.stage === 'confirm' ? '한 번 더 눌러 주세요' : '내 숫자 4개'}</p>
    <div class="pin-dots ${err ? 'shake' : ''}">${[0, 1, 2, 3].map(i => `<span class="${i < buf.length ? 'on' : ''}"></span>`).join('')}</div>
    <p class="text-sm min-h-[1.25rem]" style="color:var(--warn)">${esc(err || '')}</p>
    <div class="pin-pad mt-2">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="pin-key" data-act="pin" data-id="${n}">${n}</button>`).join('')}
      <button class="pin-key" data-act="close-modal" style="font-size:16px">취소</button><button class="pin-key" data-act="pin" data-id="0">0</button><button class="pin-key" data-act="pin-del" style="font-size:20px" aria-label="지우기">⌫</button></div>
  </div>`);
}
function addPlanModal() {
  const used = DATA.planDraft.map(x => x.key).filter(Boolean);
  return modalHtml(`<h3 class="display text-2xl">할 일 고르기</h3><p class="sub text-sm">누르면 바로 계획에 들어가요. 시간은 계획 화면에서 ± 로 바꿔요</p>
  <div class="grid grid-cols-2 gap-2 mt-3">${DATA.taskMenu.map(m => `<button class="btn ${used.includes(m.key) ? 'btn-ghost' : 'btn-soft'}" style="justify-content:flex-start;min-height:52px" data-act="plan-pick" data-id="${m.key}" ${used.includes(m.key) ? 'disabled' : ''}>${CAT[m.category].emoji} ${esc(m.title)}</button>`).join('')}</div>
  <details class="mt-3"><summary class="sub text-sm" style="cursor:pointer">＋ 메뉴에 없는 것 직접 쓰기 (놀이·자유 시간 등)</summary>
  <form data-form="plan-add" class="flex flex-col gap-3 mt-3">
    <input name="title" class="input" placeholder="예: 캐치볼, 자유 시간" maxlength="30" required>
    <div class="flex flex-wrap gap-2">${['play', 'study', 'life'].map((c, i) => `<label class="chip" style="background:#fff;border:1.5px solid var(--line);padding:8px 12px;cursor:pointer"><input type="radio" name="category" value="${c}" ${i === 0 ? 'checked' : ''}> ${CAT[c].emoji} ${CAT[c].label}</label>`).join('')}</div>
    <div class="grid grid-cols-2 gap-2"><label class="text-sm sub">시작<input name="start" type="time" class="input" value="20:00"></label><label class="text-sm sub">예상(분)<input name="estimate" type="number" min="5" step="5" class="input" value="30"></label></div>
    <button class="btn btn-main">추가</button>
  </form></details>
  <button class="btn btn-ghost w-full mt-3" data-act="close-modal">닫기</button>`);
}
function redoModal(id) {
  const reasons = ['풀이 과정을 써 주세요', '틀린 문제 다시 풀기', '글씨를 바르게', '빠진 쪽이 있어요'];
  return modalHtml(`<h3 class="display text-2xl">↩️ 다시 하기</h3><p class="sub text-sm">아이 화면에 이유가 보여요. 짧고 다정하게!</p>
  <div class="flex flex-col gap-2 mt-3">${reasons.map(r => `<button class="btn btn-ghost" style="justify-content:flex-start" data-act="redo-pick" data-id="${id}" data-reason="${esc(r)}">${esc(r)}</button>`).join('')}</div>
  <button class="btn btn-ghost w-full mt-3" data-act="close-modal">취소</button>`);
}
function reflectModal() {
  const goods = ['바로 시작했어', '집중 잘했어', '준비물 잘 챙겼어', '계획대로 했어'];
  const bads = ['미뤘어', '시간이 오래 걸렸어', '딴짓했어', '없어!'];
  const pick = (name, arr) => `<div class="flex flex-wrap gap-2 mt-2">${arr.map(x => `<label class="chip" style="background:#fff;border:1.5px solid var(--line);padding:8px 12px;cursor:pointer;font-size:14px"><input type="radio" name="${name}" value="${x}"> ${x}</label>`).join('')}</div>`;
  return modalHtml(`<h3 class="display text-2xl">🌙 하루 마무리 1분</h3>
  <form data-form="reflect" class="flex flex-col gap-4 mt-2">
    <div><b>오늘 잘한 것</b>${pick('good', goods)}</div>
    <div><b>아쉬운 것</b>${pick('bad', bads)}</div>
    <div><b>오늘 기분</b><div class="flex gap-2 mt-2 text-3xl">${['😀', '🙂', '😐', '😣'].map(m => `<label style="cursor:pointer"><input type="radio" name="mood" value="${m}" class="sr-only">${m}</label>`).join('')}</div></div>
    <div class="grid grid-cols-2 gap-2"><button type="button" class="btn btn-ghost" data-act="close-modal">다음에</button><button class="btn btn-main">저장 🔥</button></div>
  </form>`);
}
// 이 기기 역할: kiosk(거실) / parent(부모 폰) / 아이 프로필 id(아이 폰)
const DEVICE_BASE = { kiosk: '🏠 거실 아이패드 (모두 함께)', parent: '🧢 부모 폰', other: '💻 기타 (학교 컴퓨터·가끔 쓰는 기기)' };
function deviceLabels() { const o = Object.assign({}, DEVICE_BASE); DATA.profiles.filter(p => p.role === 'child').forEach(p => { o[p.id] = `${p.emoji} ${p.nickname} 폰·기기`; }); return o; }
const DEVICE_LABEL = new Proxy({}, { get: (t, k) => deviceLabels()[k] });
function deviceModal() {
  return modalHtml(`<h3 class="display text-2xl">이 기기는 누구 거예요?</h3><p class="sub text-sm">기기마다 한 번만 정하면 다음부터 맞는 첫 화면이 열려요. 거실 아이패드는 3분 동안 안 누르면 처음 화면으로 돌아가고, 아이 폰은 그 아이 숫자 칸, 부모 폰은 부모 비밀번호 칸이 바로 열려요. 그 밖의 기기는 '기타'를 고르세요.</p>
  <div class="flex flex-col gap-2 mt-3">${Object.entries(deviceLabels()).map(([k, l]) => `<button class="btn ${DEVICE.role === k ? 'btn-main' : 'btn-ghost'}" style="justify-content:flex-start;min-height:54px" data-act="set-device" data-id="${k}">${l}</button>`).join('')}</div>
  <button class="btn btn-ghost w-full mt-4" data-act="lock-now">🔒 이 기기 잠그기</button>
  <button class="btn btn-ghost w-full mt-2" data-act="close-modal">닫기</button>`);
}
function badgeModal(b) {
  return modalHtml(`<div class="text-center"><div style="font-size:72px">${b.emoji}</div><h3 class="display text-2xl">${b.hidden ? '숨은 뱃지' : esc(b.name)}</h3>
  <p class="sub mt-1">${b.hidden ? '어떻게 얻는지는 비밀! 찾아보세요 🔍' : `단계: ${b.levels.join(' → ')} · 지금 ${b.progress}`}</p>
  <button class="btn btn-main w-full mt-4" data-act="close-modal">좋아요</button></div>`);
}

/** 부모 비밀번호 창 (숫자 4개가 아니라 부모 비밀번호) */
function parentModal(err) {
  return modalHtml(`<div class="text-center"><div class="text-5xl">🧢</div><div class="display text-2xl mt-1">부모 모드</div>
    <p class="sub text-sm">부모 비밀번호를 넣어 주세요 (2시간 동안 유지)</p></div>
    <form data-form="parent" class="flex flex-col gap-3 mt-4" novalidate>
      <input id="parentPw" type="password" class="input" placeholder="부모 비밀번호" autocomplete="current-password">
      <p class="text-sm min-h-[1.25rem]" style="color:var(--warn)" role="alert">${esc(err || '')}</p>
      <div class="grid grid-cols-2 gap-2"><button type="button" class="btn btn-ghost" data-act="close-modal">취소</button><button class="btn btn-main">들어가기</button></div>
    </form>`);
}
function noticeModal(pid) {
  const k = DATA.profiles.find(p => p.id === pid) || { nickname: '' };
  return modalHtml(`<h3 class="display text-2xl">📎 학교 안내 올리기</h3><p class="sub text-sm">${esc(k.nickname)} · 참고용이에요. 사진·PDF는 밴드나 구글 드라이브 링크로 붙여요</p>
  <form data-form="notice" data-id="${pid}" class="flex flex-col gap-3 mt-3">
    <input name="week" class="input" placeholder="예: 12월 2주" maxlength="20">
    <textarea name="memo" class="input" style="min-height:90px;padding:10px" placeholder="예: 수 교복 정복 · 금 당근책 5권 마감" maxlength="300"></textarea>
    <input name="link" class="input" placeholder="원본 링크 (https://… 없어도 돼요)" maxlength="500">
    <div class="grid grid-cols-2 gap-2"><button type="button" class="btn btn-ghost" data-act="close-modal">취소</button><button class="btn btn-main">올리기</button></div>
  </form>`);
}

// 계획 짤 때 도움말: 이번 주 예상보다 오래 걸린 할 일
function planTip() {
  const w = (DATA.weekStats || []).filter(x => x.actual > x.estimate * 1.1).sort((a, b) => (b.actual - b.estimate) - (a.actual - a.estimate))[0];
  return w ? `<p class="sub text-sm">💡 이번 주 <b>${esc(w.subject)}</b>는 예상보다 <b>${w.actual - w.estimate}분</b> 더 걸렸어요. 넉넉하게 잡아 볼까요?</p>`
    : `<p class="sub text-sm">💡 시작 시각에 알림이 와요. 5분 안에 시작하면 +2점!</p>`;
}

// 타임라인에서 눌러서 순서와 상관없이 시작·끝내기 (점수 있는 할 일·학원)
function canOpen(x) { return me().role === 'child' && ['todo', 'doing', 'snoozed', 'redo'].includes(x.status); }
function taskModal(t) {
  const doing = t.status === 'doing';
  if (t.category === 'academy') return modalHtml(`<h3 class="display text-2xl">🚪 ${esc(t.title)}</h3><p class="sub text-sm mt-1">${academyLine(t)}</p>
    <button class="btn btn-sun w-full mt-4" style="min-height:52px" data-act="depart" data-id="${t.id}">🚪 출발! (엄마·아빠에게 알려요)</button>
    <button class="btn btn-ghost w-full mt-2" data-act="close-modal">닫기</button>`);
  return modalHtml(`<div class="flex gap-2 flex-wrap">${catChip(t.category)}${placeChip(t)}</div>
    <h3 class="display text-2xl mt-2">${esc(t.title)}</h3><p class="sub text-sm">${t.start} · 예상 ${t.estimate}분${t.points ? ` · +${t.points}점` : ''}</p>
    ${t.status === 'redo' && t.redoReason ? `<p class="text-sm mt-2" style="color:var(--warn)">💬 ${t.checkedBy ? byWho(t.checkedBy) + ': ' : ''}${esc(t.redoReason)}</p>` : ''}
    <div class="flex flex-col gap-2 mt-4">
      ${doing ? `<button class="btn btn-main" style="min-height:52px" data-act="task-done" data-id="${t.id}">✅ 다 했어요</button>`
        : `<button class="btn btn-sun" style="min-height:52px" data-act="task-start" data-id="${t.id}">▶ 지금 시작하기</button>`}
      ${t.noneOk && !doing ? `<button class="btn btn-ghost" data-act="task-none" data-id="${t.id}">🙅 오늘은 없어요</button>` : ''}
      <button class="btn btn-ghost" data-act="close-modal">닫기</button>
    </div>`);
}

/** ===== 10) 아이: ⭐ 우리집 상점 (논술홈런과 같은 점수·상품·쿠폰) ===== */
const SHOP_TABS = [['snack', '🍪', '간식'], ['game', '🎮', '게임'], ['family', '👨‍👩‍👧', '가족'], ['big', '🎡', '큰 상품'], ['theme', '🎨', '테마']];
function pageShop() {
  const p = me(), pid = p.id;
  const can = DATA.spendable[pid] ?? DATA.points[pid] ?? 0;
  const cat = STATE.shopCat;
  const items = DATA.shop.filter(r => r.category === cat);
  const mine = ordersOf(pid);
  const card = r => {
    const ok = can >= r.cost; const opened = r.theme && (p.unlockedThemes || []).includes(r.theme);
    const asked = r.theme && mine.some(o => o.shopId === r.id && o.status === 'requested');
    const btn = opened ? `<span class="chip" style="background:#e3f1e9;color:#1f6b45">✅ 열림</span>`
      : asked ? `<span class="chip" style="background:var(--review-soft);color:var(--review)">⏳ 승인 대기</span>`
      : `<button class="btn btn-sm ${ok ? 'btn-sun' : 'btn-ghost'}" data-act="shop-pick" data-id="${r.id}">⭐ ${r.cost}</button>`;
    if (r.category === 'big') {
      const pct = Math.min(100, Math.round(can / r.cost * 100));
      return `<div class="shop-item big"><span class="em">${r.emoji}</span><div class="flex-1 min-w-0"><b>${esc(r.title)}</b>
        <div class="progress mt-1"><i style="width:${pct}%;background:var(--sun)"></i></div>
        <div class="sub text-xs mt-1">${ok ? '살 수 있어요! 방학에 쓰면 더 좋아요' : `${r.cost - can}점 더 모으면 돼요 (${pct}%)`}</div></div>${btn}</div>`;
    }
    return `<div class="shop-item"><span class="em">${r.emoji}</span><b class="text-sm">${esc(r.title)}</b>${btn}</div>`;
  };
  const coupon = o => {
    const st = o.status;
    const right = st === 'requested' ? `<span class="chip" style="background:var(--review-soft);color:var(--review)">⏳ 사기 승인 대기</span><button class="btn btn-ghost btn-sm" data-act="order-cancel" data-id="${o.id}">취소</button>`
      : st === 'owned' ? (DATA.weekend ? `<button class="btn btn-main btn-sm" data-act="coupon-use" data-id="${o.id}">🎟️ 쓸래요</button>` : `<span class="sub text-xs">토·일에 쓸 수 있어요</span>`)
      : st === 'useRequested' ? `<span class="chip" style="background:var(--review-soft);color:var(--review)">⏳ 부모님 확인 중</span><button class="btn btn-ghost btn-sm" data-act="order-cancel" data-id="${o.id}">취소</button>`
      : st === 'used' ? `<span class="sub text-xs">${o.used ? o.used.slice(5).replace('-', '/') + ' 씀' : '씀'}</span>` : `<span class="sub text-xs">${st === 'declined' ? '다음에' : ''}</span>`;
    return `<div class="coupon ${st === 'used' || st === 'declined' ? 'used' : ''}"><span class="text-2xl">${o.emoji}</span><div class="flex-1 min-w-0"><b class="text-sm">${esc(o.title)}</b>${o.note ? `<div class="sub text-xs">${esc(o.note)}</div>` : ''}${o.decidedBy && st !== 'requested' ? `<div class="sub text-xs">${st === 'used' && o.usedBy ? byWho(o.usedBy) + ' 확인' : byWho(o.decidedBy) + '가 승인'}</div>` : ''}</div>${right}</div>`;
  };
  const live = mine.filter(o => ['requested', 'owned', 'useRequested'].includes(o.status) && o.category !== 'theme');
  const past = mine.filter(o => o.status === 'used' && o.category !== 'theme').slice(-4).reverse();
  const sav = (DATA.savings || []).filter(v => v.profileId === pid && v.status === 'active');
  const plans = DATA.bankPlans || {};
  return `
  <div class="split">
    <div class="flex flex-col gap-4">
      <div class="card p-5" style="background:linear-gradient(135deg,var(--sun-soft),#fff)">
        <div class="flex items-center gap-4"><div class="display" style="font-size:48px;color:#a06d00;line-height:1">⭐ ${can}</div>
          <div><b>쓸 수 있는 점수</b><div class="sub text-sm">논술홈런 + 챙김이 점수를 함께 써요</div>
          ${(DATA.mult || {})[pid] > 1 ? `<div class="text-sm font-bold" style="color:var(--brand)">💪 모든 적립 ×${DATA.mult[pid]} 응원 중</div>` : ''}</div></div>
        <p class="text-sm mt-3">${DATA.weekend ? '🎉 오늘은 주말! 쿠폰을 쓸 수 있어요' : '🛍️ 사기는 언제든 · 🎟️ 쓰기는 토·일'} · 큰 상품은 방학에 쓰면 더 좋아요</p>
      </div>
      <div class="seg" role="group" aria-label="상품 종류" style="display:grid;grid-template-columns:repeat(5,1fr)">${SHOP_TABS.map(([id, e, l]) => `<button class="seg-btn" data-act="shop-cat" data-id="${id}" aria-pressed="${cat === id}">${e}<span class="hidden sm:inline"> ${l}</span></button>`).join('')}</div>
      <div class="shop-grid">${items.map(card).join('') || '<div class="sub">상품이 없어요</div>'}</div>
      ${cat === 'game' ? '<p class="sub text-xs">💡 30분을 여러 번 사는 것보다, 조금 더 모아서 1시간·2장 묶음을 사면 점수가 덜 들어요!</p>' : ''}
    </div>
    <div class="flex flex-col gap-4">
      <div class="card p-4"><b>🎟️ 내 쿠폰함</b>
        <div class="flex flex-col gap-2 mt-3">${live.map(coupon).join('') || '<div class="sub text-sm">아직 쿠폰이 없어요. 상점에서 골라 봐요!</div>'}</div>
        ${past.length ? `<div class="sub text-xs mt-3 mb-1">최근에 쓴 쿠폰</div><div class="flex flex-col gap-2">${past.map(coupon).join('')}</div>` : ''}
      </div>
      <div class="card p-4"><b>🏦 별 은행 (적금)</b>
        <p class="sub text-sm mt-1">점수를 넣어 두면 1초마다 이자가 쌓이고, 만기에 다 받아요. 중간에 깨면 쌓인 이자의 ${Math.round((DATA.breakRate ?? 0.3) * 100)}%만 받아요.</p>
        <div class="flex flex-col gap-2 mt-3">${sav.map(v => { const pl = plans[v.plan] || { name: '적금' }; const pay = v.amount + Math.round(v.amount * v.rate); const li = Bank.liveInterest(v);
          return `<div class="coupon" style="border-color:#9cc7b0;background:#f1faf5"><span class="text-2xl">🏦</span><div class="flex-1 min-w-0"><b class="text-sm">${esc(pl.name)} · ${v.amount}점</b>
            <div class="text-sm">지금 ⭐ <b data-live="${v.id}" data-amt="${v.amount}" data-rate="${v.rate}" data-start="${v.start}" data-end="${v.end}" style="font-variant-numeric:tabular-nums">${(v.amount + li).toFixed(3)}</b>
              <span class="sub text-xs">(이자 +<span data-live-i="${v.id}" style="font-variant-numeric:tabular-nums">${li.toFixed(3)}</span>)</span></div>
            <div class="sub text-xs">${v.end.slice(5).replace('-', '/')} 만기 → ⭐ ${pay} (+${pay - v.amount})</div></div><button class="btn btn-ghost btn-sm" data-act="bank-break-ask" data-id="${v.id}">깨기</button></div>`; }).join('') || '<div class="sub text-sm">지금 넣은 적금이 없어요.</div>'}</div>
        <div class="grid grid-cols-3 gap-2 mt-3">${Object.keys(plans).map(k => { const pl = plans[k];
          return `<button class="btn btn-ghost btn-sm" data-act="bank-pick" data-id="${k}" ${can >= pl.min && sav.length < 2 ? '' : 'disabled'}>${esc(pl.name)}<br><span class="sub text-xs">+${Math.round(pl.rate * 100)}% · ${pl.min}점부터</span></button>`; }).join('')}</div>
        ${sav.length >= 2 ? '<p class="sub text-xs mt-2">적금은 2개까지 할 수 있어요.</p>' : ''}
      </div>
    </div>
  </div>`;
}
function buyModal(it) {
  const p = me(), can = DATA.spendable[p.id] ?? 0, left = can - it.cost;
  const better = it.category === 'game' ? DATA.shop.filter(r => r.category === 'game' && r.cost > it.cost).sort((a, b) => a.cost - b.cost)[0] : null;
  return modalHtml(`
    <div class="text-center"><div style="font-size:64px">${it.emoji}</div><h2 class="display text-2xl mt-1">${esc(it.title)}</h2>
      <p class="mt-2">⭐ ${it.cost}점 ${left >= 0 ? `→ 남는 점수 <b>${left}</b>` : `· <b style="color:var(--warn)">${-left}점이 모자라요</b>`}</p>
      ${it.category === 'theme' ? '<p class="sub text-sm mt-1">부모님이 승인하면 바로 열려요.</p>' : '<p class="sub text-sm mt-1">부모님이 승인하면 쿠폰함에 들어가요. 쓰기는 토·일에!</p>'}
      ${better && left >= 0 ? `<p class="text-sm mt-2" style="color:var(--brand)">💡 ${better.cost - can > 0 ? `${better.cost - can}점 더 모으면` : '지금'} <b>${esc(better.title)}</b>(⭐${better.cost})도 살 수 있어요</p>` : ''}</div>
    <div class="grid grid-cols-2 gap-2 mt-5"><button class="btn btn-ghost" data-act="close-modal">조금 더 모을래</button>
      <button class="btn btn-sun" data-act="shop-buy" data-id="${it.id}" ${left >= 0 ? '' : 'disabled'}>🛍️ 살래요</button></div>`);
}
function bankModal() {
  const b = STATE.bank, pl = DATA.bankPlans[b.plan], can = DATA.spendable[STATE.who] ?? 0;
  const pay = b.amount + Math.round(b.amount * pl.rate);
  return modalHtml(`
    <h2 class="display text-2xl">🏦 ${esc(pl.name)}</h2>
    <p class="sub text-sm mt-1">${pl.weeks}주 뒤에 이자 ${Math.round(pl.rate * 100)}%가 붙어서 돌아와요. 넣은 점수는 그동안 쓸 수 없어요.</p>
    <div class="flex items-center justify-center gap-2 mt-4">
      <button class="btn btn-ghost" data-act="bank-amt" data-id="-100">−100</button><button class="btn btn-ghost" data-act="bank-amt" data-id="-50">−50</button>
      <span class="display text-3xl" style="min-width:90px;text-align:center">${b.amount}</span>
      <button class="btn btn-ghost" data-act="bank-amt" data-id="50">+50</button><button class="btn btn-ghost" data-act="bank-amt" data-id="100">+100</button>
    </div>
    <p class="text-center mt-3">만기에 받는 점수 <b style="color:var(--brand)">⭐ ${pay}</b> (+${pay - b.amount}) · 남는 점수 ${can - b.amount}</p>
    <div class="grid grid-cols-2 gap-2 mt-5"><button class="btn btn-ghost" data-act="close-modal">취소</button>
      <button class="btn btn-main" data-act="bank-open" ${b.amount >= pl.min && b.amount <= can ? '' : 'disabled'}>🏦 넣을래요</button></div>`);
}
function bankBreakModal(id) {
  const v = DATA.savings.find(x => x.id === id); const pay = v.amount + Math.round(v.amount * v.rate);
  const bi = Bank.breakInterest(v, DATA.breakRate), total = Bank.days(v), held = Bank.held(v);
  return modalHtml(`
    <h2 class="display text-2xl">🔨 적금을 깰까요?</h2>
    <p class="mt-2">지금 깨면 <b>⭐ ${v.amount + bi}</b> (넣은 ${v.amount} + 이자 ${bi})을 받아요.</p>
    <p class="sub text-sm mt-1">${total}일 중 ${held}일 지켰어요 → 이자의 ${Math.round((DATA.breakRate ?? 0.3) * 100)}%만 줘요.</p>
    <p class="mt-2">${v.end.slice(5).replace('-', '/')}까지 기다리면 <b style="color:var(--brand)">⭐ ${pay}</b> (+${pay - v.amount})을 받아요.</p>
    <div class="grid grid-cols-2 gap-2 mt-5"><button class="btn btn-main" data-act="close-modal">조금 더 기다릴래</button>
      <button class="btn btn-ghost" data-act="bank-break" data-id="${id}">깰래요</button></div>`);
}

/** v1.2 별 은행 계산 (논술홈런 calc.js Bank, 서버 breakInterest_와 같은 계산) */
const Bank = {
  ms: s => new Date(s + 'T00:00').getTime(),
  days: v => Math.max(1, Math.round((Bank.ms(v.end) - Bank.ms(v.start)) / 864e5)),
  held: v => Math.min(Bank.days(v), Math.max(0, Math.round((Bank.ms(ymd(new Date())) - Bank.ms(v.start)) / 864e5))),
  /** 지금까지 쌓인 이자 (소수점까지, 초마다 늘어남) */
  liveInterest(v, now = Date.now()) {
    const a = Bank.ms(v.start), b = Bank.ms(v.end); const f = Math.min(1, Math.max(0, (now - a) / Math.max(1, b - a)));
    return v.amount * v.rate * f;
  },
  /** 지금 깨면 받는 이자 = 이율 × 유지한 날 비율 × 깨기 비율(30%) */
  breakInterest: (v, r) => Math.floor(v.amount * v.rate * Bank.held(v) / Bank.days(v) * (r ?? 0.3)),
};

/** ===== 🎒 가방: 챙길 것을 직접 적기 (아이·부모 같은 창) ===== */
function bagTask(pid) { return tasksOf(pid).find(t => t.key === 'bag'); }
function bagSuggest(pid) { // 내일 챙길 것 추천 (매일·매주·학교 안내) — 누르면 목록에 들어감
  const ds = (DATA.dayInfo && DATA.dayInfo.tomorrowDate) || (DATA.dayInfoBy && DATA.dayInfoBy[pid] && DATA.dayInfoBy[pid].tomorrowDate) || ymd(addDays(1));
  return suppliesFor(pid, ds).map(x => x.item);
}
function bagModal() { // 아이: 내가 적은 것 + 추천(부모님·학교 안내)은 눌러야 들어감 / 부모: 추천만 적음
  const b = STATE.bag, kid = DATA.profiles.find(x => x.id === b.pid) || {};
  const all = b.items.map((x, i) => Object.assign({ i }, x));
  const mine = all.filter(x => !x.s), pSug = all.filter(x => x.s);
  const school = bagSuggest(b.pid).filter(t => !b.items.some(x => x.t === t));
  const done = mine.filter(x => x.ok).length;
  const chip = (t, label) => `<button class="chip" style="background:#fff;border:1px solid var(--line);cursor:pointer" data-act="bag-sug" data-id="${esc(t)}">+ ${esc(label || t)}</button>`;
  const row = x => `<div class="flex items-center gap-2 p-2 rounded-xl" style="background:${x.ok ? 'var(--brand-soft)' : 'var(--bg)'}">
      <button class="btn btn-sm ${x.ok ? 'btn-main' : 'btn-ghost'}" style="min-width:48px" data-act="bag-check" data-id="${x.i}" aria-pressed="${x.ok}">${x.ok ? '✅' : '⬜'}</button>
      <span class="flex-1 font-bold" style="${x.ok ? 'text-decoration:line-through;opacity:.7' : ''}">${esc(x.t)}</span>
      <button class="btn btn-ghost btn-sm" data-act="bag-del" data-id="${x.i}" aria-label="${esc(x.t)} 지우기">✕</button></div>`;
  if (b.parent) return modalHtml(`
    <h2 class="display text-2xl">🎒 ${esc(kid.nickname)} 가방 추천하기</h2>
    <p class="sub text-sm mt-1">여기 적은 건 <b>추천</b>으로 가요. 아이가 확인하고 눌러야 아이 가방 목록에 들어가요.</p>
    <div class="sub text-xs mt-3">아이가 적은 것</div>
    <div class="flex flex-wrap gap-2 mt-1">${mine.map(x => `<span class="chip" style="background:${x.ok ? 'var(--brand-soft)' : '#fff'};border:1px solid var(--line)">${x.ok ? '✅' : '⬜'} ${esc(x.t)}</span>`).join('') || '<span class="sub text-sm">아직 없어요</span>'}</div>
    <div class="sub text-xs mt-3">🧢 부모님 추천</div>
    <div class="flex flex-wrap gap-2 mt-1">${pSug.map(x => `<span class="chip" style="background:var(--sun-soft);border:1px solid var(--line)">${esc(x.t)} <button data-act="bag-del" data-id="${x.i}" aria-label="${esc(x.t)} 빼기" style="margin-left:4px">✕</button></span>`).join('') || '<span class="sub text-sm">아직 없어요</span>'}</div>
    <form data-form="bag-add" class="flex gap-2 mt-3"><input name="item" maxlength="20" placeholder="예: 리코더, 실내화" class="input flex-1" autocomplete="off"><button class="btn btn-soft">+ 추천</button></form>
    ${school.length ? `<div class="sub text-xs mt-3">📌 학교 안내·매일 챙길 것</div><div class="flex flex-wrap gap-2 mt-1">${school.map(t => chip(t)).join('')}</div>` : ''}
    <div class="grid grid-cols-2 gap-2 mt-5"><button class="btn btn-ghost" data-act="close-modal">닫기</button><button class="btn btn-main" data-act="bag-save">💾 추천 보내기</button></div>`);
  return modalHtml(`
    <h2 class="display text-2xl">🎒 내일 가방 챙기기</h2>
    <p class="sub text-sm mt-1">챙길 것을 직접 적고, 가방에 넣으면 하나씩 눌러 ✅</p>
    <div class="flex flex-col gap-2 mt-3">${mine.map(row).join('') || '<div class="sub text-sm">아직 적은 게 없어요. 아래에 적거나 추천을 눌러요</div>'}</div>
    <form data-form="bag-add" class="flex gap-2 mt-3"><input name="item" maxlength="20" placeholder="예: 리코더, 실내화" class="input flex-1" autocomplete="off"><button class="btn btn-soft">+ 넣기</button></form>
    ${pSug.length ? `<div class="text-xs font-bold mt-3" style="color:#a06d00">🧢 부모님 추천 (확인하고 눌러서 넣어요)</div><div class="flex flex-wrap gap-2 mt-1">${pSug.map(x => chip(x.t)).join('')}</div>` : ''}
    ${school.length ? `<div class="sub text-xs mt-3">📌 학교 안내·매일 챙길 것 (누르면 들어가요)</div><div class="flex flex-wrap gap-2 mt-1">${school.map(t => chip(t)).join('')}</div>` : ''}
    <div class="grid grid-cols-3 gap-2 mt-5">
      <button class="btn btn-ghost" data-act="close-modal">닫기</button>
      <button class="btn btn-soft" data-act="bag-save">💾 저장</button>
      <button class="btn btn-main" data-act="bag-done">✅ 다 챙겼어요${mine.length ? ` ${done}/${mine.length}` : ''}</button>
    </div>`);
}
/** 가방 목록 칩 (아이 것만) + 확인 안 한 추천 수 */
function bagChips(t) {
  const items = (t && t.items) || [], mine = items.filter(x => !x.s), sug = items.filter(x => x.s).length;
  return `${mine.map(x => `<span class="chip" style="background:${x.ok ? 'var(--brand-soft)' : '#fff'};border:1px solid var(--line)">${x.ok ? '✅' : '⬜'} ${esc(x.t)}</span>`).join('') || '<span class="sub text-sm">아직 적은 게 없어요</span>'}
    ${sug ? `<span class="chip" style="background:var(--sun-soft);color:#7a5600">🧢 추천 ${sug}개 확인 전</span>` : ''}`;
}
function bagCard(pid) { // 부모 아이 현황: 오늘 가방 목록
  const t = bagTask(pid); if (!t) return '';
  return `<div class="card p-4"><div class="flex justify-between items-center"><b>🎒 내일 가방</b><button class="btn btn-soft btn-sm" data-act="bag-parent" data-id="${pid}">🧢 추천하기</button></div>
    <div class="flex flex-wrap gap-2 mt-2">${bagChips(t)}</div></div>`;
}

/** ===== ❓ 아이 가이드 · 📖 부모 가이드 (그림 카드) ===== */
function kidGuide() {
  return { key: 'chaenggim-kid-' + STATE.who, title: '챙김이 사용법', cards: [
    { emoji: '☀️', title: '오늘 할 일 보기', text: '[오늘] 탭에 오늘 할 일이 시간 순서로 나와요. 맨 위 노란 카드가 "지금 할 일"이에요.' },
    { emoji: '▶️', title: '시작을 눌러요', text: '알림이 오면 ▶ 시작! 5분 안에 시작하면 ⚡ 보너스 별을 받아요. 조금 뒤에 하고 싶으면 💤 15분만 (하루 2번).' },
    { emoji: '✅', title: '다 했어요', text: '끝나면 ✅ 다 했어요. 숙제는 부모님이 👀 확인하면 ⭐ 별이 들어와요. 오늘 다 끝내면 🏆 보너스!' },
    { emoji: '🎒', title: '가방 챙기기', text: '자기 전에 내일 챙길 것을 직접 적고, 가방에 넣으면 하나씩 ✅. 아침에 다시 알려 줘요.' },
    { emoji: '🧭', title: '내일 계획', text: '[내일 계획]에서 할 일과 시간을 정해 📨 보내요. 부모님이 승인하면 +5점, 내일 그 계획대로 알려 줘요.' },
    { emoji: '⏱', title: '시계와 초시계', text: '위쪽 🕐는 큰 시계, ⏱는 초시계예요. 공부·독서 시간을 재고 저장할 수 있어요. 켜 둔 동안 화면이 안 꺼져요.' },
    { emoji: '🛍️', title: '별로 상점에서', text: '모은 ⭐로 [상점]에서 간식·게임·큰 상품을 사요. 쿠폰은 토·일에 써요. 🏦 별 은행에 넣으면 이자도 붙어요!' },
  ] };
}
function parentGuide() {
  return { key: 'chaenggim-parent', title: '부모 가이드', cards: [
    { emoji: '📥', title: '확인함', text: '아이가 "다 했어요"를 누르면 확인함에 와요. ✅ 확인을 눌러야 별이 들어가요. "↩️ 다시 하기"는 이유와 함께 돌려보내요.' },
    { emoji: '🧭', title: '내일 계획 승인', text: '아이가 보낸 계획은 확인함 오른쪽에 와요. 승인하면 +5점, 다음 날 그 계획대로 할 일이 만들어져요.' },
    { emoji: '🛍️', title: '상점·쿠폰', text: '아이가 상품을 사면 확인함 🛍️ 상점에 와요. 승인할 때 별이 빠지고, 쿠폰은 토·일에 "써도 돼"를 눌러 줘요.' },
    { emoji: '📅', title: '주간 플래너', text: '[주간 플래너]에서 요일별로 제시간·늦음·못 함을 한눈에 봐요. 🎒 내일 가방도 여기서 적어 줄 수 있어요.' },
    { emoji: '📊', title: '시트에서 일과 고치기', text: '구글 시트 C_Routine(요일별 할 일), C_Academies(학원), C_Menu(점수)를 고치면 다음 날부터 바뀌어요.' },
    { emoji: '🔔', title: '알림', text: '할 일 시작·출발·확인 요청 알림은 ntfy 앱으로 와요. [설정]에서 📲 알림 시험을 보낼 수 있어요. 밤 10시~아침 7시는 조용해요.' },
    { emoji: '🧪', title: '베타 기간', text: `${(DATA.beta && DATA.beta.open) || '2027-01-07'} 정식 오픈 전까지는 못 한 일이 🌱 연습으로 보이고 연속 기록도 끊기지 않아요. 써 보며 고칠 점을 모아 주세요.` },
  ] };
}
