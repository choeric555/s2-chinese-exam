/**
 * 強心法 之 強攻初二上考 — 智能批改、繁簡異體通吃、防重隨機抽題、100分跨課組卷與極速快攻引擎
 */
window.GRADING_ENGINE = (function () {
  // 簡體轉繁體核心對照表（涵蓋三篇初二課文、古漢語評分參考及中學生常用字）
  const S2T_MAP = {
    "万":"萬","与":"與","专":"專","业":"業","丛":"叢","东":"東","丝":"絲","丢":"丟","两":"兩","严":"嚴",
    "丧":"喪","个":"個","临":"臨","为":"為","丽":"麗","举":"舉","么":"麼","义":"義","乌":"烏","乐":"樂",
    "习":"習","乡":"鄉","书":"書","买":"買","乱":"亂","争":"爭","亏":"虧","云":"雲","亚":"亞","产":"產",
    "亲":"親","亿":"億","仅":"僅","从":"從","仑":"侖","仓":"倉","仪":"儀","们":"們","价":"價","众":"眾",
    "优":"優","伙":"夥","会":"會","伟":"偉","传":"傳","伤":"傷","伦":"倫","伪":"偽","体":"體","余":"餘",
    "侠":"俠","侣":"侶","侦":"偵","侧":"側","侨":"僑","俩":"倆","俭":"儉","债":"債","倾":"傾","偿":"償",
    "储":"儲","儿":"兒","兑":"兌","党":"黨","兰":"蘭","关":"關","兴":"興","养":"養","兽":"獸","内":"內",
    "冈":"岡","册":"冊","写":"寫","军":"軍","农":"農","冲":"衝","决":"決","况":"況","凉":"涼","减":"減",
    "凑":"湊","凛":"凜","几":"幾","凤":"鳳","凭":"憑","凯":"凱","击":"擊","凿":"鑿","划":"劃","刘":"劉",
    "则":"則","刚":"剛","创":"創","删":"刪","别":"別","剂":"劑","剑":"劍","剧":"劇","劝":"勸","办":"辦",
    "务":"務","动":"動","励":"勵","劲":"勁","劳":"勞","势":"勢","勋":"勳","匀":"勻","区":"區","医":"醫",
    "华":"華","协":"協","单":"單","卖":"賣","卢":"盧","卫":"衛","却":"卻","厂":"廠","厅":"廳","历":"歷",
    "厉":"厲","压":"壓","厌":"厭","厕":"廁","厢":"廂","厦":"廈","厨":"廚","县":"縣","参":"參","双":"雙",
    "发":"發","变":"變","叙":"敍","叠":"疊","叶":"葉","号":"號","叹":"歎","吓":"嚇","吕":"呂","吗":"嗎",
    "吨":"噸","听":"聽","启":"啟","吴":"吳","呐":"吶","员":"員","呜":"嗚","咏":"詠","咸":"鹹","哑":"啞",
    "响":"響","唤":"喚","喷":"噴","嘱":"囑","嚣":"囂","团":"團","园":"園","围":"圍","图":"圖","圆":"圓",
    "圣":"聖","场":"場","坏":"壞","块":"塊","坚":"堅","坛":"壇","坝":"壩","坠":"墜","垫":"墊","垦":"墾",
    "垒":"壘","堕":"墮","墙":"牆","壮":"壯","声":"聲","壳":"殼","壶":"壺","处":"處","备":"備","复":"復",
    "够":"夠","头":"頭","夸":"誇","夹":"夾","夺":"奪","奋":"奮","奖":"獎","奥":"奧","妆":"妝","妇":"婦",
    "妈":"媽","娇":"嬌","娱":"娛","婴":"嬰","孙":"孫","学":"學","宁":"寧","宝":"寶","实":"實","宠":"寵",
    "审":"審","宪":"憲","宫":"宮","宽":"寬","宾":"賓","寝":"寢","对":"對","寻":"尋","导":"導","寿":"壽",
    "将":"將","尔":"爾","尘":"塵","尝":"嘗","尧":"堯","尸":"屍","尽":"盡","层":"層","屉":"屜","届":"屆",
    "属":"屬","屡":"屢","屿":"嶼","岁":"歲","岂":"豈","岗":"崗","岛":"島","岭":"嶺","帅":"帥","师":"師",
    "帐":"帳","帘":"簾","帜":"幟","带":"帶","帧":"幀","帮":"幫","币":"幣","干":"幹","并":"並","广":"廣",
    "庄":"莊","庆":"慶","庐":"廬","库":"庫","应":"應","庙":"廟","庞":"龐","废":"廢","开":"開","异":"異",
    "弃":"棄","张":"張","弥":"彌","弯":"彎","弹":"彈","强":"強","归":"歸","当":"當","录":"錄","彦":"彥",
    "彻":"徹","径":"徑","忆":"憶","忧":"憂","怀":"懷","态":"態","怜":"憐","总":"總","恋":"戀","恳":"懇",
    "恶":"惡","恼":"惱","悬":"懸","惊":"驚","惧":"懼","惨":"慘","惩":"懲","惫":"憊","惭":"慚","惯":"慣",
    "愤":"憤","愿":"願","慑":"懾","懒":"懶","戏":"戲","战":"戰","户":"戶","扑":"撲","托":"託","执":"執",
    "扩":"擴","扫":"掃","扬":"揚","扰":"擾","抚":"撫","抛":"拋","抢":"搶","护":"護","报":"報","担":"擔",
    "拟":"擬","拥":"擁","拦":"攔","拨":"撥","择":"擇","挂":"掛","挚":"摯","挤":"擠","挥":"揮","损":"損",
    "捡":"撿","换":"換","据":"據","掷":"擲","搀":"攙","搁":"擱","搂":"摟","搅":"攪","携":"攜","摄":"攝",
    "摆":"擺","摇":"搖","摊":"攤","撑":"撐","敌":"敵","敛":"斂","数":"數","斋":"齋","斩":"斬","断":"斷",
    "无":"無","旧":"舊","时":"時","旷":"曠","昼":"晝","显":"顯","晋":"晉","晒":"曬","晓":"曉","晕":"暈",
    "暂":"暫","术":"術","机":"機","杀":"殺","杂":"雜","权":"權","条":"條","来":"來","杨":"楊","杰":"傑",
    "极":"極","构":"構","枢":"樞","枪":"槍","枫":"楓","柜":"櫃","标":"標","栈":"棧","栋":"棟","栏":"欄",
    "树":"樹","栖":"棲","样":"樣","档":"檔","桥":"橋","桨":"槳","桩":"樁","梦":"夢","检":"檢","楼":"樓",
    "榄":"欖","荣":"榮","欢":"歡","欧":"歐","残":"殘","殴":"毆","毁":"毀","毕":"畢","毙":"斃","气":"氣",
    "汉":"漢","汤":"湯","汹":"洶","没":"沒","沟":"溝","沥":"瀝","沧":"滄","沪":"滬","泞":"濘","泪":"淚",
    "泽":"澤","洁":"潔","洒":"灑","洼":"窪","浅":"淺","浆":"漿","浇":"澆","浊":"濁","测":"測","济":"濟",
    "浑":"渾","浓":"濃","涂":"塗","涌":"湧","涛":"濤","涝":"澇","涟":"漣","涩":"澀","润":"潤","涨":"漲",
    "淀":"澱","渊":"淵","渐":"漸","渔":"漁","渗":"滲","温":"溫","溃":"潰","溅":"濺","湿":"濕","满":"滿",
    "滤":"濾","滥":"濫","滨":"濱","滩":"灘","滚":"滾","滞":"滯","潜":"潛","灭":"滅","灯":"燈","灵":"靈",
    "灾":"災","灿":"燦","炉":"爐","点":"點","炼":"煉","炽":"熾","烂":"爛","烛":"燭","烟":"煙","烦":"煩",
    "烧":"燒","热":"熱","焕":"煥","爱":"愛","爷":"爺","牵":"牽","牺":"犧","犹":"猶","状":"狀","独":"獨",
    "狭":"狹","狮":"獅","狱":"獄","猎":"獵","猪":"豬","猫":"貓","献":"獻","玛":"瑪","环":"環","现":"現",
    "琐":"瑣","琼":"瓊","电":"電","画":"畫","畅":"暢","畴":"疇","疗":"療","疯":"瘋","痒":"癢","瘫":"癱",
    "皱":"皺","盏":"盞","盐":"鹽","监":"監","盖":"蓋","盗":"盜","盘":"盤","睁":"睜","瞒":"瞞","瞩":"矚",
    "矫":"矯","矿":"礦","码":"碼","砖":"磚","砚":"硯","砾":"礫","础":"礎","硕":"碩","确":"確","碍":"礙",
    "礼":"禮","祸":"禍","禄":"祿","禅":"禪","离":"離","秃":"禿","种":"種","积":"積","称":"稱","秽":"穢",
    "税":"稅","稳":"穩","穷":"窮","窃":"竊","窍":"竅","窑":"窯","窜":"竄","窝":"窩","窥":"窺","竞":"競",
    "笔":"筆","笋":"筍","笼":"籠","筑":"築","筛":"篩","筹":"籌","签":"簽","简":"簡","篓":"簍","篮":"籃",
    "篱":"籬","类":"類","粮":"糧","红":"紅","约":"約","级":"級","纪":"紀","纯":"純","纲":"綱","纳":"納",
    "纵":"縱","纷":"紛","纸":"紙","纹":"紋","纺":"紡","纽":"紐","线":"線","练":"練","组":"組","绅":"紳",
    "细":"細","织":"織","终":"終","绊":"絆","经":"經","结":"結","绕":"繞","绘":"繪","给":"給","络":"絡",
    "绝":"絕","绞":"絞","统":"統","继":"繼","绩":"績","绪":"緒","续":"續","绳":"繩","维":"維","绵":"綿",
    "综":"綜","绿":"綠","缀":"綴","缅":"緬","缓":"緩","编":"編","缘":"緣","缚":"縛","缝":"縫","缩":"縮",
    "缴":"繳","网":"網","罗":"羅","罚":"罰","罢":"罷","翘":"翹","耸":"聳","耻":"恥","联":"聯","聘":"聘",
    "聪":"聰","肃":"肅","肠":"腸","肤":"膚","胁":"脅","胆":"膽","胜":"勝","脉":"脈","胶":"膠","脏":"臟",
    "脑":"腦","脚":"腳","脱":"脫","脸":"臉","腊":"臘","腾":"騰","舆":"輿","舰":"艦","舱":"艙","艰":"艱",
    "艳":"豔","艺":"藝","节":"節","芦":"蘆","苇":"葦","苍":"蒼","苏":"蘇","苹":"蘋","范":"範","茎":"莖",
    "茧":"繭","荐":"薦","药":"藥","获":"獲","莹":"瑩","莲":"蓮","荫":"蔭","荡":"蕩","营":"營","萧":"蕭",
    "葱":"蔥","蒋":"蔣","蓝":"藍","虑":"慮","虽":"雖","虾":"蝦","蚀":"蝕","蚁":"蟻","蚕":"蠶","蛮":"蠻",
    "蜡":"蠟","蝇":"蠅","蝉":"蟬","补":"補","衬":"襯","袄":"襖","袭":"襲","装":"裝","裤":"褲","见":"見",
    "观":"觀","规":"規","觅":"覓","视":"視","览":"覽","觉":"覺","触":"觸","誉":"譽","计":"計","订":"訂",
    "认":"認","讨":"討","让":"讓","训":"訓","议":"議","讯":"訊","记":"記","讲":"講","讳":"諱","讶":"訝",
    "许":"許","讹":"訛","论":"論","讽":"諷","设":"設","访":"訪","证":"證","评":"評","识":"識","诉":"訴",
    "词":"詞","译":"譯","试":"試","诗":"詩","诚":"誠","话":"話","诞":"誕","询":"詢","详":"詳","语":"語",
    "误":"誤","说":"說","诵":"誦","请":"請","诸":"諸","诺":"諾","读":"讀","课":"課","谁":"誰","调":"調",
    "谅":"諒","谈":"談","谊":"誼","谋":"謀","谐":"諧","谓":"謂","谜":"謎","谢":"謝","谣":"謠","谤":"謗",
    "谦":"謙","谨":"謹","谱":"譜","谴":"譴","谮":"譖","丰":"豐","竖":"豎","贝":"貝","贞":"貞","负":"負",
    "贡":"貢","财":"財","责":"責","贤":"賢","败":"敗","账":"帳","货":"貨","质":"質","贩":"販","贪":"貪",
    "贫":"貧","贬":"貶","购":"購","贯":"貫","贱":"賤","贴":"貼","贵":"貴","贷":"貸","贸":"貿","费":"費",
    "贺":"賀","贼":"賊","贾":"賈","贿":"賄","资":"資","赋":"賦","赌":"賭","赏":"賞","赐":"賜","赔":"賠",
    "赖":"賴","赚":"賺","赛":"賽","赞":"讚","赠":"贈","赢":"贏","赶":"趕","赵":"趙","趋":"趨","跃":"躍",
    "践":"踐","踪":"蹤","蹒":"蹣","跄":"蹌","躯":"軀","车":"車","轨":"軌","转":"轉","轮":"輪","软":"軟",
    "轰":"轟","轻":"輕","载":"載","较":"較","辅":"輔","辆":"輛","辈":"輩","辉":"輝","辑":"輯","输":"輸",
    "辞":"辭","辩":"辯","边":"邊","辽":"遼","达":"達","迁":"遷","过":"過","迈":"邁","运":"運","还":"還",
    "这":"這","进":"進","远":"遠","违":"違","连":"連","迟":"遲","迹":"跡","选":"選","逊":"遜","递":"遞",
    "遗":"遺","遥":"遙","遮":"遮","邓":"鄧","郑":"鄭","邻":"鄰","邺":"鄴","邮":"郵","酿":"釀","释":"釋",
    "里":"裏","针":"針","钉":"釘","钟":"鐘","钢":"鋼","钦":"欽","钧":"鈞","钱":"錢","钻":"鑽","铁":"鐵",
    "铃":"鈴","铅":"鉛","铜":"銅","铭":"銘","银":"銀","铺":"鋪","链":"鏈","销":"銷","锁":"鎖","锅":"鍋",
    "锋":"鋒","错":"錯","锡":"錫","锦":"錦","键":"鍵","镇":"鎮","镜":"鏡","长":"長","门":"門","闪":"閃",
    "闭":"閉","问":"問","闯":"闖","闲":"閒","间":"間","闷":"悶","闹":"鬧","闻":"聞","阅":"閱","阔":"闊",
    "队":"隊","阳":"陽","阴":"陰","阵":"陣","阶":"階","际":"際","陆":"陸","陈":"陳","陕":"陝","险":"險",
    "随":"隨","隐":"隱","难":"難","雏":"雛","雕":"雕","雾":"霧","静":"靜","韧":"韌","韩":"韓","韵":"韻",
    "页":"頁","顶":"頂","顷":"頃","项":"項","顺":"順","须":"須","顽":"頑","顾":"顧","顿":"頓","颁":"頒",
    "颂":"頌","预":"預","领":"領","颇":"頗","颈":"頸","颊":"頰","频":"頻","颗":"顆","题":"題","颜":"顏",
    "额":"額","颠":"顛","风":"風","飘":"飄","飞":"飛","饥":"飢","饭":"飯","饮":"飲","饰":"飾","饱":"飽",
    "饲":"飼","饶":"饒","饼":"餅","馆":"館","马":"馬","驭":"馭","驼":"駝","驾":"駕","骂":"罵","骄":"驕",
    "验":"驗","骑":"騎","骗":"騙","骚":"騷","骤":"驟","鬓":"鬢","斗":"鬥","鱼":"魚","鲁":"魯","鲜":"鮮",
    "鸟":"鳥","鸡":"雞","鸣":"鳴","鸦":"鴉","鸭":"鴨","鸿":"鴻","鹅":"鵝","鹏":"鵬","鹤":"鶴","鹰":"鷹",
    "麦":"麥","黄":"黃","齐":"齊","齿":"齒","龄":"齡","龙":"龍","龟":"龜","亵":"褻","簏":"簏","萝":"蘿",
    "筐":"筐","凶":"兇","后":"後","于":"於","准":"準","面":"麵","舍":"捨","着":"着","著":"着"
  };

  // 異體字統一對照表
  const VARIANT_MAP = {
    "敘": "敍", "裡": "裏", "著": "着", "爲": "為", "臺": "台",
    "賬": "帳", "託": "託", "托": "託", "麽": "麼", "衆": "眾",
    "羣": "群", "温": "溫", "衞": "衛", "説": "說", "犠": "犧",
    "啓": "啟", "嘆": "歎", "澹": "淡", "纔": "才", "旣": "既",
    "牀": "床", "沈": "沉", "効": "效", "耻": "恥", "綫": "線",
    "脚": "腳", "却": "卻", "眞": "真", "値": "值", "黄": "黃",
    "黒": "黑", "靑": "青", "艷": "豔", "凶": "兇", "獃": "呆",
    "呆": "呆", "簏": "簏", "譖": "譖"
  };

  function normalizeText(str) {
    if (!str) return "";
    let out = "";
    for (let ch of String(str).trim()) {
      let c = S2T_MAP[ch] || ch;
      c = VARIANT_MAP[c] || c;
      out += c;
    }
    return out
      .replace(/[\s　]+/g, "")
      .replace(/[，。！？、；：「」『』（）()《》〈〉,.!?;:"'\-—…\/／]/g, "")
      .toLowerCase();
  }

  function secureRandom() {
    try {
      if (typeof window !== "undefined" && window.crypto && window.crypto.getRandomValues) {
        const buf = new Uint32Array(1);
        window.crypto.getRandomValues(buf);
        return buf[0] / 4294967296;
      }
    } catch (e) {}
    return Math.random();
  }

  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(secureRandom() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  const HISTORY_KEY = "qxf_s2_shuffle_history_v1";
  function readShuffleHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || "{}"); } catch (e) { return {}; }
  }
  function saveShuffleHistory(hist) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(hist)); } catch (e) {}
  }

  function shuffleDifferent(array, prevSignature, keyFn, forbidFirstKey) {
    if (array.length <= 1) return array.slice();
    const getKey = keyFn || (x => String(x));
    let best = shuffle(array);
    for (let attempt = 0; attempt < 30; attempt++) {
      const cand = shuffle(array);
      const sig = cand.map(getKey).join("||");
      const firstKey = getKey(cand[0]);
      const diffFromPrev = !prevSignature || sig !== prevSignature;
      const diffFirst = !forbidFirstKey || firstKey !== forbidFirstKey;
      if (diffFromPrev && diffFirst) return cand;
      if (diffFromPrev) best = cand;
    }
    if (best.map(getKey).join("||") === prevSignature || (forbidFirstKey && getKey(best[0]) === forbidFirstKey)) {
      best = best.slice(1).concat(best[0]);
    }
    return best;
  }

  function getAllQuestions() {
    if (Array.isArray(window.RUNTIME_QUESTION_BANK) && window.RUNTIME_QUESTION_BANK.length > 0) {
      return window.RUNTIME_QUESTION_BANK;
    }
    return Array.isArray(window.DEMO_QUESTION_BANK) ? window.DEMO_QUESTION_BANK : [];
  }

  function instantiateQuestion(q, histObj) {
    const copy = JSON.parse(JSON.stringify(q));
    const hist = histObj || readShuffleHistory();
    const optHistKey = "opt_" + copy.id;
    const prevOptInfo = hist[optHistKey] || null;

    if (copy.mode === "mc" && Array.isArray(copy.options)) {
      const correctSet = new Set(copy.answer || []);
      let chosen = shuffle(copy.options);
      for (let attempt = 0; attempt < 35; attempt++) {
        const cand = shuffle(copy.options);
        const sig = cand.join("||");
        const correctIdxSig = cand.map((opt, idx) => (correctSet.has(opt) ? idx : -1)).filter(idx => idx >= 0).join(",");
        if ((!prevOptInfo || sig !== prevOptInfo.sig) && (!prevOptInfo || correctIdxSig !== prevOptInfo.correctIdxSig)) {
          chosen = cand;
          break;
        }
        if (!prevOptInfo || sig !== prevOptInfo.sig) chosen = cand;
      }
      const newCorrectPos = chosen.map((opt, idx) => (correctSet.has(opt) ? idx : -1)).filter(idx => idx >= 0).join(",");
      if (prevOptInfo && newCorrectPos === prevOptInfo.correctIdxSig && chosen.length >= 2) {
        const curIdx = chosen.findIndex(opt => correctSet.has(opt));
        const otherIndices = chosen.map((_, i) => i).filter(i => i !== curIdx);
        if (curIdx >= 0 && otherIndices.length > 0) {
          const swapIdx = otherIndices[Math.floor(secureRandom() * otherIndices.length)];
          [chosen[curIdx], chosen[swapIdx]] = [chosen[swapIdx], chosen[curIdx]];
        }
      }
      copy.shuffledOptions = chosen;
      hist[optHistKey] = {
        sig: chosen.join("||"),
        correctIdxSig: chosen.map((opt, idx) => (correctSet.has(opt) ? idx : -1)).filter(idx => idx >= 0).join(",")
      };
    }

    if (copy.mode === "match" && Array.isArray(copy.pairs)) {
      const leftItems = copy.pairs.map((p, idx) => ({ id: idx, text: p.left }));
      const rightItems = copy.pairs.map((p, idx) => ({ id: idx, text: p.right }));
      copy.shuffledLeft = shuffleDifferent(leftItems, prevOptInfo && prevOptInfo.leftSig, x => String(x.id), null);
      let sRight = shuffleDifferent(rightItems, prevOptInfo && prevOptInfo.rightSig, x => String(x.id), null);
      if (sRight.length > 1 && sRight.every((r, i) => r.id === copy.shuffledLeft[i].id)) {
        sRight = sRight.slice(1).concat(sRight[0]);
      }
      copy.shuffledRight = sRight;
      hist[optHistKey] = {
        leftSig: copy.shuffledLeft.map(x => x.id).join("||"),
        rightSig: copy.shuffledRight.map(x => x.id).join("||")
      };
    }

    if (copy.mode === "order" && Array.isArray(copy.items)) {
      const correctSig = copy.items.join("||");
      let shuffled = shuffleDifferent(copy.items, prevOptInfo && prevOptInfo.sig, x => x, null);
      if (shuffled.length > 1 && shuffled.join("||") === correctSig) {
        shuffled = shuffled.slice(1).concat(shuffled[0]);
      }
      copy.shuffledItems = shuffled;
      hist[optHistKey] = { sig: shuffled.join("||") };
    }

    if (!histObj) saveShuffleHistory(hist);
    return copy;
  }

  function getQuestionsForPractice(lessonId, category, mode, maxCount = 0) {
    let pool = getAllQuestions().filter(q => q.lessonId === lessonId);
    if (category && category !== "all") pool = pool.filter(q => q.category === category);
    if (mode && mode !== "all") pool = pool.filter(q => q.mode === mode);
    const hist = readShuffleHistory();
    const poolKey = `pool_${lessonId}_${category || "all"}_${mode || "all"}_${maxCount || 0}`;
    const prevPool = hist[poolKey] || {};
    const prevIds = new Set(prevPool.ids || []);

    let ordered;
    if (maxCount > 0 && pool.length > maxCount) {
      const unseen = shuffle(pool.filter(q => !prevIds.has(q.id)));
      const seen = shuffle(pool.filter(q => prevIds.has(q.id)));
      const picked = unseen.concat(seen).slice(0, maxCount);
      ordered = shuffleDifferent(picked, prevPool.sig, q => q.id, prevPool.firstId);
    } else {
      ordered = shuffleDifferent(pool, prevPool.sig, q => q.id, prevPool.firstId);
    }

    hist[poolKey] = {
      sig: ordered.map(q => q.id).join("||"),
      firstId: ordered.length ? ordered[0].id : null,
      ids: ordered.map(q => q.id)
    };
    const result = ordered.map(q => instantiateQuestion(q, hist));
    saveShuffleHistory(hist);
    return result;
  }

  // 跨課綜合小測（嚴格總分 = 100 分，均衡涵蓋三大初二篇章，優先抽上次未考過之題目）
  function buildCrossLessonExam() {
    const all = getAllQuestions();
    const lessons = ["yangxiu", "inwind", "ailianshuo"];
    const targetMarks = 100;
    const hist = readShuffleHistory();
    const prevExam = hist.cross_exam || {};
    const prevIdSet = new Set(prevExam.ids || []);

    function freshPoolFor(list) {
      const unseen = shuffle(list.filter(q => !prevIdSet.has(q.id)));
      const seen = shuffle(list.filter(q => prevIdSet.has(q.id)));
      return unseen.concat(seen);
    }

    for (let attempt = 0; attempt < 60; attempt++) {
      let picked = [];
      let usedIds = new Set();
      let currentMarks = 0;

      // 每課先抽約 30 分，確保三篇《楊修之死》《在風中》《愛蓮說》比例均衡
      for (const lid of shuffle(lessons)) {
        const lessonPool = freshPoolFor(all.filter(q => q.lessonId === lid));
        let lessonMarks = 0;
        for (const q of lessonPool) {
          if (lessonMarks >= 30) break;
          if (currentMarks + q.marks <= targetMarks - 4) {
            picked.push(q);
            usedIds.add(q.id);
            currentMarks += q.marks;
            lessonMarks += q.marks;
          }
        }
      }

      // 精準補齊至剛好 100 分
      const remaining = freshPoolFor(all.filter(q => !usedIds.has(q.id)));
      for (const q of remaining) {
        const needed = targetMarks - currentMarks;
        if (needed === 0) break;
        if (q.marks <= needed) {
          picked.push(q);
          usedIds.add(q.id);
          currentMarks += q.marks;
        }
      }

      if (currentMarks === targetMarks) {
        const ordered = shuffleDifferent(picked, prevExam.sig, q => q.id, prevExam.firstId);
        hist.cross_exam = {
          sig: ordered.map(q => q.id).join("||"),
          firstId: ordered[0].id,
          ids: ordered.map(q => q.id)
        };
        const result = ordered.map(q => instantiateQuestion(q, hist));
        saveShuffleHistory(hist);
        return result;
      }
    }

    const fallback = shuffleDifferent(shuffle(all).slice(0, 30), prevExam.sig, q => q.id, prevExam.firstId);
    const result = fallback.map(q => instantiateQuestion(q, hist));
    saveShuffleHistory(hist);
    return result;
  }

  // 全新模式：60 秒極速強攻賽題庫（抽全三篇單項選擇題，無限洗牌續戰）
  function buildBlitzDeck() {
    const singles = getAllQuestions().filter(q => q.mode === "mc" && !q.multiSelect);
    const hist = readShuffleHistory();
    const deck = shuffle(singles).map(q => instantiateQuestion(q, hist));
    saveShuffleHistory(hist);
    return deck;
  }

  const PRAISE_FULL = [
    "金榜之姿！你完全掌握了這題的評核重點，思路俐落精準！🏆",
    "滿分斬將！你對初二篇章理解極為透徹，離狀元寶座又近一步！⚔️",
    "答得無懈可擊！老師為你這份認真與實力喝采！🌟",
    "滿分過關！無論古漢語還是篇章分析都拿捏到位，期考勢不可擋！💯"
  ];
  const PRAISE_PARTIAL = [
    "很有潛質！你已命中核心方向，補上以下細節就能直取滿分！💪",
    "表現不俗！細閱「有待改善之處」，把答題句式磨得更鋒利吧！✨"
  ];
  const PRAISE_TRY = [
    "勝敗乃兵家常事！馬上看看下面的評分參考和學習重點，下一關必定反敗為勝！🔥",
    "太好了——趁現在溫習時把盲點找出來，期考正式上場就絕不會再失分！💡"
  ];

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function checkBlankMatch(userVal, acceptedList) {
    const normUser = normalizeText(userVal);
    if (!normUser) return false;
    for (const acc of acceptedList) {
      const normAcc = normalizeText(acc);
      if (!normAcc) continue;
      if (normUser === normAcc) return true;
      if (normAcc.length >= 2 && normUser.includes(normAcc) && normUser.length <= normAcc.length + 6) return true;
      if (normAcc.length >= 6 && normUser.length >= 4 && normAcc.includes(normUser)) return true;
    }
    return false;
  }

  function gradeQuestionLocal(q, userAnswer) {
    let earned = 0;
    const maxMarks = q.marks;
    let strengths = [];
    let improvements = [];
    let userAnswerText = "";
    let detailRows = [];

    if (q.mode === "mc") {
      const selected = Array.isArray(userAnswer) ? userAnswer : (userAnswer ? [userAnswer] : []);
      userAnswerText = selected.length ? selected.join("；") : "（未作答）";
      const correctSet = new Set(q.answer);
      const selectedSet = new Set(selected);
      const exactMatch = correctSet.size === selectedSet.size && [...correctSet].every(x => selectedSet.has(x));
      if (exactMatch) {
        earned = maxMarks;
        strengths.push("準確命中全部正確選項，審題敏銳！");
      } else {
        earned = 0;
        if (q.multiSelect) {
          const hit = selected.filter(x => correctSet.has(x));
          if (hit.length > 0) strengths.push(`已選中部分正確答案：${hit.join("、")}。`);
          improvements.push("此題為多選題（全對才給分），請留意漏選或誤選之干擾選項。");
        } else {
          improvements.push("所選選項與校本重點不符，建議細閱解析重溫。");
        }
      }
    } else if (q.mode === "fill") {
      const ansMap = userAnswer || {};
      const totalBlanks = q.blanks.length;
      let correctCount = 0;
      const parts = [];
      q.blanks.forEach((b, idx) => {
        const val = (ansMap[b.id] || "").trim();
        parts.push(`(${idx + 1}) ${val || "未填"}`);
        const ok = checkBlankMatch(val, b.accepted);
        detailRows.push({ label: `第 ${idx + 1} 空`, user: val || "（未填）", expected: b.display, ok });
        if (ok) {
          correctCount++;
          strengths.push(`第 ${idx + 1} 空「${val}」準確無誤！`);
        } else {
          improvements.push(`第 ${idx + 1} 空參考答案為「${b.display}」（繁簡皆可）。`);
        }
      });
      userAnswerText = parts.join("；");
      earned = Math.round((correctCount / totalBlanks) * maxMarks);
    } else if (q.mode === "table") {
      const ansMap = userAnswer || {};
      const blankCells = [];
      q.rows.forEach(row => row.forEach(cell => { if (cell && typeof cell === "object" && cell.blank) blankCells.push(cell); }));
      let correctCount = 0;
      const parts = [];
      blankCells.forEach((cell, idx) => {
        const val = (ansMap[cell.id] || "").trim();
        parts.push(`(${idx + 1}) ${val || "未填"}`);
        const ok = checkBlankMatch(val, cell.accepted);
        detailRows.push({ label: `表格空位 ${idx + 1}`, user: val || "（未填）", expected: cell.display, ok });
        if (ok) {
          correctCount++;
          strengths.push(`表格空位 ${idx + 1}「${val}」填寫正確！`);
        } else {
          improvements.push(`表格空位 ${idx + 1} 參考答案為「${cell.display}」。`);
        }
      });
      userAnswerText = parts.join("；");
      earned = Math.round((correctCount / Math.max(1, blankCells.length)) * maxMarks);
    } else if (q.mode === "match") {
      const pairsSelected = userAnswer || {};
      const total = q.pairs.length;
      let correctCount = 0;
      const parts = [];
      q.pairs.forEach((p, idx) => {
        const chosenRightIdx = pairsSelected[idx];
        const chosenText = chosenRightIdx !== undefined && q.pairs[chosenRightIdx] ? q.pairs[chosenRightIdx].right : "（未配對）";
        const ok = Number(chosenRightIdx) === idx;
        parts.push(`${p.left} ➔ ${chosenText}`);
        detailRows.push({ label: p.left, user: chosenText, expected: p.right, ok });
        if (ok) {
          correctCount++;
          strengths.push(`成功配對「${p.left}」！`);
        } else {
          improvements.push(`「${p.left}」應配對「${p.right}」。`);
        }
      });
      userAnswerText = parts.join("；");
      earned = Math.round((correctCount / total) * maxMarks);
    } else if (q.mode === "order") {
      const userOrder = Array.isArray(userAnswer) ? userAnswer : [];
      userAnswerText = userOrder.map((t, i) => `${i + 1}. ${t}`).join(" ➔ ");
      const exactAll = userOrder.length === q.items.length && userOrder.every((v, i) => v === q.items[i]);
      let matchPos = 0;
      q.items.forEach((item, i) => {
        const ok = userOrder[i] === item;
        if (ok) matchPos++;
        detailRows.push({ label: `次序 ${i + 1}`, user: userOrder[i] || "—", expected: item, ok });
      });
      if (exactAll) {
        earned = maxMarks;
        strengths.push("全部次序排列完全正確，層次脈絡非常清晰！");
      } else {
        earned = Math.floor((matchPos / q.items.length) * maxMarks);
        if (matchPos > 0) strengths.push(`有 ${matchPos} 項位置排列正確。`);
        improvements.push("請細閱正確排序，留意倒敍法、步移路線或由遠至近之空間次序。");
      }
    } else if (q.mode === "short" || q.mode === "long") {
      const rawText = (typeof userAnswer === "string" ? userAnswer : (userAnswer && userAnswer.text) || "").trim();
      const hasImage = !!(userAnswer && userAnswer.imageData);
      userAnswerText = rawText || (hasImage ? "（已上載手寫／拍照作答影像）" : "（未作答）");
      const normAns = normalizeText(rawText);

      if (!normAns && hasImage) {
        earned = 0;
        improvements.push("已收妥手寫影像！若未接駁 AI 文字辨識，請按下方評分參考自行核對，或使用語音／鍵盤補充文字以便即時自動計分。");
      } else if (!normAns) {
        earned = 0;
        improvements.push("尚未輸入答案。善用上方「拆題步驟提示」和「作答內容提示」逐步組織論點！");
      } else if (Array.isArray(q.rubricPoints) && q.rubricPoints.length > 0) {
        q.rubricPoints.forEach((rp, idx) => {
          let groupsHit = 0;
          rp.keywords.forEach(group => {
            if (group.some(kw => normAns.includes(normalizeText(kw)))) groupsHit++;
          });
          const passed = groupsHit >= (rp.minGroups || 1);
          detailRows.push({
            label: `評分點 ${idx + 1}（${rp.marks}分）`,
            user: passed ? "已涵蓋重點 ✓" : "尚未明確提及",
            expected: rp.label,
            ok: passed
          });
          if (passed) {
            earned += rp.marks;
            strengths.push(`命中得分點（+${rp.marks}分）：${rp.label}`);
          } else {
            improvements.push(`漏了關鍵得分點（${rp.marks}分）：${rp.label}`);
          }
        });
        if (earned > maxMarks) earned = maxMarks;
        if (earned === maxMarks && rawText.length >= 25) {
          strengths.push("文句流暢有條理，達到中二期考拔尖水平！");
        }
      }
    }

    const isFull = earned >= maxMarks && maxMarks > 0;
    const isPartial = earned > 0 && earned < maxMarks;
    const praise = isFull ? pickRandom(PRAISE_FULL) : (isPartial ? pickRandom(PRAISE_PARTIAL) : pickRandom(PRAISE_TRY));

    return {
      earned, maxMarks, isFull, isPartial, praise, strengths, improvements,
      keyPoint: q.keyPoint, modelAnswer: q.modelAnswer, explanation: q.explanation || "",
      userAnswerText, detailRows, gradedBy: "local"
    };
  }

  async function gradeWithOptionalAI(q, userAnswer, geminiApiKey) {
    const localResult = gradeQuestionLocal(q, userAnswer);
    if (!geminiApiKey || (q.mode !== "short" && q.mode !== "long")) return localResult;
    const rawText = (typeof userAnswer === "string" ? userAnswer : (userAnswer && userAnswer.text) || "").trim();
    const imageData = (userAnswer && userAnswer.imageData) || null;
    if (!rawText && !imageData) return localResult;

    try {
      const promptText = `你是一位資深香港中學中國語文科教師，正在批改中二學生的上學期期考溫習題（涵蓋《楊修之死》《在風中》《愛蓮說》）。繁體與簡體中文均可接受。
題目（滿分 ${q.marks} 分）：${q.prompt}
評分參考：${q.modelAnswer}
學生文字答案：${rawText || "（見附圖手寫答案，請先辨識圖片中的手寫文字再批改）"}

請嚴格按評分參考給分，並只回傳 JSON（不要加 markdown 標記）：
{
  "transcribedText": "如附有圖片請寫出辨識到的手寫文字，否則重複學生文字答案",
  "earned": 0到${q.marks}之間的整數,
  "praise": "一句溫暖具鼓勵性的香港老師評語",
  "strengths": ["得分重點1", "得分重點2"],
  "improvements": ["有待改善之處1"]
}`;

      const parts = [{ text: promptText }];
      if (imageData && imageData.startsWith("data:image/")) {
        const [meta, b64] = imageData.split(",");
        const mimeMatch = meta.match(/data:(image\/[^;]+);/);
        parts.push({ inline_data: { mime_type: mimeMatch ? mimeMatch[1] : "image/jpeg", data: b64 } });
      }

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ parts }] }) }
      );
      if (!resp.ok) return localResult;
      const data = await resp.json();
      const textOut = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const jsonMatch = textOut.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return localResult;
      const parsed = JSON.parse(jsonMatch[0]);
      const aiEarned = Math.max(0, Math.min(q.marks, Math.round(Number(parsed.earned) || 0)));
      return {
        ...localResult,
        earned: aiEarned,
        isFull: aiEarned >= q.marks,
        isPartial: aiEarned > 0 && aiEarned < q.marks,
        praise: parsed.praise || localResult.praise,
        strengths: Array.isArray(parsed.strengths) && parsed.strengths.length ? parsed.strengths : localResult.strengths,
        improvements: Array.isArray(parsed.improvements) ? parsed.improvements : localResult.improvements,
        userAnswerText: parsed.transcribedText || localResult.userAnswerText,
        gradedBy: "ai"
      };
    } catch (err) {
      return localResult;
    }
  }

  return {
    normalizeText,
    shuffle,
    getAllQuestions,
    instantiateQuestion,
    getQuestionsForPractice,
    buildCrossLessonExam,
    buildBlitzDeck,
    gradeQuestionLocal,
    gradeWithOptionalAI
  };
})();
