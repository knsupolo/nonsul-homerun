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
  kidWritings: (db, pid) => db.writings.filter(w => w.profileId === pid && !w.extra),
  passed: w => { const d = w.drafts[w.drafts.length - 1]; const c = (d && d.checks) || {}; const n = Object.keys(c).length; return n === 0 || countTrue(c) === n; },
  comments: (db, pid) => db.writings.filter(w => w.profileId === pid && w.comment).map(w => w.comment),
  profile: (db, pid) => db.profiles.find(x => x.id === pid),

  weekCount(db, pid) { const m = mondayOf(todayStr()); return Calc.kidWritings(db, pid).filter(w => w.date >= m).length; },
  goalWeeks(db, pid) {
    const p = Calc.profile(db, pid); const per = {};
    Calc.kidWritings(db, pid).forEach(w => { const m = mondayOf(w.date); per[m] = (per[m] || 0) + 1; });
    return Object.values(per).filter(n => n >= p.goal).length;
  },
  metric(db, pid, m) {
    const ws = Calc.kidWritings(db, pid);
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
    const v = Math.min(Calc.metric(db, pid, b.metric), b.need); const ups = Calc.levelUps(db, pid);
    const unit = { count: '편', revised: '번', improved: '편', skeleton: '편', connectors: '종', weeks: '주', replies: '번' }[b.metric];
    let pct = v / b.need * 100, text = `${v}/${b.need}${unit}`;
    if (b.needLevelUp) { pct = pct * 0.8 + Math.min(ups / b.needLevelUp, 1) * 20; text += ` · 승급 ${Math.min(ups, b.needLevelUp)}/${b.needLevelUp}`; }
    const done = v >= b.need && (!b.needLevelUp || ups >= b.needLevelUp);
    const left = v < b.need ? `${b.need - v}${unit} 남음` : `승급 ${b.needLevelUp - ups}번 남음`;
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
