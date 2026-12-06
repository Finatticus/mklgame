// ===================== 字典 =====================
let currentDict = null; // {term, meaning, pos, phonetic, notes}

// 把字典內容畫進 container；字典頁與單字本的「字典」展開共用
async function renderDictEntry(word, container, { compact = false, wordId = "" } = {}) {
    const lang = S.lang;
    container.innerHTML = '<p class="muted small">查詢中…</p>';
    // 意思與詞性用和「新增單字」相同的判斷，兩邊不會不一致
    const [info, rich] = await Promise.all([Svc.lookup(word, lang), lang === "en" ? Svc.translateRich(word, lang) : Promise.resolve(null), Freq.load(lang)]);
    const entry = info.entry;
    if (!entry && !info.meaning) {
        container.innerHTML = `<p class="muted">找不到「${esc(word)}」，請確認拼字。</p>`;
        return null;
    }
    const display = entry ? entry.word : word;
    const pos = info.pos;
    const tasks = [];
    // sl：釋義是英文；例句是學習中的語言
    const slot = (text, sl = "en") => {
        const id = "tr-" + uid();
        tasks.push({ id, text, sl });
        return `<div class="tr" id="${id}"></div>`;
    };

    let html = "";
    if (!compact) {
        html += `<div class="dict-head">
            <span class="dict-word">${esc(display)}</span>
            <button class="icon-btn" data-dict-audio="${esc(entry ? entry.audio : "")}" data-dict-word="${esc(display)}" title="發音"><i class="icon-volume-2"></i></button>
            <span class="small">${posLabel(pos)}</span>
            ${entry && entry.phonetic ? `<span class="phon">${esc(entry.phonetic)}</span>` : ""}
        </div>`;
    }
    if (info.meaning) html += `<div class="dict-basic">${esc(info.meaning)}${compact && pos ? ` <span class="small">${posLabel(pos)}</span>` : ""}</div>`;
    html += Freq.detail(info.lemma || word);
    if (info.lemma) html += `<div class="note-line mt-8">這是 <span class="cw serif" data-word="${esc(info.lemma)}">${esc(info.lemma)}</span> 的變化形</div>`;

    if (info.senses && info.senses.length > 1) {
        html += `<div class="dict-section"><span class="eyebrow">常見意思</span>` +
            info.senses.map(s => `<div class="sense"><span>${posLabel(s.pos)}</span><span>${esc(s.meaning)}</span></div>`).join("") + `</div>`;
    }

    if (entry && entry.meanings.length) {
        // Wiktionary 與 Free Dictionary 的釋義都是英文，翻成中文對照
        html += `<div class="dict-section"><span class="eyebrow">釋義</span>`;
        // 和判斷出的詞性相同的釋義排前面（Free Dictionary 有時把罕見用法排第一）
        const rank = (m) => Svc.posCode(m.pos, lang, m.gender) === pos ? 0 : 1;
        [...entry.meanings].sort((a, b) => rank(a) - rank(b)).slice(0, compact ? 2 : 5).forEach(m => {
            const code = Svc.posCode(m.pos, lang, m.gender);
            html += `<div class="small mt-8">${code ? posLabel(code) : `<span class="pos">${esc(m.pos)}</span>`}</div>`;
            m.defs.slice(0, compact ? 2 : 3).forEach(d => {
                html += `<div class="def"><div>${esc(d.def)}</div>${slot(d.def)}${d.example ? `<div class="eg">${esc(d.example)}</div>${slot(d.example, LANGS[lang].gtx)}` : ""}</div>`;
            });
            const syn = (m.synonyms || []).slice(0, 5);
            if (syn.length && !compact) html += `<div class="small muted">同義：${esc(syn.join(", "))}</div>`;
        });
        html += `</div>`;
    }

    if (rich && rich.examples.length) {
        html += `<div class="dict-section"><span class="eyebrow">例句</span>` +
            rich.examples.slice(0, compact ? 2 : 3).map(ex => `<div class="def"><div class="eg" style="margin:0;">${esc(ex)}</div>${slot(ex, LANGS[lang].gtx)}</div>`).join("") + `</div>`;
    }

    // 字首字根字尾（英文）、動詞變化表（法文）
    const partsId = "parts-" + uid();
    if (lang === "en") html += `<div id="${partsId}"></div>`;
    if (lang === "fr" && typeof FrVerb !== "undefined" && FrVerb.find(display)) {
        html += `<div class="dict-section"><button class="link small" data-action="openVerb" data-arg="${esc(FrVerb.find(display).inf)}"><i class="icon-table"></i> 看 ${esc(display)} 的動詞變化表</button></div>`;
    }

    const extraId = "ext-" + uid();
    html += `<div id="${extraId}"></div>`;
    // AI 完整解析：按了才查（會用到 AI 額度），查過的存在這台裝置
    const cachedDeep = deepCache()[`${lang}|${display.toLowerCase()}`];
    html += `<div class="dict-section deep" data-deep-box>
        ${cachedDeep ? renderDeep(cachedDeep, wordId) : `<button class="btn sm" data-deep="${esc(display)}" data-deep-id="${esc(wordId || "")}"><i class="icon-sparkles"></i> AI 完整解析</button><span class="tiny muted deep-note">字源、字族、同反義字的差別、常見搭配、易混淆字、記憶法</span>`}
    </div>`;
    container.innerHTML = html;

    if (lang === "en") analyzeWordRoots(display).then(parts => {
        const el = document.getElementById(partsId);
        if (el && parts.length) el.outerHTML = `<div class="dict-section"><span class="eyebrow">字首・字根・字尾</span><div class="chips">${parts.map(r => `<span class="chip part">${esc(r.label)}<small>${esc(r.meaning)}</small></span>`).join("")}</div><p class="tiny muted mt-8">依拼字拆解，不一定是真正的字源；按下面的「AI 完整解析」可以看正確的來源。</p></div>`;
    });

    const run = limiter(3);
    tasks.forEach(t => run(async () => {
        const el = document.getElementById(t.id);
        if (!el) return;
        try { el.textContent = await Svc.translate(t.text, { sl: t.sl }); } catch (e) { el.remove(); }
    }));

    // 字族、同義字、反義字（英文，來自 Datamuse 與字典）
    const familyNotes = [];
    if (lang === "en" && !display.includes(" ")) {
        const dictSyn = entry ? entry.meanings.flatMap(m => m.synonyms || []) : [];
        const dictAnt = entry ? entry.meanings.flatMap(m => m.antonyms || []) : [];
        const [family, syn, ant] = await Promise.all([getWordFamily(display), relatedWords("syn", display, dictSyn, 10), relatedWords("ant", display, dictAnt, 6)]);
        const box = document.getElementById(extraId);
        if (box && (family.length || syn.length || ant.length)) {
            const all = [...family.map(f => f.word), ...syn, ...ant];
            const chip = (w) => `<span class="chip cw" data-word="${esc(w)}">${esc(w)}<small data-zh-of="${esc(w)}"></small></span>`;
            box.innerHTML =
                (family.length ? `<div class="dict-section"><span class="eyebrow">字族（同一個字根的延伸）</span>${family.map(f =>
                    `<div class="family-row"><span><span class="cw serif" data-word="${esc(f.word)}">${esc(f.word)}</span> <span class="small">${posLabel(f.pos)}</span></span><span class="muted" data-zh-of="${esc(f.word)}"></span></div>`).join("")}</div>` : "") +
                (syn.length ? `<div class="dict-section"><span class="eyebrow">同義字</span><div class="chips">${syn.map(chip).join("")}</div></div>` : "") +
                (ant.length ? `<div class="dict-section"><span class="eyebrow">反義字</span><div class="chips">${ant.map(chip).join("")}</div></div>` : "");
            const [zhFam, zhSyn, zhAnt] = await Promise.all([Svc.translateLines(family.map(f => f.word), "en").catch(() => []), translateWithContext(display, syn), translateWithContext(ant[0] || "", ant.slice(1)).then(r => ant.length ? [null, ...r] : [])]);
            if (ant.length) zhAnt[0] = await Svc.translate(ant[0], { sl: "en" }).catch(() => "");
            const zh = [...family.map((f, k) => zhFam[k] || ""), ...syn.map((w, k) => zhSyn[k] || ""), ...ant.map((w, k) => zhAnt[k] || "")];
            all.forEach((w, k) => {
                if (!zh[k]) return;
                box.querySelectorAll(`[data-zh-of="${CSS.escape(w)}"]`).forEach(el => { el.textContent = zh[k]; });
                if (k < family.length) familyNotes.push(`${w}: ${zh[k]}`);
            });
        }
    }

    return { term: display, meaning: info.meaning, pos, phonetic: entry ? entry.phonetic : "", notes: familyNotes.join("\n") };
}

