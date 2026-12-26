# Methodology

## From export to film tables

The notebook trims fields, checks release years and validates ratings in half-star increments. For each film URI it keeps the most recently logged rating. Exact duplicate diary rows are removed. The diary retains repeated viewings and uses Watched Date for activity. Only unambiguous Name and Year pairs contribute a last viewing date to film tables.

Ratings, watchlist, watched and liked films form the movie catalogue. Diary links point to events. Search uses the title and release year, then checks both adjacent years if needed. A single exact title or original title match ignoring case is accepted. Ties, multi-page searches, missing years and misses go to review. A movie search alone cannot confirm a TV series. Mark known series with TV in the overrides file.

Manual overrides precede URI-based cached matches. The cache stores completed misses as well as hits and saves credits and keywords with movie details by ID. Timeouts and transient HTTP errors trigger bounded retries. A failed request stops the run so it can be retried. Cached metadata reflects the date of retrieval.

The notebook keeps unresolved films and treats absent metadata as missing. Runtime must be positive. Crowd averages require votes. EDA reports sample sizes and ranks groups with at least three distinct films. A positive rating gap means the personal rating exceeds half the TMDB average.

## Interpretation and limitations

Small samples can make rankings unstable. Correlations describe associations. Missing metadata and ambiguous names can affect group counts. Viewing trends use diary dates, and current ratings may have changed since a viewing.

The rating prediction pipeline has been removed. The existing watchlist picks summarize shared directors or genres using observed ratings, with the TMDB average as a fallback. A dedicated recommendation system is planned.
