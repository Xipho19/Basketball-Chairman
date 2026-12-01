/* 剧情内容（弹窗版）。所有文本只使用白名单占位符，不写死球队/球员。 */
window.__QP_STORIES__ = [
  {
    id: "f01_new_coach",
    priority: 100,
    tag: "球队线 · 第 1 章",
    title: "新帅上任",
    when: { all: [ { careerWins: { eq: 0 } }, { gamesPlayed: { eq: 0 } }, { phase: { eq: "preseason" } } ] },
    body: "你走进{teamName}的训练馆，墙上还挂着上赛季的战术板。{star}第一个过来握手，{veteran}站在最后，抱着球没说话。第一天，你得决定这支球队听谁的。",
    choices: [
      { id: "rules", label: "先立规矩", hint: "董事会认可，但更衣室需要适应", effects: { boardTrust: 2, teamMood: -1, coachScore: 8 }, flags: ["steady_start"], result: "训练结束后，{star}留下来加练了 20 分钟。{veteran}路过时拍了拍你的肩，没说什么。" },
      { id: "veteran", label: "先听老将", hint: "稳住更衣室，董事会略有保留", effects: { loyalty: { veteran: 6 }, teamMood: 2 }, flags: ["veteran_first"], result: "你把{veteran}叫到办公室聊了半小时。出来时，他的表情比刚才松了一些。" },
      { id: "star", label: "直接围绕{star}建队", hint: "核心开心，老将不满", effects: { loyalty: { star: 8, veteran: -4 }, mediaRelations: 2 }, flags: ["star_centered"], result: "{star}在训练里主动加练了挡拆。{veteran}没说什么，但离开球馆的时间比平时早。" }
    ]
  },
  {
    id: "f02_first_game",
    priority: 95,
    tag: "赛季线 · 第 1 章",
    title: "第一场球",
    when: { all: [ { careerWins: { lte: 1 } }, { gamesPlayed: { lte: 1 } } ] },
    body: "揭幕战前，助教把轮换表递给你。{youngCore}在热身时连续命中，{veteran}的膝盖还有些沉。第一场球，你想让谁先上？",
    choices: [
      { id: "plan", label: "按原计划", hint: "稳妥开局", effects: { teamMood: 1 }, flags: ["plan_first"], result: "跳球前，{youngCore}一直盯着你。你冲他点了点头，他深吸了一口气。" },
      { id: "young", label: "让{youngCore}首发", hint: "年轻人兴奋，董事会担心战绩", effects: { loyalty: { youngCore: 4 }, mood: { youngCore: 6 }, boardTrust: -1 }, flags: ["young_start"], result: "第一次进攻，{youngCore}接球就投，球进了。替补席全站了起来。" },
      { id: "veteran", label: "先保老将", hint: "更衣室稳定，年轻人失落", effects: { loyalty: { veteran: 5 }, mood: { youngCore: -3 } }, flags: ["veteran_start"], result: "{veteran}拍了拍你的肩。{youngCore}坐在板凳末端，毛巾盖住了头。" }
    ]
  },
  {
    id: "f03_first_win",
    priority: 90,
    tag: "赛季线 · 第 2 章",
    title: "第一场胜利",
    when: { all: [ { careerWins: { eq: 1 } }, { gamesPlayed: { gte: 1 } } ] },
    body: "终场哨响，{star}把比赛用球塞到你手里。更衣室里的音乐比平时响了一倍，有人把冰水浇在了助教头上。",
    choices: [
      { id: "ball", label: "把球留给{star}", hint: "核心感到被信任", effects: { loyalty: { star: 6 } }, flags: ["first_win_ball"], result: "你关上更衣室的门，外面的欢呼声还是透进来。至少今晚，这支球队是相信你的。" },
      { id: "speech", label: "把全队叫到一起讲两句", hint: "团队气氛提升", effects: { teamMood: 3, coachScore: 5 }, flags: ["first_win_speech"], result: "你说完之后，更衣室里安静了一秒，然后所有人一起拍起了手。" },
      { id: "quiet", label: "提醒大家别赢一场就飘", hint: "董事会欣赏，球员略扫兴", effects: { boardTrust: 2, teamMood: -1 }, flags: ["first_win_quiet"], result: "球员们点了点头，音乐声小了一些。你知道他们听进去了，也知道他们没那么尽兴。" }
    ]
  },
  {
    id: "f04_quarter_mark",
    priority: 85,
    tag: "董事会线 · 第 1 章",
    title: "二十场之后",
    when: { all: [ { gamesPlayed: { gte: 20 } }, { phase: { eq: "regularSeason" } } ] },
    body: "20 场打完，{teamName}排在{rank}。董事会发来一份简短的评估：他们想知道，这个赛季的目标到底是什么。",
    choices: [
      { id: "promise", label: "承诺季后赛", hint: "董事会满意，但赛季末要兑现", effects: { boardTrust: 4, mediaRelations: 2 }, flags: ["board_promise"], result: "会议结束后，董事们没有再追问。你知道，这份安静只是暂时的。" },
      { id: "help", label: "要求补强", hint: "需要预算，董事会犹豫", effects: { cash: -300, boardTrust: -1 }, flags: ["requested_help"], result: "董事会答应会考虑。你走出会议室时，手机里已经多了几条经纪人的消息。" },
      { id: "process", label: "强调过程", hint: "更衣室认同，董事会不满", effects: { boardTrust: -2, teamMood: 3 }, flags: ["process_first"], result: "你把重心放回了训练。球员们看得出来，你暂时不打算拿他们去换战绩。" }
    ]
  },
  {
    id: "f05_deadline",
    priority: 80,
    tag: "联盟线 · 第 1 章",
    title: "截止日",
    when: { all: [ { phase: { eq: "regularSeason" } }, { gamesLeft: { lte: 30 } }, { gamesLeft: { gt: 20 } } ] },
    body: "截止日前最后一天，电话一直没停。{tradeCandidate}的经纪人想知道他会不会被送走，{star}则希望球队再补一个能打硬仗的人。",
    choices: [
      { id: "stand", label: "按兵不动", hint: "更衣室稳定，董事会略有微词", effects: { teamMood: 2, boardTrust: -1 }, flags: ["stood_pat"], result: "电话终于安静下来。{star}发来一条消息：'不管怎样，明天还有比赛。'" },
      { id: "add", label: "补强", hint: "花钱，但核心满意", effects: { cash: -500, boardTrust: 2, mediaRelations: 2 }, flags: ["added_piece"], result: "新援在第二天早上抵达球馆。{star}在训练里多传了几次球。" },
      { id: "sell", label: "送走到期合同", hint: "省钱，被送走的球员不满", effects: { cash: 300, loyalty: { tradeCandidate: -8 }, teamMood: -2 }, flags: ["sold_expiring"], result: "{tradeCandidate}收拾柜子时没有和任何人说话。你站在门口，最终还是没有进去。" }
    ]
  },
  {
    id: "f06_last_ten",
    priority: 85,
    tag: "赛季线 · 第 3 章",
    title: "最后十场",
    when: { all: [ { phase: { eq: "regularSeason" } }, { gamesLeft: { lte: 10 } }, { gamesLeft: { gt: 0 } } ] },
    body: "常规赛只剩 10 场。{teamName}目前{rank}，距离季后赛线{gamesBehind}个胜场。队医提醒，{star}的出场时间已经偏高。",
    choices: [
      { id: "push", label: "全主力冲刺", hint: "战绩优先，核心疲劳", effects: { boardTrust: 3, mood: { star: -4 } }, flags: ["push"], result: "{star}看完赛程，只说了一句：'我能打。' 但你得替他做决定。" },
      { id: "rest", label: "轮休", hint: "保护核心，董事会不满", effects: { teamMood: 2, boardTrust: -3 }, flags: ["rest"], result: "训练馆里少了几个熟悉的身影。年轻球员知道，机会来了。" },
      { id: "bench", label: "信任替补", hint: "锻炼阵容，结果未知", effects: { teamMood: 3, coachScore: 8 }, flags: ["trust_bench"], result: "替补席在第一节就站了起来。无论结果如何，你看到了另一种可能。" }
    ]
  },
  {
    id: "f07_playoffs",
    priority: 90,
    tag: "季后赛 · 第 1 章",
    title: "首轮",
    when: { phase: { eq: "playoffs" } },
    body: "季后赛首轮，对面是{rival}。助教把他们的进攻习惯剪成了 20 分钟录像，{star}看完只说了一句：'我知道怎么打他们。'",
    choices: [
      { id: "target", label: "针对对方核心", hint: "执行度高，媒体认可", effects: { boardTrust: 3, mediaRelations: 2 }, flags: ["targeted"], result: "录像室的灯关掉之后，{star}还坐在那里。你知道，他已经进入季后赛模式了。" },
      { id: "own", label: "打自己的节奏", hint: "更衣室更舒服", effects: { teamMood: 3 }, flags: ["own_style"], result: "你把战术板擦干净，只写了三个字：按我们的来。" },
      { id: "star", label: "让{star}自己决定", hint: "核心被信任，教练组压力大", effects: { loyalty: { star: 6 }, boardTrust: -1 }, flags: ["star_led"], result: "{star}点了点头。你知道，这轮系列赛的重量，有一部分已经交到了他手上。" }
    ]
  },
  {
    id: "f08_season_end",
    priority: 100,
    tag: "赛季线 · 终章",
    title: "赛季终点",
    when: { all: [ { gamesPlayed: { gte: 20 } }, { phase: { in: ["draftLottery", "draft", "afterDraft", "resign", "freeAgency"] } } ] },
    body: "赛季结束了。球馆的灯一盏一盏熄灭，{star}最后一个离开。{teamName}的这个赛季，有过高光，也有过遗憾。",
    choices: [
      { id: "keep_core", label: "优先续约核心", hint: "核心安心，预算承压", effects: { loyalty: { star: 8 }, cash: -300 }, flags: ["keep_core"], result: "{star}的经纪人很快回了消息。你知道，这支球队的下限被保住了。" },
      { id: "keep_team", label: "保持阵容", hint: "更衣室稳定", effects: { teamMood: 3, boardTrust: 2 }, flags: ["keep_team"], result: "球员们陆续收到了留队通知。至少下个赛季，他们还会一起打球。" },
      { id: "market", label: "追逐自由市场", hint: "媒体关注，董事会犹豫", effects: { mediaRelations: 3, boardTrust: -1 }, flags: ["star_hunt"], result: "自由市场的大门打开了。电话开始响，你知道这个夏天不会安静。" }
    ]
  },
  {
    id: "d01_losing_streak",
    priority: 60,
    tag: "球队线 · 危机",
    title: "更衣室的门",
    when: { all: [ { lossStreak: { gte: 5 } }, { gamesPlayed: { gte: 10 } } ] },
    body: "更衣室的门关了很久。{star}第一个开口：'我们到底在打什么？' 连败已经来到{lossStreak}场。",
    choices: [
      { id: "blame", label: "公开承担", hint: "媒体认可，董事会仍有压力", effects: { mediaRelations: 3, teamMood: 2, boardTrust: -1 }, flags: ["took_blame"], result: "发布会结束后，{star}在通道里等你。他没说话，只是点了点头。" },
      { id: "callout", label: "批评球员", hint: "短期刺激，更衣室受伤", effects: { teamMood: -4, boardTrust: 2 }, flags: ["called_out"], result: "训练馆里没人说话。你知道，有些东西被点燃了，也有些东西被烧掉了。" },
      { id: "practice", label: "加练", hint: "态度明确，球员疲惫", effects: { teamMood: -2, coachScore: 6 }, flags: ["extra_practice"], result: "训练馆的灯亮到很晚。没有人提前离开。" }
    ]
  },
  {
    id: "d02_injury_crisis",
    priority: 60,
    tag: "球队线 · 伤病",
    title: "今晚的轮换",
    when: { all: [ { injuredStarters: { gte: 2 } }, { gamesPlayed: { gte: 12 } } ] },
    body: "队医把伤病名单摊在桌上：{injured}还要缺{injuredGames}场，另外两名轮换也不在。下一场可能只剩{availableCount}名健康球员。",
    choices: [
      { id: "rush", label: "让{injured}打封闭", hint: "短期战力，长期风险", effects: { loyalty: { injured: -5 }, boardTrust: 2 }, flags: ["rushed_star"], result: "队医收好名单，临走前回头看了你一眼：'你确定？'" },
      { id: "bench", label: "信任替补", hint: "更衣室团结，董事会担心战绩", effects: { teamMood: 3, boardTrust: -2 }, flags: ["trusted_bench"], result: "替补球员在赛前围成一圈。你知道，他们等这个机会很久了。" },
      { id: "small", label: "改小阵容", hint: "战术调整，媒体观望", effects: { teamMood: 1, mediaRelations: 1 }, flags: ["small_ball"], result: "你把战术板上的中锋擦掉，换上了第五个后卫。助教挑了挑眉，没反对。" }
    ]
  },
  {
    id: "d03_locker_room",
    priority: 60,
    tag: "球队线 · 更衣室",
    title: "有些人在敷衍",
    when: { all: [ { last10WinPct: { lt: 0.35 } }, { lossStreak: { gte: 3 } }, { gamesPlayed: { gte: 15 } } ] },
    body: "训练结束后，{star}没有跟队离开。他在场边坐了很久，然后对你说：'有些人根本没在拼。'",
    choices: [
      { id: "back", label: "公开支持{star}", hint: "核心满意，媒体可能放大矛盾", effects: { loyalty: { star: 8 }, mediaRelations: -2, boardTrust: 2 }, flags: ["star_backed"], result: "{star}点了点头，拿起包走了。你不知道他听进去多少。" },
      { id: "meeting", label: "召开全队会议", hint: "团队气氛改善", effects: { teamMood: 4, boardTrust: 1 }, flags: ["team_meeting"], result: "会议开了很久。没有人拍桌子，但每个人都说了话。" },
      { id: "ignore", label: "冷处理", hint: "避免站队，核心失望", effects: { loyalty: { star: -5 }, teamMood: -2 }, flags: ["ignored_star"], result: "第二天训练，{star}比平时早到，也比平时沉默。" }
    ]
  },
  {
    id: "d04_home_boos",
    priority: 55,
    tag: "球队线 · 主场",
    title: "主场的嘘声",
    when: { all: [ { lossStreak: { gte: 3 } }, { boardTrust: { lt: 50 } }, { gamesPlayed: { gte: 15 } } ] },
    body: "主场的嘘声第一次这么明显。{teamName}已经连续输球，球迷在通道口等着你。",
    choices: [
      { id: "event", label: "办球迷活动", hint: "花钱换气氛", effects: { cash: -100, mediaRelations: 4 }, flags: ["fan_event"], result: "活动那天来了很多人。签名环节结束时，有个孩子把亲手画的战术板塞给了你。" },
      { id: "apology", label: "公开道歉", hint: "态度诚恳，董事会不满", effects: { mediaRelations: 2, boardTrust: -1 }, flags: ["public_apology"], result: "你在镜头前没有找借口。第二天，看台上多了几条支持你的横幅。" },
      { id: "closed", label: "封闭训练", hint: "专注备战，媒体关系下降", effects: { teamMood: -1, coachScore: 5 }, flags: ["closed_practice"], result: "训练馆的大门关了两天。出来时，球员们的表情比进去时更专注。" }
    ]
  },
  {
    id: "d05_star_wants_out",
    priority: 65,
    tag: "球员线 · 核心",
    title: "经纪人的电话",
    when: { all: [ { starLoyalty: { lt: 40 } }, { rank: { gte: 9 } }, { gamesPlayed: { gte: 20 } } ] },
    body: "{star}的经纪人打来电话，语气很客气：'他只是想知道，球队接下来的方向是什么。'",
    choices: [
      { id: "promise", label: "承诺补强", hint: "核心安心，预算承压", effects: { loyalty: { star: 6 }, boardTrust: -2, cash: -200 }, flags: ["promised_help"], result: "电话挂断前，经纪人停顿了一下：'我会转告他。希望你们说的是同一件事。'" },
      { id: "shop", label: "公开兜售", hint: "掌握主动，更衣室震动", effects: { mediaRelations: 2, loyalty: { star: -10 }, teamMood: -3 }, flags: ["shopped_star"], result: "消息传得比想象中快。第二天训练，所有人都在看{star}。" },
      { id: "talk", label: "私下安抚", hint: "缓和关系，效果有限", effects: { loyalty: { star: 3 }, coachScore: 3 }, flags: ["private_talk"], result: "你们聊了一个小时。他离开时没有承诺什么，但至少没有再说要走。" }
    ]
  },
  {
    id: "d06_young_rise",
    priority: 50,
    tag: "球员线 · 新星",
    title: "他准备好了",
    when: { all: [ { youngOvrGain: { gte: 3 } }, { youngPts: { gte: 8 } }, { gamesPlayed: { gte: 15 } } ] },
    body: "{youngCore}最近五场场均{youngPts}分，训练里开始有人主动把球传给他。老将们看在眼里。",
    choices: [
      { id: "start", label: "提上首发", hint: "年轻人起飞，老将不满", effects: { mood: { youngCore: 8 }, loyalty: { youngCore: 5, veteran: -3 } }, flags: ["young_starter"], result: "训练结束后，{youngCore}留下来加练了三分。{veteran}从旁边经过，什么也没说。" },
      { id: "sixth", label: "保持第六人", hint: "稳定轮换，年轻人略失落", effects: { teamMood: 2, mood: { youngCore: -2 } }, flags: ["young_sixth"], result: "你没有改轮换。{youngCore}点了点头，但你知道他想要更多。" },
      { id: "move", label: "交易老将腾位置", hint: "彻底扶正，更衣室震动", effects: { loyalty: { veteran: -8 }, boardTrust: -1, mood: { youngCore: 6 } }, flags: ["veteran_moved"], result: "{veteran}的柜子空了出来。{youngCore}站在旁边，久久没有说话。" }
    ]
  },
  {
    id: "p01_veteran_farewell",
    priority: 45,
    tag: "球员线 · 告别",
    title: "最后一年",
    when: { all: [ { veteranAge: { gte: 34 } }, { veteranExpiring: { eq: 1 } }, { gamesPlayed: { gte: 20 } } ] },
    body: "{veteran}在训练后留下来，坐在你旁边：'我知道自己跑不动了。但如果这是最后一年，我想在主场打完最后一场。'",
    choices: [
      { id: "minutes", label: "保证出场", hint: "尊重老将，董事会质疑轮换", effects: { loyalty: { veteran: 8 }, teamMood: 2, boardTrust: -1 }, flags: ["farewell_minutes"], result: "他听完，笑了一下：'那我就再把最后这点油烧完。'" },
      { id: "trade", label: "交易", hint: "省钱，更衣室失落", effects: { loyalty: { veteran: -8 }, cash: 200, teamMood: -2 }, flags: ["veteran_traded"], result: "交易完成的那天，{veteran}回来取东西。他把更衣柜擦得很干净。" },
      { id: "coach", label: "预留教练职位", hint: "体面收尾，需要一点预算", effects: { loyalty: { veteran: 10 }, coachScore: 5, cash: -50 }, flags: ["veteran_coach"], result: "他愣了几秒，然后伸出手：'那我以后就站在你旁边了。'" }
    ]
  },
  {
    id: "p02_disciple_start",
    priority: 50,
    tag: "门徒线 · 机会",
    title: "他准备好了",
    when: { all: [ { hasDisciple: { eq: 1 } }, { discipleIsStar: { eq: 0 } }, { discipleOvr: { gte: 60 } }, { gamesPlayed: { gte: 10 } } ] },
    body: "{disciple}在训练里连续防下{star}三次。助教小声说：'他准备好了。' 但首发的位置，意味着有人要下来。",
    choices: [
      { id: "start", label: "直接首发", hint: "门徒成长加速，老将不满", effects: { loyalty: { disciple: 8, veteran: -4 }, teamMood: 1 }, flags: ["disciple_starter"], result: "{disciple}听到自己的名字时愣了一下，然后用力点了点头。" },
      { id: "bench", label: "继续替补", hint: "稳定轮换，门徒失落", effects: { mood: { disciple: -3 }, teamMood: 1 }, flags: ["disciple_bench"], result: "他没有抱怨，只是把训练服拉得更紧了一些。" },
      { id: "trial", label: "限时试用", hint: "折中方案", effects: { loyalty: { disciple: 3 }, coachScore: 3 }, flags: ["disciple_trial"], result: "你给了他 18 分钟。他交出了 9 分 4 篮板，还有两次抢断。" }
    ]
  }
];
