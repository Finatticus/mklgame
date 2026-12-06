// ===================== 口說 =====================
// 對話（可免動手）、一分鐘口說、說出來（看中文說外文）、跟讀、發音弱點
const Speak = {
    tab: "chat",

    // 離開口說頁：停掉麥克風、朗讀與計時
    leave() {
        Chat.token++;
        chatStopListen();
        Talk.cancel(true);
        Cards.token++;
        Speech.stop();
        TTS.stop();
    }
};

// 唸完再做下一步；有些瀏覽器不會觸發 onend，所以加上保險的計時
function speakThen(text, done, rate) {
    let fired = false;
    const go = () => { if (!fired) { fired = true; done(); } };
    TTS.stop();
    TTS.speak(text, { lang: L().tts, rate, onend: go });
    setTimeout(go, 2500 + String(text).length * 110);
}

// ---------- 今日口說紀錄（存在這台裝置） ----------
const SPEAK_PLAN = [["shadow", "跟讀", 5, "句"], ["said", "對話", 8, "句"], ["talk", "口說題", 1, "題"]];

const SpeakLog = {
    key() { return `vocab_speaklog_${S.user}_${S.lang}`; },
    today() {
        const d = lsGet(SpeakLog.key(), null);
        return d && d.date === dateKey() ? d : { date: dateKey(), said: 0, talk: 0, cards: 0, shadow: 0 };
    },
    add(k, n = 1) {
        const d = SpeakLog.today();
        d[k] = (d[k] || 0) + n;
        lsSet(SpeakLog.key(), d);
        Goals.touch();
        if (App.current === "sec-speak") SpeakLog.render();
    },
    render() {
        const d = SpeakLog.today();
        $("speak-today").innerHTML = `<span class="eyebrow">今日練習</span>` +
            SPEAK_PLAN.map(([k, name, goal, unit]) => {
                const met = (d[k] || 0) >= goal;
                return `<span class="plan${met ? " met" : ""}">${met ? '<i class="icon-check"></i>' : ""}${name} <b>${d[k] || 0}</b>/${goal} ${unit}</span>`;
            }).join("") + (d.cards ? `<span class="plan">說出來 <b>${d.cards}</b> 張</span>` : "");
    }
};

// ---------- 發音弱點 ----------
// 跟讀時沒被辨識出來的字：{字: {m: 錯幾次, s: 之後連續唸對幾次, c: 出現的句子, t: 時間}}；存在雲端設定
const Weak = {
    MAX: 120,
    all() { return Store.get("weak", {}) || {}; },

    save(w) {
        const keys = Object.keys(w);
        if (keys.length > Weak.MAX) keys.sort((a, b) => w[a].t - w[b].t).slice(0, keys.length - Weak.MAX).forEach(k => delete w[k]);
        Store.set({ weak: w });
    },

    // 去掉標點與法文省音（l'ami → ami），太短的字不記
    clean(chunk) {
        const m = String(chunk).match(WORD_RE);
        if (!m) return "";
        const word = m.join("-").replace(ELISION_RE, "").toLowerCase();
        return word.length >= 3 ? word : "";
    },

    hit(w, word, ok, context) {
        const e = w[word];
        if (!ok) {
            w[word] = { m: (e ? e.m : 0) + 1, s: 0, c: context && context.length <= 160 ? context : (e ? e.c : ""), t: Date.now() };
            return true;
        }
        if (!e) return false;
        e.s = (e.s || 0) + 1;
        if (e.s >= 3) delete w[word];   // 連續唸對三次就移出
        return true;
    },

    fromShadow(text, flags) {
        const w = Weak.all();
        let changed = false;
        shadowChunks(text, flags).forEach(c => {
            const word = Weak.clean(c.text);
            if (word && c.n && Weak.hit(w, word, c.ok, text)) changed = true;
        });
        if (changed) Weak.save(w);
    },

    list() {
        const w = Weak.all();
        return Object.keys(w).map(k => ({ word: k, ...w[k] })).sort((a, b) => b.m - a.m || b.t - a.t);
    },

    // 依拼字給發音提示（最多兩條）
    tips(word) {
        const rules = S.lang === "fr" ? [
            [/(an|am|en|em)(?![aeiouyéèêàânm])/, "an / en：鼻母音，嘴巴張開，氣從鼻子出來，不要唸出 n"],
            [/(on|om)(?![aeiouyéèêàânm])/, "on：鼻母音，嘴唇圓起來，不要唸出 n"],
            [/(ain|ein|in|im|un|um)(?![aeiouyéèêàânm])/, "in / ain / un：鼻母音，嘴角往兩旁拉"],
            [/(?<![aoeq])u(?![aeiouy])/, "u：嘴唇像吹口哨，舌頭放在「ㄧ」的位置，不是 ou"],
            [/(eu|œu)/, "eu：嘴唇圓，舌頭放在「ㄝ」的位置"],
            [/r/, "r：喉嚨後方輕輕摩擦，不是捲舌"],
            [/(oi)/, "oi 唸成 wa"],
            [/[tdsxpz]$/, "字尾的子音通常不發音"]
        ] : [
            [/th/, "th：舌尖輕放在上下齒之間送氣，不是 s、d 或 z"],
            [/r.*l|l.*r/, "r 和 l：r 舌尖往後捲不碰上顎；l 舌尖頂住上排牙齒後方"],
            [/^r|[^aeiou]r/, "r：舌尖往後捲，不碰到嘴巴裡任何地方"],
            [/v/, "v：上齒輕咬下唇並振動，不是 w 或 b"],
            [/(ed|[^aeiou]s|[^aeiou]t|[^aeiou]d|lk|ld|sk)$/, "字尾的子音要輕輕唸出來，不要吞掉，也不要多加母音"],
            [/.{9,}/, "長字先聽重音在哪個音節，重音唸錯比母音唸錯更難懂"]
        ];
        return rules.filter(([re]) => re.test(word)).slice(0, 2).map(r => r[1]);
    }
};

function renderWeak() {
    const list = Weak.list();
    const box = $("speak-weak");
    if (!list.length) {
        box.innerHTML = '<div class="empty"><div class="serif">還沒有紀錄</div>跟讀時沒被辨識出來的字會自動收進這裡，同一個字連續唸對三次就會移出。</div>';
        return;
    }
    box.innerHTML = `
        <div class="row mb-8">
            <span class="small muted grow">跟讀時常沒被辨識出來的字，共 ${list.length} 個。連續唸對三次就會移出。</span>
            <button class="btn primary sm" data-action="weakDrill"><i class="icon-mic"></i> 練這些字</button>
        </div>
        <div class="list">${list.map(e => `
            <div class="weak-row">
                <div class="weak-head">
                    <span class="serif weak-word">${esc(e.word)}</span>
                    <span class="tiny muted">錯 ${e.m} 次${e.s ? ` · 已連對 ${e.s} 次` : ""}</span>
                    <span class="grow"></span>
                    <button class="icon-btn sm" data-say="${esc(e.word)}" title="聽"><i class="icon-volume-2"></i></button>
                    <button class="icon-btn sm" data-say-slow="${esc(e.word)}" title="慢速"><i class="icon-turtle"></i></button>
                    <button class="icon-btn sm danger" data-action="weakRemove" data-arg="${esc(e.word)}" title="移除"><i class="icon-x"></i></button>
                </div>
                ${Weak.tips(e.word).map(t => `<div class="tiny weak-tip">${esc(t)}</div>`).join("")}
                ${e.c ? `<div class="weak-ctx"><span class="small muted grow">${esc(e.c)}</span><button class="icon-btn sm" data-shadow="${esc(e.c)}" data-zh="" title="跟讀這一句"><i class="icon-mic"></i></button></div>` : ""}
            </div>`).join("")}</div>
        <p class="tiny muted mt-8">這份清單來自語音辨識的結果，不是專業的發音評分：有時是辨識出錯，有時是真的唸得不夠清楚。同一個字反覆出現，才值得特別練。</p>`;
}

document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-say-slow]");
    if (!b) return;
    TTS.stop();
    TTS.speak(b.dataset.saySlow, { lang: L().tts, rate: 0.65 });
});

Actions.weakRemove = (word) => { const w = Weak.all(); delete w[word]; Weak.save(w); renderWeak(); };
Actions.weakDrill = () => { Actions.speakTab("cards"); $("cards-source").value = "weak"; Actions.cardsStart(); };

