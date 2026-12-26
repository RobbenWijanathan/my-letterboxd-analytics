# Data dictionary

## Raw Letterboxd files

The notebook reads the following columns from `data/raw/`. All five files include Name (title), Year (release year) and Letterboxd URI (film link, or an entry link in the diary).

| File | Additional fields | Use |
| --- | --- | --- |
| ratings.csv | Date (logging date), Rating (0.5–5 stars) | Required ratings |
| watchlist.csv | — | Required watchlist |
| diary.csv | Watched Date (viewing date), Rewatch (Yes or blank), Tags (text) | Optional viewing events |
| watched.csv | — | Optional watched catalogue |
| likes/films.csv | — | Optional liked catalogue |

Use one row per film link in `data/overrides.csv` with columns `letterboxd_uri,tmdb_id,media_type`. The ID is a positive integer and the type is `movie` or `tv`.

## Processed files

Files live in `data/processed/`. Blank scalar fields indicate missing values. List fields are JSON arrays of names, with [] for an empty list. Dates use year-month-day.

| File | Row and columns |
| --- | --- |
| films.csv | One film URI across the four film lists. Contains all fields in the table below. |
| ratings.csv | One rated film, with all film fields plus Date, Rating and gap (Rating minus vote_average divided by two). |
| watchlist.csv | One watchlist film with all film fields. |
| diary.csv | One distinct diary event with the raw diary columns. Rewatch becomes a boolean. |
| unmatched.csv | Name, Year, Letterboxd URI, blank tmdb_id and media_type and reason for review. |

## Film fields

| Column | Meaning |
| --- | --- |
| Name, Year, Letterboxd URI | Letterboxd title, release year and stable film link |
| media_type, tmdb_id, reason | Movie or TV type, numeric ID within that type and review reason, blank reason for a match |
| poster_path | TMDB image path for the film poster, when available |
| genres, countries, countryCodes | Genres, production countries and corresponding ISO country codes |
| language | Original language code |
| directors, cast | Movie directors or TV creators and up to five billed actors |
| writers, composers | Writing department and original score credits |
| keywords | TMDB keyword names |
| runtime | Positive movie runtime in minutes, blank for TV |
| budget, revenue | TMDB production budget and revenue in nominal USD. Zero, missing amounts and TV entries become blank in CSV and null in JSON. |
| release_date | TMDB release date or TV first air date |
| popularity | TMDB popularity score at retrieval |
| vote_average, vote_count | TMDB score out of ten and number of votes |
| decade | First year of the Letterboxd release decade |
| Watched Date | Latest unambiguous diary viewing date |

## Dashboard snapshot

`app/static/films.json` contains `films` and `diary`. Each film includes its title, year, rating, watched and watchlist flags, latest viewing date, match status and available TMDB metadata. Only matched records supply `poster_path`. The crowd score is on a five-star scale. Diary entries contain the viewing date, rewatch flag and a local film number when available.
