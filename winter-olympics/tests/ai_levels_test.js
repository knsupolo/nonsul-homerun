// 컴퓨터 친구 단계 시험: 한 단계 위가 아래를 30판 중 24판 이상 이겨야 통과. 실행: node tests/ai_levels_test.js [종목]
const E = require('../events.js'); const only = process.argv[2];
function curlMatch(a, b, r) {
  const C = E.Curling, lv = [a, b], sc = [0, 0]; let hammer = 1;
  for (let e = 0; e < C.ENDS; e++) {
    const st = [];
    for (let k = 0; k < C.STONES * 2; k++) { const team = (k % 2 === 0) ? 1 - hammer : hammer; st.push(C.aiThrow(lv[team], team, st, r)); C.settle(st); }
    const res = C.endScore(st); if (res.team >= 0) { sc[res.team] += res.pts; hammer = 1 - res.team; }
  }
  return sc;
}
const tests = {
  curling: (a, b, r) => { const s = curlMatch(a, b, r); return s[0] === s[1] ? (r() < 0.5 ? 0 : 1) : s[0] > s[1] ? 0 : 1; },
  skijump: (a, b, r) => { let t = [0, 0]; for (let j = 0; j < 2; j++) { const w = E.SkiJump.newWind(r); t[0] += E.SkiJump.aiJump(a, w, r).total; t[1] += E.SkiJump.aiJump(b, w, r).total; } return t[0] >= t[1] ? 0 : 1; },
  skate: (a, b, r) => E.Skate.aiRace(a, r) <= E.Skate.aiRace(b, r) ? 0 : 1,
  bob: (a, b, r) => { let t = [0, 0]; for (let j = 0; j < 2; j++) { t[0] += E.Bob.aiRun(a, r); t[1] += E.Bob.aiRun(b, r); } return t[0] <= t[1] ? 0 : 1; },
  hockey: (a, b, r) => { const s = E.Hockey.aiGame(a, b, r); return s[0] >= s[1] ? 0 : 1; }
};
let fail = 0;
for (const [name, f] of Object.entries(tests)) {
  if (only && only !== name) continue;
  const row = [];
  for (let lv = 1; lv < 5; lv++) { const r = E.rng(1234 + lv * 77); let w = 0; for (let g = 0; g < 30; g++) { const hiFirst = g % 2 === 0; const res = hiFirst ? f(lv + 1, lv, r) : f(lv, lv + 1, r); if ((hiFirst && res === 0) || (!hiFirst && res === 1)) w++; } row.push(w); if (w < 24) fail++; }
  console.log(name.padEnd(8), '2>1', row[0], ' 3>2', row[1], ' 4>3', row[2], ' 5>4', row[3]);
}
// 참고 값
const r = E.rng(9); const avg = (f, n) => { let s = 0; for (let i = 0; i < n; i++) s += f(); return (s / n).toFixed(2); };
if (!only || only === 'skate') console.log('스케이팅 평균 시간', [1, 2, 3, 4, 5].map(lv => avg(() => E.Skate.aiRace(lv, r), 20)).join(' / '));
if (!only || only === 'bob') console.log('봅슬레이 한 번 평균', [1, 2, 3, 4, 5].map(lv => avg(() => E.Bob.aiRun(lv, r), 20)).join(' / '));
if (!only || only === 'skijump') console.log('스키점프 한 번 평균', [1, 2, 3, 4, 5].map(lv => avg(() => E.SkiJump.aiJump(lv, 0, r).total, 50)).join(' / '));
console.log(fail ? '실패 ' + fail : '모두 통과');
