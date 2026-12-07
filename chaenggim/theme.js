/**
 * 챙김이 — theme.js (꾸미기 테마: 기본 / ⚾ 야구)
 * - 테마는 "옷"만 바꾼다: 할 일·시간·포인트 규칙, 알림, 부모 화면은 그대로.
 * - 야구 테마: 전광판, 타석 카드, 안타/홈런 연출, 다이아몬드, 타순표, 시즌 기록표, 선수 카드, 응원 팀 색.
 * - 팀은 이름과 색만 쓴다 (구단 로고·마스코트 그림은 넣지 않음).
 * - 순서: dummy.js → render.js → theme.js → app.js (ACTIONS에 THEME_ACTIONS를 합침)
 */

/** ===== 응원 팀 (이름 + 대표색 2개, 색은 비슷하게 맞춘 값) ===== */
const TEAMS = [
  { id: 'kt',      name: 'kt 위즈',      c1: '#1b1b1b', c2: '#e4002b' },
  { id: 'lg',      name: 'LG 트윈스',    c1: '#c30452', c2: '#1b1b1b' },
  { id: 'doosan',  name: '두산 베어스',  c1: '#131230', c2: '#ed1c24' },
  { id: 'kia',     name: 'KIA 타이거즈', c1: '#ea0029', c2: '#06141f' },
  { id: 'samsung', name: '삼성 라이온즈', c1: '#074ca1', c2: '#9ec3ea' },
  { id: 'lotte',   name: '롯데 자이언츠', c1: '#041e42', c2: '#d00f31' },
  { id: 'hanwha',  name: '한화 이글스',  c1: '#fc4e00', c2: '#1b1b1b' },
  { id: 'ssg',     name: 'SSG 랜더스',   c1: '#ce0e2d', c2: '#ffb81c' },
  { id: 'kiwoom',  name: '키움 히어로즈', c1: '#820024', c2: '#d8b26e' },
  { id: 'nc',      name: 'NC 다이노스',  c1: '#315288', c2: '#c7a079' },
];
const PLAYER_NICKS = ['숙제 해결사', '집중력 에이스', '제시간 타자', '독서왕 4번 타자', '끝까지 주자', '루키 돌풍'];
const BB_LV = ['연습생', '루키', '주전', 'MVP']; // 야구 테마에서 부르는 자립 단계 이름
const team = p => TEAMS.find(t => t.id === p.team) || TEAMS[0];

/** 지금 화면의 아이가 야구 테마를 쓰는지 */
function isBB(p) { p = p || me(); return !!p && p.role !== 'parent' && p.theme === 'baseball'; }

/** body에 테마 표시 + 팀 색을 CSS 변수로 넣기 (renderApp 때마다 부름) */
function applyTheme() {
  const p = STATE.view === 'app' ? me() : null;
  const on = p && isBB(p);
  document.body.dataset.theme = on ? 'baseball' : 'basic';
  const r = document.documentElement.style;
  if (on) { const t = team(p); r.setProperty('--team1', t.c1); r.setProperty('--team2', t.c2); }
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = on ? '#0d1f2d' : '#f6f4ee';
}

/** ===== 위쪽 전광판 ===== */
function bbTopbar(p) {
  const t = team(p), pend = pendingPts(p.id);
  return `<div class="flex items-center justify-between h-16 gap-3">
    <button class="btn btn-sm bb-ghost-btn whitespace-nowrap" data-act="go-home" aria-label="처음 화면으로">${DEVICE.role === 'kiosk' ? '🏠<span class="hidden sm:inline"> 거실</span>' : '↩︎<span class="hidden sm:inline"> 나가기</span>'}</button>
    <div class="flex items-center gap-2 min-w-0">
      <span class="bb-jersey">${p.jersey ?? 7}</span>
      <div class="leading-tight min-w-0"><div class="display text-lg truncate" style="color:#fff">${p.emoji} ${esc(p.nickname)}</div>
      <div class="bb-teamname truncate">${esc(t.name)} · ${BB_LV[p.autonomyLevel - 1]}</div></div>
    </div>
    <div class="text-right leading-tight whitespace-nowrap"><div class="bb-led text-2xl">${DATA.points[p.id] || 0}</div>${pend ? `<div class="text-xs font-bold" style="color:#c8b6ff">판독 +${pend}</div>` : `<div class="text-xs" style="color:#9fb8a8">SCORE</div>`}</div>
  </div>`;
}

