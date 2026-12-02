"use strict";

const get = id => document.getElementById(id);
const from = get("from");
const through = get("through");
const platform = get("platform");
const genre = get("genre");
const market = get("market");
const tooltip = get("tooltip");
const regions = [
  ["NA", "North America", "N. America"],
  ["EU", "Europe", "Europe"],
  ["JP", "Japan", "Japan"],
  ["Other", "Other regions", "Other"]
];
const colors = { mint: "#86f2c0", purple: "#bdadff", muted: "#b5bfd2", text: "#f4f6fc" };
let records, years, genres;
const whole = new Intl.NumberFormat("en-US");
const units = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });
const sales = (row, key = market.value) => row[key + "_Sales"];

function aggregate(rows, field) {
  return d3.rollups(rows, group => d3.sum(group, row => sales(row)), row => row[field])
    .sort((a, b) => d3.descending(a[1], b[1]) || d3.ascending(a[0], b[0]));
}

function showTooltip(message, x, y) {
  tooltip.textContent = message;
  tooltip.hidden = false;
  tooltip.style.left = Math.max(8, Math.min(x + 13, innerWidth - tooltip.offsetWidth - 8)) + "px";
  tooltip.style.top = Math.max(8, Math.min(y + 13, innerHeight - tooltip.offsetHeight - 8)) + "px";
}

function interactive(marks, describe, activate) {
  marks.attr("tabindex", 0)
    .attr("role", activate ? "button" : "img")
    .attr("aria-label", describe)
    .on("pointerenter pointermove", (event, d) => showTooltip(describe(d), event.clientX, event.clientY))
    .on("pointerleave blur", () => { tooltip.hidden = true; })
    .on("focus", (event, d) => {
      const box = event.currentTarget.getBoundingClientRect();
      showTooltip(describe(d), box.left + box.width / 2, box.top);
    });
  if (activate) {
    marks.on("click", (_, d) => activate(d))
      .on("keydown", (event, d) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          activate(d);
        }
      });
  }
}

function canvas(id, height, label) {
  const host = d3.select("#" + id);
  const width = Math.max(230, host.node().clientWidth);
  host.selectAll("*").remove();
  const svg = host.append("svg").attr("viewBox", [0, 0, width, height])
    .attr("role", "group").attr("aria-label", label);
  return { svg, width, height };
}

function empty(id, message = "No recorded sales for this selection.") {
  d3.select("#" + id).selectAll("*").remove();
  d3.select("#" + id).append("p").attr("class", "empty").text(message);
}

function updateRange(start, end) {
  from.value = start;
  through.value = end;
  render();
}

