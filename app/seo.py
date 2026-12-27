"""Public pages and their deployment-independent metadata."""

import os
import re
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

from flask import Response, abort, current_app, render_template


def public_origin() -> str:
    domain = os.getenv("RAILWAY_PUBLIC_DOMAIN", "").strip()
    default = f"https://{domain}" if domain else "http://127.0.0.1:5000"
    origin = os.getenv("SITE_URL", "").strip() or default
    if not re.fullmatch(r"https?://[a-zA-Z0-9.-]+(?::[0-9]+)?/?", origin):
        raise ValueError("SITE_URL must be an HTTP(S) origin without credentials or a path.")
    url = urlsplit(origin)
    if url.port == 0 or any(not label.strip("-") for label in url.hostname.split(".")):
        raise ValueError("Invalid public hostname or port.")
    return origin.rstrip("/")


PAGES = {
    "/": (
        "Free Letterboxd Stats & Charts | My Letterboxd Analytics",
        "Explore your ratings, watch calendar and film map with a free, open-source Letterboxd data analyzer. Open your ZIP in your browser or try the live demo.",
    ),
    "/dev": (
        "Letterboxd Analytics Live Demo | My Letterboxd Analytics",
        "Explore a real film diary, compare ratings with TMDB and browse the interactive catalogue. Try the dashboard without a Letterboxd export.",
    ),
    "/guides/export-letterboxd-data": (
        "How to Export Your Letterboxd Data | My Letterboxd Analytics",
        "Find the Letterboxd export setting, open your ZIP in MLA and fix missing ratings or diary files without sharing the archive.",
    ),
    "/guides/letterboxd-stats": (
        "How to Read Your Free Letterboxd Statistics | MLA",
        "Learn how to interpret rating patterns, compare genres fairly and find films you rated above or below the TMDB average.",
    ),
    "/guides/letterboxd-wrapped": (
        "Make a Letterboxd Wrapped-Style Year in Review | MLA",
        "Turn your Letterboxd diary into a personal watch calendar. Pick a calendar year, count rewatches and save a shareable image.",
    ),
}


def page(path: str, **context):
    if path not in PAGES:
        abort(404)
    title, description = PAGES[path]
    origin = current_app.config["SITE_URL"]
    image = origin + "/static/preview.jpg"
    schema = {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "My Letterboxd Analytics",
        "url": origin + "/",
        "description": PAGES["/"][1],
        "image": image,
        "applicationCategory": "EntertainmentApplication",
        "operatingSystem": "Any",
        "browserRequirements": "Requires JavaScript",
        "isAccessibleForFree": True,
        "offers": {"@type": "Offer", "price": 0, "priceCurrency": "USD"},
        "license": "https://github.com/RobbenWijanathan/my-letterboxd-analytics/blob/main/LICENSE",
    }
    return render_template(
        "guide.html" if path.startswith("/guides/") else "index.html",
        title=title, description=description, canonical=origin + path, image=image,
        schema=schema if path == "/" else None, **context,
    )


def guide(slug: str):
    return page("/guides/" + slug, slug=slug)


def sitemap():
    root = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for path in PAGES:
        ET.SubElement(ET.SubElement(root, "url"), "loc").text = current_app.config["SITE_URL"] + path
    return Response(ET.tostring(root, encoding="utf-8", xml_declaration=True), mimetype="application/xml")


def robots():
    origin = current_app.config["SITE_URL"]
    return Response(f"User-agent: *\nAllow: /\n\nSitemap: {origin}/sitemap.xml\n", mimetype="text/plain")