document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-dict-audio]");
    if (!btn) return;
    const url = btn.dataset.dictAudio;
    if (url) new Audio(url).play().catch(() => TTS.say(btn.dataset.dictWord));
    else TTS.say(btn.dataset.dictWord);
});

// 是不是一個英文字（用來確認 un + happy 這種拆法）
const realWordCache = new Map();
async function isRealWord(w) {
    if (realWordCache.has(w)) return realWordCache.get(w);
    let ok = false;
    try {
        const r = await fetch(`https://api.datamuse.com/words?sp=${encodeURIComponent(w)}&md=f&max=1`).then(x => x.json());
        const tag = r[0] && r[0].word === w ? (r[0].tags || []).find(t => t.startsWith("f:")) : "";
        ok = !!tag && Number(tag.slice(2)) >= 0.5;
    } catch (e) { /* 查不到就當作不是 */ }
    realWordCache.set(w, ok);
    return ok;
}

// 依拼字找出字首、字根、字尾：[{label, meaning}]
async function analyzeWordRoots(word) {
    const w = String(word).toLowerCase();
    if (!/^[a-z]+$/.test(w) || w.length < 5) return [];
    const longestFirst = (list) => list.sort((a, b) => b.length - a.length);
    const rootsIn = (mid) => {
        const found = [];
        let rest = mid;
        longestFirst(Object.keys(WORD_ROOTS)).forEach(r => {
            const at = rest.indexOf(r);
            if (at < 0) return;
            found.push({ at, r });
            rest = rest.slice(0, at) + " ".repeat(r.length) + rest.slice(at + r.length);
        });
        return found.sort((a, b) => a.at - b.at).map(x => x.r);
    };
    const COMBINING = ["logy", "ology", "graphy", "phobia"];
    let suf = longestFirst(Object.keys(WORD_SUFFIXES).filter(x => w.endsWith(x) && w.length - x.length >= 3))[0] || "";

    // 字首：長的先試；短而容易誤判的要通過驗證
    let pre = "";
    for (const p of longestFirst(Object.keys(WORD_PREFIXES).filter(x => w.startsWith(x)))) {
        const rest = w.slice(p.length);
        const mid = rest.slice(0, Math.max(0, rest.length - suf.length));
        if (mid.length < 2 && !(suf && COMBINING.includes(suf))) continue;      // mission 不是 mis + sion
        if (p === "pro") { if (rest.length >= 6) { pre = p; break; } continue; }
        if (!WORD_PREFIX_STRICT.includes(p)) { if (rest.length >= 4) { pre = p; break; } continue; }
        if (rest.length >= 4 && (rootsIn(mid).length || await isRealWord(rest))) { pre = p; break; }
    }
    if (suf && w.length - pre.length - suf.length < (pre && COMBINING.includes(suf) ? 0 : 2)) suf = "";
    const mid = w.slice(pre.length, w.length - suf.length);
    return [
        ...(pre ? [{ label: pre + "-", meaning: WORD_PREFIXES[pre] }] : []),
        ...rootsIn(mid).map(r => ({ label: r, meaning: WORD_ROOTS[r] })),
        ...(suf ? [{ label: "-" + suf, meaning: WORD_SUFFIXES[suf] }] : [])
    ];
}

