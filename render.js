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
function checkIcons(checks) {
  const ks = Object.keys(checks || {}); if (!ks.length) return '<span class="sub">칭찬 받음</span>';
  return ks.map(k => checks[k] ? '✅' : '⬜').join('');
}

/** ===== 잠금 화면 (가족 비밀번호) ===== */
function renderLock(mode, msg = '') {
  const setup = mode === 'setup'; const min = CONFIG.DEMO ? 4 : 6;
  return `<div class="lock">
    <div class="lock-card">
      <div class="ball" aria-hidden="true"></div>
      <h1 class="display">논술홈런</h1>
      <p class="sub">매일 한 타석, 꾸준히 치면 홈런까지</p>
      <form id="lockForm" class="stack-form" autocomplete="off">
        ${setup ? `<p class="sub small">처음이에요! 비밀번호 두 개를 만들어 주세요. 서버에는 알아볼 수 없게 바꾼 값만 저장돼요.</p>
        <label class="lbl" for="pw1">① 가족 비밀번호 (${min}자 이상) · 아이들도 알아요</label>
        <input id="pw1" class="input" type="password" required minlength="${min}" autocomplete="new-password">
        <input id="pw2" class="input" type="password" required minlength="${min}" placeholder="한 번 더" autocomplete="new-password">
        <label class="lbl" for="pp1">② 부모 비밀번호 (${min}자 이상) · 부모님만</label>
        <input id="pp1" class="input" type="password" required minlength="${min}" autocomplete="new-password">
        <input id="pp2" class="input" type="password" required minlength="${min}" placeholder="한 번 더" autocomplete="new-password">`
        : `<label class="lbl" for="pw1">가족 비밀번호</label><input id="pw1" class="input" type="password" required autocomplete="current-password">`}
        <label class="row-check"><input id="remember" type="checkbox" checked> 이 기기 기억하기 <span class="sub small">(남의 기기는 해제)</span></label>
        <p class="err" role="alert">${esc(msg)}</p>
        <button class="btn btn-main wide" type="submit">${setup ? '비밀번호 만들고 시작' : '들어가기'}</button>
      </form>
      ${CONFIG.DEMO ? '<p class="demo-note">체험판: 비밀번호는 아무거나 4자 이상이면 들어가요. 실제 앱에서는 서버가 확인해요.</p>' : (setup ? '' : '<p class="sub small">비밀번호를 잊었다면 구글 스크립트에서 resetPasswords를 실행하세요.</p>')}
    </div>
  </div>`;
}

/** ===== 프로필 고르기 (챙김이와 같은 방식) ===== */
function renderProfiles() {
  const kids = STATE.profiles.map(p => `
    <button class="pf" data-act="pickProfile" data-id="${p.id}" style="--c:${p.color}">
      <span class="pf-emoji">${p.emoji}</span>
      <b>${esc(p.nickname)}</b>
      <span class="sub">${esc(p.grade)} · ${lvInfo(p.writingLevel).icon} ${lvInfo(p.writingLevel).name}</span>
      ${p.status === 'paused' ? `<span class="tag">준비 중${CONFIG.DEMO ? ' · 체험 가능' : ''}</span>` : ''}
    </button>`).join('');
  return `<div class="wrap pad">
    <header class="top"><h1 class="display">누가 칠 차례?</h1><button class="btn btn-ghost" data-act="lockApp" aria-label="잠그기">🔒 잠그기</button></header>
    <div class="pf-grid">${kids}
      <button class="pf parent" data-act="pickParent"><span class="pf-emoji">🧑‍🏫</span><b>부모</b><span class="sub">댓글 · 쿠폰 · 단계</span></button>
    </div>
    ${CONFIG.DEMO ? '<p class="demo-note">체험판 · 가짜 데이터 · 아이 숫자 비밀번호는 1234</p>' : '<p class="sub small">아이는 처음 들어갈 때 숫자 4자리를 직접 정해요.</p>'}
  </div>`;
}

