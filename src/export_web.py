"""Refresh TMDB metadata and build the public snapshot from cleaned tables."""

import csv
import json
from pathlib import Path

from app.enrich import web_fields
from .enrichment import LISTS, URI, enrich

ROOT = Path(__file__).resolve().parents[1]


def rows(path: Path) -> list[dict]:
    with path.open(encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file))


def write_table(path: Path, fields: list[str], records: list[dict]) -> None:
    temp = path.with_suffix(".tmp")
    with temp.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(records)
    temp.replace(path)


def refresh_tables(data: Path) -> None:
    folder = data / "processed"
    films = rows(folder / "films.csv")
    ratings = rows(folder / "ratings.csv")
    queue = rows(folder / "watchlist.csv")
    if not films or not ratings:
        raise ValueError("No films or ratings found.")
    by_link = {film[URI]: film for film in films}
    if any(row[URI] not in by_link for row in ratings + queue):
        raise ValueError("Films, ratings and watchlist are out of sync.")

    for film, info in zip(films, enrich(films, data)):
        for key in LISTS:
            info[key] = json.dumps(info[key])
        film.update(info)
    for row in ratings + queue:
        row.update(by_link[row[URI]])
    for row in ratings:
        average = row["vote_average"]
        row["gap"] = float(row["Rating"]) - average / 2 if average is not None else None

    missing = [film for film in films if not film["tmdb_id"]]
    fields = list(films[0])
    write_table(folder / "films.csv", fields, films)
    write_table(folder / "ratings.csv", list(ratings[0]), ratings)
    write_table(folder / "watchlist.csv", fields, queue)
    write_table(folder / "unmatched.csv", ["Name", "Year", URI, "tmdb_id", "media_type", "reason"], missing)


def film_record(row: dict) -> dict:
    ident = int(row["tmdb_id"]) if row["tmdb_id"] else None
    info = dict(row)
    for key in LISTS:
        info[key] = json.loads(row.get(key) or "[]")
    for key in ["runtime", "popularity", "vote_average"]:
        info[key] = float(row[key]) if row.get(key) else None
    for key in ["budget", "revenue"]:
        info[key] = int(float(row[key])) if row.get(key) else None
    info["poster_path"] = row.get("poster_path") or None
    return {
        **web_fields(row.get("media_type") or None, ident, info),
        "title": row["Name"],
        "letterboxdUrl": row[URI],
        "year": int(row["Year"]) if row["Year"] else None,
        "watchedDate": row.get("Watched Date") or None,
        "reason": row.get("reason", ""),
    }


def build_snapshot(root: Path) -> dict:
    data = root / "data/processed"
    ratings = {r[URI]: float(r["Rating"]) for r in rows(data / "ratings.csv")}
    watchlist = {r[URI] for r in rows(data / "watchlist.csv")}
    if not ratings:
        raise ValueError("No ratings found.")

    watched_file = root / "data/raw/watched.csv"
    watched = {r[URI] for r in rows(watched_file)} if watched_file.exists() else None
    films = {}
    for row in rows(data / "films.csv"):
        link = row[URI]
        film = film_record(row)
        film["rating"] = ratings.get(link)
        film["watchlist"] = link in watchlist
        film["watched"] = bool(link in ratings or film["watchedDate"] or
                               (link in watched if watched is not None else link not in watchlist))
        films[link] = film
    if (ratings.keys() | watchlist) - films.keys():
        raise ValueError("Films, ratings and watchlist are out of sync.")

    diary = []
    titles = {}
    for row in rows(data / "diary.csv"):
        if row["Watched Date"]:
            event = {"date": row["Watched Date"], "rewatch": row["Rewatch"] == "True"}
            if row.get("Name"):
                key = (row["Name"], row["Year"])
                event["film"] = titles.setdefault(key, len(titles))
            diary.append(event)

    return {"films": list(films.values()), "diary": diary}


def export(root: Path) -> None:
    refresh_tables(root / "data")
    snapshot = build_snapshot(root)
    path = root / "app/static/films.json"
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(snapshot, allow_nan=False), encoding="utf-8")
    temp.replace(path)
    print(f"Exported {len(snapshot['films'])} films to {path}")


if __name__ == "__main__":
    try:
        export(ROOT)
    except (OSError, ValueError, KeyError) as error:
        raise SystemExit(f"{error}\nRun notebooks/analysis.ipynb, then python -m src.export_web.") from None
