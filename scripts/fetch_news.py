#!/usr/bin/env python3
"""Fetch privacy and security RSS/Atom feeds into news.json for the News page.

Runs in the GitHub Pages workflow on a schedule, so visitors' browsers never
contact the news sites: they only load news.json from this site.
Standard library only. Stories from the previous news.json (the workflow downloads the
published copy first) are merged in, so the tracker keeps DAYS of history even though
each feed only lists its latest posts. A feed that fails keeps its earlier stories.

    python3 scripts/fetch_news.py            # writes news.json in the repo root
"""
import html, json, os, re, sys, urllib.request
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from zoneinfo import ZoneInfo
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "news.json")
DAYS = 30          # keep this many days of stories
MAX_PER_FEED = 40

FEEDS = [
    ("EFF", "https://www.eff.org/rss/updates.xml"),
    ("404 Media", "https://www.404media.co/rss/"),
    ("The Record", "https://therecord.media/feed"),
    ("Krebs on Security", "https://krebsonsecurity.com/feed/"),
    ("Schneier on Security", "https://www.schneier.com/feed/atom/"),
    ("Citizen Lab", "https://citizenlab.ca/feed/"),
    ("Access Now", "https://www.accessnow.org/feed/"),
    ("Privacy International", "https://privacyinternational.org/rss.xml"),
    ("Freedom of the Press", "https://freedom.press/issues/feed/"),
    ("The Markup", "https://themarkup.org/feeds/rss.xml"),
    ("FTC Consumer Alerts", "https://consumer.ftc.gov/blog/gd-rss.xml"),
    ("Malwarebytes", "https://www.malwarebytes.com/blog/feed/index.xml"),
    ("BleepingComputer", "https://www.bleepingcomputer.com/feed/"),
    ("Wired Security", "https://www.wired.com/feed/category/security/latest/rss"),
    ("Ars Technica Security", "https://arstechnica.com/security/feed/"),
    ("TechCrunch Security", "https://techcrunch.com/category/security/feed/"),
    ("Guardian Data Protection", "https://www.theguardian.com/technology/data-protection/rss"),
]

# Topic -> keyword pattern. Order matters only for display. Keep in sync with NEWS_TOPICS in index.html.
TOPICS = [
    ("AI & agents", r"\bA\.?I\b|artificial intelligence|chatbot|\bLLMs?\b|\bagent(s|ic)?\b|deepfake|openai|chatgpt|gemini|copilot|prompt injection|machine learning"),
    ("Scams & phishing", r"scam|phish|fraud|smishing|impersonat|voice clon|sextortion|romance|pig butchering|fake (invoice|job|app)"),
    ("Breaches & leaks", r"breach|leak|exposed|stolen data|data theft|hacked|hackers? (stole|accessed)|compromised"),
    ("Malware & ransomware", r"ransomware|malware|trojan|botnet|infostealer|stealer|backdoor|exploit|zero-day|0-day|vulnerabilit|patch"),
    ("Spyware & stalkerware", r"spyware|stalkerware|pegasus|\bNSO\b|paragon|predator|mercenary|intellexa"),
    ("Surveillance", r"surveil|police|\bICE\b|immigration|facial recognition|license plate|\bALPR\b|flock|\bFBI\b|\bNSA\b|wiretap|warrant|biometric"),
    ("Data brokers & tracking", r"data broker|tracking|tracker|location data|ad ?tech|advertis|cookie|people-search|fingerprint|telemetry|sold (user|customer) data"),
    ("Kids & families", r"\b(child|children|childhood|kids?|teens?|teenagers?|minors|parents?|parental|students?|youth|CSAM)\b|(?<![-\w])schools?\b|age verification|age check"),
    ("Law & policy", r"\blaw\b|\blaws\b|\bbill\b|legislat|regulat|court|judge|lawsuit|\bsued?\b|\bFTC\b|\bGDPR\b|senate|congress|ruling|\bbans?\b|\bbanned\b|supreme court|attorney general"),
    ("Encryption & accounts", r"encrypt|\bsignal\b|end-to-end|\bE2EE\b|whatsapp|passkey|password|two-factor|\b2FA\b|\bMFA\b|authenticat|\bVPN\b"),
    ("Workers & organizing", r"union|worker|labor|labour|organiz|protest|activist|journalist|press freedom|civil society|human rights"),
]
TOPIC_RE = [(name, re.compile(pat, re.I)) for name, pat in TOPICS]
# Spanish-language feeds, tested 5 Dec 2026 (TEDIC, SocialTIC, Derechos Digitales /noticias/ and Artículo 19 added after a second round). Each story stays in Spanish (no machine translation) and links to the original.
# Written to news-es.json so the English News page is unchanged. Tried and rejected: Derechos Digitales /feed/ (only 2 stale items,
# July 2025; /noticias/feed/ works), Maldita and Amnistía (general news, not privacy-specific), Xataka seguridad (empty), EFF /es/ and Privacy International /es/ (they return English headlines),
# Access Now /es/ and WeLiveSecurity /es/ (404).
FEEDS_ES = [
    ("R3D", "https://r3d.mx/feed/"),
    ("Hiperderecho", "https://hiperderecho.org/feed/"),
    ("Fundación Karisma", "https://web.karisma.org.co/feed/"),
    ("WeLiveSecurity (ESET)", "https://www.welivesecurity.com/la-es/feed/"),
    ("TEDIC", "https://www.tedic.org/feed/"),
    ("SocialTIC", "https://socialtic.org/feed/"),
    ("Derechos Digitales", "https://www.derechosdigitales.org/noticias/feed/"),
    ("Art\u00edculo 19 M\u00e9xico", "https://articulo19.org/feed/"),
]
OUT_ES = os.path.join(ROOT, "news-es.json")

