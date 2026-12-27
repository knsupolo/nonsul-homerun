/**
 * family-kit.js — 우리집 학습앱 공용 부품 (챙김이·논술홈런·영단어 저금통이 같이 씀)
 * 붙이는 법: <script src="https://knsupolo.github.io/nonsul-homerun/common/family-kit.js"></script>
 *
 *  FamilyKit.clock()                 🕐 큰 디지털 시계 (시·분·초, 화면 가득)
 *  FamilyKit.timer({ labels, task, onSave })
 *                                    ⏱ 초시계: 시작·멈춤·다시. 저장 누르면 onSave(분, 이름표, 끝내기?) 부름
 *                                    task = { id, title } 를 주면 "이 일 다 했어요(시간 기록)" 버튼이 생김
 *  FamilyKit.guide({ key, title, cards:[{ emoji, title, text }] })
 *                                    그림 카드 가이드. key가 있으면 '봤음'을 이 기기에 기억
 *  FamilyKit.seen(key)               그 가이드를 본 적 있는지
 *  FamilyKit.isOpen()                시계·초시계·가이드가 열려 있는지 (앱이 3분 자동 나가기를 멈출 때 씀)
 *
 * - 시계·초시계가 열려 있는 동안은 화면이 꺼지지 않게 함(Wake Lock). 안 되는 기기에선 안내만.
 * - 초시계는 이 기기에 시작 시각을 기억 → 앱을 다시 열어도 이어서 잼.
 * - 서버·비밀번호와 상관없는 화면 부품이라 개인정보를 저장하지 않음.
 */
