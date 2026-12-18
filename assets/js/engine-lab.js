/* ---------------------------------------------------------------------------
 * DIE v2.0 - Engine Lab (#engine, task M1.7; docs/v2/04 section 4.1)
 *
 * The live proof that every number on the site is queryable: a SQL surface
 * over the Parquet store, with byte/time readouts and the catalog browser.
 * - The engine is LAZY: DuckDB-WASM is fetched only when the user initialises
 *   it or runs the first query. Opening this tab costs one small catalog.json
 *   fetch and nothing else (first paint of the four v1.0 workspaces is
 *   untouched - they remain CSV-loader driven).
 * - Era honesty (R2): the catalog browser shows eras with their availability;
 *   pending eras are labelled pending, never rendered as data.
 * - Exports follow the v1.0 `#` reproducibility-header pattern (section 6).
 * - No synthetic/fabricated rows anywhere: query results are rendered as the
 *   engine returns them (missing values render as empty cells, R10).
 * ------------------------------------------------------------------------- */
(function () {
  "use strict";

  const DIE = (window.DIE = window.DIE || {});
  const $ = (id) => document.getElementById(id);
  const t = (key, vars) =>
    DIE.I18n && DIE.I18n.t ? DIE.I18n.t(key, vars)
      : (vars ? key.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : key);

  const EngineLab = { ready: false };

  /* module state */
  let presets = [];          // [{label, sql}]
  let lastResult = null;     // {cols, rows, sql, ms, bytes}
  let catalogLoaded = false;

  const RESULT_CAP = 200;    // rows rendered in the table (CSV exports all)

  function fmtInt(n) { return Number(n).toLocaleString("en-IN"); }
  function fmtBytes(n) {
    if (!n) return "0 B";
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
    return (n / (1024 * 1024)).toFixed(2) + " MB";
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }
  function fmtVal(v) {
    if (v === null || v === undefined) return "";      // R10: gaps stay gaps
    if (typeof v === "number") return String(Math.round(v * 1e6) / 1e6);
    return String(v);
  }

  function engineAvailable() { return !!(DIE.Engine && DIE.Engine.query); }

  /* ------------------------------------------------------------ catalog -- */

  function eraNote(cat) {
    const parts = Object.keys(cat.eras || {}).map((k) => {
      const e = cat.eras[k];
      return e.available
        ? e.label + ": available"
        : e.label + ": pending - no files published (labelled, never spliced)";
    });
    return parts.join(" · ");
  }

  function fileCount(cat) {
    // catalog.json nests era → scenario → stat → [paths] (projections), so
    // count leaves recursively; a flat `length` per era yields NaN.
    const walk = (node) => {
      if (Array.isArray(node)) return node.length;
      if (node && typeof node === "object") {
        return Object.keys(node).reduce((a, k) => a + walk(node[k]), 0);
      }
      return 0;
    };
    let n = 0;
    (cat.variables || []).forEach((v) => { n += walk(v.files); });
    return n;
  }

  function filesOf(v) {
    const walk = (node) => {
      if (Array.isArray(node)) return node.length;
      if (node && typeof node === "object") {
        return Object.keys(node).reduce((a, k) => a + walk(node[k]), 0);
      }
      return 0;
    };
    return walk(v && v.files);
  }

  function observedYears(v, cat) {
    if (v.observed_years) return v.observed_years.join("\u2013");
    const era = cat.eras && cat.eras.observed;
    return era && era.years ? era.years.join("\u2013") : "\u2014";
  }

  function displayLabel(label) {
    // Catalog ids use zero-padded timescales (SPEI-04, the Atlas 4-month
    // variable). The rest of the UI says SPEI-4; normalise the display only,
    // never the stored id (UX audit F11).
    return String(label || "").replace(/^(SPEI|SPI)-0(\d+)$/i, "$1-$2");
  }

  /* ---------------------------------------------------- data availability -- */
  /* Horizontal coverage chart derived at runtime from catalog.json + the
   * metadata availability of each indicator (no hard-coded spans). Every
   * published era becomes one lane per variable; file counts are the actual
   * catalog leaf counts. Missing/pending eras simply have no lane (R2/R3). */
  const AVAIL_ERAS = [
    { id: "atlas", name: "Era A", tag: "A" },
    { id: "observed", name: "Era B", tag: "B" },
    { id: "projections", name: "Era C", tag: "C" },
  ];

  function yearOfPath(p) {
    const m = /year=(\d{4})/.exec(String(p).replace(/\\/g, "/"));
    return m ? Number(m[1]) : null;
  }

  function collectPaths(node, out) {
    out = out || [];
    if (Array.isArray(node)) {
      node.forEach((x) => {
        if (typeof x === "string") out.push(x);
        else collectPaths(x, out);
      });
    } else if (node && typeof node === "object") {
      Object.keys(node).forEach((k) => collectPaths(node[k], out));
    }
    return out;
  }

  function spanOfPaths(paths) {
    let lo = null, hi = null;
    paths.forEach((p) => {
      const y = yearOfPath(p);
      if (y === null) return;
      if (lo === null || y < lo) lo = y;
      if (hi === null || y > hi) hi = y;
    });
    return { lo: lo, hi: hi };
  }

  function observedSpan(v) {
    const indId = String(v.id || "").replace(/_0(\d)$/, "_$1");
    const ind = ((DIE.meta && DIE.meta.indicators) || []).find((i) => i.id === indId);
    if (ind && ind.available_from) {
      const end = ind.available_to || ((DIE.meta && DIE.meta.period) || {}).end || ind.available_from;
      return { lo: Number(String(ind.available_from).slice(0, 4)), hi: Number(String(end).slice(0, 4)) };
    }
    if (Array.isArray(v.observed_years) && v.observed_years.length === 2) {
      return { lo: Number(v.observed_years[0]), hi: Number(v.observed_years[1]) };
    }
    const p = (DIE.meta && DIE.meta.period) || {};
    return { lo: Number(String(p.start || "1981").slice(0, 4)), hi: Number(String(p.end || "2026").slice(0, 4)) };
  }

  function availabilityModel(cat) {
    const eras = (cat && cat.eras) || {};
    const rows = ((cat && cat.variables) || []).map((v) => {
      const files = (v && v.files) || {};
      const segs = [];
      const obs = collectPaths(files.observed);
      if (obs.length) {
        const sp = observedSpan(v);
        segs.push({ era: "observed", lo: sp.lo, hi: sp.hi, files: obs.length });
      }
      const atl = collectPaths(files.atlas);
      if (atl.length) {
        const sp = spanOfPaths(atl);
        const ey = eras.atlas && eras.atlas.years;
        segs.push({
          era: "atlas",
          lo: sp.lo !== null ? sp.lo : (ey ? ey[0] : null),
          hi: sp.hi !== null ? sp.hi : (ey ? ey[1] : null),
          files: atl.length,
        });
      }
      const prj = collectPaths(files.projections);
      if (prj.length) {
        const sp = spanOfPaths(prj);
        const ey = eras.projections && eras.projections.years;
        segs.push({
          era: "projections",
          lo: sp.lo !== null ? sp.lo : (ey ? ey[0] : null),
          hi: sp.hi !== null ? sp.hi : (ey ? ey[1] : null),
          files: prj.length,
        });
      }
      return { id: v.id, label: displayLabel(v.label), segs: segs, files: filesOf(v) };
    });
    let lo = null, hi = null;
    rows.forEach((r) => r.segs.forEach((s) => {
      if (s.lo !== null && (lo === null || s.lo < lo)) lo = s.lo;
      if (s.hi !== null && (hi === null || s.hi > hi)) hi = s.hi;
    }));
    if (lo === null || hi === null || hi <= lo) { lo = 1901; hi = 2100; }
    return { rows: rows, lo: lo, hi: hi };
  }

  function renderAvailability(cat) {
    const host = $("elAvailChart");
    const legend = $("elAvailLegend");
    const meta = $("elAvailMeta");
    if (!host) return;
    const model = availabilityModel(cat);
    const span = Math.max(1, model.hi - model.lo);
    const pct = (y) => Math.max(0, Math.min(100, ((y - model.lo) / span) * 100));
    const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const ticks = [model.lo, 1950, 1981, 2015, 2050, model.hi]
      .filter((y, i, a) => y >= model.lo && y <= model.hi && a.indexOf(y) === i);
    let html =
      '<div class="el-avail-axis" aria-hidden="true">' +
        '<span class="el-avail-axis-name">' + esc(t("Variable")) + "</span>" +
        '<span class="el-avail-axis-track">' +
          ticks.map((y) => '<i style="left:' + pct(y).toFixed(2) + '%">' + y + "</i>").join("") +
        "</span>" +
        '<span class="el-avail-axis-count">' + esc(t("Files")) + "</span>" +
      "</div>";
    model.rows.forEach((r) => {
      const lanes = AVAIL_ERAS.map((e) => {
        const sg = r.segs.find((s) => s.era === e.id);
        if (!sg || sg.lo === null || sg.hi === null) return "";
        const left = pct(sg.lo);
        const right = Math.min(100, pct(sg.hi + 1));
        const width = Math.max(0.8, right - left);
        const desc = r.label + " \u00b7 " + t(e.name) + " (" + sg.lo + "\u2013" + sg.hi + ") \u00b7 " +
          fmtInt(sg.files) + " Parquet file" + (sg.files === 1 ? "" : "s");
        return '<span class="el-avail-lane" data-era="' + e.id + '" style="left:' +
          left.toFixed(2) + "%;width:" + width.toFixed(2) + '%" title="' + esc(desc) + '"></span>';
      }).join("");
      const aria = r.label + ": " + r.segs.map((s) => {
        const e = AVAIL_ERAS.find((x) => x.id === s.era);
        return (e ? t(e.name) : s.era) + " " + s.lo + " to " + s.hi + ", " + s.files + " files";
      }).join("; ");
      const idLine = norm(r.id) === norm(r.label)
        ? "" : '<span class="mono el-avail-id">' + esc(r.id) + "</span>";
      html +=
        '<div class="el-avail-row">' +
          '<div class="el-avail-name" title="' + esc(r.id) + '"><b>' + esc(r.label) + "</b>" + idLine + "</div>" +
          '<div class="el-avail-track" role="img" aria-label="' + esc(aria) + '">' + lanes + "</div>" +
          '<div class="el-avail-files mono" title="' + esc(fmtInt(r.files) + " Parquet files") + '">' +
            fmtInt(r.files) + "</div>" +
        "</div>";
    });
    host.innerHTML = html;
    if (legend) {
      legend.innerHTML = AVAIL_ERAS.map((e) => {
        const segs = [];
        model.rows.forEach((r) => {
          const sg = r.segs.find((s) => s.era === e.id);
          if (sg) segs.push(sg);
        });
        if (!segs.length) return "";
        const lo = Math.min.apply(null, segs.map((s) => s.lo));
        const hi = Math.max.apply(null, segs.map((s) => s.hi));
        const nFiles = segs.reduce((a, s) => a + s.files, 0);
        return '<span class="el-avail-key" data-era="' + e.id + '"><i aria-hidden="true"></i>' +
          "<span><b>" + esc(t(e.name)) + "</b> " + lo + "\u2013" + hi + " \u00b7 " + segs.length +
          " variable" + (segs.length === 1 ? "" : "s") + " \u00b7 " + fmtInt(nFiles) + " files</span></span>";
      }).join("");
    }
    if (meta) {
      meta.textContent = model.lo + "\u2013" + model.hi + " \u00b7 " +
        ((cat && cat.variables) || []).length + " variables \u00b7 " + fileCount(cat) + " Parquet files";
    }
  }

  function renderCatalog(cat) {
    const tb = $("elCatalogTable").querySelector("tbody");
    const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    tb.innerHTML = (cat.variables || []).map((v) => {
      // The catalog id is useful for SQL, but it must not read as a second
      // name ("VCI vci"). Show it only when it differs from the display label,
      // and set it on its own meta line.
      const label = displayLabel(v.label);
      const idLine = norm(v.id) === norm(label)
        ? ""
        : "<span class=\"mono el-var-id\">" + esc(v.id) + "</span>";
      return "<tr><td><b>" + esc(label) + "</b>" + idLine + "</td>" +
        "<td>" + esc((v.eras || []).join(", ")) + "</td>" +
        "<td class=\"num\">" + esc(observedYears(v, cat)) + "</td>" +
        "<td class=\"num\">" + filesOf(v) + "</td></tr>";
    }).join("");
    $("elCatalogMeta").textContent =
      "data/parquet/catalog.json · " + (cat.variables || []).length +
      " variables · " + fileCount(cat) + " Parquet files";
    $("elEraNote").textContent = eraNote(cat);
    renderAvailability(cat);
    catalogLoaded = true;
  }

  /* ------------------------------------------------------------- presets -- */
  /* Prebuilt pattern queries built from the live catalog (no hard-coded
   *  file paths: the catalog is the single source of truth, P7). Grouped for
   *  the visible prebuilt-query list; the select in the SQL panel mirrors the
   *  same presets. Every query reads only published columns/partitions. */
  let activePreset = -1;

  function renderPresetList() {
    const host = $("elPresetList");
    if (!host) return;
    const order = [];
    const groups = {};
    presets.forEach((p, i) => {
      if (!groups[p.group]) { groups[p.group] = []; order.push(p.group); }
      groups[p.group].push({ p: p, i: i });
    });
    host.innerHTML = order.map((g) =>
      '<div class="el-preset-group"><div class="el-preset-group-title mono">' + esc(t(g)) + "</div>" +
      groups[g].map((item) =>
        '<button type="button" class="el-preset-item" data-preset="' + item.i +
        '" title="' + esc(t("Load this query into the SQL editor")) + '" aria-label="' +
          esc(t("Load query: {label}", { label: item.p.label })) + '">' +
          '<span class="el-preset-name">' + esc(item.p.label) + "</span>" +
          '<span class="el-preset-era" data-era="' + esc(item.p.era) + '">' + esc(t(item.p.eraTag)) + "</span>" +
        "</button>"
      ).join("") + "</div>"
    ).join("");
  }

  function markPreset(index) {
    activePreset = index;
    const host = $("elPresetList");
    if (host) {
      Array.prototype.forEach.call(host.querySelectorAll(".el-preset-item"), (btn) => {
        const on = Number(btn.dataset.preset) === index;
        btn.classList.toggle("is-active", on);
        if (on) btn.setAttribute("aria-current", "true");
        else btn.removeAttribute("aria-current");
      });
    }
    const sel = $("elPreset");
    if (sel) sel.value = index >= 0 ? String(index) : "";
  }

  function loadPreset(index) {
    const p = presets[index];
    const sqlEl = $("elSql");
    if (!p || !sqlEl) return;
    sqlEl.value = p.sql;
    hideError();
    if (!editorOpen()) setEditorOpen(true, true);
    markPreset(index);
    if (DIE.Telemetry) {
      try { DIE.Telemetry.track("engine_preset_load", { preset: p.label }); } catch (e) {}
    }
  }

  function buildPresets(cat) {
    const abs = (rel) => DIE.Engine.absPath(rel);
    const varOf = (id) => (cat.variables || []).find((x) => x.id === id) || null;
    const clean = (p) => String(p).replace(/\\/g, "/");
    const file = (id, era) => {
      const v = varOf(id);
      const f = v && v.files && v.files[era || "observed"];
      return Array.isArray(f) && f.length ? abs(f[0]) : null;
    };
    const atlasYear = (id, year) => {
      const v = varOf(id);
      const list = (v && v.files && v.files.atlas) || [];
      const p = list.find((x) => clean(x).indexOf("/year=" + year + "/") >= 0);
      return p ? abs(p) : null;
    };
    const projYear = (id, scenario, stat, year) => {
      const v = varOf(id);
      const list = ((((v && v.files && v.files.projections) || {})[scenario] || {})[stat]) || [];
      const p = list.find((x) => clean(x).indexOf("/year=" + year + "/") >= 0);
      return p ? abs(p) : null;
    };
    const parquet = (url) => "read_parquet(['" + url.replace(/'/g, "''") + "'])";
    const spi3 = file("spi_03");
    const spi12 = file("spi_12");
    const vci = file("vci");
    const sma = file("sma");
    const atlasSpei12 = atlasYear("spei_12", 2002);
    const proj2040 = projYear("spi_03", "ssp245", "median", 2040);

    presets = [];
    if (spi3) {
      presets.push({
        group: "District & series", era: "observed", eraTag: "Era B",
        label: "District time-slice \u2014 SPI-3 (Ahmedabad)",
        sql:
          "SELECT year, month, value\n" +
          "FROM " + parquet(spi3) + "\n" +
          "WHERE district_id = 'gujarat-ahmedabad'\n" +
          "ORDER BY year, month;"
      });
      presets.push({
        group: "District & series", era: "observed", eraTag: "Era B",
        label: "Annual mean + sample size \u2014 SPI-3 (Ahmedabad)",
        sql:
          "SELECT year, round(avg(value), 4) AS mean, count(value) AS n\n" +
          "FROM " + parquet(spi3) + "\n" +
          "WHERE district_id = 'gujarat-ahmedabad'\n" +
          "GROUP BY year ORDER BY year;"
      });
    }
    if (sma) {
      presets.push({
        group: "District & series", era: "observed", eraTag: "Era B",
        label: "Soil moisture anomaly \u2014 SMA (Ahmedabad, annual mean)",
        sql:
          "SELECT year, round(avg(value), 4) AS sma_mean, count(value) AS n\n" +
          "FROM " + parquet(sma) + "\n" +
          "WHERE district_id = 'gujarat-ahmedabad'\n" +
          "GROUP BY year ORDER BY year;"
      });
    }
    if (spi3) {
      presets.push({
        group: "Ranking & counts", era: "observed", eraTag: "Era B",
        label: "One month, all districts \u2014 SPI-3 (2002-07)",
        sql:
          "SELECT district_id, round(value, 4) AS spi_3\n" +
          "FROM " + parquet(spi3) + "\n" +
          "WHERE year = 2002 AND month = 7 AND value IS NOT NULL\n" +
          "ORDER BY value ASC;"
      });
      presets.push({
        group: "Ranking & counts", era: "observed", eraTag: "Era B",
        label: "Lowest districts \u2014 SPI-3, July 2002 (15)",
        sql:
          "SELECT district_id, round(value, 4) AS spi_3\n" +
          "FROM " + parquet(spi3) + "\n" +
          "WHERE year = 2002 AND month = 7 AND value IS NOT NULL\n" +
          "ORDER BY value ASC\n" +
          "LIMIT 15;"
      });
    }
    if (spi12) {
      presets.push({
        group: "Ranking & counts", era: "observed", eraTag: "Era B",
        label: "Drought months per district \u2014 SPI-12 (2000\u20132019), top 25",
        sql:
          "SELECT district_id,\n" +
          "       count(*) FILTER (WHERE value < -1.0) AS drought_months\n" +
          "FROM " + parquet(spi12) + "\n" +
          "WHERE year BETWEEN 2000 AND 2019\n" +
          "GROUP BY district_id\n" +
          "ORDER BY drought_months DESC\n" +
          "LIMIT 25;"
      });
    }
    if (cat.national) {
      presets.push({
        group: "Ranking & counts", era: "observed", eraTag: "Era B",
        label: "National series \u2014 SPI-3 (area-weighted pre-aggregate)",
        sql:
          "SELECT year, month, round(value, 4) AS national, n_districts\n" +
          "FROM " + parquet(abs(cat.national)) + "\n" +
          "WHERE variable = 'spi_03'\n" +
          "ORDER BY year, month;"
      });
    }
    if (sma) {
      presets.push({
        group: "Coverage & era A", era: "observed", eraTag: "Era B",
        label: "Missing-value audit \u2014 SMA (per year)",
        sql:
          "SELECT year, count(*) AS rows, count(value) AS valid,\n" +
          "       count(*) - count(value) AS missing\n" +
          "FROM " + parquet(sma) + "\n" +
          "GROUP BY year ORDER BY year;"
      });
    }
    if (vci) {
      presets.push({
        group: "Coverage & era A", era: "observed", eraTag: "Era B",
        label: "Coverage audit \u2014 VCI (row count, year range)",
        sql:
          "SELECT count(*) AS rows, min(year) AS min_year, max(year) AS max_year,\n" +
          "       count(*) FILTER (WHERE value IS NULL) AS null_values\n" +
          "FROM " + parquet(vci) + ";"
      });
    }
    if (atlasSpei12) {
      presets.push({
        group: "Coverage & era A", era: "atlas", eraTag: "Era A",
        label: "Atlas anchor \u2014 SPEI-12, July 2002 (lowest 15)",
        sql:
          "SELECT district_id, round(value, 4) AS atlas_spei_12\n" +
          "FROM " + parquet(atlasSpei12) + "\n" +
          "WHERE year = 2002 AND month = 7 AND value IS NOT NULL\n" +
          "ORDER BY value ASC\n" +
          "LIMIT 15;"
      });
    }
    if (proj2040) {
      presets.push({
        group: "Era C projection", era: "projections", eraTag: "Era C",
        label: "Projection anchor \u2014 SPI-3, SSP2-4.5 median, July 2040 (lowest 15)",
        sql:
          "SELECT district_id, round(value, 4) AS median_spi_3\n" +
          "FROM " + parquet(proj2040) + "\n" +
          "WHERE year = 2040 AND month = 7 AND value IS NOT NULL\n" +
          "ORDER BY value ASC\n" +
          "LIMIT 15;"
      });
    }
    const sel = $("elPreset");
    if (sel) {
      sel.innerHTML =
        "<option value=\"\">Preloaded pattern query\u2026</option>" +
        presets.map((p, i) => "<option value=\"" + i + "\">" + esc(p.label) + "</option>").join("");
    }
    renderPresetList();
    markPreset(-1);
    builderInit(cat);
  }

  /* -------------------------------------------------------- query builder -- */
  /* A small visual front end for the SQL surface (Owner request 2026-11-29:
   * "a query builder which has multiple slides for year windows, grouping,
   * basic function, state, districts"). It writes the query into the editor
   * below rather than hiding it: the SQL stays the artefact, the builder only
   * fills it in. Every choice maps to a published column (district_id, year,
   * month, value) and the catalog's exact files, so nothing is synthesised. */

  /* Era labels carry their span, and the span is read from the committed
   * contract/catalog — the era-B end moves with the monthly refresh, so a
   * hard-coded year here would go stale the moment the record is extended. */
  function builderEras() {
    const span = (years, fallback) => {
      const ys = (years || []).map(Number).filter((y) => Number.isFinite(y));
      return ys.length
        ? Math.min.apply(null, ys) + "\u2013" + Math.max.apply(null, ys)
        : fallback;
    };
    const meta = DIE.meta || {};
    const eras = (builderCatalog && builderCatalog.eras) || {};
    const eb = meta.period
      ? span([meta.period.start && String(meta.period.start).slice(0, 4),
        meta.period.end && String(meta.period.end).slice(0, 4)], "1981\u2013present")
      : span(eras.observed && eras.observed.years, "1981\u2013present");
    return [
      { id: "observed", label: "Record (Era B) \u00b7 " + eb },
      { id: "atlas", label: "Atlas (Era A) \u00b7 " +
        span(eras.atlas && eras.atlas.years, "1901\u20132025") },
      { id: "projections", label: "Projections (Era C) \u00b7 " +
        span(eras.projections && eras.projections.years, "2015\u20132100") },
    ];
  }
  const BUILDER_STATS = ["median", "p25", "p75", "agreement_moderate", "agreement_severe"];
  const builder = {
    era: "observed", variable: "spi_03", scenario: "ssp245", stat: "median",
    from: 1981, to: 2026, state: "", district: "",
    group: "year", fn: "avg", rows: "1000",
  };
  let builderCatalog = null;
  let builderReady = false;
  let builderTimer = null;

  function builderVarList(cat) {
    return ((cat && cat.variables) || []).filter((v) => {
      const f = (v && v.files) || {};
      if (builder.era === "projections") {
        return !!(f.projections && Object.keys(f.projections).length);
      }
      return Array.isArray(f[builder.era]) && f[builder.era].length > 0;
    });
  }

  function builderCurrentVar() {
    const list = builderVarList(builderCatalog);
    return list.find((v) => v.id === builder.variable) || list[0] || null;
  }

  /** Year availability of the current source+indicator (drives the sliders). */
  function builderYears() {
    const v = builderCurrentVar();
    if (builder.era === "atlas") return [1901, 2025];   // era_a.window
    if (builder.era === "projections") {
      const f = v && v.files && v.files.projections &&
        v.files.projections[builder.scenario] &&
        v.files.projections[builder.scenario][builder.stat];
      const ys = (f || []).map((p) => Number((/year=(\d{4})/.exec(p) || [])[1]))
        .filter((y) => Number.isFinite(y));
      return ys.length ? [Math.min.apply(null, ys), Math.max.apply(null, ys)] : [2015, 2100];
    }
    // Era B: the catalogue does not store coverage per variable, the v1.0
    // metadata does (available_from/available_to).
    const id = String(builder.variable || "").replace(/_0(\d)$/, "_$1");
    const ind = ((DIE.meta && DIE.meta.indicators) || []).find((i) => i.id === id);
    const period = (DIE.meta && DIE.meta.period) || {};
    const startYear = Number(String(period.start || "1981-01").slice(0, 4));
    const endYear = Number(String(period.end || period.start || "1981-01").slice(0, 4));
    const a = ind && ind.available_from ? Number(String(ind.available_from).slice(0, 4)) : startYear;
    const b = ind && ind.available_to ? Number(String(ind.available_to).slice(0, 4)) : endYear;
    return [a, b];
  }

  /** The exact files the query may touch: the window prunes per-year
   *  partitions at the FILE level (never opens a footer it does not need). */
  function builderFiles() {
    const v = builderCurrentVar();
    if (!v || !v.files) return [];
    let list;
    if (builder.era === "projections") {
      list = (v.files.projections && v.files.projections[builder.scenario] &&
        v.files.projections[builder.scenario][builder.stat]) || [];
    } else {
      list = v.files[builder.era] || [];
    }
    const yearOf = (p) => {
      const m = /year=(\d{4})\//.exec(String(p).replace(/\\/g, "/") + "/");
      return m ? Number(m[1]) : null;
    };
    const partitioned = list.filter((p) => yearOf(p) !== null);
    if (!partitioned.length) return list;            // single all-year file
    const kept = partitioned.filter((p) => {
      const y = yearOf(p);
      return y >= builder.from && y <= builder.to;
    });
    return kept.length ? kept : partitioned;
  }

  function builderPlacesCsv() {
    return new URL("data/districts.csv", location.origin + "/").href;
  }

  /** Build the SQL for the current choices. Returns "" when the source has no
   *  published files for that indicator (never a placeholder, R3). */
  function builderSql() {
    const files = builderFiles();
    if (!files.length) return "";
    const abs = files.map((f) => DIE.Engine.absPath(f));
    const key = {
      year: "year", month: "month", district: "district_id",
      state: "state_name", none: null,
    }[builder.group];
    const needPlaces = !!(builder.state || builder.group === "state");
    const fn = builder.fn;
    const alias = fn + "_value";
    const valueExpr = fn === "count"
      ? "count(t.value) AS " + alias
      : "round(" + fn + "(t.value), 4) AS " + alias;

    const L = [];
    if (needPlaces) {
      L.push("WITH places AS (");
      L.push("  SELECT district_id, state_name");
      L.push("  FROM read_csv('" + builderPlacesCsv().replace(/'/g, "''") + "', header = true)");
      if (builder.state) {
        L.push("  WHERE state_id = '" + String(builder.state).replace(/'/g, "''") + "'");
      }
      L.push(")");
    }
    const select = [];
    if (key === "state_name") select.push("places.state_name AS state");
    else if (key) select.push("t." + key);
    select.push(valueExpr);
    select.push("count(t.value) AS n");
    L.push("SELECT " + select.join(",\n       "));
    L.push("FROM read_parquet([");
    abs.forEach((u, i) => {
      L.push("  '" + u.replace(/'/g, "''") + "'" + (i < abs.length - 1 ? "," : ""));
    });
    L.push("]) AS t");
    if (needPlaces) L.push("JOIN places USING (district_id)");

    const where = ["t.year BETWEEN " + builder.from + " AND " + builder.to];
    if (builder.district) {
      where.push("t.district_id = '" + String(builder.district).replace(/'/g, "''") + "'");
    }
    L.push("WHERE " + where.join("\n  AND "));
    if (key) L.push("GROUP BY " + (key === "state_name" ? "places.state_name" : "t." + key));
    if (key === "year" || key === "month") {
      L.push("ORDER BY " + (key === "state_name" ? "places.state_name" : "t." + key) + " ASC");
    } else if (key) {
      L.push("ORDER BY " + alias + " DESC");
    }
    if (builder.rows !== "0") L.push("LIMIT " + builder.rows + ";");
    else L[L.length - 1] = L[L.length - 1] + ";";
    return L.join("\n");
  }

  function builderPopulateEras() {
    const sel = $("elBuilderEra");
    if (!sel || sel.options.length) return;
    sel.innerHTML = builderEras().map((e) =>
      '<option value="' + e.id + '">' + esc(e.label) + "</option>").join("");
    sel.value = builder.era;
  }

  function builderPopulateVariables() {
    const sel = $("elBuilderVariable");
    if (!sel) return;
    const list = builderVarList(builderCatalog);
    if (!list.some((v) => v.id === builder.variable) && list.length) {
      builder.variable = list[0].id;
    }
    sel.innerHTML = list.map((v) =>
      '<option value="' + esc(v.id) + '">' + esc(v.label || v.id) + "</option>").join("");
    sel.value = builder.variable;
  }

  function builderPopulatePlaces() {
    const st = $("elBuilderState"), di = $("elBuilderDistrict");
    if (!st || !di || !DIE.registry) return;
    const states = [];
    DIE.registry.states.forEach((s) => states.push({ id: s.id, name: s.name }));
    states.sort((a, b) => a.name.localeCompare(b.name));
    st.innerHTML = '<option value="">All India</option>' + states.map((s) =>
      '<option value="' + esc(s.id) + '">' + esc(s.name) + "</option>").join("");
    st.value = builder.state;
    const ds = [];
    DIE.registry.districts.forEach((d) => {
      if (!builder.state || d.sid === builder.state) ds.push({ id: d.id, name: d.name });
    });
    ds.sort((a, b) => a.name.localeCompare(b.name));
    if (builder.district && !ds.some((d) => d.id === builder.district)) builder.district = "";
    di.innerHTML = '<option value="">All districts</option>' + ds.map((d) =>
      '<option value="' + esc(d.id) + '">' + esc(d.name) + "</option>").join("");
    di.value = builder.district;
    di.disabled = !ds.length;
  }

  /** Clamp the sliders to the source's coverage and keep from ≤ to. */
  function builderApplyBounds(keepWindow) {
    const [min, max] = builderYears();
    const fromEl = $("elBuilderFrom"), toEl = $("elBuilderTo");
    if (!fromEl || !toEl) return;
    for (const el of [fromEl, toEl]) {
      el.min = String(min);
      el.max = String(max);
    }
    if (keepWindow) {
      builder.from = Math.min(max, Math.max(min, builder.from));
      builder.to = Math.min(max, Math.max(min, builder.to));
    } else {
      // sensible default window: the whole short era, the last 30 years of a
      // century-long era, the near future of the projection era
      if (builder.era === "observed") { builder.from = min; builder.to = max; }
      else if (builder.era === "atlas") { builder.from = Math.max(min, max - 29); builder.to = max; }
      else {
        // near future = the year after the record ends, clamped to the horizon
        const pe = (DIE.meta && DIE.meta.period && DIE.meta.period.end)
          ? Number(String(DIE.meta.period.end).slice(0, 4)) + 1 : min;
        builder.from = Math.max(min, Math.min(pe, max - 1));
        builder.to = Math.min(max, builder.from + 24);
      }
    }
    if (builder.from > builder.to) builder.from = builder.to;
    fromEl.value = String(builder.from);
    toEl.value = String(builder.to);
    builderReadout();
  }

  function builderReadout() {
    const el = $("elBuilderYears");
    if (el) {
      el.innerHTML = '<b class="b-from">' + builder.from + "</b><i>\u2013</i><b class=\"b-to\">" +
        builder.to + "</b>";
    }
    // the fill spans the selected window; account for the thumb radius so the
    // gradient starts and ends under the handles, not at the track ends
    const fill = $("elBuilderFill");
    const fromEl = $("elBuilderFrom"), toEl = $("elBuilderTo");
    if (fill && fromEl && toEl) {
      const min = Number(fromEl.min), max = Number(toEl.max);
      const span = Math.max(1, max - min);
      const THUMB = 16;                       // px, matches the CSS thumb size
      const pct = (v) => Math.min(100, Math.max(0, ((v - min) / span) * 100));
      const a = pct(builder.from), b = pct(builder.to);
      const leftPx = THUMB / 2 - (a / 100) * THUMB;
      const widthPx = -(((b - a) / 100) * THUMB);
      fill.style.left = "calc(" + a + "% + " + leftPx + "px)";
      fill.style.width = "calc(" + Math.max(0, b - a) + "% + " + widthPx + "px)";
    }
  }

  /** Write the SQL into the editor + explain what it will read. `openEditor`
   *  is true only for a builder action (composing a query), never on the
   *  initial build, so a deliberately collapsed editor stays collapsed. */
  function builderSync(openEditor) {
    const note = $("elBuilderNote");
    const sqlEl = $("elSql");
    if (!sqlEl) return;
    const files = builderFiles();
    const era = builderEras().find((e) => e.id === builder.era);
    if (!files.length) {
      if (note) {
        note.textContent = "No published files for this choice (" +
          (era ? era.label : builder.era) + " \u00b7 " + builder.variable +
          "). The builder never invents a source (R3).";
      }
      return;
    }
    const sql = builderSql();
    sqlEl.value = sql;
    hideError();
    if (openEditor && !editorOpen()) setEditorOpen(true, true);
    if (note) {
      const nFiles = files.length;
      note.innerHTML =
        "<b>" + nFiles + " Parquet file" + (nFiles === 1 ? "" : "s") + "</b> · " +
        era.label + " · " + builder.from + "\u2013" + builder.to +
        " · n counts valid values only (R10) · the SQL is written below; " +
        "<b>Build &amp; run</b> executes it.";
    }
  }

  function builderSchedule() {
    if (builderTimer) clearTimeout(builderTimer);
    builderTimer = setTimeout(() => { builderTimer = null; builderSync(true); }, 160);
  }

  function builderEraUi() {
    const proj = builder.era === "projections";
    const sc = $("elBuilderScenarioField"), st = $("elBuilderStatField");
    if (sc) sc.hidden = !proj;
    if (st) st.hidden = !proj;
  }

  function builderInit(cat) {
    builderCatalog = cat;
    builderPopulateEras();
    builderEraUi();
    builderPopulateVariables();
    builderPopulatePlaces();
    builderApplyBounds(builderReady);
    builderSync(false);
    if (!builderReady) {
      builderReady = true;
      wireBuilder();
    }
  }

  function wireBuilder() {
    $("elBuilderEra").addEventListener("change", (e) => {
      builder.era = e.target.value;
      builderEraUi();
      builderPopulateVariables();
      builderApplyBounds(false);
      builderSync(true);
    });
    $("elBuilderVariable").addEventListener("change", (e) => {
      builder.variable = e.target.value;
      builderApplyBounds(false);
      builderSync(true);
    });
    $("elBuilderScenario").addEventListener("change", (e) => {
      builder.scenario = e.target.value;
      builderApplyBounds(true);
      builderSync(true);
    });
    $("elBuilderStat").addEventListener("change", (e) => {
      builder.stat = e.target.value;
      builderApplyBounds(true);
      builderSync(true);
    });
    $("elBuilderFrom").addEventListener("input", (e) => {
      const v = Number(e.target.value);
      builder.from = Math.min(v, builder.to);
      e.target.value = String(builder.from);
      builderReadout();
      builderSchedule();
    });
    $("elBuilderTo").addEventListener("input", (e) => {
      const v = Number(e.target.value);
      builder.to = Math.max(v, builder.from);
      e.target.value = String(builder.to);
      builderReadout();
      builderSchedule();
    });
    $("elBuilderState").addEventListener("change", (e) => {
      builder.state = e.target.value;
      builder.district = "";
      builderPopulatePlaces();
      builderSync(true);
    });
    $("elBuilderDistrict").addEventListener("change", (e) => {
      builder.district = e.target.value;
      builderSync(true);
    });
    $("elBuilderGroup").addEventListener("change", (e) => {
      builder.group = e.target.value;
      builderSync(true);
    });
    $("elBuilderFn").addEventListener("change", (e) => {
      builder.fn = e.target.value;
      builderSync(true);
    });
    $("elBuilderRows").addEventListener("change", (e) => {
      builder.rows = e.target.value;
      builderSync(true);
    });
    $("elBuildRunBtn").addEventListener("click", () => {
      builderSync(true);
      runQuery();
    });
  }

  /* -------------------------------------------------------------- status -- */

  function renderStatus() {
    const E = DIE.Engine;
    const engineEl = $("elStatusEngine");
    const metaEl = $("elStatusMeta");
    if (!engineAvailable()) {
      engineEl.textContent = "engine module not loaded (CSV path unaffected)";
      metaEl.textContent = "engine module not loaded";
    } else if (E.isReady()) {
      engineEl.textContent =
        "ready \u00b7 DuckDB-WASM " + (E.version || "") +
        " \u00b7 " + (catalogLoaded ? $("elCatalogMeta").textContent.split("\u00b7 ").pop() : "catalog not loaded");
      metaEl.textContent = "ready \u00b7 " + (E.version || "");
    } else {
      engineEl.textContent = "not initialised (lazy \u2014 DuckDB fetches on first use)";
      metaEl.textContent = "not initialised";
    }
    const b = engineAvailable() ? E.bytes() : { bytes: 0, requests: 0 };
    $("elStatusBytes").textContent = fmtBytes(b.bytes);
    $("elStatusRequests").textContent = String(b.requests || 0);
    $("elStatusLast").textContent = b.lastMs != null && b.lastSql
      ? Math.round(b.lastMs) + " ms \u00b7 " + (b.lastSql.slice(0, 60) + (b.lastSql.length > 60 ? "\u2026" : ""))
      : "no query yet";
    $("elStatusSettings").textContent =
      "disable_parquet_prefetching = true \u00b7 parquet_metadata_cache = true";
  }

  /* -------------------------------------------------------------- query -- */

  async function runQuery() {
    if (!engineAvailable()) { showError("Engine module not loaded - the CSV path is unaffected."); return; }
    const sql = $("elSql").value.trim();
    if (!sql) {
      // a collapsed, empty editor must unfold so the message makes sense
      if (!editorOpen()) setEditorOpen(true, true);
      showError("Write a query, or pick a preloaded pattern query.");
      return;
    }

    const btn = $("elRunBtn");
    btn.disabled = true;
    const prev = btn.textContent;
    btn.textContent = "Running\u2026";
    hideError();

    const before = DIE.Engine.bytes();
    try {
      const t = await DIE.Engine.query(sql);
      const cols = t.schema.fields.map((f) => f.name);
      const rows = t.toArray().map((r) => r.toJSON());
      const after = DIE.Engine.bytes();
      lastResult = { cols, rows, sql, ms: Math.round(DIE.Engine.lastMs() || 0),
                     bytes: Math.max(0, after.bytes - before.bytes) };
      renderResult();
      renderStatus();
      if (DIE.Telemetry) {
        DIE.Telemetry.track("engine_run", { rows: rows.length, ms: lastResult.ms });
      }
    } catch (err) {
      lastResult = null;
      $("elResultWrap").hidden = true;
      $("elResultMeta").hidden = true;
      $("elResultChart").hidden = true;
      showError(err && err.name === "DIEEngineError"
        ? "[" + err.kind + "] " + err.message
        : (err && err.message) || String(err));
    } finally {
      btn.disabled = false;
      btn.textContent = prev;
    }
  }

  function renderResult() {
    const r = lastResult;
    if (!r) return;
    const shown = r.rows.slice(0, RESULT_CAP);
    $("elResultTable").querySelector("thead").innerHTML =
      "<tr>" + r.cols.map((c) => "<th scope=\"col\"" +
        (r.rows.some((row) => typeof row[c] === "number") ? " class=\"num\"" : "") +
        ">" + esc(c) + "</th>").join("") + "</tr>";
    $("elResultTable").querySelector("tbody").innerHTML = shown.map((row) =>
      "<tr>" + r.cols.map((c) => "<td" +
        (typeof row[c] === "number" ? " class=\"num\"" : "") +
        ">" + esc(fmtVal(row[c])) + "</td>").join("") + "</tr>"
    ).join("");
    $("elResultStats").textContent =
      fmtInt(r.rows.length) + " rows \u00b7 " + r.cols.length + " columns \u00b7 " +
      r.ms + " ms \u00b7 network " + fmtBytes(r.bytes) +
      (r.rows.length > RESULT_CAP
        ? " \u00b7 table shows first " + RESULT_CAP + " (CSV exports all)"
        : "");
    $("elResultMeta").hidden = false;
    $("elResultWrap").hidden = false;
    renderResultChart(r);
  }

  /** Result preview: when a query returns a label column + numeric column(s),
   *  draw the first rows as a compact horizontal bar chart (signed bars share
   *  a zero centre). Purely derived from the returned rows — nothing is
   *  smoothed, imputed or fabricated; the table below keeps every value. */
  function renderResultChart(r) {
    const box = $("elResultChart");
    const host = $("elRBars");
    const titleEl = $("elResultChartTitle");
    const metaEl = $("elResultChartMeta");
    if (!box || !host) return;
    const rows = r.rows || [];
    const cols = r.cols || [];
    const numVal = (v) => typeof v === "bigint" ? Number(v) : (typeof v === "number" ? v : NaN);
    if (rows.length < 2 || cols.length < 2) { box.hidden = true; host.innerHTML = ""; return; }
    const isNumericCol = (c) => rows.every((row) => {
        const v = row[c];
        return v === null || v === undefined || typeof v === "number" || typeof v === "bigint";
      }) && rows.some((row) => Number.isFinite(numVal(row[c])));
    const labelCol = cols.find((c) => !isNumericCol(c)) || cols[0];
    const numeric = cols.filter((c) => c !== labelCol && isNumericCol(c));
    if (!numeric.length) { box.hidden = true; host.innerHTML = ""; return; }
    const scored = numeric.map((c) => {
      const vals = rows.map((row) => numVal(row[c])).filter((v) => Number.isFinite(v));
      const distinct = new Set(vals).size;
      let score = 0;
      if (/(mean|median|avg|anomaly|value|share|drought_months|spi|spei|sma|vci)/i.test(c)) score += 3;
      if (/^(year|month)$/i.test(c)) score -= 5;
      if (/^(n|n_districts|valid)$/i.test(c)) score -= 1;
      if (distinct > 1) score += 1;
      return { c: c, score: score, distinct: distinct, vals: vals };
    });
    scored.sort((a, b) => b.score - a.score || b.distinct - a.distinct);
    const pick = scored.find((x) => x.vals.length >= 2 && x.distinct >= 1);
    if (!pick) { box.hidden = true; host.innerHTML = ""; return; }
    const valueCol = pick.c;
    const pts = rows.slice(0, 12).map((row) => ({
      label: fmtVal(row[labelCol]) || "\u2014",
      raw: numVal(row[valueCol]),
    })).filter((pt) => Number.isFinite(pt.raw));
    if (pts.length < 2) { box.hidden = true; host.innerHTML = ""; return; }
    const maxAbs = Math.max.apply(null, pts.map((pt) => Math.abs(pt.raw))) || 1;
    const signed = pts.some((pt) => pt.raw < 0);
    const fmtChart = (v) => {
      if (Math.abs(v) >= 1000) return fmtInt(Math.round(v));
      return String(Math.round(v * 1000) / 1000);
    };
    host.innerHTML = pts.map((pt) => {
      const w = (Math.abs(pt.raw) / maxAbs) * (signed ? 50 : 100);
      const style = signed
        ? (pt.raw < 0 ? "right:50%;width:" : "left:50%;width:") + Math.max(0.5, w).toFixed(2) + "%"
        : "left:0;width:" + Math.max(0.5, w).toFixed(2) + "%";
      return '<div class="el-rbar-row">' +
        '<span class="el-rbar-label" title="' + esc(pt.label) + '">' + esc(pt.label) + "</span>" +
        '<span class="el-rbar-track' + (signed ? " is-signed" : "") + '">' +
          '<i class="' + (pt.raw < 0 ? "neg" : "pos") + '" style="' + style + '"></i></span>' +
        '<span class="el-rbar-val mono">' + esc(fmtChart(pt.raw)) + "</span></div>";
    }).join("");
    if (titleEl) titleEl.textContent = valueCol + " by " + labelCol;
    if (metaEl) {
      metaEl.textContent = "first " + fmtInt(pts.length) + " of " + fmtInt(rows.length) +
        " row" + (rows.length === 1 ? "" : "s") + " \u00b7 values as returned" +
        (signed ? " \u00b7 signed bars share a zero centre" : "");
    }
    box.hidden = false;
  }

  function showError(msg) {
    const el = $("elError");
    el.textContent = msg;
    el.hidden = false;
  }
  function hideError() { $("elError").hidden = true; }

  /* -------------------------------------------------------------- export -- */

  /** Results CSV with the v1.0 `#` reproducibility-header pattern. */
  function exportCSV() {
    const r = lastResult;
    if (!r || !r.rows.length) return;
    const csvCell = (v) => {
      const s = v === null || v === undefined ? "" : String(v);
      return /[",\n]/.test(s) ? "\"" + s.replace(/"/g, "\"\"") + "\"" : s;
    };
    const lines = (DIE.App && DIE.App.citationLines
      ? DIE.App.citationLines()
      : ["# Drought Intelligence Explorer \u2014 Engine Lab export (v2.0)"]
    ).concat([
      "# exported (UTC): " + new Date().toISOString(),
      "# query: " + r.sql.replace(/\s+/g, " "),
      "# engine: DuckDB-WASM " + (DIE.Engine && DIE.Engine.version || "") +
        " \u00b7 query time " + r.ms + " ms \u00b7 network bytes " + r.bytes,
      "# source: data/parquet/* per data/parquet/catalog.json (era labels in catalog)",
      "# missing values: empty cells (never imputed \u2014 R10)",
      ""
    ]);
    lines.push(r.cols.map(csvCell).join(","));
    r.rows.forEach((row) => lines.push(r.cols.map((c) => csvCell(row[c])).join(",")));
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "die-engine-query-" + Date.now() + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* ---------------------------------------------------------------- init -- */

  /* Collapsible query editor (Owner request 2026-11-29): the editor can be
   * folded away so a long result table gets the panel, and the choice is
   * remembered across visits (same pattern as the saved filters). The panel
   * head — pattern presets and Run query — stays visible either way, so a
   * collapsed editor never blocks a query. */
  const EDITOR_PREF = "die.engine.editor";

  function editorOpen() {
    const body = $("elSqlBody");
    return !body || !body.hidden;
  }

  function setEditorOpen(open, persist) {
    const body = $("elSqlBody"), btn = $("elSqlToggle");
    if (!body || !btn) return;
    body.hidden = !open;
    btn.textContent = open ? "Hide editor" : "Show editor";
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    if (persist) {
      try { localStorage.setItem(EDITOR_PREF, open ? "open" : "closed"); } catch (e) {}
    }
  }

  async function init() {
    if (EngineLab.ready) { refresh(); return; }
    EngineLab.ready = true;

    if (engineAvailable()) {
      try {
        const cat = await DIE.Engine.ensureCatalog();
        renderCatalog(cat);
        buildPresets(cat);
      } catch (err) {
        showError("catalog.json could not be loaded: " + ((err && err.message) || err));
      }
    } else {
      $("elStatusEngine").textContent = "engine module not loaded (CSV path unaffected)";
    }
    renderStatus();

    $("elInitBtn").addEventListener("click", async () => {
      if (!engineAvailable()) { showError("Engine module not loaded."); return; }
      const btn = $("elInitBtn");
      btn.disabled = true; const prev = btn.textContent; btn.textContent = "Initialising\u2026";
      try {
        const t0 = performance.now();
        await DIE.Engine.ensureEngine();
        const cat = await DIE.Engine.ensureCatalog();
        renderCatalog(cat); buildPresets(cat);
        $("elStatusEngine").textContent =
          "ready \u00b7 DuckDB-WASM " + (DIE.Engine.version || "") + " \u00b7 initialised in " +
          Math.round(performance.now() - t0) + " ms";
        renderStatus();
      } catch (err) {
        showError("engine init failed: " + ((err && err.message) || err));
      } finally {
        btn.disabled = false; btn.textContent = prev;
      }
    });

    $("elPreset").addEventListener("change", (e) => {
      if (e.target.value === "") return;   // placeholder: leave the editor as-is
      loadPreset(Number(e.target.value));
    });
    const presetList = $("elPresetList");
    if (presetList) {
      presetList.addEventListener("click", (e) => {
        const btn = e.target.closest && e.target.closest(".el-preset-item");
        if (!btn) return;
        loadPreset(Number(btn.dataset.preset));
      });
    }
    document.addEventListener("die:lang", () => {
      if (!builderCatalog) return;
      renderAvailability(builderCatalog);
      renderPresetList();
      markPreset(activePreset);
      renderResultChart(lastResult || { rows: [], cols: [] });
    });
    $("elSqlToggle").addEventListener("click", () => setEditorOpen(!editorOpen(), true));
    try {
      if (localStorage.getItem(EDITOR_PREF) === "closed") setEditorOpen(false, false);
    } catch (e) { /* storage unavailable: keep the editor open */ }
    $("elRunBtn").addEventListener("click", runQuery);
    $("elSql").addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { runQuery(); e.preventDefault(); }
    });
    $("elResultCsv").addEventListener("click", exportCSV);
  }

  /** Called on every re-entry to the tab (DIRTY mechanism). */
  function refresh() {
    if (!engineAvailable()) return;
    if (!catalogLoaded) {
      DIE.Engine.ensureCatalog()
        .then((cat) => { renderCatalog(cat); buildPresets(cat); renderStatus(); })
        .catch(() => { /* status line already reports the failure */ });
    } else {
      // the registry can arrive after the first catalog load: fill the
      // builder's place selects then (they are the only options it needs)
      if (builderCatalog && DIE.registry && $("elBuilderState") &&
          $("elBuilderState").options.length <= 1) {
        builderPopulatePlaces();
      }
      renderStatus();
    }
  }

  DIE.EngineLab = { init, refresh };
})();