/** ===== 오늘 경기 카드: 이닝 전광판 + 다이아몬드 ===== */
function bbGameCard(pid, tasks, cur) {
  const list = tasks.filter(x => (x.category !== 'life' || x.points) && x.category !== 'academy'); // 저녁 먹기처럼 점수 없는 생활은 이닝에서 뺌
  const cell = x => x.status === 'done' ? '<div class="hit">H</div>'
    : x.status === 'review' ? `<div class="rv">${x.none ? '휴' : '판독'}</div>`
    : x.status === 'redo' ? '<div class="k">재</div>'
    : cur && cur.id === x.id ? '<div class="now">●</div>' : '<div>-</div>';
  const done = list.filter(x => x.status === 'done' || x.status === 'review').length;
  const bases = Math.min(done, 4); // 끝낸 일만큼 주자 진루 (4개부터 득점)
  const allDone = done === list.length;
  const b = n => bases >= n ? '#ffd23f' : '#fff';
  return `<div class="bb-board">
    <div class="bb-inn" style="grid-template-columns:40px repeat(${list.length},1fr)">
      <div class="h">이닝</div>${list.map((_, i) => `<div class="h">${i + 1}</div>`).join('')}
      <div class="h">오늘</div>${list.map(cell).join('')}
    </div>
    <div class="flex items-center gap-3 mt-3">
      <svg width="86" height="86" viewBox="0 0 92 92" aria-hidden="true">
        <rect x="21" y="21" width="50" height="50" transform="rotate(45 46 46)" fill="#c98b55" stroke="#fff" stroke-width="2"/>
        <rect x="34" y="34" width="24" height="24" transform="rotate(45 46 46)" fill="#2e8b4a"/>
        <rect x="73" y="40" width="12" height="12" transform="rotate(45 79 46)" fill="${b(1)}"/>
        <rect x="40" y="7" width="12" height="12" transform="rotate(45 46 13)" fill="${b(2)}"/>
        <rect x="7" y="40" width="12" height="12" transform="rotate(45 13 46)" fill="${b(3)}"/>
        <path d="M40 74 h12 v6 l-6 6 l-6-6z" fill="${b(4)}"/>
      </svg>
      <div class="min-w-0">
        <div class="display text-xl" style="color:#fff">${allDone ? '🏆 오늘 경기 승리!' : `오늘 경기 ${done}/${list.length}`}</div>
        <div class="text-sm" style="color:#cfe8d6">${allDone ? '보너스 +10점 · 홈런 세리머니!' : `${bases >= 4 ? '득점! ' : ''}${list.length - done}개 더 치면 오늘 경기 승리 · 🔥 ${DATA.streak[pid]}경기 연속`}</div>
      </div>
    </div>
  </div>`;
}

/** 타순 번호 (몇 번 타자인지) */
function bbOrder(tasks, t) { return tasks.filter(x => (x.category !== 'life' || x.points) && x.category !== 'academy').findIndex(x => x.id === t.id) + 1; }

