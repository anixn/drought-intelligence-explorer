/* ===========================================================================
 * synchrony.js — India Drought Synchrony (the Era-A hero plate on Overview)
 * ---------------------------------------------------------------------------
 *  A static centrepiece at the foot of the Overview workspace, in two linked
 *  views of one statistical finding:
 *
 *    Map    34 states/UTs at their centroids, shaded by Ward cluster; solid
 *           links for every pair with r >= 0.45, dashed rust arcs for
 *           anti-phase pairs with r <= -0.20.
 *    Matrix all 34 x 34 Pearson correlations, ordered by the six clusters,
 *           every pair readable by hover or arrow keys.
 *
 *  Data: data/atlas-synchrony.json (scripts/build_drought_synchrony.py).
 *  SPEI-12 is a standardised z-score, so Pearson r on the state area-weighted
 *  means is like-for-like; each state's linear trend over 1901-2025 is removed
 *  first so shared drift does not pass for co-variability. The figure is
 *  era A and says so; it never mixes era B or era C (R2). Correlation and
 *  clustering are exploratory (R9). Missing island districts are absent,
 *  never imputed (R3/R10).
 *
 *  Wording follows DIE.I18n.t() (hi.json keys); export text stays English by
 *  contract (D15/D28).
 * =========================================================================== */