function trend(rows) {
  const axisYears = years;
  const plotted = new Map(aggregate(rows, "Year"));
  const values = axisYears.map(year => ({ year, total: plotted.get(year) || 0 }));
  const maximum = d3.max(values, d => d.total);
  if (!maximum) return empty("trend");
  const peak = d3.greatest(values, d => d.total);
  const { svg, width, height } = canvas("trend", 280, "Sales in millions by release year");
  const x = d3.scaleBand(axisYears, [48, width - 10]).padding(.2);
  const y = d3.scaleLinear([0, maximum], [height - 30, 16]).nice();
  const step = width < 440 ? 10 : 5;
  const ticks = axisYears.filter(year => year % step === 0);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - 30})`)
    .call(d3.axisBottom(x).tickValues(ticks).tickSizeOuter(0));
  svg.append("g").attr("class", "axis").attr("transform", "translate(47,0)")
    .call(d3.axisLeft(y).ticks(5).tickSize(0).tickPadding(8).tickFormat(d => d + "M"))
    .call(axis => axis.select(".domain").remove());
  svg.append("g").selectAll("line").data(y.ticks(5)).join("line")
    .attr("x1", 48).attr("x2", width - 10).attr("y1", y).attr("y2", y).attr("stroke", "#303b50");
  const center = d => x(d.year) + x.bandwidth() / 2;
  svg.append("path").datum(values).attr("fill", "none").attr("stroke", colors.purple)
    .attr("stroke-width", 2).attr("d", d3.line()
      .defined(d => d.year >= +from.value && d.year <= +through.value && d.total > 0)
      .x(center).y(d => y(d.total)));
  const points = svg.append("g").selectAll("circle").data(values.filter(d => d.total > 0)).join("circle")
    .attr("cx", center).attr("cy", d => y(d.total))
    .attr("r", d => d === peak ? 5 : 3).attr("fill", d => d === peak ? colors.mint : colors.purple);
  interactive(points, d => `${d.year} · ${units.format(d.total)}M units`, d => {
    updateRange(d.year, d.year);
    from.focus({ preventScroll: true });
  });
  const peakX = x(peak.year) + x.bandwidth() / 2;
  const anchor = peakX > width / 2 ? "end" : "start";
  svg.append("text").attr("x", peakX + (anchor === "end" ? -6 : 6))
    .attr("y", Math.max(13, y(peak.total) - 6)).attr("text-anchor", anchor)
    .attr("fill", colors.mint).attr("font-weight", 700).text(peak.year + " peak");
}

function rankings(id, values, color, activate, describe = d => `${d[0]} · ${units.format(d[1])}M units`) {
  const entries = values.filter(d => id === "game-profile" || d[1] > 0).slice(0, 8);
  if (!entries.length) return empty(id);
  const { svg, width } = canvas(id, entries.length * 45 + 4, id + " ranked by recorded units sold");
  const x = d3.scaleLinear([0, d3.max(entries, d => d[1]) || 1], [0, width]);
  const rows = svg.selectAll("g").data(entries).join("g")
    .attr("transform", (_, i) => `translate(0,${i * 45})`);
  rows.append("rect").attr("width", width).attr("height", 41).attr("fill", "transparent");
  rows.append("rect").attr("y", 24).attr("height", 8).attr("width", width).attr("fill", "#303b50").attr("rx", 4);
  const bars = rows.append("rect").attr("y", 24).attr("height", 8)
    .attr("width", d => x(d[1])).attr("fill", color).attr("rx", 4);
  if (id === "race" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    bars.attr("width", 0).transition().duration(380).attr("width", d => x(d[1]));
  }
  rows.append("text").attr("y", 16).attr("fill", colors.text).text(d => d[0])
    .each(function (d) {
      let label = d[0];
      while (label.length > 1 && this.getComputedTextLength() > width - 84) {
        label = label.slice(0, -1);
        this.textContent = label + "…";
      }
    });
  rows.append("text").attr("x", width).attr("y", 16).attr("text-anchor", "end")
    .attr("fill", colors.muted).text(d => units.format(d[1]) + "M");
  interactive(rows, describe, activate);
}

function heatmap(rows) {
  const detail = get("region-detail");
  if (!rows.length) {
    detail.textContent = "";
    return empty("heat", "No releases match these years and platform.");
  }
  const totals = new Map(regions.map(([key]) => [key, d3.sum(rows, d => sales(d, key))]));
  const grouped = d3.group(rows, row => row.Genre);
  const cells = genres.flatMap(name => regions.map(([key, region, short]) => {
    const total = totals.get(key);
    const value = d3.sum(grouped.get(name) || [], row => sales(row, key));
    return { name, region, short, key, value, share: total ? value / total : null };
  }));
  const { svg, width } = canvas("heat", 32 + genres.length * 31, "Genre share by region");
  const left = width < 420 ? 89 : 122;
  const x = d3.scaleBand(regions.map(d => d[0]), [left, width]).paddingInner(.055);
  const y = d3.scaleBand(genres, [30, 31 * genres.length + 30]).paddingInner(.12);
  const shade = d3.scaleSequential([0, .45], d3.interpolateRgb("#252e4d", "#7767cf")).clamp(true);
  svg.append("g").selectAll("text").data(regions).join("text")
    .attr("x", d => x(d[0]) + x.bandwidth() / 2).attr("y", 19)
    .attr("text-anchor", "middle").attr("fill", colors.muted)
    .style("font-size", width < 420 ? "10px" : "13px").text(d => width < 600 ? d[2] : d[1]);
  svg.append("g").selectAll("text").data(genres).join("text")
    .attr("x", 0).attr("y", d => y(d) + y.bandwidth()/2 + 4)
    .attr("fill", colors.text).style("font-size", width < 420 ? "11px" : "13px").text(d => d);
  const tiles = svg.append("g").selectAll("g").data(cells).join("g")
    .attr("transform", d => `translate(${x(d.key)},${y(d.name)})`);
  tiles.append("rect").attr("width", x.bandwidth()).attr("height", y.bandwidth())
    .attr("rx", 4).attr("fill", d => d.share === null ? "#1b2333" : shade(d.share))
    .attr("stroke", d => d.name === genre.value ? colors.mint : "none");
  const shareLabel = d => d.share === null ? "—" : percent.format(d.share);
  tiles.append("text").attr("x", x.bandwidth() / 2).attr("y", y.bandwidth() / 2 + 4)
    .attr("text-anchor", "middle").attr("fill", colors.text)
    .style("font-size", width < 420 ? "10px" : "13px").text(shareLabel);
  const leaders = regions.map(([key, name]) => {
    const best = d3.greatest(cells.filter(d => d.key === key && d.share !== null), d => d.share);
    return best ? `${name}: ${best.name} (${shareLabel(best)})` : `${name}: no recorded sales`;
  });
  detail.textContent = "Leading genres · " + leaders.join(" · ");
  interactive(tiles, d => `${d.name} · ${d.region}\n${shareLabel(d)} of regional sales · ${units.format(d.value)}M units\nSelect to filter by genre and market`, d => {
    genre.value = d.name;
    market.value = d.key;
    render();
    genre.focus({ preventScroll: true });
  });
}

function toggleFilter(select, value) {
  select.value = select.value === value ? "" : value;
  render();
  select.focus({ preventScroll: true });
}

function render() {
  if (!records) return;
  tooltip.hidden = true;
  const start = +from.value;
  const end = +through.value;
  const dated = records.filter(row => row.Year >= start && row.Year <= end);
  const byPlatform = dated.filter(row => !platform.value || row.Platform === platform.value);
  const selected = byPlatform.filter(row => !genre.value || row.Genre === genre.value);
  const marketName = market.selectedOptions[0].textContent;
  const label = [start === end ? start : start + "–" + end, marketName, platform.value, genre.value].filter(Boolean);
  get("selection").textContent = `${label.join(" · ")} · ${whole.format(selected.length)} releases · ${units.format(d3.sum(selected, row => sales(row)))}M units`;
  get("trend-note").textContent = marketName + " · recorded units in millions";
  document.querySelectorAll("[data-years]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.years === start + "," + end));
  });
  trend(selected);
  rankings("platforms", aggregate(selected, "Platform"), colors.mint, d => toggleFilter(platform, d[0]));
  rankings("genres", aggregate(selected, "Genre"), colors.purple, d => toggleFilter(genre, d[0]));
  heatmap(byPlatform);
  rankings("publishers", aggregate(selected.filter(row => row.Publisher && row.Publisher !== "N/A"), "Publisher"), colors.purple);
  const releases = selected.slice().sort((a, b) => d3.descending(sales(a), sales(b)))
    .slice(0, 8).map(row => [`${row.Name} · ${row.Platform}`, sales(row), row]);
  rankings("games", releases, colors.mint, null,
    ([name, value, row]) => `${name} · ${row.Year}\n${row.Publisher} · ${units.format(value)}M units`);
}

async function init() {
  const raw = await d3.csv("./vgsales.csv", row => {
    row.Year = /^\d{4}$/.test(row.Year) ? +row.Year : null;
    for (const key of ["Global", ...regions.map(d => d[0])]) row[key + "_Sales"] = +row[key + "_Sales"];
    return row;
  });
  records = raw.filter(row => row.Year !== null);
  years = d3.range(d3.min(records, d => d.Year), d3.max(records, d => d.Year) + 1);
  genres = [...new Set(raw.map(d => d.Genre))].sort(d3.ascending);
  const platforms = [...new Set(raw.map(d => d.Platform))].sort(d3.ascending);
  get("total-records").textContent = whole.format(raw.length);
  get("total-platforms").textContent = whole.format(platforms.length);
  get("peak-year").textContent = aggregate(records, "Year")[0][0];
  for (const year of years) {
    from.add(new Option(year, year));
    through.add(new Option(year, year));
  }
  for (const name of platforms) platform.add(new Option(name, name));
  for (const name of genres) genre.add(new Option(name, name));
  from.addEventListener("change", () => updateRange(+from.value, Math.max(+from.value, +through.value)));
  through.addEventListener("change", () => updateRange(Math.min(+from.value, +through.value), +through.value));
  [platform, genre, market].forEach(control => control.addEventListener("change", render));
  document.querySelectorAll("[data-years]").forEach(button => {
    button.addEventListener("click", () => updateRange(...button.dataset.years.split(",").map(Number)));
  });
  const reset = (start = years[0], end = years.at(-1)) => {
    platform.value = "";
    genre.value = "";
    market.value = "Global";
    updateRange(start, end);
  };
  get("reset").addEventListener("click", () => reset());
  get("peak-era").addEventListener("click", () => {
    reset(2006, 2010);
    get("timeline").scrollIntoView();
    get("presets").querySelector("[aria-pressed=true]").focus({ preventScroll: true });
  });
  reset();
  const redrawStory = setupStory(platforms);
  let previous = 0;
  new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width;
    if (width !== previous) {
      previous = width;
      render();
      redrawStory();
    }
  }).observe(get("timeline"));
}

function setupStory(platforms) {
  const slider = get("race-year");
  const play = get("race-play");
  let timer;
  const byYear = d3.group(records, row => row.Year);
  const raceMax = new Map([...byYear].map(([year, releases]) => [year,
    d3.rollups(releases, group => d3.sum(group, d => sales(d, "Global")), d => d.Platform)
      .sort((a, b) => d3.descending(a[1], b[1]) || d3.ascending(a[0], b[0]))
  ]));
  const drawRace = () => {
    const year = +slider.value;
    const rows = raceMax.get(year) || [];
    get("race-year-value").textContent = year;
    get("race-detail").textContent = rows.length
      ? `${rows[0][0]} leads among ${year} releases with ${units.format(rows[0][1])}M recorded units worldwide.`
      : `No records have a ${year} release year.`;
    rankings("race", rows, colors.mint);
  };
  const stop = () => {
    clearInterval(timer);
    timer = undefined;
    play.textContent = "Play";
  };
  slider.addEventListener("input", () => { stop(); drawRace(); });
  play.addEventListener("click", () => {
    if (timer) return stop();
    if (+slider.value >= years.at(-1)) slider.value = years[0];
    play.textContent = "Pause";
    drawRace();
    timer = setInterval(() => {
      if (+slider.value >= years.at(-1)) return stop();
      slider.value = +slider.value + 1;
      drawRace();
    }, 650);
  });
  get("race-apply").addEventListener("click", () => {
    stop();
    platform.value = genre.value = "";
    market.value = "Global";
    updateRange(+slider.value, +slider.value);
    get("genres-story").scrollIntoView();
  });

  const query = get("game-query");
  const matches = get("game-match");
  const marketKeys = [["Global", "Worldwide"], ...regions];
  const sortedSales = new Map(marketKeys.map(([key]) => [
    key, records.map(row => sales(row, key)).sort(d3.ascending)
  ]));
  const ordered = records.slice().sort((a, b) => d3.descending(a.Global_Sales, b.Global_Sales));
  let lookupRows = [];
  const drawGame = () => {
    const row = lookupRows[+matches.value];
    if (!row) return empty("game-profile", "Try a different game title.");
    get("game-detail").textContent = `${row.Name} · ${row.Platform} · ${row.Year} · ${row.Genre}. Ranks compare all dated title–platform records. Ties share a rank.`;
    const results = marketKeys.map(([key, label]) => {
      const value = sales(row, key);
      const rank = records.length - d3.bisectRight(sortedSales.get(key), value) + 1;
      return [`${label} (#${whole.format(rank)})`, value];
    });
    rankings("game-profile", results, colors.purple);
  };
  const search = () => {
    const term = query.value.trim().toLowerCase();
    const found = term ? ordered.filter(row => row.Name.toLowerCase().includes(term)) : ordered;
    lookupRows = found.slice(0, term ? 100 : 12);
    matches.replaceChildren(...lookupRows.map((row, index) => new Option(
      `${row.Name} · ${row.Platform} · ${row.Year}`, index)));
    if (!lookupRows.length) get("game-detail").textContent = "No matching titles.";
    drawGame();
    if (term && found.length > 100) get("game-detail").append(" Showing the 100 best-selling matches worldwide. Refine your search to narrow the list.");
  };
  query.addEventListener("input", search);
  matches.addEventListener("change", drawGame);

  const era = get("lab-era");
  const system = get("lab-platform");
  const category = get("lab-genre");
  const target = get("lab-market");
  for (const name of platforms) system.add(new Option(name, name));
  for (const name of genres) category.add(new Option(name, name));
  system.value = "Wii";
  category.value = "Sports";
  const drawLab = () => {
    const [start, end] = era.value.split(",").map(Number);
    const comparable = records.filter(row => row.Year >= start && row.Year <= end &&
      row.Platform === system.value && row.Genre === category.value);
    if (!comparable.length) {
      get("lab-detail").textContent = "The dataset has no releases with this combination.";
      return empty("lab-chart", "Try a different era, platform, or genre.");
    }
    const values = comparable.map(row => sales(row, target.value)).sort(d3.ascending);
    const low = d3.quantileSorted(values, .25);
    const median = d3.quantileSorted(values, .5);
    const high = d3.quantileSorted(values, .75);
    const standout = d3.greatest(comparable, row => sales(row, target.value));
    get("lab-detail").textContent = `${whole.format(values.length)} comparable releases · Median ${units.format(median)}M · Middle 50% ${units.format(low)}–${units.format(high)}M · Highest: ${standout.Name} (${units.format(sales(standout, target.value))}M).`;
    const { svg, width } = canvas("lab-chart", 78, "Middle 50 percent of sales and median, in millions");
    const x = d3.scaleLinear([0, high ? high * 1.18 : 1], [16, width - 16]).nice();
    svg.append("line").attr("x1", x(low)).attr("x2", x(high)).attr("y1", 20).attr("y2", 20)
      .attr("stroke", colors.purple).attr("stroke-width", 14).attr("stroke-linecap", "round");
    svg.append("circle").attr("cx", x(median)).attr("cy", 20).attr("r", 7).attr("fill", colors.mint);
    svg.append("g").attr("class", "axis").attr("transform", "translate(0,43)")
      .call(d3.axisBottom(x).ticks(width < 360 ? 3 : 6).tickFormat(value => units.format(value) + "M"));
  };
  for (const control of [era, system, category, target]) control.addEventListener("change", drawLab);
  drawRace();
  search();
  drawLab();
  return () => { drawRace(); drawGame(); drawLab(); };
}

init().catch(error => {
  console.error(error);
  get("selection").textContent = "Could not load the charts. Open the site through a web server and reload.";
});
