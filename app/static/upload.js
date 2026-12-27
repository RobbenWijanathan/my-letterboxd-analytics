const fileInput = byId("file");
const choose = byId("choose");
const drop = byId("drop");
const message = byId("status");
const progress = byId("progress");
const maxBytes = 10 * 1024 * 1024;
const maxFilms = 5000;
const sessionKey = "mla-export-v2";
let current = null;

function saveSession() {
  if (!current) return;
  try {
    sessionStorage.setItem(sessionKey, JSON.stringify(current));
  } catch {
    message.textContent = "Browser storage full. Keep this page open.";
  }
}

window.addEventListener("pagehide", saveSession);
window.addEventListener("pageshow", event => {
  if (event.persisted) location.reload();
});
byId("clear").onclick = () => {
  current = null;
  sessionStorage.removeItem(sessionKey);
  location.replace("/");
};

async function readCSV(entry, columns) {
  // Bound the decompressed stream as well as the ZIP on disk.
  const text = await new Promise((resolve, reject) => {
    const stream = entry.internalStream("uint8array");
    const decoder = new TextDecoder();
    let size = 0;
    let csv = "";
    stream.on("data", chunk => {
      size += chunk.length;
      if (size > maxBytes) {
        stream.pause();
        reject(new Error("CSV exceeds 10 MB."));
        return;
      }
      csv += decoder.decode(chunk, {stream: true});
    });
    stream.on("error", () => reject(new Error("Cannot read ZIP entry.")));
    stream.on("end", () => resolve(csv + decoder.decode()));
    stream.resume();
  });
  const parsed = Papa.parse(text, {header: true, delimiter: ",", skipEmptyLines: "greedy"});
  const missing = columns.filter(key => !parsed.meta.fields?.includes(key));
  if (missing.length) throw new Error("Missing column: " + missing[0]);
  if (parsed.errors.length) throw new Error("Invalid CSV rows.");
  if (parsed.data.length > 25000) throw new Error("Too many CSV rows.");
  return parsed.data;
}

async function parseExport(file) {
  if (!file.name.toLowerCase().endsWith(".zip")) throw new Error("Choose a Letterboxd ZIP.");
  if (file.size > maxBytes) throw new Error("ZIP exceeds 10 MB.");
  let zip;
  try {
    zip = await JSZip.loadAsync(file);
  } catch {
    throw new Error("Cannot open ZIP.");
  }
  const entries = Object.keys(zip.files);
  const ratings = entries.find(path => /^(?:[^/]+\/)?ratings\.csv$/.test(path)
    && !/^(deleted|orphaned|__MACOSX)\//.test(path));
  if (!ratings) throw new Error("Missing ratings.csv.");
  const folder = ratings.slice(0, -"ratings.csv".length);
  const films = new Map();
  const diary = [];
  for (const name of ["ratings.csv", "watched.csv", "watchlist.csv", "diary.csv"]) {
    const entry = zip.file(folder + name);
    if (!entry) continue;
    const columns = ["Name", "Year"];
    if (name === "ratings.csv") columns.push("Rating");
    if (name === "diary.csv") columns.push("Watched Date");
    const rows = await readCSV(entry, columns);
    for (const row of rows) {
      const title = row.Name.trim();
      if (!title) continue;
      if (title.length > 250) throw new Error("Film title too long.");
      const year = Number(row.Year);
      const key = JSON.stringify([title, year]);
      if (!films.has(key)) {
        const validYear = Number.isInteger(year) && year >= 1800 && year <= 2200;
        films.set(key, {id: films.size, title, year: validYear ? year : null, rating: null,
                        watched: false, watchedDate: null, watchlist: false, unmatched: !validYear});
      }
      const film = films.get(key);
      // Diary URLs point to a member's log entry, not the film.
      if (name !== "diary.csv" && row["Letterboxd URI"]) {
        film.letterboxdUrl = row["Letterboxd URI"].trim();
      }
      if (name !== "watchlist.csv") film.watched = true;
      if (name === "diary.csv") {
        const date = row["Watched Date"];
        if (/^(19|20)\d{2}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date))) {
          diary.push({date, film: film.id, rewatch: row.Rewatch?.toLowerCase() === "yes"});
          if (!film.watchedDate || date > film.watchedDate) film.watchedDate = date;
        }
      }
      if (name === "ratings.csv") {
        const rating = Number(row.Rating);
        if (!(rating >= 0.5 && rating <= 5 && Number.isInteger(rating * 2))) {
          throw new Error("Invalid rating.");
        }
        film.rating = rating;
      }
      if (name === "watchlist.csv") film.watchlist = true;
      if (films.size > maxFilms) throw new Error("Limit: 5,000 films.");
    }
  }
  if (!films.size) throw new Error("No films found.");
  return {films: [...films.values()], diary};
}