/** ===== 타순표 한 줄 (오늘 타임라인 대신) ===== */
function bbTlItem(x, isNow, cls) {
  const no = bbOrder(tasksOf(x.profileId), x);
  const res = x.status === 'done' ? `<span class="bb-res hit">⚾ 안타</span>`
    : x.status === 'review' && x.none ? `<span class="bb-res rv">휴식 · 판독 중</span>`
    : x.status === 'review' ? `<span class="bb-res rv">판독 중</span>`
    : x.status === 'redo' ? `<span class="bb-res k">재도전</span>`
    : x.status === 'doing' || isNow ? `<span class="bb-res now">타석</span>`
    : x.status === 'snoozed' ? `<span class="bb-res wait">⏱ 타임</span>` : '';
  const badge = no ? `<div class="bb-no">${no}</div>` : `<div class="bb-no life">${CAT[x.category].emoji}</div>`;
  const sub = x.category === 'academy' ? academyLine(x) + ' · 원정 경기'
    : `${CAT[x.category].label} · 예상 ${x.estimate}분${x.actual ? ` · 실제 ${x.actual}분` : ''}${x.doneAt ? ` · ${x.doneAt} 끝` : ''}${x.points ? ` · +${x.points}점` : ''}`;
  return `<div class="tl-item"><div class="tl-time">${x.start}</div>
    <div class="tl-card ${cls}" style="${catStyle(x.category)}${canOpen(x) ? ';cursor:pointer' : ''}" ${canOpen(x) ? `data-act="task-open" data-id="${x.id}" role="button" tabindex="0"` : ''}>${badge}
      <div class="flex-1"><div class="tl-title font-extrabold">${esc(x.title)}</div>
      <div class="sub text-xs mt-0.5">${sub}</div>
      ${res || placeChip(x) ? `<div class="mt-1 flex flex-wrap gap-1">${placeChip(x)}${res}</div>` : ''}${x.status === 'redo' && x.redoReason ? `<div class="text-xs mt-1" style="color:var(--warn)">💬 ${esc(x.redoReason)}</div>` : ''}</div>
    </div></div>`;
}

/** ===== 시즌 기록표 말 바꾸기 ===== */
const BB_PSTAT = { ok: '⚾ 안타', late: '내야안타', miss: 'K 삼진', none: '휴식', review: '판독 중', now: '⚾ 타석' };

/** 타율 = (안타+내야안타) ÷ (안타+내야안타+삼진), 휴식·계획은 뺌 */
function bbStats(pid) {
  let hit = 0, k = 0;
  ['last', 'this'].forEach(v => { const cells = plannerCells(pid, v);
    Object.values(cells).forEach(byDay => Object.values(byDay).forEach(c => { if (!c) return;
      if (c.status === 'ok' || c.status === 'late') hit++; if (c.status === 'miss') k++; })); });
  const avg = hit + k ? hit / (hit + k) : 0;
  return { hit, k, avg: avg.toFixed(3).replace(/^0/, '') };
}

/** ===== 내 선수 카드 ===== */
function bbPlayerCard(p) {
  const t = team(p), s = bbStats(p.id), lv = LEVELS[p.autonomyLevel - 1];
  return `<div class="bb-pcard"><div class="in">
    <div class="num">${p.jersey ?? 7}</div>
    <div class="flex gap-3 items-center relative">
      <div class="face">${p.emoji}</div>
      <div class="min-w-0"><div class="bb-rank">${['TRAINEE', 'ROOKIE', 'STARTER', 'MVP'][lv.n - 1]} · ${esc(lv.name)}</div>
        <div class="display text-3xl" style="color:#fff">${esc(p.nickname)}</div>
        <div class="text-xs" style="color:#e6ecff">${esc(t.name)} · 등번호 ${p.jersey ?? 7} · ${esc(p.playerNick || '숙제 해결사')}</div></div>
    </div>
    <div class="bb-stat"><div><b>${s.avg}</b><small>시즌 타율</small></div><div><b>${s.hit}</b><small>안타</small></div><div><b>${DATA.streak[p.id]}</b><small>연속 경기</small></div></div>
    <div class="bb-steps">${LEVELS.map(l => `<span class="${l.n === lv.n ? 'on' : ''}">${BB_LV[l.n - 1]}</span>`).join('')}</div>
    <div class="text-xs text-center mt-2" style="color:#e6ecff">⭐ 점수 ${DATA.points[p.id] || 0}${pendingPts(p.id) ? ` · 판독 대기 +${pendingPts(p.id)}` : ''} · 타율 .800 이상 4주 → 다음 단계 승격!</div>
  </div></div>`;
}

