// ===================== 程度檢測 =====================
// 四個部分：字彙、文法、聽力、閱讀。每個部分由淺入深出題，連續兩個層級幾乎都不會就停，
// 再回頭把「會一半」的層級多問幾題，所以每個人的題數不同。答錯會倒扣（防止亂猜），「不知道」不扣。
const PLACE_LV = ["A1", "A2", "B1", "B2", "C1", "C2", "C2+"];
const PLACE_SECS = {
    vocab: { name: "字彙", n: 7, first: 4, weight: 0.35, expect: 44, sizes: [600, 600, 1300, 2000, 3500, 6000, 8000],
        intro: "看到單字，選出最接近的中文意思。由常用字到罕見字，越後面越難，不認得很正常。" },
    grammar: { name: "文法", n: 5, first: 3, weight: 0.3, expect: 22,
        intro: "選出最適合填進空格的答案。" },
    listen: { name: "聽力", n: 5, first: 3, weight: 0.15, expect: 9,
        intro: "聽一句話，回答中文問題。每題最多聽三次，看不到文字。請先把手機音量打開。" },
    read: { name: "閱讀", n: 5, first: 2, weight: 0.2, expect: 8,
        intro: "讀一小段文字，回答中文問題。" }
};
const PLACE_PASS = 0.6, PLACE_LOW = 0.25;

