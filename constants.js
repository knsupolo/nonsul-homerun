/**
 * 논술홈런 — 고정 규칙 (constants.js)
 * - 글쓰기 단계, 주제 분류, 뱃지 사다리, 연결어 목록
 * - 서버(Code.gs)에도 같은 뱃지·단계 규칙이 있음. 바꿀 때는 두 곳을 함께 바꾼다
 */

/** 글쓰기 단계 6개: 단계마다 쓰는 칸(parts)과 분량이 다름 */
const LEVELS = [
  { lv: 1, icon: '⚾', name: '첫 타석', desc: '한 문장으로 내 생각 말하기', min: 10, max: 40,
    parts: [{ key: 'feel', label: '내 생각 한 문장', ph: '나는 ○○가 좋다. / 나는 ○○가 싫다.', help: '좋아, 싫어 중 하나를 골라 한 문장으로! 말로 해도 돼요 🎤' }] },
  { lv: 2, icon: '🏃', name: '출루', desc: '내 생각 + 왜냐하면', min: 30, max: 80,
    parts: [
      { key: 'claim', label: '내 생각', ph: '나는 ~라고 생각한다.', help: '내 생각을 한 문장으로' },
      { key: 'because', label: '왜냐하면', ph: '왜냐하면 ~하기 때문이다.', help: '"왜냐하면"으로 시작해 보기' }] },
  { lv: 3, icon: '🔨', name: '안타', desc: '주장·이유·예시 세 문장', min: 60, max: 150,
    parts: [
      { key: 'claim', label: '주장', ph: '나는 ~라고 생각한다.', help: '내 생각을 분명하게' },
      { key: 'reason', label: '이유', ph: '왜냐하면 ~하기 때문이다.', help: '왜 그렇게 생각하는지' },
      { key: 'example', label: '예시', ph: '예를 들어 ~', help: '실제 있었던 일이나 본 장면' }] },
  { lv: 4, icon: '✌️', name: '2루타', desc: '다섯 문장: 이유 두 개 + 마무리', min: 150, max: 250,
    parts: [
      { key: 'claim', label: '주장', ph: '나는 ~라고 생각한다.', help: '' },
      { key: 'reason', label: '이유 1', ph: '첫째, ~', help: '' },
      { key: 'reason2', label: '이유 2', ph: '둘째, ~', help: '' },
      { key: 'example', label: '예시', ph: '예를 들어 ~', help: '' },
      { key: 'wrap', label: '마무리', ph: '그러므로 ~', help: '주장을 한 번 더' }] },
  { lv: 5, icon: '🛡️', name: '3루타', desc: '반대 의견까지 막아 내기', min: 250, max: 400,
    parts: [
      { key: 'claim', label: '주장', ph: '나는 ~라고 생각한다.', help: '' },
      { key: 'reason', label: '이유', ph: '왜냐하면 ~', help: '' },
      { key: 'example', label: '예시', ph: '예를 들어 ~', help: '' },
      { key: 'counter', label: '반론 막기', ph: '물론 ~라는 의견도 있지만, ~', help: '반대쪽 생각을 인정하고 다시 내 주장으로' },
      { key: 'wrap', label: '마무리', ph: '그러므로 ~', help: '' }] },
  { lv: 6, icon: '🏆', name: '홈런', desc: '서론·본론·결론 3문단', min: 400, max: 600,
    parts: [
      { key: 'intro', label: '서론', ph: '문제를 소개하고 내 주장 밝히기', help: '', big: true },
      { key: 'body', label: '본론', ph: '이유와 예시, 반론 막기', help: '', big: true },
      { key: 'conclusion', label: '결론', ph: '정리하고 한 번 더 강조', help: '', big: true }] },
];

const CATEGORIES = {
  baseball: { emoji: '⚾', name: '야구' }, movie: { emoji: '🎬', name: '영화' }, food: { emoji: '🍜', name: '맛있는 음식' },
  badminton: { emoji: '🏸', name: '배드민턴' }, soccer: { emoji: '⚽', name: '축구' }, jumprope: { emoji: '🪢', name: '줄넘기' },
  song: { emoji: '🎤', name: '노래' }, swimming: { emoji: '🏊', name: '수영' }, icecream: { emoji: '🍦', name: '아이스크림' },
  chocolate: { emoji: '🍫', name: '초콜릿' }, school: { emoji: '🏫', name: '학교생활' }, society: { emoji: '🌏', name: '세상' },
};


/** 뱃지 사다리 (PRD 3-2). couponSlot = 그 아이 쿠폰 몇 번째 칸 */
const BADGES = [
  { id: 'firstPen', tier: '입문', emoji: '✏️', name: '첫 펜', cond: '첫 글 완료', points: 10, metric: 'count', need: 1 },
  { id: 'firstFix', tier: '입문', emoji: '🔁', name: '첫 고쳐쓰기', cond: '힌트 받고 처음 고쳐 씀', points: 10, metric: 'revised', need: 1 },
  { id: 'three', tier: '입문', emoji: '🌱', name: '3편 완주', cond: '누적 3편', points: 20, metric: 'count', need: 3, couponSlot: 1 },
  { id: 'bronze', tier: '브론즈', emoji: '🥉', name: '꾸준 브론즈', cond: '주간 목표 1주 달성', points: 30, metric: 'weeks', need: 1, couponSlot: 2 },
  { id: 'bone', tier: '브론즈', emoji: '🦴', name: '뼈대 브론즈', cond: '체크를 모두 통과한 글 5편', points: 30, metric: 'skeleton', need: 5 },
  { id: 'silver', tier: '실버', emoji: '🥈', name: '꾸준 실버', cond: '주간 목표 4주 달성', points: 80, metric: 'weeks', need: 4, couponSlot: 3 },
  { id: 'fixer', tier: '실버', emoji: '🔧', name: '고쳐쓰기 장인', cond: '고쳐서 체크가 늘어난 글 15편', points: 50, metric: 'improved', need: 15 },
  { id: 'words', tier: '실버', emoji: '📖', name: '어휘 수집가', cond: '연결어 8종류 사용', points: 50, metric: 'connectors', need: 8 },
  { id: 'gold', tier: '골드', emoji: '🥇', name: '꾸준 골드', cond: '주간 목표 8주 + 한 단계 승급', points: 150, metric: 'weeks', need: 8, needLevelUp: 1, couponSlot: 4 },
  { id: 'dia', tier: '다이아', emoji: '💎', name: '꾸준 다이아', cond: '주간 목표 16주 + 두 단계 승급', points: 300, metric: 'weeks', need: 16, needLevelUp: 2, couponSlot: 5 },
  { id: 'secret', tier: '숨은', emoji: '🎁', name: '깜짝 뱃지', cond: '비밀! (힌트: 아빠 질문에 답해 보기)', points: 20, metric: 'replies', need: 3, hidden: true },
];

/** 연결어: 성장 그래프 "어휘 수집가"용 */
const CONNECTORS = ['왜냐하면', '그래서', '하지만', '그런데', '예를 들어', '그러므로', '따라서', '게다가', '또한', '물론', '반면에', '결국', '만약'];