# Same topic names as English, so the page's topic filters work in both languages.
TOPICS_ES = [
    ("AI & agents", r"inteligencia artificial|\bIA\b|chatbot|\bLLMs?\b|deepfake|openai|chatgpt|gemini|copilot|aprendizaje autom"),
    ("Scams & phishing", r"estafa|fraude|phishing|smishing|suplantaci|spoofing|extorsi|sextorsi|clonaci[oó]n de voz|falso (correo|empleo|sitio)"),
    ("Breaches & leaks", r"filtraci[oó]n|brecha|datos expuestos|robo de datos|hackeo|hackearon|comprometid"),
    ("Malware & ransomware", r"ransomware|malware|troyano|botnet|infostealer|backdoor|puerta trasera|exploit|vulnerabilidad|parche|d[ií]a cero"),
    ("Spyware & stalkerware", r"spyware|stalkerware|pegasus|\bNSO\b|paragon|predator|programa esp[ií]a|espionaje"),
    ("Surveillance", r"vigilancia|polic[ií]a|reconocimiento facial|biom[eé]tric|lectores? de placas|c[aá]maras|\bFBI\b|\bNSA\b|escuchas|orden judicial"),
    ("Data brokers & tracking", r"dise[nñ]o manipulativo|patrones oscuros|corredores de datos|rastreo|rastreadores|cookies|publicidad|datos de ubicaci[oó]n|huella digital|telemetr[ií]a"),
    ("Kids & families", r"ni[nñ][oa]s?|menores|adolescentes|escuelas?|padres|infancia|juventud|verificaci[oó]n de edad"),
    ("Law & policy", r"gobernanza|democracia|elecciones|incidencia|\bley(es)?\b|proyecto de ley|legislaci|regulaci|tribunal|\bjuez|demanda|congreso|senado|corte suprema|sentencia|prohib"),
    ("Encryption & accounts", r"seguridad digital|cifrado|encripta|\bsignal\b|extremo a extremo|whatsapp|passkey|contrase[nñ]a|autenticaci|\bVPN\b|\b2FA\b"),
    ("Workers & organizing", r"violencia (digital|de g[eé]nero)|defensoras?|comunicadoras?|feminist|derechos digitales|ciudadan[ií]a|sindicat|trabajador|laboral|organizaci[oó]n|protesta|activista|periodista|libertad de prensa|sociedad civil|derechos humanos"),
]
TOPIC_RE_ES = [(name, re.compile(pat, re.I)) for name, pat in TOPICS_ES]

UA = "Mozilla/5.0 (compatible; ZPC-news/1.0)"


def text(el):
    return "".join(el.itertext()).strip() if el is not None else ""


def clean(s, n=None):
    s = html.unescape(re.sub(r"<[^>]+>", " ", s or ""))
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"\s*(\[(\.\.\.|\u2026)\]|The post .{0,300}? appeared first on .*|Continue reading.*|Read more.*)$", "", s)
    if n and len(s) > n:
        s = s[: n].rsplit(" ", 1)[0].rstrip(",.;:") + "…"
    return s


def parse_date(s):
    s = (s or "").strip()
    if not s:
        return None
    try:
        d = parsedate_to_datetime(s)
    except (TypeError, ValueError):
        try:
            d = datetime.fromisoformat(s.replace("Z", "+00:00"))
        except ValueError:
            try:  # FTC style: "September 28, 2026 | 12:41PM" (US Eastern)
                d = datetime.strptime(s, "%B %d, %Y | %I:%M%p").replace(tzinfo=ZoneInfo("America/New_York"))
            except ValueError:
                return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return d.astimezone(timezone.utc)


