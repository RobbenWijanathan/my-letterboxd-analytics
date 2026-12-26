"""Build the public snapshot from a completed analysis, entirely offline."""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
POSTERS = json.loads((ROOT / "app/static/posters.json").read_text(encoding="utf-8"))
URI = "Letterboxd URI"


def rows(path: Path) -> list[dict]:
    with path.open(encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file))


def film_record(row: dict, cache: Path) -> dict:
    movie_id = row["tmdb_id"]
    poster = row.get("poster_path")
    countries = json.loads(row["countries"])
    codes = {}
    if movie_id.isdecimal():
        path = cache / f"movie_{movie_id}.json"
        if path.exists():
            movie = json.loads(path.read_text(encoding="utf-8"))
            poster = poster or movie.get("poster_path")
            codes = {c["name"]: c["iso_3166_1"] for c in movie.get("production_countries", [])}

    return {
        "title": row["Name"],
        "year": int(row["Year"]) if row["Year"] else None,
        "poster_path": poster or POSTERS.get(f"{row['Name']} ({row['Year']})"),
        "genres": json.loads(row["genres"]),
        "directors": json.loads(row["directors"]),
        "cast": json.loads(row["cast"]),
        "countries": countries,
        "countryCodes": [codes.get(name) for name in countries],
        "language": row["language"],
        "runtime": float(row["runtime"]) if row["runtime"] else None,
        "popularity": float(row["popularity"]) if row.get("popularity") else None,
        "watchedDate": row.get("Watched Date") or None,
        "crowd": float(row["vote_average"]) / 2 if row["vote_average"] else None,
        "unmatched": not movie_id,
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
        film = film_record(row, root / "data/cache")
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
