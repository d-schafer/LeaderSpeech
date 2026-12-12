/* LeaderSpeech landing page: map, country panel, timeline, table.
   Data: window.LS_DATA (data/coverage.js, generated), window.LS_WORLD (assets/world.js). */
(function () {
  "use strict";
  const D = window.LS_DATA, W = window.LS_WORLD;
  if (!D || !W || !window.d3 || !window.topojson) {
    document.getElementById("panel-empty").textContent = "The coverage data failed to load.";
    return;
  }

  // ------------------------------------------------------------ helpers
  const fmt = d3.format(",");
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const el = (tag, attrs, text) => {
    const n = document.createElement(tag);
    if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  };
  const svgEl = (tag, attrs) => {
    const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  };
  // estimated figures are rounded and marked "~"; exact ones are printed in full
  const roundEst = (n) => (n < 10 ? n : n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 100) * 100);
  const prepText = (c) => {
    const p = c.exact + c.est;
    if (!p) return "—";
    return c.est > 0 ? "~" + fmt(roundEst(p)) : fmt(p);
  };
  const compact = (n) => (n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M" : n >= 1e4 ? Math.round(n / 1e3) + "K" : fmt(n));
  const total = (c) => c.avail + c.exact + c.est;
  const nLeaders = (c) => c.leaders.filter((l) => !l.other && l.avail + l.exact + l.est >= 1).length;

  const countries = D.countries;
  const byId = new Map(countries.map((c) => [c.id, c]));
  const byIso = new Map(countries.map((c) => [c.iso3, c]));
  const bins = D.meta.bins;                      // e.g. [100, 1000, 5000, 20000]
  const binOf = (v) => { let i = 0; while (i < bins.length && v >= bins[i]) i++; return i; };
  const binLabels = (() => {
    const lo = [1].concat(bins), hi = bins.map((b) => b - 1);
    return lo.map((l, i) => (i < hi.length ? fmt(l) + "–" + fmt(hi[i]) : fmt(l) + "+"));
  })();
  let colors = {};
  const readColors = () => {
    colors = {
      bins: [1, 2, 3, 4, 5].map((i) => css("--bin-" + i)),
      nodata: css("--nodata"), avail: css("--avail"), prep: css("--prep"),
      track: css("--track"), grid: css("--grid"), surface: css("--surface"),
    };
  };
  readColors();
  const fillOf = (c) => (c && Math.round(total(c)) >= 1 ? colors.bins[binOf(total(c))] : colors.nodata);

  // ------------------------------------------------------------ headline numbers
  const M = D.meta;
  const prepTotal = M.prep.exact + M.prep.est;
  document.getElementById("s-avail").textContent = fmt(M.avail.speeches);
  document.getElementById("s-avail-sub").textContent = "version 1.0, " + M.avail.countries + " countries";
  document.getElementById("s-prep").textContent = "~" + fmt(roundEst(prepTotal));
  document.getElementById("s-countries").textContent = fmt(M.all.countries);
  document.getElementById("s-countries-sub").textContent = M.avail.countries + " in version 1.0";
  document.getElementById("s-leaders").textContent = "~" + fmt(roundEst(M.all.leaders));
  document.getElementById("s-leaders-sub").textContent = fmt(M.avail.leaders) + " in version 1.0";
  document.getElementById("s-years").textContent = M.all.y0 + "–" + M.all.y1;
  document.getElementById("s-langs").textContent = M.all.languages + " source languages";
  document.getElementById("a-avail").textContent = fmt(M.avail.speeches);
  document.getElementById("built").textContent = "Counts updated " + M.built + ".";

  // ------------------------------------------------------------ tooltip
  const tip = document.getElementById("tip");
  const placeTip = (x, y) => {
    const r = tip.getBoundingClientRect(), pad = 14;
    let left = x + pad, top = y + pad;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - pad;
    if (top + r.height > window.innerHeight - 8) top = y - r.height - pad;
    tip.style.left = Math.max(8, left) + "px";
    tip.style.top = Math.max(8, top) + "px";
  };
  const showTip = (nodes, x, y) => {
    tip.replaceChildren(...nodes);
    tip.classList.add("on");
    placeTip(x, y);
  };
  const hideTip = () => tip.classList.remove("on");
  const tipRow = (value, label, color) => {
    const r = el("div", { class: "r" });
    if (color) { const k = el("i", { class: "keyline" }); k.style.background = color; r.append(k); }
    r.append(el("b", null, value), el("span", null, label));
    return r;
  };

  // stacked available / in-prep mini columns for one country
  function sparkline(c, w, h) {
    const s = svgEl("svg", { width: w, height: h, viewBox: `0 0 ${w} ${h}`, "aria-hidden": "true" });
    if (!c.years.length) return s;
    const y0 = c.y0, y1 = c.y1, n = y1 - y0 + 1;
    const bw = Math.max(1, Math.min(8, w / n - 1));
    const x = (yr) => ((yr - y0) / n) * w;
    const max = d3.max(c.years, (d) => d[1] + d[2]) || 1;
    for (const [yr, a, p] of c.years) {
      const ha = (a / max) * (h - 2), hp = (p / max) * (h - 2);
      if (hp > 0) s.append(svgEl("rect", { x: x(yr), y: h - ha - hp, width: bw, height: hp, fill: colors.prep }));
      if (ha > 0) s.append(svgEl("rect", { x: x(yr), y: h - ha, width: bw, height: ha, fill: colors.avail }));
    }
    s.append(svgEl("line", { x1: 0, x2: w, y1: h - 0.5, y2: h - 0.5, stroke: colors.grid }));
    return s;
  }

  function countryTip(c) {
    if (!c) return null;
    const nodes = [el("div", { class: "t" }, c.name)];
    nodes.push(tipRow(c.avail ? fmt(c.avail) : "—", "available now", colors.avail));
    nodes.push(tipRow(prepText(c), "in preparation", colors.prep));
    const nl = nLeaders(c);
    nodes.push(el("div", { class: "m" }, (nl ? nl + (nl === 1 ? " leader · " : " leaders · ") : "") + (c.y0 ? c.y0 + "–" + c.y1 : "")));
    nodes.push(sparkline(c, 200, 34));
    nodes.push(el("div", { class: "m" }, "Click for years and leaders"));
    return nodes;
  }

  // ------------------------------------------------------------ map
  const svg = d3.select("#map");
  const VW = 960, VH = 470;
  const land = topojson.feature(W, W.objects.countries).features.filter((f) => f.id !== "010");
  const nameFix = { Kosovo: null, "N. Cyprus": null, Somaliland: null };
  land.forEach((f) => { f.properties.code = f.id != null ? +f.id : nameFix[f.properties.name] ?? null; });
  const projection = d3.geoEqualEarth().fitExtent([[6, 6], [VW - 6, VH - 6]], { type: "FeatureCollection", features: land });
  const path = d3.geoPath(projection);
  svg.append("path").attr("class", "sphere").attr("d", path({ type: "Sphere" }));
  const gLand = svg.append("g");
  const gDots = svg.append("g");

  const paths = gLand.selectAll("path").data(land).join("path")
    .attr("d", path)
    .attr("class", (f) => "country" + (byId.has(f.properties.code) ? " has-data" : ""))
    .attr("fill", (f) => fillOf(byId.get(f.properties.code)));

  // dots: countries absent from the 110m map, and present-but-tiny ones, so they can be hovered
  const dotData = [];
  land.forEach((f) => {
    const c = byId.get(f.properties.code);
    if (c && path.area(f) < 18) dotData.push({ c, xy: path.centroid(f) });
  });
  countries.forEach((c) => { if (c.dot) dotData.push({ c, xy: projection(c.dot) }); });
  const dots = gDots.selectAll("g").data(dotData).join("g");
  dots.append("circle").attr("class", "hit").attr("r", 11).attr("cx", (d) => d.xy[0]).attr("cy", (d) => d.xy[1]);
  dots.append("circle").attr("class", "dot").attr("r", 4.2).attr("cx", (d) => d.xy[0]).attr("cy", (d) => d.xy[1])
    .attr("fill", (d) => fillOf(d.c));

  const ariaFor = (c) => `${c.name}: ${c.avail ? fmt(c.avail) : "none"} available now, ${prepText(c)} in preparation`;
  paths.filter((f) => byId.has(f.properties.code))
    .attr("tabindex", 0).attr("role", "button")
    .attr("aria-label", (f) => ariaFor(byId.get(f.properties.code)));
  dots.attr("tabindex", 0).attr("role", "button").attr("aria-label", (d) => ariaFor(d.c));

  const bindHover = (sel, getC) => {
    sel.on("pointermove", (ev, d) => { const c = getC(d); if (c && ev.pointerType !== "touch") showTip(countryTip(c), ev.clientX, ev.clientY); })
      .on("pointerleave", hideTip)
      .on("focus", (ev, d) => { const c = getC(d); if (!c) return; const r = ev.target.getBoundingClientRect(); showTip(countryTip(c), r.left + r.width / 2, r.top + r.height / 2); })
      .on("blur", hideTip)
      .on("click", (ev, d) => { const c = getC(d); if (c) { hideTip(); select(c.iso3, true); } })
      .on("keydown", (ev, d) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); const c = getC(d); if (c) select(c.iso3, true); } });
  };
  bindHover(paths.filter((f) => byId.has(f.properties.code)), (f) => byId.get(f.properties.code));
  bindHover(dots, (d) => d.c);

  // legend
  const legend = document.getElementById("legend");
  const renderLegend = () => {
    legend.replaceChildren();
    legend.append(el("span", null, "Speeches"));
    const keys = el("div", { class: "keys" });
    binLabels.forEach((lab, i) => {
      const k = el("div", { class: "key" });
      const sw = el("i", { class: "sw" }); sw.style.background = colors.bins[i];
      k.append(sw, el("span", null, lab));
      keys.append(k);
    });
    legend.append(keys);
    const nd = el("span", { class: "nd" });
    const sw = el("i", { class: "sw" }); sw.style.background = colors.nodata;
    nd.append(sw, document.createTextNode("not yet covered"));
    legend.append(nd);
  };
  renderLegend();

  // ------------------------------------------------------------ country panel
  const panelEmpty = document.getElementById("panel-empty");
  const panelBody = document.getElementById("panel-body");
  let current = null;

  function select(iso, pushHash) {
    const c = byIso.get(iso);
    if (!c) return;
    current = c;
    paths.classed("selected", (f) => f.properties.code === c.id);
    dots.select(".dot").classed("selected", (d) => d.c === c);
    renderPanel(c);
    if (pushHash && location.hash !== "#" + iso) history.replaceState(null, "", "#" + iso);
    if (window.matchMedia("(max-width: 1020px)").matches && pushHash) {
      document.getElementById("panel").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  function clearSelection() {
    current = null;
    paths.classed("selected", false);
    dots.select(".dot").classed("selected", false);
    panelBody.hidden = true; panelEmpty.hidden = false;
    history.replaceState(null, "", location.pathname + location.search);
  }

  function renderPanel(c, flashLeader) {
    panelEmpty.hidden = true; panelBody.hidden = false;
    panelBody.replaceChildren();
    const close = el("button", { class: "close", type: "button", "aria-label": "Close" }, "×");
    close.addEventListener("click", clearSelection);
    panelBody.append(close, el("h3", null, c.name), el("p", { class: "region" }, c.region || ""));

    const figs = el("div", { class: "figs" });
    const fig = (v, l, color) => {
      const f = el("div", { class: "fig" });
      const lab = el("div", { class: "l" });
      if (color) { const k = el("i", { class: "keyline" }); k.style.background = color; lab.append(k); }
      lab.append(document.createTextNode(l));
      f.append(el("div", { class: "v" }, v), lab);
      return f;
    };
    figs.append(fig(c.avail ? fmt(c.avail) : "—", "available now", colors.avail));
    figs.append(fig(prepText(c), "in preparation", colors.prep));
    figs.append(fig(String(nLeaders(c)), "leaders"));
    if (c.y0) figs.append(fig(c.y0 + "–" + c.y1, "years"));
    panelBody.append(figs);

    if (!c.years.length) { panelBody.append(el("p", { class: "note" }, "No dated speeches yet.")); return; }

    // shared x scale across the country chart and every leader row
    const y0 = c.y0, y1 = c.y1;
    const W2 = 260;                               // leader-row chart width (viewBox units)
    const x = d3.scaleBand().domain(d3.range(y0, y1 + 1)).range([0, W2]).paddingInner(0.18);

    // top: the country's speeches per year, on the same 3-column grid as the leader rows so
    // every year lines up; text lives in HTML so the stretched SVG never distorts it
    panelBody.append(el("div", { class: "chart-title" }, "Speeches per year"));
    const TH = 96;
    const maxY = d3.max(c.years, (d) => d[1] + d[2]) || 1;
    const yS = d3.scaleLinear().domain([0, maxY]).nice(3).range([TH - 1, 4]);
    const ticks = yS.ticks(3);
    const grid = el("div", { class: "tchart" });
    const yax = el("div", { class: "yax" }); yax.style.height = TH + "px";
    ticks.forEach((t) => { const s = el("span", null, compact(t)); s.style.top = ((yS(t) / TH) * 100) + "%"; yax.append(s); });
    const mid = el("div", { class: "tmid" });
    const top = svgEl("svg", { viewBox: `0 0 ${W2} ${TH}`, preserveAspectRatio: "none", role: "img",
      "aria-label": `${c.name}: speeches per year, ${y0} to ${y1}` });
    top.style.height = TH + "px";
    const gTop = d3.select(top);
    gTop.selectAll("line.gridline").data(ticks).join("line").attr("class", "gridline").attr("vector-effect", "non-scaling-stroke")
      .attr("x1", 0).attr("x2", W2).attr("y1", (t) => yS(t)).attr("y2", (t) => yS(t));
    const bw = Math.min(x.bandwidth(), 24);
    for (const [yr, a, p] of c.years) {
      const bx = x(yr) + (x.bandwidth() - bw) / 2;
      if (p > 0) gTop.append("rect").attr("x", bx).attr("width", bw).attr("y", yS(a + p)).attr("height", Math.max(0, yS(a) - yS(a + p) - (a > 0 ? 1 : 0))).attr("fill", colors.prep);
      if (a > 0) gTop.append("rect").attr("x", bx).attr("width", bw).attr("y", yS(a)).attr("height", yS(0) - yS(a)).attr("fill", colors.avail);
      gTop.append("rect").attr("class", "bar-hit").attr("x", x(yr) - 0.5).attr("width", x.step()).attr("y", 0).attr("height", TH)
        .on("pointermove", (ev) => showTip([el("div", { class: "t" }, `${c.name}, ${yr}`), tipRow(a ? fmt(a) : "—", "available now", colors.avail), tipRow(p ? "~" + fmt(roundEst(p)) : "—", "in preparation", colors.prep)], ev.clientX, ev.clientY))
        .on("pointerleave", hideTip);
    }
    gTop.append("line").attr("x1", 0).attr("x2", W2).attr("y1", TH - 0.5).attr("y2", TH - 0.5).attr("stroke", css("--baseline")).attr("vector-effect", "non-scaling-stroke");
    const xax = el("div", { class: "xax" });
    yearTicks(y0, y1).forEach((yr) => { const s = el("span", null, String(yr)); s.style.left = (((x(yr) + x.bandwidth() / 2) / W2) * 100) + "%"; xax.append(s); });
    mid.append(top, xax);
    grid.append(yax, mid, el("div"));
    panelBody.append(grid);

    // leader rows, on the same years
    const lh = el("div", { class: "leaders-head" });
    lh.append(el("div", { class: "chart-title" }, "By leader"), el("div", { class: "chart-title" }, "available · in prep."));
    panelBody.append(lh);
    const box = el("div", { class: "leaders" });
    const rows = c.leaders.slice();
    if (c.unattributed && c.unattributed.est >= 1) rows.push({ name: null, cer: false, tenure: [], avail: 0, exact: 0, est: c.unattributed.est, y: c.unattributed.y.map((d) => [d[0], 0, d[1]]) });
    const rowMax = d3.max(rows, (l) => d3.max(l.y, (d) => d[1] + d[2])) || 1;
    for (const l of rows) box.append(leaderRow(l, x, W2, rowMax, c, flashLeader));
    panelBody.append(box);
    panelBody.append(el("p", { class: "note" },
      "Faint bands mark years in office. In-preparation counts not yet cleaned are estimated, and their leader is inferred from the date and office." +
      (c.undated ? ` ${fmt(roundEst(c.undated))} undated speeches are counted in the totals but not by year.` : "")));
  }

  function yearTicks(y0, y1) {
    const span = y1 - y0;
    const step = span <= 6 ? 1 : span <= 14 ? 2 : span <= 30 ? 5 : span <= 60 ? 10 : 20;
    const out = [];
    for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) out.push(y);
    if (!out.length) out.push(y0);
    return out;
  }

  function leaderRow(l, x, W2, rowMax, c, flashLeader) {
    const row = el("div", { class: "lrow" });
    const nm = el("div", { class: "nm" + (l.name && !l.other ? "" : " muted") });
    nm.append(document.createTextNode(l.name || "Not yet attributed"));
    if (l.other) nm.title = "Speakers not matched to a leader of this country (e.g. visiting heads of state)";
    if (l.cer) { nm.append(document.createElement("br")); nm.append(el("span", { class: "c" }, "ceremonial")); }
    const H = 22;
    const s = svgEl("svg", { viewBox: `0 0 ${W2} ${H}`, preserveAspectRatio: "none", "aria-hidden": "true" });
    for (const [a, b] of l.tenure || []) {
      const lo = Math.max(a, c.y0), hi = Math.min(b, c.y1);
      if (hi < lo) continue;
      s.append(svgEl("rect", { x: x(lo), y: 1, width: x(hi) + x.bandwidth() - x(lo), height: H - 2, rx: 3, fill: colors.track }));
    }
    const bw = Math.min(x.bandwidth(), 24);
    const tipNodes = (yr, a, p) => [el("div", { class: "t" }, `${l.name || "Not yet attributed"}, ${yr}`),
      tipRow(a ? fmt(a) : "—", "available now", colors.avail), tipRow(p ? "~" + fmt(roundEst(p)) : "—", "in preparation", colors.prep)];
    for (const [yr, a, p] of l.y) {
      if (yr < c.y0 || yr > c.y1) continue;
      const bx = x(yr) + (x.bandwidth() - bw) / 2;
      const ha = (a / rowMax) * (H - 3), hp = (p / rowMax) * (H - 3);
      const hMin = (v) => (v > 0 ? Math.max(1.5, v) : 0);
      if (p > 0) s.append(svgEl("rect", { x: bx, width: bw, y: H - 1 - hMin(ha) - hMin(hp), height: hMin(hp), fill: colors.prep }));
      if (a > 0) s.append(svgEl("rect", { x: bx, width: bw, y: H - 1 - hMin(ha), height: hMin(ha), fill: colors.avail }));
      const hit = svgEl("rect", { class: "bar-hit", x: x(yr) - 1, width: x.bandwidth() + 2, y: 0, height: H });
      hit.addEventListener("pointermove", (ev) => showTip(tipNodes(yr, a, p), ev.clientX, ev.clientY));
      hit.addEventListener("pointerleave", hideTip);
      s.append(hit);
    }
    const p = l.exact + l.est;
    const ct = el("div", { class: "ct" });
    ct.append(document.createTextNode(l.avail ? fmt(l.avail) : "—"));
    ct.append(document.createElement("br"));
    ct.append(document.createTextNode(p ? (l.est > 0 ? "~" + fmt(roundEst(p)) : fmt(p)) : "—"));
    row.append(nm, s, ct);
    if (flashLeader && l.name === flashLeader) {
      row.classList.add("flash");
      setTimeout(() => row.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
    }
    return row;
  }

  // ------------------------------------------------------------ search
  const q = document.getElementById("q"), list = document.getElementById("q-list");
  const entries = [];
  countries.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach((c) => entries.push({ label: c.name, iso: c.iso3 }));
  countries.forEach((c) => c.leaders.forEach((l) => { if (!l.other) entries.push({ label: `${l.name} (${c.name})`, iso: c.iso3, leader: l.name }); }));
  const seen = new Set();
  entries.forEach((e) => { if (seen.has(e.label)) return; seen.add(e.label); list.append(el("option", { value: e.label })); });
  const runSearch = () => {
    const v = q.value.trim().toLowerCase();
    if (!v) return;
    const hit = entries.find((e) => e.label.toLowerCase() === v) ||
      entries.find((e) => e.label.toLowerCase().startsWith(v)) ||
      entries.find((e) => e.label.toLowerCase().includes(v));
    if (!hit) return;
    select(hit.iso, true);
    if (hit.leader) renderPanel(byIso.get(hit.iso), hit.leader);
  };
  q.addEventListener("change", runSearch);
  q.addEventListener("keydown", (ev) => { if (ev.key === "Enter") runSearch(); });

  // example links in the empty panel
  document.querySelectorAll("[data-iso]").forEach((a) => a.addEventListener("click", (ev) => { ev.preventDefault(); select(a.dataset.iso, true); }));

  // ------------------------------------------------------------ timeline
  const tl = d3.select("#timeline");
  function renderTimeline() {
    const node = tl.node();
    const width = Math.max(320, node.parentNode.clientWidth - 28), height = width < 560 ? 200 : 240;
    const m = { l: 44, r: 8, t: 10, b: 24 };
    tl.attr("viewBox", `0 0 ${width} ${height}`).attr("height", height);
    tl.selectAll("*").remove();
    const ys = M.years;
    const x = d3.scaleBand().domain(ys.map((d) => d[0])).range([m.l, width - m.r]).paddingInner(0.2);
    const yMax = d3.max(ys, (d) => d[1] + d[2]) || 1;
    const y = d3.scaleLinear().domain([0, yMax]).nice(4).range([height - m.b, m.t]);
    const ticks = y.ticks(4);
    tl.append("g").selectAll("line").data(ticks).join("line").attr("class", "gridline")
      .attr("x1", m.l).attr("x2", width - m.r).attr("y1", (t) => Math.round(y(t)) + 0.5).attr("y2", (t) => Math.round(y(t)) + 0.5);
    tl.append("g").attr("class", "axis").selectAll("text").data(ticks).join("text")
      .attr("x", m.l - 6).attr("y", (t) => y(t) + 3).attr("text-anchor", "end").text((t) => compact(t));
    const bw = Math.min(x.bandwidth(), 24);
    const g = tl.append("g");
    ys.forEach(([yr, a, p]) => {
      const bx = x(yr) + (x.bandwidth() - bw) / 2;
      if (p > 0) g.append("rect").attr("x", bx).attr("width", bw).attr("y", y(a + p)).attr("height", Math.max(0, y(a) - y(a + p) - (a > 0 ? 1 : 0))).attr("fill", colors.prep);
      if (a > 0) g.append("rect").attr("x", bx).attr("width", bw).attr("y", y(a)).attr("height", y(0) - y(a)).attr("fill", colors.avail);
      g.append("rect").attr("class", "bar-hit").attr("x", x(yr)).attr("width", x.step()).attr("y", m.t).attr("height", height - m.b - m.t)
        .on("pointermove", (ev) => showTip([el("div", { class: "t" }, String(yr)), tipRow(a ? fmt(a) : "—", "available now", colors.avail), tipRow(p ? "~" + fmt(roundEst(p)) : "—", "in preparation", colors.prep)], ev.clientX, ev.clientY))
        .on("pointerleave", hideTip);
    });
    tl.append("line").attr("x1", m.l).attr("x2", width - m.r).attr("y1", y(0) + 0.5).attr("y2", y(0) + 0.5).attr("stroke", css("--baseline"));
    const step = width < 560 ? 20 : 10;
    const xt = ys.map((d) => d[0]).filter((yr) => yr % step === 0);
    tl.append("g").attr("class", "axis").selectAll("text").data(xt).join("text")
      .attr("x", (yr) => x(yr) + x.bandwidth() / 2).attr("y", height - 6).attr("text-anchor", "middle").text((yr) => yr);
  }
  renderTimeline();
  let rT; window.addEventListener("resize", () => { clearTimeout(rT); rT = setTimeout(renderTimeline, 120); });

  // ------------------------------------------------------------ table view
  const table = document.getElementById("country-table");
  const cols = [
    { k: "name", t: "Country", v: (c) => c.name, f: (c) => c.name },
    { k: "region", t: "Region", v: (c) => c.region || "", f: (c) => c.region || "" },
    { k: "avail", t: "Available now", n: true, v: (c) => c.avail, f: (c) => (c.avail ? fmt(c.avail) : "—") },
    { k: "prep", t: "In preparation", n: true, v: (c) => c.exact + c.est, f: prepText },
    { k: "leaders", t: "Leaders", n: true, v: nLeaders, f: (c) => String(nLeaders(c)) },
    { k: "years", t: "Years", v: (c) => c.y0 || 0, f: (c) => (c.y0 ? c.y0 + "–" + c.y1 : "") },
  ];
  // Alphabetical by country on load (researcher, 2026-12-11); the headers still re-sort.
  let sortK = "name", sortDir = 1;
  function renderTable() {
    const col = cols.find((c) => c.k === sortK);
    const rows = countries.slice().sort((a, b) => {
      const va = col.v(a), vb = col.v(b);
      return (typeof va === "string" ? va.localeCompare(vb) : va - vb) * sortDir;
    });
    const thead = el("thead"), tr = el("tr");
    cols.forEach((c) => {
      const th = el("th", { class: c.n ? "n" : "", "aria-sort": c.k === sortK ? (sortDir > 0 ? "ascending" : "descending") : "none" });
      const b = el("button", { type: "button" }, c.t + (c.k === sortK ? (sortDir > 0 ? " ↑" : " ↓") : ""));
      b.addEventListener("click", () => { if (sortK === c.k) sortDir = -sortDir; else { sortK = c.k; sortDir = c.n ? -1 : 1; } renderTable(); });
      th.append(b); tr.append(th);
    });
    thead.append(tr);
    const tbody = el("tbody");
    rows.forEach((c) => {
      const r = el("tr");
      cols.forEach((col) => {
        const td = el("td", { class: col.n ? "n" : "" });
        if (col.k === "name") {
          const a = el("a", { href: "#" + c.iso3 }, c.name);
          a.addEventListener("click", (ev) => { ev.preventDefault(); select(c.iso3, true); document.getElementById("explore").scrollIntoView({ behavior: "smooth" }); });
          td.append(a);
        } else td.textContent = col.f(c);
        r.append(td);
      });
      tbody.append(r);
    });
    table.replaceChildren(thead, tbody);
  }
  renderTable();

  // ------------------------------------------------------------ copy buttons
  document.querySelectorAll(".copy").forEach((b) => b.addEventListener("click", () => {
    const t = document.getElementById(b.dataset.copy).textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
      () => { b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1500); },
      () => { b.textContent = "Select and copy"; });
  }));

  // ------------------------------------------------------------ theme changes + deep links
  const recolor = () => {
    readColors();
    paths.attr("fill", (f) => fillOf(byId.get(f.properties.code)));
    dots.select(".dot").attr("fill", (d) => fillOf(d.c));
    renderLegend(); renderTimeline();
    if (current) renderPanel(current);
  };
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolor);
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const fromHash = () => { const h = location.hash.replace("#", "").toUpperCase(); if (byIso.has(h)) select(h, false); };
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();