(function () {
  "use strict";

  const DIE = (window.DIE = window.DIE || {});
  const $ = (id) => document.getElementById(id);
  const DATA = "data/atlas-synchrony.json";

  /* Cluster identity colours (analysis grouping, not theme chrome). */
  const CLUSTER_COLORS = {
    "north-east": [38, 112, 100],
    "gangetic-east": [159, 83, 48],
    "himalayan": [104, 117, 47],
    "core-monsoon": [150, 96, 31],
    "peninsular": [53, 95, 138],
    "far-south": [109, 74, 123],
  };

  /* Diverging correlation ramp: anti-phase rust -> paper cream -> synchronous
     deep teal. Same scale as the matrix and its legend. */
  const CORR_STOPS = [
    [-0.50, [122, 42, 24]],
    [-0.25, [201, 127, 63]],
    [0.00, [240, 233, 218]],
    [0.30, [183, 210, 203]],
    [0.60, [74, 138, 125]],
    [0.85, [30, 87, 79]],
  ];
  const CORR_MIN = -0.5;
  const CORR_MAX = 0.85;
  /* Light plate tokens (matching style.css: --paper / --surface / ink). */
  const CANVAS_BG = "#f6f1e6";
  const SURFACE_BG = "#fbf7ee";
  const INK = "#2e2820";
  const INK_STRONG = "#211c15";
  const INK_SOFT = "#6e6250";
  const INK_FAINT = "#6f6350";
  const PAPER_LINE = "#e1d7c3";
  const PAPER_LINE_2 = "#cfc2a8";
  const RUST = "#a6452f";

  /* Label offsets for crowded states, matching the analysis plate. */
  const NUDGE = {
    Arunachal: [-9, -4], Assam: [26, -10], Manipur: [21, 14], Meghalaya: [-9, -4],
    Mizoram: [-9, 5], Nagaland: [10, 9], Tripura: [27, 26], Bihar: [-18, 3],
    Jharkhand: [-1, -7], Sikkim: [-29, -11], WB: [15, -3], "J&K": [-8, -22],
    Ladakh: [6, -11], Chandigarh: [25, -24], Chhattisgarh: [-10, 21],
    "DNH & DD": [-30, 14], Delhi: [-30, 8], Gujarat: [18, 20], Haryana: [19, 3],
    HP: [-16, -11], MP: [-34, 25], Odisha: [28, 8], Punjab: [-22, 21],
    Rajasthan: [12, 21], UP: [-13, -11], Uttarakhand: [21, -12], AP: [-30, -9],
    Goa: [-37, -10], Karnataka: [-2, 8], Maharashtra: [-17, 25], Telangana: [11, 9],
    Kerala: [-16, 9], Puducherry: [-3, 4], TN: [4, 19],
  };

  let meta = null;
  let clusters = null;
  let states = null;
  let R = null;
  let n = 0;
  let clusterById = {};
  let clusterByStateName = {};
  let topLinkOf = [];      // strongest absolute/positive partner per state
  let loading = null;
  let dataReady = false;
  let wired = false;
  let hover = null;        // { source:'map'|'matrix', state?, i?, j?, at? }
  let mapGeo = null;
  let mapBase = null;
  let matrixGeo = null;
  let raf = 0;
  let pending = false;

  function t(key, vars) {
    return DIE.I18n && DIE.I18n.t ? DIE.I18n.t(key, vars) : key;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;"
        : c === '"' ? "&quot;" : "&#39;";
    });
  }
  function rgbCss(c) { return "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")"; }
  function blend(c1, c2, f) {
    return [
      Math.round(c1[0] * f + c2[0] * (1 - f)),
      Math.round(c1[1] * f + c2[1] * (1 - f)),
      Math.round(c1[2] * f + c2[2] * (1 - f)),
    ];
  }
  function clusterColor(id) { return CLUSTER_COLORS[id] || [150, 143, 128]; }
  function clusterName(idOrObj) {
    const c = typeof idOrObj === "string" ? clusterById[idOrObj] : idOrObj;
    return c ? t(c.name) : String(idOrObj);
  }
  function fmtR(r) {
    return (r < 0 ? "−" : "+") + Math.abs(r).toFixed(3);
  }
  function relationshipLabel(r) {
    if (r >= meta.threshold) return t("Strongly synchronous");
    if (r >= 0.20) return t("Mildly synchronous");
    if (r <= meta.anti_threshold) return t("Anti-phase");
    return t("Weak or no synchrony");
  }
  function withThousands(v) {
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function corrRgb(r) {
    const z = Math.max(CORR_MIN, Math.min(CORR_MAX, r));
    for (let k = 0; k < CORR_STOPS.length - 1; k++) {
      const a = CORR_STOPS[k], b = CORR_STOPS[k + 1];
      if (z >= a[0] && z <= b[0]) {
        const f = (z - a[0]) / (b[0] - a[0]);
        return [
          Math.round(a[1][0] + (b[1][0] - a[1][0]) * f),
          Math.round(a[1][1] + (b[1][1] - a[1][1]) * f),
          Math.round(a[1][2] + (b[1][2] - a[1][2]) * f),
        ];
      }
    }
    return CORR_STOPS[CORR_STOPS.length - 1][1].slice();
  }

  /* --------------------------------------------------------------- data --- */
  function load() {
    const fetcher = DIE.loader && DIE.loader.fetchJSON
      ? DIE.loader.fetchJSON
      : function (p) {
          return fetch(p, { cache: "no-cache" }).then(function (r) {
            if (!r.ok) throw new Error("HTTP " + r.status + " — " + p);
            return r.json();
          });
        };
    return Promise.resolve(fetcher(DATA)).then(function (p) {
      meta = p.meta;
      clusters = p.clusters;
      states = p.states;
      R = p.r;
      n = states.length;
      clusterById = {};
      clusters.forEach(function (c) { clusterById[c.id] = c; });
      clusterByStateName = {};
      states.forEach(function (s, i) {
        clusterByStateName[s.name] = s.cluster;
        s._i = i;
      });
      topLinkOf = states.map(function (s, i) {
        let best = null;
        for (let j = 0; j < n; j++) {
          if (j === i) continue;
          const r = R[i][j];
          if (!best || r > best.r) best = { i: j, r: r, name: states[j].name };
        }
        return best;
      });
      dataReady = true;
    });
  }

  function fail(err) {
    console.warn("[synchrony]", err);
    ["heroMapStatus", "heroMatrixStatus"].forEach(function (id) {
      const st = $(id);
      if (!st) return;
      st.hidden = false;
      st.classList.add("is-error");
      st.textContent = t("The synchrony payload could not be loaded — no placeholder is shown.") +
        " (" + DATA + ")";
    });
    const btn = $("heroSyncPngBtn");
    if (btn) btn.disabled = true;
  }

  /* ------------------------------------------------------------ map geom --- */
  function mapGeometry(W, H, opts) {
    opts = opts || {};
    const cos = Math.cos((22.5 * Math.PI) / 180);
    const LON0 = 67.2, LON1 = 98.0, LAT0 = 5.5, LAT1 = 37.5;
    const padX = opts.padX != null ? opts.padX : Math.max(30, W * 0.11);
    const padY = opts.padY != null ? opts.padY : Math.max(22, H * 0.06);
    const availW = W - padX * 2;
    const availH = H - padY * 2;
    const scale = Math.min(
      availW / ((LON1 - LON0) * cos),
      availH / (LAT1 - LAT0)
    );
    const mapW = (LON1 - LON0) * cos * scale;
    const mapH = (LAT1 - LAT0) * scale;
    const ox = (W - mapW) / 2;
    const oy = (H - mapH) / 2;
    function proj(lon, lat) {
      return { x: ox + (lon - LON0) * cos * scale, y: oy + (LAT1 - lat) * scale };
    }
    const nodes = states.map(function (s) { return proj(s.lon, s.lat); });
    const centre = { x: W / 2, y: H / 2 };
    function qbez(p0, p2, bend, steps) {
      const mx = (p0.x + p2.x) / 2, my = (p0.y + p2.y) / 2;
      const dx = p2.x - p0.x, dy = p2.y - p0.y;
      const L = Math.hypot(dx, dy) || 1;
      let nx = -dy / L, ny = dx / L;
      if ((mx - centre.x) * nx + (my - centre.y) * ny < 0) { nx = -nx; ny = -ny; }
      const cx = mx + nx * L * bend, cy = my + ny * L * bend;
      const pts = [];
      const stepsN = steps || 26;
      for (let k = 0; k <= stepsN; k++) {
        const t = k / stepsN, mt = 1 - t;
        pts.push([
          mt * mt * p0.x + 2 * mt * t * cx + t * t * p2.x,
          mt * mt * p0.y + 2 * mt * t * cy + t * t * p2.y,
        ]);
      }
      return pts;
    }
    const posEdges = [];
    const negEdges = [];
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const r = R[i][j];
        if (r >= meta.threshold) {
          const bend = 0.16 + 0.12 * Math.min(1, (r - meta.threshold) / (0.85 - meta.threshold));
          const ci = clusterColor(states[i].cluster), cj = clusterColor(states[j].cluster);
          posEdges.push({
            i: i, j: j, r: r,
            pts: qbez(nodes[i], nodes[j], bend, 28),
            color: states[i].cluster === states[j].cluster ? ci : blend(ci, cj, 0.5),
            width: Math.max(0.9, (1.0 + 4.4 * Math.min(1, (r - meta.threshold) / (0.85 - meta.threshold))) *
              (opts.edgeScale != null ? opts.edgeScale : Math.max(0.62, Math.min(1.3, W / 640)))),
            alpha: 0.30 + 0.45 * Math.min(1, (r - meta.threshold) / 0.40),
          });
        } else if (r <= meta.anti_threshold) {
          negEdges.push({
            i: i, j: j, r: r,
            pts: qbez(nodes[i], nodes[j], 0.22, 30),
          });
        }
      }
    }
    posEdges.sort(function (a, b) { return a.r - b.r; });
    return {
      W: W, H: H, scale: scale, mapW: mapW, mapH: mapH, ox: ox, oy: oy,
      proj: proj, nodes: nodes, centre: centre, posEdges: posEdges, negEdges: negEdges,
      labelFont: opts.labelFont != null ? opts.labelFont : (W < 360 ? 9 : (W < 500 ? 10 : 11)),
      nodeR: opts.nodeR != null ? opts.nodeR : Math.max(3, Math.min(5.2, W / 120)),
      nudgeK: (opts.labelFont != null ? opts.labelFont : (W < 360 ? 9 : (W < 500 ? 10 : 11))) / 15,
      edgeScale: opts.edgeScale != null ? opts.edgeScale : Math.max(0.62, Math.min(1.3, W / 640)),
    };
  }

  function drawMapBase(ctx, geom) {
    const feats = (DIE.boundaries && DIE.boundaries.states &&
      DIE.boundaries.states.features) || [];
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(0.5, geom.W / 700);
    ctx.strokeStyle = "#b9ac94";
    feats.forEach(function (feat) {
      const name = (feat.properties && (feat.properties.state || feat.properties.NAME_1)) || "";
      const cid = clusterByStateName[name];
      ctx.fillStyle = cid
        ? rgbCss(blend(clusterColor(cid), [246, 241, 230], 0.20))
        : CANVAS_BG;
      const geomData = feat.geometry;
      if (!geomData) return;
      const polys = geomData.type === "MultiPolygon"
        ? geomData.coordinates : [geomData.coordinates];
      polys.forEach(function (poly) {
        const ring = poly[0];
        if (!ring || ring.length < 3) return;
        ctx.beginPath();
        for (let k = 0; k < ring.length; k++) {
          const p = geom.proj(ring[k][0], ring[k][1]);
          if (k === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    });
  }

  /* Draw links, nodes and labels; shared by the live map and the PNG export.
     opts: { highlight, labelFont, nodeR, nudgeK, edgeScale, drawLabels } */
  function drawMapScene(ctx, geom, opts) {
    opts = opts || {};
    const hl = opts.highlight || null;
    const set = hl ? new Set(hl.states) : null;
    const pair = hl && hl.pair ? hl.pair : null;
    const single = hl && !pair && hl.states && hl.states.length === 1 ? hl.states[0] : null;
    const activeEdge = function (e) {
      if (pair) return (e.i === pair[0] && e.j === pair[1]) || (e.i === pair[1] && e.j === pair[0]);
      if (single !== null) return e.i === single || e.j === single;
      return true;
    };
    // links
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const baseEdgeScale = geom.edgeScale || 1;
    geom.posEdges.forEach(function (e) {
      const on = activeEdge(e);
      const dim = hl && !on;
      const isPair = pair && on;
      ctx.globalAlpha = dim ? e.alpha * 0.15 : (isPair ? 0.95 : e.alpha);
      ctx.strokeStyle = rgbCss(e.color);
      ctx.lineWidth = isPair ? e.width + 1.2 : e.width;
      ctx.setLineDash([]);
      ctx.beginPath();
      for (let k = 0; k < e.pts.length; k++) {
        if (k === 0) ctx.moveTo(e.pts[k][0], e.pts[k][1]);
        else ctx.lineTo(e.pts[k][0], e.pts[k][1]);
      }
      ctx.stroke();
    });
    // anti-phase links (dashed rust)
    ctx.lineWidth = Math.max(1, 1.6 * baseEdgeScale);
    ctx.setLineDash([Math.max(3, 5 * baseEdgeScale), Math.max(3, 4 * baseEdgeScale)]);
    ctx.strokeStyle = RUST;
    geom.negEdges.forEach(function (e) {
      const on = activeEdge(e);
      const dim = hl && !on;
      ctx.globalAlpha = dim ? 0.7 * 0.15 : 0.7;
      ctx.beginPath();
      for (let k = 0; k < e.pts.length; k++) {
        if (k === 0) ctx.moveTo(e.pts[k][0], e.pts[k][1]);
        else ctx.lineTo(e.pts[k][0], e.pts[k][1]);
      }
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    // nodes
    const nr = (opts.nodeR != null ? opts.nodeR : geom.nodeR);
    const stroke = CANVAS_BG;
    states.forEach(function (s, i) {
      const p = geom.nodes[i];
      const on = !set || set.has(i);
      ctx.globalAlpha = on ? 1 : 0.28;
      const rr = hl && set && set.has(i) ? nr + 1.8 : nr;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr + 1.6, 0, Math.PI * 2);
      ctx.fillStyle = stroke;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.fillStyle = rgbCss(clusterColor(s.cluster));
      ctx.fill();
      if (hl && set && set.has(i)) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr + 3.4, 0, Math.PI * 2);
        ctx.strokeStyle = INK_STRONG;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    });
    ctx.globalAlpha = 1;
    // labels
    if (opts.drawLabels !== false) {
      const fs = opts.labelFont != null ? opts.labelFont : geom.labelFont;
      const k = opts.nudgeK != null ? opts.nudgeK : geom.nudgeK;
      ctx.font = "500 " + fs + "px Inter, 'Segoe UI', Arial, sans-serif";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      states.forEach(function (s, i) {
        const p = geom.nodes[i];
        const off = NUDGE[s.short] || [26, -16];
        const dx = off[0] * k, dy = off[1] * k;
        const on = !set || set.has(i);
        ctx.globalAlpha = on ? 1 : 0.25;
        ctx.textAlign = dx < 0 ? "right" : "left";
        ctx.lineWidth = Math.max(2, fs * 0.32);
        ctx.strokeStyle = CANVAS_BG;
        ctx.strokeText(s.short, p.x + dx, p.y + dy);
        ctx.fillStyle = INK;
        ctx.fillText(s.short, p.x + dx, p.y + dy);
      });
      ctx.globalAlpha = 1;
    }
  }

  /* --------------------------------------------------------- matrix geom --- */
  function matrixGeometry(W, H, opts) {
    opts = opts || {};
    const small = opts.small != null ? opts.small : W < 560;
    const left = opts.left != null ? opts.left : (small ? 8 : Math.min(112, Math.max(92, W * 0.155)));
    const right = opts.right != null ? opts.right : (small ? 8 : Math.min(112, Math.max(92, W * 0.145)));
    const top = opts.top != null ? opts.top : (small ? 16 : 26);
    const bottom = opts.bottom != null ? opts.bottom : (small ? 8 : 50);
    const availW = W - left - right - 8;
    const availH = H - top - bottom - 4;
    let cell = opts.cell != null ? opts.cell : Math.min(availW / n, availH / n);
    const plot = cell * n;
    const x0 = left + (W - left - right - plot) / 2;
    const y0 = top + (H - top - bottom - plot) / 2;
    const labelFont = opts.labelFont != null ? opts.labelFont
      : (small ? 0 : Math.max(9, Math.min(12, cell * 0.80)));
    const clusterFont = opts.clusterFont != null ? opts.clusterFont
      : (small ? 0 : Math.max(9, Math.min(12, cell * 0.80)));
    const bottomFont = opts.bottomFont != null ? opts.bottomFont
      : (small ? 0 : Math.max(9, Math.min(11, cell * 0.72)));
    const bandH = opts.bandH != null ? opts.bandH : (small ? 4 : Math.max(4, Math.min(9, cell * 0.42)));
    const bandGap = opts.bandGap != null ? opts.bandGap : (small ? 3 : 5);
    return {
      W: W, H: H, n: n, small: small, left: left, right: right, top: top, bottom: bottom,
      cell: cell, plot: plot, x0: x0, y0: y0,
      labelFont: labelFont, clusterFont: clusterFont, bottomFont: bottomFont,
      bandH: bandH, bandGap: bandGap,
      showBottom: opts.showBottom != null ? opts.showBottom : !small,
    };
  }

  function drawMatrixScene(ctx, mg, opts) {
    opts = opts || {};
    const nn = mg.n;
    const xs = [], ys = [];
    for (let k = 0; k <= nn; k++) {
      xs.push(mg.x0 + k * mg.cell);
      ys.push(mg.y0 + k * mg.cell);
    }
    const hi = opts.highlight || null;
    const hiSet = hi ? new Set(hi.states) : null;
    const clusterFn = opts.clusterNameFn || clusterName;
    const gridW = opts.gridWidth || 1;

    // cluster band above the matrix
    const bandY = mg.y0 - mg.bandGap - mg.bandH;
    clusters.forEach(function (c) {
      ctx.fillStyle = rgbCss(clusterColor(c.id));
      ctx.fillRect(xs[c.from], bandY, xs[c.to] - xs[c.from], mg.bandH);
    });

    // cells
    for (let i = 0; i < nn; i++) {
      for (let j = 0; j < nn; j++) {
        ctx.fillStyle = rgbCss(corrRgb(R[i][j]));
        ctx.fillRect(xs[j], ys[i], xs[j + 1] - xs[j] + 0.35, ys[i + 1] - ys[i] + 0.35);
      }
    }
    // grid
    ctx.strokeStyle = SURFACE_BG;
    ctx.lineWidth = gridW;
    ctx.beginPath();
    for (let k = 0; k <= nn; k++) {
      ctx.moveTo(xs[k], mg.y0); ctx.lineTo(xs[k], mg.y0 + mg.plot);
      ctx.moveTo(mg.x0, ys[k]); ctx.lineTo(mg.x0 + mg.plot, ys[k]);
    }
    ctx.stroke();
    // diagonal boxes
    ctx.strokeStyle = SURFACE_BG;
    ctx.lineWidth = Math.max(1, mg.cell * 0.10);
    for (let k = 0; k < nn; k++) {
      const inset = Math.max(1, mg.cell * 0.09);
      ctx.strokeRect(xs[k] + inset, ys[k] + inset,
        mg.cell - inset * 2, mg.cell - inset * 2);
    }
    // outer frame
    ctx.strokeStyle = "rgba(46,40,32,0.32)";
    ctx.lineWidth = 1;
    ctx.strokeRect(mg.x0, mg.y0, mg.plot, mg.plot);
    // cluster boundaries
    ctx.strokeStyle = "rgba(150,96,31,0.48)";
    ctx.lineWidth = Math.max(1, gridW * 1.2);
    ctx.beginPath();
    clusters.forEach(function (c) {
      if (c.from > 0) {
        ctx.moveTo(xs[c.from], mg.y0); ctx.lineTo(xs[c.from], mg.y0 + mg.plot);
        ctx.moveTo(mg.x0, ys[c.from]); ctx.lineTo(mg.x0 + mg.plot, ys[c.from]);
      }
    });
    ctx.stroke();

    // highlight bands + cell outlines
    if (hi) {
      hi.states.forEach(function (idx) {
        ctx.fillStyle = "rgba(46,40,32,0.07)";
        ctx.fillRect(xs[idx], mg.y0, xs[idx + 1] - xs[idx], mg.plot);
        ctx.fillRect(mg.x0, ys[idx], mg.plot, ys[idx + 1] - ys[idx]);
      });
      (hi.cells || []).forEach(function (cell) {
        const i = cell[0], j = cell[1];
        ctx.strokeStyle = INK_STRONG;
        ctx.lineWidth = Math.max(1.2, mg.cell * 0.13);
        const inset = 0.8;
        ctx.strokeRect(xs[j] + inset, ys[i] + inset,
          xs[j + 1] - xs[j] - inset * 2, ys[i + 1] - ys[i] - inset * 2);
      });
    }

    // left state labels
    if (mg.labelFont > 0) {
      ctx.textBaseline = "middle";
      ctx.textAlign = "right";
      for (let i = 0; i < nn; i++) {
        const active = hiSet && hiSet.has(i);
        ctx.font = (active ? "600 " : "400 ") + mg.labelFont + "px Inter, 'Segoe UI', Arial, sans-serif";
        ctx.fillStyle = active ? INK_STRONG : "rgba(60,52,40,0.86)";
        ctx.globalAlpha = (hiSet && !active) ? 0.5 : 1;
        ctx.fillText(states[i].short, mg.x0 - 8, ys[i] + mg.cell / 2);
      }
      ctx.globalAlpha = 1;
    }
    // bottom labels (rotated 45°)
    if (mg.showBottom && mg.bottomFont > 0) {
      ctx.font = "400 " + mg.bottomFont + "px Inter, 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let j = 0; j < nn; j++) {
        const active = hiSet && hiSet.has(j);
        ctx.save();
        ctx.translate(xs[j] + mg.cell * 0.5, mg.y0 + mg.plot + 8);
        ctx.rotate(-Math.PI / 4);
        ctx.fillStyle = active ? INK_STRONG : "rgba(60,52,40,0.86)";
        ctx.globalAlpha = (hiSet && !active) ? 0.5 : 1;
        ctx.fillText(states[j].short, 0, 0);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    // right cluster names
    if (mg.clusterFont > 0 && mg.right > 40) {
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      clusters.forEach(function (c) {
        const yA = ys[c.from] + 3, yB = ys[c.to] - 3;
        ctx.fillStyle = rgbCss(clusterColor(c.id));
        ctx.fillRect(mg.x0 + mg.plot + 12, yA, 3.5, Math.max(2, yB - yA));
        ctx.font = "600 " + mg.clusterFont + "px Inter, 'Segoe UI', Arial, sans-serif";
        ctx.fillText(clusterFn(c) + " (" + (c.to - c.from) + ")",
          mg.x0 + mg.plot + 21, ys[c.from] + (ys[c.to] - ys[c.from]) / 2);
      });
    }
  }

  /* ------------------------------------------------------------ tooltips --- */
  function nodeTooltip(i) {
    const s = states[i];
    const top = topLinkOf[i];
    const pct = (s.drought_share * 100).toFixed(1) + "%";
    return '<div class="hero-tip-head"><b>' + esc(s.name) + "</b><span>" +
      esc(clusterName(s.cluster)) + "</span></div>" +
      '<div class="hero-tip-line"><span class="hero-tip-val">' + pct +
      '</span><span class="hero-tip-unit">' + esc(t("of years in drought")) + "</span></div>" +
      '<div class="hero-tip-class"><span class="hero-tip-swatch" style="background:' +
      rgbCss(clusterColor(s.cluster)) + '"></span>' +
      esc(t("{n} districts", { n: s.districts })) + "</div>" +
      '<div class="hero-tip-meta">' +
      esc(top ? t("Strongest correlation: {name} (r = {r})", {
        name: top.name, r: fmtR(top.r),
      }) : "") + "</div>";
  }

  function matrixTooltip(i, j) {
    if (i === j) return nodeTooltip(i);
    const a = states[i], b = states[j], r = R[i][j];
    return '<div class="hero-tip-head hero-tip-head--pair"><b>' + esc(a.name) +
      '</b><span>↔</span><b>' + esc(b.name) + "</b></div>" +
      '<div class="hero-tip-line"><span class="hero-tip-val">' + fmtR(r) +
      '</span><span class="hero-tip-unit">Pearson r</span></div>' +
      '<div class="hero-tip-class"><span class="hero-tip-swatch" style="background:' +
      rgbCss(corrRgb(r)) + '"></span>' + esc(relationshipLabel(r)) + "</div>" +
      '<div class="hero-tip-meta">' +
      esc(clusterName(a.cluster) + " ↔ " + clusterName(b.cluster)) + "</div>";
  }

  function placeTip(tipId, boxId, html, at, anchor) {
    const tip = $(tipId), box = $(boxId);
    if (!tip || !box) return "";
    if (!html) {
      tip.hidden = true;
      tip.innerHTML = "";
      return "";
    }
    tip.innerHTML = html;
    tip.hidden = false;
    const br = box.getBoundingClientRect();
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let x, y;
    if (at && at.px != null) {
      x = at.px + 14; y = at.py + 14;
      if (x + tw > br.width - 8) x = at.px - tw - 14;
      if (y + th > br.height - 8) y = at.py - th - 14;
    } else if (anchor && anchor.x != null) {
      x = anchor.x + 14; y = anchor.y + 14;
      if (x + tw > br.width - 8) x = anchor.x - tw - 14;
      if (y + th > br.height - 8) y = anchor.y - th - 14;
    } else {
      x = 8; y = 8;
    }
    x = Math.max(8, Math.min(x, Math.max(8, br.width - tw - 8)));
    y = Math.max(8, Math.min(y, Math.max(8, br.height - th - 8)));
    tip.style.left = Math.round(x) + "px";
    tip.style.top = Math.round(y) + "px";
    return tip.textContent;
  }

  function maybeShowTips() {
    let liveText = "";
    if (!hover || !dataReady) {
      placeTip("heroMapTip", "heroMapBox", "", null, null);
      placeTip("heroMatrixTip", "heroMatrixBox", "", null, null);
      return;
    }
    if (hover.source === "matrix") {
      placeTip("heroMapTip", "heroMapBox", "", null, null);
      const i = hover.i, j = hover.j;
      const anchor = { x: matrixGeo ? matrixGeo.x0 + (j + 0.5) * matrixGeo.cell : 20,
        y: matrixGeo ? matrixGeo.y0 + (i + 0.5) * matrixGeo.cell : 20 };
      liveText = placeTip("heroMatrixTip", "heroMatrixBox",
        matrixTooltip(i, j), hover.at && hover.at.px != null ? hover.at : null, anchor);
    } else if (hover.source === "map") {
      placeTip("heroMatrixTip", "heroMatrixBox", "", null, null);
      const i = hover.state;
      const anchor = mapGeo ? mapGeo.nodes[i] : { x: 20, y: 20 };
      liveText = placeTip("heroMapTip", "heroMapBox", nodeTooltip(i),
        hover.at && hover.at.px != null ? hover.at : null, anchor);
    }
    if (hover.at && hover.at.keyboard) {
      const live = $("heroSyncLive");
      if (live) live.textContent = liveText;
    }
  }

  /* --------------------------------------------------------- interaction --- */
  function hoverKey(h) {
    if (!h) return "";
    if (h.source === "matrix") return "m:" + h.i + ":" + h.j;
    return "p:" + h.state;
  }
  function setHover(next, at) {
    const changed = hoverKey(hover) !== hoverKey(next);
    hover = next ? { source: next.source, state: next.state, i: next.i, j: next.j, at: at || null }
      : null;
    if (changed && mapGeo) paintMap();
    if (changed && matrixGeo) paintMatrix();
    maybeShowTips();
  }
  function highlightFor() {
    if (!hover) return null;
    if (hover.source === "matrix") {
      const i = hover.i, j = hover.j;
      if (i === j) return { states: [i], cells: [[i, j]] };
      return { states: [i, j], cells: [[i, j], [j, i]], pair: [i, j] };
    }
    if (hover.source === "map") {
      return { states: [hover.state], cells: [[hover.state, hover.state]], single: hover.state };
    }
    return null;
  }

  function mapHit(ev) {
    const cv = $("heroMapCanvas");
    const r = cv.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    const thr = Math.max(11, (mapGeo.nodeR || 4) + 7);
    let best = -1, bd = Infinity;
    if (!mapGeo) return -1;
    for (let i = 0; i < mapGeo.nodes.length; i++) {
      const p = mapGeo.nodes[i];
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd && d <= thr) { bd = d; best = i; }
    }
    return best;
  }

  function onMapMove(ev) {
    if (!dataReady || !mapGeo) return;
    const i = mapHit(ev);
    const box = $("heroMapBox");
    if (i < 0) {
      if (hoverKey(hover).indexOf("p:") === 0) setHover(null);
      return;
    }
    const br = box.getBoundingClientRect();
    setHover({ source: "map", state: i }, { px: ev.clientX - br.left, py: ev.clientY - br.top });
  }

  function onMatrixMove(ev) {
    if (!dataReady || !matrixGeo) return;
    const cv = $("heroMatrixCanvas");
    const r = cv.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    const j = Math.floor((x - matrixGeo.x0) / matrixGeo.cell);
    const i = Math.floor((y - matrixGeo.y0) / matrixGeo.cell);
    if (x < matrixGeo.x0 || y < matrixGeo.y0 || i < 0 || j < 0 || i >= n || j >= n) {
      if (hoverKey(hover).indexOf("m:") === 0) setHover(null);
      return;
    }
    const box = $("heroMatrixBox").getBoundingClientRect();
    setHover({ source: "matrix", i: i, j: j },
      { px: ev.clientX - box.left, py: ev.clientY - box.top });
  }

  function onLeave() { setHover(null); }

  function onMapFocus() {
    if (!dataReady) return;
    if (!hover || hover.source !== "map") {
      setHover({ source: "map", state: 0 }, { keyboard: true });
    }
  }
  function onMatrixFocus() {
    if (!dataReady) return;
    if (!hover || hover.source !== "matrix") {
      setHover({ source: "matrix", i: 0, j: 0 }, { keyboard: true });
    }
  }
  function onBlur() { setHover(null); }

  function onMapKey(ev) {
    if (!dataReady) return;
    let cur = hover && hover.source === "map" ? hover.state : 0;
    let handled = true;
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") cur = (cur + 1) % n;
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") cur = (cur - 1 + n) % n;
    else if (ev.key === "Home") cur = 0;
    else if (ev.key === "End") cur = n - 1;
    else if (ev.key === "Escape") { setHover(null); return; }
    else handled = false;
    if (!handled) return;
    ev.preventDefault();
    setHover({ source: "map", state: cur }, { keyboard: true });
  }

  function onMatrixKey(ev) {
    if (!dataReady) return;
    const cur = hover && hover.source === "matrix" ? { i: hover.i, j: hover.j } : { i: 0, j: 0 };
    let handled = true;
    if (ev.key === "ArrowRight") cur.j = Math.min(n - 1, cur.j + 1);
    else if (ev.key === "ArrowLeft") cur.j = Math.max(0, cur.j - 1);
    else if (ev.key === "ArrowDown") cur.i = Math.min(n - 1, cur.i + 1);
    else if (ev.key === "ArrowUp") cur.i = Math.max(0, cur.i - 1);
    else if (ev.key === "PageDown") cur.i = Math.min(n - 1, cur.i + 5);
    else if (ev.key === "PageUp") cur.i = Math.max(0, cur.i - 5);
    else if (ev.key === "Home") cur.j = 0;
    else if (ev.key === "End") cur.j = n - 1;
    else if (ev.key === "Escape") { setHover(null); return; }
    else handled = false;
    if (!handled) return;
    ev.preventDefault();
    setHover({ source: "matrix", i: cur.i, j: cur.j }, { keyboard: true });
  }

  /* ------------------------------------------------------------ painting --- */
  function paintChrome() {
    if (!meta || !states || !clusters) return;
    const set = function (id, text) { const el = $(id); if (el) el.textContent = text; };
    set("heroSyncStatStates", withThousands(meta.states));
    set("heroSyncStatYears", withThousands(meta.years));
    set("heroSyncStatClusters", withThousands(meta.clusters));
    set("heroSyncStatEdges", withThousands(meta.positive_edges));

    const key = $("heroClusterKey");
    if (key) {
      key.innerHTML = clusters.map(function (c) {
        const members = states.slice(c.from, c.to).map(function (s) { return s.short; });
        return '<div class="hero-cluster-item"><span class="hero-cluster-swatch" style="background:' +
          rgbCss(clusterColor(c.id)) + '"></span><div class="hero-cluster-body"><b>' +
          esc(t(c.name)) + "</b> (" + (c.to - c.from) + ')<span class="hero-cluster-members">' +
          esc(members.join(", ")) + "</span></div></div>";
      }).join("");
    }
    const ramp = $("heroCorrRamp");
    if (ramp) {
      const stops = CORR_STOPS.map(function (s) {
        const pct = ((s[0] - CORR_MIN) / (CORR_MAX - CORR_MIN) * 100).toFixed(2);
        return "rgb(" + s[1].join(",") + ") " + pct + "%";
      });
      ramp.style.background = "linear-gradient(90deg," + stops.join(",") + ")";
    }
    updateFullButton();
  }

  function rebuildMap() {
    const box = $("heroMapBox"), cv = $("heroMapCanvas");
    if (!box || !cv || !dataReady) return;
    const rect = box.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 8) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    cv.width = w; cv.height = h;
    mapGeo = mapGeometry(rect.width, rect.height);
    mapGeo.dpr = dpr;
    mapBase = document.createElement("canvas");
    mapBase.width = w; mapBase.height = h;
    const bx = mapBase.getContext("2d");
    bx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMapBase(bx, mapGeo);
    const st = $("heroMapStatus");
    if (st && !st.classList.contains("is-error")) st.hidden = true;
    paintMap();
  }

  function paintMap() {
    const cv = $("heroMapCanvas");
    if (!cv || !mapGeo || !mapBase) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = mapGeo.dpr || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(mapBase, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMapScene(ctx, mapGeo, { highlight: highlightFor() });
  }

  function rebuildMatrix() {
    const box = $("heroMatrixBox"), cv = $("heroMatrixCanvas");
    if (!box || !cv || !dataReady) return;
    const rect = box.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 8) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.max(1, Math.round(rect.width * dpr));
    cv.height = Math.max(1, Math.round(rect.height * dpr));
    matrixGeo = matrixGeometry(rect.width, rect.height);
    matrixGeo.dpr = dpr;
    const st = $("heroMatrixStatus");
    if (st && !st.classList.contains("is-error")) st.hidden = true;
    paintMatrix();
  }

  function paintMatrix() {
    const cv = $("heroMatrixCanvas");
    if (!cv || !matrixGeo) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = matrixGeo.dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, matrixGeo.W, matrixGeo.H);
    drawMatrixScene(ctx, matrixGeo, {
      highlight: highlightFor(),
      clusterNameFn: clusterName,
      gridWidth: 1 / dpr,
    });
  }

  function layout() {
    if (!dataReady) return;
    rebuildMap();
    rebuildMatrix();
    maybeShowTips();
  }

  function schedule() {
    if (raf) return;
    raf = window.requestAnimationFrame(function () {
      raf = 0;
      layout();
    });
  }

  /* ---------------------------------------------------------- PNG export --- */
  function wrapLines(ctx, text, font, maxW) {
    ctx.font = font;
    const words = String(text).split(/\s+/);
    const lines = [];
    let line = "";
    for (let i = 0; i < words.length; i++) {
      const probe = line ? line + " " + words[i] : words[i];
      if (!line || ctx.measureText(probe).width <= maxW) line = probe;
      else { lines.push(line); line = words[i]; }
    }
    if (line) lines.push(line);
    return lines;
  }

  function exportPNG() {
    if (!dataReady || !states) return;
    const W = 2400;
    const pad = 110;
    const SANS = 'Inter, "Segoe UI", Arial, sans-serif';
    const SERIF = 'Literata, Georgia, "Times New Roman", serif';
    const MONO = '"IBM Plex Mono", Consolas, monospace';
    const mc = document.createElement("canvas").getContext("2d");
    if (!mc) return;

    const lede = "SPEI-12 is a standardised z-score, so state-by-state Pearson correlation " +
      "compares like with like. Each state is the area-weighted mean of its districts; " +
      "1901–2025, December, with each state's linear trend removed first so shared drift " +
      "does not pass for co-variability. The map draws links at r ≥ 0.45; the matrix " +
      "shows every pair.";
    const mapNote = "Solid links join states whose dry and wet years move together; dashed " +
      "rust joins states that tend to move in opposite directions. Hover the live figure " +
      "for exact values; clusters are Ward (k = 6) on 1 − r.";
    const howTo = "How to read it. Each node is one state or union territory at its centroid, " +
      "shaded by drought-synchrony cluster. The matrix shows all 561 state pairs: teal " +
      "means the series move together, rust means they move in opposite directions, " +
      "cream means little relation. Pearson r is computed on the area-weighted December " +
      "SPEI-12 series after each state's linear trend over 1901–2025 is removed. " +
      "Correlation is not causation.";
    const provenance = "Era A reconstruction — Drought Atlas of India, Version 2 (SPEI-12, " +
      "December, 1901–2025), area-weighted from the 0.05° grid onto 718 districts and then " +
      "to the state by district area. SPEI-12 is a standardised z-score, so Pearson r is " +
      "like-for-like across states; Ward (k = 6) on 1 − r is exploratory, not a significance " +
      "test. 34 of 36 states and union territories have Atlas grid cells; six island " +
      "districts (Andaman & Nicobar, Lakshadweep, Diu, Mahe) have none and are not shown. " +
      "A reconstruction, never spliced with Era B or Era C.";
    const cite = "Source: Chuphal, D. S., Kushwaha, A. P., Aadhar, S., & Mishra, V. (2024), " +
      "Zenodo, doi:10.5281/zenodo.20368514, CC-BY-4.0.";
    const stamp = "Generated " + new Date().toISOString().slice(0, 10) +
      " by Drought Intelligence Explorer · drought.ankitdeshmukh.com · static figure, ignores study filters";

    const ledeFont = "400 27px " + SANS;
    const noteFont = "400 24px " + SANS;
    const provFont = "400 21px " + SANS;
    const ledeLines = wrapLines(mc, lede, ledeFont, W - 2 * pad);
    const howLines = wrapLines(mc, howTo, noteFont, W - 2 * pad);
    const provLines = wrapLines(mc, provenance, provFont, W - 2 * pad);
    const citeLines = wrapLines(mc, cite, provFont, W - 2 * pad);
    const stampLines = wrapLines(mc, stamp, provFont, W - 2 * pad);

    const yEyebrow = 92;
    const yTitle = 190;
    const yLede = 250;
    const yStats = yLede + ledeLines.length * 37 + 42;
    const yLabels = yStats + 30;
    const yMap = yLabels + 76;
    const mapW = 800, mapH = 900;
    const yMatrix = yMap + mapH + 120;
    const matW = 1480, matH = 1090;
    const yRuleNotes = yMatrix + matH + 80;
    const yNotes = yRuleNotes + 40;
    const yHowLines = howLines.length * 34 + 22;
    let yCursor = yNotes + yHowLines;
    const yProv = yCursor;
    yCursor += provLines.length * 30 + 8;
    const yCite = yCursor;
    yCursor += citeLines.length * 30 + 10;
    const yStamp = yCursor;
    yCursor += stampLines.length * 30;
    const H = Math.max(1500, Math.round(yCursor + pad));

    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    // paper plate (matches the dashboard surface, not a dark slab)
    ctx.fillStyle = SURFACE_BG;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W / 2, -120, 0, W / 2, -120, 1600);
    glow.addColorStop(0, "rgba(236, 225, 202, 0.72)");
    glow.addColorStop(0.6, "rgba(243, 235, 219, 0.36)");
    glow.addColorStop(1, "rgba(251, 247, 238, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, yMap + 160);

    // eyebrow + rule
    ctx.textBaseline = "alphabetic";
    ctx.font = "600 22px " + MONO;
    ctx.fillStyle = "#7a4a22";
    ctx.textAlign = "left";
    ctx.fillText("ERA A · RECONSTRUCTION · DROUGHT ATLAS OF INDIA", pad, yEyebrow);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(46,40,32,0.56)";
    ctx.fillText("INDIA DROUGHT SYNCHRONY · 1901–2025", W - pad, yEyebrow);
    ctx.strokeStyle = PAPER_LINE;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(pad, yEyebrow + 24); ctx.lineTo(W - pad, yEyebrow + 24); ctx.stroke();

    // title + lede
    ctx.textAlign = "left";
    ctx.fillStyle = INK_STRONG;
    ctx.font = "600 72px " + SERIF;
    ctx.fillText("Which states get drought together?", pad, yTitle);
    ctx.fillStyle = INK_SOFT;
    ctx.font = ledeFont;
    ledeLines.forEach(function (line, i) { ctx.fillText(line, pad, yLede + i * 37); });

    // stats
    const stats = [
      [withThousands(meta.states), "STATES & UTs"],
      [withThousands(meta.years), "YEARS"],
      [withThousands(meta.clusters), "WARD CLUSTERS"],
      [withThousands(meta.positive_edges), "STRONG LINKS (r ≥ 0.45)"],
    ];
    stats.forEach(function (s, i) {
      const x = pad + i * 550;
      ctx.font = "500 36px " + MONO;
      ctx.fillStyle = INK_STRONG;
      ctx.fillText(s[0], x, yStats);
      ctx.font = "600 18px " + SANS;
      ctx.fillStyle = INK_FAINT;
      ctx.fillText(s[1], x, yLabels);
    });

    // map
    const geom = mapGeometry(mapW, mapH, {
      padX: 100, padY: 70, labelFont: 20, nodeR: 8, edgeScale: 1.9,
    });
    ctx.save();
    ctx.translate(pad, yMap);
    ctx.fillStyle = CANVAS_BG;
    ctx.fillRect(0, 0, mapW, mapH);
    drawMapBase(ctx, geom);
    drawMapScene(ctx, geom, { labelFont: 20, nudgeK: 1.33 });
    ctx.strokeStyle = PAPER_LINE;
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, mapW, mapH);
    ctx.restore();

    // cluster key + map note (right of map)
    const rx = pad + mapW + 90;
    let ry = yMap + 24;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = "600 26px " + SANS;
    ctx.fillStyle = INK_STRONG;
    ctx.fillText("Drought-synchrony clusters", rx, ry);
    ry += 44;
    clusters.forEach(function (cl) {
      const col = clusterColor(cl.id);
      ctx.fillStyle = rgbCss(col);
      ctx.fillRect(rx, ry - 14, 18, 18);
      ctx.font = "600 21px " + SANS;
      ctx.fillStyle = INK_STRONG;
      ctx.fillText(cl.name + " · " + (cl.to - cl.from), rx + 30, ry);
      ry += 28;
      ctx.font = "400 17px " + SANS;
      ctx.fillStyle = INK_SOFT;
      const members = states.slice(cl.from, cl.to).map(function (s) { return s.short; });
      const lines = wrapLines(ctx, members.join(", "), "400 17px " + SANS, W - rx - pad - 20);
      lines.forEach(function (line) { ctx.fillText(line, rx + 30, ry); ry += 22; });
      ry += 18;
    });
    ry += 16;
    ctx.font = "600 24px " + SANS;
    ctx.fillStyle = INK_STRONG;
    ctx.fillText("What the web shows", rx, ry); ry += 36;
    const mapNoteLines = wrapLines(ctx, mapNote, "400 19px " + SANS, W - rx - pad - 20);
    ctx.font = "400 19px " + SANS;
    ctx.fillStyle = INK_SOFT;
    mapNoteLines.forEach(function (line) { ctx.fillText(line, rx, ry); ry += 28; });

    // matrix
    const mg = matrixGeometry(matW, matH, {
      cell: 27, left: 310, right: 190, top: 36, bottom: 110,
      labelFont: 18, clusterFont: 19, bottomFont: 15, bandH: 8, bandGap: 10, showBottom: true,
    });
    ctx.save();
    ctx.translate(pad, yMatrix);
    drawMatrixScene(ctx, mg, { clusterNameFn: function (cl) { return cl.name; }, gridWidth: 1 });
    ctx.restore();

    // correlation legend to the right of the matrix
    const lx = pad + matW + 40;
    let ly = yMatrix + 50;
    ctx.font = "600 24px " + SANS;
    ctx.fillStyle = INK_STRONG;
    ctx.fillText("Correlation (Pearson r)", lx, ly);
    ly += 30;
    const barW = W - pad - lx, barH = 22;
    const grad = ctx.createLinearGradient(lx, 0, lx + barW, 0);
    CORR_STOPS.forEach(function (s) {
      grad.addColorStop((s[0] - CORR_MIN) / (CORR_MAX - CORR_MIN), rgbCss(s[1]));
    });
    ctx.fillStyle = grad;
    ctx.fillRect(lx, ly, barW, barH);
    ctx.strokeStyle = PAPER_LINE_2;
    ctx.lineWidth = 2;
    ctx.strokeRect(lx, ly, barW, barH);
    ctx.font = "500 17px " + MONO;
    ctx.fillStyle = INK_SOFT;
    const ticks = [-0.5, -0.25, 0, 0.3, 0.6, 0.85];
    ticks.forEach(function (v, i) {
      const x = lx + ((v - CORR_MIN) / (CORR_MAX - CORR_MIN)) * barW;
      ctx.textAlign = i === 0 ? "left" : (i === ticks.length - 1 ? "right" : "center");
      ctx.fillText((v > 0 ? "+" : "") + v.toFixed(2), x, ly + barH + 24);
    });
    ctx.textAlign = "left";
    ly += barH + 64;
    ctx.font = "600 22px " + SANS;
    ctx.fillStyle = INK_STRONG;
    ctx.fillText("Six regional groups", lx, ly); ly += 34;
    const matNote = "Rows and columns follow the Ward clusters; bright gold lines mark their " +
      "boundaries. Strongest pairs: Haryana–Punjab +0.85, Delhi–Haryana +0.83, " +
      "Assam–Meghalaya +0.82, Maharashtra–Telangana +0.81. Anti-phase pairs are weaker " +
      "(Ladakh–Sikkim −0.29). 89 of 561 pairs clear r ≥ 0.45; 7 are at or below −0.20.";
    const matLines = wrapLines(ctx, matNote, "400 18px " + SANS, W - lx - pad - 20);
    ctx.font = "400 18px " + SANS;
    ctx.fillStyle = INK_SOFT;
    matLines.forEach(function (line) { ctx.fillText(line, lx, ly); ly += 26; });

    // notes + provenance
    ctx.strokeStyle = PAPER_LINE;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(pad, yRuleNotes); ctx.lineTo(W - pad, yRuleNotes); ctx.stroke();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = noteFont;
    ctx.fillStyle = INK_SOFT;
    howLines.forEach(function (line, i) { ctx.fillText(line, pad, yNotes + i * 34); });
    ctx.font = provFont;
    ctx.fillStyle = INK_FAINT;
    provLines.forEach(function (line, i) { ctx.fillText(line, pad, yProv + i * 30); });
    citeLines.forEach(function (line, i) { ctx.fillText(line, pad, yCite + i * 30); });
    ctx.fillStyle = "rgba(46,40,32,0.42)";
    stampLines.forEach(function (line, i) { ctx.fillText(line, pad, yStamp + i * 30); });

    const filename = "india-drought-synchrony-1901-2025.png";
    const save = function (blob) {
      if (!blob) {
        DIE.App && DIE.App.toast &&
          DIE.App.toast(t("Export failed"), t("The image could not be encoded."), "error");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      if (DIE.App && DIE.App.toast) {
        DIE.App.toast(t("Synchrony figure saved"),
          t("High-resolution PNG of the map and matrix with the provenance stamp downloaded."));
      }
      if (DIE.Telemetry) {
        try { DIE.Telemetry.track("export_data", { file_type: "png", file_name: filename, hero: true }); }
        catch (e) { /* ignore */ }
      }
    };
    if (c.toBlob) c.toBlob(save, "image/png");
    else {
      const bin = atob(c.toDataURL("image/png").split(",")[1]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      save(new Blob([bytes], { type: "image/png" }));
    }
  }

  /* ------------------------------------------------------------ fullscreen --- */
  function fullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }
  function isFullscreen(hero) {
    return !!hero && (fullscreenElement() === hero || hero.classList.contains("is-pseudo-full"));
  }
  function updateFullButton() {
    const btn = $("heroSyncFullBtn");
    const label = $("heroSyncFullLabel");
    const hero = $("heroSynchrony");
    if (!btn || !hero) return;
    const on = isFullscreen(hero);
    if (label) label.textContent = on ? t("Exit full screen") : t("Full screen");
    const desc = on ? t("Exit full screen view")
      : t("View the synchrony figures full screen");
    btn.setAttribute("aria-label", desc);
    btn.setAttribute("title", desc);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.classList.toggle("is-fullscreen", on);
  }
  function setPseudoFull(on) {
    const hero = $("heroSynchrony");
    if (!hero) return;
    hero.classList.toggle("is-pseudo-full", on);
    document.documentElement.classList.toggle("hero-pseudo-lock", on);
    if (on) hero.scrollTop = 0;
    updateFullButton();
    schedule();
  }
  function onFullscreenChange() {
    updateFullButton();
    const hero = $("heroSynchrony");
    if (hero) {
      if (isFullscreen(hero)) hero.scrollTop = 0;
    }
    window.setTimeout(schedule, 80);
    schedule();
  }
  function toggleFullscreen() {
    const hero = $("heroSynchrony");
    if (!hero) return;
    if (fullscreenElement() === hero) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) {
        try {
          const p = exit.call(document);
          if (p && p.catch) p.catch(function () {});
        } catch (e) { /* ignore */ }
      }
      return;
    }
    if (hero.classList.contains("is-pseudo-full")) {
      setPseudoFull(false);
      return;
    }
    const req = hero.requestFullscreen || hero.webkitRequestFullscreen;
    if (!req) {
      setPseudoFull(true);
      return;
    }
    let p;
    try {
      p = req.call(hero);
    } catch (e) {
      setPseudoFull(true);
      return;
    }
    if (p && p.then) {
      p.then(function () { onFullscreenChange(); })
        .catch(function () { setPseudoFull(true); });
    } else {
      onFullscreenChange();
    }
  }
  function onFullscreenKey(ev) {
    if (ev.key !== "Escape") return;
    const hero = $("heroSynchrony");
    if (hero && hero.classList.contains("is-pseudo-full")) setPseudoFull(false);
  }

  /* --------------------------------------------------------------- wiring --- */
  function wire() {
    if (wired) return;
    wired = true;
    const mc = $("heroMapCanvas");
    if (mc) {
      mc.addEventListener("pointermove", onMapMove);
      mc.addEventListener("pointerleave", onLeave);
      mc.addEventListener("focus", onMapFocus);
      mc.addEventListener("blur", onBlur);
      mc.addEventListener("keydown", onMapKey);
    }
    const xc = $("heroMatrixCanvas");
    if (xc) {
      xc.addEventListener("pointermove", onMatrixMove);
      xc.addEventListener("pointerleave", onLeave);
      xc.addEventListener("focus", onMatrixFocus);
      xc.addEventListener("blur", onBlur);
      xc.addEventListener("keydown", onMatrixKey);
    }
    const btn = $("heroSyncPngBtn");
    if (btn) btn.addEventListener("click", exportPNG);
    const fullBtn = $("heroSyncFullBtn");
    if (fullBtn) fullBtn.addEventListener("click", toggleFullscreen);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    document.addEventListener("keydown", onFullscreenKey);
    updateFullButton();

    const schedule2 = schedule;
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(function () { schedule2(); });
      ["heroMapBox", "heroMatrixBox"].forEach(function (id) {
        const el = $(id);
        if (el) ro.observe(el);
      });
    } else {
      window.addEventListener("resize", schedule2);
    }
    document.addEventListener("die:lang", function () {
      updateFullButton();
      if (!dataReady) return;
      paintChrome();
      if (matrixGeo) paintMatrix();
      if (mapGeo) paintMap();
      maybeShowTips();
    });
  }

  function startPaint() {
    window.requestAnimationFrame(function () {
      layout();
      window.requestAnimationFrame(layout);
    });
  }

  function init() {
    wire();
    if (dataReady) {
      startPaint();
      return;
    }
    if (loading) {
      loading.then(startPaint).catch(function () {});
      return;
    }
    loading = load().then(function () {
      paintChrome();
      startPaint();
    }).catch(fail);
  }

  DIE.Synchrony = {
    init: init,
    whenReady: function () { return loading || Promise.resolve(); },
    meta: function () { return meta; },
  };
})();
