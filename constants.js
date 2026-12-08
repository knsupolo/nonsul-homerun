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


/** 뱃지 (v1.2): 7묶음 36개. need = [초1~2, 초3~4, 초5~6·중] 학년별 기준 (프로필 학년으로 고름)
 *  v1.3: 점수는 절반(상점 경제). 서버 Code.gs의 BADGES와 같은 목록 (~/scratch/badges/gen.py로 함께 만듦). 쿠폰은 시즌 사다리(calc.js Season) */
const BADGE_GROUPS = [['시작', '🌱'], ['꾸준함', '📚'], ['연속', '🔥'], ['고쳐쓰기', '🔧'], ['생각 넓히기', '🧠'], ['대화', '🗣️'], ['단계', '🏆'], ['숨은', '🎁']];
const BADGES = [
  {id: "firstPen", group: "시작", emoji: "✏️", name: "첫 펜", cond: "첫 글 인정받기", points: 5, metric: "count", need: [1, 1, 1]},
  {id: "firstFix", group: "시작", emoji: "🔁", name: "첫 고쳐쓰기", cond: "힌트 보고 처음 고쳐 쓰기", points: 5, metric: "revised", need: [1, 1, 1]},
  {id: "three", group: "시작", emoji: "🌱", name: "새싹 작가", cond: "인정받은 글 {n}편", points: 10, metric: "count", need: [3, 3, 3]},
  {id: "firstLike", group: "시작", emoji: "👍", name: "첫 칭찬", cond: "부모님 칭찬 댓글 처음 받기", points: 5, metric: "comments", need: [1, 1, 1]},
  {id: "firstReply", group: "시작", emoji: "💌", name: "첫 답장", cond: "부모님 질문에 처음 답하기", points: 5, metric: "replies", need: [1, 1, 1]},
  {id: "ten", group: "꾸준함", emoji: "📗", name: "열 편 완성", cond: "인정받은 글 {n}편", points: 15, metric: "count", need: [10, 10, 10]},
  {id: "thirty", group: "꾸준함", emoji: "📘", name: "책 한 권", cond: "인정받은 글 {n}편", points: 25, metric: "count", need: [20, 30, 30]},
  {id: "fifty", group: "꾸준함", emoji: "📙", name: "글 부자", cond: "인정받은 글 {n}편", points: 40, metric: "count", need: [40, 50, 60]},
  {id: "hundred", group: "꾸준함", emoji: "📚", name: "백 편 작가", cond: "인정받은 글 {n}편", points: 75, metric: "count", need: [80, 100, 120]},
  {id: "days7", group: "꾸준함", emoji: "📅", name: "출석 도장", cond: "글 쓴 날 {n}일", points: 10, metric: "days", need: [5, 7, 7]},
  {id: "days30", group: "꾸준함", emoji: "🗓️", name: "한 달 출석", cond: "글 쓴 날 {n}일", points: 30, metric: "days", need: [20, 30, 30]},
  {id: "streak3", group: "연속", emoji: "🔥", name: "불꽃 시작", cond: "{n}일 연속 쓰기", points: 10, metric: "dayStreak", need: [2, 3, 3]},
  {id: "streak7", group: "연속", emoji: "🚀", name: "일주일 로켓", cond: "{n}일 연속 쓰기", points: 25, metric: "dayStreak", need: [5, 7, 7]},
  {id: "streak14", group: "연속", emoji: "☄️", name: "혜성 작가", cond: "{n}일 연속 쓰기", points: 50, metric: "dayStreak", need: [10, 14, 14]},
  {id: "bronze", group: "연속", emoji: "🥉", name: "꾸준 브론즈", cond: "주 목표 {n}주 달성", points: 15, metric: "weeks", need: [1, 1, 1]},
  {id: "silver", group: "연속", emoji: "🥈", name: "꾸준 실버", cond: "주 목표 {n}주 달성", points: 40, metric: "weeks", need: [4, 4, 4]},
  {id: "gold", group: "연속", emoji: "🥇", name: "꾸준 골드", cond: "주 목표 {n}주 + 한 단계 승급", points: 75, metric: "weeks", need: [8, 8, 8], needLevelUp: 1},
  {id: "dia", group: "연속", emoji: "💎", name: "꾸준 다이아", cond: "주 목표 {n}주 + 두 단계 승급", points: 150, metric: "weeks", need: [16, 16, 16], needLevelUp: 2},
  {id: "fix5", group: "고쳐쓰기", emoji: "🛠️", name: "고쳐쓰기 연습생", cond: "스스로 고쳐 쓴 글 {n}편", points: 10, metric: "revised", need: [3, 5, 5]},
  {id: "fixer", group: "고쳐쓰기", emoji: "🔧", name: "고쳐쓰기 장인", cond: "고쳐서 체크가 늘어난 글 {n}편", points: 25, metric: "improved", need: [8, 15, 15]},
  {id: "bone", group: "고쳐쓰기", emoji: "🦴", name: "뼈대 완성", cond: "체크를 모두 통과한 글 {n}편", points: 15, metric: "skeleton", need: [3, 5, 5]},
  {id: "bone20", group: "고쳐쓰기", emoji: "🏗️", name: "튼튼한 건축가", cond: "체크를 모두 통과한 글 {n}편", points: 40, metric: "skeleton", need: [10, 20, 20]},
  {id: "words", group: "생각 넓히기", emoji: "📖", name: "어휘 수집가", cond: "연결어 {n}종류 쓰기", points: 15, metric: "connectors", need: [2, 5, 8]},
  {id: "words12", group: "생각 넓히기", emoji: "🎓", name: "연결어 박사", cond: "연결어 {n}종류 쓰기", points: 40, metric: "connectors", need: [5, 10, 13]},
  {id: "explorer", group: "생각 넓히기", emoji: "🧭", name: "주제 탐험가", cond: "서로 다른 주제 {n}가지", points: 10, metric: "cats", need: [3, 4, 5]},
  {id: "rainbow", group: "생각 넓히기", emoji: "🌈", name: "무지개 작가", cond: "서로 다른 주제 {n}가지", points: 30, metric: "cats", need: [5, 7, 9]},
  {id: "long", group: "생각 넓히기", emoji: "📜", name: "긴 글 도전", cond: "한 편에 {n}자 넘게", points: 15, metric: "long", need: [40, 120, 300]},
  {id: "chars1k", group: "생각 넓히기", emoji: "✍️", name: "천 글자", cond: "모두 합쳐 {n}자", points: 15, metric: "chars", need: [300, 1000, 3000]},
  {id: "chars5k", group: "생각 넓히기", emoji: "🖋️", name: "만 글자 작가", cond: "모두 합쳐 {n}자", points: 50, metric: "chars", need: [1500, 5000, 10000]},
  {id: "talk", group: "대화", emoji: "🗣️", name: "이야기꾼", cond: "부모님 질문에 {n}번 답하기", points: 15, metric: "replies", need: [3, 5, 8]},
  {id: "likes", group: "대화", emoji: "💖", name: "칭찬 부자", cond: "칭찬 댓글 {n}개 받기", points: 20, metric: "comments", need: [5, 10, 15]},
  {id: "level1", group: "단계", emoji: "⬆️", name: "첫 승급", cond: "글쓰기 단계 한 번 올라가기", points: 25, metric: "levelUps", need: [1, 1, 1]},
  {id: "level2", group: "단계", emoji: "🏅", name: "두 번 승급", cond: "글쓰기 단계 두 번 올라가기", points: 50, metric: "levelUps", need: [2, 2, 2]},
  {id: "secret", group: "숨은", emoji: "⚾", name: "만루 작가", cond: "비밀! (힌트: 하루를 꽉 채워 써 보기)", points: 15, metric: "full3", need: [1, 1, 1], hidden: true},
  {id: "weekend", group: "숨은", emoji: "🌞", name: "주말 작가", cond: "비밀! (힌트: 쉬는 날에도 한 편)", points: 10, metric: "weekend", need: [2, 3, 4], hidden: true},
  {id: "night", group: "숨은", emoji: "🌟", name: "초과 달성", cond: "비밀! (힌트: 한 주에 목표보다 더 많이)", points: 15, metric: "overWeeks", need: [1, 1, 1], hidden: true},
];

