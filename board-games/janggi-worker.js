/* 장기 컴퓨터 상대 계산 일꾼 (janggi-worker.js)
   화면과 따로 돌아서, 컴퓨터가 생각하는 동안에도 버튼이 멈추지 않아요. */
importScripts('janggi.js?v=1.0');
self.onmessage = e => {
  const m = e.data || {};
  let res = null;
  try { res = self.Janggi.aiMove(m.state); } catch (err) { res = null; }
  self.postMessage({ id: m.id, move: res });
};
