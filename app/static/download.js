function addDownloads() {
  for (const heading of document.querySelectorAll("#dashboard .part")) {
    const title = heading.textContent;
    const button = byId("png-button").content.firstElementChild.cloneNode(true);
    button.title = "Preview " + title + " PNG";
    button.setAttribute("aria-label", button.title);
    button.onclick = () => previewSection(heading.id || heading.parentElement.id, title);
    heading.append(button);
  }
}

async function previewSection(id, title) {
  const dialog = byId("png-preview");
  const status = dialog.querySelector("p");
  const image = dialog.querySelector("img");
  const link = dialog.querySelector("a");
  const controller = new AbortController();
  byId("preview-title").textContent = title + " preview";
  status.textContent = "Preparing image…";
  dialog.querySelector("button").onclick = () => dialog.close();
  image.onclick = () => image.classList.toggle("zoom");
  dialog.onclose = () => {
    controller.abort();
    URL.revokeObjectURL(link.href);
    image.hidden = link.hidden = true;
    image.classList.remove("zoom");
    image.removeAttribute("src");
    link.removeAttribute("href");
  };
  dialog.showModal();
  try {
    await document.fonts.ready;
    if (id === "insights") await mapReady;
    const canvas = await renderSection(id, title, controller.signal);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    canvas.width = 0;
    if (controller.signal.aborted) return;
    if (!blob) throw new Error("PNG encoding failed");
    link.download = "mla-" + title.toLowerCase().replaceAll(" ", "-") + ".png";
    image.alt = title;
    image.src = link.href = URL.createObjectURL(blob);
    await image.decode();
    if (controller.signal.aborted) return;
    status.textContent = "";
    image.hidden = link.hidden = false;
    image.parentElement.scrollTo(0, 0);
  } catch (error) {
    if (controller.signal.aborted) return;
    console.error(error);
    status.textContent = "Image unavailable. Close and try again.";
  }
}

function sectionBlocks(id) {
  if (id === "catalogue") return [byId(id)];
  if (id === "model") return [...byId(id).querySelectorAll("section")];
  const blocks = [byId("stats")];
  for (let group = byId("stats").nextElementSibling; group.id !== "catalogue"; group = group.nextElementSibling) {
    if (!group.hidden) blocks.push(...group.querySelectorAll("section, details"));
  }
  return blocks;
}

async function renderSection(id, title, signal) {
  // Measure first so the final image has room for every row, even off screen.
  const tiles = sectionBlocks(id).map(block => {
    const name = block.querySelector("h2")?.textContent || title;
    return block.posterData ? posterTile(block.posterData, name, signal) : contentTile(block);
  });
  const width = id === "catalogue" ? tiles[0].width : 1164;
  let y = 106;
  let rowHeight = 0;
  for (const tile of tiles) {
    const wide = tile.wide || id !== "insights";
    if (wide && rowHeight) {
      y += rowHeight;
      rowHeight = 0;
    }
    tile.x = rowHeight ? width / 2 : 0;
    tile.y = y;
    tile.scale = (wide ? width : width / 2) / tile.width;
    const height = tile.height * tile.scale;
    if (wide || rowHeight) {
      y += Math.max(height, rowHeight);
      rowHeight = 0;
    } else {
      rowHeight = height;
    }
  }
  const height = Math.ceil(y + rowHeight);
  const canvas = node("canvas");
  let scale = width * height <= 1800000 ? 3 : 2;
  canvas.width = width * scale;
  canvas.height = height * scale;
  let ctx = canvas.getContext("2d");
  // Some mobile browsers silently reject large canvases. Check before loading posters.
  if (canvas.width * canvas.height > 16000000) {
    ctx?.fillRect(0, 0, 1, 1);
    if (!ctx?.getImageData(0, 0, 1, 1)?.data[3]) {
      scale = Math.sqrt(15500000 / (width * height));
      canvas.width = Math.ceil(width * scale);
      canvas.height = Math.ceil(height * scale);
      ctx = canvas.getContext("2d");
    }
  }
  ctx.scale(scale, scale);
  ctx.fillStyle = "#141d26";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = green;
  ctx.font = "900 30px Arial";
  ctx.fillText("MLA", 32, 52);
  ctx.fillStyle = "#edf3f7";
  ctx.font = "18px Arial";
  ctx.fillText("My Letterboxd Analytics", 111, 50);
  ctx.font = "bold 26px Arial";
  ctx.fillText(title, 32, 95);
  for (const tile of tiles) {
    signal.throwIfAborted();
    ctx.save();
    ctx.translate(tile.x, tile.y);
    ctx.scale(tile.scale, tile.scale);
    await tile.draw(ctx);
    ctx.restore();
  }
  return canvas;
}

function drawChart(ctx, chart, width, height) {
  const canvas = node("canvas");
  canvas.width = width;
  canvas.height = height;
  const copy = new Chart(canvas, {
    type: chart.config.type,
    data: {labels: chart.data.labels, datasets: chart.data.datasets.map(data => ({...data}))},
    options: {
      ...chart.config.options, responsive: false, animation: false, events: [],
      devicePixelRatio: 3, plugins: {legend: {display: false}, tooltip: {enabled: false}},
    },
  });
  ctx.drawImage(canvas, 32, 84, width, height);
  copy.destroy();
}