(function () {
  if (window.FamilyKit) return;
  const KEY_TIMER = 'familykit_timer', KEY_SEEN = 'familykit_seen_';
  const $ = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };
  const pad = n => String(n).padStart(2, '0');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const get = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 못 해도 계속 */ } };
  let root = null, tick = null, lock = null, wantLock = false;

  /** ===== 모양 (한 번만 넣음) ===== */
  const css = `
  .fk-bg{position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top) + 16px) 16px calc(env(safe-area-inset-bottom) + 16px);
    background:#0b1220;color:#fff;font-family:'Jua','Pretendard',system-ui,sans-serif;-webkit-user-select:none;user-select:none;touch-action:manipulation}
  .fk-top{position:absolute;top:calc(env(safe-area-inset-top) + 12px);left:12px;right:12px;display:flex;justify-content:space-between;align-items:center;gap:8px}
  .fk-btn{border:0;border-radius:16px;padding:12px 20px;font:inherit;font-size:20px;cursor:pointer;min-height:52px;color:#0b1220;background:#fff}
  .fk-btn.ghost{background:rgba(255,255,255,.12);color:#fff}
  .fk-btn.go{background:#2fd17a}.fk-btn.stop{background:#ffb020}.fk-btn.save{background:#7cc4ff}
  .fk-btn:disabled{opacity:.35}
  .fk-digits{font-variant-numeric:tabular-nums;font-size:clamp(64px,17vw,220px);line-height:1;letter-spacing:.02em;text-shadow:0 0 24px rgba(124,196,255,.35)}
  .fk-digits small{font-size:.42em;color:#9fb3d1;margin-left:.15em}
  .fk-date{font-size:clamp(18px,3.4vw,34px);color:#9fb3d1;margin-top:10px}
  .fk-note{font-size:14px;color:#9fb3d1;margin-top:14px;text-align:center}
  .fk-row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:24px}
  .fk-chip{border:2px solid rgba(255,255,255,.25);background:transparent;color:#fff;border-radius:999px;padding:8px 16px;font:inherit;font-size:18px;cursor:pointer}
  .fk-chip[aria-pressed=true]{background:#fff;color:#0b1220;border-color:#fff}
  .fk-card{background:#fff;color:#1d2a24;border-radius:24px;max-width:520px;width:100%;padding:28px 22px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.35)}
  .fk-card .em{font-size:84px;line-height:1.1}
  .fk-card h3{font-size:28px;margin:8px 0 6px}
  .fk-card p{font-family:'Pretendard',system-ui,sans-serif;font-size:18px;line-height:1.55;color:#3c4a43;margin:0}
  .fk-dots{display:flex;gap:6px;justify-content:center;margin-top:16px}.fk-dots i{width:9px;height:9px;border-radius:50%;background:#d5dbd8}.fk-dots i.on{background:#2e7d5b;width:22px;border-radius:5px}
  .fk-guide{background:rgba(10,18,30,.78)}
  .fk-snooze{display:flex;gap:8px;justify-content:center;margin-top:14px}
  .fk-snooze button{border:1px solid #d5dbd8;background:#fff;color:#4b5a53;border-radius:999px;padding:8px 14px;font:inherit;font-size:15px;cursor:pointer;min-height:40px}
  .fk-guide .fk-btn{background:#2e7d5b;color:#fff}.fk-guide .fk-btn.ghost{background:#eef2f0;color:#1d2a24}
  @media (prefers-reduced-motion:no-preference){.fk-card{animation:fkIn .25s ease-out}}
  @keyframes fkIn{from{transform:translateY(12px);opacity:0}}`;
  function ensureCss() { if (document.getElementById('fk-css')) return; const s = document.createElement('style'); s.id = 'fk-css'; s.textContent = css; document.head.appendChild(s); }

  /** ===== 화면 꺼짐 막기 (Wake Lock) ===== */
  async function keepAwake(on) {
    wantLock = on;
    try {
      if (on && 'wakeLock' in navigator && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
      if (!on && lock) { await lock.release(); lock = null; }
    } catch (e) { lock = null; }
  }
  document.addEventListener('visibilitychange', () => { if (wantLock && document.visibilityState === 'visible') keepAwake(true); }); // 다시 돌아오면 다시 켬
  const awakeNote = () => ('wakeLock' in navigator) ? '🔆 이 화면을 켜 둔 동안은 화면이 꺼지지 않아요' : '⚠️ 이 기기는 화면이 꺼질 수 있어요 (설정 → 디스플레이 → 자동 잠금 시간을 늘려 주세요)';

  function open(el) { close(); ensureCss(); root = el; document.body.appendChild(el); document.dispatchEvent(new CustomEvent('familykit:open')); }
  function close() {
    clearInterval(tick); tick = null; keepAwake(false);
    if (root) { root.remove(); root = null; document.dispatchEvent(new CustomEvent('familykit:close')); }
  }

  /** ===== 🕐 큰 시계 ===== */
  function clock() {
    const el = $(`<div class="fk-bg" role="dialog" aria-label="큰 시계">
      <div class="fk-top"><span style="font-size:20px">🕐 시계</span><button class="fk-btn ghost" data-k="x">닫기 ✕</button></div>
      <div class="fk-digits" data-k="t">--:--<small>--</small></div><div class="fk-date" data-k="d"></div>
      <div class="fk-note">${awakeNote()}</div></div>`);
    el.querySelector('[data-k=x]').onclick = close;
    open(el); keepAwake(true);
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    const draw = () => { const n = new Date();
      el.querySelector('[data-k=t]').innerHTML = `${pad(n.getHours())}:${pad(n.getMinutes())}<small>${pad(n.getSeconds())}</small>`;
      el.querySelector('[data-k=d]').textContent = `${n.getMonth() + 1}월 ${n.getDate()}일 ${days[n.getDay()]}요일 · ${n.getHours() < 12 ? '오전' : '오후'}`; };
    draw(); tick = setInterval(draw, 250);
  }

  /** ===== ⏱ 초시계 ===== */
  function tState() { return get(KEY_TIMER) || { run: false, from: 0, acc: 0, label: '' }; }
  function tSec(s) { return Math.floor((s.acc + (s.run ? Date.now() - s.from : 0)) / 1000); }
  function timer(opt) {
    opt = opt || {};
    const labels = opt.labels || ['공부', '독서', '숙제'];
    const s = tState(); if (!s.label) s.label = labels[0]; put(KEY_TIMER, s);
    const el = $(`<div class="fk-bg" role="dialog" aria-label="초시계">
      <div class="fk-top"><span style="font-size:20px">⏱ 초시계</span><button class="fk-btn ghost" data-k="x">닫기 ✕</button></div>
      <div class="fk-row" style="margin-top:0;margin-bottom:18px" data-k="labels">${labels.map(l => `<button class="fk-chip" data-l="${esc(l)}">${esc(l)}</button>`).join('')}</div>
      <div class="fk-digits" data-k="t">00:00<small>00</small></div>
      <div class="fk-row"><button class="fk-btn go" data-k="go">▶ 시작</button><button class="fk-btn ghost" data-k="reset">↺ 처음부터</button></div>
      <div class="fk-row" data-k="saves" style="margin-top:14px">
        <button class="fk-btn save" data-k="save">💾 기록 저장</button>
        ${opt.task ? `<button class="fk-btn" data-k="finish">✅ ${esc(opt.task.title)} 다 했어요</button>` : ''}
      </div>
      <div class="fk-note">${awakeNote()}<br>닫아도 초시계는 계속 가요. 다시 열면 이어서 보여요.</div></div>`);
    const q = k => el.querySelector(`[data-k=${k}]`);
    const draw = () => {
      const st = tState(), sec = tSec(st), h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60;
      q('t').innerHTML = h ? `${h}:${pad(m)}<small>${pad(sec % 60)}</small>` : `${pad(m)}:${pad(sec % 60)}<small>초</small>`;
      q('go').textContent = st.run ? '⏸ 멈춤' : sec ? '▶ 이어서' : '▶ 시작'; q('go').className = 'fk-btn ' + (st.run ? 'stop' : 'go');
      el.querySelectorAll('[data-l]').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === st.label));
      el.querySelectorAll('[data-k=save],[data-k=finish]').forEach(b => { b.disabled = sec < 60; });
    };
    q('x').onclick = close;
    el.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => { const st = tState(); st.label = b.dataset.l; put(KEY_TIMER, st); draw(); }; });
    q('go').onclick = () => { const st = tState(); if (st.run) { st.acc += Date.now() - st.from; st.run = false; } else { st.from = Date.now(); st.run = true; } put(KEY_TIMER, st); draw(); };
    q('reset').onclick = () => { const st = tState(); if (tSec(st) > 60 && !confirmReset()) return; put(KEY_TIMER, { run: false, from: 0, acc: 0, label: st.label }); draw(); };
    const save = finish => { const st = tState(); const min = Math.round(tSec(st) / 60); if (min < 1) return;
      put(KEY_TIMER, { run: false, from: 0, acc: 0, label: st.label }); close();
      if (typeof opt.onSave === 'function') opt.onSave(min, st.label, !!finish); };
    q('save').onclick = () => save(false);
    if (opt.task) q('finish').onclick = () => save(true);
    open(el); keepAwake(true); draw(); tick = setInterval(draw, 250);
  }
  let resetAsk = 0;
  function confirmReset() { // 실수로 지우지 않게: 3초 안에 한 번 더 누르면 지움
    const now = Date.now(); if (now - resetAsk < 3000) { resetAsk = 0; return true; }
    resetAsk = now; const b = root && root.querySelector('[data-k=reset]'); if (b) { b.textContent = '한 번 더 누르면 지워요'; setTimeout(() => { if (b) b.textContent = '↺ 처음부터'; }, 3000); }
    return false;
  }
  function timerRunning() { const s = tState(); return s.run ? tSec(s) : 0; }

  /** ===== 그림 카드 가이드 =====
   * opt.auto = true 이면(입장할 때 저절로 뜰 때) 아래에 "7일 안 보기 · 30일 안 보기"가 나옴.
   * 그냥 닫으면 오늘 하루는 다시 안 뜸. ❓/📖 아이콘으로 열 때는 언제든 보임. */
  const DAY = 864e5;
  function snooze(key, days) { if (key) put(KEY_SEEN + key, Date.now() + days * DAY); }
  function seen(key) { const v = get(KEY_SEEN + key); return v === 1 || (typeof v === 'number' && v > Date.now()); } // 1 = 예전 "다 봤어요" 기록
  function guide(opt) {
    const cards = opt.cards || []; let i = 0;
    const el = $(`<div class="fk-bg fk-guide" role="dialog" aria-label="${esc(opt.title || '사용법')}"><div class="fk-card" data-k="card"></div></div>`);
    const draw = () => { const c = cards[i];
      el.querySelector('[data-k=card]').innerHTML = `<div style="font-size:14px;color:#6b7a73">${esc(opt.title || '사용법')} · ${i + 1}/${cards.length}</div>
        <div class="em">${c.emoji}</div><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p>
        <div class="fk-dots">${cards.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px">
          <button class="fk-btn ghost" data-k="prev">${i ? '◀ 앞으로' : '닫기'}</button>
          <button class="fk-btn" data-k="next">${i === cards.length - 1 ? '다 봤어요 👍' : '다음 ▶'}</button></div>
        ${opt.auto ? `<div class="fk-snooze"><button data-k="s7">7일 동안 안 보기</button><button data-k="s30">30일 동안 안 보기</button></div>
          <div style="font-size:13px;color:#8a968f;margin-top:8px">언제든 위쪽 ${esc(opt.icon || '❓')} 아이콘으로 다시 볼 수 있어요</div>` : ''}`;
      el.querySelector('[data-k=prev]').onclick = () => { if (i) { i--; draw(); } else done(); };
      el.querySelector('[data-k=next]').onclick = () => { if (i < cards.length - 1) { i++; draw(); } else done(); };
      if (opt.auto) {
        el.querySelector('[data-k=s7]').onclick = () => { snooze(opt.key, 7); close(); };
        el.querySelector('[data-k=s30]').onclick = () => { snooze(opt.key, 30); close(); };
      }
    };
    const done = () => { if (opt.auto) snooze(opt.key, 1); close(); }; // 저절로 뜬 걸 닫으면 오늘은 다시 안 뜸
    el.addEventListener('click', e => { if (e.target === el) done(); });
    open(el); draw();
  }
  /** 입장할 때: 안 보기 기간이 아니면 가이드를 띄움 */
  function autoGuide(opt) { if (!opt || !opt.key || seen(opt.key)) return false; guide(Object.assign({}, opt, { auto: true })); return true; }

  window.FamilyKit = { clock, timer, guide, autoGuide, snooze, seen, close, timerRunning, isOpen: () => !!root };
})();
