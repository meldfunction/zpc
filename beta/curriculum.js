/* Curriculum page: search, and a learning party you plan in the page. Nothing is stored or sent; the button opens an email draft. */
(function () {
  var cards = Array.prototype.slice.call(document.querySelectorAll(".course"));
  var res = Array.prototype.slice.call(document.querySelectorAll(".res"));
  var q = document.getElementById("cq"), status = document.getElementById("cstatus");
  var cnone = document.getElementById("cnone"), enone = document.getElementById("enone");
  function groups() { return Array.prototype.slice.call(document.querySelectorAll("main h2[id]")).filter(function (h) { return h.nextElementSibling && h.nextElementSibling.nextElementSibling && h.nextElementSibling.nextElementSibling.classList.contains("courses"); }); }
  var sel = { path: [], level: [], kind: [] };   // active filters; within one group a class matches any, across groups all
  function passes(c) { return ["path", "level", "kind"].every(function (g) { return !sel[g].length || sel[g].indexOf(c.getAttribute("data-" + g)) > -1; }); }
  function filter() {
    var terms = (q.value || "").toLowerCase().split(/\s+/).filter(Boolean);
    var filtering = sel.path.length + sel.level.length + sel.kind.length > 0;
    function ok(el) { var t = el.getAttribute("data-search"); return terms.every(function (w) { return t.indexOf(w) > -1; }); }
    var shown = 0, rshown = 0;
    cards.forEach(function (c) { var on = ok(c) && passes(c); c.hidden = !on; if (on) shown++; });
    res.forEach(function (r) { var on = ok(r); r.hidden = !on; if (on) rshown++; });
    groups().forEach(function (h) {
      var list = h.nextElementSibling.nextElementSibling, any = list.querySelector(".course:not([hidden])");
      h.hidden = h.nextElementSibling.hidden = list.hidden = !any;
    });
    cnone.hidden = shown > 0 || !(terms.length || filtering); enone.hidden = rshown > 0 || !terms.length;
    status.textContent = filtering && !terms.length ? shown + " of " + cards.length + " sessions match your filters." : terms.length ? shown + " of " + cards.length + " sessions match, and " + rshown + " of " + res.length + " places to learn right now." : "";
  }
  q.addEventListener("input", filter);
  Array.prototype.forEach.call(document.querySelectorAll("[data-f]"), function (b) {
    b.addEventListener("click", function () {
      var g = b.getAttribute("data-f"), v = b.getAttribute("data-v"), i = sel[g].indexOf(v);
      if (i > -1) sel[g].splice(i, 1); else sel[g].push(v);
      b.setAttribute("aria-pressed", i > -1 ? "false" : "true"); filter();
    });
  });
  document.getElementById("flt-clear").addEventListener("click", function () {
    sel = { path: [], level: [], kind: [] }; q.value = "";
    Array.prototype.forEach.call(document.querySelectorAll("[data-f]"), function (b) { b.setAttribute("aria-pressed", "false"); });
    filter();
  });
  // each class is a row that opens to show what it covers
  function setOpen(c, on) { var t = c.querySelector(".c-toggle"), body = c.querySelector(".cb"); t.setAttribute("aria-expanded", on ? "true" : "false"); body.hidden = !on; c.classList.toggle("open", on); }
  cards.forEach(function (c) { c.querySelector(".c-toggle").addEventListener("click", function () { setOpen(c, c.querySelector(".cb").hidden); }); });
  document.getElementById("exp-all").addEventListener("click", function () { cards.forEach(function (c) { if (!c.hidden) setOpen(c, true); }); });
  document.getElementById("col-all").addEventListener("click", function () { cards.forEach(function (c) { setOpen(c, false); }); });
  function fromHash() { var id = location.hash.slice(1), c = id && document.querySelector('.course[data-id="' + id + '"]'); if (c) { c.hidden = false; setOpen(c, true); c.scrollIntoView(); } }
  addEventListener("hashchange", fromHash); fromHash();

  var picked = []; // ids in the order chosen
  var list = document.getElementById("party-list"), empty = document.getElementById("party-empty");
  var send = document.getElementById("party-send"), group = document.getElementById("pg");
  function byId(id) { return document.querySelector('.course[data-id="' + id + '"]'); }
  function render() {
    list.innerHTML = "";
    picked.forEach(function (id) {
      var c = byId(id), li = document.createElement("li"), b = document.createElement("button");
      li.appendChild(document.createTextNode(c.getAttribute("data-name") + " "));
      b.type = "button"; b.className = "party-x"; b.textContent = "Remove"; b.setAttribute("aria-label", "Remove " + c.getAttribute("data-name"));
      b.addEventListener("click", function () { toggle(id, false); });
      li.appendChild(b); list.appendChild(li);
    });
    empty.hidden = picked.length > 0;
    cards.forEach(function (c) { var on = picked.indexOf(c.getAttribute("data-id")) > -1, btn = c.querySelector(".party-add"); btn.setAttribute("aria-pressed", on ? "true" : "false"); btn.textContent = on ? "Added. Remove" : "Add to learning party"; });
    var body = "Group and size: " + (group.value.trim() || "(please tell us)") + "\n\nClasses we are thinking about:\n" + (picked.map(function (id) { return "- " + byId(id).getAttribute("data-name"); }).join("\n") || "- (none picked yet)") + "\n\nAnything else we should know:\n";
    send.href = "mailto:hello@zenprivacycollective.org?subject=" + encodeURIComponent("Learning party" + (group.value.trim() ? ": " + group.value.trim() : "")) + "&body=" + encodeURIComponent(body);
  }
  function toggle(id, on) { var i = picked.indexOf(id); if (on && i < 0) picked.push(id); if (!on && i > -1) picked.splice(i, 1); render(); }
  cards.forEach(function (c) { c.querySelector(".party-add").addEventListener("click", function () { var id = c.getAttribute("data-id"); toggle(id, picked.indexOf(id) < 0); }); });
  Array.prototype.forEach.call(document.querySelectorAll("[data-tree]"), function (b) {
    b.addEventListener("click", function () {
      var h = document.getElementById(b.getAttribute("data-tree")); if (!h) return;
      var ids = Array.prototype.map.call(h.nextElementSibling.nextElementSibling.querySelectorAll(".course"), function (c) { return c.getAttribute("data-id"); });
      picked = ids; render();
    });
  });
  document.getElementById("party-clear").addEventListener("click", function () { picked = []; render(); });
  group.addEventListener("input", render);
  render();
})();
