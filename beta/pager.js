/* Sectional pages: on long pages the sections show one at a time. A side panel lists them, and you move with
   Previous and Next, the left and right arrow keys, or a swipe. With no JavaScript the page is simply long. */
(function () {
  var main = document.querySelector("main");
  if (!main || main.getAttribute("data-pager") !== "on") return;   // opt in per page; no page uses it right now
  var kids = Array.prototype.slice.call(main.children);
  function skip(el) { return /^(DIALOG|SCRIPT|STYLE|TEMPLATE)$/.test(el.tagName); }
  function head(el) { if (el.tagName === "H2") return el; var f = el.firstElementChild; return /^(SECTION|DIV)$/.test(el.tagName) && f && f.tagName === "H2" ? f : null; }
  var starts = kids.filter(function (k) { return !skip(k) && head(k); });
  if (starts.length < 4) return;
  var h1 = main.querySelector("h1"), used = {};
  function uid(base) { var id = base || "s", n = 2; while (document.getElementById(id) || used[id]) id = base + "-" + n++; used[id] = 1; return id; }
  var panels = [], cur = null;
  function open(title, id) { cur = { title: title, id: id, nodes: [] }; panels.push(cur); }
  open(h1 ? h1.textContent.trim() : "Start", "top");
  kids.forEach(function (k) {
    if (skip(k)) return;
    var h = head(k);
    if (h) {
      if (!h.id) h.id = uid(h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "section");
      open(h.textContent.trim(), h.id);
    }
    cur.nodes.push(k);
  });
  panels = panels.filter(function (p) { return p.nodes.length; });
  // a section with almost nothing in it does not get its own screen: it joins the one before
  function wc(p) { return p.nodes.reduce(function (n, el) { return n + (el.textContent || "").trim().split(/\s+/).length; }, 0); }
  panels = panels.reduce(function (out, p) {
    if (out.length && wc(p) < 45) { out[out.length - 1].nodes = out[out.length - 1].nodes.concat(p.nodes); } else { out.push(p); }
    return out;
  }, []);
  if (panels.length < 4) return;

  var pager = document.createElement("div"); pager.className = "pager";
  var bar = document.createElement("div"); bar.className = "pbar";
  bar.innerHTML = '<button type="button" class="pbar-step" data-step="-1" aria-label="Previous section">&#8249;</button><button type="button" class="pbar-now" aria-expanded="false" aria-controls="sidecar"><span class="pbar-title"></span><span class="pbar-count"></span></button><button type="button" class="pbar-step" data-step="1" aria-label="Next section">&#8250;</button>';
  var side = document.createElement("aside"); side.className = "sidecar"; side.id = "sidecar"; side.setAttribute("aria-label", "Sections on this page");
  side.innerHTML = '<p class="sc-head">On this page</p><p class="sc-count"></p><div class="sc-track" aria-hidden="true"><div class="sc-fill"></div></div><ol class="sc-list"></ol>';
  var scList = side.querySelector(".sc-list");
  var stage = document.createElement("div"); stage.className = "stage";
  var live = document.createElement("p"); live.className = "sr-only"; live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite");
  panels.forEach(function (p, i) {
    var sec = document.createElement("div"); sec.className = "panel"; sec.setAttribute("role", "region"); sec.setAttribute("aria-label", p.title);
    p.nodes.forEach(function (n) { sec.appendChild(n); }); p.el = sec; stage.appendChild(sec);
    var li = document.createElement("li"), a = document.createElement("a"); a.href = "#" + p.id; a.textContent = p.title; a.setAttribute("data-i", i); li.appendChild(a); scList.appendChild(li);
  });
  var nav = document.createElement("nav"); nav.className = "pnav"; nav.setAttribute("aria-label", "Move between sections");
  nav.innerHTML = '<button type="button" class="pnav-btn prev" data-step="-1"><span>Previous</span><strong></strong></button><button type="button" class="pnav-btn next" data-step="1"><span>Next</span><strong></strong></button>';
  stage.appendChild(nav); stage.appendChild(live);
  pager.appendChild(bar); pager.appendChild(side); pager.appendChild(stage);
  main.insertBefore(pager, main.firstChild); main.classList.add("paged");

  var idx = -1;
  var titleEl = bar.querySelector(".pbar-title"), countEl = bar.querySelector(".pbar-count"), scCount = side.querySelector(".sc-count"), fill = side.querySelector(".sc-fill");
  var pPrev = nav.querySelector(".prev"), pNext = nav.querySelector(".next");
  function setNav(btn, p) { btn.style.visibility = p ? "visible" : "hidden"; btn.querySelector("strong").textContent = p ? p.title : ""; }
  function show(i, o) {
    o = o || {}; i = Math.max(0, Math.min(panels.length - 1, i));
    var changed = i !== idx; idx = i;
    panels.forEach(function (p, k) { p.el.classList.toggle("on", k === i); });
    Array.prototype.forEach.call(scList.querySelectorAll("a"), function (a, k) { if (k === i) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); });
    var of = (i + 1) + " of " + panels.length;
    titleEl.textContent = panels[i].title; countEl.textContent = of; scCount.textContent = of; fill.style.width = ((i + 1) / panels.length * 100) + "%";
    setNav(pPrev, panels[i - 1]); setNav(pNext, panels[i + 1]);
    pager.classList.remove("open"); bar.querySelector(".pbar-now").setAttribute("aria-expanded", "false");
    if (changed) live.textContent = "Section " + of + ": " + panels[i].title;
    if (o.hash !== false && changed && history.replaceState) history.replaceState(null, "", "#" + panels[i].id);
    if (o.scroll !== false && changed) { var top = pager.getBoundingClientRect().top + window.scrollY - 8; if (window.scrollY > top) window.scrollTo(0, Math.max(0, top)); }
    if (o.focus) { var h = panels[i].el.querySelector("h1,h2"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } }
  }
  function panelOf(el) { for (var k = 0; k < panels.length; k++) if (panels[k].el.contains(el)) return k; return -1; }
  function go(id, focus) {
    var el = document.getElementById(id); if (!el) return false; var k = panelOf(el); if (k < 0) return false;
    show(k, { focus: focus, scroll: false, hash: false }); history.replaceState && history.replaceState(null, "", "#" + id);
    if (el !== panels[k].el) { el.scrollIntoView(); } else { show(k, { scroll: true, hash: false }); }
    return true;
  }
  pager.addEventListener("click", function (e) {
    var s = e.target.closest("[data-step]"); if (s) { show(idx + parseInt(s.getAttribute("data-step"), 10), { focus: true }); return; }
    if (e.target.closest(".pbar-now")) { var o = !pager.classList.contains("open"); pager.classList.toggle("open", o); bar.querySelector(".pbar-now").setAttribute("aria-expanded", o ? "true" : "false"); return; }
    var a = e.target.closest(".sc-list a"); if (a) { e.preventDefault(); show(parseInt(a.getAttribute("data-i"), 10), { focus: true }); }
  });
  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[href^="#"]'); if (!a || a.closest(".sc-list")) return;
    var id = a.getAttribute("href").slice(1); if (id && go(id, false)) e.preventDefault();
  });
  window.addEventListener("hashchange", function () { var id = location.hash.slice(1); if (id) go(id, false); });
  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === "Escape" && pager.classList.contains("open")) { pager.classList.remove("open"); bar.querySelector(".pbar-now").focus(); return; }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    var t = document.activeElement; if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable || (t.getAttribute && /^(tab|slider)$/.test(t.getAttribute("role") || "")))) return;
    if (document.querySelector("dialog[open]") || pager.classList.contains("all")) return;
    show(idx + (e.key === "ArrowRight" ? 1 : -1), { focus: true });
  });
  var x0 = null, y0 = 0;
  stage.addEventListener("touchstart", function (e) { var t = e.target; x0 = (e.touches.length === 1 && !t.closest("input,textarea,select,table,.tablewrap,pre,.map,.track,details[open]")) ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener("touchend", function (e) { if (x0 === null) return; var c = e.changedTouches[0], dx = c.clientX - x0; x0 = null; if (Math.abs(dx) > 70 && Math.abs(c.clientY - y0) < 50 && !pager.classList.contains("all")) show(idx + (dx < 0 ? 1 : -1), { focus: true }); }, { passive: true });
  var q = document.getElementById("cq"); // curriculum search shows every match at once
  if (q) q.addEventListener("input", function () { pager.classList.toggle("all", !!q.value.trim()); });
  show(0, { scroll: false, hash: false });
  var h = location.hash.slice(1); if (h) go(h, false);
})();
