#!/usr/bin/env node
// Builds donate.html and city-<slug>.html from data/cities.json, data/city-vision.json,
// data/catalog.json and data/speakers.json.   node scripts/build_cities.mjs
// Public rules: groups shown are organizations only, status "sourced" only, within 150 miles.
import { readFileSync, writeFileSync } from "fs";
const root = new URL("..", import.meta.url).pathname;
const read = f => JSON.parse(readFileSync(root + f, "utf8"));
const ID = read("data/city-identity.json"), INTRO = read("data/city-intros.json"), SAMPLES = read("data/course-samples.json");
const tierOf = r => r.layer === 4 ? "trainer" : r.layer === 1 ? "dropin" : (r.expert || (r.kit || 0) >= 500) ? "special" : "course";
const LV = read("data/levels.json"), TITLES = read("data/titles.json");
const pathNames = { ...LV.paths, trainers: "Train the trainer" };
function levelLine(id) {
  const v = LV.courses[id];
  if (!v) return { chip: "", where: "" };
  const lvl = LV.levels[v.level] || v.level;
  if (v.kind === "path") {
    const steps = Object.values(LV.courses).filter(x => x.path === v.path).sort((a, b) => a.order - b.order);
    const n = steps.findIndex(x => x === v) + 1;
    return { chip: lvl, where: `Step ${n} of ${steps.length} in ${pathNames[v.path]}` };
  }
  return { chip: lvl, where: v.kind === "one-off" ? "A one-off session. No prerequisite, but it moves fast." : "Stands alone. No prerequisite." };
}
const hrsText = h => h === 1 ? "1 hour" : `${h} hours`;
function sampleTiles(slug) {
  const ids = SAMPLES.cities[slug] || [];
  const tiles = ids.map(id => {
    const course = cat.courses.find(x => x.id === id), txt = SAMPLES.courses[id];
    if (!course || !txt) return "";
    const t = cat.tiers[tierOf(course)], lv = levelLine(id);
    const who = course.expert ? "Two teachers and a guest expert" : course.fac > 1 ? "Two teachers" : "One teacher";
    const price = t.suggested ? `Pay what you can: suggested ${usd(t.suggested)}, from ${usd(t.minimum)}` : "Free for accepted trainees";
    return `<li class="tile">
  <button type="button" class="tile-btn" aria-expanded="false"><span class="tile-name">${esc(TITLES.names[id] || course.title.replace(/^(Series \d+|Lab): /, ""))}</span><span class="tile-meta"><span class="lvl lvl-${esc((LV.courses[id] || {}).level || "")}">${esc(lv.chip)}</span> ${esc(hrsText(course.hrs))} · up to ${course.cap} people · ${esc(t.name)}</span><span class="tile-leave"><b>You leave with</b>${esc(txt[1])}</span><span class="tile-open">See what it covers</span></button>
  <div class="tile-more"><p class="small">${esc(lv.where)}</p><p class="small">Full title: ${esc(course.title)}</p><p>${esc(txt[0])}</p><p class="small">${esc(who)}. ${esc(price)}.</p></div>
</li>`;
  }).join("\n");
  return tiles;
}
const C = read("data/cities.json"), V = read("data/city-vision.json"), cat = read("data/catalog.json"), S = read("data/speakers.json");

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const usd = n => "$" + Math.round(n).toLocaleString("en-US");
const round10 = n => Math.round(n / 10) * 10;
const label = { starting: "Collecting votes", next: "Collecting votes", soon: "Collecting votes" };
const CAMPAIGN = C.campaignUrl;

const miles = ([a, b], [c, d]) => {
  const r = x => x * Math.PI / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 2 * 3959 * Math.asin(Math.sqrt(h));
};
const groupsFor = slug => S.speakers
  .filter(s => s.kind === "org" && s.status === "sourced" && s.coords)
  .map(s => ({ ...s, d: miles(s.coords, S.cityCoords[slug]) }))
  .filter(s => s.d <= 150 && Object.entries(S.cityCoords).map(([k, xy]) => [k, miles(s.coords, xy)]).sort((a, b) => a[1] - b[1])[0][0] === slug);

const perSessionCommon = Object.values(C.common.perSession).reduce((a, b) => a + b, 0);
const cityPerSession = c => c.planning ? round10((perSessionCommon + c.planning.asl + c.planning.venue + c.planning.childcare) * (1 + C.premium)) : null;

