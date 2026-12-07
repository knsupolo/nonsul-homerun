/**
 * 논술홈런 — 가짜(샘플) 데이터 (dummy.js)
 * - 체험판(CONFIG.GAS_URL이 비어 있을 때)에서만 쓰인다. 실제 아이 이름·학교 정보 없음
 */

/** 가족 프로필 (실제로는 챙김이 Profiles 시트와 공용) */
const DUMMY_PROFILES = [
  { id: 'p1', role: 'child', nickname: '첫째', emoji: '🦁', grade: '초6', color: '#2348c9',
    writingLevel: 3, goal: 4, status: 'active', pin: '1234', points: 1240,
    interests: ['baseball', 'movie', 'food', 'badminton'], wide: ['school', 'society'],
    rewards: { snack: '🍪 간식 1,000원', game: '🎮 게임 30분', chicken: '🍗 치킨 데이', big: '🎮 게임 1시간', final: ['⚾ 야구 배팅장'], upgrade: ['🏟️ 야구 경기 직관'] }, restWeeks: [] },
  { id: 'p2', role: 'child', nickname: '둘째', emoji: '⚽', grade: '초4', color: '#e07b00',
    writingLevel: 2, goal: 3, status: 'paused', pin: '1234', points: 0,
    interests: ['soccer', 'jumprope', 'food', 'song'], wide: ['school'],
    rewards: { snack: '🍪 간식 1,000원', game: '🎮 게임 30분', chicken: '🍗 치킨 데이', big: '🎮 게임 1시간', final: ['⚾ 야구 배팅장'], upgrade: ['🏟️ 야구 경기 직관'] }, restWeeks: [] },
  { id: 'p3', role: 'child', nickname: '셋째', emoji: '🐰', grade: '초1', color: '#d63384',
    writingLevel: 1, goal: 2, status: 'paused', pin: '1234', points: 0,
    interests: ['swimming', 'badminton', 'song', 'icecream', 'chocolate'], wide: [],
    rewards: { snack: '🍪 간식 1,000원', game: '', chicken: '🍗 치킨 데이', big: '🍦 간식 2,000원',
      final: ['🐱 고양이 카페', '🐶 강아지 카페', '🦜 다른 동물 카페'], upgrade: ['🐱 고양이 카페 + 🍦 아이스크림', '🐶 강아지 카페 + 🍦 아이스크림', '🦜 다른 동물 카페 + 🍦 아이스크림'] }, restWeeks: [] },
];

/** 주제 은행: minLv~maxLv 범위의 아이에게만 나옴 */
const DUMMY_TOPICS = [
  { id: 't1', cat: 'baseball', q: '야구에서 번트는 비겁한 작전일까?', minLv: 2, maxLv: 6 },
  { id: 't2', cat: 'baseball', q: '프로야구 경기에 로봇 심판이 필요할까?', minLv: 3, maxLv: 6 },
  { id: 't3', cat: 'baseball', q: '응원하는 팀이 지고 있을 때 끝까지 봐야 할까?', minLv: 2, maxLv: 6 },
  { id: 't4', cat: 'movie', q: '재미있는 영화는 속편을 꼭 만들어야 할까?', minLv: 2, maxLv: 6 },
  { id: 't5', cat: 'movie', q: '영화는 극장에서 봐야 더 재미있을까, 집에서가 좋을까?', minLv: 2, maxLv: 6 },
  { id: 't6', cat: 'food', q: '학교 급식에 매주 한 번 "아이들이 고른 메뉴"가 있어야 할까?', minLv: 2, maxLv: 6 },
  { id: 't7', cat: 'food', q: '라면은 끓여 먹는 게 맛있을까, 컵라면이 맛있을까?', minLv: 2, maxLv: 4 },
  { id: 't8', cat: 'badminton', q: '배드민턴은 혼자 연습해도 실력이 늘까?', minLv: 1, maxLv: 6 },
  { id: 't9', cat: 'school', q: '초등학생에게 숙제는 꼭 필요할까?', minLv: 2, maxLv: 6 },
  { id: 't10', cat: 'society', q: '초등학생도 스마트폰을 자유롭게 써도 될까?', minLv: 3, maxLv: 6 },
  { id: 't11', cat: 'society', q: '동물원은 계속 있어야 할까?', minLv: 3, maxLv: 6 },
  { id: 't12', cat: 'soccer', q: '축구에서 가장 중요한 선수는 골키퍼일까?', minLv: 1, maxLv: 5 },
  { id: 't13', cat: 'jumprope', q: '줄넘기 대회는 개인전이 좋을까, 단체전이 좋을까?', minLv: 2, maxLv: 5 },
  { id: 't14', cat: 'song', q: '노래는 혼자 부를 때가 좋을까, 같이 부를 때가 좋을까?', minLv: 1, maxLv: 5 },
  { id: 't15', cat: 'swimming', q: '수영장에서 가장 좋은 건 뭘까?', minLv: 1, maxLv: 2 },
  { id: 't16', cat: 'icecream', q: '아이스크림은 겨울에 먹어도 맛있을까?', minLv: 1, maxLv: 3 },
  { id: 't17', cat: 'chocolate', q: '초콜릿은 하루에 하나만 먹어야 할까?', minLv: 1, maxLv: 3 },
  { id: 't18', cat: 'school', q: '쉬는 시간이 10분보다 길어야 할까?', minLv: 1, maxLv: 6 },
  { id: 't19', cat: 'food', q: '간식은 저녁 먹기 전에 먹어도 될까?', minLv: 1, maxLv: 4 },
];

/** 샘플 글 문장 (과거 기록 만들 때 돌려 씀) */
const SAMPLE_TEXTS = {
  1: [{ feel: '나는 배드민턴이 좋다. 셔틀콕이 날아가는 게 재밌다.' }],
  2: [{ claim: '나는 골키퍼가 제일 중요하다고 생각한다.', because: '왜냐하면 골을 막아야 지지 않기 때문이다.' }],
  3: [
    { claim: '나는 번트도 좋은 작전이라고 생각한다.', reason: '왜냐하면 팀이 점수를 내려면 주자를 한 베이스 보내는 것도 중요하기 때문이다.', example: '예를 들어 지난 경기에서 번트로 2루에 간 주자가 안타 때 홈으로 들어왔다.' },
    { claim: '나는 영화 속편이 꼭 필요하지는 않다고 생각한다.', reason: '왜냐하면 1편보다 재미없는 속편이 많기 때문이다.', example: '그래서 나는 1편만 여러 번 봤다.' },
    { claim: '급식에 우리가 고른 메뉴가 있으면 좋겠다.', reason: '왜냐하면 먹고 싶은 걸 먹으면 남기지 않기 때문이다.', example: '예를 들어 떡볶이가 나온 날은 다 먹었다.' },
  ],
};
