function groupFilms(films, key) {
  const groups = new Map();
  for (const film of films) {
    for (const label of new Set(groupLabels(film, key))) {
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(film);
    }
  }
  return [...groups].filter(([, rows]) => rows.length >= 3)
                    .sort((a, b) => b[1].length - a[1].length);
}

function heatmap(parent, corner, columns, rows) {
  const grid = node("table", null, "heat");
  const header = grid.createTHead().insertRow();
  for (const label of [corner, ...columns]) header.append(node("th", label));
  const max = Math.max(1, ...rows.flatMap(([, values]) => values));
  const body = grid.createTBody();
  for (const [label, values] of rows) {
    const row = body.insertRow();
    row.append(node("th", label));
    values.forEach((value, i) => {
      const cell = row.insertCell();
      if (value == null) return;
      cell.textContent = value || "·";
      cell.title = label + " · " + columns[i] + " · " + value;
      cell.style.backgroundColor = "rgba(84, 218, 153," + (0.04 + 0.88 * value / max) + ")";
      if (value > max / 2) cell.style.color = "#0e161f";
    });
  }
  const scroll = node("div", null, "matrix");
  scroll.append(grid);
  parent.replaceChildren(scroll);
}

function calendar(diary) {
  const days = new Map();
  for (const {date} of diary) days.set(date, (days.get(date) || 0) + 1);
  const dates = [...days.keys()].sort();
  const latest = dates.at(-1);
  const block = section(byId("calendar"), "Watch calendar");
  const range = node("select");
  range.id = "calendar-range";
  range.setAttribute("aria-label", "Calendar range");
  range.add(new Option("Range", ""));
  range.options[0].disabled = true;
  for (const [label, value] of [["30 days", "30d"], ["6 months", 6], ["1 year", 12],
                                ["3 years", 36], ["5 years", 60], ["All time", "all"]]) {
    range.add(new Option(label, value));
  }
  const year = node("select");
  year.id = "calendar-year";
  year.setAttribute("aria-label", "Calendar year");
  year.add(new Option("Year", ""));
  year.options[0].disabled = true;
  for (const y of new Set(dates.map(d => d.slice(0, 4)).reverse())) year.add(new Option(y, y));
  year.selectedIndex = 1;
  const count = node("small");
  const controls = node("div", null, "controls");
  controls.append(count, range, year);
  block.firstChild.append(controls);
  const body = node("div");
  block.append(body);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const columns = Array.from({length: 31}, (_, i) => i + 1);
  const iso = date => date.toISOString().slice(0, 10);

  function draw() {
    let start = dates[0];
    let end = latest;
    if (year.value) {
      start = year.value + "-01-01";
      end = year.value + "-12-31";
    } else if (range.value === "30d") {
      start = iso(new Date(Date.parse(end) - 29 * 86400000));
    } else if (range.value !== "all") {
      // Clamp the anniversary at month end, then exclude that boundary.
      const [y, m, d] = end.split("-").map(Number);
      const month = m - Number(range.value);
      const last = new Date(Date.UTC(y, month, 0)).getUTCDate();
      start = iso(new Date(Date.UTC(y, month - 1, Math.min(d, last) + 1)));
    }
    const n = diary.filter(e => e.date >= start && e.date <= end).length;
    count.textContent = "n = " + n;
    body.dataset.period = start + " – " + end;
    const rows = [];
    const long = !year.value && (range.value === "all" || Number(range.value) > 12);
    if (long) {
      const totals = new Map();
      for (const [date, value] of days) {
        if (date < start || date > end) continue;
        const key = date.slice(0, 7);
        totals.set(key, (totals.get(key) || 0) + value);
      }
      for (let y = Number(start.slice(0, 4)); y <= Number(end.slice(0, 4)); y++) {
        rows.push([y, months.map((_, i) => {
          const key = y + "-" + String(i + 1).padStart(2, "0");
          return key < start.slice(0, 7) || key > end.slice(0, 7) ? null : totals.get(key) || 0;
        })]);
      }
      heatmap(body, "Year", months, rows);
      return;
    }
    const cursor = new Date(start.slice(0, 7) + "-01");
    while (iso(cursor) <= end) {
      const key = iso(cursor).slice(0, 7);
      const length = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0)).getUTCDate();
      const label = months[cursor.getUTCMonth()] + (year.value ? "" : " " + cursor.getUTCFullYear());
      rows.push([label, columns.map(day => {
        const date = key + "-" + String(day).padStart(2, "0");
        return day > length || date < start || date > end ? null : days.get(date) || 0;
      })]);
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }
    heatmap(body, "Day", columns, rows);
  }
  year.onchange = () => { range.value = ""; draw(); };
  range.onchange = () => { year.value = ""; draw(); };
  draw();
}

