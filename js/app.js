/**
 * 強心法 之 強攻初二上考 by YK CHO — v3 安全零洩漏主程式控制器
 * 升級規格：
 *   1. 前端零洩漏（無學生名單、無電郵、無管理員密碼、無完整題庫明文）；完整題庫憑 6 小時 Token 動態載入記憶體。
 *   2. 書法「強」字專屬金徽 + 首頁「學生／訪客」雙主卡 + 下方精簡「老師管理後台」。
 *   3. 公開排行榜全面去識別化（只顯示自訂暱稱或遮罩名＋班別）；學生登入自動重載全部歷史紀錄、功名段位與勳章。
 *   4. 60 秒極速強攻賽全面加入護榜防盲撳機制（0.8 秒讀題鎖、答錯鎖 2.5 秒扣 3 秒、三面軍令錯 3 題收兵、≥70% 且答對 ≥3 題才入榜、每日戰功最多計前 3 場）。
 *   5. 老師及超級管理員後台完整賦權：可查閱實名「榮譽金榜＆班際榜」、全級學生「榮譽獎章總覽」（姓名、班別、獎項、徽章齊全）、異常紀錄「⚠️ 疑異常」標示與刪除，以及一鍵清除不當暱稱。
 */
(function () {
  const state = {
    view: "home", // home | student_login | teacher_gate | student_hub | study_tools | lesson_modes | quiz | blitz | quiz_summary | teacher_dash
    user: null,
    hubTab: "lessons", // lessons | leaderboard | badges | history
    lbScope: "all", // all | class | exam | blitz
    currentLessonId: null,
    studyTab: "structure",
    vocabFlashMode: false,
    flippedCards: new Set(),

    quiz: null,
    blitz: null,

    teacherTab: "records", // records | real_boards | honors | students | teachers | settings
    teacherBoardScope: "all", // all | class | exam | blitz
    honorFilterClass: "all",
    honorFilterQuery: "",
    filters: { year: "all", className: "all", lessonId: "all", suspiciousOnly: false, query: "" }
  };

  let timerInterval = null;
  let blitzLockTimer = null;
  let speechRec = null;
  let isRecording = false;
  let speechLang = "zh-HK";

  const root = document.getElementById("appRoot");
  const topBar = document.getElementById("topBar");
  const userBadge = document.getElementById("userBadge");
  const userRankPill = document.getElementById("userRankPill");
  const topSyncBtn = document.getElementById("topSyncBtn");
  const topHomeBtn = document.getElementById("topHomeBtn");
  const topBrandBtn = document.getElementById("topBrandBtn");

  // ---- 工具函式 ----
  function esc(str) {
    return String(str === undefined || str === null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.add("hidden"), 3000);
  }

  function showModal({ icon = "⚠️", title, bodyHtml, actions }) {
    const overlay = document.getElementById("modalOverlay");
    document.getElementById("modalIcon").textContent = icon;
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalBody").innerHTML = bodyHtml;
    const actEl = document.getElementById("modalActions");
    actEl.innerHTML = "";
    actions.forEach(a => {
      const btn = document.createElement("button");
      btn.className = a.className || "btn btn-soft";
      btn.textContent = a.label;
      btn.onclick = () => {
        if (a.close !== false) closeModal();
        if (a.onClick) a.onClick();
      };
      actEl.appendChild(btn);
    });
    overlay.classList.remove("hidden");
  }

  function closeModal() {
    document.getElementById("modalOverlay").classList.add("hidden");
  }

  function stopTimersAndSpeech() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
    if (blitzLockTimer) { clearTimeout(blitzLockTimer); blitzLockTimer = null; }
    if (speechRec && isRecording) { try { speechRec.stop(); } catch (e) {} isRecording = false; }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function getLessonById(id) {
    return window.APP_CONFIG.lessons.find(l => l.id === id) || null;
  }

  function getBadgeById(id) {
    return window.APP_CONFIG.badges.find(b => b.id === id) || null;
  }

  // ---- 過關金箔慶祝特效 ----
  function launchConfetti() {
    const canvas = document.getElementById("confettiCanvas");
    if (!canvas) return;
    canvas.classList.remove("hidden");
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#f5c842", "#fbbf24", "#10b981", "#6366f1", "#f43f5e", "#38bdf8"];
    const pieces = Array.from({ length: 85 }, () => ({
      x: Math.random() * canvas.width, y: -20 - Math.random() * 140,
      w: 7 + Math.random() * 6, h: 10 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: (Math.random() - 0.5) * 3.5, vy: 2.5 + Math.random() * 4.5,
      rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.2
    }));
    let frames = 0;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      frames++;
      if (frames < 115) requestAnimationFrame(tick);
      else { ctx.clearRect(0, 0, canvas.width, canvas.height); canvas.classList.add("hidden"); }
    }
    requestAnimationFrame(tick);
  }

  function navigate(view) {
    stopTimersAndSpeech();
    state.view = view;
    window.scrollTo({ top: 0, behavior: "smooth" });
    render();
  }

  function confirmExitSession(targetAction) {
    showModal({
      icon: "🛑",
      title: "確定要中途退出嗎？",
      bodyHtml: "<p style='text-align:center;margin:0;'>你正在進行闖關或極速挑戰，現在離開將不會儲存本次未完成的進度與積分。</p>",
      actions: [
        { label: "確認退出", className: "btn btn-crimson", onClick: () => { state.quiz = null; state.blitz = null; targetAction(); } },
        { label: "繼續挑戰", className: "btn btn-primary" }
      ]
    });
  }

  function isInActiveChallenge() {
    return (state.view === "quiz" && state.quiz && !state.quiz.finished) ||
           (state.view === "blitz" && state.blitz && !state.blitz.finished);
  }

  function doLogout() {
    window.STORAGE.clearSession();
    state.user = null;
    state.quiz = null;
    state.blitz = null;
    navigate("home");
  }

  topHomeBtn.onclick = () => {
    if (isInActiveChallenge()) confirmExitSession(doLogout);
    else doLogout();
  };

  topBrandBtn.onclick = () => {
    if (!state.user) return navigate("home");
    if (isInActiveChallenge()) confirmExitSession(() => navigate("student_hub"));
    else if (state.user.role === "student" || state.user.role === "guest") navigate("student_hub");
    else navigate("teacher_dash");
  };

  topSyncBtn.onclick = async () => {
    showToast("正在重新整理雲端資料…");
    let res;
    if (state.user && (state.user.role === "super_admin" || state.user.role === "teacher")) {
      res = await window.STORAGE.fetchAdminData();
    } else {
      res = await window.STORAGE.fetchLeaderboards();
    }
    if (res && res.ok) { showToast("✅ 已更新最新雲端排行榜與資料！"); render(); }
    else showToast("同步提示：" + ((res && res.error) || "請稍後重試"));
  };

  function updateTopBar() {
    if (state.view === "home") { topBar.classList.add("hidden"); return; }
    topBar.classList.remove("hidden");
    topSyncBtn.classList.toggle("hidden", !window.STORAGE.getSettings().cloudApiUrl);
    userRankPill.classList.add("hidden");

    if (!state.user) {
      userBadge.textContent = "請選擇登入身份";
    } else if (state.user.role === "student") {
      userBadge.textContent = `🎓 ${state.user.className} ${state.user.displayName || state.user.maskedName}`;
      const rankInfo = window.STORAGE.getRankInfo(window.STORAGE.getMyXp());
      userRankPill.textContent = `${rankInfo.current.icon} ${rankInfo.current.title}`;
      userRankPill.classList.remove("hidden");
    } else if (state.user.role === "guest") {
      userBadge.textContent = "🧭 訪客即時試玩";
    } else if (state.user.role === "super_admin") {
      userBadge.textContent = "👑 超級管理員 YK CHO";
    } else if (state.user.role === "teacher") {
      userBadge.textContent = `👩‍🏫 ${state.user.name}`;
    }
  }

  // =========================================================================
  // 第 1 層：玄靛鎏金首頁（書法「強」字金徽 + 雙主卡「學生／訪客」+ 下方縮小「老師管理後台」）
  // =========================================================================
  function renderHome() {
    root.innerHTML = `
      <div class="home-wrap">
        <section class="home-hero">
          <div class="crest-large-calligraphy"><img src="./icons/crest-qiang-gold.png?v=3" alt="強" /></div>
          <div class="home-kicker">⚔️ 中二上學期期考 ・ 龍門金榜溫習殿</div>
          <h1 class="home-title">強心法 <span class="accent">之</span> 強攻初二上考</h1>
          <div class="home-author">by YK CHO</div>

          <div class="home-lesson-pills">
            <span class="home-lesson-pill">⚔️ 單元一《楊修之死》</span>
            <span class="home-lesson-pill">🌪️ 單元二《在風中》</span>
            <span class="home-lesson-pill">🪷 單元三《愛蓮說》</span>
          </div>

          <div class="home-intro">
            <p><strong>🎯 強攻宗旨：</strong>專為香港中二同學設計的遊戲化期考特訓平台！100% 緊貼校本語譯、課後練習與進階增潤重點，配合<strong>科舉功名晉升</strong>、<strong>10 枚榮譽勳章</strong>、<strong>連勝火焰 Combo</strong>與<strong>護榜 60 秒極速強攻賽</strong>，讓溫習變得過癮又有榮譽感！</p>
            <p><strong>🔒 私隱及安全保護：</strong>學生名單與完整校本題庫全程加密存於雲端後端；公開排行榜全面去識別化（只顯示自訂暱稱或遮罩名＋班別），絕不公開全名與電郵。</p>
          </div>

          <div class="role-grid-two">
            <button class="role-card student-card" id="btnRoleStudent">
              <span class="role-emoji">🎓</span>
              <h2 class="role-name">學生登入</h2>
              <p class="role-desc">選年份、班別與班號（遮罩保護）＋輸入 5 位密碼<br/>解鎖 88 題完整題庫・自訂暱稱・重載舊戰績登金榜</p>
              <span class="role-cta-pill">踏上龍門金榜 ➔</span>
            </button>

            <button class="role-card guest-card" id="btnRoleGuest">
              <span class="role-emoji">🧭</span>
              <h2 class="role-name">訪客試玩</h2>
              <p class="role-desc">免填個人資料・一鍵立即體驗<br/>體驗五合一溫習工具與精選示範題（不寫入後台）</p>
              <span class="role-cta-pill">立即免費體驗 ➔</span>
            </button>
          </div>

          <div class="home-teacher-footer">
            <button id="btnRoleTeacher" class="btn-teacher-subtle">🔐 老師管理後台</button>
          </div>
        </section>
      </div>
    `;

    document.getElementById("btnRoleStudent").onclick = () => navigate("student_login");
    document.getElementById("btnRoleTeacher").onclick = () => navigate("teacher_gate");
    document.getElementById("btnRoleGuest").onclick = () => {
      window.STORAGE.clearSession();
      state.user = {
        role: "guest", name: "訪客", maskedName: "訪客", displayName: "訪客",
        nickname: "", anonId: "guest", year: "訪客", className: "訪客", classNo: "-"
      };
      state.hubTab = "lessons";
      window.STORAGE.fetchLeaderboards().then(() => { if (state.view === "student_hub") render(); });
      showToast("歡迎進入訪客試玩模式！已載入五合一溫習工具與精選示範題。");
      navigate("student_hub");
    };
  }

  // ---- 自訂排行榜暱稱彈窗 ----
  function openNicknameModal(isFirstTime) {
    if (!state.user || state.user.role !== "student") return;
    const curNick = state.user.nickname || "";
    showModal({
      icon: "🏷️",
      title: isFirstTime ? "設定你的龍門金榜專屬暱稱" : "修改我的排行榜暱稱",
      bodyHtml: `
        <p style="font-size:13.5px;color:var(--ink-muted);margin:0 0 10px;line-height:1.55;">
          為保障同學私隱，公開排行榜<strong>不會顯示全名與電郵</strong>，只顯示你自訂的暱稱（未設定者顯示遮罩名 <strong>${esc(state.user.maskedName)}</strong>）及班別。請輸入文明、易認的暱稱（最多 12 字）：
        </p>
        <input id="nickModalInput" type="text" maxlength="12" class="form-input" placeholder="例如：強心小狀元 / Leo" value="${esc(curNick)}" />
      `,
      actions: [
        { label: isFirstTime ? "暫時用遮罩名" : "取消", className: "btn btn-soft" },
        {
          label: "儲存暱稱 ✓", className: "btn btn-gold", close: false,
          onClick: async () => {
            const val = (document.getElementById("nickModalInput").value || "").trim();
            const res = await window.STORAGE.updateNickname(val);
            if (res && res.ok) {
              state.user.nickname = res.nickname || "";
              state.user.displayName = res.displayName || state.user.maskedName;
              closeModal();
              showToast(res.nickname ? `✅ 排行榜暱稱已更新為「${res.nickname}」！` : "已回復使用遮罩名顯示。");
              render();
            } else {
              showToast("❌ 更新失敗：" + ((res && res.error) || "請稍後重試"));
            }
          }
        }
      ]
    });
  }

  // =========================================================================
  // 第 2 層（學生安全登入：後端查遮罩名 + 後端核對 5 位密碼 + 10 分鐘限頻 + 載入完整題庫＆歷史紀錄）
  // =========================================================================
  function renderStudentLogin() {
    const meta = window.STORAGE.getPublicMeta();
    const years = meta.years || ["2026-2027"];
    const classes = meta.classes || ["2H", "2M", "2S", "2T"];

    root.innerHTML = `
      <div class="card card-narrow">
        <div class="section-header">
          <div>
            <h2 class="page-title">🎓 學生安全登榜入口</h2>
            <p class="page-subtitle">輸入年份、班別及班號核對遮罩姓名後，再輸入 5 位數字密碼於雲端安全驗證。</p>
          </div>
          <button class="btn btn-soft btn-sm" id="btnBackHome">← 返回首頁</button>
        </div>

        <div class="form-row-3">
          <div class="form-group">
            <label class="form-label" for="stuYear">就讀年份</label>
            <select id="stuYear" class="form-select">
              ${years.map(y => `<option value="${esc(y)}">${esc(y)}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="stuClass">班別</label>
            <select id="stuClass" class="form-select">
              ${classes.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="stuNo">班號</label>
            <input id="stuNo" type="number" min="1" max="60" class="form-input" placeholder="例如：1" />
          </div>
        </div>

        <div id="stuPreview" class="student-preview-box">
          <span>🔒 為保障私隱，系統核對學號時只會顯示遮罩名（如 XX翹）。請輸入班號。</span>
        </div>

        <div id="stuPwdWrap" class="form-group" style="background:#f8fafc;border:1.5px solid var(--border);border-radius:12px;padding:14px;margin-bottom:14px;">
          <label class="form-label" for="stuPwd" style="margin-bottom:6px;">🔐 個人登入密碼（5 位數字・雲端核實）</label>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="flex:1;min-width:170px;display:flex;gap:6px;">
              <input id="stuPwd" type="password" inputmode="numeric" maxlength="5" autocomplete="off" class="form-input" placeholder="輸入 5 位密碼" style="letter-spacing:0.15em;font-weight:800;" />
              <button type="button" id="btnToggleStuPwd" class="btn btn-soft btn-sm" title="顯示／隱藏密碼">👁️</button>
            </div>
            <div style="flex:1.3;min-width:200px;font-size:12.5px;color:var(--ink-muted);line-height:1.45;">
              💡 <strong>密碼提示：</strong>學校電郵入學年份（如 <code>2024</code> / <code>2025</code> / <code>2026</code>）之後的 <strong>5 個數字</strong><br/>（10 分鐘內最多嘗試 10 次）
            </div>
          </div>
          <div id="stuPwdMsg" style="font-size:13px;font-weight:800;margin-top:8px;min-height:18px;"></div>
        </div>

        <button id="btnStuEnter" class="btn btn-gold btn-block">驗證密碼・解鎖題庫並重載戰績 ➔</button>
      </div>
    `;

    const yearEl = document.getElementById("stuYear");
    const classEl = document.getElementById("stuClass");
    const noEl = document.getElementById("stuNo");
    const previewEl = document.getElementById("stuPreview");
    const pwdEl = document.getElementById("stuPwd");
    const pwdMsg = document.getElementById("stuPwdMsg");
    const enterBtn = document.getElementById("btnStuEnter");
    let lookupTimer = null;

    async function doLookup() {
      const n = noEl.value.trim();
      if (!n) {
        previewEl.className = "student-preview-box";
        previewEl.innerHTML = "<span>🔒 請輸入班號以核實遮罩姓名。</span>";
        return;
      }
      previewEl.className = "student-preview-box";
      previewEl.innerHTML = "<span>🔎 正在雲端安全核對學號…</span>";
      const res = await window.STORAGE.lookupStudent(yearEl.value, classEl.value, n);
      if (noEl.value.trim() !== n) return;
      if (res && res.ok) {
        previewEl.className = "student-preview-box found";
        previewEl.innerHTML = `<span>✅ 已核對學號：<strong>${esc(res.maskedName)}</strong>（${esc(yearEl.value)} ${esc(classEl.value)} ${esc(n)}號）— 請輸入 5 位密碼登入</span>`;
      } else {
        previewEl.className = "student-preview-box not-found";
        previewEl.innerHTML = `<span>❌ ${esc((res && res.error) || "找不到該學號紀錄，請核對班別與班號。")}</span>`;
      }
    }

    const scheduleLookup = () => { clearTimeout(lookupTimer); lookupTimer = setTimeout(doLookup, 260); };
    yearEl.onchange = doLookup;
    classEl.onchange = doLookup;
    noEl.oninput = scheduleLookup;
    noEl.onkeydown = e => { if (e.key === "Enter") pwdEl.focus(); };
    document.getElementById("btnToggleStuPwd").onclick = () => { pwdEl.type = pwdEl.type === "password" ? "text" : "password"; };
    document.getElementById("btnBackHome").onclick = () => navigate("home");

    async function handleLogin() {
      const n = noEl.value.trim();
      const pin5 = pwdEl.value.trim();
      if (!n) { pwdMsg.style.color = "var(--crimson)"; pwdMsg.textContent = "請先輸入班號！"; return; }
      if (pin5.length < 4) { pwdMsg.style.color = "var(--crimson)"; pwdMsg.textContent = "請輸入完整的 5 位數字密碼！"; return; }
      enterBtn.disabled = true;
      enterBtn.textContent = "🔐 雲端驗證並載入專屬題庫與舊戰績…";
      pwdMsg.textContent = "";
      const res = await window.STORAGE.studentLogin(yearEl.value, classEl.value, n, pin5);
      enterBtn.disabled = false;
      enterBtn.textContent = "驗證密碼・解鎖題庫並重載戰績 ➔";
      if (res && res.ok) {
        state.user = res.user;
        state.hubTab = "lessons";
        const qLen = Array.isArray(res.questions) ? res.questions.length : 0;
        const rLen = Array.isArray(res.myRecords) ? res.myRecords.length : 0;
        showToast(`✅ 歡迎 ${res.user.displayName}！已解鎖 ${qLen} 題完整題庫並重載 ${rLen} 筆歷史紀錄！`);
        navigate("student_hub");
        if (!res.user.nickname) {
          setTimeout(() => openNicknameModal(true), 450);
        }
      } else {
        pwdMsg.style.color = "var(--crimson)";
        pwdMsg.textContent = "❌ " + ((res && res.error) || "登入失敗，請重試。");
      }
    }

    enterBtn.onclick = handleLogin;
    pwdEl.onkeydown = e => { if (e.key === "Enter") handleLogin(); };
    setTimeout(() => noEl.focus(), 60);
  }

  // =========================================================================
  // 第 2 層（老師安全專區：超級管理員強制後端密碼 + 一般老師後端電郵核實）
  // =========================================================================
  function renderTeacherGate() {
    root.innerHTML = `
      <div class="card card-narrow" style="max-width:700px;">
        <div class="section-header">
          <div>
            <h2 class="page-title">🔐 老師與超級管理員專區</h2>
            <p class="page-subtitle">登入後可查閱全級實名成績、實名金榜＆班際榜、全級榮譽獎章、異常快答標示及名單管理。</p>
          </div>
          <button class="btn btn-soft btn-sm" id="btnBackHome">← 返回首頁</button>
        </div>

        <div class="form-row-2" style="gap:16px;">
          <div class="role-card teacher-card" style="text-align:left;cursor:default;">
            <span class="role-emoji">👑</span>
            <h3 class="role-name">超級管理員</h3>
            <p class="role-desc" style="margin-bottom:10px;">完整最高權限：實名金榜、全級獎章、刪除異常紀錄、清除不當暱稱、增刪學生與老師及變更後端管理員密碼。</p>
            <div class="form-group" style="margin-bottom:8px;">
              <input id="adminPinInput" type="password" class="form-input" placeholder="輸入超級管理員密碼（後端加密驗證）" style="padding:8px 10px;font-size:14px;" />
            </div>
            <button id="btnSuperAdmin" class="btn btn-gold btn-sm btn-block">驗證密碼並進入後台 ➔</button>
          </div>

          <div class="role-card student-card" style="text-align:left;cursor:default;">
            <span class="role-emoji">👩‍🏫</span>
            <h3 class="role-name">一般老師（已授權）</h3>
            <p class="role-desc" style="margin-bottom:10px;">經超級管理員登記電郵後，可檢視全級實名成績、實名金榜＆班際榜、全級獎章一覽、清除不當暱稱、匯出報表及新增學生。</p>
            <div class="form-group" style="margin-bottom:8px;">
              <input id="teacherEmailInput" type="email" class="form-input" placeholder="輸入已登記的老師電郵" style="padding:8px 10px;font-size:14px;" />
            </div>
            <button id="btnGeneralTeacher" class="btn btn-primary btn-sm btn-block">一般老師安全登入 ➔</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("btnBackHome").onclick = () => navigate("home");

    const doAdminLogin = async () => {
      const pin = (document.getElementById("adminPinInput").value || "").trim();
      if (!pin) return showToast("請輸入超級管理員密碼！");
      const btn = document.getElementById("btnSuperAdmin");
      btn.disabled = true; btn.textContent = "🔐 雲端驗證中…";
      const res = await window.STORAGE.adminLogin(pin);
      btn.disabled = false; btn.textContent = "驗證密碼並進入後台 ➔";
      if (res && res.ok) {
        state.user = res.user;
        state.teacherTab = "records";
        showToast("👑 歡迎超級管理員！已載入全級實名資料與獎章總覽。");
        navigate("teacher_dash");
      } else {
        showToast("❌ " + ((res && res.error) || "密碼錯誤或連線失敗"));
      }
    };
    document.getElementById("btnSuperAdmin").onclick = doAdminLogin;
    document.getElementById("adminPinInput").onkeydown = e => { if (e.key === "Enter") doAdminLogin(); };

    const doTeacherLogin = async () => {
      const email = (document.getElementById("teacherEmailInput").value || "").trim().toLowerCase();
      if (!email) return showToast("請先輸入已登記的老師電郵！");
      const btn = document.getElementById("btnGeneralTeacher");
      btn.disabled = true; btn.textContent = "🔐 雲端核對名單中…";
      const res = await window.STORAGE.teacherLogin(email);
      btn.disabled = false; btn.textContent = "一般老師安全登入 ➔";
      if (res && res.ok) {
        state.user = res.user;
        state.teacherTab = "records";
        showToast(`👩‍🏫 歡迎 ${res.user.name}！已載入全級實名成績、金榜與獎章資料。`);
        navigate("teacher_dash");
      } else {
        showToast("❌ " + ((res && res.error) || "此電郵尚未登記"));
      }
    };
    document.getElementById("btnGeneralTeacher").onclick = doTeacherLogin;
    document.getElementById("teacherEmailInput").onkeydown = e => { if (e.key === "Enter") doTeacherLogin(); };
  }

  // =========================================================================
  // 第 2 層（學生／訪客大廳）：功名段位 + 自訂暱稱 + 去識別化金榜 + 勳章牆
  // =========================================================================
  function renderStudentHub() {
    const isGuest = state.user.role === "guest";
    const myRecords = isGuest ? [] : window.STORAGE.getMyRecords();
    const myXp = isGuest ? 0 : window.STORAGE.getMyXp();
    const rankInfo = window.STORAGE.getRankInfo(myXp);
    const myBadges = isGuest ? window.APP_CONFIG.badges.map(b => ({ ...b, unlocked: false })) : window.STORAGE.getMyBadgesList();
    const unlockedCount = myBadges.filter(b => b.unlocked).length;
    const boards = window.STORAGE.getLeaderboards();
    const myRankIdx = !isGuest ? (boards.all || []).findIndex(x => x.anonId === state.user.anonId) : -1;
    const blitzToday = isGuest ? 0 : window.STORAGE.getBlitzTodayCount();

    const bestPctFor = (lid) => {
      const sub = myRecords.filter(r => r.lessonId === lid);
      return sub.length ? Math.max(...sub.map(r => Number(r.percentage || 0))) : null;
    };

    let tabBody = "";

    if (state.hubTab === "lessons") {
      tabBody = `
        <div class="arena-grid">
          <div class="exam-banner">
            <div>
              <h2>🏆 100 分跨課綜合模擬考</h2>
              <p>${isGuest ? "訪客模式為精選示範題；請以本校學生身份登入以解鎖完整 88 題 100 分實戰模擬考！" : "隨機抽題均衡覆蓋《楊修之死》《在風中》《愛蓮說》三大篇章，題序選項全面洗牌，檢驗期考實戰力！"}</p>
              <div class="exam-pill-row">
                <span class="exam-pill">⏱️ 30 分鐘</span>
                <span class="exam-pill">💯 ${isGuest ? "示範體驗" : "嚴格 100 分"}</span>
                <span class="exam-pill">👑 1.25× 功名積分</span>
              </div>
            </div>
            <button id="btnStartCrossExam" class="btn btn-gold" style="padding:12px 20px;font-size:15.5px;">${isGuest ? "體驗跨課示範題 ➔" : "立即挑戰 100 分模擬考 ➔"}</button>
          </div>

          <div class="blitz-banner">
            <div>
              <h2>⚡ 60 秒極速強攻賽（護榜版）</h2>
              <p>0.8 秒讀題鎖・答錯鎖 2.5 秒扣 3 秒・三面軍令（錯 3 題收兵）！準確率 ≥ 70% 且答對 ≥ 3 題入榜。</p>
              <div class="exam-pill-row">
                <span class="exam-pill">🚩 三面軍令</span>
                <span class="exam-pill">🛡️ 防盲撳護榜</span>
                ${!isGuest ? `<span class="exam-pill">🔥 今日計戰功：${Math.min(3, blitzToday)} / 3 場</span>` : `<span class="exam-pill">⚡ 示範體驗</span>`}
              </div>
            </div>
            <button id="btnStartBlitz" class="btn btn-primary" style="background:#0c1228;color:#f5c842;padding:12px 20px;font-size:15.5px;">⚡ 馬上開打 60 秒快攻 ➔</button>
          </div>
        </div>

        <h3 style="margin:0 0 12px;font-family:'Noto Serif TC',serif;color:var(--indigo-900);font-size:19px;">📚 選擇初二指定篇章（先讀五合一溫習工具，再闖關奪勳章）</h3>
        <div class="lessons-grid">
          ${window.APP_CONFIG.lessons.map(lesson => {
            const best = bestPctFor(lesson.id);
            const qCount = window.GRADING_ENGINE.getAllQuestions().filter(q => q.lessonId === lesson.id).length;
            return `
              <div class="lesson-card" style="border-top-color:${lesson.badgeColor};">
                <div>
                  <div class="lesson-top">
                    <span class="tag" style="background:${lesson.accentSoft};color:${lesson.badgeColor};">${esc(lesson.unit)}・${esc(lesson.type)}</span>
                    <span class="lesson-icon">${lesson.icon}</span>
                  </div>
                  <h3 class="lesson-title">《${esc(lesson.title)}》</h3>
                  <p class="lesson-author">作者：${esc(lesson.author)} ｜ ${esc(lesson.chaptersTag)}</p>
                  <p class="lesson-theme">${esc(lesson.theme)}</p>
                </div>
                <div>
                  <div class="lesson-progress-row" style="margin-bottom:10px;">
                    <span>📝 ${isGuest ? "示範題" : "校本題庫"}：${qCount} 題</span>
                    <span style="color:${best !== null && best >= 85 ? "var(--jade)" : "var(--indigo-700)"};">
                      ${best !== null ? `最高紀錄：${best}% ${best >= 85 ? "🏅" : ""}` : "尚未挑戰"}
                    </span>
                  </div>
                  <div class="lesson-actions">
                    <button class="btn btn-outline btn-sm btn-study" data-id="${lesson.id}">📖 溫習工具</button>
                    <button class="btn btn-primary btn-sm btn-practice" data-id="${lesson.id}">🎮 開始闖關</button>
                  </div>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    } else if (state.hubTab === "leaderboard") {
      tabBody = renderDeidentifiedLeaderboardsSection(boards, isGuest ? "" : state.user.anonId);
    } else if (state.hubTab === "badges") {
      tabBody = `
        <div class="card">
          <div class="section-header">
            <div>
              <h3 class="page-title" style="font-size:20px;">🏅 個人榮譽勳章牆（已解鎖 ${unlockedCount} / ${myBadges.length} 枚）</h3>
              <p class="page-subtitle">每完成一項里程碑即點亮對應金色勳章，向「三篇制霸」與「滿分神筆」進發！</p>
            </div>
          </div>
          ${isGuest ? `<div class="hint-panel">🧭 訪客模式僅作預覽；以本校學生身份登入即可永久保存並點亮全部 10 枚榮譽勳章！</div>` : ""}
          <div class="badge-grid">
            ${myBadges.map(b => `
              <div class="badge-card ${b.unlocked ? "unlocked" : "locked"}">
                <div class="badge-icon">${b.icon}</div>
                <div class="badge-name">${esc(b.name)}</div>
                <div class="badge-desc">${esc(b.desc)}</div>
                <div style="margin-top:8px;"><span class="tag ${b.unlocked ? "tag-gold" : ""}">${b.unlocked ? "✅ 已解鎖" : "🔒 未解鎖"}</span></div>
              </div>
            `).join("")}
          </div>
        </div>
      `;
    } else {
      tabBody = `
        <div class="card">
          <h3 class="page-title" style="font-size:20px;margin-bottom:12px;">📊 我的雲端歷史戰績（共 ${myRecords.length} 場）</h3>
          ${myRecords.length === 0 ? `<p style="text-align:center;color:var(--ink-muted);padding:24px 0;">尚未有挑戰紀錄，立即挑選一篇課文或挑戰 60 秒極速賽吧！</p>` : `
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>時間</th><th>篇章／項目</th><th>模式</th><th>得分</th><th>準確率</th><th>最高連勝</th><th>用時</th></tr></thead>
                <tbody>
                  ${myRecords.map(r => `
                    <tr>
                      <td>${esc(r.timestamp)}</td>
                      <td><strong>${esc(r.lessonTitle)}</strong></td>
                      <td>${esc(r.modeLabel)}</td>
                      <td><strong>${r.score} / ${r.maxScore}</strong></td>
                      <td>${r.percentage}%</td>
                      <td>${r.maxStreak ? `🔥 ${r.maxStreak}` : "-"}</td>
                      <td>${formatTime(r.durationSec || 0)}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          `}
        </div>
      `;
    }

    root.innerHTML = `
      ${isGuest ? `
        <div class="hint-panel" style="margin-bottom:16px;">
          🧭 <strong>訪客即時試玩模式</strong>：你可自由體驗三篇完整五合一溫習工具及 6 題精選示範題；<strong>完整 88 題校本題庫、功名段位與登榜功能</strong>需以本校學生身份登入解鎖。
        </div>
      ` : `
        <div class="rank-banner">
          <div class="rank-identity">
            <div class="rank-emblem">${rankInfo.current.icon}</div>
            <div style="flex:1;min-width:0;">
              <div class="rank-title-row">
                <span class="rank-name-big">${esc(state.user.displayName || state.user.maskedName)}</span>
                <span class="rank-badge-gold">${rankInfo.current.icon} ${esc(rankInfo.current.title)}</span>
                <button id="btnEditNickname" class="btn-ghost-sm" style="padding:3px 10px;font-size:12px;">🏷️ ${state.user.nickname ? "修改暱稱" : "設定暱稱"}</button>
              </div>
              <div class="rank-desc-line">${esc(state.user.className)} ・ ${esc(rankInfo.current.desc)}</div>
              <div class="xp-bar-wrap"><div class="xp-bar-fill" style="width:${rankInfo.progressPct}%;"></div></div>
              <div class="xp-meta-row">
                <span>功名積分：${myXp} XP</span>
                <span>${rankInfo.next ? `距晉升「${rankInfo.next.title}」尚差 ${Math.max(0, rankInfo.next.minXp - myXp)} 分` : "👑 已登頂最高段位！"}</span>
              </div>
            </div>
          </div>

          <div class="rank-mini-stats">
            <div class="rank-mini-box">
              <div class="val">${myRankIdx >= 0 ? `#${myRankIdx + 1}` : "--"}</div>
              <div class="lbl">金榜名次</div>
            </div>
            <div class="rank-mini-box">
              <div class="val">${unlockedCount}/${myBadges.length}</div>
              <div class="lbl">榮譽勳章</div>
            </div>
            <div class="rank-mini-box">
              <div class="val">${myRecords.length}</div>
              <div class="lbl">已戰場次</div>
            </div>
          </div>
        </div>
      `}

      <div class="tabs">
        <button class="tab-btn ${state.hubTab === "lessons" ? "active" : ""}" data-tab="lessons">📖 篇章溫習與強攻</button>
        <button class="tab-btn ${state.hubTab === "leaderboard" ? "active" : ""}" data-tab="leaderboard">🏆 龍門金榜＆班際榜</button>
        <button class="tab-btn ${state.hubTab === "badges" ? "active" : ""}" data-tab="badges">🏅 榮譽勳章 (${unlockedCount}/10)</button>
        ${!isGuest ? `<button class="tab-btn ${state.hubTab === "history" ? "active" : ""}" data-tab="history">📊 我的戰績</button>` : ""}
      </div>

      ${tabBody}
    `;

    const nickBtn = document.getElementById("btnEditNickname");
    if (nickBtn) nickBtn.onclick = () => openNicknameModal(false);
    root.querySelectorAll(".tab-btn").forEach(btn => { btn.onclick = () => { state.hubTab = btn.dataset.tab; render(); }; });
    const examBtn = document.getElementById("btnStartCrossExam");
    if (examBtn) examBtn.onclick = () => startCrossLessonExam();
    const blitzBtn = document.getElementById("btnStartBlitz");
    if (blitzBtn) blitzBtn.onclick = () => startBlitzChallenge();

    root.querySelectorAll(".btn-study").forEach(btn => {
      btn.onclick = () => { state.currentLessonId = btn.dataset.id; state.studyTab = "structure"; state.flippedCards = new Set(); navigate("study_tools"); };
    });
    root.querySelectorAll(".btn-practice").forEach(btn => {
      btn.onclick = () => { state.currentLessonId = btn.dataset.id; navigate("lesson_modes"); };
    });
    root.querySelectorAll(".lb-scope-btn").forEach(btn => {
      btn.onclick = () => { state.lbScope = btn.dataset.scope; render(); };
    });
  }

  // ---- 去識別化公開排行榜元件（學生／訪客專用，絕不顯示全名或電郵） ----
  function renderDeidentifiedLeaderboardsSection(boards, myAnonId) {
    if (state.lbScope === "class") {
      const classList = boards.classes || [];
      const maxClassXp = classList.length ? Math.max(1, classList[0].totalXp) : 1;
      return `
        <div class="card">
          <div class="section-header">
            <div>
              <h3 class="page-title" style="font-size:20px;">⚔️ 班際龍虎爭霸榜（為班爭光！）</h3>
              <p class="page-subtitle">私隱保護模式：本班領袖只顯示自訂暱稱或遮罩名。</p>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn btn-sm btn-soft lb-scope-btn" data-scope="all">個人金榜</button>
              <button class="btn btn-sm btn-gold lb-scope-btn" data-scope="class">⚔️ 班際爭霸</button>
              <button class="btn btn-sm btn-soft lb-scope-btn" data-scope="exam">💯 100分榜</button>
              <button class="btn btn-sm btn-soft lb-scope-btn" data-scope="blitz">⚡ 60秒極速榜</button>
            </div>
          </div>
          ${classList.length === 0 ? `<p style="text-align:center;color:var(--ink-muted);padding:26px 0;">暫時未有班級上榜，快為你所屬班別打響頭炮！🚀</p>` : classList.map((c, idx) => {
            const medal = idx === 0 ? "🥇 霸主" : idx === 1 ? "🥈 亞軍" : idx === 2 ? "🥉 季軍" : `#${idx + 1}`;
            const barW = Math.max(8, Math.round((c.totalXp / maxClassXp) * 100));
            return `
              <div class="class-war-card">
                <div class="class-war-head">
                  <span style="font-size:17px;color:var(--indigo-950);">${medal} ｜ ${esc(c.className)} 班</span>
                  <span style="font-size:18px;color:var(--gold);">${c.totalXp} 總戰力分</span>
                </div>
                <div class="class-war-track"><div class="class-war-fill" style="width:${barW}%;"></div></div>
                <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12.8px;color:var(--ink-muted);margin-top:8px;">
                  <span>👥 參戰人數：<strong>${c.activeStudents} / ${c.totalStudents} 人（${c.participationPct}%）</strong> ｜ 完成 ${c.attempts} 場 ｜ 均準 ${c.avgPct}%</span>
                  <span>👑 本班領袖：<strong>${c.topStudent ? esc(c.topStudent.displayName) : "虛位以待"}</strong>${c.topStudent ? `（${c.topStudent.xp} 分）` : ""}</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    const list = state.lbScope === "exam" ? (boards.exam || []) : state.lbScope === "blitz" ? (boards.blitz || []) : (boards.all || []);
    const top3 = list.slice(0, 3);
    const scoreDisplay = (row) => state.lbScope === "exam"
      ? `${row.bestExamScore} / 100 分`
      : state.lbScope === "blitz"
        ? `${row.bestBlitzScore} 題（${row.bestBlitzPct}%）`
        : `${row.xp} 分`;

    return `
      <div class="card">
        <div class="section-header">
          <div>
            <h3 class="page-title" style="font-size:20px;">🏆 龍門金榜（去識別化私隱保護版）</h3>
            <p class="page-subtitle">只顯示自訂暱稱（或遮罩名）及班別，絕不公開學生全名與電郵；快答榜須 ≥70% 且答對 ≥3 題方入榜。</p>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-sm ${state.lbScope === "all" ? "btn-gold" : "btn-soft"} lb-scope-btn" data-scope="all">個人金榜</button>
            <button class="btn btn-sm btn-soft lb-scope-btn" data-scope="class">⚔️ 班際爭霸</button>
            <button class="btn btn-sm ${state.lbScope === "exam" ? "btn-gold" : "btn-soft"} lb-scope-btn" data-scope="exam">💯 100分榜</button>
            <button class="btn btn-sm ${state.lbScope === "blitz" ? "btn-gold" : "btn-soft"} lb-scope-btn" data-scope="blitz">⚡ 60秒極速榜</button>
          </div>
        </div>

        ${list.length === 0 ? `<p style="text-align:center;color:var(--ink-muted);padding:26px 0;">金榜虛位以待！馬上完成挑戰爭奪榜首！👑</p>` : `
          <div class="podium-grid">
            ${[1, 0, 2].map(idx => {
              const r = top3[idx];
              if (!r) return `<div></div>`;
              const cls = idx === 0 ? "gold" : idx === 1 ? "silver" : "bronze";
              const medal = idx === 0 ? "🥇 狀元位" : idx === 1 ? "🥈 榜眼位" : "🥉 探花位";
              return `
                <div class="podium-card ${cls}">
                  <div class="podium-medal">${medal}</div>
                  <div class="podium-name">${esc(r.displayName)}</div>
                  <div class="podium-meta">${esc(r.className)} 班 ・ ${r.rankIcon} ${esc(r.rankTitle)}</div>
                  <div class="podium-score">${scoreDisplay(r)}</div>
                  <div class="podium-meta">🏅 ${r.badgeCount}/10 勳章 ・ 均準 ${r.avgPct}%</div>
                </div>
              `;
            }).join("")}
          </div>

          <div>
            ${list.slice(0, 30).map((row, i) => {
              const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`;
              const isMe = myAnonId && row.anonId === myAnonId;
              return `
                <div class="rank-row" style="${isMe ? "background:var(--gold-light);border-radius:12px;" : ""}">
                  <div class="rank-medal">${medal}</div>
                  <div class="rank-info">
                    <div class="rank-name">
                      ${esc(row.displayName)}
                      <span class="tag tag-gold">${row.rankIcon} ${esc(row.rankTitle)}</span>
                      ${isMe ? "<span class='tag'>我</span>" : ""}
                    </div>
                    <div class="rank-sub">${esc(row.className)} 班 ・ 完成 ${row.attempts} 場 ・ 平均準確率 ${row.avgPct}% ・ 🏅 ${row.badgeCount} 枚勳章</div>
                  </div>
                  <div class="rank-xp">${scoreDisplay(row)}</div>
                </div>
              `;
            }).join("")}
          </div>
        `}
      </div>
    `;
  }

  // =========================================================================
  // 第 3 層（五合一溫習工具箱）
  // =========================================================================
  function renderStudyTools() {
    const lesson = getLessonById(state.currentLessonId);
    const tool = window.STUDY_TOOLS[state.currentLessonId];
    if (!lesson || !tool) return navigate("student_hub");

    let body = "";
    if (state.studyTab === "structure") {
      body = `
        <div class="fb-keypoint" style="margin-bottom:16px;"><strong>🎯 全文主旨（背誦重點）：</strong>${esc(tool.mainIdea)}</div>
        <div class="structure-flow">
          ${tool.structure.map((s, idx) => `
            <div class="structure-node" style="border-left-color:${lesson.badgeColor};">
              <div class="structure-node-head"><strong>${esc(s.part)}（${esc(s.paragraphs)}）</strong><span class="tag">${esc(s.timeTag)}</span></div>
              <p style="margin:4px 0 6px;font-size:14.5px;">${esc(s.summary)}</p>
              <div style="font-size:13px;color:var(--indigo-700);font-weight:800;">✍️ 寫作重點：${esc(s.technique)}</div>
            </div>
            ${idx < tool.structure.length - 1 ? `<div class="structure-arrow">⬇</div>` : ""}
          `).join("")}
        </div>
      `;
    } else if (state.studyTab === "concept") {
      body = `
        <div class="concept-center">${esc(tool.conceptMap.center)}</div>
        <div class="concept-grid">
          ${tool.conceptMap.branches.map(b => `
            <div class="concept-branch" style="border-top-color:${b.color};">
              <h4 style="color:${b.color};">● ${esc(b.title)}</h4>
              <ul>${b.items.map(it => `<li>${esc(it)}</li>`).join("")}</ul>
            </div>
          `).join("")}
        </div>
      `;
    } else if (state.studyTab === "analysis") {
      body = tool.analysisCharts.map(chart => `
        <div style="margin-bottom:20px;">
          <h4 style="margin:0 0 10px;color:var(--indigo-900);">📌 ${esc(chart.title)}</h4>
          <div class="table-wrap"><table class="data-table"><thead><tr>${chart.headers.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${chart.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
        </div>
      `).join("");
    } else if (state.studyTab === "parallel") {
      body = `
        <h4 style="margin:0 0 12px;color:var(--indigo-900);">${esc(tool.parallelTitle || "原文與語譯對照")}</h4>
        ${(tool.parallelText || []).map(item => `
          <div style="margin-bottom:14px;">
            <div style="font-weight:900;font-size:14px;color:var(--indigo-700);margin-bottom:6px;">📍 ${esc(item.label)}</div>
            <div class="parallel-card"><div class="parallel-classical">${esc(item.classical)}</div><div class="parallel-modern">${esc(item.modern)}</div></div>
          </div>
        `).join("")}
      `;
    } else {
      body = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <span style="font-size:14px;color:var(--ink-muted);">共 ${tool.vocabList.length} 個核心字詞／古漢語與修辭必考點</span>
          <button id="btnToggleVocabMode" class="btn btn-outline btn-sm">${state.vocabFlashMode ? "📋 切換回字詞總表" : "🃏 切換為翻卡自測模式"}</button>
        </div>
        ${state.vocabFlashMode ? `
          <div class="flashcard-grid">
            ${tool.vocabList.map((v, i) => {
              const flipped = state.flippedCards.has(i);
              return `
                <div class="flashcard ${flipped ? "flipped" : ""}" data-fc="${i}">
                  <div><span class="tag" style="margin-bottom:6px;">${esc(v.type)}</span><div class="fc-word">${esc(v.word)}</div></div>
                  ${flipped ? `<div><div class="fc-meaning">釋義：${esc(v.meaning)}</div><div class="fc-example">例：${esc(v.example)}</div></div>` : `<div class="fc-hint">👆 點擊翻開核對解釋與例句</div>`}
                </div>
              `;
            }).join("")}
          </div>
        ` : `
          <div class="table-wrap"><table class="data-table"><thead><tr><th>字詞／知識點</th><th>類別</th><th>重點解釋</th><th>課文／應用例子</th></tr></thead><tbody>
            ${tool.vocabList.map(v => `<tr><td><strong style="font-family:'Noto Serif TC',serif;font-size:16px;color:var(--indigo-900);">${esc(v.word)}</strong></td><td><span class="tag">${esc(v.type)}</span></td><td>${esc(v.meaning)}</td><td style="color:var(--ink-muted);">${esc(v.example)}</td></tr>`).join("")}
          </tbody></table></div>
        `}
      `;
    }

    root.innerHTML = `
      <div class="card">
        <div class="section-header">
          <div>
            <span class="tag" style="background:${lesson.accentSoft};color:${lesson.badgeColor};">${esc(lesson.unit)} ・ ${esc(lesson.author)}</span>
            <h2 class="page-title" style="margin-top:4px;">${lesson.icon} 《${esc(lesson.title)}》五合一溫習工具箱</h2>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-soft btn-sm" id="btnBackHub">← 返回大廳</button>
            <button class="btn btn-gold btn-sm" id="btnGoPractice">溫習完畢・去闖關 🎮</button>
          </div>
        </div>
        <div class="tabs">
          <button class="tab-btn ${state.studyTab === "structure" ? "active" : ""}" data-stab="structure">🏛️ 文章結構圖</button>
          <button class="tab-btn ${state.studyTab === "concept" ? "active" : ""}" data-stab="concept">🧠 概念圖</button>
          <button class="tab-btn ${state.studyTab === "analysis" ? "active" : ""}" data-stab="analysis">📊 內容分析圖</button>
          <button class="tab-btn ${state.studyTab === "parallel" ? "active" : ""}" data-stab="parallel">${lesson.id === "inwind" ? "🗺️ 步移路線圖" : "📜 原文語譯對照"}</button>
          <button class="tab-btn ${state.studyTab === "vocab" ? "active" : ""}" data-stab="vocab">📖 字詞表＆翻卡</button>
        </div>
        ${body}
      </div>
    `;

    document.getElementById("btnBackHub").onclick = () => navigate("student_hub");
    document.getElementById("btnGoPractice").onclick = () => navigate("lesson_modes");
    root.querySelectorAll("[data-stab]").forEach(btn => { btn.onclick = () => { state.studyTab = btn.dataset.stab; render(); }; });
    const toggleBtn = document.getElementById("btnToggleVocabMode");
    if (toggleBtn) toggleBtn.onclick = () => { state.vocabFlashMode = !state.vocabFlashMode; render(); };
    root.querySelectorAll("[data-fc]").forEach(card => {
      card.onclick = () => {
        const idx = Number(card.dataset.fc);
        if (state.flippedCards.has(idx)) state.flippedCards.delete(idx); else state.flippedCards.add(idx);
        render();
      };
    });
  }

  // =========================================================================
  // 第 3 層（單課練習模式選擇）
  // =========================================================================
  function renderLessonModes() {
    const lesson = getLessonById(state.currentLessonId);
    if (!lesson) return navigate("student_hub");
    const isGuest = state.user && state.user.role === "guest";
    const allInLesson = window.GRADING_ENGINE.getAllQuestions().filter(q => q.lessonId === lesson.id);
    const count = (cat, mode) => allInLesson.filter(q => (cat === "all" || q.category === cat) && (mode === "all" || q.mode === mode)).length;
    const btnHtml = (cat, mode, label, style = "btn-outline") => {
      const c = count(cat, mode);
      if (c === 0) return "";
      return `<button class="btn ${style} btn-sm start-mode-btn" data-cat="${cat}" data-mode="${mode}" data-label="${esc(label)}">${esc(label)}（${c}題）</button>`;
    };

    root.innerHTML = `
      <div class="card">
        <div class="section-header">
          <div>
            <span class="tag" style="background:${lesson.accentSoft};color:${lesson.badgeColor};">${esc(lesson.unit)} ・ ${esc(lesson.author)}</span>
            <h2 class="page-title" style="margin-top:4px;">🎮 《${esc(lesson.title)}》闖關模式選單</h2>
            <p class="page-subtitle">${isGuest ? "訪客模式提供精選示範題；請以本校學生帳號登入以解鎖全部題型及完整校本題庫！" : "每次開局均強制重新隨機排題與洗牌選項，連對滿分可觸發「🔥 連勝火焰 Combo」！"}</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-soft btn-sm" id="btnBackHub">← 返回大廳</button>
            <button class="btn btn-outline btn-sm" id="btnViewStudy">📖 先溫習工具</button>
          </div>
        </div>

        <div class="mode-section-grid">
          <div class="mode-box">
            <h4>🔤 一、詞解／古漢語／修辭</h4>
            <div class="mode-btn-list">
              ${btnHtml("vocab", "mc", "選擇模式")}
              ${btnHtml("vocab", "fill", "填充模式")}
              ${btnHtml("vocab", "match", "配對模式")}
              ${btnHtml("vocab", "all", "詞解全練習", "btn-primary")}
            </div>
          </div>

          <div class="mode-box">
            <h4>📜 二、文言語譯／重點句意</h4>
            <div class="mode-btn-list">
              ${btnHtml("translation", "mc", "選擇模式")}
              ${btnHtml("translation", "fill", "填充模式")}
              ${btnHtml("translation", "short", "語譯短答")}
              ${btnHtml("translation", "all", "句譯全練習", "btn-primary")}
            </div>
          </div>

          <div class="mode-box" style="grid-column:1 / -1;">
            <h4>🧠 三、篇章探究、寫作手法與進階比較</h4>
            <div class="mode-btn-list">
              ${btnHtml("analysis", "mc", "選擇模式（單／多選）")}
              ${btnHtml("analysis", "fill", "填充模式")}
              ${btnHtml("analysis", "table", "填表整理")}
              ${btnHtml("analysis", "match", "配對模式")}
              ${btnHtml("analysis", "order", "排序模式")}
              ${btnHtml("analysis", "short", "短答模式")}
              ${btnHtml("analysis", "long", "長答／增潤比較")}
              ${btnHtml("analysis", "all", "篇章分析全練習", "btn-primary")}
            </div>
          </div>
        </div>

        <div style="margin-top:18px;padding:18px;background:linear-gradient(135deg,#eef2ff,#fef3c7);border:1.5px solid #fcd34d;border-radius:16px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
          <div>
            <strong style="font-size:17px;color:var(--indigo-950);">🏆 四、《${esc(lesson.title)}》綜合闖關（目前可用 ${allInLesson.length} 題）</strong>
            <div style="font-size:13.5px;color:var(--ink-muted);">隨機混合本課全部題型，取得 85% 以上即可點亮本篇專屬榮譽勳章！</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-gold start-mode-btn" data-cat="all" data-mode="all" data-max="10" data-label="本課快速闖關（隨機10題）">⚡ 快速闖關 ➔</button>
            <button class="btn btn-primary start-mode-btn" data-cat="all" data-mode="all" data-max="0" data-label="本課全套特訓">🔥 全套特訓（${allInLesson.length}題）</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("btnBackHub").onclick = () => navigate("student_hub");
    document.getElementById("btnViewStudy").onclick = () => navigate("study_tools");
    root.querySelectorAll(".start-mode-btn").forEach(btn => {
      btn.onclick = () => {
        const maxCount = Number(btn.dataset.max || 0);
        const qs = window.GRADING_ENGINE.getQuestionsForPractice(lesson.id, btn.dataset.cat, btn.dataset.mode, maxCount);
        if (!qs.length) return showToast("此模式暫無題目！");
        startQuizSession({
          lessonId: lesson.id, lessonTitle: `《${lesson.title}》`, modeLabel: btn.dataset.label,
          category: btn.dataset.cat, mode: btn.dataset.mode, maxCount, questions: qs, timeLimitSec: 0
        });
      };
    });
  }

  // ---- 啟動 100 分跨課綜合模擬考 ----
  function startCrossLessonExam() {
    const qs = window.GRADING_ENGINE.buildCrossLessonExam();
    const isGuest = state.user && state.user.role === "guest";
    startQuizSession({
      lessonId: "cross_exam",
      lessonTitle: isGuest ? "跨課精選示範體驗" : "跨課綜合模擬考（初二三篇全覆蓋）",
      modeLabel: isGuest ? "訪客示範題" : "限時30分鐘・100分實戰模擬",
      questions: qs,
      timeLimitSec: isGuest ? 0 : 30 * 60
    });
  }

  // =========================================================================
  // ⚡ 60 秒極速強攻賽（護榜防盲撳機制：0.8 秒讀題鎖、答錯鎖 2.5 秒扣 3 秒、三面軍令錯 3 題收兵）
  // =========================================================================
  function startBlitzChallenge() {
    const deck = window.GRADING_ENGINE.buildBlitzDeck();
    if (!deck.length) return showToast("題庫準備中！");
    state.blitz = {
      deck, idx: 0, timeLeft: 60, correct: 0, answered: 0,
      wrongCount: 0, maxWrong: 3, // 三面軍令（錯 3 題即收兵）
      streak: 0, maxStreak: 0,
      lockMode: "read", // null | "read" (0.8s) | "penalty" (2.5s)
      lastFlash: null, results: [],
      startedAt: Date.now(), finished: false, endReason: "time"
    };
    navigate("blitz");
    startBlitzTimer();
    triggerBlitzReadLock();
  }

  function triggerBlitzReadLock() {
    if (!state.blitz || state.blitz.finished) return;
    if (blitzLockTimer) clearTimeout(blitzLockTimer);
    state.blitz.lockMode = "read";
    render();
    blitzLockTimer = setTimeout(() => {
      if (state.blitz && !state.blitz.finished && state.blitz.lockMode === "read") {
        state.blitz.lockMode = null;
        render();
      }
    }, 800); // 0.8 秒讀題鎖
  }

  function startBlitzTimer() {
    stopTimersAndSpeech();
    timerInterval = setInterval(() => {
      if (!state.blitz || state.blitz.finished) return;
      state.blitz.timeLeft = Math.max(0, state.blitz.timeLeft - 1);
      const el = document.getElementById("blitzTimerNum");
      if (el) {
        el.textContent = `⏱️ ${state.blitz.timeLeft}s`;
        if (state.blitz.timeLeft <= 10) el.style.background = "var(--crimson)";
      }
      if (state.blitz.timeLeft <= 0) finishBlitz("time");
    }, 1000);
  }

  function renderBlitz() {
    const bz = state.blitz;
    if (!bz) return navigate("student_hub");
    if (bz.idx >= bz.deck.length) bz.deck = bz.deck.concat(window.GRADING_ENGINE.buildBlitzDeck());
    const q = bz.deck[bz.idx];
    const lessonObj = getLessonById(q.lessonId);
    const letters = ["A", "B", "C", "D"];
    const flagsHtml = Array.from({ length: bz.maxWrong }, (_, i) => i < (bz.maxWrong - bz.wrongCount) ? "🚩" : "🏳️").join("");
    const isLocked = !!bz.lockMode;

    root.innerHTML = `
      <div class="blitz-header-bar">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <button id="btnBlitzBack" class="btn btn-sm" style="background:rgba(255,255,255,0.18);color:#fff;">← 退出</button>
          <div>
            <div style="font-size:18px;font-weight:900;">⚡ 60 秒極速強攻賽（護榜版）</div>
            <div style="font-size:12px;opacity:0.92;">0.8秒讀題鎖・答錯鎖2.5秒扣3秒・錯3題收兵・≥70%且答對≥3題入榜</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="blitz-flags" title="三面軍令：錯 3 題即鳴金收兵">${flagsHtml}</span>
          <span class="exam-pill" style="font-size:14px;">✅ ${bz.correct}/${bz.answered}</span>
          ${bz.streak >= 2 ? `<span class="combo-pill">🔥 ${bz.streak} 連勝</span>` : ""}
          <div id="blitzTimerNum" class="blitz-timer-big" style="${bz.timeLeft <= 10 ? "background:var(--crimson);" : ""}">⏱️ ${bz.timeLeft}s</div>
        </div>
      </div>

      ${bz.lastFlash ? `<div class="blitz-flash ${bz.lastFlash.ok ? "ok" : "bad"}">${esc(bz.lastFlash.text)}</div>` : ""}
      ${bz.lockMode === "read" ? `<div class="blitz-lock-banner">⏳ 護榜讀題鎖（0.8 秒）：請先看清題目再作答，防止誤觸盲撳…</div>` : ""}
      ${bz.lockMode === "penalty" ? `<div class="blitz-lock-banner penalty">🛡️ 答錯冷靜懲罰（鎖定 2.5 秒・已扣 3 秒）：請細閱上方正確答案再繼續！</div>` : ""}

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:6px;">
          ${lessonObj ? `<span class="tag" style="background:${lessonObj.accentSoft};color:${lessonObj.badgeColor};">${lessonObj.icon} 《${esc(lessonObj.title)}》</span>` : ""}
          <span class="tag tag-gold">第 ${bz.answered + 1} 題 ・ 剩餘軍令 ${bz.maxWrong - bz.wrongCount} 面</span>
        </div>

        ${q.passage ? `<div class="passage-box">${esc(q.passage)}</div>` : ""}
        <p class="q-prompt">${esc(q.prompt)}</p>

        <div class="mc-list">
          ${q.shuffledOptions.map((opt, i) => `
            <button class="mc-option blitz-opt" data-opt="${esc(opt)}" ${isLocked ? "disabled" : ""} style="${isLocked ? "opacity:0.65;cursor:not-allowed;" : ""}">
              <span class="mc-letter">${letters[i] || i + 1}</span>
              <span>${esc(opt)}</span>
            </button>
          `).join("")}
        </div>
      </div>
    `;

    document.getElementById("btnBlitzBack").onclick = () => confirmExitSession(() => navigate("student_hub"));
    if (!isLocked) {
      root.querySelectorAll(".blitz-opt").forEach(btn => {
        btn.onclick = () => {
          if (bz.lockMode || bz.finished) return;
          const chosen = btn.dataset.opt;
          const ok = q.answer.includes(chosen);
          bz.answered++;
          bz.results.push({
            id: q.id, lessonId: q.lessonId,
            promptShort: q.prompt.slice(0, 32) + (q.prompt.length > 32 ? "…" : ""),
            earned: ok ? 1 : 0, maxMarks: 1,
            userAnswerText: chosen, modelAnswer: q.answer[0]
          });
          if (ok) {
            bz.correct++;
            bz.streak++;
            if (bz.streak > bz.maxStreak) bz.maxStreak = bz.streak;
            bz.lastFlash = { ok: true, text: `✅ 精準命中！${bz.streak >= 3 ? `🔥 ${bz.streak} 連勝勢如破竹！` : "繼續強攻！"}` };
            bz.idx++;
            triggerBlitzReadLock();
          } else {
            bz.streak = 0;
            bz.wrongCount++;
            bz.timeLeft = Math.max(0, bz.timeLeft - 3); // 答錯扣 3 秒
            bz.lastFlash = { ok: false, text: `❌ 答錯（扣 3 秒・折損 1 面軍令）！正確答案：${q.answer[0]}` };
            if (bz.wrongCount >= bz.maxWrong) {
              finishBlitz("flags");
              return;
            }
            if (bz.timeLeft <= 0) {
              finishBlitz("time");
              return;
            }
            // 答錯鎖定 2.5 秒冷靜期，再切下一題並套 0.8 秒讀題鎖
            bz.lockMode = "penalty";
            render();
            if (blitzLockTimer) clearTimeout(blitzLockTimer);
            blitzLockTimer = setTimeout(() => {
              if (state.blitz && !state.blitz.finished) {
                bz.idx++;
                triggerBlitzReadLock();
              }
            }, 2500);
          }
        };
      });
    }
  }

  async function finishBlitz(reason) {
    const bz = state.blitz;
    if (!bz || bz.finished) return;
    stopTimersAndSpeech();
    bz.finished = true;
    const durationSec = Math.min(60, Math.max(1, Math.floor((Date.now() - bz.startedAt) / 1000)));
    const pct = bz.answered > 0 ? Math.round((bz.correct / bz.answered) * 100) : 0;
    const qualified = pct >= 70 && bz.correct >= 3;
    const prevTodayCount = window.STORAGE.getBlitzTodayCount();

    let beforeBadges = [];
    let earnedXp = 0;
    let countedForDailyXp = false;
    if (state.user && state.user.role === "student") {
      beforeBadges = window.STORAGE.getMyBadgeIds().slice();
      const res = await window.STORAGE.addRecord({
        lessonId: "blitz_60",
        lessonTitle: "⚡ 60 秒極速強攻賽",
        modeLabel: reason === "flags" ? "跨篇極速賽（三面軍令收兵）" : "跨篇極速強攻賽",
        score: bz.correct,
        maxScore: Math.max(bz.answered, 1),
        percentage: pct,
        durationSec,
        maxStreak: bz.maxStreak,
        details: bz.results
      });
      earnedXp = (res && res.xpDelta) || 0;
      countedForDailyXp = qualified && prevTodayCount < 3;
    }

    state.quiz = {
      lessonId: "blitz_60",
      lessonTitle: "⚡ 60 秒極速強攻賽",
      modeLabel: reason === "flags" ? `🚩 三面軍令全折收兵（共作答 ${bz.answered} 題）` : `⏱️ 60 秒時間到（共搶答 ${bz.answered} 題）`,
      earnedSoFar: bz.correct,
      totalMax: Math.max(bz.answered, 1),
      finalPct: pct,
      finalDuration: durationSec,
      maxStreak: bz.maxStreak,
      earnedXp,
      beforeBadges,
      results: bz.results,
      timedOut: true,
      isBlitz: true,
      blitzQualified: qualified,
      blitzCountedDailyXp: countedForDailyXp,
      blitzEndReason: reason,
      finished: true
    };
    state.blitz = null;
    navigate("quiz_summary");
    if (qualified && bz.correct >= 5) launchConfetti();
  }

  // ---- 標準闖關 / 100分模擬考 Session ----
  function startQuizSession({ lessonId, lessonTitle, modeLabel, category = "all", mode = "all", maxCount = 0, questions, timeLimitSec }) {
    const totalMax = questions.reduce((sum, q) => sum + q.marks, 0);
    state.quiz = {
      lessonId, lessonTitle, modeLabel, category, mode, maxCount, questions, totalMax, timeLimitSec,
      startedAt: Date.now(), elapsedSec: 0, currentIndex: 0,
      earnedSoFar: 0, gradedSoFarMax: 0, streak: 0, maxStreak: 0,
      currentFeedback: null, showHintStep: false, showHintContent: false,
      inputMode: "keyboard", draftAnswer: null, draftImageData: null,
      matchActiveLeft: null, matchPairs: {}, orderList: null,
      results: [], finished: false
    };
    initQuestionDraft();
    navigate("quiz");
    startQuizTimer();
  }

  function initQuestionDraft() {
    const qz = state.quiz;
    const q = qz.questions[qz.currentIndex];
    qz.currentFeedback = null; qz.showHintStep = false; qz.showHintContent = false;
    qz.inputMode = "keyboard"; qz.draftImageData = null; qz.matchActiveLeft = null; qz.matchPairs = {};
    if (q.mode === "mc") qz.draftAnswer = [];
    else if (q.mode === "fill" || q.mode === "table") qz.draftAnswer = {};
    else if (q.mode === "order") qz.orderList = q.shuffledItems.slice();
    else qz.draftAnswer = "";
  }

  function startQuizTimer() {
    stopTimersAndSpeech();
    timerInterval = setInterval(() => {
      if (!state.quiz || state.quiz.finished) return;
      state.quiz.elapsedSec = Math.floor((Date.now() - state.quiz.startedAt) / 1000);
      const timerEl = document.getElementById("quizTimerDisplay");
      if (timerEl) {
        if (state.quiz.timeLimitSec > 0) {
          const left = state.quiz.timeLimitSec - state.quiz.elapsedSec;
          timerEl.textContent = `⏱️ 剩餘 ${formatTime(left)}`;
          if (left <= 180) timerEl.classList.add("urgent");
          if (left <= 0) finishQuiz(true);
        } else {
          timerEl.textContent = `⏱️ 用時 ${formatTime(state.quiz.elapsedSec)}`;
        }
      }
    }, 1000);
  }

  function renderQuiz() {
    const qz = state.quiz;
    if (!qz) return navigate("student_hub");
    const q = qz.questions[qz.currentIndex];
    const lessonObj = getLessonById(q.lessonId);
    const pct = Math.round(((qz.currentIndex + (qz.currentFeedback ? 1 : 0)) / qz.questions.length) * 100);
    const modeNames = {
      mc: q.multiSelect ? "多項選擇題（全對給分）" : "單項選擇題",
      fill: "填充題", table: "填表整理題", match: "配對題",
      order: "排序題", short: "短答題", long: "長答／進階比較題"
    };
    const timerText = qz.timeLimitSec > 0 ? `⏱️ 剩餘 ${formatTime(qz.timeLimitSec - qz.elapsedSec)}` : `⏱️ 用時 ${formatTime(qz.elapsedSec)}`;
    const isTextQuestion = q.mode === "short" || q.mode === "long";
    const isLocked = !!qz.currentFeedback;

    let answerAreaHtml = "";
    if (q.mode === "mc") {
      const letters = ["A", "B", "C", "D", "E", "F"];
      const selected = qz.draftAnswer || [];
      answerAreaHtml = `<div class="mc-list">${q.shuffledOptions.map((opt, i) => {
        const isSel = selected.includes(opt);
        let cls = "";
        if (isLocked) { if (q.answer.includes(opt)) cls = "correct"; else if (isSel) cls = "wrong"; }
        else if (isSel) cls = "selected";
        return `<button class="mc-option ${cls}" data-opt="${esc(opt)}" ${isLocked ? "disabled" : ""}><span class="mc-letter">${letters[i]}</span><span>${esc(opt)}</span></button>`;
      }).join("")}</div>`;
    } else if (q.mode === "fill") {
      let html = esc(q.template);
      q.blanks.forEach((b, idx) => {
        const val = (qz.draftAnswer && qz.draftAnswer[b.id]) || "";
        html = html.replace(`___${b.id}___`, `<input type="text" class="inline-blank" data-blank="${b.id}" value="${esc(val)}" placeholder="第${idx + 1}空" ${isLocked ? "disabled" : ""} />`);
      });
      answerAreaHtml = `<div class="fill-template">${html}</div>`;
    } else if (q.mode === "table") {
      answerAreaHtml = `<div class="table-wrap"><table class="data-table"><thead><tr>${q.headers.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${q.rows.map(row => `<tr>${row.map(cell => {
        if (cell && typeof cell === "object" && cell.blank) {
          const val = (qz.draftAnswer && qz.draftAnswer[cell.id]) || "";
          return `<td><input type="text" class="form-input" data-blank="${cell.id}" value="${esc(val)}" placeholder="${esc(cell.placeholder || "填寫答案")}" style="padding:7px 9px;font-size:14px;" ${isLocked ? "disabled" : ""} /></td>`;
        }
        return `<td>${esc(cell)}</td>`;
      }).join("")}</tr>`).join("")}</tbody></table></div>`;
    } else if (q.mode === "match") {
      const pairNumbers = {}; let counter = 1;
      Object.keys(qz.matchPairs).forEach(lId => { pairNumbers[lId] = counter++; });
      answerAreaHtml = `
        <p style="font-size:13.5px;color:var(--ink-muted);margin:0 0 10px;">👆 先點選甲欄（左邊），再點選乙欄（右邊）對應項目：</p>
        <div class="match-grid">
          <div><div class="match-col-title">甲欄（題項）</div>${q.shuffledLeft.map(item => {
            const isPaired = qz.matchPairs[item.id] !== undefined;
            return `<button class="match-item ${qz.matchActiveLeft === item.id ? "active-left" : isPaired ? "paired" : ""}" data-mleft="${item.id}" ${isLocked ? "disabled" : ""}>${isPaired ? `<span class="match-badge">配對 ${pairNumbers[item.id]}</span>` : ""}${esc(item.text)}</button>`;
          }).join("")}</div>
          <div><div class="match-col-title">乙欄（配對內容）</div>${q.shuffledRight.map(item => {
            const matchedLeftId = Object.keys(qz.matchPairs).find(k => Number(qz.matchPairs[k]) === item.id);
            return `<button class="match-item ${matchedLeftId !== undefined ? "paired" : ""}" data-mright="${item.id}" ${isLocked ? "disabled" : ""}>${matchedLeftId !== undefined ? `<span class="match-badge">配對 ${pairNumbers[matchedLeftId]}</span>` : ""}${esc(item.text)}</button>`;
          }).join("")}</div>
        </div>
      `;
    } else if (q.mode === "order") {
      answerAreaHtml = `
        <p style="font-size:13.5px;color:var(--ink-muted);margin:0 0 10px;">👆 使用「▲／▼」排好正確次序：</p>
        <div class="order-list">${qz.orderList.map((text, idx) => `
          <div class="order-item"><span class="order-num">${idx + 1}</span><span class="order-text">${esc(text)}</span>
            ${!isLocked ? `<div class="order-controls"><button class="btn btn-soft btn-sm order-up" data-idx="${idx}" ${idx === 0 ? "disabled" : ""}>▲</button><button class="btn btn-soft btn-sm order-down" data-idx="${idx}" ${idx === qz.orderList.length - 1 ? "disabled" : ""}>▼</button></div>` : ""}
          </div>`).join("")}</div>
      `;
    } else if (isTextQuestion) {
      answerAreaHtml = `
        ${!isLocked ? `
          <div class="input-mode-bar">
            <button class="input-pill ${qz.inputMode === "keyboard" ? "active" : ""}" data-imode="keyboard">⌨️ 鍵盤輸入（繁／簡）</button>
            <button class="input-pill ${qz.inputMode === "voice" ? "active" : ""}" data-imode="voice">🎤 語音輸入</button>
            <button class="input-pill ${qz.inputMode === "handwrite" ? "active" : ""}" data-imode="handwrite">✍️ 手寫／拍照作答</button>
          </div>
          ${qz.inputMode === "voice" ? `<div class="voice-bar ${isRecording ? "voice-recording" : ""}"><select id="voiceLangSelect" class="form-select" style="width:auto;padding:6px 10px;font-size:13.5px;"><option value="zh-HK" ${speechLang === "zh-HK" ? "selected" : ""}>廣東話（香港）</option><option value="zh-TW" ${speechLang === "zh-TW" ? "selected" : ""}>普通話（繁體）</option><option value="zh-CN" ${speechLang === "zh-CN" ? "selected" : ""}>普通話（簡體）</option></select><button id="btnToggleVoice" class="btn ${isRecording ? "btn-crimson" : "btn-primary"} btn-sm">${isRecording ? "⏹️ 停止收音" : "🎙️ 開始語音輸入"}</button></div>` : ""}
          ${qz.inputMode === "handwrite" ? `<div class="handwrite-box"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;"><strong style="font-size:13.5px;">✍️ 螢幕手寫板 或 📷 拍攝紙本手寫</strong><div style="display:flex;gap:6px;flex-wrap:wrap;"><button id="btnClearCanvas" class="btn btn-soft btn-sm">清除</button><button id="btnSaveCanvas" class="btn btn-outline btn-sm">存為圖片</button><label class="btn btn-primary btn-sm" style="cursor:pointer;margin:0;">📷 拍照／選相<input id="photoUploadInput" type="file" accept="image/*" capture="environment" style="display:none;" /></label></div></div><canvas id="hwCanvas" class="hw-canvas"></canvas>${qz.draftImageData ? `<div style="margin-top:8px;"><span class="tag tag-jade">✅ 已附加影像</span><br/><img src="${qz.draftImageData}" alt="預覽" class="photo-preview" /></div>` : ""}</div>` : ""}
        ` : ""}
        <textarea id="textAnswerBox" class="form-textarea" rows="${q.mode === "long" ? 5 : 4}" placeholder="請分點作答（繁簡皆可）…" ${isLocked ? "disabled" : ""}>${esc(qz.draftAnswer || "")}</textarea>
      `;
    }

    let feedbackHtml = "";
    if (qz.currentFeedback) {
      const fb = qz.currentFeedback;
      const cls = fb.isFull ? "full" : fb.isPartial ? "partial" : "miss";
      const isLast = qz.currentIndex === qz.questions.length - 1;
      feedbackHtml = `
        <div class="feedback-card ${cls}">
          <div class="fb-header">
            <strong style="font-size:17px;">${fb.isFull ? "🎉 批改完成：滿分斬將！" : fb.isPartial ? "💪 批改完成：部分得分！" : "🌱 批改完成：再接再厲！"} ${fb.isFull && qz.streak >= 2 ? `<span class="combo-pill" style="margin-left:6px;">🔥 ${qz.streak} 連勝！</span>` : ""}</strong>
            <span class="fb-score-badge">得分：${fb.earned} / ${fb.maxMarks} 分</span>
          </div>
          <p class="fb-praise">${esc(fb.praise)}</p>
          <div class="fb-compare">
            <div class="fb-box"><h5>📝 你的答案</h5><div>${esc(fb.userAnswerText)}</div></div>
            <div class="fb-box"><h5>✅ 校本評分參考</h5><div>${esc(fb.modelAnswer)}</div>${fb.explanation ? `<div style="margin-top:6px;font-size:13px;color:var(--ink-muted);">【解析】${esc(fb.explanation)}</div>` : ""}</div>
          </div>
          ${fb.strengths.length ? `<div><strong style="font-size:13.5px;color:#065f46;">👍 得分重點：</strong><ul class="fb-list">${fb.strengths.map(s => `<li>${esc(s)}</li>`).join("")}</ul></div>` : ""}
          ${fb.improvements.length ? `<div><strong style="font-size:13.5px;color:#9a3412;">🔍 有待改善之處：</strong><ul class="fb-list">${fb.improvements.map(s => `<li>${esc(s)}</li>`).join("")}</ul></div>` : ""}
          <div class="fb-keypoint"><strong>📌 本題必背重點：</strong>${esc(fb.keyPoint)}</div>
          <div style="margin-top:16px;text-align:right;"><button id="btnNextQuestion" class="btn btn-gold" style="padding:12px 26px;">${isLast ? "完成最後一題・領取功名戰報 🏆" : "下一關 ➔"}</button></div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="quiz-topbar">
        <button id="btnQuizBack" class="btn btn-soft btn-sm">← 退回前頁</button>
        <div class="quiz-meta">
          <span>${esc(qz.lessonTitle)} ・ ${esc(qz.modeLabel)}</span>
          <span class="tag">第 ${qz.currentIndex + 1} / ${qz.questions.length} 題</span>
          ${qz.streak >= 2 ? `<span class="combo-pill">🔥 ${qz.streak} 連勝</span>` : ""}
          <span id="quizTimerDisplay" class="timer-pill">${timerText}</span>
          <span class="score-pill">累計：${qz.earnedSoFar} / ${qz.totalMax} 分</span>
        </div>
      </div>
      <div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${lessonObj ? `<span class="tag" style="background:${lessonObj.accentSoft};color:${lessonObj.badgeColor};">${lessonObj.icon} 《${esc(lessonObj.title)}》</span>` : ""}
            <span class="tag">${esc(modeNames[q.mode] || q.mode)}</span>
          </div>
          <span style="font-weight:900;color:var(--gold-deep);">本題滿分：${q.marks} 分</span>
        </div>
        ${q.passage ? `<div class="passage-box">${esc(q.passage)}</div>` : ""}
        <p class="q-prompt">${esc(q.prompt)}</p>
        <div class="hint-toolbar">
          <button id="btnHintStep" class="btn btn-soft btn-sm">🧩 拆題步驟提示 ${qz.showHintStep ? "▲" : "▼"}</button>
          <button id="btnHintContent" class="btn btn-soft btn-sm">💡 作答內容提示 ${qz.showHintContent ? "▲" : "▼"}</button>
        </div>
        ${qz.showHintStep ? `<div class="hint-panel"><strong>🧩 拆題步驟提示：</strong>${esc(q.hintStep)}</div>` : ""}
        ${qz.showHintContent ? `<div class="hint-panel"><strong>💡 作答內容提示：</strong>${esc(q.hintContent)}</div>` : ""}
        ${answerAreaHtml}
        ${!isLocked ? `<div style="margin-top:18px;display:flex;justify-content:flex-end;"><button id="btnSubmitAnswer" class="btn btn-gold" style="padding:12px 28px;">提交此題並即時批改 ✓</button></div>` : ""}
        ${feedbackHtml}
      </div>
    `;

    document.getElementById("btnQuizBack").onclick = () => confirmExitSession(() => navigate(qz.lessonId === "cross_exam" ? "student_hub" : "lesson_modes"));
    document.getElementById("btnHintStep").onclick = () => { captureCurrentInputs(); qz.showHintStep = !qz.showHintStep; render(); };
    document.getElementById("btnHintContent").onclick = () => { captureCurrentInputs(); qz.showHintContent = !qz.showHintContent; render(); };

    if (!isLocked) {
      if (q.mode === "mc") {
        root.querySelectorAll(".mc-option").forEach(btn => {
          btn.onclick = () => {
            const val = btn.dataset.opt;
            if (q.multiSelect) {
              const arr = qz.draftAnswer || []; const idx = arr.indexOf(val);
              if (idx >= 0) arr.splice(idx, 1); else arr.push(val);
              qz.draftAnswer = arr;
            } else qz.draftAnswer = [val];
            render();
          };
        });
      }
      if (q.mode === "match") {
        root.querySelectorAll("[data-mleft]").forEach(btn => { btn.onclick = () => { qz.matchActiveLeft = Number(btn.dataset.mleft); render(); }; });
        root.querySelectorAll("[data-mright]").forEach(btn => {
          btn.onclick = () => {
            if (qz.matchActiveLeft === null) return showToast("請先點選甲欄（左邊）！");
            const rId = Number(btn.dataset.mright);
            Object.keys(qz.matchPairs).forEach(k => { if (Number(qz.matchPairs[k]) === rId) delete qz.matchPairs[k]; });
            qz.matchPairs[qz.matchActiveLeft] = rId; qz.matchActiveLeft = null; render();
          };
        });
      }
      if (q.mode === "order") {
        root.querySelectorAll(".order-up").forEach(btn => { btn.onclick = () => { const i = Number(btn.dataset.idx); if (i > 0) { [qz.orderList[i - 1], qz.orderList[i]] = [qz.orderList[i], qz.orderList[i - 1]]; render(); } }; });
        root.querySelectorAll(".order-down").forEach(btn => { btn.onclick = () => { const i = Number(btn.dataset.idx); if (i < qz.orderList.length - 1) { [qz.orderList[i + 1], qz.orderList[i]] = [qz.orderList[i], qz.orderList[i + 1]]; render(); } }; });
      }
      if (isTextQuestion) {
        root.querySelectorAll("[data-imode]").forEach(btn => {
          btn.onclick = () => { captureCurrentInputs(); if (speechRec && isRecording) { try { speechRec.stop(); } catch (e) {} isRecording = false; } qz.inputMode = btn.dataset.imode; render(); };
        });
        const langSel = document.getElementById("voiceLangSelect"); if (langSel) langSel.onchange = () => { speechLang = langSel.value; };
        const voiceBtn = document.getElementById("btnToggleVoice"); if (voiceBtn) voiceBtn.onclick = () => toggleVoiceInput();
        if (qz.inputMode === "handwrite") setupHandwritingCanvas();
      }
      const submitBtn = document.getElementById("btnSubmitAnswer"); if (submitBtn) submitBtn.onclick = () => submitCurrentQuestion();
    } else {
      const nextBtn = document.getElementById("btnNextQuestion");
      if (nextBtn) nextBtn.onclick = () => {
        if (qz.currentIndex < qz.questions.length - 1) { qz.currentIndex++; initQuestionDraft(); render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
        else finishQuiz(false);
      };
    }
  }

  function captureCurrentInputs() {
    const qz = state.quiz; if (!qz) return;
    const q = qz.questions[qz.currentIndex];
    if (q.mode === "fill" || q.mode === "table") {
      const map = {}; root.querySelectorAll("[data-blank]").forEach(inp => { map[inp.dataset.blank] = inp.value; }); qz.draftAnswer = map;
    } else if (q.mode === "short" || q.mode === "long") {
      const ta = document.getElementById("textAnswerBox"); if (ta) qz.draftAnswer = ta.value;
    }
  }

  function toggleVoiceInput() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return showToast("此瀏覽器暫不支援語音辨識，建議使用 Chrome、Edge 或 Safari！");
    captureCurrentInputs();
    if (isRecording && speechRec) { speechRec.stop(); isRecording = false; render(); return; }
    speechRec = new SR(); speechRec.lang = speechLang; speechRec.continuous = true; speechRec.interimResults = false;
    speechRec.onresult = ev => {
      let txt = ""; for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) txt += ev.results[i][0].transcript;
      if (txt) { const ta = document.getElementById("textAnswerBox"); const upd = (ta ? ta.value : (state.quiz.draftAnswer || "")) + txt; state.quiz.draftAnswer = upd; if (ta) ta.value = upd; showToast("已輸入語音文字 ✓"); }
    };
    speechRec.onerror = () => { isRecording = false; render(); };
    speechRec.onend = () => { isRecording = false; if (state.view === "quiz" && state.quiz && !state.quiz.currentFeedback) { captureCurrentInputs(); render(); } };
    try { speechRec.start(); isRecording = true; render(); } catch (e) { showToast("無法啟動麥克風。"); }
  }

  function setupHandwritingCanvas() {
    const canvas = document.getElementById("hwCanvas"); if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(300, Math.floor(rect.width)); canvas.height = 210;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#131b3a"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.lineJoin = "round";
    let drawing = false;
    const getPos = e => { const r = canvas.getBoundingClientRect(); const pt = e.touches ? e.touches[0] : e; return { x: (pt.clientX - r.left) * (canvas.width / r.width), y: (pt.clientY - r.top) * (canvas.height / r.height) }; };
    canvas.addEventListener("mousedown", e => { e.preventDefault(); drawing = true; const p = getPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); });
    canvas.addEventListener("mousemove", e => { if (!drawing) return; e.preventDefault(); const p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); });
    window.addEventListener("mouseup", () => { drawing = false; });
    canvas.addEventListener("touchstart", e => { e.preventDefault(); drawing = true; const p = getPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); }, { passive: false });
    canvas.addEventListener("touchmove", e => { if (!drawing) return; e.preventDefault(); const p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); }, { passive: false });
    canvas.addEventListener("touchend", () => { drawing = false; });
    const cBtn = document.getElementById("btnClearCanvas"); if (cBtn) cBtn.onclick = () => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); };
    const sBtn = document.getElementById("btnSaveCanvas"); if (sBtn) sBtn.onclick = () => { captureCurrentInputs(); state.quiz.draftImageData = canvas.toDataURL("image/jpeg", 0.75); showToast("已存為圖片 ✓"); render(); };
    const pInp = document.getElementById("photoUploadInput"); if (pInp) pInp.onchange = ev => {
      const f = ev.target.files && ev.target.files[0]; if (!f) return;
      const reader = new FileReader(); reader.onload = () => { captureCurrentInputs(); state.quiz.draftImageData = reader.result; showToast("已上載手寫相片 ✓"); render(); }; reader.readAsDataURL(f);
    };
  }

  async function submitCurrentQuestion() {
    const qz = state.quiz; const q = qz.questions[qz.currentIndex];
    captureCurrentInputs();
    if (speechRec && isRecording) { try { speechRec.stop(); } catch (e) {} isRecording = false; }

    let userAnswer;
    if (q.mode === "mc") { if (!qz.draftAnswer || !qz.draftAnswer.length) return showToast("請先點選你的答案！"); userAnswer = qz.draftAnswer; }
    else if (q.mode === "fill" || q.mode === "table") userAnswer = qz.draftAnswer || {};
    else if (q.mode === "match") { if (Object.keys(qz.matchPairs).length < q.pairs.length) return showToast("請完成全部配對！"); userAnswer = qz.matchPairs; }
    else if (q.mode === "order") userAnswer = qz.orderList;
    else { userAnswer = { text: qz.draftAnswer || "", imageData: qz.draftImageData }; if (!userAnswer.text.trim() && !userAnswer.imageData) return showToast("請輸入答案或上載手寫影像！"); }

    const submitBtn = document.getElementById("btnSubmitAnswer");
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "老師批改中…"; }
    const fb = await window.GRADING_ENGINE.gradeWithOptionalAI(q, userAnswer, window.STORAGE.getSettings().geminiApiKey);

    qz.currentFeedback = fb;
    qz.earnedSoFar += fb.earned;
    qz.gradedSoFarMax += fb.maxMarks;
    if (fb.isFull) { qz.streak++; if (qz.streak > qz.maxStreak) qz.maxStreak = qz.streak; } else qz.streak = 0;
    qz.results.push({
      id: q.id, lessonId: q.lessonId,
      promptShort: q.prompt.slice(0, 32) + (q.prompt.length > 32 ? "…" : ""),
      earned: fb.earned, maxMarks: fb.maxMarks, userAnswerText: fb.userAnswerText, modelAnswer: fb.modelAnswer
    });
    render();
    setTimeout(() => { const el = root.querySelector(".feedback-card"); if (el) el.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, 60);
  }

  async function finishQuiz(timedOut) {
    const qz = state.quiz; if (!qz || qz.finished) return;
    stopTimersAndSpeech();
    qz.finished = true;
    const durationSec = Math.floor((Date.now() - qz.startedAt) / 1000);
    const pct = qz.totalMax > 0 ? Math.round((qz.earnedSoFar / qz.totalMax) * 100) : 0;

    let beforeBadges = [];
    let earnedXp = 0;
    if (state.user && state.user.role === "student") {
      beforeBadges = window.STORAGE.getMyBadgeIds().slice();
      const res = await window.STORAGE.addRecord({
        lessonId: qz.lessonId, lessonTitle: qz.lessonTitle,
        modeLabel: qz.modeLabel + (timedOut ? "（逾時交卷）" : ""),
        score: qz.earnedSoFar, maxScore: qz.totalMax, percentage: pct,
        durationSec, maxStreak: qz.maxStreak || 0, details: qz.results
      });
      earnedXp = (res && res.xpDelta) || 0;
    }

    qz.finalDuration = durationSec; qz.finalPct = pct; qz.timedOut = timedOut;
    qz.earnedXp = earnedXp; qz.beforeBadges = beforeBadges;
    navigate("quiz_summary");
    if (pct >= 75) launchConfetti();
  }

  function renderQuizSummary() {
    const qz = state.quiz; if (!qz) return navigate("student_hub");
    const pct = qz.finalPct;
    const stars = pct >= 90 ? "⭐⭐⭐⭐⭐" : pct >= 75 ? "⭐⭐⭐⭐" : pct >= 60 ? "⭐⭐⭐" : pct >= 40 ? "⭐⭐" : "⭐";
    const isStudent = state.user && state.user.role === "student";
    let newBadges = [];
    if (isStudent) {
      const prevSet = new Set(qz.beforeBadges || []);
      newBadges = window.STORAGE.getMyBadgesList().filter(b => b.unlocked && !prevSet.has(b.id));
    }

    let blitzNotice = "";
    if (qz.isBlitz && isStudent) {
      if (!qz.blitzQualified) {
        blitzNotice = `<div class="blitz-lock-banner penalty" style="max-width:680px;margin:0 auto 14px;">🛡️ 護榜提示：本局未達入榜門檻（須準確率 ≥ 70% 且答對 ≥ 3 題），故不計入快答排行榜及總戰功 XP。細心看題再挑戰一次吧！</div>`;
      } else if (!qz.blitzCountedDailyXp) {
        blitzNotice = `<div class="blitz-lock-banner" style="max-width:680px;margin:0 auto 14px;">✅ 本局已達護榜門檻（計入 60 秒極速單局最佳榜）；因今日已滿 3 場快答戰功額度，本局不重複累積總 XP。</div>`;
      } else {
        blitzNotice = `<div class="blitz-flash ok" style="max-width:680px;margin:0 auto 14px;">🏆 護榜驗證通過！成績已正式登錄 60 秒極速榜並計入今日快答戰功（${Math.min(3, window.STORAGE.getBlitzTodayCount())}/3 場）！</div>`;
      }
    }

    root.innerHTML = `
      <div class="card" style="text-align:center;">
        <div style="font-size:52px;">${pct >= 75 || (qz.isBlitz && qz.blitzQualified) ? "🏆" : "🌟"}</div>
        <h2 class="page-title" style="margin-top:4px;">${qz.isBlitz ? "⚡ 60 秒極速強攻・戰報出爐！" : (qz.timedOut ? "時間到！已自動交卷" : "過關斬將・挑戰完成！")}</h2>
        <p style="color:var(--ink-muted);margin:4px 0 0;">${esc(qz.lessonTitle)} ・ ${esc(qz.modeLabel)}</p>
        <div class="summary-stars">${stars}</div>

        <div class="stats-grid" style="max-width:740px;margin:16px auto;">
          <div class="stat-card"><div class="stat-label">${qz.isBlitz ? "答對題數" : "總得分"}</div><div class="stat-value" style="color:var(--indigo-700);">${qz.earnedSoFar} / ${qz.totalMax}</div></div>
          <div class="stat-card"><div class="stat-label">準確率</div><div class="stat-value" style="color:var(--jade);">${pct}%</div></div>
          <div class="stat-card"><div class="stat-label">最高連勝</div><div class="stat-value" style="color:var(--crimson);">🔥 ${qz.maxStreak || 0}</div></div>
          <div class="stat-card"><div class="stat-label">${isStudent ? "本場實得戰功" : "總用時"}</div><div class="stat-value" style="color:var(--gold);">${isStudent ? `+${qz.earnedXp || 0} XP` : formatTime(qz.finalDuration)}</div></div>
        </div>

        ${blitzNotice}

        ${newBadges.length ? `
          <div style="max-width:680px;margin:0 auto 18px;padding:14px 18px;background:var(--gold-light);border:2px solid #f59e0b;border-radius:14px;">
            <strong style="color:var(--gold-deep);font-size:15px;">🎉 恭喜解鎖全新榮譽勳章！</strong>
            <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:8px;">
              ${newBadges.map(b => `<span class="tag tag-gold" style="font-size:13.5px;padding:5px 12px;">${b.icon} ${esc(b.name)}</span>`).join("")}
            </div>
          </div>
        ` : ""}

        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-bottom:22px;">
          <button id="btnRetryQuiz" class="btn btn-gold">🎲 再戰一局</button>
          <button id="btnViewBoard" class="btn btn-outline">🏆 查看龍門金榜</button>
          <button id="btnSummaryHub" class="btn btn-primary">🏠 返回大廳</button>
        </div>

        <div style="text-align:left;">
          <h3 style="font-size:17px;margin:0 0 10px;">📋 逐題成績回顧</h3>
          <div class="table-wrap"><table class="data-table"><thead><tr><th>題號</th><th>題目摘要</th><th>你的答案</th><th>評分參考</th><th>得分</th></tr></thead><tbody>
            ${qz.results.map((r, i) => `<tr><td>第 ${i + 1} 題</td><td>${esc(r.promptShort)}</td><td>${esc(r.userAnswerText)}</td><td>${esc(r.modelAnswer)}</td><td><strong style="color:${r.earned >= r.maxMarks ? "var(--jade)" : r.earned > 0 ? "var(--gold)" : "var(--crimson)"};">${r.earned}/${r.maxMarks}</strong></td></tr>`).join("")}
          </tbody></table></div>
        </div>
      </div>
    `;

    document.getElementById("btnSummaryHub").onclick = () => { state.hubTab = "lessons"; navigate("student_hub"); };
    document.getElementById("btnViewBoard").onclick = () => { state.hubTab = "leaderboard"; state.lbScope = qz.isBlitz ? "blitz" : (qz.lessonId === "cross_exam" ? "exam" : "all"); navigate("student_hub"); };
    document.getElementById("btnRetryQuiz").onclick = () => {
      if (qz.isBlitz) return startBlitzChallenge();
      if (qz.lessonId === "cross_exam") return startCrossLessonExam();
      const freshQs = window.GRADING_ENGINE.getQuestionsForPractice(qz.lessonId, qz.category || "all", qz.mode || "all", qz.maxCount || 0);
      if (freshQs.length) startQuizSession({ lessonId: qz.lessonId, lessonTitle: qz.lessonTitle, modeLabel: qz.modeLabel, category: qz.category, mode: qz.mode, maxCount: qz.maxCount, questions: freshQs, timeLimitSec: qz.timeLimitSec || 0 });
      else navigate("lesson_modes");
    };
  }

  // =========================================================================
  // 第 3 層（老師＆超級管理員完整實名後台：成績異常管理 + 實名金榜班際榜 + 全級榮譽獎章 + 學生與暱稱管理）
  // =========================================================================
  function renderTeacherDashboard() {
    const isSuper = state.user && state.user.role === "super_admin";
    const adminData = window.STORAGE.getAdminData();
    const students = adminData.students || [];
    const teachers = adminData.teachers || [];
    const allRecords = adminData.records || [];
    const realBoards = adminData.realLeaderboards || { all: [], exam: [], blitz: [], classes: [] };
    const studentHonors = adminData.studentHonors || [];
    const settings = window.STORAGE.getSettings();

    const f = state.filters;
    const filteredRecords = allRecords.filter(r => {
      if (f.year !== "all" && String(r.year) !== f.year) return false;
      if (f.className !== "all" && String(r.className) !== f.className) return false;
      if (f.lessonId !== "all" && r.lessonId !== f.lessonId) return false;
      if (f.suspiciousOnly && !r.isSuspicious) return false;
      if (f.query) {
        const hay = `${r.name} ${r.email} ${r.className} ${r.classNo} ${r.lessonTitle}`.toLowerCase();
        if (!hay.includes(f.query.toLowerCase())) return false;
      }
      return true;
    });

    const suspiciousCount = allRecords.filter(r => r.isSuspicious).length;
    const avgPct = filteredRecords.length ? Math.round(filteredRecords.reduce((s, r) => s + Number(r.percentage || 0), 0) / filteredRecords.length) : 0;
    const classesList = [...new Set(students.map(s => s.className).filter(Boolean))].sort();

    let tabContent = "";

    if (state.teacherTab === "records") {
      const years = [...new Set(students.map(s => s.year).concat(allRecords.map(r => r.year).filter(Boolean)))];
      tabContent = `
        <div class="card">
          <div class="section-header">
            <div>
              <h3 class="page-title" style="font-size:20px;">📊 全級學生成績與異常紀錄管理</h3>
              <p class="page-subtitle">支援按班別、學生、項目或「⚠️ 疑異常」篩選，可查閱逐題明細、一鍵刪除異常紀錄及匯出 CSV / TXT。</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button id="btnExportCSV" class="btn btn-jade btn-sm">📥 匯出 CSV</button>
              <button id="btnExportTXT" class="btn btn-outline btn-sm">📄 匯出 TXT</button>
            </div>
          </div>

          <div class="filter-bar">
            <select id="fltYear" class="form-select"><option value="all">全部年份</option>${years.map(y => `<option value="${esc(y)}" ${f.year === y ? "selected" : ""}>${esc(y)}</option>`).join("")}</select>
            <select id="fltClass" class="form-select"><option value="all">全部班別</option>${classesList.map(c => `<option value="${esc(c)}" ${f.className === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
            <select id="fltLesson" class="form-select">
              <option value="all">全部篇章／賽事</option>
              <option value="cross_exam" ${f.lessonId === "cross_exam" ? "selected" : ""}>100分跨課模擬考</option>
              <option value="blitz_60" ${f.lessonId === "blitz_60" ? "selected" : ""}>⚡ 60秒極速強攻賽</option>
              ${window.APP_CONFIG.lessons.map(l => `<option value="${l.id}" ${f.lessonId === l.id ? "selected" : ""}>《${esc(l.title)}》</option>`).join("")}
            </select>
            <select id="fltSusp" class="form-select">
              <option value="all" ${!f.suspiciousOnly ? "selected" : ""}>全部紀錄</option>
              <option value="susp" ${f.suspiciousOnly ? "selected" : ""}>⚠️ 只看疑異常 (${suspiciousCount})</option>
            </select>
            <input id="fltQuery" type="text" class="form-input" placeholder="搜尋全名／班號／電郵…" value="${esc(f.query)}" />
          </div>

          ${filteredRecords.length === 0 ? `<p style="text-align:center;color:var(--ink-muted);padding:26px 0;">目前篩選條件下未有紀錄。</p>` : `
            <div class="table-wrap"><table class="data-table">
              <thead><tr><th>時間</th><th>班別</th><th>全名</th><th>項目與模式</th><th>成績</th><th>連勝</th><th>用時</th><th>操作</th></tr></thead>
              <tbody>
                ${filteredRecords.map(r => `
                  <tr style="${r.isSuspicious ? "background:#fff5f5;" : ""}">
                    <td style="font-size:12.5px;">${esc(r.timestamp)}</td>
                    <td><span class="tag">${esc(r.className)}(${esc(r.classNo)})</span></td>
                    <td><strong>${esc(r.name)}</strong></td>
                    <td>
                      <strong>${esc(r.lessonTitle)}</strong><br/>
                      <span style="font-size:12px;color:var(--ink-muted);">${esc(r.modeLabel)}</span>
                      ${r.isSuspicious ? `<div style="margin-top:4px;"><span class="badge-suspicious" title="${esc(r.suspiciousReason)}">⚠️ 疑異常：${esc(r.suspiciousReason)}</span></div>` : ""}
                    </td>
                    <td><strong>${r.score}/${r.maxScore}</strong> (${r.percentage}%)</td>
                    <td>${r.maxStreak ? `🔥 ${r.maxStreak}` : "-"}</td>
                    <td>${formatTime(r.durationSec || 0)}</td>
                    <td style="white-space:nowrap;">
                      <button class="btn btn-soft btn-sm view-rec-btn" data-rid="${esc(r.id)}">查閱</button>
                      <button class="btn btn-danger-soft btn-sm del-rec-btn" data-rid="${esc(r.id)}">🗑️ 刪除</button>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table></div>
          `}
        </div>
      `;
    } else if (state.teacherTab === "real_boards") {
      // 老師＆超級管理員專享：實名版「榮譽金榜＆班際榜」（姓名、班別、班號、暱稱、段位、勳章齊全！）
      const scope = state.teacherBoardScope;
      const scopeBtns = `
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-sm ${scope === "all" ? "btn-gold" : "btn-soft"} tboard-scope-btn" data-scope="all">實名個人金榜</button>
          <button class="btn btn-sm ${scope === "class" ? "btn-gold" : "btn-soft"} tboard-scope-btn" data-scope="class">⚔️ 班際龍虎榜</button>
          <button class="btn btn-sm ${scope === "exam" ? "btn-gold" : "btn-soft"} tboard-scope-btn" data-scope="exam">💯 100分模擬考榜</button>
          <button class="btn btn-sm ${scope === "blitz" ? "btn-gold" : "btn-soft"} tboard-scope-btn" data-scope="blitz">⚡ 60秒極速榜</button>
        </div>
      `;
      if (scope === "class") {
        const clsList = realBoards.classes || [];
        const maxXp = clsList.length ? Math.max(1, clsList[0].totalXp) : 1;
        tabContent = `
          <div class="card">
            <div class="section-header">
              <div>
                <h3 class="page-title" style="font-size:20px;">⚔️ 實名班際龍虎爭霸榜（老師完整權限視圖）</h3>
                <p class="page-subtitle">清楚顯示各班參戰率、總戰力積分、平均準確率及本班第一名同學真實姓名與班號。</p>
              </div>
              ${scopeBtns}
            </div>
            ${clsList.length === 0 ? `<p style="text-align:center;color:var(--ink-muted);padding:26px 0;">尚無班級紀錄。</p>` : clsList.map((c, idx) => {
              const medal = idx === 0 ? "🥇 霸主" : idx === 1 ? "🥈 亞軍" : idx === 2 ? "🥉 季軍" : `#${idx + 1}`;
              const barW = Math.max(8, Math.round((c.totalXp / maxXp) * 100));
              const leaderStr = c.topStudent ? `${c.topStudent.realName}（${c.className} ${c.topStudent.classNo}號${c.topStudent.displayName !== c.topStudent.realName ? "・暱稱：" + c.topStudent.displayName : ""}，${c.topStudent.xp} 分）` : "暫無";
              return `
                <div class="class-war-card">
                  <div class="class-war-head">
                    <span style="font-size:17px;color:var(--indigo-950);">${medal} ｜ ${esc(c.className)} 班</span>
                    <span style="font-size:18px;color:var(--gold);">${c.totalXp} 總戰力分</span>
                  </div>
                  <div class="class-war-track"><div class="class-war-fill" style="width:${barW}%;"></div></div>
                  <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:13px;color:var(--ink-muted);margin-top:8px;">
                    <span>👥 參戰：<strong>${c.activeStudents} / ${c.totalStudents} 人（${c.participationPct}%）</strong> ｜ 總場次 ${c.attempts} ｜ 平均準確率 ${c.avgPct}%</span>
                    <span>👑 本班領袖：<strong>${esc(leaderStr)}</strong></span>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        `;
      } else {
        const list = scope === "exam" ? (realBoards.exam || []) : scope === "blitz" ? (realBoards.blitz || []) : (realBoards.all || []);
        const top3 = list.slice(0, 3);
        const valOf = r => scope === "exam" ? `${r.bestExamScore} / 100 分` : scope === "blitz" ? `${r.bestBlitzScore} 題 (${r.bestBlitzPct}%)` : `${r.xp} XP`;
        tabContent = `
          <div class="card">
            <div class="section-header">
              <div>
                <h3 class="page-title" style="font-size:20px;">🏆 實名榮譽金榜（老師＆超級管理員專享完整視圖）</h3>
                <p class="page-subtitle">完整顯示每位上榜同學的真實全名、班別、班號、自訂暱稱、功名段位與已獲勳章數，方便老師嘉許表揚！</p>
              </div>
              ${scopeBtns}
            </div>
            ${list.length === 0 ? `<p style="text-align:center;color:var(--ink-muted);padding:26px 0;">暫時未有同學上榜。</p>` : `
              <div class="podium-grid">
                ${[1, 0, 2].map(idx => {
                  const r = top3[idx]; if (!r) return `<div></div>`;
                  const cls = idx === 0 ? "gold" : idx === 1 ? "silver" : "bronze";
                  const medal = idx === 0 ? "🥇 狀元" : idx === 1 ? "🥈 榜眼" : "🥉 探花";
                  return `
                    <div class="podium-card ${cls}">
                      <div class="podium-medal">${medal}</div>
                      <div class="podium-name">${esc(r.realName)}</div>
                      <div class="podium-meta">${esc(r.className)}(${esc(r.classNo)}號) ${r.nickname ? `・ 暱稱：${esc(r.nickname)}` : ""}</div>
                      <div class="podium-score">${valOf(r)}</div>
                      <div class="podium-meta">${r.rankIcon} ${esc(r.rankTitle)} ・ 🏅 ${r.badgeCount}/10</div>
                    </div>
                  `;
                }).join("")}
              </div>
              <div class="table-wrap"><table class="data-table">
                <thead><tr><th>名次</th><th>班別(班號)</th><th>真實全名</th><th>公開暱稱</th><th>功名段位</th><th>勳章</th><th>場次 / 均準</th><th>榜單成績</th></tr></thead>
                <tbody>
                  ${list.map((r, i) => `
                    <tr>
                      <td><strong>${i === 0 ? "🥇 1" : i === 1 ? "🥈 2" : i === 2 ? "🥉 3" : (i + 1)}</strong></td>
                      <td><span class="tag">${esc(r.className)}(${esc(r.classNo)})</span></td>
                      <td><strong>${esc(r.realName)}</strong></td>
                      <td>${r.nickname ? esc(r.nickname) : `<span style="color:var(--ink-muted);">（未設・顯示 ${esc(r.displayName)}）</span>`}</td>
                      <td><span class="tag tag-gold">${r.rankIcon} ${esc(r.rankTitle)}</span></td>
                      <td>🏅 ${r.badgeCount}/10</td>
                      <td>${r.attempts} 場 / ${r.avgPct}%</td>
                      <td><strong style="color:var(--gold-deep);">${valOf(r)}</strong></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table></div>
            `}
          </div>
        `;
      }
    } else if (state.teacherTab === "honors") {
      // 老師＆超級管理員專享：全級榮譽獎章與功名總覽（姓名、班別、獎項、獎章齊全！）
      const hList = studentHonors.filter(s => {
        if (state.honorFilterClass !== "all" && s.className !== state.honorFilterClass) return false;
        if (state.honorFilterQuery) {
          const hay = `${s.name} ${s.nickname} ${s.className} ${s.classNo} ${s.rankTitle}`.toLowerCase();
          if (!hay.includes(state.honorFilterQuery.toLowerCase())) return false;
        }
        return true;
      });
      const activeTotal = studentHonors.filter(s => s.attempts > 0).length;
      const badgeTotalSum = studentHonors.reduce((acc, s) => acc + s.badgeCount, 0);

      tabContent = `
        <div class="card">
          <div class="section-header">
            <div>
              <h3 class="page-title" style="font-size:20px;">🏅 全級榮譽獎章與功名總覽（已參戰 ${activeTotal}/${studentHonors.length} 人・累計解鎖 ${badgeTotalSum} 枚獎章）</h3>
              <p class="page-subtitle">完整查閱每位學生的真實全名、班別、班號、功名段位、最高模擬考／極速分及逐枚已獲獎章，方便課堂頒獎鼓勵！</p>
            </div>
          </div>

          <div class="form-row-2" style="margin-bottom:14px;">
            <select id="honorFltClass" class="form-select">
              <option value="all">全部班別（全級 ${studentHonors.length} 人）</option>
              ${classesList.map(c => `<option value="${esc(c)}" ${state.honorFilterClass === c ? "selected" : ""}>${esc(c)} 班</option>`).join("")}
            </select>
            <input id="honorFltQuery" type="text" class="form-input" placeholder="搜尋學生全名、暱稱、班號或段位…" value="${esc(state.honorFilterQuery)}" />
          </div>

          <div class="table-wrap" style="max-height:520px;overflow-y:auto;">
            <table class="data-table">
              <thead><tr><th>班別(號)</th><th>真實全名</th><th>功名段位 / XP</th><th>場次 / 均準</th><th>模擬考 / 快答</th><th>已解鎖榮譽獎章（${window.APP_CONFIG.badges.length} 枚制）</th></tr></thead>
              <tbody>
                ${hList.map(s => `
                  <tr>
                    <td><span class="tag">${esc(s.className)}(${esc(s.classNo)})</span></td>
                    <td><strong>${esc(s.name)}</strong>${s.nickname ? `<br/><span style="font-size:12px;color:var(--ink-muted);">暱稱：${esc(s.nickname)}</span>` : ""}</td>
                    <td><span class="tag tag-gold">${s.rankIcon} ${esc(s.rankTitle)}</span><br/><strong style="font-size:13px;color:var(--indigo-700);">${s.xp} XP</strong></td>
                    <td>${s.attempts} 場<br/><span style="font-size:12.5px;color:var(--ink-muted);">均準 ${s.avgPct}%</span></td>
                    <td style="font-size:12.5px;">模擬：${s.bestExamScore ? `<strong>${s.bestExamScore}分</strong>` : "-"}<br/>快答：${s.bestBlitzScore ? `<strong>${s.bestBlitzScore}題</strong>` : "-"}</td>
                    <td>
                      <div style="font-size:12px;font-weight:800;color:var(--indigo-900);margin-bottom:3px;">進度：${s.badgeCount} / ${window.APP_CONFIG.badges.length}</div>
                      ${s.badgeIds.length ? s.badgeIds.map(bid => {
                        const b = getBadgeById(bid);
                        return b ? `<span class="honor-badge-chip">${b.icon} ${esc(b.name)}</span>` : "";
                      }).join("") : `<span style="font-size:12px;color:var(--ink-muted);">尚未解鎖獎章</span>`}
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (state.teacherTab === "students") {
      tabContent = `
        <div class="card">
          <h3 class="page-title" style="font-size:20px;margin-bottom:6px;">🎓 中二學生名單與暱稱管理（現有 ${students.length} 位）</h3>
          <p class="page-subtitle" style="margin-bottom:14px;">如發現學生設定不當排行榜暱稱，可按「清除暱稱」即時回復為遮罩名；亦支援從 Excel / Google Sheet 批量匯入名單。</p>

          <div class="form-row-2" style="gap:16px;margin-bottom:18px;">
            <div style="background:#f8fafc;border:1px solid var(--border);border-radius:12px;padding:14px;">
              <h4 style="margin:0 0 10px;">➕ 單筆新增／更新學生</h4>
              <div class="form-row-3" style="margin-bottom:8px;">
                <input id="newStuYear" class="form-input" placeholder="年份" value="2026-2027" />
                <input id="newStuClass" class="form-input" placeholder="班別" value="2H" />
                <input id="newStuNo" class="form-input" type="number" placeholder="班號" />
              </div>
              <div class="form-row-2" style="margin-bottom:10px;">
                <input id="newStuName" class="form-input" placeholder="學生全名 *" />
                <input id="newStuEmail" class="form-input" type="email" placeholder="學生電郵 *" />
              </div>
              <button id="btnAddSingleStudent" class="btn btn-primary btn-sm">加入名單</button>
            </div>
            <div style="background:#f8fafc;border:1px solid var(--border);border-radius:12px;padding:14px;">
              <h4 style="margin:0 0 6px;">📋 批量貼上匯入</h4>
              <textarea id="bulkStuInput" class="form-textarea" rows="3" placeholder="2026-2027&#9;2H&#9;1&#9;陳大文&#9;s202500001@school.edu.hk"></textarea>
              <button id="btnBulkImportStudents" class="btn btn-jade btn-sm" style="margin-top:8px;">一鍵批量匯入</button>
            </div>
          </div>

          <div class="table-wrap" style="max-height:420px;overflow-y:auto;">
            <table class="data-table">
              <thead><tr><th>年份</th><th>班別</th><th>班號</th><th>全名</th><th>電郵</th><th>公開暱稱</th><th>操作</th></tr></thead>
              <tbody>
                ${students.map(s => `
                  <tr>
                    <td>${esc(s.year)}</td><td>${esc(s.className)}</td><td>${esc(s.classNo)}</td>
                    <td><strong>${esc(s.name)}</strong></td><td style="font-size:12.5px;">${esc(s.email)}</td>
                    <td>${s.nickname ? `<span class="tag tag-gold">${esc(s.nickname)}</span>` : `<span style="color:var(--ink-muted);font-size:12.5px;">未設</span>`}</td>
                    <td style="white-space:nowrap;">
                      ${s.nickname ? `<button class="btn btn-soft btn-sm clr-nick-btn" data-y="${esc(s.year)}" data-c="${esc(s.className)}" data-n="${esc(s.classNo)}">清除暱稱</button>` : ""}
                      ${isSuper ? `<button class="btn btn-danger-soft btn-sm del-stu-btn" data-y="${esc(s.year)}" data-c="${esc(s.className)}" data-n="${esc(s.classNo)}">移除</button>` : ""}
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (state.teacherTab === "teachers" && isSuper) {
      tabContent = `
        <div class="card">
          <h3 class="page-title" style="font-size:20px;margin-bottom:6px;">👩‍🏫 一般老師登記管理</h3>
          <div style="background:#f8fafc;border:1px solid var(--border);border-radius:12px;padding:14px;margin-bottom:16px;">
            <div class="form-row-3">
              <input id="newTeacherName" class="form-input" placeholder="老師姓名" />
              <input id="newTeacherEmail" class="form-input" type="email" placeholder="老師電郵" />
              <button id="btnAddTeacher" class="btn btn-primary">➕ 登記一般老師</button>
            </div>
          </div>
          <div class="table-wrap"><table class="data-table"><thead><tr><th>老師姓名</th><th>已登記電郵</th><th>登記日期</th><th>操作</th></tr></thead><tbody>
            ${teachers.map(t => `<tr><td><strong>${esc(t.name)}</strong></td><td>${esc(t.email)}</td><td>${esc(t.addedAt || "-")}</td><td><button class="btn btn-danger-soft btn-sm del-teacher-btn" data-email="${esc(t.email)}">移除</button></td></tr>`).join("")}
          </tbody></table></div>
        </div>
      `;
    } else if (state.teacherTab === "settings" && isSuper) {
      tabContent = `
        <div class="card">
          <h3 class="page-title" style="font-size:20px;margin-bottom:6px;">⚙️ 安全設定與後端密碼管理</h3>
          <div class="hint-panel" style="margin-bottom:16px;">
            🔒 雲端題庫現載有 <strong>${adminData.questionCount || 0} 題</strong>（加密鎖於登入後動態載入記憶體）；超級管理員密碼安全存於 Apps Script 後端 ScriptProperties，前端零明文。
          </div>

          <div class="form-group">
            <label class="form-label">🔐 變更超級管理員後端密碼（至少 4 位字元）</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <input id="cfgNewAdminPin" type="password" class="form-input" style="flex:1;min-width:200px;" placeholder="輸入新超級管理員密碼" />
              <button id="btnChangeAdminPin" class="btn btn-gold">更新後端密碼</button>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">☁️ Google Apps Script 雲端後端網址</label>
            <input id="cfgCloudUrl" class="form-input" value="${esc(settings.cloudApiUrl)}" />
          </div>

          <div class="form-group">
            <label class="form-label">🤖 Gemini API Key（選填：啟用 AI 手寫拍照辨識與深度長答評語）</label>
            <input id="cfgGemini" type="password" class="form-input" placeholder="留空即使用免費本地智能評分引擎" value="${esc(settings.geminiApiKey)}" />
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;">
            <button id="btnSaveSettings" class="btn btn-primary">💾 儲存本機偏好設定</button>
            <button id="btnSyncNow" class="btn btn-jade">🔄 重新整理雲端後台資料</button>
          </div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="section-header">
        <div>
          <h2 class="page-title">${isSuper ? "👑 初二超級管理員後台（安全強化版）" : `👩‍🏫 老師權限後台（${esc(state.user.name)}）`}</h2>
          <p class="page-subtitle">已啟用實名成績、實名金榜＆班際榜、全級榮譽獎章與異常快答監測</p>
        </div>
        <button class="btn btn-soft btn-sm" id="btnTeacherLogout">登出返回首頁</button>
      </div>

      <div class="stats-grid">
        <div class="stat-card"><div class="stat-label">已登記中二學生</div><div class="stat-value">${students.length}</div></div>
        <div class="stat-card"><div class="stat-label">雲端總戰績筆數</div><div class="stat-value" style="color:var(--indigo-700);">${allRecords.length}</div></div>
        <div class="stat-card"><div class="stat-label">⚠️ 疑異常紀錄</div><div class="stat-value" style="color:${suspiciousCount > 0 ? "var(--crimson)" : "var(--jade)"};">${suspiciousCount}</div></div>
        <div class="stat-card"><div class="stat-label">篩選平均準確率</div><div class="stat-value" style="color:var(--jade);">${avgPct}%</div></div>
      </div>

      <div class="tabs">
        <button class="tab-btn ${state.teacherTab === "records" ? "active" : ""}" data-ttab="records">📊 成績與異常 (${allRecords.length})</button>
        <button class="tab-btn ${state.teacherTab === "real_boards" ? "active" : ""}" data-ttab="real_boards">🏆 實名金榜＆班際榜</button>
        <button class="tab-btn ${state.teacherTab === "honors" ? "active" : ""}" data-ttab="honors">🏅 全級獎章與榮譽</button>
        <button class="tab-btn ${state.teacherTab === "students" ? "active" : ""}" data-ttab="students">🎓 學生與暱稱 (${students.length})</button>
        ${isSuper ? `<button class="tab-btn ${state.teacherTab === "teachers" ? "active" : ""}" data-ttab="teachers">👩‍🏫 一般老師 (${teachers.length})</button>` : ""}
        ${isSuper ? `<button class="tab-btn ${state.teacherTab === "settings" ? "active" : ""}" data-ttab="settings">⚙️ 安全與密碼</button>` : ""}
      </div>

      ${tabContent}
    `;

    document.getElementById("btnTeacherLogout").onclick = doLogout;
    root.querySelectorAll("[data-ttab]").forEach(btn => { btn.onclick = () => { state.teacherTab = btn.dataset.ttab; render(); }; });

    if (state.teacherTab === "records") {
      document.getElementById("btnExportCSV").onclick = () => { window.STORAGE.exportRecordsCSV(filteredRecords); showToast("已匯出 CSV！"); };
      document.getElementById("btnExportTXT").onclick = () => { window.STORAGE.exportRecordsTXT(filteredRecords); showToast("已匯出 TXT！"); };
      document.getElementById("fltYear").onchange = e => { state.filters.year = e.target.value; render(); };
      document.getElementById("fltClass").onchange = e => { state.filters.className = e.target.value; render(); };
      document.getElementById("fltLesson").onchange = e => { state.filters.lessonId = e.target.value; render(); };
      document.getElementById("fltSusp").onchange = e => { state.filters.suspiciousOnly = e.target.value === "susp"; render(); };
      document.getElementById("fltQuery").oninput = e => { state.filters.query = e.target.value; render(); };
      root.querySelectorAll(".view-rec-btn").forEach(btn => {
        btn.onclick = () => {
          const rec = allRecords.find(x => x.id === btn.dataset.rid); if (!rec) return;
          const detailsHtml = Array.isArray(rec.details) && rec.details.length
            ? rec.details.map((d, i) => `<div style="border-bottom:1px solid #eee;padding:8px 0;font-size:13.5px;"><strong>第 ${i + 1} 題（${d.earned}/${d.maxMarks}分）</strong>：${esc(d.promptShort)}<br/><span style="color:var(--indigo-700);">答：${esc(d.userAnswerText)}</span><br/><span style="color:var(--ink-muted);">參：${esc(d.modelAnswer)}</span></div>`).join("")
            : "<p>此筆紀錄未附帶逐題明細。</p>";
          showModal({ icon: "📋", title: `${rec.name}（${rec.className} ${rec.classNo}號）— ${rec.lessonTitle}`, bodyHtml: `<div style="max-height:360px;overflow-y:auto;">${detailsHtml}</div>`, actions: [{ label: "關閉", className: "btn btn-primary" }] });
        };
      });
      root.querySelectorAll(".del-rec-btn").forEach(btn => {
        btn.onclick = () => {
          const rid = btn.dataset.rid;
          showModal({
            icon: "🗑️", title: "確定要永久刪除此筆成績紀錄？",
            bodyHtml: "<p style='text-align:center;margin:0;'>刪除後會同步從 Google Sheet 移除，並即時重新計算全級排行榜。</p>",
            actions: [
              { label: "取消", className: "btn btn-soft" },
              {
                label: "確認刪除", className: "btn btn-crimson",
                onClick: async () => {
                  showToast("正在從雲端刪除…");
                  const res = await window.STORAGE.deleteRecord(rid);
                  showToast(res && res.ok ? "✅ 已刪除紀錄並更新排行榜！" : "❌ 刪除失敗");
                  render();
                }
              }
            ]
          });
        };
      });
    }

    if (state.teacherTab === "real_boards") {
      root.querySelectorAll(".tboard-scope-btn").forEach(btn => {
        btn.onclick = () => { state.teacherBoardScope = btn.dataset.scope; render(); };
      });
    }

    if (state.teacherTab === "honors") {
      const hc = document.getElementById("honorFltClass"); if (hc) hc.onchange = e => { state.honorFilterClass = e.target.value; render(); };
      const hq = document.getElementById("honorFltQuery"); if (hq) hq.oninput = e => { state.honorFilterQuery = e.target.value; render(); };
    }

    if (state.teacherTab === "students") {
      document.getElementById("btnAddSingleStudent").onclick = async () => {
        const year = document.getElementById("newStuYear").value.trim() || "2026-2027";
        const className = document.getElementById("newStuClass").value.trim() || "2H";
        const classNo = document.getElementById("newStuNo").value.trim();
        const name = document.getElementById("newStuName").value.trim();
        const email = document.getElementById("newStuEmail").value.trim();
        if (!name || !classNo) return showToast("請填寫班號及學生全名！");
        const res = await window.STORAGE.addOrUpdateStudent({ year, className, classNo, name, email });
        showToast(res && res.ok ? `✅ 已儲存學生：${className}(${classNo}) ${name}` : "❌ 新增失敗");
        render();
      };
      document.getElementById("btnBulkImportStudents").onclick = async () => {
        const res = await window.STORAGE.importStudentsFromText(document.getElementById("bulkStuInput").value);
        showToast(res.ok ? `✅ 成功批量匯入 ${res.count} 位學生！` : "❌ 格式未能識別或雲端失敗");
        render();
      };
      root.querySelectorAll(".clr-nick-btn").forEach(btn => {
        btn.onclick = async () => {
          const res = await window.STORAGE.clearNickname(btn.dataset.y, btn.dataset.c, btn.dataset.n);
          showToast(res && res.ok ? "✅ 已清除該生不當暱稱，回復遮罩名顯示！" : "❌ 清除失敗");
          render();
        };
      });
      root.querySelectorAll(".del-stu-btn").forEach(btn => {
        btn.onclick = async () => {
          const res = await window.STORAGE.deleteStudent(btn.dataset.y, btn.dataset.c, btn.dataset.n);
          showToast(res && res.ok ? "✅ 已移除該名學生。" : "❌ 移除失敗");
          render();
        };
      });
    }

    if (state.teacherTab === "teachers" && isSuper) {
      document.getElementById("btnAddTeacher").onclick = async () => {
        const name = document.getElementById("newTeacherName").value.trim();
        const email = document.getElementById("newTeacherEmail").value.trim();
        if (!name || !email.includes("@")) return showToast("請輸入正確姓名與電郵！");
        const res = await window.STORAGE.addTeacher(name, email);
        showToast(res && res.ok ? `✅ 已登記一般老師：${name}` : "❌ 登記失敗");
        render();
      };
      root.querySelectorAll(".del-teacher-btn").forEach(btn => {
        btn.onclick = async () => {
          const res = await window.STORAGE.deleteTeacher(btn.dataset.email);
          showToast(res && res.ok ? "✅ 已移除一般老師權限。" : "❌ 移除失敗");
          render();
        };
      });
    }

    if (state.teacherTab === "settings" && isSuper) {
      document.getElementById("btnChangeAdminPin").onclick = async () => {
        const np = (document.getElementById("cfgNewAdminPin").value || "").trim();
        if (np.length < 4) return showToast("新密碼至少須 4 位字元！");
        const res = await window.STORAGE.changeAdminPin(np);
        showToast(res && res.ok ? "✅ 後端超級管理員密碼已更新！" : ("❌ " + ((res && res.error) || "更新失敗")));
        if (res && res.ok) document.getElementById("cfgNewAdminPin").value = "";
      };
      document.getElementById("btnSaveSettings").onclick = () => {
        window.STORAGE.saveSettings({
          cloudApiUrl: document.getElementById("cfgCloudUrl").value.trim(),
          geminiApiKey: document.getElementById("cfgGemini").value.trim()
        });
        showToast("💾 本機偏好設定已儲存！");
        render();
      };
      document.getElementById("btnSyncNow").onclick = async () => {
        showToast("正在重新整理雲端資料…");
        const res = await window.STORAGE.fetchAdminData();
        showToast(res && res.ok ? "✅ 雲端資料已同步至最新！" : "❌ 同步失敗");
        render();
      };
    }
  }

  function render() {
    updateTopBar();
    switch (state.view) {
      case "home": renderHome(); break;
      case "student_login": renderStudentLogin(); break;
      case "teacher_gate": renderTeacherGate(); break;
      case "student_hub": renderStudentHub(); break;
      case "study_tools": renderStudyTools(); break;
      case "lesson_modes": renderLessonModes(); break;
      case "quiz": renderQuiz(); break;
      case "blitz": renderBlitz(); break;
      case "quiz_summary": renderQuizSummary(); break;
      case "teacher_dash": renderTeacherDashboard(); break;
      default: renderHome();
    }
  }

  // 啟動時靜默拉取公開年份／班別及去識別化排行榜（零 PII）
  window.STORAGE.fetchPublicMeta();
  window.STORAGE.fetchLeaderboards().then(() => { if (state.view === "student_hub") render(); });
  render();
})();
