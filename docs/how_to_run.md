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

Keep the likes subfolder. The notebook reads only these five paths. It needs at least three rated films for model comparison.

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

Select the Python kernel for the virtual environment. Choose **Kernel → Restart Kernel and Run All Cells**. The first run fetches movie details and compares models. Wait for the kernel to become idle and check for errors.

## 6. Find the outputs

- Open `data/processed/watchlist_predictions.csv` for the ranked list.
- Look in `data/processed/` for films, ratings, diary, watchlist and unresolved matches.
- Open `reports/figures/` for PNG charts. Tables and error examples appear in the notebook.
- Check `models/metrics.json` for scores. `models/model.joblib` stores the fitted pipeline. Load it from the project root with the same environment so Python can import `src.features`.

Clear all cell outputs before sharing the notebook to keep personal results private.

## 7. Update or correct the data

Replace the old export files in `data/raw/`, including any optional files that changed. Remove stale optional files. Keep the cache and overrides, then restart and run all cells. The model retrains each time.

For an unresolved or incorrect match, find the movie on TMDB and copy the numeric ID after `/movie/` in its URL. In `data/overrides.csv`, keep the header and add the exact film URI from the export followed by a comma and the ID. Use `TV` in the ID column for a confirmed series. Keep one row per URI. Rerun all cells. Confirmed TV entries stay in the review file with reason TV.

## Troubleshooting

- **PowerShell blocks activation.** Run `.\.venv\Scripts\python.exe -m pip install -r requirements.txt` and launch with `.\.venv\Scripts\jupyter.exe lab notebooks/analysis.ipynb`. Copy the example environment file if needed.
- **File missing.** Check for an extra folder inside `data/raw/` and launch Jupyter from the repository root.
- **Import error.** Check the selected kernel and reinstall requirements in the activated environment.
- **401 or missing token.** Check the read access token, save `.env` and restart the kernel. An existing environment variable takes precedence.
- **429, timeout or service error.** Wait and rerun. Completed matches and details are cached. For a 404 on a manual ID, verify the movie ID.
- **Cached miss.** Add an override. To refresh one movie’s metadata, remove its corresponding `movie_ID.json` from the cache and rerun.
- **Missing trend or time score.** Check diary coverage and the date requirements in the [methodology](methodology.md).
