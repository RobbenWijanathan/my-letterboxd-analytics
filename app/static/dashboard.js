const byId = id => document.getElementById(id);
const green = "#54da99";
const muted = "#829bb0";
const charts = [];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function countUp(number) {
  const text = number.textContent;
  const value = Number(text);
  if (!value || reducedMotion.matches) return;
  const decimals = text.split(".")[1]?.length || 0;
  const sign = text.startsWith("+") ? "+" : "";
  const start = performance.now();
  function tick(now) {
    const progress = Math.max(0, (now - start) / 580);
    if (progress >= 1 || reducedMotion.matches || !number.isConnected) {
      number.textContent = text;
      return;
    }
    number.textContent = sign + (value * (1 - (1 - progress) ** 3)).toFixed(decimals);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

const reveal = new IntersectionObserver(entries => {
  let delay = 0;
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    reveal.unobserve(target);
    target.style.setProperty("--delay", delay + "ms");
    target.classList.add("visible");
    if (target.matches(".stat")) countUp(target.querySelector("b"));
    delay = Math.min(180, delay + 45);
  }
});

function observe(element) {
  element.classList.add("reveal");
  reveal.observe(element);
}

function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function section(parent, title, note) {
  const block = node("section");
  const heading = node("div", null, "heading");
  heading.append(node("h2", title));
  if (note) heading.append(node("small", note));
  block.append(heading);
  parent.append(block);
  observe(block);
  return block;
}

function table(parent, headers, rows) {
  const grid = node("table");
  const head = grid.createTHead().insertRow();
  for (const label of headers) head.append(node("th", label));
  const body = grid.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    for (const value of values) row.insertCell().textContent = value;
  }
  parent.append(grid);
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function signed(value) {
  return (value > 0 ? "+" : "") + value.toFixed(2);
}

function stats(parent, items) {
  parent.replaceChildren();
  for (const [label, value, star] of items) {
    const stat = node("div", null, "stat");
    stat.dataset.value = value;
    stat.append(node("b", value));
    if (star) stat.append(node("i", "★"));
    stat.append(node("span", label));
    parent.append(stat);
    observe(stat);
  }
}

function poster(film, score, caption, item = node("figure")) {
  item.tabIndex = 0;
  const cover = node("div", null, "cover");
  const title = film.title + (film.year ? " (" + film.year + ")" : "");
  cover.append(node("span", title));
  if (film.poster_path && /^\/[\w.-]+$/.test(film.poster_path)) {
    const img = node("img");
    img.alt = title;
    img.loading = "lazy";
    img.onerror = () => img.remove();
    img.src = "https://image.tmdb.org/t/p/w342" + film.poster_path;
    cover.append(img);
  }
  const info = title + "\n" + (score == null ? "Unrated" : score + " ★");
  item.setAttribute("aria-label", info);
  cover.append(node("strong", info));
  item.append(cover, node("figcaption", caption));
  return item;
}

function rollPosters(strip, track, controls, update) {
  const count = track.childElementCount;
  const toggle = node("button", null, "playback");
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 16 16");
  icon.setAttribute("aria-hidden", "true");
  const symbol = document.createElementNS(icon.namespaceURI, "path");
  icon.append(symbol);
  toggle.append(icon);
  controls.prepend(toggle);
  let motion;
  let paused = false;

  function play() {
    const step = track.children[1].getBoundingClientRect().left - track.firstChild.getBoundingClientRect().left;
    const offset = strip.scrollLeft;
    // A final viewport of repeated covers keeps the seam out of sight.
    for (const original of [...track.children].slice(0, 6)) {
      const copy = original.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      copy.tabIndex = -1;
      track.append(copy);
    }
    strip.classList.add("running");
    strip.scrollLeft = 0;
    motion = track.animate([{transform: "translateX(0)"}, {transform: "translateX(-" + count * step + "px)"}],
                           {duration: count * 11000, iterations: Infinity});
    motion.currentTime = offset / step * 11000;
    if (strip.matches(":hover")) motion.pause();
    update();
  }

  function manual() {
    if (!motion) return;
    const offset = strip.getBoundingClientRect().left - track.getBoundingClientRect().left;
    motion.cancel();
    motion = null;
    while (track.childElementCount > count) track.lastChild.remove();
    strip.classList.remove("running");
    strip.scrollTo({left: offset, behavior: "instant"});
    update();
  }

  function setButton() {
    symbol.setAttribute("d", paused ? "M4 2L14 8L4 14Z" : "M3 2h4v12H3zM9 2h4v12H9z");
    toggle.setAttribute("aria-label", paused ? "Play posters" : "Pause posters");
  }
  function refresh() {
    manual();
    toggle.hidden = reducedMotion.matches || count <= Number(getComputedStyle(strip).getPropertyValue("--columns"));
    if (!toggle.hidden && !paused) play();
    setButton();
  }
  toggle.onclick = () => {
    paused = !paused;
    if (paused) motion?.pause();
    else if (motion) motion.play();
    else play();
    setButton();
  };
  strip.onmouseenter = () => motion?.pause();
  strip.onmouseleave = () => { if (!paused) motion?.play(); };
  function browse() {
    if (!motion) return;
    paused = true;
    refresh();
  }
  strip.addEventListener("touchstart", browse, {passive: true});
  strip.addEventListener("wheel", event => { if (event.deltaX) browse(); }, {passive: true});
  strip.onfocusin = browse;
  controls.addEventListener("click", event => {
    if (!toggle.contains(event.target)) browse();
  }, true);
  const resize = new ResizeObserver(refresh);
  resize.observe(strip);
  reducedMotion.addEventListener("change", refresh);
  return () => {
    resize.disconnect();
    reducedMotion.removeEventListener("change", refresh);
    motion?.cancel();
  };
}

let stopPosters;

function shelf(parent, title, films, mode = "rating") {
  const block = section(parent, title);
  block.posterData = {films, mode};
  if (!films.length) {
    block.append(node("div", mode === "prediction" ? "Watchlist empty" : "No films", "empty"));
    return;
  }

  const strip = node("div", null, "strip");
  const track = node("div", null, "track");
  strip.append(track);
  // Keep the full scroll range, but build covers only near the visible row.
  const pending = new WeakMap();
  function mount(item) {
    const data = pending.get(item);
    if (!data) return;
    nearby.unobserve(item);
    pending.delete(item);
    poster(data.film, data.score, data.caption, item);
  }
  const nearby = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) mount(entry.target);
    }
  }, {root: strip, rootMargin: "0px 600px"});
  track.onfocusin = event => mount(event.target);
  for (const [index, film] of films.entries()) {
    let score = film.rating;
    let caption = "★".repeat(Math.floor(score)) + (score % 1 ? "½" : "");
    if (mode === "prediction") {
      score = film.prediction.toFixed(2);
      caption = "#" + (index + 1) + " · " + score + " ★";
    }
    if (mode === "gap") caption = signed(film.rating - film.crowd) + " ★";
    if (index < 12) {
      track.append(poster(film, score, caption));
      continue;
    }
    const item = node("figure");
    item.tabIndex = 0;
    pending.set(item, {film, score, caption});
    track.append(item);
    nearby.observe(item);
  }
  const controls = node("div", null, "controls");
  const range = node("small");
  controls.append(range);
  for (const direction of [-1, 1]) {
    const button = node("button");
    button.setAttribute("aria-label", (direction < 0 ? "Previous " : "Next ") + title);
    button.onclick = () => strip.scrollBy({left: direction * strip.clientWidth});
    controls.append(button);
  }
  block.firstChild.append(controls);
  block.append(strip);

  function update() {
    const style = getComputedStyle(strip);
    const count = Number(style.getPropertyValue("--columns"));
    const step = track.firstChild.getBoundingClientRect().width + parseFloat(style.getPropertyValue("--gap"));
    const first = Math.round(strip.scrollLeft / step);
    const moving = strip.classList.contains("running");
    range.textContent = moving ? films.length + " films" :
      (first + 1) + "–" + Math.min(first + count, films.length) + " of " + films.length;
    range.nextElementSibling.disabled = !moving && first === 0;
    controls.lastChild.disabled = !moving && first + count >= films.length;
  }
  strip.onscroll = update;
  new ResizeObserver(update).observe(strip);
  if (mode === "rating") stopPosters = rollPosters(strip, track, controls, update);
  update();
}

