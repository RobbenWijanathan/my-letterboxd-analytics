// Local @svg-maps/world 2.0.0 uses lowercase ISO country IDs.
let world;
let mapReady;

function worldMap(films) {
  const watched = films.filter(f => (f.watched ?? !f.watchlist) && f.countries?.length);
  if (!watched.length) return;
  world ??= fetch("/static/vendor/world-2.0.0.svg")
    .then(response => response.text())
    .then(xml => new DOMParser().parseFromString(xml, "image/svg+xml").documentElement);
  const block = section(byId("geography"), "Production countries");
  const metric = node("select");
  metric.setAttribute("aria-label", "Map metric");
  metric.add(new Option("Film count", "count"));
  metric.add(new Option("Average rating", "rating"));
  block.firstChild.append(metric);
  const legend = node("div", null, "legend");
  const detail = node("div", null, "map-detail");
  const area = node("div", null, "world");
  block.append(area, legend, detail);
  const regions = new Map();
  mapReady = world.then(source => {
    const svg = source.cloneNode(true);
    area.append(svg);
    const names = new Map([["United States of America", "us"], ["United Kingdom", "gb"],
                           ["South Korea", "kr"], ["Hong Kong", "hk"], ["Taiwan", "tw"]]);
    const display = new Intl.DisplayNames("en", {type: "region"});
    const shapes = new Map();
    for (const path of svg.querySelectorAll("path")) {
      const code = path.id;
      path.removeAttribute("id");
      path.dataset.code = code;
      names.set(path.getAttribute("aria-label"), code);
      if (/^[a-z]{2}$/.test(code)) names.set(display.of(code.toUpperCase()), code);
      shapes.set(code, path);
    }
    for (const film of watched) {
      const seen = new Set();
      film.countries.forEach((name, index) => {
        const code = film.countryCodes?.[index]?.toLowerCase() || names.get(name);
        if (!code || seen.has(code)) return;
        seen.add(code);
        if (!regions.has(code)) regions.set(code, {name, count: 0, ratings: []});
        const region = regions.get(code);
        region.count++;
        if (film.rating != null) region.ratings.push(film.rating);
      });
    }
    for (const [code, region] of regions) {
      const shape = shapes.get(code);
      if (!shape) continue;
      region.mean = region.ratings.length ? average(region.ratings) : null;
      const rating = region.mean == null ? "Unrated" : region.mean.toFixed(2) + " ★";
      const label = region.name + " · " + region.count + " films · " + rating;
      const bounds = shape.getBBox();
      const targets = [shape];
      if (bounds.width < 7 && bounds.height < 7) {
        const dot = document.createElementNS(svg.namespaceURI, "circle");
        dot.setAttribute("cx", bounds.x + bounds.width / 2);
        dot.setAttribute("cy", bounds.y + bounds.height / 2);
        dot.setAttribute("r", 4);
        svg.append(dot);
        targets.push(dot);
      }
      region.targets = targets;
      shape.setAttribute("tabindex", "0");
      for (const target of targets) {
        const tooltip = document.createElementNS(svg.namespaceURI, "title");
        tooltip.textContent = label;
        target.append(tooltip);
        target.setAttribute("aria-label", label);
        target.setAttribute("role", "button");
        target.onpointerenter = target.onfocus = () => { detail.textContent = label; };
        target.onpointerleave = target.onblur = () => { detail.textContent = ""; };
        target.onclick = () => {
          byId("reset").click();
          document.querySelector("#filters [name=countries]").value = region.name;
          byId("filters").onchange();
          byId("catalogue").scrollIntoView();
        };
        target.onkeydown = event => {
          if (["Enter", " "].includes(event.key)) {
            event.preventDefault();
            target.onclick();
          }
        };
      }
    }
    const colors = ["#c8eed9", "#87d7ad", "#4ebf88", "#249765", "#096143"];
    function paint() {
      const count = metric.value === "count";
      const max = count ? Math.max(1, ...[...regions.values()].map(r => r.count)) : 5;
      for (const region of regions.values()) {
        const value = count ? region.count : region.mean;
        const level = Math.ceil(value / max * colors.length) - 1;
        for (const target of region.targets || []) target.style.fill = colors[level] || "";
      }
      legend.replaceChildren(node("span", count ? "Films · 1" : "Stars · 0.5"));
      for (const color of colors) {
        const swatch = node("i");
        swatch.style.backgroundColor = color;
        legend.append(swatch);
      }
      legend.append(node("span", max));
    }
    metric.onchange = paint;
    paint();
    block.regions = regions;
  });
}