const Place = {
    P: null,          // 進行中的測驗（可存檔續測）
    result: null,     // 剛完成的結果（含逐題紀錄）
    plays: 0,

    key() { return `vocab_place_${S.user}_${S.lang}`; },
    save() { if (Place.P) lsSet(Place.key(), Place.P); },
    saved() { const p = lsGet(Place.key(), null); return p && p.lang === S.lang && p.v === 1 ? p : null; },
    clearSaved() { try { localStorage.removeItem(Place.key()); } catch (e) { /* 無法存取 */ } },
    history() { return Store.get("placement", []) || []; },

    data() { return PLACEMENT[S.lang]; },

    // 某個部分、某個層級的全部題目編號
    ids(sec, band) {
        const d = Place.data()[sec];
        if (sec === "vocab") return d.map((x, i) => x[0] === band ? i : -1).filter(i => i >= 0);
        if (sec === "read") { const out = []; d.forEach((p, i) => { if (p.lv === band) p.qs.forEach((q, k) => out.push(i * 10 + k)); }); return out; }
        return d.map((x, i) => x.lv === band ? i : -1).filter(i => i >= 0);
    },

    posClass(pos) { return pos.startsWith("n") ? "n" : pos.startsWith("v") ? "v" : pos.startsWith("adj") ? "adj" : pos; },

    // 組出一題（選項順序打亂）
    build(sec, id) {
        const d = Place.data()[sec];
        let item;
        if (sec === "vocab") {
            const [band, word, pos, zh] = d[id];
            const cls = Place.posClass(pos);
            // 誘答選項：同詞性、難度相近的其他字的中文
            let pool = d.filter(x => x[1] !== word && Place.posClass(x[2]) === cls && Math.abs(x[0] - band) <= 2 && x[3] !== zh);
            if (pool.length < 3) pool = d.filter(x => x[1] !== word && x[3] !== zh);
            const opts = shuffle([zh, ...shuffle(pool).slice(0, 3).map(x => x[3])]);
            item = { band, word, pos, o: opts, a: opts.indexOf(zh) };
        } else if (sec === "read") {
            const p = d[Math.floor(id / 10)], q = p.qs[id % 10];
            item = { band: p.lv, text: p.text, q: q.q, part: id % 10, ...Place.mix(q.o, q.a) };
        } else {
            const x = d[id];
            item = { band: x.lv, q: x.q, text: x.text || "", why: x.why || "", ...Place.mix(x.o, x.a) };
        }
        return { sec, id, ...item };
    },

    mix(o, a) {
        const idx = shuffle(o.map((_, i) => i));
        return { o: idx.map(i => o[i]), a: idx.indexOf(a) };
    },

    // ---------- 出題流程 ----------
    newSection(sec, start) {
        const n = PLACE_SECS[sec].n;
        return { start, cur: start, stage: "up", low: 0, queue: [], bands: Array.from({ length: n }, () => ({ asked: [], r: 0, w: 0 })) };
    },

    p(st, band) {
        const b = st.bands[band];
        return b.asked.length ? Math.max(0, (b.r - b.w / 3) / b.asked.length) : null;
    },

    // 從某個層級還沒問過的題目裡抽 k 題（閱讀照原順序，其他隨機）
    draw(sec, st, band, k) {
        const left = Place.ids(sec, band).filter(id => !st.bands[band].asked.includes(id));
        return (sec === "read" ? left : shuffle(left)).slice(0, k).map(id => ({ band, id }));
    },

    // 下一題；這個部分結束時回傳 null
    advance(sec, st) {
        const conf = PLACE_SECS[sec];
        for (let guard = 0; guard < 40; guard++) {
            if (st.queue.length) return st.queue.shift();
            if (st.stage === "up") {
                if (!st.bands[st.cur].asked.length) { st.queue = Place.draw(sec, st, st.cur, conf.first); if (st.queue.length) continue; }
                const p = Place.p(st, st.cur) || 0;
                st.low = p <= PLACE_LOW ? st.low + 1 : 0;
                if (st.cur < conf.n - 1 && st.low < 2) { st.cur++; continue; }
                // 起點不是最低層級，而且起點沒過：往下找到會的層級為止
                if (st.start > 0 && (Place.p(st, st.start) || 0) < PLACE_PASS) { st.stage = "down"; st.cur = st.start - 1; }
                else st.stage = "refine";
            } else if (st.stage === "down") {
                if (!st.bands[st.cur].asked.length) { st.queue = Place.draw(sec, st, st.cur, conf.first); if (st.queue.length) continue; }
                if ((Place.p(st, st.cur) || 0) >= PLACE_PASS || st.cur === 0) st.stage = "refine";
                else st.cur--;
            } else if (st.stage === "refine") {
                // 會一半的層級，以及「會」和「不會」交界的那兩級，把剩下的題目問完，估得比較準
                st.stage = "done";
                let top = -1;
                st.bands.forEach((b, band) => { if ((Place.p(st, band) || 0) >= PLACE_PASS) top = band; });
                st.bands.forEach((b, band) => {
                    const p = Place.p(st, band);
                    if (p !== null && ((p > 0.2 && p < 0.85) || band === top || band === top + 1)) st.queue.push(...Place.draw(sec, st, band, 99));
                });
            } else return null;
        }
        return null;
    },

    // 每個層級會多少（0–1）：沒測到的，比測過的低就當作會，比測過的高就當作不會
    profile(st) {
        const tested = st.bands.map((b, i) => b.asked.length ? i : -1).filter(i => i >= 0);
        const lo = tested.length ? Math.min(...tested) : 0;
        return st.bands.map((b, i) => b.asked.length ? Place.p(st, i) : (tested.length && i < lo ? 1 : 0));
    },

    // 能力值（各層級相加）→ 程度名稱
    label(a, n) {
        const x = a + 0.2;
        const mi = Math.floor(x) - 1;                    // 已經掌握的最高層級
        if (mi < 0) return { name: "A1 以下", study: "A1", idx: -1 };
        if (mi >= n - 1) return { name: PLACE_LV[n - 1] + (n === 5 ? " 以上" : ""), study: PLACE_LV[n - 1], idx: n - 1 };
        return { name: PLACE_LV[mi] + (x - Math.floor(x) >= 0.5 ? "+" : ""), study: PLACE_LV[mi + 1], idx: mi };
    }
};

