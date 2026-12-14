/**
 * 가족 학습앱 공용 부품: FastKit (common/fast-kit.js) v1.0
 * - 목적: 앱을 열 때 기다리지 않게. "마지막으로 받은 데이터로 먼저 그리고, 뒤에서 새 데이터로 바꾸기".
 * - 쓰는 곳: 논술홈런(루트), 영단어 저금통(eng/), (챙김이 예정)
 *
 * 쓰는 법
 *   FastKit.warm(GAS_URL)                    // 앱을 열자마자 구글 서버 깨우기 (결과는 안 봄)
 *   FastKit.get(app, key, familyToken)       // 저장해 둔 데이터 (없거나 다른 가족 입장권이면 null)
 *   FastKit.set(app, key, familyToken, data) // 서버에서 새로 받은 데이터를 기기에 저장
 *   FastKit.clear(app)                       // 로그아웃할 때 이 앱이 저장한 데이터 모두 지우기
 *
 * 안전 규칙
 * - 저장한 데이터는 "화면을 빨리 보여 주는 용도"일 뿐, 원본은 언제나 구글 시트다.
 * - 저장할 때 가족 입장권의 지문(짧은 해시)을 같이 적어 두고, 입장권이 바뀌면(로그아웃·다른 비밀번호) 버린다.
 * - 너무 오래된 데이터(기본 3일)는 쓰지 않는다. 저장 공간이 꽉 차면 조용히 건너뛴다.
 * - 비밀번호·입장권 원문은 여기에 저장하지 않는다.
 */
(function () {
  const PREFIX = 'fast_';               // localStorage 이름 앞머리: fast_<앱>_<이름>
  const MAX_AGE = 3 * 24 * 3600 * 1000; // 3일 넘은 데이터는 안 씀
  const MAX_SIZE = 1500000;             // 한 덩어리 1.5MB(글자 수) 넘으면 저장 안 함

  // 입장권 지문: 입장권 원문 대신 짧은 해시만 저장 (FNV-1a)
  function mark(token) {
    let h = 2166136261; const s = String(token || '');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  const keyOf = (app, key) => PREFIX + app + '_' + key;

  function get(app, key, token) {
    if (!token) return null;
    try {
      const box = JSON.parse(localStorage.getItem(keyOf(app, key)) || 'null');
      if (!box || box.m !== mark(token) || !(Date.now() - box.at < MAX_AGE)) return null;
      return box.d;
    } catch (e) { return null; }
  }
  function set(app, key, token, data) {
    if (!token || data == null) return;
    try {
      const txt = JSON.stringify({ m: mark(token), at: Date.now(), d: data });
      if (txt.length > MAX_SIZE) return;
      localStorage.setItem(keyOf(app, key), txt);
    } catch (e) { /* 저장 공간이 꽉 차도 앱은 계속 */ }
  }
  function clear(app) {
    try {
      const head = PREFIX + app + '_'; const del = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(head) === 0) del.push(k); }
      del.forEach(k => localStorage.removeItem(k));
    } catch (e) { /* 무시 */ }
  }

  // 구글 서버(GAS) 깨우기: 한동안 안 쓰면 첫 요청이 1~3초 더 걸려서, 화면을 그리는 동안 미리 한 번 두드림.
  // doGet은 시트를 읽지 않는 가벼운 응답이라 할당량 걱정 없음. 2분 안에 이미 깨웠으면 건너뜀.
  let warmedAt = 0;
  function warm(url) {
    if (!url || Date.now() - warmedAt < 120000) return;
    warmedAt = Date.now();
    try { fetch(url, { method: 'GET', mode: 'no-cors', cache: 'no-store' }).catch(() => {}); } catch (e) { /* 무시 */ }
  }

  window.FastKit = { get, set, clear, warm, mark };
})();