function contentTile(source) {
  const canvas = source.querySelector("canvas");
  const chart = canvas && Chart.getChart(canvas);
  const copy = source.cloneNode(true);
  copy.querySelectorAll("button, .map-detail, .plot, #differences").forEach(el => el.remove());
  for (const select of copy.querySelectorAll("select")) {
    const original = source.querySelector("select");
    select.replaceWith(node("small", original.selectedOptions[0].text));
  }
  for (const value of copy.querySelectorAll("[data-value] b")) {
    value.textContent = value.parentElement.dataset.value;
  }
  copy.querySelectorAll(".reveal").forEach(el => el.classList.remove("reveal", "visible"));
  copy.classList.remove("reveal", "visible");
  if (copy.matches("details")) copy.open = true;
  const frame = node("div", null, "png-frame");
  frame.append(copy);

  // Use the local stylesheet for both measurement and browser SVG rasterization.
  const css = [...document.querySelector('link[href="/static/style.css"]').sheet.cssRules]
    .filter(rule => !(rule instanceof CSSMediaRule)).map(rule => rule.cssText).join("\n");
  const style = node("style", css);
  const host = node("div");
  host.style.cssText = "position:fixed;left:-20000px;top:0;pointer-events:none";
  const shadow = host.attachShadow({mode: "open"});
  shadow.append(style, frame);
  document.body.append(host);
  const wide = source.id === "stats" || copy.matches("details") || !!copy.querySelector(".matrix");
  let width, height;
  try {
    frame.style.width = (wide ? 1100 : 650) + "px";
    const list = copy.querySelector("ul");
    if (list && list.children.length > 200) {
      frame.style.width = "1600px";
      list.style.columns = 8;
      for (let size = 13; size >= 5 && frame.offsetHeight > 2200; size--) {
        list.style.fontSize = size + "px";
        list.style.columns = Math.floor(108 / size);
      }
    }
    frame.style.width = Math.max(frame.offsetWidth, frame.scrollWidth) + "px";
    width = frame.offsetWidth;
    height = frame.offsetHeight;
  } finally {
    host.remove();
  }
  frame.prepend(style);
  const xml = new XMLSerializer().serializeToString(frame);
  const scale = width * height > 1600000 ? 2 : 3;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width * scale +
    '" height="' + height * scale + '" viewBox="0 0 ' + width + ' ' + height +
    '"><foreignObject width="100%" height="100%">' + xml + '</foreignObject></svg>';
  const chartHeight = chart?.config.type === "radar" ? 480 : 350;
  return {
    wide, width: width + 64, height: chart ? 116 + chartHeight : height + 64,
    async draw(ctx) {
      const image = new Image();
      image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      await image.decode();
      ctx.drawImage(image, 32, 32, width, height);
      if (chart) drawChart(ctx, chart, width, chartHeight);
    },
  };
}

function posterTile({films, mode}, title, signal) {
  // Lay out every film, including covers outside the lazy-loaded viewport.
  const columns = Math.max(6, Math.ceil(Math.sqrt(films.length * 1.5)));
  const rows = Math.ceil(films.length / columns);
  // Keep large grids within the 16 megapixel canvas limit on mobile browsers.
  const cell = Math.min(124, Math.floor((mode === "catalogue" ? 1680 : 1100) / columns));
  const rowHeight = Math.ceil(cell * 1.5) + Math.min(18, Math.floor(cell / 4));
  const width = 64 + columns * cell;
  const height = 104 + rows * rowHeight;
  return {width, height, wide: true, draw: drawGrid};

  async function drawGrid(ctx) {
    ctx.fillStyle = "#edf3f7";
    ctx.font = "bold 16px Arial";
    ctx.fillText((mode === "catalogue" ? "" : title.toUpperCase() + "   ·   ") + films.length + " films", 32, 50);
    const coverWidth = Math.floor(cell * 0.92);
    const coverHeight = Math.round(coverWidth * 1.5);
    ctx.textAlign = "center";
    ctx.font = Math.min(14, cell / 6) + "px Arial";

    async function draw(film, index) {
      const x = 32 + (index % columns) * cell + (cell - coverWidth) / 2;
      const y = 76 + Math.floor(index / columns) * rowHeight;
      const center = x + coverWidth / 2;
      ctx.fillStyle = "#22303e";
      ctx.fillRect(x, y, coverWidth, coverHeight);
      ctx.fillStyle = "#edf3f7";
      ctx.fillText(film.title, center, y + coverHeight / 2, coverWidth - 6);
      if (/^\/[\w.-]+$/.test(film.poster_path)) {
        const image = new Image();
        image.crossOrigin = "anonymous";
        // Keep CORS requests separate from ordinary posters in the browser cache.
        image.src = "https://image.tmdb.org/t/p/w342" + film.poster_path + "?mla=png";
        try {
          await image.decode();
          ctx.drawImage(image, x, y, coverWidth, coverHeight);
        } catch {
          // Keep the title for missing or inaccessible artwork.
        }
      }
      let caption = film.rating == null ? "Unrated" : film.rating + " ★";
      if (mode === "gap") caption = signed(film.rating - film.crowd) + " ★";
      if (mode === "prediction") caption = "#" + (index + 1) + " · " + film.prediction.toFixed(2) + " ★";
      ctx.fillStyle = "#54da99";
      ctx.fillText(caption, center, y + coverHeight + Math.min(16, cell / 5), coverWidth);
    }
    for (let i = 0; i < films.length; i += 8) {
      signal.throwIfAborted();
      await Promise.all(films.slice(i, i + 8).map((film, index) => draw(film, i + index)));
    }
  }
}
