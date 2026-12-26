# Data dictionary

## Raw Letterboxd files

The notebook reads the following columns from `data/raw/`. All five files include Name (title), Year (release year) and Letterboxd URI (film link, or an entry link in the diary).

| File | Additional fields | Use |
| --- | --- | --- |
| ratings.csv | Date (logging date), Rating (0.5–5 stars) | Required training target |
| watchlist.csv | — | Required prediction list |
| diary.csv | Watched Date (viewing date), Rewatch (Yes or blank), Tags (text) | Optional viewing events |
| watched.csv | — | Optional watched catalogue |
| likes/films.csv | — | Optional liked catalogue |

`data/overrides.csv` contains letterboxd_uri (exact film link) and tmdb_id (positive TMDB movie ID or TV for a confirmed series).

## Processed files

Files live in `data/processed/`. Blank scalar fields indicate missing values. List fields are JSON arrays of names, with [] for an empty list. Dates use year-month-day.

| File | Row and columns |
| --- | --- |
| films.csv | One film URI across the four film lists. Contains all fields in the table below. |
| ratings.csv | One rated film, with all film fields plus Date, Rating and gap (Rating minus vote_average divided by two). |
| watchlist.csv | One watchlist film with all film fields. |
| diary.csv | One distinct diary event with the raw diary columns. Rewatch becomes a boolean. |
| unmatched.csv | Name, Year, Letterboxd URI, blank tmdb_id and reason for review. |
| watchlist_predictions.csv | rank (1 is highest), Name, Year, Letterboxd URI, tmdb_id, reason and predicted_rating (continuous stars from 0.5 to 5). |

## Film fields

| Column | Meaning |
| --- | --- |
| Name, Year, Letterboxd URI | Letterboxd title, release year and stable film link |
| tmdb_id, reason | Movie ID and review reason, blank reason for a match |
| poster_path | TMDB image path for the film poster, when available |
| genres, countries | Lists of genres and production countries |
| language | Original language code |
| directors, cast | Director names and up to five billed actors |
| writers, composers | Writing department and original score credits |
| keywords | TMDB keyword names |
| runtime | Positive running time in minutes |
| release_date | TMDB release date |
| popularity | TMDB popularity score at retrieval |
| vote_average, vote_count | TMDB score out of ten and number of votes |
| decade | First year of the Letterboxd release decade |
| Watched Date | Latest unambiguous diary viewing date |

## Model inputs and metrics

`models/interpretation.json` stores the mean permutation importance per input and the ten largest validation misses by film URI and predicted rating. The web exporter joins these to the processed films and leaves the URIs out of the public JSON.

The model uses decade, runtime, vote_average, language and the genres, countries, keywords, directors and cast lists. Parse JSON list fields before predicting from CSV. Add log_popularity and log_votes using log1p on popularity and vote_count respectively.

`models/metrics.json` records selected_model, rated_films, cv_films, folds, repeats, cross_validation, holdout_films and time_holdout. Each evaluated model has MAE and RMSE in stars and within_0.5_pct as a percentage. An empty time_holdout indicates the date split was skipped.