// ---------- 首頁 ----------
function renderPlaceHome() {
    show("place-home"); hide("place-quiz"); hide("place-result");
    $("place-lang").textContent = `${L().name} · ${L().label}`;
    const saved = Place.saved();
    const hist = Place.history();
    const last = hist[hist.length - 1];
    const noTts = !("speechSynthesis" in window);
    $("place-home").innerHTML = `
        <p class="small muted">測出你目前的${L().label}程度，結果會用來設定每日推薦單字的難度。題目由淺入深，會依你的作答調整，不會的請選「不知道」，亂猜會讓結果不準。</p>
        ${saved ? `<div class="place-resume"><div class="grow"><b>有一份還沒做完的測驗</b><div class="small muted">已作答 ${saved.log.length} 題 · ${saved.mode === "full" ? "完整檢測" : "只測字彙量"}</div></div>
            <button class="btn primary sm" data-action="placeResume">繼續</button></div>` : ""}
        <div class="list mt-12">
            <div class="list-row" data-action="placeStart" data-arg="full">
                <i class="icon-clipboard-check row-icon"></i>
                <div class="grow"><div class="title">完整檢測</div><div class="meta">字彙、文法、聽力、閱讀 · 約 15 分鐘</div></div>
                <i class="icon-chevron-right chev"></i>
            </div>
            <div class="list-row" data-action="placeStart" data-arg="quick">
                <i class="icon-zap row-icon"></i>
                <div class="grow"><div class="title">只測字彙量</div><div class="meta">估計你認得多少字 · 約 4 分鐘</div></div>
                <i class="icon-chevron-right chev"></i>
            </div>
        </div>
        ${noTts ? '<p class="hint mt-8">這個瀏覽器不支援朗讀，完整檢測會跳過聽力。</p>' : ""}
        ${last ? `<div class="block-head mt-16"><h2>歷次結果</h2></div>
            <div class="list">${hist.slice().reverse().map(h => `<div class="list-row static">
                <div class="grow"><div class="title">${esc(h.name)}${h.m === "quick" ? ' <span class="small muted">字彙</span>' : ""}</div>
                <div class="meta">${esc(h.d)}${h.size ? ` · 約 ${Number(h.size).toLocaleString("en-US")} 字` : ""}${h.parts ? " · " + esc(h.parts) : ""}</div></div></div>`).join("")}</div>` : ""}
        <p class="tiny muted mt-12">這是自我檢測，不是正式的語言檢定（如多益、雅思、DELF）。口說和寫作不在這個測驗裡，可以用「口說」分頁和「AI 寫作批改」練習。</p>`;
}

Actions.openPlacement = () => { App.go("sec-level"); };

Actions.placeStart = async (mode) => {
    if (Place.saved() && !await UI.confirm("重新開始？", "還沒做完的那一份會被捨棄。", { okLabel: "重新開始" })) return;
    let secs = mode === "quick" ? ["vocab"] : ["vocab", "grammar", "listen", "read"];
    if (!("speechSynthesis" in window)) secs = secs.filter(s => s !== "listen");
    Place.P = { v: 1, lang: S.lang, mode, secs, si: 0, st: {}, cur: null, log: [], inter: true, started: Date.now() };
    Place.save();
    renderPlaceQuiz();
};

Actions.placeResume = () => { Place.P = Place.saved(); if (Place.P) renderPlaceQuiz(); };

Actions.placePause = () => { Place.save(); TTS.stop(); Place.P = null; renderPlaceHome(); showToast("已保留進度，下次可以繼續"); };

// ---------- 作答 ----------
function placeSecStart(sec) {
    const P = Place.P;
    // 聽力和閱讀從文法已掌握的層級再往下一級開始，省掉太簡單的題目
    let start = 0;
    if ((sec === "listen" || sec === "read") && P.st.grammar) {
        const g = Place.label(Place.profile(P.st.grammar).reduce((s, x) => s + x, 0), 5);
        start = Math.max(0, Math.min(PLACE_SECS[sec].n - 1, g.idx - 1));
    }
    P.st[sec] = Place.newSection(sec, start);
}

function placeNext() {
    const P = Place.P;
    for (;;) {
        const sec = P.secs[P.si];
        if (!sec) { placeFinish(); return; }
        if (!P.st[sec]) placeSecStart(sec);
        const next = Place.advance(sec, P.st[sec]);
        if (next) { P.cur = Place.build(sec, next.id); Place.plays = 0; break; }
        P.si++; P.cur = null; P.inter = true;
        if (P.secs[P.si]) break;
    }
    Place.save();
    renderPlaceQuiz();
}

