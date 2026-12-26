"""Local enrichment for the notebook and the snapshot refresh command."""

import csv
import json
from pathlib import Path

from app.enrich import details, match, metadata

URI = "Letterboxd URI"
LISTS = ("genres", "countries", "countryCodes", "directors", "cast", "writers", "composers", "keywords")
VERSION = 2


def read_overrides(path: Path) -> dict:
    fixes = {}
    if not path.exists():
        return fixes
    with path.open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            link = (row.get("letterboxd_uri") or "").strip()
            kind = (row.get("media_type") or "").strip().lower()
            ident = (row.get("tmdb_id") or "").strip()
            if not link or link in fixes or kind not in ("movie", "tv") or not ident.isdecimal() or int(ident) < 1:
                raise ValueError(f"Invalid or duplicate override: {link}")
            fixes[link] = {"id": int(ident), "media_type": kind, "reason": ""}
    return fixes


def save_json(path: Path, data: dict) -> None:
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(data, indent=2, allow_nan=False), encoding="utf-8")
    temp.replace(path)


def enrich(records: list[dict], data: Path) -> list[dict]:
    cache = data / "cache"
    cache.mkdir(parents=True, exist_ok=True)
    fixes = read_overrides(data / "overrides.csv")
    path = cache / "matches.json"
    matches = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    output = []
    for row in records:
        link, title = row[URI], row["Name"]
        year = int(row["Year"]) if row["Year"] else None
        result = fixes.get(link)
        if result is None:
            result = matches.get(link, {})
            # Legacy successes are movies. Retry legacy failures once.
            changed = result.get("query", [title, year]) != [title, year]
            if changed or (not result.get("id") and result.get("version") != VERSION):
                result = match(title, year)
                matches[link] = dict(result, version=VERSION, query=[title, year])
                save_json(path, matches)
        ident = result["id"]
        kind = result.get("media_type", "movie") if ident else None
        item = {}
        if ident:
            detail = cache / f"{kind}_{ident}.json"
            if not detail.exists():
                save_json(detail, details(kind, ident))
            item = json.loads(detail.read_text(encoding="utf-8"))
        output.append({"tmdb_id": ident, "media_type": kind, "reason": result["reason"],
                       **metadata(kind, item)})
    return output
