/**
 * 논술홈런 — 체험용 가짜 서버 (demo-server.js)
 * - CONFIG.GAS_URL이 비어 있으면 app.js가 진짜 서버 대신 이 파일을 부른다
 * - 진짜 서버(Code.gs)와 같은 action 이름·같은 응답 모양을 흉내 냄 → 화면 코드는 한 갈래로 유지
 * - 데이터는 이 기기에만 보관(localStorage). 비밀번호는 저장하지 않음(아무거나 통과)
 */
const DemoServer = (() => {
  const KEY = 'nonsul_demo_db_v2';
  let db = null;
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

  /** 처음 체험 데이터: 첫째가 3주 동안 쓴 글 + 댓글 2개 + 뱃지 몇 개 */
  function build() {
    const d = { profiles: clone(DUMMY_PROFILES).map(p => ({ ...p, hasPin: true })), writings: [], badgeLog: [], coupons: [], levelLog: [], topics: clone(DUMMY_TOPICS), pins: {} };
    d.profiles.forEach(p => { d.pins[p.id] = p.pin; delete p.pin; });
    const today = todayStr(); const mon = mondayOf(today);
    const plan = [[-21, [0, 1, 3, 5]], [-14, [0, 2, 3, 5]], [-7, [1, 3, 4]], [0, [0, 2]]];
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
        improved: revised && countTrue(finChecks) > countTrue(drafts[0].checks), charCount: charLen(txt), connectors: findConnectors(txt), extra: false, comment: null });
      i++;
    }));
    const ws = d.writings;
    if (ws[2]) ws[2].comment = { praise: '떡볶이 예시 최고!', question: '다른 친구들은 뭘 고를까?', reply: '피자요!', seen: true };
    if (ws.length) ws[ws.length - 1].comment = { praise: '예시가 진짜 경기 같았어.', question: '그럼 스퀴즈 번트는 어떻게 생각해?', reply: '', seen: false };
    db = d;
    award('p1', ws.length ? ws[ws.length - 1].date : today);
    d.coupons.forEach((c, k) => { if (k === 0) c.status = 'used'; });
    d.profiles[0].points = 1240;
    return d;
  }

  /** 뱃지 지급 (서버 awardBadges_와 같은 기준) */
  function award(pid, date = todayStr()) {
    const p = Calc.profile(db, pid); const out = { badges: [], coupons: [] };
    BADGES.forEach(b => {
      if (Calc.hasBadge(db, pid, b.id) || !Calc.badgeProgress(db, pid, b).done) return;
      db.badgeLog.push({ profileId: pid, badgeId: b.id, date }); p.points += b.points; out.badges.push(b.id);
      if (b.couponSlot) {
        const title = p.coupons[b.couponSlot - 1];
        db.coupons.push({ id: uid(), profileId: pid, title, from: b.id, status: 'owned', date, expires: addDays(date, 30) });
        out.coupons.push(title);
      }
    });
    return out;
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
  function bootFor(ids) {
    const pick = arr => clone(arr.filter(x => ids.includes(x.profileId)));
    return { profiles: clone(db.profiles.filter(p => ids.includes(p.id))), writings: pick(db.writings.filter(w => !w.writing)), badgeLog: pick(db.badgeLog),
      coupons: pick(db.coupons), levelLog: pick(db.levelLog), topics: clone(db.topics), today: todayStr() };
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
      if (p.familyPassword === p.parentPassword) fail('가족 비밀번호와 부모 비밀번호는 서로 달라야 해요.');
      try { localStorage.setItem('nonsul_demo_haspw', '1'); } catch (e) { /* 무시 */ }
      return { token: tok('family') };
    },
    login: p => { if ((p.password || '').length < 4) fail('4자 이상 넣어 주세요. (체험판은 아무거나 통과)'); return { token: tok('family') }; },
    profiles: (p, t) => { need(t, 'family'); return { profiles: db.profiles.map(pub) }; },
    enterProfile: (p, t) => {
      need(t, 'family'); const pr = Calc.profile(db, p.profileId); if (!pr) fail('프로필을 찾을 수 없어요.');
      if (!pr.hasPin) { if (!/^\d{4}$/.test(p.newPin || '')) return { needPin: true }; db.pins[pr.id] = p.newPin; pr.hasPin = true; save(); return { token: tok('child', pr.id) }; }
      if (p.pin !== db.pins[pr.id]) fail('숫자가 달라요. 다시 눌러 주세요.');
      return { token: tok('child', pr.id) };
    },
    enterParent: (p, t) => { need(t, 'family'); if ((p.parentPassword || '').length < 4) fail('4자 이상 넣어 주세요.'); return { token: tok('parent') }; },
    logout: () => ({ done: true }),
    wBoot: (p, t) => bootFor([need(t, 'child').pid]),
    wSubmitDraft: (p, t) => {
      const pid = need(t, 'child').pid; const pr = Calc.profile(db, pid); const L = LEVELS[pr.writingLevel - 1];
      const parts = {}; L.parts.forEach(pt => { parts[pt.key] = String((p.parts || {})[pt.key] || '').trim(); });
      if (charLen(parts) < Math.ceil(L.min / 2)) fail(`조금만 더 써 볼까요? 최소 ${Math.ceil(L.min / 2)}자는 있어야 코치가 읽을 수 있어요.`);
      let w = db.writings.find(x => x.id === p.writingId && x.profileId === pid && x.writing);
      if (!w) { const tp = db.topics.find(x => x.id === p.topicId) || {}; w = { id: uid(), profileId: pid, date: todayStr(), topicId: p.topicId, topicText: tp.q, level: pr.writingLevel, drafts: [], writing: true, comment: null }; db.writings.push(w); }
      if (w.drafts.length >= 3) fail('고쳐 쓰기는 2번까지예요. "이대로 끝내기"를 눌러 주세요.');
      const draft = { parts, ...coach(pr.writingLevel, parts), aiStatus: 'demo' }; w.drafts.push(draft); save();
      return { writingId: w.id, draft: clone(draft) };
    },
    wFinish: (p, t) => {
      const pid = need(t, 'child').pid; const w = db.writings.find(x => x.id === p.writingId && x.profileId === pid);
      if (!w || !w.writing) fail('이미 끝낸 글이에요.');
      const pr = Calc.profile(db, pid); const first = w.drafts[0], fin = w.drafts[w.drafts.length - 1];
      const extra = db.writings.some(x => x !== w && x.profileId === pid && x.date === todayStr() && !x.writing && !x.extra);
      Object.assign(w, { writing: false, extra, revised: w.drafts.length > 1, charCount: charLen(fin.parts), connectors: findConnectors(fin.parts) });
      w.improved = w.revised && countTrue(fin.checks) > countTrue(first.checks);
      const g = { extra, revised: w.revised, points: 0, badges: [], coupons: [] };
      if (!extra) { g.points = 10 + (w.revised ? 3 : 0); pr.points += g.points; Object.assign(g, award(pid)); }
      save(); return g;
    },
    wReply: (p, t) => {
      const pid = need(t, 'child').pid; const w = db.writings.find(x => x.id === p.writingId && x.profileId === pid);
      if (!w || !w.comment) fail('댓글을 찾을 수 없어요.'); if (w.comment.reply) fail('이미 답했어요.');
      w.comment.reply = String(p.text || '').trim().slice(0, 100); w.comment.seen = true; Calc.profile(db, pid).points += 2;
      const g = award(pid); save(); return { points: 2, ...g };
    },
    wSeen: (p, t) => { const pid = need(t, 'child').pid; const w = db.writings.find(x => x.id === p.writingId && x.profileId === pid); if (w && w.comment) w.comment.seen = true; save(); return { done: true }; },
    wCouponRequest: (p, t) => { const pid = need(t, 'child').pid; const c = db.coupons.find(x => x.id === p.couponId && x.profileId === pid); if (!c || c.status !== 'owned') fail('지금은 쓸 수 없는 쿠폰이에요.'); c.status = 'requested'; save(); return { done: true }; },
    wParentBoot: (p, t) => { need(t, 'parent'); return bootFor(db.profiles.map(x => x.id)); },
    wComment: (p, t) => { need(t, 'parent'); const w = db.writings.find(x => x.id === p.writingId); if (!String(p.praise || '').trim()) fail('칭찬 한 줄을 써 주세요.'); w.comment = { praise: p.praise.trim(), question: String(p.question || '').trim(), reply: '', seen: false }; save(); return { done: true }; },
    wCouponDecide: (p, t) => { need(t, 'parent'); const c = db.coupons.find(x => x.id === p.couponId); c.status = p.ok ? 'used' : 'owned'; save(); return { done: true }; },
    wSetLevel: (p, t) => { need(t, 'parent'); const k = Calc.profile(db, p.profileId); const to = Math.min(6, Math.max(1, p.toLevel)); if (to !== k.writingLevel) { db.levelLog.push({ profileId: k.id, from: k.writingLevel, to, date: todayStr() }); k.writingLevel = to; } save(); return { level: to }; },
    wUpdateProfile: (p, t) => { need(t, 'parent'); const k = Calc.profile(db, p.profileId); const f = p.fields || {};
      ['nickname', 'emoji', 'grade', 'status'].forEach(x => { if (f[x] !== undefined) k[x] = f[x]; }); if (f.goal) k.goal = +f.goal; if (Array.isArray(f.coupons)) k.coupons = f.coupons; save(); return { done: true }; },
    wResetPin: (p, t) => { need(t, 'parent'); const k = Calc.profile(db, p.profileId); k.hasPin = false; delete db.pins[k.id]; save(); return { done: true }; },
    wAddTopic: (p, t) => { need(t, 'parent'); if (String(p.question || '').trim().length < 5) fail('주제 질문을 5자 이상 써 주세요.');
      db.topics.push({ id: uid(), cat: p.category, q: p.question.trim(), minLv: +p.minLevel || 1, maxLv: +p.maxLevel || 6, forProfiles: '' }); save(); return { done: true }; },
    changePassword: (p, t) => { need(t, 'parent'); if ((p.newPassword || '').length < 4) fail('4자 이상 넣어 주세요.'); return { done: true, relogin: p.which === 'family' }; },
  };

  return {
    async call(action, payload, token) {
      load(); const fn = ACTIONS[action]; if (!fn) fail('알 수 없는 요청: ' + action);
      await new Promise(r => setTimeout(r, action === 'wSubmitDraft' ? 1100 : 150)); // 진짜 서버처럼 잠깐 기다림
      return clone(fn(payload || {}, token));
    },
    reset() { try { localStorage.removeItem(KEY); } catch (e) { /* 무시 */ } db = null; load(); save(); },
  };
})();