def local(tag):
    return tag.rsplit("}", 1)[-1]


def child(el, *names):
    for c in el:
        if local(c.tag) in names:
            return c
    return None


def parse_feed(raw):
    root = ET.fromstring(raw)
    out = []
    items = [e for e in root.iter() if local(e.tag) in ("item", "entry")]
    for it in items:
        title = clean(text(child(it, "title")))
        link_el = child(it, "link")
        link = ""
        if link_el is not None:
            link = (link_el.get("href") or text(link_el)).strip()
            if local(it.tag) == "entry":  # Atom: prefer rel=alternate
                for c in it:
                    if local(c.tag) == "link" and c.get("rel", "alternate") == "alternate" and c.get("href"):
                        link = c.get("href"); break
        date = parse_date(text(child(it, "pubDate", "published", "updated", "date")))
        summ = clean(text(child(it, "description", "summary", "content", "encoded")), 240)
        if title and link.startswith("http"):
            out.append({"t": title, "u": link, "d": date, "x": summ})
    return out


def topics_for(title, summary, topic_re=None):
    hay = title + " " + summary
    return [name for name, rx in (topic_re or TOPIC_RE) if rx.search(hay)]


def run(feeds, topic_re, out_path, lang, use_pinned):
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=DAYS)
    try:
        prev = json.load(open(out_path, encoding="utf-8"))
    except (OSError, ValueError):
        prev = {"items": []}
    items, sources = [], []
    for name, url in feeds:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml"})
            with urllib.request.urlopen(req, timeout=25) as r:
                got = parse_feed(r.read())
            got = [g for g in got if g["d"] and cutoff <= g["d"] <= now + timedelta(hours=2)][:MAX_PER_FEED]  # skips future-dated event listings
            for g in got:
                item = {"t": g["t"], "u": g["u"], "s": name, "d": g["d"].strftime("%Y-%m-%dT%H:%M:%SZ"), "x": g["x"], "k": topics_for(g["t"], g["x"], topic_re)}
                if lang != "en":
                    item["l"] = lang  # English stories carry no language field, so the existing page is unchanged
                items.append(item)
            sources.append({"name": name, "feed": url, "ok": True, "n": len(got)})
        except Exception as e:
            sources.append({"name": name, "feed": url, "ok": False, "n": 0, "error": type(e).__name__})
            print(f"warn: {name}: {e}", file=sys.stderr)
    names = {n for n, _ in feeds}
    for i in prev.get("items", []):  # history from earlier runs (fresh copies above win the dedupe)
        d = parse_date(i.get("d"))
        if i.get("s") in names and d and d >= cutoff:
            items.append({**i, "k": topics_for(i["t"], i.get("x", ""), topic_re)})
    seen, uniq = set(), []
    if use_pinned:
        try:  # hand-picked stories (news-pinned.json); exempt from the DAYS window
            with open(os.path.join(ROOT, "news-pinned.json"), encoding="utf-8") as f:
                for i in json.load(f).get("items", []):
                    d = parse_date(i.get("d", ""))
                    if d:  # pinned stories are hand-picked, so they stay however old they are
                        items.append({**i, "k": i.get("k") or topics_for(i["t"], i.get("x", ""), topic_re)})
        except FileNotFoundError:
            pass
    for i in sorted(items, key=lambda i: i["d"], reverse=True):  # stable sort: fresh items first on ties
        key = re.sub(r"[?#].*$", "", i["u"]).rstrip("/").lower()
        tkey = i["t"].lower()
        if key in seen or tkey in seen:
            continue
        seen.update((key, tkey))
        uniq.append(i)
    for src in sources:
        src["n"] = sum(1 for i in uniq if i["s"] == src["name"])
    data = {"generated": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "days": DAYS, "lang": lang, "topics": [t for t, _ in TOPICS], "sources": sources, "items": uniq}
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    ok = sum(s["ok"] for s in sources)
    print(f"{os.path.basename(out_path)}: {len(uniq)} stories from {ok}/{len(sources)} feeds", file=sys.stderr)


def main():
    only = sys.argv[1:]  # --es: refresh only the Spanish file; --en: only English; no flag: both
    if "--es" not in only or "--en" in only:
        run(FEEDS, TOPIC_RE, OUT, "en", True)
    if "--en" not in only or "--es" in only:
        run(FEEDS_ES, TOPIC_RE_ES, OUT_ES, "es", False)


if __name__ == "__main__":
    main()