// ---------- 口說頁 ----------
Actions.speakTab = (tab) => {
    if (Speak.tab !== tab) { Chat.token++; Speech.stop(); chatStopListen(); TTS.stop(); Talk.cancel(true); Cards.token++; }
    Speak.tab = tab;
    document.querySelectorAll("#speak-tabs button").forEach(b => b.classList.toggle("on", b.dataset.arg === tab));
    ["chat", "talk", "cards", "shadow", "weak"].forEach(t => show("speak-" + t, t === tab));
    if (tab === "talk") renderTalkSetup();
    if (tab === "cards") renderCardsSetup();
    if (tab === "shadow") renderShadowTab();
    if (tab === "weak") renderWeak();
};

function renderSpeakPage() {
    $("speak-lang").textContent = `${L().name} · ${L().label}`;
    fillLevelSelects();
    fillAccentKeys("sec-speak");
    SpeakLog.render();
    const ok = Speech.supported();
    $("speak-unsupported").innerHTML = ok ? "" : "這個瀏覽器不支援語音辨識，所以聽不到你說的話。對話和口說題可以改用打字，「說出來」改成自己判斷有沒有說對。iPhone 請用 Safari，電腦請用 Chrome 或 Edge。";
    show("speak-unsupported", !ok);
    $("chat-scenarios").innerHTML = CHAT_SCENES.map((s, i) => `<button class="chip" data-scene="${i}">${esc(s[0])}</button>`).join("");
    $("chat-text").placeholder = `用${L().label}說或打字…`;
    $("chat-handsfree").checked = ok && lsGet("vocab_chat_hf", true);
    $("chat-handsfree").disabled = !ok;
    $("chat-autosend").value = String(chatAutoSec());
    $("chat-autosend").disabled = !ok;
    show("chat-mic", ok);
    if (Chat.lang !== S.lang) resetChat();
    if (Talk.lang !== S.lang) { Talk.lang = S.lang; Talk.topic = null; Talk.prev = null; Talk.cancel(true); }
    Actions.speakTab(Speak.tab);
}

// ===================== AI 情境對話 =====================
const CHAT_SCENES = [
    ["咖啡廳點餐", "ordering drinks and pastries at a café; you are the barista"],
    ["餐廳用餐", "dinner at a restaurant: ordering, asking about dishes, paying; you are the waiter"],
    ["問路", "a tourist asking for directions in the city; you are a helpful local"],
    ["飯店入住", "checking in at a hotel and asking about services; you are the receptionist"],
    ["買衣服", "shopping for clothes: size, colour, price, trying things on; you are the shop assistant"],
    ["看醫生", "a doctor's appointment describing symptoms; you are the doctor"],
    ["認識新朋友", "meeting someone at a party and chatting about life and hobbies; you are a friendly guest"],
    ["租房子", "visiting an apartment to rent and asking questions; you are the landlord"],
    ["工作面試", "a job interview for an office job; you are the interviewer"],
    ["和同事聊週末", "Monday-morning small talk with a colleague about the weekend; you are the colleague"],
    ["打電話預約", "phoning a hair salon to book an appointment; you are the receptionist"],
    ["機場報到", "checking in for a flight at the airport; you are the airline agent"],
    ["開會討論", "a short work meeting to decide how to handle a delayed project; you are a teammate"],
    ["自由聊天", "a relaxed free conversation about whatever the learner brings up; you are a curious, friendly friend"]
];

const Chat = { lang: "", scene: "", sceneLabel: "", level: "A2", messages: [], busy: false, hands: false, listening: false, token: 0 };

function chatStatus(html) {
    const el = $("chat-status");
    el.innerHTML = html || "";
    el.hidden = !html;
}

function updateHandsBtn() { $("chat-hf-btn").textContent = Chat.hands ? "免動手：開" : "免動手：關"; show("chat-hf-btn", Speech.supported()); }

function resetChat() {
    Chat.token++;
    Speech.stop(); chatStopListen();
    Object.assign(Chat, { lang: S.lang, scene: "", messages: [], busy: false, listening: false });
    show("chat-setup");
    hide("chat-room");
    hide("chat-summary");
    $("chat-custom").value = "";
    $("chat-log").innerHTML = "";
    chatStatus("");
}

$("chat-scenarios").addEventListener("click", (e) => {
    const b = e.target.closest("[data-scene]");
    if (!b) return;
    document.querySelectorAll("#chat-scenarios .chip").forEach(c => c.classList.toggle("on", c === b));
    $("chat-custom").value = "";
});
$("chat-custom").addEventListener("input", () => document.querySelectorAll("#chat-scenarios .chip").forEach(c => c.classList.remove("on")));
$("chat-handsfree").addEventListener("change", (e) => lsSet("vocab_chat_hf", e.target.checked));
$("chat-autosend").addEventListener("change", (e) => lsSet("vocab_chat_autosend", Number(e.target.value) || 0));

function chatSystem() {
    const l = L();
    return `You are a friendly ${l.name} conversation partner for a Traditional Chinese (Taiwan) speaker who is practising SPEAKING ${l.name} at CEFR level ${Chat.level}.
Role-play this scenario: ${Chat.scene}.
The learner usually speaks aloud and you receive a speech-recognition transcript: it may lack punctuation and capital letters and may contain a wrongly recognised word. Never correct punctuation or capitalisation, and if one word is clearly a recognition slip, quietly read it as the word they meant.
Rules:
- Stay in the scenario and in character. Reply ONLY in ${l.name}, in 1–3 short, natural SPOKEN sentences suited to level ${Chat.level}, and usually end with a question so the learner keeps talking.
- If the learner's last message contains a real mistake (grammar, wrong word, wrong tense or preposition, or something a native speaker would not say), give a gentle correction. If it was correct but a native speaker would phrase it more naturally, you may offer the more natural version. If it was fine, use null.
- If the learner speaks in Chinese, help them say it in ${l.name} in the correction, then continue.
Return ONLY a JSON object, no markdown:
{"reply": "your reply in ${l.name}", "zh": "Traditional Chinese translation of your reply", "fix": null or {"corrected": "the learner's last message as a correct, natural ${l.name} sentence", "note": "short, kind explanation in Traditional Chinese of what changed and why"}}`;
}

Actions.chatStart = () => {
    const chosen = document.querySelector("#chat-scenarios .chip.on");
    const custom = $("chat-custom").value.trim();
    if (!chosen && !custom) { showToast("請選一個情境，或自己描述", "error"); return; }
    const scene = custom ? [custom, custom] : CHAT_SCENES[Number(chosen.dataset.scene)];
    Object.assign(Chat, { lang: S.lang, scene: scene[1], sceneLabel: scene[0], level: $("chat-level").value, messages: [], hands: $("chat-handsfree").checked && Speech.supported() });
    hide("chat-setup");
    hide("chat-summary");
    show("chat-room");
    $("chat-scene").textContent = `${scene[0]} · ${Chat.level}`;
    $("chat-log").innerHTML = "";
    updateHandsBtn();
    chatTurn("(Start the conversation: greet me and open the scene.)", { hidden: true });
};

Actions.chatHandsFree = () => {
    Chat.hands = !Chat.hands;
    lsSet("vocab_chat_hf", Chat.hands);
    updateHandsBtn();
    if (!Chat.hands) { Chat.token++; Speech.stop(); chatStopListen(); chatStatus(""); }
    else showToast("AI 說完會自動開麥克風，你說完會自動送出");
};

function parseChatReply(text) {
    try {
        const o = Svc.parseJSON(text);
        if (o && o.reply) return o;
    } catch (e) { /* 不是 JSON 就當成純文字回覆 */ }
    return { reply: text.trim(), zh: "", fix: null };
}

function renderChat() {
    const log = $("chat-log");
    log.innerHTML = Chat.messages.map((m, i) => {
        if (m.hidden) return "";
        if (m.role === "user") {
            const next = Chat.messages[i + 1];
            const fix = next && next.view && next.view.fix && next.view.fix.corrected ? next.view.fix : null;
            return `<div class="msg me"><div class="bubble">${esc(m.content)}</div>${fix ? `<div class="fix"><span class="verdict warn">更好的說法</span> <span class="serif">${esc(fix.corrected)}</span>
                <span class="line-tools">${speakBtn(fix.corrected)}<button class="icon-btn sm" data-shadow="${esc(fix.corrected)}" data-zh="${esc(fix.note || "")}" title="跟著唸一次"><i class="icon-mic"></i></button></span>
                <div class="small muted">${esc(fix.note || "")}</div></div>` : ""}</div>`;
        }
        const v = m.view;
        return `<div class="msg ai"><div class="bubble"><div class="serif">${makeClickable(v.reply)}</div>${v.zh ? `<div class="msg-zh">${esc(v.zh)}</div>` : ""}</div>
            <div class="msg-tools">${speakBtn(v.reply)}${lineTools(v.reply, v.zh)}</div></div>`;
    }).join("") + (Chat.busy ? '<div class="msg ai"><div class="bubble muted">…</div></div>' : "");
    log.lastElementChild && log.lastElementChild.scrollIntoView({ block: "end", behavior: "smooth" });
}

