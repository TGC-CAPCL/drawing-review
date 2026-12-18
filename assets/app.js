(function () {
  "use strict";
  var D = window.DRP_DATA;
  var $app = document.getElementById("app");
  var SEV_RANK = { High: 0, Medium: 1, Low: 2 };
  var LBL = { agree: "Agree, draft RFI", no: "Not an issue", info: "Needs info" };
  var ST = { agree: "Agreed", no: "Not an issue", info: "Needs info" };

  /* ---------- storage (per browser; Phase 1 moves this to a shared database) ---------- */
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  var user = load("drp-user", null);
  var decisions = load("drp-decisions", {}); // {reviewId: {findingId: {v, note, at, by}}}

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function review(id) { return D.reviews.filter(function (r) { return r.id === id; })[0]; }
  function dec(rid, fid) { return (decisions[rid] || {})[fid] || null; }
  function setDec(rid, fid, patch) {
    decisions[rid] = decisions[rid] || {};
    var cur = decisions[rid][fid] || {};
    var next = Object.assign({}, cur, patch, { at: Date.now(), by: user ? user.name : "You" });
    if (!next.v && !next.note) delete decisions[rid][fid]; else decisions[rid][fid] = next;
    save("drp-decisions", decisions);
  }
  function progress(r) {
    var n = r.findings.length, d = r.findings.filter(function (f) { var x = dec(r.id, f.id); return x && x.v; }).length;
    return { n: n, d: d, pct: n ? Math.round(100 * d / n) : 0 };
  }
  function highOpen(r) { return r.findings.filter(function (f) { var x = dec(r.id, f.id); return f.sev === "High" && !(x && x.v === "no"); }).length; }
  function agreed() {
    var out = [];
    D.reviews.forEach(function (r) { r.findings.forEach(function (f) { var x = dec(r.id, f.id); if (x && x.v === "agree") out.push({ r: r, f: f, d: x }); }); });
    return out;
  }
  function toast(msg) {
    var t = document.getElementById("toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(t._h); t._h = setTimeout(function () { t.hidden = true; }, 3500);
  }
  function initials(n) { return (n || "?").slice(0, 2).toUpperCase(); }

  /* ---------- shell ---------- */
  function top() {
    return '<header class="top"><a class="brand" href="#/today">THE GARRETT <span>COMPANIES</span></a><span class="sep" aria-hidden="true"></span>' +
      '<span class="app-name">Drawing Review</span><div class="who"><span class="avatar" aria-hidden="true">' + esc(initials(user.name)) + '</span>' +
      '<span>' + esc(user.name) + '<br><span class="small" style="color:#b8c0c7">' + esc(user.role) + '</span></span>' +
      '<button class="btn ghost-dark" type="button" data-act="signout">Sign out</button></div></header>';
  }
  function nav(cur) {
    var open = D.reviews.filter(function (r) { var p = progress(r); return r.findings.length && p.d < p.n; }).length;
    var items = [["today", "Today", ""], ["reviews", "Drawing Reviews", open], ["rfis", "RFI Drafts", agreed().length || ""], ["trust", "Trust Scorecard", ""], ["about", "About this pilot", ""]];
    return '<nav class="nav" aria-label="Main">' + items.map(function (i) {
      return '<a href="#/' + i[0] + '"' + (cur === i[0] ? ' aria-current="page"' : "") + '>' + i[1] + (i[2] !== "" ? ' <span class="count">' + i[2] + "</span>" : "") + "</a>";
    }).join("") + '<div class="foot">Claude prepares. You decide. Procore stays the system of record.</div></nav>';
  }
  function shell(cur, body) {
    $app.innerHTML = top() + '<div class="layout">' + nav(cur) + '<main id="main" tabindex="-1">' + body +
      '<p class="sample">Drawing Review pilot · Phase 0 prototype. Sample data for preview only: no drawings, no pricing. Decisions save in this browser until Phase 1.</p></main></div>';
  }

  /* ---------- pages ---------- */
  function pLogin() {
    $app.innerHTML = '<div class="login"><div class="box"><div class="brand" style="color:#243038">THE GARRETT <span style="color:#0971ce">COMPANIES</span></div>' +
      '<h1 style="font-size:34px">Drawing Review</h1><p class="muted" style="margin:0">Pilot · authorized users only.</p>' +
      '<button class="btn" type="button" disabled title="Comes in Phase 1">Sign in with Microsoft (Phase 1)</button>' +
      '<div><h2 style="font-size:18px">Demo sign-in</h2><p class="small muted" style="margin:2px 0 8px">Pick a pilot user. Sample data only.</p><div class="list">' +
      D.users.map(function (u) { return '<button class="persona" type="button" data-user="' + u.id + '"><span class="avatar" aria-hidden="true">' + esc(initials(u.name)) + '</span><span><strong style="font-weight:600">' + esc(u.name) + '</strong><br><span class="small muted">' + esc(u.role) + "</span></span></button>"; }).join("") +
      "</div></div></div></div>";
  }

  function pToday() {
    var revs = D.reviews.filter(function (r) { return r.findings.length; });
    var high = revs.reduce(function (a, r) { return a + highOpen(r); }, 0);
    var todo = revs.reduce(function (a, r) { var p = progress(r); return a + (p.n - p.d); }, 0);
    var hour = new Date().getHours(), greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
    var nextUp = [];
    revs.forEach(function (r) { r.findings.forEach(function (f) { if (!(dec(r.id, f.id) || {}).v) nextUp.push({ r: r, f: f }); }); });
    nextUp.sort(function (a, b) { return SEV_RANK[a.f.sev] - SEV_RANK[b.f.sev]; });
    shell("today",
      '<div class="page-head"><div><h1>' + greet + ", " + esc(user.name) + '</h1><p class="muted" style="margin:4px 0 0">Design risk across the pilot jobs.</p></div></div>' +
      '<div class="band grid g4" style="margin-bottom:18px">' +
      stat(revs.length, "Reviews open") + stat(high, "High findings not cleared") + stat(todo, "Findings still to decide") + stat(agreed().length, "RFI drafts ready for the PM") + "</div>" +
      '<div class="grid g2"><section class="card accent pad"><h2>Decide next</h2><p class="small muted" style="margin:2px 0 10px">Highest severity first.</p><ol class="list" style="list-style:decimal;padding-left:20px">' +
      (nextUp.slice(0, 5).map(function (x) { return '<li><a href="#/review/' + x.r.id + "/" + x.f.id + '">' + esc(x.f.id) + "</a> " + sev(x.f.sev) + " " + esc(x.f.title) + ' <span class="small muted">· ' + esc(x.r.job) + "</span></li>"; }).join("") || "<li>Nothing left to decide.</li>") +
      '</ol></section><section class="card pad"><h2>Jobs by open risk</h2><div class="tablebox"><table><thead><tr><th>Job</th><th>High open</th><th>Decided</th></tr></thead><tbody>' +
      revs.map(function (r) { var p = progress(r); return '<tr class="link" data-go="#/review/' + r.id + '"><td><a href="#/review/' + r.id + '">' + esc(r.job) + '</a><br><span class="small muted">' + esc(r.kind) + "</span></td><td><strong>" + highOpen(r) + "</strong></td><td>" + p.d + " of " + p.n + "</td></tr>"; }).join("") +
      "</tbody></table></div></section></div>");
  }
  function stat(n, l) { return '<div><div class="n">' + n + '</div><div class="l">' + esc(l) + "</div></div>"; }
  function sev(s) { return '<span class="sev ' + s + '">' + s.toUpperCase() + "</span>"; }

  function pReviews() {
    shell("reviews",
      '<div class="page-head"><div><h1>Drawing reviews</h1><p class="muted" style="margin:4px 0 0">Set-vs-set reviews and coordination checks. Open one to decide on findings and draft RFIs.</p></div>' +
      '<div class="actions"><a class="btn primary" href="#/new">Start a review</a></div></div>' +
      '<div class="card tablebox"><table><thead><tr><th>Review</th><th>Sets compared</th><th>Findings</th><th style="min-width:170px">Decided</th><th></th></tr></thead><tbody>' +
      D.reviews.map(function (r) {
        var p = progress(r), live = r.findings.length > 0;
        return '<tr' + (live ? ' class="link" data-go="#/review/' + r.id + '"' : "") + '><td><strong style="font-weight:600;color:#243038">' + esc(r.job) + '</strong><br><span class="small muted">' + esc(r.kind) + " · " + esc(r.state) + "</span></td>" +
          "<td>" + esc(r.oldSet) + '<br><span class="muted">→</span> ' + esc(r.newSet) + "</td>" +
          "<td>" + (live ? sev("High") + " " + r.findings.filter(function (f) { return f.sev === "High"; }).length + ' <span class="muted">of ' + r.findings.length + "</span>" : '<span class="muted">Phase 1</span>') + "</td>" +
          "<td>" + (live ? '<div class="bar"><i style="width:' + p.pct + '%"></i></div><span class="small muted">' + p.d + " of " + p.n + " decided</span>" : "") + "</td>" +
          "<td>" + (live ? '<a href="#/review/' + r.id + '">Open</a>' : "") + "</td></tr>";
      }).join("") + "</tbody></table></div>");
  }

  function pNew() {
    shell("reviews",
      '<div class="page-head"><div><h1>Start a review</h1><p class="muted" style="margin:4px 0 0">Pick a job and two sets. In Phase 2 the sweep runs overnight and the review lands in your list.</p></div></div>' +
      '<form class="card accent pad grid g3" onsubmit="return false"><label class="f">Job<select><option>46B EPC Plaza</option><option>25-008 Allison Pointe</option><option>Mission Farms (EPC)</option><option>Alta Vista</option></select></label>' +
      '<label class="f">Older set<select><option>100% DD V2.0 · 9/3/26</option></select></label><label class="f">Newer set<select><option>50% CD · 11/20/26</option></select></label>' +
      '<label class="f">Review type<select><option>Set vs set (full sweep)</option><option>Shop drawing coordination</option><option>Spec vs drawing only</option></select></label>' +
      '<label class="f" style="grid-column:span 2">Notes for the reviewer<input type="text" placeholder="Anything the sweep should look at first"></label>' +
      '<div><button class="btn primary" type="button" data-act="queue">Queue the review</button></div></form>' +
      '<p class="notice" style="margin-top:14px">Prototype: this form shows the flow. Sets will come from the job\'s SharePoint folder or a Procore download; nothing is sent anywhere.</p>');
  }

  /* ---------- workspace ---------- */
  var ws = { filter: "all", sheet: 0, mode: "overlay" };
  function pReview(rid, fid) {
    var r = review(rid); if (!r || !r.findings.length) { location.hash = "#/reviews"; return; }
    var list = r.findings.slice().sort(function (a, b) { return SEV_RANK[a.sev] - SEV_RANK[b.sev] || a.id.localeCompare(b.id); });
    var f = list.filter(function (x) { return x.id === fid; })[0] || list[0];
    if (ws._fid !== f.id) { ws.sheet = 0; ws._fid = f.id; }
    var p = progress(r), d = dec(r.id, f.id) || {};
    var shown = list.filter(function (x) {
      var v = (dec(r.id, x.id) || {}).v;
      return ws.filter === "all" || (ws.filter === "todo" && !v) || (ws.filter === "high" && x.sev === "High") || (ws.filter === "agree" && v === "agree");
    });
    var idx = list.indexOf(f);
    $app.innerHTML = top() + '<div class="ws">' +
      '<div class="ws-bar"><a href="#/reviews">← Drawing reviews</a><h1>' + esc(r.job) + " · " + esc(r.kind) + '</h1><span class="small" style="color:#b8c0c7">' + esc(r.oldSet) + " → " + esc(r.newSet) + "</span>" +
      '<div class="prog"><div class="bar"><i style="width:' + p.pct + '%"></i></div>' + p.d + " of " + p.n + " decided</div></div>" +
      '<aside class="ws-list" aria-label="Findings"><div class="filters"><div class="chips" role="group" aria-label="Filter">' +
      [["all", "All"], ["todo", "To decide"], ["high", "High"], ["agree", "Agreed"]].map(function (c) { return '<button type="button" class="chip" data-filter="' + c[0] + '" aria-pressed="' + (ws.filter === c[0]) + '">' + c[1] + "</button>"; }).join("") +
      '</div><span class="small muted">' + esc(r.engineNote) + "</span></div><div class=\"items\">" +
      (shown.map(function (x) {
        var v = (dec(r.id, x.id) || {}).v;
        return '<button type="button" class="fitem' + (v ? " decided" : "") + '" data-f="' + x.id + '" aria-current="' + (x.id === f.id) + '"><div class="row">' + sev(x.sev) + ' <strong style="font-weight:600">' + esc(x.id) + "</strong>" +
          (v ? ' <span class="st ' + v + '">' + ST[v] + "</span>" : "") + '</div><div class="t">' + esc(x.title) + "</div></button>";
      }).join("") || '<p class="pad muted">Nothing matches this filter.</p>') + "</div></aside>" +
      '<section class="ws-view" aria-label="Sheet viewer"><div class="chips" role="group" aria-label="Show">' +
      [["old", "Older set"], ["new", "Newer set"], ["overlay", "Overlay"]].map(function (m) { return '<button type="button" class="chip" data-mode="' + m[0] + '" aria-pressed="' + (ws.mode === m[0]) + '">' + m[1] + "</button>"; }).join("") +
      '<span class="small muted" style="margin-left:auto">' + esc(f.sheets[ws.sheet].no) + " · " + esc(f.sheets[ws.sheet].t) + "</span></div>" +
      '<div class="viewer">' + sheetSvg(f, ws.sheet, ws.mode) + "</div>" +
      '<p class="small muted" style="margin:0">Prototype sheet: the real viewer shows the actual sheet with the engine\'s clouds. Red = only in the newer set; grey dashed = removed.</p></section>' +
      '<aside class="ws-side" aria-label="Finding detail"><div class="row" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' + sev(f.sev) + " <strong>" + esc(f.id) + '</strong><span class="small muted">Div ' + esc(f.csi) + " · to " + esc(f.to) + "</span></div>" +
      "<h2>" + esc(f.title) + '</h2><p style="margin:0">' + esc(f.detail) + "</p>" +
      '<div class="chips" role="group" aria-label="Sheets cited">' + f.sheets.map(function (s, i) { return '<button type="button" class="sheetchip" data-sheet="' + i + '" aria-pressed="' + (i === ws.sheet) + '" title="' + esc(s.t) + '">' + esc(s.no) + "</button>"; }).join("") + "</div>" +
      '<div><div class="small muted" style="margin-bottom:6px">Your call</div><div class="decide">' +
      ["agree", "no", "info"].map(function (v) { return '<button type="button" class="btn ' + v + '" data-v="' + v + '" aria-pressed="' + (d.v === v) + '">' + LBL[v] + "</button>"; }).join("") + "</div></div>" +
      '<label class="f">Reason (kept with the decision)<input type="text" id="note" value="' + esc(d.note || "") + '" placeholder="Why?"></label>' +
      (d.v ? '<p class="small muted" style="margin:0">Decided by ' + esc(d.by) + " · " + new Date(d.at).toLocaleString() + "</p>" : "") +
      '<div class="rfi"><div class="small muted">Draft question to ' + esc(f.to) + ' (the PM sends it; nothing is sent from here)</div><p>' + esc(f.question) + '</p><button type="button" class="btn" data-act="copyq">Copy question</button></div>' +
      '<div style="display:flex;justify-content:space-between;gap:8px;margin-top:auto"><a class="btn" href="#/review/' + r.id + "/" + list[(idx - 1 + list.length) % list.length].id + '">← Previous</a>' +
      '<span class="kbd">J / K to move · A, N, I to decide</span><a class="btn" href="#/review/' + r.id + "/" + list[(idx + 1) % list.length].id + '">Next →</a></div></aside></div>';
    $app.dataset.rid = r.id; $app.dataset.fid = f.id;
  }

  function sheetSvg(f, si, mode) {
    var W = 1000, H = 640, c = f.cloud, cx = c[0] * W, cy = c[1] * H, cw = c[2] * W, ch = c[3] * H;
    var g = "#8794a0", lt = "#b8c0c7", red = "#b23b30";
    var showNew = mode !== "old", showOld = mode !== "new";
    var body = "";
    if (f.view === "schedule") {
      for (var i = 0; i < 12; i++) { var y = 90 + i * 40; body += '<line x1="70" y1="' + y + '" x2="860" y2="' + y + '" stroke="' + lt + '"/>'; }
      [70, 230, 420, 600, 860].forEach(function (x) { body += '<line x1="' + x + '" y1="90" x2="' + x + '" y2="530" stroke="' + lt + '"/>'; });
      body += '<rect x="70" y="60" width="790" height="30" fill="#f2f3f5" stroke="' + g + '"/><text x="84" y="80" font-size="14" fill="#475560" font-family="Inter,Arial">SCHEDULE</text>';
    } else if (f.view === "elevation") {
      body += '<line x1="60" y1="540" x2="860" y2="540" stroke="' + g + '" stroke-width="3"/>' +
        '<rect x="120" y="140" width="640" height="400" fill="none" stroke="' + g + '" stroke-width="2"/>';
      for (var k = 0; k < 4; k++) for (var j = 0; j < 6; j++) body += '<rect x="' + (150 + j * 100) + '" y="' + (170 + k * 90) + '" width="56" height="54" fill="none" stroke="' + lt + '"/>';
    } else if (f.view === "profile") {
      body += '<polyline points="60,300 200,320 340,310 480,350 620,340 760,380 860,370" fill="none" stroke="' + g + '" stroke-width="2"/>' +
        '<polyline points="60,420 860,470" fill="none" stroke="' + lt + '" stroke-width="2" stroke-dasharray="10 6"/>';
      for (var q = 0; q < 9; q++) body += '<line x1="' + (60 + q * 100) + '" y1="200" x2="' + (60 + q * 100) + '" y2="540" stroke="#e7e8ea"/>';
    } else {
      body += '<rect x="70" y="70" width="790" height="480" fill="none" stroke="' + g + '" stroke-width="3"/>';
      [267, 465, 662].forEach(function (x) { body += '<line x1="' + x + '" y1="70" x2="' + x + '" y2="550" stroke="' + lt + '"/>'; });
      [230, 390].forEach(function (y) { body += '<line x1="70" y1="' + y + '" x2="860" y2="' + y + '" stroke="' + lt + '"/>'; });
      body += '<rect x="70" y="230" width="790" height="160" fill="#f8f9fa" stroke="none"/><text x="90" y="315" font-size="14" fill="#5f6e79" font-family="Inter,Arial">CORRIDOR</text>';
    }
    var changed = "";
    if (showOld) changed += '<rect x="' + (cx + cw * 0.15) + '" y="' + (cy + ch * 0.55) + '" width="' + (cw * 0.5) + '" height="' + (ch * 0.18) + '" fill="none" stroke="' + g + '" stroke-dasharray="6 5" stroke-width="2"/>';
    if (showNew) changed += '<rect x="' + (cx + cw * 0.2) + '" y="' + (cy + ch * 0.25) + '" width="' + (cw * 0.6) + '" height="' + (ch * 0.18) + '" fill="rgba(178,59,48,.12)" stroke="' + red + '" stroke-width="2.5"/>';
    var cloud = '<rect x="' + (cx - 10) + '" y="' + (cy - 10) + '" width="' + (cw + 20) + '" height="' + (ch + 20) + '" rx="28" fill="none" stroke="#c98a12" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/>' +
      '<rect x="' + (cx - 10) + '" y="' + (cy - 40) + '" width="' + (f.id.length * 11 + 24) + '" height="26" rx="4" fill="#c98a12"/><text x="' + (cx + 2) + '" y="' + (cy - 22) + '" font-size="15" font-weight="600" fill="#1b252b" font-family="Inter,Arial">' + esc(f.id) + "</text>";
    var tb = '<rect x="880" y="20" width="100" height="600" fill="none" stroke="' + g + '" stroke-width="2"/><text x="930" y="560" text-anchor="middle" font-size="22" font-weight="600" fill="#243038" font-family="Barlow Condensed,Arial">' + esc(f.sheets[si].no) + "</text>" +
      '<text x="930" y="590" text-anchor="middle" font-size="11" fill="#475560" font-family="Inter,Arial">' + (mode === "old" ? "OLDER SET" : "NEWER SET") + "</text>";
    return '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Prototype view of sheet ' + esc(f.sheets[si].no) + ' with the finding clouded"><rect width="' + W + '" height="' + H + '" fill="#fff"/>' + body + changed + cloud + tb + "</svg>";
  }

  function pRfis() {
    var rows = agreed();
    shell("rfis",
      '<div class="page-head"><div><h1>RFI drafts</h1><p class="muted" style="margin:4px 0 0">Every finding someone agreed with becomes a draft question. The PM edits and sends it from Procore.</p></div>' +
      '<div class="actions"><button class="btn" type="button" data-act="csv"' + (rows.length ? "" : " disabled") + '>Export RFI log (CSV)</button></div></div>' +
      (rows.length ? '<div class="card tablebox"><table><thead><tr><th>Finding</th><th>Job</th><th>To</th><th>Draft question</th><th>Agreed by</th></tr></thead><tbody>' +
        rows.map(function (x) { return '<tr><td><a href="#/review/' + x.r.id + "/" + x.f.id + '">' + esc(x.f.id) + "</a><br>" + sev(x.f.sev) + "</td><td>" + esc(x.r.job) + "</td><td>" + esc(x.f.to) + "</td><td>" + esc(x.f.question) + "</td><td>" + esc(x.d.by) + "</td></tr>"; }).join("") +
        "</tbody></table></div>" : '<p class="notice">No drafts yet. Open a review and choose <strong>Agree, draft RFI</strong> on a finding.</p>'));
  }

  function pTrust() {
    var b = D.backtest, max = b.byDivision[0][1];
    shell("trust",
      '<div class="page-head"><div><h1>Trust scorecard</h1><p class="muted" style="margin:4px 0 0">The engine is scored against what really happened on a finished job: its RFIs and change orders.</p></div></div>' +
      '<div class="band grid g4" style="margin-bottom:18px">' + stat(b.rfis, "RFIs labelled on " + b.job) + stat(b.realProblem, "Pointed to a real document problem") + stat(b.designChanged, "Made the designer change the drawings") + stat(b.coConfirmed + "/" + b.coRfis, "RFIs behind paid change orders confirmed real") + "</div>" +
      '<div class="grid g2"><section class="card pad"><h2>Where the problems were</h2><p class="small muted" style="margin:2px 0 12px">' + b.catchable + " of " + b.rfis + " Inspire RFIs could have been caught from the drawings and specs. Top divisions:</p>" +
      b.byDivision.map(function (d) { return '<div class="hbar" style="margin-bottom:8px"><span>Div ' + esc(d[0]) + '</span><span class="track"><i style="width:' + Math.round(100 * d[1] / max) + '%"></i></span><strong style="text-align:right">' + d[1] + "</strong></div>"; }).join("") +
      '</section><section class="card accent pad"><h2>Release gate</h2><p>A new engine version is run against the answer key before it can be used. If the catch rate on the test jobs drops, it does not ship.</p>' +
      '<ul><li>' + esc(b.control.job) + ": " + b.control.caught + " of " + b.control.mustCatch + " must-catch items found by code.</li><li>Inspire catch rate: <strong>[from the back-test run]</strong></li></ul></section></div>");
  }

  function pAbout() {
    shell("about",
      '<div class="page-head"><div><h1>About this pilot</h1></div></div><div class="grid g2">' +
      '<section class="card accent pad"><h2>What this is</h2><p>The Phase 0 prototype of the Drawing Review platform: one place to open a set-vs-set review, decide on each finding, and turn agreed findings into RFI drafts.</p><p>Pilot users: ' + D.users.map(function (u) { return esc(u.name); }).join(", ") + ".</p></section>" +
      '<section class="card pad"><h2>Rules</h2><ul><li>Claude prepares; a person decides.</li><li>Nothing is sent to subs, owners or architects from this site.</li><li>Procore and Sage Intacct stay the systems of record.</li><li>This public site holds sample data only. Real reviews load after Microsoft sign-in, from Garrett\'s SharePoint, in Phase 1.</li></ul></section>' +
      '<section class="card pad"><h2>Phases</h2><ol><li><strong>Prototype</strong> (this site): the flow, with sample data.</li><li><strong>Real data</strong>: Microsoft sign-in; reviews and decisions read from SharePoint.</li><li><strong>Engine in the app</strong>: start a review here; release gate on every change.</li><li><strong>Portfolio</strong>: all jobs; Procore read-only.</li></ol></section>' +
      '<section class="card pad"><h2>Give feedback</h2><p>Tell the Drawing Review lane what to change: which screens you use, what is missing, what is noise.</p><button class="btn" type="button" data-act="reset">Clear my demo decisions</button></section></div>');
  }

  /* ---------- router ---------- */
  function route() {
    var h = location.hash.replace(/^#\/?/, "").split("/");
    if (!user) { pLogin(); return; }
    switch (h[0]) {
      case "reviews": pReviews(); break;
      case "new": pNew(); break;
      case "review": pReview(h[1], h[2]); break;
      case "rfis": pRfis(); break;
      case "trust": pTrust(); break;
      case "about": pAbout(); break;
      default: pToday();
    }
  }
  window.addEventListener("hashchange", function () { route(); var m = document.getElementById("main"); if (m) m.focus({ preventScroll: true }); window.scrollTo(0, 0); });

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("button, tr[data-go]"); if (!t) return;
    if (t.dataset.user) { user = D.users.filter(function (u) { return u.id === t.dataset.user; })[0]; save("drp-user", user); location.hash = "#/today"; route(); return; }
    if (t.dataset.go && !e.target.closest("a")) { location.hash = t.dataset.go; return; }
    var rid = $app.dataset.rid, fid = $app.dataset.fid;
    if (t.dataset.filter) { ws.filter = t.dataset.filter; route(); return; }
    if (t.dataset.mode) { ws.mode = t.dataset.mode; route(); return; }
    if (t.dataset.sheet) { ws.sheet = +t.dataset.sheet; route(); return; }
    if (t.dataset.f) { location.hash = "#/review/" + rid + "/" + t.dataset.f; return; }
    if (t.dataset.v) { decide(t.dataset.v); return; }
    switch (t.dataset.act) {
      case "signout": user = null; try { localStorage.removeItem("drp-user"); } catch (x) {} location.hash = ""; route(); break;
      case "queue": toast("Prototype: in Phase 2 this queues the overnight sweep."); break;
      case "copyq": copy(review(rid).findings.filter(function (f) { return f.id === fid; })[0].question); break;
      case "csv": csv(); break;
      case "reset": decisions = {}; save("drp-decisions", decisions); toast("Your demo decisions are cleared."); route(); break;
    }
  });
  function decide(v) {
    var rid = $app.dataset.rid, fid = $app.dataset.fid, cur = dec(rid, fid) || {};
    var note = (document.getElementById("note") || {}).value || "";
    setDec(rid, fid, { v: cur.v === v ? null : v, note: note });
    toast(cur.v === v ? fid + ": decision cleared" : fid + ": " + ST[v] + (v === "agree" ? " · RFI draft added" : ""));
    route();
  }
  document.addEventListener("change", function (e) {
    if (e.target.id === "note") { setDec($app.dataset.rid, $app.dataset.fid, { note: e.target.value }); toast("Reason saved"); }
  });
  document.addEventListener("keydown", function (e) {
    if (!/^#\/review\//.test(location.hash) || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key.toLowerCase(), r = review($app.dataset.rid); if (!r) return;
    var list = r.findings.slice().sort(function (a, b) { return SEV_RANK[a.sev] - SEV_RANK[b.sev] || a.id.localeCompare(b.id); });
    var i = list.map(function (f) { return f.id; }).indexOf($app.dataset.fid);
    if (k === "j") location.hash = "#/review/" + r.id + "/" + list[(i + 1) % list.length].id;
    else if (k === "k") location.hash = "#/review/" + r.id + "/" + list[(i - 1 + list.length) % list.length].id;
    else if (k === "a") decide("agree"); else if (k === "n") decide("no"); else if (k === "i") decide("info");
  });
  function copy(text) {
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast("Question copied"); }, function () { toast("Copy blocked by the browser"); });
    else toast("Copy not available in this browser");
  }
  function csv() {
    var q = function (s) { return '"' + String(s).replace(/"/g, '""').replace(/\r?\n/g, " ") + '"'; };
    var lines = [["Finding", "Severity", "Job", "To", "Question", "Agreed by", "Reason"].map(q).join(",")];
    agreed().forEach(function (x) { lines.push([x.f.id, x.f.sev, x.r.job, x.f.to, x.f.question, x.d.by, x.d.note || ""].map(q).join(",")); });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv" }));
    a.download = "rfi-drafts.csv"; document.body.appendChild(a); a.click(); a.remove();
  }
  route();
})();
