// ===================== 全域設定 =====================
// 部署新的 GAS 後，把網址貼在這裡
const GAS_URL = "https://script.google.com/macros/s/AKfycbxvb6kwNgLJvYYFpDwY7cH4UU6qwpl_mg1IRxHyQsw4Mxr5z046AbApHjTR95mw7Pg/exec";
// 測試用：localStorage.setItem("vocab_api_override", "其他後端網址") 可改連其他後端
const API_URL = (() => { try { return localStorage.getItem("vocab_api_override") || GAS_URL; } catch (e) { return GAS_URL; } })();
const APP_VERSION = "1.5.1";
const MIN_API_VERSION = 1;

const DEFAULT_BOOK = "我的單字";
const TRASH_BOOK = "垃圾桶";
const UNSORTED = "未分類";
const DEFAULT_NEW_PER_DAY = 20;
const DAY_MS = 86400000;
const MAX_INTERVAL = 365;   // 複習間隔上限（天）

// ===================== 語言 =====================
const LANGS = {
    en: {
        code: "en", name: "English", label: "英文", short: "EN",
        tts: "en-US", gtx: "en", ocr: "eng",
        accent: "#2E4A6B", accentSoft: "rgba(46, 74, 107, 0.08)", accentDark: "#9DB8D8", accentSoftDark: "rgba(157, 184, 216, 0.12)",
        pos: [["n.", "名詞"], ["v.", "動詞"], ["adj.", "形容詞"], ["adv.", "副詞"], ["prep.", "介系詞"], ["conj.", "連接詞"], ["pron.", "代名詞"], ["interj.", "感嘆詞"], ["phr.", "片語"], ["sent.", "句子"]],
        accents: [],
        news: [["world", "國際"], ["business", "商業"], ["politics", "政治"], ["technology", "科技"], ["environment", "環境"], ["health", "健康"], ["education", "教育"], ["culture", "文化"]],
        newsSource: "The Conversation",
        placeholder: "例如 serendipity"
    },
    fr: {
        code: "fr", name: "Français", label: "法文", short: "FR",
        tts: "fr-FR", gtx: "fr", ocr: "fra",
        accent: "#7E3438", accentSoft: "rgba(126, 52, 56, 0.08)", accentDark: "#E0A0A3", accentSoftDark: "rgba(224, 160, 163, 0.12)",
        pos: [["n.m.", "陽性名詞"], ["n.f.", "陰性名詞"], ["n.", "名詞（陰陽同形）"], ["v.", "動詞"], ["adj.", "形容詞"], ["adv.", "副詞"], ["prép.", "介系詞"], ["conj.", "連接詞"], ["pron.", "代名詞"], ["dét.", "限定詞／冠詞"], ["interj.", "感嘆詞"], ["loc.", "片語"], ["sent.", "句子"]],
        accents: ["é", "è", "ê", "ë", "à", "â", "ç", "î", "ï", "ô", "û", "ù", "ü", "œ"],
        news: [["monde", "國際"], ["economie", "經濟"], ["politique", "政治"], ["internet", "科技"], ["sciences", "科學"], ["societe", "社會"], ["sante", "健康"], ["culture", "文化"]],
        newsSource: "franceinfo",
        placeholder: "例如 bibliothèque"
    }
};

// ===================== 主題（淺色為主） =====================
const THEMES = {
    auto: { name: "自動（跟隨手機）" },
    paper: { name: "紙白", vars: { "--bg": "#FAF8F4", "--surface": "#FFFFFF", "--ink": "#1C1B19", "--ink-2": "#4A4741", "--muted": "#8A857C", "--line": "#E8E3DA", "--line-strong": "#D5CFC4", "--nav-bg": "rgba(250, 248, 244, 0.92)" } },
    linen: { name: "亞麻", vars: { "--bg": "#F3EEE4", "--surface": "#FBF8F2", "--ink": "#22201C", "--ink-2": "#4E4A42", "--muted": "#8C8578", "--line": "#E2DACB", "--line-strong": "#CFC5B3", "--nav-bg": "rgba(243, 238, 228, 0.92)" } },
    mist: { name: "霧灰", vars: { "--bg": "#F5F6F4", "--surface": "#FFFFFF", "--ink": "#1B1D1C", "--ink-2": "#454947", "--muted": "#848A87", "--line": "#E3E6E3", "--line-strong": "#CFD4D0", "--nav-bg": "rgba(245, 246, 244, 0.92)" } },
    night: { name: "夜讀", vars: { "--bg": "#1B1A18", "--surface": "#232220", "--ink": "#ECE8E1", "--ink-2": "#C4BFB6", "--muted": "#8F8A81", "--line": "#33312D", "--line-strong": "#46433E", "--nav-bg": "rgba(27, 26, 24, 0.92)" } }
};

