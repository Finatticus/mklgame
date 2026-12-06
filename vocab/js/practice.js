// ===================== 每日目標與連續天數 =====================
const Goals = {
    conf() { return Object.assign({ reviews: 20, words: 5, study: 1 }, Store.get("goals", {}) || {}); },

    studyToday() {
        const d = Store.get("daily", null);
        return d && d.date === dateKey() ? d.study || 0 : 0;
    },

    // 完成一次學習（一課、一次測驗、一段 AI 練習…）
    mark() {
        Store.set({ daily: { date: dateKey(), study: Goals.studyToday() + 1 } });
        Goals.touch();
        Goals.render();
    },

    // 記下今天有學習（連續天數用，跨裝置同步）
    touch() {
        const days = Store.get("days", []) || [];
        const today = dateKey();
        if (!days.includes(today)) Store.set({ days: [...days, today].slice(-400) });
    },

    // 有複習或有其他學習的日子都算
    streak() {
        const active = new Set((Store.get("days", []) || []).concat(S.log.filter(r => r.lang === S.lang && r.reviews > 0).map(r => r.date)));
        const d = new Date();
        if (!active.has(dateKey(d))) d.setDate(d.getDate() - 1);
        let n = 0;
        while (active.has(dateKey(d))) { n++; d.setDate(d.getDate() - 1); }
        return n;
    },

    progress() {
        const today = dateKey();
        const log = Store.logToday();
        return {
            reviews: log ? log.reviews : 0,
            words: Words.active().filter(w => w.timestamp && dateKey(w.timestamp) === today).length,
            study: Goals.studyToday()
        };
    },

    render() {
        const box = $("today-goals");
        if (!box || !S.user) return;
        const c = Goals.conf(), p = Goals.progress();
        const item = (k, label, unit) => {
            const goal = c[k];
            if (!goal) return "";
            const pct = Math.min(100, Math.round(p[k] / goal * 100));
            return `<div class="goal${pct >= 100 ? " met" : ""}"><div class="goal-top"><span>${label}</span><b>${p[k]}<small>/${goal}${unit}</small></b></div><div class="goal-bar"><div style="width:${pct}%"></div></div></div>`;
        };
        const streak = Goals.streak();
        box.innerHTML = item("reviews", "複習", "") + item("words", "新字", "") + item("study", "學習", "次") +
            `<div class="goal streak"><div class="goal-top"><span>連續</span><b>${streak}<small> 天</small></b></div></div>`;
        const n = Mistakes.list().length;
        $("mistake-badge").textContent = n ? n : "";
    }
};

// ===================== 錯題本 =====================
// 存在雲端設定（依語言分開），最多 150 題；同一題再錯會移到最前面
const Mistakes = {
    MAX: 150,
    list() { return Store.get("mistakes", []) || []; },
    key(x) { return JSON.stringify(x); },

    add(x, src) {
        const k = Mistakes.key(x);
        const list = Mistakes.list();
        const old = list.find(m => Mistakes.key(m.x) === k);
        const rest = list.filter(m => m !== old);
        Store.set({ mistakes: [{ x, src: src || "", at: Date.now(), n: old ? (old.n || 1) + 1 : 1 }, ...rest].slice(0, Mistakes.MAX) });
    },

    remove(x) {
        const k = Mistakes.key(x);
        const list = Mistakes.list();
        if (list.some(m => Mistakes.key(m.x) === k)) Store.set({ mistakes: list.filter(m => Mistakes.key(m.x) !== k) });
    }
};

// 錯題分類（依來源）
const MISTAKE_CATS = [["all", "全部"], ["lesson", "課程練習"], ["test", "測驗"], ["grammar", "文法"], ["verb", "動詞變化"], ["quiz", "單字快問"]];
let mistakeFilter = "all";

function mistakeCat(m) {
    const src = m.src || "";
    if (/測驗|考試/.test(src)) return "test";
    if (src.startsWith("文法")) return "grammar";
    if (src === "動詞變化") return "verb";
    if (src === "單字快問") return "quiz";
    return "lesson";
}

