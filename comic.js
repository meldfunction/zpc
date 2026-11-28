// Before / after comic in the About us section. Plays once when it scrolls into view, using anime.js (served from vendor/).
// Without anime.js, IntersectionObserver, or with reduced motion, the comic simply stays fully visible.
(function () {
  if (!window.anime || !("IntersectionObserver" in window)) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var anime = window.anime;
  function hide(row) {
    anime.set(row.querySelectorAll(".zc-p"), { opacity: 0, translateY: 28, scale: 0.96 });
    anime.set(row.querySelectorAll(".zc-b"), { opacity: 0, scale: 0.4 });
    row.querySelectorAll(".zc-tick").forEach(function (t) { var l = t.getTotalLength ? t.getTotalLength() : 40; t.style.strokeDasharray = l; t.style.strokeDashoffset = l; });
  }
  function play(row) {
    var tl = anime.timeline({ easing: "easeOutBack" });
    tl.add({ targets: row.querySelectorAll(".zc-p"), opacity: 1, translateY: 0, scale: 1, duration: 600, delay: anime.stagger(260) })
      .add({ targets: row.querySelectorAll(".zc-b"), opacity: 1, scale: 1, duration: 450, delay: anime.stagger(240) }, 350)
      .add({ targets: row.querySelectorAll(".zc-tick"), strokeDashoffset: 0, duration: 500, easing: "easeInOutSine", delay: anime.stagger(300) }, 900);
    anime({ targets: row.querySelectorAll(".zc-ring"), rotate: [-14, 14], duration: 140, direction: "alternate", loop: 8, easing: "linear", delay: 500 });
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting && !e.target.__zcPlayed) { e.target.__zcPlayed = true; io.unobserve(e.target); play(e.target); } });
  }, { threshold: 0.3 });
  function scan() {
    document.querySelectorAll(".zc-row").forEach(function (row) { if (!row.__zcSeen) { row.__zcSeen = true; hide(row); io.observe(row); } });
  }
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  scan();
})();