// 英文字首、字根、字尾（只用於英文字典的拆解提示；依拼字比對，不一定是真正的字源）
const WORD_PREFIXES = {
    "anti": "反對、對抗", "auto": "自己、自動", "bio": "生命", "circum": "環繞", "contra": "相反", "counter": "相反、對抗",
    "dis": "不、相反、分開", "extra": "超出", "fore": "在前、預先", "geo": "地球、土地", "hyper": "過度", "inter": "在…之間",
    "intro": "向內", "macro": "巨大", "mal": "壞、不良", "micro": "微小", "mid": "中間", "mis": "錯誤", "mono": "單一",
    "multi": "多", "non": "非、不", "omni": "全部", "over": "過度、在上", "poly": "多", "post": "在…之後", "pre": "在…之前",
    "pro": "向前、支持", "proto": "最初、原始", "pseudo": "假的", "psycho": "心理", "retro": "向後", "semi": "一半", "sub": "在…之下", "super": "超級、在上",
    "tele": "遠", "trans": "跨越、轉變", "tri": "三", "ultra": "極端", "un": "不、相反", "under": "不足、在下", "uni": "單一",
    "re": "再次、返回", "de": "去除、向下", "ex": "向外、前任", "en": "使成為", "em": "使成為", "im": "不；向內", "in": "不；向內",
    "il": "不", "ir": "不", "co": "共同", "com": "共同", "con": "共同", "ab": "離開", "ad": "朝向", "be": "使…", "bi": "二"
};
// 這些字首太短，容易誤判：去掉字首後要含有已知字根，或剩下的部分本身是一個字（unhappy → happy）才算
const WORD_PREFIX_STRICT = ["re", "de", "ex", "en", "em", "im", "in", "il", "ir", "co", "com", "con", "ab", "ad", "be", "bi", "un", "mid", "mal", "tri", "uni", "non"];
const WORD_SUFFIXES = {
    "ability": "能…的性質（名詞）", "ibility": "能…的性質（名詞）", "ation": "動作或結果（名詞）", "ition": "動作或結果（名詞）",
    "tion": "動作或結果（名詞）", "sion": "動作或狀態（名詞）", "ment": "行為或結果（名詞）", "ness": "性質、狀態（名詞）",
    "ship": "關係、身分（名詞）", "hood": "時期、狀態（名詞）", "ism": "主義、學說（名詞）", "ist": "…的人、…主義者", "ity": "性質（名詞）",
    "ance": "狀態、行為（名詞）", "ence": "狀態、行為（名詞）", "ology": "…學", "logy": "…學", "phobia": "恐懼", "graphy": "書寫、記錄",
    "able": "能夠…的（形容詞）", "ible": "能夠…的（形容詞）", "ful": "充滿…的（形容詞）", "less": "沒有…的（形容詞）",
    "ous": "有…性質的（形容詞）", "ive": "有…傾向的（形容詞）", "ical": "…的（形容詞）", "ic": "…的（形容詞）", "al": "…的（形容詞）",
    "ish": "有點…的（形容詞）", "ary": "與…有關的", "ory": "與…有關的；場所",
    "ize": "使成為（動詞）", "ise": "使成為（動詞）", "ify": "使…化（動詞）", "ate": "使…、做…（動詞）",
    "ward": "朝向…", "wise": "在…方面", "ly": "…地（副詞）"
};
const WORD_ROOTS = {
    "anthrop": "人類", "audi": "聽", "bene": "好", "cede": "走、讓", "ceed": "走", "cess": "走", "cept": "拿、接受", "chron": "時間",
    "cide": "殺", "claim": "喊叫", "clud": "關閉", "clus": "關閉", "cred": "相信", "cycl": "圓、循環", "dict": "說", "duct": "引導",
    "fact": "做", "fect": "做", "flect": "彎曲", "flex": "彎曲", "form": "形狀", "fract": "打破", "gram": "寫、畫", "graph": "寫、畫",
    "gress": "走", "hydr": "水", "ject": "投、擲", "junct": "連接", "labor": "工作", "liber": "自由", "manu": "手", "memor": "記憶",
    "meter": "測量", "metr": "測量", "morph": "形狀", "mort": "死", "path": "感情；疾病", "pend": "懸掛；付錢", "phil": "愛",
    "phob": "恐懼", "phon": "聲音", "photo": "光", "port": "攜帶", "pose": "放置", "posit": "放置", "press": "壓", "psych": "心理",
    "quest": "尋求", "quir": "尋求", "rupt": "破裂", "scrib": "寫", "script": "寫", "sect": "切", "sens": "感覺", "sent": "感覺",
    "serv": "服務；保存", "sign": "記號", "sist": "站立", "spect": "看", "spir": "呼吸", "struct": "建造", "tain": "握住、保持",
    "tend": "伸展", "tens": "伸展", "terr": "土地", "therm": "熱", "tract": "拉", "vent": "來", "vers": "轉", "vert": "轉",
    "voc": "聲音、叫喊", "volv": "滾、轉", "vis": "看", "vid": "看"
};
