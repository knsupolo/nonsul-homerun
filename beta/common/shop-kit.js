/**
 * shop-kit.js — 🛒 우리집 상점 팝업 (챙김이·논술홈런·영단어 저금통 같이 씀) v1.0
 *
 * 세 앱이 같은 상점·같은 ⭐ 별 지갑을 써요. 다른 앱으로 넘어가지 않고 그 자리에서 열려요.
 *   아이: ⭐ 잔액 · 🛍️ 상품(칸별) · 🎟️ 쿠폰함(취소·토/일 쓰기) · 🏦 별 은행(적금 넣기·깨기)
 *   부모: 세 아이의 승인 대기 (사기 승인/거절, 쿠폰 썼어요/돌려주기)
 * 서버: Family.gs v1.2 (fShop·fShopPending) + Code.gs의 shopBuy·couponUse·orderCancel·bankOpen·bankBreak·orderDecide
 *
 * 쓰는 법 (각 앱에서 한 줄)
 *   ShopKit.open({ api, role: 'child' | 'parent', onChange: stars => ... })
 *     api = 그 앱의 서버 호출 함수 api(action, payload) → data (입장권은 그 앱이 붙여 줌)
 *     onChange = 별이 바뀌면 불림 (아이: 지금 ⭐ 숫자, 부모: undefined) → 앱 화면 숫자 고치기
 *     onClose  = 창을 닫으면 불림 (무언가 바뀌었으면 changed = true) → 앱 데이터 새로 받기
 *   ShopKit.isOpen()  → 열려 있으면 true (자동 나가기 멈출 때)
 *   ShopKit.close()
 */
