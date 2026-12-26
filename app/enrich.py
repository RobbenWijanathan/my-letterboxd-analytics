"""Look up public movie metadata without storing a visitor's export."""

import os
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


@lru_cache(maxsize=4096)
def lookup(title: str, year: int) -> dict:
    for years in [[year], [year - 1, year + 1]]:
        ids = set()
        for candidate in years:
            page = get("search/movie", query=title, year=candidate)
            if page["total_pages"] > 1:
                return {"unmatched": True}
            for movie in page["results"]:
                names = [movie["title"].casefold(), movie["original_title"].casefold()]
                if title.casefold() in names:
                    ids.add(movie["id"])
        if len(ids) > 1:
            return {"unmatched": True}
        if ids:
            return details(ids.pop())
    return {"unmatched": True}


@lru_cache(maxsize=4096)
def details(movie_id: int) -> dict:
    movie = get(f"movie/{movie_id}", append_to_response="credits")
    credits = movie["credits"]
    return {
        "unmatched": False,
        "poster_path": movie.get("poster_path"),
        "genres": [item["name"] for item in movie["genres"]],
        "countries": [item["name"] for item in movie["production_countries"]],
        "countryCodes": [item.get("iso_3166_1") for item in movie["production_countries"]],
        "language": movie.get("original_language"),
        "runtime": movie.get("runtime") or None,
        "popularity": movie.get("popularity"),
        "directors": [person["name"] for person in credits["crew"] if person["job"] == "Director"],
        "cast": [person["name"] for person in credits["cast"][:5]],
        "crowd": movie["vote_average"] / 2 if movie.get("vote_count") else None,
    }
