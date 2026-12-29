/**
 * 논술홈런 — 화면 그리기 (render.js)
 * - 이 파일은 "무엇을 보여줄지"만 담당. 버튼 동작은 app.js의 EVENTS가 data-act 이름으로 처리
 * - 사용자 글·이름은 반드시 esc()를 거쳐 넣는다 (XSS 방지)
 */

/** ===== 공통 도우미 ===== */
function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const lvInfo = lv => LEVELS[Math.min(Math.max(lv, 1), 6) - 1];
const topicById = id => (STATE.topics || []).find(t => t.id === id) || { q: '자유 주제', cat: 'school' };
const wq = w => w.topicText || topicById(w.topicId).q;   // 글의 주제 문장 (주제가 지워져도 글에 저장된 문장 사용)
const badgeById = id => BADGES.find(b => b.id === id);
const catOf = t => CATEGORIES[t.cat] || { emoji: '✏️', name: '자유' };
function fmtDate(s) { const [, m, d] = s.split('-'); const w = '일월화수목금토'[new Date(s + 'T00:00').getDay()]; return `${+m}월 ${+d}일 (${w})`; }
function bar(pct, cls = '') { return `<div class="meter ${cls}"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`; }
/** v1.7 누가 했는지: 'mom' → '👩 엄마' (모르면 빈칸) */
function whoOf(id) { const p = ((STATE.db && STATE.db.parents) || STATE.parents || []).find(x => x.id === id); return p ? `${p.emoji} ${esc(p.name)}` : ''; }
function whoTag(id, verb) { const w = whoOf(id); return w ? `<span class="who-tag">${w}${verb ? ' ' + verb : ''}</span>` : ''; }
/** v1.7 이모지 고르기 (목록 화살표 → 동물 이모지). 지금 값이 목록에 없으면 맨 위에 "지금 것"으로 */
function emojiSelect(id, cur, extra = []) {
  const list = [...extra, ...ANIMALS]; const has = list.some(([e]) => e === cur);
  return `<select id="${id}" class="input emoji-sel">${has || !cur ? '' : `<option value="${esc(cur)}" selected>${esc(cur)} 지금 것</option>`}${list.map(([e, n]) => `<option value="${e}" ${e === cur ? 'selected' : ''}>${e} ${n}</option>`).join('')}</select>`;
}
/** v1.7 설정 칸 옆 "↺ 처음 값" 버튼 (누르면 "↻ 다시 실행"으로 바뀌어 되돌릴 수 있음). 저장은 아래 저장 버튼으로 */
function defBtn(inputId, def) {
  if (def === undefined || def === null || def === '') return '';
  return `<button type="button" class="def-btn" data-act="fieldDefault" data-for="${inputId}" data-def="${esc(def)}" title="처음 값: ${esc(def)}">↺ 처음 값</button>`;
}
/** 공용 프로필(profile-kit.js): 사진이 있으면 동그란 사진, 없으면 이모지 */
function face(p, size) { return window.ProfileKit ? ProfileKit.avatar(p, size) : esc(p.emoji || '🙂'); }
function lblRow(text, inputId, def) { return `<span class="lbl-row"><span>${text}</span>${defBtn(inputId, def)}</span>`; }
function checkIcons(checks) {
  const ks = Object.keys(checks || {}); if (!ks.length) return '<span class="sub">칭찬 받음</span>';
  return ks.map(k => checks[k] ? '✅' : '⬜').join('');
}

/** ===== 잠금 화면 (앱 여는 비밀번호) ===== */
function renderLock(mode, msg = '') {
  const setup = mode === 'setup'; const min = CONFIG.DEMO ? 4 : 6;
  return `<div class="lock">
    <div class="lock-card">
      <div class="ball" aria-hidden="true"></div>
      <h1 class="display">논술홈런</h1>
      <p class="sub">매일 한 타석, 꾸준히 치면 홈런까지</p>
      <form id="lockForm" class="stack-form" autocomplete="off">
        ${setup ? `<p class="sub small">처음이에요! 비밀번호 두 개를 만들어 주세요. 서버에는 알아볼 수 없게 바꾼 값만 저장돼요.</p>
        <label class="lbl" for="pw1">① 앱 여는 비밀번호 (${min}자 이상) · 아이들도 알아요</label>
        <input id="pw1" class="input" type="password" required minlength="${min}" autocomplete="new-password">
        <input id="pw2" class="input" type="password" required minlength="${min}" placeholder="한 번 더" autocomplete="new-password">
        <label class="lbl" for="pp1">② 부모 비밀번호 (${min}자 이상) · 부모님만</label>
        <input id="pp1" class="input" type="password" required minlength="${min}" autocomplete="new-password">
        <input id="pp2" class="input" type="password" required minlength="${min}" placeholder="한 번 더" autocomplete="new-password">`
        : `<label class="lbl" for="pw1">앱 여는 비밀번호</label><input id="pw1" class="input" type="password" required autocomplete="current-password">`}
        <label class="row-check"><input id="remember" type="checkbox" checked> 이 기기 기억하기 <span class="sub small">(남의 기기는 해제)</span></label>
        <p class="err" role="alert">${esc(msg)}</p>
        <button class="btn btn-main wide" type="submit">${setup ? '비밀번호 만들고 시작' : '들어가기'}</button>
      </form>
      ${CONFIG.DEMO ? '<p class="demo-note">체험판: 비밀번호는 아무거나 4자 이상이면 들어가요. 실제 앱에서는 서버가 확인해요.</p>' : (setup ? '' : '<p class="sub small">비밀번호를 잊었다면 구글 스크립트에서 resetPasswords를 실행하세요.</p>')}
    </div>
  </div>`;
}

/** ===== 프로필 고르기 (챙김이와 같은 방식) ===== */
/** 첫 화면 그림: 방망이에 맞은 공이 담장을 넘어가는 홈런 (논술홈런 꾸밈) */
function homerunArt() {
  return `<svg class="hrart" viewBox="0 0 220 150" role="img" aria-label="공이 담장을 넘어가는 홈런">
  <path d="M0 118 Q110 92 220 118 V150 H0Z" fill="#2f9e5b"/><path d="M0 128 Q110 104 220 128 V150 H0Z" fill="#3cb46c"/>
  <rect x="120" y="70" width="100" height="22" rx="3" fill="#1f6b45"/>${[0, 1, 2, 3, 4].map(i => `<rect x="${126 + i * 19}" y="74" width="12" height="14" rx="2" fill="#2f9e5b"/>`).join('')}
  <path class="hrtrail" d="M52 112 Q110 20 184 34" fill="none" stroke="#ffd166" stroke-width="4" stroke-dasharray="4 7" stroke-linecap="round"/>
  <g class="hrball"><circle cx="184" cy="34" r="13" fill="#fff" stroke="#ddd"/><path d="M176 26 q6 8 0 16 M192 26 q-6 8 0 16" stroke="#e4002b" stroke-width="2" fill="none"/></g>
  <g transform="rotate(-38 46 120)"><rect x="40" y="70" width="12" height="62" rx="6" fill="#b5651d"/><rect x="42" y="124" width="8" height="12" rx="3" fill="#5a3410"/></g>
  <text x="150" y="62" font-family="Jua" font-size="16" fill="#e4002b" class="hrtxt">HOME RUN!</text></svg>`;
}
/** ===== 첫 화면 (영단어 저금통과 같은 짜임: 그림·이름·아이 카드 세로·부모 버튼, 논술홈런은 야구 홈런 꾸밈) ===== */
function renderProfiles() {
  const C = STATE.homeCards || {};
  const card = p => {
    const c = C[p.id], off = p.status === 'paused', L = lvInfo(p.writingLevel);
    const sub = [p.grade, `${L.icon} ${L.name}`, c ? `누적 ${c.total}편` : '', c && c.streak ? `${c.streak}일 연속 🔥` : ''].filter(Boolean).join(' · ');
    const badge = off ? `<span class="hbdg off">준비 중${CONFIG.DEMO ? ' · 체험 가능' : ''}</span>`
      : c && c.today ? '<span class="hbdg on">오늘 ✍️ ✓</span>' : c ? `<span class="hbdg">이번 주 ${c.week}/${c.goal}</span>` : '';
    return `<button class="hcard ${off ? 'off' : ''}" data-act="pickProfile" data-id="${p.id}" style="--c:${esc(p.color || '#e4002b')}">
      <span class="hav">${face(p, 60)}</span><span class="hinfo"><span class="display hname">${esc(p.nickname)}</span><span class="hsub">${esc(sub)}</span></span>${badge}</button>`;
  };
  return `<main class="homeW"><div class="hin">
    <div class="htools"><button class="kit-btn" data-act="themeOpen" aria-label="화면 밝기(테마)">${themeIcon()}</button><button class="kit-btn" data-act="lockApp" aria-label="잠그기">🔒</button></div>
    ${homerunArt()}
    <h1 class="htitle display">논술홈런</h1><p class="htag">오늘 한 편, 홈런 쳐 볼까? 누가 칠 차례?</p>
    <div class="hlist">${STATE.profiles.map(card).join('')}</div>
    <button class="hparent" data-act="pickParent">👨‍👩‍👧 부모 모드 (아빠 · 엄마)</button>
    <p class="hfoot">${CONFIG.DEMO ? '체험판 · 가짜 데이터 · 아이 숫자 비밀번호는 1234' : '아이는 처음 들어갈 때 숫자 4자리를 직접 정해요'} · 챙김이 · 영단어 저금통과 같은 ⭐ 별 지갑</p>
  </div></main>`;
}

