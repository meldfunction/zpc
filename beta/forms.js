/* Forms for the plain pages. They send only what you type to our own booking service. Nothing is stored in your browser. */
(function () {
  var API = "https://zpc-registration.presentofwork-team.workers.dev";
  var MSG = {
    ok: "Thank you. We have it, and we will write when there is news.",
    dup: "Thank you. We already had you down, so nothing changed.",
    limit: "That is a lot of messages from this connection today. Please try again tomorrow, or email hello@zenprivacycollective.org.",
    fail: "That didn't go through. Please try again, or email hello@zenprivacycollective.org.",
    need: "Please fill in the required fields."
  };
  if (document.documentElement.lang === "es") MSG = {
    ok: "Gracias. Ya tenemos tu mensaje y te escribiremos cuando haya noticias.",
    dup: "Gracias. Ya te teníamos anotado, así que no cambió nada.",
    limit: "Se enviaron muchos mensajes desde esta conexión hoy. Inténtalo mañana, o escribe a hello@zenprivacycollective.org.",
    fail: "No se pudo enviar. Inténtalo de nuevo, o escribe a hello@zenprivacycollective.org.",
    need: "Por favor llena los campos obligatorios."
  };
  function show(form, text) { var m = form.querySelector(".msg"); if (!m) return; m.textContent = text; m.hidden = false; m.focus && m.setAttribute("tabindex", "-1"); }
  function vals(form, name) { return Array.prototype.map.call(form.querySelectorAll('[name="' + name + '"]:checked'), function (e) { return e.value; }); }
  function val(form, name) { var e = form.querySelector('[name="' + name + '"]'); return e ? String(e.value || "").trim() : ""; }

  document.querySelectorAll("form[data-kind]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var body = { kind: form.getAttribute("data-kind"), name: val(form, "name"), contact: val(form, "contact"), city: val(form, "city"), note: val(form, "note"), website: val(form, "website"), nights: vals(form, "nights"), needs: vals(form, "needs"), roles: vals(form, "roles") };
      if (body.kind === "seat" && body.city) { body.note = "City: " + body.city + (body.note ? "\n" + body.note : ""); }   // the booking service keeps the note, so the city is never lost
      if (body.kind === "space") { body.note = ["Place: " + val(form, "venue"), "Capacity: " + val(form, "capacity"), "Price: " + val(form, "price"), "Access: " + body.needs.join(", "), "Notes: " + val(form, "note")].join("\n"); if (!val(form, "venue")) { show(form, MSG.need); return; } }
      if (!body.name || !body.contact || (body.kind === "volunteer" && !body.roles.length) || ((body.kind === "city" || body.kind === "seat") && !body.city)) { show(form, MSG.need); return; }
      var btn = form.querySelector('button[type="submit"]'); if (btn) btn.disabled = true;
      fetch(API + "/api/interest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
        .then(function (x) {
          if (x.s === 201 || x.s === 200) { show(form, x.j && x.j.duplicate ? MSG.dup : MSG.ok); form.reset(); }
          else if (x.s === 429) show(form, MSG.limit); else if (x.s === 400) show(form, MSG.need); else show(form, MSG.fail);
        })
        .catch(function () { show(form, MSG.fail); })
        .then(function () { if (btn) btn.disabled = false; });
    });
  });

  // Seat count: shown only while it is between 1 and 9.
  var spots = document.querySelectorAll("[data-seat-count]");
  if (spots.length) {
    fetch(API + "/api/interest").then(function (r) { return r.json(); }).then(function (j) {
      var t = "";
      var es = document.documentElement.lang === "es";
      if (j && j.reached) t = es ? "Ya pidieron lugar suficientes vecinos. Estamos fijando las fechas." : "Enough neighbors have asked. We are setting the dates.";
      else if (j && j.count >= 1) t = es ? j.count + " de " + j.threshold + " vecinos han pedido lugar. Fijamos las fechas al llegar a " + j.threshold + "." : j.count + " of " + j.threshold + " neighbors have asked. We set dates at " + j.threshold + ".";
      if (t) spots.forEach(function (s) { s.textContent = t; s.hidden = false; });
      var dl = document.querySelector("[data-seat-dial]");
      if (dl && j && j.threshold && (j.count >= 1 || j.reached)) { var pc = Math.min(100, Math.round(100 * j.count / j.threshold)); dl.style.setProperty("--v", pc); dl.querySelector("i").setAttribute("aria-label", j.count + " of " + j.threshold + " seats asked"); dl.querySelector("[data-seat-dial-text]").textContent = j.count + " of " + j.threshold; dl.hidden = false; }
    }).catch(function () {});
  }

  // Interview pop-up.
  var dlg = document.getElementById("interview");
  document.querySelectorAll("[data-open='interview']").forEach(function (b) { b.addEventListener("click", function () { if (dlg && dlg.showModal) dlg.showModal(); else location.href = "mailto:hello@zenprivacycollective.org?subject=Interview"; }); });
  document.querySelectorAll("[data-close='interview']").forEach(function (b) { b.addEventListener("click", function () { dlg.close(); }); });
  var iv = document.getElementById("iv-form");
  if (iv) iv.addEventListener("submit", function (e) {
    e.preventDefault();
    var file = iv.querySelector('[name="video"]').files[0];
    if (!file || !val(iv, "contact") || !iv.querySelector('[name="adult"]').checked || !iv.querySelector('[name="consent"]').checked) { show(iv, MSG.need); return; }
    if (file.size > 100 * 1048576) { show(iv, "That file is over 100 MB. Please send a shorter video, or email us a link."); return; }
    var f = new FormData();
    ["name", "contact", "city", "website"].forEach(function (k) { f.append(k, val(iv, k)); });
    f.append("questions", vals(iv, "q").join(","));
    ["show_face", "show_name", "show_city", "adult", "consent"].forEach(function (k) { var c = iv.querySelector('[name="' + k + '"]'); f.append(k, c && c.checked ? "yes" : "no"); });
    f.append("video", file);
    var btn = iv.querySelector('button[type="submit"]'); btn.disabled = true; show(iv, "Sending. Please keep this page open.");
    fetch(API + "/api/interview", { method: "POST", body: f })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (x) { show(iv, x.s === 201 || x.s === 200 ? "Thank you. We have your video. We will write before we publish anything." : x.s === 413 ? "That file is too large." : x.s === 429 ? MSG.limit : x.s === 503 ? "Video upload is not ready yet. Please email us instead." : MSG.fail); if (x.s === 201) iv.reset(); })
      .catch(function () { show(iv, MSG.fail); })
      .then(function () { btn.disabled = false; });
  });
})();
