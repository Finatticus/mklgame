// ===================== 推薦單字的補充字表 =====================
// 課程與主題單字庫沒有涵蓋的程度（英文 C1、C2；法文 B2、C1），只用在今日頁的「推薦單字」。
// [單字（法文名詞含冠詞）, 中文, 詞性]
const EXTRA_WORDS = {
en: {
C1: [
    ["acknowledge", "承認；確認收到", "v."], ["advocate", "倡導；主張", "v."], ["allocate", "分配", "v."], ["anticipate", "預期", "v."], ["articulate", "清楚表達", "v."],
    ["assess", "評估", "v."], ["attribute", "把…歸因於", "v."], ["clarify", "澄清", "v."], ["coincide", "同時發生；一致", "v."], ["compensate", "補償", "v."],
    ["comply", "遵守", "v."], ["comprise", "包含；由…組成", "v."], ["conceive", "構想；想像", "v."], ["consolidate", "鞏固；合併", "v."], ["constitute", "構成", "v."],
    ["contemplate", "沉思；考慮", "v."], ["convey", "傳達", "v."], ["deteriorate", "惡化", "v."], ["deviate", "偏離", "v."], ["diminish", "減少；削弱", "v."],
    ["disclose", "揭露", "v."], ["dismiss", "不予理會；解僱", "v."], ["disrupt", "擾亂；中斷", "v."], ["distort", "扭曲", "v."], ["elaborate", "詳細說明", "v."],
    ["embrace", "欣然接受；擁抱", "v."], ["endorse", "支持；背書", "v."], ["enforce", "執行（法律、規定）", "v."], ["enhance", "提升；加強", "v."], ["evoke", "喚起", "v."],
    ["exploit", "利用；剝削", "v."], ["facilitate", "促進；使便利", "v."], ["foster", "培養；促進", "v."], ["grasp", "理解；抓住", "v."], ["implement", "實施", "v."],
    ["imply", "暗示", "v."], ["incorporate", "納入", "v."], ["infer", "推論", "v."], ["inhibit", "抑制", "v."], ["intervene", "介入", "v."],
    ["justify", "證明…合理", "v."], ["mitigate", "減輕；緩和", "v."], ["negotiate", "談判", "v."], ["overlook", "忽略", "v."], ["perceive", "察覺；認為", "v."],
    ["prevail", "盛行；獲勝", "v."], ["pursue", "追求", "v."], ["reconcile", "調解；使一致", "v."], ["reinforce", "加強", "v."], ["resemble", "像；類似", "v."],
    ["retain", "保留", "v."], ["speculate", "推測", "v."], ["strive", "努力", "v."], ["sustain", "維持", "v."], ["undergo", "經歷", "v."],
    ["undermine", "逐漸削弱", "v."], ["uphold", "維護；支持", "v."], ["withstand", "承受；抵擋", "v."],
    ["ambiguity", "模稜兩可", "n."], ["assumption", "假設", "n."], ["bias", "偏見", "n."], ["constraint", "限制", "n."], ["controversy", "爭議", "n."],
    ["criterion", "標準（複數 criteria）", "n."], ["dilemma", "兩難", "n."], ["discrepancy", "差異；不一致", "n."], ["incentive", "誘因", "n."], ["implication", "影響；含意", "n."],
    ["insight", "洞察；深刻的見解", "n."], ["integrity", "正直；完整性", "n."], ["notion", "概念；想法", "n."], ["obstacle", "障礙", "n."], ["prospect", "前景；可能性", "n."],
    ["setback", "挫折", "n."], ["threshold", "門檻", "n."], ["trait", "特質", "n."], ["turmoil", "混亂；動盪", "n."],
    ["abundant", "豐富的", "adj."], ["arbitrary", "任意的；武斷的", "adj."], ["coherent", "連貫的；有條理的", "adj."], ["compelling", "令人信服的；引人入勝的", "adj."], ["comprehensive", "全面的", "adj."],
    ["conventional", "傳統的；常規的", "adj."], ["crucial", "至關重要的", "adj."], ["deliberate", "故意的；深思熟慮的", "adj."], ["explicit", "明確的", "adj."], ["feasible", "可行的", "adj."],
    ["inevitable", "不可避免的", "adj."], ["inherent", "固有的", "adj."], ["intricate", "錯綜複雜的", "adj."], ["legitimate", "正當的；合法的", "adj."], ["obsolete", "過時的", "adj."],
    ["profound", "深刻的；深遠的", "adj."], ["prone", "容易…的（prone to）", "adj."], ["rigorous", "嚴謹的", "adj."], ["subtle", "細微的；微妙的", "adj."], ["tedious", "冗長乏味的", "adj."],
    ["tentative", "暫定的；試探性的", "adj."], ["trivial", "瑣碎的", "adj."], ["unprecedented", "前所未有的", "adj."], ["versatile", "多才多藝的；多功能的", "adj."], ["vulnerable", "脆弱的；易受傷害的", "adj."],
    ["nevertheless", "儘管如此", "adv."], ["hence", "因此", "adv."], ["thereby", "藉此", "adv."], ["albeit", "儘管", "conj."],
    ["by and large", "大體上", "phr."], ["in hindsight", "事後看來", "phr."], ["take for granted", "視為理所當然", "phr."], ["at stake", "利害攸關；有危險", "phr."], ["on the verge of", "瀕臨", "phr."], ["come to terms with", "接受（不愉快的事實）", "phr."]
],
C2: [
    ["aberration", "反常現象", "n."], ["anomaly", "異常", "n."], ["antithesis", "對立面", "n."], ["conjecture", "推測", "n."], ["dearth", "缺乏", "n."],
    ["fallacy", "謬誤", "n."], ["impetus", "推動力", "n."], ["nuance", "細微差別", "n."], ["paradigm", "典範；模式", "n."], ["alacrity", "欣然；敏捷", "n."],
    ["acquiesce", "默許", "v."], ["ameliorate", "改善", "v."], ["bolster", "支撐；加強", "v."], ["circumvent", "規避", "v."], ["corroborate", "證實", "v."],
    ["delineate", "描繪；劃定", "v."], ["disparage", "貶低", "v."], ["disseminate", "傳播；散布", "v."], ["elucidate", "闡明", "v."], ["exacerbate", "使惡化", "v."],
    ["juxtapose", "並列對照", "v."], ["proliferate", "激增；擴散", "v."], ["vacillate", "猶豫不決", "v."],
    ["austere", "樸素的；嚴厲的", "adj."], ["banal", "平庸乏味的", "adj."], ["candid", "坦率的", "adj."], ["cogent", "有說服力的", "adj."], ["complacent", "自滿的", "adj."],
    ["conspicuous", "顯眼的", "adj."], ["convoluted", "錯綜複雜、費解的", "adj."], ["cursory", "草率的；粗略的", "adj."], ["dogmatic", "教條的；武斷的", "adj."], ["eclectic", "兼容並蓄的", "adj."],
    ["enigmatic", "謎樣的", "adj."], ["equivocal", "含糊其詞的", "adj."], ["erudite", "博學的", "adj."], ["gregarious", "愛交際的", "adj."], ["impeccable", "無可挑剔的", "adj."],
    ["inadvertent", "無心的；疏忽的", "adj."], ["incessant", "不停的", "adj."], ["indigenous", "本土的；原住民的", "adj."], ["innocuous", "無害的", "adj."], ["intransigent", "不妥協的", "adj."],
    ["laconic", "言簡意賅的", "adj."], ["lucid", "清楚易懂的；清醒的", "adj."], ["ostensible", "表面上的", "adj."], ["pervasive", "普遍存在的", "adj."], ["precarious", "不穩定的；危險的", "adj."],
    ["prudent", "謹慎的", "adj."], ["reticent", "沉默寡言的；有保留的", "adj."], ["scrupulous", "嚴謹的；有道德顧慮的", "adj."], ["spurious", "虛假的；似是而非的", "adj."], ["tacit", "心照不宣的", "adj."],
    ["tenuous", "薄弱的；站不住腳的", "adj."], ["ubiquitous", "無所不在的", "adj."], ["unequivocal", "明確的；毫不含糊的", "adj."], ["zealous", "熱心的；狂熱的", "adj."]
]
},
fr: {
B2: [
    ["l'enjeu", "利害關係；關鍵議題", "n.m."], ["le défi", "挑戰", "n.m."], ["la démarche", "做法；手續", "n.f."], ["l'atout", "優勢；王牌", "n.m."], ["le constat", "觀察結果；認定", "n.m."],
    ["la contrainte", "限制；約束", "n.f."], ["le bilan", "總結；結算", "n.m."], ["la mise en œuvre", "實施", "n.f."], ["le recours", "求助；訴諸", "n.m."], ["la portée", "影響範圍；意義", "n.f."],
    ["le souci", "擔憂；問題", "n.m."], ["la preuve", "證據", "n.f."], ["la pénurie", "短缺", "n.f."], ["le témoignage", "證詞；見證", "n.m."], ["le décalage", "落差；時差", "n.m."],
    ["l'ampleur", "規模；程度", "n.f."], ["le seuil", "門檻", "n.m."], ["la faille", "漏洞；缺陷", "n.f."], ["le mépris", "輕蔑", "n.m."], ["la méfiance", "不信任", "n.f."],
    ["l'échec", "失敗", "n.m."], ["la réussite", "成功", "n.f."], ["le lien", "連結；關係", "n.m."], ["le cadre", "框架；主管", "n.m."], ["la hausse", "上漲", "n.f."],
    ["la baisse", "下降", "n.f."], ["le débouché", "出路；銷路", "n.m."], ["l'entretien", "面試；保養", "n.m."], ["le licenciement", "解僱", "n.m."],
    ["souligner", "強調", "v."], ["constater", "觀察到；確認", "v."], ["entraîner", "導致；訓練", "v."], ["susciter", "引起；激發", "v."], ["s'avérer", "結果是；證明是", "v."],
    ["parvenir à", "成功做到；到達", "v."], ["renoncer à", "放棄", "v."], ["s'engager à", "承諾", "v."], ["se méfier de", "提防", "v."], ["s'adapter à", "適應", "v."],
    ["épargner", "儲蓄；使免於", "v."], ["accorder", "給予", "v."], ["s'efforcer de", "努力", "v."], ["empêcher", "阻止", "v."], ["prévenir", "預先通知；預防", "v."],
    ["nuire à", "損害", "v."], ["résoudre", "解決", "v."], ["soutenir", "支持", "v."], ["se dérouler", "進行；發生", "v."], ["éprouver", "感受到", "v."],
    ["aborder", "談及；著手處理", "v."], ["dépasser", "超過", "v."], ["repousser", "推遲；推開", "v."], ["exiger", "要求", "v."], ["envisager", "考慮；打算", "v."],
    ["bouleverser", "徹底改變；使震驚", "v."], ["mettre en valeur", "凸顯", "loc."], ["remettre en cause", "質疑", "loc."], ["se rendre compte", "意識到", "loc."], ["tenir compte de", "考慮到", "loc."],
    ["efficace", "有效的", "adj."], ["fiable", "可靠的", "adj."], ["exigeant", "要求很高的", "adj."], ["pertinent", "切題的；中肯的", "adj."], ["durable", "持久的；永續的", "adj."],
    ["soucieux", "擔憂的；在意的", "adj."], ["inédit", "前所未有的；未發表的", "adj."], ["redoutable", "可怕的；厲害的", "adj."], ["paisible", "平靜的", "adj."], ["rentable", "有利可圖的", "adj."],
    ["flou", "模糊的", "adj."], ["ambigu", "模稜兩可的", "adj."], ["déçu", "失望的", "adj."], ["épuisé", "筋疲力盡的", "adj."],
    ["néanmoins", "然而", "adv."], ["toutefois", "不過", "adv."], ["désormais", "從今以後", "adv."], ["d'ailleurs", "況且；再說", "adv."],
    ["en revanche", "相反地", "loc."], ["par ailleurs", "此外", "loc."], ["d'autant plus que", "尤其因為", "loc."], ["quant à", "至於", "loc."], ["à condition que", "只要；條件是", "loc."],
    ["faute de", "由於缺乏", "loc."], ["en dépit de", "儘管", "loc."], ["autrement dit", "換句話說", "loc."]
],
C1: [
    ["l'engouement", "熱潮；迷戀", "n.m."], ["le fléau", "禍害；災禍", "n.m."], ["l'essor", "蓬勃發展", "n.m."], ["la lacune", "缺漏；不足", "n.f."], ["le clivage", "分歧；裂痕", "n.m."],
    ["l'écueil", "暗礁；陷阱", "n.m."], ["le leurre", "誘餌；假象", "n.m."], ["la dérive", "偏離；失控", "n.f."], ["l'aubaine", "意外的好運", "n.f."], ["le revers", "挫折；背面", "n.m."],
    ["le tollé", "一片抗議聲", "n.m."], ["l'apanage", "專屬的特權", "n.m."], ["le paroxysme", "頂點；最高潮", "n.m."],
    ["atténuer", "減輕；緩和", "v."], ["entraver", "阻礙", "v."], ["déceler", "察覺；發現", "v."], ["étayer", "支撐；佐證", "v."], ["pallier", "彌補；緩解", "v."],
    ["éluder", "迴避", "v."], ["préconiser", "提倡；建議", "v."], ["s'acharner", "執意；窮追猛打", "v."], ["se targuer de", "自誇", "v."], ["dénoncer", "譴責；揭發", "v."],
    ["cautionner", "支持；擔保", "v."], ["exacerber", "加劇", "v."], ["bafouer", "踐踏；嘲弄", "v."], ["se cantonner à", "侷限於", "v."], ["enrayer", "遏止", "v."],
    ["déroger à", "違反；破例", "v."], ["s'insurger contre", "起而反對", "v."], ["léser", "損害（權益）", "v."],
    ["aléatoire", "隨機的；不確定的", "adj."], ["désinvolte", "滿不在乎的；隨便的", "adj."], ["pérenne", "持久的；長期的", "adj."], ["sournois", "陰險的", "adj."], ["fallacieux", "虛假的；騙人的", "adj."],
    ["tatillon", "吹毛求疵的", "adj."], ["véhément", "激烈的", "adj."], ["intempestif", "不合時宜的", "adj."], ["inéluctable", "不可避免的", "adj."], ["lacunaire", "殘缺不全的", "adj."],
    ["en l'occurrence", "在這個情況下", "loc."], ["à l'instar de", "如同；仿效", "loc."], ["au demeurant", "再說；畢竟", "loc."], ["en somme", "總之", "loc."],
    ["à maints égards", "在許多方面", "loc."], ["sous couvert de", "以…為藉口", "loc."], ["tant bien que mal", "勉勉強強地", "loc."]
]
}
};