const DM_POS = { n: "n.", v: "v.", adj: "adj.", adv: "adv." };

// 英文：用 Datamuse 找同一個字根的字（procrastinate → procrastination、procrastinator…）
async function getWordFamily(word) {
    word = String(word).toLowerCase();
    if (word.length <= 3 || !/^[a-z]+$/.test(word)) return [];
    const strip = ["ability", "ibility", "ation", "ition", "ment", "ness", "ably", "ibly", "able", "ible", "ive", "ous", "ful", "ing", "ed", "ly", "es", "s", "er", "est", "ic", "al"];
    let root = word, dropE = false;
    if (/[^aeiou]y$/.test(word)) root = word.slice(0, -1) + "i";                  // happy → happi（happiness、happily），不會抓到 happen
    else if (word.endsWith("e")) { root = word.slice(0, -1); dropE = true; }       // hope → hop + ing / ed
    else for (const suf of strip) { if (word.endsWith(suf) && word.length - suf.length >= 4) { root = word.slice(0, -suf.length); break; } }
    try {
        const res = await fetch(`https://api.datamuse.com/words?sp=${encodeURIComponent(root)}*&md=pf&max=80`);
        if (!res.ok) return [];
        const add = ["s", "es", "d", "ed", "ing", "er", "or", "est", "ly", "ally", "ion", "ment", "ness", "ity", "bility", "ibility", "ability", "tion", "sion", "ation", "ition", "able", "ible", "ably", "ibly", "ive", "itive", "ative", "ous", "eous", "ious", "ful", "less", "ic", "ical", "al", "ize", "ise", "ify", "ance", "ence", "ancy", "ency", "ant", "ent", "ary", "ery", "ory"];
        const out = [];
        for (const item of await res.json()) {
            const w = item.word;
            if (w === word || !/^[a-z]+$/.test(w)) continue;
            const tags = item.tags || [];
            const f = Number(((tags.find(t => t.startsWith("f:")) || "f:0").slice(2)));
            if (f < 0.05) continue;                                                // 罕見字、拼錯的字不列
            let ok;
            if (w.startsWith(word)) ok = add.includes(w.slice(word.length)) || word.length >= 6;
            else if (!w.startsWith(root)) ok = false;
            else {
                const rest = w.slice(root.length);
                // 字根夠長時，開頭相同的幾乎都是同一家；字根短就只收常見字尾
                ok = root.length >= 6 ? rest.length <= 8 : add.includes(rest) && (!dropE || /^[aeio]/.test(rest));
            }
            if (!ok || (w.endsWith("s") && (out.some(o => o.word === w.slice(0, -1)) || w.slice(0, -1) === word))) continue;
            out.push({ word: w, pos: DM_POS[tags.find(t => DM_POS[t])] || "" });
        }
        return out.slice(0, 8);
    } catch (e) { return []; }
}

