# My Letterboxd Analytics

Explore your Letterboxd ratings, viewing history and film catalogue in a Flask dashboard. Compare your ratings with TMDB, explore the production map and box office charts, and export a PDF or shareable images.

## Run locally

Use Python 3.11 or newer. In the repository root, run `python -m venv .venv` (or `python3 -m venv .venv`). Activate with `.\.venv\Scripts\Activate.ps1` on Windows PowerShell or `source .venv/bin/activate` on macOS/Linux.

Run `python -m pip install -r requirements.txt`. Copy `.env.example` to `.env` and set `TMDB_READ_ACCESS_TOKEN` to your [TMDB API Read Access Token](docs/how_to_run.md#4-set-up-tmdb).

```sh
python -m flask --app app run
```

- [Your Analytics](http://127.0.0.1:5000/) reads a Letterboxd ZIP in the browser. Only titles and years go to the server for TMDB matching. Results stay in the tab until cleared or the session ends.
- [Dev's Analytics](http://127.0.0.1:5000/dev) needs a local `app/static/films.json`. To build it, extract your export into `data/raw/`, run [the notebook](notebooks/analysis.ipynb) in JupyterLab, then run `python -m src.export_web`. The snapshot is public to visitors of your instance and excluded from the current Git tree.

See [setup and updates](docs/how_to_run.md), [methodology](docs/methodology.md), [data dictionary](docs/data_dictionary.md) and [contributing](CONTRIBUTING.md). Run offline tests with `python -m pytest -q`.

## Deploy

Install the dashboard dependencies from `requirements.txt`, set the token through your host and deploy `app/` with a reviewed snapshot. Run `waitress-serve --listen=0.0.0.0:8000 app:app` from its parent directory. Use your host's assigned port and configure HTTPS and trusted proxy settings. Keep raw exports, caches and `.env` outside the deployment.

## License and credits

The [MIT license](LICENSE) covers original project code only. Personal ratings, diary entries, exports, TMDB data, posters and branding are excluded. Bundled libraries and the map retain their [third-party licenses and credits](THIRD_PARTY.md).

This product uses the TMDB API but is not endorsed or certified by TMDB.

Not affiliated with Letterboxd.
