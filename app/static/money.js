const moneyNote = "USD · Not adjusted for inflation";
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", maximumFractionDigits: 0,
});
const shortDollars = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", notation: "compact", maximumSignificantDigits: 3,
});

function compactUSD(value) {
  return value > 0 ? shortDollars.format(value) : "—";
}

function moneyAxis(label) {
  return {
    type: "logarithmic", beginAtZero: false,
    title: {display: true, text: label + " (USD, log)", color: "#a4b6c6"},
    ticks: {callback: compactUSD, maxTicksLimit: 5, maxRotation: 0, color: "#93a9ba"},
    grid: {color: "#2b3844"},
  };
}

function moneyScatter(parent, movies, x, y) {
  const points = movies.filter(f => f[x] > 0 && f[y] > 0).map(f => ({
    x: f[x], y: f[y], film: f.title + (f.year ? " (" + f.year + ")" : ""),
  }));
  if (points.length < 3) return;
  const labels = {budget: "Budget", revenue: "Revenue", rating: "My rating"};
  const scales = {x: moneyAxis(labels[x])};
  if (y === "revenue") scales.y = moneyAxis(labels[y]);
  const tooltip = {callbacks: {
    title: items => items.map(item => item.raw.film),
    label: ({raw}) => [
      labels[x] + ": " + dollars.format(raw.x),
      y === "rating" ? raw.y + " ★" : "Revenue: " + dollars.format(raw.y),
    ],
  }};
  plot(parent, labels[x] + " vs. " + labels[y], points.length, [], points,
       "#54da99a8", "scatter", labels[x], "My stars", {scales, tooltip});
}

function budgetTiers(parent, rated) {
  const bounds = [10, 50, 100, Infinity];
  const names = ["<$10M", "$10–<50M", "$50–<100M", "$100M+"];
  const tiers = names.map(name => ({name, films: []}));
  for (const film of rated) {
    const index = bounds.findIndex(limit => film.budget < limit * 1e6);
    tiers[index].films.push(film);
  }
  const groups = tiers.filter(group => group.films.length >= 3);
  if (groups.length < 2) return;
  const labels = groups.map(g => [g.name, "n = " + g.films.length]);
  const means = groups.map(g => average(g.films.map(f => f.rating)));
  const n = groups.reduce((sum, g) => sum + g.films.length, 0);
  const tooltip = {callbacks: {
    title: items => groups[items[0].dataIndex].name,
    label: item => item.raw.toFixed(2) + " ★ average",
    afterLabel: item => groups[item.dataIndex].films.slice(0, 3).map(f => f.title),
  }};
  const scales = {
    x: {ticks: {autoSkip: false, maxRotation: 0, color: "#a4b6c6", font: {size: 10}},
        grid: {display: false}, title: {display: true, text: "Budget (USD)", color: "#a4b6c6"}},
    y: {beginAtZero: true, max: 5, ticks: {stepSize: 1, color: "#93a9ba"},
        grid: {color: "#2b3844"}, title: {display: true, text: "Average stars", color: "#a4b6c6"}},
  };
  plot(parent, "Rating by budget tier", n, labels, means, green, "bar", "Budget (USD)",
       "Average stars", {scales, tooltip});
}

function moneyInsights(films) {
  const parent = byId("money");
  parent.replaceChildren();
  const movies = films.filter(f => f.watched && f.media_type === "movie" &&
                                   (f.budget > 0 || f.revenue > 0));
  if (!movies.length) return;
  const budgets = movies.filter(f => f.budget > 0).sort((a, b) => b.budget - a.budget);
  const revenues = movies.filter(f => f.revenue > 0).sort((a, b) => b.revenue - a.revenue);
  const ratio = f => f.revenue / f.budget;
  const ratios = budgets.filter(f => f.revenue > 0).sort((a, b) => ratio(b) - ratio(a));
  const rows = [];
  if (budgets.length) rows.push(["Most expensive", budgets[0].title, budgets.length, compactUSD(budgets[0].budget)]);
  if (revenues.length) rows.push(["Highest grossing", revenues[0].title, revenues.length, compactUSD(revenues[0].revenue)]);
  if (ratios.length >= 3) {
    for (const [label, film] of [["Best ratio", ratios[0]], ["Worst ratio", ratios.at(-1)]]) {
      rows.push([label, film.title, ratios.length, ratio(film).toPrecision(3) + "×"]);
    }
  }
  const summary = section(parent, "Money", "n = " + movies.length);
  summary.classList.add("money-records");
  summary.append(node("small", moneyNote + " · Ratio = revenue / budget"));
  table(summary, ["Record", "Film", "n", "Value"], rows);

  const rated = budgets.filter(f => f.rating != null);
  const favorites = rated.filter(f => f.budget < 1e7).sort((a, b) => b.rating - a.rating);
  if (favorites.length) {
    const block = section(parent, "Favorites under $10M", "n = " + favorites.length);
    table(block, ["Film", "Budget (USD)", "My stars"],
          favorites.slice(0, 5).map(f => [f.title, compactUSD(f.budget), f.rating + " ★"]));
  }
  moneyScatter(parent, movies, "budget", "rating");
  moneyScatter(parent, movies, "revenue", "rating");
  moneyScatter(parent, movies, "budget", "revenue");
  budgetTiers(parent, rated);
}
