/* 每日固定：自己每天（或每週、隔幾天、每月）固定要做的事，例如保健食品。
 * 從飲食頁右上角打開，看今天要做什麼、打勾記錄。
 * 存在設定裡：routines = 項目清單；routineLog = { 日期: ['項目id|時段', …] }，只留最近 90 天。 */
(function () {
  const { $, $$, esc, icon, sheet, toast, confirmSheet } = W;
  const TIMES = ['早上', '中午', '晚上', '睡前'];
  const ANY = '不限時間';
  const FREQ = [['day', '每天'], ['week', '每週'], ['every', '隔幾天'], ['month', '每月']];
  const WEEK = [[1, '一'], [2, '二'], [3, '三'], [4, '四'], [5, '五'], [6, '六'], [0, '日']];
  const KEEP = 90;

  const st = () => W.S.data.settings || {};
  const items = () => st().routines || [];
  const log = () => st().routineLog || {};
  const slots = (r) => (r.times && r.times.length ? TIMES.filter((t) => r.times.includes(t)) : [ANY]);
  const doneOn = (day) => log()[day] || [];

  /** 這一天要不要做 */
  function due(r, day) {
    if (r.start && day < r.start) return false;
    const d = W.parseDate(day);
    if (r.freq === 'week') return (r.days || []).includes(d.getDay());
    if (r.freq === 'every') return W.daysBetween(r.start, day) % r.n === 0;
    if (r.freq === 'month') {
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      return d.getDate() === Math.min(r.dom, last); // 設 31 號時，小月算最後一天
    }
    return true;
  }
  function freqText(r) {
    if (r.freq === 'week') return '每週' + WEEK.filter(([v]) => (r.days || []).includes(v)).map(([, l]) => l).join('、');
    if (r.freq === 'every') return `每 ${r.n} 天一次`;
    if (r.freq === 'month') return `每月 ${r.dom} 號`;
    return '每天';
  }

  function toggle(day, key) {
    const l = Object.assign({}, log());
    const cur = l[day] || [];
    l[day] = cur.includes(key) ? cur.filter((x) => x !== key) : cur.concat(key);
    const from = W.addDays(W.today(), -KEEP);
    Object.keys(l).forEach((d) => { if (d < from || !l[d].length) delete l[d]; });
    return W.saveSettings({ routineLog: l });
  }

  function open(startDay) {
    let day = startDay && startDay <= W.today() ? startDay : W.today();
    sheet(`<div class="sheet-body rt">
        <div class="rt-h"><h3>每日固定</h3><button type="button" class="btn ghost sm" id="rtAdd">${icon('plus')}新增</button></div>
        <div id="rtBody"></div></div>`, (w) => {
      const draw = () => {
        const all = items(), today = W.today(), done = doneOn(day);
        const now = all.filter((r) => due(r, day)), rest = all.filter((r) => !due(r, day));
        const row = (r, t) => {
          const key = r.id + '|' + t, on = done.includes(key);
          return `<div class="rt-row${on ? ' on' : ''}"><button type="button" class="rt-main" data-key="${esc(key)}" aria-pressed="${on}">
              <i>${icon('check')}</i><span><b>${esc(r.name)}</b>${r.amount ? `<em>${esc(r.amount)}</em>` : ''}</span>${r.freq !== 'day' ? `<small>${freqText(r)}</small>` : ''}</button>
            <button type="button" class="x" data-edit="${esc(r.id)}" aria-label="修改${esc(r.name)}">${icon('edit')}</button></div>`;
        };
        const groups = TIMES.concat(ANY).map((t) => [t, now.filter((r) => slots(r).includes(t))]).filter(([, l]) => l.length);
        const total = W.sum(now, (r) => slots(r).length);
        const ok = W.sum(now, (r) => slots(r).filter((t) => done.includes(r.id + '|' + t)).length);
        $('#rtBody', w).innerHTML = !all.length
          ? `<p class="muted rt-empty">把每天固定要做的事記在這裡，例如保健食品、肌酸。<br>可以設定時段，也可以設定每天、每週或隔幾天一次。</p>`
          : `<div class="rt-day"><button type="button" data-go="-1" aria-label="前一天">${icon('back')}</button>
              <span><b>${W.relDay(day)}</b>${W.fmtDate(day, 'mdw')}${total ? `・${ok === total ? '全部完成' : `完成 ${ok} / ${total}`}` : ''}</span>
              <button type="button" data-go="1" aria-label="後一天" ${day >= today ? 'disabled' : ''}>${icon('chevron')}</button></div>
            ${groups.map(([t, l]) => `<h4>${t}</h4>${l.map((r) => row(r, t)).join('')}`).join('') || '<p class="muted rt-empty">這天沒有要做的項目</p>'}
            ${rest.length ? `<h4>這天不用做</h4>${rest.map((r) => `<div class="rt-row off"><div class="rt-main"><span><b>${esc(r.name)}</b>${r.amount ? `<em>${esc(r.amount)}</em>` : ''}</span><small>${freqText(r)}</small></div>
              <button type="button" class="x" data-edit="${esc(r.id)}" aria-label="修改${esc(r.name)}">${icon('edit')}</button></div>`).join('')}` : ''}`;
      };
      w.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.id === 'rtAdd') edit(null, draw);
        else if (b.dataset.go) { const d = W.addDays(day, +b.dataset.go); if (d <= W.today()) { day = d; draw(); } }
        else if (b.dataset.edit) edit(items().find((r) => r.id === b.dataset.edit), draw);
        else if (b.dataset.key) { if (await toggle(day, b.dataset.key)) draw(); }
      });
      draw();
    }, { tall: true });
  }

  function edit(r, onDone) {
    const today = W.today();
    const E = Object.assign({ name: '', amount: '', times: ['早上'], freq: 'day', days: [], n: 2, dom: W.parseDate(today).getDate(), start: today }, r ? JSON.parse(JSON.stringify(r)) : {});
    sheet(`<div class="sheet-body rt"><h3>${r ? '修改' : '新增'}固定項目</h3>
        <label class="field"><span>名稱</span><input name="rn" value="${esc(E.name)}" placeholder="例如：肌酸" autocomplete="off"></label>
        <label class="field"><span>份量（選填）</span><input name="ra" value="${esc(E.amount)}" placeholder="例如：5 g、1 顆" autocomplete="off"></label>
        <div class="field"><span>時段（可複選，都不選就是不限時間）</span><div class="chips wrap" id="rtTimes"></div></div>
        <div class="field"><span>多久一次</span><div class="chips wrap" id="rtFreq"></div></div>
        <div id="rtOpt"></div>
        <div class="btn-row">${r ? `<button type="button" class="btn ghost danger-text" data-a="del">${icon('trash')}刪除</button>` : ''}<button type="button" class="btn primary" data-a="save">儲存</button></div></div>`, (w, close) => {
      const chip = (on, attr, l) => `<button type="button" class="chip sm ${on ? 'on' : ''}" ${attr} aria-pressed="${!!on}">${l}</button>`;
      const draw = () => {
        $('#rtTimes', w).innerHTML = TIMES.map((t) => chip(E.times.includes(t), `data-t="${t}"`, t)).join('');
        $('#rtFreq', w).innerHTML = FREQ.map(([v, l]) => chip(E.freq === v, `data-fq="${v}"`, l)).join('');
        $('#rtOpt', w).innerHTML = E.freq === 'week' ? `<div class="field"><span>星期幾</span><div class="chips rt-week">${WEEK.map(([v, l]) => chip(E.days.includes(v), `data-wd="${v}"`, l)).join('')}</div></div>`
          : E.freq === 'every' ? `<div class="rt-two"><label class="field"><span>每幾天一次</span><input name="rnn" inputmode="numeric" value="${E.n}"></label><label class="field"><span>從哪天開始算</span><input type="date" name="rs" value="${E.start}"></label></div>`
          : E.freq === 'month' ? `<label class="field"><span>每月幾號</span><input name="rd" inputmode="numeric" value="${E.dom}"></label>` : '';
      };
      w.addEventListener('input', (e) => {
        const k = { rn: 'name', ra: 'amount', rnn: 'n', rs: 'start', rd: 'dom' }[e.target.name];
        if (k) E[k] = e.target.value;
      });
      w.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const flip = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : list.concat(v));
        if (b.dataset.t) { E.times = flip(E.times, b.dataset.t); draw(); }
        else if (b.dataset.fq) { E.freq = b.dataset.fq; draw(); }
        else if (b.dataset.wd != null) { E.days = flip(E.days, +b.dataset.wd); draw(); }
        else if (b.dataset.a === 'del') {
          if (!(await confirmSheet(`刪除「${r.name}」？`, '以後不會再出現在每日固定裡。', '刪除', true))) return;
          if (await W.saveSettings({ routines: items().filter((x) => x.id !== r.id) })) { toast('已刪除'); close(); onDone(); }
        } else if (b.dataset.a === 'save') {
          const rec = { id: r ? r.id : Date.now().toString(36), name: E.name.trim(), amount: E.amount.trim(), times: E.times, freq: E.freq };
          if (!rec.name) { toast('請填名稱', 'err'); return; }
          if (E.freq === 'week') { rec.days = E.days; if (!E.days.length) { toast('請選星期幾', 'err'); return; } }
          if (E.freq === 'every') {
            rec.n = Math.round(+E.n); rec.start = E.start;
            if (!(rec.n >= 2 && rec.n <= 365)) { toast('幾天一次請填 2–365', 'err'); return; }
            if (!rec.start) { toast('請選開始日期', 'err'); return; }
          }
          if (E.freq === 'month') { rec.dom = Math.round(+E.dom); if (!(rec.dom >= 1 && rec.dom <= 31)) { toast('請填 1–31 號', 'err'); return; } }
          if (await W.saveSettings({ routines: r ? items().map((x) => (x.id === r.id ? rec : x)) : items().concat(rec) })) { toast('已儲存', 'ok'); close(); onDone(); }
        }
      });
      draw();
    });
  }

  W.Routine = { open, due, freqText };
})();
