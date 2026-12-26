# Methodology

## From export to film tables

The notebook trims fields, checks release years and validates ratings in half-star increments. For each film URI it keeps the most recently logged rating. Exact duplicate diary rows are removed. The diary retains repeated viewings and uses Watched Date for activity. Only unambiguous Name and Year pairs contribute a last viewing date to film tables.

Ratings, watchlist, watched and liked films form the catalogue. Diary links point to events. The notebook, exporter and upload endpoint call the same matcher. It searches up to three pages per year, checking adjacent years when needed. Only dated candidates within one year qualify. An unresolved movie search triggers a TV search.

Titles are compared after normalizing case, accents, punctuation, dashes, ellipses and ampersands. The matcher checks the display and original titles, then alternative titles for up to three shortlisted candidates if there is no exact title and year. Short names require an exact match. Longer names need a sequence similarity of at least 0.94 and a lead of at least 0.04 over different scores. Equal scores favor the exact year. A documented festival premiere can resolve a year discrepancy between identical titles. For tied exact titles and years, a winner needs at least 100 votes and five times the runner-up count. Other ties stay unresolved. These limits can miss obscure releases or confuse same-name works.

Local URI overrides take precedence over cached matches. Upload requests contain only title and year. The disk cache keeps valid movie matches, versions failed lookups and stores details by media type and ID. The browser uses a new session key for this matcher. Transient HTTP errors trigger bounded retries. Failed requests can be retried without caching them as misses. Cached metadata reflects the date of retrieval.

The notebook keeps unresolved films and treats absent metadata as missing. Runtime must be positive. Crowd averages require votes. EDA reports sample sizes and ranks groups with at least three distinct films. A positive rating gap means the personal rating exceeds half the TMDB average.

## Money

Only watched movies with positive reported amounts qualify. Each scatter plot needs three complete pairs. Dollar axes are logarithmic and stars are linear. Budget tiers start at $0, $10M, $50M and $100M, with each upper bound excluded. Show a mean only for tiers with three or more ratings and plot at least two qualifying tiers. Low-budget favorites are the five highest personal ratings below $10M.

The revenue-to-budget ratio uses movies with both amounts and shows extremes when at least three qualify. It measures gross revenue relative to production budget. Marketing, distribution costs and exhibitor shares are unavailable, so it cannot establish profit. TMDB figures are nominal USD at the time the metadata was cached.

## Interpretation and limitations

Small samples can make rankings unstable. Correlations describe associations. Missing metadata and ambiguous names can affect group counts. Viewing trends use diary dates, and current ratings may have changed since a viewing.

The rating prediction pipeline has been removed. The existing watchlist picks summarize shared directors or genres using observed ratings, with the TMDB average as a fallback. A dedicated recommendation system is planned.