/** ===== 내 기록: 테마 고르기 카드 (기본·야구 둘 다에서 보임) ===== */
function themeCard(p) {
  const open = (p.unlockedThemes || []).includes('baseball');
  const t = team(p);
  return `<div class="card p-4">
    <div class="flex justify-between items-center"><b>🎨 내 테마</b>${open ? '' : '<span class="chip" style="background:var(--sun-soft);color:#7a5600">⚾ 야구 테마 ⭐800</span>'}</div>
    <div class="seg mt-3" role="group" aria-label="테마">
      <button class="seg-btn" data-act="theme-set" data-id="basic" aria-pressed="${p.theme !== 'baseball'}">🌱 기본</button>
      <button class="seg-btn" data-act="theme-set" data-id="baseball" aria-pressed="${p.theme === 'baseball'}" ${open ? '' : 'disabled'}>${open ? '⚾ 야구' : '🔒 야구'}</button>
    </div>
    ${open ? `<div class="flex flex-wrap gap-2 mt-3">
        <button class="btn btn-ghost btn-sm" data-act="bb-setup">🧢 ${esc(t.name)} · ${p.jersey ?? 7}번 · 바꾸기</button>
        <button class="btn btn-ghost btn-sm" data-act="bb-sound" aria-pressed="${p.sound !== false}">${p.sound !== false ? '🔊 타격음 켜짐' : '🔇 타격음 꺼짐'}</button>
        <button class="btn btn-ghost btn-sm" data-act="bb-fx" data-id="hit">⚾ 안타 연출 보기</button>
        <button class="btn btn-ghost btn-sm" data-act="bb-fx" data-id="hr">🏆 홈런 연출 보기</button></div>
        <p class="sub text-xs mt-2">타격음은 밤 ${DATA.bedtime[p.id] || '21:30'} 이후엔 자동으로 꺼져요. 테마는 언제든 기본으로 돌아갈 수 있어요.</p>`
      : `<p class="sub text-sm mt-2">보상 가게에서 ⭐800으로 열어요 (부모님 승인).</p>`}
  </div>`;
}

/** ===== 팀·등번호·별명 고르기 창 ===== */
function bbSetupModal() {
  const p = me(), d = STATE.bbDraft || { team: p.team || 'kt', jersey: p.jersey ?? 7, nick: p.playerNick || PLAYER_NICKS[0] };
  STATE.bbDraft = d;
  return modalHtml(`
    <h2 class="display text-2xl">⚾ 내 팀 고르기</h2>
    <p class="sub text-sm mt-1">좋아하는 팀 색으로 화면이 바뀌어요.</p>
    <div class="grid grid-cols-2 gap-2 mt-3">${TEAMS.map(t => `<button class="bb-team ${d.team === t.id ? 'on' : ''}" data-act="bb-team" data-id="${t.id}" aria-pressed="${d.team === t.id}">
      <span class="sw" style="background:linear-gradient(135deg,${t.c1} 50%,${t.c2} 50%)"></span>${esc(t.name)}</button>`).join('')}</div>
    <h3 class="font-extrabold mt-5">등번호</h3>
    <div class="flex items-center gap-3 mt-2">
      <button class="btn btn-ghost" data-act="bb-num" data-id="-1" aria-label="번호 내리기">−</button>
      <span class="bb-jersey big">${d.jersey}</span>
      <button class="btn btn-ghost" data-act="bb-num" data-id="1" aria-label="번호 올리기">+</button>
      <button class="btn btn-ghost btn-sm" data-act="bb-num" data-id="10">+10</button>
    </div>
    <h3 class="font-extrabold mt-5">선수 별명</h3>
    <div class="flex flex-wrap gap-2 mt-2">${PLAYER_NICKS.map(n => `<button class="btn btn-sm ${d.nick === n ? 'btn-main' : 'btn-ghost'}" data-act="bb-nick" data-id="${esc(n)}">${esc(n)}</button>`).join('')}</div>
    <div class="grid grid-cols-2 gap-2 mt-6">
      <button class="btn btn-ghost" data-act="close-modal">취소</button>
      <button class="btn btn-main" data-act="bb-save">⚾ 플레이볼!</button>
    </div>`);
}

