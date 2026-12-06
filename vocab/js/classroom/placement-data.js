// ===================== 程度檢測題庫 =====================
// vocab：[頻率層級 0–6, 單字, 詞性, 中文]；層級依詞頻由常用到罕見，對應 A1、A2、B1、B2、C1、C2、C2 以上
// grammar：{lv 0–4（A1–C1）, q, o: 選項, a: 正確選項的位置, why}
// listen：{lv, text: 朗讀的句子, q, o, a}
// read：{lv, text, qs: [{q, o, a}]}
const PLACEMENT = {
en: {
    vocab: [
        [0, "water", "n.", "水"], [0, "friend", "n.", "朋友"], [0, "morning", "n.", "早上"], [0, "kitchen", "n.", "廚房"], [0, "eat", "v.", "吃"],
        [0, "open", "v.", "打開"], [0, "buy", "v.", "買"], [0, "sleep", "v.", "睡覺"], [0, "cold", "adj.", "冷的"], [0, "happy", "adj.", "快樂的"],

        [1, "weather", "n.", "天氣"], [1, "ticket", "n.", "票"], [1, "neighbor", "n.", "鄰居"], [1, "borrow", "v.", "借（入）"], [1, "arrive", "v.", "抵達"],
        [1, "invite", "v.", "邀請"], [1, "repair", "v.", "修理"], [1, "cheap", "adj.", "便宜的"], [1, "dangerous", "adj.", "危險的"], [1, "tired", "adj.", "疲倦的"],

        [2, "advice", "n.", "建議；忠告"], [2, "journey", "n.", "旅程"], [2, "behavior", "n.", "行為"], [2, "improve", "v.", "改善"], [2, "refuse", "v.", "拒絕"],
        [2, "complain", "v.", "抱怨"], [2, "achieve", "v.", "達成"], [2, "nervous", "adj.", "緊張的"], [2, "polite", "adj.", "有禮貌的"], [2, "crowded", "adj.", "擁擠的"],

        [3, "evidence", "n.", "證據"], [3, "shortage", "n.", "短缺"], [3, "outcome", "n.", "結果"], [3, "postpone", "v.", "延後"], [3, "convince", "v.", "說服"],
        [3, "withdraw", "v.", "撤回；提款"], [3, "emphasize", "v.", "強調"], [3, "reluctant", "adj.", "不情願的"], [3, "generous", "adj.", "慷慨的"], [3, "sufficient", "adj.", "足夠的"],

        [4, "scrutiny", "n.", "仔細審查"], [4, "resilience", "n.", "韌性；恢復力"], [4, "alleviate", "v.", "減輕（痛苦、問題）"], [4, "exacerbate", "v.", "使惡化"], [4, "hinder", "v.", "阻礙"],
        [4, "divulge", "v.", "洩露"], [4, "meticulous", "adj.", "一絲不苟的"], [4, "plausible", "adj.", "看似合理的"], [4, "ambiguous", "adj.", "模稜兩可的"], [4, "pragmatic", "adj.", "務實的"],

        [5, "conundrum", "n.", "難題"], [5, "obfuscate", "v.", "使模糊難懂"], [5, "capitulate", "v.", "屈服；投降"], [5, "vindicate", "v.", "證明…清白"], [5, "ubiquitous", "adj.", "無所不在的"],
        [5, "ephemeral", "adj.", "短暫的"], [5, "quintessential", "adj.", "最具代表性的"], [5, "recalcitrant", "adj.", "桀驁不馴的"], [5, "superfluous", "adj.", "多餘的"], [5, "taciturn", "adj.", "沉默寡言的"],

        [6, "sycophant", "n.", "馬屁精"], [6, "opprobrium", "n.", "公開的譴責；恥辱"], [6, "verisimilitude", "n.", "逼真；貌似真實"], [6, "pusillanimous", "adj.", "膽小怯懦的"], [6, "lugubrious", "adj.", "陰鬱悲傷的"],
        [6, "perspicacious", "adj.", "有洞察力的"], [6, "mendacious", "adj.", "愛說謊的"], [6, "inchoate", "adj.", "剛開始成形的"], [6, "abstruse", "adj.", "深奧難懂的"], [6, "truculent", "adj.", "好鬥的；凶悍的"]
    ],
    grammar: [
        { lv: 0, q: "She ___ a teacher.", o: ["am", "is", "are", "be"], a: 1, why: "主詞是 she（第三人稱單數），be 動詞用 is。" },
        { lv: 0, q: "I ___ like coffee.", o: ["don't", "doesn't", "isn't", "not"], a: 0, why: "一般動詞的否定：I / you / we / they 用 don't。" },
        { lv: 0, q: "There ___ two books on the table.", o: ["is", "are", "be", "have"], a: 1, why: "後面是複數名詞 two books，用 there are。" },
        { lv: 0, q: "___ you speak English?", o: ["Do", "Does", "Are", "Is"], a: 0, why: "一般動詞的問句用助動詞 do；主詞是 you 所以用 Do。" },
        { lv: 0, q: "This is ___ apple.", o: ["a", "an", "some", "any"], a: 1, why: "apple 以母音開頭，不定冠詞用 an。" },
        { lv: 0, q: "He ___ to work by bus every day.", o: ["go", "goes", "going", "is go"], a: 1, why: "現在簡單式，第三人稱單數動詞加 -s / -es。" },

        { lv: 1, q: "I ___ to the cinema last night.", o: ["go", "went", "gone", "was go"], a: 1, why: "last night 是過去的時間，用過去簡單式 went。" },
        { lv: 1, q: "She is ___ than her brother.", o: ["tall", "taller", "tallest", "more tall"], a: 1, why: "than 前面用比較級；單音節形容詞加 -er。" },
        { lv: 1, q: "We ___ dinner when the phone rang.", o: ["have", "were having", "are having", "has"], a: 1, why: "過去某個時刻正在進行的動作，用過去進行式。" },
        { lv: 1, q: "There isn't ___ milk in the fridge.", o: ["some", "any", "many", "a"], a: 1, why: "否定句用 any；milk 不可數，不能用 many 或 a。" },
        { lv: 1, q: "I'm going ___ my grandmother this weekend.", o: ["visit", "to visit", "visiting", "visited"], a: 1, why: "be going to + 原形動詞，表示打算要做的事。" },
        { lv: 1, q: "You ___ smoke here. It's not allowed.", o: ["mustn't", "don't have to", "needn't", "haven't"], a: 0, why: "mustn't 是「禁止」；don't have to 是「不必」。" },

        { lv: 2, q: "I ___ here since 2019.", o: ["live", "am living", "have lived", "lived"], a: 2, why: "since + 過去的時間點，表示從那時持續到現在，用現在完成式。" },
        { lv: 2, q: "If it rains tomorrow, we ___ at home.", o: ["stay", "will stay", "would stay", "stayed"], a: 1, why: "第一類條件句：if + 現在式，主要子句用 will。" },
        { lv: 2, q: "The bridge ___ in 1932.", o: ["built", "was built", "has built", "is building"], a: 1, why: "橋是「被建造」，用被動語態；1932 年是過去，所以是 was built。" },
        { lv: 2, q: "She asked me where ___.", o: ["did I live", "I lived", "do I live", "I am live"], a: 1, why: "間接問句用直述句的語序（主詞 + 動詞），時態往過去退一步。" },
        { lv: 2, q: "I'm looking forward to ___ you.", o: ["see", "seeing", "saw", "be seeing"], a: 1, why: "look forward to 的 to 是介系詞，後面接動名詞。" },
        { lv: 2, q: "That's the man ___ car was stolen.", o: ["who", "whose", "which", "whom"], a: 1, why: "「他的車」表示所有，關係代名詞用 whose。" },

        { lv: 3, q: "If I ___ about the meeting, I would have come.", o: ["knew", "had known", "have known", "would know"], a: 1, why: "第三類條件句（與過去事實相反）：if + 過去完成式，would have + 過去分詞。" },
        { lv: 3, q: "By the time we arrived, the film ___.", o: ["already started", "had already started", "has already started", "is already starting"], a: 1, why: "比過去某個時間點更早發生的事，用過去完成式。" },
        { lv: 3, q: "I wish I ___ more time to travel.", o: ["have", "had", "would have", "will have"], a: 1, why: "wish 表示與現在事實相反的願望，後面用過去式。" },
        { lv: 3, q: "She had her car ___ yesterday.", o: ["repair", "repaired", "repairing", "to repair"], a: 1, why: "have + 東西 + 過去分詞：請別人替你做某件事。" },
        { lv: 3, q: "He must ___ the keys at the office; they're not in his bag.", o: ["leave", "have left", "be leaving", "had left"], a: 1, why: "對過去的事做有把握的推測：must have + 過去分詞。" },
        { lv: 3, q: "___ the heavy rain, the match went ahead.", o: ["Although", "Despite", "However", "Even"], a: 1, why: "後面是名詞片語，用介系詞 despite；although 後面要接子句。" },

        { lv: 4, q: "Not only ___ late, but he also forgot the documents.", o: ["he arrived", "did he arrive", "he did arrive", "arrived he"], a: 1, why: "否定或限定的副詞語（Not only）放句首時，主詞和助動詞要倒裝。" },
        { lv: 4, q: "Had I known you were coming, I ___ a cake.", o: ["would bake", "would have baked", "had baked", "will have baked"], a: 1, why: "Had I known = If I had known，是第三類條件句的倒裝，主要子句用 would have + 過去分詞。" },
        { lv: 4, q: "It's high time we ___ a decision.", o: ["make", "made", "will make", "have made"], a: 1, why: "It's (high) time + 主詞 + 過去式，表示「早該做了」。" },
        { lv: 4, q: "I'd rather you ___ anything to her about it yet.", o: ["don't say", "didn't say", "won't say", "not say"], a: 1, why: "would rather + 另一個主詞 + 過去式，表示希望對方現在或未來怎麼做。" },
        { lv: 4, q: "She is said ___ the company last year.", o: ["to leave", "to have left", "leaving", "having left"], a: 1, why: "be said to + 完成式不定詞（to have + 過去分詞），表示傳聞中的事比「說」的時間更早。" },
        { lv: 4, q: "No sooner had we sat down ___ the lights went out.", o: ["when", "than", "that", "then"], a: 1, why: "No sooner … than …（一…就…）是固定搭配。" }
    ],
    listen: [
        { lv: 0, text: "My name is Anna. I am from Canada, and I live in London.", q: "Anna 現在住在哪裡？", o: ["倫敦", "加拿大", "紐約", "巴黎"], a: 0 },
        { lv: 0, text: "The shop opens at nine and closes at six.", q: "商店幾點關門？", o: ["九點", "六點", "七點", "十點"], a: 1 },
        { lv: 0, text: "I have two brothers and one sister.", q: "說話的人有幾個兄弟？", o: ["一個", "三個", "兩個", "沒有"], a: 2 },

        { lv: 1, text: "I usually take the bus to work, but today I'm going by bike because the weather is nice.", q: "他今天怎麼去上班？", o: ["搭公車", "開車", "走路", "騎腳踏車"], a: 3 },
        { lv: 1, text: "Excuse me, the train to Oxford leaves from platform four, not platform two.", q: "往牛津的火車在第幾月台？", o: ["第二月台", "第四月台", "第十四月台", "第十二月台"], a: 1 },
        { lv: 1, text: "We wanted to eat outside, but it started to rain, so we stayed in.", q: "他們最後在哪裡吃？", o: ["留在室內", "在戶外", "去了朋友家", "沒有吃"], a: 0 },

        { lv: 2, text: "I was going to call you last night, but by the time I got home it was already too late.", q: "他昨晚有打電話嗎？", o: ["有，但沒人接", "沒有，因為他忘了", "沒有，因為到家時太晚了", "有，而且聊了很久"], a: 2 },
        { lv: 2, text: "If the meeting finishes early, I'll pick you up; otherwise, you'd better take a taxi.", q: "如果會議沒有提早結束，對方最好怎麼做？", o: ["等他來接", "搭計程車", "走路回家", "搭公車"], a: 1 },
        { lv: 2, text: "She used to work as a nurse, but she's been teaching for the past five years.", q: "她現在的工作是什麼？", o: ["護理師", "醫生", "學生", "老師"], a: 3 },

        { lv: 3, text: "Although the reviews were mixed, the film turned out to be far better than I had expected.", q: "說話的人覺得這部電影怎麼樣？", o: ["比預期好很多", "和影評說的一樣差", "普普通通", "他沒有看完"], a: 0 },
        { lv: 3, text: "Had they left ten minutes earlier, they wouldn't have missed the flight.", q: "實際上發生了什麼事？", o: ["他們趕上了班機", "他們錯過了班機", "他們提早十分鐘出發", "班機延誤了"], a: 1 },
        { lv: 3, text: "The company isn't so much cutting jobs as moving them overseas.", q: "這家公司主要在做什麼？", o: ["大量裁員", "增加國內的職缺", "把工作移到海外", "關閉海外的分公司"], a: 2 },

        { lv: 4, text: "I can't say I was thrilled with the proposal, but I'd be hard pressed to come up with anything better.", q: "說話的人對提案的態度是什麼？", o: ["非常滿意", "不太滿意，但也想不出更好的", "他已經有更好的方案", "完全反對，要求撤回"], a: 1 },
        { lv: 4, text: "Far from discouraging her, the criticism only made her more determined to see the project through.", q: "批評對她造成什麼影響？", o: ["讓她放棄了計畫", "讓她很沮喪", "沒有任何影響", "讓她更堅決要完成計畫"], a: 3 },
        { lv: 4, text: "He's hardly what you'd call punctual, so I wouldn't bank on him turning up before eight.", q: "說話的人認為他八點前會到嗎？", o: ["不太可能", "一定會", "他已經到了", "他從來不遲到，所以會"], a: 0 }
    ],
    read: [
        { lv: 0, text: "Tom is a student. He lives with his parents in a small house near the park. Every morning he walks to school with his friend Ben. After school, they play football.",
          qs: [{ q: "Tom 和誰住在一起？", o: ["朋友 Ben", "父母", "祖父母", "自己一個人"], a: 1 },
               { q: "Tom 怎麼去學校？", o: ["走路", "搭公車", "騎腳踏車", "父母開車送"], a: 0 }] },
        { lv: 1, text: "Last Saturday, Maria went to the market to buy vegetables for dinner. It was very crowded, so she waited for twenty minutes to pay. On the way home it started to rain, and she didn't have an umbrella. She arrived home wet but happy, because her sister was visiting that evening.",
          qs: [{ q: "Maria 為什麼等了二十分鐘才結帳？", o: ["店還沒開", "她忘了帶錢", "市場人很多", "她在等姊妹"], a: 2 },
               { q: "她到家時為什麼開心？", o: ["雨停了", "姊妹那天晚上要來", "買到便宜的菜", "找到了雨傘"], a: 1 }] },
        { lv: 2, text: "Many people believe that working from home saves time, and in some ways it does: there is no commute, and meetings tend to be shorter. However, a recent survey found that remote employees actually work longer hours than those in the office, partly because it is harder to switch off when your laptop is always within reach. Several companies now encourage staff to set a fixed time to stop working each day.",
          qs: [{ q: "調查發現在家工作的員工怎麼樣？", o: ["工作時間比辦公室的員工長", "工作效率比較低", "開會的時間比較久", "比較常請假"], a: 0 },
               { q: "有些公司現在鼓勵員工做什麼？", o: ["回辦公室上班", "減少開會", "把筆電留在公司", "每天固定一個時間停止工作"], a: 3 }] },
        { lv: 3, text: "When the city council first proposed closing the high street to cars, shop owners were among the loudest critics, fearing that customers would simply go elsewhere. Two years on, the picture looks rather different. Footfall has risen by almost a third, and several businesses that had opposed the scheme have since expanded. That is not to say the policy has been painless: delivery drivers still complain about restricted access, and residents on nearby streets have seen traffic increase.",
          qs: [{ q: "店家和這項計畫的關係有什麼變化？", o: ["一直都支持", "原本反對，後來有些店反而擴張了", "一直反對，最後搬走了", "原本支持，後來反對"], a: 1 },
               { q: "文中提到哪一個還沒解決的問題？", o: ["來客數下降", "許多商店倒閉", "附近街道的車流增加", "市議會打算取消計畫"], a: 2 }] },
        { lv: 4, text: "It is tempting to assume that more information leads to better decisions, yet the evidence is at best equivocal. Studies of professional forecasters suggest that beyond a modest threshold, additional data does little to improve accuracy while markedly inflating confidence. The danger, then, lies not in ignorance but in the illusion of knowledge: armed with ever more detail, experts become less inclined to question their own judgement, precisely when such questioning would serve them best.",
          qs: [{ q: "根據文章，超過一定門檻之後，更多的資料會造成什麼結果？", o: ["準確度和信心都明顯提高", "準確度和信心都下降", "專家更常質疑自己", "準確度幾乎沒有提高，信心卻明顯增加"], a: 3 },
               { q: "作者認為真正的危險是什麼？", o: ["自以為懂", "資訊不足", "專家缺乏經驗", "預測的工具太落後"], a: 0 }] }
    ]
},

fr: {
    vocab: [
        [0, "eau", "n.f.", "水"], [0, "ami", "n.m.", "朋友"], [0, "maison", "n.f.", "房子"], [0, "matin", "n.m.", "早上"], [0, "manger", "v.", "吃"],
        [0, "ouvrir", "v.", "打開"], [0, "acheter", "v.", "買"], [0, "dormir", "v.", "睡覺"], [0, "froid", "adj.", "冷的"], [0, "petit", "adj.", "小的"],

        [1, "billet", "n.m.", "票"], [1, "voisin", "n.m.", "鄰居"], [1, "valise", "n.f.", "行李箱"], [1, "bruit", "n.m.", "噪音；聲音"], [1, "emprunter", "v.", "借（入）"],
        [1, "déménager", "v.", "搬家"], [1, "réparer", "v.", "修理"], [1, "oublier", "v.", "忘記"], [1, "fatigué", "adj.", "疲倦的"], [1, "dangereux", "adj.", "危險的"],

        [2, "conseil", "n.m.", "建議；忠告"], [2, "comportement", "n.m.", "行為"], [2, "chômage", "n.m.", "失業"], [2, "améliorer", "v.", "改善"], [2, "refuser", "v.", "拒絕"],
        [2, "se plaindre", "v.", "抱怨"], [2, "atteindre", "v.", "達到；抵達"], [2, "poli", "adj.", "有禮貌的"], [2, "inquiet", "adj.", "擔心的"], [2, "fier", "adj.", "自豪的；驕傲的"],

        [3, "preuve", "n.f.", "證據"], [3, "pénurie", "n.f.", "短缺"], [3, "enjeu", "n.m.", "利害關係；關鍵議題"], [3, "déception", "n.f.", "失望"], [3, "convaincre", "v.", "說服"],
        [3, "reporter", "v.", "延後"], [3, "souligner", "v.", "強調；畫底線"], [3, "réticent", "adj.", "不情願的；有所保留的"], [3, "exigeant", "adj.", "要求很高的"], [3, "méfiant", "adj.", "多疑的；不信任的"],

        [4, "engouement", "n.m.", "熱潮；迷戀"], [4, "fléau", "n.m.", "禍害；災禍"], [4, "essor", "n.m.", "蓬勃發展"], [4, "atténuer", "v.", "減輕；緩和"], [4, "entraver", "v.", "阻礙"],
        [4, "déceler", "v.", "察覺；發現"], [4, "étayer", "v.", "支撐；佐證"], [4, "aléatoire", "adj.", "隨機的；不確定的"], [4, "désinvolte", "adj.", "滿不在乎的；隨便的"], [4, "pérenne", "adj.", "持久的；長期的"],

        [5, "pléthore", "n.f.", "過剩；過多"], [5, "gageure", "n.f.", "幾乎不可能的挑戰"], [5, "ostracisme", "n.m.", "排擠；放逐"], [5, "fustiger", "v.", "嚴厲抨擊"], [5, "galvauder", "v.", "濫用而使失去價值"],
        [5, "ourdir", "v.", "策劃（陰謀）"], [5, "ubuesque", "adj.", "荒誕離奇的"], [5, "sibyllin", "adj.", "晦澀難解的"], [5, "acariâtre", "adj.", "脾氣暴躁、愛爭吵的"], [5, "dithyrambique", "adj.", "極度讚揚的"],

        [6, "thuriféraire", "n.m.", "吹捧者；奉承者"], [6, "impéritie", "n.f.", "無能；不稱職"], [6, "amphigouri", "n.m.", "語意不清的文字"], [6, "prolégomènes", "n.m.", "緒論；前言"], [6, "obvier", "v.", "預防；避免"],
        [6, "stipendier", "v.", "收買；賄賂"], [6, "sustenter", "v.", "供給食物；餵養"], [6, "pusillanime", "adj.", "膽小怯懦的"], [6, "cacochyme", "adj.", "體弱多病的"], [6, "glabre", "adj.", "無毛的；光滑的"]
    ],
    grammar: [
        { lv: 0, q: "Je ___ étudiant.", o: ["suis", "es", "est", "ai"], a: 0, why: "être 的現在式：je suis。" },
        { lv: 0, q: "Nous ___ une maison.", o: ["a", "avons", "avez", "ont"], a: 1, why: "avoir 的現在式：nous avons。" },
        { lv: 0, q: "Elle habite ___ Paris.", o: ["en", "au", "à", "dans"], a: 2, why: "城市前面用 à。" },
        { lv: 0, q: "Je ne parle ___ espagnol.", o: ["ne", "pas", "non", "rien"], a: 1, why: "否定是 ne … pas，把動詞夾在中間。" },
        { lv: 0, q: "C'est ___ amie.", o: ["ma", "mon", "mes", "me"], a: 1, why: "陰性名詞以母音開頭時，為了好唸要用 mon（mon amie）。" },
        { lv: 0, q: "Vous ___ français ?", o: ["parle", "parles", "parlez", "parlent"], a: 2, why: "-er 動詞的 vous 變位字尾是 -ez。" },

        { lv: 1, q: "Hier, je ___ au cinéma.", o: ["vais", "suis allé", "ai allé", "irai"], a: 1, why: "aller 的複合過去式用助動詞 être：je suis allé。" },
        { lv: 1, q: "Quand j'étais petit, je ___ au foot tous les jours.", o: ["joue", "ai joué", "jouais", "jouerai"], a: 2, why: "過去的習慣用未完成過去式（imparfait）。" },
        { lv: 1, q: "Tu connais Marie ? — Oui, je ___ connais bien.", o: ["lui", "la", "le", "elle"], a: 1, why: "connaître 接直接受詞；Marie 是陰性，代名詞用 la。" },
        { lv: 1, q: "Je vais ___ Japon cet été.", o: ["à", "en", "au", "aux"], a: 2, why: "陽性國名前面用 au（à + le）。" },
        { lv: 1, q: "Il y a ___ lait dans le frigo.", o: ["du", "de la", "des", "un"], a: 0, why: "不可數的陽性名詞用部分冠詞 du。" },
        { lv: 1, q: "Demain, nous ___ visiter le musée.", o: ["sommes", "avons", "allons", "faisons"], a: 2, why: "近未來式：aller 的現在式 + 原形動詞。" },

        { lv: 2, q: "Il faut que tu ___ à l'heure.", o: ["es", "sois", "seras", "étais"], a: 1, why: "il faut que 後面用虛擬式（subjonctif）：que tu sois。" },
        { lv: 2, q: "Si j'avais de l'argent, j'___ une voiture.", o: ["achète", "achèterai", "achèterais", "achetais"], a: 2, why: "與現在事實相反的假設：si + imparfait，主要子句用條件式現在時。" },
        { lv: 2, q: "C'est le livre ___ je t'ai parlé.", o: ["que", "qui", "dont", "où"], a: 2, why: "parler de quelque chose：帶 de 的受詞用關係代名詞 dont。" },
        { lv: 2, q: "Les fleurs que j'ai ___ sont belles.", o: ["acheté", "achetée", "achetés", "achetées"], a: 3, why: "直接受詞（les fleurs，陰性複數）在動詞前面時，過去分詞要配合：achetées。" },
        { lv: 2, q: "Je lui ai téléphoné ___ prendre de ses nouvelles.", o: ["par", "pour", "afin", "à"], a: 1, why: "表示目的：pour + 原形動詞（afin 要寫成 afin de）。" },
        { lv: 2, q: "J'habite ici ___ cinq ans.", o: ["pendant", "il y a", "depuis", "dans"], a: 2, why: "從過去持續到現在：現在式 + depuis。" },

        { lv: 3, q: "Si j'avais su, je ___ venu.", o: ["suis", "serais", "étais", "serai"], a: 1, why: "與過去事實相反的假設：si + plus-que-parfait，主要子句用條件式過去時（je serais venu）。" },
        { lv: 3, q: "Bien qu'il ___ malade, il est venu travailler.", o: ["est", "soit", "sera", "était"], a: 1, why: "bien que 後面用虛擬式。" },
        { lv: 3, q: "Quand tu arriveras, j'___ déjà fini.", o: ["ai", "avais", "aurai", "aurais"], a: 2, why: "在未來某個時間點之前已經完成的事，用先未來式（futur antérieur）。" },
        { lv: 3, q: "Ce livre, tu l'as offert à Marie ? — Oui, je ___ ai offert hier.", o: ["lui le", "le lui", "la lui", "lui en"], a: 1, why: "兩個代名詞的順序：le / la / les 在 lui / leur 前面。" },
        { lv: 3, q: "___ étudiant beaucoup, il a réussi son examen.", o: ["Par", "En", "À", "Pour"], a: 1, why: "副動詞（gérondif）：en + 現在分詞，表示方式或原因。" },
        { lv: 3, q: "Il est parti sans que personne ne le ___.", o: ["voit", "voie", "verra", "voyait"], a: 1, why: "sans que 後面用虛擬式：voie。" },

        { lv: 4, q: "Quoi que tu ___, je te soutiendrai.", o: ["fais", "fasses", "feras", "ferais"], a: 1, why: "quoi que（無論什麼）後面用虛擬式。" },
        { lv: 4, q: "Il a agi comme si de rien n'___.", o: ["est", "soit", "était", "serait"], a: 2, why: "comme si 後面用未完成過去式（或愈過去式），不用條件式或虛擬式。" },
        { lv: 4, q: "Napoléon ___ en 1821.", o: ["mourit", "mourut", "mourra", "mourait"], a: 1, why: "書面敘述歷史事件用簡單過去式；mourir 的簡單過去式是 il mourut。" },
        { lv: 4, q: "C'est la raison pour ___ je suis parti.", o: ["lequel", "laquelle", "que", "dont"], a: 1, why: "介系詞後面用 lequel 系列，並配合先行詞 la raison（陰性單數）：laquelle。" },
        { lv: 4, q: "Elle s'est ___ les mains.", o: ["lavée", "lavé", "lavés", "lavées"], a: 1, why: "直接受詞（les mains）在動詞後面，se 是間接受詞，所以過去分詞不變化。" },
        { lv: 4, q: "Les efforts qu'il a ___ faire ont été récompensés.", o: ["dus", "dû", "due", "dues"], a: 1, why: "les efforts 是 faire 的受詞，不是 devoir 的；dû、pu、voulu 後面接（或省略）原形動詞時不變化。" }
    ],
    listen: [
        { lv: 0, text: "Je m'appelle Paul. Je suis canadien, mais j'habite à Lyon.", q: "Paul 現在住在哪裡？", o: ["里昂", "加拿大", "巴黎", "馬賽"], a: 0 },
        { lv: 0, text: "Le magasin ouvre à neuf heures et ferme à dix-huit heures.", q: "商店幾點關門？", o: ["早上九點", "下午六點", "晚上八點", "下午四點"], a: 1 },
        { lv: 0, text: "J'ai deux frères et une sœur.", q: "說話的人有幾個兄弟？", o: ["一個", "三個", "兩個", "沒有"], a: 2 },

        { lv: 1, text: "D'habitude, je prends le bus, mais aujourd'hui je vais au travail à vélo parce qu'il fait beau.", q: "他今天怎麼去上班？", o: ["搭公車", "開車", "走路", "騎腳踏車"], a: 3 },
        { lv: 1, text: "Le train pour Bordeaux part de la voie quatre, pas de la voie deux.", q: "往波爾多的火車在第幾月台？", o: ["第二月台", "第四月台", "第十四月台", "第十二月台"], a: 1 },
        { lv: 1, text: "On voulait manger dehors, mais il a commencé à pleuvoir, alors on est restés à l'intérieur.", q: "他們最後在哪裡吃？", o: ["留在室內", "在戶外", "去了朋友家", "沒有吃"], a: 0 },

        { lv: 2, text: "Je voulais t'appeler hier soir, mais quand je suis rentré, il était déjà trop tard.", q: "他昨晚有打電話嗎？", o: ["有，但沒人接", "沒有，因為他忘了", "沒有，因為到家時太晚了", "有，而且聊了很久"], a: 2 },
        { lv: 2, text: "Si la réunion finit tôt, je viendrai te chercher ; sinon, il vaut mieux que tu prennes un taxi.", q: "如果會議沒有提早結束，對方最好怎麼做？", o: ["等他來接", "搭計程車", "走路回家", "搭公車"], a: 1 },
        { lv: 2, text: "Avant, elle était infirmière, mais elle enseigne depuis cinq ans.", q: "她現在的工作是什麼？", o: ["護理師", "醫生", "學生", "老師"], a: 3 },

        { lv: 3, text: "Bien que les critiques aient été mitigées, le film s'est révélé bien meilleur que ce à quoi je m'attendais.", q: "說話的人覺得這部電影怎麼樣？", o: ["比預期好很多", "和影評說的一樣差", "普普通通", "他沒有看完"], a: 0 },
        { lv: 3, text: "S'ils étaient partis dix minutes plus tôt, ils n'auraient pas raté leur avion.", q: "實際上發生了什麼事？", o: ["他們趕上了班機", "他們錯過了班機", "他們提早十分鐘出發", "班機延誤了"], a: 1 },
        { lv: 3, text: "L'entreprise ne supprime pas tant des emplois qu'elle ne les délocalise.", q: "這家公司主要在做什麼？", o: ["大量裁員", "增加國內的職缺", "把工作移到海外", "關閉海外的分公司"], a: 2 },

        { lv: 4, text: "Je ne peux pas dire que la proposition m'enchante, mais je serais bien en peine d'en trouver une meilleure.", q: "說話的人對提案的態度是什麼？", o: ["非常滿意", "不太滿意，但也想不出更好的", "他已經有更好的方案", "完全反對，要求撤回"], a: 1 },
        { lv: 4, text: "Loin de la décourager, les critiques n'ont fait que renforcer sa détermination à mener le projet à bien.", q: "批評對她造成什麼影響？", o: ["讓她放棄了計畫", "讓她很沮喪", "沒有任何影響", "讓她更堅決要完成計畫"], a: 3 },
        { lv: 4, text: "On ne peut pas dire qu'il soit ponctuel, alors je ne compterais pas sur lui avant vingt heures.", q: "說話的人認為他晚上八點前會到嗎？", o: ["不太可能", "一定會", "他已經到了", "他從來不遲到，所以會"], a: 0 }
    ],
    read: [
        { lv: 0, text: "Léa est étudiante. Elle habite avec ses parents dans une petite maison près du parc. Chaque matin, elle va à l'école à pied avec son ami Hugo. Après l'école, ils jouent au football.",
          qs: [{ q: "Léa 和誰住在一起？", o: ["朋友 Hugo", "父母", "祖父母", "自己一個人"], a: 1 },
               { q: "Léa 怎麼去學校？", o: ["走路", "搭公車", "騎腳踏車", "父母開車送"], a: 0 }] },
        { lv: 1, text: "Samedi dernier, Marie est allée au marché pour acheter des légumes pour le dîner. Il y avait beaucoup de monde, alors elle a attendu vingt minutes pour payer. Sur le chemin du retour, il a commencé à pleuvoir et elle n'avait pas de parapluie. Elle est arrivée à la maison mouillée mais contente, parce que sa sœur venait lui rendre visite ce soir-là.",
          qs: [{ q: "Marie 為什麼等了二十分鐘才結帳？", o: ["店還沒開", "她忘了帶錢", "市場人很多", "她在等姊妹"], a: 2 },
               { q: "她到家時為什麼開心？", o: ["雨停了", "姊妹那天晚上要來", "買到便宜的菜", "找到了雨傘"], a: 1 }] },
        { lv: 2, text: "Beaucoup de gens pensent que le télétravail fait gagner du temps, et c'est en partie vrai : il n'y a pas de trajet et les réunions sont souvent plus courtes. Pourtant, une enquête récente montre que les salariés à distance travaillent en réalité plus longtemps que ceux qui sont au bureau, notamment parce qu'il est plus difficile de décrocher quand l'ordinateur est toujours à portée de main. Plusieurs entreprises encouragent désormais leurs employés à fixer une heure précise pour arrêter de travailler chaque jour.",
          qs: [{ q: "調查發現在家工作的員工怎麼樣？", o: ["工作時間比辦公室的員工長", "工作效率比較低", "開會的時間比較久", "比較常請假"], a: 0 },
               { q: "有些公司現在鼓勵員工做什麼？", o: ["回辦公室上班", "減少開會", "把電腦留在公司", "每天固定一個時間停止工作"], a: 3 }] },
        { lv: 3, text: "Lorsque la mairie a proposé de fermer la rue principale aux voitures, les commerçants ont été parmi les plus virulents, craignant que les clients n'aillent tout simplement ailleurs. Deux ans plus tard, le tableau est bien différent. La fréquentation a augmenté de près d'un tiers, et plusieurs commerces qui s'étaient opposés au projet se sont depuis agrandis. Cela ne veut pas dire que la mesure a été sans douleur : les livreurs se plaignent toujours des restrictions d'accès, et les habitants des rues voisines ont vu la circulation augmenter.",
          qs: [{ q: "店家和這項計畫的關係有什麼變化？", o: ["一直都支持", "原本反對，後來有些店反而擴張了", "一直反對，最後搬走了", "原本支持，後來反對"], a: 1 },
               { q: "文中提到哪一個還沒解決的問題？", o: ["來客數下降", "許多商店倒閉", "附近街道的車流增加", "市政府打算取消計畫"], a: 2 }] },
        { lv: 4, text: "Il est tentant de croire qu'un surcroît d'information conduit à de meilleures décisions ; or les preuves sont, au mieux, équivoques. Des études menées auprès de prévisionnistes professionnels suggèrent qu'au-delà d'un seuil modeste, les données supplémentaires n'améliorent guère la précision tout en gonflant nettement la confiance. Le danger ne réside donc pas dans l'ignorance mais dans l'illusion du savoir : munis de toujours plus de détails, les experts sont moins enclins à remettre en question leur propre jugement, précisément au moment où cette remise en question leur serait le plus utile.",
          qs: [{ q: "根據文章，超過一定門檻之後，更多的資料會造成什麼結果？", o: ["準確度和信心都明顯提高", "準確度和信心都下降", "專家更常質疑自己", "準確度幾乎沒有提高，信心卻明顯增加"], a: 3 },
               { q: "作者認為真正的危險是什麼？", o: ["自以為懂", "資訊不足", "專家缺乏經驗", "預測的工具太落後"], a: 0 }] }
    ]
}
};