(function () {
  if (window.ShopKit) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = s => { const p = String(s || '').split('-'); return p.length === 3 ? `${+p[1]}/${+p[2]}` : ''; };
  const CAT = { snack: ['🍪', '간식'], game: ['🎮', '게임'], family: ['🏡', '우리집 특권'], big: ['🎡', '큰 나들이'], theme: ['🎨', '테마'], gift: ['🎁', '선물'] };
  const ST = { requested: '⏳ 부모님 승인 기다림', owned: '🎟️ 쓸 수 있어요', useRequested: '⏳ 쓰기 확인 기다림', used: '✅ 썼어요', declined: '↩️ 이번엔 안 돼요', done: '✅', broken: '깼어요' };
  let root = null, O = null, D = null, tab = 'shop', cat = '', busy = false, msg = '', changed = false;

  const css = `
  .shk-bg{position:fixed;inset:0;z-index:96;background:rgba(20,12,24,.55);display:flex;align-items:flex-end;justify-content:center;font-family:'Noto Sans KR','Pretendard',system-ui,sans-serif}
  @media(min-width:600px){.shk-bg{align-items:center;padding:16px}}
  .shk-box{background:#fffdf8;color:#2b1d2b;width:100%;max-width:560px;max-height:92dvh;display:flex;flex-direction:column;border-radius:26px 26px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.25);overflow:hidden}
  @media(min-width:600px){.shk-box{border-radius:26px}}
  .shk-top{display:flex;align-items:center;gap:10px;padding:16px 18px 10px;border-bottom:1px solid #f1e6d2}
  .shk-h{flex:1;font-family:'Jua','Noto Sans KR',sans-serif;font-size:24px;margin:0}
  .shk-x{min-width:44px;min-height:44px;border-radius:14px;border:1px solid #eadfcb;background:#fff;font-size:20px;cursor:pointer}
  .shk-wallet{display:flex;align-items:baseline;gap:8px;padding:12px 18px;background:#fff6d8}
  .shk-star{font-family:'Jua','Noto Sans KR',sans-serif;font-size:34px;color:#b8860b;line-height:1}
  .shk-sub{font-size:13px;color:#7a6577}
  .shk-tabs{display:flex;gap:6px;padding:10px 14px 0}
  .shk-tabs button,.shk-cats button{border:1px solid #eadfcb;background:#fff;border-radius:99px;padding:7px 14px;font:inherit;font-size:15px;cursor:pointer;min-height:40px;white-space:nowrap}
  .shk-tabs button[aria-pressed=true]{background:#2b1d2b;color:#fff;border-color:#2b1d2b}
  .shk-cats{display:flex;gap:6px;overflow-x:auto;padding:10px 14px 2px}
  .shk-cats button[aria-pressed=true]{background:#ffcc33;border-color:#ffcc33;font-weight:700}
  .shk-body{overflow:auto;padding:10px 14px 18px;flex:1}
  .shk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}
  .shk-item{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;padding:14px 8px;border-radius:20px;border:1px solid #f0e4cf;background:#fff}
  .shk-em{font-size:38px;line-height:1.1}
  .shk-cost{font-family:'Jua','Noto Sans KR',sans-serif;font-size:19px;color:#b8860b}
  .shk-btn{min-height:42px;padding:6px 14px;border-radius:12px;border:0;background:#ff6f98;color:#fff;font:inherit;font-weight:700;font-size:15px;cursor:pointer}
  .shk-btn.ghost{background:#fff;color:#2b1d2b;border:1px solid #eadfcb}
  .shk-btn:disabled{opacity:.45;cursor:default}
  .shk-btn.armed{background:#c2185b}
  .shk-row{display:flex;align-items:center;gap:10px;padding:10px 4px;border-bottom:1px solid #f3eadb}
  .shk-row:last-child{border-bottom:0}
  .shk-grow{flex:1;min-width:0}
  .shk-tag{display:inline-block;font-size:12px;padding:1px 8px;border-radius:99px;border:1px solid #eadfcb;margin-left:4px}
  .shk-note{font-size:13px;color:#7a6577;margin:6px 2px 10px}
  .shk-msg{margin:0 14px 10px;padding:10px 14px;border-radius:14px;background:#eef8f2;color:#1e6b45;font-weight:700;font-size:14px}
  .shk-msg.err{background:#fdecec;color:#b42318}
  .shk-plan{border:1px solid #f0e4cf;border-radius:18px;padding:12px;background:#fff;margin-bottom:10px}
  .shk-plan input{width:100px;min-height:42px;border:1.5px solid #eadfcb;border-radius:12px;padding:0 10px;font:inherit;font-size:16px}
  .shk-empty{text-align:center;color:#7a6577;padding:28px 10px}
  .shk-busy{opacity:.6;pointer-events:none}
  .shk-top,.shk-wallet,.shk-tabs,.shk-cats,.shk-msg{flex:none}
  .shk-star{white-space:nowrap;flex:none}.shk-wallet .shk-sub{flex:1;min-width:0}`;
  function ensureCss() { if (document.getElementById('shk-css')) return; const s = document.createElement('style'); s.id = 'shk-css'; s.textContent = css; document.head.appendChild(s); }

  /** 화면 그리기 */
  function draw() {
    if (!root) return;
    const box = root.querySelector('.shk-box');
    if (!D) { box.innerHTML = top('🛒 우리집 상점') + '<div class="shk-empty">상점을 여는 중…</div>'; return; }
    box.innerHTML = O.role === 'parent' ? parentView() : kidView();
    box.classList.toggle('shk-busy', busy);
  }
  const top = t => `<div class="shk-top"><h2 class="shk-h">${t}</h2><button class="shk-x" data-k="close" aria-label="닫기">✕</button></div>`;
  const note = () => msg ? `<div class="shk-msg ${msg.err ? 'err' : ''}">${esc(msg.text)}</div>` : '';
  function kidView() {
    const live = D.orders.filter(o => ['requested', 'owned', 'useRequested'].indexOf(o.status) > -1);
    const tabs = [['shop', '🛍️ 상품'], ['coupon', `🎟️ 쿠폰함${live.length ? ' ' + live.length : ''}`], ['bank', '🏦 별 은행']];
    let body = '';
    if (tab === 'shop') {
      const cats = Object.keys(CAT).filter(c => D.shop.some(x => x.category === c));
      if (cats.indexOf(cat) < 0) cat = cats[0] || '';
      const items = D.shop.filter(x => x.category === cat);
      body = `<div class="shk-cats">${cats.map(c => `<button data-k="cat" data-v="${c}" aria-pressed="${c === cat}">${CAT[c][0]} ${CAT[c][1]}</button>`).join('')}</div><div class="shk-body">
        <p class="shk-note">${cat === 'theme' ? '테마는 챙김이 화면을 꾸며 줘요. 부모님이 승인하면 바로 열려요.' : '사면 부모님이 승인해요. 쿠폰은 토·일에 써요.'}</p>
        <div class="shk-grid">${items.map(x => {
          const lack = x.cost - D.spendable, own = x.theme && D.orders.some(o => o.shopId === x.id && o.status !== 'declined');
          return `<div class="shk-item"><div class="shk-em">${esc(x.emoji)}</div><b>${esc(x.title)}</b>${x.qty > 1 ? `<span class="shk-tag">${x.qty}장 묶음</span>` : ''}<div class="shk-cost">⭐ ${x.cost}</div>
          ${own ? '<span class="shk-sub">이미 샀어요</span>' : lack > 0 ? `<button class="shk-btn ghost" disabled>⭐ ${lack} 더 모으기</button>` : `<button class="shk-btn" data-k="buy" data-id="${esc(x.id)}" data-ask="⭐ ${x.cost} 사기?">사기</button>`}</div>`; }).join('') || '<div class="shk-empty">아직 상품이 없어요.</div>'}</div></div>`;
    } else if (tab === 'coupon') {
      const past = D.orders.filter(o => live.indexOf(o) < 0);
      const btn = o => o.status === 'owned' ? (o.category === 'theme' ? '' : D.weekend ? `<button class="shk-btn" data-k="use" data-id="${esc(o.id)}" data-ask="지금 쓸까요?">쓰기</button>` : '<span class="shk-sub">토·일에 써요</span>')
        : `<button class="shk-btn ghost" data-k="cancel" data-id="${esc(o.id)}" data-ask="정말 취소?">취소</button>`;
      body = `<div class="shk-body">${live.length ? live.map(o => `<div class="shk-row"><span class="shk-em" style="font-size:28px">${esc(o.emoji)}</span><div class="shk-grow"><b>${esc(o.title)}</b>${o.note ? `<span class="shk-tag">${esc(o.note)}</span>` : ''}<div class="shk-sub">${ST[o.status]}${o.decidedBy ? ' · ' + esc(who(o.decidedBy)) : ''}</div></div>${btn(o)}</div>`).join('') : '<div class="shk-empty">쿠폰함이 비어 있어요. 🛍️ 상품에서 골라 봐요!</div>'}
        ${past.length ? `<p class="shk-note" style="margin-top:16px">지난 쿠폰</p>${past.map(o => `<div class="shk-row"><span>${esc(o.emoji)}</span><span class="shk-grow">${esc(o.title)}</span><span class="shk-sub">${ST[o.status] || esc(o.status)} ${md(o.used || o.decided || o.date)}</span></div>`).join('')}` : ''}</div>`;
    } else {
      const plans = D.bankPlans || {}, full = D.savings.length >= (D.maxSavings || 2);
      body = `<div class="shk-body"><p class="shk-note">별을 맡겨 두면 만기에 이자가 붙어요. 중간에 깨면 원금 + 이자 조금만 돌려받아요.</p>
        ${D.savings.map(v => `<div class="shk-row"><span class="shk-em" style="font-size:26px">🐷</span><div class="shk-grow"><b>${esc((plans[v.plan] || {}).name || '적금')} ⭐ ${v.amount}</b><div class="shk-sub">${md(v.start)} → ${md(v.end)} 만기 · 만기 이자 ⭐ ${Math.round(v.amount * v.rate)}</div></div><button class="shk-btn ghost" data-k="break" data-id="${esc(v.id)}" data-ask="정말 깨요?">깨기</button></div>`).join('')}
        ${full ? `<p class="shk-note">적금은 ${D.maxSavings || 2}개까지 할 수 있어요.</p>` : Object.keys(plans).map(k => { const p = plans[k];
          return `<div class="shk-plan"><b>${esc(p.name)}</b> <span class="shk-sub">${p.weeks}주 · 이자 ${Math.round(p.rate * 100)}% · ⭐ ${p.min}부터</span>
          <div style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="number" inputmode="numeric" min="${p.min}" step="10" value="${p.min}" data-plan="${k}" aria-label="${esc(p.name)} 넣을 별"><button class="shk-btn" data-k="save" data-plan="${k}" ${D.spendable < p.min ? 'disabled' : ''}>넣기</button></div></div>`; }).join('')}</div>`;
    }
    return top('🛒 우리집 상점') + `<div class="shk-wallet"><span class="shk-star">⭐ ${D.stars}</span><span class="shk-sub">지금 쓸 수 있는 별 <b>${D.spendable}</b> · 챙김이·논술홈런·영단어 저금통 같은 지갑</span></div>`
      + `<div class="shk-tabs">${tabs.map(([k, n]) => `<button data-k="tab" data-v="${k}" aria-pressed="${tab === k}">${n}</button>`).join('')}</div>` + note() + body;
  }
  function parentView() {
    const P = D.orders || [];
    return top('🛒 상점 승인') + note() + `<div class="shk-body">${P.length ? P.map(o => `<div class="shk-row" style="flex-wrap:wrap"><span class="shk-em" style="font-size:28px">${esc(o.emoji)}</span><div class="shk-grow"><b>${esc(o.kidEmoji || '')} ${esc(o.kid)}</b> · ${esc(o.title)}
      <div class="shk-sub">${o.status === 'requested' ? `사기 · ⭐ ${o.cost} (지금 ⭐ ${o.stars})` : '쿠폰 쓰기'} · ${md(o.date)}</div></div>
      <button class="shk-btn" data-k="ok" data-id="${esc(o.id)}">${o.status === 'requested' ? '승인' : '썼어요'}</button><button class="shk-btn ghost" data-k="no" data-id="${esc(o.id)}" data-ask="정말?">${o.status === 'requested' ? '거절' : '돌려주기'}</button></div>`).join('')
      : '<div class="shk-empty">승인 기다리는 주문이 없어요. 👍</div>'}<p class="shk-note">챙김이·논술홈런·영단어 저금통에서 들어온 주문이 모두 여기 보여요. 상품 바꾸기는 논술홈런 부모 화면 상점 관리에서 해요.</p></div>`;
  }
  function who(id) { return window.ParentKit ? ParentKit.label(id, D.parents) : '부모님'; }

  /** 서버 다녀오기 */
  async function load() { D = await O.api(O.role === 'parent' ? 'fShopPending' : 'fShop'); }
  async function act(action, payload, okText) {
    if (busy) return; busy = true; msg = ''; draw();
    try { await O.api(action, payload); await load(); msg = { text: okText }; changed = true; if (window.SoundKit) SoundKit.play('badge'); if (O.onChange) O.onChange(O.role === 'parent' ? undefined : D.stars); }   // 🔊 v1.0.1 사기·승인 띠리링
    catch (e) { msg = { text: (e && e.message) || '잠시 후 다시 해 주세요.', err: true }; if (window.SoundKit) SoundKit.play('no'); }
    busy = false; draw();
  }
  /** 브라우저 확인 창 대신: 한 번 더 누르면 실행 (3초 안에) */
  function armed(b) {
    if (!b.dataset.ask || b.classList.contains('armed')) return true;
    const old = b.textContent; b.classList.add('armed'); b.textContent = b.dataset.ask;
    setTimeout(() => { if (b.isConnected) { b.classList.remove('armed'); b.textContent = old; } }, 3000);
    return false;
  }
  function onClick(e) {
    if (e.target === root) return close();
    const b = e.target.closest('button[data-k]'); if (!b || b.disabled) return;
    const k = b.dataset.k, id = b.dataset.id;
    if (k === 'close') return close();
    if (k === 'tab') { tab = b.dataset.v; msg = ''; return draw(); }
    if (k === 'cat') { cat = b.dataset.v; return draw(); }
    if (!armed(b)) return;
    const item = D.shop ? D.shop.find(x => x.id === id) : null;
    if (k === 'buy') act('shopBuy', { shopId: id }, `${item ? item.emoji + ' ' + item.title : ''}: 부모님께 승인 요청을 보냈어요`);
    if (k === 'use') act('couponUse', { orderId: id }, '부모님께 쓰기 확인을 보냈어요');
    if (k === 'cancel') act('orderCancel', { orderId: id }, '취소했어요');
    if (k === 'break') act('bankBreak', { savingId: id }, '적금을 깼어요');
    if (k === 'save') { const inp = root.querySelector(`input[data-plan="${b.dataset.plan}"]`); act('bankOpen', { plan: b.dataset.plan, amount: Number(inp && inp.value) || 0 }, '🐷 적금에 넣었어요'); }
    if (k === 'ok') act('orderDecide', { orderId: id, ok: true }, '처리했어요');
    if (k === 'no') act('orderDecide', { orderId: id, ok: false }, '처리했어요');
  }
  function onKey(e) { if (e.key === 'Escape') close(); }

  async function open(opt) {
    if (!opt || typeof opt.api !== 'function') throw new Error('ShopKit.open({ api }) 가 필요해요');
    ensureCss(); close();
    O = Object.assign({ role: 'child' }, opt); D = null; msg = ''; busy = false; changed = false; tab = opt.tab || 'shop';
    root = document.createElement('div'); root.className = 'shk-bg'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '우리집 상점');
    root.innerHTML = '<div class="shk-box"></div>'; document.body.appendChild(root);
    root.addEventListener('click', onClick); document.addEventListener('keydown', onKey);
    draw();
    try { await load(); } catch (e) { D = { shop: [], orders: [], savings: [], stars: 0, spendable: 0 }; msg = { text: (e && e.message) || '상점을 열지 못했어요.', err: true }; }
    draw();
  }
  function close() {
    if (!root) return; root.remove(); root = null; document.removeEventListener('keydown', onKey);
    if (O && O.onClose) try { O.onClose(changed); } catch (e) { /* 앱 쪽 오류는 무시 */ }
  }
  window.ShopKit = { open, close, isOpen: () => !!root };
})();
