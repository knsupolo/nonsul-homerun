/* =====================================================================
 * 컴퓨터 친구 5명 그림 (friends.js) v1.0 — 별정원 하계 올림픽
 * 보드게임방의 컴퓨터 친구(거북·다람쥐·여우·부엉이·용)를 직접 그린 그림으로.
 * 아이 캐릭터(avatars.js)와 같은 스티커 모양(지름 100 칸)이에요.
 * ===================================================================== */
(function () {
  'use strict';
  const INK = '#3B2A1A', ol = ' stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"';
  const eyes = (y, g) => '<circle cx="40" cy="' + y + '" r="4" fill="' + INK + '"/><circle cx="60" cy="' + y + '" r="4" fill="' + INK + '"/><circle cx="41.3" cy="' + (y - 1.3) + '" r="1.3" fill="#fff"/><circle cx="61.3" cy="' + (y - 1.3) + '" r="1.3" fill="#fff"/>' + (g ? '' : '<circle cx="31" cy="' + (y + 10) + '" r="4.5" fill="#FF8FA3" fill-opacity=".5"/><circle cx="69" cy="' + (y + 10) + '" r="4.5" fill="#FF8FA3" fill-opacity=".5"/>');
  const DRAW = {
    turtle: () => '<ellipse cx="50" cy="70" rx="34" ry="20" fill="#7FB069"' + ol + '/><path d="M30 64l10-8 10 8 10-8 10 8" fill="none" stroke="#4E7A3A" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="44" r="22" fill="#B9DE8F"' + ol + '/>' + eyes(42) + '<path d="M44 52q6 4 12 0" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
    squirrel: () => '<path d="M74 84c18-6 18-34 4-42-8-4-14 4-10 12 4 8-2 18-8 22z" fill="#C98A4B"' + ol + '/><path d="M30 30l6-16 10 14z M70 30l-6-16-10 14z" fill="#B97A3E"' + ol + '/><circle cx="50" cy="52" r="26" fill="#D9A066"' + ol + '/><ellipse cx="50" cy="62" rx="12" ry="9" fill="#F3DDBD"/>' + eyes(48) + '<ellipse cx="50" cy="58" rx="3.6" ry="2.6" fill="' + INK + '"/>',
    fox: () => '<path d="M24 36L30 10l18 18z M76 36L70 10 52 28z" fill="#EF8A3C"' + ol + '/><path d="M22 40q28-18 56 0l-6 26q-22 18-44 0z" fill="#EF8A3C"' + ol + '/><path d="M32 58q18 22 36 0q-18 10-36 0z" fill="#FFF4E6"/>' + eyes(48, true) + '<ellipse cx="50" cy="62" rx="3.6" ry="2.6" fill="' + INK + '"/>',
    owl: () => '<path d="M26 26l10 10M74 26l-10 10" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/><ellipse cx="50" cy="56" rx="30" ry="32" fill="#9C7A55"' + ol + '/><ellipse cx="50" cy="66" rx="18" ry="18" fill="#E9D5B5"/><circle cx="39" cy="46" r="11" fill="#FFF8EC"' + ol + '/><circle cx="61" cy="46" r="11" fill="#FFF8EC"' + ol + '/><circle cx="39" cy="46" r="4.5" fill="' + INK + '"/><circle cx="61" cy="46" r="4.5" fill="' + INK + '"/><path d="M46 56l4 6 4-6z" fill="#E9A23B"' + ol + '/><rect x="29" y="35" width="42" height="5" rx="2" fill="none" stroke="' + INK + '" stroke-width="1.5"/>',
    dragon: () => '<path d="M34 24l-4-14 12 10z M66 24l4-14-12 10z" fill="#F2C94C"' + ol + '/><path d="M20 70q-6-20 10-30" fill="none" stroke="#3E8E6A" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="52" r="27" fill="#5FB58A"' + ol + '/><ellipse cx="50" cy="64" rx="15" ry="10" fill="#BFE6CE"/><circle cx="45" cy="64" r="1.8" fill="' + INK + '"/><circle cx="55" cy="64" r="1.8" fill="' + INK + '"/>' + eyes(46, true)
  };
  function svg(id, size) {
    const s = '<circle cx="50" cy="56" r="46" fill="#fff" stroke="#E6D3B3" stroke-width="2"/>' + (DRAW[id] || DRAW.turtle)();
    const sz = size ? ' width="' + size + '" height="' + size + '"' : '';
    return '<svg class="av-svg"' + sz + ' viewBox="0 0 100 100" role="img" aria-label="컴퓨터 친구">' + s + '</svg>';
  }
  window.Friends = { svg };
})();