function filteredMistakes() {
    return Mistakes.list().map((m, i) => ({ m, i })).filter(({ m }) => mistakeFilter === "all" || mistakeCat(m) === mistakeFilter);
}

function renderMistakes() {
    const all = Mistakes.list();
    const counts = {};
    all.forEach(m => { const c = mistakeCat(m); counts[c] = (counts[c] || 0) + 1; });
    if (mistakeFilter !== "all" && !counts[mistakeFilter]) mistakeFilter = "all";
    $("mistakes-filter").innerHTML = MISTAKE_CATS.filter(([k]) => k === "all" || counts[k])
        .map(([k, name]) => `<option value="${k}"${k === mistakeFilter ? " selected" : ""}>${name}（${k === "all" ? all.length : counts[k]}）</option>`).join("");
    show("mistakes-filter", all.length > 0);
    const rows = filteredMistakes();
    $("mistakes-count").textContent = all.length ? "重練時答對就會移出錯題本" : "";
    show("btn-redo-mistakes", rows.length > 0);
    $("mistakes-list").innerHTML = rows.length ? `<div class="list">${rows.map(({ m, i }) => `
        <div class="list-row static mistake">
            <div class="grow">
                <div class="small">${esc(exPrompt(m.x))}</div>
                <div class="serif">${esc(exAnswer(m.x))}</div>
                <div class="tiny muted">${esc(m.src)}${m.n > 1 ? ` · 錯 ${m.n} 次` : ""}</div>
            </div>
            ${speakBtn(exAnswer(m.x))}
            <button class="icon-btn danger" data-action="removeMistake" data-arg="${i}" title="移除"><i class="icon-x"></i></button>
        </div>`).join("")}</div>`
        : '<div class="empty"><div class="serif">錯題本是空的</div>課程練習、測驗、動詞練習答錯的題目會自動收進來。</div>';
}

Actions.removeMistake = (i) => { Mistakes.remove(Mistakes.list()[Number(i)].x); renderMistakes(); Goals.render(); };

Actions.clearMistakes = async () => {
    if (!(await UI.confirm("清空錯題本", "確定移除所有錯題？", { okLabel: "清空", danger: true }))) return;
    Store.set({ mistakes: [] });
    renderMistakes();
    Goals.render();
};

$("mistakes-filter").addEventListener("change", (e) => { mistakeFilter = e.target.value; renderMistakes(); });

// 重練目前分類裡最近的 20 題
Actions.redoMistakes = () => {
    const list = filteredMistakes().slice(0, 20).map(x => x.m);
    if (!list.length) { showToast("錯題本是空的"); App.go("sec-practice"); Actions.practiceTab("mistakes"); return; }
    openLessonPage({ id: "mistakes", kind: "mistakes", eyebrow: "錯題本", title: "錯題重練", goal: `最近答錯的 ${list.length} 題。答對的會移出錯題本。`, ex: shuffle(list.map(m => m.x)) });
};

// ===================== 句子卡 =====================
const SENT_BOOK = "句子";

const Sent = {
    async save(text, zh) {
        text = String(text || "").trim();
        if (!text) return;
        if (Words.findDuplicate(text, SENT_BOOK)) { showToast("已經存過這個句子"); return; }
        if (!zh) zh = await Svc.translate(text).catch(() => "");
        if (!zh) { showToast("翻譯失敗，請稍後再試", "error"); return; }
        if (!Store.books().includes(SENT_BOOK)) Store.saveBookOrder([...Store.books(), SENT_BOOK]);
        Words.add([{ book: SENT_BOOK, term: text, meaning: zh, pos: "sent." }]);
        refreshBookSelects();
        showToast(`已存到「${SENT_BOOK}」，會出現在每日複習`);
    },
    list() { return Words.active().filter(w => w.pos === "sent."); }
};

