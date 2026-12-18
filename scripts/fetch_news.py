#!/usr/bin/env python3
"""Free hourly Steelers news collector (standard library only).
Reads public RSS/Atom feeds, keeps Steelers-related items, labels them, and writes data/news.json.
Run by .github/workflows/news.yml. To add a feed, append to FEEDS."""
import hashlib, json, re, sys, urllib.request, xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "news.json"
FEEDS = [
    ("Google News — Steelers", "https://news.google.com/rss/search?q=Pittsburgh+Steelers+when:2d&hl=en-US&gl=US&ceid=US:en"),
    ("ESPN NFL", "https://www.espn.com/espn/rss/nfl/news"),
    ("Pro Football Talk", "https://profootballtalk.nbcsports.com/feed/"),
    ("CBS Sports NFL", "https://www.cbssports.com/rss/headlines/nfl/"),
]
KEYWORDS = re.compile(r"steelers|pittsburgh|heinz field|acrisure|tomlin|t\.j\. watt|\bwatt\b", re.I)
OFFICIAL = re.compile(r"steelers\.com|nfl\.com|espn\.com|apnews\.com", re.I)
RUMOR = re.compile(r"rumor|speculat|could|might|exploring|interest(ed)? in|linked to|sources? (say|told)|reportedly|expected to|eyeing|considering", re.I)
CATS = [
    ("Injuries", r"injur|out for|questionable|doubtful|\bIR\b|hamstring|concussion|ruled out|inactive|status"),
    ("Transactions", r"sign|released|waive|trade[sd]?\b|extension|contract|practice squad|activated|placed on|cut\b|re-sign"),
    ("Trade Rumors", r"trade (rumor|talk|market)|trade for|trade target|shopping"),
    ("Coaching", r"coach|coordinator|tomlin|staff|play-?caller|hire|fired"),
    ("Game Day", r"game day|preview|prediction|odds|kickoff|week \d+|inactives|how to watch|score|final|recap"),
    ("Players", r"quarterback|receiver|linebacker|rookie|draft pick|player|watt|pickens|fields|wilson"),
]
HIGH = re.compile(r"breaking|official|announce|sign(s|ed)?\b|agrees to|traded|released|placed on|out for the season|fired|hired", re.I)

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Standard412-NewsBot/1.0 (+personal use)"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read()

def strip(s):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", s or "")).strip()

def parse(feed_name, xml_bytes):
    root = ET.fromstring(xml_bytes)
    ns = {"a": "http://www.w3.org/2005/Atom"}
    for it in list(root.iter("item")) + list(root.iter("{http://www.w3.org/2005/Atom}entry")):
        def g(tag):
            e = it.find(tag)
            if e is None: e = it.find("a:" + tag, ns)
            return e
        title = strip(g("title").text) if g("title") is not None else ""
        link_el = g("link")
        link = (link_el.text or link_el.get("href") or "").strip() if link_el is not None else ""
        desc = strip((g("description").text if g("description") is not None else "") or (g("summary").text if g("summary") is not None else ""))
        src_el = it.find("source")
        source = strip(src_el.text) if src_el is not None and src_el.text else feed_name
        date_el = next((e for e in (g("pubDate"), g("published"), g("updated")) if e is not None), None)
        try:
            t = parsedate_to_datetime(date_el.text) if date_el is not None and "," in (date_el.text or "") else datetime.fromisoformat(date_el.text.replace("Z", "+00:00"))
            if t.tzinfo is None: t = t.replace(tzinfo=timezone.utc)
        except Exception:
            t = datetime.now(timezone.utc)
        yield title, link, desc[:280], source, t

def classify(title, desc, link, source):
    text = f"{title} {desc}"
    cat = "NFL News"
    for name, pat in CATS:
        if re.search(pat, text, re.I): cat = name; break
    if re.search(r"\bbreaking\b", title, re.I): cat = "Breaking News"
    if RUMOR.search(title): ver = "Rumor"
    elif OFFICIAL.search(link) or re.search(r"steelers\.com|nfl\.com|associated press|^ap\b", source, re.I): ver = "Official"
    else: ver = "Reported"
    imp = "high" if (HIGH.search(title) and ver != "Rumor") else ("med" if cat in ("Injuries", "Transactions", "Coaching") else "low")
    return cat, ver, imp

def main():
    old = {}
    if OUT.exists():
        try: old = {i["id"]: i for i in json.loads(OUT.read_text()).get("items", [])}
        except Exception: pass
    errors = []
    for name, url in FEEDS:
        try:
            for title, link, desc, source, t in parse(name, fetch(url)):
                if not title or not KEYWORDS.search(title + " " + desc): continue
                if name.startswith("Google") is False and not KEYWORDS.search(title) and "steelers" not in desc.lower(): continue
                id_ = hashlib.sha1((link or title).encode()).hexdigest()[:12]
                if id_ in old: continue
                cat, ver, imp = classify(title, desc, link, source)
                old[id_] = {"id": id_, "title": title, "summary": desc, "source": source, "url": link, "time": t.isoformat(), "cat": cat, "verification": ver, "importance": imp}
        except Exception as e:
            errors.append(f"{name}: {e}")
    items = sorted(old.values(), key=lambda i: i["time"], reverse=True)[:200]
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps({"updated": datetime.now(timezone.utc).isoformat(), "errors": errors, "items": items}, indent=1))
    print(f"{len(items)} items, {len(errors)} feed errors")
    for e in errors: print("  ", e, file=sys.stderr)
    if len(errors) == len(FEEDS): sys.exit(1)

if __name__ == "__main__":
    main()
