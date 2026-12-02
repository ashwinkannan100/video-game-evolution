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
  const bars = svg.append("g").selectAll("rect").data(values.filter(d => d.total > 0)).join("rect")
    .attr("x", d => x(d.year)).attr("y", d => y(d.total))
    .attr("width", x.bandwidth()).attr("height", d => height - 30 - y(d.total))
    .attr("fill", d => d === peak ? colors.mint : "#7776ad").attr("rx", 2);
  interactive(bars, d => `${d.year} · ${units.format(d.total)}M units`, d => {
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
  const entries = values.filter(d => d[1] > 0).slice(0, 8);
  if (!entries.length) return empty(id);
  const { svg, width } = canvas(id, entries.length * 45 + 4, id + " ranked by recorded units sold");
  const x = d3.scaleLinear([0, entries[0][1]], [0, width]);
  const rows = svg.selectAll("g").data(entries).join("g")
    .attr("transform", (_, i) => `translate(0,${i * 45})`);
  rows.append("rect").attr("width", width).attr("height", 41).attr("fill", "transparent");
  rows.append("rect").attr("y", 24).attr("height", 8).attr("width", width).attr("fill", "#303b50").attr("rx", 4);
  rows.append("rect").attr("y", 24).attr("height", 8)
    .attr("width", d => Math.max(1, x(d[1]))).attr("fill", color).attr("rx", 4);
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
  let previous = 0;
  new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width;
    if (width !== previous) {
      previous = width;
      render();
    }
  }).observe(get("timeline"));
}

init().catch(error => {
  console.error(error);
  get("selection").textContent = "Could not load the charts. Open the site through a web server and reload.";
});
