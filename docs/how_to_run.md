# Run the analysis

Install Git and Python 3.11 or newer. Open PowerShell on Windows or Terminal on macOS/Linux. If you already have the repository, open its folder and skip cloning.

## 1. Clone the project

```sh
git clone https://github.com/RobbenWijanathan/my-letterboxd-analytics.git
cd my-letterboxd-analytics
```

## 2. Create a virtual environment

On Windows, use PowerShell.

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

On macOS or Linux, use Terminal.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
```

Copy the example only on first setup. When returning later, open the project folder and repeat the activation command.

## 3. Export Letterboxd data

Open **Letterboxd → Settings → Data** and request an export. Extract the ZIP. Copy the contents of the export folder into `data/raw/` so these paths work directly.

- Required files are `data/raw/ratings.csv` and `data/raw/watchlist.csv`.
- Optional files are `data/raw/diary.csv`, `data/raw/watched.csv` and `data/raw/likes/films.csv`.

Keep the likes subfolder. The notebook reads only these five paths.

## 4. Set up TMDB

1. Create an account at [TMDB](https://www.themoviedb.org/) and verify your email.
2. Sign in, open **Settings → API** and apply for Developer use. Describe your personal film analysis project.
3. Copy the **API Read Access Token** from the API settings.
4. Open the project’s `.env` file in a text editor. Replace the placeholder below with the token and save the file.

```dotenv
TMDB_READ_ACCESS_TOKEN=paste_your_token_here
```

Keep the token private. Check that the filename is exactly `.env`.

## 5. Run all cells

From the project root with the environment active, run the following command on either system.

```sh
jupyter lab notebooks/analysis.ipynb
```

Select the Python kernel for the virtual environment. Choose **Kernel → Restart Kernel and Run All Cells**. The first run fetches movie details and saves the clean tables. Wait for the kernel to become idle and check for errors.

## 6. Find the outputs

- Look in `data/processed/` for films, ratings, diary, watchlist and unresolved matches.
- Open `reports/figures/` for PNG charts. Summary tables appear in the notebook.

Run `python -m src.export_web` and then `flask --app app run` from the project root. Open [Your Analytics](http://127.0.0.1:5000/) or [Dev’s Analytics](http://127.0.0.1:5000/dev).

Clear all cell outputs before sharing the notebook to keep personal results private.

## 7. Update or correct the data

Replace the old export files in `data/raw/`, including any optional files that changed. Remove stale optional files. Keep the cache and overrides, then restart and run all cells. Rebuild the snapshot after each update.

For an unresolved or incorrect match, find the movie on TMDB and copy the numeric ID after `/movie/` in its URL. In `data/overrides.csv`, keep the header and add the exact film URI from the export followed by a comma and the ID. Use `TV` in the ID column for a confirmed series. Keep one row per URI. Rerun all cells. Confirmed TV entries stay in the review file with reason TV.

## 8. Check the dashboard

Try a 30-day calendar and a specific year, then open **Download images**. Groups appear only when their data is available. Preview a single group or choose **All groups** and **Save ZIP**. Share or download the displayed PNG using the buttons below the preview. Use **Export PDF** for the complete catalogue.

For an existing Railway CLI deployment, rebuild the snapshot locally and copy the updated Python files, templates and static assets (including both JSON files) into the linked deployment folder. Run `railway up` there. Pushing to GitHub alone does not update a CLI-only deployment.

## Troubleshooting

- **PowerShell blocks activation.** Run `.\.venv\Scripts\python.exe -m pip install -r requirements.txt` and launch with `.\.venv\Scripts\jupyter.exe lab notebooks/analysis.ipynb`. Copy the example environment file if needed.
- **File missing.** Check for an extra folder inside `data/raw/` and launch Jupyter from the repository root.
- **Import error.** Check the selected kernel and reinstall requirements in the activated environment.
- **401 or missing token.** Check the read access token, save `.env` and restart the kernel. An existing environment variable takes precedence.
- **429, timeout or service error.** Wait and rerun. Completed matches and details are cached. For a 404 on a manual ID, verify the movie ID.
- **Cached miss.** Add an override. To refresh one movie’s metadata, remove its corresponding `movie_ID.json` from the cache and rerun.
- **Missing trend.** Check diary coverage and the viewing date rules in the [methodology](methodology.md).
- **Missing poster.** Check the match first. If a movie or series only needs artwork, add its exact `Title (Year)` and TMDB poster path to `app/static/posters.json`. Rebuild the snapshot, restart Flask and reload the ZIP to refresh saved results. A title and year remain visible if the CDN is unavailable.
