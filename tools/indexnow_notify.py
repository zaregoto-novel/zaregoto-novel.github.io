"""Notify IndexNow of changed public sitemap URLs after Pages publication."""
import argparse
import json
import os
import subprocess
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlsplit

HOST = "zaregoto-novel.github.io"
BASE = "https://" + HOST
KEY = "5d6c4e2d6ad36d805f8b7b30638710f8"
KEY_URL = BASE + "/" + KEY + ".txt"
ENDPOINT = "https://api.indexnow.org/indexnow"
ROOT = Path(__file__).resolve().parent.parent

def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)

def public_urls(raw):
    root = ET.fromstring(raw)
    result = {}
    for loc in root.findall("{http://www.sitemaps.org/schemas/sitemap/0.9}url/{http://www.sitemaps.org/schemas/sitemap/0.9}loc"):
        url = (loc.text or "").strip()
        parsed = urlsplit(url)
        if parsed.scheme != "https" or parsed.netloc != HOST or parsed.query or parsed.fragment:
            continue
        path = parsed.path.lstrip("/") or "index.html"
        if "/" in path or not path.endswith(".html") or path.startswith(("owner-", "moderation", "members")):
            continue
        result[path] = url
    return result

def collect(before, all_pages):
    current = public_urls((ROOT / "sitemap.xml").read_bytes())
    if all_pages or not before or set(before) == {"0"}:
        return current, set(current)
    old = public_urls(git("show", before + ":sitemap.xml"))
    changed = set(git("diff", "--name-only", "--no-renames", "-z", before, "HEAD").decode().split("\0"))
    all_urls = old | current
    selected = (changed & all_urls.keys()) | (old.keys() ^ current.keys())
    return {p: all_urls[p] for p in selected}, set(current)

def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "Zaregoto-IndexNow/1.0", "Cache-Control": "no-cache"})
    with urllib.request.urlopen(request, timeout=15) as response:
        return response.read()

def ready(urls, current, all_pages):
    if fetch(KEY_URL).decode("utf-8").strip() != KEY:
        return False
    if all_pages:
        return public_urls(fetch(BASE + "/sitemap.xml")) == public_urls((ROOT / "sitemap.xml").read_bytes())
    for path, url in urls.items():
        if path in current:
            if fetch(url) != (ROOT / path).read_bytes():
                return False
        else:
            try:
                fetch(url)
            except urllib.error.HTTPError as error:
                if error.code in (404, 410):
                    continue
                raise
            return False
    return True

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--before", default="")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    urls, current = collect(args.before, args.all)
    if not urls:
        print("No changed public URLs.")
        return
    print("URLs:", *sorted(urls.values()), sep="\n")
    if args.dry_run:
        return
    # Wait for deployment. Never submit changed pages still serving the old HTML.
    for attempt in range(12):
        try:
            if ready(urls, current, args.all):
                break
        except (OSError, ValueError, ET.ParseError) as error:
            print("Waiting for Pages:", str(error))
        time.sleep(20)
    else:
        raise SystemExit("Public deployment not verified; use manual run after deployment.")
    data = json.dumps({"host": HOST, "key": KEY, "keyLocation": KEY_URL, "urlList": sorted(urls.values())}).encode()
    request = urllib.request.Request(ENDPOINT, data=data, headers={"Content-Type": "application/json; charset=utf-8", "User-Agent": "Zaregoto-IndexNow/1.0"}, method="POST")
    with urllib.request.urlopen(request, timeout=30) as response:
        if response.status not in (200, 202):
            raise SystemExit("Unexpected IndexNow status: " + str(response.status))
        print("IndexNow accepted notification:", response.status, "URLs:", len(urls))

if __name__ == "__main__":
    main()
