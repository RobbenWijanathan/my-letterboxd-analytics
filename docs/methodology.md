# Methodology

## From export to film tables

The notebook trims fields, checks release years and validates ratings in half-star increments. For each film URI it keeps the most recently logged rating. Exact duplicate diary rows are removed. The diary retains repeated viewings and uses Watched Date for activity. Only unambiguous Name and Year pairs contribute a last viewing date to film tables.

Ratings, watchlist, watched and liked films form the movie catalogue. Diary links point to events. Search uses the title and release year, then checks both adjacent years if needed. A single exact title or original title match ignoring case is accepted. Ties, multi-page searches, missing years and misses go to review. A movie search alone cannot confirm a TV series. Mark known series with TV in the overrides file.

Manual overrides precede URI-based cached matches. The cache stores completed misses as well as hits and saves credits and keywords with movie details by ID. Timeouts and transient HTTP errors trigger bounded retries. A failed request stops the run so it can be retried. Cached metadata reflects the date of retrieval.

The notebook keeps unresolved films and treats absent metadata as missing. Runtime must be positive. Crowd averages require votes. EDA reports sample sizes and ranks groups with at least three distinct films. A positive rating gap means the personal rating exceeds half the TMDB average.

## Predictors and leakage control

Each row represents one rated film. Inputs include release decade, runtime, log(1 + popularity), log(1 + vote count), TMDB average and original language. Genres, keywords and production countries get binary indicators when present in at least three training films. Unseen labels contribute no indicators.

A scikit-learn pipeline fits median imputation, scaling, language encoding, label vocabularies and personal history within each training split. An entirely missing numeric column uses zero. Likes, reviews, tags, rewatches and watch dates are excluded from the predictors.

For a director or actor with n training films, the history score is (sum of ratings + 5 × training mean) / (n + 5). Each film gets the average for its directors and a separate average for its first five cast members. Missing or unknown people use the training mean. Up to five shuffled inner folds produce training features using only the other folds, including for the mean. The transformer then learns from the full training split for inference.

## Evaluation

With at least ten dated ratings, reserve the last fifth by last watch date, keeping ties together. Require six earlier and two later films. In that case the comparison uses only earlier films and the holdout checks the winner and baseline once. Otherwise all ratings enter repeated cross-validation.

Compare the mean, Ridge, Random Forest and HistGradientBoosting on two repeats of up to five shuffled folds. Inside each outer training set, three-fold grid search minimizes mean absolute error (MAE). Below four training rows the first setting is used. Selection uses pooled validation MAE and favors earlier, simpler candidates on ties. A baseline win is reported directly. Tuning uses raw estimator predictions. Reported predictions are bounded to 0.5–5 stars.

RMSE gives larger misses more weight. The half-star metric counts absolute errors of 0.5 or less. Permutation importance measures the increase in validation MAE after shuffling a field. Singleton folds cannot support shuffling. A mean model ignores all fields. Error examples use the average held-out prediction per film. The final pipeline is tuned and fitted again on all ratings.

## Limitations

Small samples make rankings, validation scores and feature importance unstable. Model selection on repeated CV can make the winning CV score optimistic. Associations do not establish causes. Last viewing dates approximate rating dates, and current TMDB statistics may include later votes. A chronological check cannot recreate historical metadata. Ambiguous titles, shared names and missing metadata can weaken predictions. TV and unmatched rows still receive estimates from available inputs. A watchlist may differ from films already rated.
