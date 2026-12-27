/**
 * profile-kit.js — 👤 우리 아이 공용 프로필 (챙김이·논술홈런·영단어 저금통이 같이 씀) v1.0
 *
 * 한 곳에서 바꾸면 세 앱 모두 바뀌어요. (서버 Family.gs → 같은 Profiles 시트 한 줄)
 *
 * 쓰는 법 (각 앱에서)
 *   ProfileKit.init({ api: (action, payload) => Promise })   // 앱의 api 함수를 넘김 (입장권은 앱이 붙임)
 *   ProfileKit.load()                       // 사진·이름 받아 오기 (기기에 기억 → 다음엔 바로 보임)
 *   ProfileKit.avatar(p, 40)                // 사진이 있으면 동그란 사진, 없으면 이모지 (HTML 글자)
 *   ProfileKit.open({ pid, onSaved })       // 부모: 프로필 편집 창
 *   ProfileKit.openEmoji({ pid, onSaved })  // 아이: 내 이모지만 바꾸기
 *   document에 'familyprofile:changed' 이벤트 (detail = 바뀐 프로필)
 */
(function () {
  if (window.ProfileKit) return;
  const KEY = 'familyProfiles_v1';
  const ANIMALS = ['🦁', '🐯', '🐻', '🐼', '🐨', '🐰', '🐶', '🐱', '🦊', '🐵', '🐷', '🐸', '🐮', '🐴', '🦄', '🐔', '🐤', '🐧', '🦉', '🦅', '🐢', '🐬', '🐳', '🦈',
    '🐙', '🦀', '🐝', '🦋', '🐞', '🐘', '🦒', '🦓', '🦘', '🐹', '🐿️', '🦔', '🦦', '🦥', '🦭', '🐺', '🦝', '🐑', '🦩', '🦜', '🐊', '🦖', '🐲'];
  const COLORS = ['#2348c9', '#2e7d5b', '#e0662f', '#c23b6e', '#7a4fd0', '#0f8fa6', '#b88a00', '#4b5563'];
  const GRADES = ['초1', '초2', '초3', '초4', '초5', '초6', '중1', '중2', '중3', '고1', '고2', '고3'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = h => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };
  let api = null, list = [], photoMax = 45000, root = null;
  try { list = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { list = []; }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* 저장 공간이 꽉 차도 계속 */ } };

  /** ===== 모양 ===== */
  const css = `
  .pk-bg{position:fixed;inset:0;z-index:95;background:rgba(10,18,30,.55);display:flex;align-items:flex-end;justify-content:center;font-family:'Pretendard',system-ui,sans-serif}
  @media (min-width:640px){.pk-bg{align-items:center}}
  .pk-box{background:#fff;color:#1d2a24;width:100%;max-width:560px;max-height:92vh;overflow:auto;border-radius:22px 22px 0 0;padding:18px 18px calc(env(safe-area-inset-bottom) + 18px)}
  @media (min-width:640px){.pk-box{border-radius:22px}}
  .pk-h{font-family:'Jua','Pretendard',sans-serif;font-size:24px;margin:0 0 4px}
  .pk-sub{font-size:13px;color:#6b7a73}
  .pk-kids{display:flex;gap:8px;margin:12px 0;overflow-x:auto}
  .pk-kid{border:2px solid #e3e8e5;background:#fff;border-radius:16px;padding:8px 12px;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:78px;cursor:pointer;font:inherit;font-size:14px}
  .pk-kid[aria-pressed=true]{border-color:#2e7d5b;background:#eef8f2;font-weight:700}
  .pk-row{margin-top:14px}.pk-row>label,.pk-lab{display:block;font-size:13px;font-weight:700;color:#4b5a53;margin-bottom:6px}
  .pk-in{width:100%;min-height:46px;border:1.5px solid #dfe5e2;border-radius:12px;padding:0 12px;font:inherit;font-size:16px;background:#fff;color:inherit}
  .pk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:6px;max-height:150px;overflow:auto;padding:2px}
  .pk-em{font-size:26px;height:44px;border-radius:12px;border:1.5px solid transparent;background:#f4f6f5;cursor:pointer}
  .pk-em[aria-pressed=true]{border-color:#2e7d5b;background:#e3f4ea}
  .pk-sw{width:36px;height:36px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1.5px #dfe5e2;cursor:pointer}
  .pk-sw[aria-pressed=true]{box-shadow:0 0 0 3px #1d2a24}
  .pk-btn{min-height:48px;border-radius:14px;border:0;font:inherit;font-size:16px;font-weight:700;cursor:pointer;padding:0 16px;background:#eef2f0;color:#1d2a24}
  .pk-btn.main{background:#2e7d5b;color:#fff}.pk-btn.warn{background:#fdecec;color:#b42318}.pk-btn:disabled{opacity:.5}
  .pk-photo{display:flex;align-items:center;gap:14px}
  .pk-crop{position:relative;width:220px;height:220px;border-radius:50%;overflow:hidden;margin:10px auto;background:#eee;touch-action:none;cursor:grab}
  .pk-crop img{position:absolute;left:0;top:0;transform-origin:0 0;user-select:none;-webkit-user-drag:none;pointer-events:none}
  .pk-err{color:#b42318;font-size:14px;min-height:20px;margin-top:8px}
  .pk-av{display:inline-flex;align-items:center;justify-content:center;border-radius:50%;object-fit:cover;flex:none;vertical-align:middle}`;
  function ensureCss() { if (document.getElementById('pk-css')) return; const s = document.createElement('style'); s.id = 'pk-css'; s.textContent = css; document.head.appendChild(s); }

  /** ===== 데이터 ===== */
  function init(opt) { api = opt && opt.api; ensureCss(); }
  async function load() {
    if (!api) return list;
    try { const r = await api('fProfiles', {}); list = r.profiles || []; photoMax = r.photoMax || photoMax; keep(); }
    catch (e) { /* 서버에 Family.gs가 아직 없으면 조용히 이모지로 */ }
    return list;
  }
  const get = pid => list.find(x => x.id === pid) || null;
  const photo = pid => (get(pid) || {}).photo || '';
  /** 동그란 사진 또는 이모지 (p = {id, emoji} 아무 앱의 프로필) */
  function avatar(p, size, extra) {
    size = size || 40; p = p || {};
    const ph = photo(p.id), st = `width:${size}px;height:${size}px;${extra || ''}`;
    return ph ? `<img class="pk-av" src="${esc(ph)}" alt="" style="${st}">`
      : `<span class="pk-av" style="${st}font-size:${Math.round(size * 0.72)}px;line-height:1">${esc((get(p.id) || {}).emoji || p.emoji || '🙂')}</span>`;
  }
  function changed(prof) {
    const i = list.findIndex(x => x.id === prof.id); if (i > -1) list[i] = Object.assign({}, list[i], prof); else list.push(prof);
    keep(); document.dispatchEvent(new CustomEvent('familyprofile:changed', { detail: prof }));
  }

  /** ===== 창 열고 닫기 ===== */
  function show(el) { close(); ensureCss(); root = el; document.body.appendChild(el); document.dispatchEvent(new CustomEvent('familykit:open')); }
  function close() { if (!root) return; root.remove(); root = null; document.dispatchEvent(new CustomEvent('familykit:close')); }

  /** ===== 사진: 고르기 → 동그랗게 맞추기 → 256px로 줄이기 ===== */
  function readImage(file) {
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(file); const img = new Image();
      img.onload = () => ok(img); img.onerror = () => no(new Error('사진을 열 수 없어요.')); img.src = url;
    });
  }
  function cropper(img, onDone, onCancel) {
    const W = img.naturalWidth, H = img.naturalHeight; // 화면에 놓인 뒤의 크기가 아니라 원래 사진 크기
    const S = 220, base = Math.max(S / W, S / H);
    let z = 1, x = (S - W * base) / 2, y = (S - H * base) / 2;
    const el = $(`<div class="pk-bg" style="z-index:96"><div class="pk-box" style="text-align:center">
      <h3 class="pk-h">📸 사진 맞추기</h3><p class="pk-sub">끌어서 옮기고, 아래 막대로 크게·작게</p>
      <div class="pk-crop" data-k="c"></div>
      <input type="range" min="1" max="3" step="0.01" value="1" data-k="z" style="width:220px" aria-label="크기">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px"><button class="pk-btn" data-k="no">취소</button><button class="pk-btn main" data-k="ok">이 사진 쓰기</button></div></div></div>`);
    const c = el.querySelector('[data-k=c]'); img.draggable = false; c.appendChild(img);
    const fit = () => { const s = base * z; const w = W * s, h = H * s;
      x = Math.min(0, Math.max(S - w, x)); y = Math.min(0, Math.max(S - h, y));
      img.style.width = W + 'px'; img.style.height = H + 'px'; img.style.maxWidth = 'none'; img.style.maxHeight = 'none'; /* 다른 앱 CSS(img 최대 100%)에 눌리지 않게 */ img.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
    let drag = null;
    c.addEventListener('pointerdown', e => { drag = { px: e.clientX, py: e.clientY, x, y }; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => { if (!drag) return; x = drag.x + e.clientX - drag.px; y = drag.y + e.clientY - drag.py; fit(); });
    c.addEventListener('pointerup', () => { drag = null; });
    el.querySelector('[data-k=z]').addEventListener('input', e => { const nz = Number(e.target.value), cx = S / 2, cy = S / 2;
      x = cx - (cx - x) * nz / z; y = cy - (cy - y) * nz / z; z = nz; fit(); });
    el.querySelector('[data-k=no]').onclick = () => { el.remove(); onCancel && onCancel(); };
    el.querySelector('[data-k=ok]').onclick = () => {
      const OUT = 256, k = OUT / S, s = base * z, cv = document.createElement('canvas'); cv.width = cv.height = OUT;
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, OUT, OUT);
      g.drawImage(img, x * k, y * k, W * s * k, H * s * k);
      let q = 0.85, data = cv.toDataURL('image/jpeg', q);
      while (data.length > photoMax && q > 0.4) { q -= 0.1; data = cv.toDataURL('image/jpeg', q); } // 너무 크면 화질을 조금씩 낮춤
      el.remove(); onDone(data);
    };
    document.body.appendChild(el); fit();
  }

  /** ===== 부모: 프로필 편집 창 ===== */
  function open(opt) {
    opt = opt || {};
    if (!list.length) { load().then(() => list.length ? open(opt) : alert('프로필을 불러오지 못했어요. 서버에 Family 파일을 넣었는지 확인해 주세요.')); return; }
    let pid = opt.pid && get(opt.pid) ? opt.pid : list[0].id, draft = null, err = '', busy = false;
    const pick = id => { pid = id; const p = get(id); draft = { nickname: p.nickname || '', emoji: p.emoji || '🙂', color: p.color || '', grade: p.grade || '',
      realName: p.realName || '', birthday: p.birthday || '', photo: p.photo || '' }; err = ''; };
    pick(pid);
    const el = $(`<div class="pk-bg" role="dialog" aria-label="아이 프로필"><div class="pk-box" data-k="box"></div></div>`);
    const draw = () => {
      const [bm, bd] = (draft.birthday || '-').split('-');
      el.querySelector('[data-k=box]').innerHTML = `
        <h3 class="pk-h">👤 아이 프로필</h3><p class="pk-sub">여기서 바꾸면 챙김이·논술홈런·영단어 저금통에 모두 바뀌어요</p>
        <div class="pk-kids">${list.map(p => `<button class="pk-kid" data-pick="${esc(p.id)}" aria-pressed="${p.id === pid}">${avatar(p, 40)}<span>${esc(p.nickname)}</span></button>`).join('')}</div>
        <div class="pk-photo">${draft.photo ? `<img class="pk-av" src="${esc(draft.photo)}" alt="" style="width:84px;height:84px">` : `<span class="pk-av" style="width:84px;height:84px;font-size:60px;background:#f4f6f5">${esc(draft.emoji)}</span>`}
          <div style="display:flex;flex-direction:column;gap:6px;flex:1"><label class="pk-btn" style="display:flex;align-items:center;justify-content:center">📷 사진 고르기·찍기<input type="file" accept="image/*" data-k="file" hidden></label>
          ${draft.photo ? '<button class="pk-btn" data-k="nophoto">🗑️ 사진 빼기 (이모지로)</button>' : '<span class="pk-sub">사진이 없으면 이모지가 보여요</span>'}</div></div>
        <div class="pk-row"><span class="pk-lab">이모지</span><div class="pk-grid">${ANIMALS.map(e => `<button class="pk-em" data-em="${e}" aria-pressed="${e === draft.emoji}">${e}</button>`).join('')}</div></div>
        <div class="pk-row" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div><label for="pkNick">닉네임 (화면 이름)</label><input id="pkNick" class="pk-in" maxlength="10" value="${esc(draft.nickname)}" data-f="nickname"></div>
          <div><label for="pkReal">이름 (부모 화면만)</label><input id="pkReal" class="pk-in" maxlength="20" value="${esc(draft.realName)}" data-f="realName" autocomplete="off"></div></div>
        <div class="pk-row" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div><label for="pkGrade">학년</label><select id="pkGrade" class="pk-in" data-f="grade"><option value="">-</option>${GRADES.map(g => `<option ${g === draft.grade ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
          <div><span class="pk-lab">생일 (선택)</span><div style="display:flex;gap:6px"><select class="pk-in" data-b="m" aria-label="월"><option value="">월</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${+bm === i + 1 ? 'selected' : ''}>${i + 1}월</option>`).join('')}</select>
            <select class="pk-in" data-b="d" aria-label="일"><option value="">일</option>${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${+bd === i + 1 ? 'selected' : ''}>${i + 1}일</option>`).join('')}</select></div></div></div>
        <div class="pk-row"><span class="pk-lab">대표 색</span><div style="display:flex;gap:10px;flex-wrap:wrap">${COLORS.map(c => `<button class="pk-sw" style="background:${c}" data-color="${c}" aria-pressed="${c === draft.color}" aria-label="색 ${c}"></button>`).join('')}</div></div>
        <div class="pk-err" role="alert">${esc(err)}</div>
        <div style="display:grid;grid-template-columns:1fr 2fr;gap:8px;margin-top:6px"><button class="pk-btn" data-k="x">닫기</button><button class="pk-btn main" data-k="save" ${busy ? 'disabled' : ''}>${busy ? '저장 중…' : '💾 저장 (세 앱 모두)'}</button></div>
        <button class="pk-btn warn" style="width:100%;margin-top:10px" data-k="pin">🔢 ${esc(get(pid).nickname)} 숫자(PIN) 지우기 — 다음 입장 때 새로 정해요</button>`;
    };
    const readForm = () => { el.querySelectorAll('[data-f]').forEach(i => { draft[i.dataset.f] = i.value; });
      const m = el.querySelector('[data-b=m]').value, d = el.querySelector('[data-b=d]').value; draft.birthday = m && d ? `${m}-${d}` : ''; };
    el.addEventListener('click', async e => {
      const t = e.target.closest('button,[data-pick]'); if (e.target === el) return close(); if (!t) return;
      if (t.dataset.pick) { readForm(); pick(t.dataset.pick); return draw(); }
      if (t.dataset.em) { readForm(); draft.emoji = t.dataset.em; return draw(); }
      if (t.dataset.color) { readForm(); draft.color = t.dataset.color === draft.color ? '' : t.dataset.color; return draw(); }
      const k = t.dataset.k;
      if (k === 'x') return close();
      if (k === 'nophoto') { readForm(); draft.photo = ''; return draw(); }
      if (k === 'pin') {
        if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = '정말 지울까요? 한 번 더 누르면 지워요'; return; }
        try { await api('fPinReset', { profileId: pid }); t.textContent = '✅ 지웠어요. 다음 입장 때 새 숫자를 정해요'; t.disabled = true; }
        catch (x) { err = x.message; draw(); }
        return;
      }
      if (k === 'save') {
        readForm(); if (!draft.nickname.trim()) { err = '닉네임을 넣어 주세요.'; return draw(); }
        busy = true; err = ''; draw();
        try { const r = await api('fProfileSave', Object.assign({ profileId: pid }, draft)); changed(r.profile); busy = false; close(); opt.onSaved && opt.onSaved(r.profile); }
        catch (x) { busy = false; err = x.message; draw(); }
      }
    });
    el.addEventListener('change', async e => {
      if (e.target.dataset.k !== 'file' || !e.target.files[0]) return;
      readForm();
      try { const img = await readImage(e.target.files[0]); cropper(img, data => { draft.photo = data; draw(); }, draw); }
      catch (x) { err = x.message; draw(); }
    });
    show(el); draw();
  }

  /** ===== 아이: 내 이모지만 바꾸기 ===== */
  function openEmoji(opt) {
    opt = opt || {}; const p = get(opt.pid) || { id: opt.pid, emoji: opt.current || '🙂' }; let cur = p.emoji, err = '';
    const el = $(`<div class="pk-bg" role="dialog" aria-label="내 이모지"><div class="pk-box" data-k="box"></div></div>`);
    const draw = () => { el.querySelector('[data-k=box]').innerHTML = `<h3 class="pk-h">${esc(cur)} 내 이모지 고르기</h3><p class="pk-sub">챙김이·논술홈런·영단어 저금통에 같이 바뀌어요</p>
      <div class="pk-grid" style="max-height:50vh;margin-top:12px">${ANIMALS.map(e => `<button class="pk-em" data-em="${e}" aria-pressed="${e === cur}">${e}</button>`).join('')}</div>
      <div class="pk-err" role="alert">${esc(err)}</div>
      <div style="display:grid;grid-template-columns:1fr 2fr;gap:8px"><button class="pk-btn" data-k="x">닫기</button><button class="pk-btn main" data-k="save">이걸로 할래요</button></div>`; };
    el.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (e.target === el) return close(); if (!t) return;
      if (t.dataset.em) { cur = t.dataset.em; return draw(); }
      if (t.dataset.k === 'x') return close();
      if (t.dataset.k === 'save') {
        try { await api('fMyEmoji', { emoji: cur }); changed(Object.assign({}, get(p.id) || { id: p.id }, { emoji: cur })); close(); opt.onSaved && opt.onSaved(cur); }
        catch (x) { err = x.message; draw(); }
      }
    });
    show(el); draw();
  }

  window.ProfileKit = { init, load, get, photo, avatar, open, openEmoji, close, isOpen: () => !!root, ANIMALS };
})();