function chatRoomActive() { return App.current === "sec-speak" && Speak.tab === "chat" && !$("chat-room").hidden && $("shadow-modal").hidden; }

async function chatTurn(text, { hidden = false } = {}) {
    if (Chat.busy) return;
    const token = ++Chat.token;
    Speech.stop(); chatStopListen();
    Chat.messages.push({ role: "user", content: text, hidden });
    Chat.busy = true;
    if (!hidden) SpeakLog.add("said");
    renderChat();
    chatStatus('<span class="muted">想一想…</span>');
    try {
        // 只送最近 24 則，且第一則必須是使用者的（API 規定）
        const recent = Chat.messages.slice(-24);
        while (recent.length && recent[0].role !== "user") recent.shift();
        const raw = await Svc.ai(recent.map(m => ({ role: m.role, content: m.content })), { system: chatSystem(), maxTokens: 4000, fast: true });
        const view = parseChatReply(raw);
        Chat.messages.push({ role: "assistant", content: raw, view });
        Chat.busy = false;
        renderChat();
        if (token !== Chat.token) return;
        chatStatus(Chat.hands ? '<i class="icon-volume-2"></i> AI 正在說…（說完會自動開麥克風）' : "");
        speakThen(view.reply, () => {
            if (token !== Chat.token) return;
            if (Chat.hands && chatRoomActive()) chatListen(true);
            else chatStatus("");
        });
    } catch (e) {
        Chat.messages.pop();
        Chat.busy = false;
        renderChat();
        chatStatus("");
        if (!hidden) $("chat-text").value = text;
        showToast("AI 回應失敗：" + e.message, "error", 5000);
    }
}

// 聽使用者說話：連續收音，中間停頓不會被截斷，按「說完了」才送出。
// 設定了「停頓自動送出」時，安靜超過那個秒數也會送出。
function chatAutoSec() { return Number(lsGet("vocab_chat_autosend", 0)) || 0; }

function chatHeardHtml(text) {
    const auto = chatAutoSec();
    return `<div class="chat-heard">${text ? esc(text) : '<span class="muted"><i class="icon-mic"></i> 請說話…慢慢說，中間停頓沒關係</span>'}</div>
        <div class="chat-rec-row"><button class="btn primary sm" data-action="chatDone"><i class="icon-send"></i> 說完了，送出</button>
        <button class="link small" data-action="chatEditHeard">聽錯了，我改一下</button>
        <button class="link small muted" data-action="chatCancelListen">取消</button>
        ${auto ? `<span class="tiny muted">或停頓 ${auto} 秒自動送出</span>` : ""}</div>`;
}

function chatStopListen() {
    clearTimeout(Chat.autoTimer);
    Chat.dict = null;
    Chat.listening = false;
    $("chat-mic").classList.remove("rec");
}

function chatListen(auto) {
    if (Chat.busy || Chat.listening) return;
    const token = ++Chat.token;
    Chat.listening = true;
    $("chat-mic").classList.add("rec");
    chatStatus(chatHeardHtml(""));
    const sec = chatAutoSec();
    try {
        Chat.dict = Speech.dictate(L().tts, (text) => {
            if (token !== Chat.token) return;
            chatStatus(chatHeardHtml(text));
            clearTimeout(Chat.autoTimer);
            if (sec && text) Chat.autoTimer = setTimeout(() => { if (token === Chat.token && Chat.listening) Actions.chatDone(); }, sec * 1000);
        }, (err) => {
            if (token !== Chat.token) return;
            Speech.stop();
            chatStopListen();
            // 自動開麥克風被系統擋下（iPhone 常見）時，請使用者按一下
            chatStatus(`<span class="hint">${auto ? "請按麥克風開始說。" : esc(Speech.errorText(new Error(err)))}</span>`);
        });
    } catch (e) {
        chatStopListen();
        chatStatus(`<span class="hint">${esc(Speech.errorText(e))}</span>`);
    }
}

// 說完了：結束收音並送出（輸入框裡已經打的字一起送）
Actions.chatDone = async () => {
    const d = Chat.dict;
    if (!Chat.listening || !d) return;
    const token = Chat.token;
    clearTimeout(Chat.autoTimer);
    Chat.dict = null;
    chatStatus('<span class="muted">整理中…</span>');
    const heard = await d.stop();
    Speech.stop();
    if (token !== Chat.token) return;
    chatStopListen();
    const text = ($("chat-text").value + " " + heard).trim();
    if (!heard) { chatStatus('<span class="muted">沒有聽到聲音。按麥克風再說一次。</span>'); return; }
    $("chat-text").value = "";
    chatStatus("");
    chatTurn(text);
};

// 聽錯了：停止收音，把聽到的文字放進輸入框讓使用者修改後再送
Actions.chatEditHeard = async () => {
    const d = Chat.dict;
    if (!Chat.listening || !d) return;
    const token = ++Chat.token;
    clearTimeout(Chat.autoTimer);
    Chat.dict = null;
    const heard = await d.stop();
    Speech.stop();
    if (token !== Chat.token) return;
    chatStopListen();
    chatStatus("");
    const box = $("chat-text");
    box.value = (box.value + " " + heard).trim();
    box.focus();
};

Actions.chatMic = () => {
    if (Chat.listening) { Actions.chatDone(); return; }   // 再按一次＝說完了
    TTS.stop();
    chatListen(false);
};

Actions.chatCancelListen = () => { Chat.token++; Speech.stop(); chatStopListen(); chatStatus(""); };

Actions.chatSend = () => {
    const text = $("chat-text").value.trim();
    if (!text || Chat.busy) return;
    $("chat-text").value = "";
    chatTurn(text);
};

$("chat-text").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); Actions.chatSend(); }
});

Actions.chatToggleZh = (arg, btn) => {
    const log = $("chat-log");
    log.classList.toggle("hide-zh");
    btn.textContent = log.classList.contains("hide-zh") ? "顯示翻譯" : "隱藏翻譯";
};

function chatTranscript() {
    return Chat.messages.filter(m => !m.hidden).map(m => (m.role === "user" ? "Learner: " + m.content : "Partner: " + m.view.reply)).join("\n");
}

// 不知道怎麼回：給兩個可以說的句子
Actions.chatHint = async (arg, btn) => {
    if (!Chat.messages.length || Chat.busy) return;
    Chat.token++; Speech.stop(); chatStopListen(); chatStatus("");
    setBusy(btn, true, "想想看…");
    try {
        const o = await Svc.aiJSON(`Scenario: ${Chat.scene}. Conversation so far:\n${chatTranscript()}\n\nSuggest 2 different short replies the learner could SAY next in ${L().name}, at CEFR ${Chat.level}. Return ONLY JSON: {"options": [{"text": "...", "zh": "Traditional Chinese translation"}]}`, { maxTokens: 2000, fast: true });
        const opts = (o.options || []).filter(x => x && x.text);
        if (!opts.length) throw new Error("沒有建議");
        const pick = await UI.choose("可以這樣說（選一句，唸出來）", opts.map(x => ({ label: `${x.text}　${x.zh || ""}`, value: x.text })));
        if (pick) { $("chat-text").value = pick; TTS.say(pick, L().tts); }
    } catch (e) {
        showToast("無法取得提示：" + e.message, "error");
    } finally {
        setBusy(btn, false);
    }
};

