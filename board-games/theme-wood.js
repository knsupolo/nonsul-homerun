/* =====================================================================
 * 나무 놀이판 테마 그림 바꾸기 (theme-wood.js) v1.1 — 별정원 보드게임방
 * ---------------------------------------------------------------------
 * 화면 코드는 그대로 두고, 그려진 화면에서 몇 가지 그림만 바꿔 끼워요.
 *  - 컴퓨터 친구 5명(🐢🐿️🦊🦉🐉) → 테두리 있는 도장 얼굴 그림
 *  - 판 아래 버튼(무르기·힌트·소리·나가기 등)과 뒤로 버튼 → 선 그림 아이콘
 *  - 섬 지도의 네 섬 → 오목·체스·장기·바둑 그림
 *  - 별 칩의 ⭐ → 꿀색 별
 * 화면이 새로 그려질 때마다 자동으로 바꿔요(MutationObserver). 판(바둑판·장기판) 안은 건드리지 않아요.
 * 이 파일을 빼면 예전 이모지 그림으로 돌아가요.
 * ===================================================================== */
(function () {
  'use strict';
  const INK = '#3B2A1A', HONEY = '#E9A23B', GREEN = '#2F7D5B';
  const CC = ['#B9D7A8', '#F2C38B', '#E9A27E', '#C9B6E4', '#A9CBE0'];
  const NAMES = ['아기 거북 느릿', '다람쥐 토리', '여우 꾀돌이', '부엉이 박사', '용 마루'];

  /* 컴퓨터 친구 얼굴 (0 거북 · 1 다람쥐 · 2 여우 · 3 부엉이 · 4 용) */
  function face(i, cls) {
    const c = CC[i];
    const ears = ['',
      '<circle cx="16" cy="14" r="7" fill="' + c + '" stroke="' + INK + '" stroke-width="2.5"/><circle cx="42" cy="14" r="7" fill="' + c + '" stroke="' + INK + '" stroke-width="2.5"/>',
      '<path d="M12 22L15 5L26 14z" fill="' + c + '" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/><path d="M46 22L43 5L32 14z" fill="' + c + '" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>',
      '<path d="M14 18l2-12 8 9z" fill="' + c + '" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/><path d="M44 18l-2-12-8 9z" fill="' + c + '" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>',
      '<path d="M18 14l-4-10 9 6z" fill="' + HONEY + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M40 14l4-10-9 6z" fill="' + HONEY + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>'][i];
    const extra = i === 0 ? '<path d="M22 20q7-6 14 0" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linecap="round" opacity=".5"/>'   // 거북 등 무늬
      : i === 3 ? '<circle cx="22" cy="31" r="6" fill="#FFF8EC" stroke="' + INK + '" stroke-width="1.5"/><circle cx="36" cy="31" r="6" fill="#FFF8EC" stroke="' + INK + '" stroke-width="1.5"/>'   // 부엉이 큰 눈
        : '';
    return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 58 58" role="img" aria-label="' + NAMES[i] + '">' + ears +
      '<circle cx="29" cy="32" r="19" fill="' + c + '" stroke="' + INK + '" stroke-width="2.5"/>' + extra +
      '<circle cx="22" cy="31" r="2.6" fill="' + INK + '"/><circle cx="36" cy="31" r="2.6" fill="' + INK + '"/>' +
      '<circle cx="17" cy="38" r="3" fill="#ff8fa3" fill-opacity=".55"/><circle cx="41" cy="38" r="3" fill="#ff8fa3" fill-opacity=".55"/>' +
      '<path d="M25 38q4 4 8 0" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/></svg>';
  }
  const FACE = { '🐢': 0, '🐿': 1, '🦊': 2, '🦉': 3, '🐉': 4 };
  const FACE_RE = /(🐢|🐿\uFE0F?|🦊|🦉|🐉)/;

  /* 선 그림 아이콘 (글자색을 따라감) */
  const P = {
    undo: '<path d="M9 7H4V2"/><path d="M4 7a8 8 0 1 1-1 6"/>',
    hint: '<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
    sound: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 8a5 5 0 0 1 0 8"/>',
    mute: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
    exit: '<path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h10"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    retry: '<path d="M20 11a8 8 0 0 0-14-5L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14 5l2-2"/><path d="M20 21v-5h-5"/>',
    pass: '<rect x="7" y="5" width="3.5" height="14" rx="1.5"/><rect x="13.5" y="5" width="3.5" height="14" rx="1.5"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>'
  };
  const line = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[k] + '</svg>';
  const BAR = { '↩': 'undo', '💡': 'hint', '🔊': 'sound', '🔇': 'mute', '🚪': 'exit', '🔄': 'retry', '✋': 'pass' };
  const STAR = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill="' + HONEY + '" stroke="#B87818" stroke-width="1.5" stroke-linejoin="round"/></svg>';

  /* 네 섬 그림 */
  function game(kind) {
    const v = 'viewBox="0 0 56 56" aria-hidden="true"';
    if (kind === 'omok') return '<svg ' + v + '><rect x="4" y="4" width="48" height="48" rx="10" fill="#E8BE84"/><path d="M12 16H44M12 28H44M12 40H44M16 12V44M28 12V44M40 12V44" stroke="#6E4A24" stroke-opacity=".55" stroke-width="1.6"/><circle cx="21" cy="22" r="9" fill="' + INK + '"/><circle cx="35" cy="34" r="9" fill="#fff" stroke="' + INK + '" stroke-width="2.5"/></svg>';
    if (kind === 'chess') return '<svg ' + v + '><path d="M18 46h22l-2-6H20z" fill="' + INK + '"/><path d="M21 40c0-8 2-12 6-15l-7-3c0-7 6-12 13-11 6 1 9 7 8 14-1 6-3 10-3 15z" fill="' + GREEN + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><circle cx="30" cy="17" r="2" fill="#FFF8EC"/></svg>';
    if (kind === 'janggi') {
      let pts = ''; for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; pts += (28 + 20 * Math.cos(a)).toFixed(1) + ',' + (28 + 20 * Math.sin(a)).toFixed(1) + ' '; }
      return '<svg ' + v + '><polygon points="' + pts + '" fill="#FFF4DF" stroke="#C23B2E" stroke-width="3"/><text x="28" y="36" text-anchor="middle" font-size="22" font-weight="800" fill="#C23B2E" style="font-family:\'Apple SD Gothic Neo\',\'Noto Serif KR\',serif">車</text></svg>';
    }
    let g = ''; for (let i = 0; i < 5; i++) g += '<path d="M12 ' + (12 + i * 8) + 'H44M' + (12 + i * 8) + ' 12V44" stroke="#6E4A24" stroke-opacity=".55" stroke-width="1.5"/>';
    return '<svg ' + v + '><rect x="6" y="6" width="44" height="44" rx="8" fill="#E8BE84"/>' + g + '<circle cx="20" cy="28" r="6" fill="' + INK + '"/><circle cx="36" cy="20" r="6" fill="#fff" stroke="' + INK + '" stroke-width="2"/></svg>';
  }
  const ISLAND = { omok: 'omok', chessGo: 'chess', janggiGo: 'janggi', badukGo: 'baduk', baduk: 'baduk' };

  const norm = t => (t || '').replace(/\uFE0F/g, '').trim();
  function skin(root) {
    if (!root || !root.querySelectorAll) return;
    // 얼굴 하나만 들어 있는 자리
    root.querySelectorAll('.ch .face, .who .av, .ov .big').forEach(el => { if (el.firstElementChild) return; const k = norm(el.textContent); if (k in FACE) el.innerHTML = face(FACE[k]); });
    // 판 아래 버튼·뒤로 버튼·상점 버튼 아이콘
    root.querySelectorAll('.bar .icon, .top .icon, .confirm .icon').forEach(el => { if (el.firstElementChild) return; const k = norm(el.textContent); if (k === '⬅') el.innerHTML = line('back'); else if (BAR[k]) el.innerHTML = line(BAR[k]); });
    root.querySelectorAll('[data-v="shop"] > .icon').forEach(el => { if (!el.firstElementChild && norm(el.textContent) === '🛍') el.innerHTML = line('bag'); });
    // 섬 그림
    root.querySelectorAll('.island').forEach(b => { const em = b.querySelector('.em'); const kind = ISLAND[b.getAttribute('data-v')]; if (em && kind && !em.firstElementChild) em.innerHTML = game(kind); });
    // 별 칩의 별
    root.querySelectorAll('.chip').forEach(ch => replaceText(ch, /(⭐)/, () => STAR));
    // 글 사이에 들어간 친구 얼굴 (예: "다음 친구 🐿️ 가 열렸어!")
    const app = root.id === 'app' || root.classList && root.classList.contains('ov') ? [root] : root.querySelectorAll('#app, .ov');
    (app.forEach ? app : Array.from(app)).forEach(r => replaceText(r, FACE_RE, m => face(FACE[norm(m)], 'fc')));
  }
  // 글자 마디 안의 특정 글자를 그림으로 바꿈 (그림(svg)·입력칸 안은 건드리지 않음)
  function replaceText(root, re, make) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => { const p = n.parentNode; if (!p || p.closest && (p.closest('svg') || p.closest('textarea,input,.boardwrap'))) return NodeFilter.FILTER_REJECT; return re.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP; } });
    const list = []; let n; while ((n = w.nextNode())) list.push(n);
    list.forEach(t => {
      const g = new RegExp(re.source, 'g'), html = t.nodeValue.split(g).map((part, i) => i % 2 ? make(part) : part.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])).join('');
      const span = document.createElement('span'); span.innerHTML = html;
      const frag = document.createDocumentFragment(); while (span.firstChild) frag.appendChild(span.firstChild);
      t.parentNode.replaceChild(frag, t);
    });
  }
  // 화면이 바뀔 때마다 (판 그림만 다시 그린 때는 건너뜀)
  const mo = new MutationObserver(recs => {
    let need = false;
    for (const r of recs) { const t = r.target; if (t.closest && t.closest('.boardwrap')) continue; need = true; break; }
    if (need) try { skin(document.body); } catch (e) { }
  });
  function startObs() { mo.observe(document.body, { childList: true, subtree: true }); skin(document.body); }
  if (document.body) startObs(); else document.addEventListener('DOMContentLoaded', startObs);
  window.WoodTheme = { version: '1.1', skin, face, game };
})();