/** ===== 안타·홈런 연출 + 타격음 ===== */
function bbQuiet(p) { return nowMin() >= toMin(DATA.bedtime[p.id] || '21:30'); }
function bbSound(big) {
  const p = me(); if (p.sound === false || bbQuiet(p)) return;
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const ac = bbSound.ac || (bbSound.ac = new A()); if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime;
    // "딱!" = 아주 짧은 잡음 + 높은 소리
    const len = Math.floor(ac.sampleRate * 0.06), buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = ac.createBufferSource(); src.buffer = buf;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 1.2;
    const g = ac.createGain(); g.gain.value = 0.9; src.connect(bp).connect(g).connect(ac.destination); src.start(t0);
    const o = ac.createOscillator(), og = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(1800, t0); o.frequency.exponentialRampToValueAtTime(600, t0 + 0.08);
    og.gain.setValueAtTime(0.25, t0); og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.1); o.connect(og).connect(ac.destination); o.start(t0); o.stop(t0 + 0.12);
    if (big) { // 홈런: 짧은 함성처럼 올라가는 소리
      [523, 659, 784, 1046].forEach((f, i) => { const v = ac.createOscillator(), vg = ac.createGain(); v.type = 'square'; v.frequency.value = f;
        vg.gain.setValueAtTime(0.0001, t0 + 0.25 + i * 0.12); vg.gain.exponentialRampToValueAtTime(0.08, t0 + 0.27 + i * 0.12); vg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4 + i * 0.12);
        v.connect(vg).connect(ac.destination); v.start(t0 + 0.25 + i * 0.12); v.stop(t0 + 0.45 + i * 0.12); });
    }
  } catch (e) { /* 소리가 안 나도 앱은 계속 */ }
}
function bbFx(big, line) {
  bbSound(big);
  const root = document.getElementById('fxRoot');
  const conf = big ? Array.from({ length: 46 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#ffd23f', 'var(--team2)', '#fff', 'var(--team1)', '#2e8b4a'][i % 5]};animation-delay:${(Math.random() * .6).toFixed(2)}s"></i>`).join('') : '';
  root.innerHTML = `<div class="bb-fx" data-act="bb-fx-close"><div class="confetti">${conf}</div><span class="flyball">⚾</span>
    <div class="word">${big ? '홈런!' : '안타!'}</div><div class="sub2">${esc(line || '')}</div></div>`;
  clearTimeout(bbFx.t); bbFx.t = setTimeout(() => { root.innerHTML = ''; }, big ? 2600 : 1500);
}

/** ===== 테마 동작 (app.js의 ACTIONS에 합쳐짐) — 바꾼 값은 서버(cMySettings)에 저장 ===== */
const THEME_ACTIONS = {
  'theme-set': id => {
    const p = me();
    if (id === 'baseball' && !(p.unlockedThemes || []).includes('baseball')) return toast('🔒 보상 가게에서 먼저 열어요');
    if (id === 'baseball' && !p.team) { STATE.bbDraft = null; openModal(bbSetupModal()); return; }
    saveMySettings({ theme: id }, () => { if (id === 'baseball') bbFx(false, `${team(me()).name} ${me().jersey ?? 7}번, 오늘도 플레이볼!`); });
  },
  'bb-setup': () => { STATE.bbDraft = null; openModal(bbSetupModal()); },
  'bb-team': id => { STATE.bbDraft.team = id; openModal(bbSetupModal()); },
  'bb-num': d => { const n = (STATE.bbDraft.jersey + Number(d) + 100) % 100; STATE.bbDraft.jersey = n; openModal(bbSetupModal()); },
  'bb-nick': n => { STATE.bbDraft.nick = n; openModal(bbSetupModal()); },
  'bb-save': () => {
    const d = STATE.bbDraft; STATE.bbDraft = null; closeModal();
    saveMySettings({ theme: 'baseball', team: d.team, jersey: d.jersey, playerNick: d.nick }, () => bbFx(false, `${team(me()).name} ${me().jersey}번 ${me().playerNick}, 플레이볼!`));
  },
  'bb-sound': () => { const on = me().sound === false; saveMySettings({ sound: on }, () => { toast(on ? '🔊 타격음을 켰어요' : '🔇 타격음을 껐어요'); if (on) bbSound(false); }); },
  'bb-fx': id => bbFx(id === 'hr', id === 'hr' ? '오늘 경기 승리! 보너스 +10점 🏆' : '학교 숙제 끝! +10점'),
  'bb-fx-close': () => { document.getElementById('fxRoot').innerHTML = ''; },
};
