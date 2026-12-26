function recommendations(films) {
  const rated = films.filter(f => f.rating != null);
  const queue = films.filter(f => f.watchlist && !f.watched && f.rating == null);
  if (!queue.length) return;
  const history = new Map();
  for (const key of ["directors", "genres"]) {
    for (const [name, group] of groupFilms(rated, key)) {
      history.set(name, {mean: average(group.map(f => f.rating)), count: group.length});
    }
  }
  const rows = [];
  for (const film of queue) {
    const names = [...(film.directors || []), ...(film.genres || [])];
    const matches = names.filter(name => history.has(name));
    matches.sort((a, b) => history.get(b).mean - history.get(a).mean);
    const name = matches[0];
    if (!name && !film.crowd) continue;
    const match = history.get(name);
    const reason = match ? name + " · " + match.mean.toFixed(2) + " ★ across " + match.count + " films"
                         : "TMDB · " + film.crowd.toFixed(2) + " ★";
    rows.push({film, reason, score: film.prediction ?? match?.mean ?? film.crowd});
  }
  if (!rows.length) return;
  rows.sort((a, b) => b.score - a.score);
  const block = section(byId("picks"), "Watchlist picks", "n = " + queue.length);
  table(block, ["Film", "Reason"], rows.slice(0, 8).map(row => [row.film.title, row.reason]));
}

function printChart(chart) {
  const canvas = node("canvas");
  const config = chart.config;
  const radar = config.type === "radar";
  canvas.width = 650;
  canvas.height = radar ? 275 : 220;
  const options = {
    responsive: false, animation: false, devicePixelRatio: 2, events: [],
    plugins: {legend: {display: false}}, scales: {},
  };
  for (const [key, axis] of Object.entries(config.options.scales)) {
    options.scales[key] = {
      beginAtZero: axis.beginAtZero, max: axis.max,
      title: {...axis.title, color: "#21362d"},
      ticks: {...axis.ticks, color: "#304539"},
      grid: {color: "#dce6e0", display: key !== "x"},
      pointLabels: {color: "#21362d"},
    };
  }
  const dataset = {...chart.data.datasets[0], borderColor: "#167349", backgroundColor: "#167349b0"};
  const copy = new Chart(canvas, {type: config.type, data: {labels: chart.data.labels, datasets: [dataset]}, options});
  copy.resize(650, radar ? 300 : 220);
  copy.update("none");
  const image = node("img");
  image.src = canvas.toDataURL();
  image.alt = chart.canvas.getAttribute("aria-label");
  copy.destroy();
  return image;
}

function reportBlock(report, source) {
  const block = source.cloneNode(true);
  block.querySelectorAll("select,button,.strip,.controls,.map-detail").forEach(el => el.remove());
  block.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
  block.removeAttribute("id");
  block.querySelectorAll("[data-value] b").forEach(el => {
    el.textContent = el.parentElement.dataset.value;
  });
  for (const row of block.querySelectorAll(".box-row[title]")) {
    row.append(node("small", row.title.split(": ")[1]));
  }
  const canvas = source.querySelector("canvas");
  if (canvas) block.querySelector(".plot").replaceWith(printChart(Chart.getChart(canvas)));
  report.append(block);
  return block;
}