Actions.chatEnd = async (arg, btn) => {
    Chat.token++; Speech.stop(); chatStopListen(); TTS.stop(); chatStatus("");
    if (Chat.messages.filter(m => m.role === "user" && !m.hidden).length < 1) { resetChat(); return; }
    setBusy(btn, true, "整理中…");
    try {
        const o = await Svc.aiJSON(`You are a ${L().name} speaking coach. Here is a spoken role-play (${Chat.scene}) between a Traditional Chinese (Taiwan) learner at CEFR ${Chat.level} and a partner. The learner's lines are speech-recognition transcripts, so ignore punctuation and capitalisation.
${chatTranscript()}

Give feedback on the LEARNER's lines only. Return ONLY JSON:
{"summary": "2-3 sentences in Traditional Chinese: how the conversation went and the ONE thing to focus on next time",
 "good": ["things the learner did well, in Traditional Chinese"],
 "mistakes": [{"wrong": "what the learner said", "right": "correct, natural ${L().name}", "why": "short explanation in Traditional Chinese"}],
 "phrases": [{"text": "a useful ${L().name} phrase for this scenario that the learner did not use", "zh": "Traditional Chinese"}]}
Include at most 8 mistakes (most important first) and 5 phrases.`, { maxTokens: 6000 });
        Goals.mark();
        hide("chat-room");
        show("chat-summary");
        const said = Chat.messages.filter(m => m.role === "user" && !m.hidden).length;
        $("chat-summary").innerHTML = `
            <div class="block-head"><h2>對話整理</h2><span class="small muted">${esc(Chat.sceneLabel)} · ${Chat.level} · 你說了 ${said} 句</span></div>
            <p class="small">${esc(o.summary || "")}</p>
            ${(o.good || []).length ? `<p class="eyebrow mt-16 mb-8">做得好的地方</p><ul class="plain">${o.good.map(g => `<li>${esc(g)}</li>`).join("")}</ul>` : ""}
            ${(o.mistakes || []).length ? `<p class="eyebrow mt-16 mb-8">需要修正（按 <i class="icon-mic"></i> 把正確的句子唸一次）</p>${o.mistakes.map(m => `<div class="issue"><div class="issue-top"><div class="grow"><span class="strike">${esc(m.wrong)}</span><br><span class="serif">${esc(m.right)}</span></div>${speakBtn(m.right)}${lineTools(m.right, m.why || "")}</div><div class="small muted">${esc(m.why)}</div></div>`).join("")}` : ""}
            ${(o.phrases || []).length ? `<p class="eyebrow mt-16 mb-8">下次可以用的句子</p>${o.phrases.map(p => exampleRow([p.text, p.zh])).join("")}` : ""}
            <div class="row mt-16"><button class="btn" data-action="chatBack">換個情境</button><button class="btn primary" data-action="chatAgain">同一情境再練一次</button></div>`;
    } catch (e) {
        showToast("整理失敗：" + e.message, "error", 5000);
    } finally {
        setBusy(btn, false);
    }
};

Actions.chatBack = () => resetChat();
Actions.chatAgain = () => {
    Chat.messages = [];
    hide("chat-summary");
    show("chat-room");
    $("chat-log").innerHTML = "";
    chatTurn("(Start the conversation again with a slightly different opening.)", { hidden: true });
};

// ===================== 一分鐘口說 =====================
// 題目：[中文, 英文, 法文]
const TALK_CATS = [["daily", "日常"], ["work", "工作"], ["travel", "旅行"], ["story", "說故事"], ["opinion", "表達看法"], ["interview", "面試"]];
const TALK_TOPICS = {
    daily: [
        ["介紹你自己：工作、興趣、住哪裡", "Tell me about yourself: your job, your hobbies and where you live.", "Présentez-vous : votre travail, vos loisirs et l'endroit où vous habitez."],
        ["描述你平常的一天", "Describe a typical day in your life.", "Décrivez une journée typique de votre vie."],
        ["你週末通常做什麼？", "What do you usually do at the weekend?", "Que faites-vous d'habitude le week-end ?"],
        ["介紹你的家人或一位好朋友", "Talk about your family or a close friend.", "Parlez de votre famille ou d'un ami proche."],
        ["你最喜歡的食物是什麼？為什麼？", "What is your favourite food, and why do you like it?", "Quel est votre plat préféré, et pourquoi ?"],
        ["描述你住的地方和附近的環境", "Describe your home and your neighbourhood.", "Décrivez votre logement et votre quartier."],
        ["你怎麼放鬆？有什麼興趣？", "How do you relax? What are your hobbies?", "Comment vous détendez-vous ? Quels sont vos loisirs ?"],
        ["你最近在學什麼？為什麼想學？", "What are you learning at the moment, and why?", "Qu'est-ce que vous apprenez en ce moment, et pourquoi ?"]
    ],
    work: [
        ["說明你的工作內容和每天的任務", "Explain what you do at work and your daily tasks.", "Expliquez votre travail et vos tâches quotidiennes."],
        ["你喜歡工作的哪一部分？哪一部分最困難？", "What do you like about your job, and what is the hardest part?", "Qu'est-ce que vous aimez dans votre travail, et qu'est-ce qui est le plus difficile ?"],
        ["向新同事介紹你們的團隊在做什麼", "Explain to a new colleague what your team does.", "Expliquez à un nouveau collègue ce que fait votre équipe."],
        ["描述一個你最近在做的專案", "Describe a project you are working on at the moment.", "Décrivez un projet sur lequel vous travaillez en ce moment."],
        ["你覺得在家工作好還是在辦公室好？", "Do you prefer working from home or at the office?", "Préférez-vous travailler à la maison ou au bureau ?"],
        ["在會議上報告進度：完成了什麼、接下來要做什麼", "Give a short progress update: what is done and what comes next.", "Faites un point d'avancement : ce qui est fait et ce qui reste à faire."],
        ["一位好主管應該具備什麼特質？", "What makes a good manager?", "Quelles sont les qualités d'un bon manager ?"],
        ["五年後你希望自己在做什麼？", "What would you like to be doing in five years?", "Qu'aimeriez-vous faire dans cinq ans ?"]
    ],
    travel: [
        ["說說你最難忘的一次旅行", "Talk about the most memorable trip you have taken.", "Parlez du voyage le plus mémorable que vous avez fait."],
        ["向外國朋友推薦台灣一個值得去的地方", "Recommend a place in Taiwan that a foreign friend should visit.", "Recommandez à un ami étranger un endroit à visiter à Taïwan."],
        ["你下次想去哪裡旅行？為什麼？", "Where would you like to travel next, and why?", "Où aimeriez-vous voyager la prochaine fois, et pourquoi ?"],
        ["你喜歡自己規劃行程還是跟團？", "Do you prefer planning your own trip or joining a tour?", "Préférez-vous organiser votre voyage vous-même ou partir en voyage organisé ?"],
        ["描述一次旅行中遇到的麻煩和你怎麼解決", "Describe a problem you had while travelling and how you solved it.", "Décrivez un problème rencontré en voyage et comment vous l'avez résolu."],
        ["介紹一道外國人來台灣一定要吃的食物", "Describe a dish that visitors to Taiwan must try.", "Décrivez un plat que les visiteurs doivent absolument goûter à Taïwan."],
        ["城市旅行和大自然，你比較喜歡哪一種？", "City trips or nature: which do you prefer?", "La ville ou la nature : que préférez-vous en voyage ?"]
    ],
    story: [
        ["說一件最近讓你很開心的事", "Tell me about something that made you happy recently.", "Racontez quelque chose qui vous a rendu heureux récemment."],
        ["說一次你迷路或遲到的經驗", "Tell me about a time you got lost or were late.", "Racontez une fois où vous vous êtes perdu ou où vous étiez en retard."],
        ["描述你小時候的一個回憶", "Describe a memory from your childhood.", "Décrivez un souvenir de votre enfance."],
        ["說一部你最近看的電影或影集的劇情", "Tell me the story of a film or series you watched recently.", "Racontez l'histoire d'un film ou d'une série que vous avez vu récemment."],
        ["說一次你學到教訓的經驗", "Tell me about a time you learned an important lesson.", "Racontez une expérience qui vous a appris quelque chose d'important."],
        ["說說你是怎麼認識你最好的朋友的", "Tell me how you met your best friend.", "Racontez comment vous avez rencontré votre meilleur ami."],
        ["描述你上一次慶祝生日或節日的情形", "Describe the last time you celebrated a birthday or a holiday.", "Décrivez la dernière fois que vous avez fêté un anniversaire ou une fête."]
    ],
    opinion: [
        ["社群媒體對人的影響是好還是壞？", "Is social media good or bad for people?", "Les réseaux sociaux sont-ils bons ou mauvais pour nous ?"],
        ["學外語最有效的方法是什麼？", "What is the most effective way to learn a foreign language?", "Quelle est la méthode la plus efficace pour apprendre une langue étrangère ?"],
        ["住在大城市好還是鄉下好？", "Is it better to live in a big city or in the countryside?", "Vaut-il mieux vivre dans une grande ville ou à la campagne ?"],
        ["人工智慧會讓生活變好嗎？", "Will artificial intelligence make our lives better?", "L'intelligence artificielle va-t-elle améliorer notre vie ?"],
        ["錢和時間，哪一個比較重要？", "Which is more important: money or time?", "Qu'est-ce qui est le plus important : l'argent ou le temps ?"],
        ["小孩幾歲可以有自己的手機？", "At what age should children have their own phone?", "À quel âge un enfant devrait-il avoir son propre téléphone ?"],
        ["你認為大家應該少吃肉嗎？", "Do you think people should eat less meat?", "Pensez-vous que les gens devraient manger moins de viande ?"],
        ["成功最重要的因素是努力還是運氣？", "Is success mostly about hard work or luck?", "La réussite dépend-elle surtout du travail ou de la chance ?"]
    ],
    interview: [
        ["請簡單介紹你自己和你的經歷", "Tell me about yourself and your background.", "Parlez-moi de vous et de votre parcours."],
        ["你最大的優點是什麼？請舉例", "What is your greatest strength? Give an example.", "Quelle est votre plus grande qualité ? Donnez un exemple."],
        ["你有什麼需要改進的地方？", "What is something you need to improve?", "Quel est un point que vous devez améliorer ?"],
        ["你為什麼想要這份工作？", "Why do you want this job?", "Pourquoi voulez-vous ce poste ?"],
        ["說一次你解決困難問題的經驗", "Tell me about a time you solved a difficult problem.", "Parlez-moi d'une fois où vous avez résolu un problème difficile."],
        ["說一次你和同事意見不同的經驗，你怎麼處理？", "Tell me about a disagreement with a colleague and how you handled it.", "Parlez-moi d'un désaccord avec un collègue et de la façon dont vous l'avez géré."],
        ["你怎麼安排優先順序和面對壓力？", "How do you set priorities and handle pressure?", "Comment gérez-vous vos priorités et la pression ?"]
    ]
};

