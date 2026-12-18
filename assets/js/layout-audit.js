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
  const $ = (id) => document.getElementById(id);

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

  /* ------------------------------------------------------- nav hierarchy -- *
   * Chrome navigation rules (session 98). The product bar is the parent and
   * the lens row its child, so the two must agree on identity, the sticky
   * offsets must match the chrome actually on screen, and neither row may push
   * the document sideways at any zoom. Read-only, like panelAudit. */

  const NAV_OFFSET_TOLERANCE = 1;   // px — subpixel rounding only

  function navAudit() {
    const findings = [];
    const bar = document.querySelector('.tab-nav');
    const groups = document.querySelector('.tab-groups');
    const lenses = $('tabLenses');
    if (!bar || !groups) return { findings, ok: true, detail: 'no tab bar' };

    // D54: the active destination can sit in the product strip or on the
    // separated tool rail; its lens row (if any) must still agree with it.
    const active = bar.querySelector('.tab-group[aria-current="page"]');
    // D55: Documentation is a reference utility (no product chip is marked
    // current), but it now keeps the same lens row; its group is the expected
    // one there so N1 still checks the row/group agreement.
    let group = active ? active.dataset.group : null;
    if (!group && lenses && !lenses.hidden && lenses.dataset.group === 'docs' &&
        document.body.dataset.tab === 'data') group = 'docs';

    // N1 — the visible lens row belongs to the active product.
    if (lenses && !lenses.hidden) {
      if (lenses.dataset.group !== group) {
        findings.push({
          rule: 'N1',
          detail: 'lens row is "' + (lenses.dataset.group || 'none') +
            '" but the active product is "' + (group || 'none') + '"',
        });
      }
      // N2 — product chip, band and lens row resolve to one hue.
      const childHue = getComputedStyle(lenses).getPropertyValue('--tg').trim();
      const bandHue = getComputedStyle(bar).getPropertyValue('--tg').trim();
      const parentHue = active
        ? getComputedStyle(active).getPropertyValue('--tg').trim() : '';
      if (active && (childHue !== parentHue || bandHue !== parentHue)) {
        findings.push({
          rule: 'N2',
          detail: 'hue drift: product ' + (parentHue || '(none)') +
            ', band ' + (bandHue || '(none)') +
            ', lens row ' + (childHue || '(none)'),
        });
      }
    }

    // N3 — the sticky offset matches the measured topbar.
    const topbar = document.querySelector('.topbar');
    if (topbar) {
      const z = parseFloat(getComputedStyle(document.documentElement).zoom);
      const zoom = Number.isFinite(z) && z > 0 ? z : 1;
      const real = Math.ceil(topbar.getBoundingClientRect().height / zoom);
      const token = Math.round(parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue('--topbar-h')));
      if (Math.abs(real - token) > NAV_OFFSET_TOLERANCE) {
        findings.push({
          rule: 'N3',
          detail: '--topbar-h is ' + token + 'px but the topbar renders ' + real + 'px',
        });
      }
    }

    // N4 — the bar must not widen the document (zoom / narrow window).
    const docOverflow = document.documentElement.scrollWidth - window.innerWidth;
    if (docOverflow > 1) {
      findings.push({
        rule: 'N4',
        detail: 'the page is ' + docOverflow + 'px wider than the viewport',
      });
    }

    // N5 — the selected lens is scrolled into view, not clipped at the edge.
    const row = lenses && !lenses.hidden ? lenses.querySelector('[role="tablist"]:not([hidden])') : null;
    const chosen = row ? row.querySelector('[aria-selected="true"]') : null;
    if (row && chosen) {
      const r = row.getBoundingClientRect();
      const c = chosen.getBoundingClientRect();
      if (c.left < r.left - 1 || c.right > r.right + 1) {
        findings.push({
          rule: 'N5',
          detail: 'the selected lens is partly outside its scroll strip (' +
            Math.round(c.left - r.left) + 'px from the start)',
        });
      }
    }

    return { findings, ok: findings.length === 0, group };
  }

  DIE.navAudit = navAudit;
  DIE.navAuditRules = { NAV_OFFSET_TOLERANCE };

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
      const nav = navAudit();
      if (!nav.ok) {
        console.warn("[layout-audit] navigation: " + nav.findings.length + " rule violation(s)");
        nav.findings.forEach((f) => console.warn("  " + f.rule + " — " + f.detail));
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