const head = (title, desc) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}: Zen Privacy Collective</title>
<meta name="description" content="${esc(desc)}">
<meta name="referrer" content="no-referrer">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="css/fonts.css">
<link rel="stylesheet" href="css/plain.css">
<style>
.btn{font:inherit;padding:.5rem .9rem;border:2px solid var(--ink);background:var(--ink);color:var(--paper);border-radius:6px;text-decoration:none;display:inline-block;margin:.2rem .4rem .2rem 0}
.btn.alt{background:var(--surface);color:var(--ink)}
.cards{display:grid;gap:.8rem;grid-template-columns:minmax(0,1fr);margin:1rem 0}
.card{background:var(--surface);border:2px solid var(--ink);border-radius:8px;padding:.8rem}
.card h3{margin:.1rem 0 .3rem}
.samples{list-style:none;padding:0;margin:1rem 0;display:grid;gap:.7rem;grid-template-columns:minmax(0,1fr);align-items:start}
.tile{border:2px solid var(--ink);border-radius:8px;background:var(--surface)}
.tile-btn{all:unset;box-sizing:border-box;display:block;width:100%;padding:.75rem .85rem;cursor:pointer}
.tile-btn:focus-visible{outline:3px solid var(--ink);outline-offset:2px;border-radius:6px}
.tile-name{display:block;font-weight:700;line-height:1.25}
.tile-meta{display:block;font-size:.85rem;opacity:.8;margin-top:.25rem}
.lvl{display:inline-block;font-weight:700;font-size:.78rem;border:1.5px solid var(--ink);border-radius:4px;padding:0 .35rem;margin-right:.3rem}
.lvl-intermediate{background:var(--ink);color:var(--paper)}
.lvl-advanced{background:repeating-linear-gradient(135deg,var(--ink) 0 4px,var(--paper) 4px 8px);color:var(--ink);text-shadow:0 0 3px var(--paper),0 0 3px var(--paper),0 0 2px var(--paper)}
.tile-more{display:none;padding:0 .85rem .8rem;border-top:2px dashed var(--ink);margin:0 .5rem}
.tile-more p{margin:.6rem 0 0}
.tile:hover .tile-more,.tile:has(.tile-btn:focus-visible) .tile-more,.tile.open .tile-more{display:block}
@media (hover:hover){.tile:hover{box-shadow:4px 4px 0 var(--ink)}}
.chip{display:inline-block;font-size:.8rem;border:1px solid var(--ink);border-radius:999px;padding:0 .5rem}
</style>
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
<header class="pz"><div class="in">
  <a class="brand" href="./"><b>ZPC</b><span>Zen Privacy<br>Collective</span></a>
  <nav aria-label="Site"><a href="./">Home</a><a href="donate.html">Support</a><a href="funders.html">For funders</a><a href="wishes.html">Our wishes</a><a href="map.html">Find groups</a><a href="ask.html">Ask for a seat</a><a href="volunteer.html">Volunteer</a></nav>
</div></header>
<main id="content">
`;
const foot = `</main>
<script>
// Tap or press to open a class tile (hover and keyboard focus open it with CSS alone).
document.addEventListener("click", function (e) {
  var b = e.target.closest ? e.target.closest(".tile-btn") : null;
  if (!b) return;
  var tile = b.parentNode, open = !tile.classList.contains("open");
  tile.classList.toggle("open", open);
  b.setAttribute("aria-expanded", open ? "true" : "false");
});
</script>
<footer class="pz"><div class="in">
  <span>Zen Privacy Collective · Protect each other.</span>
  <span><a href="privacy.html">Privacy</a> · <a href="conduct.html">Code of conduct</a> · <a href="accessibility.html">Accessibility</a> · <a href="mailto:hello@zenprivacycollective.org">Contact</a></span>
</div></footer>
</body>
</html>
`;
const give = (cls = "") => CAMPAIGN
  ? `<a class="btn ${cls}" href="${esc(CAMPAIGN)}" rel="noopener noreferrer">Give</a>`
  : `<span class="chip">Giving page opening soon</span>`;
const mail = (subject, label2) => `<a class="btn alt" href="mailto:hello@zenprivacycollective.org?subject=${encodeURIComponent(subject)}">${esc(label2)}</a>`;
const fees = `<p class="small">Figures are planning estimates, not quotes. They include a ${Math.round(C.premium * 100)}% cushion for price changes and gaps we haven't found yet.</p>`;

