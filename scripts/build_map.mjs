#!/usr/bin/env node
// Builds map.html from data/speakers.json + data/cities.json.
//   node scripts/build_map.mjs
// Public rules: organizations only (never individual people), only status "sourced", only entries with coordinates.
// Map pictures load from OpenFreeMap; the map software (MapLibre) is hosted on this site.
import { readFileSync, writeFileSync } from "fs";
const root = new URL("..", import.meta.url).pathname;
const db = JSON.parse(readFileSync(root + "data/speakers.json", "utf8"));
const cities = JSON.parse(readFileSync(root + "data/cities.json", "utf8")).cities;

const cityMeta = cities.map(c => ({ slug: c.slug, name: c.name, status: c.status, xy: db.cityCoords[c.slug] })).filter(c => c.xy);
const miles = ([a, b], [c, d]) => {
  const r = x => x * Math.PI / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 2 * 3959 * Math.asin(Math.sqrt(h));
};
const groups = db.speakers
  .filter(s => s.kind === "org" && s.status === "sourced" && s.coords)
  .map(s => {
    const near = cityMeta.map(c => [c.slug, miles(s.coords, c.xy)]).sort((a, b) => a[1] - b[1])[0];
    return { name: s.name, about: s.org, place: s.place, topics: s.topics, coords: s.coords, city: near[0], miles: Math.round(near[1]), source: s.source };
  });