// 把一組近義字連同主要的字一起翻譯，讓翻譯看得到上下文（happy, content → 滿足的，而不是「內容」）
async function translateWithContext(head, list) {
    if (!list.length) return [];
    try {
        const parts = (await Svc.translate([head, ...list].join(", "), { sl: "en" })).split(/[,，、]/).map(x => x.trim());
        if (parts.length === list.length + 1 && parts.every(Boolean)) return parts.slice(1);
    } catch (e) { /* 改成逐字翻譯 */ }
    return Svc.translateLines(list, "en").catch(() => []);
}

// 同義字（rel_syn）或反義字（rel_ant）：Datamuse 加上字典裡列的，去掉重複和罕見字
async function relatedWords(kind, word, extra, max) {
    const seen = new Set([word.toLowerCase()]);
    const out = [];
    const take = (w) => { w = String(w).toLowerCase().trim(); if (!w || w.split(" ").length > 2 || seen.has(w)) return false; seen.add(w); out.push(w); return true; };
    try {
        const res = await fetch(`https://api.datamuse.com/words?rel_${kind}=${encodeURIComponent(word.toLowerCase())}&md=f&max=${max + 6}`);
        if (res.ok) (await res.json()).forEach(x => {
            const tag = (x.tags || []).find(t => t.startsWith("f:"));
            if (tag && Number(tag.slice(2)) >= 0.5) take(x.word);
        });
    } catch (e) { /* 只用字典的 */ }
    // 字典列的沒有頻率資料，逐一確認是常用字
    const rest = [...new Set((extra || []).map(w => String(w).toLowerCase().trim()))].filter(w => w && !seen.has(w)).slice(0, 8);
    const ok = await Promise.all(rest.map(w => w.includes(" ") ? true : isRealWord(w)));
    rest.forEach((w, k) => { if (ok[k]) take(w); });
    return out.slice(0, max);
}