/** ===== 숫자 비밀번호(PIN) / 부모 비밀번호 ===== */
function renderPin(p, typed, msg, stage) {
  const dots = [0, 1, 2, 3].map(i => `<i class="${i < typed.length ? 'on' : ''}"></i>`).join('');
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'ok'].map(k =>
    k === 'back' ? '<button class="key" data-act="pinKey" data-k="back" aria-label="지우기">⌫</button>'
      : k === 'ok' ? '<button class="key" data-act="backToProfiles" aria-label="취소">취소</button>'
        : `<button class="key" data-act="pinKey" data-k="${k}">${k}</button>`).join('');
  return `<div class="lock"><div class="lock-card">
    <div class="pf-emoji big">${p.emoji}</div><h2 class="display">${esc(p.nickname)}</h2>
    <p class="sub">${stage === 'new' ? '처음이에요! 나만의 숫자 4자리를 정해요' : stage === 'confirm' ? '한 번 더 눌러 주세요' : '숫자 4자리'}</p><div class="pin-dots">${dots}</div>
    <p class="err" role="alert">${esc(msg)}</p><div class="keypad">${keys}</div>
  </div></div>`;
}
function renderParentLogin(msg) {
  return `<div class="lock"><div class="lock-card">
    <div class="pf-emoji big">🧑‍🏫</div><h2 class="display">부모 모드</h2>
    <p class="sub">공용 아이패드라서 매번 확인해요</p>
    <form id="parentForm" class="stack-form"><input id="ppw" class="input" type="password" placeholder="부모 비밀번호" required minlength="4">
    <p class="err" role="alert">${esc(msg)}</p>
    <button class="btn btn-main wide" type="submit">들어가기</button>
    <button class="btn btn-ghost wide" type="button" data-act="backToProfiles">취소</button></form>
  </div></div>`;
}

