# My Letterboxd Analytics

A Streamlit project for exploring my Letterboxd viewing and rating habits, comparing my ratings with TMDB averages, and predicting ratings for films on my watchlist.

## Setup

1. From the project root, create a virtual environment and install the dependencies. These commands use PowerShell.

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

2. Copy `.env.example` to `.env` and set `TMDB_READ_ACCESS_TOKEN` to your TMDB read access token.

## Updating the data

1. Export your data from Letterboxd under **Settings → Data**.
2. Unzip the export into `data/raw/`, replacing the previous export.
3. Once the pipeline is implemented, run `python -m src.pipeline` from the project root using the virtual environment to update the processed data and model.

## TMDB attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.
