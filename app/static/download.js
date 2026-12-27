// Lay out at phone width and render at up to twice the Instagram dimensions.
const pageWidth = 480;
const inset = 20;
const contentWidth = pageWidth - inset * 2;
const imageMargins = 86 + 36; // Header and site credit
const density = 2160 / pageWidth;

function imageGroups() {
  const blocks = selector => [...document.querySelectorAll(selector)].filter(el => !el.closest("[hidden]"));
  const favorites = blocks("#favorites section");
  const rated = favorites[0]?.posterData.films || [];
  const top = rated.length ? [{label: "Highest rated", films: rated}] : [];
  const worst = rated.length ? [{label: "Lowest rated", films: [...rated].sort((a, b) => a.rating - b.rating)}] : [];
  const gaps = blocks("#differences section")
    .filter(block => block.posterData.films.length)
    .map(block => ({label: block.querySelector("h2").textContent, films: block.posterData.films, gap: true}));
  const groups = {
    "Overview": [...blocks("#stats, #metadata > section:has(#comparison)"),
                 ...blocks("#differences section"),
                 ...blocks("#metadata > section:has(#groups)")],
    "Overview - Underrated & Overrated": gaps,
    "Overview - Top Rated": top,
    "Overview - Worst Rated": worst,
    "Overview - Top & Worst": rated[0]?.rating !== rated.at(-1)?.rating ? [...top, ...worst] : [],
    "Overview - Plots": blocks("#distributions section"),
    "Overview - Watch Trends": blocks("#activity section:has(.plot.line)").slice(0, 2),
    "Top Rated": favorites,
    "General Plots": blocks("#distributions section, #activity section"),
    "Watch Calendar": blocks("#calendar section"),
    "Scatter Plots": blocks("#scatters section"),
    "Money": blocks("#money section"),
    "Genre x Decade": blocks("#breakdown section:has(.heat)"),
    "Genres and Decades": blocks("#breakdown section:not(:has(.heat))"),
    "People": blocks("#leaders section:not([data-field=language])"),
    "World": [...blocks("#geography section:has(.world)"),
              ...blocks("#geography [data-field=countries], #leaders [data-field=language]")],
  };
  return Object.entries(groups).filter(([, items]) => items.length);
}

