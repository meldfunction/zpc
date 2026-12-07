// ZPC workshop registration: a Cloudflare Worker + D1 database.
//
// Public API (called from the website):
//   GET  /api/sessions          seats left per session
//   POST /api/register          save a seat, or join the waitlist when the room is full
//   GET  /api/interest          how many neighbors have asked (a number only, and only while below the threshold)
//   POST /api/interest          forms before dates exist: kind = seat (nights, access needs), volunteer (roles), city (which city as typed, roles), confessional (sign-up for Tech Confessional events: who they are and what they want in needs, a topic line in note; stories are never collected), space (a place or vendor offering a room)
//   POST /api/interview         "be interviewed": multipart video upload to private storage, with consent boxes
//   GET  /cancel?ref=&t=        confirm page for cancelling (a button, so link previews can't cancel)
//   POST /cancel                cancel, and move the next waitlisted person up
//
// Organizers (password: the ADMIN_PASSWORD secret, any username):
//   GET  /admin                 sessions, who's coming, access needs
//   GET  /admin/export.csv      everything, as CSV
//   GET  /admin/interest.csv    everyone who asked for a seat, as CSV
//   POST /admin/action          delete a registration, or mark a promoted person as told
//
// Daily cron: deletes registrations RETENTION_DAYS after their session, forms after INTEREST_RETENTION_DAYS, unapproved interview videos after INTERVIEW_RETENTION_DAYS, and old rate-limit rows.
//
// Privacy: no IP addresses are stored (only a salted hash per day, for the abuse limit),
// cancel tokens are stored hashed, and nothing is sent to any third party.

const MAX_BODY = 4096;
const LIMITS = { name: 80, contact: 120, pay: 40, needs: 200, note: 1000, city: 80 };
const KINDS = ["seat", "volunteer", "city", "space", "confessional"];
const ROLES = ["host", "teach", "interpret", "childcare", "web", "partner", "other"];
const MODES = { room: "room", online: "online", "in person": "room" };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith("/api/")) return await api(request, env, url, ctx);
      if (url.pathname === "/cancel") return await cancelPage(request, env, url, ctx);
      if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return await admin(request, env, url, ctx);
      if (url.pathname === "/") return html("<p>ZPC registration service. Book at the main site.</p>", 200);
      return html("<p>Not found.</p>", 404);
    } catch (e) {
      console.error(e && e.stack || e);
      return url.pathname.startsWith("/api/") ? json({ error: "server_error" }, 500, cors(request, env)) : html("<p>Something went wrong. Please try again.</p>", 500);
    }
  },

  async scheduled(event, env) {
    await purge(env);
  }
};

/* ---------------- public API ---------------- */

