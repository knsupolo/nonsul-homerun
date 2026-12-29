/* =====================================================================
 * 아이 캐릭터 10종 (avatars.js) v1.0 — 별정원 보드게임방
 * ---------------------------------------------------------------------
 * '새 친구' 화면(스티커판, 운용샘 선택 시안 D)에서 고르는 캐릭터 그림.
 *  - 직접 그린 SVG라서 기기마다 이모지 모양이 달라지지 않아요.
 *  - 컴퓨터 친구(거북·다람쥐·여우·부엉이·용)와 겹치지 않게 골랐어요.
 *  - 예전에 이모지로 고른 아이는 가장 가까운 캐릭터로 보여 줘요(fromEmoji). 기록은 그대로.
 * ===================================================================== */
(function () {
  'use strict';
  const INK = '#3B2A1A', HONEY = '#E9A23B';
  const LIST = [['rabbit', '토끼'], ['bear', '곰'], ['cat', '고양이'], ['dog', '강아지'], ['panda', '판다'], ['penguin', '펭귄'], ['chick', '병아리'], ['frog', '개구리'], ['tiger', '호랑이'], ['sheep', '양']];
  const NAME = Object.fromEntries(LIST);
  const COL = { rabbit: ['#F6EFE6', '#F3B6B6'], bear: ['#C9935E', '#E9C79E'], cat: ['#F2C38B', '#F6DDB8'], dog: ['#EBD5B5', '#9B6B43'], panda: ['#FBFAF6', '#3B3B3B'], penguin: ['#45505F', '#FBFAF6'], chick: ['#F7D46B', '#F0A23A'], frog: ['#A9CF8E', '#7FB069'], tiger: ['#EFA54A', '#FBEEDC'], sheep: ['#FBF6EC', '#7A6450'] };
  // 예전 이모지 → 가까운 캐릭터
  const EMO = { '🐰': 'rabbit', '🦁': 'tiger', '🐻': 'bear', '🐼': 'panda', '🐯': 'tiger', '🐶': 'dog', '🐱': 'cat', '🐥': 'chick', '🦄': 'sheep', '🐸': 'frog' };

  function svg(a, size, opt) {
    opt = opt || {};
    if (!COL[a]) a = 'rabbit';
    const [f, g] = COL[a], ol = ' stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"';
    let s = '';
    if (opt.sticker !== false) s += '<circle cx="50" cy="56" r="46" fill="#fff" stroke="#E6D3B3" stroke-width="2"/>';
    if (a === 'rabbit') s += '<ellipse cx="38" cy="22" rx="8" ry="20" fill="' + f + '"' + ol + '/><ellipse cx="62" cy="22" rx="8" ry="20" fill="' + f + '"' + ol + '/><ellipse cx="38" cy="24" rx="3.5" ry="13" fill="' + g + '"/><ellipse cx="62" cy="24" rx="3.5" ry="13" fill="' + g + '"/>';
    if (a === 'bear' || a === 'panda') { const ec = a === 'panda' ? g : f; s += '<circle cx="28" cy="34" r="11" fill="' + ec + '"' + ol + '/><circle cx="72" cy="34" r="11" fill="' + ec + '"' + ol + '/>' + (a === 'bear' ? '<circle cx="28" cy="34" r="5" fill="' + g + '"/><circle cx="72" cy="34" r="5" fill="' + g + '"/>' : ''); }
    if (a === 'cat' || a === 'tiger') s += '<path d="M24 46L28 20L46 34z" fill="' + f + '"' + ol + '/><path d="M76 46L72 20L54 34z" fill="' + f + '"' + ol + '/>';
    if (a === 'frog') s += '<circle cx="34" cy="34" r="12" fill="' + f + '"' + ol + '/><circle cx="66" cy="34" r="12" fill="' + f + '"' + ol + '/>';
    if (a === 'sheep') for (let t = 0; t < 8; t++) s += '<circle cx="' + (50 + 30 * Math.cos(t * Math.PI / 4)).toFixed(1) + '" cy="' + (56 + 28 * Math.sin(t * Math.PI / 4)).toFixed(1) + '" r="12" fill="' + f + '"' + ol + '/>';
    if (a === 'chick') s += '<path d="M46 20q4-10 8 0" fill="none" stroke="' + INK + '" stroke-width="2.5" stroke-linecap="round"/>';
    s += '<circle cx="50" cy="58" r="' + (a === 'sheep' ? 24 : 30) + '" fill="' + (a === 'sheep' ? '#F3DDC0' : f) + '"' + ol + '/>';
    if (a === 'penguin') s += '<path d="M50 40c-14 0-22 10-22 20 0 12 10 18 22 18s22-6 22-18c0-10-8-20-22-20z" fill="' + g + '"/>';
    if (a === 'tiger') s += '<path d="M50 30v8M42 31l2 7M58 31l-2 7" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/><path d="M22 56h7M22 63h6M78 56h-7M78 63h-6" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/><ellipse cx="50" cy="68" rx="13" ry="9" fill="' + g + '"/>';
    if (a === 'cat') s += '<path d="M24 60h9M25 66h8M76 60h-9M75 66h-8" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>';
    if (a === 'dog') s += '<path d="M24 42c-8 6-8 24 0 28 6-2 8-18 4-28z" fill="' + g + '"' + ol + '/><path d="M76 42c8 6 8 24 0 28-6-2-8-18-4-28z" fill="' + g + '"' + ol + '/><ellipse cx="60" cy="52" rx="7" ry="6" fill="' + g + '" opacity=".5"/>';
    if (a === 'bear') s += '<ellipse cx="50" cy="68" rx="12" ry="9" fill="' + g + '"/>';
    if (a === 'panda') s += '<ellipse cx="38" cy="56" rx="8" ry="10" fill="' + g + '" transform="rotate(-20 38 56)"/><ellipse cx="62" cy="56" rx="8" ry="10" fill="' + g + '" transform="rotate(20 62 56)"/>';
    if (a === 'frog') s += '<circle cx="34" cy="34" r="5.5" fill="#fff"/><circle cx="66" cy="34" r="5.5" fill="#fff"/><circle cx="34" cy="35" r="3" fill="' + INK + '"/><circle cx="66" cy="35" r="3" fill="' + INK + '"/>';
    else if (a === 'panda') s += '<circle cx="39" cy="56" r="3.4" fill="#fff"/><circle cx="61" cy="56" r="3.4" fill="#fff"/><circle cx="39.5" cy="56.5" r="2.2" fill="' + INK + '"/><circle cx="61.5" cy="56.5" r="2.2" fill="' + INK + '"/>';
    else s += '<circle cx="39" cy="56" r="3.4" fill="' + (a === 'penguin' ? INK : INK) + '"/><circle cx="61" cy="56" r="3.4" fill="' + INK + '"/>';
    s += '<circle cx="31" cy="66" r="4.5" fill="#FF8FA3" fill-opacity=".5"/><circle cx="69" cy="66" r="4.5" fill="#FF8FA3" fill-opacity=".5"/>';
    if (a === 'chick' || a === 'penguin') s += '<path d="M44 64l6 6 6-6z" fill="' + (a === 'penguin' ? HONEY : g) + '" stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round"/>';
    else if (a === 'frog') s += '<path d="M38 66q12 10 24 0" fill="none" stroke="' + INK + '" stroke-width="2.5" stroke-linecap="round"/>';
    else s += '<ellipse cx="50" cy="64" rx="3.6" ry="2.6" fill="' + INK + '"/><path d="M45 69q5 4 10 0" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>';
    const sz = size ? ' width="' + size + '" height="' + size + '"' : '';
    return '<svg class="av-svg"' + sz + ' viewBox="0 0 100 100" role="img" aria-label="' + NAME[a] + '">' + s + '</svg>';
  }
  // 아이 한 명의 캐릭터 (예전 이모지 아이도 가까운 캐릭터로)
  function ofKid(k) { return k && (k.avatar || EMO[k.emo]) || 'rabbit'; }
  window.Avatars = { LIST, NAME, svg, ofKid, fromEmoji: e => EMO[e] || 'rabbit' };
})();