async function requestBatch(batch) {
  const body = JSON.stringify(batch.map(({title, year}) => ({title, year})));
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch("/api/enrich", {
      method: "POST", headers: {"Content-Type": "application/json"}, body,
    });
    if (response.status === 429 && attempt < 2) {
      const seconds = Number(response.headers.get("Retry-After")) || 5;
      message.textContent = "Rate limit. Retrying in " + seconds + "s.";
      await new Promise(resolve => setTimeout(resolve, seconds * 1000));
      continue;
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Matching failed.");
    return result.films;
  }
}

async function enrichFilms(data) {
  const films = data.films;
  choose.disabled = true;
  message.replaceChildren();
  // Refresh older sessions once. Explicit nulls are completed lookups.
  const pending = films.filter(f => f.year && (!f.checked || !("budget" in f) || !("revenue" in f)));
  progress.hidden = false;
  progress.max = films.length;
  progress.value = films.length - pending.length;
  try {
    for (let i = 0; i < pending.length; i += 8) {
      message.textContent = "Matching films · " + progress.value + " / " + films.length;
      const batch = pending.slice(i, i + 8);
      const results = await requestBatch(batch);
      batch.forEach((film, index) => Object.assign(film, results[index], {checked: true}));
      progress.value += batch.length;
    }
    message.textContent = "";
    if (pending.length) renderBasic(data);
    renderMetadata(films);
    saveSession();
  } catch (error) {
    message.textContent = error instanceof TypeError ? "Connection failed." : error.message;
    const retry = node("button", "Retry");
    retry.onclick = () => enrichFilms(data);
    message.append(retry);
  } finally {
    progress.hidden = true;
    choose.disabled = false;
  }
}

function showExport(data) {
  // Only the public landing page is indexable. Results have no shareable URL.
  if (!document.querySelector('meta[name="robots"]')) {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex, nosnippet";
    document.head.append(robots);
  }
  current = data;
  byId("instructions").hidden = true;
  drop.classList.add("compact");
  drop.querySelector("strong").textContent = "Letterboxd export";
  choose.textContent = "Change ZIP";
  byId("clear").hidden = false;
  renderBasic(data);
  return enrichFilms(data);
}

async function analyze(file) {
  if (!file || choose.disabled) return;
  choose.disabled = true;
  message.textContent = "Reading export…";
  byId("dashboard").hidden = true;
  try {
    const data = await parseExport(file);
    await showExport(data);
  } catch (error) {
    message.textContent = error.message;
    byId("dashboard").hidden = !current;
  } finally {
    choose.disabled = false;
    fileInput.value = "";
  }
}

choose.disabled = false;
choose.onclick = () => fileInput.click();
fileInput.onchange = () => analyze(fileInput.files[0]);
drop.ondragover = event => {
  event.preventDefault();
  drop.classList.add("over");
};
drop.ondragleave = () => drop.classList.remove("over");
drop.ondrop = event => {
  event.preventDefault();
  drop.classList.remove("over");
  analyze(event.dataTransfer.files[0]);
};

try {
  const saved = sessionStorage.getItem(sessionKey) || sessionStorage.getItem("mla-export");
  if (saved) {
    showExport(JSON.parse(saved));
    sessionStorage.removeItem("mla-export");
  }
} catch {
  message.textContent = "Session unavailable. Choose a ZIP.";
}