document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-save-sent]");
    if (!b) return;
    e.stopPropagation();
    Sent.save(b.dataset.saveSent, b.dataset.zh).then(() => { b.innerHTML = '<i class="icon-check"></i>'; });
});

// ===================== 語音辨識 =====================
const Speech = {
    active: null,
    supported() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); },

    // 聽一句話：回傳辨識出的幾種可能（最多 5 個）；onInterim 會收到說到一半的文字。
    // 說完停頓 silenceMs 毫秒就自動結束（iPhone 常常不會自己結束，也不一定給最終結果）
    listen(lang, { onInterim = null, alternatives = 5, silenceMs = 2000 } = {}) {
        return new Promise((resolve, reject) => {
            const R = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!R) { reject(new Error("unsupported")); return; }
            TTS.stop();
            Speech.stop();
            const r = new R();
            r.lang = lang;
            r.interimResults = true;
            r.maxAlternatives = alternatives;
            let done = false, heard = "", timer = null;
            const quiet = () => {
                clearTimeout(timer);
                if (silenceMs > 0) timer = setTimeout(() => { if (!done) { try { r.stop(); } catch (err) { /* 已經停了 */ } } }, silenceMs);
            };
            r.onresult = (e) => {
                if (done) return;
                const res = e.results[e.results.length - 1];
                if (!res.isFinal) {
                    // 有些瀏覽器把一句話拆成好幾段，全部接起來
                    heard = [...e.results].map(x => x[0].transcript.trim()).filter(Boolean).join(" ");
                    if (onInterim) onInterim(heard);
                    quiet();
                    return;
                }
                done = true;
                clearTimeout(timer);
                const alts = [...res].map(a => a.transcript.trim()).filter(Boolean);
                resolve(alts.length ? alts : (heard ? [heard] : []));
                try { r.stop(); } catch (err) { /* 已經停了 */ }
            };
            r.onerror = (e) => {
                if (done) return;
                done = true;
                clearTimeout(timer);
                // 已經聽到內容時（例如按了結束），就用聽到的
                if (heard && e.error !== "not-allowed" && e.error !== "service-not-allowed") resolve([heard]);
                else reject(new Error(e.error || "error"));
            };
            r.onend = () => {
                clearTimeout(timer);
                if (Speech.active === r) Speech.active = null;
                if (!done) { done = true; resolve(heard ? [heard] : []); }
            };
            Speech.active = r;
            try { r.start(); } catch (err) { done = true; Speech.active = null; reject(new Error("error")); }
        });
    },

    // 連續聽寫（口說題用）：瀏覽器中途自己停下來時會自動接著聽，stop() 回傳全部文字
    dictate(lang, onUpdate, onError) {
        const R = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!R) throw new Error("unsupported");
        TTS.stop();
        Speech.stop();
        // Android Chrome 的連續模式會重複輸出，改成一句一句接
        const continuous = !/Android/i.test(navigator.userAgent);
        const st = { committed: "", session: "", interim: "", running: true, r: null, error: "" };
        Speech.dict = st;
        const text = () => [st.committed, st.session, st.interim].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
        const start = () => {
            const r = new R();
            st.r = r;
            r.lang = lang;
            r.continuous = continuous;
            r.interimResults = true;
            r.onresult = (e) => {
                let fin = "", tmp = "";
                for (let k = 0; k < e.results.length; k++) {
                    const t = e.results[k][0].transcript.trim();
                    if (e.results[k].isFinal) fin += (fin ? " " : "") + t; else tmp += (tmp ? " " : "") + t;
                }
                st.session = fin; st.interim = tmp;
                if (onUpdate) onUpdate(text(), !!tmp);
            };
            r.onerror = (e) => { if (e.error === "not-allowed" || e.error === "service-not-allowed") { st.error = e.error; st.running = false; if (onError) onError(e.error); } };
            r.onend = () => {
                st.committed = [st.committed, st.session, st.interim].filter(Boolean).join(" ");
                st.session = ""; st.interim = "";
                if (Speech.active === r) Speech.active = null;
                if (st.running) setTimeout(() => { if (st.running) start(); }, 150);
                else if (st.done) st.done();
            };
            Speech.active = r;
            try { r.start(); } catch (err) { st.running = false; st.error = "error"; if (onError) onError("error"); }
        };
        start();
        return {
            text,
            get error() { return st.error; },
            stop() {
                return new Promise(resolve => {
                    if (!st.running && !Speech.active) { resolve(text()); return; }
                    st.running = false;
                    st.done = () => resolve(text());
                    try { st.r.stop(); } catch (e) { resolve(text()); }
                    setTimeout(() => resolve(text()), 1500);
                });
            }
        };
    },

    stop() {
        if (Speech.dict) { Speech.dict.running = false; Speech.dict = null; }   // 連續聽寫不要再自動接著聽
        const r = Speech.active; if (r) { try { r.abort ? r.abort() : r.stop(); } catch (e) { /* 已經停了 */ } }
    },
    // 說完了：結束收音，但保留已經聽到的內容
    finish() { const r = Speech.active; if (r) { try { r.stop(); } catch (e) { /* 已經停了 */ } } },

    errorText(e) {
        const m = e && e.message;
        if (m === "unsupported") return "這個瀏覽器不支援語音辨識。iPhone 請用 Safari（iOS 14.5 以上），電腦請用 Chrome 或 Edge。";
        if (m === "not-allowed" || m === "service-not-allowed") return "沒有麥克風權限，請在瀏覽器或系統設定中允許。";
        if (m === "no-speech") return "沒有聽到聲音，請再試一次。";
        if (m === "network") return "語音辨識需要網路連線。";
        if (m === "aborted") return "";
        return "語音辨識失敗，請再試一次。";
    }
};

