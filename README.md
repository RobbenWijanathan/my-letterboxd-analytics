<p align="center">
  <img src="app/static/mla.svg" width="84" alt="MLA logo">
</p>
<h1 align="center">My Letterboxd Analytics</h1>
<p align="center">Drop in your Letterboxd ZIP to see what you watch, how you rate it, and where you disagree with TMDB.</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&amp;logoColor=white" alt="Python 3.11 or newer">
  <img src="https://img.shields.io/badge/Flask-3.1%2B-253746?logo=flask&amp;logoColor=white" alt="Flask 3.1 or newer">
  <img src="https://img.shields.io/badge/TMDB-API-087E8B?logo=themoviedatabase&amp;logoColor=white" alt="TMDB API">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-238653" alt="MIT license for code"></a>
  <a href="https://ko-fi.com/robnw"><img src="https://img.shields.io/badge/Ko--fi-Support-FF5E5B?logo=kofi&amp;logoColor=white" alt="Support MLA on Ko-fi"></a>
</p>

![Your Analytics dashboard with rating stats and a row of top-rated film posters](docs/images/overview.jpg)

## Features

- 🎬 Search your watched films and filter by genre, decade, country, language or director.
- ⭐ Find your biggest disagreements with the TMDB crowd.
- 🗓️ Track movie marathons, quiet months and rewatches on your watch calendar.
- 🌍 Pick a country on the map to see which films you watched from there.
- 📊 See how your ratings vary with runtime, budget and box office revenue.
- 📤 Save a full PDF or share selected stats as an Instagram Post or Story.

## Screenshots

**What gets five stars?**

![Ratings plotted against release year, TMDB score, runtime and popularity](docs/images/charts.jpg)

**Your catalogue, sorted by box office revenue**

![Search and filter controls above a poster grid with revenue in USD](docs/images/catalogue.jpg)

**Around the world by average rating**

![Production countries shaded by average rating alongside the top countries table](docs/images/world-map.jpg)

**A hot take for your Story**

<p align="center">
  <img src="docs/images/share-preview.jpg" width="360" alt="Instagram Story preview of films rated above and below the TMDB average">
</p>

## Get your Letterboxd data

1. Sign in to Letterboxd and open **Settings → Data**.
2. Click **Export Your Data** and download the ZIP.
3. Drop the ZIP into MLA. Leave it zipped.

Your browser opens the ZIP. Only film titles and release years go to the server for TMDB matching. **Clear data** removes the results from your tab.

## Quick start

With Git and Python 3.11+ installed, clone the repo and create a virtual environment.

```sh
git clone https://github.com/RobbenWijanathan/my-letterboxd-analytics.git
cd my-letterboxd-analytics
python -m venv .venv
```

Activate the environment using the [Windows or macOS/Linux instructions](docs/how_to_run.md#2-create-a-virtual-environment), then install the dependencies.

```sh
python -m pip install -r requirements.txt
```

In TMDB, open **Settings → API** and copy your [API Read Access Token](docs/how_to_run.md#4-set-up-tmdb). Copy `.env.example` to `.env`, paste the token after `TMDB_READ_ACCESS_TOKEN=` and save. Start the app.

```sh
python -m flask --app app run
```

Open `http://127.0.0.1:5000/` and drop in your ZIP.

## Public deployment and search

Deploy the complete `app/` directory with a production WSGI server serving `app:app`. Set `TMDB_READ_ACCESS_TOKEN` as a server secret. Set `SITE_URL` to the public HTTPS origin, for example `https://stats.example.org`, without a path. It controls canonical links, social previews, the sitemap and image credits. If blank, MLA uses Railway’s public domain or the local development address.

Publish the demo only with a snapshot intended for public viewing. See the [export steps](docs/how_to_run.md). Uploaded results stay in the browser and have no public page.

After redeploying, check `/robots.txt`, `/sitemap.xml` and `/static/preview.jpg` on the live domain. Verify the property in Google Search Console, submit `sitemap.xml` and inspect the homepage and guides. Forks should replace the Google verification tag in `app/templates/base.html` with their own.

## Tech stack

- **Web** · Python, Flask, Jinja, CSS and vanilla JavaScript
- **Charts and imports** · Chart.js, JSZip, Papa Parse and the TMDB API
- **Analysis** · JupyterLab, pandas, NumPy, Matplotlib and seaborn

[How the stats work](docs/methodology.md) · [Data dictionary](docs/data_dictionary.md)

## Contributing and support

[Contribute a change](CONTRIBUTING.md) or [buy me a coffee](https://ko-fi.com/robnw).

The [MIT license](LICENSE) covers the original code only. Personal ratings, exports and TMDB data are excluded. See [third-party credits](THIRD_PARTY.md) for the map, libraries and logo.

This product uses the TMDB API but is not endorsed or certified by TMDB.

Not affiliated with Letterboxd.
