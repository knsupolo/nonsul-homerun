/**
 * parent-kit.js — 🧢 부모 입장 창 (챙김이·논술홈런·영단어 저금통 같이 씀) v1.0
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

  window.ParentKit = { login, label, close, parents: () => list };
})();
