/* Leave this site: replaces this page in history and opens a plain search page. Escape twice does the same. Stores nothing. */
(function () {
  function out() { location.replace("https://www.google.com/"); }
  var b = document.createElement("button");
  b.type = "button"; b.id = "quick-exit"; b.textContent = "Leave this site";
  b.setAttribute("style", "position:fixed;left:12px;bottom:12px;z-index:60;background:#c8102e;color:#fff;border:2px solid #111;border-radius:8px;font:700 .85rem/1 system-ui,sans-serif;padding:.6rem .8rem;cursor:pointer");
  b.addEventListener("click", out);
  b.addEventListener("focus", function () { b.style.outline = "3px solid #111"; b.style.outlineOffset = "2px"; });
  b.addEventListener("blur", function () { b.style.outline = ""; });
  document.body.appendChild(b);
  var last = 0;
  addEventListener("keydown", function (e) { if (e.key === "Escape") { var n = Date.now(); if (n - last < 800) out(); last = n; } });
})();
