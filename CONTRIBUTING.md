# Contributing

1. Follow the [setup guide](docs/how_to_run.md) and create a branch for your change.
2. Keep changes focused. Use synthetic fixtures and mock TMDB requests in tests.
3. Run `python -m pytest -q` and `git diff --check`. For UI changes, check both dashboards at desktop and mobile widths.
4. Describe the change and verification in your pull request.

Review `git diff --cached` before committing. Keep tokens, exports, real override rows, generated snapshots and identifying screenshots private. Clear notebook outputs and execution counts. Never read or commit `profile.csv`. Preserve the credits and third-party notices.

Git records your email in each commit. To keep it private, copy your no-reply address from [GitHub email settings](https://github.com/settings/emails) and set it in this clone with `git config --local user.email "YOUR_NOREPLY_ADDRESS"`. Check `git var GIT_AUTHOR_IDENT` before committing.

If you have an older clone from before the privacy cleanup, start from a fresh clone and reapply only your unpublished changes. Merging an old branch can bring removed exports and personal emails back into history.