// ===================== 跟讀 =====================
const Shadow = { text: "", zh: "" };

function shadowTokens(s) {
    return foldAccents(s).replace(/['’]/g, " ").replace(/[^a-z0-9\s-]/g, " ").split(/[\s-]+/).filter(Boolean);
}

// 最長共同子序列：標記目標句裡哪些字有唸到
function lcsFlags(a, b) {
    const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
        dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const flags = new Array(a.length).fill(false);
    let i = 0, j = 0;
    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) { flags[i] = true; i++; j++; }
        else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
        else j++;
    }
    return { flags, n: dp[0][0] };
}

function shadowScore(target, said) {
    const a = shadowTokens(target), b = shadowTokens(said);
    if (!a.length || !b.length) return { score: 0, flags: a.map(() => false) };
    const { flags, n } = lcsFlags(a, b);
    return { score: Math.round(200 * n / (a.length + b.length)), flags };
}

// 把原句依空白切開，對上 shadowScore 的 flags：[{text, n（這段有幾個比對單位）, ok}]
function shadowChunks(text, flags) {
    let k = 0;
    return String(text).trim().split(/\s+/).map(chunk => {
        const n = shadowTokens(chunk).length;
        let ok = true;
        for (let x = 0; x < n; x++) if (!flags[k++]) ok = false;
        return { text: chunk, n, ok };
    });
}

function openShadow(text, zh) {
    Speech.stop();
    Shadow.text = String(text).trim();
    Shadow.zh = zh || "";
    $("shadow-target").textContent = Shadow.text;
    $("shadow-zh").textContent = Shadow.zh;
    $("shadow-result").innerHTML = Speech.supported() ? "" : `<p class="small hint">${esc(Speech.errorText({ message: "unsupported" }))}</p>`;
    $("shadow-rec").disabled = !Speech.supported();
    show("shadow-modal");
    TTS.say(Shadow.text, L().tts);
}

document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-shadow]");
    if (!b) return;
    e.stopPropagation();
    openShadow(b.dataset.shadow, b.dataset.zh);
});