async function api(request, env, url, ctx) {
  const headers = cors(request, env);
  if (request.method === "OPTIONS") return new Response(null, { status: headers ? 204 : 403, headers: headers || {} });

  if (url.pathname === "/api/sessions" && request.method === "GET") {
    const { results } = await env.DB.prepare(`
      SELECT s.id, s.title, s.starts_at, s.room_capacity, s.online_capacity, s.open,
        (SELECT COUNT(*) FROM registrations r WHERE r.session_id = s.id AND r.mode = 'room'   AND r.status = 'confirmed') AS room_taken,
        (SELECT COUNT(*) FROM registrations r WHERE r.session_id = s.id AND r.mode = 'online' AND r.status = 'confirmed') AS online_taken,
        (SELECT COUNT(*) FROM registrations r WHERE r.session_id = s.id AND r.mode = 'room'   AND r.status = 'waitlist')  AS room_waitlist
      FROM sessions s ORDER BY s.starts_at`).all();
    const now = Date.now();
    const sessions = results.map(s => ({
      id: s.id, title: s.title, starts_at: s.starts_at,
      open: !!s.open && Date.parse(s.starts_at) > now,
      room_left: Math.max(0, s.room_capacity - s.room_taken),
      room_waitlist: s.room_waitlist,
      online_left: s.online_capacity == null ? null : Math.max(0, s.online_capacity - s.online_taken)
    }));
    return json({ sessions }, 200, { ...headers, "Cache-Control": "no-store" });
  }

  if (url.pathname === "/api/register" && request.method === "POST") {
    if (!headers) return json({ error: "origin_not_allowed" }, 403);
    if (!(request.headers.get("content-type") || "").includes("application/json")) return json({ error: "bad_request" }, 415, headers);
    const raw = await request.text();
    if (raw.length > MAX_BODY) return json({ error: "too_large" }, 413, headers);
    let b; try { b = JSON.parse(raw); } catch { return json({ error: "bad_request" }, 400, headers); }

    // Honeypot: a hidden field real people never fill. Pretend success so bots learn nothing.
    if (b.website) return json({ status: "confirmed", ref: "ok" }, 200, headers);

    const mode = MODES[String(b.mode || "").toLowerCase()];
    const clean = k => String(b[k] == null ? "" : b[k]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, LIMITS[k]);
    const name = clean("name"), contact = clean("contact"), pay = clean("pay"), note = clean("note");
    const needs = (Array.isArray(b.needs) ? b.needs.join(", ") : String(b.needs || "")).slice(0, LIMITS.needs);
    if (!mode || !name || !contact || typeof b.session !== "string") return json({ error: "missing_fields" }, 400, headers);

    if (!(await rateOk(request, env))) return json({ error: "rate_limited" }, 429, headers);

    const s = await env.DB.prepare("SELECT * FROM sessions WHERE id = ?").bind(b.session).first();
    if (!s) return json({ error: "unknown_session" }, 404, headers);
    if (!s.open || Date.parse(s.starts_at) <= Date.now()) return json({ error: "closed" }, 409, headers);

    // Same person, same session: return what they already have instead of a second seat.
    const dup = await env.DB.prepare(
      "SELECT id, status FROM registrations WHERE session_id = ? AND lower(contact) = lower(?) AND status != 'cancelled'"
    ).bind(s.id, contact).first();
    if (dup) return json({ status: dup.status, ref: dup.id, duplicate: true, position: dup.status === "waitlist" ? await position(env, dup.id) : undefined }, 200, headers);

    const ref = randomRef(), token = randomToken();
    const cap = mode === "room" ? s.room_capacity : s.online_capacity;
    // One statement, so the seat check and the insert can't interleave with another booking.
    await env.DB.prepare(`
      INSERT INTO registrations (id, session_id, mode, status, name, contact, pay, needs, note, cancel_hash, created_at)
      SELECT ?1, ?2, ?3,
        CASE WHEN ?4 IS NULL OR (SELECT COUNT(*) FROM registrations WHERE session_id = ?2 AND mode = ?3 AND status = 'confirmed') < ?4
             THEN 'confirmed' ELSE 'waitlist' END,
        ?5, ?6, ?7, ?8, ?9, ?10, ?11`)
      .bind(ref, s.id, mode, cap, name, contact, pay || null, needs || null, note || null, await sha256(token), new Date().toISOString())
      .run();
    const row = await env.DB.prepare("SELECT status FROM registrations WHERE id = ?").bind(ref).first();
    const out = { status: row.status, ref, session: s.id, mode, cancel_url: `${url.origin}/cancel?ref=${ref}&t=${token}` };
    if (row.status === "waitlist") out.position = await position(env, ref);
    await notify(env, ctx, `ZPC booking: ${s.title} (${mode === "room" ? "in person" : "online"}, ${row.status})`, [
      row.status === "waitlist" ? "Someone joined a waitlist." : "A new seat was booked.",
      `Session: ${s.title}`,
      `When: ${fmtDate(s.starts_at)}`,
      `Where: ${mode === "room" ? "in person" : "online"}`,
      `Status: ${row.status}${row.status === "waitlist" ? ` (position ${out.position})` : ""}`,
      `Reference: ${ref}`,
      "",
      `Details are on the organizer page: ${url.origin}/admin`,
      "This message has no names or contact details on purpose."
    ]);
    return json(out, 201, headers);
  }

  if (url.pathname === "/api/interest" && request.method === "GET") {
    // Only the seat count is public, and only while it is below the threshold.
    const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM interest WHERE kind = 'seat'").first()).n;
    const threshold = parseInt(env.INTEREST_THRESHOLD || "10", 10);
    return json(n >= threshold ? { reached: true, threshold } : { count: n, threshold, reached: false }, 200, { ...(headers || {}), "Cache-Control": "no-store" });
  }

  if (url.pathname === "/api/interest" && request.method === "POST") {
    if (!headers) return json({ error: "origin_not_allowed" }, 403);
    if (!(request.headers.get("content-type") || "").includes("application/json")) return json({ error: "bad_request" }, 415, headers);
    const raw = await request.text();
    if (raw.length > MAX_BODY) return json({ error: "too_large" }, 413, headers);
    let b; try { b = JSON.parse(raw); } catch { return json({ error: "bad_request" }, 400, headers); }
    if (b.website) return json({ status: "ok" }, 200, headers);
    const kind = String(b.kind || "");
    if (!KINDS.includes(kind)) return json({ error: "bad_kind" }, 400, headers);
    const clean = k => String(b[k] == null ? "" : b[k]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, LIMITS[k]);
    const name = clean("name"), contact = clean("contact"), note = clean("note");
    const needs = (Array.isArray(b.needs) ? b.needs.join(", ") : String(b.needs || "")).slice(0, LIMITS.needs);
    const nights = [...new Set((Array.isArray(b.nights) ? b.nights : []).map(Number).filter(n => n >= 1 && n <= 5))].sort().join(",");
    const roles = [...new Set((Array.isArray(b.roles) ? b.roles : []).map(String).filter(r => ROLES.includes(r)))].join(",");
    const cityRaw = clean("city");
    // Cities we list keep their exact name. Any other place is stored as typed (up to 80 characters), so we can see where people are asking.
    const city = cityRaw;
    if (!name || !contact) return json({ error: "missing_fields" }, 400, headers);
    if (kind === "volunteer" && !roles) return json({ error: "missing_fields" }, 400, headers);
    if (kind === "city" && !city) return json({ error: "missing_fields" }, 400, headers);
    if (kind === "space" && (!city || !note)) return json({ error: "missing_fields" }, 400, headers);
    if (!(await rateOk(request, env))) return json({ error: "rate_limited" }, 429, headers);
    const dup = await env.DB.prepare("SELECT id FROM interest WHERE kind = ? AND lower(contact) = lower(?)").bind(kind, contact).first();
    if (!dup) {
      await env.DB.prepare("INSERT INTO interest (id, kind, name, contact, city, nights, roles, needs, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(randomRef(), kind, name, contact, city || null, nights || null, roles || null, needs || null, note || null, new Date().toISOString()).run();
      const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM interest WHERE kind = ?").bind(kind).first()).n;
      await notify(env, ctx, `ZPC: new ${kind} form`, [`Total ${kind} forms so far: ${n}.`, `Details are on the organizer page: ${url.origin}/admin`, "This message has no names or contact details on purpose."]);
    }
    return json({ status: "ok", duplicate: !!dup }, dup ? 200 : 201, headers);
  }

  if (url.pathname === "/api/interview" && request.method === "POST") {
    if (!headers) return json({ error: "origin_not_allowed" }, 403);
    if (!env.VIDEOS) return json({ error: "not_set_up" }, 503, headers);
    const max = parseInt(env.MAX_VIDEO_MB || "100", 10) * 1048576;
    const len = parseInt(request.headers.get("content-length") || "0", 10);
    if (len > max + 65536) return json({ error: "too_large" }, 413, headers);
    if (!(request.headers.get("content-type") || "").includes("multipart/form-data")) return json({ error: "bad_request" }, 415, headers);
    if (!(await rateOk(request, env))) return json({ error: "rate_limited" }, 429, headers);
    let f; try { f = await request.formData(); } catch { return json({ error: "bad_request" }, 400, headers); }
    if (f.get("website")) return json({ status: "ok" }, 200, headers);
    const txt = (k, n) => String(f.get(k) || "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, n);
    const contact = txt("contact", LIMITS.contact), name = txt("name", LIMITS.name), city = txt("city", 80);
    const video = f.get("video");
    // Required: a way to reach them, the video, and both confirmations (18 or older; understands nothing is published without their yes).
    if (!contact || !video || typeof video === "string" || f.get("adult") !== "yes" || f.get("consent") !== "yes") return json({ error: "missing_fields" }, 400, headers);
    if (!/^(video|audio)\//.test(video.type || "")) return json({ error: "not_a_video" }, 415, headers);
    if (video.size > max || video.size === 0) return json({ error: "too_large" }, 413, headers);
    const questions = String(f.get("questions") || "").split(",").map(Number).filter(n => n >= 1 && n <= 5).join(",");
    const id = randomRef(), key = `interviews/${id}`;
    await env.VIDEOS.put(key, video.stream(), { httpMetadata: { contentType: video.type } });
    await env.DB.prepare("INSERT INTO interview (id, name, contact, city, questions, show_face, show_name, show_city, r2_key, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, name || null, contact, city || null, questions || null, f.get("show_face") === "yes" ? 1 : 0, f.get("show_name") === "yes" ? 1 : 0, f.get("show_city") === "yes" ? 1 : 0, key, video.size, new Date().toISOString()).run();
    await notify(env, ctx, "ZPC: a new interview video", ["Someone sent an interview video.", `Details and the file are on the organizer page: ${url.origin}/admin`, "This message has no names or contact details on purpose."]);
    return json({ status: "ok" }, 201, headers);
  }

  return json({ error: "not_found" }, 404, headers || {});
}

async function position(env, ref) {
  const r = await env.DB.prepare(`
    SELECT COUNT(*) AS n FROM registrations w, registrations me
    WHERE me.id = ? AND w.session_id = me.session_id AND w.mode = me.mode AND w.status = 'waitlist' AND w.created_at <= me.created_at`).bind(ref).first();
  return r ? r.n : null;
}

/* ---------------- cancel ---------------- */

async function cancelPage(request, env, url, ctx) {
  if (request.method === "GET") {
    const ref = url.searchParams.get("ref") || "", t = url.searchParams.get("t") || "";
    const reg = await findByToken(env, ref, t);
    if (!reg) return html(page("Link not valid", "<p>This cancel link isn't valid, or the seat was already cancelled.</p>"), 404);
    const s = await env.DB.prepare("SELECT title, starts_at FROM sessions WHERE id = ?").bind(reg.session_id).first();
    return html(page("Cancel your seat?", `
      <p>${esc(reg.name)}, this cancels your ${reg.status === "waitlist" ? "waitlist spot" : "seat"} for <strong>${esc(s.title)}</strong> (${esc(fmtDate(s.starts_at))}, ${reg.mode === "room" ? "in the room" : "online"}).</p>
      <form method="post" action="/cancel"><input type="hidden" name="ref" value="${esc(ref)}"><input type="hidden" name="t" value="${esc(t)}">
      <button type="submit">Yes, cancel it</button></form>
      <p class="small">Changed your mind? Just close this page.</p>`));
  }
  if (request.method === "POST") {
    const form = await request.formData();
    const reg = await findByToken(env, String(form.get("ref") || ""), String(form.get("t") || ""));
    if (!reg) return html(page("Link not valid", "<p>This cancel link isn't valid, or the seat was already cancelled.</p>"), 404);
    await env.DB.prepare("UPDATE registrations SET status = 'cancelled' WHERE id = ?").bind(reg.id).run();
    const moved = reg.status === "confirmed" ? await promote(env, reg.session_id, reg.mode) : false;
    const cs = await env.DB.prepare("SELECT title, starts_at FROM sessions WHERE id = ?").bind(reg.session_id).first();
    await notify(env, ctx, `ZPC cancellation: ${cs ? cs.title : reg.session_id}${moved ? " (someone moved up)" : ""}`, [
      reg.status === "waitlist" ? "A waitlist spot was cancelled." : "A seat was cancelled.",
      `Session: ${cs ? cs.title : reg.session_id}`,
      cs ? `When: ${fmtDate(cs.starts_at)}` : "",
      `Where: ${reg.mode === "room" ? "in person" : "online"}`,
      `Reference: ${reg.id}`,
      moved ? "Someone moved up from the waitlist. They are not emailed by this service, so tell them. See the organizer page." : "",
      "",
      `Organizer page: ${url.origin}/admin`,
      "This message has no names or contact details on purpose."
    ].filter((l, i, a) => l !== "" || (i > 0 && a[i - 1] !== "")));
    return html(page("Cancelled", "<p>Done. Your spot has gone to the next person on the waitlist. Thanks for letting us know.</p>"));
  }
  return html("<p>Method not allowed.</p>", 405);
}

async function findByToken(env, ref, token) {
  if (!/^[A-Z0-9]{6,12}$/.test(ref) || !/^[A-Za-z0-9_-]{20,}$/.test(token)) return null;
  const reg = await env.DB.prepare("SELECT * FROM registrations WHERE id = ? AND status != 'cancelled'").bind(ref).first();
  if (!reg) return null;
  return timingSafeEqual(reg.cancel_hash, await sha256(token)) ? reg : null;
}

// Move the earliest waitlisted person up, if a seat is free. Single statement, so it can't over-fill.
// Returns true when someone moved up.
async function promote(env, sessionId, mode) {
  return await env.DB.prepare(`
    UPDATE registrations SET status = 'confirmed', promoted_at = ?3
    WHERE id = (SELECT id FROM registrations WHERE session_id = ?1 AND mode = ?2 AND status = 'waitlist' ORDER BY created_at LIMIT 1)
      AND (SELECT CASE WHEN ?2 = 'room' THEN room_capacity ELSE online_capacity END FROM sessions WHERE id = ?1) IS NOT NULL
      AND (SELECT COUNT(*) FROM registrations WHERE session_id = ?1 AND mode = ?2 AND status = 'confirmed')
          < (SELECT CASE WHEN ?2 = 'room' THEN room_capacity ELSE online_capacity END FROM sessions WHERE id = ?1)`)
    .bind(sessionId, mode, new Date().toISOString()).run().then(r => !!(r && r.meta && r.meta.changes > 0));
}

/* ---------------- notices to the organizer ---------------- */

// One short email to the organizer when a booking or cancellation happens. It never contains names,
// contact details, access needs or pledges: those stay on the organizer page. If email isn't set up
// (no EMAIL binding or no NOTIFY_TO secret), or sending fails, the booking still goes through.
// NOTIFY_TO is one address or several separated by commas.
export async function notify(env, ctx, subject, lines) {
  const recipients = String(env.NOTIFY_TO || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!env.EMAIL || !recipients.length) return;
  const send = (async () => {
    try {
      await env.EMAIL.send({
        from: { email: env.NOTIFY_FROM || "bookings@mail.presentofwork.org", name: "ZPC bookings" },
        to: recipients.length === 1 ? recipients[0] : recipients,
        subject,
        text: lines.join("\n")
      });
    } catch (e) {
      console.error("notify failed", e && e.message || e);
    }
  })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(send); else await send;
}

/* ---------------- organizers ---------------- */

async function admin(request, env, url, ctx) {
  if (!env.ADMIN_PASSWORD) return html(page("Not set up", "<p>Set the ADMIN_PASSWORD secret to use this page.</p>"), 503);
  if (!(await authorized(request, env))) {
    return new Response("Organizer login required.", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="ZPC organizers", charset="UTF-8"', ...SECURITY_HEADERS } });
  }

  if (url.pathname === "/admin/action" && request.method === "POST") {
    // Same-origin check: the form must come from this admin page.
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) return html("<p>Forbidden.</p>", 403);
    const f = await request.formData(), id = String(f.get("id") || ""), act = String(f.get("act") || "");
    if (act.startsWith("video_")) {
      const v = await env.DB.prepare("SELECT * FROM interview WHERE id = ?").bind(id).first();
      if (v && act === "video_delete") { if (env.VIDEOS) await env.VIDEOS.delete(v.r2_key); await env.DB.prepare("DELETE FROM interview WHERE id = ?").bind(id).run(); }
      if (v && (act === "video_keep" || act === "video_unkeep")) await env.DB.prepare("UPDATE interview SET keep = ? WHERE id = ?").bind(act === "video_keep" ? 1 : 0, id).run();
      return new Response(null, { status: 303, headers: { Location: url.origin + "/admin#interviews", ...SECURITY_HEADERS } });
    }
    const reg = await env.DB.prepare("SELECT * FROM registrations WHERE id = ?").bind(id).first();
    if (reg && act === "delete") {
      await env.DB.prepare("DELETE FROM registrations WHERE id = ?").bind(id).run();
      const moved = reg.status === "confirmed" ? await promote(env, reg.session_id, reg.mode) : false;
      const ds = await env.DB.prepare("SELECT title, starts_at FROM sessions WHERE id = ?").bind(reg.session_id).first();
      await notify(env, ctx, `ZPC booking removed: ${ds ? ds.title : reg.session_id}${moved ? " (someone moved up)" : ""}`, [
        "An organizer removed a booking on the organizer page.",
        `Session: ${ds ? ds.title : reg.session_id}`,
        ds ? `When: ${fmtDate(ds.starts_at)}` : "",
        `Where: ${reg.mode === "room" ? "in person" : "online"}`,
        `Reference: ${reg.id}`,
        moved ? "Someone moved up from the waitlist. They are not emailed by this service, so tell them. See the organizer page." : "",
        "",
        `Organizer page: ${url.origin}/admin`,
        "This message has no names or contact details on purpose."
      ].filter((l, i, a) => l !== "" || (i > 0 && a[i - 1] !== "")));
    } else if (reg && act === "told") {
      await env.DB.prepare("UPDATE registrations SET contacted_at = ? WHERE id = ?").bind(new Date().toISOString(), id).run();
    }
    return Response.redirect(`${url.origin}/admin#${reg ? reg.session_id : ""}`, 303);
  }

  const { results: asks } = await env.DB.prepare("SELECT * FROM interest ORDER BY kind, created_at").all();
  const { results: videos } = await env.DB.prepare("SELECT * FROM interview ORDER BY created_at").all();
  if (url.pathname === "/admin/interest.csv") {
    const cols = ["kind", "name", "contact", "city", "nights", "roles", "needs", "note", "created_at", "id"];
    const csv = [cols.join(",")].concat(asks.map(r => cols.map(c => csvCell(r[c])).join(","))).join("\r\n");
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="zpc-forms.csv"', "Cache-Control": "no-store", ...SECURITY_HEADERS } });
  }
  const vid = url.pathname.match(/^\/admin\/video\/([A-Z0-9]+)$/);
  if (vid && env.VIDEOS) {
    const row = videos.find(v => v.id === vid[1]);
    const obj = row && await env.VIDEOS.get(row.r2_key);
    if (!obj) return html(page("Not found", "<p>No such video.</p>"), 404);
    return new Response(obj.body, { headers: { "Content-Type": (obj.httpMetadata && obj.httpMetadata.contentType) || "video/mp4", "Cache-Control": "no-store", ...SECURITY_HEADERS } });
  }
  const { results: sessions } = await env.DB.prepare("SELECT * FROM sessions ORDER BY starts_at").all();
  const { results: regs } = await env.DB.prepare("SELECT * FROM registrations WHERE status != 'cancelled' ORDER BY session_id, mode, status, created_at").all();

  if (url.pathname === "/admin/export.csv") {
    const cols = ["session_id", "mode", "status", "name", "contact", "pay", "needs", "note", "created_at", "promoted_at", "contacted_at", "id"];
    const csv = [cols.join(",")].concat(regs.map(r => cols.map(c => csvCell(r[c])).join(","))).join("\r\n");
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="zpc-registrations.csv"', "Cache-Control": "no-store", ...SECURITY_HEADERS } });
  }

  const blocks = sessions.map(s => {
    const mine = regs.filter(r => r.session_id === s.id);
    const count = (m, st) => mine.filter(r => r.mode === m && r.status === st).length;
    const needs = mine.filter(r => r.needs && r.status === "confirmed");
    const rows = mine.map(r => `<tr class="${r.status}">
      <td>${r.mode === "room" ? "Room" : "Online"}</td><td>${r.status === "waitlist" ? "Waitlist" : "Seat"}${r.promoted_at && !r.contacted_at ? ' <mark>moved up: tell them</mark>' : ""}</td>
      <td>${esc(r.name)}</td><td>${esc(r.contact)}</td><td>${esc(r.needs || "")}</td><td>${esc(r.pay || "")}</td><td>${esc(r.note || "")}</td><td class="small">${esc(r.created_at.slice(0, 10))}</td>
      <td><form method="post" action="/admin/action">${r.promoted_at && !r.contacted_at ? `<input type="hidden" name="id" value="${esc(r.id)}"><button name="act" value="told">Told them</button>` : `<input type="hidden" name="id" value="${esc(r.id)}">`}
      <button name="act" value="delete" onclick="return confirm('Delete ${esc(r.name).replace(/'/g, "")}? This frees their seat.')">Delete</button></form></td></tr>`).join("");
    return `<section id="${esc(s.id)}"><h2>${esc(s.title)}</h2>
      <p class="meta">${esc(fmtDate(s.starts_at))} · Room ${count("room", "confirmed")}/${s.room_capacity}${count("room", "waitlist") ? ` (+${count("room", "waitlist")} waitlist)` : ""} · Online ${count("online", "confirmed")}${s.online_capacity == null ? "" : "/" + s.online_capacity}${s.open ? "" : " · <strong>closed</strong>"}</p>
      ${needs.length ? `<p class="needs"><strong>Access needs:</strong> ${needs.map(r => esc(r.name) + " (" + esc(r.needs) + ")").join("; ")}</p>` : ""}
      ${mine.length ? `<div class="scroll"><table><thead><tr><th>Where</th><th>Status</th><th>Name</th><th>Contact</th><th>Needs</th><th>Pay</th><th>Note</th><th>Booked</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : "<p>No bookings yet.</p>"}
    </section>`;
  }).join("");

  const seatN = asks.filter(r => r.kind === "seat").length;
  const askRows = asks.map(r => `<tr><td>${esc(r.kind)}</td><td>${esc(r.name)}</td><td>${esc(r.contact)}</td><td>${esc(r.city || "")}</td><td>${esc(r.nights || "")}</td><td>${esc(r.roles || "")}</td><td>${esc(r.needs || "")}</td><td>${esc(r.note || "")}</td><td class="small">${esc(r.created_at.slice(0, 10))}</td></tr>`).join("");
  const askBlock = `<section id="forms"><h2>Forms (seat asks: ${seatN} of ${esc(env.INTEREST_THRESHOLD || "10")} needed)</h2>${asks.length ? `<div class="scroll"><table><thead><tr><th>Kind</th><th>Name</th><th>Contact</th><th>City</th><th>Nights</th><th>Roles</th><th>Needs</th><th>Note</th><th>Asked</th></tr></thead><tbody>${askRows}</tbody></table></div><p><a href="/admin/interest.csv">Download as CSV</a></p>` : "<p>No one yet.</p>"}</section>`;
  const vidRows = videos.map(v => `<tr><td>${esc(v.name || "(no name)")}</td><td>${esc(v.contact)}</td><td>${esc(v.city || "")}</td><td>${esc(v.questions || "")}</td><td>${v.show_face ? "face ok" : "voice only"}, ${v.show_name ? "name ok" : "no name"}, ${v.show_city ? "city ok" : "no city"}</td><td>${Math.round(v.bytes / 1048576)} MB</td><td class="small">${esc(v.created_at.slice(0, 10))}</td><td><a href="/admin/video/${esc(v.id)}">Watch</a><form method="post" action="/admin/action">${`<input type="hidden" name="id" value="${esc(v.id)}">`}<button name="act" value="video_${v.keep ? "unkeep" : "keep"}">${v.keep ? "Approved: keep (undo)" : "Approve to keep"}</button><button name="act" value="video_delete" onclick="return confirm('Delete this video? This cannot be undone.')">Delete</button></form></td></tr>`).join("");
  const vidBlock = `<section id="interviews"><h2>Interview videos (${videos.length})</h2>${videos.length ? `<div class="scroll"><table><thead><tr><th>Name</th><th>Contact</th><th>City</th><th>Questions</th><th>May show</th><th>Size</th><th>Sent</th><th></th></tr></thead><tbody>${vidRows}</tbody></table></div>` : "<p>None yet.</p>"}<p class="small">Videos are deleted automatically ${esc(env.INTERVIEW_RETENTION_DAYS || "365")} days after they arrive, unless you press "Approve to keep" after the person has seen the final cut and said yes.</p></section>`;
  return html(page("Registrations", `<p><a href="/admin/export.csv">Download everything as CSV</a> · Bookings are deleted automatically ${esc(env.RETENTION_DAYS || "90")} days after each session.</p>${askBlock}${vidBlock}${blocks}`, true));
}

async function authorized(request, env) {
  const h = request.headers.get("authorization") || "";
  if (!h.startsWith("Basic ")) return false;
  let pass = "";
  try { pass = atob(h.slice(6)).split(":").slice(1).join(":"); } catch { return false; }
  return timingSafeEqual(await sha256(pass), await sha256(env.ADMIN_PASSWORD));
}

/* ---------------- housekeeping ---------------- */

async function purge(env) {
  const days = parseInt(env.RETENTION_DAYS || "90", 10);
  const cutoff = new Date(Date.now() - days * 864e5).toISOString();
  // starts_at carries an offset, so compare as instants via julianday.
  await env.DB.prepare("DELETE FROM registrations WHERE session_id IN (SELECT id FROM sessions WHERE julianday(starts_at) < julianday(?))").bind(cutoff).run();
  const idays = parseInt(env.INTEREST_RETENTION_DAYS || "180", 10);
  await env.DB.prepare("DELETE FROM interest WHERE created_at < ?").bind(new Date(Date.now() - idays * 864e5).toISOString()).run();
  const vdays = parseInt(env.INTERVIEW_RETENTION_DAYS || "365", 10);
  const { results: old } = await env.DB.prepare("SELECT id, r2_key FROM interview WHERE keep = 0 AND created_at < ?").bind(new Date(Date.now() - vdays * 864e5).toISOString()).all();
  for (const v of old) { if (env.VIDEOS) await env.VIDEOS.delete(v.r2_key); await env.DB.prepare("DELETE FROM interview WHERE id = ?").bind(v.id).run(); }
  await env.DB.prepare("DELETE FROM rate WHERE day < ?").bind(today()).run();
}

async function rateOk(request, env) {
  const ip = request.headers.get("cf-connecting-ip") || "local";
  const day = today();
  const key = await sha256(`${env.RATE_SALT || "zpc"}|${day}|${ip}`);
  const max = parseInt(env.RATE_PER_DAY || "10", 10);
  await env.DB.prepare("INSERT INTO rate (key, day, count) VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET count = count + 1").bind(key, day).run();
  const r = await env.DB.prepare("SELECT count FROM rate WHERE key = ?").bind(key).first();
  return r.count <= max;
}

/* ---------------- helpers ---------------- */

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000"
};

function cors(request, env) {
  const origin = request.headers.get("origin");
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return null;
  return { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", "Vary": "Origin" };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...SECURITY_HEADERS, ...(headers || {}) } });
}

function html(body, status = 200) {
  return new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; script-src 'unsafe-inline'", ...SECURITY_HEADERS } });
}

function page(title, body, wide) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${esc(title)} · ZPC</title>
<style>body{margin:0;background:#f3f0e8;color:#121212;font:16px/1.5 system-ui,sans-serif}main{max-width:${wide ? "1100px" : "560px"};margin:0 auto;padding:32px 16px}
h1{font-size:28px;text-transform:uppercase;margin:0 0 16px}h1 b{background:#121212;color:#f3f0e8;padding:2px 8px;margin-right:8px;display:inline-block;transform:rotate(-4deg)}
h2{margin:32px 0 4px}button{font:inherit;font-weight:700;background:#ff6eb4;border:2px solid #121212;padding:10px 16px;cursor:pointer;min-height:44px}
td button{padding:4px 8px;min-height:32px;background:#fff;margin:2px}table{border-collapse:collapse;width:100%;background:#fff}th,td{border:1px solid #121212;padding:6px 8px;text-align:left;vertical-align:top;font-size:14px}
tr.waitlist td{background:#fff8d6}.scroll{overflow-x:auto}.small,.meta{font-size:13px;color:#444}mark{background:#d6f04a}.needs{background:#fff;border:2px solid #121212;padding:8px}</style></head>
<body><main><h1><b>ZPC</b>${esc(title)}</h1>${body}</main></body></html>`;
}

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Spreadsheet apps run cells starting with = + - @ as formulas; prefix a quote to stop that.
const csvCell = v => { let s = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = iso => new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function randomRef() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", b = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(b, x => A[x % A.length]).join("");
}
function randomToken() {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function sha256(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), x => x.toString(16).padStart(2, "0")).join("");
}
function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
