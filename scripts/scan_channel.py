#!/usr/bin/env python3
"""Scan a YouTube channel's playlists to see which technology and tools get covered.

For each video it reads the title, the description and the English captions (when YouTube has them),
counts mentions of a list of tools and ideas, and writes a Markdown report plus a CSV.
Captions are auto-generated and are used here only for our own research; we do not republish them.

Needs: yt-dlp (brew install yt-dlp). No other packages.

Examples:
  python3 scripts/scan_channel.py "https://www.youtube.com/@ProtonPrivacy/playlists" --limit-per-playlist 6
  python3 scripts/scan_channel.py "https://www.youtube.com/playlist?list=PL..." --out docs/scan-one
  python3 scripts/scan_channel.py URL --playlists "laptop,phone,messenger"   # only playlists whose title has a word
"""
import argparse, csv, json, os, re, subprocess, sys, collections, html, time

T0 = time.time()
def log(msg):
    print(f"[{int(time.time()-T0):>4}s] {msg}", file=sys.stderr, flush=True)

# Terms to count. Edit freely. Each key is the label shown in the report, each value a regex.
TERMS = {
  # phones and devices
  "GrapheneOS": r"graphene\s?os", "Pixel": r"\bpixels?\b", "iPhone / iOS": r"\biphones?\b|\bios\b|lockdown mode",
  "Android": r"\bandroid\b", "Fairphone": r"fairphone", "Linux": r"\blinux\b", "Qubes": r"\bqubes\b", "Tails": r"\btails\b",
  "macOS": r"\bmacos\b|\bmacbook\b", "Windows": r"\bwindows\b", "Chromebook": r"chromebook",
  # messaging and email
  "Signal": r"\bsignal\b", "WhatsApp": r"\bwhatsapp\b", "Telegram": r"\btelegram\b", "Matrix / Element": r"\bmatrix\b|\belement\b",
  "SimpleX": r"simplex", "Session": r"\bsession (app|messenger)\b", "Proton Mail": r"proton ?mail", "Tuta": r"\btuta\b|tutanota",
  "Gmail": r"\bgmail\b", "email aliases": r"\balias(es)?\b|simplelogin|addy\.io",
  # proton and peers
  "Proton VPN": r"proton ?vpn", "Proton Pass": r"proton pass", "Proton Drive": r"proton drive", "Lumo": r"\blumo\b",
  "Mullvad": r"mullvad", "Tailscale": r"tailscale", "Bitwarden": r"bitwarden", "1Password": r"1password", "KeePass": r"keepass",
  "VeraCrypt": r"veracrypt", "Cryptomator": r"cryptomator", "Standard Notes": r"standard notes",
  # browsers and web
  "Brave": r"\bbrave\b", "Firefox": r"\bfirefox\b", "Tor": r"\btor (browser|network)\b|\bonion\b", "Chrome": r"\bchrome\b",
  "uBlock / ad blocker": r"ublock|ad ?block", "Pi-hole / DNS": r"pi-?hole|\bdns\b|nextdns|adguard",
  # access and identity
  "passkeys": r"passkeys?", "2FA / MFA": r"\b2fa\b|\bmfa\b|two[- ]factor|multi[- ]factor|authenticator",
  "security key": r"yubikey|security keys?|\bfido\b", "SIM swap": r"sim[- ]?swap", "eSIM": r"\besim\b",
  "password manager": r"password managers?", "VPN": r"\bvpns?\b", "encryption": r"\bencrypt(ion|ed)?\b", "end-to-end": r"end[- ]to[- ]end|\be2ee\b",
  # threats and ideas
  "data brokers": r"data brokers?|people[- ]search", "tracking / trackers": r"\btrack(ers|ing)\b", "AirTag / trackers": r"airtags?|bluetooth tracker",
  "license plate / cameras": r"license plate|\bflock\b|\balpr\b|ring doorbell|surveillance cameras?", "facial recognition": r"facial recognition|face recognition",
  "stalkerware": r"stalkerware", "spyware / Pegasus": r"spyware|pegasus", "phishing / scams": r"phishing|scams?\b|deepfake|voice clon",
  "AI / LLM": r"\bai\b|chatgpt|\bllms?\b|openai|gemini|claude", "AI agents": r"\bagents?\b|agentic|prompt injection",
  "age verification": r"age verification|age assurance", "border / travel": r"\bborder\b|airport|travel(ling)?\b", "burner phone": r"burner",
  "backups": r"\bbackups?\b", "open source": r"open[- ]source", "jurisdiction / Switzerland": r"switzerland|swiss|jurisdiction",
}

def run(cmd, timeout=180):
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)

def list_playlists(url):
    r = run(["yt-dlp", "--flat-playlist", "-J", url])
    d = json.loads(r.stdout)
    out = []
    for e in d.get("entries", []) or []:
        if e.get("_type") == "url" and "playlist" in (e.get("url") or ""):
            out.append((e.get("title") or "", e["url"]))
        elif e.get("id") and e.get("title") and "list=" not in url and e.get("_type") != "playlist":
            out.append(("", url))   # a single playlist URL: handled by caller
    if not out and d.get("_type") == "playlist" and d.get("entries"):
        out = [(d.get("title") or "playlist", url)]
    return out

