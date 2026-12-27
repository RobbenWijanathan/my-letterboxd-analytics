"""Letterboxd dashboards, public guides and title-only movie lookup."""

import json
import os
from pathlib import Path
from threading import Lock
from time import monotonic

import requests
from dotenv import load_dotenv
from flask import Flask, redirect, request

from . import seo
from .enrich import lookup

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
app = Flask(__name__)
app.config["SITE_URL"] = seo.public_origin()
app.get("/guides/<slug>")(seo.guide)
app.get("/sitemap.xml")(seo.sitemap)
app.get("/robots.txt")(seo.robots)
app.config.update(MAX_CONTENT_LENGTH=16 * 1024, BATCH_LIMIT=8, REQUESTS_PER_MINUTE=60)
requests_by_ip = {}
lock = Lock()


@app.get("/")
def home():
    return seo.page("/", upload=True)


@app.get("/analyze")
def analyze():
    return redirect("/", code=301)


@app.get("/dev")
def dev():
    # Only aggregate the public snapshot for readers without JavaScript.
    try:
        snapshot = json.loads((Path(app.static_folder) / "films.json").read_text(encoding="utf-8"))
        ratings = [film["rating"] for film in snapshot["films"] if film.get("rating") is not None]
        summary = {"rated": len(ratings), "favorites": ratings.count(5),
                   "entries": len(snapshot.get("diary", []))}
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        summary = None
    return seo.page("/dev", upload=False, summary=summary)


@app.after_request
def protect_data(response):
    if request.path.startswith("/api/") or request.path == "/static/films.json":
        response.headers["X-Robots-Tag"] = "noindex, nosnippet"
        response.headers["Cache-Control"] = "private, no-store"
    return response


@app.errorhandler(413)
def too_large(error):
    return {"error": "Request too large."}, 413


def valid_film(item: dict) -> bool:
    if not isinstance(item, dict) or set(item) != {"title", "year"}:
        return False
    title, year = item["title"], item["year"]
    return (isinstance(title, str) and 0 < len(title.strip()) <= 250
            and type(year) is int and 1800 <= year <= 2200)


@app.post("/api/enrich")
def enrich_batch():
    batch = request.get_json(silent=True)
    if not isinstance(batch, list) or not 1 <= len(batch) <= app.config["BATCH_LIMIT"]:
        return {"error": "Send 1–8 films."}, 400
    if not all(valid_film(item) for item in batch):
        return {"error": "Send only title and year."}, 400

    now = monotonic()
    with lock:
        for ip, (_, end) in list(requests_by_ip.items()):
            if end <= now:
                del requests_by_ip[ip]
        count, end = requests_by_ip.get(request.remote_addr, (0, now + 60))
        if count >= app.config["REQUESTS_PER_MINUTE"]:
            return {"error": "Rate limit reached."}, 429, {"Retry-After": str(int(end - now) + 1)}
        requests_by_ip[request.remote_addr] = (count + 1, end)

    if not os.getenv("TMDB_READ_ACCESS_TOKEN"):
        return {"error": "TMDB token missing on server."}, 503
    try:
        return {"films": [lookup(item["title"].strip(), item["year"]) for item in batch]}
    except (requests.RequestException, KeyError, TypeError, ValueError):
        return {"error": "TMDB unavailable. Try again."}, 502