/* ---------------- city pages ---------------- */
for (const c of C.cities) {
  const v = (V.cities[c.slug]) || { vision: [], wish: [] };
  const groups = groupsFor(c.slug);
  const per = cityPerSession(c);
  const out = [head(c.name, c.blurb)];
  out.push(`<p class="eyebrow">${esc(label[c.status])}</p>\n<h1>${esc(c.name)}</h1>\n<p class="lede">${esc(c.blurb)}${c.facilitators ? " " + esc(c.facilitators) : ""}</p>\n`);

  const intro = INTRO.cities[c.slug];
  let introHtml = "";
  if (intro) {
    introHtml = `<details class="history"><summary>A short history of ${esc(c.name.split(",")[0])}, then and now</summary>
${intro.paras.map(p => `<p>${esc(p)}</p>`).join("\n")}\n<p class="small">${esc(INTRO.reviewNote)} Sources: ${intro.sources.map(([l, u]) => `<a href="${esc(u)}" rel="noopener noreferrer">${esc(l)}</a>`).join(" · ")}.</p>\n\n</details>\n`;
  }
  const idn = (ID.cities[c.slug]) || { knownFor: [], hope: "" };
  if (idn.knownFor.length) {
    out.push(`<h2>What ${esc(c.name.split(",")[0])} is known for</h2>\n<ul>\n${idn.knownFor.map(([t, ls]) => `<li>${esc(t)} ${ls.map(([l, u]) => `<a href="${esc(u)}" rel="noopener noreferrer">${esc(l)}</a>`).join(" · ")}</li>`).join("\n")}\n</ul>\n<p class="small">Drawn from the sources linked. If we've left something out or got it wrong, <a href="mailto:hello@zenprivacycollective.org?subject=${encodeURIComponent("Correction: " + c.name)}">tell us</a>.</p>\n`);
  }
  if (idn.hope) {
    out.push(`<h2>What we hope it's also known for</h2>\n<div class="box"><p>${esc(idn.hope)}</p><p class="small">This is our hope, not a claim about the city today. Peace, privacy and security should be part of how a place is known.</p></div>\n`);
  }
  if (introHtml) out.push(introHtml);

  if (c.slug === "richmond") {
    const PL = read("data/places-richmond.json");
    out.push(`<h2>Rooms we have in mind in Richmond</h2>\n<p class="small">Afterglow Coffee Cooperative has offered a room if Richmond opens. The other two are places we have in mind, and none is booked. We will post the room and the dates together, once neighbors vote and funding covers it.</p>\n<div class="cards">\n${PL.places.map(p => `<div class="card"><h3>${esc(p.name)}</h3><p class="small">${esc(p.where)}</p><p><strong>${esc(p.status)}</strong></p><p>${esc(p.what)}</p></div>`).join("\n")}\n</div>\n<p class="small">From public pages, checked ${esc(PL.checked)}. If you run one of these places or know a better one, <a href="your-city.html">tell us</a>.</p>`);
  }
  if (c.slug === "richmond") out.push(`<p><strong>Seat math:</strong> a night costs about ${usd(per)}. Twenty seats at the suggested $20 bring in $400, and the gap is covered by gifts. <a href="donate.html">Give</a>.</p>\n`);
  out.push(`<h2>Where this is going</h2>\n<p class="small">A picture of what we're working toward. It's a hope, not a promise.</p>\n<ul>\n${[...v.vision, ...V.shared].map(x => `<li>${esc(x)}</li>`).join("\n")}\n</ul>\n`);

  const tiles = sampleTiles(c.slug);
  if (tiles) {
    out.push(`<h2>What you could take here</h2>\n<p class="small">Examples of classes we'd run. This isn't a schedule. Tap a class to see what it covers. The classes you'd really get here are the ones neighbors ask for.</p>\n<ul class="samples">\n${tiles}\n</ul>\n<p class="small">Prices are planning figures. Everyone pays what they can.</p>\n`);
  }

  out.push(`<h2>Who is already doing this here</h2>\n`);
  if (groups.length) {
    out.push(`<div class="cards">\n${groups.map(g => `<div class="card"><h3>${esc(g.name)}</h3><p class="small">${esc(g.org)} · ${esc(g.place)}</p><p><a href="${esc(g.source)}" rel="noopener noreferrer">Where we found this</a></p></div>`).join("\n")}\n</div>\n<p class="small">Listing a group is not an endorsement or a partnership. We found these doing public work and have not asked them to take part. To change or remove a listing, email us.</p>\n`);
  } else {
    out.push(`<p>We haven't found groups here yet. If you know who is doing this work, <a href="mailto:hello@zenprivacycollective.org?subject=${encodeURIComponent("Groups near " + c.name)}">tell us</a>.</p>\n`);
  }

  out.push(`<h2>Who we wish were in the room</h2>\n<p class="small">We haven't asked these groups. This is who we'd love to learn from and work with.</p>\n<ul>\n${v.wish.map(([w, why]) => `<li><strong>${esc(w)}</strong>, ${esc(why)}.</li>`).join("\n")}\n</ul>\n<p>${mail("Introduce us near " + c.name, "Know someone? Introduce us")} ${mail("Team up near " + c.name, "Start a team-up")}</p>\n`);

  if (c.costs && per) {
    out.push(`<h2>What it costs here</h2>\n<p>About <strong>${usd(per)}</strong> per session, or about <strong>${usd(per * C.sessionsPerSeries)}</strong> for a series of ${C.sessionsPerSeries}. Teachers are paid, the room is accessible, and we plan for ASL and childcare.</p>\n<div class="tablewrap"><table>\n<thead><tr><th>Cost</th><th>Usual range</th><th>Notes and sources</th></tr></thead>\n<tbody>\n${c.costs.map(r => `<tr><td>${esc(r.item)}</td><td>${esc(r.range)}</td><td>${esc(r.note)}${r.links && r.links.length ? "<br>" + r.links.map(([t, u]) => `<a href="${esc(u)}" rel="noopener noreferrer">${esc(t)}</a>`).join(" · ") : ""}</td></tr>`).join("\n")}\n</tbody></table></div>\n`);
    out.push(`<p class="small">Costs every city shares:</p>\n<div class="tablewrap"><table><thead><tr><th>Cost</th><th>Estimate</th></tr></thead><tbody>\n${C.common.rows.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join("\n")}\n</tbody></table></div>\n${fees}\n`);
  } else {
    out.push(`<h2>What it costs here</h2>\n<p>We haven't researched this city's costs yet. We'll post them here, with sources, before we start.</p>\n`);
  }

  const LR = read("data/i18n/locales.json").languageRequests;
  const here = LR.known.filter(l => l.city.split(",")[0] === c.name.split(",")[0] || c.name.startsWith(l.city.split(",")[0]));
  out.push(`<h2>Not in your language yet?</h2>\n<p>We teach in English and Spanish today. If you need another language, ask for it. Languages with the most requests come first.</p>\n<ol>\n${LR.howItWorks.map(s => `<li>${esc(s)}</li>`).join("\n")}\n</ol>\n`);
  if (here.length) out.push(`<p>Languages where we already see a need here:</p>
<ul>${here.map(l => `<li><strong>${esc(l.name)}</strong> (${esc(l.note.charAt(0).toLowerCase() + l.note.slice(1))})</li>`).join("")}</ul>
<p>None of these is built yet.</p>\n`);
  out.push(`<p>${mail("Request a language near " + c.name, "Ask for a language")}</p>\n`);

  out.push(`<h2>Help bring it here</h2>\n<p>We're looking for volunteers, teachers, experts, and hosts. You don't need to be a security person. Neighbors who ask good questions are what make this work.</p>\n<p>${give()} ${mail("Volunteer in " + c.name, "Volunteer or teach")} <a class="btn alt" href="donate.html">Our story and goals</a></p>\n`);
  out.push(foot);
  // city pages are hidden (BK, 7 Dec 2026): cities stay on the map and the vote list only
  // writeFileSync(root + `city-${c.slug}.html`, out.join(""));
}

