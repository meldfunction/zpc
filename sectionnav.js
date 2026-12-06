/* On long pages: a slim sticky bar that shows only the section you are in, how far through the page you are,
   and a "Sections" button that opens the full list on request. No data leaves the page. */
(function () {
  var main = document.querySelector("main");
  if (!main) return;
  var hs = Array.prototype.slice.call(main.querySelectorAll("h2")).filter(function (h) { return !h.closest("dialog, details, .tab-panel, [hidden]") && h.textContent.trim(); });
  if (hs.length < 4) return;
  var h1 = main.querySelector("h1"), used = {};
  hs.forEach(function (h, i) {
    if (!h.id) { var base = h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "s" + i; var id = base, n = 2; while (document.getElementById(id) || used[id]) id = base + "-" + n++; h.id = id; }
    used[h.id] = 1;
  });
  var bar = document.createElement("nav");
  bar.className = "secnav"; bar.setAttribute("aria-label", "On this page"); bar.hidden = true;
  bar.innerHTML = '<div class="secnav-row"><span class="secnav-now" aria-live="polite"></span><span class="secnav-count"></span><button type="button" class="secnav-btn" aria-expanded="false" aria-controls="secnav-list">Sections</button></div><div class="secnav-track" aria-hidden="true"><div class="secnav-fill"></div></div><ol id="secnav-list" class="secnav-list" hidden></ol>';
  var list = bar.querySelector(".secnav-list"), now = bar.querySelector(".secnav-now"), count = bar.querySelector(".secnav-count"), fill = bar.querySelector(".secnav-fill"), btn = bar.querySelector(".secnav-btn");
  hs.forEach(function (h) { var li = document.createElement("li"), a = document.createElement("a"); a.href = "#" + h.id; a.textContent = h.textContent.trim(); li.appendChild(a); list.appendChild(li); });
  var header = document.querySelector("header.pz");
  (header && header.parentNode ? header.parentNode : document.body).insertBefore(bar, header ? header.nextSibling : document.body.firstChild);
  function toggle(open) { list.hidden = !open; btn.setAttribute("aria-expanded", open ? "true" : "false"); }
  btn.addEventListener("click", function () { toggle(list.hidden); });
  list.addEventListener("click", function (e) { if (e.target.closest("a")) toggle(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !list.hidden) { toggle(false); btn.focus(); } });
  var last = -2, ticking = false;
  function update() {
    ticking = false;
    var y = window.scrollY, doc = document.documentElement, max = Math.max(1, doc.scrollHeight - window.innerHeight);
    fill.style.width = Math.min(100, Math.max(0, y / max * 100)) + "%";
    var start = (hs[0].getBoundingClientRect().top + y) - window.innerHeight * 0.6;
    var show = y > Math.max(120, start);
    if (bar.hidden === show) bar.hidden = !show;
    var cur = -1, line = 90;
    hs.forEach(function (h, i) { if (h.getBoundingClientRect().top <= line) cur = i; });
    if (y + window.innerHeight >= doc.scrollHeight - 4) cur = hs.length - 1;
    if (cur !== last) {
      last = cur;
      now.textContent = cur < 0 ? (h1 ? h1.textContent.trim() : "Top") : hs[cur].textContent.trim();
      count.textContent = cur < 0 ? "" : (cur + 1) + " of " + hs.length;
      Array.prototype.forEach.call(list.querySelectorAll("a"), function (a, i) { if (i === cur) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); });
    }
  }
  function req() { if (!ticking) { ticking = true; window.requestAnimationFrame(update); } }
  window.addEventListener("scroll", req, { passive: true }); window.addEventListener("resize", req); update();
})();
