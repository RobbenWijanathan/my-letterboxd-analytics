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

Copy the example only on first setup. For the upload dashboard alone, skip step 3, configure TMDB in step 4 and run `python -m flask --app app run`. When returning later, open the project folder and repeat the activation command.

### Upload limits

For Your Analytics, choose the ZIP directly. Include `ratings.csv` and optionally `diary.csv`, `watched.csv` and `watchlist.csv` in one folder or at the ZIP root. The ZIP and each expanded CSV are limited to 10 MB, with 25,000 rows per CSV and 5,000 unique films. Each Flask process temporarily caches TMDB lookups. Use **Clear data** to remove the browser session.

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

Select the Python kernel for the virtual environment. Choose **Kernel → Restart Kernel and Run All Cells**. The first run fetches movie and series details and saves the clean tables. Wait for the kernel to become idle and check for errors.

## 6. Find the outputs

- Look in `data/processed/` for films, ratings, diary, watchlist and unresolved matches.
- Open `reports/figures/` for PNG charts. Summary tables appear in the notebook.

Run `python -m src.export_web` and then `flask --app app run` from the project root. Open [Your Analytics](http://127.0.0.1:5000/) or [Dev’s Analytics](http://127.0.0.1:5000/dev).

Clear all cell outputs before sharing the notebook to keep personal results private.

## 7. Update or correct the data

Replace the old export files in `data/raw/`, including any optional files that changed. Remove stale optional files. Keep the cache and overrides, then restart and run all cells. Rebuild the snapshot after each update.

For an unresolved or incorrect match, copy the exact film URI from your export and the numeric ID after `/movie/` or `/tv/` on TMDB. In `data/overrides.csv`, keep the header `letterboxd_uri,tmdb_id,media_type` and add one row per URI with type `movie` or `tv`. Run `python -m src.export_web` to refresh the existing tables and snapshot. Rerun the notebook to regenerate figures. Uploads use title and year only.

## 8. Check the dashboard

Try a 30-day calendar and a specific year, then open **Share Your Stats** (or **Share Dev's Stats** on the dev page). Groups appear only when their data is available. Preview a single group or choose **All groups** and **Save ZIP**. Share or download the displayed PNG using the buttons below the preview. Use **Export PDF** for the complete catalogue.

For an existing Railway CLI deployment, rebuild the snapshot locally and copy the updated Python files, templates and static assets (including the generated `app/static/films.json`) into the linked deployment folder. Run `railway up` there. Pushing to GitHub alone does not update a CLI-only deployment.

## Troubleshooting

- **PowerShell blocks activation.** Run `.\.venv\Scripts\python.exe -m pip install -r requirements.txt` and launch with `.\.venv\Scripts\jupyter.exe lab notebooks/analysis.ipynb`. Copy the example environment file if needed.
- **File missing.** Check for an extra folder inside `data/raw/` and launch Jupyter from the repository root.
- **Import error.** Check the selected kernel and reinstall requirements in the activated environment.
- **401 or missing token.** Check the read access token, save `.env` and restart the kernel. An existing environment variable takes precedence.
- **429, timeout or service error.** Wait and rerun. Completed matches and details are cached. For a 404 on a manual ID, verify the type and ID.
- **Cached miss.** Add an override. To refresh one title’s metadata, remove its corresponding `movie_ID.json` or `tv_ID.json` from the cache and rerun.
- **Missing trend.** Check diary coverage and the viewing date rules in the [methodology](methodology.md).
- **Missing poster.** Check the match and its TMDB record. The catalogue shows the title and year if no poster is available.