/* ---------------- donate page ---------------- */
const courses = cat.courses;
const series = courses.filter(x => x.id.startsWith("s") && x.layer === 2 && /^Series \d/.test(x.title));
const clinics = courses.filter(x => x.layer === 1);
const d = [head("Support our work", "Why we teach everyday privacy and security, what we plan to teach, and what it costs.")];
d.push(`<p class="eyebrow">Support our work</p>\n<h1>Teach each other how to stay safe.</h1>\n<p class="lede">The Zen Privacy Collective teaches everyday privacy and security in libraries and community rooms. Classes are pay-what-you-can and taught by paid neighbors. Classes open city by city, when enough neighbors vote for a city and funding covers it. Nothing is scheduled yet.</p>\n<p>${give()} ${mail("Volunteer or teach", "Volunteer or teach")}</p>\n`);
d.push(`<p class="small">Are you a foundation or company? <a href="funders.html">Read the funder overview</a> or <a href="wishes.html">see our wishes</a>.</p>\n`);

d.push(`<h2>Why we do this</h2>\n<p>People come to us because someone, somewhere, is watching or targeting them: an ex, a boss, a data broker, a camera on their street. The advice they find online is either too technical or too scared. We want a room where a neighbor can say "I don't know what this setting does" and leave with it fixed.</p>\n<p>We're building small places where the tools, the money, and the people line up with the values people say they hold. We want the people who learn here to become the people who teach here, and to decide together what gets taught next.</p>\n`);

d.push(`<h2>What we plan to teach</h2>\n<ul>\n<li><strong>A five-part core series:</strong> ${series.map(s => esc(s.title.replace(/^Series \d: /, ""))).join("; ")}.</li>\n<li><strong>Drop-in clinics:</strong> ${clinics.map(s => esc(s.title.split(":")[0])).join("; ")}.</li>\n<li><strong>Sessions for specific people:</strong> families, organizers, co-ops, journalists, and workers.</li>\n<li><strong>Ethics:</strong> woven through everything. Who is a tool for, who does it leave out, and who decides?</li>\n<li><strong>Train the trainer:</strong> neighbors nominated by neighbors learn to teach, and are paid to.</li>\n</ul>\n<p class="small">Like a yoga studio: a flat price for drop-ins, a set price for courses, and a higher price for special teachers. Everyone pays what they can between a minimum and a suggested price.</p>\n`);

d.push(`<h2>We're looking for volunteers and experts</h2>\n<p>We need teachers, hosts, sign-language interpreters, translators, childcare, and people with deep knowledge: privacy lawyers, security trainers, researchers, and journalists. We pay experts an honorarium.</p>\n<p>${mail("Volunteer or teach", "Volunteer or teach")} ${mail("Expert offer", "Offer expertise")}</p>\n`);

d.push(`<h2>What a gift does</h2>
<div class="cards">
<div class="card"><h3>$5</h3><p>The least anyone pays for a seat. Give $5 and someone who can't pay anything still gets a seat.</p></div>
<div class="card"><h3>$20</h3><p>One seat at the suggested price. A neighbor brings their phone, sits with someone who knows the settings, and leaves with it fixed.</p></div>
<div class="card"><h3>$400</h3><p>A full room of 20 seats at the suggested price, so the room fills whatever people can pay.</p></div>
</div>
`);
d.push(`<h2>What we're trying to raise</h2>\n<p>One campaign, one goal: <strong>$31,000</strong>. It opens the first three cities, in the order neighbors vote for them, and carries our first year, with room for the course catalog and training new teachers.</p>\n<p>${give()}</p>\n<p class="small">These numbers are our best planning estimates, not promises. Every gift supports the whole project, and our fiscal sponsor makes the final call on how funds are spent. Gifts are intended to be tax-deductible to the extent the law allows.</p>\n<p class="small">Gifts go to Inquiring Systems, Inc., a 501(c)(3) public charity (EIN 94-2524840) that serves as our fiscal sponsor.</p>\n`);

