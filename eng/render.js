/**
 * 영단어 저금통 — 화면 그리기 (render.js) v1.3
 * - v1.5: 🛒 공용 상점 (위 ⭐ 누르면 열림, 부모 한눈에 승인 대기)
 * - v1.3: 첫 화면 A 시안(ABC 동전 돼지 저금통 + 아이 카드에 저금 수·연속 날·오늘 양), 📚 단어 창고
 * - 여기는 "무엇을 보여 줄지"만. 서버 통신·버튼 동작은 app.js
 * - 서버에서 온 글자(단어·뜻·이름)는 모두 esc()로 감싸서 넣음 (화면 깨짐·XSS 방지)
 */

/** ===== 작은 도우미 ===== */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = s => { const p = String(s || '').split('-'); return p.length === 3 ? `${+p[1]}/${+p[2]}` : ''; };
const STAGE = ['새 단어', '1단계', '2단계', '3단계', '4단계', '5단계'];
const OUT = { right: ['정답', 'ok'], hint: ['힌트 정답', 'hint'], wrong: ['틀림', 'no'], unknown: ['모름', 'no'], pass: ['패스', 'pass'] };
const OUT_KEYS = ['right', 'hint', 'wrong', 'unknown', 'pass'];
const MODE_NAME = { spell: '뜻 고르기 → 스펠링 쓰기', hint: '뜻 고르기 → 첫 글자 힌트 쓰기', listen: '듣고 고르기 (쓰기 없음)' };
const MILESTONES = [50, 100, 300, 500, 800, 1000];
const KIND_NAME = { daily: '오늘 저금', repeat: '반복 연습', wrong: '오답 복습', test: '모의 시험', oral: '구두 시험' };
const outChips = o => `<div class="chips">${OUT_KEYS.filter(k => o && o[k]).map(k => `<span class="tag o-${OUT[k][1]}">${OUT[k][0]} ${o[k]}</span>`).join('')}</div>`;
const dots = w => w.grad ? '<span class="tag">💎 졸업</span>' : `<span class="dots" aria-label="${STAGE[w.box] || ''}">${[1, 2, 3, 4, 5].map(i => `<i class="${w.box >= i ? 'on' : ''}"></i>`).join('')}</span>`;
const dueText = w => w.grad ? '' : w.box === 0 ? '새 단어' : w.due && w.due <= DATA.today ? '오늘 복습' : w.due ? `다음 복습 ${md(w.due)}` : '';
const sayBtns = w => `<div class="corner"><button class="say" data-a="say" data-w="${esc(w.word)}" data-v="female" aria-label="여자 목소리로 듣기">👩</button><button class="say" data-a="say" data-w="${esc(w.word)}" data-v="male" aria-label="남자 목소리로 듣기">👨</button></div>`;
const writeBtn = (w, label) => `<button class="btn ghost sm" data-a="write" data-id="${esc(w.id)}" aria-label="${esc(w.word)} 쓰기 연습">✏️${label ? ' ' + label : ''}</button>`;

/** ===== 그림: 돼지 저금통 (배 안 금화가 저금한 비율만큼 차오름) ===== */
function pig(pct, drop) {
  pct = Math.max(0, Math.min(1, pct || 0));
  const h = Math.round(72 * Math.max(0.04, pct));
  const coins = [];
  for (let i = 0; i < Math.min(9, Math.round(pct * 9) + 1); i++) coins.push(`<ellipse cx="${72 + (i % 5) * 15 + (i > 4 ? 7 : 0)}" cy="${130 - (i > 4 ? 12 : 0) - h * 0.15}" rx="8" ry="3.5" fill="#ffd54a" stroke="#c98f00"/>`);
  return `<svg viewBox="0 0 230 175" role="img" aria-label="저금통에 단어 ${Math.round(pct * 100)}% 저금됨">
  <defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb0c8"/><stop offset="1" stop-color="#ff6f98"/></linearGradient>
  <linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#f5b400"/></linearGradient>
  <clipPath id="belly"><ellipse cx="108" cy="100" rx="50" ry="38"/></clipPath></defs>
  <ellipse cx="112" cy="163" rx="78" ry="8" fill="#000" opacity=".12"/>
  <g fill="#e8608a"><rect x="58" y="124" width="20" height="34" rx="7"/><rect x="88" y="130" width="20" height="30" rx="7"/><rect x="128" y="130" width="20" height="30" rx="7"/><rect x="156" y="124" width="20" height="34" rx="7"/></g>
  <path d="M30 86c-14-2-16 14-4 14s8-16-4-12" fill="none" stroke="#e8608a" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="112" cy="92" rx="84" ry="64" fill="url(#pg)"/>
  <ellipse cx="80" cy="54" rx="32" ry="12" fill="#fff" opacity=".35"/>
  <path d="M146 42 166 10 178 52Z" fill="#ff86a8"/>
  <rect x="92" y="30" width="46" height="8" rx="4" fill="#c94a74"/>
  <g clip-path="url(#belly)"><rect x="50" y="56" width="120" height="90" fill="#fff4f8"/><rect x="50" y="${138 - h}" width="120" height="${h + 10}" fill="url(#gd)"/>${coins.join('')}</g>
  <ellipse cx="108" cy="100" rx="50" ry="38" fill="none" stroke="#fff" stroke-width="4"/>
  <circle cx="164" cy="74" r="6" fill="#2b1d2b"/><circle cx="166" cy="72" r="2" fill="#fff"/>
  <ellipse cx="192" cy="98" rx="22" ry="18" fill="#ff9dba" stroke="#e8608a" stroke-width="3"/>
  <ellipse cx="185" cy="98" rx="3.5" ry="5" fill="#c94a74"/><ellipse cx="199" cy="98" rx="3.5" ry="5" fill="#c94a74"/>
  ${drop ? '<g class="coin"><ellipse cx="115" cy="20" rx="12" ry="12" fill="#ffd54a" stroke="#c98f00" stroke-width="3"/><text x="115" y="25" text-anchor="middle" font-size="13" font-weight="700" fill="#8a5b00">₩</text></g>' : ''}
  </svg>`;
}

/** 👤 사진이 있으면 동그란 사진, 없으면 이모지 (공용 프로필 common/profile-kit.js — 세 앱 같이) */
function face(p, size) { return window.ProfileKit ? ProfileKit.avatar(p, size) : `<span style="font-size:${Math.round(size * 0.72)}px;line-height:1">${esc((p && p.emoji) || '🙂')}</span>`; }

/** 👨 아빠 / 👩 엄마: 누가 했는지 이름 (공용 parent-kit.js). 모르면 '부모님' */
function byName(id) { if (!id) return ''; return window.ParentKit ? ParentKit.label(id, DATA.parents) : '부모님'; }
const byTag = id => id ? ` <span class="tag">${esc(byName(id))}</span>` : '';

