// ZPC news archive: stores every story the daily job fetches for one year and answers searches.
// No cookies, no reader tracking, no logging of searches. Stories belong to their publishers; we keep the
// headline, link, source, date, language, topic tags and the short excerpt, and always link to the original.

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000"
};
const MAX_BATCH = 500;
const MAX_LIMIT = 50;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = cors(request, env);
    try {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...SECURITY_HEADERS, ...(headers || {}) } });
      if (url.pathname === "/" || url.pathname === "/api/health") return json({ ok: true, service: "zpc-news-archive" }, 200, headers);
      if (url.pathname === "/api/search" && request.method === "GET") return search(url, env, headers);
      if (url.pathname === "/api/facets" && request.method === "GET") return facets(env, headers);
      if (url.pathname === "/api/ingest" && request.method === "POST") return ingest(request, env);
      return json({ error: "not_found" }, 404, headers);
    } catch (e) {
      console.error("error", e && e.message);
      return json({ error: "server_error" }, 500, headers);
    }
  },

  async scheduled(_event, env) {
    await prune(env);
  }
};

// ---- search -------------------------------------------------------------------------------------------------

// Turn what a person typed into a safe FTS5 query: every word becomes a quoted prefix term, all must match.
// Quotes and operators typed by the person are treated as plain text, so nobody can break the query.
export function ftsQuery(q) {
  const words = String(q || "").normalize("NFKC").split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 8);
  return words.map(w => `"${w.slice(0, 40)}"*`).join(" ");
}

async function search(url, env, headers) {
  const p = url.searchParams;
  const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(p.get("limit") || "20", 10) || 20));
  const offset = Math.min(10000, Math.max(0, parseInt(p.get("offset") || "0", 10) || 0));
  const where = [], bind = [];
  const q = ftsQuery(p.get("q"));
  const lang = p.get("lang");
  if (lang === "en" || lang === "es") { where.push("s.lang = ?"); bind.push(lang); }
  const topic = (p.get("topic") || "").slice(0, 60);
  if (topic) { where.push("s.topics LIKE ? ESCAPE '\\'"); bind.push(`%|${topic.replace(/[\\%_]/g, "\\$&")}|%`); }
  const source = (p.get("source") || "").slice(0, 80);
  if (source) { where.push("s.source = ?"); bind.push(source); }
  const from = isoDay(p.get("from")), to = isoDay(p.get("to"));
  if (from) { where.push("s.published_at >= ?"); bind.push(from); }
  if (to) { where.push("s.published_at < ?"); bind.push(nextDay(to)); }

  let sql, args;
  if (q) {
    sql = `SELECT s.id, s.url, s.title, s.source, s.lang, s.published_at, s.excerpt, s.topics
           FROM stories_fts f JOIN stories s ON s.id = f.rowid
           WHERE stories_fts MATCH ?${where.length ? " AND " + where.join(" AND ") : ""}
           ORDER BY bm25(stories_fts, 5.0, 1.0, 0.5), s.published_at DESC LIMIT ? OFFSET ?`;
    args = [q, ...bind, limit + 1, offset];
  } else {
    sql = `SELECT s.id, s.url, s.title, s.source, s.lang, s.published_at, s.excerpt, s.topics
           FROM stories s ${where.length ? "WHERE " + where.join(" AND ") : ""}
           ORDER BY s.published_at DESC LIMIT ? OFFSET ?`;
    args = [...bind, limit + 1, offset];
  }
  const { results } = await env.DB.prepare(sql).bind(...args).all();
  const more = results.length > limit;
  const items = results.slice(0, limit).map(r => ({
    t: r.title, u: r.url, s: r.source, d: r.published_at, x: r.excerpt,
    k: r.topics.split("|").filter(Boolean), ...(r.lang !== "en" ? { l: r.lang } : {})
  }));
  return json({ items, more, next: more ? offset + limit : null }, 200, { ...headers, "Cache-Control": "public, max-age=300" });
}