d.push(`<h2>Where we have a few advocates</h2>\n<div class="cards">\n${C.cities.map(c => `<div class="card"><h3>${esc(c.name)}</h3><p><span class="chip">${esc(label[c.status])}</span></p><p class="small">${esc(c.blurb)}</p></div>`).join("\n")}\n</div>\n<p>Not on the list? <a href="map.html">Find groups near you</a>, or tell us where you'd like to see this.</p>\n`);
d.push(foot);
writeFileSync(root + "donate.html", d.join(""));

/* ---------------- wishes page ---------------- */
const W = [
  { amt: 250000, name: "The full-time team", sub: "Two people paid to do this full time, a paid local lead in every new city, and the whole catalog", rows: [["Two full-time staff: a coordinator for cities, partners and funders, and a program and tools lead (about $60,000 each)", 120000], ["Payroll taxes and benefits for the two staff (about 20%)", 24000], ["Paid local leads in the five newest cities (about $7,000 each)", 35000], ["Travel for the leadership team to open and visit cities", 10000], ["Building and caring for the site: idea board, voting, news, archive, Spanish pages", 14000], ["Course catalog build-out, first year of a multi-year build", 15000], ["Spanish review, plus paid help for one or two more languages", 8000], ["Security and accessibility review of the new tools", 4000], ["Legal check on restricted gifts and tax wording", 2000], ["Domain, email sending and small tools", 2000], ["Public reporting: what we taught, who came, what it cost, what did not work", 4000], ["Reserve, administration and unexpected costs", 12000]] },
  { amt: 150000, name: "The full wish", sub: "A second year of growth, with the leadership team supported", rows: [["Full-year coordinator for city circles, partner groups and funders", 45000], ["Stipends for the leadership team, who work at cost today", 30000], ["Travel for the leadership team to open and visit cities", 10000], ["Paid local leads in Mexico City and one more city", 12000], ["Building and caring for the site: idea board, voting, news, archive, Spanish pages", 18000], ["First 8 foundations courses built out, plus a second path of courses", 18000], ["Spanish review, plus paid help for one or two more languages", 6000], ["Security and accessibility review of the new tools", 4000], ["Legal check on restricted gifts and tax wording", 2000], ["Domain, email sending and small tools", 1500], ["Reserve, administration and unexpected costs", 3500]] },
  { amt: 100000, name: "The steady year", sub: "Enough to run cities, keep the tools working, and support the people doing it", rows: [["Part-time coordinator for city circles, partner groups and funders", 25000], ["Stipends for the leadership team, who work at cost today", 15000], ["Travel for the leadership team to open and visit cities", 6000], ["Building and caring for the site: idea board, voting, news, archive, Spanish pages", 18000], ["First 8 foundations courses built out (outlines, handouts, kits)", 9000], ["Spanish review, plus paid help for one or two more languages", 6000], ["Security and accessibility review of the new tools", 4000], ["Legal check on restricted gifts and tax wording", 2000], ["Domain, email sending and small tools", 1500], ["Reserve, administration and unexpected costs", 13500]] },
  { amt: 45000, name: "The lean year", sub: "The tools and the Spanish pages, a small coordinator stipend, and the first travel", rows: [["Small coordinator stipend", 6000], ["Travel for the leadership team to open the first cities", 3000], ["Building and caring for the site", 14000], ["First 8 foundations courses built out", 9000], ["Spanish review", 4000], ["Security and accessibility review", 3000], ["Legal check on restricted gifts and tax wording", 1500], ["Domain, email sending and small tools", 1000], ["Reserve, administration and unexpected costs", 3500]] }
];
for (const t of W) { const sum = t.rows.reduce((a, r) => a + r[1], 0); if (sum !== t.amt) throw new Error(`wishes tier ${t.name}: rows add to ${sum}, not ${t.amt}`); }
const w = [head("Our wishes", "What we would do with operating support, from a lean year to a full one, and how funders of any size can help.")];
w.push(`<p class="eyebrow">For funders: what it would take to scale</p>\n<h1>If we could build it all.</h1>\n<p class="lede">You asked what we would need to grow this from three cities to a network. This page answers that first, in dollars, from the biggest version of the plan down to the leanest. If you are a neighbor who wants to chip in, <a href="#neighbors">that section is further down</a>.</p>\n`);
w.push(`<p class="small">All figures are our planning estimates, not quotes or promises.</p>\n`);
w.push(`<div class="cards">\n<div class="card"><h3>Giving as a neighbor</h3><p class="small">Chip in toward our first three cities</p><p>${CAMPAIGN ? `<a class="btn" href="${esc(CAMPAIGN)}" rel="noopener noreferrer">Give on Givebutter</a>` : `<a class="btn alt" href="donate.html">Support our work (giving page opening soon)</a>`}</p></div>\n<div class="card"><h3>Funding as a foundation or company</h3><p class="small">The problem, our approach, our cities and what each level of funding makes possible</p><p><a class="btn" href="funders.html">Read the funder overview</a></p></div>\n</div>\n`);
w.push(`<h2>What scaled looks like</h2>\n<ul>\n<li><strong>Many cities, each run by its own neighbors.</strong> The cities neighbors vote for open first. We have a few advocates in Austin, Dallas, Dorchester, Los Angeles, Mexico City, Portland, Richmond and Washington, DC. When a city opens, it gets a local lead and a city circle that decides by consent what gets taught next.</li>\n<li><strong>Classes in the languages people ask for.</strong> Spanish first, in the Spanish of each city, read by native speakers. Other languages when neighbors request and vote them up, built with paid community help.</li>\n<li><strong>Neighbors who become teachers.</strong> A path from learner to nominated learner to paid co-teacher.</li>\n<li><strong>A catalog that anyone can run.</strong> Beginner, intermediate and advanced paths, with outlines, handouts and kits, so a new city does not start from nothing.</li>\n<li><strong>Tools that belong to the cities.</strong> An idea board and voting by city, a searchable year of privacy news in English and Spanish, and a plain way to see where the money goes.</li>\n<li><strong>A team that can afford to do it.</strong> Today our leadership team works at cost, with no pay and no money to travel. Scaling means paying for that.</li>\n</ul>\n`);
w.push(`<h2>What the money would do, biggest version first</h2>\n<p>Three sizes of the same plan. Each one lists what it pays for, line by line.</p>\n`);
for (const t of W) {
  w.push(`<h2>${usd(t.amt)}: ${esc(t.name)}</h2>\n<p class="small">${esc(t.sub)}</p>\n<div class="tablewrap"><table>\n<thead><tr><th>What the money would go to</th><th>About</th></tr></thead>\n<tbody>\n${t.rows.map(r => `<tr><td>${esc(r[0])}</td><td>${usd(r[1])}</td></tr>`).join("\n")}\n<tr><td><strong>Total</strong></td><td><strong>${usd(t.amt)}</strong></td></tr>\n</tbody></table></div>\n`);
}
w.push(`<h2>How funders of different sizes could help</h2>\n<div class="cards">
<div class="card"><h3>Neighbors and small businesses</h3><p class="small">Up to a few hundred dollars</p><p>Give through the Givebutter campaign, or sponsor a seat for someone who cannot pay. Share the campaign with your block, your congregation or your shop.</p></div>
<div class="card"><h3>Small and community foundations</h3><p class="small">About $5,000 to $25,000</p><p>Back one city's opening, or pay for Spanish review and a second language. A clear, bounded gift with a report back to you.</p></div>
<div class="card"><h3>Mid-sized foundations</h3><p class="small">About $25,000 to $100,000</p><p>Cover a year of coordination, leadership travel or the tools: the idea board, voting, news and archive that let neighbors steer their city's program.</p></div>
<div class="card"><h3>Larger foundations</h3><p class="small">$100,000 and up, over more than one year</p><p>Support the steady year or the full wish, with room to open new cities and pay local leads.</p></div>
<div class="card"><h3>Universities, libraries and companies</h3><p class="small">Not only money</p><p>A room, an interpreter, a security review, a pro bono legal check, or a speaker who comes through your institution.</p></div>
</div>\n<p class="small">These ranges are our guesses at who might fit. We have not asked any funder yet, and naming a size is not a promise from anyone.</p>\n`);
w.push(`<h2>What stays true at every size</h2>\n<ul>\n<li>Classes stay pay-what-you-can, and no one is turned away.</li>\n<li>Neighbors are paid to teach.</li>\n<li>No ads, no trackers, no selling your data. Search and voting tools keep no log of what you type.</li>\n<li>Spanish pages say when they have not yet been read by a native speaker.</li>\n</ul>\n`);
w.push(`<h2>What we would report to you</h2>\n<p>On a schedule we agree with you, we will report in plain words. How many sessions we held, and where. How many neighbors came, and how many we paid to teach. Which languages we added. What each seat cost, and what we spent against this page. We will also say what did not work.</p>\n`);
w.push(`<h2 id="neighbors">If you are a neighbor, not a funder</h2>\n<p>You do not need to read the tables above. Our first public step is one campaign on Givebutter for $31,000, to open the first three cities, in the order neighbors vote for them. See <a href="donate.html">Support our work</a>. You can also sponsor a seat, volunteer, or tell us what to teach.</p>\n`);
w.push(`<h2>Have an idea, or an introduction?</h2>\n<p>If you know a funder, a partner group, a speaker, a room, or a better way to do any of this, write to us. We read everything.</p>\n<p>${mail("Wishes: an idea or an introduction", "Write to us")} ${mail("Wishes: I can offer a room, a skill or a speaker", "Offer a room, a skill or a speaker")}</p>\n`);
w.push(foot);
writeFileSync(root + "wishes.html", w.join(""));


