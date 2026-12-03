// "Who we're here for" persona carousel. The track is plain CSS scroll-snap (swipe, scrollbar, arrow keys all work without this file);
// this adds the arrow buttons and the chip row, and keeps the active chip in step with the slide in view.
(function () {
  function slides(car) { return Array.prototype.slice.call(car.querySelectorAll(".zcar-slide")); }
  function current(car) {
    var track = car.querySelector(".zcar-track"), best = 0, bd = 1e9;
    if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 4) return slides(car).length - 1; // end of track: last slide can't reach the left edge
    slides(car).forEach(function (s, i) { var d = Math.abs(s.offsetLeft - track.offsetLeft - track.scrollLeft); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  function go(car, i) {
    var list = slides(car); i = Math.max(0, Math.min(list.length - 1, i));
    var track = car.querySelector(".zcar-track");
    track.scrollTo({ left: list[i].offsetLeft - track.offsetLeft, behavior: "smooth" });
  }
  function sync(car) {
    var i = current(car);
    car.querySelectorAll(".zcar-chip").forEach(function (c, k) { c.setAttribute("aria-pressed", k === i ? "true" : "false"); });
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-zcar-step],[data-zcar-go]"); if (!t) return;
    var car = t.closest(".zcar"); if (!car) return;
    if (t.hasAttribute("data-zcar-step")) go(car, current(car) + Number(t.getAttribute("data-zcar-step")));
    else { var k = Number(t.getAttribute("data-zcar-go")); go(car, k); car.querySelectorAll(".zcar-chip").forEach(function (c, j) { c.setAttribute("aria-pressed", j === k ? "true" : "false"); }); }
  });
  // News timeline arrows: scroll the nearest .ztl track by most of its width.
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-ztl-step]"); if (!t) return;
    var tr = t.closest(".ztl").querySelector(".ztl-track");
    tr.scrollBy({ left: Number(t.getAttribute("data-ztl-step")) * tr.clientWidth * 0.85, behavior: "smooth" });
  });
  var timer;
  document.addEventListener("scroll", function (e) {
    var tr = e.target; if (!tr.classList || !tr.classList.contains("zcar-track")) return;
    clearTimeout(timer); timer = setTimeout(function () { sync(tr.closest(".zcar")); }, 80);
  }, true);
})();
