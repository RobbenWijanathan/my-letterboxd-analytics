"""Feature engineering for rating prediction."""

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.model_selection import KFold


class FrequentLabels(TransformerMixin, BaseEstimator):
    """Make one binary column per label seen in at least three films."""

    def fit(self, X: pd.Series, y=None) -> "FrequentLabels":
        counts = X.explode().value_counts()
        self.labels_ = counts[counts >= 3].index
        return self

    def transform(self, X: pd.Series) -> np.ndarray:
        if self.labels_.empty:
            return np.empty((len(X), 0))
        rows = [dict.fromkeys(labels, 1) for labels in X]
        flags = pd.DataFrame(rows, columns=self.labels_).fillna(0)
        return flags.to_numpy(dtype=float)


class RatingHistory(TransformerMixin, BaseEstimator):
    """Estimate personal ratings for directors or cast from other films."""

    def fit(self, X: pd.Series, y: pd.Series) -> "RatingHistory":
        self.mean_ = float(np.mean(y))
        films = pd.DataFrame({"person": X.tolist(), "rating": np.asarray(y)})
        people = films.explode("person").groupby("person")["rating"]
        self.scores_ = (people.sum() + 5 * self.mean_) / (people.count() + 5)
        return self

    def transform(self, X: pd.Series) -> np.ndarray:
        values = []
        for people in X:
            scores = [self.scores_.get(name, self.mean_) for name in people]
            values.append(np.mean(scores) if scores else self.mean_)
        return np.asarray(values).reshape(-1, 1)

    def fit_transform(self, X: pd.Series, y: pd.Series) -> np.ndarray:
        folds = KFold(n_splits=min(5, len(X)), shuffle=True, random_state=42)
        history = np.empty((len(X), 1))
        for train, valid in folds.split(X):
            self.fit(X.iloc[train], np.asarray(y)[train])
            history[valid] = self.transform(X.iloc[valid])

        self.fit(X, y)
        return history