const payload = { cities: cityMeta, groups, topics: db.topics };
const json = JSON.stringify(payload).replace(/</g, "\\u003c");

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Find groups near you: Zen Privacy Collective</title>
<meta name="description" content="Search by city for groups already doing privacy, security and digital-rights work, or suggest a team-up.">
<meta name="referrer" content="no-referrer">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="css/fonts.css">
<link rel="stylesheet" href="css/plain.css">
<style>
.finder{display:flex;gap:.6rem;flex-wrap:wrap;margin:1rem 0}
.finder input{flex:1 1 16rem;font:inherit;padding:.6rem .7rem;border:2px solid var(--ink);background:var(--surface);color:var(--ink);border-radius:6px}
.chips{display:flex;gap:.4rem;flex-wrap:wrap;margin:.4rem 0 1rem}
.chips button,.btn{font:inherit;padding:.4rem .7rem;border:2px solid var(--ink);background:var(--surface);color:var(--ink);border-radius:999px;cursor:pointer}
.chips button[aria-pressed="true"]{background:var(--ink);color:var(--paper)}
.btn{border-radius:6px;text-decoration:none;display:inline-block}
.mapbox{background:var(--surface);border:2px solid var(--ink);border-radius:8px;padding:.4rem;margin:1rem 0}
.mapbox svg{width:100%;height:auto;display:block}
.grid line{stroke:var(--ink);opacity:.12}
.glabel{fill:var(--ink);opacity:.45;font:11px sans-serif}
.dot{fill:var(--ink);opacity:.55}
.city{fill:var(--paper);stroke:var(--ink);stroke-width:3;cursor:pointer}
.city.on{fill:var(--ink)}
.cname{fill:var(--ink);font:600 13px sans-serif;pointer-events:none}
.cards{display:grid;gap:.8rem;grid-template-columns:minmax(0,1fr);margin:1rem 0}
.card{background:var(--surface);border:2px solid var(--ink);border-radius:8px;padding:.8rem}
.card h3{margin:.1rem 0 .3rem}
.tag{display:inline-block;font-size:.8rem;border:1px solid var(--ink);border-radius:999px;padding:0 .5rem;margin:.1rem .2rem .1rem 0;opacity:.85}
.empty{border:2px dashed var(--ink);border-radius:8px;padding:1rem;margin:1rem 0}
.realmap{height:min(72vh,560px);border:3px solid var(--ink);border-radius:10px;margin:1rem 0;overflow:hidden}
.embed header.pz,.embed footer.pz,.embed main>*:not(#realmap):not(#outlinemap):not(#mapnote2):not(.streetp){display:none!important}.embed .streetp{position:fixed;left:.6rem;bottom:.6rem;margin:0;z-index:5}.embed main{padding:0!important;max-width:none!important;margin:0!important}.embed .realmap{height:100vh!important;border:0!important;border-radius:0!important;margin:0!important}.embed body{background:transparent}
.pin{width:26px;height:26px;border-radius:50%;border:3px solid #1F2A33;padding:0;cursor:pointer;box-shadow:2px 2px 0 #1F2A33}
.pin.starting{background:#F6BC3B}.pin.next{background:#F28CA8}.pin.soon{background:#8FC3E0}
.gpin{width:12px;height:12px;border-radius:50%;border:2px solid #1F2A33;background:#fff;padding:0;cursor:pointer}
[hidden]{display:none!important}
#cards .card>.btn{margin-top:auto;text-align:center}
.mapnote{display:grid;grid-template-columns:minmax(0,1fr);gap:.4rem}
</style>
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
<header class="pz"><div class="in">
  <a class="brand" href="./"><b>ZPC</b><span>Zen Privacy Collective</span></a>
  <nav aria-label="Site"><a href="./">Home</a><a href="donate.html">Support</a><a href="funders.html">For funders</a><a href="wishes.html">Our wishes</a><a href="map.html">Find groups</a><a href="ask.html">Ask for a seat</a><a href="volunteer.html">Volunteer</a><a href="text.html">Text version</a></nav>
</div></header>
<main id="content">
<p class="eyebrow">Find your people</p>
<h1>Who is already doing this near you?</h1>
<p class="lede">Search by city, a group's name or a topic. If a group near you is already working on privacy, security or digital rights, say hello. If you can't find one, tell us who we should meet, or start a team-up with us.</p>

<div class="finder" role="search">
  <label for="q" class="small" style="flex-basis:100%">Search a city, group or topic</label>
  <input id="q" type="search" placeholder="Richmond, surveillance, Austin..." autocomplete="off" inputmode="search">
</div>
<div class="chips" id="chips" role="group" aria-label="Cities"></div>
<p id="status" class="small" role="status" aria-live="polite"></p>

<div id="outlinemap" class="outlinemap" hidden></div>
<p id="mapnote2" class="small" hidden>Your browser blocked the detailed map (WebGL), often by fingerprint protection or a privacy extension. This is a simple outline instead. It is not a survey, and the list below has everything.</p>
<p class="streetp"><button id="streets" type="button" class="btn" hidden>Show the street map</button></p>
<div id="realmap" class="realmap" role="region" aria-label="Map of the cities and groups" hidden></div>
<p class="small">Map pictures come from OpenFreeMap, a free service with no account or key, and the map software (MapLibre) is hosted on this site. The simple outline above makes no outside requests. If you press “Show the street map”, your browser then asks OpenFreeMap for the map pictures, and we do not control what they keep. The list below works either way.</p>


<div id="cards" class="cards"></div>
<div id="empty" class="empty" hidden></div>

<h2>Suggest a group or a team-up</h2>
<p>Know a group that should be on this map? Want to connect two groups, like a co-op and a local tech meetup? Write to us. We don't publish names without a yes.</p>
<p><a class="btn" id="suggest" href="mailto:hello@zenprivacycollective.org">Suggest a group</a></p>
<p class="small">Listing a group here is not an endorsement or a partnership. These are groups we found doing public work; we have not asked them to take part. If you're a listed group and would like a change or removal, email us.</p>
</main>
<footer class="pz"><div class="in">
  <span>Zen Privacy Collective · Protect each other.</span>
  <span><a href="privacy.html">Privacy</a> · <a href="conduct.html">Code of conduct</a> · <a href="accessibility.html">Accessibility</a> · <a href="mailto:hello@zenprivacycollective.org">Contact</a></span>
</div></footer>
<script id="data" type="application/json">${json}</script>
<script>
(function(){
  var D = JSON.parse(document.getElementById("data").textContent);
  var INBOX = "hello@zenprivacycollective.org";
  var q = document.getElementById("q"), chips = document.getElementById("chips"), cards = document.getElementById("cards");
  var statusEl = document.getElementById("status"), empty = document.getElementById("empty");
  var NS = "http://www.w3.org/2000/svg", selected = "";
  var label = {starting:"collecting votes", next:"collecting votes", soon:"collecting votes"};
  function X(lon){ return (lon + 126) * 12.3; }
  function Y(lat){ return (50 - lat) * 15; }
  function el(n, a, t){ var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (t) e.textContent = t; return e; }
  function mail(subject, body){ return "mailto:" + INBOX + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body); }
  function cityName(s){ for (var i=0;i<D.cities.length;i++) if (D.cities[i].slug===s) return D.cities[i].name; return s; }

  function drawChips(){
    chips.textContent = "";
    D.cities.forEach(function(c){
      var b = document.createElement("button");
      b.type = "button"; b.textContent = c.name.split(",")[0] + " (" + label[c.status] + ")";
      b.setAttribute("aria-pressed", selected === c.slug ? "true" : "false");
      b.addEventListener("click", function(){ pick(selected === c.slug ? "" : c.slug); });
      chips.appendChild(b);
    });
  }

  function pick(slug){ selected = slug; q.value = ""; render(); }

  function matchQuery(g, text){
    if (!text) return true;
    var hay = (g.name+" "+g.about+" "+g.place+" "+g.topics.join(" ")+" "+cityName(g.city)).toLowerCase();
    return text.toLowerCase().split(/\\s+/).every(function(w){ return hay.indexOf(w) > -1; });
  }

  function render(){
    var text = q.value.trim();
    var typedCity = null;
    D.cities.forEach(function(c){ if (text && c.name.toLowerCase().indexOf(text.toLowerCase()) === 0 && text.length > 2) typedCity = c.slug; });
    var activeCity = selected || typedCity || "";
    var list = D.groups.filter(function(g){
      if (activeCity && g.city !== activeCity) return false;
      if (typedCity) return true;
      return matchQuery(g, text);
    });
    list.sort(function(a,b){ return a.miles - b.miles; });
    cards.textContent = "";
    list.forEach(function(g){
      var c = document.createElement("div"); c.className = "card";
      var h = document.createElement("h3"); h.textContent = g.name; c.appendChild(h);
      var p = document.createElement("p"); p.className = "small"; p.textContent = g.about + " · " + g.place; c.appendChild(p);
      var tags = document.createElement("p");
      g.topics.forEach(function(t){ var s = document.createElement("span"); s.className = "tag"; s.textContent = t.replace(/-/g," "); tags.appendChild(s); });
      c.appendChild(tags);
      var s = document.createElement("p"); s.className = "small";
      var l = document.createElement("a"); l.href = g.source; l.rel = "noopener noreferrer"; l.textContent = "Where we found this";
      s.appendChild(l); c.appendChild(s);
      var a = document.createElement("a"); a.className = "btn"; a.textContent = "Suggest a team-up";
      a.href = mail("Team-up: " + g.name, "Hello ZPC,\\n\\nI'd like to help connect with " + g.name + " (" + cityName(g.city) + ").\\n\\nWho I am:\\nHow I know them, or why it fits:\\n");
      c.appendChild(a);
      cards.appendChild(c);
    });
    var cn = activeCity ? cityName(activeCity) : "";
    statusEl.textContent = list.length + (list.length === 1 ? " group" : " groups") + (cn ? " near " + cn : "") + (text && !typedCity ? " matching \\u201C" + text + "\\u201D" : "");
    empty.hidden = list.length > 0;
    if (!list.length){
      empty.textContent = "";
      var p1 = document.createElement("p");
      p1.textContent = text ? "We have no groups listed for \\u201C" + text + "\\u201D yet." : "No groups listed here yet.";
      var p2 = document.createElement("p"); p2.textContent = "Tell us who is doing this near you, or say you'd like to start something.";
      var a = document.createElement("a"); a.className = "btn"; a.textContent = "Suggest a team-up";
      a.href = mail("Team-up near " + (text || cn || "me"), "Hello ZPC,\\n\\nPlace:\\nGroup or person:\\nWhat they do:\\nHow to reach them (only if they're OK with it):\\n");
      empty.appendChild(p1); empty.appendChild(p2); empty.appendChild(a);
    }
    selected = activeCity === selected ? selected : selected;
    drawChips(); updateReal(); if (fallback) drawOutline();
  }


  var fallback = false;
  var SHAPES = [[[-124.7,48.4],[-123,48.3],[-122.8,49],[-95.2,49],[-94.6,48.7],[-89.6,48],[-84.8,46.9],[-82.5,45.3],[-82.4,43],[-83.1,42],[-79,42.8],[-76.8,43.6],[-74.7,45],[-71.5,45],[-70.2,46.5],[-69.2,47.4],[-67.8,47.1],[-67,44.8],[-70,43.7],[-70.6,42.6],[-70,41.7],[-71.5,41.3],[-74,40.6],[-74,39.5],[-75.5,38.4],[-75.9,37],[-75.5,35.3],[-77.5,34.5],[-79.5,33],[-81.2,31.8],[-81.3,30],[-80,27],[-80.4,25.2],[-81.2,25.4],[-82.7,27.6],[-82.8,29.2],[-84,30],[-85.4,29.7],[-87.5,30.3],[-89.5,30.2],[-89.4,29],[-91,29.2],[-93.8,29.7],[-95,29],[-97.2,27.6],[-97.4,25.9],[-99.1,26.4],[-100.6,28.5],[-101.4,29.8],[-102.7,29.7],[-104.4,29.5],[-106.5,31.8],[-108.2,31.8],[-108.2,31.3],[-111,31.3],[-114.8,32.5],[-117.1,32.5],[-118.5,34],[-120.6,34.6],[-122,36.8],[-123.2,38.3],[-124.3,40.4],[-124.1,42.8],[-124.5,46.2]], [[-114.8,32.5],[-111,31.3],[-108.2,31.3],[-108.2,31.8],[-106.5,31.8],[-104.4,29.5],[-102.7,29.7],[-101.4,29.8],[-100.6,28.5],[-99.1,26.4],[-97.4,25.9],[-97.7,22],[-97.2,20.6],[-96.2,19.2],[-94.5,18.2],[-92.5,18.6],[-91,18.8],[-90.4,21],[-88,21.5],[-87,21.5],[-87.5,18.5],[-88.3,18.4],[-89.2,17.8],[-91.4,17.8],[-92.2,15.2],[-94.5,16.2],[-96.5,15.7],[-99,16.7],[-101.5,17.8],[-103.5,18.5],[-105.5,20.2],[-105.2,21.5],[-106.5,23.2],[-108.8,25.4],[-111,27.8],[-112.8,29.8]], [[-117.1,32.5],[-114.7,30],[-112.2,26.5],[-110.2,23],[-109.5,23.2],[-110.5,24.3],[-112.2,26.7],[-114.5,28.5],[-115.8,30]]];
  function drawOutline(){
    var box = document.getElementById("outlinemap"); box.hidden = false; box.textContent = "";
    var svg = el("svg", {viewBox:"0 0 700 540", role:"group", "aria-label":"Simple outline map of the United States and Mexico with city and group dots", class:"outline"});
    SHAPES.forEach(function(sh){ svg.appendChild(el("path", {d:"M" + sh.map(function(p){ return X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1); }).join("L") + "Z", fill:"currentColor", "fill-opacity":".12", stroke:"currentColor", "stroke-width":"2", "stroke-linejoin":"round"})); });
    D.groups.forEach(function(g){ if (selected && g.city !== selected) return; var d = el("circle", {cx:X(g.coords[1]), cy:Y(g.coords[0]), r:5, fill:"#F28CA8", stroke:"currentColor", "stroke-width":"2"}); d.appendChild(el("title", {}, g.name + " (" + g.place + ")")); svg.appendChild(d); });
    D.cities.forEach(function(c){
      var on = !selected || selected === c.slug, fill = c.status === "starting" ? "#F6BC3B" : c.status === "next" ? "#8FC3E0" : "none";
      var g2 = el("g", {tabindex:"0", role:"button", "aria-label":c.name + ", " + label[c.status], "aria-pressed": selected === c.slug ? "true" : "false", style:"cursor:pointer;opacity:" + (on ? 1 : .4)});
      g2.appendChild(el("circle", {cx:X(c.xy[1]), cy:Y(c.xy[0]), r:12, fill:fill, stroke:"currentColor", "stroke-width":"3"}));
      g2.appendChild(el("text", {x:X(c.xy[1]) + (c.xy[1] > -90 ? -16 : 16), y:Y(c.xy[0]) + 5, "text-anchor": c.xy[1] > -90 ? "end" : "start", fill:"currentColor", "font-size":"16", "font-weight":"700"}, c.name.split(",")[0]));
      var go = function(){ pick(selected === c.slug ? "" : c.slug); };
      g2.addEventListener("click", go); g2.addEventListener("keydown", function(e){ if (e.key === "Enter" || e.key === " "){ e.preventDefault(); go(); } });
      svg.appendChild(g2);
    });
    box.appendChild(svg);
  }
  var real = null, pins = [], realReady = false;
  function loadReal(cb){
    if (window.maplibregl) { cb(); return; }
    var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "vendor/maplibre/maplibre-gl.css"; document.head.appendChild(l);
    var sc = document.createElement("script"); sc.src = "vendor/maplibre/maplibre-gl.js"; sc.onload = cb;
    sc.onerror = function(){ statusEl.textContent = "The map could not load. The list below still works."; };
    document.head.appendChild(sc);
  }
  function updateReal(){
    if (!real || !realReady) return;
    pins.forEach(function(m){ m.remove(); }); pins = [];
    var b = new maplibregl.LngLatBounds(), n = 0;
    D.cities.forEach(function(c){
      var e = document.createElement("button"); e.type = "button"; e.className = "pin " + c.status;
      e.setAttribute("aria-label", c.name + ", " + label[c.status]);
      e.addEventListener("click", function(){ pick(selected === c.slug ? "" : c.slug); });
      pins.push(new maplibregl.Marker({element:e}).setLngLat([c.xy[1], c.xy[0]]).addTo(real));
      if (!selected || selected === c.slug) { b.extend([c.xy[1], c.xy[0]]); n++; }
    });
    D.groups.forEach(function(g){
      if (selected && g.city !== selected) return;
      var e = document.createElement("button"); e.type = "button"; e.className = "gpin"; e.setAttribute("aria-label", g.name + ", " + g.place);
      var pop = new maplibregl.Popup({offset:10}).setText(g.name + " (" + g.place + ")");
      pins.push(new maplibregl.Marker({element:e}).setLngLat([g.coords[1], g.coords[0]]).setPopup(pop).addTo(real));
      b.extend([g.coords[1], g.coords[0]]); n++;
    });
    if (n) real.fitBounds(b, {padding:60, maxZoom: selected ? 11 : 5, duration: 600});
  }
  function webglOk(){ try { var c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } }
  if(/[?&]embed=1/.test(location.search)) document.documentElement.classList.add("embed");
  function showOutline(why){
    document.getElementById("realmap").hidden = true; fallback = true; drawOutline();
    var n = document.getElementById("mapnote2");
    n.textContent = why === "webgl" ? "Your browser blocked the detailed map (WebGL), often by fingerprint protection or a privacy extension. This is a simple outline instead. It is not a survey, and the list below has everything." : "This is a simple outline made on this page, with no outside requests. It is not a survey, and the list below has everything.";
    n.hidden = false;
  }
  function startReal(){
    var box = document.getElementById("realmap");
    loadReal(function(){
      try {
        real = new maplibregl.Map({container:"realmap", style:"https://tiles.openfreemap.org/styles/liberty", center:[-96,38], zoom:3, attributionControl:{compact:true}});
      } catch (err) { real = null; showOutline("webgl"); return; }
      real.addControl(new maplibregl.NavigationControl({showCompass:false}), "top-right");
      realReady = true; updateReal();
      real.on("error", function(e){ statusEl.textContent = "Some map pictures did not load. A privacy extension may be blocking tiles.openfreemap.org. The list below still works."; });
    });
  }
  function startMap(){
    var btn = document.getElementById("streets"), want = /[?&]streets=1/.test(location.search);
    if (!webglOk()) { btn.hidden = true; showOutline("webgl"); return; }
    if (!want) {
      showOutline("");
      btn.hidden = false;
      btn.addEventListener("click", function(){
        btn.hidden = true; fallback = false;
        document.getElementById("outlinemap").hidden = true; document.getElementById("mapnote2").hidden = true;
        document.getElementById("realmap").hidden = false; startReal();
      });
      return;
    }
    btn.hidden = true; startReal();
  }
  document.getElementById("suggest").href = mail("Suggest a group", "Hello ZPC,\\n\\nGroup name:\\nCity:\\nWebsite:\\nWhy it fits:\\n");
  q.addEventListener("input", function(){ selected = ""; render(); });
  render();
  startMap();
})();
</script>
</body>
</html>
`;
writeFileSync(root + "map.html", html);
console.log("map.html written;", groups.length, "groups,", cityMeta.length, "cities");