/** ===== 잠금·프로필·PIN ===== */
function vLock() {
  return `<main class="wrap center narrow" style="padding-top:6vh">${pig(0.55)}
  <h1 style="margin:8px 0">영단어 저금통</h1><p class="muted">매일 조금씩 저금하는 우리 집 단어장</p>
  <form data-a="login" class="card"><label for="fpw" class="muted">가족 비밀번호</label>
  <input id="fpw" class="inp" type="password" autocomplete="current-password" style="margin:8px 0 12px" data-focus>
  <label class="row muted" style="justify-content:flex-start;gap:8px;margin-bottom:12px"><input type="checkbox" id="remember" checked style="width:22px;height:22px"> 이 기기 기억하기</label>
  <button class="btn big">들어가기</button>${STATE.lockErr ? `<p class="err">${esc(STATE.lockErr)}</p>` : ''}</form>
  <p class="demo">챙김이·논술홈런과 같은 가족 비밀번호예요.</p></main>`;
}
/** 첫 화면 그림: ABC 동전이 들어가는 돼지 저금통 (A 시안) */
function abcPig() {
  return `<svg class="abcpig" viewBox="0 0 220 150" role="img" aria-label="ABC 동전이 들어가는 돼지 저금통">
  <g class="drop1"><circle cx="62" cy="26" r="18" fill="#f5b400"/><text x="62" y="33" text-anchor="middle" font-family="Jua" font-size="20" fill="#5a3d00">A</text></g>
  <g class="drop2"><circle cx="110" cy="14" r="14" fill="#ffcc33"/><text x="110" y="20" text-anchor="middle" font-family="Jua" font-size="16" fill="#5a3d00">B</text></g>
  <g class="drop3"><circle cx="156" cy="28" r="16" fill="#f5b400"/><text x="156" y="34" text-anchor="middle" font-family="Jua" font-size="18" fill="#5a3d00">C</text></g>
  <ellipse cx="110" cy="100" rx="78" ry="46" fill="#ff7aa2"/><rect x="92" y="58" width="36" height="7" rx="3.5" fill="#c2185b"/>
  <ellipse cx="182" cy="98" rx="16" ry="13" fill="#ff9dbb"/><circle cx="177" cy="97" r="3" fill="#c2185b"/><circle cx="187" cy="97" r="3" fill="#c2185b"/>
  <circle cx="156" cy="84" r="5" fill="#3a1d2e"/><path d="M58 64 L66 44 L80 62 Z" fill="#ff7aa2"/>
  <rect x="62" y="134" width="16" height="14" rx="4" fill="#e85c88"/><rect x="138" y="134" width="16" height="14" rx="4" fill="#e85c88"/></svg>`;
}
/** 첫 화면 (A 시안): 아이 카드 한 줄에 1명 — 사진·이름·학년·저금 수·연속 날·오늘 한 양 */
function vProfiles() {
  const C = DATA.homeCards || {};
  const card = k => {
    const c = C[k.id], off = k.status === 'paused';
    const sub = [k.grade, c ? `저금 ${c.saved}개` : '', c && c.streak ? `${c.streak}일 연속 🔥` : ''].filter(Boolean).join(' · ');
    const badge = off ? '<span class="hb off">쉬는 중</span>' : c && c.done ? `<span class="hb on">오늘 ${c.today}개 ✓</span>` : c && c.today ? `<span class="hb on">오늘 ${c.today}개</span>` : c ? '<span class="hb">시작 전</span>' : '';
    return `<button data-a="pickKid" data-id="${esc(k.id)}" class="hcard ${off ? 'off' : ''}"><span class="hav">${face(k, 60)}</span><span class="hinfo"><span class="jua hname">${esc(k.nickname)}</span><span class="hsub">${esc(sub)}</span></span>${badge}</button>`;
  };
  return `<main class="homeA"><div class="hin">${abcPig()}
  <h1 class="htitle">영단어 저금통</h1><p class="htag">한 단어씩 쏙! 오늘도 저금하러 왔나요?</p>
  <div class="hlist">${DATA.profiles.map(card).join('')}</div>
  <button class="hparent" data-a="parentGo">👨‍👩‍👧 부모 모드 (아빠 · 엄마)</button>
  <p class="hfoot">우리 집 가족 앱 · 챙김이 · 논술홈런과 같은 ⭐ 별 지갑</p>
  <button class="btn ghost sm" data-a="logout" style="margin-top:6px">이 기기에서 로그아웃</button></div></main>`;
}
function vPin() {
  const k = DATA.profiles.find(x => x.id === STATE.pin.target) || {};
  const title = STATE.pin.stage === 'new' ? '새 숫자 4개를 정해요' : STATE.pin.stage === 'again' ? '한 번 더 눌러요' : `${esc(k.nickname)}의 숫자`;
  return `<main class="wrap center narrow" style="padding-top:5vh"><div>${face(k, 72)}</div><h2>${title}</h2>
  <div class="pinbox">${[0, 1, 2, 3].map(i => `<i class="${STATE.pin.buf.length > i ? 'on' : ''}"></i>`).join('')}</div>
  ${STATE.pin.err ? `<p class="err">${esc(STATE.pin.err)}</p>` : ''}
  <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-a="key" data-d="${n}">${n}</button>`).join('')}<button data-a="back" style="font-size:17px">← 뒤로</button><button data-a="key" data-d="0">0</button><button data-a="key" data-d="del" aria-label="지우기">⌫</button></div></main>`;
}
function vParentPw() {
  return `<main class="wrap center narrow" style="padding-top:6vh"><h2>부모 비밀번호</h2>
  <form data-a="parentEnter" class="card"><input class="inp" type="password" aria-label="부모 비밀번호" data-focus style="margin-bottom:12px"><button class="btn big">부모 모드 열기</button>
  ${STATE.lockErr ? `<p class="err">${esc(STATE.lockErr)}</p>` : ''}</form>
  <button class="btn ghost sm" data-a="back">← 뒤로</button></main>`;
}

/** ===== 위쪽 막대 ===== */
function vBar() {
  const isP = STATE.role === 'parent';
  const me = DATA.me || {};
  const left = isP ? esc(DATA.me ? byName(DATA.me) : '👨‍👩‍👧 부모') : `${face(me, 24)} ${esc(me.nickname || '')}`;
  const kit = `<button class="ic" data-a="kit-guide" aria-label="사용법">❓</button><button class="ic" data-a="kit-clock" aria-label="큰 시계">🕐</button><button class="ic" data-a="kit-timer" aria-label="초시계">⏱</button>`;
  const money = isP ? '' : `<button class="chip" data-a="tab" data-t="bank" aria-label="내 코인">🪙 ${coinBal()}</button><button class="chip" data-a="tab" data-t="shop" aria-label="내 별 · 상점">⭐ ${esc(me.stars ?? 0)} 🛒</button>`;
  return `<header class="bar"><span class="t">🐷 영단어 저금통</span>${kit}${money}<span class="chip who">${left}</span><button class="btn ghost sm out" data-a="lock" aria-label="나가기 (처음 화면)">🚪<span class="${isP ? '' : 'lbl'}"> 나가기</span></button></header>
  ${STATE.pending ? `<div class="banner">📮 보내지 못한 공부 기록이 있어요. <button class="btn sm" data-a="resend">다시 보내기</button></div>` : ''}`;
}

/** ===== 아이 화면 ===== */
function vKidTabs() {
  const t = [['home', '🏠', '홈'], ['store', '📚', '단어 창고'], ['decks', '📒', '단어장'], ['wrong', '🔁', '오답 노트'], ['bank', '📗', '내 통장']];
  if (DATA.settings.canAdd) t.push(['add', '➕', '단어 넣기']);
  return `<nav class="tabs">${t.map(([id, ic, n]) => `<button data-a="tab" data-t="${id}" class="${STATE.tab === id ? 'on' : ''}"><span class="ic2">${ic}</span>${n}</button>`).join('')}</nav>`;
}
function vKid() {
  if (STATE.ses) return vSession();
  if (DATA.settings.status !== 'active') return `<div class="card center" style="margin-top:30px"><div style="font-size:60px">🐷</div><h2>아직 준비 중이에요</h2><p class="muted">부모님이 영단어 저금통을 켜 주시면 시작해요.</p></div>`;
  if (STATE.tab === 'decks') return vDecks();
  if (STATE.tab === 'wrong') return vWrong();
  if (STATE.tab === 'bank') return vBank();
  if (STATE.tab === 'add') return vAdd(false);
  if (STATE.tab === 'store') return vStore(false);
  if (STATE.tab === 'shop') return vShop();
  return vKidHome();
}
function vKidHome() {
  const ws = activeWords(), saved = ws.filter(w => w.box > 0).length, grad = ws.filter(w => w.grad).length;
  const { nw, rv } = plan(), mins = Math.max(3, Math.round((nw.length * 40 + rv.length * 15) / 60));
  const T = DATA.today_, deck = latestDeck(), pend = DATA.decks.filter(d => d.status === 'pending').length;
  const wn = ws.filter(w => w.note), rvWrong = rv.filter(w => w.note).length, needW = wn.filter(w => w.writeNeeded).length;
  const cnt = [0, 1, 2, 3, 4, 5].map(b => ws.filter(w => w.box === b && !w.grad).length).concat(grad), mx = Math.max(1, ...cnt);
  const days = []; for (let n = -6; n <= 0; n++) days.push(addDays(DATA.today, n));
  const wd = ['일', '월', '화', '수', '목', '금', '토'];
  const next = MILESTONES.find(m => m > saved) || saved;
  const C = DATA.rule.coin, repLeft = Math.max(0, 2 - T.repeat);
  const dow = new Date(DATA.today + 'T12:00').getDay(), dTest = deck && deck.test ? Math.round((Date.parse(deck.test) - Date.parse(DATA.today)) / 86400000) : null;
  return `<section class="hero">${pig(ws.length ? saved / ws.length : 0)}
    <div><h1>${esc(DATA.me.nickname)}의 저금통</h1><div class="row" style="margin-top:10px;align-items:baseline;justify-content:flex-start"><span class="big-num">${saved}</span><span>개 저금 · 전체 ${ws.length}개</span></div>
    <p class="muted" style="margin:6px 0 0">💎 졸업 ${grad}개 · 다음 기념 ${next}개까지 ${Math.max(0, next - saved)}개</p></div></section>
  <div class="card">${T.daily
      ? `<h2>오늘 저금 끝! 🎉</h2><p class="muted">반복 연습은 끝까지 하면 🪙+${C.repeat[0]}, 한 번 더 하면 🪙+${C.repeat[1]} (오늘 남은 보너스 ${repLeft}번)</p><button class="btn ghost" data-a="start" data-k="repeat">🔄 반복 연습 (10개)</button>`
      : (nw.length + rv.length)
        ? `<h2>오늘 저금할 단어</h2><p style="margin:6px 0 14px">새 단어 <b>${nw.length}개</b> + 복습 <b>${rv.length}개</b>${rvWrong ? ` (오답 ${rvWrong}개 포함)` : ''} · 약 ${mins}분</p><button class="btn big" data-a="start" data-k="daily">오늘 저금 시작</button>`
        : `<h2>오늘은 복습할 단어가 없어요</h2><p class="muted">「📚 단어 창고」에서 단어를 골라 바로 시작할 수 있어요.</p><button class="btn" data-a="tab" data-t="store">📚 단어 창고 열기</button>${ws.some(w => w.box > 0) ? '<button class="btn ghost" data-a="start" data-k="repeat">🔄 반복 연습</button>' : ''}`}</div>
  ${deck && deck.test ? `<div class="card ${dTest === 1 ? 'gold' : ''}"><div class="row"><div class="grow"><h3>${dTest === 1 ? '내일 과외! ' : ''}모의 시험</h3><p class="muted" style="margin:4px 0 0">「${esc(deck.title)}」 ${DATA.words.filter(w => w.deckId === deck.id).length}개 · ${dTest > 0 ? `시험까지 D-${dTest}` : dTest === 0 ? '오늘 시험' : '지난 시험'} · 틀린 단어 재시험 2번까지</p></div><button class="btn gold" data-a="start" data-k="test">시험 보기</button></div></div>` : ''}
  ${wn.length ? `<button class="card row linkcard" data-a="tab" data-t="wrong"><span style="font-size:28px">🔁</span><div class="grow"><b>오답 노트 ${wn.length}개</b><div class="muted">${needW ? `✏️ 쓰기 먼저 ${needW}개 · ` : ''}다른 날 ${DATA.rule.overNeed}번 연속 맞히면 극복 🏅</div></div><span>›</span></button>` : ''}
  ${pend ? `<p class="muted">⏳ 내가 넣은 단어장 ${pend}개가 부모님 확인을 기다려요.</p>` : ''}
  <div class="card"><h3 style="margin-bottom:10px">이번 주 저금</h3><div class="week">${days.map(d => { const on = DATA.sessions.some(s => s.date === d && s.kind === 'daily'); return `<div><div class="muted">${wd[new Date(d + 'T12:00').getDay()]}</div><span class="${on ? 'on' : ''}">${on ? '🪙' : ''}</span></div>`; }).join('')}</div></div>
  <div class="card"><h3>단계별 단어</h3><p class="muted" style="margin:2px 0 10px">복습 날에 맞히면 다음 단계로 올라가요. 5단계에서 또 맞히면 졸업!</p>
    <div class="stages">${cnt.map((c, i) => `<div><b>${c}</b><i style="height:${Math.round(c / mx * 60)}px;${i === 6 ? 'background:var(--blue)' : i === 0 ? 'background:var(--line)' : ''}"></i>${i === 6 ? '졸업' : i === 0 ? '새' : i + '단계'}</div>`).join('')}</div>
    <p class="muted" style="margin:8px 0 0">다시 나오는 날: 1단계 1일 · 2단계 2일 · 3단계 4일 · 4단계 7일 · 5단계 14일 뒤</p></div>`;
}
function vDecks() {
  const decks = DATA.decks.slice().sort((a, b) => (a.lesson || a.created) < (b.lesson || b.created) ? 1 : -1);
  return `<h1 class="pt">📒 내 단어장</h1><p class="muted">수업마다 단어장이 하나씩 쌓여요. ✏️로 쓰기 연습을 할 수 있어요.</p>
  ${decks.map((d, i) => { const ws = DATA.words.filter(w => w.deckId === d.id); return `<details class="card" ${i === 0 ? 'open' : ''}><summary><div class="grow"><h3>${esc(d.title)}</h3><span class="muted">${md(d.lesson || d.created)} · ${ws.length}개${d.reviewedBy ? ` · ✅ ${esc(byName(d.reviewedBy))} 확인` : ''}</span></div>${d.status === 'pending' ? '<span class="tag wait">부모 확인 대기</span>' : ''}</summary>
    <ul class="list">${ws.map(w => `<li><button class="say sm" data-a="say" data-w="${esc(w.word)}" aria-label="${esc(w.word)} 듣기">🔊</button><div class="grow"><div class="w">${w.emoji ? esc(w.emoji) + ' ' : ''}${esc(w.word)}</div><div class="muted">${esc(w.meaning)}</div></div>${d.status === 'active' ? `<div class="right">${dots(w)}<div class="muted small">${dueText(w)}</div></div>${writeBtn(w)}` : ''}</li>`).join('')}</ul></details>`; }).join('') || '<p class="card">아직 단어장이 없어요.</p>'}`;
}
function vWrong() {
  const all = activeWords().filter(w => w.note || w.over > 0);
  const open = all.filter(w => w.note).sort((a, b) => (b.writeNeeded - a.writeNeeded) || (b.wr - a.wr)), done = all.filter(w => !w.note);
  const tagOf = w => `<span class="tag o-no">${w.tag === 'unknown' ? '모름' : '틀림'}</span>`;
  const n = DATA.rule.overNeed;
  return `<div class="row pt"><h1 class="grow">🔁 오답 노트</h1>${open.some(w => !w.writeNeeded) ? '<button class="btn sm" data-a="start" data-k="wrong">오답만 복습</button>' : ''}</div>
  <p class="muted">틀리거나 모른 단어는 여기 계속 남아요. <b>✏️ 쓰기를 먼저</b> 끝내고, 서로 다른 날 ${n}번 연속 맞히면 극복 🏅 (기록은 지우지 않아요)</p>
  ${open.length ? open.map(w => `<div class="card rel">${sayBtns(w)}<div class="pr"><div class="word md">${esc(w.word)}</div><div class="mean sm">${esc(w.meaning)}</div></div>
    <div class="chips" style="margin-top:8px">${tagOf(w)}<span class="tag o-no">${w.wr}번 틀림</span>${w.h ? `<span class="tag o-hint">힌트 ${w.h}번</span>` : ''}<span class="tag">극복까지 <span class="dots" style="margin-left:4px">${Array.from({ length: n }, (_, i) => `<i class="${w.overDays.length > i ? 'on' : ''}"></i>`).join('')}</span></span></div>
    ${w.hint ? `<p style="margin:10px 0 0">💡 ${esc(w.hint)}</p>` : ''}
    <div class="row" style="margin-top:10px;justify-content:flex-start">${w.writeNeeded ? `<button class="btn gold" data-a="write" data-id="${esc(w.id)}">✏️ 쓰기 먼저 (필수)</button>` : `<span class="muted small">✏️ 쓰기 완료 · 다음 복습부터 극복 횟수를 세요</span>${writeBtn(w, '또 쓰기')}`}</div></div>`).join('') : '<p class="card">극복할 단어가 없어요. 멋져요! 🎉</p>'}
  ${done.length ? `<div class="card"><h3>🏅 극복한 단어 ${done.length}개</h3><ul class="list">${done.map(w => `<li><div class="grow"><span class="w">${esc(w.word)}</span> <span class="muted">${esc(w.meaning)}</span></div><span class="muted small">${w.wr}번 틀렸지만 극복!</span></li>`).join('')}</ul></div>` : ''}`;
}
function vBank() {
  const ws = activeWords(), total = ws.filter(w => w.box > 0).length;
  const prev = [...MILESTONES].reverse().find(m => m <= total) || 0, next = MILESTONES.find(m => m > total) || total;
  const C = DATA.coins, ex = DATA.rule.exchange, st = starFor(C.week), nx = ex.find(([n]) => n > C.week);
  const days = []; for (let n = -13; n <= 0; n++) days.push(addDays(DATA.today, n));
  const per = days.map(d => DATA.sessions.filter(s => s.date === d).reduce((n, s) => n + s.o.right + s.o.hint, 0)), mx = Math.max(1, ...per);
  const over = ws.reduce((n, w) => n + (w.over > 0 ? 1 : 0), 0), grad = ws.filter(w => w.grad).length;
  const why = { answer: '저금', daily: '오늘 분량 완료', repeat: '반복 연습', wrong: '오답 복습', over: '오답 극복', test90: '모의 시험 90점↑', retest: '재시험', write: '✏️ 쓰기', hint: '한 글자 보기', manual: '부모님' };
  return `<h1 class="pt">📗 ${esc(DATA.me.nickname)}의 단어 통장</h1>
  <button class="card row linkcard" data-a="myEmoji" style="padding:10px 14px">${face(DATA.me, 44)}<div class="grow"><b>${esc(DATA.me.nickname)}</b><div class="muted small">내 이모지 바꾸기 → (사진은 부모님이 바꿔요)</div></div></button>
  <div class="card passbook"><div class="row" style="align-items:baseline"><span class="big-num">${total}</span><span class="grow">개 저금</span><span class="muted">💎 졸업 ${grad} · 🏅 극복 ${over}</span></div>
    <div class="prog" style="margin:12px 0 4px;height:14px"><i style="width:${Math.round((total - prev) / Math.max(1, next - prev) * 100)}%"></i></div>
    <div class="row muted small"><span class="grow">${prev ? `🎖️ ${prev}개 달성` : '첫 기념까지'}</span><span>다음 기념 ${next}개 (${Math.max(0, next - total)}개 남음)</span></div>
    <div class="chips" style="margin-top:10px">${MILESTONES.map(m => `<span class="tag ${total >= m ? 'wait' : ''}">${total >= m ? '🎖️' : '○'} ${m}</span>`).join('')}</div></div>
  <div class="card"><h3>최근 2주 저금</h3><div class="spark">${per.map((v, i) => `<div title="${md(days[i])} ${v}개"><i style="height:${Math.round(v / mx * 70)}px"></i><span>${i % 2 === 1 ? md(days[i]) : ''}</span></div>`).join('')}</div></div>
  <div class="card"><div class="row"><h3 class="grow">🪙 코인 지갑</h3><span class="big-num" style="font-size:34px">${coinBal()}</span></div>
    <div class="stat"><span>이번 주 모은 코인</span><b>${C.week}코인</b></div>
    <div class="stat"><span>이번 주 ⭐로 바뀔 양</span><b>${st ? `⭐ ${st}` : '-'}</b></div>
    <div class="stat"><span>오늘 받은 코인 (하루 최대 ${DATA.rule.capDay})</span><b>${DATA.today_.coins}</b></div>
    <p class="muted" style="margin:6px 0 0">${nx ? `${nx[0] - C.week}코인 더 모으면 ⭐ ${nx[1]}` : '이번 주 최고 구간 달성! 🎉'} · 일요일 밤에 ⭐로 바뀌어요 (${ex.map(([n, v]) => `${n}↑ ⭐${v}`).join(' · ')})</p>
    <ul class="list" style="margin-top:8px">${C.log.slice(0, 12).map(l => `<li><span class="muted" style="width:44px">${md(l.date)}</span><span class="grow">${esc(l.memo || why[l.reason] || l.reason)}${byTag(l.by)}</span><b style="color:${l.amount < 0 ? 'var(--bad)' : 'var(--ok)'}">${l.amount > 0 ? '+' : ''}${l.amount}</b></li>`).join('') || '<li class="muted">아직 코인 기록이 없어요.</li>'}</ul></div>
  <div class="card"><h3>입금 내역</h3><ul class="list">${DATA.sessions.slice(0, 14).map(s => `<li style="flex-wrap:wrap"><span class="muted" style="width:44px">${md(s.date)}</span><span class="grow">${KIND_NAME[s.kind] || s.kind}${s.round ? ` ${s.kind === 'test' ? '재시험 ' : ''}${s.round}차` : ''}${byTag(s.by)}</span><b style="color:var(--ok)">+${s.o.right + s.o.hint}개</b><div style="flex-basis:100%;padding-left:54px">${outChips(s.o)}</div></li>`).join('') || '<li class="muted">아직 기록이 없어요.</li>'}</ul></div>`;
}

/** ===== 공부 세션 ===== */
function hintView(q, s) {
  const base = q.type === 'hint' ? 1 : 0, show = base + s.hints, w = q.w.word;
  if (!show && !s.ans) return '';
  return `<div class="jua hintline">${[...w].map((c, i) => c === ' ' ? '&nbsp;' : (i < show || s.ans) ? esc(c) : '_').join(' ')}</div>`;
}
function vSession() {
  const s = STATE.ses;
  const title = s.kind === 'test' ? (s.round ? `재시험 ${s.round}차` : '모의 시험') : KIND_NAME[s.kind];
  const quit = `<button class="btn ghost sm" data-a="quit">그만하기</button>`;
  if (s.phase === 'cards') {
    const w = s.cards[s.ci];
    return `<div class="row" style="margin-bottom:10px"><h2 class="grow">새 단어 외우기 ${s.ci + 1}/${s.cards.length}</h2>${quit}</div>
    <div class="prog"><i style="width:${(s.ci + 1) / s.cards.length * 100}%"></i></div>
    <div class="flash" style="margin-top:14px" data-a="flip" role="button" tabindex="0">${sayBtns(w)}<div class="word">${w.emoji && !s.flip ? esc(w.emoji) + ' ' : ''}${esc(w.word)}</div>${w.pos ? `<span class="tag">${esc(w.pos)}</span>` : ''}
      ${s.flip ? `<div class="mean">${w.emoji ? esc(w.emoji) + ' ' : ''}${esc(w.meaning)}</div>${DATA.settings.quizMode !== 'listen' && w.ex ? `<div class="muted" style="font-size:17px">${esc(w.ex)}</div><button class="btn ghost sm" data-a="sayEx">🔊 예문 듣기</button>` : ''}` : '<div class="muted">뜻을 떠올려 보고 카드를 눌러 확인해요</div>'}</div>
    <div class="row" style="margin-top:14px">${writeBtn(w)}<button class="btn ghost" data-a="prevCard" ${s.ci ? '' : 'disabled'}>← 이전</button><button class="btn grow" data-a="nextCard">${s.ci + 1 < s.cards.length ? '다음 →' : '확인 문제 풀기 →'}</button></div>
    <p class="demo">카드만 보고는 저금이 안 돼요. 다음 확인 문제에서 맞혀야 저금돼요.</p>`;
  }
  if (s.phase === 'quiz') {
    const q = s.qs[s.qi], w = q.w, a = s.ans;
    const passBtn = !a && !q.passed ? `<button type="button" class="btn ghost" data-a="pass" ${passLeft() > 0 ? '' : 'disabled'}>패스 ${passLeft()}/${DATA.rule.passMax}</button>` : '';
    const unknownBtn = !a ? `<button type="button" class="btn ghost" data-a="unknown">모름</button>` : '';
    let body = '';
    if (q.type === 'choice' || q.type === 'listen') {
      const head = q.type === 'listen'
        ? `<div class="flash" data-a="sayQ" role="button" tabindex="0" style="min-height:200px">${sayBtns(w)}<div style="font-size:64px">🔊</div><div class="mean">눌러서 듣고 골라요</div>${a ? `<div class="word md">${esc(w.word)}</div>` : ''}</div>`
        : `<div class="flash" style="min-height:200px">${sayBtns(w)}<div class="word">${esc(w.word)}</div><div class="muted">${q.passed ? '↩️ 아까 패스한 단어예요. ' : ''}알맞은 뜻을 골라요</div></div>`;
      body = head + `<div class="opts">${q.opts.map((o, i) => { let c = ''; if (a) { if (o.id === w.id) c = 'ok'; else if (a.pick === i) c = 'no'; } return `<button class="${c}" data-a="pick" data-i="${i}" ${a ? 'disabled' : ''}>${q.type === 'listen' && o.emoji ? `<span class="em">${esc(o.emoji)}</span>` : ''}${esc(o.text)}</button>`; }).join('')}</div>`;
      if (!a) body += `<div class="row" style="margin-top:10px;justify-content:flex-start">${unknownBtn}${passBtn}</div>`;
    } else {
      const mh = maxHints(q), cost = DATA.rule.hintCost[s.hints + 1] || 0;
      const hintBtn = s.hints < mh ? `<button type="button" class="btn ghost" data-a="hint">${s.hints === 0 ? '한 글자 보기 (무료)' : `한 글자 더 (🪙${cost})`}</button>` : `<button type="button" class="btn ghost" disabled>힌트 끝</button>`;
      body = `<div class="flash" style="min-height:190px">${a ? sayBtns(w) : ''}<div class="muted">${q.passed ? '↩️ 아까 패스한 단어예요. ' : ''}영어로 써 보세요</div><div class="mean big">${esc(w.meaning)}</div>${w.pos ? `<span class="tag">${esc(w.pos)}</span>` : ''}${hintView(q, s)}${s.hints ? `<div class="muted">힌트 ${s.hints}번 사용</div>` : ''}</div>
      <form data-a="spellGo" style="margin-top:14px"><input class="inp" id="spellIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="여기에 영어로" ${a ? `disabled value="${esc(a.given)}"` : 'data-focus'} style="font-size:24px;text-align:center">
      ${a ? '' : `<div class="row" style="margin-top:10px">${hintBtn}${unknownBtn}${passBtn}<button class="btn grow">확인</button></div>
        <p class="muted small" style="margin:8px 0 0">힌트 쓰고 맞히면 "힌트 정답"(단계 그대로) · 모르면 "모름" · 패스는 정답을 보고 맨 뒤로 보내요(하루 ${DATA.rule.passMax}번)</p>`}</form>`;
    }
    let fb = '';
    if (a) {
      const ans = `<b>${esc(w.word)}</b> = ${esc(w.meaning)}`;
      const msg = {
        right: a.due ? '정답! 🪙 저금 단계 ↑' : '정답! (오늘은 복습 날이 아니라 단계·코인은 그대로)',
        hint: a.due ? '힌트 정답! 단계는 그대로, 내일 다시 나와요' : '힌트 정답!',
        passRight: '패스 뒤에 맞혔어요! 단계는 그대로, 내일 다시 나와요',
        wrong: `아쉬워요. 정답은 ${ans} · 오답 노트로 (✏️ 쓰기 필수)`,
        unknown: `정답은 ${ans} · 오답 노트 "모름"으로 (✏️ 쓰기 필수)`,
        pass: `패스! 정답은 ${ans} · 잘 보고 기억해요. 맨 뒤에서 다시 나와요`,
      }[a.out];
      const cls = { right: 'ok', hint: 'hint', passRight: 'hint', wrong: 'no', unknown: 'no', pass: 'pass' }[a.out];
      fb = `<div class="fb o-${cls}">${msg}</div><div class="row" style="margin-top:12px">${['wrong', 'unknown'].indexOf(a.out) > -1 ? writeBtn(w, '지금 쓰기') : ''}<button class="btn big grow" data-a="nextQ" data-focus>${s.qi + 1 < s.qs.length ? '다음 문제 →' : '결과 보기'}</button></div>`;
    }
    return `<div class="row" style="margin-bottom:10px"><h2 class="grow">${title} ${s.qi + 1}/${s.qs.length}</h2><span class="chip">🪙 ${coinBal()}</span>${quit}</div>
    <div class="prog"><i style="width:${s.qi / s.qs.length * 100}%"></i></div><div style="margin-top:14px">${body}${fb}</div>`;
  }
  if (s.phase === 'sending') return `<div class="card center" style="margin-top:30px"><div style="font-size:50px">📮</div><h2>저금하는 중…</h2></div>`;
  // 결과 (서버 계산)
  const r = s.result || {}, o = r.o || s.localO;
  const good = (o.right || 0) + (o.hint || 0);
  const answered = s.log.filter(x => x.result !== 'pass');
  const miss = answered.filter(x => x.result === 'wrong' || x.result === 'unknown');
  const canRetest = s.kind === 'test' && miss.length && s.round < DATA.rule.retestMax;
  const wById = id => DATA.words.find(w => w.id === id) || {};
  return `<section class="center">${pig(Math.min(1, good / Math.max(1, answered.length)), true)}
    <h1>${s.kind === 'test' ? `${s.round ? `재시험 ${s.round}차` : '모의 시험'} ${good}/${answered.length}` : `동전 ${good}개 저금!`}</h1>
    ${r.offline ? '<p class="err">인터넷이 끊겨 기록을 이 기기에 모아 뒀어요. 연결되면 「다시 보내기」를 눌러 주세요.</p>' : `<p class="muted">🪙 이번에 ${r.earned >= 0 ? '+' : ''}${r.earned || 0} · 지갑 ${coinBal()}코인</p>`}
    <div style="display:flex;justify-content:center">${outChips(o)}</div></section>
  ${r.got && r.got.length ? `<div class="card"><h3>받은 코인</h3><ul class="list">${r.got.map(g => `<li><span class="grow">${esc(g.memo)}</span><b style="color:${g.amount < 0 ? 'var(--bad)' : 'var(--ok)'}">${g.amount > 0 ? '+' : ''}${g.amount}</b></li>`).join('')}</ul>${DATA.today_.coins >= DATA.rule.capDay ? `<p class="muted small">오늘 코인 최대(${DATA.rule.capDay})에 닿았어요. 공부 기록은 그대로 저금돼요.</p>` : ''}</div>` : ''}
  ${r.overs && r.overs.length ? `<div class="card center"><h3>🏅 오답 극복 ${r.overs.length}개!</h3><p>${r.overs.map(id => esc(wById(id).word)).join(', ')}</p></div>` : ''}
  ${r.chaenggim ? '<p class="card">✅ 챙김이의 「📘 영어 단어」 할 일이 완료됐어요.</p>' : ''}
  ${canRetest ? `<button class="btn big gold" data-a="retest">틀린 단어 ${miss.length}개 재시험 (${s.round + 1}차)</button>` : ''}
  ${miss.length ? `<div class="card"><h3>오답 노트로 간 단어 — ✏️ 쓰기 필수</h3><ul class="list">${miss.map(x => { const w = wById(x.wordId); return `<li><button class="say sm" data-a="say" data-w="${esc(w.word)}" aria-label="듣기">🔊</button><div class="grow"><span class="w">${esc(w.word)}</span> <span class="muted">${esc(w.meaning)}</span></div><span class="tag o-no">${OUT[x.result][0]}</span>${w.writeNeeded !== false ? writeBtn(w) : '<span class="muted small">✏️ 완료</span>'}</li>`; }).join('')}</ul></div>` : ''}
  <button class="btn big ${canRetest ? 'ghost' : ''}" data-a="sesEnd">홈으로</button>`;
}

/** ===== ✏️ 쓰기 팝업 ===== */
function vWritePad() {
  const P = STATE.pad; if (!P) return '';
  const w = P.w, done = P.inked.filter(Boolean).length, all = P.inked.length;
  const lines = P.inked.map((v, i) => `<div class="line ${v ? 'done' : ''}"><span class="ln">${i < P.trace ? '따라' : i - P.trace + 1}</span><canvas data-line="${i}" aria-label="${i < P.trace ? '따라 쓰기 줄' : '혼자 쓰기 줄'}"></canvas><button class="btn ghost sm" data-a="padClear" data-i="${i}" aria-label="이 줄 지우기">↺</button></div>`).join('');
  return `<div class="modal" role="dialog" aria-label="${esc(w.word)} 쓰기 연습"><div class="sheet">
    <div class="row"><h2 class="grow">✏️ 단어 쓰기</h2><span class="muted small">오늘 ${P.count}/${DATA.rule.writePerWordDay}번</span><button class="btn ghost sm" data-a="padClose">닫기 ✕</button></div>
    ${P.step === 'lines' ? `<div class="padhead rel">${sayBtns(w)}<div class="word md">${esc(w.word)}</div><div class="mean sm">${esc(w.meaning)}</div></div>
      <p class="muted small" style="margin:6px 0">손가락이나 펜으로 써요. 첫 줄은 회색 글씨를 따라 쓰고, 다음 줄부터는 혼자 써요. (${done}/${all}줄)</p>
      <div class="lines">${lines}</div>
      <button class="btn big" style="margin-top:12px" data-a="padNext" ${done === all ? '' : 'disabled'}>${done === all ? '다 썼어요 → 마지막 확인' : `${all - done}줄 더 써요`}</button>`
    : `<div class="padhead center"><div class="muted">단어를 가렸어요. 뜻을 보고 키보드로 한 번 쳐 봐요!</div><div class="mean big">${esc(w.meaning)}</div></div>
      <form data-a="padCheck" style="margin-top:12px"><input class="inp" id="padIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="영어로" data-focus style="font-size:26px;text-align:center">
      ${P.err ? `<p class="err">${esc(P.err)}</p>` : ''}<div class="row" style="margin-top:10px"><button type="button" class="btn ghost" data-a="padBack">다시 보고 쓰기</button><button class="btn grow">완료!</button></div></form>`}
  </div></div>`;
}

/** ===== 단어 넣기 (아이: 첫째만 / 부모) ===== */
function vAdd(isParent) {
  const A = STATE.add;
  const review = A.mode === 'review';
  const kids = isParent ? DATA.kids : [];
  const kidSel = isParent && !review ? `<div class="seg">${kids.map(k => `<button data-a="addKid" data-id="${esc(k.id)}" class="${A.kid === k.id ? 'on' : ''}">${esc(k.emoji)} ${esc(k.nickname)}</button>`).join('')}</div>` : '';
  const methods = review ? '' : `<div class="seg">${[['paste', '📋 붙여넣기'], ['manual', '✏️ 직접 쓰기']].map(([m, n]) => `<button data-a="method" data-m="${m}" class="${A.method === m ? 'on' : ''}">${n}</button>`).join('')}<button disabled title="4단계에서 열려요">📷 사진 (준비 중)</button></div>
  <div class="row tplrow"><button class="btn ghost sm" data-a="tplDown">📥 양식 내려받기</button><label class="btn ghost sm" for="addFile">📤 양식 올리기</label><input id="addFile" type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" hidden><span class="muted small">엑셀·구글 시트에서 A열 영어, B열 뜻 → CSV로 저장해서 올려요</span></div>`;
  const src = !review && A.method === 'paste' ? `<textarea id="pasteBox" class="inp" placeholder="한 줄에 하나씩&#10;ancient 고대의&#10;borrow - 빌리다&#10;gather: 모으다">${esc(A.paste)}</textarea><button class="btn ghost" style="margin-top:8px" data-a="parse">표로 정리하기</button>` : '';
  const rows = A.rows.length || A.method === 'manual' || review ? `<table class="wt"><thead><tr><th>영어</th><th>뜻</th><th style="width:48px"></th></tr></thead><tbody>${A.rows.map((r, i) => `<tr class="${r.unclear ? 'unclear' : ''}"><td><input data-i="${i}" data-f="word" value="${esc(r.word)}" autocapitalize="off" spellcheck="false" aria-label="영어 ${i + 1}"></td><td><input data-i="${i}" data-f="meaning" value="${esc(r.meaning)}" placeholder="${r.unclear ? '뜻을 채워 주세요' : ''}" aria-label="뜻 ${i + 1}"></td><td><button class="btn ghost sm" data-a="delRow" data-i="${i}" aria-label="줄 지우기">✕</button></td></tr>`).join('')}</tbody></table>
    <button class="btn ghost sm" style="margin-top:8px" data-a="addRow">+ 줄 추가</button>` : '';
  const kidName = isParent ? ((kids.find(k => k.id === A.kid) || {}).nickname || '') : DATA.me.nickname;
  return `<h1 class="pt">${review ? '🔎 단어장 확인' : '➕ 단어 넣기'}</h1>${isParent && !review ? '<button class="card row linkcard" data-a="ptab" data-t="p-store"><span style="font-size:30px">📚</span><div class="grow"><b>단어 창고에서 고르기</b><div class="muted">학년·레벨·주제별 단어 843개 — 골라서 바로 저금 시작</div></div><span>→</span></button>' : ''}
  <p class="muted">${review ? `${esc(kidName)}이(가) 넣은 단어예요. 틀린 곳을 고치고 확인해 주세요.` : isParent ? '누구 단어장인지 고르고 단어를 넣어요. 이미 있는 단어는 합쳐져요.' : '내가 넣은 단어는 부모님이 확인한 뒤에 공부 목록에 나와요.'}</p>
  ${kidSel}<div class="card"><label class="muted" for="addTitle">단어장 이름</label><input id="addTitle" class="inp" value="${esc(A.title)}" style="margin:6px 0 10px">
  ${!review ? `<div class="row" style="justify-content:flex-start;margin-bottom:8px"><label class="muted small" for="addSrc">어디 단어</label><select id="addSrc" class="inp" style="width:auto;min-height:44px">${[['tutor', '과외'], ['academy', '학원'], ['school', '학교'], ['self', '혼자']].map(([v, n]) => `<option value="${v}" ${A.source === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <label class="muted small" for="addTest">시험 날</label><input id="addTest" type="date" class="inp" value="${esc(A.testDate)}" style="width:auto;min-height:44px"></div>` : ''}
  ${methods}${src}${rows}</div>
  ${A.rows.length ? `<button class="btn big" data-a="saveDeck">${review ? '확인하고 공부 목록에 넣기' : isParent ? `${esc(kidName)} 단어장에 저장 (${A.rows.length}개)` : `부모님께 확인 요청 (${A.rows.length}개)`}</button>` : ''}
  ${review ? `<div class="row" style="margin-top:10px"><button class="btn ghost grow" data-a="ptab" data-t="p-home">나중에</button><button class="btn ghost grow danger" data-a="delDeck">이 단어장 지우기</button></div>` : ''}`;
}

/** ===== 📚 단어 창고 (아이·부모 같은 화면) =====
 * 레벨 고르기 → 주제 고르기 → 단어에 체크 (이미 저금통에 있는 단어는 흐리게) → 「이 묶음 저금 시작」
 */
function vStore(isParent) {
  const S = STATE.store; if (!S) return '<p class="center muted" style="padding:40px">📚 창고를 여는 중…</p>';
  const lvs = (S.levels || []).filter(L => L.count);
  const kidSel = isParent ? `<div class="seg">${DATA.kids.map(k => `<button data-a="storeKid" data-id="${esc(k.id)}" class="${S.kid === k.id ? 'on' : ''}">${esc(k.emoji)} ${esc(k.nickname)}</button>`).join('')}</div>` : '';
  const head = `<h1 class="pt">📚 단어 창고</h1><p class="muted">${isParent ? '누구에게 줄지 고르고, ' : ''}레벨과 주제를 골라 단어에 체크하면 바로 저금이 시작돼요. 한 번에 ${S.max}개까지.</p>${kidSel}
  <div class="lvrow">${lvs.map(L => `<button data-a="storeLv" data-lv="${L.lv}" class="lvb ${S.level === L.lv ? 'on' : ''}"><span class="lvi">${L.icon}</span><b>${esc(L.name)}</b><span class="muted small">${esc(L.grade)} · ${L.count}개</span></button>`).join('')}
</div>${(S.levels || []).some(L => !L.count) ? `<p class="muted small" style="margin:0 0 6px">준비 중: ${(S.levels || []).filter(L => !L.count).map(L => `${L.icon} ${esc(L.name)}(${esc(L.grade)})`).join(' · ')}</p>` : ''}`;
  if (!S.level) return head + `<p class="card center muted">위에서 레벨을 골라 주세요. 처음이면 학년에 맞는 레벨부터!</p>`;
  const ws = S.words || []; if (!ws.length) return head + '<p class="center muted" style="padding:30px">불러오는 중…</p>';
  const topics = []; ws.forEach(w => { if (topics.indexOf(w.topic) < 0) topics.push(w.topic); });
  const cnt = t => ws.filter(w => w.topic === t && !w.have).length;
  const shown = ws.filter(w => !S.topic || w.topic === S.topic);
  const newN = shown.filter(w => !w.have).length, n = S.sel.length;
  return head + `<div class="seg topics"><button data-a="storeTopic" data-t="" class="${S.topic ? '' : 'on'}">전체 ${ws.filter(w => !w.have).length}</button>${topics.map(t => `<button data-a="storeTopic" data-t="${esc(t)}" class="${S.topic === t ? 'on' : ''}">${esc(t)} ${cnt(t)}</button>`).join('')}</div>
  <div class="row" style="margin:6px 0"><button class="btn ghost sm" data-a="storeAuto">🎲 ${S.topic ? esc(S.topic) + '에서' : ''} 10개 골라 줘</button><button class="btn ghost sm" data-a="storeClear" ${n ? '' : 'disabled'}>고른 것 비우기</button><span class="grow"></span><span class="muted small">새 단어 ${newN}개</span></div>
  <ul class="list card storelist">${shown.map(w => { const on = S.sel.indexOf(w.id) > -1;
    return `<li class="${w.have ? 'have' : ''}"><button class="say sm" data-a="say" data-w="${esc(w.word)}" aria-label="${esc(w.word)} 듣기">🔊</button>
    <button class="pickw ${on ? 'on' : ''}" data-a="storePick" data-id="${esc(w.id)}" ${w.have ? 'disabled' : ''} aria-pressed="${on}"><span class="ck">${w.have ? '✓' : on ? '✔' : ''}</span><span class="grow"><span class="w">${esc(w.word)}</span> <span class="muted">${esc(w.meaning)}</span></span>${w.have ? '<span class="tag">이미 있음</span>' : S.topic ? '' : `<span class="tag">${esc(w.topic)}</span>`}</button></li>`; }).join('')}</ul>
  <div class="storebar"><span class="grow nowrap"><b>${n}</b>/${S.max}개</span><button class="btn" data-a="storeGo" ${n ? '' : 'disabled'}>🐷 이 묶음 저금 시작</button></div>`;
}

/** ===== 🛒 공용 상점 (챙김이·논술홈런과 같은 상품·쿠폰·⭐ 지갑) ===== */
const SHOP_CAT = { snack: ['🍪', '간식'], game: ['🎮', '게임 시간'], family: ['🏡', '우리집 특권'], big: ['🎡', '큰 나들이'], theme: ['🎨', '챙김이 테마'], gift: ['🎁', '선물 쿠폰'] };
const ORDER_ST = { requested: ['⏳ 부모님 승인 기다림', 'wait'], owned: ['🎟️ 쓸 수 있어요', ''], useRequested: ['⏳ 쓰기 확인 기다림', 'wait'], used: ['✅ 썼어요', ''], declined: ['↩️ 이번엔 안 돼요', 'bad'] };
function vShop() {
  const D = STATE.shop;
  if (!D) return '<p class="center muted" style="padding:40px">🛒 상점을 여는 중…</p>';
  const cats = Object.keys(SHOP_CAT).filter(c => D.shop.some(x => x.category === c));
  const cat = cats.indexOf(STATE.shopCat) > -1 ? STATE.shopCat : cats[0];
  const items = D.shop.filter(x => x.category === cat);
  const live = D.orders.filter(o => ['requested', 'owned', 'useRequested'].indexOf(o.status) > -1), past = D.orders.filter(o => live.indexOf(o) < 0);
  const ordBtn = o => o.status === 'owned' ? (o.category === 'theme' ? '' : D.weekend ? `<button class="btn sm" data-a="couponUse" data-id="${esc(o.id)}">쓰기</button>` : '<span class="muted small">토·일에 써요</span>')
    : `<button class="btn ghost sm" data-a="orderCancel" data-id="${esc(o.id)}">취소</button>`;
  return `<div class="row pt"><h1 class="grow">🛒 우리집 상점</h1><button class="btn ghost sm" data-a="tab" data-t="home">← 홈</button></div>
  <div class="card passbook"><div class="row" style="align-items:baseline"><span class="big-num">⭐ ${D.stars}</span><span class="grow"></span><span class="muted">지금 쓸 수 있는 별 <b>${D.spendable}</b></span></div>
    <p class="muted" style="margin:6px 0 0">챙김이·논술홈런과 같은 별 지갑이에요. 이번 주 코인 ${DATA.coins.week}개 → 일요일 밤에 ⭐ ${starFor(DATA.coins.week)}개가 들어와요.</p></div>
  ${live.length ? `<div class="card"><h3>🎟️ 내 쿠폰함</h3><ul class="list">${live.map(o => `<li><span style="font-size:26px">${esc(o.emoji)}</span><div class="grow"><b>${esc(o.title)}</b>${o.note ? ` <span class="muted small">${esc(o.note)}</span>` : ''}<div class="muted small">${ORDER_ST[o.status][0]}${o.decidedBy ? ' · ' + esc(byName(o.decidedBy)) : ''}</div></div>${ordBtn(o)}</li>`).join('')}</ul></div>` : ''}
  <div class="seg">${cats.map(c => `<button data-a="shopCat" data-c="${c}" class="${c === cat ? 'on' : ''}">${SHOP_CAT[c][0]} ${SHOP_CAT[c][1]}</button>`).join('')}</div>
  ${cat === 'theme' ? '<p class="muted small">테마는 챙김이 화면을 꾸며 줘요. 사면 부모님 승인 뒤 바로 열려요.</p>' : '<p class="muted small">사면 부모님이 승인해요. 쿠폰은 토·일에 써요.</p>'}
  <div class="shopgrid">${items.map(x => { const lack = x.cost - D.spendable; const owned = x.theme && D.orders.some(o => o.shopId === x.id && o.status !== 'declined' && o.status !== 'cancelled');
    return `<div class="sitem"><div class="sem">${esc(x.emoji)}</div><b>${esc(x.title)}</b>${x.qty > 1 ? `<span class="tag">${x.qty}장 묶음</span>` : ''}<div class="scost">⭐ ${x.cost}</div>
    ${owned ? '<span class="muted small">이미 샀어요</span>' : lack > 0 ? `<button class="btn ghost sm" disabled>⭐ ${lack} 더 모으기</button>` : `<button class="btn sm" data-a="shopBuy" data-id="${esc(x.id)}">사기</button>`}</div>`; }).join('') || '<p class="muted">이 칸에는 아직 상품이 없어요.</p>'}</div>
  ${D.savings.length ? `<div class="card"><h3>🏦 별 은행 적금</h3>${D.savings.map(v => `<div class="stat"><span>⭐ ${v.amount} · ${Math.round(v.rate * 100)}%</span><b>${md(v.end)} 만기</b></div>`).join('')}<p class="muted small" style="margin:6px 0 0">적금 넣기·깨기는 챙김이·논술홈런의 별 은행에서 해요.</p></div>` : ''}
  ${past.length ? `<details class="card"><summary><h3 class="grow">지난 쿠폰 ${past.length}개</h3></summary><ul class="list">${past.map(o => `<li><span>${esc(o.emoji)}</span><span class="grow">${esc(o.title)}</span><span class="muted small">${ORDER_ST[o.status] ? ORDER_ST[o.status][0] : esc(o.status)} ${md(o.used || o.decided || o.date)}</span></li>`).join('')}</ul></details>` : ''}`;
}
/** 부모 한눈에: 상점 승인 대기 (세 앱 공용 주문) */
function vShopPending() {
  const P = DATA.shopPending || [];
  if (!P.length) return '';
  return `<div class="card gold"><h3>🛒 상점 승인 대기 ${P.length}개</h3><ul class="list">${P.map(o => `<li style="flex-wrap:wrap"><span style="font-size:24px">${esc(o.emoji)}</span><div class="grow"><b>${esc(o.kidEmoji || '')} ${esc(o.kid)}</b> · ${esc(o.title)}<div class="muted small">${o.status === 'requested' ? `사기 · ⭐ ${o.cost} (지금 ⭐ ${o.stars})` : '쿠폰 쓰기'} · ${md(o.date)}</div></div>
    <button class="btn sm" data-a="orderOk" data-id="${esc(o.id)}">${o.status === 'requested' ? '승인' : '썼어요'}</button><button class="btn ghost sm" data-a="orderNo" data-id="${esc(o.id)}">${o.status === 'requested' ? '거절' : '돌려주기'}</button></li>`).join('')}</ul>
    <p class="muted small" style="margin:6px 0 0">챙김이·논술홈런에서 들어온 주문도 함께 보여요.</p></div>`;
}

/** ===== 부모 화면 ===== */
function vParentTabs() {
  const t = [['p-home', '👀', '한눈에'], ['p-add', '➕', '단어 넣기'], ['p-oral', '🗣️', '구두 시험'], ['p-score', '📝', '과외 점수'], ['p-set', '⚙️', '설정']];
  return `<nav class="tabs">${t.map(([id, ic, n]) => `<button data-a="ptab" data-t="${id}" class="${STATE.tab === id || (id === 'p-add' && (STATE.tab === 'p-review' || STATE.tab === 'p-store')) ? 'on' : ''}"><span class="ic2">${ic}</span>${n}</button>`).join('')}</nav>`;
}
function vParent() {
  if (STATE.tab === 'p-store') return vStore(true);
  if (STATE.tab === 'p-add' || STATE.tab === 'p-review') return vAdd(true);
  if (STATE.tab === 'p-oral') return vOral();
  if (STATE.tab === 'p-score') return vScore();
  if (STATE.tab === 'p-set') return vSettings();
  const pend = []; DATA.kids.forEach(k => k.decks.filter(d => d.status === 'pending').forEach(d => pend.push({ k, d })));
  const R = DATA.rule;
  return `<h1 class="pt">우리 집 단어 저금</h1><p class="muted">${md(DATA.today)} 기준</p>${vShopPending()}
  ${pend.map(({ k, d }) => `<div class="card gold"><div class="row"><div class="grow"><h3>확인 대기: ${esc(d.title)}</h3><p class="muted" style="margin:2px 0 0">${esc(k.nickname)}이(가) 넣은 단어 ${k.pendingWords.filter(w => w.deckId === d.id).length}개</p></div><button class="btn gold" data-a="review" data-kid="${esc(k.id)}" data-id="${esc(d.id)}">확인하기</button></div></div>`).join('')}
  <div class="kgrid">${DATA.kids.map(k => {
    const ws = k.words, saved = ws.filter(w => w.box > 0).length, wn = ws.filter(w => w.note);
    const week = k.sessions.filter(s => s.date >= DATA.monday), wo = {}; OUT_KEYS.forEach(x => { wo[x] = week.reduce((n, s) => n + (s.o[x] || 0), 0); });
    const firstT = k.sessions.find(s => s.kind === 'test' && !s.round), reT = firstT ? k.sessions.filter(s => s.kind === 'test' && s.round && s.testKey === firstT.testKey).sort((a, b) => a.round - b.round) : [];
    const tut = k.tests.slice().sort((a, b) => a.date < b.date ? 1 : -1)[0];
    const hard = wn.slice().sort((a, b) => b.wr - a.wr).slice(0, 3);
    const off = k.settings.status !== 'active';
    return `<div class="card kid ${off ? 'off' : ''}"><div class="row">${face(k, 44)}<div class="grow"><h3>${esc(k.nickname)}</h3><span class="muted">${esc(k.grade)}${off ? ' · 쉬는 중' : ''}</span></div>${k.doneToday ? '<span class="tag o-ok">오늘 ✓</span>' : '<span class="tag">오늘 아직</span>'}</div>
      <div class="stat"><span>이번 주 공부</span><b>${k.dailyDays}/7일</b></div>
      <div class="stat"><span>저금한 단어</span><b>${saved}/${ws.length}개</b></div>
      <div class="stat"><span>집 모의 시험</span><b>${firstT ? `${firstT.o.right + firstT.o.hint}/${firstT.o.right + firstT.o.hint + firstT.o.wrong + firstT.o.unknown} (${md(firstT.date)})${reT.map(r => ` → 재${r.round} ${r.o.right + r.o.hint}/${r.o.right + r.o.hint + r.o.wrong + r.o.unknown}`).join('')}` : '-'}</b></div>
      <div class="stat"><span>과외·학원 시험</span><b>${tut ? `${tut.score}/${tut.total} (${md(tut.date)})` : '-'}</b></div>
      <div class="stat"><span>오답 노트</span><b>${wn.length}개 (쓰기 남음 ${wn.filter(w => w.writeNeeded).length})</b></div>
      <div class="stat"><span>🪙 코인 · 이번 주</span><b>${k.coins.balance} · +${k.coins.week} (⭐${starFor(k.coins.week)})</b></div>
      <div style="margin-top:6px"><span class="muted small">이번 주 결과</span>${outChips(wo) || '<span class="muted small"> 없음</span>'}</div>
      <p class="muted small" style="margin:8px 0 0">자주 틀림: ${hard.length ? hard.map(w => `<b style="color:var(--bad)">${esc(w.word)}</b>(${w.wr})`).join(', ') : '없음'}</p></div>`;
  }).join('')}</div>
  <div class="card"><h3>결과·코인 규칙</h3><table class="stack"><thead><tr><th>결과</th><th>뜻</th><th>저금 단계</th></tr></thead><tbody>
    <tr><td><span class="tag o-ok">정답</span></td><td>힌트 없이 맞힘. 복습 날이면 🪙+${R.coin.right}</td><td>한 단계 ↑</td></tr>
    <tr><td><span class="tag o-hint">힌트 정답</span></td><td>한 글자 보기를 쓰거나 패스 뒤에 맞힘. 복습 날이면 🪙+${R.coin.hint}</td><td>그대로, 내일 다시</td></tr>
    <tr><td><span class="tag o-no">틀림 · 모름</span></td><td>오답 노트로, ✏️ 쓰기 필수</td><td>1단계부터</td></tr>
    <tr><td><span class="tag o-pass">패스</span></td><td>하루 ${R.passMax}번, 정답을 보여 주고 맨 뒤로</td><td>-</td></tr></tbody></table>
    <p class="muted small" style="margin:8px 0 0">본연습 완료 +${R.coin.daily} · 반복 연습 +${R.coin.repeat.join('/+')} · 오답 복습 +${R.coin.wrong.join('/+')} · 오답 극복 +${R.coin.over} · 모의 시험 90%↑ +${R.coin.test90} · 재시험 맞힘 +${R.coin.retest} · ✏️ 쓰기 +${R.coin.write}(단어당 하루 ${R.writePerWordDay}번) · 한 글자 보기 2·3번째 🪙${R.hintCost[2]}·${R.hintCost[3]} · 하루 최대 ${R.capDay}(쓰기 ${R.capWrite}) · 주간 → ⭐ ${R.exchange.map(([n, v]) => `${n}↑ ${v}`).join(' / ')}</p></div>`;
}
function vOral() {
  const O = STATE.oral;
  if (!O) return `<h1 class="pt">🗣️ 구두 시험</h1><p class="muted">아이패드를 부모님이 들고, 뜻을 불러 주면 아이가 영어로 말하거나 써요. ⭕/❌만 누르면 돼요. 틀린 단어는 오답 노트로 가요. (코인 없음)</p>
    <div class="kgrid" style="margin-top:12px">${DATA.kids.filter(k => k.words.length).map(k => `<button class="card linkcard" data-a="oralKid" data-id="${esc(k.id)}">${face(k, 44)} <span class="jua" style="font-size:22px">${esc(k.nickname)}</span><div class="muted">최근 단어장에서 10개</div></button>`).join('') || '<p class="card">단어가 있는 아이가 없어요.</p>'}</div>`;
  const k = DATA.kids.find(x => x.id === O.kid);
  if (O.i >= O.ws.length) {
    const r = O.res.filter(Boolean).length;
    return `<div class="center"><h1 style="margin:16px 0 6px">${esc(k.nickname)} ${r}/${O.ws.length}</h1><p class="muted">${O.saved ? '저장했어요. 틀린 단어는 오답 노트로 갔어요.' : '저장하는 중…'}</p></div>
    <ul class="list card">${O.ws.map((w, i) => `<li><div class="grow"><span class="w">${esc(w.word)}</span> <span class="muted">${esc(w.meaning)}</span></div><span>${O.res[i] ? '⭕' : '❌'}</span></li>`).join('')}</ul><button class="btn big" data-a="oralEnd">끝</button>`;
  }
  const w = O.ws[O.i];
  return `<div class="row"><h2 class="grow">${esc(k.nickname)} 구두 시험 ${O.i + 1}/${O.ws.length}</h2><button class="btn ghost sm" data-a="oralEnd">그만</button></div>
  <div class="prog" style="margin:10px 0"><i style="width:${O.i / O.ws.length * 100}%"></i></div>
  <div class="flash">${sayBtns(w)}<div class="muted">이 뜻을 불러 주세요</div><div class="mean big">${esc(w.meaning)}</div><div class="muted" style="margin-top:12px">정답</div><div class="oralw">${esc(w.word)}</div></div>
  <div class="row" style="margin-top:14px"><button class="btn big grow bad" data-a="oralMark" data-r="0">❌ 틀림</button><button class="btn big grow good" data-a="oralMark" data-r="1">⭕ 맞음</button></div>`;
}
function vScore() {
  const k = DATA.kids.find(x => x.id === STATE.scoreKid) || DATA.kids[0];
  const decks = k.decks.filter(d => d.status === 'active');
  const list = k.tests.slice().sort((a, b) => a.date < b.date ? 1 : -1);
  return `<h1 class="pt">📝 과외·학원 시험 점수</h1><p class="muted">선생님 시험 점수를 넣으면 집 모의 시험과 나란히 볼 수 있어요. (선택)</p>
  <div class="seg">${DATA.kids.map(x => `<button data-a="scoreKid" data-id="${esc(x.id)}" class="${x.id === k.id ? 'on' : ''}">${esc(x.emoji)} ${esc(x.nickname)}</button>`).join('')}</div>
  <form class="card" data-a="scoreSave"><label class="muted" for="sDeck">단어장</label><select id="sDeck" class="inp" style="margin:6px 0 10px"><option value="">(고르지 않음)</option>${decks.map(d => `<option value="${esc(d.id)}">${esc(d.title)}</option>`).join('')}</select>
  <div class="row"><input id="sScore" class="inp" type="number" inputmode="numeric" min="0" placeholder="맞은 수" style="flex:1"><span>/</span><input id="sTotal" class="inp" type="number" inputmode="numeric" min="1" placeholder="전체" style="flex:1"></div>
  <input id="sMemo" class="inp" placeholder="메모 (예: 스펠링 실수 3개)" style="margin-top:10px"><button class="btn big" style="margin-top:12px">점수 저장</button></form>
  <div class="card"><h3>기록</h3>${list.length ? `<ul class="list">${list.map(t => { const m = k.sessions.find(s => s.kind === 'test' && !s.round && s.date <= t.date); return `<li><span class="muted" style="width:44px">${md(t.date)}</span><span class="grow">선생님 <b>${t.score}/${t.total}</b>${m ? ` · 집 ${m.o.right + m.o.hint}/${m.o.right + m.o.hint + m.o.wrong + m.o.unknown}` : ''}</span><span class="muted small">${esc(t.memo)}${t.by ? ' · ' + esc(byName(t.by)) : ''}</span></li>`; }).join('')}</ul>` : '<p class="muted">아직 기록이 없어요.</p>'}</div>`;
}
function vSettings() {
  return `<h1 class="pt">⚙️ 아이별 설정</h1><p class="muted">바꾸면 바로 저장돼요. 둘째·셋째는 학원 단어 방식을 확인한 뒤 "켜기"로 시작하세요.</p>
  ${DATA.kids.map(k => { const s = k.settings; const sel = (f, opts) => `<select class="inp" data-set="${f}" data-kid="${esc(k.id)}">${opts.map(([v, n]) => `<option value="${v}" ${String(s[f]) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    const num = (f, lo, hi) => sel(f, Array.from({ length: hi - lo + 1 }, (_, i) => [lo + i, lo + i]));
    return `<div class="card"><div class="row">${face(k, 40)}<h3 class="grow">${esc(k.nickname)} <span class="muted small">${esc(k.grade)}</span></h3></div>
    <button class="btn ghost" style="width:100%;margin:10px 0 4px" data-a="profileEdit" data-id="${esc(k.id)}">👤 프로필 바꾸기 (사진·이모지·닉네임·이름·학년) — 세 앱 같이</button>
    <div class="setgrid">
      <label>상태${sel('status', [['active', '켜기'], ['paused', '쉬기'], ['off', '끄기']])}</label>
      <label>하루 새 단어${num('newMax', 1, 20)}</label>
      <label>하루 복습 최대${sel('dailyMax', [[8, 8], [10, 10], [15, 15], [20, 20], [30, 30], [40, 40], [50, 50]])}</label>
      <label>확인 방식${sel('quizMode', [['spell', '스펠링 쓰기'], ['hint', '첫 글자 힌트 쓰기'], ['listen', '듣고 고르기']])}</label>
      <label>따라 쓰기 줄${num('traceLines', 1, 3)}</label>
      <label>혼자 쓰기 줄${num('writeLines', 0, 5)}</label>
      <label>목소리${sel('voice', [['female', '👩 여자'], ['male', '👨 남자']])}</label>
      <label>아이가 단어 넣기${sel('canAdd', [['true', '허용(부모 확인)'], ['false', '부모만']])}</label>
    </div>
    <form class="row" data-a="coinAdj" data-kid="${esc(k.id)}" style="margin-top:10px"><span class="muted small">🪙 ${k.coins.balance}</span><input class="inp" name="amt" type="number" inputmode="numeric" placeholder="+10 / -5" style="flex:1;min-width:90px"><input class="inp" name="memo" placeholder="이유" style="flex:2"><button class="btn sm">코인 조정</button></form></div>`; }).join('')}
  <div class="card"><h3>📖 부모 가이드</h3><button class="btn ghost" data-a="kit-guide">사용법 다시 보기</button></div>`;
}
