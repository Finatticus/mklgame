/* 訓練日誌 + 教練課（教練課 = 勾選「教練課」的訓練紀錄，多了教練筆記欄位） */
(function () {
  const { $, $$, esc, has, num, signed, icon, toast, sheet, confirmSheet, call, act, LS } = W;
  const C = window.Charts;
  const CATS = window.EXERCISE_CATS;
  const LIB = window.EXERCISE_LIB;
  const CUE_CATS = ['動作要點', '姿勢修正', '訓練觀念', '飲食建議', '生活作息', '其他'];
  const KIND_LABEL = { w: '重量', b: '自體', t: '計時', c: '有氧' };
  const RPE_TXT = ['', '非常輕鬆', '輕鬆', '輕鬆', '適中', '適中', '有點吃力', '吃力', '很吃力', '接近極限', '極限'];

  /* ---------------- 計算 ---------------- */
  const workouts = () => W.S.data.workout;
  const n = (v) => (has(v) && !isNaN(+v) ? +v : 0);
  function exInfo(name) {
    const lib = LIB.find((e) => e.n === name);
    if (lib) return lib;
    for (let i = workouts().length - 1; i >= 0; i--) {
      const e = (workouts()[i].exercises || []).find((x) => x.name === name);
      if (e) return { n: name, c: e.cat || '其他', k: e.kind || 'w' };
    }
    return { n: name, c: '其他', k: 'w' };
  }

  /* ---------------- 動作示意圖 ---------------- */
  const FIG = window.EXFIG;
  const hasFig = (name) => !!(FIG && FIG.has(name));
  // 小圖：靜態，淡色是起始姿勢、深色是結束姿勢；點了開大圖動畫
  const figBtn = (name, cls = '') => (hasFig(name) ? `<button type="button" class="ex-thumb ${cls}" data-fig="${esc(name)}" aria-label="看「${esc(name)}」動作示意">${FIG.svg(name)}</button>` : '');
  const figCard = (name) => {
    if (!hasFig(name)) return '';
    const i = FIG.info(name);
    return `<div class="card ex-demo tone-train"><div class="ex-anim">${FIG.svg(name, { anim: true })}</div>
      <div class="ex-demo-t"><span class="eyebrow">主要肌群</span><b>${esc(i.m)}</b><p>${esc(i.tip)}</p></div></div>`;
  };
  function figSheet(name, onPick) {
    if (!hasFig(name)) return;
    sheet(`<div class="sheet-body"><h3>${esc(name)}</h3>${figCard(name)}
        <div class="btn-row">${onPick ? `<button class="btn ghost" data-a="x">返回</button><button class="btn primary" data-a="pick">選這個動作</button>` : '<button class="btn primary block" data-a="x">知道了</button>'}</div></div>`,
    (w, close) => {
      $$('[data-a]', w).forEach((b) => (b.onclick = () => { close(); if (b.dataset.a === 'pick') onPick(); }));
    });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-fig]');
    if (!b) return;
    e.preventDefault();
    figSheet(b.dataset.fig);
  });
  // 估計 1RM（Epley）：只在 1–12 下有參考價值，超過 12 下不估（例如 54kg×100 會被放大成 234kg）
  const E1RM_MAX_REPS = 12;
  const e1rm = (s) => (n(s.w) > 0 && n(s.r) > 0 && n(s.r) <= E1RM_MAX_REPS ? (n(s.r) === 1 ? n(s.w) : n(s.w) * (1 + n(s.r) / 30)) : 0);
  // 動作沒填時間時，每組時間：每下約 3 秒（計時組用實際秒數）＋ 休息 1.5 分，最少 2.5 分
  const setMinutes = (s, k) => Math.max(2.5, (k === 't' ? n(s.t) : n(s.r) * 3) / 60 + 1.5);
  const setFilled = (s) => ['w', 'r', 't', 'm', 'd', 'g', 'e'].some((f) => has(s[f]));
  const kindOf = (e) => e.kind || exInfo(e.name).k;
  const estMinutes = (e) => W.sum((e.sets || []).filter(setFilled), (s) => setMinutes(s, kindOf(e)));
  /** 一個動作花的分鐘：有氧＝各組分鐘加總；其他＝自己填的時間（e.min），沒填就依組數估 */
  const exMinutes = (e) => (kindOf(e) === 'c' ? W.sum(e.sets || [], (s) => n(s.m)) : n(e.min) || estMinutes(e));
  /** 舊紀錄：當時填的是總時長，動作沒有 min 欄位 → 維持「總時長扣掉有氧」的算法 */
  const isLegacyTime = (w) => has(w.duration) && !(w.exercises || []).some((e) => 'min' in e);
  const setVol = (s) => n(s.w) * n(s.r);
  const exVol = (e) => W.sum(e.sets || [], setVol);
  const woVol = (w) => W.sum(w.exercises || [], exVol);
  const woSets = (w) => W.sum(w.exercises || [], (e) => (e.sets || []).length);

  /* ---------------- 熱量消耗估算 ----------------
   * 參數與出處在 data/energy.js。全部用「當天」的身體數據（體重、除脂體重、體脂率、年齡、性別、基礎代謝）：
   *   重訓：自己的靜態代謝 × 時間（組間以 1.3 倍計）＋ 每一下的實測消耗（依動作、重量、次數、身體組成）
   *   跑步、走路有距離：速度＋坡度公式
   *   有氧器材：個人最大攝氧量（由體脂率、年齡、活動量推估）× 累的程度
   *   球類等：Compendium MET，不超過個人做得到的強度
   * 有氧一律：總消耗 = 自己的靜態代謝 ＋（耗氧 − 3.5）× 體重 ÷ 200，不用「每人都是 3.5」的靜態值。
   * 淨消耗 = 總消耗 − 同時段的靜態代謝。 */
  // 累的程度（談話測試）：1 輕鬆 2 適中 3 吃力 4 很累
  const EFFORT = [
    [1, '輕鬆', '可以聊天、唱歌'],
    [2, '適中', '能講話，但沒辦法唱歌'],
    [3, '吃力', '只能講幾個字'],
    [4, '很累', '喘到講不出話'],
  ];
  // 「其他」分類的運動只記分鐘＋累的程度；登山、自行車可以另外填距離
  const noDist = (e) => (e.cat || exInfo(e.name).c) === '其他' && !/登山|健行|自行車/.test(e.name);
  const kindLabel = (k, c) => (k === 'c' && c === '其他' ? '運動' : KIND_LABEL[k]);
  const EN = window.ENERGY;
  const effortFromRpe = (rpe) => (rpe >= 9 ? 4 : rpe >= 7 ? 3 : rpe >= 5 ? 2 : 1);
  function bodyAt(date) {
    const ws = W.weightSeries().filter((p) => p.date <= date);
    const ibs = W.S.data.inbody.filter((r) => W.dayOf(r.date) <= date);
    const ib = ibs[ibs.length - 1] || W.latestInbody();
    const bw = ws.length ? ws[ws.length - 1].value : ib && ib.weight;
    // 年齡：InBody 量測時的年齡＋之後經過的年數
    const age = ib && has(ib.age) ? +ib.age + Math.max(0, Math.floor(W.daysBetween(W.dayOf(ib.date), date) / 365.25)) : null;
    const male = !ib || ib.sex !== '女';
    let bmr = ib && has(ib.bmr) ? ib.bmr : null, src = 'InBody 實測';
    if (!bmr && bw) {
      const h = ib && ib.height ? ib.height : 175;
      bmr = 10 * bw + 6.25 * h - 5 * (age || 30) + (male ? 5 : -161);
      src = ib && ib.height && age ? 'Mifflin-St Jeor 公式估算' : 'Mifflin-St Jeor 公式估算（缺身高/年齡，用預設值）';
    }
    // 除脂體重、體脂率：InBody 之後的體重變化，以 75% 脂肪、25% 除脂估；沒有 InBody 用 BMI 公式（Deurenberg）
    let ffm = null;
    if (bw) {
      if (ib && has(ib.ffm)) ffm = +ib.ffm + (has(ib.weight) ? 0.25 * (bw - ib.weight) : 0);
      else {
        const h = (ib && ib.height ? ib.height : 175) / 100;
        ffm = bw * (1 - Math.min(Math.max(1.2 * (bw / (h * h)) + 0.23 * (age || 30) - (male ? 10.8 : 0) - 5.4, 5), 55) / 100);
      }
    }
    const pbf = ffm ? Math.max(3, (1 - ffm / bw) * 100) : null;
    return { bw, bmr, src, age, male, ffm, pbf };
  }
  /** 近 4 週活動量等級（Jackson 的 1–7 級）：看每週會喘的有氧分鐘數，沒有的話看重訓次數 */
  const EASY_RE = /快走|伸展|瑜伽|皮拉提斯|高爾夫|撞球|保齡球|太極/;
  function activityLevel(date) {
    const from = W.addDays(date, -28);
    const list = workouts().filter((w) => w.date >= from && w.date < date);
    const min = W.sum(list, (w) => W.sum((w.exercises || []).filter((e) => kindOf(e) === 'c' && !EASY_RE.test(e.name)), (e) => W.sum(e.sets || [], (x) => n(x.m)))) / 4;
    return min >= 180 ? 7 : min >= 60 ? 6 : min >= 30 ? 5 : min > 0 ? 4 : list.length >= 4 ? 3 : list.length ? 2 : 1;
  }
  const WALK_RE = /快走|走路|健走|散步|爬坡|登山/;
  const LEG_RE = /跑步|跑步機|快走|走路|健走|散步|爬坡|登山/;
  const f1 = (v) => Math.round(v * 10) / 10;
  /** 計算一次訓練的熱量，rows 為逐項明細（含公式與代入數字） */
  function burn(w) {
    const body = bodyAt(w.date);
    const { bw, bmr, src } = body;
    if (!bmr || !bw) return null;
    const rest = bmr / 1440; // 自己的靜態代謝 kcal / 分鐘
    const vo2Kcal = (vo2) => rest + (Math.max(vo2 - 3.5, 0) * bw) / 200; // kcal/min
    const vmax = EN.vo2max(body.age || 30, body.pbf, body.male, activityLevel(w.date));
    const rpe = +w.rpe || 6;
    const defEffort = effortFromRpe(rpe);
    const rows = [];
    let cardioMin = 0, cardioKcal = 0;
    (w.exercises || []).forEach((e) => {
      if (kindOf(e) !== 'c') return;
      const sets = (e.sets || []).filter((s) => n(s.m));
      // 有填距離或強度、卻沒填分鐘的組：無法算熱量，列出來提醒
      const noMin = (e.sets || []).filter((s) => !n(s.m) && (n(s.d) || n(s.e) || n(s.g))).length;
      if (noMin) rows.push({ name: `${e.name}（${noMin} 組沒填分鐘）`, method: '未計入', formula: '', detail: '有氧要填「分鐘」才算得出熱量，請回去補上', min: 0, kcal: 0 });
      sets.forEach((s, j) => {
        const m = n(s.m);
        const name = e.name + (sets.length > 1 ? `（第 ${j + 1} 組）` : '');
        const speed = n(s.d) ? (n(s.d) * 1000) / m : 0; // m/min
        const kmh = speed * 0.06;
        const g = Math.min(Math.max(n(s.g), 0), 40);
        const G = g / 100;
        const ef = n(s.e) >= 1 && n(s.e) <= 4 ? n(s.e) : defEffort;
        const efTxt = `累的程度「${EFFORT[ef - 1][1]}」${n(s.e) ? '' : '（依整體 RPE）'}`;
        const hike = /登山|健行/.test(e.name);
        let vo2, row;
        if (speed && LEG_RE.test(e.name) && !(hike && !g)) {
          // 跑步機 8 km/h 以上、戶外跑步 6.4 km/h 以上算跑步，其餘算走路
          const run = !WALK_RE.test(e.name) && speed > (/跑步機/.test(e.name) ? 134 : 107);
          vo2 = run ? EN.runVo2(speed, G) : EN.walkVo2(speed, G);
          row = { method: run ? '跑步速度公式' : '走路速度公式', detail: `${f1(kmh)} km/h・坡度 ${g}% → ${f1(vo2 / 3.5)} MET` };
        } else if (speed && /自行車/.test(e.name)) {
          vo2 = EN.bikeMet(kmh) * 3.5;
          row = { method: '自行車時速', detail: `平均 ${f1(kmh)} km/h → ${f1(vo2 / 3.5)} MET` };
        } else if (EN.MACHINE[e.name]) {
          vo2 = EN.PCT[ef - 1] * EN.MACHINE[e.name] * vmax;
          row = { method: '個人心肺能力', detail: `${efTxt} ≈ 你最大攝氧量的 ${Math.round(EN.PCT[ef - 1] * EN.MACHINE[e.name] * 100)}% → ${f1(vo2 / 3.5)} MET` };
        } else {
          const met = (EN.MET[e.name] || EN.DEFAULT_MET)[ef - 1];
          const cap = EN.NO_CAP.includes(e.name) ? Infinity : (EN.PCT_CAP[ef - 1] * vmax) / 3.5;
          vo2 = Math.min(met, cap) * 3.5;
          row = { method: 'Compendium MET', detail: `${efTxt} → ${f1(vo2 / 3.5)} MET${cap < met ? `（一般值 ${met}，依你的心肺能力調低）` : ''}` };
        }
        const kcal = vo2Kcal(vo2) * m;
        rows.push(Object.assign(row, { name, min: m, kcal: Math.round(kcal), formula: `（靜態代謝 ${rest.toFixed(2)} ＋ ${((vo2Kcal(vo2) - rest)).toFixed(2)}）kcal × ${num(m)} 分` }));
        cardioMin += m;
        cardioKcal += kcal;
      });
    });
    const strEx = (w.exercises || []).filter((e) => kindOf(e) !== 'c');
    const legacy = isLegacyTime(w);
    const legacyMin = legacy ? Math.max(+w.duration - cardioMin, 0) : 0;
    const estAll = legacy ? W.sum(strEx, estMinutes) : 0;
    let strengthMin = 0, strengthKcal = 0;
    const strRows = [];
    const metRow = (name, T, why) => {
      const met = rpe >= 10 ? 6 : rpe >= 8 ? 5 : 3.5;
      const kcal = met * rest * T;
      strRows.push({ name, method: 'Compendium MET', min: f1(T), kcal: Math.round(kcal), detail: `${why}，依整體 RPE ${rpe} → ${met} MET`, formula: `靜態代謝 ${rest.toFixed(2)} × ${met} × ${f1(T)} 分` });
      strengthMin += T; strengthKcal += kcal;
    };
    strEx.forEach((e) => {
      const k = kindOf(e);
      // 舊紀錄只有總時長：依各動作的組數比例分配
      const T = legacy ? (estAll ? (legacyMin * estMinutes(e)) / estAll : 0) : exMinutes(e);
      if (!(T > 0)) return;
      const timeTxt = legacy ? '時間由總時長依組數分配' : n(e.min) ? '' : '沒填時間，依組數估';
      const sets = (e.sets || []).filter((s) => (k === 't' ? n(s.t) : n(s.r)));
      const label = e.name + (sets.length ? `（${sets.length} 組）` : '');
      if (!sets.length) { metRow(label, T, '沒有次數'); return; }
      let work, act, detail;
      if (k === 't') {
        act = W.sum(sets, (s) => n(s.t)) / 60;
        work = act * (EN.HOLD_MET - 1) * rest;
        detail = `撐住 ${Math.round(act * 60)} 秒（${EN.HOLD_MET} MET）`;
      } else {
        const spec = EN.exSpec(e.name, e.cat, k);
        const flag = spec[5] || '';
        const reps = W.sum(sets, (s) => n(s.r));
        const repMin = (3 * (flag.includes('s') ? 2 : 1)) / 60;
        act = reps * repMin;
        let capped = false;
        work = W.sum(sets, (s) => {
          const raw = n(s.r) * EN.perRep(spec, n(s.w), body), cap = EN.setCap(spec, n(s.r) * repMin, vmax, body);
          if (raw > cap) capped = true;
          return Math.min(raw, cap);
        });
        const notes = [flag.includes('2') && '重量算單支×2', flag.includes('s') && '次數算單邊、左右各一次', flag === 'a' && '輔助重量從體重扣掉', k === 'w' && !sets.some((s) => n(s.w)) && '沒填重量，只算身體的部分', capped && '次數很多，依你的心肺上限調低'].filter(Boolean);
        detail = `${reps} 下・每下約 ${(work / reps).toFixed(2)} kcal（參考${EN.TPL[spec[0]][3]}）${notes.length ? '・' + notes.join('、') : ''}`;
      }
      const idle = Math.max(T - act, 0);
      const base = rest * (Math.min(act, T) + EN.REST_MET * idle);
      const kcal = base + work;
      strRows.push({ name: label, method: k === 't' ? '靜態動作' : '動作實測模型', min: f1(T), kcal: Math.round(kcal), detail: detail + (timeTxt ? '・' + timeTxt : ''), formula: `出力 ${f1(work)} ＋ 這段時間的代謝與組間休息 ${f1(base)} kcal` });
      strengthMin += T; strengthKcal += kcal;
    });
    if (legacy && !estAll && legacyMin > 0) metRow('其他時間', legacyMin, '只有總時長');
    rows.unshift(...strRows);
    const total = strengthKcal + cardioKcal;
    const minutes = strengthMin + cardioMin;
    return {
      total: Math.round(total), net: Math.round(total - rest * minutes), restKcal: Math.round(rest * minutes),
      strength: Math.round(strengthKcal), cardio: Math.round(cardioKcal), minutes: Math.round(minutes),
      strengthMin: Math.round(strengthMin), cardioMin: Math.round(cardioMin), src, bmr: Math.round(bmr), bw, rows,
      ffm: body.ffm, pbf: body.pbf, vo2max: vmax,
    };
  }
  /* 重量一律存公斤（s.w），熱量、訓練量、歷史比較都用它；用磅填的那組另外記 s.lb，顯示時照原本的磅數 */
  const KG_LB = 0.45359237;
  const lbToKg = (v) => Math.round(v * KG_LB * 100) / 100;
  const kgToLb = (v) => Math.round((v / KG_LB) * 10) / 10;
  const wKg = (s) => (!has(s.w) ? '' : has(s.lb) ? Math.round(s.w * 10) / 10 : s.w);
  const wLb = (s) => (!has(s.w) ? '' : has(s.lb) ? s.lb : kgToLb(n(s.w)));
  /** brief：只寫原本填的單位（同一畫面已經看得到換算時用） */
  function setStr(s, k, brief) {
    const wt = has(s.lb) && n(s.w) ? `${num(s.lb)}lb${brief ? '' : `（${wKg(s)}kg）`}` : `${num(s.w)}kg`;
    if (k === 't') return `${n(s.t)} 秒`;
    if (k === 'c') return [n(s.m) ? `${n(s.m)} 分` : '', n(s.d) ? `${n(s.d)} km` : '', n(s.g) ? `坡度 ${n(s.g)}%` : '', n(s.e) && EFFORT[n(s.e) - 1] ? EFFORT[n(s.e) - 1][1] : ''].filter(Boolean).join('・') || '–';
    if (k === 'b') return n(s.w) ? `+${wt} × ${n(s.r)}` : `${n(s.r)} 下`;
    return `${wt} × ${n(s.r)}`;
  }
  /** 一次訓練中某動作的代表成績（用於比較/圖表） */
  function exScore(e, k) {
    const sets = e.sets || [];
    if (k === 'w') return Math.max(0, ...sets.map(e1rm));
    if (k === 'b') return Math.max(0, ...sets.map((s) => n(s.r)));
    if (k === 't') return Math.max(0, ...sets.map((s) => n(s.t)));
    // 有氧：有填距離就比距離（km），沒有才比分鐘；兩種單位不能互相比較
    return cUnit(e) === 'd' ? Math.max(0, ...sets.map((s) => n(s.d))) : Math.max(0, ...sets.map((s) => n(s.m)));
  }
  const cUnit = (e) => ((e.sets || []).some((s) => n(s.d)) ? 'd' : 'm');
  const SCORE_LABEL = { w: '估計 1RM', b: '最多次數', t: '最長秒數', c: '距離/時間' };
  /** 有氧的歷史紀錄：只要有任何一次填了距離，就只用有距離的紀錄來比 */
  function cardioSeries(h) {
    const unit = h.some((x) => cUnit(x.e) === 'd') ? 'd' : 'm';
    return { unit, list: h.filter((x) => cUnit(x.e) === unit), label: unit === 'd' ? '最長距離' : '最長時間', u: unit === 'd' ? 'km' : '分' };
  }
  function exHistory(name) {
    const out = [];
    workouts().forEach((w) => (w.exercises || []).forEach((e) => { if (e.name === name) out.push({ w, e }); }));
    return out.sort((a, b) => a.w.date.localeCompare(b.w.date));
  }
  /** 上次有填內容的那次，取最重（輔助機取最輕輔助）的那組：{ main, sub }，給新增動作的清單用 */
  function lastBrief(name, excludeId) {
    const h = exHistory(name).filter((x) => x.w.id !== excludeId && (x.e.sets || []).some(setFilled));
    if (!h.length) return null;
    const { w, e } = h[h.length - 1];
    const k = kindOf(e), day = W.fmtDate(w.date, 'short');
    if (k === 'c') {
      const s = e.sets.filter(setFilled).sort((a, b) => n(b.m) - n(a.m))[0];
      return { main: n(s.m) ? `${num(s.m)} 分` : n(s.d) ? `${num(s.d)} km` : '–', sub: [n(s.m) && n(s.d) ? `${num(s.d)} km` : '', n(s.g) ? `坡度 ${num(s.g)}%` : '', day].filter(Boolean).join('・') };
    }
    if (k === 't') return { main: `${Math.max(...e.sets.map((s) => n(s.t)))} 秒`, sub: day };
    const loaded = e.sets.filter((s) => n(s.w) > 0);
    if (!loaded.length) return { main: `${Math.max(...e.sets.map((s) => n(s.r)))} 下`, sub: day };
    const spec = EN.exSpec(e.name, e.cat, k), assist = spec[5] === 'a';
    const top = (assist ? Math.min : Math.max)(...loaded.map((s) => n(s.w)));
    const reps = Math.max(...loaded.filter((s) => n(s.w) === top).map((s) => n(s.r)));
    const tl = loaded.find((s) => n(s.w) === top).lb;
    return { main: `${assist ? '輔助 ' : k === 'b' ? '+' : ''}${has(tl) ? `${num(tl)} 磅` : `${num(top)} kg`}`, sub: `${has(tl) ? `${Math.round(top * 10) / 10} kg・` : ''}${reps ? `${reps} ${spec[0] === 'step' ? '步' : '下'}・` : ''}${day}` };
  }
  /** 欄位標題：重量、次數該怎麼填（熱量就是照這個算） */
  function colLabels(e, k) {
    const flag = EN.exSpec(e.name, e.cat, k)[5] || '', nm = e.name;
    const w = flag === 'a' ? '輔助 kg'
      : flag.includes('2') ? `kg（${/繩索/.test(nm) ? '單邊' : '單支'}）`
      : /^掛片|哈克|V 型|鐘擺|^腿推機|單腿腿推|T 槓/.test(nm) ? 'kg（槓片合計）'
      : /槓鈴|史密斯|W 槓|^(下斜|窄握|地板)臥推$|(^|相撲|六角槓|羅馬尼亞|直腿)硬舉$|架上拉|早安|前蹲舉|借力推舉|^挺舉|^抓舉|推進式/.test(nm) && !/單腿/.test(nm) ? 'kg（含槓）' : 'kg';
    return [k === 'b' ? '+kg' : w, EN.exSpec(e.name, e.cat, k)[0] === 'step' ? '步數' : flag.includes('s') ? '次（單邊）' : '次'];
  }
  function lastPerf(name, excludeId) {
    const h = exHistory(name).filter((x) => x.w.id !== excludeId);
    return h.length ? h[h.length - 1] : null;
  }
  /** 今天的目標（雙重漸進）：先把次數補滿，同重量每組都到標準次數後才加重。
   *  只看上次最重的那個重量，熱身組和減重組不算。回傳 { text, hint, met(sets) }，沒有依據時回傳 null */
  function nextGoal(e, lp, date) {
    const k = kindOf(e);
    if (k === 'c' || !lp || lp.w.date > date) return null;
    const gap = W.daysBetween(lp.w.date, date), rest = gap > 21;
    const f = k === 't' ? 't' : 'r';
    let sets = (lp.e.sets || []).filter((s) => n(s[f]) > 0);
    if (k === 'w') sets = sets.filter((s) => n(s.w) > 0);
    if (!sets.length) return null;
    const spec = EN.exSpec(e.name, e.cat, k), assist = spec[5] === 'a';
    const loaded = k !== 't' && sets.some((s) => n(s.w) > 0);
    const top = loaded ? (assist ? Math.min : Math.max)(...sets.map((s) => n(s.w))) : 0;
    const vals = sets.filter((s) => !loaded || n(s.w) === top).map((s) => n(s[f]));
    const lo = Math.min(...vals), hi = Math.max(...vals), cnt = Math.max(2, vals.length);
    const u = k === 't' ? '秒' : spec[0] === 'step' ? '步' : '下';
    // 標準次數：多關節動作 10、單關節和核心 12、自體重量 15；計時 60 秒
    const full = k === 't' ? 60 : spec[0] === 'step' ? 40 : !loaded ? 15 : ['curl', 'tri', 'legext', 'core'].includes(spec[0]) ? 12 : 10;
    // 上次用磅填的（器材標磅），目標和加重幅度也用磅
    const tl = loaded ? sets.find((s) => n(s.w) === top).lb : '', isLb = has(tl), U = isLb ? '磅' : 'kg', T = isLb ? n(tl) : top;
    const load = !loaded ? '' : `${assist ? '輔助 ' : k === 'b' ? '加重 ' : ''}${num(T)} ${U} `;
    const reach = (goal, hint) => ({
      text: `${load}${cnt} 組，每組 ${goal} ${u}`, hint,
      met: (ss) => ss.filter((s) => n(s[f]) >= goal && (!loaded || (assist ? has(s.w) && n(s.w) <= top : n(s.w) >= top))).length >= cnt,
    });
    if (rest) return reach(Math.min(lo, full), `隔了 ${gap} 天，先做回上次的程度`);
    // 只做一組時，要明顯超過標準才直接加重
    if (lo >= full && (vals.length > 1 || lo >= full * 1.5)) {
      if (!loaded) return { text: k === 't' ? '換難一點的版本' : '換難一點的版本，或加一點重量', hint: `上次每組都有 ${full} ${u}以上`, met: () => false };
      const [a, b] = isLb ? (top < 20 ? [2.5, 5] : top < 60 ? [5, 10] : [10, 20]) : top < 10 ? [1, 2] : top < 20 ? [1, 2.5] : top < 60 ? [2.5, 5] : [5, 10];
      const goal = full - 4;
      const to = assist ? (T > b ? `輔助減到 ${num(T - b)}–${num(T - a)} ${U}` : '試試不用輔助') : `${k === 'b' ? '加重到' : '加到'} ${num(T + a)}–${num(T + b)} ${U}`;
      return { text: `${to}，2 組各 ${goal} 下以上`, hint: `上次${assist ? '輔助' : ''} ${num(T)} ${U} ${vals.length > 1 ? `每組都有 ${full} 下以上` : `做了 ${lo} 下`}，可以${assist ? '減少輔助' : '加重'}了`,
        met: (ss) => ss.filter((s) => n(s.r) >= goal && (assist ? has(s.w) && n(s.w) < top : n(s.w) > top)).length >= 2 };
    }
    const goal = Math.min(full, vals.length === 1 ? lo : lo === hi ? lo + (k === 't' ? 5 : 1) : hi);
    return reach(goal, goal < full ? `做到了，下次每組再多 ${k === 't' ? '5 秒' : '1 下'}` : loaded ? (assist ? '做到了，下次就減少輔助' : '做到了，下次就加重') : '做到了，下次換難一點的版本');
  }
  function isPR(w, e) {
    const k = exInfo(e.name).k;
    const mine = exScore(e, k);
    if (!mine) return false;
    const before = (a) => a.date < w.date || (a.date === w.date && String(a.createdAt || '') < String(w.createdAt || ''));
    const prev = exHistory(e.name).filter((x) => x.w.id !== w.id && before(x.w) && (k !== 'c' || cUnit(x.e) === cUnit(e)));
    return prev.length > 0 && mine > Math.max(...prev.map((x) => exScore(x.e, k)));
  }
  function weekStats(start) {
    const end = W.addDays(start, 7);
    const list = workouts().filter((w) => w.date >= start && w.date < end);
    // 沒填總時長的訓練，用估算的分鐘數（依組數/次數與有氧分鐘）
    return { count: list.length, minutes: W.sum(list, (w) => (has(w.duration) && +w.duration ? +w.duration : (burn(w) || {}).minutes || 0)), volume: W.sum(list, woVol), kcal: W.sum(list, (w) => (burn(w) || {}).total || 0), list };
  }
  const coachSessions = () => workouts().filter((w) => w.isCoach === 'V');
  function coachPkg() {
    const c = (W.S.data.settings || {}).coach || {};
    const all = coachSessions();
    const used = c.start ? all.filter((w) => w.date >= c.start) : all;
    return { total: n(c.total), start: c.start || '', name: c.name || '', used: used.length, all };
  }
  function nextCoachDate() {
    const t = W.today();
    const held = new Set(coachSessions().map((w) => w.date));
    const dates = coachSessions().map((w) => w.nextDate).filter((d) => d && d >= t && !held.has(d)).sort();
    return dates[0] || null;
  }
  W.T = { weekStats, coachPkg, nextCoachDate, woVol, coachSessions, burn, bodyAt, isPR, exHistory, exInfo, setStr, setFilled, kindOf };

  const fmtVol = (v) => (v >= 10000 ? `${num(v / 1000, 1)}<small>t</small>` : `${Math.round(v).toLocaleString()}<small>kg</small>`);
  const trainSeg = (k) => W.segNav([['#/training', '訓練日誌', 'log'], ['#/coach', '教練課', 'coach']], k, k === 'coach' ? 'tone-coach' : 'tone-train');

  /* =========================================================
   * 訓練日誌首頁
   * ========================================================= */
  function viewTraining() {
    LS.set('wo.lastTrainSeg', 'log');
    const t = W.today();
    const ws = W.weekStart(t);
    const cur = weekStats(ws), prev = weekStats(W.addDays(ws, -7));
    const days = Array.from({ length: 7 }, (_, i) => W.addDays(ws, i));
    const byDate = {};
    workouts().forEach((w) => (byDate[w.date] = byDate[w.date] || []).push(w));

    const week = `<div class="card week tone-train">
        <div class="card-h"><h3>本週</h3><span class="muted sm">${W.fmtDate(ws, 'short')} – ${W.fmtDate(W.addDays(ws, 6), 'short')}</span></div>
        <div class="stat3 flat">
          <div><span>訓練次數</span><b>${cur.count}<small>次</small></b><em class="${cur.count >= prev.count ? 'good' : ''}">上週 ${prev.count}</em></div>
          <div><span>運動消耗</span><b>${cur.kcal.toLocaleString()}<small>kcal</small></b><em>${cur.minutes} 分・上週 ${prev.kcal.toLocaleString()}</em></div>
          <div><span>總訓練量</span><b>${fmtVol(cur.volume)}</b><em>上週 ${fmtVol(prev.volume).replace(/<[^>]+>/g, '')}</em></div>
        </div></div>`;

    // 常練動作
    const freq = {};
    workouts().forEach((w) => (w.exercises || []).forEach((e) => { if ((e.sets || []).length) freq[e.name] = (freq[e.name] || 0) + 1; }));
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const topHtml = top.length ? `<div class="sec-head"><h2>常練動作</h2><span class="muted sm">點進去看進步</span></div>
      <div class="ex-grid">${top.map(([name, c]) => {
        const info = exInfo(name);
        const h = exHistory(name);
        const cs = info.k === 'c' ? cardioSeries(h) : null;
        const best = Math.max(0, ...(cs ? cs.list : h).map((x) => exScore(x.e, info.k)));
        const maxW = Math.max(0, ...h.flatMap((x) => (x.e.sets || []).map((s) => n(s.w))));
        const lbl = info.k === 'w' && !best ? '最大重量' : cs ? cs.label : SCORE_LABEL[info.k];
        const val = info.k === 'w' ? num(best || maxW, 1) + 'kg' : cs ? num(best, cs.unit === 'd' ? 1 : 0) + cs.u : num(best, 0);
        return `<a class="ex-tile" href="#/training/ex/${encodeURIComponent(name)}"><b>${esc(name)}</b>
          <span>${c} 次・${lbl} <strong>${val}</strong></span></a>`;
      }).join('')}</div>` : '';

    const list = workouts().slice().reverse();
    const groups = {};
    list.forEach((w) => (groups[w.date.slice(0, 7)] = groups[w.date.slice(0, 7)] || []).push(w));

    return trainSeg('log') + W.pageHead('訓練日誌', esc((W.S.data.settings || {}).gym || '健身工廠'), { right: `<a class="icon-btn solid" href="#/training/new" aria-label="新增訓練">${icon('plus')}</a>` }) +
      week + calendar(byDate) + trainAnalysis() + topHtml +
      (list.length ? Object.keys(groups).map((m) => `<div class="sec-head"><h2>${+m.slice(5)} 月</h2><span class="muted sm">${groups[m].length} 次</span></div>
        <div class="card list-card">${groups[m].map(woRow).join('')}</div>`).join('')
        : W.empty('dumbbell', '還沒有訓練紀錄', '每次訓練記下動作、重量、次數，就能看到每個動作的進步曲線。', `<a class="btn primary" href="#/training/new">${icon('plus')}記錄第一次訓練</a>`)) +
      '<div class="foot-space"></div>';
  }
  viewTraining.mount = (v) => {
    $$('.wd, .cal-d', v).forEach((b) => (b.onclick = () => openDay(b.dataset.day)));
    $$('[data-cal]', v).forEach((b) => (b.onclick = () => {
      LS.set('wo.calMonth', b.dataset.cal);
      W.render.keepScroll = true; W.render();
    }));
  };

  /** 訓練分析：近 8 週訓練量、近 30 天部位分佈 */
  function trainAnalysis() {
    const list = workouts();
    if (!list.length) return '';
    const t = W.today();
    const ws0 = W.weekStart(t);
    const weeks = [];
    for (let i = 7; i >= 0; i--) {
      const s = W.addDays(ws0, -7 * i);
      const st = weekStats(s);
      weeks.push({ label: W.fmtDate(s, 'short'), value: st.volume / 1000, count: st.count, cls: i === 0 ? 'today' : '' });
    }
    const recent = list.filter((w) => W.daysBetween(w.date, t) < 30);
    const sets = {};
    recent.forEach((w) => (w.exercises || []).forEach((e) => {
      const c = e.cat || exInfo(e.name).c;
      if (c === '有氧') return;
      sets[c] = (sets[c] || 0) + (e.sets || []).length;
    }));
    const split = CATS.filter((c) => sets[c]).map((c) => ({ label: c, value: sets[c], text: `${Math.round((sets[c] / 30) * 7)}<small>組/週</small>` })).sort((a, b) => b.value - a.value);
    const cardio = W.sum(recent, (w) => W.sum((w.exercises || []).filter((e) => (e.cat || exInfo(e.name).c) === '有氧'), (e) => W.sum(e.sets || [], (s) => s.m)));
    const rpes = recent.filter((w) => w.rpe);
    const durs = recent.filter((w) => w.duration);
    return `<div class="card tone-train">
      <div class="card-h"><h3>訓練分析</h3><span class="muted sm">近 30 天</span></div>
      <div class="ana">
        <div><span>訓練次數</span><b>${recent.length}<small>次</small></b><em>每週 ${num(recent.length / 30 * 7, 1)} 次</em></div>
        <div><span>平均時長</span><b>${durs.length ? Math.round(W.sum(durs, (w) => w.duration) / durs.length) : '–'}<small>分</small></b><em>有氧 ${Math.round(cardio)} 分</em></div>
        <div><span>平均強度</span><b>${rpes.length ? num(W.sum(rpes, (w) => w.rpe) / rpes.length, 1) : '–'}<small>RPE</small></b><em>${coachSessions().filter((w) => W.daysBetween(w.date, t) < 30).length} 堂教練課</em></div>
      </div>
      <div class="sub-h">每週訓練量（噸）</div>
      ${C.bars({ items: weeks.map((w) => ({ label: w.label, value: Math.round(w.value * 10) / 10, cls: w.cls })), height: 105 })}
      ${split.length ? `<div class="sub-h">部位分佈（組數）</div>${C.hbars(split)}
        <p class="hint">肌肥大建議每個部位每週約 10–20 組；長期偏少的部位可以請教練加強。</p>` : ''}
    </div>`;
  }

  function openDay(day) {
    if (!day) return;
    const l = workouts().filter((w) => w.date === day);
    if (l.length === 1) location.hash = '#/training/w/' + l[0].id;
    else if (l.length > 1) sheet(`<div class="sheet-body"><h3>${W.fmtDate(day, 'mdw')}</h3>${l.map((w) => `<a class="act" href="#/training/w/${w.id}"><span class="act-ic">${icon(w.isCoach === 'V' ? 'whistle' : 'dumbbell')}</span><div><b>${esc(w.title)}</b><span>${esc(w.summary || '')}</span></div>${icon('chevron', 'chev')}</a>`).join('')}</div>`, (wr, close) => $$('a', wr).forEach((a) => a.addEventListener('click', close)));
    else if (day <= W.today()) location.hash = '#/training/new?date=' + day;
  }

  function calendar(byDate) {
    const t = W.today();
    const month = LS.get('wo.calMonth', t.slice(0, 7));
    const first = month + '-01';
    const d0 = W.parseDate(first);
    const daysIn = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
    const lead = (d0.getDay() + 6) % 7;
    const prevM = W.addDays(first, -1).slice(0, 7), nextM = W.addDays(first, 32).slice(0, 7);
    const cnt = Object.keys(byDate).filter((d) => d.startsWith(month)).length;
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span></span>';
    for (let i = 1; i <= daysIn; i++) {
      const d = `${month}-${W.p2(i)}`;
      const l = byDate[d] || [];
      cells += `<button class="cal-d ${l.length ? 'done' : ''} ${l.some((w) => w.isCoach === 'V') ? 'coach' : ''} ${d === t ? 'today' : ''} ${d > t ? 'future' : ''}" data-day="${d}">${i}</button>`;
    }
    return `<div class="card cal tone-train">
      <div class="cal-h"><button data-cal="${prevM}">${icon('back')}</button><b>${d0.getFullYear()} 年 ${d0.getMonth() + 1} 月</b><span class="muted sm">${cnt} 天</span><button data-cal="${nextM}" ${month >= t.slice(0, 7) ? 'disabled' : ''}>${icon('chevron')}</button></div>
      <div class="cal-g">${['一', '二', '三', '四', '五', '六', '日'].map((x) => `<em>${x}</em>`).join('')}${cells}</div>
      <div class="legend center"><span><i style="background:var(--ink)"></i>訓練</span><span><i style="background:var(--accent)"></i>教練課</span></div>
    </div>`;
  }

  function woRow(w) {
    const vol = woVol(w);
    return `<a class="wo-row" href="#/training/w/${w.id}">
      <div class="rec-date"><b>${W.fmtDate(w.date, 'short')}</b><span>週${W.WD[W.parseDate(w.date).getDay()]}</span></div>
      <div class="wo-main"><b>${esc(w.title || '訓練')}${w.isCoach === 'V' ? ` <span class="pill ok">教練課${w.sessionNo ? ' #' + w.sessionNo : ''}</span>` : ''}</b>
        <span>${(w.exercises || []).length} 個動作${w.duration ? `・${w.duration} 分` : ''}${vol ? `・${Math.round(vol).toLocaleString()} kg` : ''}${burn(w) ? `・≈${burn(w).total} kcal` : ''}</span></div>
      ${icon('chevron', 'chev')}</a>`;
  }

  /* =========================================================
   * 單次訓練
   * ========================================================= */
  function viewWorkout(id) {
    const w = workouts().find((x) => x.id === id);
    if (!w) return W.pageHead('找不到紀錄', '', { back: '#/training' });
    const vol = woVol(w);
    const bn = burn(w);
    const backTo = w.isCoach === 'V' && LS.get('wo.lastTrainSeg', '') === 'coach' ? '#/coach' : '#/training';
    const coach = w.isCoach === 'V' ? coachCard(w) : '';
    const exs = (w.exercises || []).map((e) => {
      const info = exInfo(e.name);
      const k = e.kind || info.k;
      const bestScore = exScore(e, k);
      const pr = isPR(w, e);
      return `<div class="card ex-view tone-train">
        <div class="card-h">${figBtn(e.name)}<a href="#/training/ex/${encodeURIComponent(e.name)}" class="ex-name"><h3>${esc(e.name)}</h3>${icon('chevron', 'chev')}</a>
          ${pr ? `<span class="pill pr">${icon('trophy')}新紀錄</span>` : `<span class="pill">${esc(e.cat || info.c)}</span>`}</div>
        <table class="sets"><tbody>${(e.sets || []).map((s, i) => `<tr class="${k === 'w' && e1rm(s) === bestScore && bestScore ? 'best' : ''}"><td>${i + 1}</td><td>${setStr(s, k)}</td><td class="muted">${k === 'w' && e1rm(s) ? '1RM≈' + num(e1rm(s), 1) : ''}</td></tr>`).join('')}</tbody></table>
        ${k === 'w' && exVol(e) ? `<div class="ex-foot"><span>訓練量 <b>${Math.round(exVol(e)).toLocaleString()} kg</b></span>${n(e.min) ? `<span>時間 <b>${num(e.min)} 分</b></span>` : ''}${bestScore ? `<span>最佳 1RM≈<b>${num(bestScore, 1)}</b></span>` : '<span class="muted">超過 12 下不估 1RM</span>'}</div>` : ''}
        ${k !== 'c' && n(e.min) && !(k === 'w' && exVol(e)) ? `<div class="ex-foot"><span>時間 <b>${num(e.min)} 分</b></span></div>` : ''}
        ${e.note ? `<p class="ex-note">${icon('note')}${esc(e.note)}</p>` : ''}
      </div>`;
    }).join('');
    return W.pageHead(esc(w.title || '訓練'), `${W.fmtDate(w.date, 'mdw')}${w.location ? '・' + esc(w.location) : ''}`, {
      back: backTo, right: `<a class="icon-btn" href="#/training/edit/${w.id}" aria-label="編輯">${icon('edit')}</a>`,
    }) + `
      <div class="kpis four tone-train">
        <div class="kpi"><span>時長</span><b>${w.duration || '–'}<small>分</small></b></div>
        <div class="kpi"><span>組數</span><b>${woSets(w)}</b></div>
        <div class="kpi"><span>訓練量</span><b>${vol ? fmtVol(vol) : '–'}</b></div>
        <div class="kpi"><span>消耗</span><b>${bn ? bn.total : '–'}<small>kcal</small></b></div>
      </div>
      ${bn ? burnCard(w, bn) : ''}
      ${w.rpe || w.tags ? `<div class="tag-row">${(w.tags || '').split(',').filter(Boolean).map((t) => `<span class="pill">${esc(t)}</span>`).join('')}${w.rpe ? `<span class="pill dark">RPE ${w.rpe}・${RPE_TXT[w.rpe]}</span>` : ''}</div>` : ''}
      ${coach}
      ${exs}
      ${w.note ? `<div class="card"><div class="card-h"><h3>備註</h3></div><p class="note">${esc(w.note).replace(/\n/g, '<br>')}</p></div>` : ''}
      <div class="foot-actions">
        <a class="btn ghost" href="#/training/new?copy=${w.id}">${icon('copy')}再做一次</a>
        <button class="btn ghost danger-text" id="woDel">${icon('trash')}刪除</button>
      </div><div class="foot-space"></div>`;
  }
  viewWorkout.mount = (v, id) => {
    const b = $('#woDel', v);
    if (b) b.onclick = async () => {
      if (!(await confirmSheet('刪除這次訓練？', '刪除後無法復原。', '刪除', true))) return;
      if (!(await act('刪除中…', () => W.del('workout', id)))) return;
      W.drop('workout', id);
      toast('已刪除');
      history.length > 1 ? history.back() : (location.hash = '#/training');
    };
  };

  function burnCard(w, bn) {
    return `<details class="card fold tone-train burn" open><summary><h3>熱量消耗 ≈ ${bn.total} kcal</h3><span class="muted sm">淨增加 ${bn.net}</span>${icon('chevron', 'chev')}</summary>
      <div class="bk-list">
        ${bn.rows.map((r) => `<div class="bk-row">
          <div class="bk-top"><b>${esc(r.name)}</b><span class="bk-k">${r.kcal}<small> kcal</small></span></div>
          <div class="bk-m"><span class="pill">${r.method}</span>${r.min} 分</div>
          <div class="bk-d">${esc(r.detail)}</div>
          <div class="bk-f">${r.formula}</div>
        </div>`).join('')}
        <div class="bk-sum">
          <div><span>總消耗</span><b>${bn.total} kcal</b></div>
          <div><span>扣掉靜態代謝</span><b>−${bn.restKcal} kcal</b></div>
          <div class="bk-f">基礎代謝 ${bn.bmr} ÷ 1440 × ${bn.minutes} 分（${bn.src}）</div>
          <div class="bk-net"><span>淨增加</span><b>${bn.net} kcal</b></div>
        </div>
      </div>
      <p class="hint">用你當天的身體數據計算：體重 ${num(bn.bw, 1)} kg、除脂體重 ${num(bn.ffm, 1)} kg、體脂率 ${num(bn.pbf, 1)}%、基礎代謝 ${bn.bmr} kcal、推估最大攝氧量 ${num(bn.vo2max, 0)} ml/kg/分。「淨增加」是扣掉休息也會消耗的部分，適合跟飲食比較。這是估算：速度公式誤差約 ±10%，重訓、器材和球類約 ±20–30%；扶著跑步機扶手時實際會再少 20–30%。</p>
    </details>`;
  }

  function coachCard(w) {
    const byCat = {};
    (w.cues || []).forEach((c) => (byCat[c.cat || '其他'] = byCat[c.cat || '其他'] || []).push(c));
    return `<div class="card coach-card tone-coach">
      <div class="card-h"><h3>${icon('whistle')}教練課${w.sessionNo ? ` <span class="muted">第 ${w.sessionNo} 堂</span>` : ''}</h3><span class="muted sm">${esc(w.coach || '')}</span></div>
      ${w.focus ? `<div class="focus">${esc(w.focus)}</div>` : ''}
      ${CUE_CATS.filter((c) => byCat[c]).map((c) => `<div class="cue-g"><h4>${c}</h4>${byCat[c].map((q) => `<div class="cue">${q.ex ? `<a class="cue-ex" href="#/training/ex/${encodeURIComponent(q.ex)}">${esc(q.ex)}</a>` : ''}<p>${esc(q.text).replace(/\n/g, '<br>')}</p></div>`).join('')}</div>`).join('')}
      ${w.homework ? `<div class="cue-g"><h4>回家功課</h4><p class="note">${esc(w.homework).replace(/\n/g, '<br>')}</p></div>` : ''}
      ${w.nextDate ? `<div class="next-row">${icon('calendar')}下次上課 <b>${W.fmtDate(w.nextDate, 'mdw')}</b><span class="muted">${W.relDay(w.nextDate)}</span></div>` : ''}
    </div>`;
  }

  /* =========================================================
   * 動作歷史
   * ========================================================= */
  function viewExercise(name) {
    const info = exInfo(name);
    const h = exHistory(name).filter((x) => (x.e.sets || []).length);
    const k = info.k;
    const cs = k === 'c' ? cardioSeries(h) : null;
    let pts = (cs ? cs.list : h).map((x) => ({ date: x.w.date, value: exScore(x.e, k) })).filter((p) => p.value);
    const maxW = Math.max(0, ...h.flatMap((x) => (x.e.sets || []).map((s) => n(s.w))));
    const maxVol = Math.max(0, ...h.map((x) => exVol(x.e)));
    const best = Math.max(0, ...pts.map((p) => p.value));
    // 全部都是高次數組（>12 下）時沒有 1RM 可估，趨勢改看每次的最大重量
    let trendLbl = cs ? cs.label : SCORE_LABEL[k];
    if (k === 'w' && !pts.length) {
      pts = h.map((x) => ({ date: x.w.date, value: Math.max(0, ...(x.e.sets || []).map((s) => n(s.w))) })).filter((p) => p.value);
      trendLbl = '最大重量';
    }
    const cues = [];
    coachSessions().forEach((w) => (w.cues || []).forEach((c) => { if (c.ex === name) cues.push({ c, w }); }));
    cues.sort((a, b) => b.w.date.localeCompare(a.w.date));
    const stats = k === 'w'
      ? [['估計 1RM', best ? num(best, 1) : '–', best ? 'kg' : ''], ['最大重量', num(maxW, 1), 'kg'], ['單次最大量', Math.round(maxVol).toLocaleString(), 'kg'], ['練過', h.length, '次']]
      : [[cs ? cs.label : SCORE_LABEL[k], num(best, cs && cs.unit === 'd' ? 1 : 0), cs ? cs.u : k === 't' ? '秒' : k === 'b' ? '下' : ''], ['練過', h.length, '次']];
    return W.pageHead(esc(name), `${esc(info.c)}・${KIND_LABEL[k]}`, { back: '#/training' }) + `
      <div class="kpis tone-train ${stats.length === 4 ? 'four' : ''}">${stats.map(([l, v, u]) => `<div class="kpi"><span>${l}</span><b>${v}<small>${u}</small></b></div>`).join('')}</div>
      ${figCard(name)}
      ${pts.length ? `<div class="card chart-card tone-train"><div class="chart-head"><div><span class="muted">${trendLbl}趨勢</span></div></div>
        ${C.timeChart({ series: [{ points: pts, line: true, dots: true, cls: 'raw' }], height: 150 })}
        ${k === 'w' ? `<p class="muted sm center">${best ? '估計 1RM = 重量 × (1 + 次數 ÷ 30)，用來比較不同次數的組；' : ''}超過 12 下的組不估 1RM</p>` : ''}</div>` : ''}
      ${cues.length ? `<div class="sec-head"><h2>教練提醒</h2><span class="muted sm">${cues.length} 則</span></div>
        <div class="card list-card tone-coach">${cues.map(({ c, w }) => `<a class="cue-row" href="#/training/w/${w.id}"><span class="pill ok">${esc(c.cat || '其他')}</span><p>${esc(c.text)}</p><em>${W.fmtDate(w.date, 'short')}</em></a>`).join('')}</div>` : ''}
      <div class="sec-head"><h2>紀錄</h2></div>
      <div class="card list-card">${h.length ? h.slice().reverse().map((x) => `<a class="hist-row" href="#/training/w/${x.w.id}">
          <div class="rec-date"><b>${W.fmtDate(x.w.date, 'short')}</b><span>${x.w.date.slice(0, 4)}</span></div>
          <div class="hist-sets">${(x.e.sets || []).map((s) => `<span>${setStr(s, k)}</span>`).join('')}${x.e.note ? `<em>${esc(x.e.note)}</em>` : ''}</div>
          ${isPR(x.w, x.e) ? `<span class="pr-ic">${icon('trophy')}</span>` : ''}</a>`).join('') : '<p class="muted sm pad">還沒有紀錄</p>'}</div>
      <div class="foot-space"></div>`;
  }

  /* =========================================================
   * 編輯器
   * ========================================================= */
  function blankDraft(opts = {}) {
    const st = W.S.data.settings || {};
    const lastCoach = coachSessions().slice(-1)[0];
    return {
      id: '', date: opts.date || W.today(), title: '', tagAdd: [], tagOff: [], duration: '', rpe: '', location: st.gym || '健身工廠', note: '',
      exercises: [], isCoach: !!opts.coach, coach: (st.coach && st.coach.name) || (lastCoach && lastCoach.coach) || '',
      sessionNo: '', focus: '', cues: [], homework: '', nextDate: '',
    };
  }
  /* 部位：依動作自動判斷；tagAdd／tagOff 是使用者手動多加、關掉的 */
  const autoTags = (exercises) => [...new Set((exercises || []).map((e) => e.cat || exInfo(e.name).c).filter((c) => c && c !== '其他'))];
  const tagsOf = (d, exercises) => {
    const auto = autoTags(exercises);
    return auto.filter((c) => !d.tagOff.includes(c)).concat(d.tagAdd.filter((c) => !auto.includes(c)));
  };
  function initTags(d, keepOff) {
    const auto = autoTags(d.exercises), old = d.tags || [];
    d.tagAdd = old.filter((c) => !auto.includes(c));
    d.tagOff = keepOff && old.length ? auto.filter((c) => !old.includes(c)) : [];
    delete d.tags;
    return d;
  }
  /** 沒填標題時用的標題 */
  function autoTitle(tags, exercises, isCoach, focus) {
    if (isCoach && focus) return focus;
    if (tags.length) return tags.join('＋');
    // 只做了「其他」分類的運動（籃球、高爾夫…）時，用運動名稱
    const sports = [...new Set(exercises.filter((e) => e.cat === '其他').map((e) => e.name.replace(/（.*?）/g, '')))].slice(0, 3);
    return sports.length ? sports.join('＋') : isCoach ? '教練課' : '訓練';
  }
  function fromRecord(w, copy) {
    const d = JSON.parse(JSON.stringify(w));
    d.tags = (w.tags || '').split(',').filter(Boolean);
    // 標題當初是自動產生的 → 留空，動作改了標題會跟著變
    if (d.title === autoTitle(d.tags, w.exercises || [], w.isCoach === 'V', w.focus)) d.title = '';
    d.isCoach = w.isCoach === 'V';
    d.cues = d.cues || [];
    d.exercises = d.exercises || [];
    if (copy) {
      Object.assign(d, { id: '', date: W.today(), note: '', isCoach: false, cues: [], focus: '', homework: '', nextDate: '', sessionNo: '' });
      d.exercises.forEach((e) => { e.sets = e.sets.map(() => ({})); delete e.min; }); // 保留組數，數值顯示為上次提示
    }
    return initTags(d, true);
  }
  const DKEY = 'wo.draftWorkout';
  let D = null; // 編輯中的草稿

  function viewEditor(id) {
    const q = W.query();
    const isNew = !id;
    const key = isNew ? 'new:' + (q.copy || '') + (q.coach || '') + (q.date || '') : 'edit:' + id;
    const saved = LS.get(DKEY, null);
    // 未送出的草稿保留 12 小時（避免切 App 時資料遺失）
    if (saved && saved.key === key && saved.d && Date.now() - (saved.ts || 0) < 432e5) D = saved.d;
    else if (id) {
      const w = workouts().find((x) => x.id === id);
      if (!w) return W.pageHead('找不到紀錄', '', { back: '#/training' });
      D = fromRecord(w);
    } else if (q.copy) {
      const w = workouts().find((x) => x.id === q.copy);
      D = w ? fromRecord(w, true) : blankDraft();
    } else D = blankDraft({ date: q.date, coach: q.coach === '1' });
    D._key = key;
    if (!D.tagAdd) initTags(D, !isNew); // 改版前留下的草稿
    const orig = id && workouts().find((x) => x.id === id);
    D._legacy = !!orig && isLegacyTime(orig);
    if (D.isCoach && !D.sessionNo) D.sessionNo = defaultSessionNo();
    const coachHint = '例如：深蹲時膝蓋對準腳尖方向；或：每天蛋白質至少 120g';
    return W.pageHead(isNew ? (D.isCoach ? '記錄教練課' : '記錄訓練') : '編輯訓練', isNew ? '' : W.fmtDate(D.date, 'mdw'), { back: id ? '#/training/w/' + id : D.isCoach ? '#/coach' : '#/training' }) + `
      <div class="card form-card">
        <div class="frow"><label>日期</label><input type="date" class="inp" data-k="date" value="${D.date}" max="${W.today()}"></div>
        <div class="frow"><label>標題</label><input class="inp" data-k="title" value="${esc(D.title)}" placeholder="可留空自動產生"></div>
        <div class="frow col"><label>部位 <span class="muted sm">依動作自動選，點一下可增減</span></label><div class="chips wrap" id="tagChips">${CATS.map((c) => `<button type="button" class="chip sm" data-tag="${c}">${c}</button>`).join('')}</div></div>
        <div class="frow col"><label>整體強度 RPE <span class="muted sm" id="rpeTxt">${D.rpe ? D.rpe + '・' + RPE_TXT[D.rpe] : '1 很輕鬆 – 10 極限'}</span></label>
          <div class="rpe">${Array.from({ length: 10 }, (_, i) => `<button type="button" data-rpe="${i + 1}" class="${+D.rpe === i + 1 ? 'on' : ''}">${i + 1}</button>`).join('')}</div></div>
        <div class="frow"><label>地點</label><input class="inp" data-k="location" value="${esc(D.location)}" list="locList"></div>
        <datalist id="locList">${[...new Set(workouts().map((w) => w.location).filter(Boolean))].map((l) => `<option value="${esc(l)}">`).join('')}</datalist>
      </div>

      <div class="card form-card coach-box ${D.isCoach ? 'on' : ''}">
        <label class="switch-row"><span>${icon('whistle')}<b>這是教練課</b></span><input type="checkbox" id="isCoach" ${D.isCoach ? 'checked' : ''}><i class="switch"></i></label>
        <div class="coach-fields">
          <div class="frow"><label>教練</label><input class="inp" data-k="coach" value="${esc(D.coach)}" list="coachList" placeholder="教練名字"></div>
          <datalist id="coachList">${[...new Set(coachSessions().map((w) => w.coach).filter(Boolean))].map((l) => `<option value="${esc(l)}">`).join('')}</datalist>
          <div class="frow"><label>第幾堂</label><input class="inp num w70" inputmode="numeric" data-k="sessionNo" value="${esc(D.sessionNo)}"></div>
          <div class="frow"><label>課程主題</label><input class="inp" data-k="focus" value="${esc(D.focus)}" placeholder="例如：深蹲動作模式"></div>
          <div class="frow col"><label>教練重點<span class="muted sm">　教練教的、提醒的都記這裡</span></label><div id="cueList"></div>
            <button type="button" class="btn ghost sm" id="addCue">${icon('plus')}新增重點</button><p class="hint">${coachHint}</p></div>
          <div class="frow col"><label>回家功課</label><textarea class="inp" rows="2" data-k="homework" placeholder="例如：每天髖關節伸展 2 組">${esc(D.homework)}</textarea></div>
          <div class="frow"><label>下次上課</label><input type="date" class="inp" data-k="nextDate" value="${esc(D.nextDate)}"></div>
        </div>
      </div>

      <div class="sec-head"><h2>動作</h2><span class="muted sm" id="exCount"></span></div>
      ${D._legacy ? `<p class="hint">這筆舊紀錄是用總時長 ${esc(D.duration)} 分計算。只要填了任何一個動作的時間，就會改成逐個動作計算。</p>` : ''}
      <div id="exList"></div>
      <button type="button" class="btn ghost block add-ex" id="addEx">${icon('plus')}新增動作</button>

      <div class="card form-card"><div class="frow col"><label>備註</label><textarea class="inp" rows="3" data-k="note" placeholder="今天狀況、睡眠、哪裡不舒服…">${esc(D.note)}</textarea></div></div>
      <div class="sticky-cta"><button class="btn primary block" id="woSave">${icon('check')}儲存</button></div>`;
  }

  function defaultSessionNo() {
    const pkg = coachPkg();
    const list = coachSessions().filter((w) => w.id !== D.id && w.date <= D.date && (!pkg.start || w.date >= pkg.start));
    return list.length + 1;
  }

  function persist() { if (D) LS.set(DKEY, { key: D._key, d: D, ts: Date.now() }); }

  viewEditor.mount = (v) => {
    if (!D) return;
    const exList = $('#exList', v), cueList = $('#cueList', v);
    // 輸入時只更新文字，不重畫欄位（避免游標跳掉）
    const drawGoals = () => $$('[data-goal]', exList).forEach((el) => {
      const e = D.exercises[+el.dataset.goal];
      const g = nextGoal(e, lastPerf(e.name, D.id), D.date);
      el.hidden = !g;
      if (!g) return;
      const ok = g.met(e.sets);
      el.classList.toggle('ok', ok);
      el.innerHTML = `${icon(ok ? 'check' : 'target')}<div><b>${ok ? '達標' : '今天目標'}</b>${esc(g.text)}<em>${esc(g.hint)}</em></div>`;
    });
    const drawTime = () => {
      const min = keepTotal() ? +D.duration : Math.round(W.sum(D.exercises, exMinutes));
      $('#exCount', v).textContent = D.exercises.length ? `${D.exercises.length} 個動作・${W.sum(D.exercises, (e) => e.sets.length)} 組${min ? `・${min} 分` : ''}` : '';
      $$('[data-est]', exList).forEach((el) => (el.textContent = minHint(D.exercises[+el.dataset.est])));
      drawGoals();
    };
    const drawTags = () => {
      const auto = autoTags(D.exercises);
      D.tagOff = D.tagOff.filter((c) => auto.includes(c)); // 動作移除後，關掉的設定也一併清掉
      const tags = tagsOf(D, D.exercises);
      $$('#tagChips button', v).forEach((b) => { const on = tags.includes(b.dataset.tag); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      $('[data-k=title]', v).placeholder = tags.length || D.exercises.length || (D.isCoach && D.focus) ? autoTitle(tags, D.exercises, D.isCoach, D.focus) + '（自動）' : '可留空自動產生';
    };
    const renderEx = () => {
      exList.innerHTML = D.exercises.length ? D.exercises.map(exCard).join('') : `<div class="card empty-mini">還沒有動作，點下方「新增動作」</div>`;
      drawTime(); drawTags();
    };
    const renderCues = () => {
      cueList.innerHTML = D.cues.map((c, i) => `<div class="cue-edit" data-c="${i}">
        <div class="cue-top"><select class="inp sm" data-cf="cat">${CUE_CATS.map((x) => `<option ${c.cat === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
        <select class="inp sm" data-cf="ex"><option value="">（不限動作）</option>${[...new Set(D.exercises.map((e) => e.name).concat(c.ex ? [c.ex] : []))].map((x) => `<option ${c.ex === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
        <button type="button" class="x" data-cdel="${i}">${icon('close')}</button></div>
        <textarea class="inp" rows="2" data-cf="text" placeholder="重點內容">${esc(c.text || '')}</textarea></div>`).join('');
    };
    renderEx(); renderCues();

    // 欄位綁定
    v.addEventListener('input', (e) => {
      const t = e.target;
      if (t.dataset.k) D[t.dataset.k] = t.value;
      if (t.dataset.k === 'focus') drawTags();
      if (t.dataset.k === 'date') drawGoals();
      if (t.dataset.f) {
        const ex = D.exercises[+t.closest('[data-i]').dataset.i];
        const set = ex.sets[+t.dataset.j];
        const val = t.value === '' ? '' : +t.value;
        // 公斤和磅填哪個都行，另一格自動換算；清空其中一格就兩格都清空
        if (t.dataset.f === 'lb') {
          if (val === '' || isNaN(val)) { set.w = ''; delete set.lb; } else { set.lb = val; set.w = lbToKg(val); }
          $('[data-f=w]', t.closest('tr')).value = wKg(set);
        } else if (t.dataset.f === 'w') {
          set.w = val; delete set.lb;
          $('[data-f=lb]', t.closest('tr')).value = isNaN(val) ? '' : wLb(set);
        } else set[t.dataset.f] = val;
      }
      if (t.dataset.em != null) D.exercises[+t.dataset.em].min = t.value === '' ? '' : +t.value;
      if (t.dataset.f || t.dataset.em != null) drawTime();
      if (t.dataset.en != null) D.exercises[+t.dataset.en].note = t.value;
      if (t.dataset.cf) D.cues[+t.closest('[data-c]').dataset.c][t.dataset.cf] = t.value;
      if (t.dataset.k === 'date' && D.isCoach) { D.sessionNo = defaultSessionNo(); $('[data-k=sessionNo]', v).value = D.sessionNo; }
      persist();
    });
    v.addEventListener('change', (e) => { if (e.target.dataset.cf) { D.cues[+e.target.closest('[data-c]').dataset.c][e.target.dataset.cf] = e.target.value; persist(); } });
    v.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.fig) return; // 由全域監聽處理
      if (t.dataset.rest != null) { W.Rest.start(); return; }
      if (t.dataset.tag) {
        const tag = t.dataset.tag;
        const on = tagsOf(D, D.exercises).includes(tag), isAuto = autoTags(D.exercises).includes(tag);
        D.tagAdd = D.tagAdd.filter((x) => x !== tag);
        D.tagOff = D.tagOff.filter((x) => x !== tag);
        if (on && isAuto) D.tagOff.push(tag);
        else if (!on && !isAuto) D.tagAdd.push(tag);
        drawTags();
      } else if (t.dataset.rpe) {
        D.rpe = +t.dataset.rpe;
        $$('.rpe button', v).forEach((b) => b.classList.toggle('on', b === t));
        $('#rpeTxt', v).textContent = D.rpe + '・' + RPE_TXT[D.rpe];
      } else if (t.dataset.addset != null) {
        const ex = D.exercises[+t.dataset.addset];
        const lastSet = ex.sets[ex.sets.length - 1] || {};
        ex.sets.push(Object.assign({}, lastSet));
        renderEx();
      } else if (t.dataset.delset != null) {
        const [i, j] = t.dataset.delset.split(':').map(Number);
        D.exercises[i].sets.splice(j, 1);
        renderEx();
      } else if (t.dataset.fill != null) {
        const ex = D.exercises[+t.dataset.fill];
        const lp = lastPerf(ex.name, D.id);
        if (lp) { ex.sets = lp.e.sets.map((s) => Object.assign({}, s)); if (n(lp.e.min)) ex.min = n(lp.e.min); }
        renderEx();
      } else if (t.dataset.delex != null) {
        D.exercises.splice(+t.dataset.delex, 1);
        renderEx(); renderCues();
      } else if (t.dataset.up != null) {
        const i = +t.dataset.up;
        if (i > 0) { [D.exercises[i - 1], D.exercises[i]] = [D.exercises[i], D.exercises[i - 1]]; renderEx(); }
      } else if (t.dataset.cdel != null) {
        D.cues.splice(+t.dataset.cdel, 1); renderCues();
      } else return;
      persist();
    });
    $('#isCoach', v).onchange = (e) => {
      D.isCoach = e.target.checked;
      $('.coach-box', v).classList.toggle('on', D.isCoach);
      if (D.isCoach && !D.sessionNo) { D.sessionNo = defaultSessionNo(); $('[data-k=sessionNo]', v).value = D.sessionNo; }
      drawTags(); persist();
    };
    $('#addCue', v).onclick = () => {
      D.cues.push({ cat: '動作要點', ex: D.exercises.length ? D.exercises[D.exercises.length - 1].name : '', text: '' });
      renderCues(); persist();
      const ta = $$('[data-cf=text]', cueList).pop(); ta && ta.focus();
    };
    $('#addEx', v).onclick = () => pickExercise((info) => {
      const lp = lastPerf(info.n, D.id);
      const count = (lp && lp.e.sets.length) || (info.k === 'c' ? 1 : 3);
      D.exercises.push({ name: info.n, cat: info.c, kind: info.k, note: '', sets: Array.from({ length: count }, () => ({})) });
      renderEx(); renderCues(); persist();
      setTimeout(() => { const last = $$('.ex-card', v).pop(); last && last.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50);
    });
    $('#woSave', v).onclick = save;
  };

  /** 編輯舊紀錄、而且還沒填任何動作時間 → 沿用原本的總時長 */
  const keepTotal = () => !!D._legacy && !D.exercises.some((e) => n(e.min));
  function minHint(e) {
    if (n(e.min)) return '含組間休息';
    if (keepTotal()) return '含組間休息';
    const est = Math.round(estMinutes(e));
    return est ? `沒填會用估計的 ${est} 分` : '含組間休息，沒填會依組數估';
  }

  function exCard(e, i) {
    const k = e.kind || exInfo(e.name).k;
    const lp = lastPerf(e.name, D.id);
    const ls = lp ? lp.e.sets : [];
    const [wl, rl] = colLabels(e, k);
    const cols = k === 'w' || k === 'b' ? [['w', wl], ['lb', k === 'b' ? '+磅' : '磅'], ['r', rl]] : k === 't' ? [['t', '秒']] : noDist(e) ? [['m', '分鐘'], ['e', '累的程度']] : /自行車/.test(e.name) ? [['m', '分鐘'], ['d', 'km'], ['e', '累的程度']] : [['m', '分鐘'], ['d', 'km'], ['g', '坡度%'], ['e', '累的程度']];
    const val = (s, f) => (f === 'w' ? wKg(s) : f === 'lb' ? wLb(s) : s[f]);
    const cell = (s, j, f) => f === 'e'
      ? `<select class="inp eff" data-j="${j}" data-f="e"><option value="">依 RPE</option>${EFFORT.map(([v, l]) => `<option value="${v}" ${+s.e === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`
      : `<input class="inp num" inputmode="decimal" data-j="${j}" data-f="${f}" value="${has(val(s, f)) ? val(s, f) : ''}" placeholder="${ls[j] && has(val(ls[j], f)) ? val(ls[j], f) : ls.length && has(val(ls[ls.length - 1], f)) ? val(ls[ls.length - 1], f) : ''}">`;
    return `<div class="card ex-card${k === 'c' ? ' cardio' : ''}" data-i="${i}">
      <div class="ex-h">${figBtn(e.name)}<div class="grow"><b>${esc(e.name)}</b><span class="muted sm">${esc(e.cat || '')}・${kindLabel(k, e.cat)}</span></div>
        <div class="ex-tools">${i > 0 ? `<button type="button" data-up="${i}" aria-label="上移">${icon('back', 'rot90')}</button>` : ''}<button type="button" data-delex="${i}" aria-label="移除">${icon('trash')}</button></div></div>
      ${lp ? `<div class="ex-last"><span>上次 ${W.fmtDate(lp.w.date, 'short')}：${ls.map((s) => setStr(s, k, true)).join('、')}${k !== 'c' && n(lp.e.min) ? `・共 ${num(lp.e.min)} 分` : ''}</span><button type="button" data-fill="${i}">照上次</button></div>` : ''}
      ${lp && !D.id ? `<div class="ex-goal" data-goal="${i}" hidden></div>` : ''}
      <table class="set-tbl"><thead><tr><th>組</th>${cols.map(([, l]) => `<th>${l}</th>`).join('')}<th></th></tr></thead><tbody>
      ${e.sets.map((s, j) => `<tr><td class="si">${j + 1}</td>${cols.map(([f]) => `<td>${cell(s, j, f)}</td>`).join('')}
        <td><button type="button" class="x" data-delset="${i}:${j}">${icon('close')}</button></td></tr>`).join('')}
      </tbody></table>
      ${k === 'c' ? `<p class="muted sm eff-hint">${noDist(e) ? '依「累的程度」估算熱量（沒選就用整體 RPE）' : /自行車/.test(e.name) ? '有填 km 會用平均時速計算，沒填就依「累的程度」' : /登山|健行/.test(e.name) ? 'km 和坡度都填會用速度公式，否則依「累的程度」' : EN.MACHINE[e.name] && e.name !== '跑步機' ? '依「累的程度」和你的心肺能力估算（沒選就用整體 RPE）' : '有填距離（和坡度）會用速度公式，最準。沒填就依「累的程度」'}：${EFFORT.map(([, l, d]) => `<b>${l}</b> ${d}`).join('・')}。</p>` : ''}
      ${k !== 'c' ? `<label class="ex-min"><span>時間</span><input class="inp num" inputmode="decimal" data-em="${i}" value="${has(e.min) ? e.min : ''}" placeholder="–"><span>分鐘</span><em class="muted sm" data-est="${i}"></em></label>` : ''}
      <div class="ex-f"><button type="button" class="btn ghost sm" data-addset="${i}">${icon('plus')}加一組</button>${k !== 'c' ? W.Rest.button() : ''}
        <input class="inp sm grow" data-en="${i}" value="${esc(e.note || '')}" placeholder="備註：座椅高度、握法…"></div>
    </div>`;
  }

  function pickExercise(onPick) {
    const recent = [];
    workouts().slice().reverse().forEach((w) => (w.exercises || []).forEach((e) => { if (!recent.includes(e.name)) recent.push(e.name); }));
    // 做過的動作依最近日期排前面；一打開先停在這次最後加的部位，沒有就用上次看的部位
    const rank = (name) => { const i = recent.indexOf(name); return i < 0 ? Infinity : i; };
    const lastEx = D && D.exercises[D.exercises.length - 1];
    let cat = [lastEx && (lastEx.cat || exInfo(lastEx.name).c), LS.get('wo.pickCat', '')].find((c) => CATS.includes(c)) || CATS[0], q = '';
    sheet(`<div class="sheet-body picker">
        <h3>新增動作</h3>
        <div class="search">${icon('search')}<input id="pq" placeholder="搜尋或輸入新動作名稱" autocomplete="off"></div>
        <div class="chips" id="pcat">${CATS.map((c) => `<button class="chip sm ${c === cat ? 'on' : ''}" data-c="${c}">${c}</button>`).join('')}</div>
        <div class="pick-list" id="plist"></div>
      </div>`, (w, close) => {
      const list = $('#plist', w);
      const draw = () => {
        const ql = q.trim().toLowerCase();
        const custom = recent.filter((r) => !LIB.some((e) => e.n === r)).map(exInfo);
        // 沒打字：只列目前部位；有打字：找全部部位，目前部位的排前面
        const items = LIB.concat(custom).filter((e) => (ql ? (e.n + ' ' + (e.a || '')).toLowerCase().includes(ql) : e.c === cat))
          .map((e, i) => ({ e, i, r: rank(e.n), o: e.c === cat ? 0 : 1 }))
          .sort((a, b) => a.o - b.o || (a.r === b.r ? 0 : a.r - b.r) || a.i - b.i).map((x) => x.e);
        const done = ql ? [] : items.filter((e) => rank(e.n) < Infinity);
        const rest = items.slice(done.length);
        const exact = LIB.concat(custom).some((e) => e.n === q.trim());
        const newBox = q.trim() && !exact ? `<div class="pick-new"><b>新增自訂動作「${esc(q.trim())}」</b>
            <div class="seg sm" id="pkind">${Object.entries(KIND_LABEL).map(([kk, l], i) => `<button class="${i === 0 ? 'on' : ''}" data-k="${kk}">${l}</button>`).join('')}</div>
            <button class="btn primary sm" id="pnew">新增到「${cat}」</button></div>` : '';
        // 有找到現成動作時，自訂新增放到最後，避免重複建立同一台機器
        list.innerHTML = (items.length ? '' : newBox) +
          (done.length ? `<h4>最近做過</h4>${done.map(item).join('')}${rest.length ? '<h4>其他動作</h4>' : ''}` : '') + rest.map(item).join('') + (items.length ? newBox : '');
        $$('[data-n]', list).forEach((b) => (b.onclick = (ev) => {
          const info = exInfo(b.dataset.n);
          // 點左邊小圖 → 先看動作示意，再決定要不要選
          if (ev.target.closest('.pick-fig')) { figSheet(info.n, () => { onPick(info); close(); }); return; }
          onPick(info); close();
        }));
        const pk = $('#pkind', list);
        if (pk) $$('button', pk).forEach((b) => (b.onclick = () => $$('button', pk).forEach((x) => x.classList.toggle('on', x === b))));
        const pn = $('#pnew', list);
        if (pn) pn.onclick = () => { onPick({ n: q.trim(), c: cat, k: $('#pkind .on', list).dataset.k }); close(); };
      };
      const item = (e) => {
        const i = hasFig(e.n) ? FIG.info(e.n) : null;
        const last = rank(e.n) < Infinity ? lastBrief(e.n, D && D.id) : null;
        return `<button class="pick${i ? ' has-fig' : ''}" data-n="${esc(e.n)}">${i ? `<span class="pick-fig">${FIG.svg(e.n)}</span>` : ''}
          <span class="pick-t"><b>${esc(e.n)}${e.a ? ` <small>${esc(e.a.split('|')[0])}</small>` : ''}</b>${i ? `<em>${esc(i.m)}</em>` : ''}</span>${last ? `<span class="pick-last"><b>上次 ${last.main}</b><small>${last.sub}</small></span>` : `<span class="pick-k">${e.c}・${kindLabel(e.k, e.c)}</span>`}</button>`;
      };
      $('#pq', w).oninput = (e) => { q = e.target.value; draw(); };
      $$('#pcat .chip', w).forEach((b) => (b.onclick = () => { cat = b.dataset.c; LS.set('wo.pickCat', cat); $$('#pcat .chip', w).forEach((x) => x.classList.toggle('on', x === b)); draw(); list.scrollTop = 0; }));
      draw();
      const row = $('#pcat', w), on = $('.chip.on', row);
      if (on) row.scrollLeft = on.offsetLeft - row.clientWidth / 2 + on.offsetWidth / 2;
    }, { tall: true });
  }

  async function save() {
    if (!D.date) { toast('請選日期', 'err'); return; }
    const legacy = keepTotal();
    const exercises = D.exercises.map((e) => Object.assign({
      name: e.name, cat: e.cat, kind: e.kind, note: (e.note || '').trim(),
      sets: e.sets.filter(setFilled),
    }, legacy ? {} : { min: kindOf(e) !== 'c' && n(e.min) > 0 ? n(e.min) : '' })).filter((e) => e.sets.length || e.note || e.min);
    if (!exercises.length && !D.isCoach && !D.note) { toast('至少新增一個動作', 'err'); return; }
    const tags = tagsOf(D, exercises);
    const rec = {
      id: D.id || '', date: D.date, tags: tags.join(','),
      title: D.title.trim() || autoTitle(tags, exercises, D.isCoach, D.focus),
      // 時長＝各動作時間加總，給列表、週回顧和試算表用
      duration: legacy ? +D.duration : Math.round(W.sum(exercises, exMinutes)) || '', rpe: D.rpe || '', location: D.location || '', note: (D.note || '').trim(),
      exercises,
      volume: Math.round(W.sum(exercises, exVol)),
      kcal: '',
      summary: exercises.map((e) => {
        const k = e.kind || 'w';
        const best = e.sets.slice().sort((a, b) => (k === 'w' ? e1rm(b) - e1rm(a) : 0))[0];
        return `${e.name} ${best ? setStr(best, k).replace(/ /g, '') : ''}×${e.sets.length}組`;
      }).join('、'),
      isCoach: D.isCoach ? 'V' : '',
      coach: D.isCoach ? D.coach : '', sessionNo: D.isCoach && has(D.sessionNo) ? +D.sessionNo : '',
      focus: D.isCoach ? D.focus : '', cues: D.isCoach ? D.cues.filter((c) => (c.text || '').trim()) : [],
      homework: D.isCoach ? D.homework : '', nextDate: D.isCoach ? D.nextDate : '',
    };
    const bn = burn(rec);
    rec.kcal = bn ? bn.total : '';
    const saved = await act('儲存中…', () => W.save('workout', rec));
    if (!saved) return;
    W.put('workout', saved);
    LS.del(DKEY);
    W.Rest.stop();
    D = null;
    toast(rec.isCoach ? '教練課已記錄' : '訓練已記錄', 'ok');
    location.replace('#/training/w/' + saved.id);
  }

  /* =========================================================
   * 教練課
   * ========================================================= */
  function viewCoach() {
    LS.set('wo.lastTrainSeg', 'coach');
    const pkg = coachPkg();
    const sessions = pkg.all.slice().reverse();
    const next = nextCoachDate();
    const remain = pkg.total ? Math.max(pkg.total - pkg.used, 0) : null;
    const pkgCard = `<div class="card pkg tone-coach">
      <div class="card-h"><h3>課程方案</h3><button class="link-btn" id="pkgEdit">${pkg.total ? '編輯' : '設定'}</button></div>
      ${pkg.total ? `<div class="pkg-main"><div><span class="muted sm">已上</span><div class="big">${pkg.used}<small>/ ${pkg.total} 堂</small></div></div>
          <div class="pkg-remain"><span class="muted sm">剩餘</span><b>${remain}</b><small>堂</small></div></div>
        <div class="goal-bar"><i style="width:${Math.min((pkg.used / pkg.total) * 100, 100)}%"></i></div>
        <div class="goal-row sub"><span>${pkg.name ? '教練 ' + esc(pkg.name) : ''}</span><span>${pkg.start ? W.fmtDate(pkg.start, 'day') + ' 開始' : ''}</span></div>`
        : `<p class="muted sm">設定購買的堂數，就能自動算剩餘堂數。目前已記錄 ${pkg.used} 堂。</p>`}
    </div>`;
    const nextCard = next ? `<div class="card next-card tone-coach">${icon('calendar')}<div><span class="muted sm">下次上課</span><b>${W.fmtDate(next, 'mdw')}</b></div><span class="pill ok">${W.relDay(next)}</span></div>` : '';

    // 教練重點總覽
    const cues = [];
    pkg.all.forEach((w) => (w.cues || []).forEach((c) => cues.push({ c, w })));
    const cueCat = LS.get('wo.cueCat', '');
    return trainSeg('coach') + W.pageHead('教練課', '上課紀錄與重點', { right: `<a class="icon-btn solid" href="#/training/new?coach=1" aria-label="記錄教練課">${icon('plus')}</a>` }) +
      pkgCard + nextCard +
      `<div class="sec-head"><h2>教練重點</h2><span class="muted sm">${cues.length} 則</span></div>` +
      (cues.length ? `<div class="search card-search">${icon('search')}<input id="cueQ" placeholder="搜尋重點、動作…"></div>
        <div class="chips" id="cueCats"><button class="chip sm ${!cueCat ? 'on' : ''}" data-c="">全部</button>${CUE_CATS.filter((c) => cues.some((x) => (x.c.cat || '其他') === c)).map((c) => `<button class="chip sm ${cueCat === c ? 'on' : ''}" data-c="${c}">${c}</button>`).join('')}</div>
        <div id="cueBox">${cueGroups(cues, cueCat, '')}</div>`
        : `<div class="card"><p class="muted sm">上教練課時把教練教的重點記下來（例如「深蹲：膝蓋對準腳尖」），這裡會依動作整理成你的專屬筆記。</p></div>`) +
      `<div class="sec-head"><h2>上課紀錄</h2><span class="muted sm">${sessions.length} 堂</span></div>` +
      (sessions.length ? `<div class="card list-card">${sessions.map((w) => `<a class="wo-row" href="#/training/w/${w.id}">
          <div class="rec-date"><b>${w.sessionNo ? '#' + w.sessionNo : '–'}</b><span>第幾堂</span></div>
          <div class="wo-main"><b>${esc(w.focus || w.title || '教練課')}</b><span>${W.fmtDate(w.date, 'sw')}${(w.cues || []).length ? `・${w.cues.length} 個重點` : ''}${(w.exercises || []).length ? `・${w.exercises.length} 個動作` : ''}</span></div>
          ${icon('chevron', 'chev')}</a>`).join('')}</div>`
        : W.empty('whistle', '還沒有教練課紀錄', '上完課記下這堂練了什麼、教練提醒了什麼。', `<a class="btn primary" href="#/training/new?coach=1">${icon('plus')}記錄教練課</a>`)) +
      '<div class="foot-space"></div>';
  }
  function cueGroups(cues, cat, q) {
    const ql = q.trim().toLowerCase();
    const list = cues.filter(({ c }) => (!cat || (c.cat || '其他') === cat) && (!ql || (c.text + ' ' + (c.ex || '') + ' ' + c.cat).toLowerCase().includes(ql)));
    if (!list.length) return '<p class="muted sm pad">沒有符合的重點</p>';
    const groups = {};
    list.forEach((x) => (groups[x.c.ex || '一般'] = groups[x.c.ex || '一般'] || []).push(x));
    const keys = Object.keys(groups).sort((a, b) => (a === '一般') - (b === '一般') || groups[b].length - groups[a].length);
    return keys.map((k) => `<div class="card cue-card tone-coach"><div class="card-h"><h3>${k === '一般' ? '一般觀念' : `<a href="#/training/ex/${encodeURIComponent(k)}">${esc(k)}</a>`}</h3><span class="muted sm">${groups[k].length}</span></div>
      ${groups[k].sort((a, b) => b.w.date.localeCompare(a.w.date)).map(({ c, w }) => `<a class="cue-row" href="#/training/w/${w.id}"><span class="pill ${c.cat === '姿勢修正' ? 'warn' : 'ok'}">${esc(c.cat || '其他')}</span><p>${esc(c.text)}</p><em>${W.fmtDate(w.date, 'short')}</em></a>`).join('')}</div>`).join('');
  }
  viewCoach.mount = (v) => {
    $('#pkgEdit', v).onclick = editPackage;
    const box = $('#cueBox', v);
    if (!box) return;
    const cues = [];
    coachSessions().forEach((w) => (w.cues || []).forEach((c) => cues.push({ c, w })));
    let cat = LS.get('wo.cueCat', ''), q = '';
    $$('#cueCats .chip', v).forEach((b) => (b.onclick = () => {
      cat = b.dataset.c; LS.set('wo.cueCat', cat);
      $$('#cueCats .chip', v).forEach((x) => x.classList.toggle('on', x === b));
      box.innerHTML = cueGroups(cues, cat, q);
    }));
    $('#cueQ', v).oninput = (e) => { q = e.target.value; box.innerHTML = cueGroups(cues, cat, q); };
  };

  function editPackage() {
    const pkg = coachPkg();
    sheet(`<div class="sheet-body"><h3>課程方案</h3>
      <label class="field"><span>購買堂數</span><input name="total" inputmode="numeric" value="${pkg.total || ''}" placeholder="例如 12"></label>
      <label class="field"><span>方案開始日期</span><input type="date" name="start" value="${pkg.start || (pkg.all[0] && pkg.all[0].date) || W.today()}"></label>
      <label class="field"><span>教練</span><input name="name" value="${esc(pkg.name)}" placeholder="教練名字"></label>
      <p class="muted sm">開始日期之後的教練課才會計入已上堂數。換新方案時改這裡即可。</p>
      <div class="btn-row"><button class="btn primary" data-a="save">儲存</button></div></div>`, (w, close) => {
      $('[data-a=save]', w).onclick = async () => {
        const r = await W.saveSettings({ coach: { total: +$('[name=total]', w).value || 0, start: $('[name=start]', w).value, name: $('[name=name]', w).value.trim() } });
        if (!r) return;
        close(); W.render.keepScroll = true; W.render();
      };
    });
  }

  const viewEditorNew = () => viewEditor('');
  viewEditorNew.mount = viewEditor.mount;
  W.route(/^#\/training$/, viewTraining, { tab: 'training' });
  W.route(/^#\/training\/w\/([\w-]+)$/, viewWorkout, { tab: 'training' });
  W.route(/^#\/training\/ex\/(.+)$/, viewExercise, { tab: 'training' });
  W.route(/^#\/training\/new$/, viewEditorNew, { tab: false });
  W.route(/^#\/training\/edit\/([\w-]+)$/, viewEditor, { tab: false });
  W.route(/^#\/coach$/, viewCoach, { tab: 'training' });
})();
