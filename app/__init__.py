"""Two pages and a title-only movie lookup endpoint."""

import os
from pathlib import Path
from threading import Lock
from time import monotonic

import requests
from dotenv import load_dotenv
from flask import Flask, redirect, render_template, request

from .enrich import lookup

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
app = Flask(__name__)
app.config.update(MAX_CONTENT_LENGTH=16 * 1024, BATCH_LIMIT=8, REQUESTS_PER_MINUTE=60)
requests_by_ip = {}
lock = Lock()


@app.get("/")
def home():
    return render_template("index.html", upload=True)


@app.get("/analyze")
def analyze():
    return redirect("/")


@app.get("/dev")
def dev():
    return render_template("index.html", upload=False)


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
