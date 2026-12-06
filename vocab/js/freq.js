// ===================== 常用度（詞頻） =====================
// 資料：data/freq-<語言>.txt，依出現頻率排序的約 5 萬個字（來源：OpenSubtitles 影視字幕詞頻，
// hermitdave/FrequencyWords，CC BY-SA 4.0）。字幕偏口語，所以這裡的「常用」指的是日常說話會不會用到。
const Freq = {
    maps: {},        // {lang: Map(word → 名次)}
    pending: {},

    // [名次上限, 等級, 名稱]
    TIERS: [[1500, 5, "極常用"], [4000, 4, "很常用"], [9000, 3, "常用"], [20000, 2, "偶爾用到"], [Infinity, 1, "少用"]],
    RARE: "罕見",

    ready(lang = S.lang) { return !!Freq.maps[lang]; },

    load(lang = S.lang) {
        if (Freq.maps[lang]) return Promise.resolve(true);
        if (!Freq.pending[lang]) {
            Freq.pending[lang] = fetch(`data/freq-${lang}.txt`).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(text => {
                const map = new Map();
                text.split("\n").forEach((w, i) => { if (w) map.set(w, i + 1); });
                Freq.maps[lang] = map;
                return true;
            }).catch(() => { delete Freq.pending[lang]; return false; });
        }
        return Freq.pending[lang];
    },

    // 單字本裡存的通常是原形；把常見的變化形一起查，取最常見的那個名次
    forms(word, lang) {
        const f = [word];
        if (lang === "en") {
            f.push(word + "s", word + "es", word + "ed", word + "d", word + "ing", word + "ly");
            if (word.endsWith("e")) f.push(word.slice(0, -1) + "ing");
            if (word.endsWith("y")) f.push(word.slice(0, -1) + "ies", word.slice(0, -1) + "ied", word.slice(0, -1) + "ily");
        } else {
            f.push(word + "s", word + "e", word + "es", word + "x");
            if (word.endsWith("er")) f.push(word.slice(0, -2) + "é", word.slice(0, -2) + "e", word.slice(0, -2) + "ez");
            if (word.endsWith("al")) f.push(word.slice(0, -2) + "aux");
            if (word.endsWith("eux")) f.push(word.slice(0, -1) + "se");
            if (word.endsWith("if")) f.push(word.slice(0, -1) + "ve");
        }
        return f;
    },

    // 去掉冠詞、to、括號說明；片語和句子不算常用度
    clean(term, lang) {
        let t = String(term || "").toLowerCase().replace(/’/g, "'").replace(/\(.*?\)|（.*?）/g, "").trim();
        t = lang === "fr" ? t.replace(/^(le|la|les|un|une|des|du|se)\s+/, "").replace(/^(l'|d'|s')/, "") : t.replace(/^to\s+/, "");
        return /^[a-zà-öø-ÿœ]+(?:['-][a-zà-öø-ÿœ]+)*$/.test(t) ? t : "";
    },

    // 名次；查不到是 0；片語或資料還沒載入是 null
    rank(term, lang = S.lang) {
        const map = Freq.maps[lang];
        const w = Freq.clean(term, lang);
        if (!map || !w) return null;
        let best = 0;
        Freq.forms(w, lang).forEach((f, i) => {
            const r = map.get(f);
            // 變化形只在原形查不到，或比原形常見時才採用
            if (r && (!best || r < best) && (i === 0 || f.length > 3)) best = r;
        });
        return best;
    },

    // {n: 0–5, label, rank}；不適用時回傳 null
    tier(term, lang = S.lang) {
        const rank = Freq.rank(term, lang);
        if (rank === null) return null;
        if (!rank) return { n: 0, label: Freq.RARE, rank: 0 };
        const t = Freq.TIERS.find(x => rank <= x[0]);
        return { n: t[1], label: t[2], rank };
    },

    dots(n) { return "●".repeat(n) + "○".repeat(5 - n); },

    inner(t) { return `<span class="freq-dots">${Freq.dots(t.n)}</span>${t.label}`; },

    // 標籤的 HTML；資料還沒載入時先放空的，載入後由 fill() 補上
    tag(term, lang = S.lang) {
        if (!Freq.clean(term, lang)) return "";
        const t = Freq.tier(term, lang);
        return `<span class="freq${t ? " f" + t.n : ""}" data-freq="${esc(term)}">${t ? Freq.inner(t) : ""}</span>`;
    },

    fill(root = document) {
        if (!Freq.ready()) return;
        root.querySelectorAll("[data-freq]:empty").forEach(el => {
            const t = Freq.tier(el.dataset.freq);
            if (t) { el.classList.add("f" + t.n); el.innerHTML = Freq.inner(t); }
        });
    },

    // 字典用的完整說明
    detail(term) {
        const t = Freq.tier(term);
        if (!t) return "";
        const where = t.rank ? `約第 ${t.rank.toLocaleString("en-US")} 名` : "不在前 5 萬名內";
        const tip = t.n >= 4 ? "日常對話常出現，值得優先背。" : t.n === 3 ? "常見，值得背。" : t.n === 2 ? "偶爾會遇到，看得懂就很夠用。" : "日常很少用到，可以先放著，遇到再說。";
        return `<div class="freq-line"><span class="freq f${t.n}">${Freq.inner(t)}</span><span class="tiny muted">口語詞頻${where}。${tip}</span></div>`;
    }
};