/** ===== 아이 화면 틀: 위 머리 + 아래 탭 ===== */
function renderKidShell(p, inner) {
  const tabs = [['home', '🏠', '홈'], ['list', '📒', '내 글'], ['badges', '🏅', '뱃지'], ['coupons', '🎟️', '쿠폰'], ['growth', '📈', '성장']]
    .map(([k, i, n]) => `<button class="tab ${STATE.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}" aria-label="${n}"><span>${i}</span><small>${n}</small></button>`).join('');
  return `<header class="kid-top" style="--c:${p.color}"><div class="wrap top">
      <div class="brand"><span class="ball sm" aria-hidden="true"></span><b class="display">논술홈런</b></div>
      <div class="top-r"><span class="pts" title="챙김이 포인트 통장">⭐ ${p.points.toLocaleString()}점</span>
      <button class="btn btn-ghost who" data-act="backToProfiles">${p.emoji} ${esc(p.nickname)} · 나가기</button></div></div></header>
    ${p.status === 'paused' ? '<div class="wrap"><p class="demo-note">이 프로필은 아직 "준비 중"이에요. 부모님 화면에서 시작을 누르면 정식으로 시작해요.</p></div>' : ''}
    <main class="wrap pad">${inner}</main>
    <nav class="tabs">${tabs}</nav>`;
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
  const next = nextBadge(p.id);
  const unseen = commentsForKid(p.id).filter(c => !c.seen).length;
  const owned = STATE.db.coupons.filter(c => c.profileId === p.id && c.status === 'owned').length;
  const draft = loadDraft(p.id);
  const doneToday = STATE.db.writings.some(x => x.profileId === p.id && x.date === todayStr() && !x.extra);
  const weekDots = Array.from({ length: p.goal }, (_, i) => `<i class="${i < w.count ? 'on' : ''}"></i>`).join('');
  const cards = STATE.topicCards.map(id => {
    const t = topicById(id); const c = catOf(t);
    return `<button class="topic" data-act="startWrite" data-id="${t.id}"><span class="t-cat">${c.emoji} ${c.name}</span><b>${esc(t.q)}</b><span class="t-go">이 주제로 쓰기 →</span></button>`;
  }).join('');
  return `<section class="home-grid">
    <div class="card field">
      <p class="eyebrow">지금 내 단계</p>
      <h2 class="display">${L.icon} Lv.${L.lv} ${L.name}</h2>
      <p class="sub">${L.desc} · ${L.min}~${L.max}자</p>
      ${renderDiamond(p)}
      <div class="week"><span>이번 주</span><span class="week-dots">${weekDots}</span><b>${w.count}/${p.goal}편</b><span class="sub">휴식권 1장</span></div>
    </div>
    <div class="col">
      ${draft ? `<button class="card resume" data-act="resumeDraft">✏️ 쓰다 만 글이 있어요 <b>이어 쓰기 →</b></button>` : ''}
      <div class="card">
        <div class="row-sb"><h3>${doneToday ? '오늘 타석 완료! 🎉 더 쓰면 연습 기록만 남아요' : '오늘의 타석 · 주제 고르기'}</h3>
        <button class="btn btn-ghost sm" data-act="reroll" ${STATE.rerollLeft ? '' : 'disabled'}>🔄 다시 뽑기 (${STATE.rerollLeft})</button></div>
        <div class="topics">${cards}</div>
      </div>
      ${next ? `<div class="card"><div class="row-sb"><span>다음 뱃지 <b>${next.b.emoji} ${next.b.name}</b></span><span class="sub">${next.left}</span></div>${bar(next.pct, 'gold')}
        ${next.b.couponSlot ? `<p class="sub small">받으면 쿠폰: ${esc(p.coupons[next.b.couponSlot - 1])}</p>` : ''}</div>` : ''}
      <div class="mini-row">
        <button class="card mini" data-act="tab" data-tab="list">💬 아빠 댓글 <b>${unseen}</b>개 새로</button>
        <button class="card mini" data-act="tab" data-tab="coupons">🎟️ 쓸 수 있는 쿠폰 <b>${owned}</b>장</button>
      </div>
    </div></section>`;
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

/** 완료 축하 창 */
function renderCelebrate(r) {
  const badges = r.badges.map(b => `<li>${b.emoji} <b>${b.name}</b> 뱃지 +${b.points}점</li>`).join('');
  const coupons = r.coupons.map(c => `<li class="cp">🎟️ 쿠폰 도착: <b>${esc(c)}</b></li>`).join('');
  return `<div class="modal-bg"><div class="modal celebrate" role="dialog" aria-label="완료">
    <div class="stamp">${r.extra ? '연습' : '안타!'}</div>
    <h2 class="display">${r.extra ? '추가 연습 기록 완료' : '오늘의 타석 완료!'}</h2>
    <ul class="gain">${r.extra ? '<li>오늘 점수는 이미 받았어요. 연습 기록만 남겼어요.</li>' : `<li>⭐ 글쓰기 +10점</li>${r.revised ? '<li>🔁 스스로 고쳐 쓰기 +3점</li>' : ''}`}${badges}${coupons}</ul>
    <button class="btn btn-main wide" data-act="closeModal">좋아요!</button></div></div>`;
}

/** ===== 내 글 ===== */
function renderList(p) {
  const list = STATE.db.writings.filter(w => w.profileId === p.id).sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length) return '<div class="empty card">아직 쓴 글이 없어요. 홈에서 첫 타석에 들어가 볼까요? ⚾</div>';
  return `<h2 class="display">내 글 모음</h2><div class="list">${list.map(w => {
    const fin = w.drafts[w.drafts.length - 1]; const c = w.comment;
    return `<button class="card item" data-act="openWriting" data-id="${w.id}">
      <span class="sub small">${fmtDate(w.date)} · ${lvInfo(w.level).icon} ${lvInfo(w.level).name}${w.extra ? ' · 연습' : ''}</span>
      <b>${esc(wq(w))}</b>
      <span class="item-f"><span>${checkIcons(fin.checks)}</span>${w.revised ? '<span class="tag">🔁 고쳐 씀</span>' : ''}${c ? `<span class="tag ${c.seen ? '' : 'new'}">💬 ${c.seen ? '댓글' : '새 댓글'}</span>` : ''}</span></button>`;
  }).join('')}</div>`;
}
function renderWritingDetail(w, forParent) {
  const L = lvInfo(w.level); const first = w.drafts[0], fin = w.drafts[w.drafts.length - 1];
  const txt = d => L.parts.map(pt => `<p><b class="sub small">${pt.label}</b><br>${esc(d.parts[pt.key] || '')}</p>`).join('');
  const c = w.comment;
  let cm = '';
  if (c) cm = `<div class="card cmt"><p>💬 <b>아빠</b> ${esc(c.praise)}</p>${c.question ? `<p>❓ ${esc(c.question)}</p>` : ''}
    ${c.reply ? `<p class="reply">↳ ${esc(c.reply)}</p>` : (!forParent && c.question ? `<form id="replyForm" data-id="${w.id}" class="reply-f"><input class="input" id="replyText" placeholder="한 줄로 답하기 (+2점)" required maxlength="100"><button class="btn btn-main">보내기</button></form>` : '')}</div>`;
  else if (forParent) cm = `<form id="commentForm" data-id="${w.id}" class="stack-form card">
    <label class="lbl">칭찬 한 줄</label><input class="input" id="cPraise" required maxlength="80" placeholder="예) 예시가 진짜 경기 같았어">
    <label class="lbl">질문 하나 (선택)</label><input class="input" id="cQuestion" maxlength="80" placeholder="예) 그럼 스퀴즈 번트는 어떻게 생각해?">
    <button class="btn btn-main">댓글 남기기</button></form>`;
  return `<div class="modal-bg" data-act="closeModalBg"><div class="modal wide-m" role="dialog">
    <div class="row-sb"><span class="sub small">${fmtDate(w.date)} · ${L.icon} ${L.name}</span><button class="btn btn-ghost sm" data-act="closeModal" aria-label="닫기">✕</button></div>
    <h2 class="display q">${esc(wq(w))}</h2>
    <div class="compare ${w.drafts.length > 1 ? 'two' : ''}">
      ${w.drafts.length > 1 ? `<div class="paper-box"><h4>처음 글 ${checkIcons(first.checks)}</h4>${txt(first)}</div>` : ''}
      <div class="paper-box final"><h4>${w.drafts.length > 1 ? '고친 글' : '내 글'} ${checkIcons(fin.checks)}</h4>${txt(fin)}</div>
    </div>
    ${fin.hints.length ? `<p class="hint">💡 코치 힌트: ${esc(fin.hints[0])}</p>` : ''}
    ${cm}</div></div>`;
}

