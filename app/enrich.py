"""Shared TMDB matching and metadata for the notebook, snapshot and uploads."""

import os
import re
import unicodedata
from difflib import SequenceMatcher
from functools import lru_cache

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry


def get(path: str, **params) -> dict:
    retry = Retry(total=2, backoff_factor=0.5, status_forcelist=[429, 500, 502, 503, 504],
                  retry_after_max=10)
    with requests.Session() as session:
        session.mount("https://", HTTPAdapter(max_retries=retry))
        token = os.environ["TMDB_READ_ACCESS_TOKEN"]
        response = session.get("https://api.themoviedb.org/3/" + path,
                               headers={"Authorization": f"Bearer {token}"},
                               params=params, timeout=(4, 10))
        response.raise_for_status()
        return response.json()


def normalize(title: str) -> str:
    text = unicodedata.normalize("NFKD", title.casefold().replace("&", " and "))
    text = "".join(c for c in text if not unicodedata.combining(c) and c not in "'’")
    return re.sub(r"[\W_]+", " ", text).strip()


def similarity(query: str, titles: list[str]) -> float:
    best = 0.0
    for title in titles:
        name = normalize(title or "")
        if query == name:
            return 1.0
        if len(query) >= 6 and len(name) >= 6:
            best = max(best, SequenceMatcher(None, query, name, autojunk=False).ratio())
    return best


def search(title: str, year: int, kind: str) -> tuple[int | None, str]:
    """Compare distinct IDs within one media type. Never rank a missing date."""
    query = normalize(title)
    field = "title" if kind == "movie" else "name"
    date = "release_date" if kind == "movie" else "first_air_date"
    year_filter = "year" if kind == "movie" else "first_air_date_year"
    candidates = {}

    def collect(target: int) -> None:
        for page in range(1, 4):
            result = get(f"search/{kind}", query=title, page=page, **{year_filter: target})
            for item in result["results"]:
                ident = item["id"]
                released = (item.get(date) or "")[:4]
                if ident in candidates or not released.isdecimal():
                    continue
                distance = abs(int(released) - year)
                if distance > 1:
                    continue
                score = similarity(query, [item.get(field), item.get("original_" + field)])
                candidates[ident] = [score, distance, item.get("vote_count") or 0]
            if page >= result["total_pages"]:
                break

    collect(year)
    if not any(score == 1 and diff == 0 for score, diff, _ in candidates.values()):
        collect(year - 1)
        collect(year + 1)

    # Search results omit aliases. Bound extra requests to the closest titles.
    if not any(score == 1 and diff == 0 for score, diff, _ in candidates.values()):
        shortlist = sorted(candidates, key=lambda i: (-candidates[i][0], candidates[i][1]))
        for ident in shortlist[:3]:
            if candidates[ident][0] == 1:
                continue
            aliases = get(f"{kind}/{ident}/alternative_titles")
            names = [a["title"] for a in aliases.get("titles", aliases.get("results", []))]
            candidates[ident][0] = max(candidates[ident][0], similarity(query, names))

    # A festival premiere can precede the main release (Letterboxd's year).
    exact = [i for i, (score, _, _) in candidates.items() if score == 1]
    if kind == "movie" and len(exact) > 1:
        nearby = [i for i in exact if candidates[i][1] == 1]
        for ident in nearby[:3]:
            dates = get(f"movie/{ident}/release_dates")
            if any(event["type"] == 1 and event["release_date"][:4] == str(year)
                   for region in dates["results"] for event in region["release_dates"]):
                candidates[ident][1] = 0

    ranked = sorted(candidates, key=lambda i: (-candidates[i][0], candidates[i][1], -candidates[i][2]))
    if not ranked or candidates[ranked[0]][0] < 0.94:
        return None, f"no confident {kind} title within one year"
    best = ranked[0]
    score, distance, votes = candidates[best]
    for other in ranked[1:]:
        runner, delta, count = candidates[other]
        if score == runner:
            if distance < delta:
                continue
            # Only a decisive vote lead may separate identical title/year scores.
            if score == 1 and votes >= 100 and votes >= 5 * max(1, count):
                continue
            return None, f"ambiguous {kind} IDs {best} and {other}"
        if score - runner < 0.04:
            return None, f"similar {kind} titles {best} and {other}"
    return best, ""


def match(title: str, year: int | None) -> dict:
    if not year or not normalize(title):
        return {"id": None, "media_type": None, "reason": "missing title or year"}
    reasons = []
    for kind in ("movie", "tv"):
        ident, reason = search(title, year, kind)
        if ident:
            return {"id": ident, "media_type": kind, "reason": ""}
        reasons.append(reason)
    return {"id": None, "media_type": None, "reason": "; ".join(reasons)}


def names(items: list[dict]) -> list[str]:
    return list(dict.fromkeys(person["name"] for person in items))


def movie_amount(kind: str | None, value: int | None) -> int | None:
    if kind == "movie" and value is not None and value > 0:
        return value
    return None


def metadata(kind: str | None, item: dict) -> dict:
    runtime = item.get("runtime") or 0
    credits = item.get("credits", {})
    crew = credits.get("crew", [])
    countries = item.get("production_countries", [])
    directors = [p for p in crew if p.get("job") == "Director"]
    keywords = item.get("keywords", {})
    return {
        "genres": names(item.get("genres", [])),
        "countries": names(countries),
        "countryCodes": [c.get("iso_3166_1") for c in countries],
        "language": item.get("original_language"),
        "directors": names(item.get("created_by", []) if kind == "tv" else directors),
        "cast": names(credits.get("cast", [])[:5]),
        "writers": names([p for p in crew if p.get("department") == "Writing"]),
        "composers": names([p for p in crew if p.get("job") == "Original Music Composer"]),
        "keywords": names(keywords.get("keywords", keywords.get("results", []))),
        "runtime": runtime if kind == "movie" and runtime > 0 else None,
        "budget": movie_amount(kind, item.get("budget")),
        "revenue": movie_amount(kind, item.get("revenue")),
        "poster_path": item.get("poster_path"),
        "release_date": item.get("first_air_date" if kind == "tv" else "release_date"),
        "popularity": item.get("popularity"),
        "vote_average": item.get("vote_average") if item.get("vote_count") else None,
        "vote_count": item.get("vote_count"),
    }


def web_fields(kind: str | None, ident: int | None, info: dict) -> dict:
    keys = ("poster_path", "genres", "countries", "countryCodes", "language",
            "directors", "cast", "popularity")
    return {
        **{key: info[key] for key in keys},
        "media_type": kind,
        "tmdb_id": ident,
        "unmatched": ident is None,
        "budget": movie_amount(kind, info.get("budget")),
        "revenue": movie_amount(kind, info.get("revenue")),
        "runtime": info["runtime"] if kind == "movie" else None,
        "crowd": info["vote_average"] / 2 if info["vote_average"] is not None else None,
    }


@lru_cache(maxsize=128)
def details(kind: str, ident: int) -> dict:
    return get(f"{kind}/{ident}", append_to_response="credits,keywords")


@lru_cache(maxsize=4096)
def lookup(title: str, year: int) -> dict:
    result = match(title, year)
    kind, ident = result["media_type"], result["id"]
    item = details(kind, ident) if ident else {}
    return {**web_fields(kind, ident, metadata(kind, item)), "reason": result["reason"]}
