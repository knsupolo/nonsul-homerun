# 별정원 동계 올림픽

컬링·스키점프·스피드스케이팅 500m·봅슬레이·아이스하키(에어하키 방식)를 혼자 연습, 컴퓨터 친구(5단계), 둘이 하기, 대회(2~4명, 메달·시상식)로 하는 가족 게임이에요. 폰·아이패드 가로 화면용.

- 주소: https://knsupolo.github.io/nonsul-homerun/winter-olympics/
- 아이 아이디(이름·캐릭터)는 보드게임방·하계 올림픽과 하나로 써요 (`boardGames_v1`).
- 동계 기록·메달·별·순위판은 이 앱 안에서 따로 저장돼요 (`winterOlympics_v1`, 기기 저장, 서버 안 씀).
- 디자인: 시안 B '나무 놀이판'.

## 파일
- `events.js` 규칙·점수·컴퓨터 친구 실력 (화면 없이 계산만)
- `play.js` 경기 화면 (캔버스)
- `index.html` 첫 화면·대회·순위판·시상식·저장
- `sw.js` 인터넷 없이 열리게. 파일을 고치면 VERSION을 올려요.

## 시험
- `node tests/ai_levels_test.js` : 한 단계 위 컴퓨터가 아래를 30판 중 24판 이상 이기는지
- `node tests/flow_test_jsdom.js` (jsdom 필요) : 자동 손으로 5종목과 대회를 끝까지