Actions.shadowPlay = (rate) => { TTS.stop(); TTS.speak(Shadow.text, { lang: L().tts, rate: Number(rate) || 1 }); };
Actions.closeShadow = () => { Speech.stop(); TTS.stop(); hide("shadow-modal"); };

Actions.shadowRecord = async () => {
    const btn = $("shadow-rec");
    setBusy(btn, true, '<i class="icon-mic"></i> 請開始唸…');
    $("shadow-result").innerHTML = "";
    try {
        const alts = await Speech.listen(L().tts);
        if (!alts.length) { $("shadow-result").innerHTML = `<p class="small hint">${esc(Speech.errorText({ message: "no-speech" }))}</p>`; return; }
        const best = alts.map(said => ({ said, ...shadowScore(Shadow.text, said) })).sort((a, b) => b.score - a.score)[0];
        // 依原句的字逐一標色（沒唸到的標紅）
        const marked = shadowChunks(Shadow.text, best.flags).map(c => c.n ? `<span class="${c.ok ? "sh-ok" : "sh-miss"}">${esc(c.text)}</span>` : esc(c.text)).join(" ");
        Weak.fromShadow(Shadow.text, best.flags);
        SpeakLog.add("shadow");
        const verdict = best.score >= 90 ? "很標準" : best.score >= 70 ? "不錯" : best.score >= 50 ? "再練練" : "多聽幾次再試";
        $("shadow-result").innerHTML = `
            <div class="shadow-score"><b>${best.score}</b><span>${verdict}</span></div>
            <div class="serif shadow-marked">${marked}</div>
            <p class="small muted mt-8">系統聽到：${esc(best.said)}</p>
            <p class="tiny muted mt-8">分數是語音辨識比對的結果，紅色是沒有被辨識出來的字，可以多聽那幾個字的發音。</p>`;
    } catch (e) {
        $("shadow-result").innerHTML = `<p class="small hint">${esc(Speech.errorText(e))}</p>`;
    } finally {
        setBusy(btn, false);
    }
};

// ===================== 練習頁（寫作、故事、錯題本；口說在 speak.js） =====================
Actions.openPractice = (tab) => { App.go("sec-practice"); Actions.practiceTab(tab || "write"); };

Actions.practiceTab = (tab) => {
    if (!["write", "story", "mistakes"].includes(tab)) tab = "write";
    document.querySelectorAll("#practice-tabs button").forEach(b => b.classList.toggle("on", b.dataset.arg === tab));
    ["write", "story", "mistakes"].forEach(t => show("practice-" + t, t === tab));
    if (tab === "mistakes") renderMistakes();
};

// 程度選單（寫作、故事、對話、口說題共用同一個設定）
const LEVEL_SELECTS = ["write-level", "story-level", "chat-level", "talk-level"];

function fillLevelSelects() {
    const lvKey = "vocab_ai_level_" + S.lang;
    const lv = lsGet(lvKey, S.lang === "fr" ? "A2" : "B1");
    LEVEL_SELECTS.forEach(id => {
        $(id).innerHTML = ["A1", "A2", "B1", "B2"].map(x => `<option value="${x}"${x === lv ? " selected" : ""}>${x} ${LEVEL_NAMES[x]}</option>`).join("");
        $(id).onchange = (e) => { lsSet(lvKey, e.target.value); LEVEL_SELECTS.forEach(o => { $(o).value = e.target.value; }); };
    });
}

function fillAccentKeys(sectionId) {
    document.querySelectorAll(`#${sectionId} .accent-keys`).forEach(box => {
        box.innerHTML = L().accents.map(c => `<button type="button">${c}</button>`).join("");
        box.hidden = !L().accents.length;
    });
}

function renderPracticePage() {
    $("practice-lang").textContent = `${L().name} · ${L().label}`;
    fillLevelSelects();
    fillAccentKeys("sec-practice");
    $("write-text").placeholder = `用${L().label}寫一段文字（幾句到幾段都可以）`;
}