/** v1.3 우리집 상점 종류 (서버 Code.gs SHOP_CATS와 같음) */
const SHOP_CATS = { snack: { emoji: '🍪', name: '간식', note: '주말에 써요' }, game: { emoji: '🎮', name: '게임 시간', note: '주말에 써요 · 묶음일수록 이득' },
  family: { emoji: '🏡', name: '우리집 특권', note: '주말에 써요' }, big: { emoji: '🎡', name: '큰 나들이', note: '주말도 되지만 방학에 쓰면 좋아요' },
  theme: { emoji: '🎨', name: '챙김이 테마', note: '사면 바로 열려요' }, gift: { emoji: '🎁', name: '선물 쿠폰', note: '' } };

/** 연결어: 성장 그래프 "어휘 수집가"용 */
const CONNECTORS = ['왜냐하면', '그래서', '하지만', '그런데', '예를 들어', '그러므로', '따라서', '게다가', '또한', '물론', '반면에', '결국', '만약'];


/** v1.7 이모지 고르기 목록 (부모 모드 아이 설정·부모 계정). [이모지, 이름] */
const ANIMALS = [['🦁', '사자'], ['🐯', '호랑이'], ['🐻', '곰'], ['🐼', '판다'], ['🐨', '코알라'], ['🐰', '토끼'], ['🐶', '강아지'], ['🐱', '고양이'],
  ['🦊', '여우'], ['🐵', '원숭이'], ['🐷', '돼지'], ['🐸', '개구리'], ['🐮', '소'], ['🐴', '말'], ['🦄', '유니콘'], ['🐔', '닭'], ['🐤', '병아리'],
  ['🐧', '펭귄'], ['🦉', '부엉이'], ['🦅', '독수리'], ['🐢', '거북이'], ['🐬', '돌고래'], ['🐳', '고래'], ['🦈', '상어'], ['🐙', '문어'], ['🦀', '게'],
  ['🐝', '꿀벌'], ['🦋', '나비'], ['🐞', '무당벌레'], ['🐘', '코끼리'], ['🦒', '기린'], ['🦓', '얼룩말'], ['🦘', '캥거루'], ['🐹', '햄스터'],
  ['🐿️', '다람쥐'], ['🦔', '고슴도치'], ['🦦', '수달'], ['🦥', '나무늘보'], ['🦭', '물개'], ['🐺', '늑대'], ['🦝', '너구리'], ['🐑', '양'],
  ['🦩', '홍학'], ['🦜', '앵무새'], ['🐊', '악어'], ['🦖', '공룡'], ['🐲', '용']];
const PARENT_FACES = [['👨', '아빠'], ['👩', '엄마'], ['🧔', '수염 아빠'], ['👨‍🦱', '곱슬머리 아빠'], ['👩‍🦰', '긴머리 엄마'], ['👱‍♀️', '금발 엄마'], ['🧑‍🏫', '선생님']];
/** v1.7 화면 테마: 기기마다 저장 (같은 주소의 챙김이·영단어 저금통도 같은 이름으로 읽을 수 있음) */
const THEME_KEY = 'familyTheme';
const THEME_MODES = [['system', '📱 기기 설정 따라', '폰·패드의 다크 모드를 그대로 따라가요'], ['time', '🕖 시간 맞춤', '낮에는 밝게, 밤에는 어둡게 자동으로'],
  ['light', '☀️ 밝은 테마', '항상 하얀 화면'], ['dark', '🌙 어두운 테마', '항상 검은 화면']];
