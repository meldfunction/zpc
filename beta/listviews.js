/* Tech shed and Library: the long lists open as a sortable table by default, with the original cards as the other view. Built from the items already on the page, so nothing is lost. No storage, no requests. */
(function () {
  var main = document.querySelector("main"), items = [].slice.call(document.querySelectorAll(".shed-item"));
  if (!main || items.length < 8) return;
  function h(t, c, p, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; if (p) p.appendChild(e); return e; }
  var first = items[0].closest(".shed-cat, .shed-group, section") || items[0].parentNode;
  var bar = h("div", "vbar"), seg = h("div", "vseg", bar); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Choose a view");
  var bT = h("button", "vb", seg, "Table"), bC = h("button", "vb", seg, "Cards"); bT.type = bC.type = "button";
  var q = h("input", "lv-q", bar); q.type = "search"; q.placeholder = "Search this list"; q.setAttribute("aria-label", "Search this list"); q.maxLength = 60;
  var count = h("p", "vcount small", bar); count.setAttribute("aria-live", "polite");
  var wrap = h("div", "vtable"), tbl = h("table", "vt-table lv", wrap); h("caption", "sr-only", tbl, "List");
  var thead = h("thead", "", tbl), tr = h("tr", "", thead), tbody = h("tbody", "", tbl);
  [["Name", "c-name"], ["Group", "c-lvg"], ["About", "c-lvm"]].forEach(function (c) { var th = h("th", c[1], tr, c[0]); th.scope = "col"; });
  var rows = [];
  items.forEach(function (it, i) {
    var cat = it.closest(".shed-cat"), grp = cat && cat.querySelector("h3") ? cat.querySelector("h3").textContent : "", name = (it.querySelector("h4") || {}).textContent || "Item";
    var meta = [].map.call(it.querySelectorAll(".shed-meta span, .dims .dim"), function (s) { return s.textContent; }).join(", ");
    var p = it.querySelector("p:not(.shed-meta):not(.dims)"), about = p ? p.textContent : "";
    var row = h("tr", "vr", null), td = h("td", "c-name", row), b = h("button", "vx", td); b.type = "button"; b.setAttribute("aria-expanded", "false"); h("span", "chev", b); h("span", "vn", b, name);
    h("td", "c-lvg", row, grp); var ab = h("td", "c-lvm", row); h("span", "", ab, cut(about, 120)); if (meta) h("span", "small lv-meta", ab, " " + meta);
    var sub = h("tr", "vs", null); sub.hidden = true; var st = h("td", "", sub); st.colSpan = 3; var body = h("div", "vsb", st);
    b.addEventListener("click", function () { var open = sub.hidden; sub.hidden = !open; b.setAttribute("aria-expanded", open ? "true" : "false"); row.classList.toggle("open", open); if (open && !body.firstChild) { body.innerHTML = it.innerHTML; split(body); } });
    var r = { row: row, sub: sub, hay: (name + " " + grp + " " + about + " " + meta).toLowerCase() }; rows.push(r); tbody.appendChild(row); tbody.appendChild(sub);
  });
  function split(body) {
    var kids = [].slice.call(body.children), head = [], left = [], right = [];
    kids.forEach(function (k) {
      if (k.tagName === "H4" || k.classList.contains("dims")) head.push(k);
      else if (k.tagName === "P" && k.firstElementChild && k.firstElementChild.tagName === "B" && k.firstChild === k.firstElementChild) right.push(k);
      else left.push(k);
    });
    if (!right.length || !left.length) return;
    body.classList.add("two"); body.textContent = "";
    head.forEach(function (k) { body.appendChild(k); });
    var l = h("div", "vl", body), r = h("div", "vr2", body);
    left.forEach(function (k) { l.appendChild(k); }); right.forEach(function (k) { r.appendChild(k); });
  }
  function cut(s, n) { return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s; }
  function sync() { var v = q.value.trim().toLowerCase(), n = 0; rows.forEach(function (r) { var on = !v || r.hay.indexOf(v) >= 0; r.row.hidden = !on; if (!on) r.sub.hidden = true; if (on) n++; }); count.textContent = n + (n === 1 ? " item" : " items") + " shown"; }
  q.addEventListener("input", sync);
  first.parentNode.insertBefore(bar, first); first.parentNode.insertBefore(wrap, first);
  var shelf = document.querySelector(".bookshelf") ? true : false, bS = null, shelves = null, panel = null, lastSpine = null;
  if (shelf) {
    bS = h("button", "vb", null, "Shelves"); bS.type = "button"; seg.insertBefore(bS, bT);
    shelves = h("div", "lshelves"); var groups = {}, order = [], colors = ["c-rose", "c-sky", "c-lamp", "c-leaf"];
    items.forEach(function (it, i) {
      var cat = it.closest(".shed-cat"); if (!cat) return; var big = cat.querySelectorAll(".shed-item").length >= 4, id = big ? cat.id : "more", gt = big ? cat.querySelector("h3").textContent : "Reading and ideas";
      if (!groups[id]) { groups[id] = { t: gt, el: h("div", "lgroup"), row: null }; h("p", "lg-t", groups[id].el, gt); groups[id].row = h("div", "lg-row", groups[id].el); h("div", "plank", groups[id].el); order.push(id); shelves.appendChild(groups[id].el); }
      var name = (it.querySelector("h4") || {}).textContent || "Story", b = h("button", "lsp " + colors[i % 4], groups[id].row); b.type = "button"; b.style.setProperty("--h", (108 + (name.length * 7) % 40) + "px");
      var ct = cat.querySelector("h3").textContent; b.title = name + " (" + ct + ")"; b.setAttribute("aria-label", name + ", " + ct); h("span", "", b, name);
      b.addEventListener("click", function () { openPanel(it, b); });
    });
    panel = h("aside", "lpanel"); panel.hidden = true; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "false");
    var pc = h("button", "lp-x", panel, "Close"); pc.type = "button"; var pt = h("h3", "lp-t", panel), pb = h("div", "lp-b", panel); pt.id = "lp-title"; panel.setAttribute("aria-labelledby", "lp-title");
    function closePanel() { panel.hidden = true; if (lastSpine) lastSpine.focus(); }
    pc.addEventListener("click", closePanel); document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) closePanel(); });
    function openPanel(it, b) {
      lastSpine = b || lastSpine; pb.innerHTML = it.innerHTML; pt.textContent = (it.querySelector("h4") || {}).textContent || "Story"; var kc = it.closest(".shed-cat"); if (kc) { var ke = h("p", "lp-k small", null, kc.querySelector("h3").textContent); panel.insertBefore(ke, pb); var old = panel.querySelectorAll(".lp-k"); if (old.length > 1) old[0].remove(); } var h4 = pb.querySelector("h4"); if (h4) h4.remove();
      shelves.querySelectorAll(".lsp.on").forEach(function (x) { x.classList.remove("on"); }); if (b) b.classList.add("on");
      panel.hidden = false; panel.scrollTop = 0; pc.focus();
    }
    window.__openShelf = openPanel;
    first.parentNode.insertBefore(shelves, first); first.parentNode.insertBefore(panel, first);
    bS.addEventListener("click", function () { view("shelves"); });
  }
  function view(v) {
    var t = v === "table", c = v === "cards", sh = v === "shelves";
    main.classList.toggle("lvt", t); main.classList.toggle("lvc", c); main.classList.toggle("lvs", sh);
    bT.setAttribute("aria-pressed", t ? "true" : "false"); bC.setAttribute("aria-pressed", c ? "true" : "false"); if (bS) bS.setAttribute("aria-pressed", sh ? "true" : "false");
    if (panel && !sh) panel.hidden = true;
  }
  bT.addEventListener("click", function () { view("table"); }); bC.addEventListener("click", function () { view("cards"); });
  function fromHash() {
    var id = decodeURIComponent(location.hash.slice(1)), el = id && document.getElementById(id);
    if (el && el.classList && el.classList.contains("shed-item")) { if (shelf) { view("shelves"); var k = items.indexOf(el); var b = shelves.querySelectorAll(".lsp")[k]; window.__openShelf(el, b); } else { view("cards"); el.scrollIntoView(); } }
  }
  addEventListener("hashchange", fromHash); view(shelf ? "shelves" : "table"); sync(); fromHash();
})();
