function catalogue(watched) {
  const search = byId("search");
  const sort = byId("sort");
  const order = byId("order");
  const filters = byId("filters");
  const grid = byId("grid");
  const more = byId("more");
  const previous = new Map([...filters.children].map(el => [el.name, el.value]));
  filters.replaceChildren();

  function values(film, key) {
    if (key === "rating") return [film.rating == null ? "Unrated" : film.rating + " ★"];
    return groupLabels(film, key);
  }

  const fields = {rating: "Ratings", genres: "Genres", decade: "Decades",
                  countries: "Countries", language: "Languages", directors: "Directors"};
  for (const [key, label] of Object.entries(fields)) {
    const options = new Set(watched.flatMap(film => values(film, key)));
    const select = node("select");
    select.name = key;
    select.setAttribute("aria-label", label);
    select.add(new Option("All " + label.toLowerCase(), ""));
    for (const value of [...options].sort()) select.add(new Option(value, value));
    if (options.has(previous.get(key))) select.value = previous.get(key);
    filters.append(select);
  }

  let results = [];
  let shown = 0;
  function showMore() {
    const batch = results.slice(shown, shown + 36);
    const fragment = document.createDocumentFragment();
    for (const film of batch) {
      let caption = film.rating == null ? "Unrated" : film.rating + " ★";
      if (sort.value === "budget" || sort.value === "revenue") {
        caption = compactUSD(film[sort.value]);
      }
      fragment.append(poster(film, film.rating, caption));
    }
    grid.append(fragment);
    shown += batch.length;
    more.hidden = shown >= results.length;
  }

  function sortValue(film) {
    if (sort.value !== "difference") return film[sort.value];
    if (film.rating == null || film.crowd == null) return null;
    return film.rating - film.crowd;
  }

  function update() {
    const query = search.value.trim().toLowerCase();
    const active = [...filters.children].filter(select => select.value);
    results = watched.filter(film => film.title.toLowerCase().includes(query) &&
      active.every(select => values(film, select.name).includes(select.value)));
    const direction = order.textContent === "↓" ? -1 : 1;
    results.sort((a, b) => {
      const left = sortValue(a);
      const right = sortValue(b);
      if (left == null || right == null) return Number(left == null) - Number(right == null);
      if (typeof left === "string") return direction * left.localeCompare(right);
      return direction * (left - right);
    });
    byId("result-count").textContent = results.length + " of " + watched.length + " watched films";
    grid.replaceChildren();
    shown = 0;
    showMore();
  }

  more.onclick = showMore;
  search.oninput = update;
  filters.onchange = update;
  sort.onchange = () => {
    order.textContent = sort.value === "title" ? "↑" : "↓";
    update();
  };
  order.onclick = () => {
    order.textContent = order.textContent === "↓" ? "↑" : "↓";
    update();
  };
  byId("reset").onclick = () => {
    search.value = "";
    for (const select of filters.children) select.value = "";
    sort.value = "rating";
    sort.onchange();
  };
  update();
}
