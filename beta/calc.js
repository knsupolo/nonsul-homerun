/**
 * 논술홈런 — 계산 도구 (calc.js)
 * - 날짜, 주간 목표, 뱃지 진행률, 성장 그래프 숫자를 계산
 * - 화면(app.js)과 체험용 가짜 서버(demo-server.js)가 함께 씀. 실제 뱃지 지급은 서버(Code.gs)가 같은 기준으로 함
 * - 모든 함수는 db(=프로필·글·뱃지·쿠폰 묶음)를 받아서 계산만 하고, 아무것도 바꾸지 않음
 */

/** 날짜 도우미 (항상 기기 현지 날짜. toISOString은 쓰지 않음) */
function dStr(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function todayStr() { return dStr(new Date()); }
function addDays(s, n) { const d = new Date(s + 'T00:00'); d.setDate(d.getDate() + n); return dStr(d); }
function mondayOf(s) { const d = new Date(s + 'T00:00'); return addDays(s, -((d.getDay() + 6) % 7)); }

const countTrue = o => Object.values(o || {}).filter(Boolean).length;
const charLen = parts => Object.values(parts || {}).join('').replace(/\s/g, '').length;
const findConnectors = parts => { const t = Object.values(parts || {}).join(' '); return CONNECTORS.filter(c => t.includes(c)); };

const Calc = {
  kidWritings: (db, pid) => db.writings.filter(w => w.profileId === pid && w.state === 'done'),   // 부모가 인정한 글만
  passed: w => { const d = w.drafts[w.drafts.length - 1]; const c = (d && d.checks) || {}; const n = Object.keys(c).length; return n === 0 || countTrue(c) === n; },
  comments: (db, pid) => db.writings.filter(w => w.profileId === pid && w.comment).map(w => w.comment),
  profile: (db, pid) => db.profiles.find(x => x.id === pid),

  weekCount(db, pid) { const m = mondayOf(todayStr()); return Calc.kidWritings(db, pid).filter(w => w.date >= m).length; },
  weekPending(db, pid) { const m = mondayOf(todayStr()); return db.writings.filter(w => w.profileId === pid && w.state === 'pending' && w.date >= m).length; },
  todayCount: (db, pid) => db.writings.filter(w => w.profileId === pid && w.date === todayStr() && w.state !== 'practice').length,
  goalWeeks(db, pid) {
    const p = Calc.profile(db, pid); const per = {};
    Calc.kidWritings(db, pid).forEach(w => { const m = mondayOf(w.date); per[m] = (per[m] || 0) + 1; });
    return Object.values(per).filter(n => n >= p.goal).length;
  },
  /** 학년 구간: 0 = 초1~2, 1 = 초3~4, 2 = 초5~6·중학생 (뱃지 기준 고르기) */
  band(p) { const g = String((p && p.grade) || ''); const n = parseInt(g.replace(/\D/g, ''), 10) || 6; return g.includes('중') ? 2 : n <= 2 ? 0 : n <= 4 ? 1 : 2; },
  need: (db, pid, b) => b.need[Calc.band(Calc.profile(db, pid))],
  metric(db, pid, m) {
    const ws = Calc.kidWritings(db, pid);
    const dates = [...new Set(ws.map(w => w.date))].sort();
    if (m === 'days') return dates.length;
    if (m === 'dayStreak') { let best = 0, cur = 0, prev = ''; dates.forEach(d => { cur = prev && addDays(prev, 1) === d ? cur + 1 : 1; best = Math.max(best, cur); prev = d; }); return best; }
    if (m === 'cats') return new Set(ws.map(w => ((db.topics || []).find(t => t.id === w.topicId) || {}).cat).filter(Boolean)).size;
    if (m === 'long') return ws.reduce((n, w) => Math.max(n, w.charCount || 0), 0);
    if (m === 'chars') return ws.reduce((n, w) => n + (w.charCount || 0), 0);
    if (m === 'comments') return Calc.comments(db, pid).length;
    if (m === 'levelUps') return Calc.levelUps(db, pid);
    if (m === 'full3') { const c = {}; ws.forEach(w => { c[w.date] = (c[w.date] || 0) + 1; }); return Object.values(c).filter(n => n >= 3).length; }
    if (m === 'weekend') return ws.filter(w => [0, 6].includes(new Date(w.date + 'T00:00').getDay())).length;
    if (m === 'overWeeks') { const p = Calc.profile(db, pid); const c = {}; ws.forEach(w => { const k = mondayOf(w.date); c[k] = (c[k] || 0) + 1; }); return Object.values(c).filter(n => n > p.goal).length; }
    if (m === 'count') return ws.length;
    if (m === 'revised') return ws.filter(w => w.revised).length;
    if (m === 'improved') return ws.filter(w => w.improved).length;
    if (m === 'skeleton') return ws.filter(Calc.passed).length;
    if (m === 'connectors') return new Set(ws.flatMap(w => w.connectors)).size;
    if (m === 'weeks') return Calc.goalWeeks(db, pid);
    if (m === 'replies') return Calc.comments(db, pid).filter(c => c.reply).length;
    return 0;
  },
  levelUps: (db, pid) => db.levelLog.filter(x => x.profileId === pid && x.to > x.from).length,
  badgeProgress(db, pid, b) {
    const need = Calc.need(db, pid, b);
    const v = Math.min(Calc.metric(db, pid, b.metric), need); const ups = Calc.levelUps(db, pid);
    const unit = { count: '편', revised: '편', improved: '편', skeleton: '편', connectors: '종', weeks: '주', replies: '번', days: '일', dayStreak: '일', cats: '가지',
      long: '자', chars: '자', comments: '개', levelUps: '번', full3: '번', weekend: '편', overWeeks: '주' }[b.metric] || '';
    let pct = v / need * 100, text = `${v.toLocaleString()}/${need.toLocaleString()}${unit}`;
    if (b.needLevelUp) { pct = pct * 0.8 + Math.min(ups / b.needLevelUp, 1) * 20; text += ` · 승급 ${Math.min(ups, b.needLevelUp)}/${b.needLevelUp}`; }
    const done = v >= need && (!b.needLevelUp || ups >= b.needLevelUp);
    const left = v < need ? `${(need - v).toLocaleString()}${unit} 남음` : `승급 ${b.needLevelUp - ups}번 남음`;
    return { pct: done ? 100 : Math.min(pct, 99), text, done, left };
  },
  hasBadge: (db, pid, id) => db.badgeLog.some(x => x.profileId === pid && x.badgeId === id),
  nextBadge(db, pid) {
    const cand = BADGES.filter(b => !b.hidden && !Calc.hasBadge(db, pid, b.id))
      .map(b => ({ b, ...Calc.badgeProgress(db, pid, b) })).sort((a, b) => b.pct - a.pct);
    return cand[0] || null;
  },
  growth(db, pid) {
    const today = todayStr(); const start = addDays(mondayOf(today), -21); const ws = Calc.kidWritings(db, pid);
    const dates = new Set(db.writings.filter(w => w.profileId === pid).map(w => w.date));
    const days = Array.from({ length: 28 }, (_, i) => { const d = addDays(start, i); return { date: d, done: dates.has(d), today: d === today }; });
    const weeks = [3, 2, 1, 0].map(k => {
      const m = addDays(mondayOf(today), -7 * k); const e = addDays(m, 7); const wk = ws.filter(w => w.date >= m && w.date < e);
      return { label: k ? `${k}주 전` : '이번 주', count: wk.length,
        skeleton: wk.length ? Math.round(wk.filter(Calc.passed).length / wk.length * 100) : 0,
        avgChars: wk.length ? Math.round(wk.reduce((n, w) => n + w.charCount, 0) / wk.length) : 0 };
    });
    const ym = today.slice(0, 7);
    return { days, weeks, connectors: [...new Set(ws.flatMap(w => w.connectors))], improved: ws.filter(w => w.improved).length,
      monthDays: [...dates].filter(d => d.startsWith(ym)).length };
  },
  readiness(db, pid) {
    const p = Calc.profile(db, pid);
    const ws = Calc.kidWritings(db, pid).filter(w => w.level === p.writingLevel);
    const weeks = new Set(ws.map(w => mondayOf(w.date))).size;
    const recent = ws.filter(w => w.date >= addDays(todayStr(), -28));
    const skeleton = recent.length ? Math.round(recent.filter(Calc.passed).length / recent.length * 100) : 0;
    return { weeks, skeleton, ready: weeks >= 4 && skeleton >= 70, pct: Math.min(weeks / 4, 1) * 50 + Math.min(skeleton / 70, 1) * 50 };
  },
};


/**
 * 시즌 보너스 v1.3 (서버 Code.gs의 seasonStatus_·seasonAward_와 같은 규칙)
 * - 부모가 인정한 글만 셈. 쿠폰 대신 ⭐ 보너스 점수 → 우리집 상점에서 사기
 * - 누적 10편마다 +50, 연속 2·3·4·8주 +40·60·100·200, 최종(누적 = 주 목표 × 목표 주 수 + 목표 주) MVP +300, 연속 upStreak주 +300
 * - 아이 배율(하준 1.2·하은 1.5)은 서버가 적립할 때 곱함
 */
const DAILY_MAX = 3;
const COUNT_EVERY = 10;
const POINTS = { first: 20, more: 8, rewrite: 3, pass: 2, reply: 2, weekGoal: 40 };
const BONUS = { count: 50, streak: { 2: 40, 3: 60, 4: 100, 8: 200 }, mvp: 300, up: 300 };
const STREAK_STEPS = [{ at: 2, label: '2주 연속' }, { at: 3, label: '3주 연속' }, { at: 4, label: '1달 연속' }, { at: 8, label: '2달 연속' }];
const withMult = (p, n) => Math.round(n * ((p && p.multiplier) || 1));   // 배율을 곱한 점수 (화면 안내용)

const Season = {
  /** season·goal을 넘기면 지난 시즌도 같은 방법으로 계산 (v1.4 시즌 기록실) */
  status(db, pid, season, goalThen) {
    const s = season || db.season; const p0 = Calc.profile(db, pid); const p = goalThen ? { ...p0, goal: goalThen } : p0; const today = todayStr();
    const rest = p.restWeeks || [];
    const done = db.writings.filter(w => w.profileId === pid && w.state === 'done' && w.date >= s.start && w.date <= s.end).map(w => w.date);
    const last = today < s.end ? today : s.end; const thisMon = mondayOf(today);
    let cur = 0, best = 0, goalWeeks = 0; const weeks = [];
    if (today >= s.start) {
      for (let m = mondayOf(s.start); m <= mondayOf(last); m = addDays(m, 7)) {
        const e = addDays(m, 7); const n = done.filter(d => d >= m && d < e).length;
        const wk = { monday: m, n, met: n >= p.goal, rest: rest.includes(m), now: m === thisMon };
        if (wk.met) { cur++; goalWeeks++; best = Math.max(best, cur); }
        else if (wk.rest || wk.now) { /* 휴식권 주·진행 중인 이번 주는 끊지 않음 */ }
        else cur = 0;
        weeks.push(wk);
      }
    }
    const restUsed = rest.filter(m => m >= mondayOf(s.start) && m <= s.end).length;
    const count = done.length; const need = p.goal * s.finalWeeks;
    const nextAt = (Math.floor(count / COUNT_EVERY) + 1) * COUNT_EVERY;
    const streakLadder = STREAK_STEPS.map(x => ({ ...x, pts: BONUS.streak[x.at], got: best >= x.at }));
    const nextStreak = streakLadder.find(x => !x.got);
    const thisWeek = weeks.find(w => w.now) || { n: 0 };
    const finalOk = count >= need && goalWeeks >= s.finalWeeks;
    return { season: s, count, cur, best, goalWeeks, weeks, restUsed, restLeft: Math.max(0, s.rest - restUsed), thisWeek, need,
      nextCount: { at: nextAt, left: nextAt - count, pts: BONUS.count }, nextStreak, streakLadder,
      finalOk, up: best >= s.upStreak, finalPct: (Math.min(count / need, 1) + Math.min(goalWeeks / s.finalWeeks, 1)) * 50,
      started: today >= s.start, ended: today > s.end };
  },
};

/** 상점·은행: 쓸 수 있는 점수 = 가진 점수 − 사 달라고 한(승인 대기) 상품 */
const Shop = {
  held: (db, pid) => (db.orders || []).filter(o => o.profileId === pid && o.status === 'requested').reduce((n, o) => n + o.cost, 0),
  spendable: (db, pid) => Calc.profile(db, pid).points - Shop.held(db, pid),
  saving: (db, pid) => (db.savings || []).filter(v => v.profileId === pid && v.status === 'active').reduce((n, v) => n + v.amount, 0),
  owned: (db, pid) => (db.orders || []).filter(o => o.profileId === pid && (o.status === 'owned' || o.status === 'useRequested')),
  isWeekend: () => [0, 6].includes(new Date().getDay()),
  /** 목표 상품: 아직 못 사는 것 중 가장 싼 것 */
  goal(db, pid) { const can = Shop.spendable(db, pid); return (db.shop || []).filter(x => x.cost > can && x.category !== 'theme').sort((a, b) => a.cost - b.cost)[0] || null; },
};

/** 📚 독서 숫자: 기록은 "그날까지 읽은 쪽"이라 앞 기록과의 차이가 그날 읽은 쪽 */
const Read = {
  book: (db, id) => (db.books || []).find(b => b.id === id) || { title: '(지워진 책)', pages: 0, emoji: '📘' },
  /** [{date, pages}] 날짜별로 읽은 쪽 수 */
  daily(db, pid) {
    const out = {};
    (db.reading || []).filter(r => r.profileId === pid).forEach(r => {
      let prev = 0;
      (db.readingLog || []).filter(l => l.readingId === r.id).sort((a, b) => a.date.localeCompare(b.date)).forEach(l => {
        out[l.date] = (out[l.date] || 0) + Math.max(0, l.page - prev); prev = Math.max(prev, l.page);
      });
    });
    return out;
  },
  /** 학기: 3~8월 = 1학기, 9~2월 = 2학기 */
  term(s) { const y = +s.slice(0, 4), m = +s.slice(5, 7); return m >= 3 && m <= 8 ? `${y}-1` : `${m <= 2 ? y - 1 : y}-2`; },
  stats(db, pid) {
    const t = todayStr(); const day = Read.daily(db, pid); const mon = mondayOf(t); const ym = t.slice(0, 7);
    const sum = f => Object.keys(day).filter(f).reduce((n, d) => n + day[d], 0);
    const done = (db.reading || []).filter(r => r.profileId === pid && r.status === 'done' && r.end);
    const term = Read.term(t);
    return { today: day[t] || 0, week: sum(d => d >= mon), month: sum(d => d.startsWith(ym)),
      booksMonth: done.filter(r => r.end.startsWith(ym)).length, booksTerm: done.filter(r => Read.term(r.end) === term).length,
      booksYear: done.filter(r => r.end.startsWith(t.slice(0, 4))).length, booksAll: done.length,
      termName: term.endsWith('-1') ? '1학기' : '2학기',
      last7: Array.from({ length: 7 }, (_, i) => { const d = addDays(t, i - 6); return { date: d, pages: day[d] || 0 }; }) };
  },
};

/** v1.4 🏆 시즌 기록실: 시즌 목록과 한 시즌 요약 */
const History = {
  REASON: { writing: '✏️ 글쓰기', rewrite: '🔁 고쳐 쓰기', reply: '💬 답장', badge: '🏅 뱃지', bonus: '🎯 보너스', chaenggim: '✅ 챙김이', manual: '🧑‍🏫 부모 조정', shop: '🛒 상점', bank: '🏦 은행' },
  /** [이번 시즌, 지난 시즌들(최근 것 먼저)] */
  seasons(db) {
    const cur = { ...db.season, current: true };
    return [cur, ...(db.pastSeasons || []).slice().reverse()];
  },
  summary(db, pid, s, points) {
    const inRange = d => d && d >= s.start && d <= s.end;
    const kid = (s.kids || {})[pid] || {};
    const st = Season.status(db, pid, s, kid.goal);
    const badges = db.badgeLog.filter(b => b.profileId === pid && inRange(b.date)).sort((a, b) => b.date.localeCompare(a.date));
    const orders = (db.orders || []).filter(o => o.profileId === pid && inRange(o.date) && !['cancelled'].includes(o.status)).sort((a, b) => b.date.localeCompare(a.date));
    const books = (db.reading || []).filter(r => r.profileId === pid && r.status === 'done' && inRange(r.end));
    const pts = points || [];
    const earned = pts.filter(r => r.delta > 0 && r.reason !== 'bank').reduce((n, r) => n + r.delta, 0);
    const spent = pts.filter(r => r.reason === 'shop').reduce((n, r) => n - r.delta, 0);
    const bank = pts.filter(r => r.reason === 'bank').reduce((n, r) => n + r.delta, 0);
    const by = {}; pts.filter(r => r.delta > 0 && r.reason !== 'bank').forEach(r => { by[r.reason] = (by[r.reason] || 0) + r.delta; });
    return { st, kid, badges, orders, books, earned, spent, bank, by, pages: books.reduce((n, r) => n + (Read.book(db, r.bookId).pages || 0), 0) };
  },
};

/** v1.5 별 은행: 실시간 이자·중도해지 이자 (서버 breakInterest_와 같은 계산) */
const Bank = {
  ms: s => new Date(s + 'T00:00').getTime(),
  /** 지금까지 쌓인 이자 (소수점까지, 초마다 늘어남) */
  liveInterest(v, now = Date.now()) {
    const a = Bank.ms(v.start), b = Bank.ms(v.end); const f = Math.min(1, Math.max(0, (now - a) / Math.max(1, b - a)));
    return v.amount * v.rate * f;
  },
  /** 지금 깨면 받는 이자 = 이율 × 유지한 날 비율 × 깨기 비율(30%) */
  breakInterest(v, breakRate) {
    const total = Math.max(1, Math.round((Bank.ms(v.end) - Bank.ms(v.start)) / 864e5));
    const held = Math.min(total, Math.max(0, Math.round((Bank.ms(todayStr()) - Bank.ms(v.start)) / 864e5)));
    return Math.floor(v.amount * v.rate * held / total * (breakRate ?? 0.3));
  },
};
