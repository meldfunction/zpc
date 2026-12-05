/* Quick exit: a fixed button on every page. It replaces this page in the browser history and opens a plain search page.
   Pressing Escape twice does the same. Stores nothing, sends nothing. */
(function () {
  if (document.getElementById("zpc-exit")) return;
  var go = function () { location.replace("https://www.google.com/"); };
  var b = document.createElement("button");
  b.id = "zpc-exit"; b.type = "button"; b.textContent = "Leave this site";
  b.setAttribute("style", "position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:2147483000;background:#c8102e;color:#fff;border:3px solid #111;border-radius:8px;font:700 16px/1.1 system-ui,sans-serif;padding:12px 16px;cursor:pointer;box-shadow:0 2px 0 #111");
  b.addEventListener("click", go);
  b.addEventListener("focus", function () { b.style.outline = "4px solid #111"; b.style.outlineOffset = "3px"; });
  b.addEventListener("blur", function () { b.style.outline = "none"; });
  var st = document.createElement("style"); st.textContent = "@media print{#zpc-exit{display:none!important}}"; document.head.appendChild(st);
  document.body.appendChild(b);
  var last = 0;
  addEventListener("keydown", function (e) { if (e.key === "Escape") { var n = Date.now(); if (n - last < 800) go(); last = n; } });
})();
