/* 登入、我的、新增選單、啟動 */
(function () {
  const { $, $$, esc, has, icon, toast, sheet, confirmSheet, call, act, isDemo, apiUrl, LS } = W;

  /* =========================================================
   * 登入 / 註冊
   * ========================================================= */
  function viewLogin() {
    return `<div class="auth">
      <div class="auth-top">
        <div class="brand-mark">${brandSvg()}</div>
        <h1 class="auth-title">Workout</h1>
        <p class="auth-sub">身體數據・訓練・教練課・飲食，一個地方記錄</p>
      </div>
      <div class="auth-card card">
        <div class="seg" role="tablist">
          <button class="on" data-mode="login">登入</button>
          <button data-mode="register">註冊</button>
        </div>
        <form id="authForm" autocomplete="on">
          <label class="field"><span>帳號</span>
            <input name="account" autocomplete="username" autocapitalize="off" spellcheck="false" required minlength="3"></label>
          <label class="field"><span>密碼</span>
            <input name="password" type="password" autocomplete="current-password" required minlength="4"></label>
          <button class="btn primary block" type="submit">登入</button>
        </form>
        <div id="authMsg"></div>
      </div>
      ${isDemo() ? `<p class="auth-foot">目前為<b>示範模式</b>（尚未連接後端），資料只存在此裝置。</p>` : ''}
    </div>`;
  }
  viewLogin.mount = (v) => {
    let mode = 'login';
    const form = $('#authForm', v);
    const msg = $('#authMsg', v);
    $$('.seg button', v).forEach((b) => (b.onclick = () => {
      mode = b.dataset.mode;
      $$('.seg button', v).forEach((x) => x.classList.toggle('on', x === b));
      $('button[type=submit]', form).textContent = mode === 'login' ? '登入' : '建立帳號';
      form.password.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
      msg.innerHTML = '';
    }));
    form.onsubmit = async (e) => {
      e.preventDefault();
      const account = form.account.value.trim();
      const password = form.password.value;
      const btn = $('button[type=submit]', form);
      btn.disabled = true;
      msg.innerHTML = '';
      try {
        if (mode === 'register') {
          await call('register', { account, password });
          msg.innerHTML = isDemo()
            ? `<div class="notice ok">${icon('check')}<div><b>註冊成功</b><br>示範模式自動通過審核，可以直接登入。</div></div>`
            : `<div class="notice">${icon('check')}<div><b>註冊成功，等待審核</b><br>到 Google Sheets 的 <code>account</code> 工作頁，在該帳號的 C 欄輸入 <code>V</code> 後即可登入。</div></div>`;
          $$('.seg button', v)[0].click();
          form.account.value = account;
          form.password.value = '';
        } else {
          const data = await call('login', { account, password });
          W.login({ account: data.account, token: data.token });
          location.hash = '#/home';
        }
      } catch (err) {
        const pending = err.code === 'PENDING';
        msg.innerHTML = `<div class="notice ${pending ? '' : 'err'}">${icon(pending ? 'calendar' : 'warn')}<div>${esc(err.message)}${pending ? '<br><span class="muted">請到 Google Sheets 的 account 工作頁 C 欄輸入 V</span>' : ''}</div></div>`;
      } finally {
        btn.disabled = false;
      }
    };
  };

  function brandSvg() {
    return `<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="var(--ink)"/>
      <path d="M12 18v12M16.5 14.5v19M31.5 14.5v19M36 18v12M16.5 24h15" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/></svg>`;
  }

  /* =========================================================
   * 我的
   * ========================================================= */
  function viewMe() {
    const st = W.S.data.settings || {};
    const d = W.S.data;
    const ib = W.latestInbody();
    return W.pageHead('我的', '帳號與設定', { back: '#/home' }) + `
      <div class="card me">
        <div class="avatar">${esc((W.S.session.account || '?').slice(0, 1).toUpperCase())}</div>
        <div><b>${esc(W.S.session.account)}</b><span class="muted sm">${isDemo() ? '示範模式・資料存在此裝置' : '已連線 Google Sheets'}</span></div>
      </div>
      <div class="sec-head"><h2>個人設定</h2></div>
      <div class="card form-card">
        <div class="frow"><label>目標體重<small>kg</small></label><input class="inp num w90" inputmode="decimal" id="stTarget" value="${has(st.targetWeight) ? st.targetWeight : ''}" placeholder="${ib && has(ib.target_weight) ? ib.target_weight : '–'}"></div>
        <div class="frow"><label>常去的健身房</label><input class="inp" id="stGym" value="${esc(st.gym || '')}" placeholder="健身工廠"></div>
        <p class="hint">目標體重留空會用最近一次 InBody 的目標體重。營養目標在「飲食」頁設定，教練課堂數在「教練課」頁設定。</p>
        <button class="btn ghost sm" id="stSave">${icon('check')}儲存設定</button>
      </div>
      <div class="sec-head"><h2>用餐提醒</h2></div>
      ${reminderCard()}
      <div class="sec-head"><h2>資料</h2></div>
      <div class="card list-card">
        <button class="act" id="syncBtn"><span class="act-ic">${icon('refresh')}</span><div><b>重新同步</b><span>InBody ${d.inbody.length}・體重 ${d.weight.length}・訓練 ${d.workout.length}・飲食 ${d.food.length}</span></div></button>
        <button class="act" id="csvBtn"><span class="act-ic">${icon('download')}</span><div><b>匯出 InBody CSV</b><span>${d.inbody.length} 筆</span></div></button>
      </div>
      <div class="sec-head"><h2>AI 用量</h2></div>
      <div class="card ai-card" id="aiCard"><p class="muted sm">讀取中…</p></div>
      <div class="card list-card">
        <button class="act" id="logoutBtn"><span class="act-ic">${icon('logout')}</span><div><b>登出</b></div></button>
      </div>
      <p class="center"><button type="button" class="link-btn" id="verBtn">${icon('refresh')}Workout v${esc(window.APP_CONFIG.VERSION)}・檢查更新</button></p>
      <div class="foot-space"></div>`;
  }
  /* ---------------- 推播提醒 ---------------- */
  const MEAL_TIMES = [['早餐', '9:00'], ['午餐', '13:00'], ['晚餐', '19:00'], ['週回顧', '週日 21:00']];
  function pushEnv() {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    return { ios, standalone, supported, perm: supported ? Notification.permission : 'unsupported' };
  }
  function reminderCard() {
    const env = pushEnv();
    const st = LS.get('wo.push', null);
    const meals = (st && st.meals) || ['早餐', '午餐', '晚餐', '週回顧'];
    let status = '', ok = false;
    if (env.ios && !env.standalone) status = 'iPhone 需要先用 Safari「分享 → 加入主畫面」，再從主畫面開啟 App 才能開啟提醒。';
    else if (!env.supported) status = '這個瀏覽器不支援推播通知。';
    else if (env.perm === 'denied') status = '通知權限被拒絕了，請到手機「設定 → 通知 → Workout」打開。';
    else if (st && st.endpoint && env.perm === 'granted') { status = '已開啟。當天那一餐已經記錄的話就不會提醒。'; ok = true; }
    else status = '每天固定時間提醒，當天那一餐已記錄就不會跳出來。';
    const canOn = env.supported && env.perm !== 'denied' && !(env.ios && !env.standalone);
    return `<div class="card form-card tone-food remind">
      <div class="remind-meals">${MEAL_TIMES.map(([m, t]) => `<button type="button" class="chip ${meals.includes(m) ? 'on' : ''}" data-meal="${m}"><b>${m}</b> ${t}</button>`).join('')}</div>
      <p class="hint ${ok ? 'good' : ''}">${status}</p>
      <div class="btn-row">${ok
        ? `<button class="btn ghost sm" id="pushTest">${icon('sparkle')}傳送測試</button><button class="btn ghost sm" id="pushSave">${icon('check')}更新時段</button><button class="btn ghost sm danger-text" id="pushOff">關閉</button>`
        : `<button class="btn primary sm" id="pushOn" ${canOn ? '' : 'disabled'}>${icon('check')}開啟提醒</button>`}</div>
    </div>`;
  }
  const b64uToBytes = (s) => {
    const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
    return Uint8Array.from(b, (c) => c.charCodeAt(0));
  };
  function bindReminder(v) {
    const sel = () => $$('.remind-meals .chip.on', v).map((b) => b.dataset.meal);
    $$('.remind-meals .chip', v).forEach((b) => (b.onclick = () => b.classList.toggle('on')));
    const rerender = () => { W.render.keepScroll = true; W.render(); };
    const on = $('#pushOn', v);
    if (on) on.onclick = async () => {
      const meals = sel();
      if (!meals.length) { toast('至少選一餐', 'err'); return; }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { toast('沒有取得通知權限', 'err'); rerender(); return; }
      const res = await act('開啟中…', async () => {
        const reg = await navigator.serviceWorker.ready;
        const { publicKey } = await call('push.key');
        let sub = await reg.pushManager.getSubscription();
        if (sub) await sub.unsubscribe();
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(publicKey) });
        await call('push.subscribe', { sub: sub.toJSON(), meals: meals.join(','), ua: navigator.userAgent });
        return sub.endpoint;
      });
      if (res) { LS.set('wo.push', { endpoint: res, meals }); toast('提醒已開啟', 'ok'); }
      rerender();
    };
    const save = $('#pushSave', v);
    if (save) save.onclick = async () => {
      const st = LS.get('wo.push', {});
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) { LS.del('wo.push'); rerender(); return; }
      const meals = sel();
      if (await act('更新中…', () => call('push.subscribe', { sub: sub.toJSON(), meals: meals.join(','), ua: navigator.userAgent }))) {
        LS.set('wo.push', Object.assign(st, { meals }));
        toast('已更新', 'ok');
      }
    };
    const test = $('#pushTest', v);
    if (test) test.onclick = async () => {
      const st = LS.get('wo.push', {});
      if (await act('傳送中…', () => call('push.test', { endpoint: st.endpoint }))) toast('已送出，幾秒內會收到通知', 'ok');
    };
    const off = $('#pushOff', v);
    if (off) off.onclick = async () => {
      const st = LS.get('wo.push', {});
      try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) { /* 忽略 */ }
      await act('關閉中…', () => call('push.unsubscribe', { endpoint: st.endpoint }));
      LS.del('wo.push');
      toast('提醒已關閉');
      rerender();
    };
  }

  viewMe.mount = (v) => {
    bindReminder(v);
    $('#logoutBtn', v).onclick = async () => { if (await confirmSheet('登出？', '下次需要重新輸入帳號密碼。', '登出')) W.logout(); };
    $('#syncBtn', v).onclick = async () => {
      if (await act('同步中…', () => W.sync().then(() => true))) { toast('已同步', 'ok'); W.render.keepScroll = true; W.render(); }
    };
    $('#csvBtn', v).onclick = exportCsv;
    $('#verBtn', v).onclick = () => checkUpdate(true);
    $('#stSave', v).onclick = async () => {
      const tv = $('#stTarget', v).value.trim();
      if (await W.saveSettings({ targetWeight: tv === '' ? '' : +tv, gym: $('#stGym', v).value.trim() })) toast('已儲存', 'ok');
    };
    loadAiStatus($('#aiCard', v));
  };

  /** 「我的」頁：目前用哪個 AI、本月估計花費 */
  async function loadAiStatus(box) {
    let s;
    try {
      s = await call('ai.status');
    } catch (e) {
      if (!document.body.contains(box)) return;
      box.innerHTML = `<p class="muted sm">${e.code === 'UNKNOWN_ACTION'
        ? '後端還是舊版，請把新的 Code.gs 貼到 Apps Script，再用「管理部署作業 → 編輯 → 新版本」部署。'
        : '讀取失敗：' + esc(e.message)}</p>`;
      return;
    }
    if (!document.body.contains(box)) return;
    const u = s.usage || {};
    const usd = u.usd || 0;
    const fmtUsd = usd < 0.01 && usd > 0 ? '< $0.01' : '$' + usd.toFixed(2);
    const from = String(s.from || '').slice(5).replace('-', '/');
    const tok = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n || 0));
    box.innerHTML = s.provider ? `
      <div class="ai-row"><span>目前使用</span><b>${esc(s.provider)}<small>${esc(s.model)}</small></b></div>
      ${s.backup ? `<div class="ai-row"><span>備援</span><b>${esc(s.backup)}<small>Claude 失敗時自動改用</small></b></div>` : ''}
      <div class="ai-row"><span>本月花費<small>${esc(from)} 起・估計</small></span><b class="ai-usd">${fmtUsd}</b></div>
      <div class="ai-row"><span>使用次數</span><b>${u.claude || 0} 次 Claude${u.gemini ? `・${u.gemini} 次 Gemini（免費）` : ''}<small>輸入 ${tok(u.inTok)}・輸出 ${tok(u.outTok)} token</small></b></div>
      ${s.last ? `<div class="ai-row"><span>上次使用</span><b>${esc(s.last.provider)}<small>${esc(s.last.time || '')}</small></b></div>` : ''}
      <p class="hint">金額依 token 數和官方定價估算，只算這個 App 的用量；實際扣款以 Claude Console 的 Usage 為準。</p>`
      : '<p class="muted sm">後端還沒有設定 AI 金鑰（ANTHROPIC_API_KEY 或 GEMINI_API_KEY）。</p>';
  }

  function exportCsv() {
    const recs = W.S.data.inbody;
    if (!recs.length) { toast('沒有資料'); return; }
    const keys = window.SCHEMA.allKeys();
    const lines = [keys.join(',')].concat(recs.map((r) => keys.map((k) => {
      const v = r[k] ?? '';
      return /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;
    }).join(',')));
    const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `inbody_${W.S.session.account}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ---------------- 新增選單 ---------------- */
  function openAddSheet() {
    const opts = [
      ['scale', '記錄體重', '每天一筆，同天覆蓋', 'weight'],
      ['food', '記錄飲食', '搜尋・AI・手動', '#/food/new'],
      ['dumbbell', '記錄訓練', '動作・重量・次數', '#/training/new'],
      ['whistle', '記錄教練課', '訓練＋教練重點', '#/training/new?coach=1'],
      ['camera', 'InBody 拍照', 'AI 讀取後核對', '#/inbody/scan'],
      ['edit', 'InBody 手動', '逐欄填寫', '#/inbody/new'],
    ];
    sheet(`<div class="sheet-body"><h3>新增</h3><div class="add-grid">${opts.map(([ic, t, d, h]) =>
      `<a class="add-op" ${h.startsWith('#') ? `href="${h}"` : `data-op="${h}" role="button"`}><span class="act-ic">${icon(ic)}</span><b>${t}</b><span>${d}</span></a>`).join('')}</div></div>`,
    (w, close) => {
      $$('a', w).forEach((a) => a.addEventListener('click', () => {
        close();
        if (a.dataset.op === 'weight') setTimeout(() => W.openWeightSheet(), 280);
      }));
    });
  }
  W.openAddSheet = openAddSheet;

  W.route(/^#\/login$/, viewLogin, { tab: false });
  W.route(/^#\/me$/, viewMe, { tab: false });

  /** 像原生 App 一樣：不能雙擊放大、不能兩指縮放（InBody 照片核對區除外） */
  function lockZoom() {
    const allow = (e) => e.target && e.target.closest && e.target.closest('.photo-panel');
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) =>
      document.addEventListener(ev, (e) => { if (!allow(e)) e.preventDefault(); }, { passive: false }));
    document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && !allow(e)) e.preventDefault(); }, { passive: false });
    // 雙擊放大由 CSS touch-action: manipulation 處理（不會吃掉快速連點）
  }

  /* ---------------- 自動更新 ----------------
   * iPhone 從背景切回來不會重新載入，所以開啟和切回來時都看一下線上版本；
   * 有新版就在不打斷使用者的時候重新載入（填表、視窗開著、還有資料沒上傳時先等）。 */
  const TRIED = 'wo.updTried';
  let newVer = '', lastCheck = 0;
  const canReload = () => /^#\/(home|food|balance|weight|inbody|training|coach|review|kb|me)(\?|$)/.test(location.hash)
    && !$('.sheet-wrap') && !document.body.classList.contains('chat-open') && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')
    && !(W.S.session && W.LS.get('wo.queue.' + W.S.session.account, []).length);
  function applyUpdate(force) {
    if (!newVer || (!force && !canReload())) return;
    try {
      // 同一版只自動重載一次，避免線上檔案還沒同步完時一直重載
      if (!force && sessionStorage.getItem(TRIED) === newVer) return;
      sessionStorage.setItem(TRIED, newVer);
    } catch (e) { if (!force) return; }
    location.reload();
  }
  async function checkUpdate(manual) {
    if (!manual && Date.now() - lastCheck < 30000) return applyUpdate();
    lastCheck = Date.now();
    try {
      const res = await fetch('js/config.js?t=' + Date.now(), { cache: 'no-store' });
      const m = res.ok && (await res.text()).match(/VERSION:\s*'([\d.]+)'/);
      if (!m) throw new Error('version');
      newVer = m[1] !== window.APP_CONFIG.VERSION ? m[1] : '';
      if (manual && !newVer) toast('已經是最新版', 'ok');
      applyUpdate(manual);
    } catch (e) { if (manual) toast('現在連不上，等一下再試', 'err'); }
  }

  function boot() {
    lockZoom();
    $('#tabAdd').onclick = (e) => { e.preventDefault(); openAddSheet(); };
    window.addEventListener('hashchange', () => W.render());
    W.render();
    W.updateBanner();
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    window.addEventListener('hashchange', () => setTimeout(applyUpdate, 400));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(checkUpdate, 1200); });
    setTimeout(checkUpdate, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
