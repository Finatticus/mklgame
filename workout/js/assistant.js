/* AI 助理：身體／訓練／飲食三個區塊右下角的小對話視窗。
 * 每次提問時把該區塊的紀錄整理成文字一起送出（其他區塊只附重點），由後端 ai.chat 回答。 */
(function () {
  const { $, $$, esc, has, num, signed, icon, toast, call, LS } = W;
  const n = (v) => (has(v) && !isNaN(+v) ? +v : 0);
  const r0 = (v) => Math.round(n(v));
  const clip = (s, len) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > len ? t.slice(0, len) + '…' : t; };
  const dayName = (d) => `${W.fmtDate(d, 'sw')}${d === W.today() ? ' 今天' : d === W.addDays(W.today(), -1) ? ' 昨天' : ''}`;

  /* =========================================================
   * 給 AI 的資料
   * ========================================================= */
  function currentWeight() {
    const ws = W.weightSeries();
    const ib = W.latestInbody();
    return ws.length ? ws[ws.length - 1].value : ib && ib.weight;
  }
  const avgWeight = (end, days = 7) => {
    const l = W.weightSeries().filter((p) => p.date <= end && W.daysBetween(p.date, end) < days);
    return l.length ? W.sum(l, (p) => p.value) / l.length : null;
  };
  /** 近幾天（不含今天）有記錄飲食的日子 */
  const loggedDays = (count) => Array.from({ length: count }, (_, i) => W.addDays(W.today(), -1 - i)).map((d) => Object.assign({ date: d }, W.F.dayTotals(d))).filter((x) => x.count);

  /** 每日消耗與減脂建議攝取：App 先算好，避免 AI 每次算出不同數字 */
  function energy() {
    const t = W.today();
    const b = W.T.bodyAt(t);
    if (!b.bmr) return null;
    const base = b.bmr * W.F.neat();
    const past = Array.from({ length: 14 }, (_, i) => W.F.dayBalance(W.addDays(t, -1 - i))).filter(Boolean);
    const exAvg = past.length ? W.sum(past, (x) => x.ex) / past.length : 0;
    const out = base + exAvg;
    return { bmr: b.bmr, base, exAvg, out, exToday: (W.F.dayBalance(t) || {}).ex || 0, cut: Math.max(b.male ? 1500 : 1200, Math.round((out - 500) / 50) * 50) };
  }
  const goalOf = () => {
    const w = currentWeight(), tw = W.targetWeight();
    return w && tw && w < tw - 0.5 ? '增肌增重' : w && tw && Math.abs(w - tw) <= 0.5 ? '維持體重、繼續降體脂' : '減脂、減重，保住肌肉';
  };

  function profileText() {
    const b = W.T.bodyAt(W.today());
    const ib = W.latestInbody();
    const tw = W.targetWeight();
    const l = [`今天日期：${W.today()}（週${W.WD[new Date().getDay()]}）`, `目標：${goalOf()}`];
    const who = [b.age ? `${b.age} 歲` : '', ib && ib.sex ? ib.sex : '', ib && ib.height ? `${ib.height} cm` : ''].filter(Boolean);
    if (who.length) l.push('基本資料：' + who.join('、'));
    if (b.bw) l.push(`目前體重 ${num(b.bw, 1)} kg${tw ? `，目標 ${num(tw, 1)} kg` : ''}${b.pbf ? `；體脂率約 ${num(b.pbf, 1)}%、除脂體重約 ${num(b.ffm, 1)} kg${ib && has(ib.ffm) ? '（由最近一次 InBody 推估）' : '（沒有 InBody，用 BMI 粗估）'}` : ''}`);
    const e = energy();
    if (e) l.push(`估計每日消耗約 ${r0(e.out)} kcal（基礎代謝 ${r0(e.bmr)} × 日常活動 ${W.F.neat()} ＋ 近 14 天運動平均 ${r0(e.exAvg)}）`);
    return l;
  }

  const macro = (t) => `${r0(t.kcal)} kcal、蛋白質 ${r0(t.protein)}g、碳水 ${r0(t.carb)}g、脂肪 ${r0(t.fat)}g、纖維 ${r0(t.fiber)}g`;

  /* ---------- 飲食 ---------- */
  function foodBudget() {
    const tg = W.nutritionTargets();
    const e = energy();
    const tot = W.F.dayTotals(W.today());
    const cutting = goalOf().startsWith('減脂');
    // 沒有自訂目標時，App 的目標是 InBody 建議值（偏維持體重），減脂改用「消耗 − 500」
    const useCut = cutting && e && !tg.custom;
    const kcal = useCut ? Math.min(e.cut, tg.kcal) : tg.kcal;
    return { kcal, useCut, tg, tot, left: kcal - tot.kcal, leftP: tg.protein - tot.protein, leftF: tg.fiber - tot.fiber };
  }
  function foodText() {
    const t = W.today();
    const b = foodBudget();
    const l = ['【飲食】',
      b.useCut ? `每日建議攝取：${b.kcal} kcal（估計消耗減 500；使用者沒有自訂熱量目標，App 顯示的 ${b.tg.kcal} 是 InBody 建議值，偏維持體重）` : `每日熱量目標：${b.kcal} kcal${b.tg.custom ? '（使用者自訂）' : ''}`,
      `每日蛋白質目標 ${b.tg.protein}g、纖維 ${b.tg.fiber}g`];
    const entry = (f) => {
      const items = (f.items || []).map((i) => `${clip(i.name, 30)}${i.amount ? `（${clip(i.amount, 24)}）` : ''} ${r0(i.kcal)}kcal/P${r0(i.protein)}`).join('；');
      const note = clip(String(f.note || '').replace(/【AI 建議】[\s\S]*$/, ''), 80);
      return `- ${f.meal || ''}${f.time ? ' ' + f.time : ''}：${items || clip(f.title, 40)}｜小計 ${macro(f)}${note ? `｜備註：${note}` : ''}`;
    };
    const today = W.F.dayEntries(t);
    l.push(`今天已記錄 ${today.length} 筆：`);
    l.push(...(today.length ? today.map(entry) : ['- 還沒有紀錄']));
    if (today.length) l.push(`今天合計：${macro(b.tot)}`);
    const over = (v, u) => (v >= 0 ? `還剩 ${r0(v)}${u}` : `已超過 ${r0(-v)}${u}`);
    l.push(`今天的熱量${over(b.left, ' kcal')}；蛋白質${b.leftP > 0 ? `還差 ${r0(b.leftP)}g` : '已達標'}；纖維${b.leftF > 0 ? `還差 ${r0(b.leftF)}g` : '已達標'}`);
    const days = loggedDays(14);
    if (days.length) {
      const d7 = days.filter((x) => W.daysBetween(x.date, t) <= 7);
      if (d7.length) l.push(`近 7 天（不含今天）有記錄 ${d7.length} 天，平均 ${r0(W.sum(d7, (x) => x.kcal) / d7.length)} kcal、蛋白質 ${r0(W.sum(d7, (x) => x.protein) / d7.length)}g`);
      l.push('最近兩週每天吃的：');
      days.forEach((x) => l.push(`- ${dayName(x.date)}：${r0(x.kcal)} kcal、P${r0(x.protein)} C${r0(x.carb)} F${r0(x.fat)}｜${W.F.dayEntries(x.date).map((f) => `${f.meal || ''} ${clip(f.title || (f.items || []).map((i) => i.name).join('、'), 36)}`).join('；')}`));
    }
    return l;
  }
  function foodBrief() {
    const b = foodBudget();
    const d7 = loggedDays(7);
    return ['【飲食重點】', `今天目前 ${W.F.dayTotals(W.today()).count ? macro(b.tot) : '還沒記錄'}；每日${b.useCut ? '建議攝取' : '目標'} ${b.kcal} kcal、蛋白質 ${b.tg.protein}g`,
      d7.length ? `近 7 天有記錄 ${d7.length} 天，平均 ${r0(W.sum(d7, (x) => x.kcal) / d7.length)} kcal、蛋白質 ${r0(W.sum(d7, (x) => x.protein) / d7.length)}g` : '近 7 天沒有飲食紀錄'];
  }

  /* ---------- 訓練 ---------- */
  const PARTS = ['胸', '背', '肩', '腿', '臀', '手臂', '核心'];
  const catOf = (e) => e.cat || W.T.exInfo(e.name).c;
  const realSets = (e) => (e.sets || []).filter(W.T.setFilled);
  /** 有實際內容的動作：排除預填但還沒做的空組 */
  const doneEx = (w) => (w.exercises || []).filter((e) => realSets(e).length);
  const past = () => W.S.data.workout.filter((w) => w.date <= W.today());
  const partSets = (from, to) => {
    const m = {};
    past().filter((w) => w.date >= from && w.date <= to).forEach((w) => doneEx(w).forEach((e) => { const c = catOf(e); m[c] = (m[c] || 0) + realSets(e).length; }));
    return m;
  };
  function lastTrained(part) {
    const l = past().filter((w) => doneEx(w).some((e) => catOf(e) === part));
    return l.length ? l[l.length - 1].date : null;
  }
  const cardioMin = (from, to) => W.sum(past().filter((w) => w.date >= from && w.date <= to), (w) => W.sum(doneEx(w).filter((e) => W.T.kindOf(e) === 'c'), (e) => W.sum(e.sets, (s) => n(s.m))));
  function trainText() {
    const t = W.today(), ws = W.weekStart(t), d7 = W.addDays(t, -6);
    const l = ['【訓練】'];
    const all = past();
    if (!all.length) return l.concat(['還沒有訓練紀錄']);
    const wk = W.T.weekStats(ws);
    l.push(`本週（週一起）訓練 ${wk.count} 次、${r0(wk.minutes)} 分鐘；今天${all.some((w) => w.date === t) ? '已有訓練紀錄' : '還沒有訓練紀錄'}`);
    const a = partSets(ws, t), b = partSets(d7, t);
    l.push('各部位狀況（動作只算在主要部位，複合動作帶到的部位沒有另外計）：');
    PARTS.forEach((p) => {
      const d = lastTrained(p);
      l.push(`- ${p}：${d ? `上次 ${W.fmtDate(d, 'sw')}，${W.relDay(d)}` : '沒有練過的紀錄'}；本週 ${a[p] || 0} 組、近 7 天 ${b[p] || 0} 組`);
    });
    l.push(`有氧與其他運動：本週 ${r0(cardioMin(ws, t))} 分鐘、近 7 天 ${r0(cardioMin(d7, t))} 分鐘`);
    const recent = all.filter((w) => w.date >= W.addDays(t, -20)).slice(-12).reverse();
    if (recent.length) l.push('最近三週的訓練（新到舊）：');
    recent.forEach((w) => {
      const bn = W.T.burn(w);
      l.push(`- ${dayName(w.date)} ${clip(w.title, 24)}${w.isCoach === 'V' ? '（教練課）' : ''}${has(w.rpe) && n(w.rpe) ? `，RPE ${w.rpe}` : ''}${bn ? `，約 ${bn.minutes} 分、淨消耗 ${r0(bn.net)} kcal` : ''}${w.note ? `，備註：${clip(w.note, 80)}` : ''}`);
      doneEx(w).forEach((e) => l.push(`  ・[${catOf(e)}] ${e.name}：${realSets(e).map((s) => W.T.setStr(s, W.T.kindOf(e))).join('、')}${e.note ? `（${clip(e.note, 50)}）` : ''}`));
    });
    // 三週以前做過的動作：只留最後一次成績，讓 AI 建議重量時有依據
    const seen = new Set(recent.flatMap((w) => doneEx(w).map((e) => e.name)));
    const older = [];
    all.slice().reverse().forEach((w) => doneEx(w).forEach((e) => {
      if (seen.has(e.name) || older.length >= 20) return;
      seen.add(e.name);
      older.push(`${e.name} ${W.T.setStr(realSets(e)[realSets(e).length - 1], W.T.kindOf(e))}（${W.fmtDate(w.date, 'short')}）`);
    }));
    if (older.length) l.push('更早做過的動作（最後一次成績）：' + older.join('；'));
    const coach = W.T.coachSessions().filter((w) => w.date <= t).slice(-3).reverse();
    coach.forEach((w) => {
      const c = (w.cues || []).filter((x) => x.text).slice(0, 8).map((x) => `${x.ex ? x.ex + '：' : ''}${clip(x.text, 80)}`);
      if (c.length || w.homework || w.focus) l.push(`教練課 ${W.fmtDate(w.date, 'short')}${w.focus ? ` 主題 ${clip(w.focus, 30)}` : ''}${c.length ? `；提醒：${c.join(' / ')}` : ''}${w.homework ? `；回家功課：${clip(w.homework, 120)}` : ''}`);
    });
    const next = W.T.nextCoachDate();
    if (next) l.push(`下次教練課：${W.fmtDate(next, 'sw')}（${W.relDay(next)}）`);
    return l;
  }
  function trainBrief() {
    const t = W.today();
    const list = past().filter((w) => w.date >= W.addDays(t, -6)).reverse();
    return ['【訓練重點】近 7 天：'].concat(list.length ? list.map((w) => {
      const bn = W.T.burn(w);
      return `- ${dayName(w.date)} ${clip(w.title, 24)}${bn ? `，約 ${bn.minutes} 分、淨消耗 ${r0(bn.net)} kcal` : ''}`;
    }) : ['- 沒有訓練紀錄']);
  }

  /* ---------- 身體 ---------- */
  function bodyText() {
    const t = W.today();
    const ws = W.weightSeries().filter((p) => p.date <= t);
    const l = ['【身體】'];
    if (ws.length) {
      const last = ws[ws.length - 1];
      const now = avgWeight(last.date);
      l.push(`最新體重 ${num(last.value, 1)} kg（${dayName(last.date)}），7 日平均 ${num(now, 1)} kg`);
      [[7, '1 週前'], [14, '2 週前'], [28, '4 週前']].forEach(([d, label]) => {
        const a = avgWeight(W.addDays(last.date, -d));
        if (a != null) l.push(`- 和${label}的 7 日平均相比：${signed(now - a, 2)} kg`);
      });
      l.push('近 60 天體重：' + ws.filter((p) => p.date >= W.addDays(t, -60)).map((p) => `${W.fmtDate(p.date, 'short')} ${num(p.value, 1)}${p.source === 'InBody' ? '(InBody)' : ''}`).join('、'));
      const notes = ws.filter((p) => p.note && p.date >= W.addDays(t, -30)).map((p) => `${W.fmtDate(p.date, 'short')} ${clip(p.note, 40)}`);
      if (notes.length) l.push('體重備註：' + notes.join('；'));
    } else l.push('還沒有體重紀錄');
    const ibs = W.S.data.inbody.slice(-6).reverse();
    if (ibs.length) {
      l.push('InBody（新到舊）：');
      const F = [['weight', '體重', 'kg'], ['smm', '骨骼肌', 'kg'], ['bfm', '體脂肪', 'kg'], ['pbf', '體脂率', '%'], ['ffm', '除脂體重', 'kg'], ['vfl', '內臟脂肪級別', ''], ['whr', '腰臀比', ''], ['bmi', 'BMI', ''], ['bmr', '基礎代謝', 'kcal'], ['tbw', '身體總水', 'L'], ['smi', 'SMI', ''], ['score', '評分', '分']];
      ibs.forEach((r) => l.push(`- ${W.dayOf(r.date)}：${F.filter(([k]) => has(r[k])).map(([k, a, u]) => `${a} ${num(r[k])}${u}`).join('、')}`));
      const r = ibs[0];
      const seg = (k, label) => [['ra', '右臂'], ['la', '左臂'], ['tr', '軀幹'], ['rl', '右腿'], ['ll', '左腿']].filter(([s]) => has(r[k + '_' + s])).map(([s, a]) => `${a} ${num(r[k + '_' + s])}kg${r[k + '_' + s + '_eval'] ? '（' + r[k + '_' + s + '_eval'] + '）' : ''}`).join('、');
      if (seg('lean')) l.push('最近一次部位別肌肉：' + seg('lean'));
      if (seg('fat')) l.push('最近一次部位別脂肪：' + seg('fat'));
      if (has(r.fat_ctrl)) l.push(`InBody 建議：脂肪 ${signed(r.fat_ctrl)} kg、肌肉 ${signed(n(r.muscle_ctrl))} kg`);
    } else l.push('沒有 InBody 紀錄');
    const c = W.F.calibrate();
    if (c.tdee) l.push(`用近 ${c.span} 天的體重變化和飲食紀錄反推，實際每日消耗約 ${c.tdee} kcal（平均攝取 ${c.avgIn}）`);
    return l;
  }
  function bodyBrief() {
    const t = W.today();
    const now = avgWeight(t), prev = avgWeight(W.addDays(t, -7));
    const ib = W.latestInbody();
    return ['【身體重點】', now ? `7 日平均體重 ${num(now, 1)} kg${prev ? `，較前一週 ${signed(now - prev, 2)} kg` : ''}` : '近 7 天沒有體重紀錄']
      .concat(ib ? [`最近 InBody ${W.dayOf(ib.date)}：體脂率 ${num(ib.pbf, 1)}%、骨骼肌 ${num(ib.smm, 1)} kg`] : []);
  }

  function buildData(area) {
    const parts = {
      food: [foodText, trainBrief, bodyBrief],
      training: [trainText, foodBrief, bodyBrief],
      body: [bodyText, foodBrief, trainBrief],
    }[area];
    return [profileText].concat(parts).map((f) => f().join('\n')).join('\n\n');
  }

  /* =========================================================
   * 對話視窗
   * ========================================================= */
  const AREAS = {
    food: { name: '飲食助理', tone: 'tone-food', hi: '我看得到你今天和最近兩週的飲食，也知道你的目標和今天的訓練。' },
    training: { name: '訓練助理', tone: 'tone-train', hi: '我看得到你最近三週的訓練、各部位的組數，還有教練的提醒。' },
    body: { name: '身體助理', tone: 'tone-weight', hi: '我看得到你的體重趨勢和 InBody，也會對照飲食和訓練。' },
  };
  function suggestions(area) {
    if (area === 'training') return ['這週練了這些，今天練哪裡比較好？', '幫我排今天的動作和組數', '這週哪個部位練太少？'];
    if (area === 'body') return ['我最近減脂的速度正常嗎？', '照現在的速度多久會到目標？', '我的 InBody 最該改善什麼？'];
    const done = new Set(W.F.dayEntries(W.today()).map((f) => f.meal));
    const h = new Date().getHours();
    const next = h < 10 && !done.has('早餐') ? '早餐' : h < 14 && !done.has('午餐') ? '午餐' : !done.has('晚餐') ? '晚餐' : '';
    return [next ? `依今天吃的，${next}建議怎麼吃？` : '今天吃得怎麼樣？', '如果去超商，買什麼最適合？', '我這週的飲食哪裡可以改進？'];
  }

  const MAX_KEEP = 30;
  const key = (a) => `wo.chat.${W.S.session ? W.S.session.account : ''}.${a}`;
  // 對話只留當天：隔天的資料和狀況都不同，從新的開始
  const load = (a) => { const c = LS.get(key(a), null); return c && c.day === W.today() ? c.msgs : []; };
  const store = (a, msgs) => LS.set(key(a), { day: W.today(), msgs: msgs.slice(-MAX_KEEP) });

  let area = null;    // 目前頁面所屬區塊
  let panel = null;   // 開著的視窗
  const waiting = {}; // 區塊 → 進行中的提問編號
  const unread = {};
  const drafts = {};

  /** 只支援粗體、條列和段落；先跳脫再加標籤 */
  function format(text) {
    const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    let html = '', list = '';
    const endList = () => { if (list) { html += `</${list}>`; list = ''; } };
    String(text).split('\n').forEach((raw) => {
      const s = raw.trim();
      const ul = s.match(/^[-・•*]\s*(?!\*)(.+)$/), ol = s.match(/^(\d+)[.、)]\s+(.+)$/);
      if (ul || ol) {
        const tag = ul ? 'ul' : 'ol';
        if (list !== tag) { endList(); html += ol ? `<ol start="${+ol[1]}">` : '<ul>'; list = tag; }
        html += `<li>${inline(ul ? ul[1] : ol[2])}</li>`;
      } else if (s) { endList(); html += `<p>${inline(s.replace(/^#+\s*/, ''))}</p>`; }
    });
    endList();
    return html;
  }

  const bubble = (m, i) => (m.role === 'user'
    ? `<div class="cm user"><div class="cb">${esc(m.text).replace(/\n/g, '<br>')}</div>${m.err ? `<div class="c-err">${icon('warn')}<span>${esc(m.err)}</span><button type="button" data-retry="${i}">重試</button></div>` : ''}</div>`
    : `<div class="cm ai"><div class="cb">${format(m.text)}</div></div>`);

  function drawLog(scroll) {
    if (!panel) return;
    const a = panel.dataset.area;
    const msgs = load(a);
    const log = $('.c-log', panel);
    log.innerHTML = `<div class="cm ai"><div class="cb"><p>${AREAS[a].hi}</p><p>想問什麼？</p></div></div>
      ${msgs.map(bubble).join('')}
      ${waiting[a] ? '<div class="cm ai"><div class="cb typing" role="status" aria-label="回覆中"><i></i><i></i><i></i></div></div>' : ''}
      ${!msgs.length && !waiting[a] ? `<div class="c-sug">${suggestions(a).map((s) => `<button type="button" data-ask="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}`;
    $('[data-clear]', panel).hidden = !msgs.length;
    syncSend();
    if (scroll === 'answer') {
      // 回答可能很長：捲到回答的開頭，不是結尾
      const last = $$('.cm.ai', log).pop();
      log.scrollTop = Math.max(0, last.offsetTop - 12);
    } else log.scrollTop = msgs.length || waiting[a] ? log.scrollHeight : 0;
  }
  function syncSend() {
    if (!panel) return;
    $('.c-send', panel).disabled = !!waiting[panel.dataset.area] || !$('textarea', panel).value.trim();
  }
  function drawFab() {
    const f = $('#aiFab');
    if (!f) return;
    f.classList.toggle('dot', !!(area && unread[area]));
    f.setAttribute('aria-expanded', String(!!panel));
  }

  async function ask(a, text, retryIndex) {
    text = String(text || '').trim();
    if (!text || waiting[a]) return;
    const session = W.S.session;
    let msgs = load(a);
    if (retryIndex != null) msgs.splice(retryIndex, 1);
    // 失敗的提問不送給 AI，也不留在畫面上
    msgs = msgs.filter((m) => !m.err);
    msgs.push({ role: 'user', text });
    store(a, msgs);
    const id = (waiting[a] = W.uid());
    drawLog();
    const d = new Date();
    const now = `${d.getMonth() + 1}/${d.getDate()} 週${W.WD[d.getDay()]} ${W.nowHM()}`;
    let reply = '', err = '';
    try {
      const res = await call('ai.chat', { area: a, data: buildData(a), now, messages: msgs.slice(-11).map((m) => ({ role: m.role, text: m.text })) });
      reply = res.reply;
    } catch (e) {
      if ((e.code === 'AUTH' || e.code === 'PENDING') && W.S.session === session) { delete waiting[a]; W.logout(); toast(e.message, 'err'); return; }
      err = e.code === 'UNKNOWN_ACTION' ? '後端還沒更新，請先部署新版 Code.gs' : e.message || '發生錯誤';
    }
    // 等待期間清除了對話或換了帳號：丟掉這個回覆
    if (waiting[a] !== id) return;
    delete waiting[a];
    if (W.S.session !== session) return;
    if (reply) msgs.push({ role: 'assistant', text: reply });
    else msgs[msgs.length - 1].err = err;
    store(a, msgs);
    if (panel && panel.dataset.area === a) drawLog(reply ? 'answer' : '');
    else unread[a] = true;
    drawFab();
  }

  /** 手機鍵盤彈出時，把視窗移到鍵盤上方並縮到看得見的高度 */
  function fitKeyboard() {
    if (!panel) return;
    const vv = window.visualViewport;
    const kb = vv ? window.innerHeight - vv.height - vv.offsetTop : 0;
    const typing = panel.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA';
    const small = vv && typing && (kb > 80 || vv.height < 480);
    const log = $('.c-log', panel);
    const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    panel.style.bottom = small ? `${Math.max(kb, 0) + 8}px` : '';
    panel.style.height = small ? `${Math.min(560, vv.height - 16)}px` : '';
    if (small && atEnd) log.scrollTop = log.scrollHeight;
  }

  function close(focusFab) {
    if (!panel) return;
    const p = panel;
    drafts[p.dataset.area] = $('textarea', p).value;
    panel = null;
    p.classList.remove('show');
    setTimeout(() => p.remove(), 200);
    document.body.classList.remove('chat-open');
    drawFab();
    if (focusFab) { const f = $('#aiFab'); if (f) f.focus(); }
  }

  function open() {
    if (panel || !area) return;
    const a = area, A = AREAS[a];
    delete unread[a];
    panel = document.createElement('section');
    panel.className = `chat ${A.tone}`;
    panel.dataset.area = a;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', A.name);
    panel.innerHTML = `<header class="c-head"><span class="c-ic">${icon('sparkle')}</span><div class="grow"><b>${A.name}</b><span>根據你的紀錄回答</span></div>
        <button type="button" class="c-btn" data-clear aria-label="清除對話">${icon('trash')}</button>
        <button type="button" class="c-btn" data-close aria-label="關閉">${icon('close')}</button></header>
      <div class="c-log" aria-live="polite"></div>
      <form class="c-form"><textarea rows="1" maxlength="1000" placeholder="輸入問題…" aria-label="輸入問題" enterkeyhint="send"></textarea>
        <button type="submit" class="c-send" aria-label="送出" disabled>${icon('send')}</button></form>`;
    document.body.appendChild(panel);
    document.body.classList.add('chat-open');
    const p = panel, ta = $('textarea', p), form = $('.c-form', p);
    const grow = () => { ta.style.height = 'auto'; const h = ta.scrollHeight + 2; ta.style.height = Math.min(h, 104) + 'px'; ta.style.overflowY = h > 104 ? 'auto' : 'hidden'; syncSend(); };
    ta.value = drafts[a] || '';
    ta.oninput = grow;
    ta.onfocus = () => setTimeout(fitKeyboard, 60);
    ta.onblur = () => setTimeout(fitKeyboard, 60);
    ta.onkeydown = (e) => {
      // 注音／拼音選字時的 Enter 不送出（Safari 的選字 Enter 只有 keyCode 229 可以辨認）
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); form.requestSubmit(); }
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      if (waiting[a] || !ta.value.trim()) return;
      const text = ta.value;
      ta.value = ''; drafts[a] = ''; grow();
      ask(a, text);
    };
    p.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if ('close' in b.dataset) close(true);
      else if ('clear' in b.dataset) { delete waiting[a]; LS.del(key(a)); drawLog(); }
      else if (b.dataset.ask) ask(a, b.dataset.ask);
      else if (b.dataset.retry) { const m = load(a)[+b.dataset.retry]; if (m) ask(a, m.text, +b.dataset.retry); }
    };
    p.onkeydown = (e) => { if (e.key === 'Escape') close(true); };
    drawLog();
    grow();
    requestAnimationFrame(() => p.classList.add('show'));
    // 手機不自動跳鍵盤，先看得到建議問題
    if (window.matchMedia('(hover: hover)').matches) ta.focus({ preventScroll: true });
    drawFab();
  }

  function onRoute(tab) {
    const next = W.S.session && AREAS[tab] ? tab : null;
    if (panel && panel.dataset.area !== next) close();
    area = next;
    let f = $('#aiFab');
    document.body.classList.toggle('has-fab', !!area);
    if (!area) { if (f) f.remove(); return; }
    if (!f) {
      f = document.createElement('button');
      f.id = 'aiFab';
      f.type = 'button';
      f.innerHTML = icon('chat');
      f.onclick = () => (panel ? close() : open());
      document.body.appendChild(f);
    }
    f.className = AREAS[area].tone;
    f.setAttribute('aria-label', '開啟' + AREAS[area].name);
    drawFab();
  }

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fitKeyboard);
    window.visualViewport.addEventListener('scroll', fitKeyboard);
  }

  W.Chat = { onRoute, buildData, format };
})();
