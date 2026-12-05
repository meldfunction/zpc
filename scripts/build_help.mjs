// Builds the unlisted help pages: /h (stub), /h/open (English), /h/abrir (Spanish) and one stub per printed batch, /h/<code>.
// Run: node scripts/build_help.mjs
// Retire a batch of printed cards: remove its code from BATCHES, run this, delete the old folder, deploy. Its address then returns "not found".
// Nothing here is linked from the site or listed in the sitemap.
import { mkdirSync, writeFileSync, rmSync, readdirSync } from "node:fs";

export const BATCHES = ["r1", "r2", "r3"];
const GOOGLE = "https://www.google.com/";

const head = (lang, title, up) => `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="robots" content="noindex, nofollow, noarchive">
<meta name="referrer" content="no-referrer">
<link rel="icon" href="data:,">
<link rel="stylesheet" href="${up}css/fonts.css">
<link rel="stylesheet" href="${up}css/plain.css">
<style>
.btn{font:inherit;font-weight:700;padding:.7rem 1.1rem;border:2px solid var(--ink);background:var(--ink);color:var(--paper);border-radius:6px;text-decoration:none;display:inline-block;margin:.2rem .4rem .2rem 0}
.exit{position:fixed;right:12px;bottom:12px;z-index:50;background:#c8102e;color:#fff;border:3px solid #111;border-radius:8px;font:700 1rem inherit;padding:.8rem 1.1rem;cursor:pointer}
.exit:focus-visible{outline:4px solid #111;outline-offset:3px}
.card{background:var(--surface);border:2px solid var(--ink);border-radius:8px;padding:.9rem;margin:.8rem 0}
.card h3{margin:.1rem 0 .3rem}
</style>
</head>
<body>
<main id="content" style="max-width:40rem;margin:0 auto;padding:1.2rem 1rem 5rem">
`;
const foot = exitLabel => `
</main>
<button class="exit" type="button" id="exit">${exitLabel}</button>
<script>
/* Leave quickly: replace this page in history and go to a plain search page. Escape twice does the same. Nothing is stored. */
function out(){location.replace("${GOOGLE}")}
document.getElementById("exit").addEventListener("click",out);
var last=0;addEventListener("keydown",function(e){if(e.key==="Escape"){var n=Date.now();if(n-last<800)out();last=n}});
</script>
</body>
</html>
`;

const stub = up => head("en", "Notes", up) + `<h1>Notes</h1>
<p>Tap to open. / Toca para abrir.</p>
<p><a class="btn" href="${up === "../" ? "" : "h/"}open">Open</a> <a class="btn" href="${up === "../" ? "" : "h/"}abrir">Abrir</a></p>
` + foot("Leave this site");

const en = head("en", "Notes", "../") + `<h1>If someone is watching your phone</h1>
<p class="lede">Read this once. It takes one minute. The red button at the bottom right closes this page and opens a search page. Pressing Escape twice does the same.</p>

<h2>What to know first</h2>
<ul>
<li>This page saves nothing on your device. Your browser history still shows you were here. A private window, or a computer at a library, is safer.</li>
<li>Do not change or delete anything on the phone yet. Removing a tracking app can tell the person who put it there.</li>
<li>Make a plan with an advocate first. They can help for free and in private.</li>
</ul>

<h2>Get help now</h2>
<div class="card"><h3>National Domestic Violence Hotline</h3>
<p>Call 1-800-799-7233<br>Text START to 88788<br>Chat at thehotline.org<br>Free, private, open at any hour. Interpreters are available.</p></div>
<div class="card"><h3>In danger right now</h3><p>Call 911.</p></div>

<h2>Signs that may mean someone is watching</h2>
<p>These are signs, not proof. Many have ordinary causes.</p>
<ul>
<li>The battery drains fast or the phone runs hot when you aren't using it.</li>
<li>Someone knows things you never told them, such as where you were or who you messaged.</li>
<li>Your messages or accounts show activity you didn't do.</li>
<li>An app you don't remember installing, or settings that changed on their own.</li>
</ul>

<h2>Safer first steps</h2>
<ul>
<li>Look up help on a different device that the other person can't get to.</li>
<li>Write down what you notice, and keep the notes somewhere they can't find them.</li>
<li>Keep using the phone as you normally would until you have a plan.</li>
<li>Ask an advocate before you reset, update or delete anything.</li>
</ul>

<h2>Write to us</h2>
<p>We teach privacy and security in library rooms. We are not an emergency service. If it's safe to write, use a device they can't reach: <a href="mailto:hello@zenprivacycollective.org">hello@zenprivacycollective.org</a>.</p>
<p><a href="abrir">En español</a></p>
` + foot("Leave this site");

