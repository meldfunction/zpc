/* Ask for a seat: city poll table. One request per picked city, sent to our own booking service. Nothing is stored in your browser. */
(function () {
  var API = "https://zpc-registration.presentofwork-team.workers.dev";
  var form = document.getElementById("pollform"); if (!form) return;
  var MSG = {
    ok: "Thank you. We have your votes, and we will write when there is news.",
    dup: "Thank you. We already had you down for those, so nothing changed.",
    limit: "That is a lot of messages from this connection today. Please try again tomorrow, or email hello@zenprivacycollective.org.",
    fail: "That didn't go through. Please try again, or email hello@zenprivacycollective.org.",
    need: "Please add your name, how to reach you, and pick at least one city."
  };
  var rows = [].slice.call(form.querySelectorAll("tr.city"));
  var count = document.getElementById("poll-count");
  function sub(r) { return document.getElementById(r.querySelector(".chev").getAttribute("aria-controls")); }
  function setOpen(r, open) { var b = r.querySelector(".chev"); b.setAttribute("aria-expanded", open ? "true" : "false"); sub(r).hidden = !open; }
  function refresh() {
    var n = 0; rows.forEach(function (r) { var on = r.querySelector(".pick").checked; r.classList.toggle("on", on); if (on) n++; });
    count.textContent = n ? (n === 1 ? "1 city picked." : n + " cities picked.") : "No cities picked yet.";
  }
  rows.forEach(function (r) {
    var pick = r.querySelector(".pick"), s = sub(r);
    r.querySelector(".chev").addEventListener("click", function () { setOpen(r, this.getAttribute("aria-expanded") !== "true"); });
    r.addEventListener("click", function (e) { if (e.target.closest("input,button,label")) return; setOpen(r, sub(r).hidden); });   // click the row to open it
    s.addEventListener("change", function () { if (s.querySelector(":checked") || (s.querySelector('[data-g="else"]') || {}).value) { pick.checked = true; refresh(); } });   // choosing a course, day or time counts as a vote
    pick.addEventListener("change", refresh);
  });
  document.getElementById("poll-open").addEventListener("click", function () { rows.forEach(function (r) { setOpen(r, true); }); });
  document.getElementById("poll-close").addEventListener("click", function () { rows.forEach(function (r) { setOpen(r, false); }); });
  function g(s, n) { return [].map.call(s.querySelectorAll('[data-g="' + n + '"]:checked'), function (e) { return e.value; }); }
  function txt(n) { var e = form.querySelector('[name="' + n + '"]'); return e ? String(e.value || "").trim() : ""; }
  function show(t) { var m = form.querySelector(".msg"); m.textContent = t; m.hidden = false; m.setAttribute("tabindex", "-1"); }
  var NIGHTS = { 1: "Phone and accounts", 2: "Messaging and email", 3: "Scams and fake voices", 4: "AI tools", 5: "Organizing safely" };
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var picked = rows.filter(function (r) { return r.querySelector(".pick").checked; });
    var name = txt("name"), contact = txt("contact");
    if (!name || !contact || !picked.length) { show(MSG.need); return; }
    var roles = [].map.call(form.querySelectorAll('[name="roles"]:checked'), function (e) { return e.value; });
    var jobs = picked.map(function (r) {
      var s = sub(r), city = r.getAttribute("data-city"), el = s.querySelector('[data-g="else"]'), where = el ? el.value.trim() : "";
      if (el && !where) return null;
      var nights = g(s, "nights"), days = g(s, "days"), times = g(s, "times"), needs = g(s, "needs");
      var note = ["City: " + (where ? city + " (" + where + ")" : city)];
      if (nights.length) note.push("Courses: " + nights.map(function (n) { return NIGHTS[n]; }).join(", "));
      if (days.length) note.push("Days: " + days.join(", "));
      if (times.length) note.push("Times: " + times.join(", "));
      if (txt("note")) note.push(txt("note"));
      return { kind: "seat", name: name, contact: contact, city: city, note: note.join("\n"), website: txt("website"), nights: nights, needs: needs, roles: roles };
    });
    if (jobs.indexOf(null) !== -1) { show("Please say which city you mean for \"Somewhere else\"."); return; }
    var btn = form.querySelector('button[type="submit"]'); btn.disabled = true;
    var ok = 0, dup = 0, bad = null;
    jobs.reduce(function (p, body) {
      return p.then(function () {
        if (bad) return;
        return fetch(API + "/api/interest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
          .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
          .then(function (x) { if (x.s === 201 || x.s === 200) { if (x.j && x.j.duplicate) dup++; else ok++; } else bad = x.s === 429 ? MSG.limit : x.s === 400 ? MSG.need : MSG.fail; })
          .catch(function () { bad = MSG.fail; });
      });
    }, Promise.resolve()).then(function () {
      if (bad) show((ok + dup ? "Sent " + (ok + dup) + " of " + jobs.length + ". " : "") + bad);
      else { show(ok ? MSG.ok : MSG.dup); form.reset(); rows.forEach(function (r) { setOpen(r, false); }); refresh(); }
      btn.disabled = false;
    });
  });
  refresh();
})();