function watchCharts(diary, rated) {
  const seen = new Set();
  const totals = new Map();
  for (const event of [...diary].sort((a, b) => a.date.localeCompare(b.date))) {
    if (event.film == null) continue;
    seen.add(event.film);
    totals.set(event.date.slice(0, 7), seen.size);
  }
  if (totals.size) {
    plot(byId("activity"), "Cumulative films watched", seen.size, [...totals.keys()],
         [...totals.values()], green, "line", "Watch month", "Distinct films");
  }
  const dated = rated.filter(f => f.watchedDate).sort((a, b) => a.watchedDate.localeCompare(b.watchedDate));
  if (dated.length) {
    const months = new Map();
    for (const film of dated) {
      const key = film.watchedDate.slice(0, 7);
      if (!months.has(key)) months.set(key, []);
      months.get(key).push(film.rating);
    }
    plot(byId("activity"), "Rating timeline", dated.length, [...months.keys()],
         [...months.values()].map(average), muted, "line", "Last watch month", "Mean stars");
  }
  calendar(diary);
}

function boxPlots(parent, title, groups) {
  if (!groups.length) return;
  const block = section(parent, title, "Stars · min to max");
  const scale = node("div", null, "box-row");
  scale.append(node("small", "Group (n)"));
  const ticks = node("div", null, "ticks");
  for (let i = 0; i <= 5; i++) ticks.append(node("span", i));
  scale.append(ticks);
  block.append(scale);
  for (const [name, films] of groups) {
    const values = films.map(film => film.rating).sort((a, b) => a - b);
    function quantile(fraction) {
      const index = fraction * (values.length - 1);
      const lower = values[Math.floor(index)];
      return lower + (values[Math.ceil(index)] - lower) * (index % 1);
    }
    const summary = [0, 0.25, 0.5, 0.75, 1].map(quantile);
    const [min, q1, median, q3, max] = summary;
    const row = node("div", null, "box-row");
    row.title = "Min · Q1 · median · Q3 · max: " + summary.join(" · ");
    const plot = node("div", null, "boxes");
    for (const [style, start, end] of [["whisker", min, max], ["quartiles", q1, q3], ["median", median, median]]) {
      const part = node("i", null, style);
      part.style.left = start * 20 + "%";
      part.style.width = (end - start) * 20 + "%";
      plot.append(part);
    }
    row.append(node("span", name + " (" + values.length + ")"), plot);
    block.append(row);
  }
}

function filmCharts(rated) {
  const axes = {year: "Release year", crowd: "TMDB stars", runtime: "Runtime (min)", popularity: "Popularity"};
  for (const [key, label] of Object.entries(axes)) {
    const points = rated.filter(f => Number.isFinite(f[key])).map(f => ({
      x: f[key], y: f.rating, film: f.title + (f.year ? " (" + f.year + ")" : ""),
    }));
    if (points.length) {
      plot(byId("scatters"), "Rating vs. " + label, points.length, [], points,
           "#54da99a8", "scatter", label, "My stars");
    }
  }

  const target = byId("breakdown");
  const genres = groupFilms(rated, "genres");
  const decades = groupFilms(rated, "decade").sort(([a], [b]) => a.localeCompare(b));
  if (genres.length && decades.length) {
    const columns = decades.map(([label]) => label);
    const rows = genres.map(([name, films]) => {
      const counts = columns.map(label => films.filter(f => groupLabels(f, "decade")[0] === label).length);
      return [name, counts];
    });
    const n = rated.filter(f => columns.includes(groupLabels(f, "decade")[0]) &&
      genres.some(([name]) => f.genres?.includes(name))).length;
    if (n) {
      const block = section(target, "Genre × decade", "n = " + n + " films");
      const body = node("div");
      block.append(body);
      heatmap(body, "Genre", columns, rows);
    }
  }
  const pair = node("div", null, "pair");
  target.append(pair);
  if (genres.length >= 3) {
    const top = genres.slice(0, 8);
    const unique = new Set(top.flatMap(([, films]) => films));
    plot(pair, "Films by genre", unique.size, top.map(([name]) => name),
         top.map(([, films]) => films.length), green, "radar");
  }
  boxPlots(pair, "Ratings by decade", decades);
  boxPlots(target, "Ratings by genre", genres);

  const fields = {directors: "Directors", cast: "Actors", countries: "Countries", language: "Languages"};
  for (const [key, title] of Object.entries(fields)) {
    const groups = groupFilms(rated, key).slice(0, 8);
    if (!groups.length) continue;
    const block = section(byId(key === "countries" ? "geography" : "leaders"), "Top " + title.toLowerCase(), "n ≥ 3");
    block.dataset.field = key;
    const rows = groups.map(([name, films]) => [
      name, films.length, average(films.map(f => f.rating)).toFixed(2) + " ★",
    ]);
    table(block, [title, "Rated films", "Average"], rows);
  }
}