const es = head("es", "Notas", "../") + `<h1>Si alguien vigila tu teléfono</h1>
<p class="lede">Lee esto una vez. Toma un minuto. El botón rojo de abajo a la derecha cierra esta página y abre un buscador. Si presionas Escape dos veces, también.</p>

<h2>Qué saber primero</h2>
<ul>
<li>Esta página no guarda nada en tu dispositivo. Tu historial del navegador sí muestra que estuviste aquí. Una ventana privada, o una computadora de la biblioteca, es más seguro.</li>
<li>Todavía no cambies ni borres nada en el teléfono. Quitar una aplicación de rastreo puede avisar a quien la puso.</li>
<li>Haz primero un plan con una persona defensora de víctimas. Puede ayudarte gratis y en privado.</li>
</ul>

<h2>Pide ayuda ahora</h2>
<div class="card"><h3>Línea Nacional contra la Violencia Doméstica</h3>
<p>Llama al 1-800-799-7233<br>Envía START al 88788<br>Chat en thehotline.org<br>Gratis, privada, a cualquier hora. Hay atención en español.</p></div>
<div class="card"><h3>Si estás en peligro ahora</h3><p>Llama al 911.</p></div>

<h2>Señales de que alguien podría estar vigilando</h2>
<p>Son señales, no pruebas. Muchas tienen causas comunes.</p>
<ul>
<li>La batería se gasta rápido o el teléfono se calienta cuando no lo usas.</li>
<li>Alguien sabe cosas que no le contaste, como dónde estuviste o con quién hablaste.</li>
<li>Tus mensajes o cuentas muestran actividad que no hiciste.</li>
<li>Hay una aplicación que no recuerdas haber instalado, o ajustes que cambiaron solos.</li>
</ul>

<h2>Primeros pasos más seguros</h2>
<ul>
<li>Busca ayuda en otro dispositivo al que esa persona no tenga acceso.</li>
<li>Anota lo que notes y guarda las notas en un lugar donde no las encuentre.</li>
<li>Sigue usando el teléfono como siempre hasta que tengas un plan.</li>
<li>Pregunta a una persona defensora antes de restablecer, actualizar o borrar algo.</li>
</ul>

<h2>Escríbenos</h2>
<p>Enseñamos privacidad y seguridad en salas de bibliotecas. No somos un servicio de emergencia. Si es seguro escribir, usa un dispositivo al que esa persona no tenga acceso: <a href="mailto:hello@zenprivacycollective.org">hello@zenprivacycollective.org</a>.</p>
<p><a href="open">In English</a></p>
` + foot("Salir de este sitio");

// Clean out old batch folders, then write everything.
mkdirSync("h", { recursive: true });
for (const d of readdirSync("h", { withFileTypes: true })) if (d.isDirectory()) rmSync("h/" + d.name, { recursive: true, force: true });
writeFileSync("h/index.html", stub("../"));
writeFileSync("h/open.html", en);
writeFileSync("h/abrir.html", es);
for (const code of BATCHES) {
  mkdirSync("h/" + code, { recursive: true });
  writeFileSync(`h/${code}/index.html`, head("en", "Notes", "../../") + `<h1>Notes</h1>
<p>Tap to open. / Toca para abrir.</p>
<p><a class="btn" href="../open">Open</a> <a class="btn" href="../abrir">Abrir</a></p>
` + foot("Leave this site"));
}
console.log(`wrote h/ pages: stub, open, abrir, and batches ${BATCHES.join(", ")}`);
