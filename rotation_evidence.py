"""Map public Spotify track IDs to a single supported album on the shelf.

The old pressing catalogue and the newer import log are the same sources
used by loadShelfCredits in refresh.js. Return only public release metadata.
No listening history, prices or play totals are used.

A link means the recording belongs to an album based on an owned pressing
and its tracklist. It cannot show which edition was played, a complete
album listen or any physical plays. Missing catalogues, compilations,
conflicting releases and unverified versions yield no cross-album link.
"""
import csv
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

CATALOGUE = Path(__file__).with_name("discogs-values.csv")
NON_ALBUM = re.compile(r"\b(comp|compilation|ep|single|smplr|sampler|mixed|dj mix)\b", re.I)
COLLECTION = re.compile(r"\b(greatest hits|best of|anthology|compilation|definitive collection)\b", re.I)
VERSION = re.compile(r"\b(remix(?:ed|es)?|mix|edit|dub|live|demo|acoustic|instrumental|version|rework|reprise|alternate|extended)\b", re.I)


def _text(value):
    # Punctuation, case and accents may differ. Keep bracketed version words.
    raw = unicodedata.normalize("NFKD", str(value or "")).casefold()
    return " ".join(re.findall(r"[^\W_]+", "".join(c for c in raw if not unicodedata.combining(c))))


def _artist(value):
    name = re.sub(r"\s+\(\d+\)$", "", value.strip())
    return _text(re.sub(r"^(.+), The$", r"The \1", name, flags=re.I))


def _catalogue(vinyl):
    if CATALOGUE.is_file():
        with CATALOGUE.open(encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                yield (row["release_id"], row["artist"], row["title"], row["year"],
                       row["format"], [])
    for v in vinyl:
        yield (str(v["did"]), v["a"], v["al"], v.get("r"), v.get("format", ""), v.get("tracks", []))


def joins(data, notes, vinyl):
    """Return {sid: [credited artist, title, year, pressing ID]} without mutating data."""
    editions = {}
    ambiguous = set()
    explicit = defaultdict(set)
    for did, artist, album, year, fmt, refs in _catalogue(vinyl):
        note = notes.get("notes", {}).get(notes.get("did", {}).get(did, "d" + did), {})
        if note.get("k") != "owned" or not did.isdigit() or not album or not artist:
            continue
        formats = fmt + ", " + (note.get("f") or "")
        if not re.search(r"\b(?:\d+x)?LP\b|\balbum\b", formats, re.I) or NON_ALBUM.search(formats):
            continue
        if _artist(artist) in {"various", "various artists", "unknown", "va"} or COLLECTION.search(album):
            continue
        titles = {_text(r[1]) for r in note.get("tl", []) if len(r) > 1 and r[1]}
        original = (note.get("o") or {}).get("y") or year
        date = int(original) if re.fullmatch(r"(19|20)\d\d", str(original)) and int(original) > 1900 else 0
        credit = [artist, album, date, did]
        if did in editions and editions[did][0] != credit:
            ambiguous.add(did)
        editions[did] = credit, titles
        for ref in refs:
            if ref.get("sid") and ref.get("t"):
                explicit[ref["sid"]].add((did, _text(ref["t"]), _artist(ref.get("a", "").split(";")[0])))

    candidates = defaultdict(set)
    tracks = defaultdict(set)
    supported = defaultdict(set)
    for row in data:
        sid = row.get("sid") or ""
        if not re.fullmatch(r"[A-Za-z0-9]{22}", sid):
            continue
        title = _text(row.get("t"))
        if not title:
            continue
        tracks[sid].add(title)
        performer = _artist(row.get("a", "").split(";")[0])
        keys = {str(row.get("did") or "")}
        linked = notes.get("sid", {}).get(sid, "")
        if linked.startswith("d"):
            keys.add(linked[1:])
        refs = {did for did, song, who in explicit.get(sid, ()) if title == song and who == performer}
        for did in keys | refs:
            if did not in editions or did in ambiguous:
                continue
            credit, titles = editions[did]
            same_artist = performer == _artist(credit[0].split(";")[0])
            if not (same_artist or did in refs):
                continue
            # Match the complete song title before moving anything across
            # releases. A shared Discogs ID alone also catches loose remixes.
            if title in titles or (did in refs and not titles):
                supported[sid].add(title)
                candidates[sid].add(did)
            elif same_artist and _text(row.get("al")) == _text(credit[1]) and not VERSION.search(title):
                # Already on this album. Allow a title spelling discrepancy
                # on a matching artist/album row, e.g. Grupo Magnético.
                supported[sid].add(title)
                candidates[sid].add(did)

    # A conflicting recording (e.g. an edit and the original sharing one ID)
    # or two qualifying albums is unresolved. Let the ordinary archive stand.
    return {sid: editions[next(iter(dids))][0] for sid, dids in candidates.items()
            if len(dids) == 1 and tracks[sid] == supported[sid]}
