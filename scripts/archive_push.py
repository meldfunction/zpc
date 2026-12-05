#!/usr/bin/env python3
"""Send today's stories (news.json and news-es.json) to the news archive Worker, which keeps them for one year.

Runs in the daily "Refresh news" workflow after fetch_news.py. Standard library only.
Needs two settings; with either missing it does nothing and exits 0, so the daily job never breaks:
    ARCHIVE_URL     e.g. https://zpc-news-archive.<account>.workers.dev
    INGEST_TOKEN    the same secret the Worker holds (npx wrangler secret put INGEST_TOKEN)
"""
import json, os, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BATCH = 500


def post(url, token, items):
    req = urllib.request.Request(url.rstrip("/") + "/api/ingest", data=json.dumps({"items": items}).encode(),
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer " + token, "User-Agent": "ZPC-news-archive/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def main():
    url, token = os.environ.get("ARCHIVE_URL", ""), os.environ.get("INGEST_TOKEN", "")
    if not url or not token:
        print("archive: ARCHIVE_URL or INGEST_TOKEN not set, skipping", file=sys.stderr)
        return 0
    added = 0
    for name in ("news.json", "news-es.json"):
        try:
            items = json.load(open(os.path.join(ROOT, name), encoding="utf-8")).get("items", [])
        except (OSError, ValueError):
            continue
        for n in range(0, len(items), BATCH):
            res = post(url, token, items[n:n + BATCH])
            added += res.get("added", 0)
    print(f"archive: {added} new stories", file=sys.stderr)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as e:  # a failed archive run must not stop the news refresh
        print(f"archive: failed ({type(e).__name__}), news refresh continues", file=sys.stderr)
        sys.exit(0)