function renderPlaceQuiz() {
    const P = Place.P;
    hide("place-home"); hide("place-result"); show("place-quiz");
    const sec = P.secs[P.si];
    if (!sec) { placeFinish(); return; }
    const conf = PLACE_SECS[sec];
    const box = $("place-quiz");
    const head = `<p class="eyebrow">第 ${P.si + 1} 部分，共 ${P.secs.length} 部分 · ${conf.name}</p>`;
    if (P.inter) {
        box.innerHTML = `${head}<h2 class="serif place-title">${conf.name}</h2><p class="mt-8">${conf.intro}</p>
            <p class="small muted mt-8">不確定就選「不知道」。答錯會倒扣，不知道不扣分。</p>
            <div class="row mt-16"><button class="btn primary" data-action="placeGo">開始</button><button class="link muted" data-action="placePause">先暫停</button></div>`;
        return;
    }
    if (!P.cur) { placeNext(); return; }
    const q = P.cur;
    const asked = P.st[sec].bands.reduce((s, b) => s + b.asked.length, 0);
    const pct = Math.round((P.si + Math.min(0.95, asked / conf.expect)) / P.secs.length * 100);
    let body;
    if (sec === "vocab") body = `<div class="place-word serif">${esc(q.word)} <button class="icon-btn" data-action="placeSpeak" title="發音"><i class="icon-volume-2"></i></button></div><p class="small muted">${esc(posLabelText(q.pos))} · 選出最接近的意思</p>`;
    else if (sec === "grammar") body = `<div class="place-q serif">${esc(q.q).replace(/___/g, '<span class="place-blank"></span>')}</div><p class="small muted">選出最適合填進空格的答案</p>`;
    else if (sec === "listen") body = `<div class="place-listen"><button class="btn" data-action="placePlay" id="place-play"><i class="icon-volume-2"></i> <span>播放</span></button><span class="small muted" id="place-plays"></span></div><div class="place-zhq">${esc(q.q)}</div>`;
    else body = `<div class="place-passage serif">${esc(q.text)}</div><div class="place-zhq">${esc(q.q)}</div>`;
    box.innerHTML = `<div class="progress"><div style="width:${pct}%"></div></div>${head}
        <div class="small muted mb-8">第 ${asked + 1} 題</div>${body}
        <div class="choices mt-12">${q.o.map((o, i) => `<button data-place-pick="${i}"${sec === "grammar" ? ' class="serif"' : ""}>${esc(o)}</button>`).join("")}</div>
        <div class="row mt-12"><button class="btn sm" data-place-pick="-1">不知道</button><span class="grow"></span><button class="link small muted" data-action="placePause">暫停，下次繼續</button></div>`;
    if (sec === "listen") { placePlaysText(); setTimeout(() => { if (Place.P && Place.P.cur === q && !Place.plays) Actions.placePlay(); }, 350); }
    window.scrollTo({ top: 0 });
}

function posLabelText(pos) { const p = L().pos.find(x => x[0] === pos); return p ? `${pos} ${p[1]}` : pos; }

function placePlaysText() {
    const left = 3 - Place.plays;
    if ($("place-plays")) $("place-plays").textContent = left > 0 ? `還可以聽 ${left} 次` : "已經聽完三次";
    if ($("place-play")) { $("place-play").disabled = left <= 0; $("place-play").querySelector("span").textContent = Place.plays ? "再聽一次" : "播放"; }
}

Actions.placeGo = () => { Place.P.inter = false; placeNext(); };
Actions.placeSpeak = () => { if (Place.P && Place.P.cur) TTS.say(Place.P.cur.word, L().tts); };
Actions.placePlay = () => {
    const q = Place.P && Place.P.cur;
    if (!q || Place.plays >= 3) return;
    Place.plays++;
    TTS.stop();
    TTS.speak(q.text, { lang: L().tts });
    placePlaysText();
};

$("place-quiz").addEventListener("click", (e) => {
    const b = e.target.closest("[data-place-pick]");
    const P = Place.P;
    if (!b || !P || !P.cur) return;
    const pick = Number(b.dataset.placePick);
    const q = P.cur;
    const band = P.st[q.sec].bands[q.band];
    TTS.stop();
    band.asked.push(q.id);
    if (pick === q.a) band.r++; else if (pick >= 0) band.w++;
    P.log.push({ sec: q.sec, id: q.id, band: q.band, pick: pick >= 0 ? q.o[pick] : "", ok: pick === q.a });
    P.cur = null;
    placeNext();
});