function plot(parent, title, n, labels, values, color = green, type = "bar", xLabel = "", yLabel = "Films") {
  const block = section(parent, title, "n = " + n);
  const area = node("div", null, "plot");
  if (type === "line") area.classList.add("line");
  const canvas = node("canvas");
  canvas.setAttribute("aria-label", title);
  canvas.setAttribute("role", "img");
  area.append(canvas);
  block.append(area);
  const line = type === "line";
  const scatter = type === "scatter";
  const radar = type === "radar";
  const axis = text => ({display: true, text, color: "#a4b6c6"});
  const scales = {
    x: {title: axis(xLabel), grid: {display: false}, ticks: {color: "#a4b6c6", maxRotation: 0, maxTicksLimit: 9}},
    y: {title: axis(yLabel), beginAtZero: true, grid: {color: "#2b3844"}, ticks: {precision: 0, color: "#93a9ba"}},
  };
  const plugins = {legend: {display: false}};
  if (line) scales.x.ticks.maxTicksLimit = 4;
  if (scatter) {
    scales.y.max = 5.2;
    scales.y.ticks.stepSize = 1;
    scales.y.ticks.callback = value => Number.isInteger(value) ? value : "";
    if (xLabel === "Release year") {
      scales.x.ticks.format = {useGrouping: false};
      scales.x.ticks.precision = 0;
    }
    plugins.tooltip = {callbacks: {
      title: items => items.map(item => item.raw.film),
      label: item => xLabel + ": " + item.raw.x + " · " + item.raw.y + " ★",
    }};
  }
  if (radar) area.classList.add("radar");
  const chart = new Chart(canvas, {
    type,
    data: {labels, datasets: [{
      label: title, data: values, backgroundColor: color, borderColor: color,
      borderRadius: 2, borderWidth: line || radar ? 2 : 0, pointRadius: 3, maxBarThickness: 42,
      pointHitRadius: 4, fill: false,
    }]},
    options: {
      animation: false, maintainAspectRatio: false,
      plugins,
      scales: radar ? {r: {
        beginAtZero: true, grid: {color: "#425260"}, angleLines: {color: "#425260"},
        pointLabels: {color: "#c5d3df"}, ticks: {showLabelBackdrop: false, color: "#a4b6c6"},
      }} : scales,
    },
  });
  charts.push(chart);
}

