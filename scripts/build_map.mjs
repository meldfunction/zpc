#!/usr/bin/env node
// Builds map.html from data/speakers.json + data/cities.json.
//   node scripts/build_map.mjs
// Public rules: organizations only (never individual people), only status "sourced", only entries with coordinates.
// No tiles, fonts or scripts from third parties; the map is an inline SVG.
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
  <a class="brand" href="./"><b>ZPC</b><span>Zen Privacy<br>Collective</span></a>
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

<div class="mapnote">
<p><button class="btn" id="showmap" type="button">Show the map</button> <button class="btn" id="hidemap" type="button" hidden>Back to the plain sketch</button></p>
<p class="small">Until you press the button, the plain sketch below loads nothing from anyone, so no one learns where you looked. The real map uses MapLibre, free open-source software hosted on this site, with map pictures from OpenFreeMap, which needs no account or key. Nothing is requested from them until you press the button. After that, your browser contacts their servers, and we do not control what they keep. The list below always works without it.</p>
</div>
<div id="realmap" class="realmap" role="region" aria-label="Map of the cities and groups" hidden></div>
<div class="mapbox" id="sketchbox" aria-hidden="true"><svg id="map" viewBox="0 0 760 520" focusable="false"></svg></div>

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
  var map = document.getElementById("map"), statusEl = document.getElementById("status"), empty = document.getElementById("empty");
  var NS = "http://www.w3.org/2000/svg", selected = "";
  var label = {starting:"starting here", next:"next up", soon:"coming soon"};
  function X(lon){ return (lon + 126) * 12.3; }
  function Y(lat){ return (50 - lat) * 15; }
  function el(n, a, t){ var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (t) e.textContent = t; return e; }
  function mail(subject, body){ return "mailto:" + INBOX + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body); }
  function cityName(s){ for (var i=0;i<D.cities.length;i++) if (D.cities[i].slug===s) return D.cities[i].name; return s; }

  function drawMap(){
    map.textContent = "";
    for (var lon=-120; lon<=-70; lon+=10){ map.appendChild(el("line",{x1:X(lon),y1:0,x2:X(lon),y2:520,class:"grid"})); }
    for (var lat=20; lat<=50; lat+=10){ map.appendChild(el("line",{x1:0,y1:Y(lat),x2:760,y2:Y(lat),class:"grid"})); }
    D.groups.forEach(function(g){
      if (selected && g.city !== selected) return;
      map.appendChild(el("circle",{cx:X(g.coords[1]),cy:Y(g.coords[0]),r:4,class:"dot"}));
    });
    D.cities.forEach(function(c){
      var cx = X(c.xy[1]), cy = Y(c.xy[0]);
      var on = selected === c.slug;
      var dot = el("circle",{cx:cx,cy:cy,r:9,class:"city"+(on?" on":"")});
      dot.addEventListener("click", function(){ pick(c.slug); });
      map.appendChild(dot);
      var right = c.slug === "washington-dc" || c.slug === "richmond" ? 14 : 14;
      var dy = c.slug === "washington-dc" ? -10 : c.slug === "richmond" ? 18 : 4;
      var dx = c.slug === "dorchester" ? -14 : right;
      var anchor = c.slug === "dorchester" ? "end" : "start";
      var t = el("text",{x:cx+dx,y:cy+dy,class:"cname","text-anchor":anchor}, c.name.split(",")[0]);
      map.appendChild(t);
    });
  }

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
    drawChips(); drawMap(); updateReal();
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
  function backToSketch(msg){
    document.getElementById("realmap").hidden = true; document.getElementById("sketchbox").hidden = false;
    document.getElementById("showmap").hidden = false; document.getElementById("hidemap").hidden = true;
    if (msg) statusEl.textContent = msg;
  }
  document.getElementById("showmap").addEventListener("click", function(){
    if (!webglOk()) { statusEl.textContent = "Your browser blocked WebGL, which the real map needs. This often happens with fingerprint protection or a privacy extension. The sketch and the list below still work."; return; }
    var box = document.getElementById("realmap"); box.hidden = false;
    document.getElementById("sketchbox").hidden = true;
    document.getElementById("showmap").hidden = true; document.getElementById("hidemap").hidden = false;
    loadReal(function(){
      if (!real) {
        try { real = new maplibregl.Map({container:"realmap", style:"https://tiles.openfreemap.org/styles/liberty", center:[-96,38], zoom:3, attributionControl:{compact:true}}); } catch (err) { real = null; backToSketch("The real map could not start in this browser. The sketch and the list below still work."); return; }
        real.addControl(new maplibregl.NavigationControl({showCompass:false}), "top-right");
        realReady = true; updateReal();
        real.on("error", function(e){ statusEl.textContent = "Some map pictures did not load. A privacy extension may be blocking tiles.openfreemap.org. The list below still works."; });
      } else { real.resize(); updateReal(); }
    });
  });
  document.getElementById("hidemap").addEventListener("click", function(){
    document.getElementById("realmap").hidden = true; document.getElementById("sketchbox").hidden = false;
    document.getElementById("showmap").hidden = false; document.getElementById("hidemap").hidden = true;
  });
  document.getElementById("suggest").href = mail("Suggest a group", "Hello ZPC,\\n\\nGroup name:\\nCity:\\nWebsite:\\nWhy it fits:\\n");
  q.addEventListener("input", function(){ selected = ""; render(); });
  render();
})();
</script>
</body>
</html>
`;
writeFileSync(root + "map.html", html);
console.log("map.html written;", groups.length, "groups,", cityMeta.length, "cities");