// 準備時看的說話骨架
const TALK_FRAMES = {
    en: [["開頭", "I'd like to talk about… / Well, …"], ["第一點", "First of all, … / The main reason is…"], ["補充", "Another thing is… / For example, …"], ["轉折", "However, … / On the other hand, …"], ["結尾", "So overall, … / That's why…"]],
    fr: [["開頭", "Je voudrais parler de… / Alors, …"], ["第一點", "Tout d'abord, … / La raison principale, c'est que…"], ["補充", "En plus, … / Par exemple, …"], ["轉折", "Par contre, … / En revanche, …"], ["結尾", "Donc, … / C'est pour ça que…"]]
};

const TALK_PREP = 15;

const Talk = {
    lang: "", cat: "daily", topic: null, level: "A2", secs: 60, phase: "", timer: null, t0: 0, dict: null, prev: null, last: null,

    key() { return `vocab_talks_${S.user}_${S.lang}`; },
    history() { return lsGet(Talk.key(), []); },
    q(t = Talk.topic) { return t[S.lang === "fr" ? 2 : 1]; },

    cancel(silent) {
        clearInterval(Talk.timer);
        Talk.timer = null;
        if (Talk.dict) { Talk.dict.stop(); Talk.dict = null; }
        if (Talk.phase === "prep" || Talk.phase === "speak") {
            Talk.phase = "";
            if (!silent) { show("talk-setup"); hide("talk-live"); }
            else { const s = $("talk-setup"), l = $("talk-live"); if (s && l) { s.hidden = false; l.hidden = true; } }
        }
    }
};

function renderTalkSetup() {
    $("talk-cats").innerHTML = TALK_CATS.map(([k, name]) => `<button class="chip${k === Talk.cat ? " on" : ""}" data-talk-cat="${k}">${name}</button>`).join("") +
        `<button class="chip${Talk.cat === "mine" ? " on" : ""}" data-talk-cat="mine">自己出題</button>`;
    if (!Talk.topic) Talk.topic = pickTalkTopic();
    $("talk-topic").innerHTML = `<div class="serif talk-q">${esc(Talk.q())}</div>${Talk.topic[0] !== Talk.q() ? `<div class="small muted">${esc(Talk.topic[0])}</div>` : ""}`;
    const hist = Talk.history();
    $("talk-history").innerHTML = hist.length ? `<p class="eyebrow mb-8">最近的紀錄</p><div class="list">${hist.slice(0, 8).map(h => `
        <div class="list-row static"><div class="grow"><div class="small">${esc(h.zh || h.q)}</div><div class="tiny muted">${esc(h.date)} · ${h.words} 個字 · 每分鐘 ${h.wpm} 字${h.avg ? ` · 平均 ${h.avg} / 5` : ""}</div></div></div>`).join("")}</div>` : "";
}

function pickTalkTopic() {
    const list = TALK_TOPICS[Talk.cat] || TALK_TOPICS.daily;
    const pool = list.filter(t => t !== Talk.topic);
    return pool[Math.floor(Math.random() * pool.length)];
}

$("talk-cats").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-talk-cat]");
    if (!b) return;
    if (b.dataset.talkCat === "mine") {
        const t = await UI.prompt("自己出題", { message: `用中文或${L().label}寫下你想練習說的題目。`, placeholder: "例如：向客戶介紹我們的新產品" });
        if (!t) return;
        Talk.cat = "mine";
        Talk.topic = [t, t, t];
    } else {
        Talk.cat = b.dataset.talkCat;
        Talk.topic = pickTalkTopic();
    }
    Talk.prev = null;
    renderTalkSetup();
});

Actions.talkNext = () => {
    if (Talk.cat === "mine") Talk.cat = "daily";
    Talk.topic = pickTalkTopic();
    Talk.prev = null;
    renderTalkSetup();
};

Actions.talkStart = () => {
    if (!Talk.topic) return;
    Talk.level = $("talk-level").value;
    Talk.secs = Number($("talk-secs").value) || 60;
    hide("talk-setup"); hide("talk-review"); show("talk-live");
    $("talk-live-topic").innerHTML = `<div class="serif talk-q">${esc(Talk.q())}</div>${Talk.topic[0] !== Talk.q() ? `<div class="small muted">${esc(Talk.topic[0])}</div>` : ""}`;
    hide("talk-typed");
    Talk.phase = "prep";
    Talk.t0 = Date.now();
    $("talk-phase").textContent = "準備";
    $("talk-stop").innerHTML = "直接開始";
    $("talk-transcript").innerHTML = `<div class="small muted mb-8">先想好要說的兩三個重點。可以用這些句型把話接起來：</div>` +
        (TALK_FRAMES[S.lang] || []).map(([k, v]) => `<div class="frame"><span class="tiny muted">${k}</span><span class="serif">${esc(v)}</span></div>`).join("");
    TTS.say(Talk.q(), L().tts);
    clearInterval(Talk.timer);
    Talk.timer = setInterval(talkTick, 200);
    talkTick();
};

function talkTick() {
    const total = Talk.phase === "prep" ? TALK_PREP : Talk.secs;
    const left = Math.max(0, total - (Date.now() - Talk.t0) / 1000);
    $("talk-time").textContent = `${Math.floor(left / 60)}:${String(Math.ceil(left) % 60).padStart(2, "0")}`;
    $("talk-bar").style.width = `${Math.min(100, (1 - left / total) * 100)}%`;
    if (left > 0) return;
    if (Talk.phase === "prep") talkSpeak();
    else talkFinish();
}

function talkSpeak() {
    TTS.stop();
    Talk.phase = "speak";
    Talk.t0 = Date.now();
    $("talk-phase").textContent = "請開始說";
    $("talk-stop").innerHTML = '<i class="icon-check"></i> 說完了';
    $("talk-transcript").innerHTML = '<span class="muted">聽到的內容會出現在這裡…</span>';
    if (!Speech.supported()) {
        $("talk-transcript").innerHTML = '<span class="muted small">這個瀏覽器聽不到你說的話。請照樣大聲說出來，並把你說的內容打在下面，時間到再送出批改。</span>';
        show("talk-typed");
        $("talk-typed").value = "";
        $("talk-typed").focus();
        return;
    }
    try {
        Talk.dict = Speech.dictate(L().tts, (text) => { $("talk-transcript").textContent = text; $("talk-transcript").scrollTop = 1e6; });
    } catch (e) {
        $("talk-transcript").innerHTML = `<span class="hint">${esc(Speech.errorText(e))}</span>`;
    }
}

Actions.talkStop = () => { if (Talk.phase === "prep") talkSpeak(); else if (Talk.phase === "speak") talkFinish(); };
Actions.talkCancel = () => { Talk.cancel(); TTS.stop(); };

function countWords(s) { return (String(s).match(WORD_RE) || []).length; }