function downloadFile(file) {
  const link = node("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

async function openImages() {
  const dialog = byId("png-preview");
  const format = byId("image-format");
  const group = byId("image-group");
  const hd = byId("image-hd");
  const status = byId("page-number");
  const image = dialog.querySelector("img");
  const save = byId("save-images");
  const archive = byId("save-zip");
  const share = byId("share-image");
  const options = byId("share-options");
  const note = byId("share-note");
  const prev = byId("previous-page");
  const next = byId("next-page");
  const groups = imageGroups();
  group.replaceChildren(...groups.map(([title]) => new Option(title, title)));
  group.add(new Option("All groups · ZIP", "all"));
  format.value = "1920";
  hd.checked = false;
  let pages = [], index = 0, preview;
  const controller = new AbortController();
  const signal = controller.signal;

  function busy(message) {
    options.hidden = true;
    note.textContent = "";
    status.textContent = message;
    for (const el of [format, group, hd, prev, next, save, archive, share]) el.disabled = true;
  }
  function ready() {
    status.textContent = (index + 1) + " / " + pages.length;
    format.disabled = group.disabled = hd.disabled = false;
    prev.disabled = index === 0;
    next.disabled = index === pages.length - 1;
    save.disabled = archive.disabled = share.disabled = !preview;
    archive.hidden = group.value !== "all" && pages.length === 1;
  }

  // Keep the exact file shown for sharing, downloading and ZIP export.
  async function pageFile(page) {
    if (page.file) return page.file;
    const blob = await renderImage(page, signal, hd.checked ? 2 : 1);
    return new File([blob], page.filename, {type: "image/png"});
  }
  async function show(i) {
    index = i;
    busy("Preparing…");
    image.hidden = true;
    preview = null;
    if (image.src) URL.revokeObjectURL(image.src);
    try {
      const page = pages[index];
      const file = await pageFile(page);
      if (signal.aborted) return;
      image.src = URL.createObjectURL(file);
      image.alt = page.title + " " + page.number;
      await image.decode();
      if (signal.aborted) return;
      page.file = preview = file;
      image.hidden = false;
      ready();
    } catch (error) {
      if (signal.aborted) return;
      console.error(error);
      ready();
      status.textContent = "Preview failed";
    }
  }
  function layout() {
    const height = Number(format.value) * pageWidth / 1080;
    pages = groups.filter(([name]) => group.value === "all" || group.value === name)
                  .flatMap(([name, blocks]) => imagePages(name, blocks, height));
    show(0);
  }
  prev.onclick = () => show(index - 1);
  next.onclick = () => show(index + 1);
  format.onchange = group.onchange = hd.onchange = layout;
  byId("close-preview").onclick = () => dialog.close();
  dialog.onclose = () => {
    controller.abort();
    URL.revokeObjectURL(image.src);
    image.removeAttribute("src");
    image.hidden = true;
    pages = [];
    preview = null;
  };

  save.onclick = () => downloadFile(preview);
  share.onclick = async () => {
    note.textContent = "";
    const data = {files: [preview]};
    try {
      if (navigator.share && navigator.canShare?.(data)) {
        // Call directly in the click handler while user activation is still valid.
        await navigator.share(data);
        return;
      }
    } catch (error) {
      if (error.name === "AbortError" || signal.aborted) return;
    }
    options.hidden = !options.hidden;
  };
  byId("share-instagram").onclick = () => {
    downloadFile(preview);
    note.textContent = "Open Instagram and upload the downloaded PNG to your Story.";
  };
  byId("share-x").onclick = () => {
    downloadFile(preview);
    const text = "My Letterboxd Analytics · " + pages[index].title;
    window.open("https://x.com/intent/post?text=" + encodeURIComponent(text), "_blank", "noopener,noreferrer");
    note.textContent = "Attach the downloaded PNG to your post on X.";
  };
  archive.onclick = async () => {
    try {
      const zip = new JSZip();
      for (const [i, page] of pages.entries()) {
        busy("Saving " + (i + 1) + " / " + pages.length);
        zip.file(page.filename, await pageFile(page));
        signal.throwIfAborted();
      }
      const blob = await zip.generateAsync({type: "blob"});
      if (signal.aborted) return;
      const slug = group.value === "all" ? "all" : pages[0].slug;
      downloadFile(new File([blob], "mla-" + slug + ".zip", {type: "application/zip"}));
      ready();
    } catch (error) {
      if (signal.aborted) return;
      console.error(error);
      ready();
      note.textContent = "Could not save ZIP. Try again.";
    }
  };
  busy("Preparing…");
  dialog.showModal();
  await document.fonts.ready;
  await mapReady;
  if (!signal.aborted) layout();
}

// A compact overview always fits the stats and its highlights in one image.
function overviewTiles(blocks, limit) {
  const tiles = contentTiles(byId("stats"), limit);
  const story = limit > 500;
  const space = Math.floor((limit - tiles[0].height) / blocks.length) - 20;
  for (const block of blocks) {
    if (block.films) {
      const single = blocks.length === 1;
      const capacity = single ? (story ? 12 : 10) : (story ? 3 : 5);
      const films = block.films.slice(0, capacity);
      const columns = Math.min(films.length, story && single ? 4 : 5);
      tiles.push(posterTile(films, block.label, space, block.gap, columns));
    } else {
      tiles.push(chartTile(block, space));
    }
  }
  return tiles;
}

function groupTiles(blocks, limit) {
  const tiles = [];
  for (const block of blocks) {
    if (block.posterData) {
      const {films, mode} = block.posterData;
      if (!films.length) continue;
      if (mode === "gap") {
        tiles.push(posterTile(films.slice(0, 5), block.querySelector("h2").textContent, 180, true));
        continue;
      }
      const capacity = limit > 500 ? 25 : 15;
      const perPage = Math.ceil(films.length / Math.ceil(films.length / capacity));
      for (let i = 0; i < films.length; i += perPage) {
        const batch = films.slice(i, i + perPage);
        tiles.push(posterTile(batch, (i + 1) + "–" + (i + batch.length) + " of " + films.length + " rated films", limit));
      }
    } else if (block.querySelector("canvas")) {
      tiles.push(chartTile(block, limit > 500 ? 320 : 226));
    } else {
      tiles.push(...contentTiles(block, limit));
    }
  }
  return tiles;
}

function imagePages(title, blocks, height) {
  const limit = height - imageMargins;
  const tiles = title.startsWith("Overview - ") ? overviewTiles(blocks, limit) : groupTiles(blocks, limit);
  const pages = [];
  let page;
  for (const tile of tiles) {
    if (!page || page.used + tile.height + 20 > limit) {
      page = {title, height, tiles: [], used: 0};
      pages.push(page);
    }
    if (page.tiles.length) page.used += 20;
    page.tiles.push(tile);
    page.used += tile.height;
  }
  const slug = title.toLowerCase().replaceAll("&", "and").replace(/[^a-z0-9]+/g, "-");
  pages.forEach((page, i) => {
    page.slug = slug;
    page.number = (i + 1) + "/" + pages.length;
    page.filename = "mla-" + slug + (pages.length > 1 ? "-" + String(i + 1).padStart(2, "0") : "") + ".png";
  });
  return pages;
}

async function renderImage(page, signal, resolution) {
  signal.throwIfAborted();
  const canvas = node("canvas");
  canvas.width = 1080 * resolution;
  const scale = canvas.width / pageWidth;
  canvas.height = Math.round(page.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  ctx.fillStyle = "#141d26";
  ctx.fillRect(0, 0, pageWidth, page.height);
  ctx.translate(inset, 0);
  ctx.fillStyle = green;
  ctx.font = "900 20px Arial";
  ctx.fillText("MLA", 0, 32);
  ctx.font = "14px Arial";
  ctx.fillStyle = "#b1c1d0";
  ctx.fillText("My Letterboxd Analytics", 54, 31);
  ctx.textAlign = "right";
  ctx.fillText(page.number, contentWidth, 31);
  const host = new URL(document.querySelector('link[rel="canonical"]').href).hostname;
  const credit = ["localhost", "127.0.0.1"].includes(host) ? "github.com/RobbenWijanathan/my-letterboxd-analytics" : host;
  ctx.font = "12px Arial";
  ctx.fillText(credit, contentWidth, page.height - 12, contentWidth);
  ctx.textAlign = "left";
  ctx.fillStyle = "#edf3f7";
  ctx.font = "bold 27px Arial";
  ctx.fillText(page.title, 0, 66, contentWidth);
  if (page.title === "Money") {
    ctx.font = "14px Arial";
    ctx.fillStyle = "#b1c1d0";
    ctx.fillText(moneyNote, 110, 65);
    ctx.fillStyle = "#edf3f7";
  }
  const extra = (page.height - imageMargins - page.used) / page.tiles.length;
  let y = 86;
  for (const tile of page.tiles) {
    signal.throwIfAborted();
    ctx.save();
    ctx.translate(0, y);
    await tile.draw(ctx, extra);
    ctx.restore();
    y += tile.height + 20 + extra;
  }
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  canvas.width = 0;
  if (!blob) throw new Error("PNG encoding failed");
  return blob;
}

function chartTile(block, height) {
  const source = Chart.getChart(block.querySelector("canvas"));
  const title = block.querySelector("h2").textContent;
  const count = block.querySelector("small").textContent;
  return {height, draw(ctx, extra) {
    ctx.font = "bold 16px Arial";
    ctx.fillText(title, 0, 16);
    ctx.textAlign = "right";
    ctx.font = "14px Arial";
    ctx.fillStyle = "#a4b6c6";
    ctx.fillText(count, contentWidth, 16);
    const canvas = node("canvas");
    canvas.width = contentWidth;
    canvas.height = Math.floor(height + extra - 28);
    const scales = {};
    for (const [key, axis] of Object.entries(source.config.options.scales)) {
      scales[key] = {...axis, ticks: {...axis.ticks, font: {size: 13}},
                     title: {...axis.title, font: {size: 13}}};
      if (key === "x") scales[key].ticks.maxTicksLimit = 6;
      if (key === "r") scales[key].pointLabels = {...axis.pointLabels, font: {size: 13}};
    }
    const chart = new Chart(canvas, {
      type: source.config.type,
      data: {labels: source.data.labels, datasets: source.data.datasets.map(d => ({...d}))},
      options: {scales, responsive: false, maintainAspectRatio: false, animation: false,
                events: [], devicePixelRatio: density, plugins: {legend: {display: false}}},
    });
    ctx.drawImage(canvas, 0, 28, contentWidth, canvas.height / density);
    chart.destroy();
    canvas.width = 0;
  }};
}

// Keep the current filters as text and lay out tables at the export width.
function contentTiles(source, limit) {
  const copy = source.cloneNode(true);
  copy.querySelectorAll("button, .map-detail, #differences, .controls").forEach(el => el.remove());
  const select = copy.querySelector("select");
  if (select) select.replaceWith(node("small", source.querySelector("select").selectedOptions[0].text));
  for (const b of copy.querySelectorAll("[data-value] b")) b.textContent = b.parentElement.dataset.value;
  copy.classList.remove("reveal", "visible");
  const period = copy.querySelector("[data-period]");
  if (period) {
    copy.querySelector("h2").textContent = period.dataset.period;
    copy.querySelector(".heading").append(node("small", source.querySelector("small").textContent));
  }
  const heat = copy.querySelector(".heat");
  if (!heat) return splitRows(copy, limit);
  // Split wide grids into day/decade bands, repeating the row labels.
  const count = heat.rows[0].cells.length - 1;
  const size = period ? 16 : 7;
  const tiles = [];
  for (let start = 1; start <= count; start += size) {
    const band = copy.cloneNode(true);
    for (const row of band.querySelectorAll("tr")) {
      for (const cell of [...row.cells].slice(1).reverse()) {
        if (cell.cellIndex < start || cell.cellIndex >= start + size) cell.remove();
      }
    }
    tiles.push(...splitRows(band, limit));
  }
  return tiles;
}

function splitRows(block, limit) {
  const tile = measureTile(block);
  if (tile.height <= limit) return [tile];
  const selector = block.querySelector("tbody") ? "tbody tr" : ".box-row[title]";
  const count = block.querySelectorAll(selector).length;
  if (count < 2) return [tile];
  const second = block.cloneNode(true);
  const mid = Math.ceil(count / 2);
  [...block.querySelectorAll(selector)].slice(mid).forEach(row => row.remove());
  [...second.querySelectorAll(selector)].slice(0, mid).forEach(row => row.remove());
  return [...splitRows(block, limit), ...splitRows(second, limit)];
}

function measureTile(block) {
  const frame = node("div", null, "png-frame");
  frame.append(block);
  const style = node("style", [...document.querySelector('link[href="/static/style.css"]').sheet.cssRules]
    .filter(rule => !(rule instanceof CSSMediaRule)).map(rule => rule.cssText).join("\n"));
  const host = node("div");
  host.style.cssText = "position:fixed;left:-20000px;top:0;pointer-events:none";
  host.attachShadow({mode: "open"}).append(style, frame);
  frame.style.width = contentWidth + "px";
  document.body.append(host);
  const width = frame.scrollWidth;
  const height = frame.scrollHeight;
  host.remove();
  frame.prepend(style);
  const xml = new XMLSerializer().serializeToString(frame);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width * density +
    '" height="' + height * density + '" viewBox="0 0 ' + width + ' ' + height +
    '"><foreignObject width="100%" height="100%">' + xml + '</foreignObject></svg>';
  const drawn = Math.ceil(height * contentWidth / width);
  return {height: drawn, async draw(ctx, extra) {
    const image = new Image();
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await image.decode();
    ctx.drawImage(image, 0, extra / 3, contentWidth, drawn);
  }};
}

function posterTile(films, label, height, gap = false, columns = null) {
  return {height, async draw(ctx) {
    ctx.font = "15px Arial";
    ctx.fillText(label, 0, 16);
    columns ??= gap ? 5 : films.length <= 6 ? 3 : films.length <= 12 && height > 600 ? 4 : 5;
    const step = (contentWidth + 8) / columns;
    const rows = Math.ceil(films.length / columns);
    const width = Math.min(step - 8, ((height - 32) / rows - 24) / 1.5);
    const pitch = Math.min((height - 32) / rows, width * 1.5 + 36);
    for (let row = 0; row < rows; row++) {
      const batch = films.slice(row * columns, (row + 1) * columns);
      await Promise.all(batch.map(async (film, i) => {
        const x = i * step + (step - 8 - width) / 2;
        const y = 32 + row * pitch;
        const h = Math.min(width * 1.5, pitch - 24);
        ctx.fillStyle = "#22303e";
        ctx.fillRect(x, y, width, h);
        ctx.textAlign = "center";
        const center = x + width / 2;
        ctx.fillStyle = "#edf3f7";
        ctx.font = "13px Arial";
        ctx.fillText(film.title, center, y + h / 2, width - 6);
        if (film.year) ctx.fillText(film.year, center, y + h / 2 + 17);
        ctx.fillStyle = green;
        ctx.font = "bold 14px Arial";
        const score = gap ? signed(film.rating - film.crowd) : film.rating;
        ctx.fillText(score + " ★", center, y + h + 17);
        if (!/^\/[\w.-]+$/.test(film.poster_path)) return;
        for (const size of ["w500", "w342"]) {
          const image = new Image();
          image.crossOrigin = "anonymous";
          image.src = "https://image.tmdb.org/t/p/" + size + film.poster_path + "?mla=png";
          try {
            await image.decode();
            ctx.drawImage(image, x, y, width, h);
            break;
          } catch {
            // Leave the title and year if the CDN has no usable artwork.
          }
        }
      }));
    }
  }};
}