// ---------- AI 完整解析 ----------
function deepCache() { return lsGet("vocab_ai_deep", {}); }

async function aiDeepLookup(word, lang) {
    const key = `${lang}|${word.toLowerCase()}`;
    const cache = deepCache();
    if (cache[key]) return cache[key];
    const l = LANGS[lang];
    const o = await Svc.aiJSON(`You are a careful ${l.name} lexicographer and vocabulary coach for Traditional Chinese (Taiwan) learners. Analyse the ${l.name} word or expression "${word}" so the learner can remember and use it. Be accurate: if the real etymology is uncertain, say so rather than inventing one.
Return ONLY a JSON object (all explanations in Traditional Chinese, all ${l.name} items spelled correctly${lang === "fr" ? " with accents" : ""}):
{"breakdown": [{"part": "a morpheme of the word, e.g. pro-", "meaning": "its meaning"}],
 "origin": "1-2 sentences on the real etymology and how it leads to today's meaning",
 "forms": "the key forms, e.g. ${lang === "fr" ? "gender and plural/feminine for nouns and adjectives; for verbs: je/nous present, past participle, auxiliary" : "verb: past, past participle, -ing; noun plural; adjective comparative"}",
 "family": [{"word": "a related ${l.name} word from the same root", "pos": "one of: ${l.pos.map(p => p[0]).join(", ")}", "zh": "meaning"}],
 "synonyms": [{"word": "...", "zh": "meaning", "note": "how its tone or usage differs from ${word}"}],
 "antonyms": [{"word": "...", "zh": "meaning"}],
 "collocations": [{"text": "a very common word combination using ${word}", "zh": "meaning"}],
 "confusables": [{"word": "a word learners confuse with ${word}", "zh": "meaning", "diff": "the difference"}],
 "mnemonic": "one short, genuinely helpful way to remember the word",
 "examples": [{"text": "a natural ${l.name} sentence (CEFR B1)", "zh": "translation"}]}
Give up to 4 breakdown parts, 6 family words, 5 synonyms, 3 antonyms, 5 collocations, 3 confusables and exactly 2 examples. Use [] or "" where nothing genuine exists.`, { maxTokens: 6000 });
    const arr = (x) => (Array.isArray(x) ? x : []).filter(Boolean);
    const out = {
        word, breakdown: arr(o.breakdown), origin: String(o.origin || ""), forms: String(o.forms || ""), family: arr(o.family),
        synonyms: arr(o.synonyms), antonyms: arr(o.antonyms), collocations: arr(o.collocations), confusables: arr(o.confusables),
        mnemonic: String(o.mnemonic || ""), examples: arr(o.examples)
    };
    cache[key] = out;
    const keys = Object.keys(cache);
    if (keys.length > 150) keys.slice(0, keys.length - 150).forEach(k => delete cache[k]);
    lsSet("vocab_ai_deep", cache);
    return out;
}

