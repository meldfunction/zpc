/* Metro map v2: pathways as coloured lines, classes or steps as stops. Reads <script class="metro-data"> inside .metro. No outside requests.
   Two views: all lines at once, or one line on its own (less noise). Conventions follow transit maps: thick even lines, white stops with a dark ring,
   a numbered badge where each line starts, and a double-stroked link where a stop also fits another line. */
(function () {
  var NS = "http://www.w3.org/2000/svg";
  var COL = { lamp: "var(--c-lamp)", rose: "var(--c-rose)", sky: "var(--c-sky)", leaf: "var(--c-leaf)", violet: "var(--c-violet)", ink: "var(--ink)", grey: "var(--muted)" };
  function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function h(t, c, p, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; if (p) p.appendChild(e); return e; }
  function cut(s, n) { return s.length > n ? s.slice(0, n - 1).replace(/\s+$/, "") + "…" : s; }

  function init(root) {
    var data = JSON.parse(root.querySelector("script.metro-data").textContent);
    var stops = data.stops, lines = data.lines, byId = {}, order = [];
    lines.forEach(function (L, n) { L.n = n + 1; byId[L.id] = L; L.stops.forEach(function (s) { var o = stops[s]; (o.lines = o.lines || []).push(L); if (order.indexOf(s) < 0) order.push(s); }); });
    var focusLine = null, hover = null, sel = null, rove = order[0], small = false;

    var tools = h("div", "mm-tools", root), chips = h("div", "mm-chips", tools); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Choose a line");
    var head = h("div", "mm-head", root); head.hidden = true;
    var body = h("div", "mm-body", root), stage = h("div", "mm-stage", body), panel = h("div", "mm-panel", body); panel.setAttribute("aria-live", "polite");
    var legend = h("p", "mm-key small", root);
    legend.textContent = (data.lv ? "A small stop is a beginner session, a larger ring is intermediate, and the largest ring with a centre is advanced. " : "A tall stop is where lines meet. ") + (data.links && data.links.length ? "A double line joins a session that also fits another line." : "");

    var allChip = h("button", "mm-chip all", chips); allChip.type = "button"; allChip.textContent = "All lines";
    var chipEls = {};
    lines.forEach(function (L) {
      var b = h("button", "mm-chip", chips); b.type = "button"; b.setAttribute("aria-pressed", "false");
      var d = h("i", "", b, String(L.n)); d.style.background = COL[L.color] || COL.grey; h("span", "", b, L.name); chipEls[L.id] = b;
      b.addEventListener("click", function () { focusLine = focusLine === L.id ? (small && data.rowLabels ? L.id : null) : L.id; sel = null; sync(true); });
    });
    allChip.addEventListener("click", function () { focusLine = null; sel = null; sync(); });

    function activeSet() { if (focusLine) return [focusLine]; if (hover) return stops[hover].lines.map(function (L) { return L.id; }); return null; }
    function sync(move) {
      small = root.clientWidth < 640; if (small && !focusLine && data.rowLabels) focusLine = lines[0].id;
      if (focusLine && (!sel || stops[sel].lines.every(function (L) { return L.id !== focusLine; })) && data.rowLabels) sel = byId[focusLine].stops[0];
      root.classList.toggle("focus", !!focusLine);
      allChip.hidden = small && data.rowLabels; allChip.setAttribute("aria-pressed", focusLine ? "false" : "true");
      lines.forEach(function (L) { chipEls[L.id].setAttribute("aria-pressed", focusLine === L.id ? "true" : "false"); });
      head.textContent = ""; head.hidden = !focusLine;
      if (focusLine) {
        var L = byId[focusLine], b = h("i", "mm-badge", head, String(L.n)); b.style.background = COL[L.color] || COL.grey;
        var t = h("div", "", head); h("h3", "", t, L.name); h("p", "small", t, L.note ? L.note : L.stops.length + " stops. Follow them in order, or come to just one.");
        if (!(small && data.rowLabels)) { var back = h("button", "mm-back btn alt", head, "Show all lines"); back.type = "button"; back.addEventListener("click", function () { focusLine = null; sel = null; sync(); }); }
      }
      draw(); showPanel();
    }

    function draw() {
      stage.textContent = "";
      var vertical = small || !!focusLine;
      var colW = data.cols > 8 ? 88 : 112, rowH = 92, padL = data.rowLabels && !vertical ? 196 : 44, padT = vertical ? 34 : 88, padR = 120, step = vertical ? 66 : 0;
      var list = order;
      if (vertical) list = data.rowLabels ? byId[focusLine].stops : order.slice().sort(function (a, b) { return stops[a].x - stops[b].x; });
      var pos = {};
      list.forEach(function (s, i) { var o = stops[s]; pos[s] = vertical ? { x: 46, y: padT + i * step } : { x: padL + o.x * colW, y: padT + o.y * rowH }; });
      var W = vertical ? Math.max(300, stage.clientWidth || root.clientWidth - 8) : padL + (data.cols - 1) * colW + padR, H = vertical ? padT + (list.length - 1) * step + 40 : padT + (data.rows - 1) * rowH + 56;
      var svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: vertical ? "100%" : W, height: H, role: "group", "aria-label": data.label || "Map of pathways", focusable: "false", class: "mm-svg" }, stage);
      var act = activeSet(), SW = vertical && focusLine ? 10 : (data.w || 10);
      function ldy(L) { return vertical && focusLine ? 0 : (L.dy || 0); }
      function off(dy) { return vertical ? [dy, 0] : [0, dy]; }
      if (!vertical) (data.links || []).forEach(function (k) {
        var a = pos[k[0]], b = pos[k[1]]; if (!a || !b) return;
        var dx = b.x - a.x, dy = b.y - a.y, sx = dx < 0 ? -1 : 1, mid = { x: a.x + sx * Math.abs(dy), y: b.y }, d = Math.abs(dx) >= Math.abs(dy) ? "M" + a.x + "," + a.y + " L" + mid.x + "," + mid.y + " L" + b.x + "," + b.y : "M" + a.x + "," + a.y + " L" + b.x + "," + b.y;
        el("path", { d: d, class: "mm-link out" }, svg); el("path", { d: d, class: "mm-link in" }, svg);
      });
      lines.forEach(function (L) {
        if (vertical && focusLine && L.id !== focusLine) return;
        var pts = L.stops.filter(function (s) { return pos[s]; }).map(function (s) { var o = off(ldy(L)); return (pos[s].x + o[0]) + "," + (pos[s].y + o[1]); });
        if (pts.length < 2) return;
        if (data.rowLabels && !vertical) pts.unshift((padL - 34) + "," + pos[L.stops[0]].y);
        var p = el("polyline", { points: pts.join(" "), fill: "none", "stroke-width": SW, class: "mm-ln" + (act && act.indexOf(L.id) < 0 ? " off" : "") + (L.dash ? " dash" : ""), "data-line": L.id }, svg);
        p.style.stroke = COL[L.color] || COL.grey;
        if (data.rowLabels && !vertical) {
          var y0 = pos[L.stops[0]].y, g = el("g", { class: "mm-bd" + (act && act.indexOf(L.id) < 0 ? " off" : ""), "data-line": L.id }, svg);
          var r = el("rect", { x: padL - 48, y: y0 - 14, width: 28, height: 28, rx: 7 }, g); r.style.fill = COL[L.color] || COL.grey;
          var n = el("text", { x: padL - 34, y: y0 + 5, "text-anchor": "middle", class: "mm-bn" }, g); n.textContent = L.n;
          var t = el("text", { x: padL - 58, y: y0 + 5, "text-anchor": "end", class: "mm-rl" }, g); t.textContent = L.name;
        }
      });
      list.forEach(function (sid) {
        var o = stops[sid], P = pos[sid], on = !act || o.lines.some(function (L) { return act.indexOf(L.id) >= 0; });
        var here = o.lines.filter(function (L) { return !(vertical && focusLine && L.id !== focusLine); }), dys = here.length ? here.map(ldy) : [0];
        var lo = Math.min.apply(null, dys), hi = Math.max.apply(null, dys), tall = hi - lo > 0;
        var g = el("g", { class: "mm-st" + (on ? "" : " off") + (sel === sid ? " sel" : ""), tabindex: sid === rove ? "0" : "-1", role: "button", "data-id": sid, "aria-label": o.t + (o.lv ? ", " + data.lvNames[o.lv] : "") + ", on " + o.lines.map(function (L) { return L.name; }).join(" and ") }, svg);
        var r = o.lv === 1 ? 7 : o.lv === 3 ? 11 : 9, c = off((lo + hi) / 2), shape;
        if (tall) { var ex = off(hi - lo); shape = el("rect", { x: P.x + c[0] - r - (vertical ? ex[0] / 2 : 0), y: P.y + c[1] - r - (vertical ? 0 : ex[1] / 2), width: 2 * r + (vertical ? ex[0] : 0), height: 2 * r + (vertical ? 0 : ex[1]), rx: r }, g); }
        else shape = el("circle", { cx: P.x + c[0], cy: P.y + c[1], r: r }, g);
        shape.setAttribute("class", "mm-dot");
        if (o.lv === 3) el("circle", { cx: P.x + c[0], cy: P.y + c[1], r: 4, class: "mm-core" }, g);
        var lbl = vertical ? el("text", { x: P.x + 30, y: P.y + 5, class: "mm-lb big" }, g) : el("text", { transform: "translate(" + (P.x + 4) + "," + (P.y + lo - r - 9) + ") rotate(-25)", class: "mm-lb" }, g);
        lbl.textContent = cut(o.s || o.t, vertical ? 44 : 24);
        if (vertical && focusLine && byId[focusLine].start === sid) { var pl = el("rect", { x: P.x + 30, y: P.y - 31, width: 78, height: 18, rx: 9, class: "mm-pill" }, g); var pt = el("text", { x: P.x + 69, y: P.y - 18, "text-anchor": "middle", class: "mm-pt" }, g); pt.textContent = "Start here"; }
        var tt = el("title", {}, g); tt.textContent = o.t;
        g.addEventListener("mouseenter", function () { hover = sid; if (!focusLine) refreshHL(); });
        g.addEventListener("mouseleave", function () { hover = null; if (!focusLine) refreshHL(); });
        g.addEventListener("focus", function () { rove = sid; hover = sid; if (!focusLine) refreshHL(); });
        g.addEventListener("blur", function () { hover = null; if (!focusLine) refreshHL(); });
        g.addEventListener("click", function () { choose(sid); });
        g.addEventListener("keydown", function (e) { keys(e, sid); });
      });
    }
    function refreshHL() {
      var act = activeSet();
      [].forEach.call(stage.querySelectorAll(".mm-st"), function (g) { var o = stops[g.getAttribute("data-id")]; g.classList.toggle("off", !!act && !o.lines.some(function (L) { return act.indexOf(L.id) >= 0; })); });
      [].forEach.call(stage.querySelectorAll("[data-line]"), function (p) { p.classList.toggle("off", !!act && act.indexOf(p.getAttribute("data-line")) < 0); });
    }
    function choose(sid) { sel = sid; rove = sid; showPanel(); [].forEach.call(stage.querySelectorAll(".mm-st"), function (g) { var m = g.getAttribute("data-id") === sid; g.classList.toggle("sel", m); g.setAttribute("tabindex", m ? "0" : "-1"); }); }
    function go(sid) { rove = sid; [].forEach.call(stage.querySelectorAll(".mm-st"), function (g) { var m = g.getAttribute("data-id") === sid; g.setAttribute("tabindex", m ? "0" : "-1"); if (m) g.focus(); }); }
    function keys(e, sid) {
      var k = e.key, o = stops[sid], L = focusLine ? byId[focusLine] : o.lines[0], i = L.stops.indexOf(sid), vert = small || !!focusLine, nx = null;
      if (k === "Enter" || k === " ") { e.preventDefault(); choose(sid); return; }
      if (k === "Escape") { sel = null; focusLine = small && data.rowLabels ? lines[0].id : null; sync(); return; }
      if (k === "ArrowRight" || (k === "ArrowDown" && vert)) nx = L.stops[i + 1];
      else if (k === "ArrowLeft" || (k === "ArrowUp" && vert)) nx = L.stops[i - 1];
      else if ((k === "ArrowDown" || k === "ArrowUp") && data.rowLabels) { var T = lines[lines.indexOf(L) + (k === "ArrowDown" ? 1 : -1)]; if (T) nx = T.stops.slice().sort(function (a, b) { return Math.abs(stops[a].x - o.x) - Math.abs(stops[b].x - o.x); })[0]; }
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
      o.lines.forEach(function (L) { if (L.note && !focusLine) { var p = h("p", "small", panel); h("b", "", p, L.name + ": "); p.appendChild(document.createTextNode(L.note)); } });
      o.lines.forEach(function (L) { if (L.start === sel && L.who) h("p", "mm-start", panel, "Start here if " + L.who + "."); });
      (data.links || []).filter(function (k) { return k[0] === sel || k[1] === sel; }).forEach(function (k) { var a = stops[k[0] === sel ? k[1] : k[0]]; h("p", "small", panel, "Also fits: " + a.t + " (" + a.lines[0].name + ")."); });
      if (o.href) { var a = h("a", "btn", panel, o.cta || "Read more"); a.href = o.href; }
    }
    var w = root.clientWidth;
    window.addEventListener("resize", function () { var n = root.clientWidth; if ((n < 640) !== (w < 640)) { w = n; sync(); } w = n; });
    sync();
  }
  [].forEach.call(document.querySelectorAll(".metro"), init);
})();
