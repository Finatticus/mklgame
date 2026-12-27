/* 組間休息計時：記錄訓練頁底部的倒數條。
 * 以「結束的時刻」計算，切到別的 App 再回來時間仍然正確；倒數中盡量讓螢幕保持亮著（鎖屏後網頁不能發聲）。 */
(function () {
  const { icon, LS } = W;
  const KEY = 'wo.rest', SEC = 'wo.restSec', SND = 'wo.restSound';
  const MIN = 15, MAX = 600, KEEP = 60; // KEEP：時間到之後再顯示幾秒
  const PAGE = /^#\/training\/(new|edit\/)/;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const clamp = (s) => Math.min(MAX, Math.max(MIN, s));
  const secs = () => clamp(+LS.get(SEC, 90) || 90);

  let st = LS.get(KEY, null); // { end: 毫秒, dur: 秒, rang }
  let bar = null, tick = null, ctx = null, lock = null;

  /* ---------- 聲音：iPhone 要在點按的當下先啟用 ----------
   * 預設關閉：在 iPhone 上啟用聲音可能會中斷正在播放的音樂。沒打開時完全不建立 AudioContext；
   * 打開時也只在倒數期間保留，響完或結束就關掉。 */
  const soundOn = () => LS.get(SND, false) === true;
  function closeAudio() { if (ctx) { ctx.close().catch(() => {}); ctx = null; } }
  function unlock() {
    if (!soundOn()) return;
    try {
      // 跟正在播放的音樂混音，不要把它停掉
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch (e) { ctx = null; }
  }
  function ring() {
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    if (!ctx || ctx.state !== 'running') return;
    [0, 0.25, 0.5].forEach((at, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.frequency.value = i === 2 ? 1175 : 880;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + 0.22);
    });
    setTimeout(() => { if (!st || st.rang) closeAudio(); }, 1500);
  }

  /* ---------- 螢幕保持亮著 ---------- */
  async function keepAwake() {
    if (!navigator.wakeLock || lock || document.hidden) return;
    try {
      const l = await navigator.wakeLock.request('screen');
      if (!st || st.rang) { l.release(); return; }
      lock = l;
      l.addEventListener('release', () => { if (lock === l) lock = null; });
    } catch (e) { /* 省電模式等情況會被拒絕，計時照常 */ }
  }
  function letSleep() { if (lock) { lock.release().catch(() => {}); lock = null; } }

  /* ---------- 畫面 ---------- */
  function build() {
    bar = document.createElement('div');
    bar.id = 'restBar';
    bar.innerHTML = `<i class="rb-fill"></i><div class="rb-t" role="timer">${icon('clock')}<span></span><b></b></div>
      <button type="button" data-r="snd"></button><button type="button" data-r="-15" aria-label="減少 15 秒">−15</button><button type="button" data-r="15" aria-label="增加 15 秒">+15</button>
      <button type="button" data-r="x" aria-label="結束休息">${icon('close')}</button>`;
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.r === 'x') stop();
      else if (b.dataset.r === 'snd') {
        LS.set(SND, !soundOn());
        if (soundOn()) { unlock(); W.toast('提示音已開，可能會中斷正在播放的音樂'); } else { closeAudio(); W.toast('提示音已關'); }
        draw();
      } else adjust(+b.dataset.r);
    });
    document.body.appendChild(bar);
  }
  function draw() {
    const left = st ? Math.ceil((st.end - Date.now()) / 1000) : 0;
    if (st && left <= -KEEP) { stop(); return; }
    if (st && left <= 0 && !st.rang) {
      st.rang = true;
      LS.set(KEY, st);
      letSleep();
      if (left > -3) ring(); else closeAudio(); // 離開很久才回來就不補響
    }
    const show = !!st && PAGE.test(location.hash);
    document.body.classList.toggle('resting', show);
    if (!show) { if (bar) bar.hidden = true; return; }
    if (!bar) build();
    const done = left <= 0;
    bar.hidden = false;
    bar.classList.toggle('done', done);
    bar.querySelector('.rb-t span').textContent = done ? '休息結束，下一組' : '休息';
    bar.querySelector('.rb-t b').textContent = done ? (left < 0 ? '+' + fmt(-left) : '') : fmt(left);
    bar.querySelector('.rb-fill').style.width = done ? '100%' : Math.min(100, (left / st.dur) * 100) + '%';
    const sb = bar.querySelector('[data-r=snd]'), on = String(soundOn());
    if (sb.dataset.on !== on) { sb.dataset.on = on; sb.innerHTML = icon(soundOn() ? 'bell' : 'bellOff'); sb.setAttribute('aria-label', soundOn() ? '關閉提示音' : '開啟提示音'); }
    sb.hidden = done;
    bar.querySelectorAll('[data-r="15"],[data-r="-15"]').forEach((b) => (b.hidden = done));
  }
  function run() {
    clearInterval(tick);
    tick = st ? setInterval(draw, 250) : null;
    draw();
  }

  function start() {
    unlock();
    const dur = secs();
    st = { end: Date.now() + dur * 1000, dur, rang: false };
    LS.set(KEY, st);
    run();
    keepAwake();
  }
  /** 調整這次的時間，也記住當作下次的休息長度 */
  function adjust(d) {
    if (!st) return;
    const dur = clamp(st.dur + d);
    st.end += (dur - st.dur) * 1000;
    st.dur = dur;
    LS.set(SEC, dur);
    LS.set(KEY, st);
    label();
    draw();
  }
  function stop() {
    st = null;
    LS.del(KEY);
    letSleep();
    closeAudio();
    run();
  }
  const label = () => document.querySelectorAll('[data-rest] span').forEach((s) => (s.textContent = fmt(secs())));

  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !st) return;
    draw();
    if (st && !st.rang) { keepAwake(); if (soundOn() && ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }
  });
  window.addEventListener('hashchange', draw);
  // 重新開啟 App 後倒數還在跑：下一次點按時重新啟用聲音
  document.addEventListener('click', () => { if (soundOn() && st && !st.rang && (!ctx || ctx.state !== 'running')) unlock(); });
  if (st) run();

  W.Rest = {
    start, stop,
    button: () => `<button type="button" class="btn ghost sm rest-btn" data-rest aria-label="開始組間休息計時">${icon('clock')}<span>${fmt(secs())}</span></button>`,
  };
})();
