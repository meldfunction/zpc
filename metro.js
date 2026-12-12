/* Metro map: pathways as coloured lines, classes or steps as stops. Reads <script class="metro-data"> inside .metro. No outside requests. */
(function () {
  var NS = "http://www.w3.org/2000/svg";
  var COL = { lamp: "var(--c-lamp)", rose: "var(--c-rose)", sky: "var(--c-sky)", leaf: "var(--c-leaf)", violet: "var(--c-violet)", ink: "var(--ink)", grey: "var(--muted)" };
  function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function h(t, c, p, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; if (p) p.appendChild(e); return e; }
  function cut(s, n) { return s.length > n ? s.slice(0, n - 1).replace(/\s+$/, "") + "…" : s; }

  function init(root) {
    var data = JSON.parse(root.querySelector("script.metro-data").textContent);
    var stops = data.stops, lines = data.lines, byId = {}, order = [];
    lines.forEach(function (L) { byId[L.id] = L; L.stops.forEach(function (s) { var o = stops[s]; (o.lines = o.lines || []).push(L); if (order.indexOf(s) < 0) order.push(s); }); });
    var focusLine = null, hover = null, sel = null, rove = order[0], small = false;

    var tools = h("div", "mm-tools", root), chips = h("div", "mm-chips", tools); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Show one line");
    var stage = h("div", "mm-stage", root), panel = h("div", "mm-panel", root); panel.setAttribute("aria-live", "polite");
    var legend = h("p", "mm-key small", root);
    legend.textContent = data.lv ? "Small dot: beginner. Larger ring: intermediate. Largest ring with a centre: advanced." + (data.links && data.links.length ? " A dashed link joins a class that also fits another line." : "") : "A tall stop is where several lines meet.";

    var allChip = h("button", "mm-chip all", chips); allChip.type = "button"; allChip.textContent = "All lines";
    var chipEls = {};
    lines.forEach(function (L) {
      var b = h("button", "mm-chip", chips); b.type = "button"; b.setAttribute("aria-pressed", "false");
      var d = h("i", "", b); d.style.background = COL[L.color] || COL.grey; h("span", "", b, L.name); chipEls[L.id] = b;
      b.addEventListener("click", function () { focusLine = focusLine === L.id ? null : L.id; if (!focusLine && small) focusLine = lines[0].id; sync(); });
    });
    allChip.addEventListener("click", function () { focusLine = null; sync(); });

    function isSmall() { return root.clientWidth < 640; }
    function activeSet() {
      if (focusLine) return [focusLine];
      if (hover) return stops[hover].lines.map(function (L) { return L.id; });
      return null;
    }
    function sync() {
      small = isSmall(); if (small && !focusLine && data.rowLabels) focusLine = lines[0].id;
      allChip.hidden = small && data.rowLabels; allChip.setAttribute("aria-pressed", focusLine ? "false" : "true");
      lines.forEach(function (L) { chipEls[L.id].setAttribute("aria-pressed", focusLine === L.id ? "true" : "false"); });
      draw(); showPanel();
    }

    function draw() {
      stage.textContent = "";
      var vertical = small, colW = data.cols > 8 ? 86 : 112, rowH = 92, padL = data.rowLabels && !vertical ? 168 : 44, padT = vertical ? 30 : 84, padR = 120;
      var list = order;
      if (vertical) { list = data.rowLabels ? byId[focusLine].stops : order.slice().sort(function (a, b) { return stops[a].x - stops[b].x; }); }
      var pos = {};
      list.forEach(function (s, i) { var o = stops[s]; pos[s] = vertical ? { x: 52, y: padT + i * 64 } : { x: padL + o.x * colW, y: padT + o.y * rowH }; });
      var W = vertical ? Math.max(280, root.clientWidth - 8) : padL + (data.cols - 1) * colW + padR, H = vertical ? padT + (list.length - 1) * 64 + 40 : padT + (data.rows - 1) * rowH + 56;
      var svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: vertical ? "100%" : W, height: H, role: "group", "aria-label": data.label || "Map of pathways", focusable: "false" }, stage);
      svg.setAttribute("class", "mm-svg");
      var act = activeSet(), W7 = data.w || 7;
      function off(dy) { return vertical ? [dy, 0] : [0, dy]; }
      (data.links || []).forEach(function (k) { if (pos[k[0]] && pos[k[1]]) el("line", { x1: pos[k[0]].x, y1: pos[k[0]].y, x2: pos[k[1]].x, y2: pos[k[1]].y, class: "mm-link" }, svg); });
      lines.forEach(function (L) {
        if (vertical && data.rowLabels && L.id !== focusLine) return;
        var pts = L.stops.filter(function (s) { return pos[s]; }).map(function (s) { var o = off(L.dy || 0); return (pos[s].x + o[0]) + "," + (pos[s].y + o[1]); });
        if (pts.length < 2) return;
        var p = el("polyline", { points: pts.join(" "), fill: "none", "stroke-width": W7, class: "mm-ln" + (act && act.indexOf(L.id) < 0 ? " off" : "") + (L.dash ? " dash" : "") }, svg);
        p.style.stroke = COL[L.color] || COL.grey;
      });
      if (data.rowLabels && !vertical) lines.forEach(function (L) { var s = pos[L.stops[0]]; if (!s) return; var t = el("text", { x: padL - 26, y: s.y + 5, "text-anchor": "end", class: "mm-rl" + (act && act.indexOf(L.id) < 0 ? " off" : "") }, svg); t.textContent = L.name; });
      list.forEach(function (sid) {
        var o = stops[sid], P = pos[sid], on = !act || o.lines.some(function (L) { return act.indexOf(L.id) >= 0; });
        var dys = o.lines.filter(function (L) { return !(vertical && data.rowLabels && L.id !== focusLine); }).map(function (L) { return L.dy || 0; });
        var lo = Math.min.apply(null, dys), hi = Math.max.apply(null, dys), tall = hi - lo > 0;
        var g = el("g", { class: "mm-st" + (on ? "" : " off") + (sel === sid ? " sel" : ""), tabindex: sid === rove ? "0" : "-1", role: "button", "data-id": sid, "aria-label": o.t + (o.lv ? ", " + data.lvNames[o.lv] : "") + ", on " + o.lines.map(function (L) { return L.name; }).join(" and ") }, svg);
        var r = o.lv === 1 ? 7 : o.lv === 3 ? 11 : 9, c = off((lo + hi) / 2), shape;
        if (tall) { var ex = off(hi - lo); shape = el("rect", { x: P.x + c[0] - r - (vertical ? ex[0] / 2 : 0), y: P.y + c[1] - r - (vertical ? 0 : ex[1] / 2), width: 2 * r + (vertical ? ex[0] : 0), height: 2 * r + (vertical ? 0 : ex[1]), rx: r }, g); }
        else shape = el("circle", { cx: P.x + c[0], cy: P.y + c[1], r: r }, g);
        shape.setAttribute("class", "mm-dot");
        if (o.lv === 3) el("circle", { cx: P.x + c[0], cy: P.y + c[1], r: 4, class: "mm-core" }, g);
        var lbl = vertical ? el("text", { x: P.x + 26, y: P.y + 5, class: "mm-lb" }, g) : el("text", { transform: "translate(" + (P.x + 4) + "," + (P.y + lo - r - 8) + ") rotate(-25)", class: "mm-lb" }, g);
        lbl.textContent = cut(o.s || o.t, vertical ? 36 : 20);
        var hit = el("title", {}, g); hit.textContent = o.t;
        g.addEventListener("mouseenter", function () { hover = sid; if (!focusLine) refreshHL(); });
        g.addEventListener("mouseleave", function () { hover = null; if (!focusLine) refreshHL(); });
        g.addEventListener("focus", function () { rove = sid; hover = sid; if (!focusLine) refreshHL(); });
        g.addEventListener("blur", function () { hover = null; if (!focusLine) refreshHL(); });
        g.addEventListener("click", function () { choose(sid); });
        g.addEventListener("keydown", function (e) { keys(e, sid, list); });
      });
    }
    function refreshHL() {
      var act = activeSet();
      [].forEach.call(stage.querySelectorAll(".mm-st"), function (g) { var o = stops[g.getAttribute("data-id")]; g.classList.toggle("off", !!act && !o.lines.some(function (L) { return act.indexOf(L.id) >= 0; })); });
      [].forEach.call(stage.querySelectorAll(".mm-ln"), function (p, i) { var vis = lines.filter(function (L) { return !(small && data.rowLabels && L.id !== focusLine) && L.stops.length > 1; })[i]; if (vis) p.classList.toggle("off", !!act && act.indexOf(vis.id) < 0); });
    }
    function choose(sid) { sel = sid; rove = sid; showPanel(); [].forEach.call(stage.querySelectorAll(".mm-st"), function (g) { g.classList.toggle("sel", g.getAttribute("data-id") === sid); g.setAttribute("tabindex", g.getAttribute("data-id") === sid ? "0" : "-1"); }); }
    function go(sid) { rove = sid; [].forEach.call(stage.querySelectorAll(".mm-st"), function (g) { var m = g.getAttribute("data-id") === sid; g.setAttribute("tabindex", m ? "0" : "-1"); if (m) g.focus(); }); }
    function keys(e, sid, list) {
      var k = e.key, o = stops[sid], L = focusLine ? byId[focusLine] : o.lines[0], i = L.stops.indexOf(sid);
      if (k === "Enter" || k === " ") { e.preventDefault(); choose(sid); return; }
      if (k === "Escape") { sel = null; focusLine = small && data.rowLabels ? lines[0].id : null; sync(); return; }
      var nx = null;
      if (k === "ArrowRight" || k === "ArrowDown" && small) nx = L.stops[i + 1];
      else if (k === "ArrowLeft" || k === "ArrowUp" && small) nx = L.stops[i - 1];
      else if ((k === "ArrowDown" || k === "ArrowUp") && !small && data.rowLabels) { var j = lines.indexOf(L) + (k === "ArrowDown" ? 1 : -1), T = lines[j]; if (T) nx = T.stops.slice().sort(function (a, b) { return Math.abs(stops[a].x - o.x) - Math.abs(stops[b].x - o.x); })[0]; }
      else if (k === "Home") nx = L.stops[0]; else if (k === "End") nx = L.stops[L.stops.length - 1];
      if (nx) { e.preventDefault(); go(nx); }
    }
    function showPanel() {
      panel.textContent = "";
      if (!sel) { h("p", "mm-empty", panel, data.empty || "Pick a stop to see what it is."); return; }
      var o = stops[sel], names = o.lines.map(function (L) { return L.name; }).join(", ");
      h("h3", "", panel, o.t);
      h("p", "mm-meta small", panel, [o.lv ? data.lvNames[o.lv] : "", names, o.m || ""].filter(Boolean).join(" · "));
      if (o.d) h("p", "", panel, o.d);
      o.lines.forEach(function (L) { if (L.note) { var p = h("p", "small", panel); var b = h("b", "", p, L.name + ": "); p.appendChild(document.createTextNode(L.note)); } });
      var also = (data.links || []).filter(function (k) { return k[0] === sel || k[1] === sel; }).map(function (k) { return stops[k[0] === sel ? k[1] : k[0]]; });
      also.forEach(function (a) { h("p", "small", panel, "Also fits: " + a.t + " (" + a.lines[0].name + ")."); });
      if (o.href) { var a = h("a", "btn", panel, o.cta || "Read more"); a.href = o.href; }
    }
    var w = root.clientWidth;
    window.addEventListener("resize", function () { var n = root.clientWidth; if ((n < 640) !== (w < 640)) { w = n; sync(); } w = n; });
    sync();
  }
  [].forEach.call(document.querySelectorAll(".metro"), init);
})();
