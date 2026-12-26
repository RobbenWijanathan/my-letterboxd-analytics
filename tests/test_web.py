"""Check the public report and film lookup without contacting TMDB."""

import json
from html import unescape
from unittest.mock import Mock

import pytest
import requests

from app import app, requests_by_ip
from app.enrich import details, lookup, metadata
from src.export_web import export


def test_export(tmp_path, monkeypatch):
    def fake_get(path, **params):
        if path == "movie/7":
            return {"genres": [{"name": "Drama"}], "poster_path": "/abc.jpg", "runtime": 100,
                    "budget": 0, "revenue": 8200000,
                    "original_language": "en", "popularity": 42, "vote_count": 10, "vote_average": 8}
        return {"total_pages": 0, "results": []}

    details.cache_clear()
    monkeypatch.setattr("app.enrich.get", fake_get)
    data = tmp_path / "data/processed"
    static = tmp_path / "app/static"
    for folder in [data, static]:
        folder.mkdir(parents=True)

    (tmp_path / "data/overrides.csv").write_text("letterboxd_uri,tmdb_id,media_type\none,7,movie\n")
    (data / "films.csv").write_text(
        "Letterboxd URI,Name,Year,Watched Date\n"
        "one,Example,2020,2024-02-02\n"
        "two,Other,2018,\n"
        "three,Unrated,2022,\n"
    )
    (data / "ratings.csv").write_text("Letterboxd URI,Rating\none,4.5\n")
    (data / "watchlist.csv").write_text("Letterboxd URI\ntwo\n")
    (data / "diary.csv").write_text("Watched Date,Rewatch,Tags\n2024-02-02,True,private\n")

    export(tmp_path)
    result = json.loads((static / "films.json").read_text())
    rated, queued, unrated = result["films"]
    assert rated["watchedDate"] == "2024-02-02" and rated["popularity"] == 42
    assert unrated["watched"] and unrated["rating"] is None
    assert queued["poster_path"] is None
    assert not queued["watched"]
    assert rated["poster_path"] == "/abc.jpg"
    assert rated["media_type"] == "movie" and rated["tmdb_id"] == 7
    assert rated["budget"] is None and rated["revenue"] == 8200000
    assert queued["budget"] is None and queued["revenue"] is None
    assert rated["genres"] == ["Drama"]
    assert rated["crowd"] == 4 and rated["rating"] == 4.5
    assert queued["unmatched"] and queued["watchlist"]
    assert result["diary"] == [{"date": "2024-02-02", "rewatch": True}]
    assert set(result) == {"films", "diary"}
    assert all("prediction" not in film and "validation" not in film for film in result["films"])


def test_export_rejects_missing_watchlist_film(tmp_path):
    data = tmp_path / "data/processed"
    data.mkdir(parents=True)
    (data / "ratings.csv").write_text("Letterboxd URI,Rating\none,4\n")
    (data / "watchlist.csv").write_text("Letterboxd URI\ntwo\n")
    (data / "films.csv").write_text("Letterboxd URI,Name,Year,tmdb_id,media_type,genres,directors,cast,countries,language,runtime,vote_average\none,Example,2020,,,[],[],[],[],,,\n")
    with pytest.raises(ValueError, match="out of sync"):
        export(tmp_path)


def test_missing_inputs_stop_export(tmp_path):
    with pytest.raises(FileNotFoundError):
        export(tmp_path)
    assert not (tmp_path / "app/static/films.json").exists()


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("TMDB_READ_ACCESS_TOKEN", "test-only")
    requests_by_ip.clear()
    lookup.cache_clear()
    details.cache_clear()
    return app.test_client()


batch = [{"title": "Example", "year": 2020}]


def test_page_roles(client):
    home = client.get("/").get_data(as_text=True)
    dev = client.get("/dev").get_data(as_text=True)
    assert 'id="file"' in home and 'id="recommendations"' not in home
    assert 'id="recommendations"' in dev and 'id="file"' not in dev
    assert 'href="#recommendations"' in dev and "Coming soon" in dev
    assert "Share Your Stats" in home and "Share Dev's Stats" in unescape(dev)
    for html in (home, dev):
        assert html.count('id="floating-share"') == 1
        assert "Download images" not in html
        assert html.count('id="images"') == 1
        assert 'jszip.min.js' in html and 'id="image-group"' in html
    assert client.get("/analyze").location == "/"


def test_match_nearby_year_and_cache(client, monkeypatch):
    empty = {"total_pages": 0, "results": []}
    match = {"total_pages": 1, "results": [{"title": "Example", "original_title": "Example", "id": 1, "release_date": "2019-03-12"}]}
    movie = {
        "genres": [{"name": "Drama"}], "runtime": 0, "budget": 4000000, "revenue": 0,
        "production_countries": [{"name": "Japan", "iso_3166_1": "JP"},
                                 {"name": "Hong Kong", "iso_3166_1": "HK"}],
        "credits": {"crew": [{"name": "A", "job": "Director"}], "cast": []},
        "vote_count": 10, "vote_average": 8, "poster_path": "/a.jpg",
    }
    get = Mock(side_effect=[empty, match, empty, movie])
    monkeypatch.setattr("app.enrich.get", get)
    for _ in range(2):
        response = client.post("/api/enrich", json=batch)
        film = response.json["films"][0]
        assert film["budget"] == 4000000 and film["revenue"] is None
        assert film["crowd"] == 4 and film["runtime"] is None
        assert film["countryCodes"] == ["JP", "HK"]
        assert film["directors"] == ["A"] and film["poster_path"] == "/a.jpg"
    assert get.call_count == 4
    assert get.call_args_list[1].kwargs["year"] == 2019


def test_ambiguous_match(client, monkeypatch):
    results = [{"title": "Example", "original_title": "Example", "id": i, "release_date": "2020-01-01"} for i in [1, 2]]
    monkeypatch.setattr("app.enrich.get", Mock(return_value={"total_pages": 1, "results": results}))
    response = client.post("/api/enrich", json=batch)
    film = response.json["films"][0]
    assert film["unmatched"] and film["poster_path"] is None
    assert "ambiguous movie" in film["reason"]


def test_limits_and_failure(client, monkeypatch):
    monkeypatch.setitem(app.config, "REQUESTS_PER_MINUTE", 1)
    monkeypatch.setattr("app.enrich.get", Mock(side_effect=requests.Timeout()))
    for payload in [[], batch * 9, [dict(batch[0], rating=4)], [{"year": 2020}], ["film"]]:
        assert client.post("/api/enrich", json=payload).status_code == 400
    assert client.post("/api/enrich", json=["x" * 20000]).status_code == 413
    assert client.post("/api/enrich", json=batch).status_code == 502
    limited = client.post("/api/enrich", json=batch)
    assert limited.status_code == 429 and "Retry-After" in limited.headers


@pytest.mark.parametrize("kind,amount,expected", [
    ("movie", None, None), ("movie", 0, None), ("movie", -1, None),
    ("movie", 1200, 1200), ("tv", 1200, None), (None, 1200, None),
])
def test_movie_money(kind, amount, expected):
    item = {} if amount is None else {"budget": amount, "revenue": amount}
    data = metadata(kind, item)
    assert data["budget"] == data["revenue"] == expected
