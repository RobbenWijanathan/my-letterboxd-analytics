# My Letterboxd Analytics

My Letterboxd Analytics (MLA) is a Flask dashboard for Letterboxd exports. **Your Analytics** opens a visitor's ZIP in the browser. **Dev's Analytics** shows Robben Wijanathan's film statistics and viewing trends. Both pages include a searchable catalogue of watched films, including unrated titles.

Rating prediction has been removed. Recommendations on Dev's Analytics are planned.

The Top Rated strip pauses on hover or with the pause button. The dashboard follows your device's reduced-motion setting.

Select a country on the production map to filter the catalogue. Each co-production counts once per country. **Export PDF** opens the browser print dialog. Choose **Save as PDF** for a complete A4 report including all watched titles, regardless of filters. Watchlist picks use past ratings for shared directors or genres with at least three films, falling back to the TMDB rating.

The local map uses [@svg-maps/world 2.0.0](https://www.npmjs.com/package/@svg-maps/world/v/2.0.0), based on [MapSVG](https://mapsvg.com/maps/world) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). MLA adds shading and markers for small territories.

## Calendar and image downloads

Choose a year or a rolling range in Watch calendar. Ranges end on the latest diary date, including rewatches. The last 30 days, six months and one year show daily counts. Three years, five years and all time show monthly counts by year. The PDF always covers all diary years.

Select **Download images** to preview a group, then choose Instagram Post (1080 × 1350) or Story (1080 × 1920). Story is the default. Select **2× HD** for double resolution. Use the arrows to preview numbered pages. **Download** saves the current PNG and **Save ZIP** includes every page in the selection. **Share** opens the device share sheet when file sharing is available. Otherwise, choose Instagram Story or X to save the PNG and attach it manually. The dashboard never uploads the image. Top Rated includes the entire rated list, so large collections can take time. The calendar and map use their current selections.

## Run locally

From the repository root, create an environment with `python -m venv .venv`. Activate it with `.\.venv\Scripts\Activate.ps1` on Windows or `source .venv/bin/activate` on macOS/Linux.

1. Run `python -m pip install -r requirements.txt`. Copy `.env.example` to `.env` on first setup and set `TMDB_READ_ACCESS_TOKEN`.
2. If starting without processed data, extract the export into `data/raw/`. Launch `jupyter lab notebooks/analysis.ipynb` and choose **Restart Kernel and Run All Cells**. The [setup guide](docs/how_to_run.md) covers the export and token.
3. Generate the static snapshot and start Flask.

```sh
python -m src.export_web
flask --app app run
```

Open [Your Analytics](http://127.0.0.1:5000/) or [Dev's Analytics](http://127.0.0.1:5000/dev). Run `python -m pytest -q` for offline tests.

## Updating the data

Replace the previous export in `data/raw/`, run all cells again and rebuild with `python -m src.export_web`. Keep `data/cache/` to reuse completed searches and movie details. Review `data/processed/unmatched.csv`, add corrections to `data/overrides.csv` and rerun.

The exporter reads films, ratings, diary and watchlist tables from `data/processed/`. It checks film URIs in `data/raw/watched.csv` when available. For earlier notebook runs it can recover posters from cached details. The dashboard reads the snapshot without calling the TMDB API. Posters load from TMDB's image CDN. Both dashboards use reviewed title and year fallbacks in `app/static/posters.json` for missing artwork. These paths do not resolve ambiguous metadata matches.

## Visitor uploads

Parsed films and viewing dates stay in the current tab's session storage while you switch pages. Choose **Clear data** to remove them. The calendar counts repeat visits. Cumulative totals count each film once, and the timeline groups current ratings by last viewing month.

JSZip and PapaParse open the ZIP in memory in the browser. Include `ratings.csv` and optionally `watched.csv`, `watchlist.csv` and `diary.csv` at the root or inside one export folder. The ZIP and each expanded CSV are capped at 10 MB, with 25,000 rows per CSV and 5,000 unique films. Only title and year go to `/api/enrich` in batches of up to eight. Flask limits requests to 16 KB and 60 batches per IP per minute. Each process caches recent movie lookups in memory. The app stores no uploaded files.

## Deploy

1. Build the snapshot locally. Include the Git-ignored `app/static/films.json` in your deployment bundle alongside the app folder. Review the public film list, ratings and dates before publishing.
2. On the host, create a Python environment and install `Flask>=3.1`, `waitress`, `requests`, `urllib3>=2.6` and `python-dotenv`. Set `TMDB_READ_ACCESS_TOKEN` through the host's environment settings.
3. From the directory containing `app/`, run `waitress-serve --listen=0.0.0.0:8000 app:app`. Route HTTPS traffic to port 8000. When using a reverse proxy, configure Waitress to trust only that proxy for client IPs so the rate limit applies per visitor.
4. Replace the snapshot after each data update. Check both pages and try a small export.

## Guides

- [Setup, updates and troubleshooting](docs/how_to_run.md)
- [Matching, analysis and limitations](docs/methodology.md)
- [Raw and processed columns](docs/data_dictionary.md)

## TMDB attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.

Not affiliated with Letterboxd. [TMDB logo by Travis Bell](https://commons.wikimedia.org/wiki/File:Tmdb.new.logo.svg).