// ===================== 目前使用的 AI 與本月用量（更多頁） =====================
const AI_NAMES = { claude: "Claude", gemini: "Gemini" };
let aiInfoCache = null;

function aiUsageHtml(r) {
    const u = r.usage;
    if (!u) return '<p class="tiny muted mt-8">部署最新的 GAS.gs 後，這裡會顯示本月的用量。</p>';
    const mm = String(u.month).match(/^\d{4}-(\d{2})$/);
    const month = mm ? `${Number(mm[1])} 月` : "本月";
    if (r.provider !== "claude") {
        return `<div class="usage"><div><b>${u.calls}</b><span>${month} AI 呼叫次數</span></div><div><b>US$0</b><span>Gemini 免費額度</span></div></div>
            <p class="tiny muted mt-8">Gemini 用的是免費額度，不計費；每天的次數上限請看 Google AI Studio。</p>`;
    }
    const money = (n) => "US$" + (Number(n) || 0).toFixed(2);
    // 單次花費通常不到一美分，多顯示一位小數
    const each = (n) => n > 0 && n < 0.001 ? "&lt; US$0.001" : "US$" + n.toFixed(3);
    return `<div class="usage"><div><b>${money(u.usd)}</b><span>${month}已用（估算）</span></div><div><b>${u.calls}</b><span>次呼叫</span></div><div><b>${u.calls ? each(u.usd / u.calls) : "–"}</b><span>平均每次</span></div></div>
        ${u.users > 1 ? `<p class="small hint mt-8">這個月有 ${u.users} 個帳號用過 AI，其中你用了 ${money(u.myUsd)}（${u.myCalls} 次）。如果不是你認識的人，建議在 Console 設花費上限或更換金鑰。</p>` : ""}
        <p class="tiny muted mt-8">金額是依每次回覆的 token 數和模型定價估算的，實際扣款以 Anthropic Console 的 Billing 為準。每月 1 號重新計算。</p>`;
}

async function loadAiInfo(force) {
    const box = $("ai-info");
    // 先顯示上次的結果，再向後端要最新的用量
    box.innerHTML = aiInfoCache && !force ? aiInfoCache : '<span class="muted">檢查中…</span>';
    try {
        const r = await Api.call("aiInfo");
        const name = AI_NAMES[r.provider] || r.provider;
        const models = r.fastModel && r.fastModel !== r.model ? `<span class="serif">${esc(r.model || "")}</span>；即時對話用 <span class="serif">${esc(r.fastModel)}</span>` : `<span class="serif">${esc(r.model || "")}</span>`;
        aiInfoCache = (r.ready
            ? `<span class="verdict good">可以使用</span> ${esc(name)} · ${models}`
            : `<span class="verdict warn">尚未設定</span> 目前選用 ${esc(name)}，但 GAS 指令碼屬性裡沒有 ${r.provider === "claude" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY"}。`) + aiUsageHtml(r);
        box.innerHTML = aiInfoCache;
    } catch (e) {
        box.innerHTML = `<span class="muted">${e instanceof ServerError ? "後端還沒有這個功能，請部署最新的 GAS.gs" : "目前離線，無法檢查"}</span>`;
    }
}

Actions.refreshAiInfo = () => loadAiInfo(true);

// ===================== AI 寫作批改 =====================
const WRITE_TOPICS = {
    A1: ["介紹你自己：名字、國籍、工作、興趣", "描述你的家人", "你平常的一天", "你喜歡吃什麼、不喜歡吃什麼", "描述你的房間"],
    A2: ["上個週末你做了什麼", "你最難忘的一次旅行", "寫一封短信邀請朋友來家裡吃飯", "介紹你住的城市", "小時候的你是什麼樣子"],
    B1: ["你對遠距工作的看法", "社群媒體的優點與缺點", "一個影響你很深的人", "如果中了樂透你會怎麼做", "你認為學外語最好的方法"],
    B2: ["城市應該禁止汽車進入市中心嗎？", "人工智慧會怎麼改變工作？", "觀光對當地居民的影響", "年輕人應該先買房還是先旅行？", "評論一部你最近看的電影或書"]
};
let writeTopic = "";

