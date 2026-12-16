/* Reel Analytics — app logic. Vanilla JS, no dependencies.
   Data lives in data.js and is never mutated here. */
(function () {
  "use strict";

  var D = window.ANALYTICS;
  var SRC = D.sources;
  var LS = "reel-analytics-state-v1";

  var state = Object.assign({
    source: "moon",
    sortKey: "views",
    sortDir: -1,
    query: "",
    onlyViews: false,
    chartMetric: "views"
  }, load());

  function load() {
    try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) {}
  }

  /* ---------------- helpers ---------------- */
  var $ = function (id) { return document.getElementById(id); };

  function fmt(n) {
    if (n === null || n === undefined) return null;
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.0+$/, "") + "M";
    if (n >= 1e4) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, "") + "K";
    return n.toLocaleString("en-US");
  }
  function full(n) {
    return n === null || n === undefined ? "N/A" : n.toLocaleString("en-US");
  }
  function cell(reel, key) {
    var v = reel[key];
    if (v === null || v === undefined) return '<span class="na">N/A</span>';
    var approx = (reel.rounded || []).indexOf(key) !== -1;
    return (approx ? '<span class="approx" title="Instagram displayed this rounded">~' : "<span>") +
           fmt(v) + "</span>";
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function src() { return SRC.filter(function (s) { return s.id === state.source; })[0]; }
  function reelsFor(id) { return D.reels.filter(function (r) { return r.source === id; }); }

  /* Engagement rate: all five interaction types over views.
     Only computed when views and every component are present. */
  var ENG = ["likes", "comments", "shares", "saves", "reposts"];
  function engRate(r) {
    if (!r.views) return null;
    for (var i = 0; i < ENG.length; i++) if (r[ENG[i]] === null || r[ENG[i]] === undefined) return null;
    var sum = ENG.reduce(function (a, k) { return a + r[k]; }, 0);
    return sum / r.views * 100;
  }
  function engApprox(r) {
    return ENG.some(function (k) { return (r.rounded || []).indexOf(k) !== -1; });
  }

  function thumb(r, cls) {
    if (r.thumb) return '<img class="' + cls + '" src="' + r.thumb + '" alt="" loading="lazy" />';
    return '<div class="' + cls + ' ph">no<br>thumb</div>';
  }

  /* ---------------- source tabs ---------------- */
  function renderTabs() {
    $("sourceTabs").innerHTML = SRC.map(function (s) {
      var sel = s.id === state.source;
      var cnt = s.reelCount ? '<span class="cnt">' + s.reelCount + "</span>" : "";
      return '<button class="tab" role="tab" data-src="' + s.id + '" aria-selected="' + sel +
             '" style="--tabc:' + s.accent + '">' + esc(s.handle) + cnt + "</button>";
    }).join("");
    $("sourceTabs").querySelectorAll(".tab").forEach(function (b) {
      b.addEventListener("click", function () {
        state.source = b.dataset.src; save(); render();
      });
    });
  }

  /* ---------------- overview ---------------- */
  function sum(list, key) {
    var any = false, t = 0;
    list.forEach(function (r) { if (r[key] !== null && r[key] !== undefined) { t += r[key]; any = true; } });
    return any ? t : null;
  }

  function renderOverview() {
    var s = src(), rs = reelsFor(s.id);
    var kp = [];

    if (s.id === "youtube") {
      var a = s.account;
      // 4th slot = the field key, so each KPI can carry its own scope badge
      kp = [
        ["Subscribers", full(a.subscribers), "", "subscribers"],
        ["Views", "~" + fmt(a.views), a.period, "views"],
        ["Watch hours", "~" + fmt(a.watchHours), a.period, "watchHours"],
        ["Engaged views", "~" + fmt(a.engagedViews), "+" + a.engagedViewsChangePct + "%", "engagedViews"],
        ["Likes", "~" + fmt(a.likes), "+" + a.likesChangePct + "%", "likes"],
        ["Subs gained", "~+" + fmt(a.subsGained), "+" + a.subsGainedChangePct + "%", "subsGained"],
        ["Subs gained · Shorts", "~+" + fmt(a.subsGainedShorts), "+" + a.subsGainedShortsChangePct + "%", "subsGainedShorts"],
        ["Stayed to watch", a.stayedToWatchPct + "%", "vs " + a.swipedAwayPct + "% swiped", "stayedToWatchPct"],
        ["Monthly audience", "~" + fmt(a.monthlyAudience), "as of " + a.monthlyAudienceAsOf, "monthlyAudience"]
      ];
      $("ovSub").textContent = a.period + " · channel-level only, no per-video export supplied";
      $("ovFoot").innerHTML = "YouTube Studio displays these rounded; <span class=\"approx\">~</span> marks a rounded figure. " +
        "Each figure carries the scope it was read at — " +
        scopeChip("channel", a) + ", " + scopeChip("shorts", a) + " or " + scopeChip("monthly", a) +
        " — and figures from different scopes are never added together. " + esc(a.viewsScopeNote);
    } else {
      var missingViews = rs.filter(function (r) { return r.views === null; }).length;
      kp = [
        ["Reels analysed", String(rs.length), missingViews ? missingViews + " without view data" : "all with view data"],
        ["Views", fmt(sum(rs, "views")), ""],
        ["Likes", fmt(sum(rs, "likes")), ""],
        ["Comments", fmt(sum(rs, "comments")), ""],
        ["Shares", fmt(sum(rs, "shares")), ""],
        ["Saves", fmt(sum(rs, "saves")), ""],
        ["Reposts", fmt(sum(rs, "reposts")), ""],
        ["Profile visits", fmt(sum(rs, "profileVisits")), ""],
        ["Follows", fmt(sum(rs, "follows")), ""]
      ];
      var acct = s.account;
      $("ovSub").textContent = acct
        ? acct.period + " · account export available"
        : (s.accountNote || "");
      var notes = [];
      if (missingViews) notes.push(missingViews + " reel(s) have no view figure, so view-based totals and rates exclude them.");
      if (rs.some(function (r) { return (r.rounded || []).length; }))
        notes.push("<span class=\"approx\">~</span> marks a value Instagram displayed rounded (e.g. “2.8K”); sums containing them are therefore approximate.");
      $("ovFoot").innerHTML = notes.join(" ");
    }

    var acctForScope = s.account;
    $("kpis").innerHTML = kp.map(function (k) {
      return '<div class="kpi"><div class="k">' + esc(k[0]) + '</div><div class="v">' +
             (k[1] === null ? '<span class="na">N/A</span>' : esc(k[1])) +
             '</div><div class="m">' + esc(k[2] || "") + "</div>" +
             (k[3] ? scopeChip(scopeOf(acctForScope, k[3]), acctForScope) : "") +
             "</div>";
    }).join("");
  }

  /* Scope badges — which lens a YouTube figure was read through. */
  function scopeOf(a, field) {
    return a && a.scopes ? a.scopes[field] : null;
  }
  function scopeChip(scope, a) {
    if (!scope || !a || !a.scopeLabels || !a.scopeLabels[scope]) return "";
    return '<span class="scope scope-' + scope + '">' + esc(a.scopeLabels[scope]) + "</span>";
  }

  /* ---------------- best performing ---------------- */
  var BEST = [
    ["Most viewed", "views"], ["Most liked", "likes"], ["Most shared", "shares"],
    ["Most saved", "saves"], ["Most commented", "comments"], ["Most reposted", "reposts"],
    ["Most follows", "follows"], ["Most profile visits", "profileVisits"]
  ];
  function renderBest() {
    var rs = reelsFor(state.source);
    if (!rs.length) { $("bestPanel").hidden = true; return; }
    $("bestPanel").hidden = false;
    $("best").innerHTML = BEST.map(function (b) {
      var pool = rs.filter(function (r) { return r[b[1]] !== null && r[b[1]] !== undefined; });
      if (!pool.length) return "";
      var top = pool.reduce(function (a, c) { return c[b[1]] > a[b[1]] ? c : a; });
      var approx = (top.rounded || []).indexOf(b[1]) !== -1;
      return '<button class="bcard" data-id="' + top.id + '">' + thumb(top, "th") +
             '<div><div class="lab">' + esc(b[0]) + '</div><div class="nm">' + esc(top.title) +
             '</div><div class="val' + (approx ? " approx" : "") + '">' + (approx ? "~" : "") +
             fmt(top[b[1]]) + "</div></div></button>";
    }).join("");
    $("best").querySelectorAll(".bcard").forEach(function (b) {
      b.addEventListener("click", function () { openDrawer(b.dataset.id); });
    });
  }

  /* ---------------- charts (hand-rolled SVG) ---------------- */
  function barChart(el, rows, colour, fmtFn) {
    if (!rows.length) { el.innerHTML = '<p class="na" style="font-size:.8rem">No data available.</p>'; return; }
    var max = Math.max.apply(null, rows.map(function (r) { return r.v; })) || 1;
    var rowH = 26, labW = 130, valW = 60, w = 560;
    var h = rows.length * rowH + 8;
    var barW = w - labW - valW;
    var svg = ['<svg viewBox="0 0 ' + w + " " + h + '" role="img">'];
    rows.forEach(function (r, i) {
      var y = i * rowH + 4;
      var bw = Math.max(2, r.v / max * barW);
      svg.push('<text class="lbl" x="0" y="' + (y + 13) + '">' + esc(trunc(r.name, 20)) + "</text>");
      svg.push('<rect class="bar" x="' + labW + '" y="' + y + '" width="' + bw + '" height="15" rx="3" fill="' +
               (r.colour || colour) + '" data-id="' + (r.id || "") + '"><title>' + esc(r.name) + ": " +
               (fmtFn || fmt)(r.v) + "</title></rect>");
      svg.push('<text class="vlbl" x="' + (labW + bw + 6) + '" y="' + (y + 12) + '">' +
               (r.approx ? "~" : "") + (fmtFn || fmt)(r.v) + "</text>");
    });
    svg.push("</svg>");
    el.innerHTML = svg.join("");
    el.querySelectorAll("rect.bar").forEach(function (b) {
      if (b.dataset.id) b.addEventListener("click", function () { openDrawer(b.dataset.id); });
    });
  }
  function trunc(s, n) { return s.length > n ? s.slice(0, n - 1) + "…" : s; }

  function stackChart(el, rs) {
    var keys = [
      ["likes", "#6fd1c0"], ["shares", "#7aa2ff"], ["saves", "#c9a0ff"],
      ["reposts", "#e8c06a"], ["comments", "#ff8a7a"]
    ];
    var rows = rs.map(function (r) {
      var parts = keys.map(function (k) { return { k: k[0], c: k[1], v: r[k[0]] || 0 }; });
      return { name: r.title, id: r.id, parts: parts, total: parts.reduce(function (a, p) { return a + p.v; }, 0) };
    }).filter(function (r) { return r.total > 0; }).sort(function (a, b) { return b.total - a.total; });
    if (!rows.length) { el.innerHTML = '<p class="na" style="font-size:.8rem">No data available.</p>'; return; }
    var max = rows[0].total, rowH = 26, labW = 130, w = 560, barW = w - labW - 60;
    var h = rows.length * rowH + 8;
    var svg = ['<svg viewBox="0 0 ' + w + " " + h + '" role="img">'];
    rows.forEach(function (r, i) {
      var y = i * rowH + 4, x = labW;
      svg.push('<text class="lbl" x="0" y="' + (y + 13) + '">' + esc(trunc(r.name, 20)) + "</text>");
      r.parts.forEach(function (p) {
        if (!p.v) return;
        var pw = p.v / max * barW;
        svg.push('<rect class="bar" x="' + x + '" y="' + y + '" width="' + Math.max(1, pw) +
                 '" height="15" fill="' + p.c + '" data-id="' + r.id + '"><title>' + esc(r.name) +
                 " — " + p.k + ": " + fmt(p.v) + "</title></rect>");
        x += pw;
      });
      svg.push('<text class="vlbl" x="' + (x + 6) + '" y="' + (y + 12) + '">' + fmt(r.total) + "</text>");
    });
    svg.push("</svg>");
    el.innerHTML = svg.join("") +
      '<div class="legend">' + keys.map(function (k) {
        return '<span><i style="background:' + k[1] + '"></i>' + k[0] + "</span>";
      }).join("") + "</div>";
    el.querySelectorAll("rect.bar").forEach(function (b) {
      b.addEventListener("click", function () { openDrawer(b.dataset.id); });
    });
  }

  function renderCharts() {
    var rs = reelsFor(state.source);
    if (!rs.length) { $("chartsPanel").hidden = true; return; }
    $("chartsPanel").hidden = false;

    var withViews = rs.filter(function (r) { return r.views !== null; })
      .sort(function (a, b) { return b.views - a.views; });
    barChart($("chartViews"), withViews.map(function (r) {
      return { name: r.title, v: r.views, id: r.id };
    }), src().accent);

    stackChart($("chartMix"), rs);

    var conv = rs.filter(function (r) { return r.profileVisits !== null || r.follows !== null; })
      .sort(function (a, b) { return (b.profileVisits || 0) - (a.profileVisits || 0); });
    var convRows = [];
    conv.forEach(function (r) {
      convRows.push({ name: r.title + " · visits", v: r.profileVisits || 0, id: r.id, colour: "#7aa2ff",
                      approx: (r.rounded || []).indexOf("profileVisits") !== -1 });
      convRows.push({ name: r.title + " · follows", v: r.follows || 0, id: r.id, colour: "#6fd1c0",
                      approx: (r.rounded || []).indexOf("follows") !== -1 });
    });
    barChart($("chartConv"), convRows, "#7aa2ff");

    var rates = rs.map(function (r) { return { r: r, v: engRate(r) }; })
      .filter(function (x) { return x.v !== null; })
      .sort(function (a, b) { return b.v - a.v; })
      .map(function (x) {
        return { name: x.r.title, v: +x.v.toFixed(2), id: x.r.id, approx: engApprox(x.r) };
      });
    barChart($("chartRate"), rates, "#c9a0ff", function (v) { return v.toFixed(2) + "%"; });
  }

  /* ---------------- table ---------------- */
  var COLS = [
    ["title", "Reel"], ["views", "Views"], ["viewers", "Viewers"], ["avgWatchSec", "Avg watch"],
    ["likes", "Likes"], ["comments", "Comments"], ["shares", "Shares"], ["saves", "Saves"],
    ["reposts", "Reposts"], ["profileVisits", "Visits"], ["follows", "Follows"],
    ["bioLinkTaps", "Bio taps"], ["_rate", "Eng. rate"]
  ];

  function tableRows() {
    var rs = reelsFor(state.source).slice();
    var q = state.query.trim().toLowerCase();
    if (q) rs = rs.filter(function (r) { return r.title.toLowerCase().indexOf(q) !== -1; });
    if (state.onlyViews) rs = rs.filter(function (r) { return r.views !== null; });
    var k = state.sortKey, d = state.sortDir;
    rs.sort(function (a, b) {
      var av, bv;
      if (k === "title") { av = a.title.toLowerCase(); bv = b.title.toLowerCase(); return av < bv ? -d : av > bv ? d : 0; }
      av = k === "_rate" ? engRate(a) : a[k];
      bv = k === "_rate" ? engRate(b) : b[k];
      if (av === null || av === undefined) return 1;      // nulls always last
      if (bv === null || bv === undefined) return -1;
      return (av - bv) * d;
    });
    return rs;
  }

  function renderTable() {
    var rs0 = reelsFor(state.source);
    if (!rs0.length) { $("tablePanel").hidden = true; return; }
    $("tablePanel").hidden = false;

    $("thead").innerHTML = COLS.map(function (c) {
      var ar = state.sortKey === c[0] ? (state.sortDir === 1 ? " ▲" : " ▼") : "";
      return '<th data-k="' + c[0] + '">' + esc(c[1]) + '<span class="ar">' + ar + "</span></th>";
    }).join("");
    $("thead").querySelectorAll("th").forEach(function (th) {
      th.addEventListener("click", function () {
        var k = th.dataset.k;
        if (state.sortKey === k) state.sortDir *= -1;
        else { state.sortKey = k; state.sortDir = k === "title" ? 1 : -1; }
        save(); renderTable();
      });
    });

    var rows = tableRows();
    $("tbody").innerHTML = rows.map(function (r) {
      var rate = engRate(r);
      var tds = COLS.map(function (c) {
        var k = c[0];
        if (k === "title") {
          return '<td><div class="rname">' + thumb(r, "") + "<span>" + esc(r.title) +
                 (r.crossposted ? '<span class="pill">FB</span>' : "") + "</span></div></td>";
        }
        if (k === "_rate") {
          return "<td>" + (rate === null ? '<span class="na">N/A</span>'
            : (engApprox(r) ? '<span class="approx">~' : "<span>") + rate.toFixed(2) + "%</span>") + "</td>";
        }
        if (k === "avgWatchSec") {
          return "<td>" + (r.avgWatchSec === null ? '<span class="na">N/A</span>' : r.avgWatchSec + "s") + "</td>";
        }
        return "<td>" + cell(r, k) + "</td>";
      });
      return '<tr data-id="' + r.id + '">' + tds.join("") + "</tr>";
    }).join("");

    $("tbody").querySelectorAll("tr").forEach(function (tr) {
      tr.addEventListener("click", function () { openDrawer(tr.dataset.id); });
    });

    $("tblFoot").innerHTML = rows.length + " of " + rs0.length +
      " reels shown. Click a row for full detail. Engagement rate = (likes + comments + shares + saves + reposts) ÷ views, " +
      "computed only where every component and the view count are present.";
  }

  /* ---------------- audience / youtube ---------------- */
  function barRows(title, items) {
    var max = Math.max.apply(null, items.map(function (i) { return i.pct; }));
    return '<div class="aud"><h3>' + esc(title) + "</h3>" + items.map(function (i) {
      return '<div class="row"><span>' + esc(i.label) + '</span><span class="n">' +
             (i.prefix || "") + i.pct + '%</span><span class="track"><span class="fill" style="width:' +
             (i.pct / max * 100) + '%"></span></span></div>';
    }).join("") + "</div>";
  }

  function renderAudience() {
    var s = src();
    var a = s.account;
    if (!a || !a.demographics) { $("audiencePanel").hidden = true; return; }
    $("audiencePanel").hidden = false;
    var d = a.demographics;
    var dash = a.dashboard;
    $("aud").innerHTML =
      (dash
        ? '<div class="aud"><h3>Account dashboard · ' + esc(dash.period) + "</h3>" +
            [["Views", full(dash.views), "+" + full(dash.viewsChangePct) + "% vs previous period"],
             ["Followers", full(dash.followers), "+" + full(dash.followersChangePct) + "%"],
             ["Net followers", "+" + full(dash.netFollowers), ""]].map(function (p) {
              return '<div class="row"><span>' + p[0] + '</span><span class="n">' + p[1] +
                     (p[2] ? ' <em style="color:var(--teal);font-style:normal">' + p[2] + "</em>" : "") +
                     "</span></div>";
            }).join("") +
          '<p class="footnote">Exact figures as shown — this screenshot was not rounded. ' +
          "Instagram counts a view per play here, so this total is not comparable with the per-reel " +
          "figures below and the two are never added together.</p></div>"
        : "") +
      barRows("Gender", d.gender) +
      barRows("Age range", d.age) +
      barRows("Top countries", d.countries) +
      barRows("Top cities", d.cities) +
      '<div class="aud"><h3>Account totals · ' + esc(a.period) + "</h3>" +
        [["Reel views", a.reelViews], ["Viewers", a.viewers], ["Likes", a.likes],
         ["Comments", a.comments], ["Reposts", a.reposts], ["Shares", a.shares],
         ["Saves", a.saves], ["Reels published", a.reelsPublished]].map(function (p) {
          var ap = (a.rounded || []).indexOf(p[0]) !== -1;
          return '<div class="row"><span>' + p[0] + '</span><span class="n">' +
                 (ap ? "~" : "") + fmt(p[1]) + "</span></div>";
        }).join("") +
      '<p class="footnote">' + esc(a.followersNote) + "</p></div>" +
      followerProvenance(a) +
      dataSources(a);

    $("aud").querySelectorAll(".srcitem").forEach(function (b) {
      b.addEventListener("click", function () { openSourceDrawer(+b.dataset.si); });
    });
  }

  /* Each follower reading kept separate, next to the file it came from.
     The three are never merged or averaged — they are three readings at
     three moments, and the UI says so. */
  var FOLLOWER_READINGS = [
    ["followersProfile", "Profile screenshot"],
    ["followersDashboard", "Account dashboard"],
    ["followersPdf", "Follower insights PDF"]
  ];
  function sourceIndexFor(a, field) {
    var list = a.sources || [], i;
    for (i = 0; i < list.length; i++) if (list[i].indexOf(field) !== -1) return i;
    return -1;
  }
  function fileOf(s) { return s.split(" (")[0]; }
  function roleOf(s) {
    var m = s.match(/\(([^]*)\)\s*$/);
    return m ? m[1] : "";
  }
  function followerProvenance(a) {
    if (!a.sources) return "";
    return '<div class="aud"><h3>Follower count · three readings</h3>' +
      FOLLOWER_READINGS.map(function (p) {
        if (a[p[0]] === null || a[p[0]] === undefined) return "";
        var i = sourceIndexFor(a, p[0]);
        return '<div class="row"><span>' + p[1] + '</span><span class="n">' + full(a[p[0]]) +
               '</span><span class="srcref">' + (i >= 0 ? esc(fileOf(a.sources[i])) : "source not recorded") +
               "</span></div>";
      }).join("") +
      '<p class="footnote">Three separate captures, so they differ by a few accounts. ' +
      "They are listed as read and never merged or averaged.</p></div>";
  }
  function dataSources(a) {
    if (!a.sources || !a.sources.length) return "";
    return '<div class="aud"><h3>Data sources · ' + a.sources.length + "</h3>" +
      a.sources.map(function (s, i) {
        return '<button class="srcitem" data-si="' + i + '" title="' + esc(s) + '">' +
               '<span class="f">' + esc(fileOf(s)) + "</span>" +
               '<span class="r">' + esc(roleOf(s).split("—")[0].trim()) + "</span></button>";
      }).join("") +
      '<p class="footnote">Every account-level figure above traces to one of these ' +
      "files. Select one for the fields it supports.</p></div>";
  }

  function openSourceDrawer(i) {
    var a = src().account, s = a.sources[i];
    if (!s) return;
    var role = roleOf(s), parts = role.split("—");
    var fields = (parts[1] || "").trim();
    $("drawerPanel").innerHTML =
      '<button class="dclose" data-close aria-label="Close">&times;</button>' +
      '<div class="dhead"><div><h3>' + esc(fileOf(s)) + "</h3>" +
        '<div class="meta">' + esc(src().handle) + " · account-level source</div></div></div>" +
      '<div class="dsec"><h4>What this is</h4><p class="footnote">' +
        esc(parts[0].trim()) + ".</p></div>" +
      (fields
        ? '<div class="dsec"><h4>Fields it supports</h4><p class="footnote">' + esc(fields) + ".</p></div>"
        : "") +
      '<div class="dsec"><h4>Full reference</h4><p class="footnote">' + esc(s) + "</p></div>" +
      '<div class="dsec"><h4>Note</h4><p class="footnote">Filename as supplied. ' +
        "The two PDFs are different exports despite near-identical names: one carries the " +
        "30-day totals, the other the follower count and demographics.</p></div>";
    $("drawer").classList.add("open");
    $("drawer").setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    $("drawerPanel").focus();
    $("drawerPanel").querySelectorAll("[data-close]").forEach(function (b) {
      b.addEventListener("click", closeDrawer);
    });
  }

  function renderYouTube() {
    var s = src();
    if (s.id !== "youtube") { $("ytPanel").hidden = true; return; }
    $("ytPanel").hidden = false;
    var a = s.account;
    // titles appearing in both lists are flagged, so the two windows never read as a conflict
    var inBoth = {};
    a.topContent.forEach(function (t) {
      if (a.latest.some(function (l) { return l.title === t.title; })) inBoth[t.title] = true;
    });

    $("ytBody").innerHTML =
      '<div class="aud-grid">' +
        '<div class="aud"><h3>Audience by watch behaviour</h3>' +
          '<p class="periodline">' + scopeChip("monthly", a) + " as of " + esc(a.monthlyAudienceAsOf) + "</p>" +
          a.audienceMix.map(function (i) {
            var max = Math.max.apply(null, a.audienceMix.map(function (x) { return x.pct; }));
            return '<div class="row"><span>' + esc(i.label) + '</span><span class="n">' +
                   (i.prefix || "") + i.pct + '%</span><span class="track"><span class="fill" style="width:' +
                   (i.pct / max * 100) + '%"></span></span></div>';
          }).join("") +
          '<p class="footnote">' + esc(a.monthlyAudienceNote) + "</p></div>" +

        '<div class="aud"><h3>Top content · ' + esc(a.topContentWindow) + "</h3>" +
          '<p class="periodline">' + scopeChip("channel", a) + " " + esc(a.topContentWindow) + "</p>" +
          a.topContent.map(function (c) {
            return '<div class="row"><span>' + esc(c.title) +
                   (inBoth[c.title] ? '<span class="pill win">28d</span>' : "") +
                   '</span><span class="n">~' + fmt(c.views) + "</span></div>";
          }).join("") + "</div>" +

        '<div class="aud"><h3>Latest published · ' + esc(a.latestWindow) + "</h3>" +
          '<p class="periodline">' + scopeChip("channel", a) + " " + esc(a.latestWindow) + "</p>" +
          a.latest.map(function (c) {
            return '<div class="row"><span>' + esc(c.title) +
                   (inBoth[c.title] ? '<span class="pill win">since publish</span>' : "") +
                   '</span><span class="n">~' + fmt(c.views) +
                   " · " + fmt(c.likes) + " likes · " + c.comments + " comments</span>" +
                   '<span class="srcref">' + esc(c.age) + "</span></div>";
          }).join("") + "</div>" +

        (Object.keys(inBoth).length
          ? '<div class="aud"><h3>Why one video shows two figures</h3>' +
            '<p class="footnote">' + esc(a.windowOverlapNote) + "</p></div>"
          : "") +

        dataSources(a) +
      "</div>";

    $("ytBody").querySelectorAll(".srcitem").forEach(function (b) {
      b.addEventListener("click", function () { openSourceDrawer(+b.dataset.si); });
    });
  }

  /* ---------------- links & gaps ---------------- */
  function renderLinks() {
    var blocks = [];
    var map = { moon: "moon", absolute: "absoluteIllustration" };
    var key = map[state.source];
    var L = key && D.links[key];
    if (L) {
      blocks.push('<div class="linkblock"><h3>' + esc(L.label) + "</h3><p>" + esc(L.note) +
        '</p><div class="linklist">' + L.urls.map(function (u, i) {
          return '<a href="' + u + '" target="_blank" rel="noopener">' + (i + 1) + ". " +
                 esc(u.replace("https://www.instagram.com/reel/", "").replace(/\/$/, "")) + "</a>";
        }).join("") + "</div></div>");
    }
    $("linksPanel").hidden = !blocks.length;
    $("links").innerHTML = blocks.join("");
  }

  function renderGaps() {
    var s = src(), rs = reelsFor(s.id), items = [];
    rs.forEach(function (r) {
      if (r.gap) items.push("<b>" + esc(r.title) + "</b> — " + esc(r.gap));
    });
    var rounded = rs.filter(function (r) { return (r.rounded || []).length; });
    if (rounded.length) {
      items.push("<b>Rounded figures</b> — " + rounded.length + " of " + rs.length +
        " reels have at least one value Instagram displayed rounded. Those are stored exactly as shown and marked with ~; no precision was invented.");
    }
    var noViews = rs.filter(function (r) { return r.views === null; });
    if (noViews.length) {
      items.push("<b>No view data</b> — " + noViews.map(function (r) { return esc(r.title); }).join(", ") +
        ". Only the Engagement tab was captured, so these are excluded from view totals and engagement rates.");
    }
    if (s.id === "moon" && !s.account) items.push("<b>No account export</b> — " + esc(s.accountNote));
    if (s.id === "absolute") items.push("<b>Follower count</b> — " + esc(s.account.followersNote));
    if (s.id === "youtube") {
      items.push("<b>Channel level only</b> — no per-video export was supplied, so there is no video table for YouTube.");
      if (s.account.sourceGap) items.push("<b>Missing screenshot</b> — " + esc(s.account.sourceGap));
      if (s.account.windowOverlapNote) items.push("<b>Two reporting windows</b> — " + esc(s.account.windowOverlapNote));
      items.push("<b>Metric scope</b> — " + esc(s.account.viewsScopeNote));
    }
    var noThumb = rs.filter(function (r) { return !r.thumb; });
    if (rs.length) items.push("<b>Thumbnails</b> — cropped from the screenshots themselves. " +
      (noThumb.length
        ? noThumb.length + " of " + rs.length + " (" +
          noThumb.map(function (r) { return esc(r.title); }).join(", ") +
          ") show a placeholder rather than a stand-in image."
        : "All " + rs.length + " are real frames from this account's reels."));
    $("gaps").innerHTML = items.map(function (t) { return '<div class="gapitem">' + t + "</div>"; }).join("");
  }

  /* ---------------- drawer ---------------- */
  function openDrawer(id) {
    var r = D.reels.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    var rate = engRate(r);
    function g(label, val, approx) {
      return '<div class="dcell"><div class="k">' + label + '</div><div class="v' +
             (approx ? " approx" : "") + '">' +
             (val === null || val === undefined ? '<span class="na">N/A</span>' : (approx ? "~" : "") + val) +
             "</div></div>";
    }
    function a(k) { return (r.rounded || []).indexOf(k) !== -1; }

    var ratesHtml = Object.keys(r.rates || {}).filter(function (k) { return r.rates[k] !== null && r.rates[k] !== undefined; });
    $("drawerPanel").innerHTML =
      '<button class="dclose" data-close aria-label="Close">&times;</button>' +
      '<div class="dhead">' + thumb(r, "") +
        "<div><h3>" + esc(r.title) + "</h3><div class=\"meta\">" + esc(src().handle) +
        (r.crossposted ? " · crossposted to Facebook" : "") + "</div></div></div>" +

      '<div class="dsec"><h4>Reach</h4><div class="dgrid">' +
        g("Views", full(r.views)) + g("Viewers", full(r.viewers)) +
        g("Accounts reached", full(r.accountsReached)) +
        g("Avg watch", r.avgWatchSec === null ? null : r.avgWatchSec + "s") +
      "</div></div>" +

      '<div class="dsec"><h4>Interactions</h4><div class="dgrid">' +
        g("Likes", full(r.likes), a("likes")) + g("Comments", full(r.comments), a("comments")) +
        g("Shares", full(r.shares), a("shares")) + g("Saves", full(r.saves), a("saves")) +
        g("Reposts", full(r.reposts), a("reposts")) +
      "</div>" +
      (r.likesIG !== null && r.likesIG !== undefined
        ? '<p class="footnote">Split — Instagram ' + full(r.likesIG) + " / Facebook " + full(r.likesFB) +
          " likes; Instagram " + full(r.commentsIG) + " / Facebook " + full(r.commentsFB) +
          " comments. The totals above already include both, so they are not double-counted.</p>"
        : "") +
      "</div>" +

      '<div class="dsec"><h4>Actions after viewing</h4><div class="dgrid">' +
        g("Profile visits", full(r.profileVisits), a("profileVisits")) +
        g("Follows", full(r.follows), a("follows")) +
        g("Bio link taps", full(r.bioLinkTaps)) +
        g("Eng. rate", rate === null ? null : rate.toFixed(2) + "%", engApprox(r)) +
      "</div>" +
      (rate !== null
        ? '<p class="footnote">(' + full(r.likes) + " + " + full(r.comments) + " + " + full(r.shares) +
          " + " + full(r.saves) + " + " + full(r.reposts) + ") ÷ " + full(r.views) + " = " + rate.toFixed(2) + "%</p>"
        : '<p class="footnote">Engagement rate needs views plus all five interaction counts; something is missing here.</p>') +
      "</div>" +

      (ratesHtml.length
        ? '<div class="dsec"><h4>What impacts views</h4><div class="dgrid">' +
          ratesHtml.map(function (k) {
            return g(k + " rate", r.rates[k] + "% " + (r.rated[k] || ""));
          }).join("") + "</div></div>"
        : "") +

      // Provenance is omitted entirely in builds that carry no source filenames
      // (the public one), rather than rendering an empty "Screenshots:" line.
      ((r.sources && r.sources.length) || r.gap || (r.rounded || []).length
        ? '<div class="dsec"><h4>' +
            ((r.sources && r.sources.length) ? "Provenance" : "Notes") + "</h4>" +
          '<p class="footnote">' +
            ((r.sources && r.sources.length) ? "Screenshots: " + esc(r.sources.join(" · ")) + ". " : "") +
            (r.gap ? esc(r.gap) + " " : "") +
            ((r.rounded || []).length ? "Rounded as displayed: " + esc(r.rounded.join(", ")) + "." : "") +
          "</p></div>"
        : "");

    $("drawer").classList.add("open");
    $("drawer").setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    $("drawerPanel").focus();
    $("drawerPanel").querySelectorAll("[data-close]").forEach(function (b) {
      b.addEventListener("click", closeDrawer);
    });
  }
  function closeDrawer() {
    $("drawer").classList.remove("open");
    $("drawer").setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  /* ---------------- CSV ---------------- */
  function exportCSV() {
    var rs = tableRows();
    if (!rs.length) { alert("Nothing to export for this source."); return; }
    var head = ["source", "reel", "views", "viewers", "accounts_reached", "avg_watch_sec",
      "likes", "likes_ig", "likes_fb", "comments", "comments_ig", "comments_fb",
      "shares", "saves", "reposts", "profile_visits", "follows", "bio_link_taps",
      "engagement_rate_pct", "rounded_fields", "screenshots"];
    var lines = [head.join(",")];
    rs.forEach(function (r) {
      var rate = engRate(r);
      var row = [src().handle, r.title, r.views, r.viewers, r.accountsReached, r.avgWatchSec,
        r.likes, r.likesIG, r.likesFB, r.comments, r.commentsIG, r.commentsFB,
        r.shares, r.saves, r.reposts, r.profileVisits, r.follows, r.bioLinkTaps,
        rate === null ? "" : rate.toFixed(2), (r.rounded || []).join(" "), (r.sources || []).join(" ")];
      lines.push(row.map(function (v) {
        if (v === null || v === undefined) return "";
        var s = String(v);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(","));
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "reel-analytics-" + state.source + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  /* ---------------- boot ---------------- */
  function render() {
    renderTabs();
    renderOverview();
    renderBest();
    renderCharts();
    renderTable();
    renderAudience();
    renderYouTube();
    renderLinks();
    renderGaps();
  }

  $("stamp").textContent = D.meta.screenshotCount + " screenshots · extracted " + D.meta.extractedOn;
  $("search").value = state.query;
  $("onlyViews").checked = state.onlyViews;
  $("search").addEventListener("input", function (e) {
    state.query = e.target.value; save(); renderTable();
  });
  $("onlyViews").addEventListener("change", function (e) {
    state.onlyViews = e.target.checked; save(); renderTable();
  });
  $("exportBtn").addEventListener("click", exportCSV);
  $("drawer").querySelector(".drawer-backdrop").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && $("drawer").classList.contains("open")) closeDrawer();
  });

  render();
})();
