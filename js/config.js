/**
 * 強心法 之 強攻初二上考 by YK CHO（v3 安全零洩漏設定檔）
 * 前端零洩漏：絕不存放任何學生名單、姓名、電郵、老師電郵、管理員密碼或完整試題庫。
 */
window.APP_CONFIG = {
  appName: "強心法 之 強攻初二上考",
  shortName: "強攻初二",
  author: "by YK CHO",
  version: "3.0.0",

  // 已接駁「強攻初二上考_雲端資料庫」Google Apps Script 安全強化雲端後端
  defaultCloudApiUrl: "https://script.google.com/macros/s/AKfycbwBAJk_yv86LH6YdT8KBOIFKpdzvXQaOi2No3EKADe9yERIZKteGk1cSX1JEcCimoIs/exec",

  defaultYears: ["2026-2027"],
  defaultClasses: ["2H", "2M", "2S", "2T"],

  // 科舉功名段位晉升系統
  ranks: [
    { id: "shusheng",   minXp: 0,    title: "青衿書生", icon: "🌱", color: "#0d9488", desc: "初入初二強攻殿堂，蓄勢待發！" },
    { id: "tongsheng",  minXp: 150,  title: "登堂童生", icon: "📜", color: "#0284c7", desc: "已掌握基礎課文脈絡，漸入佳境。" },
    { id: "xiucai",     minXp: 400,  title: "文苑秀才", icon: "🖋️", color: "#2563eb", desc: "字詞語譯得心應手，表現亮眼！" },
    { id: "juren",      minXp: 800,  title: "金榜舉人", icon: "🏮", color: "#7c3aed", desc: "篇章分析透徹，成為班中強者！" },
    { id: "gongshi",    minXp: 1400, title: "龍門貢士", icon: "🎖️", color: "#b45309", desc: "三篇融會貫通，實力直逼頂尖！" },
    { id: "jinshi",     minXp: 2200, title: "殿試進士", icon: "⚔️", color: "#dc2626", desc: "文言白話兼擅，過關斬將勢不可擋！" },
    { id: "bangyan",    minXp: 3200, title: "初二榜眼", icon: "🥈", color: "#9333ea", desc: "傲視群雄，距離狀元寶座一步之遙！" },
    { id: "zhuangyuan", minXp: 4500, title: "強心狀元", icon: "👑", color: "#d97706", desc: "登峰造極！初二上考所向披靡！" }
  ],

  // 榮譽成就勳章定義（共 10 枚）
  badges: [
    { id: "first_win",     icon: "🚀", name: "初試啼聲", desc: "完成首場練習或挑戰" },
    { id: "master_yang",   icon: "⚔️", name: "三國智囊", desc: "《楊修之死》任何練習取得 85% 或以上" },
    { id: "master_wind",   icon: "🌪️", name: "乘風破浪", desc: "《在風中》任何練習取得 85% 或以上" },
    { id: "master_lotus",  icon: "🪷", name: "青蓮君子", desc: "《愛蓮說》任何練習取得 85% 或以上" },
    { id: "tri_conqueror", icon: "🏯", name: "三篇制霸", desc: "三篇指定篇章均曾取得 80% 或以上" },
    { id: "perfect_score", icon: "💯", name: "滿分神筆", desc: "任何練習／模擬考取得 100% 滿分" },
    { id: "combo_5",       icon: "🔥", name: "無雙連擊", desc: "單場達成 5 題連續滿分 Combo" },
    { id: "blitz_hero",    icon: "⚡", name: "極速強攻", desc: "「60 秒極速快攻賽」合規局答對 6 題或以上" },
    { id: "exam_ace",      icon: "🏆", name: "百步穿楊", desc: "「100 分跨課模擬考」取得 80 分或以上" },
    { id: "diligent_5",    icon: "📚", name: "勤學典範", desc: "累計完成 5 次或以上練習／挑戰" }
  ],

  // 初二上考三大指定篇章公開中繼資料（不含題目與任何私隱）
  lessons: [
    {
      id: "yangxiu",
      title: "楊修之死",
      author: "羅貫中",
      unit: "單元一・講讀",
      type: "文言記敍文",
      theme: "以倒敍法記敍「雞肋」近因與六件往事遠因，對比楊修恃才放曠與曹操陰險妒忌",
      badgeColor: "#6d28d9",
      accentSoft: "#ede9fe",
      icon: "⚔️",
      chaptersTag: "全 9 段・七大事件"
    },
    {
      id: "inwind",
      title: "在風中",
      author: "也斯",
      unit: "單元二・講讀",
      type: "白話描寫文",
      theme: "運用步移法、定點描寫及直接／間接描寫，細膩刻畫十號颱風襲港的威力與走出困境之豁達",
      badgeColor: "#0284c7",
      accentSoft: "#e0f2fe",
      icon: "🌪️",
      chaptersTag: "全 14 段・步移定點"
    },
    {
      id: "ailianshuo",
      title: "愛蓮說",
      author: "周敦頤",
      unit: "單元三・講讀 1",
      type: "文言借物抒情",
      theme: "以「愛」為文眼、借花喻人，以菊正襯、牡丹反襯，歌頌蓮花與君子「出淤泥而不染」之高尚品格",
      badgeColor: "#059669",
      accentSoft: "#d1fae5",
      icon: "🪷",
      chaptersTag: "全 2 段・托物言志"
    }
  ]
};