function histogram(parent, title, values, labels, color) {
  const counts = new Map(labels.map(label => [label, 0]));
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  plot(parent, title, values.length, [...counts.keys()], [...counts.values()], color, "bar",
       title === "Rating distribution" ? "Stars" : title);
}

function renderBasic({films, diary}) {
  byId("geography").replaceChildren();
  byId("picks").replaceChildren();
  byId("export").onclick = () => exportReport(films);
  stopPosters?.();
  reveal.disconnect();
  for (const chart of charts.splice(0)) chart.destroy();
  for (const id of ["favorites", "distributions", "activity", "calendar", "scatters", "breakdown", "leaders"]) {
    byId(id).replaceChildren();
  }
  byId("dashboard").hidden = false;
  byId("metadata").hidden = true;
  const rated = films.filter(f => f.rating != null).sort((a, b) => b.rating - a.rating);
  const scores = rated.map(f => f.rating);
  const watched = films.filter(f => f.watched ?? (!f.watchlist || f.rating != null));
  const years = watched.map(f => f.year).filter(Boolean).sort((a, b) => a - b);
  stats(byId("stats"), [
    ["Films rated", rated.length],
    ["Average rating", rated.length ? average(scores).toFixed(2) : "—", true],
    ["Five-star films", scores.filter(score => score === 5).length],
    ["Diary entries", diary.length],
    ["Rewatches", diary.filter(d => d.rewatch).length],
    ["Watchlist", films.filter(f => f.watchlist).length],
  ]);

  if (rated.length) {
    shelf(byId("favorites"), "Top rated", rated);
    histogram(byId("distributions"), "Rating distribution", scores,
              [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5], green);
  }
  if (years.length) {
    const decades = years.map(year => Math.floor(year / 10) * 10 + "s");
    histogram(byId("distributions"), "Release decades", decades, [...new Set(decades)], muted);
    histogram(byId("activity"), "Release years", years, [...new Set(years)], muted);
  }
  if (diary.length) {
    const months = diary.map(entry => entry.date.slice(0, 7)).sort();
    const totals = new Map();
    for (const month of months) totals.set(month, (totals.get(month) || 0) + 1);
    const start = new Date(months[0] + "-01");
    const end = new Date(months.at(-1) + "-01");
    const labels = [];
    while (start <= end) {
      labels.push(start.toISOString().slice(0, 7));
      start.setUTCMonth(start.getUTCMonth() + 1);
    }
    plot(byId("activity"), "Monthly viewings", months.length, labels,
         labels.map(month => totals.get(month) || 0), green, "line", "Watch month", "Viewings");
    watchCharts(diary, rated);
  }
  filmCharts(rated);
  catalogue(watched);
}

function groupLabels(film, key) {
  if (key === "decade") return film.year ? [Math.floor(film.year / 10) * 10 + "s"] : [];
  if (key === "language") return film.language ? [film.language.toUpperCase()] : [];
  if (key === "runtime") {
    if (!film.runtime) return [];
    if (film.runtime < 90) return ["Under 90 min"];
    if (film.runtime < 120) return ["90–119 min"];
    if (film.runtime < 150) return ["120–149 min"];
    return ["150+ min"];
  }
  return film[key] || [];
}

