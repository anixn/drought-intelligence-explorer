/* ===========================================================================
 * layout-audit.js — enforces the panel-grid layout rules (register D25)
 * ---------------------------------------------------------------------------
 * The rules themselves live in CSS (assets/css/style.css, ".panel-grid"):
 *
 *   R1  at most two columns (one on phones);
 *   R2  a panel spans the full row by default;
 *   R3  one-column pairs are declared with data-span="half" and must match.
 *
 * This module is the check, not the layout: nothing runs unless the page is
 * opened with ?audit=1 or the console calls DIE.panelAudit(). It reports
 *
 *   - any grid row whose shorter item leaves a vertical gap > GAP_BUDGET px
 *     (the "empty space beside a panel" the Owner reported), and
 *   - any row holding a single panel that does not span the full row
 *     (an empty column doing nothing), and
 *   - any grid resolving to more than MAX_COLS columns.
 *
 * Test hook only (same pattern as DIE.Engine.reset / DIE.MapView.choropleths):
 * it reads layout, never changes it.
 * =========================================================================== */
(function () {
  "use strict";

  const DIE = (window.DIE = window.DIE || {});

  const GAP_BUDGET = 100; // px — one control plus one card padding, never more
  const MAX_COLS = 2;

  function visibleView() {
    return document.querySelector('[id^="view"]:not([hidden])');
  }

  function gridName(grid, i) {
    if (grid.id) return "#" + grid.id;
    const cls = String(grid.className || "").trim().split(/\s+/)[0];
    return (cls ? "." + cls : "grid") + "[" + i + "]";
  }

  function measure(grid, name) {
    const cs = getComputedStyle(grid);
    const cols = cs.gridTemplateColumns.split(/\s+/).filter(Boolean).length;
    const gridWidth = Math.round(grid.getBoundingClientRect().width);
    const items = [];
    for (const el of grid.children) {
      const r = el.getBoundingClientRect();
      if (r.height > 0 && r.width > 0) {
        items.push({
          id: el.id || String(el.className || "item").split(/\s+/)[0],
          top: Math.round(r.top),
          height: Math.round(r.height),
          width: Math.round(r.width),
        });
      }
    }
    const findings = [];
    if (cols > MAX_COLS) {
      findings.push({ rule: "R1", grid: name, detail: cols + " columns (max " + MAX_COLS + ")" });
    }
    // group items into visual rows by their top edge
    const rows = new Map();
    for (const it of items) {
      if (!rows.has(it.top)) rows.set(it.top, []);
      rows.get(it.top).push(it);
    }
    for (const [top, its] of rows) {
      if (its.length === 1 && its[0].width < gridWidth - 8 && cols > 1) {
        findings.push({
          rule: "R2",
          grid: name,
          detail: "row at y=" + top + " holds one panel (" + its[0].id +
            ", " + its[0].width + "px) and leaves an empty column",
        });
      }
      let tallest = 0;
      for (const it of its) if (it.height > tallest) tallest = it.height;
      for (const it of its) {
        const gap = tallest - it.height;
        if (gap > GAP_BUDGET) {
          findings.push({
            rule: "R3",
            grid: name,
            detail: it.id + " is " + gap + "px shorter than its neighbour (" +
              it.height + " vs " + tallest + " px)",
          });
        }
      }
    }
    return { name, cols, gridWidth, items, findings };
  }

  /**
   * Audit the visible workspace. Returns
   *   { view, grids: [{name, cols, items}], findings: [{rule, grid, detail}],
   *     ok: boolean }
   * Cheap enough to call after every render (a few dozen rect reads).
   */
  function panelAudit() {
    const view = visibleView();
    if (!view) return { view: null, grids: [], findings: [], ok: true };
    const grids = [];
    const findings = [];
    let i = 0;
    for (const grid of view.querySelectorAll(".panel-grid, .ov-grid")) {
      if (!grid.children.length) continue;
      // Skip cells hidden by the experience layer so a General view is not
      // flagged for panels that are deliberately absent.
      const name = gridName(grid, i++);
      const m = measure(grid, name);
      grids.push({ name: m.name, cols: m.cols, items: m.items });
      m.findings.forEach((f) => findings.push(f));
    }
    return { view: view.id, grids, findings, ok: findings.length === 0 };
  }

  /* ?audit=1 — log one report per workspace render, so the Owner (or a test)
   * gets the answer without opening a console helper by hand. */
  function autoReport() {
    try {
      const res = panelAudit();
      if (!res.view) return;
      if (res.ok) {
        console.info("[layout-audit] " + res.view + ": " + res.grids.length +
          " panel grid(s), no gaps above " + GAP_BUDGET + " px");
      } else {
        console.warn("[layout-audit] " + res.view + ": " + res.findings.length +
          " layout rule violation(s)");
        res.findings.forEach((f) => console.warn("  " + f.rule + " " + f.grid +
          " — " + f.detail));
      }
    } catch (e) {
      console.warn("[layout-audit] failed:", e);
    }
  }

  DIE.panelAudit = panelAudit;
  DIE.panelAuditRules = { GAP_BUDGET, MAX_COLS };

  if (/[?&]audit=1\b/.test(location.search || "")) {
    // renderers are async (charts, tables): measure once the frame settles
    let timer = null;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(autoReport, 1600);
    };
    window.addEventListener("hashchange", schedule);
    schedule();
    // A second, later pass: some panels fill asynchronously (the projection
    // store status needs its query), so report again once they settle.
    setTimeout(autoReport, 5200);
  }
})();
