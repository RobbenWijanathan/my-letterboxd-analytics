# My Letterboxd Analytics

[Open the analysis notebook](notebooks/analysis.ipynb) to explore personal ratings, compare them with TMDB averages and rank a watchlist using past ratings. The current workflow runs entirely in Jupyter.

## Setup

1. Create and activate a Python virtual environment. Install dependencies with `python -m pip install -r requirements.txt`.
2. Copy `.env.example` to `.env` and enter your TMDB API Read Access Token.
3. Extract your Letterboxd export into `data/raw/`. Check that `ratings.csv` and `watchlist.csv` are directly inside it.
4. From the repository root, run `jupyter lab notebooks/analysis.ipynb`. Choose **Restart Kernel and Run All Cells**.

## Updating the data

Replace the previous export in `data/raw/` and run all cells again. Keep `data/cache/` to reuse completed searches and movie details. Review `data/processed/unmatched.csv`, add corrections to `data/overrides.csv` and rerun.

Find clean tables and ranked predictions in `data/processed/`, charts in `reports/figures/`, and the fitted pipeline and evaluation metrics in `models/`.

## Guides

- [Setup, updates and troubleshooting](docs/how_to_run.md)
- [Matching, model selection and limitations](docs/methodology.md)
- [Raw and processed columns](docs/data_dictionary.md)

## TMDB attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.