/** ===== 숫자 비밀번호(PIN) / 부모 비밀번호 ===== */
function renderPin(p, typed, msg, stage) {
  const dots = [0, 1, 2, 3].map(i => `<i class="${i < typed.length ? 'on' : ''}"></i>`).join('');
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'ok'].map(k =>
    k === 'back' ? '<button class="key" data-act="pinKey" data-k="back" aria-label="지우기">⌫</button>'
      : k === 'ok' ? '<button class="key" data-act="backToProfiles" aria-label="취소">취소</button>'
        : `<button class="key" data-act="pinKey" data-k="${k}">${k}</button>`).join('');
  return `<div class="lock"><div class="lock-card">
    <div class="pf-emoji big">${face(p, 76)}</div><h2 class="display">${esc(p.nickname)}</h2>
    <p class="sub">${stage === 'new' ? '처음이에요! 나만의 숫자 4자리를 정해요' : stage === 'confirm' ? '한 번 더 눌러 주세요' : '숫자 4자리'}</p><div class="pin-dots">${dots}</div>
    <p class="err" role="alert">${esc(msg)}</p><div class="keypad">${keys}</div>
  </div></div>`;
}
function renderParentLogin(msg) {
  const ps = STATE.parents || []; const pick = ps.find(x => x.id === STATE.parentPick) || null;
  const who = ps.length ? `<div class="who-pick" role="group" aria-label="누가 들어와요?">${ps.map(x => `<button type="button" class="who-btn ${pick && pick.id === x.id ? 'on' : ''}" data-act="pickParentWho" data-id="${x.id}"><span>${esc(x.emoji)}</span><b>${esc(x.name)}</b></button>`).join('')}</div>` : '';
  return `<div class="lock"><div class="lock-card">
    <div class="pf-emoji big">${pick ? esc(pick.emoji) : '🧑‍🏫'}</div><h2 class="display">${pick ? esc(pick.name) + ' 부모 모드' : '부모 모드'}</h2>
    <p class="sub">${ps.length ? '누가 들어와요? 고르고 비밀번호를 넣어요' : '공용 아이패드라서 매번 확인해요'}</p>${who}
    <form id="parentForm" class="stack-form"><input id="ppw" class="input" type="password" placeholder="${pick ? esc(pick.name) + ' 비밀번호' : '부모 비밀번호'}" required minlength="4" ${ps.length && !pick ? 'disabled' : ''}>
    <p class="err" role="alert">${esc(msg)}</p>
    <button class="btn btn-main wide" type="submit" ${ps.length && !pick ? 'disabled' : ''}>들어가기</button>
    <button class="btn btn-ghost wide" type="button" data-act="backToProfiles">취소</button></form>
    ${pick && !pick.ownPw && !CONFIG.DEMO ? `<p class="sub small">${esc(pick.name)} 전용 비밀번호를 아직 안 만들었어요. 지금은 원래 부모 비밀번호로 들어가요.</p>` : ''}
  </div></div>`;
}

/** ===== 아이 화면 틀: 위 머리 + 아래 탭 ===== */
function renderKidShell(p, inner) {
  const tabs = [['home', '🏠', '홈'], ['list', '📒', '내 글'], ['read', '📚', '독서'], ['shop', '🏪', '상점'], ['badges', '🏅', '뱃지'], ['growth', '📈', '성장']]
    .map(([k, i, n]) => `<button class="tab ${STATE.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}" aria-label="${n}"><span>${i}</span><small>${n}</small></button>`).join('');
  return `<header class="kid-top" style="--c:${p.color}"><div class="wrap top">
      <div class="brand"><span class="ball sm" aria-hidden="true"></span><b class="display">논술홈런</b></div>
      <div class="top-r">${kitIcons(false)}<button class="pts" data-act="shopKit" title="⭐ 별점수 (세 앱 같은 지갑) · 눌러서 우리집 상점">⭐ ${p.points.toLocaleString()}점 🛒</button>
      <button class="btn btn-ghost who" data-act="backToProfiles">${face(p, 24)} ${esc(p.nickname)} · 나가기</button></div></div></header>
    ${p.status === 'paused' ? '<div class="wrap"><p class="demo-note">이 프로필은 아직 "준비 중"이에요. 부모님 화면에서 시작을 누르면 정식으로 시작해요.</p></div>' : ''}
    <main class="wrap pad">${inner}</main>
    <nav class="tabs">${tabs}</nav>`;
}