async function facets(env, headers) {
  const [src, lang, range] = await env.DB.batch([
    env.DB.prepare("SELECT source, lang, COUNT(*) AS n FROM stories GROUP BY source, lang ORDER BY n DESC"),
    env.DB.prepare("SELECT lang, COUNT(*) AS n FROM stories GROUP BY lang"),
    env.DB.prepare("SELECT MIN(published_at) AS oldest, MAX(published_at) AS newest, COUNT(*) AS total FROM stories")
  ]);
  return json({ sources: src.results, languages: lang.results, ...range.results[0] }, 200, { ...headers, "Cache-Control": "public, max-age=600" });
}

// ---- ingest (daily job only) --------------------------------------------------------------------------------

async function ingest(request, env) {
  const auth = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!env.INGEST_TOKEN || !(await safeEqual(auth, env.INGEST_TOKEN))) return json({ error: "unauthorized" }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "bad_json" }, 400); }
  const list = Array.isArray(body && body.items) ? body.items : null;
  if (!list) return json({ error: "items_required" }, 400);
  if (list.length > MAX_BATCH) return json({ error: "too_many", max: MAX_BATCH }, 400);

  const now = new Date().toISOString();
  const keep = new Date(Date.now() - retentionMs(env)).toISOString();
  const stmts = [];
  let skipped = 0;
  for (const i of list) {
    const row = clean(i);
    if (!row || row.published_at < keep) { skipped++; continue; }
    // Existing story: refresh tags and excerpt only. New story: insert.
    stmts.push(env.DB.prepare(
      `INSERT INTO stories (url_key, url, title, source, lang, published_at, excerpt, topics, added_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (url_key) DO UPDATE SET topics = excluded.topics, excerpt = excluded.excerpt, title = excluded.title`
    ).bind(row.url_key, row.url, row.title, row.source, row.lang, row.published_at, row.excerpt, row.topics, now));
  }
  const before = (await env.DB.prepare("SELECT COUNT(*) AS n FROM stories").first()).n;
  for (let n = 0; n < stmts.length; n += 50) await env.DB.batch(stmts.slice(n, n + 50));
  const after = (await env.DB.prepare("SELECT COUNT(*) AS n FROM stories").first()).n;
  return json({ received: list.length, added: after - before, skipped, total: after }, 200);
}

function clean(i) {
  if (!i || typeof i !== "object") return null;
  const url = String(i.u || "").trim();
  const title = String(i.t || "").trim().slice(0, 400);
  const source = String(i.s || "").trim().slice(0, 80);
  if (!/^https?:\/\//i.test(url) || url.length > 2000 || !title || !source) return null;
  const when = new Date(i.d);
  if (isNaN(when) || when.getTime() > Date.now() + 2 * 3600e3) return null;
  const topics = (Array.isArray(i.k) ? i.k : []).map(k => String(k).replace(/\|/g, "").trim().slice(0, 40)).filter(Boolean);
  return {
    url, title, source,
    url_key: url.replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase(),
    lang: i.l === "es" ? "es" : "en",
    published_at: when.toISOString().replace(/\.\d+Z$/, "Z"),
    excerpt: String(i.x || "").trim().slice(0, 400),
    topics: topics.length ? `|${topics.join("|")}|` : ""
  };
}

// ---- retention ----------------------------------------------------------------------------------------------

const retentionMs = env => Math.max(30, parseInt(env.RETENTION_DAYS || "365", 10) || 365) * 86400e3;

export async function prune(env) {
  const cutoff = new Date(Date.now() - retentionMs(env)).toISOString();
  const r = await env.DB.prepare("DELETE FROM stories WHERE published_at < ?").bind(cutoff).run();
  return r.meta && r.meta.changes;
}

// ---- helpers ------------------------------------------------------------------------------------------------

function isoDay(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !isNaN(new Date(s)) ? s : null; }
function nextDay(s) { return new Date(new Date(s).getTime() + 86400e3).toISOString().slice(0, 10); }

function cors(request, env) {
  const origin = request.headers.get("origin");
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return null;
  return { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", "Vary": "Origin" };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...SECURITY_HEADERS, ...(headers || {}) } });
}

async function sha256(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), x => x.toString(16).padStart(2, "0")).join("");
}
async function safeEqual(a, b) {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let r = 0; for (let i = 0; i < x.length; i++) r |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return r === 0;
}
