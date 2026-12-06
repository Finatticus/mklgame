// ===================== 推薦單字（今日頁） =====================
// 從課程單字、主題單字庫和補充字表裡，依程度挑出還沒收進單字本的字，常用的先推薦。
const REC_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

const Rec = {
    pools: {},
    // 各程度「太常用」的名次界線：比這個更常用的字排到最後
    FLOOR: { A1: 0, A2: 400, B1: 1500, B2: 3000, C1: 5000, C2: 8000 },

    skipKey() { return `vocab_recskip_${S.user}_${S.lang}`; },
    skipped() { return lsGet(Rec.skipKey(), []); },
    count() { return Math.min(10, Math.max(3, Number(lsGet("vocab_rec_n", 5)) || 5)); },

    // 這個語言、這個程度的全部候選字（去掉句子和重複的）
    pool(level) {
        const key = S.lang + level;
        if (Rec.pools[key]) return Rec.pools[key];
        const d = Class.data();
        const raw = [];
        d.course.forEach(l => { if ((l.level === "A0" ? "A1" : l.level) === level) raw.push(...(l.vocab || [])); });
        d.bank.forEach(t => { if (t.level === level) raw.push(...t.words); });
        raw.push(...(((typeof EXTRA_WORDS !== "undefined" && EXTRA_WORDS[S.lang]) || {})[level] || []));
        const seen = new Set();
        const out = raw.filter(v => {
            const term = Class.bare(v[0]), k = term.toLowerCase();
            if (!term || !v[1] || seen.has(k) || v[2] === "sent." || term.length > 30 || /[.?!。？！]$/.test(term)) return false;
            seen.add(k);
            return true;
        });
        Rec.pools[key] = out;
        return out;
    },

    levels() { return REC_LEVELS.filter(lv => Rec.pool(lv).length); },

    level() {
        const have = Rec.levels();
        const lv = Store.get("recLevel", "");
        if (have.includes(lv)) return lv;
        // 設定的程度沒有字表時，用最接近的；都沒設定時英文 B1、法文 A1
        const want = REC_LEVELS.includes(lv) ? lv : (S.lang === "fr" ? "A1" : "B1");
        return have.slice().sort((a, b) => Math.abs(REC_LEVELS.indexOf(a) - REC_LEVELS.indexOf(want)) - Math.abs(REC_LEVELS.indexOf(b) - REC_LEVELS.indexOf(want)))[0] || "";
    },

    // 還沒收、也沒跳過的字；詞頻資料載入後，常用的排前面（片語排在中間）
    candidates(level) {
        const skip = new Set(Rec.skipped());
        const owned = new Set(Words.active().map(w => w.term.toLowerCase()));
        const list = Rec.pool(level).filter(v => { const k = Class.bare(v[0]).toLowerCase(); return !owned.has(k) && !skip.has(k); });
        if (!Freq.ready()) return list;
        // 太常用的字（這個程度多半已經會了）排到最後，其餘常用的在前；片語排在中間
        const floor = Rec.FLOOR[level] || 0;
        const key = (v) => {
            const t = Class.bare(v[0]);
            if (!Freq.clean(t, S.lang)) return floor + 4000;
            const r = Freq.rank(t);
            return !r ? 60000 : r < floor ? 100000 + r : r;
        };
        return list.map((v, i) => ({ v, i, r: key(v) })).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.v);
    },

    // 「換一批」：今天往後翻了幾個
    offset(level) { const o = lsGet(`vocab_recoff_${S.user}_${S.lang}`, null); return o && o.d === dateKey() && o.lv === level ? o.n : 0; },
    setOffset(level, n) { lsSet(`vocab_recoff_${S.user}_${S.lang}`, { d: dateKey(), lv: level, n }); },

    shown: []
};

function renderRec() {
    const box = $("rec-list");
    if (!box) return;
    const level = Rec.level();
    const levels = Rec.levels();
    $("rec-level").innerHTML = levels.map(lv => `<option value="${lv}"${lv === level ? " selected" : ""}>${lv}</option>`).join("");
    if (!level) { box.innerHTML = ""; $("rec-note").textContent = ""; return; }
    const all = Rec.candidates(level);
    const n = Rec.count();
    let off = Rec.offset(level);
    if (off >= all.length) { off = 0; Rec.setOffset(level, 0); }
    const list = all.slice(off, off + n);
    Rec.shown = list;
    show("rec-more", all.length > n);
    show("rec-add-all", list.length > 1);
    if (!list.length) {
        box.innerHTML = `<div class="empty small">${level} 的推薦單字都看完了。可以把程度調高，或用上面的「AI 單字包」找特定主題的字。</div>`;
        $("rec-note").textContent = "";
        return;
    }
    box.innerHTML = `<div class="list">${list.map((v, k) => `
        <div class="list-row static rec-row">
            <div class="grow">
                <div class="rec-term"><span class="serif">${esc(v[0])}</span> <span class="small">${posLabel(v[2])}</span> ${Freq.tag(Class.bare(v[0]))}</div>
                <div class="meta">${esc(v[1])}</div>
            </div>
            <button class="icon-btn" data-rec="say" data-k="${k}" title="發音"><i class="icon-volume-2"></i></button>
            <button class="icon-btn" data-rec="skip" data-k="${k}" title="跳過（已經會了或不需要）"><i class="icon-x"></i></button>
            <button class="icon-btn rec-add" data-rec="add" data-k="${k}" title="加入單字本"><i class="icon-plus"></i></button>
        </div>`).join("")}</div>`;
    const tested = (Store.get("placement", []) || []).length;
    $("rec-note").innerHTML = `${level} 程度還有 ${all.length} 個可以學，常用的先推薦。${tested ? "" : '不確定自己的程度？<button class="link small" data-action="openPlacement">做程度檢測</button>'}`;
    if (!Freq.ready()) Freq.load().then(ok => { if (ok && App.current === "sec-today") renderRec(); });
}

function recAdd(list) {
    const level = Rec.level();
    const fresh = list.filter(v => !Words.findAnywhere(Class.bare(v[0])).length)
        .map(v => ({ term: Class.bare(v[0]), meaning: v[1], pos: v[2] || "", notes: `推薦單字 ${level}` }));
    return Words.add(fresh).length;
}

$("rec-list").addEventListener("click", (e) => {
    const b = e.target.closest("[data-rec]");
    if (!b) return;
    const v = Rec.shown[Number(b.dataset.k)];
    if (!v) return;
    const act = b.dataset.rec;
    if (act === "say") { TTS.say(Class.speakable(v[0]), L().tts); return; }
    if (act === "add") { recAdd([v]); showToast(`已加入「${Store.defaultBook()}」`, "success", 1400); }
    else if (act === "skip") {
        const s = Rec.skipped();
        s.push(Class.bare(v[0]).toLowerCase());
        lsSet(Rec.skipKey(), s.slice(-4000));
    }
    renderRec();
    renderRecent();
});

$("rec-level").addEventListener("change", (e) => { Store.set({ recLevel: e.target.value }); renderRec(); });

Actions.recMore = () => { const lv = Rec.level(); Rec.setOffset(lv, Rec.offset(lv) + Rec.count()); renderRec(); };
Actions.recAddAll = () => {
    const n = recAdd(Rec.shown);
    showToast(n ? `已加入 ${n} 個字到「${Store.defaultBook()}」` : "這些字都已經在單字本裡了");
    renderRec();
    renderRecent();
};