/** ===== 뱃지 진열장 ===== */
function renderBadges(p) {
  const tiers = ['입문', '브론즈', '실버', '골드', '다이아', '숨은'];
  return `<h2 class="display">뱃지 진열장</h2><p class="sub">잘 쓴 글보다 <b>빠지지 않고 쓴 것</b>에 주는 뱃지예요.</p>` + tiers.map(tier => {
    const items = BADGES.filter(b => b.tier === tier).map(b => {
      const got = STATE.db.badgeLog.find(x => x.profileId === p.id && x.badgeId === b.id);
      const pr = badgeProgress(p.id, b); const secret = b.hidden && !got;
      return `<div class="badge ${got ? 'got' : ''}"><span class="b-emoji">${secret ? '❓' : b.emoji}</span><b>${secret ? '숨은 뱃지' : b.name}</b>
        <span class="sub small">${esc(b.cond)}</span>
        ${got ? `<span class="tag ok">${fmtDate(got.date)} 받음</span>` : `${bar(pr.pct, 'gold')}<span class="sub small">${pr.text}</span>`}
        ${b.couponSlot ? `<span class="tag cp">🎟️ ${esc(p.coupons[b.couponSlot - 1])}</span>` : ''}</div>`;
    }).join('');
    return `<h3 class="tier">${tier}</h3><div class="badge-grid">${items}</div>`;
  }).join('');
}

/** ===== 쿠폰 지갑: 받은 쿠폰 + 아직 못 받은 쿠폰(흐리게, 진행 막대) ===== */
function renderCoupons(p) {
  const mine = STATE.db.coupons.filter(c => c.profileId === p.id);
  const label = { owned: '쓸 수 있음', requested: '부모님 확인 중', used: '사용 완료', expired: '기간 지남' };
  const split = t => { const [a, ...r] = String(t).split(' '); return r.length ? [a, r.join(' ')] : ['🎟️', a]; };
  const got = mine.map(c => { const [ic, name] = split(c.title); const b = badgeById(c.from);
    return `<div class="ticket ${c.status}"><div class="stub"><b>${esc(ic)}</b></div>
      <div class="tk-body"><b>${esc(name)}</b><span class="sub small">${b ? `${b.emoji} ${b.name}` : '부모님 선물'} · ${fmtDate(c.date)} 받음${c.status === 'owned' ? ` · ${fmtDate(c.expires)}까지` : ''}</span>
      <span class="tag ${c.status === 'owned' ? 'ok' : ''}">${label[c.status] || c.status}</span>
      ${c.status === 'owned' ? `<button class="btn btn-main sm" data-act="useCoupon" data-id="${c.id}">쿠폰 쓰기</button>` : ''}</div></div>`; }).join('');
  const locked = BADGES.filter(b => b.couponSlot && !Calc.hasBadge(STATE.db, p.id, b.id)).map(b => {
    const [ic, name] = split(p.coupons[b.couponSlot - 1]); const pr = badgeProgress(p.id, b);
    return `<div class="ticket locked"><div class="stub"><b>${esc(ic)}</b></div>
      <div class="tk-body"><b>${esc(name)}</b><span class="sub small">🔒 ${b.emoji} ${b.name} 뱃지를 받으면 · ${esc(b.cond)}</span>
      ${bar(pr.pct, 'gold')}<span class="sub small">${pr.text} · ${pr.left}</span></div></div>`; }).join('');
  return `<h2 class="display">쿠폰 지갑</h2>
    ${mine.length ? `<div class="wallet">${got}</div>` : '<div class="empty card">아직 받은 쿠폰이 없어요. 3편만 쓰면 첫 쿠폰!</div>'}
    ${locked ? `<h3 class="tier">앞으로 받을 쿠폰</h3><div class="wallet">${locked}</div>` : ''}`;
}

