/* ===========================================================================
 * charts.js — Plotly scientific chart builders
 * ---------------------------------------------------------------------------
 *  - Time series with zero reference, drought-threshold lines, range
 *    selector/slider and optional OLS trend (only when n >= 120).
 *  - Severity distribution (horizontal bars, % and km²).
 *  - Frequency-by-year bars, comparison scatter, evolution timeline.
 *  - Consistent scientific styling; graceful "Plotly unavailable" states.
 * =========================================================================== */
(function () {
  'use strict';

  const DIE = (window.DIE = window.DIE || {});

  const FONT = { family: 'Inter, IBM Plex Sans, sans-serif', size: 11, color: '#2E2820' };
  const MONO = { family: 'IBM Plex Mono, monospace', size: 10, color: '#6E6250' };

  /* Chart chrome (not data) follows the Paper accent. Read the tokens at
   * render time so a theme switch can be pushed through Plotly.relayout by
   * applyAccent() below. Data colours keep coming from metadata.json. */
  function accentTokens() {
    const cs = window.getComputedStyle(document.body);
    const read = (name, fallback) => {
      const v = cs.getPropertyValue(name);
      return v && v.trim() ? v.trim() : fallback;
    };
    return {
      ink: read('--ink-strong', '#211C15'),
      surface: read('--surface', '#FBF7EE'),
      surface2: read('--surface-2', '#EFE8D8'),
      soft: read('--accent-soft', 'rgba(110, 98, 80, 0.1)'),
      line: read('--accent-line', 'rgba(110, 98, 80, 0.38)'),
    };
  }

  function hoverLabel(t) {
    return {
      bgcolor: t.surface,
      bordercolor: t.line,
      font: { family: FONT.family, size: 11, color: t.ink },
    };
  }

  /* Touch-primary devices (phones/tablets). On these the chart must yield
   * one-finger gestures to the page: scrolling a long panel should never pan
   * or zoom a chart by accident. Only an explicit two-finger pinch zooms
   * (handled by installTouchZoom below), and the page keeps its own zoom. */
  function touchPrimary() {
    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const narrowTouch = (navigator.maxTouchPoints || 0) > 0 && window.innerWidth <= 760;
    return coarse || narrowTouch;
  }

  function available() { return !!window.Plotly; }
  function engineFailed() {
    return !!((window.DIE_LIBS && window.DIE_LIBS.failed && window.DIE_LIBS.failed.Plotly) ||
      (window.DIE_DIAG && (window.DIE_DIAG.vendorMissing || []).indexOf('Plotly') !== -1));
  }
  /**
   * True when the caller should stop: the chart area is filled either with a
   * "failed" message or a transient "engine still loading" placeholder.
   */
  function unavailable(el) {
    if (available()) return false;
    if (engineFailed()) {
      state(el, 'CHART LIBRARY UNAVAILABLE', 'Plotly failed to load. Maps, statistics and tables remain fully functional.');
    } else {
      state(el, 'LOADING CHART ENGINE', 'The chart engine is still loading — this chart redraws automatically when it is ready.');
    }
    return true;
  }
  function loading(el, message) {
    state(el, 'LOADING', message || 'Preparing this chart…');
  }

  function state(el, code, message) {
    clearState(el);
    const div = document.createElement('div');
    div.className = 'chart-state';
    div.innerHTML = (code ? '<span class="code' +
      (/^LOADING/.test(code) ? ' is-loading' : '') + '">' + code + '</span>' : '') +
      '<span>' + message + '</span>';
    el.appendChild(div);
  }
  function clearState(el) {
    el.querySelectorAll('.chart-state').forEach((n) => n.remove());
  }

  function baseLayout(extra) {
    const t = accentTokens();
    const layout = {
      font: FONT,
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      margin: { l: 52, r: 16, t: 14, b: 34 },
      xaxis: { gridcolor: '#E1D7C3', zerolinecolor: '#CFC2A8', linecolor: '#CFC2A8' },
      yaxis: { gridcolor: '#E1D7C3', zerolinecolor: '#CFC2A8', linecolor: '#CFC2A8' },
      // Hover chrome is theme, not data: accent border on paper.
      hoverlabel: hoverLabel(t),
      hovermode: 'closest',
      showlegend: false,
      // Desktop keeps drag-to-pan. On touch the drag layer is disabled so a
      // one-finger swipe scrolls the page instead of sliding the plot; pinch
      // is handled explicitly by installTouchZoom().
      dragmode: touchPrimary() ? false : 'pan',
      // Preserve user zoom/pan when data are updated on the same element.
      uirevision: 'die-chart'
    };
    Object.assign(layout, extra || {});
    return layout;
  }

  function config(filename) {
    return {
      responsive: true,
      displaylogo: false,
      // The floating Plotly mode bar sat on top of data and legends (UX
      // audit F3). Zoom/pan still work; double-click resets the view.
      displayModeBar: false,
      scrollZoom: false,
      doubleClick: 'reset',
      modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'],
      toImageButtonOptions: { filename: filename || 'drought-intelligence-chart', scale: 2, format: 'png' }
    };
  }

  /** Drought-side threshold values for an indicator (dry class boundaries). */
  function dryThresholds(indicator) {
    const out = [];
    indicator.classes.forEach((c) => {
      if (/drought/.test(c.key) && c.min !== null && c.min !== undefined) out.push({ v: c.min, label: c.label });
    });
    return out.sort((a, b) => b.v - a.v);
  }

  /* --------------------------------------------------- A · time series --- */
  function timeSeries(el, opts) {
    if (unavailable(el)) return;
    clearState(el);

    const { series, indicator, regionLabel, trend } = opts;
    const valid = series.pts.filter((p) => p.v !== null && p.v !== undefined);
    if (!valid.length) { state(el, 'NO VALID OBSERVATIONS', 'This selection has no valid observations for the current indicator.'); return; }

    const x = series.pts.map((p) => DIE.dates.toUTC(p.ym));
    const y = series.pts.map((p) => (p.v === null || p.v === undefined || !Number.isFinite(p.v) ? null : p.v));
    const [lo, hi] = indicator.scale;

    const traces = [{
      type: 'scatter', mode: 'lines', name: indicator.label,
      x, y,
      line: { color: '#211C15', width: 1.7 },
      connectgaps: false,
      hovertemplate: '<b>%{x|%b %Y}</b><br>' + indicator.label + ': %{y:' +
        (indicator.family === 'land' ? '.0f' : '.2f') + '} ' + indicator.units +
        '<extra>' + regionLabel + '</extra>'
    }];

    const shapes = [{
      type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0, y1: 0,
      line: { color: '#968A74', width: 1 }
    }];
    dryThresholds(indicator).forEach((t) => {
      shapes.push({
        type: 'line', xref: 'paper', x0: 0, x1: 1, y0: t.v, y1: t.v,
        line: { color: 'rgba(166,69,47,0.55)', width: 1, dash: 'dot' }
      });
    });

    if (trend && trend.n >= 120) {
      const x0 = Math.min(...valid.map((p) => DIE.dates.toUTC(p.ym).getTime()));
      const x1 = Math.max(...valid.map((p) => DIE.dates.toUTC(p.ym).getTime()));
      traces.push({
        type: 'scatter', mode: 'lines', name: 'OLS trend',
        x: [new Date(x0), new Date(x1)],
        y: [trend.intercept, trend.intercept + trend.slope * (x1 - x0)],
        line: { color: '#B94747', width: 1.6, dash: 'dash' },
        hoverinfo: 'skip'
      });
    }

    const annotations = valid.length && series.totalMonths
      ? [{
          x: 0.995, xref: 'paper', y: 1.06, yref: 'paper', xanchor: 'right',
          showarrow: false,
          text: 'n = ' + valid.length + '/' + series.totalMonths + ' valid months',
          font: MONO
        }]
      : [];

    const t = accentTokens();
    Plotly.react(el, traces, baseLayout({
      shapes, annotations,
      margin: { l: 46, r: 16, t: 26, b: 20 },
      yaxis: {
        gridcolor: '#E1D7C3', zeroline: true, zerolinecolor: '#968A74',
        range: [Math.max(lo, -3.4), Math.min(hi, 3.4)],
        linecolor: '#CFC2A8',
        title: { text: indicator.label + ' (' + indicator.units + ')', font: { size: 10.5, color: '#6E6250' } }
      },
      xaxis: {
        type: 'date', gridcolor: '#EFE8D8', linecolor: '#CFC2A8',
        rangeslider: { bgcolor: t.surface2, thickness: 0.085, bordercolor: t.line },
        rangeselector: {
          buttons: [
            { count: 5, step: 'year', stepmode: 'backward', label: '5y' },
            { count: 10, step: 'year', stepmode: 'backward', label: '10y' },
            { step: 'all', label: 'All' }
          ],
          font: FONT, bgcolor: t.surface, activecolor: t.soft,
          bordercolor: t.line, borderwidth: 1
        }
      }
    }), config('timeseries-' + indicator.id + '-' + regionLabel.replace(/\W+/g, '-').toLowerCase()));  }

  /* --------------------------------------------- B · severity bars ------ */
  const DIST_BINS = [
    { key: 'extreme', label: 'Extreme drought', color: '#8F252F', match: (c) => c && c.key === 'extreme_drought' },
    { key: 'severe', label: 'Severe drought', color: '#B94747', match: (c) => c && c.key === 'severe_drought' },
    { key: 'moderate', label: 'Moderate drought', color: '#D97745', match: (c) => c && c.key === 'moderate_drought' },
    { key: 'mild', label: 'Mild drought', color: '#E9BE54', match: (c) => c && c.key === 'mild_drought' },
    { key: 'normal', label: 'Near normal', color: '#72A982', match: (c) => c && c.key === 'near_normal' },
    { key: 'wet', label: 'Wet conditions', color: '#4F91B8', match: (c) => c && (c.key === 'wet' || /wet/.test(c.key)) }
  ];

  function severityBars(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    const indicator = data.indicator;
    const rows = DIST_BINS.map((b) => ({ ...b, ...(data.bins[b.key] || { area: 0, pct: 0, districts: 0 }) }));
    const totalArea = rows.reduce((s, r) => s + r.area, 0);
    if (!totalArea && !data.anyData) {
      state(el, 'NO VALID OBSERVATIONS', 'No valid observations in the selected region for this date.');
      return;
    }
    const noDataArea = Math.max(0, (data.regionArea || 0) - totalArea);

    Plotly.react(el, [{
      type: 'bar', orientation: 'h',
      x: rows.map((r) => +r.pct.toFixed(2)),
      y: rows.map((r) => r.label),
      marker: { color: rows.map((r) => r.color) },
      text: rows.map((r) => r.pct >= 0.05
        ? '<b>' + DIE.fmt.pct(r.pct) + '</b>'
        : '<span style="color:#968A74">0%</span>'),
      textposition: 'outside',
      textfont: { size: 10.5, color: '#2E2820' },
      cliponaxis: false,
      hovertemplate: '<b>%{y}</b><br>Area: ' + '%{customdata}<extra></extra>',
      customdata: rows.map((r) => DIE.fmt.area(r.area) + ' · ' + r.districts + ' districts')
    }], baseLayout({
      margin: { l: 118, r: 64, t: 8, b: 26 },
      xaxis: {
        range: [0, Math.max(20, Math.ceil(Math.max(...rows.map((r) => r.pct)) / 10) * 10 + 6)],
        title: { text: 'Share of region area (%)', font: { size: 10.5, color: '#6E6250' } },
        gridcolor: '#E1D7C3', linecolor: '#CFC2A8', zeroline: false
      },
      yaxis: { automargin: true, gridcolor: '#EFE8D8', linecolor: '#CFC2A8', tickfont: { size: 11 } },
      annotations: noDataArea > 0.5 ? [{
        x: 0.99, xref: 'paper', y: -0.18, yref: 'paper', xanchor: 'right', showarrow: false,
        text: 'no data: ' + DIE.fmt.pct((noDataArea / (data.regionArea || 1)) * 100) +
          ' of region area (' + DIE.fmt.int.format(Math.round(noDataArea)) + ' km²)',
        font: MONO
      }] : []
    }), config('severity-distribution-' + indicator.id));
  }

  /* -------------------------------------------- frequency by year bars -- */
  function frequencyByYear(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    if (!data.years.length) { state(el, 'NO DROUGHT MONTHS', 'No months below the −1.0 threshold in the selected period.'); return; }
    Plotly.react(el, [{
      type: 'bar',
      x: data.years.map(String),
      y: data.counts,
      marker: { color: '#B94747' },
      hovertemplate: '<b>%{x}</b><br>%{y} drought months<extra></extra>'
    }], baseLayout({
      margin: { l: 34, r: 12, t: 8, b: 22 },
      xaxis: { gridcolor: '#EFE8D8', linecolor: '#CFC2A8', tickfont: { size: 9.5 } },
      yaxis: {
        gridcolor: '#E1D7C3', linecolor: '#CFC2A8', dtick: 2,
        title: { text: 'months ≤ −1.0', font: { size: 9.5, color: '#6E6250' } }
      }
    }), config('drought-frequency'));
  }

  /* ------------------------------------------------- comparison scatter -- */
  function scatterCompare(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    if (!data.pairs || data.pairs.length < 3) {
      state(el, 'INSUFFICIENT MATCHED PAIRS', 'Fewer than 3 districts have valid values for both indicators at this date.');
      return;
    }
    const traces = [{
      type: 'scatter', mode: 'markers',
      x: data.pairs.map((p) => p.a),
      y: data.pairs.map((p) => p.b),
      text: data.pairs.map((p) => p.name),
      marker: { size: 7, color: '#211C15', opacity: 0.55, line: { color: '#FFFFFF', width: 0.5 } },
      hovertemplate: '<b>%{text}</b><br>' + data.labelA + ': %{x:.2f}<br>' + data.labelB + ': %{y:.2f}<extra></extra>'
    }];
    if (data.fit) {
      traces.push({
        type: 'scatter', mode: 'lines', name: 'OLS fit',
        x: data.fit.x, y: data.fit.y,
        line: { color: '#B94747', width: 1.6, dash: 'dash' },
        hoverinfo: 'skip'
      });
    }
    const axisTitle = (ind) => ind.label + ' (' + ind.units + ')';
    Plotly.react(el, traces, baseLayout({
      showlegend: false,
      margin: { l: 52, r: 16, t: 18, b: 46 },
      xaxis: {
        title: { text: axisTitle(data.indA), font: { size: 10.5, color: '#6E6250' } },
        gridcolor: '#E1D7C3', zeroline: true, zerolinecolor: '#968A74', linecolor: '#CFC2A8'
      },
      yaxis: {
        title: { text: axisTitle(data.indB), font: { size: 10.5, color: '#6E6250' } },
        gridcolor: '#E1D7C3', zeroline: true, zerolinecolor: '#968A74', linecolor: '#CFC2A8'
      },
      annotations: data.statsAnnotation ? [data.statsAnnotation] : []
    }), config('indicator-comparison'));
  }

  /* ---------------------------------------------- evolution timeline ---- */
  function areaTimeline(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    const x = data.dates.map((ym) => DIE.dates.toUTC(ym));
    const traces = [{
      type: 'scatter', mode: 'lines',
      x, y: data.pct,
      line: { color: '#B94747', width: 1.6 },
      fill: 'tozeroy', fillcolor: 'rgba(166,69,47,0.16)',
      hovertemplate: '<b>%{x|%b %Y}</b><br>%{y:.1f}% of area in drought<extra></extra>',
      name: 'Area in drought'
    }];
    if (data.frameIdx !== null && data.frameIdx !== undefined) {
      traces.push({
        type: 'scatter', mode: 'markers',
        x: [x[data.frameIdx]], y: [data.pct[data.frameIdx]],
        marker: { size: 9, color: '#211C15', line: { color: '#FFFFFF', width: 1.5 } },
        hoverinfo: 'skip', name: 'Current frame'
      });
    }
    Plotly.react(el, traces, baseLayout({
      margin: { l: 36, r: 10, t: 8, b: 20 },
      showlegend: false,
      xaxis: { type: 'date', gridcolor: '#EFE8D8', linecolor: '#CFC2A8', tickfont: { size: 9 } },
      yaxis: {
        range: [0, 100], gridcolor: '#E1D7C3', linecolor: '#CFC2A8',
        title: { text: '% area in drought', font: { size: 9.5, color: '#6E6250' } }
      }
    }), config('drought-area-timeline'));
  }

  /* ------------------------------------------------ ranking bar chart -- */
  function rankingBars(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    if (!data.rows || !data.rows.length) {
      state(el, 'NO VALID OBSERVATIONS', 'No districts with valid values for this region and date.');
      return;
    }
    const rows = data.rows;
    const byArea = data.byArea;
    const xs = rows.map((r) => byArea ? r.area : r.value);
    const fmt = byArea
      ? (v) => DIE.fmt.int.format(Math.round(v)) + ' km²'
      : (v) => v.toFixed(2);
    Plotly.react(el, [{
      type: 'bar', orientation: 'h',
      x: xs,
      y: rows.map((r, i) => (i + 1) + '. ' + r.name),
      marker: { color: rows.map((r) => r.color) },
      customdata: rows.map((r) => r.classLabel),
      hovertemplate: '<b>%{y}</b><br>' +
        (byArea ? 'Area: %{x:,.0f} km²' : data.indicator.label + ': %{x:.2f} ' + data.indicator.units) +
        '<br>Class: %{customdata}<extra></extra>',
      text: xs.map((v) => fmt(v)),
      textposition: 'outside',
      textfont: { size: 10, color: '#2E2820' },
      cliponaxis: false
    }], baseLayout({
      margin: { l: 140, r: 60, t: 8, b: 24 },
      xaxis: {
        title: { text: byArea ? 'District area (km², equal-area)' : data.indicator.label + ' (' + data.indicator.units + ')', font: { size: 10.5, color: '#6E6250' } },
        gridcolor: '#E1D7C3', linecolor: '#CFC2A8'
      },
      yaxis: { automargin: true, gridcolor: '#EFE8D8', tickfont: { size: 10.5 }, autorange: 'reversed' }
    }), config('district-ranking-' + data.indicator.id));
  }

  /* ------------------------------------------- district stats choropleth legend -- */
  /** Diverging continuous colour ramp for statistical maps (freq %, duration). */
  function statRamp(v, lo, hi, invert) {
    if (!Number.isFinite(v)) return '#E8E1D2';
    let t = (v - lo) / (hi - lo);
    t = Math.min(1, Math.max(0, t));
    if (invert) t = 1 - t;
    // single-hue sequential ramp: near-white -> navy-2 (colourblind-safe lightness ramp)
    const a = [243, 246, 249], b = [32, 59, 89];
    return 'rgb(' + a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',') + ')';
  }

  /**
   * Warm multi-hue sequential ramp reusing the drought-class palette tokens
   * (pale amber -> mild -> moderate -> severe -> extreme). Used by the
   * Historical duration/severity maps so "more drought" reads consistently
   * with the classification colours used everywhere else in the app.
   */
  const WARM_STOPS = [[255, 249, 230], [233, 190, 84], [217, 119, 69], [185, 71, 71], [143, 37, 47]];
  function statRampWarm(v, lo, hi) {
    if (!Number.isFinite(v)) return '#E8E1D2';
    let t = (v - lo) / (hi - lo);
    if (!Number.isFinite(t)) t = 0;
    t = Math.min(1, Math.max(0, t));
    const f = t * (WARM_STOPS.length - 1);
    const seg = Math.min(WARM_STOPS.length - 2, Math.floor(f));
    const u = f - seg;
    const a = WARM_STOPS[seg], b = WARM_STOPS[seg + 1];
    return 'rgb(' + a.map((x, i) => Math.round(x + (b[i] - x) * u)).join(',') + ')';
  }

  function statLegendHtml(label, unit, lo, hi, ramp) {
    const f = ramp || statRamp;
    const stops = [];
    for (let k = 0; k <= 6; k++) stops.push(f(lo + (hi - lo) * k / 6, lo, hi) + ' ' + (k / 6 * 100) + '%');
    return '<div class="legend-head">' + label + '</div>' +
      '<div class="legend-grad" style="background:linear-gradient(90deg,' + stops.join(',') + ')"></div>' +
      '<div class="legend-grad-labels"><span>' + (Math.round(lo * 10) / 10) + unit + '</span><span>' +
      (Math.round((lo + hi) / 2 * 10) / 10) + '</span><span>' + (Math.round(hi * 10) / 10) + unit + '</span></div>';
  }

  /* --------------------------------------------- trend chart (MK/Sen) -- */
  function trendChart(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    const valid = data.values.filter((v) => Number.isFinite(v)).length;
    if (valid < 4) {
      state(el, 'INSUFFICIENT DATA', 'Fewer than 4 valid ' + (data.granularity === 'annual' ? 'years' : 'months') + ' — trend tests require at least 4 observations.');
      return;
    }
    const xs = data.keys.map((k) => data.granularity === 'annual'
      ? new Date(Date.UTC(+k, 6, 15))
      : DIE.dates.toUTC(k));
    const traces = [{
      type: 'scatter', mode: 'lines+markers', name: data.label,
      x: xs, y: data.values,
      line: { color: '#211C15', width: 1.4 },
      marker: { size: 4.5, color: '#211C15' },
      hovertemplate: '<b>%{x|%b %Y}</b><br>' + data.indicator.label + ': %{y:.2f}<extra></extra>'
    }];
    if (data.sen) {
      const x0 = xs[0].getTime(), x1 = xs[xs.length - 1].getTime();
      const slopePerDay = data.sen.slope / (30.44 * 24 * 3600 * 1000) *
        (data.granularity === 'annual' ? 365.25 : 1) / (data.granularity === 'annual' ? 365.25 / 30.44 : 1);
      // simpler: compute in index space over the same x range
      const n = data.values.length;
      traces.push({
        type: 'scatter', mode: 'lines', name: "Sen's slope",
        x: [xs[0], xs[xs.length - 1]],
        y: [data.sen.intercept, data.sen.intercept + data.sen.slope * (n - 1)],
        line: { color: '#B94747', width: 1.8, dash: 'dash' },
        hoverinfo: 'skip'
      });
    }
    Plotly.react(el, traces, baseLayout({
      margin: { l: 46, r: 14, t: 10, b: 26 },
      showlegend: true,
      legend: { orientation: 'h', y: 1.08, font: { size: 10.5 } },
      xaxis: { gridcolor: '#EFE8D8', linecolor: '#CFC2A8', tickfont: { size: 9.5 } },
      yaxis: {
        gridcolor: '#E1D7C3', zeroline: true, zerolinecolor: '#968A74', linecolor: '#CFC2A8',
        title: { text: data.indicator.label + ' (' + data.indicator.units + ')', font: { size: 10, color: '#6E6250' } }
      }
    }), config('trend-' + data.indicator.id));
  }

  /* ---------------------------------------------- event timeline (Gantt) -- */
  function eventTimeline(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    if (!data.events || !data.events.length) {
      state(el, 'NO EVENTS', 'No drought events identified for this selection (runs ≥ ' + data.minDuration + ' months below the truncation level).');
      return;
    }
    // aggregate: events per start month (region-wide)
    const byMonth = new Map();
    data.events.forEach((e) => {
      const key = e.start.slice(0, 7);
      if (!byMonth.has(key)) byMonth.set(key, { n: 0, sev: 0 });
      const b = byMonth.get(key);
      b.n++; b.sev += e.severity;
    });
    const keys = Array.from(byMonth.keys()).sort();
    const x = keys.map((k) => DIE.dates.toUTC(k));
    const counts = keys.map((k) => byMonth.get(k).n);
    const traces = [{
      type: 'bar', name: 'Event onsets',
      x, y: counts,
      marker: { color: '#B94747' },
      hovertemplate: '<b>%{x|%b %Y}</b><br>%{y} districts entered drought<extra></extra>'
    }];
    Plotly.react(el, traces, baseLayout({
      margin: { l: 34, r: 12, t: 8, b: 22 },
      bargap: 0.2,
      xaxis: { type: 'date', gridcolor: '#EFE8D8', linecolor: '#CFC2A8', tickfont: { size: 9 } },
      yaxis: {
        gridcolor: '#E1D7C3', linecolor: '#CFC2A8', dtick: 25,
        title: { text: 'districts entering drought', font: { size: 9.5, color: '#6E6250' } }
      }
    }), config('event-onset-timeline'));
  }

  /* ------------------------------------- event duration / severity dist -- */
  function eventDistribution(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    if (!data.events || !data.events.length) {
      state(el, 'NO EVENTS', 'No complete events for this selection.');
      return;
    }
    const durations = data.events.map((e) => e.duration);
    const maxDur = Math.max(...durations);
    const bins = [];
    for (let d = 3; d <= maxDur; d++) bins.push(d);
    const counts = bins.map((d) => durations.filter((x) => x === d).length);
    // aggregate tail >= 12
    const nTail = durations.filter((x) => x >= 12).length;
    const showBins = bins.filter((d) => d < 12);
    const showCounts = showBins.map((d) => counts[bins.indexOf(d)]);
    const xs = showBins.map(String).concat(['≥12']);
    const ys = showCounts.concat(nTail);
    Plotly.react(el, [{
      type: 'bar',
      x: xs, y: ys,
      marker: { color: '#211C15' },
      hovertemplate: '<b>%{x} months</b><br>%{y} events<extra></extra>'
    }], baseLayout({
      margin: { l: 34, r: 12, t: 8, b: 24 },
      xaxis: { title: { text: 'event duration (months)', font: { size: 10, color: '#6E6250' } }, gridcolor: '#EFE8D8', linecolor: '#CFC2A8' },
      yaxis: { gridcolor: '#E1D7C3', linecolor: '#CFC2A8', title: { text: 'events', font: { size: 9.5, color: '#6E6250' } } }
    }), config('event-duration-dist'));
  }

  /* --------------------------------------------- event detail series -- */
  function eventDetailSeries(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    const { series, event, indicator } = data;
    const x = series.pts.map((p) => DIE.dates.toUTC(p.ym));
    const y = series.pts.map((p) => p.v);
    const t0 = DIE.dates.toUTC(event.startDate);
    const t1 = DIE.dates.toUTC(event.endDate);
    const m0 = Math.max(0, event.startIdx - 18);
    const m1 = Math.min(series.pts.length - 1, event.endIdx + 24);
    const traces = [{
      type: 'scatter', mode: 'lines', name: indicator.label,
      x: x.slice(m0, m1 + 1), y: y.slice(m0, m1 + 1),
      line: { color: '#211C15', width: 1.7 }, connectgaps: false,
      hovertemplate: '<b>%{x|%b %Y}</b><br>' + indicator.label + ': %{y:.2f}<extra></extra>'
    }];
    Plotly.react(el, traces, baseLayout({
      margin: { l: 46, r: 12, t: 10, b: 24 },
      shapes: [
        { type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0, y1: 0, line: { color: '#968A74', width: 1 } },
        { type: 'line', xref: 'paper', x0: 0, x1: 1, y0: data.threshold, y1: data.threshold, line: { color: 'rgba(166,69,47,0.6)', width: 1, dash: 'dot' } },
        { type: 'rect', xref: 'x', x0: t0, x1: t1, yref: 'paper', y0: 0, y1: 1, fillcolor: 'rgba(166,69,47,0.10)', line: { width: 0 } }
      ],
      annotations: [{
        x: t0, xref: 'x', y: 1.05, yref: 'paper', showarrow: false,
        text: 'event window', font: { size: 10, color: '#B94747' }, xanchor: 'left'
      }],
      xaxis: { type: 'date', gridcolor: '#EFE8D8', linecolor: '#CFC2A8', tickfont: { size: 9 } },
      yaxis: {
        gridcolor: '#E1D7C3', zeroline: true, zerolinecolor: '#968A74', linecolor: '#CFC2A8',
        title: { text: indicator.label + ' (' + indicator.units + ')', font: { size: 10, color: '#6E6250' } }
      }
    }), config('event-detail'));
  }

  /* --------------------------------------------- sensitivity chart -- */
  function sensitivityChart(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    if (!data.points || !data.points.length) {
      state(el, 'NO DATA', 'Sensitivity requires a non-empty event catalogue.');
      return;
    }
    Plotly.react(el, [{
      type: 'scatter', mode: 'lines+markers',
      x: data.points.map((p) => p.x),
      y: data.points.map((p) => p.nEvents),
      line: { color: '#211C15', width: 1.8 },
      marker: { size: 7, color: '#211C15' },
      hovertemplate: '<b>' + data.xLabel + ': %{x}</b><br>%{y} events<extra></extra>',
      text: data.points.map((p) => p.note || ''),
      hovertext: data.points.map((p) => p.note || '')
    }], baseLayout({
      margin: { l: 40, r: 14, t: 8, b: 26 },
      xaxis: {
        title: { text: data.xLabel, font: { size: 10.5, color: '#6E6250' } },
        gridcolor: '#E1D7C3', linecolor: '#CFC2A8'
      },
      yaxis: {
        gridcolor: '#E1D7C3', linecolor: '#CFC2A8', rangemode: 'tozero',
        title: { text: 'identified events', font: { size: 10, color: '#6E6250' } }
      },
      annotations: data.defaultX !== undefined ? [{
        x: data.defaultX, xref: 'x', y: data.defaultY, yref: 'y',
        showarrow: true, arrowcolor: '#B94747', arrowwidth: 1.4,
        text: 'default', font: { size: 10, color: '#B94747' },
        ax: 0, ay: -32
      }] : []
    }), config('event-sensitivity'));
  }

  /* ------------------------------------------------ lag correlation -- */
  function lagCorrelationChart(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    if (!data.lags || !data.lags.length) {
      state(el, 'NO MATCHED MONTHS', 'The two indicators have no overlapping valid months for this selection.');
      return;
    }
    const valid = data.lags.filter((d) => Number.isFinite(d.r));
    if (!valid.length) {
      state(el, 'INSUFFICIENT PAIRS', 'Fewer than 3 matched months at every lag.');
      return;
    }
    const traces = [
      {
        type: 'scatter', mode: 'lines+markers', name: 'r (lag −12…+12)',
        x: data.lags.map((d) => d.lag), y: data.lags.map((d) => Number.isFinite(d.r) ? d.r : null),
        line: { color: '#211C15', width: 1.7 },
        marker: { size: 5, color: '#211C15' },
        connectgaps: false,
        customdata: data.lags.map((d) => d.n),
        hovertemplate: '<b>lag %{x} months</b><br>r = %{y:.3f}<br>n = %{customdata} pairs<extra></extra>'
      },
      {
        type: 'scatter', mode: 'markers', name: '95% CI (block bootstrap)',
        x: [], y: [],
        error_y: { type: 'data', symmetric: false, array: [], arrayminus: [], color: '#B94747', thickness: 1.2, width: 5 },
        hoverinfo: 'skip'
      }
    ];
    if (data.ci && Number.isFinite(data.ci.ci[0])) {
      const r = data.ci.r;
      traces[1].x = [data.ci.lag];
      traces[1].y = [r];
      traces[1].error_y.array = [Math.max(0, data.ci.ci[1] - r)];
      traces[1].error_y.arrayminus = [Math.max(0, r - data.ci.ci[0])];
    }
    if (data.optimal) {
      traces.push({
        type: 'scatter', mode: 'markers', name: 'optimal lag',
        x: [data.optimal.lag], y: [data.optimal.r],
        marker: { size: 11, color: '#B94747', line: { color: '#FFFFFF', width: 1.6 }, symbol: 'diamond' },
        hovertemplate: '<b>optimal lag %{x} months</b><br>r = %{y:.3f}<extra></extra>'
      });
    }
    Plotly.react(el, traces, baseLayout({
      margin: { l: 44, r: 12, t: 24, b: 26 },
      showlegend: true,
      legend: { orientation: 'h', y: 1.12, font: { size: 10 } },
      xaxis: {
        title: { text: 'lag (months) — positive: B responds after A', font: { size: 10, color: '#6E6250' } },
        dtick: 3, gridcolor: '#E1D7C3', linecolor: '#CFC2A8', zeroline: true, zerolinecolor: '#968A74'
      },
      yaxis: {
        range: [-1.05, 1.05], gridcolor: '#E1D7C3', linecolor: '#CFC2A8',
        zeroline: true, zerolinecolor: '#968A74',
        title: { text: 'Pearson r', font: { size: 10, color: '#6E6250' } }
      }
    }), config('lag-correlation'));
  }

  /* -------------------------------------------- dual indicator series -- */
  function dualSeriesChart(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    const a = data.seriesA.pts.filter((p) => p.v !== null);
    const b = data.seriesB.pts.filter((p) => p.v !== null);
    if (!a.length || !b.length) {
      state(el, 'NO VALID OBSERVATIONS', 'One of the indicators has no valid months in the analysis period.');
      return;
    }
    const traces = [
      {
        type: 'scatter', mode: 'lines', name: data.indA.label,
        x: a.map((p) => DIE.dates.toUTC(p.ym)), y: a.map((p) => p.v),
        line: { color: '#211C15', width: 1.5 },
        hovertemplate: '<b>%{x|%b %Y}</b><br>' + data.indA.label + ': %{y:.2f}<extra></extra>'
      },
      {
        type: 'scatter', mode: 'lines', name: data.indB.label,
        x: b.map((p) => DIE.dates.toUTC(p.ym)), y: b.map((p) => p.v),
        line: { color: '#D97745', width: 1.5 },
        hovertemplate: '<b>%{x|%b %Y}</b><br>' + data.indB.label + ': %{y:.2f}<extra></extra>'
      }
    ];
    Plotly.react(el, traces, baseLayout({
      margin: { l: 46, r: 14, t: 8, b: 22 },
      showlegend: true,
      legend: { orientation: 'h', y: 1.1, font: { size: 10.5 } },
      xaxis: { type: 'date', gridcolor: '#EFE8D8', linecolor: '#CFC2A8', tickfont: { size: 9 } },
      yaxis: {
        gridcolor: '#E1D7C3', zeroline: true, zerolinecolor: '#968A74', linecolor: '#CFC2A8',
        title: { text: 'z-score / %', font: { size: 10, color: '#6E6250' } }
      }
    }), config('indicator-comparison-series'));
  }

  /* ------------------------------------------------------ heatmap -- */
  function correlationHeatmap(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    const labels = data.labels;
    const z = data.z;
    if (!labels.length) { state(el, 'NO DATA', 'No indicators loaded.'); return; }
    // colour scale: white at 0 -> navy at 1 (single-hue, colourblind-safe)
    const colorscale = [[0, '#FFFFFF'], [0.5, '#A3C1CC'], [1, '#211C15']];
    Plotly.react(el, [{
      type: 'heatmap',
      x: labels, y: labels, z,
      colorscale, zmin: 0, zmax: 1,
      colorbar: { title: { text: 'r', font: { size: 10 } }, thickness: 12, len: 0.9, tickfont: { size: 9 } },
      hovertemplate: '<b>%{y} vs %{x}</b><br>r = %{z:.3f}<extra></extra>',
      xgap: 1.5, ygap: 1.5
    }], baseLayout({
      margin: { l: 96, r: 10, t: 10, b: 96 },
      xaxis: { tickfont: { size: 10 }, gridcolor: '#FBF7EE', linecolor: '#CFC2A8', tickangle: -45 },
      yaxis: { tickfont: { size: 10 }, gridcolor: '#FBF7EE', linecolor: '#CFC2A8' },
      plot_bgcolor: 'rgba(0,0,0,0)'
    }), config('correlation-heatmap'));
  }

  /* ------------------------------------- future drought trajectory ----- *
   * The Drought-to-2100 timeline: annual area-weighted share of India in
   * drought for both scenarios, with a 10-year mean and the Era-B baseline.
   * Years are plain integers (no date axis) so the slider's year is exact. */
  function trajectoryChart(el, data) {
    if (unavailable(el)) return;
    clearState(el);
    const tok = accentTokens();
    const traces = [];
    (data.series || []).forEach((s) => {
      const selected = s.key === data.selectedScenario;
      if (Array.isArray(s.values)) {
        traces.push({
          type: 'scatter', mode: 'lines', name: s.label + ' annual',
          x: data.years, y: s.values,
          line: { color: s.color, width: 1, dash: 'dot' },
          opacity: selected ? 0.5 : 0.28,
          showlegend: false,
          hovertemplate: '<b>%{x}</b><br>' + s.label +
            ' annual: %{y:+.2f} z<extra></extra>'
        });
      }
      traces.push({
        type: 'scatter', mode: 'lines', name: s.label + ' (11-yr mean)',
        x: data.years, y: s.mean,
        line: {
          color: s.color, width: selected ? 2.6 : 1.6,
          dash: selected ? 'solid' : 'dash'
        },
        hovertemplate: '<b>%{x}</b><br>' + s.label +
          ' 11-yr mean: %{y:+.2f} z<extra></extra>'
      });
    });
    const shapes = [];
    const annotations = [];
    if (Number.isFinite(data.baseline)) {
      shapes.push({
        type: 'line', xref: 'paper', x0: 0, x1: 1, yref: 'y',
        y0: data.baseline, y1: data.baseline,
        line: { color: tok.line, width: 1, dash: 'dash' }
      });
      annotations.push({
        xref: 'paper', x: 0, y: data.baseline, xanchor: 'left',
        yanchor: 'bottom', showarrow: false,
        text: data.baselineText || ('Era-B 1981–2014 mean: ' + data.baseline.toFixed(2) + ' z'),
        font: { size: 9.5, color: tok.ink }
      });
    }
    if (Number.isFinite(data.selectedYear)) {
      shapes.push({
        type: 'line', xref: 'x', x0: data.selectedYear, x1: data.selectedYear,
        yref: 'paper', y0: 0, y1: 1,
        line: { color: tok.ink, width: 1, dash: 'dot' }
      });
    }
    const xr = data.xRange || [2015, 2100];
    Plotly.react(el, traces, baseLayout({
      margin: { l: 54, r: 16, t: 12, b: 30 },
      showlegend: true,
      legend: { orientation: 'h', y: 1.14, font: { size: 10 } },
      hovermode: 'x unified',
      xaxis: {
        type: 'linear', range: [xr[0], xr[1]], dtick: 10,
        gridcolor: '#EFE8D8', linecolor: '#CFC2A8',
        tickfont: { size: 9.5 }, zeroline: false
      },
      yaxis: {
        gridcolor: '#E1D7C3', linecolor: '#CFC2A8', rangemode: 'tozero',
        zeroline: true, zerolinecolor: '#CFC2A8',
        tickfont: { size: 9.5 },
        title: {
          text: data.yTitle || 'mean z (ensemble median)',
          font: { size: 10, color: '#6E6250' }
        }
      },
      shapes, annotations
    }), config('summary-trajectory'));
  }

  /* ------------------------------------------------ touch pinch-to-zoom -- *
   * Plotly's cartesian build here has no two-finger pinch of its own (its
   * touch path reuses the single-pointer drag handler), so on touch devices
   * we zoom the axes ourselves. One-finger gestures stay with the browser
   * (`touch-action: pan-y` in CSS + dragmode:false), which is the behaviour
   * the UX pass asked for: swipe scrolls the page, pinch zooms the plot.
   * A small "Reset zoom" chip appears while zoomed so the state is
   * recoverable without a mode bar. */
  function installTouchZoom() {
    if (!touchPrimary()) return;
    let start = null;
    let raf = 0;
    let pending = null;

    function plotOf(target) {
      return target && target.closest ? target.closest('.js-plotly-plot') : null;
    }
    function distance(touches) {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.max(8, Math.hypot(dx, dy));
    }
    function showReset(plot) {
      let btn = plot.querySelector('.die-zoom-reset');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'die-zoom-reset';
        btn.textContent = 'Reset zoom';
        btn.addEventListener('click', () => {
          Plotly.relayout(plot, { 'xaxis.autorange': true, 'yaxis.autorange': true })
            .then(() => btn.remove());
        });
        plot.appendChild(btn);
      }
    }
    function apply() {
      raf = 0;
      if (!pending || !pending.plot || !Plotly) return;
      const p = pending;
      pending = null;
      Plotly.relayout(p.plot, { 'xaxis.range': p.x, 'yaxis.range': p.y });
    }

    document.addEventListener('touchstart', (ev) => {
      if (ev.touches.length !== 2 || !Plotly) { start = null; return; }
      const plot = plotOf(ev.target);
      const fl = plot && plot._fullLayout;
      if (!fl || !fl.xaxis || !fl.yaxis) { start = null; return; }
      const rect = plot.getBoundingClientRect();
      start = {
        plot,
        rect,
        d: distance(ev.touches),
        // Both axes zoom around the pinch midpoint, in data coordinates.
        xc: fl.xaxis.p2d((ev.touches[0].clientX + ev.touches[1].clientX) / 2 - rect.left),
        yc: fl.yaxis.p2d((ev.touches[0].clientY + ev.touches[1].clientY) / 2 - rect.top),
        x: fl.xaxis.range.slice(),
        y: fl.yaxis.range.slice()
      };
      showReset(plot);
    }, { passive: true, capture: true });

    document.addEventListener('touchmove', (ev) => {
      if (!start || ev.touches.length !== 2) return;
      const factor = Math.min(1.6, Math.max(0.4, start.d / distance(ev.touches)));
      const xlo = Number(start.x[0]), xhi = Number(start.x[1]);
      const ylo = Number(start.y[0]), yhi = Number(start.y[1]);
      if (![xlo, xhi, ylo, yhi, start.xc, start.yc].every(Number.isFinite)) return;
      pending = {
        plot: start.plot,
        x: [start.xc + (xlo - start.xc) * factor, start.xc + (xhi - start.xc) * factor],
        y: [start.yc + (ylo - start.yc) * factor, start.yc + (yhi - start.yc) * factor]
      };
      // The pinch belongs to the chart, not the page.
      if (ev.cancelable) ev.preventDefault();
      if (!raf) raf = requestAnimationFrame(apply);
    }, { passive: false, capture: true });

    document.addEventListener('touchend', (ev) => {
      if (ev.touches.length < 2) start = null;
    }, { passive: true, capture: true });
  }

  installTouchZoom();

  /* Push a Paper-accent change into charts that are already drawn. Data
   * traces are untouched; only the hover card and the range controls are
   * re-tinted (chrome, never the severity ramp). */
  function applyAccent() {
    if (!window.Plotly) return;
    const t = accentTokens();
    document.querySelectorAll('.js-plotly-plot').forEach((el) => {
      const fl = el._fullLayout;
      if (!fl) return;
      const update = { hoverlabel: hoverLabel(t) };
      if (fl.xaxis) {
        if (fl.xaxis.rangeslider && fl.xaxis.rangeslider.visible) {
          update['xaxis.rangeslider.bgcolor'] = t.surface2;
          update['xaxis.rangeslider.bordercolor'] = t.line;
        }
        if (fl.xaxis.rangeselector && fl.xaxis.rangeselector.visible) {
          update['xaxis.rangeselector.bgcolor'] = t.surface;
          update['xaxis.rangeselector.activecolor'] = t.soft;
          update['xaxis.rangeselector.bordercolor'] = t.line;
        }
      }
      const p = Plotly.relayout(el, update);
      if (p && p.catch) p.catch(() => {});
    });
  }

  /* -------------------------------------------------------------- public -- */
  DIE.Charts = {
    available, unavailable, loading, state, clearState, timeSeries, severityBars, frequencyByYear,
    scatterCompare, areaTimeline, DIST_BINS, dryThresholds,
    rankingBars, statRamp, statRampWarm, statLegendHtml, trendChart, eventTimeline,
    eventDistribution, eventDetailSeries, sensitivityChart,
    lagCorrelationChart, dualSeriesChart, correlationHeatmap, applyAccent,
    trajectoryChart
  };
})();