async function talkFinish() {
    if (Talk.phase !== "speak") return;
    Talk.phase = "review";
    clearInterval(Talk.timer);
    const seconds = Math.max(5, Math.min(Talk.secs, Math.round((Date.now() - Talk.t0) / 1000)));
    let text = "";
    const micError = Talk.dict ? Talk.dict.error : "";
    if (Talk.dict) { text = await Talk.dict.stop(); Talk.dict = null; }
    else text = $("talk-typed").value.trim();
    const words = countWords(text);
    hide("talk-live");
    show("talk-review");
    const box = $("talk-review");
    if (words < 5) {
        box.innerHTML = `<div class="empty"><div class="serif">沒有聽到足夠的內容</div>${esc(micError ? Speech.errorText({ message: micError }) : "請確認麥克風權限，靠近手機、說大聲一點再試一次。")}</div>
            <div class="row"><button class="btn" data-action="talkBack">返回</button><button class="btn primary grow" data-action="talkAgain"><i class="icon-mic"></i> 再試一次</button></div>`;
        return;
    }
    const wpm = Math.round(words / seconds * 60);
    box.innerHTML = `<div class="talk-stats"><div><b>${words}</b><span>個字</span></div><div><b>${wpm}</b><span>字／分鐘</span></div><div><b>${seconds}</b><span>秒</span></div></div>
        <p class="eyebrow mt-16 mb-8">你說的</p><p class="serif talk-said">${esc(text)}</p><p class="muted small mt-16" id="talk-wait">AI 批改中…</p>`;
    const l = L();
    try {
        const o = await Svc.aiJSON(`You are an encouraging but precise ${l.name} speaking coach for a Traditional Chinese (Taiwan) learner at about CEFR ${Talk.level}.
The learner spoke for ${seconds} seconds on this topic: "${Talk.q()}"
Below is the speech-recognition transcript of what they said. It has little or no punctuation and may contain a few wrongly recognised words; do not treat punctuation, capitalisation or an obvious recognition slip as the learner's mistake.
"""
${text}
"""
Return ONLY JSON:
{"summary": "2-3 sentences in Traditional Chinese: what worked, and the ONE most useful thing to improve next time",
 "scores": {"fluency": 1-5, "grammar": 1-5, "vocabulary": 1-5},
 "level": "estimated CEFR level of this talk, e.g. B1",
 "corrections": [{"said": "the exact phrase the learner said", "better": "the correct, natural way to say it", "why": "short explanation in Traditional Chinese"}],
 "overused": [{"word": "a word or filler the learner repeated too much", "count": number, "alternatives": ["2-3 natural alternatives"]}],
 "model": "the learner's talk rewritten as natural SPOKEN ${l.name} at their level: keep their ideas and order, fix every error, add simple linking words; 5-9 sentences",
 "modelZh": "Traditional Chinese translation of the model",
 "phrases": [{"text": "a useful ${l.name} expression for this topic that the learner did not use", "zh": "Traditional Chinese"}],
 "followUp": "one natural follow-up question in ${l.name} about what they said",
 "followUpZh": "its Traditional Chinese translation"}
At most 8 corrections (most important first; [] if none), at most 4 overused items (only words used 3+ times; [] if none) and 4 phrases. For fluency, judge how connected and complete the sentences are; ${wpm} words per minute was measured.`, { maxTokens: 8000 });
        const sc = o.scores || {};
        const nums = ["fluency", "grammar", "vocabulary"].map(k => Math.max(1, Math.min(5, Number(sc[k]) || 0))).filter(Boolean);
        const avg = nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length * 10) / 10 : 0;
        const result = { words, wpm, seconds, scores: sc, avg };
        const prev = Talk.prev;
        Talk.last = { ...result, model: o.model || "", modelZh: o.modelZh || "", followUp: o.followUp || "", followUpZh: o.followUpZh || "" };
        Talk.prev = result;
        lsSet(Talk.key(), [{ date: dateKey().slice(5).replace("-", "/"), q: Talk.q(), zh: Talk.topic[0], words, wpm, avg, model: o.model || "" }, ...Talk.history()].slice(0, 20));
        SpeakLog.add("talk");
        Goals.mark();
        renderTalkReview(text, result, o, prev);
    } catch (e) {
        const w = $("talk-wait");
        if (w) w.innerHTML = `<span class="hint">批改失敗：${esc(e.message)}</span>`;
        box.insertAdjacentHTML("beforeend", `<div class="row mt-16"><button class="btn" data-action="talkBack">返回</button><button class="btn primary grow" data-action="talkAgain"><i class="icon-mic"></i> 再說一次</button></div>`);
    }
}

