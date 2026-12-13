/* Curriculum list views: a sortable table by default, cards as the other view. Built from the cards already on the page, so search and filters keep working. Nothing is stored or sent. */
(function () {
  var main = document.querySelector("main"), cards = [].slice.call(document.querySelectorAll(".course"));
  if (!main || !cards.length) return;
  var ORDER = ["foundations", "family", "ai", "groups", "higher-risk", "single"], COLS = { foundations: "sky", family: "rose", ai: "violet", groups: "leaf", "higher-risk": "lamp", single: "grey" };
  var PATHN = {};
  var LV = { beginner: 1, intermediate: 2, advanced: 3 };
  function h(t, c, p, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; if (p) p.appendChild(e); return e; }
  // mark each pathway's heading, intro and list so Table view can hide them as a set
  [].forEach.call(document.querySelectorAll("main h2[id]"), function (hd) { var p = hd.nextElementSibling, l = p && p.nextElementSibling; if (l && l.classList.contains("courses")) { PATHN[hd.id] = hd.textContent; hd.classList.add("grp"); p.classList.add("grp"); l.classList.add("grp"); } });
  var first = document.querySelector("h2.grp"); if (!first) return;

  var bar = h("div", "vbar"), seg = h("div", "vseg", bar); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Choose a view");
  var bT = h("button", "vb", seg, "Table"), bC = h("button", "vb", seg, "Cards"); bT.type = bC.type = "button";
  var count = h("p", "vcount small", bar); count.setAttribute("aria-live", "polite");
  first.parentNode.insertBefore(bar, first);
  var wrap = h("div", "vtable"); first.parentNode.insertBefore(wrap, first);
  var tbl = h("table", "vt", wrap), cap = h("caption", "sr-only", tbl, "Sessions"), thead = h("thead", "", tbl), tr = h("tr", "", thead), tbody = h("tbody", "", tbl);
  var sortKey = "path", sortDir = 1, rows = [];
  var HEAD = [["name", "Session"], ["level", "Level"], ["hrs", "Hours"], ["", ""]];
  HEAD.forEach(function (c) {
    var th = h("th", "c-" + (c[0] || "add"), tr); th.scope = "col";
    if (!c[0]) { h("span", "sr-only", th, "Add to learning party"); return; }
    var b = h("button", "vsort", th, c[1]); b.type = "button"; b.addEventListener("click", function () { if (sortKey === c[0]) sortDir = -sortDir; else { sortKey = c[0]; sortDir = 1; } sort(); });
  });
  function num(s) { var m = /([\d.]+)/.exec(s || ""); return m ? parseFloat(m[1]) : 0; }
  cards.forEach(function (c, i) {
    var id = c.getAttribute("data-id"), chips = [].map.call(c.querySelectorAll(".chips .chip"), function (x) { return x.textContent; }), path = c.getAttribute("data-path"), lvl = c.getAttribute("data-level");
    var r = { card: c, id: id, i: i, name: c.getAttribute("data-name"), path: path, pn: ORDER.indexOf(path) + 1, level: lvl, hrs: num(chips[1]), hrsT: chips[1] || "", size: chips[2] || "", kind: chips[3] || "" };
    var row = h("tr", "vr", null); row.id = "row-" + id; row.setAttribute("data-path", path);
    var td = h("td", "c-name", row), t = h("button", "vx", td); t.type = "button"; t.setAttribute("aria-expanded", "false"); t.setAttribute("aria-controls", "sub-" + id); t.setAttribute("aria-label", "Open " + r.name);
    h("span", "chev", t); var bd = h("i", "pb", t, String(r.pn)); bd.setAttribute("data-c", COLS[path] || "grey"); bd.title = PATHN[path] || ""; h("span", "vn", t, r.name);
    var lt = h("td", "c-level", row), lv = h("span", "lvl", lt); lv.setAttribute("role", "img"); lv.setAttribute("aria-label", "Level: " + lvl); for (var k = 0; k < 3; k++) h("b", k < (LV[lvl] || 1) ? "on" : "", lv); h("span", "lt", lt, lvl.charAt(0).toUpperCase() + lvl.slice(1));
    h("td", "c-hrs", row, r.hrsT.replace(" hours", " h").replace(" hour", " h"));
    var ad = h("td", "c-add", row), ab = h("button", "party-add t", ad); ab.type = "button"; ab.setAttribute("aria-pressed", "false"); ab.addEventListener("click", function () { c.querySelector(".party-add").click(); });
    var sub = h("tr", "vs", null); sub.id = "sub-" + id; sub.hidden = true; var st = h("td", "", sub); st.colSpan = 4; var body = h("div", "vsb", st);
    t.addEventListener("click", function () { toggle(r); });
    r.row = row; r.sub = sub; r.body = body; r.btn = t; r.add = ab; rows.push(r);
  });
  function toggle(r, on) { var open = on == null ? r.sub.hidden : on; r.sub.hidden = !open; r.btn.setAttribute("aria-expanded", open ? "true" : "false"); r.row.classList.toggle("open", open); if (open && !r.body.firstChild) { var cb = r.card.querySelector(".cb"); r.body.innerHTML = (cb ? cb.innerHTML : ""); var meta = document.createElement("p"); meta.className = "small"; meta.textContent = [PATHN[r.path], r.kind, r.size].filter(Boolean).join(" · "); r.body.insertBefore(meta, r.body.firstChild); } }
  function sort() {
    var k = sortKey, d = sortDir;
    rows.sort(function (a, b) { var x = k === "level" ? (LV[a.level] || 0) : k === "path" ? a.pn : k === "hrs" ? a.hrs : (a[k] || ""), y = k === "level" ? (LV[b.level] || 0) : k === "path" ? b.pn : k === "hrs" ? b.hrs : (b[k] || ""); return (x < y ? -1 : x > y ? 1 : a.i - b.i) * d; });
    [].forEach.call(thead.querySelectorAll("th"), function (th) { var b = th.querySelector(".vsort"); th.removeAttribute("aria-sort"); if (b && th.className === "c-" + k) th.setAttribute("aria-sort", d > 0 ? "ascending" : "descending"); });
    tbody.textContent = ""; rows.forEach(function (r) { tbody.appendChild(r.row); tbody.appendChild(r.sub); }); sync();
  }
  var raf = 0;
  function sync() {
    var shown = 0;
    rows.forEach(function (r) {
      var on = !r.card.hidden; r.row.hidden = !on; if (!on) r.sub.hidden = true; else shown++;
      var pb = r.card.querySelector(".party-add"), pressed = pb && pb.getAttribute("aria-pressed") === "true"; r.add.setAttribute("aria-pressed", pressed ? "true" : "false"); r.add.textContent = pb ? (pressed ? "Added. Remove" : "Add") : "Add";
    });
    count.textContent = shown + (shown === 1 ? " session" : " sessions") + " shown";
  }
  var mo = new MutationObserver(function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(sync); });   // watch only the cards, never our own rows, so sync cannot retrigger itself
  cards.forEach(function (c) { mo.observe(c, { attributes: true, attributeFilter: ["hidden"] }); var b = c.querySelector(".party-add"); if (b) mo.observe(b, { attributes: true, attributeFilter: ["aria-pressed"], childList: true, characterData: true }); });
  function view(v) { var t = v === "table"; main.classList.toggle("vt", t); main.classList.toggle("vc", !t); bT.setAttribute("aria-pressed", t ? "true" : "false"); bC.setAttribute("aria-pressed", t ? "false" : "true"); }
  bT.addEventListener("click", function () { view("table"); }); bC.addEventListener("click", function () { view("cards"); });
  var ea = document.getElementById("exp-all"), ca = document.getElementById("col-all");
  if (ea) ea.addEventListener("click", function () { rows.forEach(function (r) { if (!r.row.hidden) toggle(r, true); }); });
  if (ca) ca.addEventListener("click", function () { rows.forEach(function (r) { toggle(r, false); }); });
  function fromHash() { var id = decodeURIComponent(location.hash.slice(1)), r = rows.filter(function (x) { return x.id === id; })[0]; if (r && main.classList.contains("vt")) { r.card.hidden = false; sync(); toggle(r, true); r.row.scrollIntoView({ block: "center" }); } }
  addEventListener("hashchange", fromHash);
  var pd = document.getElementById("party"), pl = document.getElementById("party-list"), pn = document.getElementById("party-note");
  if (pd && pl && pn) { var upd = function () { var n = pl.children.length; pn.textContent = n ? n + (n === 1 ? " class picked" : " classes picked") + ". Open to send." : "Optional. Pick classes for your group."; }; new MutationObserver(upd).observe(pl, { childList: true }); upd(); }
  function openFold() { var e = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (e && e.tagName === "DETAILS") e.open = true; }
  addEventListener("hashchange", openFold); openFold();
  view("table"); sort(); fromHash();
})();
