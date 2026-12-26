# Contributing

1. Follow the [setup guide](docs/how_to_run.md) and create a branch for your change.
2. Keep changes focused. Use synthetic fixtures and mock TMDB requests in tests.
3. Run `python -m pytest -q` and `git diff --check`. For UI changes, check both dashboards at desktop and mobile widths.
4. Describe the change and verification in your pull request.

Review `git diff --cached` before committing. Keep tokens, exports, real override rows, generated snapshots and identifying screenshots private. Clear notebook outputs and execution counts. Never read or commit `profile.csv`. Preserve the credits and third-party notices.