// ---------- 結果 ----------
function placeFinish() {
    const P = Place.P;
    const parts = {};
    let wsum = 0, asum = 0;
    P.secs.forEach(sec => {
        const conf = PLACE_SECS[sec], st = P.st[sec];
        const prof = Place.profile(st);
        const a = prof.reduce((s, x) => s + x, 0);
        const asked = st.bands.reduce((s, b) => s + b.asked.length, 0), right = st.bands.reduce((s, b) => s + b.r, 0);
        parts[sec] = { a, prof, asked, right, lab: Place.label(a, conf.n), tested: st.bands.map(b => b.asked.length > 0) };
        // 字彙有七個層級，其他部分最高到 C1；合併時字彙最多算到 C2
        wsum += conf.weight; asum += conf.weight * Math.min(a, sec === "vocab" ? 6 : 5);
    });
    const overall = asum / wsum;
    const lab = P.mode === "quick" ? parts.vocab.lab : Place.label(overall, 6);
    const size = parts.vocab ? Math.round(parts.vocab.prof.reduce((s, x, i) => s + x * PLACE_SECS.vocab.sizes[i], 0) / 100) * 100 : 0;
    const res = { lang: S.lang, mode: P.mode, secs: P.secs, parts, overall, lab, size, log: P.log, minutes: Math.max(1, Math.round((Date.now() - P.started) / 60000)) };
    Place.result = res;
    Place.P = null;
    Place.clearSaved();
    // 歷次結果存雲端（最多 8 筆），並把每日推薦的程度設成建議學習的那一級
    const hist = Place.history().slice(-7);
    hist.push({ d: dateKey(), m: P.mode, name: lab.name, o: Math.round(overall * 100) / 100, size,
        parts: P.mode === "full" ? P.secs.map(s => `${PLACE_SECS[s].name} ${parts[s].lab.name}`).join("、") : "" });
    Store.set({ placement: hist, recLevel: lab.study });
    renderPlaceResult();
}

function placeBars(part) {
    return `<div class="place-bars">${part.prof.map((p, i) => `<div class="pb${part.tested[i] ? "" : " assumed"}" title="${PLACE_LV[i]}"><div style="height:${Math.round(p * 100)}%"></div><span>${PLACE_LV[i]}</span></div>`).join("")}</div>`;
}

function placeAdvice(res) {
    const tips = [];
    const p = res.parts, lab = res.lab;
    if (res.mode === "full") {
        // 以相同的尺度比較各部分（字彙最多算到 C1），找出最弱和最強的
        const val = (s) => Math.min(p[s].a, 5);
        const order = res.secs.slice().sort((x, y) => val(x) - val(y));
        const weak = order[0], strong = order[order.length - 1];
        if (val(strong) - val(weak) >= 0.8) {
            const how = {
                vocab: "字彙是目前的瓶頸。每天把今日頁的「推薦單字」加進單字本並複習，是最快的補法。",
                grammar: `文法比其他部分弱。到「教室 → 文法」把 ${p.grammar.lab.study} 的章節讀一遍，再做每課的練習。`,
                listen: "聽力比其他部分弱。多用「口說 → 跟讀」，先聽再唸；閱讀頁的文章也可以按朗讀邊聽邊看。",
                read: "閱讀比其他部分弱。每天在「閱讀」分頁讀一篇短新聞，不認得的字點一下就能收進單字本。"
            };
            tips.push(`<b>最需要加強：${PLACE_SECS[weak].name}（${p[weak].lab.name}）。</b>${how[weak]}`);
            tips.push(`你的強項是${PLACE_SECS[strong].name}（${p[strong].lab.name}）。`);
        } else tips.push("四個部分的程度很平均，照目前的方式繼續就好。");
    }
    if (lab.idx >= 0 && lab.idx < 5) tips.push(`建議學習 <b>${lab.study}</b> 的內容：難度剛好比你現在高一點，進步最快。`);
    else if (lab.idx < 0) tips.push("建議從 <b>A1</b> 的第一課開始，先把最常用的字和句型打穩。");
    else tips.push("你的程度已經很高。接下來靠大量閱讀和實際對話累積，遇到不認得的字再收進單字本就好。");
    tips.push(`每日推薦單字的程度已設為 <b>${lab.study}</b>，可以在今日頁更改。`);
    return tips.map(t => `<li>${t}</li>`).join("");
}

