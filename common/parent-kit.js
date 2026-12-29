/**
 * parent-kit.js — 🧢 부모 입장 창 (챙김이·논술홈런·영단어 저금통 같이 씀) v1.1 (🔑 비밀번호 바꾸기 창 추가)
 *
 * 세 앱 모두 같은 방법·같은 비밀번호로 부모 모드에 들어가요.
 *   👨 아빠 / 👩 엄마 고르기 → 그 사람 비밀번호 → 같은 부모 모드
 *   (아빠·엄마 전용 비밀번호를 아직 안 만들었으면 원래 부모 비밀번호로 들어가요)
 * 들어간 사람은 서버가 기억해서(입장권), 확인·승인·댓글에 "누가 했는지"가 남아요.
 *
 * 쓰는 법
 *   ParentKit.login({ api, onEnter: (r, who) => ..., onCancel })   // r = {token, parentId}
 *   ParentKit.label(id, parents)  →  '👨 아빠' (모르면 '부모님')
 *   ParentKit.parents()           →  마지막으로 받은 부모 목록 [{id, name, emoji, ownPw}]
 *   ParentKit.changePassword({ api, onFamilyChanged, onParentChanged })  →  🔑 비밀번호 바꾸기 창 (v1.1)
 */
(function () {
  if (window.ParentKit) return;
  const PICK = 'familyParentPick', OLD_PICK = 'nonsul_parent_pick', LIST = 'familyParents_v1';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 그냥 넘어감 */ } };
  let list = []; try { list = JSON.parse(get(LIST) || '[]') || []; } catch (e) { list = []; }
  let root = null;

  const css = `
  .ptk-bg{position:fixed;inset:0;z-index:95;background:rgba(10,18,30,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:'Pretendard',system-ui,sans-serif}
  .ptk-box{background:#fff;color:#1d2a24;width:100%;max-width:400px;border-radius:24px;padding:24px 20px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.3)}
  .ptk-face{font-size:56px;line-height:1.1}
  .ptk-h{font-family:'Jua','Pretendard',sans-serif;font-size:26px;margin:6px 0 2px}
  .ptk-sub{font-size:14px;color:#6b7a73;margin:0}
  .ptk-who{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px;margin:16px 0 12px}
  .ptk-w{border:2px solid #e3e8e5;background:#fff;border-radius:18px;padding:12px 8px;display:flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer;font:inherit;font-size:16px;min-height:88px;color:inherit}
  .ptk-w span{font-size:34px;line-height:1.1}
  .ptk-w[aria-pressed=true]{border-color:#2e7d5b;background:#eef8f2;font-weight:800}
  .ptk-in{width:100%;min-height:50px;border:1.5px solid #dfe5e2;border-radius:14px;padding:0 14px;font:inherit;font-size:16px;margin-top:4px}
  .ptk-in:disabled{background:#f4f6f5}
  .ptk-err{color:#b42318;font-size:14px;min-height:20px;margin:8px 0 4px}
  .ptk-btn{width:100%;min-height:50px;border-radius:14px;border:0;font:inherit;font-size:17px;font-weight:800;cursor:pointer;margin-top:8px;background:#eef2f0;color:#1d2a24}
  .ptk-btn.main{background:#2e7d5b;color:#fff}.ptk-btn:disabled{opacity:.5}
  .ptk-note{font-size:12px;color:#8a968f;margin-top:10px}`;
  function ensureCss() { if (document.getElementById('ptk-css')) return; const s = document.createElement('style'); s.id = 'ptk-css'; s.textContent = css; document.head.appendChild(s); }
  function close() { if (!root) return; root.remove(); root = null; }

  function label(id, ps) {
    const x = (ps || list).find(p => p.id === id);
    return x ? `${x.emoji} ${x.name}` : '부모님';
  }

  function login(opt) {
    opt = opt || {}; ensureCss(); close();
    let pick = get(PICK) || get(OLD_PICK) || '', err = '', busy = false;
    root = document.createElement('div'); root.className = 'ptk-bg'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '부모 모드');
    const draw = () => {
      const who = list.find(x => x.id === pick) || null;
      root.innerHTML = `<div class="ptk-box">
        <div class="ptk-face">${who ? esc(who.emoji) : '🧢'}</div><h2 class="ptk-h">${who ? esc(who.name) + ' 부모 모드' : '부모 모드'}</h2>
        <p class="ptk-sub">${list.length ? '누가 들어와요? 고르고 비밀번호를 넣어요' : '부모 비밀번호를 넣어 주세요'}</p>
        ${list.length ? `<div class="ptk-who" role="group" aria-label="누가 들어와요?">${list.map(x => `<button type="button" class="ptk-w" data-who="${esc(x.id)}" aria-pressed="${x.id === pick}"><span>${esc(x.emoji)}</span><b>${esc(x.name)}</b></button>`).join('')}</div>` : ''}
        <form data-k="f"><input class="ptk-in" type="password" autocomplete="current-password" placeholder="${who ? esc(who.name) + ' 비밀번호' : '부모 비밀번호'}" ${list.length && !who ? 'disabled' : ''} data-k="pw">
          <div class="ptk-err" role="alert">${esc(err)}</div>
          <button class="ptk-btn main" ${busy || (list.length && !who) ? 'disabled' : ''}>${busy ? '확인 중…' : '들어가기'}</button>
          <button type="button" class="ptk-btn" data-k="x">취소</button></form>
        ${who && !who.ownPw ? `<p class="ptk-note">${esc(who.name)} 전용 비밀번호를 아직 안 만들었어요. 지금은 원래 부모 비밀번호로 들어가요.</p>` : '<p class="ptk-note">세 앱(챙김이·논술홈런·영단어 저금통) 모두 같은 비밀번호예요</p>'}
      </div>`;
      const pw = root.querySelector('[data-k=pw]'); if (pw && !pw.disabled) setTimeout(() => pw.focus(), 30);
    };
    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (e.target === root) { close(); opt.onCancel && opt.onCancel(); return; } if (!b) return;
      if (b.dataset.who) { pick = b.dataset.who; err = ''; draw(); return; }
      if (b.dataset.k === 'x') { close(); opt.onCancel && opt.onCancel(); }
    });
    root.addEventListener('submit', async e => {
      e.preventDefault(); if (busy) return;
      const pw = root.querySelector('[data-k=pw]').value;
      if (!pw) { err = '비밀번호를 넣어 주세요.'; return draw(); }
      busy = true; err = ''; draw();
      try {
        const r = await opt.api('enterParent', pick ? { parentPassword: pw, parentId: pick } : { parentPassword: pw });
        if (pick) set(PICK, pick);
        const who = list.find(x => x.id === (r.parentId || pick)) || null;
        close(); opt.onEnter && opt.onEnter(r, who);
      } catch (x) { busy = false; err = x.message || '들어가지 못했어요.'; draw(); }
    });
    document.body.appendChild(root); draw();
    // 부모 목록(아빠·엄마 이름·이모지)을 서버에서 새로 받아 옴 (가족 입장권)
    opt.api('profiles', {}).then(d => { if (d && Array.isArray(d.parents)) { list = d.parents; set(LIST, JSON.stringify(list)); if (!list.some(x => x.id === pick)) pick = ''; if (root && !busy) draw(); } }).catch(() => {});
  }

  /** v1.1 🔑 비밀번호 바꾸기 창 (챙김이·영단어 저금통 부모 설정에서 엶. 논술홈런과 같은 서버 기능 changePassword)
   *  ParentKit.changePassword({ api, onFamilyChanged })
   *  - 부모: 지금 들어온 사람(아빠·엄마) 자기 비밀번호 / 가족: 세 앱 공용 현관 비밀번호 (바꾸면 모든 기기 다시 로그인)
   *  - 넣은 비밀번호는 서버로만 보내고 기기에 남기지 않아요 */
  function changePassword(opt) {
    opt = opt || {}; ensureCss(); close();
    const me = opt.me || list.find(x => x.id === (get(PICK) || get(OLD_PICK) || '')) || null;   // 지금 들어온 사람 (앱이 알면 앱이 알려 줌)
    let which = 'parent', err = '', busy = false;
    root = document.createElement('div'); root.className = 'ptk-bg'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '비밀번호 바꾸기');
    const val = k => { const el = root.querySelector('[data-k=' + k + ']'); return el ? el.value : ''; };
    const draw = () => {
      const keep = { c: val('c'), n1: val('n1'), n2: val('n2') };   // 다시 그려도 넣던 값은 그대로 (화면 안에서만)
      root.innerHTML = `<div class="ptk-box" style="text-align:left">
        <div class="ptk-face" style="text-align:center">🔑</div><h2 class="ptk-h" style="text-align:center">비밀번호 바꾸기</h2>
        <p class="ptk-sub" style="text-align:center">세 앱(챙김이·논술홈런·영단어 저금통)이 같이 써요. 한 곳에서 바꾸면 세 앱 모두 바뀌어요</p>
        <div class="ptk-who" role="group" aria-label="무엇을 바꿀까요?">
          <button type="button" class="ptk-w" data-sfx="tap" data-which="parent" aria-pressed="${which === 'parent'}"><span>${me ? esc(me.emoji) : '🧢'}</span><b>${me ? esc(me.name) + ' 비밀번호' : '부모 비밀번호'}</b></button>
          <button type="button" class="ptk-w" data-sfx="tap" data-which="family" aria-pressed="${which === 'family'}"><span>🏠</span><b>앱 여는 비밀번호</b></button></div>
        <p class="ptk-note" style="margin:0 0 8px">${which === 'family' ? '⚠️ 앱 여는 비밀번호를 바꾸면 세 앱 모든 기기(거실 아이패드·아이 기기 포함)가 로그아웃돼요. 새 비밀번호로 다시 들어와요.'
          : me && !me.ownPw ? `${esc(me.name)} 전용 비밀번호가 아직 없어요. "지금 비밀번호"에 원래 부모 비밀번호를 넣으면, 그때부터 ${esc(me.name)} 것만 따로 써요.` : '지금 부모 모드에 들어온 사람의 비밀번호가 바뀌어요.'}</p>
        <form data-k="f">
          <input class="ptk-in" type="password" autocomplete="current-password" placeholder="지금 비밀번호" data-k="c">
          <input class="ptk-in" type="password" autocomplete="new-password" placeholder="새 비밀번호 (6자 이상)" data-k="n1" style="margin-top:8px">
          <input class="ptk-in" type="password" autocomplete="new-password" placeholder="새 비밀번호 한 번 더" data-k="n2" style="margin-top:8px">
          <div class="ptk-err" role="alert">${esc(err)}</div>
          <button class="ptk-btn main" ${busy ? 'disabled' : ''}>${busy ? '바꾸는 중…' : '바꾸기'}</button>
          <button type="button" class="ptk-btn" data-k="x">취소</button></form>
        <p class="ptk-note">앱 여는 비밀번호와 부모 비밀번호는 서로 달라야 해요. 아이 숫자 비밀번호는 아이 설정에서 따로 지워요.</p>
      </div>`;
      Object.keys(keep).forEach(k => { const el = root.querySelector('[data-k=' + k + ']'); if (el) el.value = keep[k]; });
    };
    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (e.target === root) { close(); return; } if (!b) return;
      if (b.dataset.which) { which = b.dataset.which; err = ''; draw(); return; }
      if (b.dataset.k === 'x') close();
    });
    root.addEventListener('submit', async e => {
      e.preventDefault(); if (busy) return;
      const c = val('c'), n1 = val('n1'), n2 = val('n2');
      if (!c) { err = '지금 비밀번호를 넣어 주세요.'; return draw(); }
      if (n1.length < 6) { err = '새 비밀번호는 6자 이상이에요.'; return draw(); }
      if (n1 !== n2) { err = '새 비밀번호 두 개가 서로 달라요.'; return draw(); }
      if (n1 === c) { err = '지금 비밀번호와 다른 새 비밀번호를 넣어 주세요.'; return draw(); }
      busy = true; err = ''; draw();
      try {
        const r = await opt.api('changePassword', { which, currentPassword: c, newPassword: n1 });
        close();
        if (window.SoundKit) SoundKit.play('ok');
        if (r && r.relogin) { opt.onFamilyChanged && opt.onFamilyChanged(); }
        else if (opt.onParentChanged) opt.onParentChanged(me);
        // 아빠·엄마 전용 비밀번호가 생겼으니 목록 새로 받기
        opt.api('profiles', {}).then(d => { if (d && Array.isArray(d.parents)) { list = d.parents; set(LIST, JSON.stringify(list)); } }).catch(() => {});
      } catch (x) {
        busy = false;
        if (x && (x.code === 'AUTH' || x.code === 'ROLE')) { close(); if (opt.onError) opt.onError(x); return; }   // 입장 시간이 끝남 → 앱이 원래대로 처리
        err = (x && x.message) || '바꾸지 못했어요.'; draw();
      }
    });
    document.body.appendChild(root); draw();
  }

  window.ParentKit = { login, label, close, changePassword, parents: () => list };
})();
