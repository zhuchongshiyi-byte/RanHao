/* ============================================================
   南工竞赛 —— 单页应用逻辑（原生 JS，无依赖）
   数据源：js/data.js 中的 COMPETITIONS / NOTICES
   收藏、偏好、提醒保存在本机 localStorage
   ============================================================ */

(function () {
  "use strict";

  // ---------- 常量与元数据 ----------
  var CAT_META = {
    "A":  { label: "A类",  order: 5 },
    "B1": { label: "B1类", order: 4 },
    "B2": { label: "B2类", order: 3 },
    "B3": { label: "B3类", order: 2 },
    "C":  { label: "C类",  order: 1 }
  };
  var CAT_ORDER = ["A", "B1", "B2", "B3", "C"];

  var MAJOR_TO_DISC = {
    "计算机·软件·人工智能": "计算机·人工智能",
    "电子信息·通信·自动化": "电子信息·电气",
    "机械·材料": "机械·材料",
    "化工·化学": "化工·化学",
    "数学·物理·统计": "数理",
    "土木·建筑·城建": "土木·建筑",
    "经济·管理·金融": "经济·管理",
    "外语": "外语",
    "艺术·设计": "艺术·设计",
    "体育": "体育",
    "法学": "法学",
    "生物·医药·食品": "生物·医药·食品",
    "交通·测绘·地理": "交通·测绘",
    "环境·安全·能源": "环境·安全·能源",
    "创新创业·综合": "综合·创新创业"
  };
  var MAJORS = Object.keys(MAJOR_TO_DISC);
  var GRADES = ["大一", "大二", "大三", "大四", "研究生"];

  var LS = {
    prefs: "njcomp.prefs",
    favs: "njcomp.favs",
    reminds: "njcomp.reminds"
  };

  // ---------- 工具 ----------
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function today() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function parseDate(s) {
    if (!s) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s));
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]);
  }
  function fmtDate(d) {
    if (!d) return "";
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d));
    if (m) return m[1] + "年" + (+m[2]) + "月" + (+m[3]) + "日";
    return String(d);
  }
  function daysBetween(a, b) { return Math.round((b - a) / 86400000); }
  function catBadge(cat) {
    return '<span class="badge cat-' + esc(cat) + '">' + esc(CAT_META[cat].label) + "</span>";
  }

  // ---------- 存储 ----------
  function load(k, dflt) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : dflt; }
    catch (e) { return dflt; }
  }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var prefs = load(LS.prefs, { major: "", grade: "", interests: [], form: "" });
  var favs = load(LS.favs, []);
  var reminds = load(LS.reminds, []);

  function isFav(id) { return favs.indexOf(id) >= 0; }
  function isRemind(id) { return reminds.indexOf(id) >= 0; }
  function toggleFav(id) {
    var i = favs.indexOf(id);
    if (i >= 0) favs.splice(i, 1); else favs.push(id);
    save(LS.favs, favs); refreshDetailActions();
  }
  function toggleRemind(id) {
    var i = reminds.indexOf(id);
    if (i >= 0) reminds.splice(i, 1); else reminds.push(id);
    save(LS.reminds, reminds); refreshDetailActions();
  }
  function findComp(id) {
    for (var i = 0; i < COMPETITIONS.length; i++) if (COMPETITIONS[i].id === id) return COMPETITIONS[i];
    return null;
  }
  function findNotice(id) {
    for (var i = 0; i < NOTICES.length; i++) if (NOTICES[i].id === id) return NOTICES[i];
    return null;
  }

  // ---------- 派生数据 ----------
  var DISCS = [];
  (function () {
    var m = {};
    COMPETITIONS.forEach(function (c) { if (!m[c.disc]) { m[c.disc] = 1; DISCS.push(c.disc); } });
  })();
  var ORGS = ["国家级", "国际级", "企业·行业"];

  // 拆出单个学院（用于筛选）
  function collegeList(c) { return c.college.split("、").map(function (s) { return s.trim(); }); }
  var COLLEGES = [];
  (function () {
    var m = {};
    COMPETITIONS.forEach(function (c) { collegeList(c).forEach(function (x) { if (!m[x]) { m[x] = 1; COLLEGES.push(x); } }); });
    COLLEGES.sort();
  })();

  // ---------- 路由 ----------
  var ROUTES = {
    "#/home": { title: "工泥", tab: "home" },
    "#/comps": { title: "找竞赛", tab: "comps" },
    "#/calendar": { title: "未来 30 天", tab: "calendar" },
    "#/notices": { title: "教务处通知", tab: "notices" },
    "#/me": { title: "我的", tab: "me" }
  };
  var backStack = [];

  function currentHash() { return location.hash || "#/home"; }

  function navigate(hash) {
    if (currentHash() !== hash) { backStack.push(currentHash()); }
    location.hash = hash;
  }
  function goBack() {
    var h = backStack.pop() || "#/home";
    location.hash = h;
  }

  var filter = { q: "", cat: "", disc: "", org: "", college: "" };

  function render() {
    var hash = currentHash();
    var view = document.getElementById("view");
    var topTitle = document.getElementById("topTitle");
    var backBtn = document.getElementById("backBtn");

    var m;
    if (hash.indexOf("#/comp/") === 0) {
      m = { title: "竞赛详情", tab: "" }; backBtn.hidden = false;
      topTitle.textContent = m.title; setTab(""); view.innerHTML = compDetail(parseInt(hash.slice(7), 10));
      return;
    }
    if (hash.indexOf("#/notice/") === 0) {
      m = { title: "通知详情", tab: "notices" }; backBtn.hidden = false;
      topTitle.textContent = m.title; setTab("notices"); view.innerHTML = noticeDetail(hash.slice(9));
      return;
    }

    m = ROUTES[hash] || ROUTES["#/home"];
    topTitle.textContent = m.title;
    backBtn.hidden = (hash === "#/home");
    setTab(m.tab);

    switch (hash) {
      case "#/comps": view.innerHTML = compsView(); bindComps(); break;
      case "#/calendar": view.innerHTML = calendarView(); bindCalendar(); break;
      case "#/notices": view.innerHTML = noticesView(); break;
      case "#/me": view.innerHTML = meView(); bindMe(); break;
      default: view.innerHTML = homeView();
    }
    window.scrollTo(0, 0);
  }

  function setTab(active) {
    var tabs = document.querySelectorAll("#tabbar .tab");
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle("active", tabs[i].getAttribute("data-tab") === active);
    }
  }

  // ---------- 首页 ----------
  function homeView() {
    var t = today();
    var soon = COMPETITIONS.filter(function (c) {
      var d = parseDate(c.registerEnd);
      return d && daysBetween(t, d) >= 0 && daysBetween(t, d) <= 3;
    });
    var upcoming = COMPETITIONS.filter(function (c) {
      var s = parseDate(c.registerStart), e = parseDate(c.registerEnd);
      return (s && daysBetween(t, s) >= 0 && daysBetween(t, s) <= 30) ||
             (e && daysBetween(t, e) >= 0 && daysBetween(t, e) <= 30);
    });
    var recs = recommend(4);
    var notices = NOTICES.slice(0, 3);

    var h = "";
    h += '<div class="center" style="padding:6px 0 2px"><div style="font-size:20px;font-weight:750">南京工业大学</div><div class="muted" style="font-size:13px;margin-top:4px">学科竞赛与创新创业竞赛 · 认定目录（2024）</div></div>';

    h += '<div class="section-title"><span class="dot"></span>即将截止提醒</div>';
    h += soon.length
      ? soon.map(function (c) { return compCard(c, true); }).join("")
      : '<div class="empty" style="padding:18px">暂无临近截止的报名事项<br><span style="font-size:12px">报名时间以教务处通知为准</span></div>';

    h += '<div class="section-title"><span class="dot"></span>未来 30 天报名</div>';
    h += upcoming.length
      ? upcoming.slice(0, 5).map(function (c) { return compCard(c); }).join("")
      : '<div class="empty" style="padding:18px">目录暂未录入报名时间<br><span style="font-size:12px">录入后此处将自动展示未来 30 天报名开始 / 截止的竞赛</span></div>';

    h += '<div class="section-title"><span class="dot"></span>个性推荐</div>';
    h += recs.length
      ? recs.map(function (r, i) { return recCard(r, i); }).join("")
      : '<div class="empty" style="padding:18px"><a href="#/me" style="color:#2563eb">设置偏好</a> 后为你推荐，或直接去 <a href="#/comps" style="color:#2563eb">找竞赛</a> 浏览全部</div>';

    h += '<div class="section-title"><span class="dot"></span>教务处最新通知</div>';
    h += notices.map(function (n) { return noticeCard(n); }).join("");
    h += '<div class="mt-12"><a class="card" href="#/notices" style="text-align:center;color:var(--blue);font-weight:600">查看全部通知 ›</a></div>';

    h += '<div class="src-note mt-16">数据来源：《南京工业大学大学生学科竞赛和创新创业实践活动管理办法（修订）》南工校创〔2024〕2号 附件1 竞赛目录。竞赛名称、认定等级、牵头学院以文件原文为准；报名时间、官网等未核实信息均标注「待核实」。</div>';
    return h;
  }

  function compCard(c, warn) {
    var deadline = c.registerEnd ? '<span class="deadline">报名截止 ' + fmtDate(c.registerEnd) + "</span>" : "";
    return '<a class="card" href="#/comp/' + c.id + '">' +
      '<div class="c-name">' + esc(c.name) + "</div>" +
      '<div class="c-meta">' + catBadge(c.cat) +
      '<span class="badge disc">' + esc(c.disc) + "</span>" +
      (warn ? '<span class="badge warn">临近截止</span>' : "") +
      "</div>" +
      '<div class="c-foot">' + deadline +
      '<span>' + esc(c.college) + "</span></div>" +
      "</a>";
  }

  function recCard(r, i) {
    var reasons = [];
    if (r.matchedDiscs && r.matchedDiscs.length) reasons.push("学科匹配「" + r.matchedDiscs.join("、") + "」");
    if (!reasons.length) reasons.push("认定级别 " + CAT_META[r.c.cat].label + "（高含金量）");
    return '<a class="card rec-card" href="#/comp/' + r.c.id + '">' +
      '<div class="rec-rank">' + (i + 1) + "</div>" +
      '<div class="rec-body"><div class="c-name">' + esc(r.c.name) + "</div>" +
      '<div class="c-meta">' + catBadge(r.c.cat) + '<span class="badge disc">' + esc(r.c.disc) + "</span></div>" +
      '<div class="match-reason">' + esc(reasons[0]) + "</div></div></a>";
  }

  function noticeCard(n) {
    return '<a class="card" href="#/notice/' + esc(n.id) + '">' +
      '<div class="c-name" style="font-size:14.5px">' + esc(n.title) + "</div>" +
      '<div class="n-source"><span>' + esc(n.source) + "</span><span>" + esc(n.date) + "</span></div></a>";
  }

  // ---------- 推荐 ----------
  function recommend(n) {
    var scored = COMPETITIONS.map(function (c) {
      var score = CAT_META[c.cat].order * 10;
      var matched = [];
      var interests = prefs.interests || [];
      interests.forEach(function (d) { if (d === c.disc) { score += 60; matched.push(d); } });
      if (prefs.major && MAJOR_TO_DISC[prefs.major] === c.disc && matched.indexOf(c.disc) < 0) {
        score += 35; matched.push(c.disc);
      }
      if (prefs.form && prefs.form !== "不限" && c.team && c.team !== prefs.form) score -= 20;
      return { c: c, score: score, matchedDiscs: matched };
    }).sort(function (a, b) { return b.score - a.score; });

    return scored.slice(0, n);
  }

  // ---------- 找竞赛 ----------
  function compsView() {
    var h = "";
    h += '<div class="search-box"><input id="q" type="search" placeholder="搜索竞赛名称、主办单位、学院…" value="' + esc(filter.q) + '"></div>';

    h += '<div class="chips" id="catChips">';
    h += '<button class="chip' + (!filter.cat ? " on" : "") + '" data-cat="">全部</button>';
    CAT_ORDER.forEach(function (c) {
      h += '<button class="chip' + (filter.cat === c ? " on" : "") + '" data-cat="' + c + '">' + CAT_META[c].label + "</button>";
    });
    h += "</div>";

    h += '<div class="filter-row">' +
      '<select id="fDisc" class="select"><option value="">学科领域</option>' + DISCS.map(function (d) { return '<option value="' + esc(d) + '"' + (filter.disc === d ? " selected" : "") + ">" + esc(d) + "</option>"; }).join("") + "</select>" +
      '<select id="fOrg" class="select"><option value="">主办方级别</option>' + ORGS.map(function (o) { return '<option value="' + esc(o) + '"' + (filter.org === o ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select>" +
      '<select id="fCollege" class="select"><option value="">牵头学院</option>' + COLLEGES.map(function (cl) { return '<option value="' + esc(cl) + '"' + (filter.college === cl ? " selected" : "") + ">" + esc(cl) + "</option>"; }).join("") + "</select>" +
      "</div>";

    var list = filterComps();
    h += '<div class="result-count">共 ' + list.length + " 项竞赛</div>";
    h += '<div id="compList">';
    h += list.length ? list.map(function (c) { return compCard(c); }).join("") :
      '<div class="empty mt-12">没有符合条件的竞赛<br><a href="#/comps" style="color:#2563eb" onclick="return resetFilter()">清除筛选条件</a></div>';
    h += "</div>";

    return h;
  }

  function filterComps() {
    var q = (filter.q || "").trim().toLowerCase();
    return COMPETITIONS.filter(function (c) {
      if (filter.cat && c.cat !== filter.cat) return false;
      if (filter.disc && c.disc !== filter.disc) return false;
      if (filter.org && c.org !== filter.org) return false;
      if (filter.college && c.college.indexOf(filter.college) < 0) return false;
      if (q) {
        var hay = (c.name + " " + c.organizer + " " + c.college + " " + c.provName).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function bindComps() {
    var q = document.getElementById("q");
    q.addEventListener("input", function () { filter.q = q.value; var v = document.getElementById("view"); var list = filterComps(); refreshListArea(v, list); });
    q.addEventListener("keydown", function (e) { if (e.key === "Enter") q.blur(); });

    document.getElementById("catChips").addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (!b) return;
      filter.cat = b.getAttribute("data-cat");
      document.querySelectorAll("#catChips .chip").forEach(function (x) { x.classList.toggle("on", x === b); });
      var list = filterComps(); refreshListArea(document.getElementById("view"), list);
    });

    var disc = document.getElementById("fDisc"), org = document.getElementById("fOrg"), college = document.getElementById("fCollege");
    disc.addEventListener("change", function () { filter.disc = disc.value; refreshListArea(document.getElementById("view"), filterComps()); });
    org.addEventListener("change", function () { filter.org = org.value; refreshListArea(document.getElementById("view"), filterComps()); });
    college.addEventListener("change", function () { filter.college = college.value; refreshListArea(document.getElementById("view"), filterComps()); });
  }

  function refreshListArea(view, list) {
    var rc = view.querySelector(".result-count");
    rc.textContent = "共 " + list.length + " 项竞赛";
    var container = view.querySelector("#compList");
    container.innerHTML = list.length ? list.map(function (c) { return compCard(c); }).join("") :
      '<div class="empty mt-12">没有符合条件的竞赛<br><a href="#/comps" style="color:#2563eb" onclick="return resetFilter()">清除筛选条件</a></div>';
  }

  window.resetFilter = function () {
    filter = { q: "", cat: "", disc: "", org: "", college: "" };
    render(); return false;
  };

  // ---------- 竞赛详情 ----------
  function compDetail(id) {
    var c = findComp(id);
    if (!c) return '<div class="empty empty-fill">未找到该竞赛</div>';

    var h = "";
    h += '<div class="detail-hero">' +
      '<div class="d-name">' + esc(c.name) + "</div>" +
      '<div class="c-meta mt-8">' + catBadge(c.cat) +
      '<span class="badge disc">' + esc(c.disc) + "</span>" +
      '<span class="badge org">' + esc(c.org) + "主办</span></div>" +
      '<div class="d-actions">' +
      '<button class="btn' + (isFav(id) ? " on" : "") + '" id="favBtn">' + (isFav(id) ? "★ 已收藏" : "☆ 收藏") + "</button>" +
      '<button class="btn' + (isRemind(id) ? " on" : "") + '" id="remindBtn">' + (isRemind(id) ? "◉ 已提醒" : "○ 设置提醒") + "</button>" +
      "</div></div>";

    h += '<div class="kv">' +
      kv("学校认定级别", c.nat + (c.prov ? " / " + c.prov : ""), "国赛等级与省赛等级（依据竞赛目录）") +
      kv("认定类别", CAT_META[c.cat].label, "学校分类分级管理：A 类 > B1 > B2 > B3 > C 类") +
      kv("牵头部门 / 学院", c.college) +
      kv("主办单位", c.organizer) +
      (c.provName ? kv("省赛名称", c.provName) : "") +
      kv("主办方级别", c.org, "供参考，以主办方实际口径为准") +
      kv("学科领域", c.disc, "据牵头学院及赛事性质整理，供参考") +
      kv("报名时间", c.registerStart || c.registerEnd
        ? "开始 " + fmtDate(c.registerStart) + " · 截止 " + fmtDate(c.registerEnd)
        : '<span class="pending">待核实，以教务处通知为准</span>') +
      kv("比赛时间", c.contestDate ? fmtDate(c.contestDate) : '<span class="pending">待核实，以教务处通知为准</span>') +
      kv("个人赛 / 团队赛", c.team || '<span class="pending">待核实</span>') +
      kv("适合年级", c.grades || '<span class="pending">待核实</span>') +
      kv("是否校内选拔", c.selection || '<span class="pending">待核实，以教务处通知为准</span>') +
      kv("官方链接", c.officialUrl ? '<a href="' + esc(c.officialUrl) + '" style="color:#2563eb">' + esc(c.officialUrl) + "</a>" : '<span class="pending">待核实</span>') +
      (c.note ? kv("备注（业绩点）", c.note) : "") +
      "</div>";

    h += '<div class="src-note mt-16">信息来源：南工校创〔2024〕2号《南京工业大学大学生学科竞赛和创新创业实践活动管理办法（修订）》附件1。竞赛名称、认定等级、牵头学院、主办单位以文件原文为准；标注「待核实」的字段文件未提供，请以教务处通知为准。</div>';

    return h;
  }

  function kv(k, v, sub) {
    return '<div class="kv-row"><div class="k">' + esc(k) + '</div><div class="v">' + v + (sub ? '<div class="sub">' + esc(sub) + "</div>" : "") + "</div></div>";
  }

  function refreshDetailActions() {
    var fb = document.getElementById("favBtn"), rb = document.getElementById("remindBtn");
    if (!fb) return;
    var id = parseInt(currentHash().slice(7), 10);
    fb.textContent = isFav(id) ? "★ 已收藏" : "☆ 收藏";
    fb.classList.toggle("on", isFav(id));
    rb.textContent = isRemind(id) ? "◉ 已提醒" : "○ 设置提醒";
    rb.classList.toggle("on", isRemind(id));
  }

  // ---------- 日历 ----------
  function calendarView() {
    var h = "";
    h += '<div class="cal-filter">' +
      '<button class="chip on" id="calAll">全部竞赛</button>' +
      '<button class="chip" id="calFav">仅收藏</button>' +
      "</div>";

    var onlyFav = false;
    var t = today();
    var events = {};
    COMPETITIONS.forEach(function (c) {
      if (onlyFav && !isFav(c.id)) return;
      var s = parseDate(c.registerStart), e = parseDate(c.registerEnd), d = parseDate(c.contestDate);
      if (s) addEvt(events, s, c, "报名开始", "start");
      if (e) addEvt(events, e, c, "报名截止", "end");
      if (d) addEvt(events, d, c, "比赛", "select");
    });

    var any = Object.keys(events).length > 0;
    if (!any) {
      h += '<div class="empty empty-fill">目录中暂未录入报名 / 比赛时间<br><span style="font-size:12.5px">时间录入后，这里将按日期列出报名开始、报名截止与校内选拔节点<br>报名时间请以教务处通知为准</span></div>';
      return h;
    }

    for (var i = 0; i < 30; i++) {
      var day = addDays(t, i);
      var key = iso(day);
      var evts = events[key];
      var dow = "日一二三四五六"[day.getDay()];
      var isToday = i === 0;
      h += '<div class="day-head"><span>' + (day.getMonth() + 1) + "月" + day.getDate() + "日</span><span class=\"dow\">周" + dow + "</span>" + (isToday ? '<span class="today">今天</span>' : "") + "</div>";
      if (evts && evts.length) {
        h += evts.map(function (ev) {
          return '<a class="evt ' + ev.type + '" href="#/comp/' + ev.c.id + '"><span class="evt-tag">' + ev.tag + "</span><div style=\"font-size:13.5px;margin-top:2px\">" + esc(ev.c.name) + "</div></a>";
        }).join("");
      }
    }
    return h;
  }

  function addEvt(map, d, c, tag, type) {
    var k = iso(d);
    (map[k] = map[k] || []).push({ c: c, tag: tag, type: type });
  }

  function bindCalendar() {
    var all = document.getElementById("calAll"), fav = document.getElementById("calFav");
    all.addEventListener("click", function () {
      if (all.classList.contains("on")) return;
      all.classList.add("on"); fav.classList.remove("on");
      document.getElementById("view").innerHTML = calendarView(); bindCalendar();
    });
    fav.addEventListener("click", function () {
      if (fav.classList.contains("on")) return;
      fav.classList.add("on"); all.classList.remove("on");
      document.getElementById("view").innerHTML = calendarFavView(); bindCalendar();
    });
  }

  function calendarFavView() {
    var h = "";
    h += '<div class="cal-filter"><button class="chip" id="calAll">全部竞赛</button><button class="chip on" id="calFav">仅收藏</button></div>';
    var t = today();
    var events = {};
    COMPETITIONS.forEach(function (c) {
      if (!isFav(c.id)) return;
      var s = parseDate(c.registerStart), e = parseDate(c.registerEnd), d = parseDate(c.contestDate);
      if (s) addEvt(events, s, c, "报名开始", "start");
      if (e) addEvt(events, e, c, "报名截止", "end");
      if (d) addEvt(events, d, c, "比赛", "select");
    });
    var any = Object.keys(events).length > 0;
    if (!any) {
      h += '<div class="empty empty-fill">暂无已收藏竞赛的时间信息<br><span style="font-size:12.5px">先去「找竞赛」收藏你感兴趣的竞赛吧</span></div>';
      return h;
    }
    for (var i = 0; i < 30; i++) {
      var day = addDays(t, i);
      var key = iso(day), evts = events[key];
      var dow = "日一二三四五六"[day.getDay()];
      h += '<div class="day-head"><span>' + (day.getMonth() + 1) + "月" + day.getDate() + "日</span><span class=\"dow\">周" + dow + "</span>" + (i === 0 ? '<span class="today">今天</span>' : "") + "</div>";
      if (evts && evts.length) h += evts.map(function (ev) {
        return '<a class="evt ' + ev.type + '" href="#/comp/' + ev.c.id + '"><span class="evt-tag">' + ev.tag + "</span><div style=\"font-size:13.5px;margin-top:2px\">" + esc(ev.c.name) + "</div></a>";
      }).join("");
    }
    return h;
  }

  // ---------- 通知 ----------
  function noticesView() {
    var h = '<div class="search-box"><input id="nq" type="search" placeholder="搜索通知…"></div>';
    h += '<div class="result-count mt-12">共 ' + NOTICES.length + " 条通知 / 政策</div>";
    h += NOTICES.map(function (n) { return noticeCard(n); }).join("");
    h += '<div class="src-note mt-16">通知与政策内容摘录自南工校创〔2024〕2号文件，原文链接以学校官网发布为准。</div>';
    return h;
  }

  function noticeDetail(id) {
    var n = findNotice(id);
    if (!n) return '<div class="empty empty-fill">未找到该通知</div>';
    var h = "";
    h += '<div class="detail-hero"><div class="d-name" style="font-size:17px">' + esc(n.title) + "</div>";
    h += '<div class="n-source mt-8"><span>' + esc(n.source) + "</span><span>发布 " + esc(n.date) + "</span><span>更新 " + esc(n.updatedAt) + "</span></div></div>";

    h += '<div class="section-title"><span class="dot"></span>内容摘要</div><div class="card">' + esc(n.summary) + "</div>";

    if (n.highlights && n.highlights.length) {
      h += '<div class="section-title"><span class="dot"></span>重要变化 / 要点</div><div class="card"><ul class="hl">' +
        n.highlights.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>";
    }

    if (n.relatedIds && n.relatedIds.length) {
      h += '<div class="section-title"><span class="dot"></span>关联竞赛</div>';
      h += n.relatedIds.map(function (rid) {
        var c = findComp(rid); return c ? compCard(c) : "";
      }).join("");
    }

    h += '<div class="src-note mt-16">' + (n.sourceUrl ? '<a href="' + esc(n.sourceUrl) + '" style="color:#2563eb">查看原文</a>' : "原文链接：以学校官网发布为准") + "</div>";
    return h;
  }

  // ---------- 我的 ----------
  function meView() {
    var h = "";
    h += '<div class="pref-block"><h3>我的偏好（可跳过）</h3>' +
      '<div class="field"><label>专业方向</label><select id="pMajor" class="select" style="width:100%"><option value="">未选择</option>' +
      MAJORS.map(function (m) { return '<option value="' + esc(m) + '"' + (prefs.major === m ? " selected" : "") + ">" + esc(m) + "</option>"; }).join("") +
      "</select></div>" +
      '<div class="field"><label>年级</label><select id="pGrade" class="select" style="width:100%"><option value="">未选择</option>' +
      GRADES.map(function (g) { return '<option value="' + esc(g) + '"' + (prefs.grade === g ? " selected" : "") + ">" + esc(g) + "</option>"; }).join("") +
      "</select></div>" +
      '<div class="field"><label>兴趣领域（可多选）</label><div class="toggle-list" id="pInterests">' +
      DISCS.map(function (d) { return '<button class="chip' + (prefs.interests.indexOf(d) >= 0 ? " on" : "") + '" data-d="' + esc(d) + '">' + esc(d) + "</button>"; }).join("") +
      "</div></div>" +
      '<div class="field"><label>参赛形式</label><div class="toggle-list" id="pForm">' +
      ["不限", "个人", "团队"].map(function (f) { return '<button class="chip' + (prefs.form === f ? " on" : "") + '" data-f="' + esc(f) + '">' + esc(f) + "</button>"; }).join("") +
      "</div></div>" +
      '<div class="mt-12 muted" style="font-size:12.5px">推荐在本机根据偏好筛选排序，可随时修改或清除。</div>' +
      "</div>";

    // 收藏
    h += '<div class="section-title"><span class="dot"></span>我的收藏（' + favs.length + "）</div>";
    h += favs.length
      ? '<div class="mini-list card">' + favs.map(function (id) {
          var c = findComp(id);
          return c ? '<a class="mini-item" href="#/comp/' + c.id + '"><span class="mi-name">' + esc(c.name) + "</span>" + catBadge(c.cat) + "</a>" : "";
        }).join("") + "</div>"
      : '<div class="empty" style="padding:16px">还没有收藏，去「找竞赛」收藏感兴趣的比赛</div>';

    // 提醒
    h += '<div class="section-title"><span class="dot"></span>我的提醒（' + reminds.length + "）</div>";
    h += reminds.length
      ? '<div class="mini-list card">' + reminds.map(function (id) {
          var c = findComp(id);
          return c ? '<a class="mini-item" href="#/comp/' + c.id + '"><span class="mi-name">' + esc(c.name) + "</span>" + catBadge(c.cat) + "</a>" : "";
        }).join("") + "</div><div class=\"muted mt-8\" style=\"font-size:12px\">报名时间待核实的竞赛，提醒以教务处通知为准。</div>"
      : '<div class="empty" style="padding:16px">还没有设置提醒</div>';

    // 清除
    h += '<div class="section-title"><span class="dot"></span>本机数据</div>';
    h += '<button class="btn danger" id="clearBtn" style="width:100%">清除本机数据（收藏 / 提醒 / 偏好）</button>';
    h += '<div class="src-note mt-16">收藏、偏好和提醒仅保存在当前设备，无需账号；更换设备后不会自动同步。</div>';
    return h;
  }

  function bindMe() {
    var interests = prefs.interests.slice();

    document.getElementById("pInterests").addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (!b) return;
      var d = b.getAttribute("data-d");
      var i = interests.indexOf(d);
      if (i >= 0) interests.splice(i, 1); else interests.push(d);
      b.classList.toggle("on", i < 0);
    });
    document.getElementById("pForm").addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (!b) return;
      var f = b.getAttribute("data-f");
      prefs.form = (prefs.form === f) ? "" : f;
      document.querySelectorAll("#pForm .chip").forEach(function (x) { x.classList.toggle("on", x.getAttribute("data-f") === prefs.form); });
      save(LS.prefs, prefs);
    });

    var major = document.getElementById("pMajor"), grade = document.getElementById("pGrade");
    major.addEventListener("change", function () { prefs.major = major.value; prefs.interests = interests; save(LS.prefs, prefs); });
    grade.addEventListener("change", function () { prefs.grade = grade.value; prefs.interests = interests; save(LS.prefs, prefs); });

    // 关闭页面或离开前保存 interests
    document.getElementById("pInterests").addEventListener("click", function () { prefs.interests = interests; save(LS.prefs, prefs); });

    document.getElementById("clearBtn").addEventListener("click", function () {
      prefs = { major: "", grade: "", interests: [], form: "" };
      favs = []; reminds = [];
      save(LS.prefs, prefs); save(LS.favs, favs); save(LS.reminds, reminds);
      render();
    });
  }

  // ---------- 事件绑定 ----------
  document.getElementById("backBtn").addEventListener("click", goBack);
  window.addEventListener("hashchange", render);

  // Android WebView 返回键（MainActivity 会调用 window.JianYingBack）
  window.JianYingBack = function () {
    if (currentHash() !== "#/home") { goBack(); return true; }
    return false;
  };

  // 详情页按钮（事件委托）
  document.getElementById("view").addEventListener("click", function (e) {
    var f = e.target.closest("#favBtn"), r = e.target.closest("#remindBtn");
    if (f) { toggleFav(parseInt(currentHash().slice(7), 10)); return; }
    if (r) { toggleRemind(parseInt(currentHash().slice(7), 10)); return; }
  });

  // 启动
  if (!currentHash() || currentHash() === "#") location.hash = "#/home";
  render();
})();
