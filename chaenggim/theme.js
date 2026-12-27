/**
 * 챙김이 — theme.js (꾸미기 테마: 🌱 기본 / ⚾ 야구 / ⚽ 축구 / 🏀 농구)
 * - 테마는 "옷"만 바꾼다: 할 일·시간·포인트 규칙, 알림, 부모 화면은 그대로.
 * - 세 종목은 같은 틀(전광판·경기 카드·출전표·시즌 기록표·선수 카드·연출)을 쓰고, 말·그림·소리만 종목에 맞게 바뀜.
 * - 팀은 이름과 색만 쓴다 (구단 로고·마스코트 그림은 넣지 않음). 색은 비슷하게 맞춘 값.
 * - 테마는 ⭐ 상점에서 사고 부모님이 승인하면 열림 (서버 cUnlockTheme_).
 * - 응원 팀은 종목마다 따로 기억: C_Settings.team = 'baseball:kt,soccer:s-kr,basketball:b-sk'
 * - 순서: render.js → theme.js → app.js (ACTIONS에 THEME_ACTIONS를 합침)
 */

/** ===== 종목별 응원 팀 (이름 + 대표색 2개) ===== */
const TEAMS_BASEBALL = [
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
const TEAMS_SOCCER = [
  { id: 's-kr',       name: '대한민국 대표팀', c1: '#c8102e', c2: '#1a2b6d' },
  { id: 's-ulsan',    name: '울산 HD',         c1: '#0b3d91', c2: '#f6c400' },
  { id: 's-jeonbuk',  name: '전북 현대',       c1: '#00573d', c2: '#f6c400' },
  { id: 's-pohang',   name: '포항 스틸러스',   c1: '#b3001b', c2: '#1b1b1b' },
  { id: 's-seoul',    name: 'FC서울',          c1: '#9e0019', c2: '#1b1b1b' },
  { id: 's-suwon',    name: '수원 삼성',       c1: '#0033a0', c2: '#c8102e' },
  { id: 's-daejeon',  name: '대전 하나시티즌', c1: '#00594f', c2: '#a6192e' },
  { id: 's-gwangju',  name: '광주FC',          c1: '#a87900', c2: '#c8102e' },
  { id: 's-gangwon',  name: '강원FC',          c1: '#e05a10', c2: '#1d3c78' },
  { id: 's-incheon',  name: '인천 유나이티드', c1: '#003b73', c2: '#1b1b1b' },
  { id: 's-daegu',    name: '대구FC',          c1: '#2e86c1', c2: '#0b2545' },
  { id: 's-jeju',     name: '제주 SK',         c1: '#e3600f', c2: '#b3001b' },
  { id: 's-gimcheon', name: '김천 상무',       c1: '#b3001b', c2: '#0b2545' },
];
const TEAMS_BASKETBALL = [
  { id: 'b-db',      name: '원주 DB',           c1: '#00694a', c2: '#1b1b1b' },
  { id: 'b-sk',      name: '서울 SK',           c1: '#d0001a', c2: '#1b1b1b' },
  { id: 'b-lg',      name: '창원 LG',           c1: '#a50034', c2: '#ffc72c' },
  { id: 'b-kt',      name: '수원 KT',           c1: '#1b1b1b', c2: '#e4002b' },
  { id: 'b-kcc',     name: '부산 KCC',          c1: '#00337f', c2: '#c8102e' },
  { id: 'b-jkj',     name: '안양 정관장',       c1: '#b5121b', c2: '#1b1b1b' },
  { id: 'b-mobis',   name: '울산 현대모비스',   c1: '#00287a', c2: '#e4002b' },
  { id: 'b-gas',     name: '대구 한국가스공사', c1: '#0b2545', c2: '#f18a00' },
  { id: 'b-sono',    name: '고양 소노',         c1: '#1d2a5b', c2: '#00a3e0' },
  { id: 'b-samsung', name: '서울 삼성',         c1: '#074ca1', c2: '#9ec3ea' },
];

/** ===== 종목별 말·그림 (규칙은 같고 말만 다름) ===== */
const SPORTS = {
  baseball: {
    id: 'baseball', emoji: '⚾', name: '야구', teams: TEAMS_BASEBALL, def: 'kt',
    lv: ['연습생', '루키', '주전', 'MVP'], rank: ['TRAINEE', 'ROOKIE', 'STARTER', 'MVP'],
    nicks: ['숙제 해결사', '집중력 에이스', '제시간 타자', '독서왕 4번 타자', '끝까지 주자', '루키 돌풍'],
    w: {
      score: 'SCORE', pending: '판독', cell: { done: 'H', review: '판독', redo: '재', none: '휴' }, col: '이닝',
      win: '🏆 오늘 경기 승리!', winSub: '보너스 +10점 · 홈런 세리머니!', more: n => `${n}개 더 치면 오늘 경기 승리`, extra: d => d >= 4 ? '득점! ' : '',
      lineup: '⚾ 오늘 타순표', order: n => n + '번 타자', breakT: '🧃 작전 타임',
      res: { hit: '⚾ 안타', rv: '판독 중', noneRv: '휴식 · 판독 중', redo: '재도전', now: '타석', wait: '⏱ 타임' }, away: '원정 경기',
      now: { doing: '⚾ 타석에서 승부 중', ready: '지금 타석', start: '⚾ 플레이볼!', snooze: '⏱ 타임 15분', done: '⚾ 다 했어요! (안타)', at: '타석' },
      endAll: '🏆 오늘 경기 끝! 승리!', record: '📋 시즌 기록표', avg: '타율', statHit: '안타', streak: '연속 경기',
      pstat: { ok: '⚾ 안타', late: '내야안타', miss: 'K 삼진', none: '휴식', review: '판독 중', now: '⚾ 타석', practice: '🌱 연습' },
      fxSmall: '안타!', fxBig: '홈런!', go: '⚾ 플레이볼!', hello: '오늘도 플레이볼!', sound: '타격음',
      fxSmallBtn: '⚾ 안타 연출 보기', fxBigBtn: '🏆 홈런 연출 보기', reviewWait: '부모님 판독 대기', promote: '타율 .800 이상 4주 → 다음 단계 승격!',
    },
  },
  soccer: {
    id: 'soccer', emoji: '⚽', name: '축구', teams: TEAMS_SOCCER, def: 's-kr',
    lv: ['유스', '신인', '주전', 'MVP'], rank: ['YOUTH', 'ROOKIE', 'STARTER', 'MVP'],
    nicks: ['숙제 골잡이', '집중력 미드필더', '제시간 스트라이커', '독서왕 캡틴', '끝까지 수비수', '신인 돌풍'],
    w: {
      score: 'GOALS', pending: 'VAR', cell: { done: 'G', review: 'VAR', redo: '재', none: '휴' }, col: '공격',
      win: '🏆 오늘 경기 승리!', winSub: '보너스 +10점 · 우승 세리머니!', more: n => `${n}골 더 넣으면 오늘 경기 승리`, extra: () => '',
      lineup: '⚽ 오늘 출전 명단', order: n => n + '번째 공격', breakT: '🧃 하프타임',
      res: { hit: '⚽ 골', rv: 'VAR 판독 중', noneRv: '휴식 · VAR', redo: '다시 슈팅', now: '공격 중', wait: '⏱ 작전 타임' }, away: '원정 경기',
      now: { doing: '⚽ 골문 앞에서 공격 중', ready: '지금 공격', start: '⚽ 킥오프!', snooze: '⏱ 작전 타임 15분', done: '⚽ 다 했어요! (골)', at: '킥오프' },
      endAll: '🏆 오늘 경기 끝! 승리!', record: '📋 시즌 기록표', avg: '골 성공률', statHit: '골', streak: '연속 경기',
      pstat: { ok: '⚽ 골', late: '늦은 골', miss: '✖ 노골', none: '휴식', review: 'VAR', now: '⚽ 공격', practice: '🌱 연습' },
      fxSmall: '골!', fxBig: '우승!', go: '⚽ 킥오프!', hello: '오늘도 킥오프!', sound: '응원 소리',
      fxSmallBtn: '⚽ 골 연출 보기', fxBigBtn: '🏆 우승 연출 보기', reviewWait: '부모님 VAR 판독 대기', promote: '골 성공률 80% 이상 4주 → 다음 단계 승격!',
    },
  },
  basketball: {
    id: 'basketball', emoji: '🏀', name: '농구', teams: TEAMS_BASKETBALL, def: 'b-sk',
    lv: ['연습생', '루키', '주전', 'MVP'], rank: ['TRAINEE', 'ROOKIE', 'STARTER', 'MVP'],
    nicks: ['숙제 슈터', '집중력 포인트가드', '제시간 센터', '독서왕 캡틴', '끝까지 리바운더', '루키 돌풍'],
    w: {
      score: 'POINTS', pending: '판독', cell: { done: '2', review: '판독', redo: '리', none: '휴' }, col: '공격',
      win: '🏆 오늘 경기 승리!', winSub: '보너스 +10점 · 버저비터 세리머니!', more: n => `${n}골 더 넣으면 오늘 경기 승리`, extra: () => '',
      lineup: '🏀 오늘 스타팅 라인업', order: n => n + '번째 공격', breakT: '🧃 타임아웃',
      res: { hit: '🏀 슛 성공', rv: '비디오 판독', noneRv: '휴식 · 판독 중', redo: '리바운드', now: '공격 중', wait: '⏱ 타임아웃' }, away: '원정 경기',
      now: { doing: '🏀 골밑에서 공격 중', ready: '지금 공격', start: '🏀 점프볼!', snooze: '⏱ 타임아웃 15분', done: '🏀 다 했어요! (슛 성공)', at: '점프볼' },
      endAll: '🏆 오늘 경기 끝! 승리!', record: '📋 시즌 기록표', avg: '야투율', statHit: '슛 성공', streak: '연속 경기',
      pstat: { ok: '🏀 슛 성공', late: '늦은 슛', miss: '✖ 실패', none: '휴식', review: '판독 중', now: '🏀 공격', practice: '🌱 연습' },
      fxSmall: '슛!', fxBig: '버저비터!', go: '🏀 점프볼!', hello: '오늘도 점프볼!', sound: '농구 소리',
      fxSmallBtn: '🏀 슛 연출 보기', fxBigBtn: '🏆 버저비터 연출 보기', reviewWait: '부모님 판독 대기', promote: '야투율 80% 이상 4주 → 다음 단계 승격!',
    },
  },
};
const SPORT_IDS = ['baseball', 'soccer', 'basketball'];

/** 지금 화면 아이가 쓰는 종목 (없으면 null) */
function SP(p) { p = p || me(); return p && p.role !== 'parent' ? SPORTS[p.theme] || null : null; }
/** 종목 테마를 쓰는지 (예전 이름 그대로: render.js·app.js가 이 이름을 씀) */
function isBB(p) { return !!SP(p); }

/** 응원 팀: 'baseball:kt,soccer:s-kr' 모양으로 종목별 기억 (예전 값 'kt'는 야구 팀으로 봄) */
function teamMap(p) {
  const m = {}; String(p.team || '').split(',').filter(Boolean).forEach(x => { const i = x.indexOf(':'); if (i > 0) m[x.slice(0, i)] = x.slice(i + 1); else m.baseball = x; });
  return m;
}
function teamStr(m) { return Object.keys(m).filter(k => m[k]).map(k => k + ':' + m[k]).join(','); }
function hasTeam(p, sid) { const s = SPORTS[sid]; const id = teamMap(p)[sid]; return !!(s && id && s.teams.some(t => t.id === id)); }
function team(p, sid) {
  const s = SPORTS[sid || p.theme] || SPORTS.baseball; const id = teamMap(p)[s.id];
  return s.teams.find(t => t.id === id) || s.teams.find(t => t.id === s.def) || s.teams[0];
}

/** body에 테마 표시 + 팀 색을 CSS 변수로 넣기 (renderApp 때마다 부름) */
function applyTheme() {
  const p = STATE.view === 'app' ? me() : null;
  const s = p ? SP(p) : null;
  document.body.dataset.theme = s ? s.id : 'basic';
  if (s) document.body.dataset.sport = 'on'; else delete document.body.dataset.sport;
  const r = document.documentElement.style;
  if (s) { const t = team(p); r.setProperty('--team1', t.c1); r.setProperty('--team2', t.c2); }
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = s ? { baseball: '#0d1f2d', soccer: '#0b1a33', basketball: '#1a1424' }[s.id] : '#f6f4ee';
}

/** ===== 위쪽 전광판 ===== */
function bbTopbar(p) {
  const s = SP(p), t = team(p), pend = pendingPts(p.id);
  return `<div class="flex items-center justify-between h-16 gap-2 sm:gap-3">
    <button class="btn btn-sm bb-ghost-btn whitespace-nowrap shrink-0" data-act="go-home" aria-label="처음 화면으로">${DEVICE.role === 'kiosk' ? '🏠<span class="hidden sm:inline"> 거실</span>' : '↩︎<span class="hidden sm:inline"> 나가기</span>'}</button>
    <div class="flex items-center gap-2 min-w-0 flex-1">
      ${face(p, 36)}<span class="bb-jersey">${p.jersey ?? 7}</span>
      <div class="leading-tight min-w-0"><div class="display text-lg truncate" style="color:#fff">${esc(p.nickname)}</div>
      <div class="bb-teamname truncate">${s.emoji} ${esc(t.name)} · ${s.lv[p.autonomyLevel - 1]}</div></div>
    </div>
    <div class="flex items-center gap-1 sm:gap-2 shrink-0">${kitIcons(false, true)}<div class="text-right leading-tight whitespace-nowrap"><div class="bb-led text-2xl">${DATA.points[p.id] || 0}</div>${pend ? `<div class="text-xs font-bold" style="color:#c8b6ff">${s.w.pending} +${pend}</div>` : `<div class="text-xs" style="color:#9fb8a8">${s.w.score}</div>`}</div></div>
  </div>`;
}

/** 경기에 들어가는 일 (저녁 먹기처럼 점수 없는 생활·학원은 뺌) */
function gameList(tasks) { return tasks.filter(x => (x.category !== 'life' || x.points) && x.category !== 'academy'); }

/** ===== 종목별 경기장 그림 (끝낸 일만큼 앞으로) ===== */
function fieldSvg(sid, done, total) {
  const win = total > 0 && done >= total;
  const k = total ? Math.min(done, total) / total : 0;
  if (sid === 'soccer') { // 경기장 + 골대: 공이 골대 쪽으로 다가감
    const x = 14 + k * 92;
    return `<svg width="120" height="80" viewBox="0 0 120 80" aria-hidden="true">
      <rect x="2" y="2" width="116" height="76" rx="4" fill="#2e8b4a" stroke="#fff" stroke-width="2"/>
      <rect x="2" y="2" width="29" height="76" fill="#33994f"/><rect x="60" y="2" width="29" height="76" fill="#33994f"/>
      <line x1="60" y1="2" x2="60" y2="78" stroke="#fff" stroke-width="1.5"/><circle cx="60" cy="40" r="11" fill="none" stroke="#fff" stroke-width="1.5"/>
      <rect x="98" y="22" width="20" height="36" fill="none" stroke="#fff" stroke-width="1.5"/>
      <rect x="113" y="31" width="6" height="18" fill="${win ? '#ffd23f' : 'rgba(255,255,255,.55)'}" stroke="#fff"/>
      <circle cx="${win ? 115 : x}" cy="40" r="6" fill="#fff" stroke="#1b1b1b" stroke-width="1.5"/>
    </svg>`;
  }
  if (sid === 'basketball') { // 반쪽 코트 + 골대: 공이 림 쪽으로 다가감
    const bx = 16 + k * 70, by = 66 - Math.sin(k * Math.PI * 0.9) * 40 - k * 10;
    return `<svg width="120" height="80" viewBox="0 0 120 80" aria-hidden="true">
      <rect x="2" y="2" width="116" height="76" rx="4" fill="#d79a5b" stroke="#fff" stroke-width="2"/>
      <path d="M118 12 A46 46 0 0 0 118 68" fill="none" stroke="#fff" stroke-width="1.5"/>
      <rect x="88" y="26" width="30" height="28" fill="var(--team2,#d0001a)" opacity=".55" stroke="#fff" stroke-width="1.5"/>
      <line x1="112" y1="26" x2="112" y2="54" stroke="#fff" stroke-width="2.5"/><circle cx="104" cy="40" r="5" fill="none" stroke="${win ? '#ffd23f' : '#ff6a00'}" stroke-width="2.5"/>
      <circle cx="${win ? 104 : bx.toFixed(1)}" cy="${win ? 40 : by.toFixed(1)}" r="6" fill="#ff7a1a" stroke="#5a2b00" stroke-width="1.2"/>
    </svg>`;
  }
  const bases = Math.min(done, 4); const b = n => bases >= n ? '#ffd23f' : '#fff'; // 야구: 끝낸 일만큼 주자 진루 (4개부터 득점)
  return `<svg width="86" height="86" viewBox="0 0 92 92" aria-hidden="true">
    <rect x="21" y="21" width="50" height="50" transform="rotate(45 46 46)" fill="#c98b55" stroke="#fff" stroke-width="2"/>
    <rect x="34" y="34" width="24" height="24" transform="rotate(45 46 46)" fill="#2e8b4a"/>
    <rect x="73" y="40" width="12" height="12" transform="rotate(45 79 46)" fill="${b(1)}"/>
    <rect x="40" y="7" width="12" height="12" transform="rotate(45 46 13)" fill="${b(2)}"/>
    <rect x="7" y="40" width="12" height="12" transform="rotate(45 13 46)" fill="${b(3)}"/>
    <path d="M40 74 h12 v6 l-6 6 l-6-6z" fill="${b(4)}"/>
  </svg>`;
}

/** ===== 오늘 경기 카드: 전광판 + 경기장 ===== */
function bbGameCard(pid, tasks, cur) {
  const s = SP(), W = s.w, list = gameList(tasks);
  const cell = x => x.status === 'done' ? `<div class="hit">${W.cell.done}</div>`
    : x.status === 'review' ? `<div class="rv">${x.none ? W.cell.none : W.cell.review}</div>`
    : x.status === 'redo' ? `<div class="k">${W.cell.redo}</div>`
    : cur && cur.id === x.id ? '<div class="now">●</div>' : '<div>-</div>';
  const done = list.filter(x => x.status === 'done' || x.status === 'review').length;
  const allDone = list.length > 0 && done === list.length;
  const scoreLine = s.id === 'basketball' ? ` · ${done * 2}점` : s.id === 'soccer' ? ` · ${done}골` : '';
  return `<div class="bb-board">
    <div class="bb-inn" style="grid-template-columns:40px repeat(${Math.max(1, list.length)},1fr)">
      <div class="h">${W.col}</div>${list.map((_, i) => `<div class="h">${i + 1}</div>`).join('')}
      <div class="h">오늘</div>${list.map(cell).join('')}
    </div>
    <div class="flex items-center gap-3 mt-3">
      ${fieldSvg(s.id, done, list.length)}
      <div class="min-w-0">
        <div class="display text-xl" style="color:#fff">${allDone ? W.win : `오늘 경기 ${done}/${list.length}${scoreLine}`}</div>
        <div class="text-sm" style="color:#cfe8d6">${allDone ? W.winSub : `${W.extra(done)}${W.more(list.length - done)} · 🔥 ${DATA.streak[pid]}경기 연속`}</div>
      </div>
    </div>
  </div>`;
}

/** 출전 순서 번호 (몇 번째인지) */
function bbOrder(tasks, t) { return gameList(tasks).findIndex(x => x.id === t.id) + 1; }

/** ===== 출전표 한 줄 (오늘 타임라인 대신) ===== */
function bbTlItem(x, isNow, cls) {
  const W = SP().w, R = W.res;
  const no = bbOrder(tasksOf(x.profileId), x);
  const res = x.status === 'done' ? `<span class="bb-res hit">${R.hit}</span>`
    : x.status === 'review' && x.none ? `<span class="bb-res rv">${R.noneRv}</span>`
    : x.status === 'review' ? `<span class="bb-res rv">${R.rv}</span>`
    : x.status === 'redo' ? `<span class="bb-res k">${R.redo}</span>`
    : x.status === 'doing' || isNow ? `<span class="bb-res now">${R.now}</span>`
    : x.status === 'snoozed' ? `<span class="bb-res wait">${R.wait}</span>` : '';
  const badge = no ? `<div class="bb-no">${no}</div>` : `<div class="bb-no life">${CAT[x.category].emoji}</div>`;
  const sub = x.category === 'academy' ? academyLine(x) + ' · ' + W.away
    : `${CAT[x.category].label} · 예상 ${x.estimate}분${x.actual ? ` · 실제 ${x.actual}분` : ''}${x.doneAt ? ` · ${x.doneAt} 끝` : ''}${x.points ? ` · +${x.points}점` : ''}`;
  return `<div class="tl-item"><div class="tl-time">${x.start}</div>
    <div class="tl-card ${cls}" style="${catStyle(x.category)}${canOpen(x) ? ';cursor:pointer' : ''}" ${canOpen(x) ? `data-act="task-open" data-id="${x.id}" role="button" tabindex="0"` : ''}>${badge}
      <div class="flex-1"><div class="tl-title font-extrabold">${esc(x.title)}</div>
      <div class="sub text-xs mt-0.5">${sub}</div>
      ${res || placeChip(x) ? `<div class="mt-1 flex flex-wrap gap-1">${placeChip(x)}${res}</div>` : ''}${x.status === 'redo' && x.redoReason ? `<div class="text-xs mt-1" style="color:var(--warn)">💬 ${x.checkedBy ? byWho(x.checkedBy) + ': ' : ''}${esc(x.redoReason)}</div>` : ''}</div>
    </div></div>`;
}

/** 시즌 기록표 칸 이름 (render.js가 부름) */
function bbPstat(status) { const s = SP(); return s ? s.w.pstat[status] : status; }

/** 성공률 = (제시간+늦게) ÷ (제시간+늦게+못 함), 휴식·계획은 뺌. 야구는 .800, 나머지는 80% 모양 */
function bbStats(pid) {
  let hit = 0, k = 0;
  ['last', 'this'].forEach(v => { const cells = plannerCells(pid, v);
    Object.values(cells).forEach(byDay => Object.values(byDay).forEach(c => { if (!c) return;
      if (c.status === 'ok' || c.status === 'late') hit++; if (c.status === 'miss') k++; })); });
  const r = hit + k ? hit / (hit + k) : 0; const s = SP();
  return { hit, k, avg: s && s.id !== 'baseball' ? Math.round(r * 100) + '%' : r.toFixed(3).replace(/^0/, '') };
}

/** ===== 내 선수 카드 ===== */
function bbPlayerCard(p) {
  const s = SP(p), t = team(p), st = bbStats(p.id), lv = LEVELS[p.autonomyLevel - 1];
  return `<div class="bb-pcard"><div class="in">
    <div class="num">${p.jersey ?? 7}</div>
    <div class="flex gap-3 items-center relative">
      <div class="face">${face(p, 72)}</div>
      <div class="min-w-0"><div class="bb-rank">${s.rank[lv.n - 1]} · ${esc(s.lv[lv.n - 1])}</div>
        <div class="display text-3xl" style="color:#fff">${esc(p.nickname)}</div>
        <div class="text-xs" style="color:#e6ecff">${s.emoji} ${esc(t.name)} · 등번호 ${p.jersey ?? 7} · ${esc(p.playerNick || s.nicks[0])}</div></div>
    </div>
    <div class="bb-stat"><div><b>${st.avg}</b><small>시즌 ${s.w.avg}</small></div><div><b>${st.hit}</b><small>${s.w.statHit}</small></div><div><b>${DATA.streak[p.id]}</b><small>${s.w.streak}</small></div></div>
    <div class="bb-steps">${LEVELS.map(l => `<span class="${l.n === lv.n ? 'on' : ''}">${s.lv[l.n - 1]}</span>`).join('')}</div>
    <div class="text-xs text-center mt-2" style="color:#e6ecff">⭐ 점수 ${DATA.points[p.id] || 0}${pendingPts(p.id) ? ` · ${s.w.pending} 대기 +${pendingPts(p.id)}` : ''} · ${s.w.promote}</div>
  </div></div>`;
}

/** ===== 내 기록: 테마 고르기 카드 ===== */
function themeCard(p) {
  const open = p.unlockedThemes || [];
  const s = SP(p);
  const costOf = sid => { const it = (DATA.shop || []).find(r => r.theme === sid); return it ? it.cost : 800; };
  const locked = SPORT_IDS.filter(id => !open.includes(id));
  return `<div class="card p-4">
    <div class="flex justify-between items-center"><b>🎨 내 테마</b>
      ${locked.length ? `<button class="chip" style="background:var(--sun-soft);color:#7a5600;border:0;cursor:pointer" data-act="tab" data-id="shop">🛍️ 상점에서 열기</button>` : ''}</div>
    <div class="seg mt-3" role="group" aria-label="테마" style="display:grid;grid-template-columns:repeat(4,1fr)">
      <button class="seg-btn" data-act="theme-set" data-id="basic" aria-pressed="${!s}">🌱 기본</button>
      ${SPORT_IDS.map(id => { const on = open.includes(id); const x = SPORTS[id];
        return `<button class="seg-btn" data-act="theme-set" data-id="${id}" aria-pressed="${p.theme === id}" ${on ? '' : 'disabled'}>${on ? x.emoji : '🔒'} ${x.name}</button>`; }).join('')}
    </div>
    ${s ? `<div class="flex flex-wrap gap-2 mt-3">
        <button class="btn btn-ghost btn-sm" data-act="bb-setup">🧢 ${esc(team(p).name)} · ${p.jersey ?? 7}번 · 바꾸기</button>
        <button class="btn btn-ghost btn-sm" data-act="bb-sound" aria-pressed="${p.sound !== false}">${p.sound !== false ? `🔊 ${s.w.sound} 켜짐` : `🔇 ${s.w.sound} 꺼짐`}</button>
        <button class="btn btn-ghost btn-sm" data-act="bb-fx" data-id="hit">${s.w.fxSmallBtn}</button>
        <button class="btn btn-ghost btn-sm" data-act="bb-fx" data-id="hr">${s.w.fxBigBtn}</button></div>
        <p class="sub text-xs mt-2">소리는 밤 ${DATA.bedtime[p.id] || '21:30'} 이후엔 자동으로 꺼져요. 테마는 언제든 기본으로 돌아갈 수 있어요.</p>`
      : `<p class="sub text-sm mt-2">${locked.length ? locked.map(id => `${SPORTS[id].emoji} ${SPORTS[id].name} ⭐${costOf(id)}`).join(' · ') + ' — 상점에서 사고 부모님이 승인하면 열려요.' : '열린 테마를 골라 보세요!'}</p>`}
  </div>`;
}

/** ===== 팀·등번호·별명 고르기 창 ===== */
function bbSetupModal() {
  const d = STATE.bbDraft, s = SPORTS[d.sport];
  return modalHtml(`
    <h2 class="display text-2xl">${s.emoji} 내 팀 고르기</h2>
    <p class="sub text-sm mt-1">좋아하는 팀 색으로 화면이 바뀌어요.</p>
    <div class="grid grid-cols-2 gap-2 mt-3">${s.teams.map(t => `<button class="bb-team ${d.team === t.id ? 'on' : ''}" data-act="bb-team" data-id="${t.id}" aria-pressed="${d.team === t.id}">
      <span class="sw" style="background:linear-gradient(135deg,${t.c1} 50%,${t.c2} 50%)"></span>${esc(t.name)}</button>`).join('')}</div>
    <h3 class="font-extrabold mt-5">등번호</h3>
    <div class="flex items-center gap-3 mt-2">
      <button class="btn btn-ghost" data-act="bb-num" data-id="-1" aria-label="번호 내리기">−</button>
      <span class="bb-jersey big">${d.jersey}</span>
      <button class="btn btn-ghost" data-act="bb-num" data-id="1" aria-label="번호 올리기">+</button>
      <button class="btn btn-ghost btn-sm" data-act="bb-num" data-id="10">+10</button>
    </div>
    <h3 class="font-extrabold mt-5">선수 별명</h3>
    <div class="flex flex-wrap gap-2 mt-2">${s.nicks.map(n => `<button class="btn btn-sm ${d.nick === n ? 'btn-main' : 'btn-ghost'}" data-act="bb-nick" data-id="${esc(n)}">${esc(n)}</button>`).join('')}</div>
    <div class="grid grid-cols-2 gap-2 mt-6">
      <button class="btn btn-ghost" data-act="close-modal">취소</button>
      <button class="btn btn-main" data-act="bb-save">${s.w.go}</button>
    </div>`);
}
function openTeamSetup(sid) {
  const p = me(), s = SPORTS[sid] || SPORTS.baseball;
  const nick = s.nicks.includes(p.playerNick) ? p.playerNick : s.nicks[0];
  STATE.bbDraft = { sport: s.id, team: hasTeam(p, s.id) ? team(p, s.id).id : s.def, jersey: p.jersey ?? 7, nick };
  openModal(bbSetupModal());
}

/** ===== 연출 + 소리 (종목마다 다른 소리) ===== */
function bbQuiet(p) { return nowMin() >= toMin(DATA.bedtime[p.id] || '21:30'); }
function bbSound(big) {
  const p = me(), s = SP(p); if (!s || p.sound === false || bbQuiet(p)) return;
  if (window.SoundKit && !SoundKit.on()) return;   // v1.7 부모 설정에서 소리를 끄면 테마 소리도 꺼짐
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const ac = bbSound.ac || (bbSound.ac = new A()); if (ac.state === 'suspended') ac.resume(); clearTimeout(bbSound.t); bbSound.t = setTimeout(() => { try { ac.suspend(); } catch (e) { /* 무시 */ } }, 10000);  // 12/28 10초 쉬면 소리 장치 잠재우기 (플레이어 안 뜨게)
    const t0 = ac.currentTime;
    const noise = (dur, freq, type, gain, at) => { // 짧은 잡음 (딱! / 슉!)
      const len = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      const src = ac.createBufferSource(); src.buffer = buf;
      const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = 1.2;
      const g = ac.createGain(); g.gain.value = gain; src.connect(f).connect(g).connect(ac.destination); src.start(at);
    };
    const tone = (type, f1, f2, dur, gain, at) => {
      const o = ac.createOscillator(), og = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f1, at); o.frequency.exponentialRampToValueAtTime(f2, at + dur);
      og.gain.setValueAtTime(gain, at); og.gain.exponentialRampToValueAtTime(0.001, at + dur + 0.02); o.connect(og).connect(ac.destination); o.start(at); o.stop(at + dur + 0.04);
    };
    if (s.id === 'soccer') { tone('sine', 2900, 2700, 0.12, 0.18, t0); tone('sine', 2900, 2700, 0.28, 0.18, t0 + 0.17); } // 호루라기 "삑-삐익"
    else if (s.id === 'basketball') { tone('sine', 140, 60, 0.12, 0.5, t0); noise(0.25, 5000, 'highpass', 0.5, t0 + 0.18); } // 통! + 슉(그물)
    else { noise(0.06, 2400, 'bandpass', 0.9, t0); tone('triangle', 1800, 600, 0.08, 0.25, t0); } // 야구 "딱!"
    if (big) { // 큰 연출: 올라가는 팡파르 (+ 농구는 버저)
      if (s.id === 'basketball') tone('square', 220, 218, 0.5, 0.08, t0 + 0.2);
      [523, 659, 784, 1046].forEach((f, i) => tone('square', f, f, 0.14, 0.08, t0 + 0.3 + i * 0.12));
    }
  } catch (e) { /* 소리가 안 나도 앱은 계속 */ }
}
function bbFx(big, line) {
  const s = SP(); if (!s) return;
  bbSound(big);
  const root = document.getElementById('fxRoot');
  const conf = big ? Array.from({ length: 46 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#ffd23f', 'var(--team2)', '#fff', 'var(--team1)', '#2e8b4a'][i % 5]};animation-delay:${(Math.random() * .6).toFixed(2)}s"></i>`).join('') : '';
  root.innerHTML = `<div class="bb-fx" data-act="bb-fx-close"><div class="confetti">${conf}</div><span class="flyball">${s.emoji}</span>
    <div class="word">${big ? s.w.fxBig : s.w.fxSmall}</div><div class="sub2">${esc(line || '')}</div></div>`;
  clearTimeout(bbFx.t); bbFx.t = setTimeout(() => { root.innerHTML = ''; }, big ? 2600 : 1500);
}

/** ===== 테마 동작 (app.js의 ACTIONS에 합쳐짐) — 바꾼 값은 서버(cMySettings)에 저장 ===== */
const THEME_ACTIONS = {
  'theme-set': id => {
    const p = me();
    if (id !== 'basic' && !(p.unlockedThemes || []).includes(id)) return toast('🔒 상점에서 먼저 열어요');
    if (SPORTS[id] && !hasTeam(p, id)) return openTeamSetup(id); // 처음 고른 종목은 팀부터
    saveMySettings({ theme: id }, () => { const s = SP(); if (s) bbFx(false, `${team(me()).name} ${me().jersey ?? 7}번, ${s.w.hello}`); });
  },
  'bb-setup': () => openTeamSetup(me().theme),
  'bb-team': id => { STATE.bbDraft.team = id; openModal(bbSetupModal()); },
  'bb-num': d => { const n = (STATE.bbDraft.jersey + Number(d) + 100) % 100; STATE.bbDraft.jersey = n; openModal(bbSetupModal()); },
  'bb-nick': n => { STATE.bbDraft.nick = n; openModal(bbSetupModal()); },
  'bb-save': () => {
    const d = STATE.bbDraft; STATE.bbDraft = null; closeModal();
    const m = teamMap(me()); m[d.sport] = d.team;
    saveMySettings({ theme: d.sport, team: teamStr(m), jersey: d.jersey, playerNick: d.nick }, () => { const s = SP(); if (s) bbFx(false, `${team(me()).name} ${me().jersey}번 ${me().playerNick}, ${s.w.hello}`); });
  },
  'bb-sound': () => { const on = me().sound === false; const s = SP(); saveMySettings({ sound: on }, () => { toast(on ? `🔊 ${s.w.sound}를 켰어요` : `🔇 ${s.w.sound}를 껐어요`); if (on) bbSound(false); }); },
  'bb-fx': id => bbFx(id === 'hr', id === 'hr' ? `${SP().w.win.slice(3)} 보너스 +10점 🏆` : '학교 숙제 끝! +10점'),
  'bb-fx-close': () => { document.getElementById('fxRoot').innerHTML = ''; },
};