function rankings(films) {
  const select = byId("dimension");
  const groups = groupFilms(films.filter(f => f.rating != null), select.value);
  const rows = groups.map(([name, films]) => [name, films.map(f => f.rating)]);
  rows.sort((a, b) => average(b[1]) - average(a[1]) || b[1].length - a[1].length);
  const target = byId("groups");
  target.replaceChildren();
  if (!rows.length) {
    target.append(node("div", "No groups with 3+ rated films", "empty"));
    return;
  }
  table(target, [select.selectedOptions[0].text, "Films", "Average"],
        rows.slice(0, 10).map(([label, ratings]) => [label, ratings.length, average(ratings).toFixed(2) + " ★"]));
}

function renderMetadata(films) {
  byId("metadata").hidden = false;
  worldMap(films);
  recommendations(films);
  for (const block of document.querySelectorAll("#metadata > section, #unmatched")) observe(block);
  byId("dimension").onchange = () => rankings(films);
  rankings(films);
  const crowd = films.filter(f => f.rating != null && f.crowd != null);
  const gap = f => f.rating - f.crowd;
  crowd.sort((a, b) => gap(b) - gap(a));
  byId("coverage").textContent = "n = " + crowd.length;
  const comparison = byId("comparison");
  const differences = byId("differences");
  differences.replaceChildren();
  comparison.replaceChildren();
  if (crowd.length) {
    stats(comparison, [
      ["My average", average(crowd.map(f => f.rating)).toFixed(2), true],
      ["TMDB average", average(crowd.map(f => f.crowd)).toFixed(2), true],
      ["Mean gap", signed(average(crowd.map(gap)))],
    ]);
    shelf(differences, "Most underrated by TMDB", crowd.filter(f => gap(f) > 0), "gap");
    shelf(differences, "Most overrated by TMDB", crowd.filter(f => gap(f) < 0).reverse(), "gap");
  } else {
    comparison.append(node("span", "No comparable ratings", "empty"));
  }

  const missed = films.filter(f => f.unmatched);
  const list = byId("unmatched");
  list.querySelector("summary").textContent = "Unmatched films (" + missed.length + ")";
  const items = list.querySelector("ul");
  items.replaceChildren();
  for (const film of missed) items.append(node("li", film.title + " · " + (film.year || "—")));
}

function renderModel({films, metrics, importance}) {
  const panel = byId("model");
  const best = metrics.selected_model;
  for (const [title, scores, n] of [
    ["Cross-validation", metrics.cross_validation, metrics.cv_films],
    ["Time holdout", metrics.time_holdout, metrics.holdout_films],
  ]) {
    if (!n) continue;
    const block = section(panel, title, "n = " + n);
    const rows = [];
    for (const [model, score] of Object.entries(scores)) {
      let label = model;
      if (model === "Mean") label = "Mean baseline";
      if (model === "HistGradientBoosting") label = "Hist. gradient boosting";
      rows.push([label + (model === best ? " · Selected" : ""), score.MAE.toFixed(3),
                 score.RMSE.toFixed(3), score["within_0.5_pct"].toFixed(1) + "%"]);
    }
    table(block, ["Model", "MAE", "RMSE", "Within 0.5 ★"], rows);
  }
  const effects = Object.entries(importance || {}).sort((a, b) => b[1] - a[1]);
  const impact = section(panel, "Feature importance", best);
  if (effects.length) {
    table(impact, ["Feature", "Change in MAE"], effects.map(([key, value]) =>
      [key.replaceAll("_", " "), value.toFixed(4)]));
  } else {
    impact.append(node("div", importance ? "Insufficient validation data" : "Pending notebook export", "empty"));
  }
  const misses = films.filter(f => f.validation != null);
  const error = f => Math.abs(f.rating - f.validation);
  misses.sort((a, b) => error(b) - error(a));
  const errors = section(panel, "Biggest misses", "n = " + metrics.cv_films);
  if (misses.length) {
    table(errors, ["Film", "Actual", "Predicted", "Error"], misses.map(f =>
      [f.title, f.rating, f.validation.toFixed(2), error(f).toFixed(2)]));
  } else {
    errors.append(node("div", "Pending notebook export", "empty"));
  }
  const queue = films.filter(f => f.prediction != null).sort((a, b) => b.prediction - a.prediction);
  shelf(panel, "Watchlist predictions", queue, "prediction");
}

async function loadSnapshot() {
  const response = await fetch("/static/films.json", {cache: "no-cache"});
  if (!response.ok) {
    byId("status").textContent = "Snapshot missing. Run python -m src.export_web.";
    return;
  }
  const snapshot = await response.json();
  renderBasic(snapshot);
  renderMetadata(snapshot.films);
  renderModel(snapshot);
}

addDownloads();
if (byId("model")) loadSnapshot().catch(() => {
  byId("status").textContent = "Could not load film data.";
});
