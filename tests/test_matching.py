"""Shared movie and series matching with simulated TMDB responses."""

import json

import pytest

from app.enrich import details, lookup, match, normalize
from src.enrichment import URI, enrich


@pytest.fixture(autouse=True)
def reset_cache():
    lookup.cache_clear()
    details.cache_clear()


@pytest.mark.parametrize("title,year,ident", [
    ("Gladiator", 2000, 98),
    ("Arrival", 2016, 329865),
    ("Companion", 2025, 1084199),
    ("Taxi Driver", 1976, 103),
    ("Her", 2013, 152601),
    ("Up", 2009, 14160),
    ("Dune", 2021, 438631),
    ("Barbie", 2023, 346698),
    ("Soul", 2020, 508442),
    ("Once Upon a Time... in Hollywood", 2019, 466272),
    ("Mission: Impossible \u2013 Dead Reckoning", 2023, 575264),
])
def test_movie_on_second_page(monkeypatch, title, year, ident):
    def get(path, **params):
        if path == f"movie/{ident}/alternative_titles":
            return {"titles": [{"title": "Mission Impossible - Dead Reckoning"}]}
        if path.endswith("/alternative_titles"):
            return {"titles": []}
        assert path == "search/movie" and params["page"] <= 3
        item = {"id": 1, "title": title + " Returns", "release_date": str(year), "vote_count": 99999}
        if params["page"] == 2:
            item.update(id=ident, title=title.replace("...", ""), vote_count=50)
            if title.startswith("Mission"):
                item["title"] += " Part One"
            if title == "Arrival":
                item.update(title="Premier Contact", original_title="Arrival")
        return {"results": [item], "total_pages": 9}

    monkeypatch.setattr("app.enrich.get", get)
    assert match(title, year) == {"id": ident, "media_type": "movie", "reason": ""}


@pytest.mark.parametrize("title,year,ident", [
    ("The Penguin", 2024, 194764),
    ("The Queen's Gambit", 2020, 87739),
])
def test_series(monkeypatch, title, year, ident):
    def get(path, **params):
        if path == "search/movie":
            return {"results": [], "total_pages": 0}
        if path == "search/tv":
            result = {"name": title, "first_air_date": str(year), "id": ident}
            return {"results": [result], "total_pages": 1}
        assert path == f"tv/{ident}"
        return {"created_by": [{"name": "Creator"}], "runtime": 60, "poster_path": "/tv.jpg"}

    monkeypatch.setattr("app.enrich.get", get)
    film = lookup(title, year)
    assert (film["media_type"], film["tmdb_id"]) == ("tv", ident)
    assert film["directors"] == ["Creator"] and film["runtime"] is None
    assert film["poster_path"] == "/tv.jpg"


def test_normalize():
    assert normalize("Caf\u00e9 & Co\u2026 \u2014 It\u2019s Me!") == normalize("Cafe and Co - It's Me")


@pytest.mark.parametrize("other_year,votes,premiere,winner", [
    (2021, 10000, False, 1),
    (2021, 10000, True, 2),
    (2020, 110, False, None),
    (2020, 10000, False, 2),
])
def test_year_and_vote_ties(monkeypatch, other_year, votes, premiere, winner):
    def get(path, **params):
        if path.endswith("/release_dates"):
            dates = [{"type": 1, "release_date": "2020-09-01"}] if premiere else []
            return {"results": [{"release_dates": dates}]}
        items = [{"title": "Example", "id": 1, "release_date": "2020", "vote_count": 100},
                 {"title": "Example", "id": 2, "release_date": str(other_year), "vote_count": votes}]
        return {"total_pages": 1, "results": items if path == "search/movie" else []}

    monkeypatch.setattr("app.enrich.get", get)
    assert match("Example", 2020)["id"] == winner


def test_cache_migration_and_override(tmp_path, monkeypatch):
    cache = tmp_path / "cache"
    cache.mkdir()
    (cache / "matches.json").write_text(json.dumps({
        "one": {"id": 7, "reason": ""}, "two": {"id": None, "reason": "old miss"},
        "three": {"id": 7, "reason": ""},
    }))
    (cache / "movie_7.json").write_text('{"runtime": 110}')
    (tmp_path / "overrides.csv").write_text("letterboxd_uri,tmdb_id,media_type\nthree,7,tv\n")
    calls = []

    def get(path, **params):
        calls.append(path)
        if path == "tv/7":
            return {"poster_path": "/series.jpg"}
        assert params["query"] == "two"
        return {"total_pages": 0, "results": []}

    monkeypatch.setattr("app.enrich.get", get)
    rows = [{URI: link, "Name": link, "Year": 2020} for link in ["one", "two", "three"]]
    first = enrich(rows, tmp_path)
    assert first[0]["runtime"] == 110 and first[0]["media_type"] == "movie"
    assert "no confident" in first[1]["reason"]
    assert first[2]["poster_path"] == "/series.jpg" and first[2]["media_type"] == "tv"
    assert "search/movie" in calls and "tv/7" in calls
    calls.clear()
    assert enrich(rows, tmp_path) == first and not calls