function renderDeep(d, wordId) {
    const sec = (title, body) => body ? `<div class="deep-sec"><span class="eyebrow">${title}</span>${body}</div>` : "";
    const say = (t) => `<button class="icon-btn sm" data-say="${esc(t)}" title="朗讀"><i class="icon-volume-2"></i></button>`;
    const wordRow = (x, extra) => `<div class="family-row"><span><span class="cw serif" data-word="${esc(x.word)}">${esc(x.word)}</span> ${x.pos ? `<span class="small">${posLabel(x.pos)}</span>` : ""}</span><span class="muted deep-right">${esc(x.zh || "")}${extra ? `<br><span class="tiny">${esc(extra)}</span>` : ""}</span></div>`;
    return `<div class="deep-head"><span class="eyebrow"><i class="icon-sparkles"></i> AI 完整解析</span>${wordId ? `<button class="link small" data-deep-save="${esc(wordId)}" data-deep-word="${esc(d.word)}">存到備註</button>` : ""}</div>` +
        sec("拆解", (d.breakdown.length ? `<div class="chips">${d.breakdown.map(b => `<span class="chip part">${esc(b.part || "")}<small>${esc(b.meaning || "")}</small></span>`).join("")}</div>` : "") + (d.origin ? `<p class="small mt-8">${esc(d.origin)}</p>` : "")) +
        sec("變化形", d.forms ? `<p class="small serif">${esc(d.forms)}</p>` : "") +
        sec("字族", d.family.map(x => wordRow(x)).join("")) +
        sec("同義字與差別", d.synonyms.map(x => wordRow(x, x.note)).join("")) +
        sec("反義字", d.antonyms.map(x => wordRow(x)).join("")) +
        sec("常見搭配", d.collocations.map(c => `<div class="ex">${say(c.text || "")}<div class="grow"><div class="ex-fr">${esc(c.text || "")}</div><div class="ex-zh">${esc(c.zh || "")}</div></div></div>`).join("")) +
        sec("容易混淆", d.confusables.map(x => wordRow(x, x.diff)).join("")) +
        sec("記憶法", d.mnemonic ? `<p class="small">${esc(d.mnemonic)}</p>` : "") +
        sec("例句", d.examples.map(x => `<div class="ex">${say(x.text || "")}<div class="grow"><div class="ex-fr">${makeClickable(x.text || "")}</div><div class="ex-zh">${esc(x.zh || "")}</div></div><button class="icon-btn sm" data-save-sent="${esc(x.text || "")}" data-zh="${esc(x.zh || "")}" title="存成句子卡"><i class="icon-bookmark-plus"></i></button></div>`).join("")) +
        `<p class="tiny muted mt-8">由 AI 產生，可能有錯，重要的內容請再查證。</p>`;
}

document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-deep]");
    if (btn) {
        const box = btn.closest("[data-deep-box]");
        setBusy(btn, true, "解析中…");
        try {
            const d = await aiDeepLookup(btn.dataset.deep, S.lang);
            if (box) box.innerHTML = renderDeep(d, btn.dataset.deepId);
        } catch (err) {
            setBusy(btn, false);
            showToast("AI 解析失敗：" + err.message, "error", 4000);
        }
        return;
    }
    const save = e.target.closest("[data-deep-save]");
    if (!save) return;
    const w = Words.byId(save.dataset.deepSave);
    const d = deepCache()[`${S.lang}|${String(save.dataset.deepWord).toLowerCase()}`];
    if (!w || !d) return;
    // 存精簡版到備註（備註會同步到雲端，換裝置也看得到）
    const lines = [
        d.breakdown.length ? "拆解：" + d.breakdown.map(b => `${b.part}（${b.meaning}）`).join(" + ") : "",
        d.family.length ? "字族：" + d.family.map(x => `${x.word} ${x.zh || ""}`.trim()).join("、") : "",
        d.synonyms.length ? "同義：" + d.synonyms.map(x => x.word).join("、") : "",
        d.antonyms.length ? "反義：" + d.antonyms.map(x => x.word).join("、") : "",
        d.collocations.length ? "搭配：" + d.collocations.map(x => x.text).join("、") : "",
        d.mnemonic ? "記憶：" + d.mnemonic : ""
    ].filter(Boolean).join("\n");
    const old = (w.notes || "").split("\n").filter(x => !/^(拆解|字族|同義|反義|搭配|記憶)：/.test(x)).join("\n").trim();
    Words.update([{ id: w.id, fields: { notes: (old ? old + "\n" : "") + lines } }]);
    save.outerHTML = '<span class="small muted"><i class="icon-check"></i> 已存到備註</span>';
    showToast("已存到這個字的備註");
});