Actions.writeTopic = () => {
    const list = WRITE_TOPICS[$("write-level").value] || WRITE_TOPICS.A2;
    const pool = list.filter(t => t !== writeTopic);
    writeTopic = pool[Math.floor(Math.random() * pool.length)];
    $("write-topic").innerHTML = `題目：<b>${esc(writeTopic)}</b> <button class="link small muted" data-action="writeClearTopic">不用題目</button>`;
    show("write-topic");
};
Actions.writeClearTopic = () => { writeTopic = ""; hide("write-topic"); };

Actions.writeCheck = async () => {
    const text = $("write-text").value.trim();
    if (text.length < 5) { showToast(`請先用${L().label}寫一點內容`, "error"); return; }
    const level = $("write-level").value;
    const btn = $("write-btn");
    setBusy(btn, true, "批改中…");
    try {
        const o = await Svc.aiJSON(`You are an experienced ${L().name} writing teacher for Traditional Chinese (Taiwan) learners at about CEFR ${level}.
${writeTopic ? `The task was (in Chinese): ${writeTopic}\n` : ""}Learner's text:
"""
${text}
"""
Correct it carefully (grammar, spelling, ${S.lang === "fr" ? "accents, agreement, " : ""}word choice, naturalness). Return ONLY JSON:
{"corrected": "the full text with every error fixed, keeping the learner's ideas and wording as much as possible",
 "issues": [{"wrong": "exact wrong fragment from the original", "right": "the correction", "why": "short explanation in Traditional Chinese"}],
 "natural": "a more natural, idiomatic version at the same level",
 "zh": "Traditional Chinese translation of the corrected text",
 "level": "estimated CEFR level of the original, e.g. A2",
 "comment": "2-3 encouraging sentences in Traditional Chinese: what is good and what to work on"}
List at most 12 issues, most important first; use [] if there are none.`, { maxTokens: 8000 });
        Goals.mark();
        const issues = o.issues || [];
        $("write-result").innerHTML = `
            <div class="block-head"><h2>批改結果</h2><span class="small muted">程度約 ${esc(o.level || "–")}</span></div>
            <p class="small">${esc(o.comment || "")}</p>
            <p class="eyebrow mt-16 mb-8">修正後</p>
            <div class="ex">${speakBtn(o.corrected || "")}<div class="grow"><div class="ex-fr">${makeClickable(o.corrected || "")}</div><div class="ex-zh">${esc(o.zh || "")}</div></div></div>
            ${issues.length ? `<p class="eyebrow mt-16 mb-8">${issues.length} 個地方要注意</p>${issues.map(m => `<div class="issue"><div><span class="strike">${esc(m.wrong)}</span> → <span class="serif">${esc(m.right)}</span></div><div class="small muted">${esc(m.why)}</div></div>`).join("")}` : '<p class="small mt-16"><span class="verdict good">沒有錯誤</span></p>'}
            ${o.natural ? `<p class="eyebrow mt-16 mb-8">更自然的寫法</p><div class="ex">${speakBtn(o.natural)}<div class="grow"><div class="ex-fr">${makeClickable(o.natural)}</div></div></div>` : ""}
            <div class="row mt-16"><button class="btn sm" data-action="writeSave"><i class="icon-file-plus"></i> 存到我的文章</button></div>`;
        const title = writeTopic || "寫作練習 " + dateKey();
        Actions.writeSave = (arg, b) => saveAsArticle(title, [o.corrected], [o.zh || ""], "寫作", b);
        $("write-result").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
        showToast("批改失敗：" + e.message, "error", 5000);
    } finally {
        setBusy(btn, false);
    }
};

