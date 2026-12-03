#!/usr/bin/env python3
"""Build news.xml (an RSS 2.0 feed) from news.json so people can follow the News page in a feed reader.

Runs in the daily "Refresh news" workflow right after fetch_news.py. Standard library only.
It only republishes the headline, link, source, date, short summary and topic tags that news.json already holds;
the stories belong to their publishers and every item links straight to the original.

    python3 scripts/build_feed.py            # writes news.xml in the repo root
"""
import json, os, sys
from datetime import datetime, timezone
from email.utils import format_datetime
from xml.sax.saxutils import escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://meldfunction.github.io/zpc/"
MAX_ITEMS = 60


def main():
    with open(os.path.join(ROOT, "news.json"), encoding="utf-8") as f:
        data = json.load(f)
    items = sorted(data.get("items", []), key=lambda i: i.get("d", ""), reverse=True)[:MAX_ITEMS]
    built = format_datetime(datetime.now(timezone.utc))
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel>',
           "<title>Zen Privacy Collective: privacy and security news</title>",
           f"<link>{SITE}#news</link>",
           "<description>Privacy and security headlines from newsrooms and watchdogs, sorted by what they mean for you. Each item links to the original story.</description>",
           "<language>en-us</language>",
           f"<lastBuildDate>{built}</lastBuildDate>",
           f'<atom:link href="{SITE}news.xml" rel="self" type="application/rss+xml"/>']
    for i in items:
        try:
            when = datetime.fromisoformat(i["d"].replace("Z", "+00:00"))
            pub = format_datetime(when)
        except Exception:
            pub = built
        out.append("<item>")
        out.append(f"<title>{escape(i.get('t', ''))}</title>")
        out.append(f"<link>{escape(i.get('u', ''))}</link>")
        out.append(f'<guid isPermaLink="true">{escape(i.get("u", ""))}</guid>')
        out.append(f"<pubDate>{pub}</pubDate>")
        out.append(f"<dc:creator>{escape(i.get('s', ''))}</dc:creator>")
        if i.get("x"):
            out.append(f"<description>{escape(i['x'])}</description>")
        for k in i.get("k", []) or []:
            out.append(f"<category>{escape(k)}</category>")
        out.append("</item>")
    out.append("</channel></rss>")
    with open(os.path.join(ROOT, "news.xml"), "w", encoding="utf-8") as f:
        f.write("\n".join(out) + "\n")
    print(f"news.xml: {len(items)} items")


if __name__ == "__main__":
    sys.exit(main())
