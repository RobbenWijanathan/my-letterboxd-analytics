"""Check public metadata with a test origin and no external requests."""

import json
import re
from html import unescape
from xml.etree import ElementTree as ET

import pytest

from app import app
from app.seo import public_origin

ORIGIN = "https://stats.example.org"
PATHS = {"/", "/dev", "/guides/export-letterboxd-data",
         "/guides/letterboxd-stats", "/guides/letterboxd-wrapped"}


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setitem(app.config, "SITE_URL", ORIGIN)
    return app.test_client()


def test_public_pages(client):
    titles, descriptions, headings = set(), set(), set()
    for path in PATHS:
        response = client.get(path + "?private=example", base_url="https://untrusted.invalid")
        assert response.status_code == 200
        html = response.get_data(as_text=True)
        assert "untrusted.invalid" not in html and "private=example" not in html
        assert html.count('<link rel="canonical"') == 1
        assert f'<link rel="canonical" href="{ORIGIN}{path}">' in html
        meta = dict(re.findall(r'<meta (?:name|property)="([^"]+)" content="([^"]+)"', html))
        assert meta["google-site-verification"]
        assert meta["og:url"] == ORIGIN + path
        assert meta["twitter:card"] == "summary_large_image"
        assert meta["twitter:image"] == meta["og:image"] == ORIGIN + "/static/preview.jpg"
        assert meta["twitter:image:alt"] == meta["og:image:alt"]
        title, = re.findall(r"<title>(.*?)</title>", html)
        heading, = re.findall(r"<h1>(.*?)</h1>", html)
        assert title == meta["og:title"] == meta["twitter:title"]
        assert meta["description"] == meta["og:description"] == meta["twitter:description"]
        titles.add(title)
        headings.add(heading)
        descriptions.add(meta["description"])
        if path.startswith("/guides/"):
            assert 'href="/"' in html
            assert re.findall(r'<script src="([^"]+)"', html) == [
                "https://storage.ko-fi.com/cdn/widget/Widget_2.js"
            ]
        for link in re.findall(r'(?:href|src)="(/[^"]*)"', html):
            assert client.get(unescape(link)).status_code == 200, link
    assert len(titles) == len(headings) == len(descriptions) == len(PATHS)


def test_preview_and_schema(client):
    image = client.get("/static/preview.jpg")
    assert image.mimetype == "image/jpeg" and image.data.startswith(b"\xff\xd8")
    html = client.get("/").get_data(as_text=True)
    schema = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', html)[1])
    assert schema["@type"] == "WebApplication" and schema["@context"] == "https://schema.org"
    assert schema["url"] == ORIGIN + "/" and schema["isAccessibleForFree"] is True
    assert schema["offers"]["price"] == 0 and schema["image"] == ORIGIN + "/static/preview.jpg"
    assert "data-nosnippet" in html


def test_demo_summary(client, monkeypatch, tmp_path):
    monkeypatch.setattr(app, "static_folder", str(tmp_path))
    assert client.get("/dev").status_code == 200
    snapshot = {"films": [{"title": "Example title", "rating": 5}, {"rating": None}], "diary": []}
    (tmp_path / "films.json").write_text(json.dumps(snapshot))
    html = client.get("/dev").get_data(as_text=True)
    assert "Films rated (1)" in html and "Example title" not in html


def test_crawl_routes(client):
    robots = client.get("/robots.txt")
    assert robots.mimetype == "text/plain"
    assert f"Sitemap: {ORIGIN}/sitemap.xml" in robots.get_data(as_text=True)
    sitemap = client.get("/sitemap.xml")
    assert sitemap.mimetype == "application/xml"
    root = ET.fromstring(sitemap.data)
    ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
    assert root.tag == ns + "urlset"
    assert {entry.findtext(ns + "loc") for entry in root} == {ORIGIN + path for path in PATHS}
    assert client.get("/guides/unknown").status_code == 404
    for response in [client.get("/static/films.json"), client.post("/api/enrich", json=[])]:
        assert "noindex" in response.headers["X-Robots-Tag"]
        assert response.cache_control.no_store


def test_origin(monkeypatch):
    monkeypatch.delenv("SITE_URL", raising=False)
    monkeypatch.delenv("RAILWAY_PUBLIC_DOMAIN", raising=False)
    assert public_origin() == "http://127.0.0.1:5000"
    monkeypatch.setenv("RAILWAY_PUBLIC_DOMAIN", "demo.up.railway.app")
    assert public_origin() == "https://demo.up.railway.app"
    monkeypatch.setenv("SITE_URL", ORIGIN + "/")
    assert public_origin() == ORIGIN
    for value in ["https://user@example.org", ORIGIN + "?secret=x", ORIGIN + "/dev", "file:///tmp"]:
        monkeypatch.setenv("SITE_URL", value)
        with pytest.raises(ValueError):
            public_origin()