// 存成「我的文章」（閱讀頁）；存過後按鈕改成「已存」，避免重複存
function saveAsArticle(title, paragraphs, translations, folder, btn) {
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="icon-check"></i> 已存'; }
    const minOrder = S.articles.reduce((m, a) => Math.min(m, a.order || 0), 0);
    const art = { id: uid(), lang: S.lang, title, content: paragraphs.join("\n\n"), parasPerBlock: 1, created: Date.now(), bookmarkIndex: 0, translations, folder, order: minOrder - 1 };
    S.articles = lsGet(articlesKey(), S.articles);
    S.articles.unshift(art);
    Queue.push("saveArticle", { article: art });
    saveArticlesLocal();
    showToast(`已存到閱讀 → 我的文章 →「${folder}」`);
}

// ===================== AI 小故事 =====================
function storyWords(source) {
    const pool = Words.active().filter(w => w.pos !== "sent." && w.term.split(" ").length <= 3);
    if (source === "due") return SRS.dueList().all.filter(w => w.pos !== "sent.").slice(0, 10);
    if (source === "hard") return pool.filter(w => w.lapses > 0).sort((a, b) => b.lapses - a.lapses).slice(0, 10);
    return pool.slice().sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 10);
}

Actions.storyMake = async () => {
    const words = storyWords($("story-source").value);
    if (words.length < 3) { showToast("這個範圍的單字不到 3 個，換一個來源試試", "error"); return; }
    const level = $("story-level").value;
    const len = { A1: 80, A2: 130, B1: 200, B2: 260 }[level];
    const btn = $("story-btn");
    setBusy(btn, true, "寫作中…");
    try {
        const o = await Svc.aiJSON(`Write a short, engaging story in ${L().name} for a CEFR ${level} learner, about ${len} words, that naturally uses ALL of these words or expressions (inflect them as needed): ${words.map(w => w.term).join(", ")}.
Keep the language natural and right for the level. 3–5 paragraphs.
Return ONLY JSON: {"title": "...", "titleZh": "Traditional Chinese", "paragraphs": [{"text": "...", "zh": "Traditional Chinese translation"}], "used": ["each target word exactly as it appears in the story"]}`, { maxTokens: 8000 });
        const paras = (o.paragraphs || []).filter(p => p && p.text);
        if (!paras.length) throw new Error("AI 沒有回傳故事");
        Goals.mark();
        const targets = new Set([...(o.used || []), ...words.map(w => w.term)].flatMap(t => String(t).split(/\s+/)).map(t => foldAccents(t)).filter(t => t.length > 2));
        $("story-result").innerHTML = `
            <h1 class="reader-title">${makeClickable(o.title || "")}</h1>
            <p class="reader-title-zh">${esc(o.titleZh || "")}</p>
            <p class="small muted mb-8">用到的字：${words.map(w => `<span class="serif">${esc(w.term)}</span>`).join("、")}</p>
            ${paras.map(p => `<div class="para"><p class="para-src">${makeClickable(p.text)}</p><p class="para-zh">${esc(p.zh || "")}</p>
                <div class="para-tools"><button data-say="${esc(p.text)}"><i class="icon-volume-2"></i> 朗讀</button><button data-shadow="${esc(p.text)}" data-zh="${esc(p.zh || "")}"><i class="icon-mic"></i> 跟讀</button></div></div>`).join("")}
            <div class="row mt-16"><button class="btn sm" data-action="storySave"><i class="icon-file-plus"></i> 存到我的文章</button><button class="btn sm" data-action="storyMake">再寫一篇</button></div>`;
        $("story-result").querySelectorAll(".cw").forEach(el => { if (targets.has(foldAccents(el.dataset.word))) el.classList.add("target"); });
        Actions.storySave = (arg, b) => saveAsArticle(o.title || "AI 小故事", paras.map(p => p.text), paras.map(p => p.zh || ""), "AI 故事", b);
    } catch (e) {
        showToast("產生失敗：" + e.message, "error", 5000);
    } finally {
        setBusy(btn, false);
    }
};
