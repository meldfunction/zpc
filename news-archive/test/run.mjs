// End-to-end tests against a local Worker + local D1 (wrangler dev). Run: npm test
// Starts from an empty local database every time; nothing touches Cloudflare.
import { spawn, execFileSync } from "node:child_process";
import { rmSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL("..", import.meta.url));
const root = fileURLToPath(new URL("../..", import.meta.url));
const PORT = 8798, BASE = `http://127.0.0.1:${PORT}`, ORIGIN = "https://zenprivacycollective.org";
const TOKEN = "local-test-token";
const wr = (...a) => execFileSync("npx", ["wrangler", ...a, "--config", "wrangler.toml"], { cwd: dir, stdio: "pipe", env: { ...process.env, NO_COLOR: "1" } }).toString();

rmSync(new URL("../.wrangler/state", import.meta.url), { recursive: true, force: true });
wr("d1", "migrations", "apply", "zpc-news-archive", "--local");

const server = spawn("npx", ["wrangler", "dev", "--local", "--port", String(PORT), "--ip", "127.0.0.1", "--test-scheduled", "--config", "wrangler.toml", "--var", `INGEST_TOKEN:${TOKEN}`],
  { cwd: dir, detached: true, env: { ...process.env, NO_COLOR: "1" } });
let log = ""; server.stdout.on("data", d => log += d); server.stderr.on("data", d => log += d);
const stop = () => { try { process.kill(-server.pid, "SIGTERM"); } catch {} };
process.on("exit", stop);
for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + "/api/health")).ok) break; } catch {} await new Promise(r => setTimeout(r, 500)); if (i === 119) { console.log(log); process.exit(1); } }