def list_videos(pl_url, limit):
    r = run(["yt-dlp", "--flat-playlist", "-J", "--playlist-end", str(limit), pl_url])
    d = json.loads(r.stdout)
    return [(e["id"], e.get("title") or "") for e in (d.get("entries") or []) if e.get("id")]

def vtt_text(path):
    seen, lines = set(), []
    for ln in open(path, encoding="utf-8", errors="ignore"):
        ln = ln.strip()
        if not ln or "-->" in ln or ln.startswith(("WEBVTT", "Kind:", "Language:")) or ln.isdigit():
            continue
        ln = re.sub(r"<[^>]+>", "", ln)
        ln = html.unescape(ln).strip()
        if ln and ln not in seen:
            seen.add(ln); lines.append(ln)
    return " ".join(lines)

def fetch_video(vid, cache):
    base = os.path.join(cache, vid)
    info_path = base + ".info.json"
    if not os.path.exists(info_path):
        run(["yt-dlp", "--skip-download", "--write-info-json", "--write-auto-subs", "--write-subs", "--sub-langs", "en,en-orig", "--sleep-subtitles", "2", "--sleep-requests", "1",
             "--sub-format", "vtt", "-o", base + ".%(ext)s", f"https://www.youtube.com/watch?v={vid}"], timeout=240)
    info = json.load(open(info_path)) if os.path.exists(info_path) else {}
    text = ""
    for f in os.listdir(cache):
        if f.startswith(vid + ".") and f.endswith(".vtt"):
            text = vtt_text(os.path.join(cache, f)); break
    return info, text

def count_terms(blob):
    c = {}
    for label, rx in TERMS.items():
        n = len(re.findall(rx, blob, flags=re.I))
        if n: c[label] = n
    return c

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("url"); ap.add_argument("--out", default="docs/channel-scan")
    ap.add_argument("--limit-per-playlist", type=int, default=6)
    ap.add_argument("--playlists", default="", help="comma-separated words; keep playlists whose title contains any")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True); cache = os.path.join(a.out, "cache"); os.makedirs(cache, exist_ok=True)
    log("listing playlists...")
    pls = list_playlists(a.url)
    if a.playlists:
        keys = [k.strip().lower() for k in a.playlists.split(",") if k.strip()]
        pls = [p for p in pls if any(k in p[0].lower() for k in keys)]
    log(f"{len(pls)} playlists to scan")
    plan = []
    for i, (title, url) in enumerate(pls, 1):
        vids = list_videos(url, a.limit_per_playlist)
        log(f"playlist {i}/{len(pls)}: {title[:50]} ({len(vids)} videos)")
        plan.append((title, vids))
    nvid = sum(len(v) for _, v in plan)
    log(f"{nvid} videos to read (cached ones are instant)")
    done = 0
    rows, total, seen = [], collections.Counter(), set()
    byvideo = collections.Counter()
    for title, vids in plan:
        for vid, vt in vids:
            done += 1
            if vid in seen: continue
            seen.add(vid)
            log(f"[{done}/{nvid}] fetching: {vt[:60]}")
            info, text = fetch_video(vid, cache)
            t = info.get("title") or vt
            desc = info.get("description") or ""
            terms = count_terms(" ".join([t, desc, text]))
            for k in terms: byvideo[k] += 1
            total.update(terms)
            rows.append({"playlist": title, "id": vid, "title": t, "date": info.get("upload_date", ""), "views": info.get("view_count", ""),
                         "has_captions": bool(text), "words": len(text.split()), "terms": terms,
                         "links": sorted(set(re.findall(r"https?://[^\s)]+", desc)))[:8]})
            log(f"      done: {len(terms)} terms, captions={'yes' if text else 'NO'}")
    with open(os.path.join(a.out, "videos.csv"), "w", newline="") as f:
        w = csv.writer(f); w.writerow(["playlist", "video_id", "title", "date", "views", "has_captions", "top_terms"])
        for r in rows:
            top = "; ".join(f"{k}:{v}" for k, v in sorted(r["terms"].items(), key=lambda x: -x[1])[:8])
            w.writerow([r["playlist"], r["id"], r["title"], r["date"], r["views"], r["has_captions"], top])
    with open(os.path.join(a.out, "report.md"), "w") as f:
        f.write(f"# Channel scan\n\nSource: {a.url}\nVideos read: {len(rows)} ({sum(r['has_captions'] for r in rows)} with captions)\n\n")
        f.write("## Tools and ideas by how many videos mention them\n\n| Term | Videos | Total mentions |\n|---|---|---|\n")
        for k, n in byvideo.most_common(40): f.write(f"| {k} | {n} | {total[k]} |\n")
        f.write("\n## Videos\n\n")
        for r in rows:
            top = ", ".join(f"{k} ({v})" for k, v in sorted(r["terms"].items(), key=lambda x: -x[1])[:6])
            f.write(f"- **{r['title']}** [{r['playlist']}] https://youtu.be/{r['id']}\n  - {top or 'no terms found'}\n")
    log(f"finished. wrote {a.out}/report.md and videos.csv")

if __name__ == "__main__":
    main()
