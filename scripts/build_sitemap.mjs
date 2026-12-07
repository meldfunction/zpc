// Writes sitemap.xml from the pages in this folder. Same rules as scripts/launch.mjs step 3, but changes nothing else.
// Leaves out redirect stubs, the 404 page, the post-donation page and non-site folders.   node scripts/build_sitemap.mjs
import { readdirSync, statSync, writeFileSync } from "fs";
import { join, relative } from "path";
const root = new URL("..", import.meta.url).pathname;
const base = "https://zenprivacycollective.org/";
const SKIP = new Set(["design", "vendor", "node_modules", ".git", ".github", ".claude", "data", "docs", "news-archive", "registration", "fonts", "img", "css", "h", "flyer.html"]);
const LEFT_OUT = new Set(["ai-personal.html", "ai-data.html", "ai-safety.html", "404.html", "thanks.html", "education.html", "shop.html", "tech-stack.html", "security-fails.html"]);
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name.endsWith(".html")) files.push(relative(root, p));
  }
})(root);
const pages = files.filter(f => !LEFT_OUT.has(f))
  .map(f => f === "index.html" ? "" : f.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, ""))
  .sort((a, b) => a === "" ? -1 : b === "" ? 1 : a.localeCompare(b));
const today = new Date().toISOString().slice(0, 10);
writeFileSync(root + "sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` + pages.map(p => `  <url><loc>${base}${p}</loc><lastmod>${today}</lastmod></url>`).join("\n") + `\n</urlset>\n`);
console.log(`sitemap.xml: ${pages.length} pages`);