let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log("  ✓ " + name); } catch (e) { fail++; console.log("  ✗ " + name + "\n      " + e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || "expected"} ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const ok = (c, m) => { if (!c) throw new Error(m); };
const post = (items, token = TOKEN) => fetch(BASE + "/api/ingest", { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify({ items }) });
const get = async (qs, origin) => (await fetch(BASE + "/api/search?" + qs, { headers: origin ? { Origin: origin } : {} })).json();
const daysAgo = n => new Date(Date.now() - n * 86400e3).toISOString();

const en = JSON.parse(readFileSync(root + "news.json", "utf8")).items;
const es = JSON.parse(readFileSync(root + "news-es.json", "utf8")).items;

console.log("Ingest");
await t("rejects a missing or wrong token", async () => {
  eq((await post([], null)).status, 401); eq((await post([], "nope")).status, 401);
});
await t("rejects bad bodies", async () => {
  eq((await fetch(BASE + "/api/ingest", { method: "POST", headers: { Authorization: "Bearer " + TOKEN }, body: "not json" })).status, 400);
  eq((await post("x".repeat(3))).status, 400);
  eq((await post(Array.from({ length: 501 }, () => ({})))).status, 400);
});
await t("loads the real English and Spanish news files", async () => {
  const a = await (await post(en)).json(); eq(a.received, en.length); ok(a.added > 200, "added " + a.added);
  const b = await (await post(es)).json(); eq(b.added, es.length, "spanish added");
});
await t("loading the same stories again adds nothing (dedupe by link)", async () => {
  const a = await (await post(en.slice(0, 50))).json(); eq(a.added, 0);
});
await t("ignores bad rows: no link, bad link, no title, future date", async () => {
  const r = await (await post([{ t: "x", u: "", s: "S", d: daysAgo(1) }, { t: "x", u: "javascript:alert(1)", s: "S", d: daysAgo(1) }, { t: "", u: "https://e.org/a", s: "S", d: daysAgo(1) }, { t: "F", u: "https://e.org/f", s: "S", d: new Date(Date.now() + 5 * 86400e3).toISOString() }])).json();
  eq(r.added, 0); eq(r.skipped, 4);
});

console.log("Search");
await t("no query lists newest first", async () => {
  const r = await get("limit=5"); eq(r.items.length, 5); ok(r.more);
  for (let i = 1; i < 5; i++) ok(r.items[i - 1].d >= r.items[i].d, "not newest first");
});
await t("finds English words, including word starts", async () => {
  const r = await get("q=encrypt"); ok(r.items.length > 0, "no hits"); ok(r.items.every(i => /encrypt/i.test(i.t + i.x + i.s)), "a hit does not contain the word");
});
await t("finds Spanish with and without accents", async () => {
  const a = await get("q=pol%C3%ADtica"), b = await get("q=politica"); ok(a.items.length > 0, "no hits"); eq(a.items.map(i => i.u), b.items.map(i => i.u));
});
await t("all words must match", async () => {
  const one = await get("q=encryption"), two = await get("q=encryption+zzzqqqnomatch"); ok(one.items.length > 0); eq(two.items.length, 0);
});
await t("odd input cannot break the query", async () => {
  for (const q of ['"', "'", "AND OR NOT", "*", "a OR", '"unterminated', "NEAR(", "title:x", "col:{}", "%00", "\\"]) {
    const res = await fetch(BASE + "/api/search?q=" + encodeURIComponent(q)); eq(res.status, 200, "status for " + q);
  }
});
await t("language filter", async () => {
  const s = await get("lang=es&limit=50"); eq(s.items.length, es.length); ok(s.items.every(i => i.l === "es"));
  const e = await get("lang=en&limit=50"); ok(e.items.every(i => !i.l));
});
await t("topic filter", async () => {
  const r = await get("topic=Surveillance&limit=50"); ok(r.items.length > 0); ok(r.items.every(i => i.k.includes("Surveillance")));
  eq((await get("topic=Surveill")).items.length, 0, "partial topic name must not match");
});
await t("source filter and date range", async () => {
  const r = await get("source=EFF&limit=50"); ok(r.items.length > 0); ok(r.items.every(i => i.s === "EFF"));
  const d = en.map(i => i.d.slice(0, 10)).sort()[0];
  const r2 = await get(`from=${d}&to=${d}&limit=50`); ok(r2.items.every(i => i.d.startsWith(d)));
  eq((await get("from=garbage&limit=3")).items.length, 3, "bad date ignored");
});
await t("paging walks the whole set without repeats", async () => {
  const seen = new Set(); let off = 0, guard = 0;
  while (off !== null && guard++ < 100) { const r = await get(`limit=50&offset=${off}`); r.items.forEach(i => seen.add(i.u)); off = r.next; }
  eq(seen.size, en.length + es.length);
});
await t("limit is capped at 50", async () => { ok((await get("limit=9999")).items.length <= 50); });
await t("results carry link, source, date, tags and (for Spanish) language", async () => {
  const r = await get("lang=es&limit=1"); const i = r.items[0];
  ok(i.u.startsWith("http") && i.t && i.s && i.d && Array.isArray(i.k) && i.l === "es");
});
await t("facets list sources, languages and date range", async () => {
  const f = await (await fetch(BASE + "/api/facets")).json();
  eq(f.total, en.length + es.length); ok(f.sources.some(s => s.source === "EFF")); ok(f.languages.some(l => l.lang === "es")); ok(f.oldest && f.newest);
});

console.log("One-year retention");
await t("stories older than a year are not accepted", async () => {
  const r = await (await post([{ t: "Too old", u: "https://e.org/old1", s: "S", d: daysAgo(400) }, { t: "Keptzebra within year", u: "https://e.org/in1", s: "S", d: daysAgo(360) }])).json();
  eq(r.added, 1); eq(r.skipped, 1);
});
await t("daily cleanup deletes stories past one year, keeps newer ones, and search no longer finds them", async () => {
  wr("d1", "execute", "zpc-news-archive", "--local", "--command", `INSERT INTO stories (url_key,url,title,source,lang,published_at,excerpt,topics,added_at) VALUES ('https://e.org/stale','https://e.org/stale','Stalestory zebra','S','en','${daysAgo(370)}','','', '${daysAgo(370)}');`);
  eq((await get("q=Stalestory")).items.length, 1, "visible before cleanup");
  const res = await fetch(BASE + "/cdn-cgi/handler/scheduled?cron=45+7+*+*+*"); ok(res.ok, "scheduled " + res.status);
  eq((await get("q=Stalestory")).items.length, 0, "gone after cleanup");
  eq((await get("q=Keptzebra")).items.length, 1, "newer story kept");
  const f = await (await fetch(BASE + "/api/facets")).json(); eq(f.total, en.length + es.length + 1);
});

console.log("Access");
await t("browser access only from our sites", async () => {
  const a = await fetch(BASE + "/api/search?limit=1", { headers: { Origin: ORIGIN } }); eq(a.headers.get("access-control-allow-origin"), ORIGIN);
  const b = await fetch(BASE + "/api/search?limit=1", { headers: { Origin: "https://evil.example" } }); eq(b.headers.get("access-control-allow-origin"), null);
});
await t("ingest is not offered to browsers and other methods are refused", async () => {
  eq((await fetch(BASE + "/api/search", { method: "POST" })).status, 404);
  eq((await fetch(BASE + "/api/ingest")).status, 404);
  eq((await fetch(BASE + "/nothing")).status, 404);
});

stop();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