/** 위쪽 작은 아이콘 (공용 family-kit.js): ❓/📖 사용법 · 🕐 큰 시계 · ⏱ 초시계(도는 중이면 반짝) */
function kitIcons(isParent) {
  const run = window.FamilyKit && FamilyKit.timerRunning && FamilyKit.timerRunning() ? ' running' : '';
  return `<span class="kit-row"><button class="kit-btn" data-act="kitGuide" aria-label="${isParent ? '부모 가이드' : '사용법'}">${isParent ? '📖' : '❓'}</button>`
    + `<button class="kit-btn" data-act="kitClock" aria-label="큰 시계">🕐</button>`
    + (isParent ? '' : `<button class="kit-btn${run}" data-act="kitTimer" aria-label="초시계">⏱</button>`)
    + `<button class="kit-btn" data-act="themeOpen" aria-label="화면 밝기(테마)">${themeIcon()}</button></span>`;
}
/** v1.7 테마 고르기 창 */
function themeIcon() { const m = themePref().mode; return m === 'light' ? '☀️' : m === 'dark' ? '🌙' : m === 'time' ? '🕖' : '🌓'; }
function renderTheme() {
  const t = themePref(); const hours = (sel) => Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === sel ? 'selected' : ''}>${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시</option>`).join('');
  return `<div class="modal-bg" data-act="closeModalBg"><div class="modal" role="dialog" aria-label="화면 테마">
    <div class="row-sb"><h2 class="display">화면 테마</h2><button class="btn btn-ghost sm" data-act="closeModal" aria-label="닫기">✕</button></div>
    <p class="sub small">이 기기에만 저장돼요. 지금: ${document.documentElement.dataset.theme === 'light' || (!document.documentElement.dataset.theme && !matchMedia('(prefers-color-scheme: dark)').matches) ? '☀️ 밝게' : '🌙 어둡게'}</p>
    <div class="theme-list">${THEME_MODES.map(([k, n, d]) => `<button class="theme-opt ${t.mode === k ? 'on' : ''}" data-act="themeSet" data-mode="${k}"><b>${n}</b><span class="sub small">${d}</span></button>`).join('')}</div>
    ${t.mode === 'time' ? `<div class="grid2" style="margin-top:12px"><label class="lbl">☀️ 밝아지는 시각<select class="input" data-change="themeDay">${hours(t.day)}</select></label>
      <label class="lbl">🌙 어두워지는 시각<select class="input" data-change="themeNight">${hours(t.night)}</select></label></div>` : ''}
  </div></div>`;
}

/** ===== 그림: 야구장 다이아몬드 위 내 단계 ===== */
function renderDiamond(p) {
  const st = [
    { lv: 1, x: 118, y: 250, lx: 118, ly: 282 }, { lv: 2, x: 270, y: 140, lx: 300, ly: 172 },
    { lv: 3, x: 215, y: 85, lx: 262, ly: 70 }, { lv: 4, x: 160, y: 30, lx: 160, ly: 12 },
    { lv: 5, x: 50, y: 140, lx: 22, ly: 172 }, { lv: 6, x: 202, y: 250, lx: 205, ly: 282 }];
  const cur = p.writingLevel;
  const dots = st.map(s => {
    const L = lvInfo(s.lv); const done = s.lv < cur, now = s.lv === cur;
    return `<g class="st ${done ? 'done' : ''} ${now ? 'now' : ''}">
      <circle cx="${s.x}" cy="${s.y}" r="${now ? 20 : 13}"></circle>
      <text x="${s.x}" y="${s.y + (now ? 7 : 5)}" class="st-i">${now ? p.emoji : done ? '✓' : L.icon}</text>
      <text x="${s.lx}" y="${s.ly}" class="st-l">${L.name}</text></g>`;
  }).join('');
  return `<svg class="diamond" viewBox="-10 -10 340 305" role="img" aria-label="글쓰기 단계 ${cur} ${lvInfo(cur).name}">
    <path class="grass" d="M160 -2 L328 150 L160 270 L-8 150 Z"></path>
    <path class="dirt" d="M160 30 L270 140 L160 250 L50 140 Z"></path>
    <path class="line" d="M160 250 L270 140 L160 30 L50 140 Z"></path>
    <rect x="152" y="132" width="16" height="16" class="mound" transform="rotate(45 160 140)"></rect>
    <path class="plate" d="M150 244 h20 v8 l-10 8 l-10 -8 Z"></path>${dots}</svg>`;
}

/** ===== 홈 ===== */
function renderKidHome(p) {
  const w = weekInfo(p.id); const L = lvInfo(p.writingLevel);
  const next = nextBadge(p.id); const st = seasonInfo(p.id);
  const unseen = commentsForKid(p.id).filter(c => !c.seen).length;
  const owned = Shop.owned(STATE.db, p.id).length;
  const reading = (STATE.db.reading || []).filter(r => r.profileId === p.id && r.status === 'reading');
  const pend = weekPendingOf(p.id); const tc = todayCountOf(p.id); const full = tc >= DAILY_MAX;
  const draft = loadDraft(p.id);
  const weekDots = Array.from({ length: Math.max(p.goal, w.count + pend) }, (_, i) => `<i class="${i < w.count ? 'on' : i < w.count + pend ? 'half' : ''}" title="${i < w.count ? '인정' : i < w.count + pend ? '확인 기다림' : ''}"></i>`).join('');
  const cards = STATE.topicCards.map(id => {
    const t = topicById(id); const c = catOf(t);
    return `<button class="topic" data-act="startWrite" data-id="${t.id}" ${full ? 'disabled' : ''}><span class="t-cat">${c.emoji} ${c.name}</span><b>${esc(t.q)}</b><span class="t-go">이 주제로 쓰기 →</span></button>`;
  }).join('');
  return `<section class="home-grid">
    <div class="card field">
      <p class="eyebrow">지금 내 단계</p>
      <h2 class="display">${L.icon} Lv.${L.lv} ${L.name}</h2>
      <p class="sub">${L.desc} · ${L.min}~${L.max}자</p>
      ${renderDiamond(p)}
      <div class="week"><span>이번 주</span><span class="week-dots">${weekDots}</span><b>${w.count}/${p.goal}편</b>${pend ? `<span class="sub small">+${pend} 확인 중</span>` : ''}</div>
      <p class="sub small">🔥 ${st.cur}주 연속 · 휴식권 ${st.restLeft}장 남음</p>
    </div>
    <div class="col">
      ${draft ? `<button class="card resume" data-act="resumeDraft">✏️ 쓰다 만 글이 있어요 <b>이어 쓰기 →</b></button>` : ''}
      <div class="card">
        <div class="row-sb"><h3>${full ? `오늘 ${DAILY_MAX}편 완료! 🎉 내일 또 만나요` : tc ? `오늘 ${tc}편 썼어요 · ${DAILY_MAX - tc}편 더 쓸 수 있어요` : '오늘의 타석 · 주제 고르기'}</h3>
        <button class="btn btn-ghost sm" data-act="reroll" ${STATE.rerollLeft ? '' : 'disabled'}>🔄 다시 뽑기 (${STATE.rerollLeft})</button></div>
        <div class="topics">${cards}</div>
      </div>
      ${renderNextReward(p, st)}
      ${renderHomeExtras(p, reading)}
      ${next ? `<div class="card"><div class="row-sb"><span>다음 뱃지 <b>${next.b.emoji} ${next.b.name}</b></span><span class="sub">${next.left}</span></div>${bar(next.pct, 'gold')}</div>` : ''}
      <div class="mini-row">
        <button class="card mini" data-act="tab" data-tab="list">💬 부모님 댓글 <b>${unseen}</b>개 새로</button>
        <button class="card mini" data-act="tab" data-tab="shop">🎟️ 내 쿠폰 <b>${owned}</b>장</button>
      </div>
    </div></section>`;
}

/** 홈 "다음 보너스까지" 카드: 누적·연속·MVP 세 줄 (모두 ⭐ 점수로 받아 상점에서 사요) */
function renderNextReward(p, st) {
  const s = st.season;
  if (!st.started) return `<div class="card"><p>📅 <b>${esc(s.name)}</b>은 ${fmtDate(s.start)}에 시작해요.</p></div>`;
  if (st.ended) return `<div class="card"><p>🏁 <b>${esc(s.name)}</b>이 끝났어요. 남은 점수에 저축 이자가 붙어요!</p></div>`;
  const prev = st.nextCount.at - COUNT_EVERY; const weekLeft = Math.max(0, p.goal - st.thisWeek.n);
  return `<div class="card reward">
    <div class="row-sb"><h3>⭐ 다음 보너스까지</h3><span class="sub small">${esc(s.name)} · ${fmtDate(s.end)}까지</span></div>
    <div class="rw"><span>🎯 이번 주 <b>${st.thisWeek.n}/${p.goal}편</b></span><span class="sub small">${weekLeft ? `${weekLeft}편 더 → +${withMult(p, POINTS.weekGoal)}점` : '주 목표 달성! 🎉'}</span>${bar(st.thisWeek.n / p.goal * 100, 'ok')}</div>
    <div class="rw"><span>📚 누적 <b>${st.count}편</b></span><span class="sub small">${st.nextCount.left}편 더 → +${withMult(p, BONUS.count)}점</span>${bar((st.count - prev) / COUNT_EVERY * 100, 'gold')}</div>
    ${st.nextStreak ? `<div class="rw"><span>🔥 연속 <b>${st.cur}주</b></span><span class="sub small">${st.nextStreak.label} → +${withMult(p, st.nextStreak.pts)}점</span>${bar(st.cur / st.nextStreak.at * 100)}</div>` : ''}
    <div class="rw"><span>🏆 시즌 MVP</span><span class="sub small">${st.finalOk ? '달성! +' + withMult(p, BONUS.mvp) + '점' : `누적 ${Math.min(st.count, st.need)}/${st.need}편 · 목표 ${Math.min(st.goalWeeks, s.finalWeeks)}/${s.finalWeeks}주 → +${withMult(p, BONUS.mvp)}점`}</span>
      ${st.finalOk ? '' : bar(st.finalPct, 'ok')}</div>
    <p class="sub small">부모님이 글을 확인(인정)하면 점수가 들어와요.${(p.multiplier || 1) !== 1 ? ` 내 점수는 ×${p.multiplier}배!` : ''}</p></div>`;
}
/** 홈: 읽는 책 + 상점 목표 */
function renderHomeExtras(p, reading) {
  const g = Shop.goal(STATE.db, p.id); const can = Shop.spendable(STATE.db, p.id);
  const r = reading[0]; const b = r ? Read.book(STATE.db, r.bookId) : null;
  return `<div class="mini-row">
    <button class="card mini" data-act="tab" data-tab="read">${r ? `${esc(b.emoji)} <b>${esc(b.title)}</b><br><span class="sub small">${r.page}/${b.pages}쪽 읽는 중</span>${bar(r.page / b.pages * 100, 'ok')}` : '📚 읽을 책 고르기<br><span class="sub small">다 읽으면 🍪 간식 5,000원</span>'}</button>
    <button class="card mini" data-act="tab" data-tab="shop">🏪 ${g ? `<b>${esc(g.emoji)} ${esc(g.title)}</b>까지<br><span class="sub small">${g.cost - can}점 더 모으면 돼요</span>${bar(can / g.cost * 100, 'gold')}` : '<b>우리집 상점</b><br><span class="sub small">사고 싶은 걸 골라 봐요</span>'}</button>
  </div>`;
}

/** ===== 쓰기 + AI 코치 ===== */
function renderWrite(p) {
  const W = STATE.write; const t = topicById(W.topicId); const L = lvInfo(W.level);
  const last = W.drafts[W.drafts.length - 1];
  const locked = W.step === 'coach';
  const fields = L.parts.map(pt => {
    const ok = last && last.checks[pt.key];
    return `<label class="part"><span class="part-h"><b>${pt.label}</b>${last && pt.key in last.checks ? `<span>${ok ? '✅' : '⬜'}</span>` : ''}<span class="sub small">${esc(pt.help)}</span></span>
      <textarea class="paper ${pt.big ? 'big' : ''}" data-part="${pt.key}" placeholder="${esc(pt.ph)}" ${locked ? 'readonly' : ''} rows="${pt.big ? 6 : 2}">${esc(W.parts[pt.key] || '')}</textarea></label>`;
  }).join('');
  const coach = W.loading ? `<div class="card coach"><p class="thinking">🧢 코치가 글을 읽고 있어요<span>.</span><span>.</span><span>.</span></p></div>`
    : locked && last ? renderCoach(last, W) : '';
  return `<div class="write">
    <div class="row-sb"><button class="btn btn-ghost sm" data-act="leaveWrite">← 저장하고 나가기</button><span class="chip" style="background:${p.color}">${L.icon} Lv.${L.lv} ${L.name}</span></div>
    <div class="q-card"><span class="t-cat">${catOf(t).emoji} ${catOf(t).name}</span><h2 class="display q">${esc(t.q)}</h2>
      ${W.drafts.length ? `<p class="sub small">${W.drafts.length}번째 판 · 고쳐 쓰기는 ${Math.max(0, 3 - W.drafts.length)}번 남음</p>` : ''}</div>
    ${W.level === 1 ? '<p class="tip">🎤 손이 아프면 키보드의 마이크 버튼을 누르고 말해도 돼요. 엄마·아빠가 받아 적어 줘도 좋아요.</p>' : ''}
    <div class="parts">${fields}</div>
    ${renderCount(W)}
    ${coach}
    ${!locked && !W.loading ? `<button class="btn btn-main wide big-btn" data-act="submitDraft">${W.drafts.length ? '고친 글 코치에게 보내기' : '코치에게 보내기'} ⚾</button>` : ''}
  </div>`;
}
/** 글자 수 막대 (입력할 때마다 이 부분만 다시 그림 → 입력 칸 커서가 안 튐) */
function renderCount(W) {
  const L = lvInfo(W.level);
  const total = L.parts.reduce((n, pt) => n + (W.parts[pt.key] || '').length, 0);
  const pct = total / L.min * 100;
  return `<div class="count" id="countBox"><span>${total}자</span>${bar(pct, pct >= 100 ? 'ok' : '')}<span class="sub">목표 ${L.min}~${L.max}자</span></div>`;
}
function renderCoach(d, W) {
  const L = lvInfo(W.level);
  const checks = Object.keys(d.checks).map(k => {
    const pt = L.parts.find(x => x.key === k); const ok = d.checks[k];
    return `<li class="${ok ? 'ok' : ''}">${ok ? '✅' : '⬜'} ${pt ? pt.label : k} ${ok ? '좋아요' : '조금 부족해요'}</li>`;
  }).join('');
  const canFix = W.drafts.length < 3;
  return `<div class="card coach" aria-live="polite">
    <h3>🧢 코치의 한마디</h3>
    ${checks ? `<ul class="checks">${checks}</ul>` : ''}
    ${d.hints.map(h => `<p class="hint">💡 ${esc(h)}</p>`).join('')}
    <p class="praise">👍 ${esc(d.praise)}</p>
    <p class="sub small">코치는 고쳐 주지 않아요. 힌트를 보고 직접 고치면 +3점!</p>
    <div class="btn-row">
      ${canFix ? '<button class="btn btn-main" data-act="rewrite">✏️ 고쳐 쓰기</button>' : ''}
      <button class="btn ${canFix ? 'btn-ghost' : 'btn-main'}" data-act="finishWrite">이대로 끝내기</button>
    </div></div>`;
}

/** 완료 창: 이제 점수·쿠폰은 부모님이 인정할 때 */
function renderCelebrate(r) {
  return `<div class="modal-bg"><div class="modal celebrate" role="dialog" aria-label="완료">
    <div class="stamp">안타!</div>
    <h2 class="display">오늘 ${r.todayCount}번째 타석 완료!</h2>
    <ul class="gain"><li>📮 부모님께 보냈어요. <b>확인(인정)</b>되면 ⭐ +${r.todayCount > 1 ? POINTS.more : POINTS.first}점${r.revised ? ' + 🔁 고쳐 쓰기 +3점' : ''}과 누적 1편이 올라가요.</li>
      <li>${r.todayCount >= r.max ? `오늘은 ${r.max}편 다 썼어요. 내일 또 만나요!` : `오늘 ${r.max - r.todayCount}편 더 쓸 수 있어요.`}</li></ul>
    <button class="btn btn-main wide" data-act="closeModal">좋아요!</button></div></div>`;
}
/** 새로 생긴 쿠폰 알림 창 (부모님이 사기를 승인했거나, 책 다 읽음 쿠폰) */
function renderNewCoupons(list) {
  return `<div class="modal-bg"><div class="modal celebrate" role="dialog" aria-label="쿠폰 도착">
    <div class="stamp">쿠폰!</div><h2 class="display">쿠폰이 도착했어요</h2>
    <ul class="gain">${list.map(c => `<li class="cp">🎟️ <b>${esc(c.emoji)} ${esc(c.title)}</b> <span class="sub small">${orderFrom(c)}</span></li>`).join('')}</ul>
    <button class="btn btn-main wide" data-act="goWallet">쿠폰 지갑 보기</button></div></div>`;
}
function orderFrom(o) { return o.kind === 'book' ? `📚 책 다 읽음 ${esc(o.note)}` : o.kind === 'legacy' ? '예전 쿠폰' : o.kind === 'bundle' ? esc(o.note) : `⭐ ${o.cost.toLocaleString()}점으로 삼${o.note ? ' · ' + esc(o.note) : ''}`; }
const STATE_TAG = { pending: '<span class="tag">📮 확인 기다림</span>', done: '<span class="tag ok">✅ 인정</span>', rejected: '<span class="tag new">↩️ 다시 써 보자</span>', practice: '<span class="tag">연습</span>' };

/** ===== 내 글 ===== */
function renderList(p) {
  const list = STATE.db.writings.filter(w => w.profileId === p.id).sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length) return '<div class="empty card">아직 쓴 글이 없어요. 홈에서 첫 타석에 들어가 볼까요? ⚾</div>';
  return `<h2 class="display">내 글 모음</h2><div class="list">${list.map(w => {
    const fin = w.drafts[w.drafts.length - 1]; const c = w.comment;
    return `<button class="card item" data-act="openWriting" data-id="${w.id}">
      <span class="sub small">${fmtDate(w.date)} · ${lvInfo(w.level).icon} ${lvInfo(w.level).name}</span>
      <b>${esc(wq(w))}</b>
      <span class="item-f">${STATE_TAG[w.state] || ''}<span>${checkIcons(fin.checks)}</span>${w.revised ? '<span class="tag">🔁 고쳐 씀</span>' : ''}${c ? `<span class="tag ${c.seen ? '' : 'new'}">💬 ${c.seen ? '댓글' : '새 댓글'}</span>` : ''}</span></button>`;
  }).join('')}</div>`;
}
function renderWritingDetail(w, forParent) {
  const L = lvInfo(w.level); const first = w.drafts[0], fin = w.drafts[w.drafts.length - 1];
  const txt = d => L.parts.map(pt => `<p><b class="sub small">${pt.label}</b><br>${esc(d.parts[pt.key] || '')}</p>`).join('');
  const c = w.comment;
  let cm = '';
  if (c) cm = `<div class="card cmt"><p>💬 <b>${whoOf(c.by) || '부모님'}</b> ${esc(c.praise)}</p>${c.question ? `<p>❓ ${esc(c.question)}</p>` : ''}
    ${c.reply ? `<p class="reply">↳ ${esc(c.reply)}</p>` : (!forParent && c.question ? `<form id="replyForm" data-id="${w.id}" class="reply-f"><input class="input" id="replyText" placeholder="한 줄로 답하기 (+2점)" required maxlength="100"><button class="btn btn-main">보내기</button></form>` : '')}</div>`;
  else if (forParent) cm = `<form id="commentForm" data-id="${w.id}" class="stack-form card">
    <label class="lbl">칭찬 한 줄</label><input class="input" id="cPraise" required maxlength="80" placeholder="예) 예시가 진짜 경기 같았어">
    <label class="lbl">질문 하나 (선택)</label><input class="input" id="cQuestion" maxlength="80" placeholder="예) 그럼 스퀴즈 번트는 어떻게 생각해?">
    <button class="btn btn-main">댓글 남기기</button></form>`;
  return `<div class="modal-bg" data-act="closeModalBg"><div class="modal wide-m" role="dialog">
    <div class="row-sb"><span class="sub small">${fmtDate(w.date)} · ${L.icon} ${L.name} ${STATE_TAG[w.state] || ''}${w.confirmedBy && w.state !== 'pending' ? ' ' + whoTag(w.confirmedBy) : ''}</span><button class="btn btn-ghost sm" data-act="closeModal" aria-label="닫기">✕</button></div>
    <h2 class="display q">${esc(wq(w))}</h2>
    <div class="compare ${w.drafts.length > 1 ? 'two' : ''}">
      ${w.drafts.length > 1 ? `<div class="paper-box"><h4>처음 글 ${checkIcons(first.checks)}</h4>${txt(first)}</div>` : ''}
      <div class="paper-box final"><h4>${w.drafts.length > 1 ? '고친 글' : '내 글'} ${checkIcons(fin.checks)}</h4>${txt(fin)}</div>
    </div>
    ${fin.hints.length ? `<p class="hint">💡 코치 힌트: ${esc(fin.hints[0])}</p>` : ''}
    ${w.state === 'rejected' ? `<p class="hint">↩️ ${whoOf(w.confirmedBy) || '부모님'}: ${esc(w.rejectReason)} <span class="sub small">(새 글로 다시 도전!)</span></p>` : ''}
    ${forParent && (w.state === 'pending' || w.state === 'rejected') ? `<div class="card confirm-box"><h4>이 글을 인정할까요?</h4>
      <p class="sub small">인정하면 그날 첫 편 +${POINTS.first}점 · 2·3번째 +${POINTS.more}점${w.revised ? ' (+고쳐 쓰기 3점)' : ''}, 누적·연속에 들어가요.</p>
      <div class="btn-row"><button class="btn btn-main" data-act="confirmWriting" data-id="${w.id}">✅ 인정</button></div>
      ${w.state === 'pending' ? `<form id="rejectForm" data-id="${w.id}" class="reply-f"><input class="input" id="rejectText" required maxlength="60" placeholder="돌려보낼 이유 (아이에게 보여요)"><button class="btn btn-ghost">↩️ 다시 써 보자</button></form>` : ''}</div>` : ''}
    ${cm}</div></div>`;
}

/** ===== 뱃지 진열장 ===== */
function renderBadges(p) {
  const band = Calc.band(p); const bandName = ['초1~2', '초3~4', '초5~6'][band];
  const mine = BADGES.filter(b => STATE.db.badgeLog.some(x => x.profileId === p.id && x.badgeId === b.id)).length;
  return `<h2 class="display">뱃지 진열장 <span class="sub small">${mine}/${BADGES.length}개</span></h2>
    <p class="sub">잘 쓴 글보다 <b>빠지지 않고 쓴 것</b>에 주는 뱃지예요. ${bandName} 기준이에요. 뱃지 점수는 🏪 상점에서 써요!</p>` + BADGE_GROUPS.map(([group, icon]) => {
    const list = BADGES.filter(b => b.group === group);
    const got = list.filter(b => STATE.db.badgeLog.some(x => x.profileId === p.id && x.badgeId === b.id)).length;
    const items = list.map(b => {
      const g = STATE.db.badgeLog.find(x => x.profileId === p.id && x.badgeId === b.id);
      const pr = badgeProgress(p.id, b); const secret = b.hidden && !g;
      const cond = b.cond.replace('{n}', Calc.need(STATE.db, p.id, b).toLocaleString());
      return `<div class="badge ${g ? 'got' : ''}"><span class="b-emoji">${secret ? '❓' : b.emoji}</span><b>${secret ? '숨은 뱃지' : b.name}</b>
        <span class="sub small">${esc(cond)}</span>
        ${g ? `<span class="tag ok">${fmtDate(g.date)} 받음</span>` : `${bar(pr.pct, 'gold')}<span class="sub small">${pr.text}</span>`}</div>`;
    }).join('');
    return `<h3 class="tier">${icon} ${group} <span class="sub small">${got}/${list.length}</span></h3><div class="badge-grid">${items}</div>`;
  }).join('');
}

/** ===== 🏪 우리집 상점: 상품 / 내 쿠폰 / 별 은행 ===== */
const ORDER_LABEL = { requested: '부모님 승인 기다림', owned: '쓸 수 있음', useRequested: '쓰는 중 (부모님 확인)', used: '사용 완료', declined: '다음에 사요', cancelled: '취소함' };
function renderShop(p) {
  const db = STATE.db; const pts = p.points; const can = Shop.spendable(db, p.id); const saving = Shop.saving(db, p.id);
  const sub = STATE.shopTab || 'items';
  const subTabs = [['items', '🛒 상품'], ['wallet', `🎟️ 내 쿠폰 ${Shop.owned(db, p.id).length}`], ['bank', '🏦 별 은행']]
    .map(([k, n]) => `<button class="btn ${sub === k ? 'btn-main' : 'btn-ghost'} sm" data-act="shopTab" data-tab="${k}">${n}</button>`).join('');
  const head = `<h2 class="display">우리집 상점</h2>
    <div class="card bal"><div><span class="sub small">내 별점수</span><b class="big-num">⭐ ${pts.toLocaleString()}</b></div>
      <div class="sub small">쓸 수 있는 점수 <b>${can.toLocaleString()}</b>${can !== pts ? ` (승인 기다리는 ${(pts - can).toLocaleString()}점 빼고)` : ''}${saving ? `<br>🏦 적금에 <b>${saving.toLocaleString()}</b>점` : ''}<br>논술홈런 + 챙김이 점수를 함께 모아요</div></div>
    <div class="btn-row">${subTabs}</div>`;
  if (sub === 'wallet') return head + renderWallet(p);
  if (sub === 'bank') return head + renderBank(p, can);
  const mine = (db.orders || []).filter(o => o.profileId === p.id);
  const cats = Object.keys(SHOP_CATS).filter(c => c !== 'gift').map(cat => {
    const list = (db.shop || []).filter(x => x.category === cat); if (!list.length) return '';
    const items = list.map(x => {
      const boughtTheme = cat === 'theme' && mine.some(o => o.shopId === x.id && ['requested', 'owned', 'useRequested', 'used'].includes(o.status));
      const ok = can >= x.cost && !boughtTheme;
      return `<div class="item-s ${ok ? '' : 'dim'}"><span class="it-e">${esc(x.emoji)}</span><b>${esc(x.title)}</b><span class="cost">⭐ ${x.cost.toLocaleString()}</span>
        ${boughtTheme ? '<span class="tag ok">이미 있음</span>' : `<button class="btn ${ok ? 'btn-main' : 'btn-ghost'} sm" data-act="buy" data-id="${x.id}" ${ok ? '' : 'disabled'}>${ok ? '사기' : `${(x.cost - can).toLocaleString()}점 더`}</button>`}</div>`;
    }).join('');
    return `<h3 class="tier">${SHOP_CATS[cat].emoji} ${SHOP_CATS[cat].name} <span class="sub small">${SHOP_CATS[cat].note}</span></h3><div class="shop-grid">${items}</div>`;
  }).join('');
  return head + `<p class="sub small">사기는 언제든! 부모님이 승인하면 점수가 빠지고 쿠폰이 생겨요. 쿠폰은 <b>토·일요일</b>에 써요.</p>` + cats;
}
function renderWallet(p) {
  const list = (STATE.db.orders || []).filter(o => o.profileId === p.id).sort((a, b) => b.date.localeCompare(a.date));
  const live = list.filter(o => ['requested', 'owned', 'useRequested'].includes(o.status));
  const old = list.filter(o => !['requested', 'owned', 'useRequested'].includes(o.status)).slice(0, 8);
  const wk = Shop.isWeekend();
  const ticket = o => `<div class="ticket ${o.status === 'owned' ? 'owned' : o.status === 'requested' || o.status === 'useRequested' ? 'requested' : 'used'}"><div class="stub"><b>${esc(o.emoji)}</b></div>
    <div class="tk-body"><b>${esc(o.title)}</b><span class="sub small">${orderFrom(o)} · ${fmtDate(o.date)}${o.decidedBy && o.status !== 'declined' ? ' · ' + whoOf(o.decidedBy) + (o.kind === 'book' ? ' 확인' : ' 사 줌') : ''}${o.usedBy ? ' · ' + whoOf(o.usedBy) + ' 도장' : ''}</span>
      <span class="tag ${o.status === 'owned' ? 'ok' : ''}">${ORDER_LABEL[o.status] || o.status}</span>
      ${o.status === 'owned' ? `<button class="btn ${wk || CONFIG.DEMO ? 'btn-main' : 'btn-ghost'} sm" data-act="useCoupon" data-id="${o.id}">${wk ? '쿠폰 쓰기' : CONFIG.DEMO ? '쿠폰 쓰기 (체험판은 평일도)' : '주말에 쓸 수 있어요'}</button>${o.category === 'big' ? '<span class="sub small">🎡 방학에 쓰면 더 좋아요</span>' : ''}` : ''}
      ${o.status === 'requested' ? `<button class="btn btn-ghost sm" data-act="cancelOrder" data-id="${o.id}">사기 취소</button>` : ''}
      ${o.status === 'useRequested' ? `<button class="btn btn-ghost sm" data-act="cancelOrder" data-id="${o.id}">쓰기 취소</button>` : ''}</div></div>`;
  return (live.length ? `<div class="wallet">${live.map(ticket).join('')}</div>` : `<div class="empty card">아직 쿠폰이 없어요. 🛒 상품에서 사거나, 책을 다 읽으면 🍪 쿠폰이 와요!</div>`)
    + (old.length ? `<h3 class="tier">지난 쿠폰</h3><div class="wallet">${old.map(ticket).join('')}</div>` : '');
}
function renderBank(p, can) {
  const db = STATE.db; const plans = db.bankPlans || {};
  const mine = (db.savings || []).filter(v => v.profileId === p.id).sort((a, b) => b.start.localeCompare(a.start));
  const act = mine.filter(v => v.status === 'active'); const t = todayStr();
  const br = db.breakRate ?? 0.3;
  const card = v => { const pl = plans[v.plan] || { name: '적금' }; const days = Math.max(0, Math.round((new Date(v.end + 'T00:00') - new Date(t + 'T00:00')) / 864e5));
    const total = Math.round((new Date(v.end + 'T00:00') - new Date(v.start + 'T00:00')) / 864e5) || 1;
    const full = Math.round(v.amount * v.rate); const brk = Bank.breakInterest(v, br);
    if (v.status !== 'active') return `<div class="card sav"><div class="row-sb"><b>${esc(pl.name)}</b><span class="tag ${v.status === 'done' ? 'ok' : ''}">${v.status === 'done' ? `만기 ⭐${v.paid}` : `깸 ⭐${v.paid}`}</span></div>
      <p class="sub small">⭐ ${v.amount} 넣음 · ${fmtDate(v.start)} ~ ${fmtDate(v.end)}</p></div>`;
    return `<div class="card sav live"><div class="row-sb"><b>${esc(pl.name)}</b><span class="tag">D-${days}</span></div>
      <p class="live-num">⭐ <b data-live="${v.id}" data-amt="${v.amount}" data-rate="${v.rate}" data-start="${v.start}" data-end="${v.end}">${(v.amount + Bank.liveInterest(v)).toFixed(3)}</b></p>
      <p class="sub small">넣은 점수 ${v.amount} + 지금까지 쌓인 이자 <b class="plus" data-live-i="${v.id}">${Bank.liveInterest(v).toFixed(3)}</b> · 1초마다 늘어나요</p>
      ${bar((total - days) / total * 100, 'gold')}
      <div class="sav-grid"><div><span class="sub small">🎉 만기 ${fmtDate(v.end)}</span><b>⭐ ${v.amount + full}</b><span class="sub small">이자 +${full} (${Math.round(v.rate * 100)}%)</span></div>
        <div><span class="sub small">😢 지금 깨면</span><b>⭐ ${v.amount + brk}</b><span class="sub small">이자 +${brk} (${Math.round(br * 100)}%만)</span></div></div>
      <button class="btn btn-ghost sm" data-act="bankBreak" data-id="${v.id}">깨기</button></div>`; };
  const opts = Object.keys(plans).map(k => `<option value="${k}">${esc(plans[k].name)} · +${Math.round(plans[k].rate * 100)}% · ${plans[k].min}점부터</option>`).join('');
  return `<p class="sub">점수를 적금에 넣어 두면 기간이 끝날 때 이자가 붙어서 돌아와요. 중간에 깨면 그때까지 쌓인 이자의 30%만 받아요. 시즌이 끝나면 남은 점수에 <b>5% 이자</b>(최대 200점)도 붙어요.</p>
    ${act.length < 2 ? `<form id="bankForm" class="card stack-form"><h3>🐣 적금 들기 <span class="sub small">한 번에 2개까지</span></h3>
      <select id="bPlan" class="input">${opts}</select>
      <input id="bAmt" class="input" type="number" min="100" step="10" max="${Math.max(0, can)}" placeholder="넣을 점수 (지금 쓸 수 있는 ${can}점)" required>
      <button class="btn btn-main">적금 넣기</button></form>` : '<p class="sub small">적금 2개를 하고 있어요. 하나가 끝나면 또 들 수 있어요.</p>'}
    <div class="growth">${mine.slice(0, 6).map(card).join('') || '<div class="empty card">아직 적금이 없어요.</div>'}</div>`;
}

/** ===== 📚 독서 기록 ===== */
const READ_LABEL = { reading: '읽는 중', finishing: '부모님 확인 기다림', done: '다 읽음 ✅', dropped: '그만 읽음' };
function renderReading(p) {
  const db = STATE.db; const st = Read.stats(db, p.id);
  const mine = (db.reading || []).filter(r => r.profileId === p.id);
  const now = mine.filter(r => r.status === 'reading' || r.status === 'finishing');
  const nowIds = now.map(r => r.bookId);
  const shelf = (db.books || []).filter(b => b.status === 'ok' && !nowIds.includes(b.id));
  const reqs = (db.books || []).filter(b => b.status === 'requested' && b.by === 'child:' + p.id);
  const done = mine.filter(r => r.status === 'done').sort((a, b) => b.end.localeCompare(a.end));
  const max7 = Math.max(10, ...st.last7.map(d => d.pages));
  const chart = st.last7.map(d => `<div class="hb"><span>${fmtDate(d.date).replace(/^\d+월 /, '')}</span>${bar(d.pages / max7 * 100, 'ok')}<b>${d.pages}쪽</b></div>`).join('');
  const nowCard = r => { const b = Read.book(db, r.bookId); const pct = b.pages ? r.page / b.pages * 100 : 0; const full = r.page >= b.pages;
    return `<div class="card book-now"><div class="row-sb"><b>${esc(b.emoji)} ${esc(b.title)}</b><span class="tag ${r.status === 'finishing' ? '' : 'ok'}">${READ_LABEL[r.status]}</span></div>
      <p class="sub small">${esc(b.author || '')} · ${fmtDate(r.start)}부터</p>
      <div class="row-sb"><span><b>${r.page}</b>/${b.pages}쪽</span><span class="sub small">${Math.round(pct)}%</span></div>${bar(pct, 'ok')}
      ${r.status === 'reading' && !full ? `<form class="reply-f" data-read="${r.id}"><input class="input" type="number" inputmode="numeric" name="page" min="${r.page + 1}" max="${b.pages}" placeholder="오늘 몇 쪽까지 읽었어?" required><button class="btn btn-main">기록</button></form>
        <button class="btn btn-ghost sm" data-act="readDrop" data-id="${r.id}">그만 읽기</button>` : ''}
      ${r.status === 'reading' && full ? `<form class="stack-form" data-finish="${r.id}"><label class="lbl">🎉 다 읽었어요! 느낀 점 한두 줄 (10자 이상)</label><textarea class="paper" name="feeling" rows="2" maxlength="300" required></textarea><button class="btn btn-main">부모님께 다 읽었다고 알리기</button></form>` : ''}
      ${r.status === 'finishing' ? `<p class="sub small">💬 ${esc(r.feeling)}</p><p class="sub small">부모님이 확인하면 🍪 간식 5,000원 쿠폰이 와요!</p>` : ''}</div>`; };
  return `<h2 class="display">나의 독서 기록</h2>
    <div class="read-stats">
      <div class="card"><span class="sub small">오늘</span><b class="big-num">${st.today}<small>쪽</small></b></div>
      <div class="card"><span class="sub small">이번 주</span><b class="big-num">${st.week}<small>쪽</small></b></div>
      <div class="card"><span class="sub small">이번 달</span><b class="big-num">${st.month}<small>쪽</small></b></div>
      <div class="card"><span class="sub small">이번 달 · ${st.termName} · 올해</span><b class="big-num">${st.booksMonth}·${st.booksTerm}·${st.booksYear}<small>권</small></b></div>
    </div>
    <h3 class="tier">📖 읽는 중 <span class="sub small">한 번에 3권까지 · 하루 150쪽까지 기록</span></h3>
    ${now.length ? `<div class="growth">${now.map(nowCard).join('')}</div>` : '<div class="empty card">읽는 책이 없어요. 아래 책장에서 골라 봐요!</div>'}
    <div class="card"><h3>최근 7일 읽은 쪽</h3>${chart}</div>
    <h3 class="tier">📚 우리집 책장 <span class="sub small">부모님이 고른 책 · 다 읽으면 🍪 간식 5,000원</span></h3>
    ${shelf.length ? `<div class="shop-grid">${shelf.map(b => `<div class="item-s"><span class="it-e">${esc(b.emoji)}</span><b>${esc(b.title)}</b><span class="sub small">${esc(b.author || '')} · ${b.pages}쪽${b.grade ? ' · ' + esc(b.grade) : ''}</span>
      <button class="btn btn-main sm" data-act="readStart" data-id="${b.id}" ${now.length >= 3 ? 'disabled' : ''}>읽기 시작</button></div>`).join('')}</div>` : '<div class="empty card">책장이 비었어요. 부모님께 책을 추천해 달라고 하거나 아래에서 신청해요.</div>'}
    <form id="bookReqForm" class="card stack-form"><h3>🙋 읽고 싶은 책 신청 <span class="sub small">부모님이 승인하면 책장에 들어가요</span></h3>
      <div class="grid2"><label>책 제목<input id="rqTitle" class="input" maxlength="40" required></label><label>전체 쪽수<input id="rqPages" class="input" type="number" min="10" max="2000" required></label></div>
      <label>지은이 (몰라도 돼요)<input id="rqAuthor" class="input" maxlength="30"></label><button class="btn btn-ghost">신청하기</button>
      ${reqs.length ? `<p class="sub small">기다리는 중: ${reqs.map(b => esc(b.title)).join(', ')}</p>` : ''}</form>
    ${done.length ? `<h3 class="tier">✅ 다 읽은 책 <span class="sub small">모두 ${st.booksAll}권</span></h3><div class="list">${done.map(r => { const b = Read.book(db, r.bookId);
      return `<div class="card item"><span class="sub small">${fmtDate(r.start)} ~ ${fmtDate(r.end)} · ${b.pages}쪽</span><b>${esc(b.emoji)} ${esc(b.title)}</b><span class="sub small">💬 ${esc(r.feeling)}${r.confirmedBy ? ' · ✅ ' + whoOf(r.confirmedBy) + ' 확인' : ''}</span></div>`; }).join('')}</div>` : ''}`;
}

/** ===== 성장 그래프 (남이 아니라 지난주의 나와 비교) ===== */
function renderGrowth(p) {
  const toggle = `<div class="btn-row">${[['grow', '📈 나의 성장'], ['hist', '🏆 시즌 기록실']].map(([k, n]) => `<button class="btn ${(STATE.growTab || 'grow') === k ? 'btn-main' : 'btn-ghost'} sm" data-act="growTab" data-tab="${k}">${n}</button>`).join('')}</div>`;
  if (STATE.growTab === 'hist') return toggle + renderHistory(p, false);
  return toggle + renderGrowthBody(p);
}
function renderGrowthBody(p) {
  const g = growthStats(p.id);
  const cal = g.days.map(d => `<i class="${d.done ? 'on' : ''} ${d.today ? 'today' : ''}" title="${d.date}">${d.done ? '⚾' : ''}</i>`).join('');
  const rows = (key, unit, max) => g.weeks.map(w => `<div class="hb"><span>${w.label}</span>${bar(w[key] / max * 100, key === 'count' && w.count >= p.goal ? 'ok' : '')}<b>${w[key]}${unit}</b></div>`).join('');
  const conn = CONNECTORS.map(c => `<span class="tag ${g.connectors.includes(c) ? 'ok' : 'off'}">${c}</span>`).join('');
  return `<h2 class="display">나의 성장 기록</h2><p class="sub">지난주의 나와 비교해요. 다른 사람과 비교하지 않아요.</p>
    <div class="growth">
      <div class="card"><h3>꾸준함 달력 <span class="sub small">최근 4주</span></h3><div class="cal-h">${'월화수목금토일'.split('').map(x => `<span>${x}</span>`).join('')}</div><div class="cal">${cal}</div>
        <p>이번 달 <b>${g.monthDays}일</b> 타석에 섰어요</p></div>
      <div class="card"><h3>주마다 쓴 글 <span class="sub small">목표 ${p.goal}편</span></h3>${rows('count', '편', Math.max(p.goal, 5))}</div>
      ${p.writingLevel > 1 ? `<div class="card"><h3>뼈대 완성률 <span class="sub small">체크를 모두 통과한 글</span></h3>${rows('skeleton', '%', 100)}</div>` : ''}
      <div class="card"><h3>평균 글자 수</h3>${rows('avgChars', '자', Math.max(lvInfo(p.writingLevel).max, 1))}</div>
      <div class="card"><h3>힌트 받고 스스로 고친 횟수</h3><p class="big-num">${g.improved}<small>번</small></p><p class="sub small">고쳐서 체크가 늘어난 글 기준</p></div>
      ${p.writingLevel > 1 ? `<div class="card"><h3>내가 쓴 연결어 <span class="sub small">${g.connectors.length}/${CONNECTORS.length}종</span></h3><div class="tags">${conn}</div></div>` : ''}
    </div>`;
}

/** ===== v1.4 🏆 시즌 기록실: 시즌을 골라 요약·뱃지·구매·점수 내역 보기 (아이·부모 같은 화면) ===== */
function renderHistory(p, forParent) {
  const db = STATE.db; const list = History.seasons(db);
  const s = list.find(x => x.id === STATE.histSeason) || list[0];
  const H = STATE.hist; const key = `${p.id}|${s.start}|${s.end}`;
  STATE.histWant = { key, pid: p.id, start: s.start, end: s.end, parent: forParent };   // render() 뒤에 app.js가 점수 내역을 불러옴
  const ready = H && H.key === key && !H.loading;
  const sum = History.summary(db, p.id, s, ready ? H.points : null); const st = sum.st;
  const opts = list.map(x => `<option value="${esc(x.id)}" ${x.id === s.id ? 'selected' : ''}>${x.current ? '이번 시즌 · ' : ''}${esc(x.name)} (${x.start.slice(2).replace(/-/g, '.')}~${x.end.slice(2).replace(/-/g, '.')})</option>`).join('');
  const tile = (label, val, unit = '') => `<div class="card"><span class="sub small">${label}</span><b class="big-num">${val}<small>${unit}</small></b></div>`;
  const f = STATE.histFilter || 'all';
  const pts = ready ? H.points.filter(r => f === 'all' || (f === 'earn' ? r.delta > 0 && r.reason !== 'bank' : f === 'spend' ? r.reason === 'shop' : r.reason === 'bank')) : [];
  const ptRows = pts.slice(0, STATE.histMore ? 1000 : 30).map(r => `<div class="pt-row"><span class="sub small">${r.date.slice(5).replace('-', '/')}</span><span>${History.REASON[r.reason] || esc(r.reason)} <span class="sub small">${esc(r.memo)}</span>${r.by ? ' ' + whoTag(r.by) : ''}</span><b class="${r.delta > 0 ? 'plus' : 'minus'}">${r.delta > 0 ? '+' : ''}${r.delta.toLocaleString()}</b></div>`).join('');
  const byRows = Object.keys(sum.by).sort((a, b) => sum.by[b] - sum.by[a]).map(k => `<span class="tag">${History.REASON[k] || esc(k)} ${sum.by[k].toLocaleString()}</span>`).join('');
  return `<h2 class="display">🏆 시즌 기록실</h2>
    <label class="lbl">시즌 고르기<select class="input" data-change="histSeason">${opts}</select></label>
    <p class="sub small">${esc(s.name)} · ${fmtDate(s.start)} ~ ${fmtDate(s.end)}${sum.kid.grade ? ` · 그때 ${esc(sum.kid.grade)} Lv.${sum.kid.level}` : ''}${s.current ? ' · 진행 중' : ''}</p>
    <div class="read-stats">
      ${tile('인정받은 글', st.count, '편')}${tile('최고 연속', st.best, '주')}${tile('목표 달성', st.goalWeeks, '주')}${tile('MVP', st.finalOk ? '🏆' : '–')}
      ${tile('번 점수', ready ? sum.earned.toLocaleString() : '…', '점')}${tile('쓴 점수', ready ? sum.spent.toLocaleString() : '…', '점')}${tile('다 읽은 책', sum.books.length, '권')}${tile('새 뱃지', sum.badges.length, '개')}
    </div>
    ${ready && byRows ? `<p class="tags">${byRows}${sum.bank ? `<span class="tag">🏦 은행 ${sum.bank > 0 ? '+' : ''}${sum.bank.toLocaleString()}</span>` : ''}</p>` : ''}
    <div class="growth">
      <div class="card"><h3>🏅 받은 뱃지 <span class="sub small">${sum.badges.length}개</span></h3>
        ${sum.badges.length ? `<div class="tags">${sum.badges.map(b => { const x = badgeById(b.badgeId); return x ? `<span class="tag ok" title="${fmtDate(b.date)}">${x.emoji} ${esc(x.name)} · ${b.date.slice(5).replace('-', '/')}</span>` : ''; }).join('')}</div>` : '<p class="sub">이 시즌에 받은 뱃지가 없어요.</p>'}</div>
      <div class="card"><h3>🛒 산 것·받은 쿠폰 <span class="sub small">${sum.orders.length}개</span></h3>
        ${sum.orders.length ? sum.orders.map(o => `<div class="pt-row"><span class="sub small">${o.date.slice(5).replace('-', '/')}</span><span>${esc(o.emoji)} ${esc(o.title)} <span class="sub small">${ORDER_LABEL[o.status] || o.status}</span>${o.decidedBy ? ' ' + whoTag(o.decidedBy) : ''}</span><b>${o.cost ? '⭐' + o.cost.toLocaleString() : '🎁'}</b></div>`).join('') : '<p class="sub">이 시즌에 산 것이 없어요.</p>'}</div>
      ${sum.books.length ? `<div class="card"><h3>📚 다 읽은 책 <span class="sub small">${sum.books.length}권 · ${sum.pages.toLocaleString()}쪽</span></h3>${sum.books.map(r => { const b = Read.book(db, r.bookId); return `<div class="pt-row"><span class="sub small">${r.end.slice(5).replace('-', '/')}</span><span>${esc(b.emoji)} ${esc(b.title)}</span><b>${b.pages}쪽</b></div>`; }).join('')}</div>` : ''}
    </div>
    <div class="card" style="margin-top:12px"><div class="row-sb"><h3>⭐ 점수 내역</h3>
      <div class="btn-row" style="margin:0">${[['all', '전체'], ['earn', '번 것'], ['spend', '쓴 것'], ['bank', '은행']].map(([k, n]) => `<button class="btn ${f === k ? 'btn-main' : 'btn-ghost'} sm" data-act="histFilter" data-f="${k}">${n}</button>`).join('')}</div></div>
      ${!ready ? '<p class="sub">불러오는 중…</p>' : pts.length ? ptRows + (pts.length > 30 && !STATE.histMore ? `<button class="btn btn-ghost wide" data-act="histMore">더 보기 (${pts.length - 30}개)</button>` : '') : '<p class="sub">기록이 없어요.</p>'}
    </div>`;
}

/** ===== 부모 화면 ===== */
function renderParent() {
  const kid = STATE.db.profiles.find(x => x.id === STATE.parentKid) || STATE.db.profiles[0];
  if (!kid) return '<main class="wrap pad"><div class="empty card">아이 프로필이 없어요. 구글 시트 Profiles를 확인해 주세요.</div></main>';
  const chips = STATE.db.profiles.map(k => `<button class="btn ${k.id === kid.id ? 'btn-main' : 'btn-ghost'} sm" data-act="parentKid" data-id="${k.id}">${face(k, 22)} ${esc(k.nickname)}${k.status === 'paused' ? ' (준비 중)' : ''}</button>`).join('');
  const ws = STATE.db.writings.filter(w => w.profileId === kid.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const writings = ws.length ? ws.map(w => `<button class="card item" data-act="openWritingParent" data-id="${w.id}">
      <span class="sub small">${fmtDate(w.date)}</span><b>${esc(wq(w))}</b>
      <span class="item-f">${STATE_TAG[w.state] || ''}<span>${checkIcons(w.drafts[w.drafts.length - 1].checks)}</span>${w.revised ? '<span class="tag">🔁 고쳐 씀</span>' : ''}<span class="tag ${w.comment ? '' : 'new'}">${w.comment ? (w.comment.reply ? '💬 아이가 답함' : '💬 댓글 완료') : '💬 댓글 달기'}${w.comment && w.comment.by ? ' · ' + whoOf(w.comment.by) : ''}</span></span></button>`).join('')
    : '<div class="empty card">아직 쓴 글이 없어요.</div>';
  const kName = id => { const k = STATE.db.profiles.find(x => x.id === id) || {}; return `${k.emoji || ''} ${esc(k.nickname || '')}`; };
  // 상점: 사 달라는 것(requested) + 쓰겠다는 것(useRequested)
  const buyReq = (STATE.db.orders || []).filter(o => o.status === 'requested');
  const useReq = (STATE.db.orders || []).filter(o => o.status === 'useRequested');
  const reqHtml = (buyReq.length || useReq.length) ? buyReq.map(o => `<div class="req"><span>${kName(o.profileId)} 🛒 ${esc(o.emoji)} ${esc(o.title)} <b>⭐${o.cost}</b> <span class="sub small">(지금 ${(STATE.db.profiles.find(x => x.id === o.profileId) || {}).points}점)</span></span>
      <button class="btn btn-main sm" data-act="orderOk" data-id="${o.id}">✅ 사 주기</button><button class="btn btn-ghost sm" data-act="orderNo" data-id="${o.id}">다음에</button></div>`).join('')
    + useReq.map(o => `<div class="req"><span>${kName(o.profileId)} 🎟️ ${esc(o.emoji)} ${esc(o.title)} 쓰고 싶어요</span>
      <button class="btn btn-main sm" data-act="useOk" data-id="${o.id}">✅ 사용 완료</button><button class="btn btn-ghost sm" data-act="useNo" data-id="${o.id}">다음에</button></div>`).join('')
    : '<p class="sub">요청이 없어요.</p>';
  // 독서: 책 신청 + 다 읽음 확인
  const bookReq = (STATE.db.books || []).filter(b => b.status === 'requested');
  const finReq = (STATE.db.reading || []).filter(r => r.status === 'finishing');
  const readHtml = (bookReq.length || finReq.length) ? bookReq.map(b => `<div class="req"><span>${kName(String(b.by).replace('child:', ''))} 🙋 《${esc(b.title)}》 ${b.pages}쪽</span>
      <button class="btn btn-main sm" data-act="bookOk" data-id="${b.id}">✅ 책장에 넣기</button><button class="btn btn-ghost sm" data-act="bookNo" data-id="${b.id}">다른 책으로</button></div>`).join('')
    + finReq.map(r => { const b = Read.book(STATE.db, r.bookId); return `<div class="req"><span>${kName(r.profileId)} 🎉 《${esc(b.title)}》 다 읽음 · 💬 ${esc(r.feeling)}</span>
      <button class="btn btn-main sm" data-act="readOk" data-id="${r.id}">✅ 확인 (🍪 5,000원 쿠폰)</button><button class="btn btn-ghost sm" data-act="readNo" data-id="${r.id}">다시 읽기</button></div>`; }).join('')
    : '<p class="sub">요청이 없어요.</p>';
  // 2주 리포트 (이번 주 + 지난주)
  const thisMonR = mondayOf(todayStr());
  const wkRow = m => { const w = (STATE.db.pointWeeks || []).find(x => x.profileId === kid.id && x.monday === m) || { writing: 0, chaenggim: 0, bonus: 0, other: 0, spent: 0, bank: 0 };
    const earn = w.writing + w.chaenggim + w.bonus + Math.max(0, w.other);
    return `<tr><td>${m === thisMonR ? '이번 주' : fmtDate(m).replace(/ \(.\)/, '') + ' 주'}</td><td>${w.writing}</td><td>${w.chaenggim}</td><td>${w.bonus}</td><td><b>${earn}</b></td><td>${w.spent}</td><td>${w.bank}</td></tr>`; };
  const report = `<table class="rep"><thead><tr><th></th><th>논술</th><th>챙김이</th><th>보너스</th><th>번 점수</th><th>쓴 점수</th><th>은행</th></tr></thead><tbody>${[3, 2, 1, 0].map(k => wkRow(addDays(thisMonR, -7 * k))).join('')}</tbody></table>`;
  const shopAll = STATE.db.shopAll || STATE.db.shop || [];
  const shopRows = shopAll.map(x => `<form class="shop-row ${x.active ? '' : 'dim'}" data-shop="${x.id}"><span>${esc(x.emoji)} ${esc(x.title)}${x.qty > 1 ? ` (${x.qty}장)` : ''}</span>
      <input class="input sm-in" id="sc_${x.id}" name="cost" type="number" min="1" max="100000" value="${x.cost}" aria-label="점수">${defBtnShop(x)}<button class="btn btn-ghost sm">저장</button>
      <button type="button" class="btn btn-ghost sm" data-act="shopToggle" data-id="${x.id}" data-on="${x.active ? '' : '1'}">${x.active ? '내리기' : '올리기'}</button></form>`).join('');
  function defBtnShop(x) { const d = (STATE.db.defaults || { shop: {} }).shop[x.id]; return d === undefined ? '' : defBtn('sc_' + x.id, d); }
  const catOptsShop = Object.entries(SHOP_CATS).filter(([k]) => k !== 'theme' && k !== 'gift').map(([k, c]) => `<option value="${k}">${c.emoji} ${c.name}</option>`).join('');
  const kidOpts = '<option value="">모든 아이</option>' + STATE.db.profiles.map(k => `<option value="${k.id}">${k.emoji} ${esc(k.nickname)}만</option>`).join('');
  const shelf = (STATE.db.books || []).filter(b => b.status === 'ok');
  const ready = levelReadiness(kid.id); const L = lvInfo(kid.writingLevel);
  // 인정 기다리는 글 (모든 아이)
  const pending = STATE.db.writings.filter(w => w.state === 'pending').sort((a, b) => a.date.localeCompare(b.date));
  const pendHtml = pending.length ? pending.map(w => { const k = STATE.db.profiles.find(x => x.id === w.profileId) || {};
    return `<div class="req"><span>${k.emoji || ''} ${fmtDate(w.date)} · ${esc(wq(w))}</span>
      <button class="btn btn-ghost sm" data-act="openWritingParent" data-id="${w.id}">읽기</button>
      <button class="btn btn-main sm" data-act="confirmWriting" data-id="${w.id}">✅ 인정</button></div>`; }).join('')
    : '<p class="sub">확인할 글이 없어요.</p>';
  // 시즌 현황 + 휴식권 (이번 주·지난주)
  const st = seasonInfo(kid.id); const S = st.season; const thisMon = mondayOf(todayStr());
  const restBtn = (m, label) => { const on = (kid.restWeeks || []).includes(m); const wk = st.weeks.find(x => x.monday === m);
    if (!wk) return '';
    return `<button class="btn ${on ? 'btn-main' : 'btn-ghost'} sm" data-act="toggleRest" data-m="${m}" data-on="${on ? '' : '1'}" ${wk.met && !on ? 'disabled' : ''}>${on ? '🛌 ' + label + ' 휴식권 취소' : '🛌 ' + label + ' 휴식권 쓰기'}${wk.met ? ' (목표 달성)' : ` (${wk.n}/${kid.goal}편)`}</button>`; };
  const catOpts = Object.entries(CATEGORIES).map(([k, c]) => `<option value="${k}">${c.emoji} ${c.name}</option>`).join('');
  const lvOpts = sel => LEVELS.map(l => `<option value="${l.lv}" ${l.lv === sel ? 'selected' : ''}>Lv.${l.lv} ${l.name}</option>`).join('');
  // v1.7 처음 값 (서버가 처음 부모 화면을 열 때 저장해 둔 값)
  const D = STATE.db.defaults || { kids: {}, season: null, shop: {} }; const dk = D.kids[kid.id] || {}; const dsn = D.season || {};
  const me = (STATE.db.parents || []).find(x => x.id === STATE.db.me);
  const shopChanged = shopAll.filter(x => D.shop[x.id] !== undefined && D.shop[x.id] !== x.cost).length;
  return `<header class="kid-top" style="--c:#1b1f2a"><div class="wrap top"><div class="brand"><span class="ball sm"></span><b class="display">부모 모드</b></div>
    <div class="top-r">${kitIcons(true)}<button class="btn btn-ghost" data-act="shopKit" aria-label="상점 승인" title="🛒 상점 승인 (세 앱)">🛒</button><button class="btn btn-ghost who" data-act="backToProfiles">${me ? esc(me.emoji) + ' ' + esc(me.name) + ' · ' : ''}나가기</button></div></div></header>
  <main class="wrap pad parent-grid">
    <div class="chips">${chips}</div>
    <section class="card"><h3>✅ 인정 기다리는 글 <span class="sub small">${pending.length}편 · 인정해야 점수·누적·연속에 들어가요</span></h3>${pendHtml}</section>
    <section class="card"><h3>🏪 상점 요청 <span class="sub small">사 주면 그때 점수가 빠져요</span></h3>${reqHtml}</section>
    <section class="card"><h3>📚 독서 요청</h3>${readHtml}</section>
    <section class="card"><h3>🏆 ${esc(kid.nickname)} ${esc(S.name)} <span class="sub small">${fmtDate(S.start)} ~ ${fmtDate(S.end)}</span></h3>
      <p>📚 누적 <b>${st.count}편</b> (다음 보너스 ${st.nextCount.at}편) · 🔥 연속 <b>${st.cur}주</b> (최고 ${st.best}주) · 🎯 목표 달성 <b>${st.goalWeeks}주</b></p>
      <p class="sub small">MVP +${BONUS.mvp}: 누적 ${st.need}편(주 ${kid.goal}편 × ${S.finalWeeks}주) + 목표 ${S.finalWeeks}주 · ${S.upStreak}주 연속이면 +${BONUS.up} (배율 ×${kid.multiplier || 1})</p>
      ${bar(st.finalPct, st.finalOk ? 'ok' : 'gold')}
      <p class="sub small" style="margin-top:8px">휴식권 ${st.restLeft}/${S.rest}장 남음 · 목표를 못 채운 주에 쓰면 연속이 안 끊겨요</p>
      <div class="btn-row">${restBtn(addDays(thisMon, -7), '지난주')}${restBtn(thisMon, '이번 주')}</div></section>
    <section class="card"><h3>🪜 ${esc(kid.nickname)} 글쓰기 단계</h3><p>지금 <b>${L.icon} Lv.${L.lv} ${L.name}</b> · 주 목표 ${kid.goal}편 · ⭐ ${kid.points.toLocaleString()}점</p>
      <p class="sub small">올라갈 준비: 이 단계 ${ready.weeks}주째 (기준 4주) · 뼈대 완성률 ${ready.skeleton}% (기준 70%)</p>
      ${bar(ready.pct, ready.ready ? 'ok' : '')}${ready.ready ? '<p class="ok-t">🎉 올라갈 준비가 됐어요!</p>' : ''}
      <div class="btn-row"><button class="btn btn-ghost sm" data-act="levelDown" ${kid.writingLevel <= 1 ? 'disabled' : ''}>한 단계 내리기</button>
      <button class="btn btn-main sm" data-act="levelUp" ${kid.writingLevel >= 6 ? 'disabled' : ''}>한 단계 올리기</button></div></section>
    <section class="card span2"><h3>📊 ${esc(kid.nickname)} 점수 리포트 <span class="sub small">최근 4주 · 2주마다 보고 상점 가격을 조정해요 · 지금 ⭐${kid.points.toLocaleString()}</span></h3>${report}
      <form id="adjForm" class="reply-f"><input class="input" id="adjDelta" type="number" placeholder="+50 / -30 (부모 조정, 배율 없음)" required><input class="input" id="adjMemo" maxlength="30" placeholder="이유 (예: 동생 숙제 도와줌)"><button class="btn btn-ghost">점수 조정</button></form></section>
    <section class="card span2">${renderHistory(kid, true)}</section>
    <section class="span2"><h3>${kid.emoji} 최근 글 <span class="sub small">눌러서 읽고 칭찬 + 질문 남기기</span></h3><div class="list">${writings}</div></section>
    <section class="card"><h3>👤 ${esc(kid.nickname)} 설정</h3>
      <form id="kidForm" class="stack-form">
        <div class="grid3"><label>${lblRow('별명', 'kNick', dk.nickname)}<input id="kNick" class="input" value="${esc(kid.nickname)}" maxlength="12"></label>
        <label>${lblRow('이모지', 'kEmoji', dk.emoji)}${emojiSelect('kEmoji', kid.emoji)}</label>
        <label>${lblRow('학년', 'kGrade', dk.grade)}<input id="kGrade" class="input" value="${esc(kid.grade)}" maxlength="10"></label></div>
        <label>${lblRow('주 목표 (편)', 'kGoal', dk.goal)}<input id="kGoal" class="input" type="number" min="1" max="7" value="${kid.goal}"></label>
        <label>${lblRow('점수 배율 (적립할 때 곱해요 · 부모 조정·상점·은행은 그대로)', 'kMult', dk.multiplier)}<input id="kMult" class="input" type="number" min="0.5" max="3" step="0.1" value="${kid.multiplier}"></label>
        <p class="def-note sub small" hidden></p>
        <div class="btn-row"><button class="btn btn-main">설정 저장</button>${dk.nickname !== undefined ? '<button type="button" class="btn btn-ghost sm" data-act="formDefault" data-form="kidForm">↺ 모두 처음 값</button>' : ''}</div>
      </form>
      <div class="btn-row"><button class="btn btn-ghost sm" data-act="profileOpen" data-id="${kid.id}">👤 프로필 (사진·이름·생일) <span class="sub small">세 앱 같이</span></button>
      <button class="btn btn-ghost sm" data-act="toggleStatus">${kid.status === 'paused' ? '▶️ 정식 시작하기' : '⏸️ 잠시 쉬기(준비 중)'}</button>
      <button class="btn btn-ghost sm" data-act="resetPin">🔢 숫자 비밀번호 초기화</button></div></section>
    <section class="card"><h3>📝 자주 틀리는 말 <span class="sub small">부모님만 보여요</span></h3>
      <p class="sub">${kid.writingLevel === 1 ? '1단계는 쓰는 재미가 먼저라 맞춤법은 다루지 않아요.' : '글을 눌러 처음 글과 고친 글을 비교해 보세요. 맞춤법 모아 보기는 다음 버전에 붙일게요.'}</p>
      <h3 style="margin-top:14px">➕ 주제 추가</h3>
      <form id="topicForm" class="stack-form"><select id="tCat" class="input">${catOpts}</select>
        <input id="tQ" class="input" required minlength="5" maxlength="80" placeholder="예) 야구장에서 응원가를 크게 불러도 될까?">
        <div class="grid2"><label>쉬운 단계<select id="tMin" class="input">${lvOpts(1)}</select></label><label>어려운 단계<select id="tMax" class="input">${lvOpts(6)}</select></label></div>
        <button class="btn btn-ghost">주제 저장</button></form></section>
    <section class="card span2"><h3>🏪 상점 상품 <span class="sub small">모든 아이 공통 · 점수 바꾸고 저장 · 안 파는 건 내리기</span></h3>
      ${shopChanged ? `<div class="btn-row" style="margin-top:0"><button class="btn btn-ghost sm" data-act="shopAllDefault">↺ 바뀐 가격 ${shopChanged}개 모두 처음 값으로 저장</button></div>` : ''}
      <div class="shop-admin">${shopRows}</div>
      <form id="shopAddForm" class="stack-form" style="margin-top:12px"><h4>➕ 새 상품</h4>
        <div class="grid3"><label>이모지<input id="saEmoji" class="input" maxlength="8" value="🎁"></label><label>이름<input id="saTitle" class="input" maxlength="30" required></label><label>점수<input id="saCost" class="input" type="number" min="1" max="100000" required></label></div>
        <select id="saCat" class="input">${catOptsShop}</select><button class="btn btn-ghost">상품 추가</button></form></section>
    <section class="card"><h3>📚 책장 <span class="sub small">추천 책 ${shelf.length}권 · 다 읽으면 🍪 간식 5,000원</span></h3>
      <div class="list">${shelf.map(b => `<div class="req"><span>${esc(b.emoji)} ${esc(b.title)} · ${b.pages}쪽${b.forProfiles ? ' · ' + kName(b.forProfiles.split(',')[0]) + '만' : ''}</span><button class="btn btn-ghost sm" data-act="bookHide" data-id="${b.id}">빼기</button></div>`).join('') || '<p class="sub">책장이 비었어요.</p>'}</div>
      <form id="bookAddForm" class="stack-form" style="margin-top:12px"><h4>➕ 추천 책 넣기</h4>
        <div class="grid2"><label>제목<input id="bkTitle" class="input" maxlength="40" required></label><label>전체 쪽수<input id="bkPages" class="input" type="number" min="10" max="2000" required></label>
        <label>지은이<input id="bkAuthor" class="input" maxlength="30"></label><label>누구에게<select id="bkFor" class="input">${kidOpts}</select></label></div>
        <button class="btn btn-ghost">책장에 넣기</button></form></section>
    <section class="card"><h3>📅 시즌 설정 <span class="sub small">모든 아이 공통 · 시작 날짜를 바꾸면 새 시즌(보너스 처음부터, 지난 시즌 저축 이자 지급)</span></h3>
      <form id="seasonForm" class="stack-form">
        <label>${lblRow('시즌 이름', 'sName', dsn.name)}<input id="sName" class="input" value="${esc(S.name)}" maxlength="20" placeholder="예) 중1 1학기"></label>
        <div class="grid2"><label>시작<input id="sStart" class="input" type="date" value="${S.start}"></label><label>끝<input id="sEnd" class="input" type="date" value="${S.end}"></label>
        <label>${lblRow('MVP: 목표 달성 (주)', 'sWeeks', dsn.finalWeeks)}<input id="sWeeks" class="input" type="number" min="1" max="30" value="${S.finalWeeks}"></label>
        <label>${lblRow('MVP 보너스: 연속 (주)', 'sUp', dsn.upStreak)}<input id="sUp" class="input" type="number" min="2" max="30" value="${S.upStreak}"></label>
        <label>${lblRow('휴식권 (장)', 'sRest', dsn.rest)}<input id="sRest" class="input" type="number" min="0" max="10" value="${S.rest}"></label></div>
        <p class="def-note sub small" hidden></p>
        <div class="btn-row"><button class="btn btn-ghost">시즌 저장</button>${dsn.name !== undefined ? '<button type="button" class="btn btn-ghost sm" data-act="formDefault" data-form="seasonForm">↺ 모두 처음 값</button>' : ''}</div></form></section>
    <section class="card"><h3>👨‍👩 부모 계정 · 화면</h3>
      ${me ? `<p>지금 들어온 사람: <b>${esc(me.emoji)} ${esc(me.name)}</b> <span class="sub small">· 댓글·인정·상점·독서 확인에 이름이 남아요</span></p>` : `<p class="sub small">누가 들어왔는지 모르는 입장이에요. 나갔다가 아빠·엄마를 골라 다시 들어오면 이름이 남아요.</p>`}
      <form id="parentMeForm" class="stack-form">${(STATE.db.parents || []).map(x => `<div class="grid2"><label>${x.id === STATE.db.me ? '내 ' : ''}이름<input class="input" data-pname="${x.id}" value="${esc(x.name)}" maxlength="10"></label>
        <label>이모지${emojiSelect('pe_' + x.id, x.emoji, PARENT_FACES)}</label></div>`).join('')}
        <button class="btn btn-ghost">부모 이름·이모지 저장</button></form>
      <div class="btn-row"><button class="btn btn-ghost sm" data-act="themeOpen">${themeIcon()} 화면 테마 (밝게·어둡게·시간 맞춤)</button></div>
      <h4 style="margin-top:14px">↺ 설정 처음 값</h4>
      <p class="sub small">아이 설정·시즌·상품 가격 옆 "↺ 처음 값"은 ${D.savedAt ? fmtDate(D.savedAt) + '에 저장한' : '처음'} 값으로 돌려요. 지금 값을 새 기준으로 삼으려면:</p>
      <button class="btn btn-ghost sm" data-act="defaultsSave">📌 지금 설정을 "처음 값"으로 저장</button></section>
    <section class="card"><h3>🔊 소리</h3><p class="sub small">버튼 "톡"·코치 도착 "띠링"·완료 "안타! 쾅"·뱃지 "띠리링" 같은 효과음이에요. 이 기기에서 세 앱(챙김이·영단어 저금통)이 같이 켜지고 꺼져요.</p>
      ${window.SoundKit ? SoundKit.toggleHtml('btn btn-ghost') : '<p class="sub small">소리 부품을 불러오지 못했어요. 새로고침해 주세요.</p>'}</section>
    <section class="card"><h3>🔑 비밀번호 바꾸기</h3>
      <form id="pwForm" class="stack-form"><select id="pwWhich" class="input"><option value="parent">${me ? `내 비밀번호 (${esc(me.emoji)} ${esc(me.name)})` : '부모 비밀번호'}</option><option value="family">앱 여는 비밀번호 (모든 기기 다시 로그인)</option></select>
        ${me && !me.ownPw && !CONFIG.DEMO ? `<p class="sub small">${esc(me.name)} 전용 비밀번호가 아직 없어요. "지금 비밀번호"에 원래 부모 비밀번호를 넣고 새로 만들면 그때부터 ${esc(me.name)} 것만 따로 써요.</p>` : ''}
        <input id="cpw" class="input" type="password" required placeholder="지금 비밀번호" autocomplete="current-password">
        <input id="npw1" class="input" type="password" required placeholder="새 비밀번호" autocomplete="new-password">
        <input id="npw2" class="input" type="password" required placeholder="새 비밀번호 한 번 더" autocomplete="new-password">
        <button class="btn btn-ghost">바꾸기</button></form>
      <div class="btn-row"><button class="btn btn-ghost sm" data-act="parentLogout">🔒 이 기기 로그아웃</button>
      ${CONFIG.DEMO ? '<button class="btn btn-ghost sm" data-act="resetDemo">체험 데이터 처음으로</button>' : ''}</div></section>
  </main>`;
}