/* ---------------- funders page ---------------- */
const f = [head("For funders", "The problem, what exists today, our approach, how we choose cities, and what each level of funding makes possible.")];
f.push(`<p class="eyebrow">For funders</p>\n<h1>Teaching everyday privacy and security, one city at a time.</h1>\n<p class="lede">A short overview for foundations, companies and institutions. The problem, what exists today, and our approach. What we think it takes. Where we have a few advocates, and how a city opens. What each level of funding makes possible.</p>\n<p class="small">Figures are planning estimates, not quotes or promises.</p>\n`);
f.push(`<div class="cards">\n<div class="card"><h3>See the dollars</h3><p>Line-by-line budgets from $45,000 to $150,000.</p><p><a class="btn" href="wishes.html">Our wishes</a></p></div>\n<div class="card"><h3>Talk to us</h3><p>Questions, a site visit, or an introduction to another funder.</p><p>${mail("For funders: let's talk", "Write to us")}</p></div>\n<div class="card"><h3>Giving as a neighbor?</h3><p>${CAMPAIGN ? `<a class="btn alt" href="${esc(CAMPAIGN)}" rel="noopener noreferrer">Give on Givebutter</a>` : `<a class="btn alt" href="donate.html">Support our work</a>`}</p></div>\n</div>\n`);
f.push(`<h2>The problem</h2>\n<p>People come to us because someone is watching or targeting them: an ex, a boss, a data broker, a camera on their street. They need to know what a setting does, who can see what, and what to do next. The advice they find is either too technical or too frightening, and it rarely speaks about their own city, their own language or the cameras on their own street.</p>\n`);
f.push(`<h2>What exists today, and where it stops</h2>\n<div class="tablewrap"><table>\n<thead><tr><th>Challenge</th><th>What exists today</th><th>The gap we fill</th></tr></thead>\n<tbody>\n<tr><td>People do not know where to start</td><td>Good free guides online, such as EFF's Surveillance Self-Defense</td><td>A guide does not sit next to you while you fix your phone. We do, in a room, with your own device.</td></tr>\n<tr><td>People at high risk need expert help</td><td>Helplines such as Access Now's Digital Security Helpline</td><td>Helplines respond to emergencies. We teach before the emergency, and in person.</td></tr>\n<tr><td>Basic digital skills</td><td>Many public libraries run digital-skills classes</td><td>Those classes cover getting online. We cover staying safe once you are, including AI tools and local surveillance.</td></tr>\n<tr><td>Language</td><td>Most guides are in English</td><td>Spanish first, in each city's own Spanish, read by native speakers. Other languages when neighbors ask.</td></tr>\n<tr><td>Teachers burn out</td><td>Most community security training is volunteer-run</td><td>Neighbors are paid to teach, and learners can become paid teachers.</td></tr>\n</tbody></table></div>\n<p class="small">This is our reading of the field, not a survey. If we have missed a program that already does this where you live, please tell us. We would rather work with it than repeat it.</p>\n`);
f.push(`<h2>Our approach</h2>\n<ul>\n<li><strong>Small rooms, shared places.</strong> Libraries and community rooms. Pay-what-you-can. No one is turned away.</li>\n<li><strong>Paid neighbors teach.</strong> A local teacher in each city, a guest expert when a topic needs one, and a path from learner to nominated learner to paid co-teacher.</li>\n<li><strong>A catalog with levels.</strong> Drop-in clinics, courses and special sessions, in beginner, intermediate and advanced paths, so a new city does not start from nothing.</li>\n<li><strong>Each city decides.</strong> A city circle decides by consent what is taught next. Neighbors propose and vote on ideas for their own city.</li>\n<li><strong>Private by design.</strong> No ads, no trackers, no cookies, no selling your data.</li>\n</ul>\n`);
f.push(`<h2>What we think it takes</h2>\n<ul>\n<li>A person who coordinates cities, partners and funders, and a leadership team that can travel to open each city. Today the team works at cost, with no pay and no travel money.</li>\n<li>A local lead in a city before it opens, from that city.</li>\n<li>A catalog built out and kept current: outlines, handouts, kits.</li>\n<li>Spanish, and later other languages, reviewed by people who speak them.</li>\n<li>Simple, private tools for ideas, voting, news and reporting.</li>\n<li>Experts for specialist topics, such as legal questions, who are paid.</li>\n</ul>\n`);
const planned = C.cities;
f.push(`<h2>Where we have a few advocates</h2>\n<p>We open a city one at a time, and only when neighbors vote for it and it is funded.</p>\n<div class="cards">\n${planned.map(c => `<div class="card"><h3>${esc(c.name)}</h3><p><span class="chip">${esc(label[c.status])}</span></p></div>`).join("\n")}\n</div>\n`);
f.push(`<h2>How we choose cities</h2>\n<p>This is our working list. We apply it city by city and will change it if neighbors or partners show us we have it wrong.</p>\n<ol>\n<li><strong>A local person who wants to lead.</strong> We do not parachute in. No local lead, no city.</li>\n<li><strong>A place to meet that costs little.</strong> Public library rooms or community space, ideally free or close to it.</li>\n<li><strong>People already doing the work.</strong> Groups in digital rights, community safety, libraries and mutual aid that we can learn from and join, not replace.</li>\n<li><strong>A real local need.</strong> A question people in that city are already asking, such as cameras and license-plate readers, immigration enforcement, or surveillance of particular neighborhoods.</li>\n<li><strong>Language communities who ask.</strong> Where many neighbors would be better served in another language.</li>\n<li><strong>We can reach it.</strong> Close enough that the leadership team can visit often, or a strong partner who can lead while we support from afar, as we hope in Mexico City.</li>\n<li><strong>Funded first.</strong> We open a city when its opening and local lead are paid for.</li>\n</ol>\n`);
f.push(`<h2>What each level of funding makes possible</h2>\n<p>The question we are most often asked is what it would take to do this full time. This is our answer. The estimates below are ours, and the line items are on <a href="wishes.html">our wishes page</a>.</p>\n<div class="tablewrap"><table>\n<thead><tr><th>Level a year</th><th>The team</th><th>The cities</th><th>The tools and catalog</th></tr></thead>\n<tbody>\n<tr><td>About <strong>$45,000</strong></td><td>Volunteer-led, with a small coordinator stipend and some travel. Nobody full time.</td><td>Three cities opening, in the order neighbors vote.</td><td>Site and Spanish pages cared for. First 8 foundations courses built out.</td></tr>\n<tr><td>About <strong>$100,000</strong></td><td>A part-time coordinator, small stipends for the leadership team, and travel.</td><td>Three cities running steadily, a fourth in preparation.</td><td>Idea board and voting live. Spanish reviewed. Security review done.</td></tr>\n<tr><td>About <strong>$150,000</strong></td><td>A full-time coordinator, stipends for the leadership team, travel, and paid local leads in Mexico City and one more city.</td><td>Five cities running, including our first outside the United States.</td><td>A second path of courses. One or two more languages begun.</td></tr>\n<tr><td>About <strong>$250,000</strong></td><td>Two full-time staff with payroll costs, paid local leads in each city, and travel. This is our estimate of a full-time team.</td><td>All eight named cities, opened as each is ready.</td><td>The whole catalog, languages on request, tools kept up, and public reporting.</td></tr>\n</tbody></table></div>\n<p class="small">Every row matches a budget line by line on <a href=\"wishes.html\">the wishes page</a>. These are our planning estimates, and we will walk any funder through them.</p>\n`);
f.push(`<h2>How funders of different sizes can help</h2>\n<ul>\n<li><strong>Small and community foundations:</strong> back one city's opening, or Spanish review.</li>\n<li><strong>Mid-sized foundations:</strong> fund a year of coordination, leadership travel or the tools.</li>\n<li><strong>Larger foundations:</strong> support the steady year or more, over more than one year.</li>\n<li><strong>Universities, libraries and companies:</strong> a room, an interpreter, a review, or a speaker who comes through your institution.</li>\n</ul>\n<p class="small">We have not asked any funder yet. Naming a size is not a promise from anyone.</p>\n`);
f.push(`<h2>What we would report to you</h2>\n<p>Sessions held and where, neighbors who came, neighbors paid to teach, languages added, what each seat cost, and what we spent. We will also say what did not work.</p>\n<h2>Who receives your gift</h2>\n<p>Gifts go to Inquiring Systems, Inc., a 501(c)(3) public charity (EIN 94-2524840) that serves as our fiscal sponsor. Gifts are intended to be tax-deductible to the extent the law allows. A funder who needs particular terms should write to us first.</p>\n<p>${mail("For funders: let's talk", "Write to us")}</p>\n`);
f.push(foot);
writeFileSync(root + "funders.html", f.join(""));