Actions.dictTab = (tab) => {
    document.querySelectorAll("#dict-tabs button").forEach(b => b.classList.toggle("on", b.dataset.arg === tab));
    show("dict-lookup", tab === "lookup");
    show("dict-translate", tab === "translate");
};

Actions.searchDictionary = async () => {
    const word = $("dict-search-input").value.trim();
    if (!word) return;
    const btn = $("btn-dict-search");
    setBusy(btn, true);
    show("dict-result-container");
    hide("btn-dict-add");
    try {
        currentDict = await renderDictEntry(S.lang === "en" ? word.toLowerCase() : word, $("dict-content"));
        if (currentDict) { show("btn-dict-add"); saveDictHistory(word); }
    } finally {
        setBusy(btn, false);
    }
};

Actions.addWordFromDict = () => {
    if (!currentDict) return;
    QuickAdd.open(currentDict.term, { meaning: currentDict.meaning, pos: currentDict.pos, notes: currentDict.notes, phonetic: currentDict.phonetic, lookup: !currentDict.meaning });
};

function historyKey() { return "vocab_dict_history_" + S.lang; }

function renderDictHistory() {
    const list = lsGet(historyKey(), []);
    show("dict-history-bar", list.length > 0);
    $("dict-history-tags").innerHTML = list.map(w => `<button class="chip" data-action="dictHistory" data-arg="${esc(w)}">${esc(w)}</button>`).join("");
}

function saveDictHistory(word) {
    lsSet(historyKey(), [word, ...lsGet(historyKey(), []).filter(w => w !== word)].slice(0, 10));
    renderDictHistory();
}

Actions.dictHistory = (word) => { $("dict-search-input").value = word; Actions.searchDictionary(); };

// ===================== 翻譯句子 =====================
let lastTransForeign = "";

function refreshTransDirections() {
    const l = L();
    $("trans-dir").innerHTML = `<option value="to-zh">${l.label} → 中文</option><option value="from-zh">中文 → ${l.label}</option>`;
}

Actions.doTranslation = async (arg, btn) => {
    const input = $("trans-input").value.trim();
    if (!input) return;
    const toZh = $("trans-dir").value === "to-zh";
    setBusy(btn, true, "翻譯中…");
    try {
        const out = await Svc.translate(input, toZh ? { sl: L().gtx, tl: "zh-TW" } : { sl: "zh-TW", tl: L().gtx });
        lastTransForeign = toZh ? input : out;
        $("trans-output").innerHTML = toZh
            ? `<div class="trans-out">${esc(out)}</div><div class="trans-src">${makeClickable(input)}</div><p class="tiny muted mt-8">點原文中的字即可加入單字本</p>`
            : `<div class="trans-src" style="border:none; margin:0; padding:0;">${makeClickable(out)}</div><p class="tiny muted mt-8">點譯文中的字即可加入單字本</p>`;
        const zh = toZh ? out : input;
        $("trans-output").innerHTML += `<div class="links mt-8"><button class="link small" data-save-sent="${esc(lastTransForeign)}" data-zh="${esc(zh)}"><i class="icon-bookmark-plus"></i> 存成句子卡</button><button class="link small" data-shadow="${esc(lastTransForeign)}" data-zh="${esc(zh)}"><i class="icon-mic"></i> 跟讀</button></div>`;
        show("trans-result-card");
    } catch (e) {
        showToast("翻譯失敗，請檢查網路", "error");
    } finally {
        setBusy(btn, false);
    }
};

Actions.playTransTTS = () => TTS.say(lastTransForeign);
