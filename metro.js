/* Metro map v3: pathways as coloured lines, stages or classes as stops. Reads <script class="metro-data"> inside .metro. No outside requests.
   Three views: (1) every line on a grid, lines meeting where a class also fits another line (when data.layout exists);
   (2) one line on its own, grouped into stages (less noise); (3) a plain row layout for maps without a layout (the Guide).
   Transit conventions: thick even lines at 45 and 90 degrees, white stops with a dark ring, a numbered badge where each line starts,
   a double outline where two lines meet, a double stroke where a class also fits another line. */
(function () {
  var NS = "http://www.w3.org/2000/svg";
  var COL = { lamp: "var(--c-lamp)", rose: "var(--c-rose)", sky: "var(--c-sky)", leaf: "var(--c-leaf)", violet: "var(--c-violet)", ink: "var(--ink)", grey: "var(--muted)" };
  function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function h(t, c, p, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; if (p) p.appendChild(e); return e; }
  function cut(s, n) { return s.length > n ? s.slice(0, n - 1).replace(/\s+$/, "") + "…" : s; }

  function init(root) {
    var data = JSON.parse(root.querySelector("script.metro-data").textContent);
    var stops = data.stops, lines = data.lines, nodes = data.nodes || {}, layout = data.layout || null, byId = {}, order = [];
    lines.forEach(function (L, n) {
      L.n = n + 1; byId[L.id] = L;
      L.stops.forEach(function (s) { var o = stops[s]; (o.lines = o.lines || []).push(L); if (order.indexOf(s) < 0) order.push(s); });
      (L.nodes || []).forEach(function (s) { var o = nodes[s]; (o.lines = o.lines || []).push(L); });
    });
    var at = {};   /* stops sharing one place are an interchange: each belongs to every line there */
    Object.keys(nodes).forEach(function (k) { var o = nodes[k], key = o.pos.join(","); (at[key] = at[key] || []).push(k); });
    Object.keys(at).forEach(function (key) { var g = at[key]; if (g.length < 2) return; g.forEach(function (k) { nodes[k].mates = g.filter(function (j) { return j !== k; }); g.forEach(function (j) { nodes[j].lines.forEach(function (L) { if (nodes[k].lines.indexOf(L) < 0) nodes[k].lines.push(L); }); }); }); });
    function info(id) { return stops[id] || nodes[id]; }
    var BP = layout ? 760 : 640, route = null, focusLine = null, hover = null, sel = null, rove = layout ? Object.keys(nodes)[0] : order[0], small = false;

    var startBox = null;
    if (data.starts && data.starts.length) {
      startBox = h("div", "mm-starts", root); h("p", "mm-sq", startBox, "Where are you starting? Pick the sentence that sounds like you."); var sl = h("div", "mm-sl", startBox);
      data.starts.forEach(function (q) { var b = h("button", "mm-sb", sl, q.t); b.type = "button"; b.setAttribute("aria-pressed", "false"); b.setAttribute("data-s", q.id); b.addEventListener("click", function () { route = route === q ? null : q; focusLine = null; sel = null; if (route && small && data.rowLabels) { focusLine = route.line; sel = route.first; } sync(); }); });
    }
    var tools = h("div", "mm-tools", root), chips = h("div", "mm-chips", tools); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Choose a line");
    var head = h("div", "mm-head", root); head.hidden = true;
    var body = h("div", "mm-body", root), stage = h("div", "mm-stage", body), panel = h("div", "mm-panel", body); panel.setAttribute("aria-live", "polite");
    var tray = null;
    if (data.tray && data.tray.length) {
      tray = h("div", "mm-tray", root); h("h3", "", tray, "Drop-in help"); h("p", "small", tray, "Single sessions. Come to one, no path needed.");
      var tl = h("div", "mm-tray-list", tray);
      data.tray.forEach(function (s) { var b = h("button", "btn alt", tl, stops[s].s || stops[s].t); b.type = "button"; b.addEventListener("click", function () { focusLine = null; sel = s; sync(); panel.scrollIntoView({ block: "nearest" }); }); });
    }
    var ideaBox = null, ideasById = {};
    if (data.ideas && data.ideas.length) {
      ideaBox = h("details", "mm-tray mm-ideas", root); var isum = h("summary", "", ideaBox); h("h3", "", isum, "Ideas we could teach"); h("span", "small", isum, " Not scheduled. Open to see them, then tell us if you want one.");
      var il = h("div", "mm-tray-list", ideaBox);
      data.ideas.forEach(function (q) { ideasById[q.id] = q; var b = h("button", "btn alt mm-idea", il, q.t); b.type = "button"; b.addEventListener("click", function () { focusLine = null; sel = "idea:" + q.id; sync(); panel.scrollIntoView({ block: "nearest" }); }); });
    }
    var legend = h("p", "mm-key small", root);
    if (layout) legend.hidden = true;
    legend.textContent = (data.lv ? (layout ? "Each stop is a stage. A small ring is beginner, a larger ring is intermediate, and the largest ring with a centre is advanced. Press a stop to see its classes. " : "A small stop is a beginner session, a larger ring is intermediate, and the largest ring with a centre is advanced. ") : "A tall stop is where lines meet. ") + (layout ? "A double outline is where two lines meet. A dashed ring marks a class that also fits another line." : data.links && data.links.length ? "A double line joins a session that also fits another line." : "");

    var allChip = h("button", "mm-chip all", chips); allChip.type = "button"; allChip.textContent = "All lines";
    var chipEls = {};
    lines.forEach(function (L) {
      var b = h("button", "mm-chip", chips); b.type = "button"; b.setAttribute("aria-pressed", "false");
      var d = h("i", "", b, String(L.n)); d.style.background = COL[L.color] || COL.grey; h("span", "", b, L.name); chipEls[L.id] = b;
      b.addEventListener("click", function () { route = null; focusLine = focusLine === L.id ? (small && data.rowLabels ? L.id : null) : L.id; sel = null; sync(true); });
    });
    allChip.addEventListener("click", function () { route = null; focusLine = null; sel = null; sync(); });

    function activeSet() { if (focusLine) return [focusLine]; if (route && !hover) return [route.line]; if (hover) return info(hover).lines.map(function (L) { return L.id; }); return null; }
    function sync(move) {
      small = root.clientWidth < BP; if (small && !focusLine && data.rowLabels) focusLine = lines[0].id;
      if (focusLine && data.rowLabels && (!sel || !stops[sel] || stops[sel].lines.every(function (L) { return L.id !== focusLine; }))) sel = byId[focusLine].stops[0];
      root.classList.toggle("focus", !!focusLine);
      allChip.hidden = small && data.rowLabels; allChip.setAttribute("aria-pressed", focusLine ? "false" : "true");
      lines.forEach(function (L) { chipEls[L.id].setAttribute("aria-pressed", focusLine === L.id ? "true" : "false"); });
      if (tray) tray.hidden = !!focusLine;
      if (ideaBox) ideaBox.hidden = !!focusLine;
      if (startBox) [].forEach.call(startBox.querySelectorAll(".mm-sb"), function (b) { b.setAttribute("aria-pressed", route && route.id === b.getAttribute("data-s") ? "true" : "false"); });
      head.textContent = ""; head.hidden = !focusLine;
      if (focusLine) {
        var L = byId[focusLine], b = h("i", "mm-badge", head, String(L.n)); b.style.background = COL[L.color] || COL.grey;
        var t = h("div", "", head); h("h3", "", t, L.name); h("p", "small", t, L.note ? L.note : L.stops.length + " stops. Follow them in order, or come to just one.");
        if (!(small && data.rowLabels)) { var back = h("button", "mm-back btn alt", head, "Show all lines"); back.type = "button"; back.addEventListener("click", function () { focusLine = null; sel = null; sync(); }); }
      }
      draw(); showPanel();
    }

    function stageOf(L, sid) { var f = null; (L.nodes || []).forEach(function (k) { if (nodes[k].sessions.indexOf(sid) >= 0) f = nodes[k]; }); return f; }

    function draw() { if (layout && !focusLine && !small) drawGrid(); else drawRows(); }

    function drawGrid() {
      stage.textContent = "";
      var frame = h("div", "mm-frame", stage), svg = el("svg", { viewBox: "0 0 " + layout.w + " " + layout.h, role: "group", "aria-label": data.label || "Map of pathways", focusable: "false", class: "mm-svg mm-grid" }, frame);
      var vb = { x: 0, y: 0, w: layout.w, h: layout.h }, moved = false;
      function setVB() { svg.setAttribute("viewBox", vb.x + " " + vb.y + " " + vb.w + " " + vb.h); frame.classList.toggle("zoomed", vb.w < layout.w - 1); }
      function clampVB() { vb.x = Math.max(0, Math.min(layout.w - vb.w, vb.x)); vb.y = Math.max(0, Math.min(layout.h - vb.h, vb.y)); }
      function zoom(f, cx, cy) { var nw = Math.max(layout.w / 4, Math.min(layout.w, vb.w / f)), k = nw / vb.w; if (cx == null) { cx = vb.x + vb.w / 2; cy = vb.y + vb.h / 2; } vb.x = cx - (cx - vb.x) * k; vb.y = cy - (cy - vb.y) * k; vb.w = nw; vb.h = nw * layout.h / layout.w; clampVB(); setVB(); }
      function fit() { vb.x = 0; vb.y = 0; vb.w = layout.w; vb.h = layout.h; setVB(); }
      function toSvg(e) { var r = svg.getBoundingClientRect(); return [vb.x + (e.clientX - r.left) / r.width * vb.w, vb.y + (e.clientY - r.top) / r.height * vb.h]; }
      var ctl = h("div", "mm-zoom", frame); ctl.setAttribute("role", "group"); ctl.setAttribute("aria-label", "Zoom the map");
      [["Zoom out", "−", function () { zoom(1 / 1.4); }], ["Show the whole map", "Fit", fit], ["Zoom in", "+", function () { zoom(1.4); }]].forEach(function (q) { var b = h("button", "mm-zb", ctl, q[1]); b.type = "button"; b.setAttribute("aria-label", q[0]); b.title = q[0]; b.addEventListener("click", q[2]); });
      var drag = null;
      svg.addEventListener("pointerdown", function (e) { if (e.button !== 0 && e.pointerType === "mouse") return; drag = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y, on: false }; });
      svg.addEventListener("pointermove", function (e) {
        if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.on) { if (Math.abs(dx) + Math.abs(dy) < 6 || vb.w >= layout.w - 1) return; drag.on = true; moved = true; try { svg.setPointerCapture(e.pointerId); } catch (x) {} frame.classList.add("dragging"); }
        var r = svg.getBoundingClientRect(); vb.x = drag.vx - dx / r.width * vb.w; vb.y = drag.vy - dy / r.height * vb.h; clampVB(); setVB();
      });
      function endDrag() { drag = null; frame.classList.remove("dragging"); }
      svg.addEventListener("pointerup", endDrag); svg.addEventListener("pointercancel", endDrag);
      frame.addEventListener("click", function (e) { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
      frame.addEventListener("wheel", function (e) { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); var p = toSvg(e); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, p[0], p[1]); }, { passive: false });
      svg.addEventListener("dblclick", function (e) { var p = toSvg(e); zoom(1.6, p[0], p[1]); });
      frame.addEventListener("keydown", function (e) { if (e.key === "+" || e.key === "=") { zoom(1.4); e.preventDefault(); } else if (e.key === "-" || e.key === "_") { zoom(1 / 1.4); e.preventDefault(); } else if (e.key === "0") { fit(); e.preventDefault(); } });
      frame.addEventListener("focusin", function (e) { var g = e.target.closest && e.target.closest(".mm-st"); if (!g || vb.w >= layout.w - 1) return; var n = nodes[g.getAttribute("data-id")]; if (!n) return; if (n.pos[0] < vb.x + 60 || n.pos[0] > vb.x + vb.w - 60 || n.pos[1] < vb.y + 40 || n.pos[1] > vb.y + vb.h - 40) { vb.x = n.pos[0] - vb.w / 2; vb.y = n.pos[1] - vb.h / 2; clampVB(); setVB(); } });
      h("p", "mm-cap small", stage, "Starts zoomed out so you can see every line. Press + to zoom in and drag to move. Fit shows it all again.");
      var act = activeSet();
      var kx = 620, ky = 6, kg = el("g", { class: "mm-kg" }, svg); el("rect", { x: kx, y: ky, width: 520, height: 80, rx: 12, class: "mm-kb" }, kg);
      [[8, "Beginner"], [10, "Intermediate"], [12, "Advanced"]].forEach(function (q, i) { var cx = kx + 30 + i * 170; el("circle", { cx: cx, cy: ky + 24, r: q[0], class: "mm-dot" }, kg); if (i === 2) el("circle", { cx: cx, cy: ky + 24, r: 4, class: "mm-core" }, kg); var t = el("text", { x: cx + 22, y: ky + 29, class: "mm-kt" }, kg); t.textContent = q[1]; });
      el("circle", { cx: kx + 30, cy: ky + 58, r: 8, class: "mm-ring" }, kg); el("circle", { cx: kx + 30, cy: ky + 58, r: 3, class: "mm-dot" }, kg); var k1 = el("text", { x: kx + 52, y: ky + 63, class: "mm-kt" }, kg); k1.textContent = "Two lines meet";
      el("circle", { cx: kx + 200, cy: ky + 58, r: 10, class: "mm-dot" }, kg); el("circle", { cx: kx + 200, cy: ky + 58, r: 15, class: "mm-also" }, kg); var k2 = el("text", { x: kx + 226, y: ky + 63, class: "mm-kt" }, kg); k2.textContent = "Also fits another line";
      if (!data.lv) kg.setAttribute("display", "none");
      (data.joins || []).forEach(function (j) { var a = nodes[j[0]].pos, b = nodes[j[1]].pos, d = "M" + a[0] + "," + a[1] + " L" + b[0] + "," + b[1]; el("path", { d: d, class: "mm-link out" }, svg); el("path", { d: d, class: "mm-link in" }, svg); });
      lines.forEach(function (L) {
        if (!L.pts) return;
        var p = el("polyline", { points: L.pts.map(function (q) { return q.join(","); }).join(" "), fill: "none", "stroke-width": 10, class: "mm-ln" + (act && act.indexOf(L.id) < 0 ? " off" : ""), "data-line": L.id }, svg);
        p.style.stroke = COL[L.color] || COL.grey;
        var g = el("g", { class: "mm-bd" + (act && act.indexOf(L.id) < 0 ? " off" : ""), "data-line": L.id }, svg);
        var r = el("rect", { x: L.badge[0] - 14, y: L.badge[1] - 14, width: 28, height: 28, rx: 7 }, g); r.style.fill = COL[L.color] || COL.grey;
        var n = el("text", { x: L.badge[0], y: L.badge[1] + 5, "text-anchor": "middle", class: "mm-bn" }, g); n.textContent = L.n;
        if (L.tag) { var tg = el("text", { x: L.tag[1], y: L.tag[2], "text-anchor": L.tag[3], class: "mm-tg" }, g); tg.textContent = L.tag[0]; }
      });
      Object.keys(nodes).forEach(function (id) {
        var o = nodes[id], P = { x: o.pos[0], y: o.pos[1] }, on = !act || o.lines.some(function (L) { return act.indexOf(L.id) >= 0; });
        var rt = route && (o.sessions.indexOf(route.first) >= 0 ? "1" : o.sessions.indexOf(route.next) >= 0 ? "2" : ""), g = el("g", { class: "mm-st" + (on ? "" : " off") + (sel === id ? " sel" : "") + (rt ? " route" : ""), tabindex: id === rove ? "0" : "-1", role: "button", "data-id": id, "aria-label": (rt ? (rt === "1" ? "First stop. " : "Next stop. ") : "") + o.t + (o.lv ? ", " + data.lvNames[o.lv] : "") + ", " + o.sessions.length + (o.sessions.length === 1 ? " class" : " classes") + ", on " + o.lines.map(function (L) { return L.name; }).join(" and ") }, svg);
        var r = o.lv === 1 ? 8 : o.lv === 3 ? 12 : 10, second = o.mates && at[o.pos.join(",")].indexOf(id) > 0;
        if (o.mates && !second) el("circle", { cx: P.x, cy: P.y, r: r + 7, class: "mm-ring" }, g);
        el("circle", { cx: P.x, cy: P.y, r: r, class: "mm-dot" }, g);
        if (o.lv === 3) el("circle", { cx: P.x, cy: P.y, r: 4, class: "mm-core" }, g);
        if (o.also) el("circle", { cx: P.x, cy: P.y, r: r + 5, class: "mm-also" }, g);
        if (rt) { el("circle", { cx: P.x, cy: P.y - 0, r: r + 10, class: "mm-rt" }, g); el("circle", { cx: P.x + r + 8, cy: P.y - r - 8, r: 11, class: "mm-rn" }, g); var rn = el("text", { x: P.x + r + 8, y: P.y - r - 3, "text-anchor": "middle", class: "mm-rnt" }, g); rn.textContent = rt; }
        var lb = o.lab, t = el("text", { x: P.x + lb[0], y: P.y + lb[1], "text-anchor": lb[2], class: "mm-lb big" }, g); t.textContent = o.s;
        var tt = el("title", {}, g); tt.textContent = o.t;
        g.addEventListener("mouseenter", function () { hover = id; refreshHL(); });
        g.addEventListener("mouseleave", function () { hover = null; refreshHL(); });
        g.addEventListener("focus", function () { rove = id; hover = id; refreshHL(); });
        g.addEventListener("blur", function () { hover = null; refreshHL(); });
        g.addEventListener("click", function () { choose(id); });
        g.addEventListener("keydown", function (e) { keys(e, id); });
      });
    }

    function drawRows() {
      stage.textContent = "";
      var vertical = small || !!focusLine;
      var colW = data.cols > 8 ? 88 : 112, rowH = 92, padL = data.rowLabels && !vertical ? 196 : 44, padT = vertical ? 34 : 88, padR = 120, step = vertical ? 66 : 0;
      var list = order;
      if (vertical) list = data.rowLabels ? byId[focusLine].stops : order.slice().sort(function (a, b) { return stops[a].x - stops[b].x; });
      var pos = {}, heads = [], y = padT, lastStage = null;
      list.forEach(function (s, i) {
        var o = stops[s];
        if (vertical) {
          var sg = focusLine && layout ? stageOf(byId[focusLine], s) : null;
          if (sg && sg !== lastStage) { if (i > 0) y += 18; heads.push({ y: y, t: sg.t, k: sg.sessions.length }); y += 36; lastStage = sg; }
          pos[s] = { x: 46, y: y }; y += step;
        } else pos[s] = { x: padL + o.x * colW, y: padT + o.y * rowH };
      });
      var W = vertical ? Math.max(300, stage.clientWidth || root.clientWidth - 8) : padL + (data.cols - 1) * colW + padR, H = vertical ? y - step + 40 : padT + (data.rows - 1) * rowH + 56;
      var svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: vertical ? "100%" : W, height: H, role: "group", "aria-label": data.label || "Map of pathways", focusable: "false", class: "mm-svg" }, stage);
      var act = activeSet(), SW = vertical && focusLine ? 10 : (data.w || 10);
      function ldy(L) { return vertical && focusLine ? 0 : (L.dy || 0); }
      function off(dy) { return vertical ? [dy, 0] : [0, dy]; }
      heads.forEach(function (hd) { var t = el("text", { x: 20, y: hd.y, class: "mm-sg" }, svg); t.textContent = hd.t + " (" + hd.k + (hd.k === 1 ? " class)" : " classes)"); });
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
        if (vertical && focusLine && byId[focusLine].start === sid) { el("rect", { x: P.x + 30, y: P.y - 31, width: 78, height: 18, rx: 9, class: "mm-pill" }, g); var pt = el("text", { x: P.x + 69, y: P.y - 18, "text-anchor": "middle", class: "mm-pt" }, g); pt.textContent = "Start here"; }
        var tt = el("title", {}, g); tt.textContent = o.t;
        g.addEventListener("mouseenter", function () { hover = sid; if (!focusLine) refreshHL(); });
        g.addEventListener("mouseleave", function () { hover = null; if (!focusLine) refreshHL(); });
        g.addEventListener("focus", function () { rove = sid; hover = sid; if (!focusLine) refreshHL(); });
        g.addEventListener("blur", function () { hover = null; if (!focusLine) refreshHL(); });
        g.addEventListener("click", function () { choose(sid); });
        g.addEventListener("keydown", function (e) { keys(e, sid); });
      });
    }
    function partnersOf(id) {
      var out = [], o = nodes[id]; if (!o || stops[id]) return out;
      (data.links || []).forEach(function (k) { o.sessions.forEach(function (s) { var other = k[0] === s ? k[1] : k[1] === s ? k[0] : null; if (other) Object.keys(nodes).forEach(function (n) { if (n !== id && nodes[n].sessions.indexOf(other) >= 0 && out.indexOf(n) < 0 && !(nodes[id].mates || []).some(function (m) { return m === n; })) out.push(n); }); }); });
      return out;
    }
    function markPartners(id) { var ps = id ? partnersOf(id) : []; [].forEach.call(stage.querySelectorAll(".mm-st"), function (g) { g.classList.toggle("partner", ps.indexOf(g.getAttribute("data-id")) >= 0); }); }
    function refreshHL() {
      var act = activeSet();
      [].forEach.call(stage.querySelectorAll(".mm-st"), function (g) { var o = info(g.getAttribute("data-id")); g.classList.toggle("off", !!act && !o.lines.some(function (L) { return act.indexOf(L.id) >= 0; })); });
      [].forEach.call(stage.querySelectorAll("[data-line]"), function (p) { p.classList.toggle("off", !!act && act.indexOf(p.getAttribute("data-line")) < 0); });
      markPartners(hover || (sel && nodes[sel] ? sel : null));
    }
    function choose(sid) { sel = sid; rove = sid; showPanel(); markPartners(nodes[sid] ? sid : null); [].forEach.call(stage.querySelectorAll(".mm-st"), function (g) { var m = g.getAttribute("data-id") === sid; g.classList.toggle("sel", m); g.setAttribute("tabindex", m ? "0" : "-1"); }); }
    function go(sid) { rove = sid; [].forEach.call(stage.querySelectorAll(".mm-st"), function (g) { var m = g.getAttribute("data-id") === sid; g.setAttribute("tabindex", m ? "0" : "-1"); if (m) g.focus(); }); }
    function keys(e, sid) {
      var k = e.key, o = info(sid), isNode = !!nodes[sid] && !stops[sid], L = focusLine ? byId[focusLine] : o.lines[0], seq = isNode ? L.nodes : L.stops, i = seq.indexOf(sid), vert = small || !!focusLine, nx = null;
      if (k === "Enter" || k === " ") { e.preventDefault(); choose(sid); return; }
      if (k === "Escape") { sel = null; focusLine = small && data.rowLabels ? lines[0].id : null; sync(); return; }
      if (k === "ArrowRight" || (k === "ArrowDown" && (vert || isNode))) nx = seq[i + 1];
      else if (k === "ArrowLeft" || (k === "ArrowUp" && (vert || isNode))) nx = seq[i - 1];
      else if ((k === "ArrowDown" || k === "ArrowUp") && data.rowLabels && !isNode) { var T = lines[lines.indexOf(L) + (k === "ArrowDown" ? 1 : -1)]; if (T) nx = T.stops.slice().sort(function (a, b) { return Math.abs(stops[a].x - o.x) - Math.abs(stops[b].x - o.x); })[0]; }
      else if (k === "Home") nx = seq[0]; else if (k === "End") nx = seq[seq.length - 1];
      if (nx) { e.preventDefault(); go(nx); }
    }
    function levelWord(o) { return o.lv ? data.lvNames[o.lv] : ""; }
    function chipsBlock(o) {
      if (!o.habits || !o.habits.length) return;
      var p = h("p", "mm-tags", panel); o.habits.forEach(function (x) { h("span", "mm-tag", p, x); }); (o.dims || []).forEach(function (x) { h("span", "mm-tag dim", p, x); });
    }
    function journeyBlock(o, id) {
      var j = o.journey; if (!j) return;
      h("p", "mm-sub", panel, "A journey through this stop");
      var ol = h("ol", "mm-journey", panel);
      function step(k, v) { var li = h("li", "", ol); h("b", "", li, k + ": "); if (typeof v === "string") li.appendChild(document.createTextNode(v)); else { var a = h("a", "", li, v.t); a.href = v.href; } }
      if (j.notice) step("Notice", j.notice);
      if (j.try) step("Try", j.try);
      if (j.keep) step("Keep", j.keep);
      if (j.deeper && j.deeper.length) { var li = h("li", "", ol); h("b", "", li, "Go deeper: "); j.deeper.forEach(function (d, i) { if (i) li.appendChild(document.createTextNode(", ")); var a = h("a", "", li, d.t); a.href = d.href; a.rel = "noopener"; }); }
      var L = o.lines && byId[o.line] || o.lines[0], i = L.nodes ? L.nodes.indexOf(id) : -1; if (i >= 0 && L.nodes[i + 1]) step("Next stop", nodes[L.nodes[i + 1]].t);
    }
    function storiesBlock(list) {
      if (!list.length) return;
      h("p", "mm-sub", panel, list.length === 1 ? "A story that goes with this" : "Stories that go with this");
      var u = h("ul", "mm-stories", panel); list.forEach(function (x) { var li = h("li", "", u), a = h("a", "", li, x.t); a.href = x.href; });
    }
    function showPanel() {
      panel.textContent = "";
      if (!sel && route) {
        h("h3", "", panel, "Start here if: " + (/^I /.test(route.t) ? route.t : route.t.charAt(0).toLowerCase() + route.t.slice(1)));
        [["First", route.first], ["Then", route.next]].forEach(function (q, i) { var p = h("p", "mm-rp", panel); h("b", "", p, q[0] + ": "); var b = h("button", "mm-cls", p, stops[q[1]].t); b.type = "button"; h("span", "small", p, " " + [data.lvNames[stops[q[1]].lv], stops[q[1]].m].filter(Boolean).join(", ")); b.addEventListener("click", function () { focusLine = stops[q[1]].lines[0].id; sel = q[1]; sync(true); }); });
        if (route.note) h("p", "small", panel, route.note);
        var fb = h("button", "btn", panel, "Follow this line"); fb.type = "button"; fb.addEventListener("click", function () { focusLine = route.line; sel = null; sync(true); });
        return;
      }
      if (!sel) { h("p", "mm-empty", panel, data.empty || "Pick a stop to see what it is."); return; }
      if (sel.indexOf("idea:") === 0) {
        var iq = ideasById[sel.slice(5)]; h("h3", "", panel, iq.t); h("p", "mm-meta small", panel, "Idea · not scheduled"); h("p", "", panel, iq.note);
        var ia = h("a", "btn", panel, "Tell us you want this"); ia.href = "ask.html"; return;
      }
      var o = info(sel), names = o.lines.map(function (L) { return L.name; }).join(", ");
      h("h3", "", panel, o.t);
      if (nodes[sel] && !stops[sel] && o.kind === "step") {
        h("p", "mm-meta small", panel, [o.meta, o.lines.filter(function (L) { return L.id !== "steps"; }).map(function (L) { return L.name; }).join(", ")].filter(Boolean).join(" · ")); h("p", "", panel, o.note);
        o.lines.forEach(function (L) { if (L.note && L.id !== "steps") { var p = h("p", "small", panel); h("b", "", p, L.name + ": "); p.appendChild(document.createTextNode(L.note)); } });
        if (o.href) { var sa = h("a", "btn", panel, o.cta || "Read more"); sa.href = o.href; } return;
      }
      if (nodes[sel] && !stops[sel] && o.kind === "habit") {
        h("p", "mm-meta small", panel, "The last stop of " + o.lines[0].name + " · a habit, not a class"); h("p", "", panel, o.note); chipsBlock(o); return;
      }
      if (nodes[sel] && !stops[sel]) {
        h("p", "mm-meta small", panel, [levelWord(o), names, o.sessions.length + (o.sessions.length === 1 ? " class" : " classes"), "Ask for it"].filter(Boolean).join(" · "));
        h("p", "mm-sub", panel, "Classes in this stop. Press one to follow its line.");
        var ul = h("ul", "mm-classes", panel);
        o.sessions.forEach(function (s) { var li = h("li", "", ul), b = h("button", "mm-cls", li, stops[s].t); b.type = "button"; h("span", "small", li, " " + [data.lvNames[stops[s].lv], stops[s].m].filter(Boolean).join(", ")); b.addEventListener("click", function () { focusLine = o.line && byId[o.line] ? o.line : stops[s].lines[0].id; sel = s; sync(true); }); });
        (data.links || []).forEach(function (k) { o.sessions.forEach(function (s) { if (k[0] === s || k[1] === s) { var other = stops[k[0] === s ? k[1] : k[0]], p = h("p", "small", panel); h("b", "", p, "Also fits: "); p.appendChild(document.createTextNode(other.t + " (" + other.lines[0].name + ")." + (k[2] ? " " + k[2] : ""))); } }); });
        var st = []; o.sessions.forEach(function (s) { (data.stories && data.stories[s] || []).forEach(function (x) { st.push(x); }); });
        storiesBlock(st); journeyBlock(o, sel); chipsBlock(o);
        var ab = h("a", "btn", panel, "Ask for a seat"); ab.href = "ask.html";
        return;
      }
      h("p", "mm-meta small", panel, [levelWord(o), names, o.m || ""].filter(Boolean).join(" · "));
      if (o.d) h("p", "", panel, o.d);
      o.lines.forEach(function (L) { if (L.note && !focusLine) { var p = h("p", "small", panel); h("b", "", p, L.name + ": "); p.appendChild(document.createTextNode(L.note)); } });
      o.lines.forEach(function (L) { if (L.start === sel && L.who) h("p", "mm-start", panel, "Start here if " + L.who + "."); });
      (data.links || []).filter(function (k) { return k[0] === sel || k[1] === sel; }).forEach(function (k) { var a = stops[k[0] === sel ? k[1] : k[0]]; h("p", "small", panel, "Also fits: " + a.t + " (" + a.lines[0].name + ")." + (k[2] ? " " + k[2] : "")); });
      storiesBlock(data.stories && data.stories[sel] || []);
      if (o.href) { var a2 = h("a", "btn", panel, o.cta || "Read more"); a2.href = o.href; }
    }
    var w = root.clientWidth;
    window.addEventListener("resize", function () { var n = root.clientWidth; if ((n < BP) !== (w < BP)) { w = n; sync(); } w = n; });
    sync();
  }
  [].forEach.call(document.querySelectorAll(".metro"), init);
})();