function renderPlaceResult() {
    const res = Place.result;
    if (!res) { renderPlaceHome(); return; }
    hide("place-home"); hide("place-quiz"); show("place-result");
    const hist = Place.history();
    const prev = hist.filter(h => h.m === res.mode).slice(-2, -1)[0];
    const d = Place.data();
    const course = Class.levels().includes(res.lab.study) ? res.lab.study : "";
    const aiLv = ["A1", "A2", "B1", "B2"].includes(res.lab.study) ? res.lab.study : "B2";

    // 答錯或不知道的題目
    const miss = res.log.filter(x => !x.ok);
    const words = miss.filter(x => x.sec === "vocab").map(x => d.vocab[x.id]).sort((x, y) => x[0] - y[0]);   // 由常用到罕見
    const studyIdx = Math.max(0, PLACE_LV.indexOf(res.parts.vocab ? res.parts.vocab.lab.study : res.lab.study));
    const fit = words.filter(w => w[0] <= studyIdx);   // 到「建議學習」的那一級為止
    const gram = miss.filter(x => x.sec === "grammar").map(x => ({ x, q: d.grammar[x.id] }));
    const lis = miss.filter(x => x.sec === "listen").map(x => ({ x, q: d.listen[x.id] }));
    const rd = miss.filter(x => x.sec === "read").map(x => ({ x, p: d.read[Math.floor(x.id / 10)], q: d.read[Math.floor(x.id / 10)].qs[x.id % 10] }));

    $("place-result").innerHTML = `
        <p class="eyebrow">${res.mode === "full" ? "整體程度" : "字彙程度"} · ${L().label}</p>
        <div class="place-level serif">${esc(res.lab.name)}</div>
        <p class="small muted">${res.log.length} 題 · ${res.minutes} 分鐘${prev ? ` · 上次（${esc(prev.d)}）是 ${esc(prev.name)}` : ""}</p>
        ${res.size ? `<div class="place-size"><b>約 ${res.size.toLocaleString("en-US")}</b> 個字<span class="small muted">估計你認得的${L().label}字數（同一個字的變化形算一個）${prev && prev.size ? `，上次約 ${Number(prev.size).toLocaleString("en-US")}` : ""}</span></div>` : ""}

        <div class="block-head mt-16"><h2>各部分</h2></div>
        <div class="place-parts">${res.secs.map(s => `<div class="place-part">
            <div class="grow"><div class="title">${PLACE_SECS[s].name} <b>${esc(res.parts[s].lab.name)}</b></div>
            <div class="small muted">答對 ${res.parts[s].right} / ${res.parts[s].asked} 題</div></div>${placeBars(res.parts[s])}</div>`).join("")}</div>
        <p class="tiny muted mt-8">長條是每個層級會多少；淡色的是沒有出題、依其他層級推定的。</p>

        <div class="block-head mt-16"><h2>建議</h2></div>
        <ul class="place-tips">${placeAdvice(res)}</ul>
        <div class="row wrap mt-12">
            ${course ? `<button class="btn sm" data-action="placeCourse" data-arg="${course}">看 ${course} 的課程</button>` : ""}
            <button class="btn sm" data-action="placeAiLevel" data-arg="${aiLv}">把 AI 練習的程度設為 ${aiLv}</button>
            <button class="btn sm" data-action="go" data-arg="sec-today">看今日推薦單字</button>
        </div>

        ${words.length ? `<div class="block-head mt-16"><h2>不認得的字</h2>${fit.length ? `<button class="link small" data-action="placeAddFit"><i class="icon-plus"></i> 加入適合你程度的 ${fit.length} 個</button>` : ""}</div>
            <div class="list">${words.map((w, k) => `<div class="list-row static">
                <div class="grow"><div class="title"><span class="serif">${esc(w[1])}</span> <span class="small muted">${esc(w[2])}</span> ${Freq.tag(w[1])}</div><div class="meta">${esc(w[3])}</div></div>
                <button class="icon-btn" data-place-say="${esc(w[1])}" title="發音"><i class="icon-volume-2"></i></button>
                <button class="icon-btn" data-place-add="${k}" title="加入單字本"><i class="${Words.findAnywhere(w[1]).length ? "icon-check" : "icon-plus"}"></i></button></div>`).join("")}</div>
            <p class="tiny muted mt-8">標示「少用」「罕見」的字不必急著背。</p>` : ""}

        ${gram.length ? `<div class="block-head mt-16"><h2>文法：答錯的題目</h2></div>
            ${gram.map(({ x, q }) => `<div class="place-review"><div class="serif">${esc(q.q).replace(/___/g, `<b class="place-ans">${esc(q.o[q.a])}</b>`)}</div>
                <div class="small muted">${PLACE_LV[q.lv]}${x.pick ? ` · 你選的是 <span class="strike">${esc(x.pick)}</span>` : " · 你選了「不知道」"}</div><div class="small">${esc(q.why)}</div></div>`).join("")}` : ""}

        ${lis.length ? `<div class="block-head mt-16"><h2>聽力：答錯的題目</h2></div>
            ${lis.map(({ x, q }) => `<div class="place-review"><div class="serif">${esc(q.text)} <button class="icon-btn" data-place-say="${esc(q.text)}" title="再聽一次"><i class="icon-volume-2"></i></button></div>
                <div class="small">${esc(q.q)} <b class="place-ans">${esc(q.o[q.a])}</b></div>
                <div class="small muted">${PLACE_LV[q.lv]}${x.pick ? ` · 你選的是 <span class="strike">${esc(x.pick)}</span>` : " · 你選了「不知道」"}</div></div>`).join("")}` : ""}

        ${rd.length ? `<div class="block-head mt-16"><h2>閱讀：答錯的題目</h2></div>
            ${rd.map(({ x, p, q }) => `<div class="place-review"><details><summary class="small muted">${PLACE_LV[p.lv]} 的文章（點開）</summary><div class="serif mt-8">${esc(p.text)}</div></details>
                <div class="small mt-8">${esc(q.q)} <b class="place-ans">${esc(q.o[q.a])}</b></div>
                <div class="small muted">${x.pick ? `你選的是 <span class="strike">${esc(x.pick)}</span>` : "你選了「不知道」"}</div></div>`).join("")}` : ""}

        <div class="row mt-16"><button class="btn" data-action="placeHome">完成</button></div>
        <p class="tiny muted mt-12">程度是依這次作答估計的，前後測可能差半級。隔一兩個月再測一次，比較能看出進步。</p>`;
    Place.words = words; Place.fit = fit;
    Freq.load().then(() => Freq.fill($("place-result")));
    window.scrollTo({ top: 0 });
}