// 把一段文字切成句子（跟讀用）
function splitSentences(text) {
    return (String(text).match(/[^.!?…]+[.!?…]+["»”']?|[^.!?…]+$/g) || []).map(s => s.trim()).filter(s => s.length > 1);
}

function wpmLabel(wpm) {
    // 語音辨識可能漏字，所以只分大略的區間
    if (wpm < 60) return "偏慢：先把句子說完整，不用急";
    if (wpm < 100) return "穩定：可以試著少停頓一點";
    if (wpm < 140) return "流暢";
    return "很快：注意咬字清楚";
}

function renderTalkReview(text, r, o, prev) {
    const bar = (label, k) => {
        const v = Math.max(0, Math.min(5, Number((r.scores || {})[k]) || 0));
        return `<div class="score"><span>${label}</span><div class="score-bar"><div style="width:${v * 20}%"></div></div><b>${v || "–"}</b></div>`;
    };
    const diff = (a, b, unit) => { const d = a - b; return d === 0 ? "" : `<small class="${d > 0 ? "up" : "down"}">${d > 0 ? "+" : ""}${d}${unit}</small>`; };
    const model = splitSentences(o.model || "");
    const corr = (o.corrections || []).filter(c => c && c.better);
    const over = (o.overused || []).filter(x => x && x.word);
    $("talk-review").innerHTML = `
        <div class="block-head"><h2>口說批改</h2><span class="small muted">程度約 ${esc(o.level || "–")}</span></div>
        <div class="serif talk-q small-q">${esc(Talk.q())}</div>
        <div class="talk-stats mt-12">
            <div><b>${r.words}</b><span>個字 ${prev ? diff(r.words, prev.words, "") : ""}</span></div>
            <div><b>${r.wpm}</b><span>字／分鐘 ${prev ? diff(r.wpm, prev.wpm, "") : ""}</span></div>
            <div><b>${r.avg || "–"}</b><span>平均 / 5 ${prev && prev.avg ? diff(Math.round((r.avg - prev.avg) * 10) / 10, 0, "") : ""}</span></div>
        </div>
        <p class="tiny muted mt-8">${wpmLabel(r.wpm)}。字數來自語音辨識，可能會漏掉一些字。</p>
        <div class="scores mt-12">${bar("流暢度", "fluency")}${bar("文法", "grammar")}${bar("用字", "vocabulary")}</div>
        <p class="small mt-12">${esc(o.summary || "")}</p>

        ${corr.length ? `<p class="eyebrow mt-16 mb-8">${corr.length} 個地方可以說得更好（按 <i class="icon-mic"></i> 唸一次正確的）</p>${corr.map(c => `<div class="issue"><div class="issue-top"><div class="grow"><span class="strike">${esc(c.said || "")}</span><br><span class="serif">${esc(c.better)}</span></div>${speakBtn(c.better)}${lineTools(c.better, c.why || "")}</div><div class="small muted">${esc(c.why || "")}</div></div>`).join("")}` : '<p class="small mt-16"><span class="verdict good">沒有明顯的錯誤</span></p>'}

        ${over.length ? `<p class="eyebrow mt-16 mb-8">用太多次的字</p>${over.map(x => `<div class="over"><span class="serif">${esc(x.word)}</span>${x.count ? ` <span class="tiny muted">× ${esc(x.count)}</span>` : ""} <span class="small muted">可以換成</span> ${(x.alternatives || []).map(a => `<span class="chip" data-say="${esc(a)}">${esc(a)}</span>`).join(" ")}</div>`).join("")}` : ""}

        ${model.length ? `<div class="block-head mt-16"><p class="eyebrow">更自然的版本（一句一句跟讀）</p><button class="link small" data-action="talkPlayModel"><i class="icon-play"></i> 全部播放</button></div>
            ${model.map(m => `<div class="ex">${speakBtn(m)}<div class="grow"><div class="ex-fr">${makeClickable(m)}</div></div>${lineTools(m, "")}</div>`).join("")}
            ${o.modelZh ? `<p class="small muted mt-8">${esc(o.modelZh)}</p>` : ""}` : ""}

        ${(o.phrases || []).length ? `<p class="eyebrow mt-16 mb-8">這個題目可以用的說法</p>${o.phrases.filter(p => p && p.text).map(p => exampleRow([p.text, p.zh || ""])).join("")}` : ""}

        <details class="mt-16"><summary class="small muted">你原本說的</summary><p class="serif talk-said mt-8">${esc(text)}</p></details>

        <p class="note-line mt-16">最有效的練法：先跟讀上面的版本，再把<b>同一題重說一次</b>，會看到和這次的比較。</p>
        <div class="row mt-12"><button class="btn primary grow" data-action="talkAgain"><i class="icon-mic"></i> 同一題再說一次</button><button class="btn" data-action="talkNewTopic">換一題</button></div>
        ${o.followUp ? `<div class="follow mt-16"><div class="tiny muted">追問</div><div class="serif">${esc(o.followUp)}</div>${o.followUpZh ? `<div class="small muted">${esc(o.followUpZh)}</div>` : ""}<button class="link small mt-8" data-action="talkFollow"><i class="icon-mic"></i> 回答這個問題</button></div>` : ""}`;
    $("talk-review").scrollIntoView({ behavior: "smooth", block: "start" });
}

Actions.talkPlayModel = () => {
    const lines = splitSentences((Talk.last || {}).model || "");
    let i = 0;
    TTS.stop();
    const next = () => { if (i < lines.length && App.current === "sec-speak" && Speak.tab === "talk") TTS.speak(lines[i++], { lang: L().tts, onend: () => setTimeout(next, 300) }); };
    next();
};
Actions.talkAgain = () => { TTS.stop(); hide("talk-review"); Actions.talkStart(); };
Actions.talkBack = () => { TTS.stop(); hide("talk-review"); show("talk-setup"); renderTalkSetup(); };
Actions.talkNewTopic = () => { TTS.stop(); Talk.prev = null; if (Talk.cat === "mine") Talk.cat = "daily"; Talk.topic = pickTalkTopic(); Actions.talkBack(); };
Actions.talkFollow = () => {
    const f = Talk.last || {};
    if (!f.followUp) return;
    TTS.stop();
    Talk.cat = "mine";
    Talk.topic = [f.followUpZh || f.followUp, f.followUp, f.followUp];
    Talk.prev = null;
    hide("talk-review");
    Actions.talkStart();
};

// ===================== 說出來：看中文說外文 =====================
const SPEAK_ARTICLES = ["the", "a", "an", "to", "le", "la", "les", "l", "un", "une", "des", "du", "de"];

const Cards = { items: [], i: 0, ok: 0, missed: [], token: 0, shown: false, tries: 0 };

function cardSources() {
    const sents = Sent.list().length;
    const weak = Weak.list().length;
    return [
        ["due", `今天要複習的（${SRS.dueList().all.length}）`],
        ["sent", `我的句子卡（${sents}）`],
        ["recent", "最近加入的單字"],
        ["hard", "最常忘記的單字"],
        ["lesson", "上次那一課的對話"],
        ["weak", `發音弱點的字：看字唸（${weak}）`]
    ];
}

function renderCardsSetup() {
    if (!$("cards-play").hidden) return;
    const prev = $("cards-source").value;
    $("cards-source").innerHTML = cardSources().map(([v, name]) => `<option value="${v}">${esc(name)}</option>`).join("");
    if (prev) $("cards-source").value = prev;
}

function buildCards(source, n) {
    const fromWords = (list) => list.filter(w => w.term && w.meaning).map(w => ({ prompt: w.meaning, answer: w.term, pos: w.pos, kind: "say" }));
    const pool = Words.active();
    let items;
    if (source === "due") items = fromWords(SRS.dueList().all);
    else if (source === "sent") items = fromWords(shuffle(Sent.list()));
    else if (source === "hard") items = fromWords(pool.filter(w => w.lapses > 0).sort((a, b) => b.lapses - a.lapses).slice(0, 40));
    else if (source === "lesson") {
        const course = Class.course();
        const l = course.find(x => x.id === Class.progress().last) || course[0];
        items = l ? shuffle((l.dialog || []).map(d => ({ prompt: d[2], answer: Class.speakable(d[1]), kind: "say" }))) : [];
    }
    else if (source === "weak") items = Weak.list().map(e => ({ prompt: e.word, answer: e.word, kind: "read", ctx: e.c }));
    else items = fromWords(pool.slice().sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 40));
    return (source === "due" || source === "weak" ? items : shuffle(items)).slice(0, n);
}

Actions.cardsStart = () => {
    const items = buildCards($("cards-source").value, Number($("cards-count").value) || 10);
    if (!items.length) { showToast("這個範圍沒有可以練的內容，換一個試試", "error"); return; }
    Object.assign(Cards, { items, i: 0, ok: 0, missed: [] });
    hide("cards-setup"); show("cards-play");
    renderCard();
};

// 比對用：去掉冠詞
function sayTokens(s) {
    const t = shadowTokens(s);
    while (t.length > 1 && SPEAK_ARTICLES.includes(t[0])) t.shift();
    return t;
}

// 判斷說得對不對：短的要整個符合，句子用比對分數
function judgeSaid(answer, alts) {
    const target = sayTokens(answer);
    if (target.length <= 3) {
        const key = target.join(" ");
        const hit = alts.find(a => { const said = shadowTokens(a).join(" "); return sayTokens(a).join(" ") === key || (" " + said + " ").includes(" " + key + " "); });
        return { ok: !!hit, said: hit || alts[0] || "", score: hit ? 100 : 0, short: true };
    }
    const best = alts.map(said => ({ said, ...shadowScore(answer, said) })).sort((a, b) => b.score - a.score)[0];
    return { ok: best.score >= 80, said: best.said, score: best.score, flags: best.flags, short: false };
}

function maskHint(answer) {
    return String(answer).split(/(\s+)/).map(w => /\s/.test(w) || w.length < 2 ? w : w[0] + "·".repeat(Math.min(w.length - 1, 10))).join("");
}

function renderCard() {
    const c = Cards.items[Cards.i];
    Cards.token++;
    Cards.shown = false;
    Cards.tries = 0;
    const can = Speech.supported();
    const read = c.kind === "read";
    $("cards-play").innerHTML = `
        <div class="fc-top"><span class="small muted">${Cards.i + 1} / ${Cards.items.length}</span><button class="link small muted" data-action="cardsQuit">結束</button></div>
        <div class="progress"><div style="width:${Math.round(Cards.i / Cards.items.length * 100)}%"></div></div>
        <div class="say-card">
            <div class="tiny muted">${read ? "看字，唸出來" : `用${L().label}說出來`}</div>
            <div class="${read ? "serif say-prompt" : "say-prompt zh"}${c.prompt.length > 28 ? " long" : ""}">${esc(c.prompt)}</div>
            ${c.pos && c.pos !== "sent." ? `<div class="small mt-8">${posLabel(c.pos)}</div>` : ""}
            <div class="say-hint serif" id="say-hint"></div>
            <div id="say-result" class="say-result"></div>
        </div>
        <div class="say-actions" id="say-actions">
            ${read ? `<button class="btn sm" data-say="${esc(c.answer)}"><i class="icon-volume-2"></i> 聽</button>` : `<button class="btn sm" data-action="cardsHint">提示</button>`}
            ${can ? `<button class="btn primary mic-big" id="say-mic" data-action="cardsListen"><i class="icon-mic"></i> 按一下開始說</button>` : ""}
            <button class="btn sm" data-action="cardsReveal">${can ? "不會" : "顯示答案"}</button>
        </div>`;
    if (read) TTS.say(c.answer, L().tts);
}

Actions.cardsHint = () => { $("say-hint").textContent = maskHint(Cards.items[Cards.i].answer); };

Actions.cardsListen = async () => {
    const c = Cards.items[Cards.i];
    const btn = $("say-mic");
    if (!btn || btn.disabled) return;
    const token = ++Cards.token;
    btn.disabled = true;
    btn.innerHTML = '<i class="icon-mic"></i> 請說…';
    $("say-result").innerHTML = "";
    try {
        const alts = await Speech.listen(L().tts, { onInterim: (t) => { if (token === Cards.token) $("say-result").innerHTML = `<span class="muted">${esc(t)}</span>`; } });
        if (token !== Cards.token) return;
        if (!alts.length) { $("say-result").innerHTML = `<span class="hint small">${esc(Speech.errorText({ message: "no-speech" }))}</span>`; return; }
        Cards.tries++;
        cardVerdict(judgeSaid(c.answer, alts));
    } catch (e) {
        if (token === Cards.token) $("say-result").innerHTML = `<span class="hint small">${esc(Speech.errorText(e))}</span>`;
    } finally {
        const b = $("say-mic");
        if (b && token === Cards.token) { b.disabled = false; b.innerHTML = '<i class="icon-mic"></i> 再說一次'; }
    }
};

function cardVerdict(j) {
    const c = Cards.items[Cards.i];
    const marked = j.flags ? shadowChunks(c.answer, j.flags).map(x => x.n ? `<span class="${x.ok ? "sh-ok" : "sh-miss"}">${esc(x.text)}</span>` : esc(x.text)).join(" ") : esc(c.answer);
    if (c.kind === "read") { const w = Weak.all(); if (Weak.hit(w, c.answer, j.ok, c.ctx)) Weak.save(w); }
    if (j.ok) {
        Cards.shown = true;
        if (Cards.tries === 1) Cards.ok++; else Cards.missed.push(c);
        $("say-result").innerHTML = `<div class="verdict good">${Cards.tries === 1 ? "說對了" : "這次對了"}${j.short ? "" : `　${j.score} 分`}</div><div class="serif say-answer">${marked}</div>`;
        $("say-actions").innerHTML = `<button class="btn primary grow" data-action="cardsNext">下一張 <i class="icon-arrow-right"></i></button>`;
        const token = Cards.token;
        speakThen(c.answer, () => setTimeout(() => { if (token === Cards.token && Cards.shown) Actions.cardsNext(); }, 500));
        return;
    }
    // 沒說對：先不給答案，可以再試；按「看答案」才顯示
    $("say-result").innerHTML = `<div class="verdict bad">${j.short ? "不太一樣" : `${j.score} 分，還差一點`}</div><div class="small muted">系統聽到：${esc(j.said || "（沒有聽清楚）")}</div>${Cards.tries >= 2 ? `<div class="serif say-hint">${esc(maskHint(c.answer))}</div>` : ""}`;
    $("say-actions").innerHTML = `
        <button class="btn sm" data-action="cardsReveal">看答案</button>
        <button class="btn primary mic-big" id="say-mic" data-action="cardsListen"><i class="icon-mic"></i> 再說一次</button>
        <button class="btn sm" data-action="cardsOverride" title="語音辨識聽錯時用">我說對了</button>`;
}

// 看答案：算沒說出來，聽完跟著唸一次再下一張
Actions.cardsReveal = () => {
    const c = Cards.items[Cards.i];
    Cards.token++;
    Speech.stop();
    const can = Speech.supported();
    Cards.shown = true;
    $("say-hint").textContent = "";
    $("say-result").innerHTML = `<div class="serif say-answer">${esc(c.answer)}</div><div class="small muted mt-8">聽一次，再大聲唸一次。</div>`;
    $("say-actions").innerHTML = can
        ? `<button class="btn sm" data-say="${esc(c.answer)}"><i class="icon-volume-2"></i> 聽</button>
           <button class="btn sm" data-shadow="${esc(c.answer)}" data-zh="${esc(c.kind === "read" ? "" : c.prompt)}"><i class="icon-mic"></i> 跟讀</button>
           <button class="btn primary grow" data-action="cardsMiss">下一張 <i class="icon-arrow-right"></i></button>`
        : `<button class="btn sm" data-say="${esc(c.answer)}"><i class="icon-volume-2"></i> 聽</button>
           <button class="btn grow" data-action="cardsMiss">沒說對</button>
           <button class="btn primary grow" data-action="cardsSelfOk">說對了</button>`;
    TTS.say(c.answer, L().tts);
};

Actions.cardsOverride = () => { Cards.token++; Speech.stop(); Cards.ok++; Actions.cardsNext(); };
Actions.cardsSelfOk = () => { Cards.ok++; Actions.cardsNext(); };
Actions.cardsMiss = () => { Cards.missed.push(Cards.items[Cards.i]); Actions.cardsNext(); };

Actions.cardsNext = () => {
    Cards.token++;
    TTS.stop();
    if (Cards.i < Cards.items.length - 1) { Cards.i++; renderCard(); return; }
    cardsFinish();
};

function cardsFinish() {
    const n = Cards.items.length;
    SpeakLog.add("cards", n);
    Goals.mark();
    const missed = [...new Set(Cards.missed)];
    $("cards-play").innerHTML = `
        <div class="block-head"><h2>練習結束</h2></div>
        <div class="talk-stats"><div><b>${Cards.ok}</b><span>一次說對</span></div><div><b>${n - Cards.ok}</b><span>需要再練</span></div><div><b>${Math.round(Cards.ok / n * 100)}%</b><span>正確率</span></div></div>
        ${missed.length ? `<p class="eyebrow mt-16 mb-8">沒有一次說對的（聽一次，再跟讀）</p>${missed.map(c => `<div class="ex">${speakBtn(c.answer)}<div class="grow"><div class="ex-fr">${esc(c.answer)}</div>${c.kind === "read" ? "" : `<div class="ex-zh">${esc(c.prompt)}</div>`}</div><button class="icon-btn sm" data-shadow="${esc(c.answer)}" data-zh="${esc(c.kind === "read" ? "" : c.prompt)}" title="跟讀"><i class="icon-mic"></i></button></div>`).join("")}` : '<p class="small mt-16"><span class="verdict good">全部一次說對</span></p>'}
        <div class="row mt-16"><button class="btn" data-action="cardsQuit">返回</button>${missed.length ? `<button class="btn primary grow" data-action="cardsRetryMissed"><i class="icon-mic"></i> 再練沒說對的 ${missed.length} 張</button>` : ""}</div>`;
}

Actions.cardsRetryMissed = () => {
    const items = shuffle([...new Set(Cards.missed)]);
    Object.assign(Cards, { items, i: 0, ok: 0, missed: [] });
    renderCard();
};

Actions.cardsQuit = () => {
    Cards.token++;
    Speech.stop(); TTS.stop();
    hide("cards-play"); show("cards-setup");
    $("cards-play").innerHTML = "";
    renderCardsSetup();
};

// ===================== 跟讀清單 =====================
function shadowSentences(source) {
    if (source === "sent") return Sent.list().slice().reverse().slice(0, 50).map(w => [w.term, w.meaning]);
    if (source === "talk") return Talk.history().slice(0, 3).flatMap(h => splitSentences(h.model || "").map(t => [t, ""]));
    const course = Class.course();
    if (source === "lesson") {
        const p = Class.progress();
        const l = course.find(x => x.id === p.last) || course[0];
        return l ? (l.dialog || []).map(d => [Class.speakable(d[1]), d[2]]).concat((l.grammar || []).flatMap(g => g.ex || [])) : [];
    }
    const all = course.flatMap(l => (l.dialog || []).map(d => [Class.speakable(d[1]), d[2]]));
    return shuffle(all).slice(0, 12);
}

function renderShadowList() {
    const source = $("shadow-source").value;
    const items = shadowSentences(source);
    const empty = { sent: "還沒有句子卡。在課程例句、對話、文章旁按 <i class=\"icon-bookmark-plus\"></i> 就能存下來。", talk: "還沒有口說題的紀錄。做完一題「一分鐘口說」，改寫後的版本會出現在這裡。" };
    $("shadow-list").innerHTML = items.length
        ? items.map(([t, zh]) => `<div class="ex">${speakBtn(t)}<div class="grow"><div class="ex-fr">${esc(t)}</div>${zh ? `<div class="ex-zh">${esc(zh)}</div>` : ""}</div>
            <button class="icon-btn sm" data-shadow="${esc(t)}" data-zh="${esc(zh)}" title="跟讀"><i class="icon-mic"></i></button></div>`).join("")
        : `<div class="empty">${empty[source] || "沒有句子"}</div>`;
}

function renderShadowTab() {
    const lesson = Class.course().find(x => x.id === Class.progress().last);
    const prev = $("shadow-source").value;
    $("shadow-source").innerHTML = `<option value="random">課程對話隨機 12 句</option><option value="lesson">上次的課${lesson ? "：" + esc(lesson.title) : ""}</option><option value="sent">我的句子卡（${Sent.list().length}）</option><option value="talk">我的口說題：更自然的版本</option>`;
    if (prev) $("shadow-source").value = prev;
    renderShadowList();
}

$("shadow-source").addEventListener("change", renderShadowList);
