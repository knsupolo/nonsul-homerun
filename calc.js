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
 * 시즌 보상제 v1.1 (서버 Code.gs의 seasonStatus_·seasonAward_와 같은 규칙)
 * - 부모가 인정한 글만 셈. 누적 10편마다 쿠폰(간식↔게임), 연속 2·3·4·8주 쿠폰, 최종(누적+목표 주), 연속 upStreak주면 업그레이드
 */
const DAILY_MAX = 3;
const COUNT_EVERY = 10;
// 연속 보상: 2주·3주·1달 = 게임 1시간(big), 2달 = 치킨 데이(chicken)
const STREAK_STEPS = [{ at: 2, key: 'big', label: '2주 연속' }, { at: 3, key: 'big', label: '3주 연속' }, { at: 4, key: 'big', label: '1달 연속' }, { at: 8, key: 'chicken', label: '2달 연속' }];
const rewardTitle = (rw, key) => key === 'game' ? (rw.game || rw.snack) : key === 'big' ? (rw.big || rw.snack) : (rw[key] || rw.snack);
const countKey = at => (at / COUNT_EVERY) % 2 === 1 ? 'snack' : 'game';

const Season = {
  status(db, pid) {
    const s = db.season; const p = Calc.profile(db, pid); const today = todayStr();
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
    const mine = db.coupons.filter(c => c.profileId === pid && c.season === s.id);
    const got = (kind, step) => mine.find(c => c.kind === kind && c.step === String(step));
    const rw = p.rewards; const count = done.length;
    const nextAt = (Math.floor(count / COUNT_EVERY) + 1) * COUNT_EVERY;
    const countLadder = [];
    for (let at = COUNT_EVERY; at <= Math.max(nextAt + COUNT_EVERY, s.finalCount); at += COUNT_EVERY) countLadder.push({ at, title: rewardTitle(rw, countKey(at)), got: !!got('count', at) || count >= at });
    const streakLadder = STREAK_STEPS.map(x => ({ ...x, title: rewardTitle(rw, x.key), got: !!got('streak', x.at) || best >= x.at }));
    const nextStreak = streakLadder.find(x => !x.got);
    const thisWeek = weeks.find(w => w.now) || { n: 0 };
    return { season: s, count, cur, best, goalWeeks, weeks, restUsed, restLeft: Math.max(0, s.rest - restUsed), thisWeek,
      nextCount: { at: nextAt, left: nextAt - count, title: rewardTitle(rw, countKey(nextAt)) }, nextStreak, countLadder, streakLadder,
      finalOk: count >= s.finalCount && goalWeeks >= s.finalWeeks, up: best >= s.upStreak,
      finalCoupon: mine.find(c => c.kind === 'final') || null,
      started: today >= s.start, ended: today > s.end };
  },
};
