/**
 * 논술홈런 — 체험용 가짜 서버 (demo-server.js)
 * - CONFIG.GAS_URL이 비어 있으면 app.js가 진짜 서버 대신 이 파일을 부른다
 * - 진짜 서버(Code.gs)와 같은 action 이름·같은 응답 모양을 흉내 냄 → 화면 코드는 한 갈래로 유지
 * - 데이터는 이 기기에만 보관(localStorage). 비밀번호는 저장하지 않음(아무거나 통과)
 */
const DemoServer = (() => {
  const KEY = 'nonsul_demo_db_v5';   // v1.7 부모 계정·누가 했는지: 체험 데이터 새로
  let db = null;
  let ACT = '';   // v1.7 지금 요청한 부모 (dad/mom) — 서버 ACTOR_ 흉내
  const uid = () => Math.random().toString(36).slice(2, 10);
  const clone = o => JSON.parse(JSON.stringify(o));
  const fail = (msg, code) => { const e = new Error(msg); if (code) e.code = code; throw e; };

  function load() {
    if (db) return db;
    try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; }
    if (!db || !db.profiles) db = build();
    return db;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* 저장 못 해도 이번 체험은 계속 */ } }

  /** 처음 체험 데이터: 첫째가 3주 연속 목표(주 4편)를 채운 상태 + 이번 주 글 + 댓글 2개 */
  function build() {
    const today = todayStr(); const mon = mondayOf(today);
    const season = { id: addDays(mon, -21), name: '체험 시즌', start: addDays(mon, -21), end: addDays(mon, 7 * 9 - 1), finalCount: 40, finalWeeks: 8, upStreak: 12, rest: 2 };
    const d = { profiles: clone(DUMMY_PROFILES).map(p => ({ ...p, hasPin: true })), writings: [], badgeLog: [], levelLog: [], topics: clone(DUMMY_TOPICS), pins: {}, season,
      pointLog: [], shop: DUMMY_SHOP.map((r, k) => ({ id: 's' + k, emoji: r[0], title: r[1], cost: r[2], category: r[3], qty: r[4] || 1, forProfiles: [], theme: r[5] || '', sortOrder: k + 1, active: true })),
      orders: [], savings: [], books: clone(DUMMY_BOOKS), reading: [], readingLog: [] };
    d.profiles.forEach(p => { d.pins[p.id] = p.pin; delete p.pin; });
    const plan = [[-21, [0, 1, 3, 5]], [-14, [0, 2, 3, 5]], [-7, [1, 3, 4, 6]], [0, [0, 1, 2]]];
    const tIds = ['t1', 't4', 't6', 't9', 't3', 't5', 't2', 't10', 't7', 't8', 't11', 't1'];
    let i = 0;
    plan.forEach(([off, days]) => days.forEach(dd => {
      const date = addDays(mon, off + dd); if (date >= today) return;
      const txt = SAMPLE_TEXTS[3][i % 3]; const pass = [1, 4, 6, 8].includes(i); const revised = i % 2 === 0;
      const full = { claim: true, reason: true, example: true }, miss = { claim: true, reason: true, example: false };
      const finChecks = pass ? full : miss;
      const drafts = [{ parts: { ...txt, example: revised ? '' : txt.example }, checks: revised ? miss : finChecks, hints: ['실제 경기나 경험에서 본 장면을 하나 떠올려 볼까?'], praise: '주장이 분명해서 좋아!' }];
      if (revised) drafts.push({ parts: { ...txt }, checks: finChecks, hints: pass ? [] : ['예시를 조금 더 구체적으로 써 볼까?'], praise: '예시가 생겨서 훨씬 설득력 있어!' });
      const t = d.topics.find(x => x.id === tIds[i % tIds.length]);
      d.writings.push({ id: 'w' + i, profileId: 'p1', date, topicId: t.id, topicText: t.q, level: 3, drafts, revised,
        improved: revised && countTrue(finChecks) > countTrue(drafts[0].checks), charCount: charLen(txt), connectors: findConnectors(txt), state: 'done', rejectReason: '', comment: null });
      i++;
    }));
    const ws = d.writings;
    if (ws[2]) ws[2].comment = { praise: '떡볶이 예시 최고!', question: '다른 친구들은 뭘 고를까?', reply: '피자요!', seen: true, by: 'mom' };
    if (ws.length) ws[ws.length - 1].comment = { praise: '예시가 진짜 경기 같았어.', question: '그럼 스퀴즈 번트는 어떻게 생각해?', reply: '', seen: false, by: 'dad' };
    // 이번 주에 쓴 마지막 글은 "부모 확인 기다림"으로 (부모 화면에서 인정해 보기)
    const last = ws[ws.length - 1]; if (last && last.date >= mon) last.state = 'pending';
    db = d;
    // 인정받은 글 점수 (그날 첫 편 20, 2·3번째 8, 고쳐 쓰기 3)
    ws.filter(w => w.state === 'done').forEach(w => {
      const nth = ws.filter(x => x.state === 'done' && x.date === w.date && x.id < w.id).length;
      addPoints('p1', nth ? POINTS.more : POINTS.first, 'writing', w.id, '글쓰기', w.date); if (w.revised) addPoints('p1', POINTS.rewrite, 'rewrite', w.id, '고쳐 쓰기', w.date);
    });
    award('p1', ws.length ? ws[ws.length - 1].date : today);
    seasonAward('p1');
    // 체험용: 챙김이 점수·주 목표 보너스·상점 기록 조금
    [-20, -13, -6].forEach(o => addPoints('p1', 160, 'chaenggim', '', '챙김이 한 주 할 일', addDays(today, o)));
    [-15, -8].forEach(o => addPoints('p1', POINTS.weekGoal, 'bonus', 'GOAL_' + mondayOf(addDays(today, o)), '주 목표 달성', addDays(today, o)));
    const buy = (k, st, off) => { const it = d.shop[k]; const o = { id: uid(), profileId: 'p1', shopId: it.id, emoji: it.emoji, title: it.title, cost: it.cost, category: it.category, kind: 'shop', status: st, note: '', date: addDays(today, off), decided: '', used: '' };
      d.orders.push(o); if (st !== 'requested') addPoints('p1', -it.cost, 'shop', 'ORDER_' + o.id, '상점: ' + it.title, addDays(today, off)); return o; };
    buy(7, 'used', -9); buy(10, 'owned', -2); buy(4, 'requested', 0);
    // 체험용 적금 하나 + 읽는 책 하나
    d.savings.push({ id: uid(), profileId: 'p1', plan: 'w4', amount: 200, rate: 0.08, start: addDays(today, -10), end: addDays(today, 18), status: 'active', paid: 0 });
    addPoints('p1', -200, 'bank', 'SAVE_demo', '🐥 4주 적금 넣기', addDays(today, -10));
    d.reading.push({ id: 'r1', profileId: 'p1', bookId: 'b1', page: 96, start: addDays(today, -5), end: '', status: 'reading', feeling: '' });
    [[-5, 30], [-4, 52], [-2, 75], [-1, 96]].forEach(([o, pg]) => d.readingLog.push({ profileId: 'p1', readingId: 'r1', date: addDays(today, o), page: pg }));
    d.reading.push({ id: 'r0', profileId: 'p1', bookId: 'b3', page: 136, start: addDays(today, -20), end: addDays(today, -12), status: 'done', feeling: '별자리 이름을 많이 알게 됐다.' });
    [[-20, 40], [-17, 90], [-12, 136]].forEach(([o, pg]) => d.readingLog.push({ profileId: 'p1', readingId: 'r0', date: addDays(today, o), page: pg }));
    d.orders.push({ id: uid(), profileId: 'p1', shopId: '', emoji: '🍪', title: '간식 5,000원 (책 다 읽음)', cost: 0, category: 'gift', kind: 'book', status: 'owned', note: '《별을 세는 아이》', date: addDays(today, -11), decided: '', used: '' });
    // 체험용 지난 시즌 하나 (기록실 보기용)
    const ps = addDays(mon, -63), pe = addDays(mon, -22);
    d.pastSeasons = [{ id: ps, name: '체험 지난 시즌', start: ps, end: pe, finalWeeks: 6, upStreak: 10, kids: { p1: { grade: '초6', level: 2, goal: 3 }, p2: { grade: '초4', level: 2, goal: 3 }, p3: { grade: '초1', level: 1, goal: 2 } } }];
    for (let k = 0; k < 6; k++) addPoints('p1', 20, 'writing', 'old' + k, '글쓰기 (그날 첫 편)', addDays(ps, k * 5 + 1));
    addPoints('p1', 140, 'chaenggim', '', '챙김이 한 주 할 일', addDays(ps, 10)); addPoints('p1', 50, 'bonus', '', '📚 누적 10편', addDays(ps, 20));
    d.badgeLog.push({ profileId: 'p1', badgeId: 'bronze', date: addDays(ps, 6) });
    const oi = d.shop[11]; d.orders.push({ id: uid(), profileId: 'p1', shopId: oi.id, emoji: oi.emoji, title: '게임 1시간', cost: 480, category: 'game', kind: 'shop', status: 'used', note: '묶음 1/2', date: addDays(ps, 25), decided: '', used: '' });
    addPoints('p1', -480, 'shop', 'ORDER_old', '상점: 게임 1시간 2장 묶음', addDays(ps, 25));
    return d;
  }

  /** 점수 넣기/빼기 (서버 addPoints_와 같은 규칙: 적립에는 배율, 부모 조정·상점·은행은 그대로) */
  function addPoints(pid, delta, reason, ref = '', memo = '', date = todayStr()) {
    let d = Number(delta) || 0; if (!d) return 0;
    const p = Calc.profile(db, pid); const m = (p && p.multiplier) || 1;
    if (d > 0 && !['manual', 'shop', 'bank'].includes(reason) && m !== 1) { d = Math.round(d * m); memo += ` (×${m})`; }
    db.pointLog.push({ profileId: pid, delta: d, reason, ref, memo, date, by: ACT }); return d;
  }
  const hasRef = (pid, ref) => db.pointLog.some(r => r.profileId === pid && r.ref === ref);
  const balance = pid => db.pointLog.filter(r => r.profileId === pid).reduce((n, r) => n + r.delta, 0);
  function bookRow(p, by) {
    const title = String(p.title || '').trim().slice(0, 40); if (!title) fail('책 제목을 써 주세요.');
    const pages = Math.round(+p.pages || 0); if (pages < 10 || pages > 2000) fail('전체 쪽수를 확인해 주세요 (10~2000쪽).');
    return { id: uid(), emoji: String(p.emoji || '').trim() || '📘', title, author: String(p.author || '').trim().slice(0, 30), pages, grade: String(p.grade || ''), by, status: 'ok', forProfiles: '' };
  }
  function history(pid, p) {
    return { profileId: pid, start: p.start, end: p.end, points: db.pointLog.filter(r => r.profileId === pid && r.date >= p.start && r.date <= p.end && r.delta)
      .map(r => ({ date: r.date, delta: r.delta, reason: r.reason, memo: r.memo, by: r.by || '' })).sort((a, b) => b.date.localeCompare(a.date)) };
  }
  const spendable = pid => balance(pid) - db.orders.filter(o => o.profileId === pid && o.status === 'requested').reduce((n, o) => n + o.cost, 0);

  /** 뱃지 지급 (서버 awardBadges_와 같은 기준). v1.1부터 뱃지는 점수만 */
  function award(pid, date = todayStr()) {
    const out = { badges: [] };
    BADGES.forEach(b => {
      if (Calc.hasBadge(db, pid, b.id) || !Calc.badgeProgress(db, pid, b).done) return;
      db.badgeLog.push({ profileId: pid, badgeId: b.id, date }); addPoints(pid, b.points, 'badge', b.id, b.name + ' 뱃지', date); out.badges.push(b.id);
    });
    return out;
  }

  /** 시즌 보너스 점수 (서버 seasonAward_와 같은 기준: 안 받은 칸만, 칸마다 시즌에 한 번) */
  function seasonAward(pid) {
    const st = Season.status(db, pid); const s = st.season; const out = [];
    const give = (key, pts, label) => { const ref = 'S|' + s.id + '|' + key; if (hasRef(pid, ref)) return; addPoints(pid, pts, 'bonus', ref, label); out.push(label + ' +' + pts); };
    for (let at = COUNT_EVERY; at <= st.count; at += COUNT_EVERY) give('count|' + at, BONUS.count, '📚 누적 ' + at + '편');
    STREAK_STEPS.forEach(x => { if (st.best >= x.at) give('streak|' + x.at, BONUS.streak[x.at], '🔥 ' + x.label); });
    if (st.finalOk) give('mvp', BONUS.mvp, '🏆 시즌 MVP');
    if (st.finalOk && st.up) give('up', BONUS.up, '⬆️ ' + s.upStreak + '주 연속');
    return out;
  }
  /** 은행 만기·시즌 이자 (서버 bankSettle_·seasonInterest_와 같음) */
  function settle(pid) {
    const t = todayStr();
    db.savings.filter(v => v.profileId === pid && v.status === 'active' && v.end <= t).forEach(v => {
      const pay = v.amount + Math.round(v.amount * v.rate); v.status = 'done'; v.paid = pay; addPoints(pid, pay, 'bank', 'MATURE_' + v.id, '적금 만기');
    });
    const s = db.season; const ref = 'INT|' + s.id;
    if (t > s.end && !hasRef(pid, ref)) { const n = Math.min(200, Math.round(Math.max(0, balance(pid)) * 0.05)); db.pointLog.push({ profileId: pid, delta: n, reason: 'bank', ref, memo: '저축 이자', date: t }); }
  }
  function pointWeeks(ids) {
    const from = addDays(mondayOf(todayStr()), -49); const out = {};
    db.pointLog.filter(r => ids.includes(r.profileId) && r.date >= from).forEach(r => {
      const k = r.profileId + '|' + mondayOf(r.date);
      const w = out[k] = out[k] || { profileId: r.profileId, monday: mondayOf(r.date), writing: 0, chaenggim: 0, bonus: 0, other: 0, spent: 0, bank: 0 };
      if (r.reason === 'shop') w.spent -= r.delta; else if (r.reason === 'bank') w.bank += r.delta;
      else if (r.delta > 0 && ['writing', 'rewrite', 'reply', 'badge'].includes(r.reason)) w.writing += r.delta;
      else if (r.delta > 0 && r.reason === 'chaenggim') w.chaenggim += r.delta; else if (r.delta > 0 && r.reason === 'bonus') w.bonus += r.delta; else w.other += r.delta;
    });
    return Object.values(out).sort((a, b) => a.monday.localeCompare(b.monday));
  }

  /** 기본 코치 (서버 coachBasic_와 같은 규칙. 고친 문장은 절대 주지 않음) */
  const RULES = {
    claim: [/생각|좋|싫|해야|필요|아니|다\.?$/, 6, '내 생각이 어느 쪽인지 한 번에 알 수 있게 써 볼까?'],
    because: [/왜냐하면|때문|니까|서/, 6, '"왜냐하면"으로 시작해서 이유를 하나 붙여 볼까?'],
    reason: [/왜냐하면|때문|니까|첫째|서/, 8, '왜 그렇게 생각하는지 "~하기 때문이다"로 써 볼까?'],
    reason2: [/둘째|또한|게다가|그리고|때문/, 8, '첫 번째와 다른 이유를 하나 더 찾아볼까?'],
    example: [/예를 들어|예로|때|처럼|적이|봤|했|있었/, 10, '실제로 보거나 겪은 장면을 하나 떠올려 볼까?'],
    wrap: [/그러므로|따라서|그래서|결국|이처럼/, 6, '"그러므로"로 시작해서 내 주장을 한 번 더 말해 볼까?'],
    counter: [/물론|지만|반면|하지만|그런데/, 10, '반대쪽 사람은 뭐라고 할지 "물론 ~지만"으로 써 볼까?'],
    intro: [/./, 60, '서론에서 내 주장을 한 문장으로 분명히 밝혀 볼까?'],
    body: [/왜냐하면|때문|예를 들어/, 150, '본론에 이유와 예시가 둘 다 들어 있는지 볼까?'],
    conclusion: [/./, 50, '결론에서 처음 주장을 다시 정리해 볼까?'],
  };
  function coach(level, parts) {
    const checks = {}, hints = [];
    const longest = Object.values(parts).sort((a, b) => b.length - a.length)[0] || '';
    const quote = longest.split(/[.!?]/)[0].trim().slice(0, 16);
    const praise = quote ? `'${quote}${quote.length >= 16 ? '…' : ''}' 이 부분이 좋아!` : '끝까지 써 낸 게 멋져!';
    if (level === 1) return { checks, hints: ['왜 그게 좋은지(싫은지) 한 가지만 더 말해 줄래?'], praise };
    LEVELS[level - 1].parts.forEach(pt => {
      const v = (parts[pt.key] || '').trim(); const r = RULES[pt.key];
      checks[pt.key] = v.length >= r[1] && r[0].test(v);
      if (!checks[pt.key] && hints.length < 2) hints.push(r[2]);
    });
    if (!hints.length) hints.push('뼈대가 완벽해! 다음엔 아직 안 써 본 연결어를 하나 넣어 볼까?');
    return { checks, hints, praise };
  }

  /** 보낼 데이터: 아이는 자기 것만, 부모는 모두 */
  function bootFor(ids, parent) {
    ids.forEach(settle);
    const pick = arr => clone(arr.filter(x => ids.includes(x.profileId)));
    const profiles = clone(db.profiles.filter(p => ids.includes(p.id))).map(p => ({ ...p, points: balance(p.id) }));
    const shop = clone(db.shop.filter(x => x.active && (!x.forProfiles.length || x.forProfiles.some(i => ids.includes(i))))).sort((a, b) => a.sortOrder - b.sortOrder);
    return { profiles, writings: pick(db.writings.filter(w => !w.writing)), badgeLog: pick(db.badgeLog), coupons: [],
      levelLog: pick(db.levelLog), topics: clone(db.topics), season: clone(db.season), today: todayStr(),
      shop, orders: pick(db.orders), savings: pick(db.savings), bankPlans: clone(DUMMY_BANK),
      books: clone(db.books.filter(b => b.status !== 'rejected' && b.status !== 'hidden' && (!b.forProfiles || b.forProfiles.split(',').some(i => ids.includes(i))))),
      reading: pick(db.reading), readingLog: pick(db.readingLog), pointWeeks: pointWeeks(ids), breakRate: 0.3, pastSeasons: clone(db.pastSeasons || []), parents: parentsPub(),
      ...(parent ? { shopAll: clone(db.shop).sort((a, b) => a.sortOrder - b.sortOrder) } : {}) };
  }
  /** v1.7 부모 계정 (체험판: 비밀번호는 아무거나) */
  const PARENTS0 = [{ id: 'dad', name: '아빠', emoji: '👨' }, { id: 'mom', name: '엄마', emoji: '👩' }];
  const parentsPub = () => clone(db.parents || PARENTS0).map(x => ({ ...x, ownPw: false }));
  function ensureDefaults(force) {
    const d = force || !db.defaults ? { kids: {}, season: null, shop: {}, savedAt: todayStr() } : db.defaults;
    db.profiles.forEach(k => { if (!d.kids[k.id]) d.kids[k.id] = { nickname: k.nickname, emoji: k.emoji, grade: k.grade, goal: k.goal, multiplier: k.multiplier || 1 }; });
    if (!d.season) d.season = { name: db.season.name, finalWeeks: db.season.finalWeeks, upStreak: db.season.upStreak, rest: db.season.rest };
    db.shop.forEach(x => { if (d.shop[x.id] === undefined) d.shop[x.id] = x.cost; });
    db.defaults = d; save(); return clone(d);
  }
  const pub = p => ({ id: p.id, nickname: p.nickname, emoji: p.emoji, color: p.color, grade: p.grade, writingLevel: p.writingLevel, status: p.status, hasPin: p.hasPin });

  /** 세션: 'demo|역할|프로필' 모양의 가짜 입장권 */
  function who(token) { const [, role, pid] = String(token || '').split('|'); if (!role) fail('다시 들어와 주세요.', 'AUTH'); return { role, pid }; }
  function need(token, role) { const s = who(token); if (role !== 'family' && s.role !== role) fail('이 기능을 쓸 권한이 없어요.', 'ROLE'); return s; }
  const tok = (role, pid = '') => `demo|${role}|${pid}|${uid()}`;

  const ACTIONS = {
    authStatus: () => ({ hasPassword: !!localStorage.getItem('nonsul_demo_haspw') }),
    setupPassword: p => {
      if ((p.familyPassword || '').length < 4 || (p.parentPassword || '').length < 4) fail('비밀번호는 4자 이상 넣어 주세요. (체험판)');
      if (p.familyPassword === p.parentPassword) fail('앱 여는 비밀번호와 부모 비밀번호는 서로 달라야 해요.');
      try { localStorage.setItem('nonsul_demo_haspw', '1'); } catch (e) { /* 무시 */ }
      return { token: tok('family') };
    },
    login: p => { if ((p.password || '').length < 4) fail('4자 이상 넣어 주세요. (체험판은 아무거나 통과)'); return { token: tok('family') }; },
    profiles: (p, t) => { need(t, 'family'); return { profiles: db.profiles.map(pub), parents: parentsPub() }; },
    enterProfile: (p, t) => {
      need(t, 'family'); const pr = Calc.profile(db, p.profileId); if (!pr) fail('프로필을 찾을 수 없어요.');
      if (!pr.hasPin) { if (!/^\d{4}$/.test(p.newPin || '')) return { needPin: true }; db.pins[pr.id] = p.newPin; pr.hasPin = true; save(); return { token: tok('child', pr.id) }; }
      if (p.pin !== db.pins[pr.id]) fail('숫자가 달라요. 다시 눌러 주세요.');
      return { token: tok('child', pr.id) };
    },
    enterParent: (p, t) => { need(t, 'family'); if ((p.parentPassword || '').length < 4) fail('4자 이상 넣어 주세요.');
      const id = PARENTS0.some(x => x.id === p.parentId) ? p.parentId : ''; return { token: tok('parent', id), parentId: id }; },
    wParentSave: (p, t) => { need(t, 'parent'); db.parents = db.parents || clone(PARENTS0); const x = db.parents.find(y => y.id === p.id); if (!x) fail('부모 계정을 찾을 수 없어요.');
      if (p.name !== undefined) x.name = String(p.name).trim().slice(0, 10) || x.name; if (p.emoji !== undefined) x.emoji = String(p.emoji).trim().slice(0, 8) || x.emoji; save(); return parentsPub(); },
    /* ---- 공용 프로필 (Family.gs 흉내) ---- */
    fProfiles: (p, t) => { const s = need(t, 'family'); return { profiles: db.profiles.map(k => ({ id: k.id, nickname: k.nickname, emoji: k.emoji, color: k.color, grade: k.grade, photo: k.photo || '', birthday: k.birthday || '', ...(s.role === 'parent' ? { realName: k.realName || '' } : {}) })), photoMax: 45000 }; },
    fProfileSave: (p, t) => { need(t, 'parent'); const k = Calc.profile(db, p.profileId); if (!k) fail('아이를 찾을 수 없어요.');
      ['nickname', 'emoji', 'color', 'grade', 'realName', 'birthday', 'photo'].forEach(x => { if (p[x] !== undefined) k[x] = p[x]; }); save();
      return { profile: { id: k.id, nickname: k.nickname, emoji: k.emoji, color: k.color, grade: k.grade, photo: k.photo || '', birthday: k.birthday || '', realName: k.realName || '' } }; },
    fPinReset: (p, t) => { need(t, 'parent'); const k = Calc.profile(db, p.profileId); k.hasPin = false; delete db.pins[k.id]; save(); return { done: true }; },
    // 첫 화면 아이 카드 숫자 (서버 Family.gs fHomeCards와 같은 모양)
    fHomeCards: (p, t) => { need(t, 'family'); const today = todayStr(), mon = mondayOf(today), w = {};
      db.profiles.forEach(k => { const ws = db.writings.filter(x => x.profileId === k.id && !x.writing), days = new Set(ws.filter(x => x.state === 'done' || x.state === 'pending').map(x => x.date));
        let d = days.has(today) ? today : addDays(today, -1), streak = 0; while (days.has(d)) { streak++; d = addDays(d, -1); }
        w[k.id] = { total: ws.filter(x => x.state === 'done').length, week: ws.filter(x => x.date >= mon && (x.state === 'done' || x.state === 'pending')).length, goal: k.writingGoalPerWeek || 4, today: days.has(today), streak }; });
      return { w }; },
    fMyEmoji: (p, t) => { const pid = need(t, 'child').pid; Calc.profile(db, pid).emoji = p.emoji; save(); return { emoji: p.emoji }; },
    wDefaultsSave: (p, t) => { need(t, 'parent'); return ensureDefaults(true); },
    logout: () => ({ done: true }),
    wBoot: (p, t) => bootFor([need(t, 'child').pid]),
    wSubmitDraft: (p, t) => {
      const pid = need(t, 'child').pid; const pr = Calc.profile(db, pid); const L = LEVELS[pr.writingLevel - 1];
      const parts = {}; L.parts.forEach(pt => { parts[pt.key] = String((p.parts || {})[pt.key] || '').trim(); });
      if (charLen(parts) < Math.ceil(L.min / 2)) fail(`조금만 더 써 볼까요? 최소 ${Math.ceil(L.min / 2)}자는 있어야 코치가 읽을 수 있어요.`);
      let w = db.writings.find(x => x.id === p.writingId && x.profileId === pid && x.writing);
      if (!w && Calc.todayCount(db, pid) >= DAILY_MAX) fail(`오늘은 ${DAILY_MAX}편을 다 썼어요. 내일 또 만나요! ⚾`);
      if (!w) { const tp = db.topics.find(x => x.id === p.topicId) || {}; w = { id: uid(), profileId: pid, date: todayStr(), topicId: p.topicId, topicText: tp.q, level: pr.writingLevel, drafts: [], writing: true, comment: null }; db.writings.push(w); }
      if (w.drafts.length >= 3) fail('고쳐 쓰기는 2번까지예요. "이대로 끝내기"를 눌러 주세요.');
      const draft = { parts, ...coach(pr.writingLevel, parts), aiStatus: 'demo' }; w.drafts.push(draft); save();
      return { writingId: w.id, draft: clone(draft) };
    },
    wFinish: (p, t) => {
      const pid = need(t, 'child').pid; const w = db.writings.find(x => x.id === p.writingId && x.profileId === pid);
      if (!w || !w.writing) fail('이미 끝낸 글이에요.');
      const first = w.drafts[0], fin = w.drafts[w.drafts.length - 1];
      const n = db.writings.filter(x => x.profileId === pid && x.date === todayStr() && !x.writing && x.state !== 'practice').length;
      if (n >= DAILY_MAX) fail(`오늘은 ${DAILY_MAX}편을 다 썼어요. 이 글은 저장해 두고 내일 끝내요.`);
      Object.assign(w, { writing: false, state: 'pending', rejectReason: '', revised: w.drafts.length > 1, charCount: charLen(fin.parts), connectors: findConnectors(fin.parts) });
      w.improved = w.revised && countTrue(fin.checks) > countTrue(first.checks);
      save(); return { pending: true, revised: w.revised, todayCount: n + 1, max: DAILY_MAX };
    },
    wReply: (p, t) => {
      const pid = need(t, 'child').pid; const w = db.writings.find(x => x.id === p.writingId && x.profileId === pid);
      if (!w || !w.comment) fail('댓글을 찾을 수 없어요.'); if (w.comment.reply) fail('이미 답했어요.');
      w.comment.reply = String(p.text || '').trim().slice(0, 100); w.comment.seen = true; const pw = parentsPub().find(x => x.id === w.comment.by); const pts = addPoints(pid, POINTS.reply, 'reply', w.id, (pw ? pw.name : '부모님') + ' 질문에 답하기');
      const g = award(pid); save(); return { points: pts, ...g };
    },
    wSeen: (p, t) => { const pid = need(t, 'child').pid; const w = db.writings.find(x => x.id === p.writingId && x.profileId === pid); if (w && w.comment) w.comment.seen = true; save(); return { done: true }; },
    wParentBoot: (p, t) => { need(t, 'parent'); return { ...bootFor(db.profiles.map(x => x.id), true), defaults: ensureDefaults(false), me: ACT }; },
    wComment: (p, t) => { need(t, 'parent'); const w = db.writings.find(x => x.id === p.writingId); if (!String(p.praise || '').trim()) fail('칭찬 한 줄을 써 주세요.'); w.comment = { praise: p.praise.trim(), question: String(p.question || '').trim(), reply: '', seen: false, by: ACT }; save(); return { done: true }; },
    wConfirm: (p, t) => { need(t, 'parent'); const w = db.writings.find(x => x.id === p.writingId);
      if (!w || (w.state !== 'pending' && w.state !== 'rejected')) fail('확인을 기다리는 글이 아니에요.');
      const pid = w.profileId; const nth = db.writings.filter(x => x.profileId === pid && x.state === 'done' && x.date === w.date).length;
      w.state = 'done'; w.rejectReason = ''; w.confirmedBy = ACT; let pts = 0;
      pts += addPoints(pid, nth ? POINTS.more : POINTS.first, 'writing', w.id, nth ? `글쓰기 (그날 ${nth + 1}번째)` : '글쓰기 (그날 첫 편)');
      if (w.revised) pts += addPoints(pid, POINTS.rewrite, 'rewrite', w.id, '스스로 고쳐 쓰기');
      if (Calc.passed(w) && Object.keys(w.drafts[w.drafts.length - 1].checks).length) pts += addPoints(pid, POINTS.pass, 'writing', 'PASS_' + w.id, '체크 모두 통과');
      const mon = mondayOf(w.date); const bonus = [];
      if (db.writings.filter(x => x.profileId === pid && x.state === 'done' && mondayOf(x.date) === mon).length >= Calc.profile(db, pid).goal && !hasRef(pid, 'GOAL_' + mon)) {
        pts += addPoints(pid, POINTS.weekGoal, 'bonus', 'GOAL_' + mon, '주 목표 달성'); bonus.push('🎯 주 목표 달성'); }
      const b = award(pid); const sb = seasonAward(pid); save(); return { points: pts, badges: b.badges, bonus: bonus.concat(sb) }; },
    wReject: (p, t) => { need(t, 'parent'); const w = db.writings.find(x => x.id === p.writingId); if (!w || w.state !== 'pending') fail('확인을 기다리는 글만 돌려보낼 수 있어요.');
      const r = String(p.reason || '').trim().slice(0, 60); if (!r) fail('아이에게 보여 줄 이유를 한 줄 써 주세요.'); w.state = 'rejected'; w.rejectReason = r; w.confirmedBy = ACT; save(); return { done: true }; },
    wRest: (p, t) => { need(t, 'parent'); const k = Calc.profile(db, p.profileId); const s = db.season;
      if (p.on) { const used = k.restWeeks.filter(m => m >= mondayOf(s.start) && m <= s.end).length;
        if (!k.restWeeks.includes(p.monday) && used >= s.rest) fail(`이번 시즌 휴식권(${s.rest}장)을 다 썼어요. 시즌 설정에서 늘릴 수 있어요.`);
        if (!k.restWeeks.includes(p.monday)) k.restWeeks.push(p.monday); }
      else k.restWeeks = k.restWeeks.filter(m => m !== p.monday);
      const bonus = seasonAward(k.id); save(); return { bonus }; },
    wSetSeason: (p, t) => { need(t, 'parent'); if (!p.start || !p.end || p.start >= p.end) fail('시작·끝 날짜를 확인해 주세요.');
      if (db.season.start !== p.start) { db.profiles.forEach(k => settle(k.id));
        const kids = {}; db.profiles.forEach(k => { kids[k.id] = { grade: k.grade, level: k.writingLevel, goal: k.goal }; });
        db.pastSeasons = db.pastSeasons || []; if (!db.pastSeasons.some(x => x.id === db.season.id)) db.pastSeasons.push({ ...db.season, kids }); }
      db.season = { name: String(p.name || '시즌').slice(0, 20), start: p.start, end: p.end, id: p.start, finalCount: +p.finalCount || 40, finalWeeks: +p.finalWeeks || 8, upStreak: +p.upStreak || 12, rest: +p.rest || 0 };
      save(); return clone(db.season); },
    wSetLevel: (p, t) => { need(t, 'parent'); const k = Calc.profile(db, p.profileId); const to = Math.min(6, Math.max(1, p.toLevel)); if (to !== k.writingLevel) { db.levelLog.push({ profileId: k.id, from: k.writingLevel, to, date: todayStr(), by: ACT }); k.writingLevel = to; } save(); return { level: to }; },
    wUpdateProfile: (p, t) => { need(t, 'parent'); const k = Calc.profile(db, p.profileId); const f = p.fields || {};
      ['nickname', 'emoji', 'grade', 'status'].forEach(x => { if (f[x] !== undefined) k[x] = f[x]; }); if (f.goal) k.goal = +f.goal; if (f.multiplier !== undefined) k.multiplier = Math.min(3, Math.max(0.5, Math.round((+f.multiplier || 1) * 10) / 10)); save(); return { done: true }; },
    wResetPin: (p, t) => { need(t, 'parent'); const k = Calc.profile(db, p.profileId); k.hasPin = false; delete db.pins[k.id]; save(); return { done: true }; },
    wAddTopic: (p, t) => { need(t, 'parent'); if (String(p.question || '').trim().length < 5) fail('주제 질문을 5자 이상 써 주세요.');
      db.topics.push({ id: uid(), cat: p.category, q: p.question.trim(), minLv: +p.minLevel || 1, maxLv: +p.maxLevel || 6, forProfiles: '' }); save(); return { done: true }; },
    wAdjustPoints: (p, t) => { need(t, 'parent'); addPoints(p.profileId, +p.delta || 0, 'manual', '', p.memo || '부모 조정'); save(); return { done: true }; },
    /* ---- v1.3 상점·쿠폰 ---- */
    shopBuy: (p, t) => { const pid = need(t, 'child').pid; const it = db.shop.find(x => x.id === p.shopId && x.active); if (!it) fail('지금은 살 수 없는 상품이에요.');
      if (it.theme && db.orders.some(o => o.profileId === pid && o.shopId === it.id && ['requested', 'owned', 'useRequested', 'used'].includes(o.status))) fail('이미 산 테마예요.');
      const can = spendable(pid); if (can < it.cost) fail(`⭐ ${it.cost - can}점이 더 필요해요.`);
      const o = { id: uid(), profileId: pid, shopId: it.id, emoji: it.emoji, title: it.title, cost: it.cost, category: it.category, kind: 'shop', status: 'requested', note: it.qty > 1 ? it.qty + '장 묶음' : '', date: todayStr(), decided: '', used: '' };
      db.orders.push(o); save(); return { order: clone(o), spendable: spendable(pid) }; },
    couponUse: (p, t) => { const pid = need(t, 'child').pid; const o = db.orders.find(x => x.id === p.orderId && x.profileId === pid); if (!o || o.status !== 'owned') fail('지금은 쓸 수 없는 쿠폰이에요.');
      if (!Shop.isWeekend() && !p.demoAnyDay) fail('쿠폰은 토요일·일요일에 쓸 수 있어요. 주말까지 아껴 두자!'); o.status = 'useRequested'; save(); return { order: clone(o) }; },
    orderCancel: (p, t) => { const pid = need(t, 'child').pid; const o = db.orders.find(x => x.id === p.orderId && x.profileId === pid); if (!o) fail('쿠폰을 찾을 수 없어요.');
      if (o.status === 'requested') o.status = 'cancelled'; else if (o.status === 'useRequested') o.status = 'owned'; else fail('취소할 수 없는 쿠폰이에요.'); save(); return { done: true }; },
    orderDecide: (p, t) => { need(t, 'parent'); const o = db.orders.find(x => x.id === p.orderId); if (!o) fail('주문을 찾을 수 없어요.');
      if (o.status === 'requested') {
        if (!p.ok) { o.status = 'declined'; o.decidedBy = ACT; save(); return { status: 'declined' }; }
        if (balance(o.profileId) < o.cost) fail(`아이 점수가 모자라요 (지금 ${balance(o.profileId)}점).`);
        addPoints(o.profileId, -o.cost, 'shop', 'ORDER_' + o.id, '상점: ' + o.title); o.decided = todayStr(); o.decidedBy = ACT;
        const it = db.shop.find(x => x.id === o.shopId) || { qty: 1 };
        if (o.category === 'theme') { o.status = 'used'; o.used = todayStr(); o.usedBy = ACT; save(); return { status: 'used', theme: it.theme }; }
        o.status = 'owned';
        if (it.qty > 1) { const one = o.title.replace(/\s*\d+장\s*묶음/, ''); o.title = one; o.note = '묶음 1/' + it.qty;
          for (let i = 1; i < it.qty; i++) db.orders.push({ ...o, id: uid(), cost: 0, kind: 'bundle', note: `묶음 ${i + 1}/${it.qty}` }); }
        save(); return { status: 'owned' };
      }
      if (o.status === 'useRequested' || (o.status === 'owned' && p.force)) { o.status = p.ok ? 'used' : 'owned'; if (p.ok) { o.used = todayStr(); o.usedBy = ACT; } save(); return { status: o.status }; }
      fail('이미 처리한 주문이에요.'); },
    shopSave: (p, t) => { need(t, 'parent');
      if (p.category !== undefined && !SHOP_CATS[p.category]) fail('종류를 골라 주세요.');
      let it = p.id ? db.shop.find(x => x.id === p.id) : null;
      if (!it) { if (!String(p.title || '').trim() || !(+p.cost > 0)) fail('이름과 점수를 써 주세요.');
        it = { id: uid(), emoji: '🎁', title: '', cost: 1, category: 'snack', qty: 1, forProfiles: [], theme: '', sortOrder: db.shop.length + 1, active: true }; db.shop.push(it); }
      ['emoji', 'title'].forEach(k => { if (p[k] !== undefined) it[k] = String(p[k]).trim().slice(0, 30) || it[k]; });
      if (p.cost !== undefined) it.cost = Math.min(100000, Math.max(1, Math.round(+p.cost || 0)));
      if (p.category !== undefined) it.category = p.category; if (p.qty !== undefined) it.qty = Math.min(10, Math.max(1, +p.qty || 1));
      if (p.active !== undefined) it.active = !!p.active; save(); return clone(it); },
    /* ---- v1.3 별 은행 ---- */
    bankOpen: (p, t) => { const pid = need(t, 'child').pid; const pl = DUMMY_BANK[p.plan]; if (!pl) fail('적금 종류를 골라 주세요.'); const amt = Math.round(+p.amount || 0);
      if (amt < pl.min) fail(`${pl.name}은 ${pl.min}점부터 넣을 수 있어요.`);
      if (db.savings.filter(v => v.profileId === pid && v.status === 'active').length >= 2) fail('적금은 2개까지 할 수 있어요.');
      if (spendable(pid) < amt) fail(`⭐ 점수가 모자라요 (쓸 수 있는 점수 ${spendable(pid)}점).`);
      const v = { id: uid(), profileId: pid, plan: p.plan, amount: amt, rate: pl.rate, start: todayStr(), end: addDays(todayStr(), pl.weeks * 7), status: 'active', paid: 0 };
      db.savings.push(v); addPoints(pid, -amt, 'bank', 'SAVE_' + v.id, pl.name + ' 넣기'); save(); return { saving: clone(v) }; },
    bankBreak: (p, t) => { const pid = need(t, 'child').pid; const v = db.savings.find(x => x.id === p.savingId && x.profileId === pid); if (!v || v.status !== 'active') fail('깰 수 있는 적금이 아니에요.');
      const bi = Bank.breakInterest(v, 0.3); v.status = 'broken'; v.paid = v.amount + bi; addPoints(pid, v.paid, 'bank', 'BREAK_' + v.id, '적금 깨기'); save(); return { paid: v.paid, interest: bi }; },
    /* ---- v1.3 독서 ---- */
    wBookRequest: (p, t) => { const pid = need(t, 'child').pid; const b = bookRow(p, 'child:' + pid); b.status = 'requested'; b.forProfiles = pid; db.books.push(b); save(); return clone(b); },
    wBookSave: (p, t) => { need(t, 'parent'); if (p.id) { const b = db.books.find(x => x.id === p.id); if (p.hide) b.status = 'hidden'; else Object.assign(b, bookRow({ ...b, ...p }, b.by), { id: b.id, status: 'ok' }); save(); return clone(b); }
      const b = bookRow(p, 'parent'); b.status = 'ok'; b.decidedBy = ACT; b.forProfiles = Array.isArray(p.forProfiles) ? p.forProfiles.join(',') : (p.forProfiles || ''); db.books.push(b); save(); return clone(b); },
    wBookDecide: (p, t) => { need(t, 'parent'); const b = db.books.find(x => x.id === p.bookId); if (!b || b.status !== 'requested') fail('신청한 책이 아니에요.'); b.status = p.ok ? 'ok' : 'rejected'; b.decidedBy = ACT; save(); return { done: true }; },
    wReadStart: (p, t) => { const pid = need(t, 'child').pid; const b = db.books.find(x => x.id === p.bookId); if (!b || b.status !== 'ok') fail('부모님이 고른(승인한) 책만 읽기 시작할 수 있어요.');
      const mine = db.reading.filter(r => r.profileId === pid && ['reading', 'finishing'].includes(r.status));
      if (mine.some(r => r.bookId === b.id)) fail('이미 읽고 있는 책이에요.'); if (mine.length >= 3) fail('한 번에 3권까지 읽을 수 있어요. 한 권을 먼저 끝내요.');
      const r = { id: uid(), profileId: pid, bookId: b.id, page: 0, start: todayStr(), end: '', status: 'reading', feeling: '' }; db.reading.push(r); save(); return clone(r); },
    wReadLog: (p, t) => { const pid = need(t, 'child').pid; const r = db.reading.find(x => x.id === p.readingId && x.profileId === pid); if (!r || r.status !== 'reading') fail('읽고 있는 책이 아니에요.');
      const total = Read.book(db, r.bookId).pages; const page = Math.round(+p.page || 0); const td = todayStr();
      if (page <= r.page) fail(`지금 ${r.page}쪽까지 읽었어요. 더 큰 쪽 번호를 써 주세요.`); if (total && page > total) fail(`이 책은 ${total}쪽까지 있어요.`);
      const before = db.readingLog.filter(l => l.readingId === r.id && l.date < td).reduce((n, l) => Math.max(n, l.page), 0);
      if (page - before > 150) fail('하루에 150쪽까지 기록할 수 있어요. 쪽 번호를 다시 확인해 줘요.');
      const old = db.readingLog.find(l => l.readingId === r.id && l.date === td); if (old) old.page = page; else db.readingLog.push({ profileId: pid, readingId: r.id, date: td, page });
      r.page = page; save(); return { page, total, today: page - before, canFinish: !!total && page >= total }; },
    wReadFinish: (p, t) => { const pid = need(t, 'child').pid; const r = db.reading.find(x => x.id === p.readingId && x.profileId === pid); if (!r || r.status !== 'reading') fail('읽고 있는 책이 아니에요.');
      const total = Read.book(db, r.bookId).pages; if (r.page < total) fail(`마지막 쪽(${total}쪽)까지 기록하면 끝낼 수 있어요.`);
      const f = String(p.feeling || '').trim().slice(0, 300); if (f.replace(/\s/g, '').length < 10) fail('느낀 점을 10자 이상 써 주세요.');
      Object.assign(r, { status: 'finishing', end: todayStr(), feeling: f }); save(); return { done: true }; },
    wReadDrop: (p, t) => { const pid = need(t, 'child').pid; const r = db.reading.find(x => x.id === p.readingId && x.profileId === pid); if (!r || r.status !== 'reading') fail('읽고 있는 책이 아니에요.');
      Object.assign(r, { status: 'dropped', end: todayStr() }); save(); return { done: true }; },
    wReadConfirm: (p, t) => { need(t, 'parent'); const r = db.reading.find(x => x.id === p.readingId); if (!r || r.status !== 'finishing') fail('확인을 기다리는 책이 아니에요.');
      if (!p.ok) { r.status = 'reading'; r.end = ''; r.confirmedBy = ACT; save(); return { status: 'reading' }; }
      r.status = 'done'; r.confirmedBy = ACT; const b = Read.book(db, r.bookId);
      const o = { id: uid(), profileId: r.profileId, shopId: '', emoji: '🍪', title: '간식 5,000원 (책 다 읽음)', cost: 0, category: 'gift', kind: 'book', status: 'owned', note: `《${b.title}》`, date: todayStr(), decided: todayStr(), used: '', decidedBy: ACT };
      db.orders.push(o); save(); return { status: 'done', order: clone(o) }; },
    wHistory: (p, t) => history(need(t, 'child').pid, p),
    wHistoryAll: (p, t) => { need(t, 'parent'); return history(p.profileId, p); },
    changePassword: (p, t) => { need(t, 'parent'); if ((p.newPassword || '').length < 4) fail('4자 이상 넣어 주세요.'); return { done: true, relogin: p.which === 'family' }; },
  };

  return {
    async call(action, payload, token) {
      load(); const fn = ACTIONS[action]; if (!fn) fail('알 수 없는 요청: ' + action);
      const s = String(token || '').split('|'); ACT = s[1] === 'parent' ? (s[2] || '') : '';
      await new Promise(r => setTimeout(r, action === 'wSubmitDraft' ? 1100 : 150)); // 진짜 서버처럼 잠깐 기다림
      return clone(fn(payload || {}, token));
    },
    reset() { try { localStorage.removeItem(KEY); } catch (e) { /* 무시 */ } db = null; load(); save(); },
  };
})();