/** ===== 성장 그래프 (남이 아니라 지난주의 나와 비교) ===== */
function renderGrowth(p) {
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

/** ===== 부모 화면 ===== */
function renderParent() {
  const kid = STATE.db.profiles.find(x => x.id === STATE.parentKid) || STATE.db.profiles[0];
  if (!kid) return '<main class="wrap pad"><div class="empty card">아이 프로필이 없어요. 구글 시트 Profiles를 확인해 주세요.</div></main>';
  const chips = STATE.db.profiles.map(k => `<button class="btn ${k.id === kid.id ? 'btn-main' : 'btn-ghost'} sm" data-act="parentKid" data-id="${k.id}">${k.emoji} ${esc(k.nickname)}${k.status === 'paused' ? ' (준비 중)' : ''}</button>`).join('');
  const ws = STATE.db.writings.filter(w => w.profileId === kid.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const writings = ws.length ? ws.map(w => `<button class="card item" data-act="openWritingParent" data-id="${w.id}">
      <span class="sub small">${fmtDate(w.date)}${w.extra ? ' · 연습' : ''}</span><b>${esc(wq(w))}</b>
      <span class="item-f"><span>${checkIcons(w.drafts[w.drafts.length - 1].checks)}</span>${w.revised ? '<span class="tag">🔁 고쳐 씀</span>' : ''}<span class="tag ${w.comment ? '' : 'new'}">${w.comment ? (w.comment.reply ? '💬 아이가 답함' : '💬 댓글 완료') : '💬 댓글 달기'}</span></span></button>`).join('')
    : '<div class="empty card">아직 쓴 글이 없어요.</div>';
  const reqs = STATE.db.coupons.filter(c => c.status === 'requested');
  const reqHtml = reqs.length ? reqs.map(c => { const k = STATE.db.profiles.find(x => x.id === c.profileId) || {};
    return `<div class="req"><span>${k.emoji || ''} ${esc(c.title)}</span><button class="btn btn-main sm" data-act="approveCoupon" data-id="${c.id}">✅ 사용 완료</button><button class="btn btn-ghost sm" data-act="laterCoupon" data-id="${c.id}">다음에</button></div>`; }).join('')
    : '<p class="sub">신청한 쿠폰이 없어요.</p>';
  const ready = levelReadiness(kid.id); const L = lvInfo(kid.writingLevel);
  const catOpts = Object.entries(CATEGORIES).map(([k, c]) => `<option value="${k}">${c.emoji} ${c.name}</option>`).join('');
  const lvOpts = sel => LEVELS.map(l => `<option value="${l.lv}" ${l.lv === sel ? 'selected' : ''}>Lv.${l.lv} ${l.name}</option>`).join('');
  return `<header class="kid-top" style="--c:#1b1f2a"><div class="wrap top"><div class="brand"><span class="ball sm"></span><b class="display">부모 모드</b></div>
    <button class="btn btn-ghost who" data-act="backToProfiles">나가기</button></div></header>
  <main class="wrap pad parent-grid">
    <div class="chips">${chips}</div>
    <section class="card"><h3>📮 쿠폰 사용 신청</h3>${reqHtml}</section>
    <section class="card"><h3>🪜 ${esc(kid.nickname)} 글쓰기 단계</h3><p>지금 <b>${L.icon} Lv.${L.lv} ${L.name}</b> · 주 목표 ${kid.goal}편 · ⭐ ${kid.points.toLocaleString()}점</p>
      <p class="sub small">올라갈 준비: 이 단계 ${ready.weeks}주째 (기준 4주) · 뼈대 완성률 ${ready.skeleton}% (기준 70%)</p>
      ${bar(ready.pct, ready.ready ? 'ok' : '')}${ready.ready ? '<p class="ok-t">🎉 올라갈 준비가 됐어요!</p>' : ''}
      <div class="btn-row"><button class="btn btn-ghost sm" data-act="levelDown" ${kid.writingLevel <= 1 ? 'disabled' : ''}>한 단계 내리기</button>
      <button class="btn btn-main sm" data-act="levelUp" ${kid.writingLevel >= 6 ? 'disabled' : ''}>한 단계 올리기</button></div></section>
    <section class="span2"><h3>${kid.emoji} 최근 글 <span class="sub small">눌러서 읽고 칭찬 + 질문 남기기</span></h3><div class="list">${writings}</div></section>
    <section class="card"><h3>👤 ${esc(kid.nickname)} 설정</h3>
      <form id="kidForm" class="stack-form">
        <div class="grid3"><label>별명<input id="kNick" class="input" value="${esc(kid.nickname)}" maxlength="12"></label>
        <label>이모지<input id="kEmoji" class="input" value="${esc(kid.emoji)}" maxlength="8"></label>
        <label>학년<input id="kGrade" class="input" value="${esc(kid.grade)}" maxlength="10"></label></div>
        <label>주 목표 (편)<input id="kGoal" class="input" type="number" min="1" max="7" value="${kid.goal}"></label>
        <p class="lbl">쿠폰 5칸 (앞에 이모지 + 띄어쓰기 + 이름)</p>
        ${kid.coupons.map((c, i) => `<input id="cp${i + 1}" class="input" value="${esc(c)}" maxlength="30" aria-label="쿠폰 ${i + 1}" placeholder="${['3편 완주', '꾸준 브론즈', '꾸준 실버', '꾸준 골드', '꾸준 다이아'][i]}">`).join('')}
        <button class="btn btn-main">설정 저장</button>
      </form>
      <div class="btn-row"><button class="btn btn-ghost sm" data-act="toggleStatus">${kid.status === 'paused' ? '▶️ 정식 시작하기' : '⏸️ 잠시 쉬기(준비 중)'}</button>
      <button class="btn btn-ghost sm" data-act="resetPin">🔢 숫자 비밀번호 초기화</button></div></section>
    <section class="card"><h3>📝 자주 틀리는 말 <span class="sub small">부모님만 보여요</span></h3>
      <p class="sub">${kid.writingLevel === 1 ? '1단계는 쓰는 재미가 먼저라 맞춤법은 다루지 않아요.' : '글을 눌러 처음 글과 고친 글을 비교해 보세요. 맞춤법 모아 보기는 다음 버전에 붙일게요.'}</p>
      <h3 style="margin-top:14px">➕ 주제 추가</h3>
      <form id="topicForm" class="stack-form"><select id="tCat" class="input">${catOpts}</select>
        <input id="tQ" class="input" required minlength="5" maxlength="80" placeholder="예) 야구장에서 응원가를 크게 불러도 될까?">
        <div class="grid2"><label>쉬운 단계<select id="tMin" class="input">${lvOpts(1)}</select></label><label>어려운 단계<select id="tMax" class="input">${lvOpts(6)}</select></label></div>
        <button class="btn btn-ghost">주제 저장</button></form></section>
    <section class="card"><h3>🔑 비밀번호 바꾸기</h3>
      <form id="pwForm" class="stack-form"><select id="pwWhich" class="input"><option value="parent">부모 비밀번호</option><option value="family">가족 비밀번호 (모든 기기 다시 로그인)</option></select>
        <input id="cpw" class="input" type="password" required placeholder="지금 비밀번호" autocomplete="current-password">
        <input id="npw1" class="input" type="password" required placeholder="새 비밀번호" autocomplete="new-password">
        <input id="npw2" class="input" type="password" required placeholder="새 비밀번호 한 번 더" autocomplete="new-password">
        <button class="btn btn-ghost">바꾸기</button></form>
      <div class="btn-row"><button class="btn btn-ghost sm" data-act="parentLogout">🔒 이 기기 로그아웃</button>
      ${CONFIG.DEMO ? '<button class="btn btn-ghost sm" data-act="resetDemo">체험 데이터 처음으로</button>' : ''}</div></section>
  </main>`;
}