Actions.placeHome = () => renderPlaceHome();
Actions.placeCourse = () => { App.go("sec-class"); Actions.classTab("course"); };
Actions.placeAiLevel = (lv, btn) => {
    lsSet("vocab_ai_level_" + S.lang, lv);
    if (btn) { btn.disabled = true; btn.innerHTML = `<i class="icon-check"></i> AI 練習已設為 ${lv}`; }
};

function placeAddWords(list) {
    const fresh = list.filter(w => !Words.findAnywhere(w[1]).length).map(w => ({ term: w[1], meaning: w[3], pos: w[2], notes: "程度檢測" }));
    return Words.add(fresh).length;
}

Actions.placeAddFit = () => {
    const n = placeAddWords(Place.fit || []);
    showToast(n ? `已加入 ${n} 個字` : "這些字都已經在單字本裡了");
    renderPlaceResult();
};

$("place-result").addEventListener("click", (e) => {
    const say = e.target.closest("[data-place-say]");
    if (say) { TTS.say(say.dataset.placeSay, L().tts); return; }
    const add = e.target.closest("[data-place-add]");
    if (!add) return;
    const w = (Place.words || [])[Number(add.dataset.placeAdd)];
    if (!w) return;
    const n = placeAddWords([w]);
    add.innerHTML = '<i class="icon-check"></i>';
    showToast(n ? "已加入單字本" : "已經在單字本裡了");
});