function buildReport(films) {
  const report = node("article");
  report.id = "report";
  report.append(node("h1", "My Letterboxd Analytics"), node("p",
    document.querySelector("main h1").textContent + " · " + new Date().toLocaleDateString()));
  const watched = films.filter(f => f.watched ?? !f.watchlist);
  reportBlock(report, byId("stats")).className = "numbers";
  report.append(document.querySelector("footer").cloneNode(true));
  for (const source of document.querySelectorAll("#distributions section, #activity section, #scatters section, #breakdown section, #leaders section, #geography section, #picks section")) {
    const copy = reportBlock(report, source);
    if (source.regions) {
      copy.querySelector(".heading").append(node("small", source.querySelector("select").selectedOptions[0].text));
      table(report, ["Production country", "Films", "Average ★"], [...source.regions.values()]
        .sort((a,b) => b.count - a.count).map(r => [r.name, r.count, r.mean?.toFixed(2) ?? "—"]));
    }
  }
  const year = document.querySelector("#calendar select");
  if (year) {
    const original = year.value;
    for (const option of year.options) {
      year.value = option.value;
      year.onchange();
      const copy = reportBlock(report, byId("calendar").firstChild);
      copy.querySelector("h2").textContent += " · " + year.value + " · " + byId("calendar").querySelector("small").textContent;
    }
    year.value = original;
    year.onchange();
  }
  if (!byId("metadata").hidden) {
    const dimension = byId("dimension");
    const original = dimension.value;
    for (const option of dimension.options) {
      dimension.value = option.value;
      rankings(films);
      if (byId("groups").querySelector("table")) {
        const block = section(report, "Highest rated · " + option.text);
        block.append(byId("groups").firstChild.cloneNode(true));
      }
    }
    dimension.value = original;
    rankings(films);
    const crowd = films.filter(f => f.rating != null && f.crowd != null);
    if (crowd.length) {
      const block = section(report, "Me vs. TMDB", "n = " + crowd.length);
      reportBlock(block, byId("comparison"));
      const gap = f => f.rating - f.crowd;
      crowd.sort((a,b) => gap(b) - gap(a));
      for (const [label, sorted] of [
        ["Most underrated by TMDB", crowd.filter(f => gap(f) > 0)],
        ["Most overrated by TMDB", crowd.filter(f => gap(f) < 0).reverse()],
      ]) {
        if (!sorted.length) continue;
        const highlights = section(report, label);
        table(highlights, ["Film", "My stars", "TMDB", "Gap"], sorted.slice(0, 10).map(f =>
          [f.title, f.rating, f.crowd.toFixed(2), signed(gap(f))]));
      }
    }
    const missed = films.filter(f => f.unmatched);
    if (missed.length) {
      report.append(node("h2", "Unmatched films"));
      table(report, ["Film", "Year"], missed.map(f => [f.title, f.year || "—"]));
    }
  }
  if (byId("model")) {
    report.append(node("h2", "Machine Learning", "part"));
    for (const block of byId("model").children) {
      if (block.matches("section") && !block.querySelector(".strip")) reportBlock(report, block);
    }
    const predictions = films.filter(f => f.prediction != null).sort((a,b) => b.prediction - a.prediction);
    if (predictions.length) {
      report.append(node("h2", "Watchlist predictions"));
      table(report, ["Rank", "Film", "Year", "Predicted ★"], predictions.map((f,i) =>
        [i + 1, f.title, f.year, f.prediction.toFixed(2)]));
    }
  }
  report.append(node("h2", "Catalogue · " + watched.length + " films", "part"));
  watched.sort((a,b) => a.title.localeCompare(b.title));
  table(report, ["Title", "Year", "Rating ★", "TMDB ★", "Gap", "Min", "Popularity"], watched.map(f =>
    [f.title, f.year || "—", f.rating ?? "—", f.crowd?.toFixed(2) ?? "—",
     f.rating != null && f.crowd != null ? signed(f.rating - f.crowd) : "—",
     f.runtime ?? "—", f.popularity?.toFixed(2) ?? "—"]));
  return report;
}

async function exportReport(films) {
  const button = byId("export");
  button.disabled = true;
  try {
    await mapReady;
    await document.fonts.ready;
    byId("report")?.remove();
    const report = buildReport(films);
    document.body.append(report);
    await Promise.all([...report.querySelectorAll("img")].map(image => image.decode()));
    window.print();
  } catch (error) {
    console.error(error);
    byId("status").textContent = "Could not prepare PDF. Please retry.";
  } finally {
    button.disabled = false;
  }
}

window.addEventListener("afterprint", () => byId("report")?.remove());
