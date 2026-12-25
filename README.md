# My Letterboxd Analytics

End-to-end data science on my personal Letterboxd ratings, enriched with TMDB metadata. It explores what I watch, how I rate, and what shapes my taste.

## What's inside
- Data cleaning and TMDB enrichment
- Exploratory analysis: rating distribution, genres, directors, decades, countries, and trends over time
- Me vs. the crowd: where my ratings differ from TMDB averages
- Feature engineering and rating prediction
- Model evaluation and interpretation

## Updating the data
1. Export your data from Letterboxd (Settings > Data).
2. Unzip it into `data/`.
3. Run all cells in the notebook.

TMDB results are cached, so only new films are fetched.

## Tech stack
Python, Jupyter, pandas, scikit-learn, Matplotlib, Seaborn

## Attribution
This product uses the TMDB API but is not endorsed or certified by TMDB.