/* ---------------- thank-you page (Givebutter sends donors here after they give) ---------------- */
const th = [head("Thank you", "Thank you for supporting the Zen Privacy Collective.").replace('<meta name="referrer" content="no-referrer">', '<meta name="referrer" content="no-referrer">\n<meta name="robots" content="noindex">')];
th.push(`<p class="eyebrow">Thank you</p>\n<h1>You just helped a neighbor stay safer.</h1>\n<p class="lede">Because of you, someone in a neighborhood room will leave with their phone and accounts safer than they arrived. We are grateful.</p>\n`);
th.push(`<h2>What happens next</h2>\n<ul>\n<li><strong>Your receipt.</strong> Givebutter emails it to you. Keep it for your records. If you need something different for your taxes, write to us.</li>\n<li><strong>Our first update.</strong> We will write when a city opens, and tell you plainly how the money is used, including what did not work.</li>\n<li><strong>No list-selling, ever.</strong> We do not sell or trade your details, and this site uses no trackers or cookies.</li>\n</ul>\n`);
th.push(`<h2>Help us a little more</h2>\n<div class="cards">\n<div class="card"><h3>Tell us what to teach</h3><p>A class you wish existed, or a question your family keeps asking.</p><p>${mail("Thank you page: what to teach", "Send an idea")}</p></div>\n<div class="card"><h3>Know a room or a person?</h3><p>A library, a community space, a teacher, a group already doing this work.</p><p>${mail("Thank you page: an introduction", "Make an introduction")}</p></div>\n<div class="card"><h3>Know a funder?</h3><p>Foundations and companies can read what it would take to scale.</p><p><a class="btn alt" href="funders.html">For funders</a></p></div>\n</div>\n`);
th.push(`<h2>See where we are going</h2>\n<p><a href="donate.html">Support our work</a> · <a href="map.html">Find groups near you</a> · <a href="./">Home</a></p>\n<p class="small">This page does not read your gift or your name. We never put donation details in a web address.</p>\n`);
th.push(foot);
writeFileSync(root + "thanks.html", th.join(""));

console.log("wrote donate.html, wishes.html, funders.html, thanks.html and", C.cities.length, "city pages");
