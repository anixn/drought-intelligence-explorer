/* ===========================================================================
 * layout.js — v3 three-zone shell (D37–D41)
 * ---------------------------------------------------------------------------
 *  One calm shell above the panels (docs/v3/04-layout-rework.md):
 *    · context strip  — the primary selectors for the active view, built from
 *                       the SAME controls (moved by id, never duplicated), so
 *                       filters.js keeps owning state and every handler;
 *    · details drawer — secondary controls, exports and the record receipt
 *                       (right sheet desktop, bottom sheet phone, D40);
 *    · receipt chips  — baseline · districts · gap policy in the topbar, read
 *                       from data/metadata.json at runtime (never typed here);
 *    · indicator proxy— the compact strip select mirrors the sidebar radio
 *                       group both ways (the sidebar list stays the rich view).
 *
 *  Invariants:
 *    - every existing control id, listener and export contract is unchanged;
 *      moving a node never re-binds a handler (same element);
 *    - moving is scoped to the active view and fully restored on leaving it,
 *      so other tabs keep the sidebar controls exactly as before (P2 scope);
 *    - the drawer is focus-trapped, closes on Esc, restores focus to its
 *      trigger, and never holds the only copy of a receipt (R2/R10).
 * =========================================================================== */
(function () {
  "use strict";

  const DIE = (window.DIE = window.DIE || {});
  const $ = (id) => document.getElementById(id);
  const t = (key, vars) =>
    DIE.I18n && DIE.I18n.t ? DIE.I18n.t(key, vars)
      : (vars ? key.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : key);

  const GEO_IDS = ["extentSelect", "stateSelect", "districtSelect"];
  const DRAWER_SELECTOR =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  let inited = false;
  let currentTab = null;
  let moved = [];          // [{ node, parent, next }]
  let stripped = [];       // sidebar sections emptied by a move
  let drawerOpen = false;
  let lastFocus = null;
  // D54: shared epistemic note popover — one open at a time.
  let noteOpen = false;
  let noteTrigger = null;
  let noteSource = null;   // { node, parent, next } of the panel while shown
  let langHome = null;     // D64: desktop slot of #langToggle within .topnav

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  /* ------------------------------------------------------- control moves --- */
  /* D64 · On phones/tablets (<=820 px) the EN | हिंदी pill moves to the extreme
     right of the topbar utilities, after the mode control, Tour/Docs and any
     fullscreen button. Desktop keeps its approved order (mode, language,
     Tour, Docs, fullscreen). The physical move keeps DOM and tab order equal
     to the visual order on both sides of the breakpoint. */
  function syncTopnavOrder() {
    const lang = $("langToggle");
    const nav = lang && lang.closest(".topnav");
    if (!lang || !nav) return;
    if (!langHome) langHome = { parent: lang.parentNode, next: lang.nextSibling };
    if (MOBILE_MQ.matches) {
      if (nav.lastElementChild !== lang) nav.appendChild(lang);
    } else if (lang.parentNode !== langHome.parent || lang.nextSibling !== langHome.next) {
      if (langHome.next && langHome.next.parentNode === langHome.parent) {
        langHome.parent.insertBefore(lang, langHome.next);
      } else {
        langHome.parent.appendChild(lang);
      }
    }
  }

  function moveNodes(nodes, target) {
    if (!target) return;
    nodes.forEach((node) => {
      if (!node || !node.parentNode) return;
      moved.push({ node: node, parent: node.parentNode, next: node.nextSibling });
      target.appendChild(node);
    });
  }

  function markStripped(sections) {
    sections.forEach((sec) => {
      if (sec && stripped.indexOf(sec) === -1) {
        stripped.push(sec);
        sec.classList.add("is-stripped");
      }
    });
  }

  function restoreAll() {
    for (let i = moved.length - 1; i >= 0; i--) {
      const m = moved[i];
      try {
        if (m.next && m.next.parentNode === m.parent) m.parent.insertBefore(m.node, m.next);
        else m.parent.appendChild(m.node);
      } catch (e) { /* node tree changed unexpectedly: leave it in place */ }
    }
    moved = [];
    stripped.forEach((sec) => sec.classList.remove("is-stripped"));
    stripped = [];
  }

  /* --------------------------------------------------- indicator proxy ----- */
  function syncIndicatorProxy() {
    const sel = $("stripIndicatorSelect");
    const st = DIE.state;
    if (!sel || !st) return;
    if (sel.value !== String(st.indicator)) sel.value = String(st.indicator);
  }

  function buildIndicatorProxy() {
    const sel = $("stripIndicatorSelect");
    if (!sel || sel.options.length) return;
    const list = (DIE.meta && DIE.meta.indicators) || [];
    // Family optgroups replace the retired sidebar radio list (D43); the
    // labels are chrome keys translated by i18n.js through the observer.
    const famLabel = { spi: "Meteorological", spei: "Water balance", land: "Land surface" };
    ["spi", "spei", "land"].forEach((fam) => {
      const items = list.filter((ind) => ind.family === fam);
      if (!items.length) return;
      const grp = document.createElement("optgroup");
      grp.label = famLabel[fam];
      items.forEach((ind) => {
        const o = document.createElement("option");
        o.value = ind.id;
        o.textContent = ind.label + " · " + ind.units;
        grp.appendChild(o);
      });
      sel.appendChild(grp);
    });
    sel.addEventListener("change", () => {
      const id = sel.value;
      const radio = document.querySelector('#indicatorList input[name="indicator"][value="' + id + '"]');
      if (radio) {
        radio.checked = true;
        // Goes through filters.js' existing delegated handler (indicatorList
        // change): remembers the month and loads the indicator dataset.
        radio.dispatchEvent(new Event("change", { bubbles: true }));
      } else if (DIE.Filters) {
        DIE.Filters.set({ indicator: id });
      }
    });
  }

  /* ---------------------------------------------------------- receipt ------ */
  function metaBaseline() {
    const m = /(\d{4})\s*[-–]\s*(\d{4})/.exec((DIE.meta && DIE.meta.reference_period) || "");
    return m ? m[1] + "–" + m[2] : "—";
  }
  function metaNumber(re) {
    const m = re.exec((DIE.meta && DIE.meta.spatial_units) || "");
    return m ? m[1] : null;
  }
  function sourceFor(ind) {
    const id = (ind && ind.id) || "";
    if (/^spi_/.test(id)) return t("CHIRPS v2.0 precipitation");
    if (/^spei_/.test(id)) return t("CHIRPS v2.0 + ERA5-Land PET");
    if (/^soil_moisture/.test(id)) return t("ERA5-Land 0–100 cm soil water");
    if (/^vci/.test(id)) return t("MODIS MOD13A3 NDVI");
    return t("Gridded multi-source product");
  }

  function renderReceipt() {
    const meta = DIE.meta;
    if (!meta) return;
    const baseline = metaBaseline();
    const nDist = metaNumber(/(\d+)\s+units/);
    const nStates = metaNumber(/(\d+)\s+states/);
    const period = meta.period || {};
    const span = period.start && period.end ? period.start + " – " + period.end : "—";
    const ind = DIE.indicatorById && DIE.state ? DIE.indicatorById.get(DIE.state.indicator) : null;

    const chipBase = $("chipBaseline");
    if (chipBase) {
      chipBase.textContent = t("Baseline {span}", { span: baseline });
      chipBase.title = t("Reference period") + ": " + (meta.reference_period || "—");
    }
    const chipN = $("chipDistricts");
    if (chipN) {
      chipN.textContent = nDist ? t("{n} districts", { n: nDist }) : "—";
      chipN.title = meta.spatial_units || "";
    }
    const chipG = $("chipGaps");
    if (chipG) {
      chipG.textContent = t("Gaps shown");
      chipG.title = t("Missing values are never imputed; gaps are shown and counted.");
    }

    const dl = $("receiptList");
    if (dl) {
      const rows = [
        [t("Source"), sourceFor(ind)],
        [t("Era"), t("Era B · gridded multi-source product")],
        [t("Indicator"), ind ? ind.label + " · " + ind.units : "—"],
        [t("Window"), span],
        [t("Baseline"), baseline],
        [t("Coverage"), nDist
          ? t("{n} districts · {s} states/UTs", { n: nDist, s: nStates || "—" })
          : "—"],
        [t("Gaps"), t("Not imputed; shown and counted")],
      ];
      dl.innerHTML = rows.map((r) =>
        '<div class="receipt-row"><dt>' + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>"
      ).join("");
    }
  }

  /* ----------------------------------------------------------- footer ------ */
  /* Phones/tablets (<=820 px): the app footer shrinks to one info icon that opens the
   * compact footer panel as a bottom sheet (backdrop, Esc, focus return). */
  function wireFooter() {
    const foot = $("appFooter");
    const btn = $("footerInfoBtn");
    const close = $("footerClose");
    const back = $("footerBackdrop");
    if (!foot || !btn) return;
    const mq = window.matchMedia("(max-width: 820px)");
    const setOpen = (open) => {
      if (open && !mq.matches) return;
      foot.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", String(open));
      if (back) back.hidden = !open;
      document.body.classList.toggle("footer-open", open);
      if (open && close) close.focus();
      else if (!open) btn.focus();
    };
    btn.addEventListener("click", () => setOpen(!foot.classList.contains("is-open")));
    if (close) close.addEventListener("click", () => setOpen(false));
    if (back) back.addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && foot.classList.contains("is-open")) {
        e.preventDefault();
        closeDrawer(false);
        setOpen(false);
      }
    });
    window.addEventListener("resize", () => {
      if (!mq.matches && foot.classList.contains("is-open")) setOpen(false);
    });
  }

  /* Hero read-me (D50): small icon beside the full-screen control opens the
   * complete "How to read it" + provenance as a popover (desktop) or bottom
   * sheet (phones); only the highlighted one-line gist stays inline. */
  function wireHeroRead() {
    const btn = $("heroReadBtn");
    const panel = $("heroReadPanel");
    const close = $("heroReadClose");
    const back = $("heroReadBackdrop");
    if (!btn || !panel) return;
    const mq = window.matchMedia("(max-width: 820px)");
    const setOpen = (open) => {
      panel.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      const sheet = mq.matches;
      if (back) back.hidden = !(open && sheet);
      document.body.classList.toggle("hero-read-open", open && sheet);
      panel.setAttribute("aria-modal", open && sheet ? "true" : "false");
      if (open && close) close.focus();
      else if (!open) btn.focus();
    };
    btn.addEventListener("click", () => setOpen(panel.hidden));
    if (close) close.addEventListener("click", () => setOpen(false));
    if (back) back.addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !panel.hidden) {
        e.preventDefault();
        setOpen(false);
      }
    });
    document.addEventListener("pointerdown", (e) => {
      if (panel.hidden || mq.matches) return;
      if (panel.contains(e.target) || btn.contains(e.target)) return;
      setOpen(false);
    });
    window.addEventListener("resize", () => {
      if (!mq.matches && !panel.hidden && back) back.hidden = true;
    });
  }

  /* ----------------------------------------------------------- drawer ------ */
  /* D40/D42: desktop = anchored popover card under the strip trigger (not a
   * full-height second sidebar); phones/tablets <=820 px = modal bottom sheet with the
   * backdrop, scroll lock, inert background and focus trap. Both close on Esc
   * and return focus to the trigger; the popover also closes on outside click
   * or when its trigger scrolls out of view. */
  const SHEET_MQ = window.matchMedia("(max-width: 820px)");

  function focusables(root) {
    if (!root) return [];
    return Array.prototype.slice.call(root.querySelectorAll(DRAWER_SELECTOR))
      .filter((el) => el.offsetParent !== null && !el.hidden);
  }

  function placePopover() {
    const drawer = $("detailsDrawer");
    const trigger = $("drawerToggle");
    if (!drawer || !trigger || SHEET_MQ.matches) return;
    const r = trigger.getBoundingClientRect();
    const right = Math.max(12, Math.round(window.innerWidth - r.right));
    const top = Math.max(8, Math.round(r.bottom + 8));
    drawer.style.top = top + "px";
    drawer.style.right = right + "px";
    // A popover card, not a full-height column: cap its height and let the
    // body scroll inside it.
    drawer.style.maxHeight = Math.max(220, Math.min(560, Math.round(window.innerHeight - top - 12))) + "px";
  }

  function openDrawer() {
    const drawer = $("detailsDrawer");
    const back = $("drawerBackdrop");
    const trigger = $("drawerToggle");
    if (!drawer || drawerOpen) return;
    const sheet = SHEET_MQ.matches;
    lastFocus = trigger || document.activeElement;
    drawer.hidden = false;
    if (sheet) {
      drawer.style.top = "";
      drawer.style.right = "";
      drawer.style.maxHeight = "";
      if (back) back.hidden = false;
      document.body.classList.add("drawer-open");
      setBackgroundInert(true);
      drawer.setAttribute("aria-modal", "true");
    } else {
      drawer.setAttribute("aria-modal", "false");
      placePopover();
    }
    if (trigger) trigger.setAttribute("aria-expanded", "true");
    drawerOpen = true;
    updateDrawerCount();
    const f = focusables(drawer);
    (f[0] || drawer).focus();
    if (DIE.Telemetry && DIE.Telemetry.track) {
      try { DIE.Telemetry.track("details_drawer", { open: true, tab: currentTab, mode: sheet ? "sheet" : "popover" }); } catch (e) {}
    }
  }

  function closeDrawer(refocus) {
    if (!drawerOpen) return;
    const drawer = $("detailsDrawer");
    const back = $("drawerBackdrop");
    const trigger = $("drawerToggle");
    const sheet = SHEET_MQ.matches;
    if (drawer) drawer.hidden = true;
    if (back) back.hidden = true;
    document.body.classList.remove("drawer-open");
    setBackgroundInert(false);
    if (trigger) trigger.setAttribute("aria-expanded", "false");
    drawerOpen = false;
    if (DIE.Telemetry && DIE.Telemetry.track) {
      try { DIE.Telemetry.track("details_drawer", { open: false, tab: currentTab, mode: sheet ? "sheet" : "popover" }); } catch (e) {}
    }
    const back_to = lastFocus;
    lastFocus = null;
    if (refocus !== false && back_to && back_to.focus && back_to.offsetParent !== null) {
      back_to.focus();
    }
  }

  function setBackgroundInert(on) {
    ["topbar", "layout"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      if (on) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    });
  }

  /* ------------------------------------------- drawer filter count (D54) --- */
  /* Counts the non-default analysis choices currently held inside the drawer
   * (what the trigger opens). Display toggles/exports are presentation, not
   * filters; the indicator is preserved by reset and not counted. On phones
   * the primary strip lives in the sheet, so its choices count too. */
  function yearBounds() {
    const ds = DIE.datasets && DIE.datasets.get && DIE.datasets.get(DIE.state.indicator);
    const p = (DIE.meta && DIE.meta.period) || {};
    const yMin = ds && ds.availableFrom ? +String(ds.availableFrom).slice(0, 4) : +String(p.start || "1981").slice(0, 4);
    const yMax = ds && ds.availableTo ? +String(ds.availableTo).slice(0, 4) : +String(p.end || "2025").slice(0, 4);
    return { yMin: yMin, yMax: yMax };
  }

  function drawerFilterCount() {
    const drawer = $("detailsDrawer");
    const st = DIE.state;
    if (!drawer || !st) return 0;
    const inside = (el) => !!(el && drawer.contains(el));
    let n = 0;
    // Geography (inside the sheet on phones): one choice even when a district
    // selection fills extent + state + district together.
    const ext = $("extentSelect"), stateSel = $("stateSelect"), distSel = $("districtSelect");
    if ((ext && inside(ext) && ext.value !== "india") ||
        (stateSel && inside(stateSel) && st.stateId) ||
        (distSel && inside(distSel) && st.districtId)) n++;
    // Shared analysis period (Overview popover; phones all tabs)
    const from = $("fromYearSelect"), to = $("toYearSelect"), season = $("seasonSelect");
    if (inside(from) || inside(to) || inside(season)) {
      const b = yearBounds();
      if (inside(from) && +st.period.from !== b.yMin) n++;
      if (inside(to) && +st.period.to !== b.yMax) n++;
      if (inside(season) && st.period.season !== "all") n++;
    }
    // Observation month = one choice when it differs from the reading default
    const yearSel = $("yearSelect"), monthSel = $("monthSelect");
    if (inside(yearSel) || inside(monthSel)) {
      const ds = DIE.datasets && DIE.datasets.get && DIE.datasets.get(st.indicator);
      if (ds && DIE.Filters && DIE.Filters.defaultDateIdx &&
          st.dateIdx !== DIE.Filters.defaultDateIdx(ds)) n++;
    }
    // Event definition
    const minDur = $("evtMinDur"), thr = $("evtThreshold");
    if (inside(minDur) && minDur.value !== "3") n++;
    if (inside(thr) && thr.value !== "default") n++;
    // Projections: scenario radio group (counts once) + custom window years
    const projSc = document.querySelector('input[name="projScenario"]:checked');
    if (projSc && inside(projSc) && projSc.value !== "ssp245") n++;
    const pFrom = $("projFromYear"), pTo = $("projToYear");
    const pWrap = pFrom && pFrom.closest("#projCustomYears");
    if (inside(pFrom) && inside(pTo) && pWrap && !pWrap.hidden) {
      if (+pFrom.value !== 2026 || +pTo.value !== 2040) n++;
    }
    // Summary: scenario radio group
    const sumSc = document.querySelector('input[name="sumScenario"]:checked');
    if (sumSc && inside(sumSc) && sumSc.value !== "ssp245") n++;
    // Display choices inside the open Overview drawer count as non-default
    // options too (renderControls/Reset restore them from DEFAULTS()).
    const dispSec = $("drawerSecDisplay");
    if (dispSec && !dispSec.hidden) {
      const cm = $("colourMode"), bm = $("basemapSelect");
      if (inside(cm) && cm.value !== "classes") n++;
      if (inside(bm) && bm.value !== "plain") n++;
      [["tgDistricts", true], ["tgStates", true], ["tgOutline", true], ["tgLabels", false]]
        .forEach((pair) => {
          const el = $(pair[0]);
          if (el && inside(el) && el.checked !== pair[1]) n++;
        });
      const trend = $("tsTrendChk");
      if (trend && inside(trend) && trend.checked) n++;
    }
    return n;
  }

  function updateDrawerCount() {
    const btn = $("drawerToggle");
    if (!btn) return;
    const cnt = drawerFilterCount();
    const badge = $("drawerCount");
    if (badge) {
      badge.hidden = cnt === 0;
      badge.textContent = cnt ? String(cnt) : "";
    }
    btn.classList.toggle("has-count", cnt > 0);
    const base = t("More filters & export");
    const label = cnt ? t("{label} · {n} active filters", { label: base, n: cnt }) : base;
    if (btn.getAttribute("aria-label") !== label) btn.setAttribute("aria-label", label);
    if (btn.getAttribute("title") !== label) btn.setAttribute("title", label);
  }

  /** One-click Reset inside the popover: the canonical shared reset plus the
   *  tab-local filter controls the popover holds (event definition, projection
   *  scenario + custom years, summary scenario), through their own handlers. */
  function resetDrawerFilters() {
    const drawer = $("detailsDrawer");
    if (!drawer) return;
    const inside = (el) => !!(el && drawer.contains(el));
    const minDur = $("evtMinDur"), thr = $("evtThreshold");
    if (inside(minDur) || inside(thr)) {
      if (minDur) minDur.value = "3";
      if (thr) thr.value = "default";
      if (minDur) minDur.dispatchEvent(new Event("change", { bubbles: true }));
      else if (thr) thr.dispatchEvent(new Event("change", { bubbles: true }));
    }
    const projSc = document.querySelector('input[name="projScenario"][value="ssp245"]');
    if (projSc && inside(projSc) && !projSc.checked) {
      projSc.checked = true;
      projSc.dispatchEvent(new Event("change", { bubbles: true }));
    }
    const pFrom = $("projFromYear"), pTo = $("projToYear");
    if (inside(pFrom) && inside(pTo) && (pFrom.value !== "2026" || pTo.value !== "2040")) {
      pFrom.value = "2026";
      pTo.value = "2040";
      pFrom.dispatchEvent(new Event("change", { bubbles: true }));
    }
    const sumSc = document.querySelector('input[name="sumScenario"][value="ssp245"]');
    if (sumSc && inside(sumSc) && !sumSc.checked) {
      sumSc.checked = true;
      sumSc.dispatchEvent(new Event("change", { bubbles: true }));
    }
    const trend = $("tsTrendChk");
    if (inside(trend) && trend.checked) {
      trend.checked = false;
      trend.dispatchEvent(new Event("change", { bubbles: true }));
    }
    // The canonical shared reset also restores map display defaults (colour
    // mode, basemap, layer switches) and re-renders every control value.
    if (DIE.Filters && DIE.Filters.reset) DIE.Filters.reset();
    updateDrawerCount();
  }

  function wireDrawer() {
    const trigger = $("drawerToggle");
    const close = $("drawerClose");
    const back = $("drawerBackdrop");
    const reset = $("drawerResetBtn");
    if (trigger) {
      trigger.addEventListener("click", () => {
        if (drawerOpen) closeDrawer();
        else openDrawer();
      });
    }
    if (close) close.addEventListener("click", () => closeDrawer());
    if (back) back.addEventListener("click", () => closeDrawer());
    if (reset) reset.addEventListener("click", resetDrawerFilters);
    const drawer = $("detailsDrawer");
    if (drawer) {
      drawer.addEventListener("change", updateDrawerCount);
      drawer.addEventListener("input", updateDrawerCount);
    }

    // Desktop popover: a click anywhere outside dismisses it (the phone sheet
    // uses the backdrop instead).
    document.addEventListener("pointerdown", (e) => {
      if (!drawerOpen || SHEET_MQ.matches) return;
      const drawer = $("detailsDrawer");
      const trig = $("drawerToggle");
      if (drawer && drawer.contains(e.target)) return;
      if (trig && trig.contains(e.target)) return;
      closeDrawer(false);
    });

    const reposition = () => {
      if (!drawerOpen || SHEET_MQ.matches) return;
      const trig = $("drawerToggle");
      if (!trig) return;
      const r = trig.getBoundingClientRect();
      if (r.bottom < 4 || r.top > window.innerHeight - 4) {
        closeDrawer(false);
        return;
      }
      placePopover();
    };
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, { passive: true });

    document.addEventListener("keydown", (e) => {
      if (!drawerOpen) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeDrawer();
        return;
      }
      // Modal focus trap applies to the phone bottom sheet only; the desktop
      // popover is non-modal (Esc / outside click close it).
      if (e.key !== "Tab" || !SHEET_MQ.matches) return;
      const drawer = $("detailsDrawer");
      const f = focusables(drawer);
      if (!f.length) {
        e.preventDefault();
        return;
      }
      const first = f[0];
      const last = f[f.length - 1];
      const inside = drawer.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  /* ------------------------------------------------- epistemic note popover --- */
  /* D54: pills beside a panel title open the original caveat/reading panel
   * (or Engine status) in one shared popover. The node is moved, never
   * cloned, so its ids, listeners and async writers keep working; closing
   * returns it hidden to its origin. Esc, outside click and the close button
   * dismiss; focus returns to the pill. */
  function placeNote() {
    const pop = $("notePop");
    if (!pop || !noteOpen) return;
    if (SHEET_MQ.matches) {
      pop.style.left = "";
      pop.style.right = "";
      pop.style.top = "";
      pop.style.maxHeight = "";
      return;
    }
    const trig = noteTrigger;
    if (!trig) return;
    const r = trig.getBoundingClientRect();
    const w = Math.min(430, window.innerWidth - 24);
    const left = Math.max(12, Math.min(r.left, window.innerWidth - 12 - w));
    const popH = Math.min(pop.scrollHeight || 300, 560);
    let top = r.bottom + 8;
    if (top + Math.min(popH, 260) > window.innerHeight - 12 &&
        r.top - 8 - Math.min(popH, 400) >= 8) {
      top = r.top - 8 - Math.min(popH, 400);
    }
    top = Math.max(8, top);
    pop.style.left = Math.round(left) + "px";
    pop.style.right = "auto";
    pop.style.top = Math.round(top) + "px";
    pop.style.maxHeight = Math.max(180, Math.min(560, window.innerHeight - top - 12)) + "px";
  }

  function openNote(panelId, trigger) {
    const pop = $("notePop");
    const body = $("notePopBody");
    const panel = $(panelId);
    if (!pop || !body || !panel) return;
    if (noteOpen) closeNote(false);
    noteSource = { node: panel, parent: panel.parentNode, next: panel.nextSibling };
    noteTrigger = trigger || null;
    body.appendChild(panel);
    panel.hidden = false;
    pop.hidden = false;
    noteOpen = true;
    if (noteTrigger) noteTrigger.setAttribute("aria-expanded", "true");
    const heading = panel.querySelector(".panel-title");
    if (heading) {
      const hid = heading.id || (panel.id + "Heading");
      heading.id = hid;
      pop.setAttribute("aria-labelledby", hid);
    }
    placeNote();
    const close = $("notePopClose");
    if (close) close.focus();
    if (DIE.Telemetry && DIE.Telemetry.track) {
      try { DIE.Telemetry.track("note_popover", { panel: panelId, tab: currentTab, open: true }); } catch (e) {}
    }
  }

  function closeNote(refocus) {
    if (!noteOpen) return;
    const pop = $("notePop");
    const src = noteSource;
    const trig = noteTrigger;
    if (src && src.node) {
      try {
        src.node.hidden = true;
        if (src.next && src.next.parentNode === src.parent) src.parent.insertBefore(src.node, src.next);
        else if (src.parent) src.parent.appendChild(src.node);
      } catch (e) { /* ignore */ }
    }
    if (pop) pop.hidden = true;
    noteOpen = false;
    noteSource = null;
    noteTrigger = null;
    if (trig) trig.setAttribute("aria-expanded", "false");
    if (refocus !== false && trig && trig.focus && trig.offsetParent !== null) trig.focus();
    if (DIE.Telemetry && DIE.Telemetry.track) {
      try { DIE.Telemetry.track("note_popover", { tab: currentTab, open: false }); } catch (e) {}
    }
  }

  function wireNotes() {
    document.querySelectorAll("[data-note]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const panelId = btn.getAttribute("data-note");
        if (!panelId) return;
        if (noteOpen && noteTrigger === btn) closeNote();
        else openNote(panelId, btn);
      });
    });
    const close = $("notePopClose");
    if (close) close.addEventListener("click", () => closeNote());
    document.addEventListener("keydown", (e) => {
      if (!noteOpen || e.key !== "Escape") return;
      e.preventDefault();
      closeNote();
    });
    document.addEventListener("pointerdown", (e) => {
      if (!noteOpen) return;
      const pop = $("notePop");
      if (pop && pop.contains(e.target)) return;
      if (e.target && e.target.closest && e.target.closest("[data-note]")) return;
      closeNote(false);
    });
    const reposition = () => {
      if (!noteOpen) return;
      if (SHEET_MQ.matches) { placeNote(); return; }
      const trig = noteTrigger;
      if (!trig) return;
      const r = trig.getBoundingClientRect();
      if (r.bottom < 4 || r.top > window.innerHeight - 4) { closeNote(false); return; }
      placeNote();
    };
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, { passive: true });
  }

  /* ------------------------------------------------------------- public ---- */
  function init() {
    if (inited) return;
    inited = true;
    // The strip hides the long inline labels for geography, so name the
    // selects directly (translated chrome keys; the sidebar labels remain
    // for the other tabs).
    // English keys only: i18n.js translates these attributes in Hindi (and
    // restores them on switching back), so no stale language can stick.
    const geoNames = {
      extentSelect: "Geographic extent",
      stateSelect: "State / UT",
      districtSelect: "District",
    };
    Object.keys(geoNames).forEach((id) => {
      const el = $(id);
      if (!el) return;
      if (!el.getAttribute("aria-label")) el.setAttribute("aria-label", geoNames[id]);
      if (!el.getAttribute("title")) el.setAttribute("title", geoNames[id]);
    });
    [
      ["stripIndicatorSelect", "Drought indicator"],
      ["yearSelect", "Observation year"],
      ["monthSelect", "Observation month"],
      ["fromYearSelect", "From year"],
      ["toYearSelect", "To year"],
      ["seasonSelect", "Season"],
      ["propIndA", "Indicator A"],
      ["propIndB", "Indicator B"],
      ["projVariable", "Indicator and timescale"],
      ["projStatistic", "Ensemble statistic"],
      ["projWindow", "Time window"],
      ["projGeography", "Geography"],
      ["sumVariable", "Indicator and timescale"],
      ["sumWindow", "Future window"],
      ["sumMetric", "Map statistic"],
      ["atlasVariable", "Atlas timescale"],
      ["atlasMonth", "Month"],
      ["cvVariable", "Cross-validated timescale"],
      ["cvMetric", "Map statistic"],
    ].forEach((pair) => {
      const el = $(pair[0]);
      if (!el) return;
      if (!el.getAttribute("aria-label")) el.setAttribute("aria-label", pair[1]);
      if (!el.getAttribute("title")) el.setAttribute("title", pair[1]);
    });
    wireStageTabs();
    wireFooter();
    wireHeroRead();
    let lastMobile = MOBILE_MQ.matches;
    // Keep the active lens visible when the header narrows (desktop → tablet/
    // phone resize): the lens strip scrolls, so the chosen tab can otherwise
    // sit off-screen after a breakpoint change (navAudit N5).
    const centreActiveLens = () => {
      const row = document.querySelector('#tabLenses [role="tablist"]:not([hidden])');
      const chosen = row && row.querySelector('[aria-selected="true"]');
      if (!row || !chosen) return;
      const rr = row.getBoundingClientRect();
      const cr = chosen.getBoundingClientRect();
      if (cr.left < rr.left || cr.right > rr.right) {
        row.scrollLeft += (cr.left - rr.left) - (rr.width - cr.width) / 2;
      }
    };
    const onMobileChange = () => {
      lastMobile = MOBILE_MQ.matches;
      closeDrawer(false);
      sync(currentTab);
      requestAnimationFrame(centreActiveLens);
    };
    // The media-query change event is the primary trigger; the resize
    // listener is the safety net for engines/emulation that only update
    // matches on the next frame (never leave a half-adapted tablet state).
    const watchBreakpoint = () => {
      if (MOBILE_MQ.matches === lastMobile) return;
      onMobileChange();
    };
    if (MOBILE_MQ.addEventListener) MOBILE_MQ.addEventListener("change", watchBreakpoint);
    else if (MOBILE_MQ.addListener) MOBILE_MQ.addListener(watchBreakpoint);
    window.addEventListener("resize", watchBreakpoint);
    buildIndicatorProxy();
    syncIndicatorProxy();
    wireDrawer();
    wireNotes();
    renderReceipt();

    if (DIE.bus && DIE.bus.on) {
      DIE.bus.on("state", (payload) => {
        syncIndicatorProxy();
        updateDrawerCount();
        const changed = (payload && payload.changed) || [];
        if (changed.indexOf("indicator") !== -1) renderReceipt();
      });
      DIE.bus.on("dataset:loaded", () => {
        syncIndicatorProxy();
        updateDrawerCount();
        renderReceipt();
      });
    }
    document.addEventListener("die:lang", () => {
      renderReceipt();
      updateDrawerCount();
    });
    syncTopnavOrder();
    updateDrawerCount();
  }

  /* Per-view shell moves (P3): the four Record lenses share geography + the
   indicator select (or the propagation pair) + the analysis period on the
   strip; secondary Event-definition controls move into the popover. */
  const RECORD_TABS = { overview: 1, historical: 1, events: 1, propagation: 1, district: 1 };
  // D54: data/analysis products only. Utility tools (Engine Lab) are a
  // separate group so the product bar never presents them as peer eras.
  const ERA_TABS = { projections: 1, summary: 1, atlas: 1, crossval: 1 };
  const TOOL_TABS = { engine: 1 };
  const SHELL_TABS = Object.assign({}, RECORD_TABS, ERA_TABS, TOOL_TABS);
  const MOBILE_MQ = window.matchMedia("(max-width: 820px)");
  // D61 · Phones/tablets keep one essential primary selector on the strip and
  // move the rest of the primary filters into the Filters + sheet. The choice
  // is the view's main measure/variable so the strip says what is on screen:
  // the record tabs show the drought/indicator measure (Propagation shows the
  // lead indicator), era products show their variable/timescale selector.
  const MOBILE_ESSENTIAL = {
    overview: "stripIndicatorSelect",
    historical: "stripIndicatorSelect",
    events: "stripIndicatorSelect",
    propagation: "propIndA",
    district: "stripIndicatorSelect",
    projections: "projVariable",
    summary: "sumVariable",
    atlas: "atlasVariable",
    crossval: "cvVariable",
  };

  function moveGeoToStrip() {
    const geoSlot = $("stripGeoSlot");
    if (!geoSlot) return;
    const geoFields = GEO_IDS.map((id) => $(id))
      .map((sel) => (sel ? sel.closest(".field") : null))
      .filter(Boolean);
    const owners = geoFields.map((f) => f.closest(".side-sec"));
    moveNodes(geoFields, geoSlot);
    markStripped(owners);
  }

  function periodNodes() {
    const from = $("fromYearSelect");
    const to = $("toYearSelect");
    const season = $("seasonSelect");
    const nodes = [];
    const row = from && from.closest(".field-row");
    if (row) {
      nodes.push(row);
    } else {
      const a = from && from.closest(".field");
      const b = to && to.closest(".field");
      if (a) nodes.push(a);
      if (b) nodes.push(b);
    }
    const s = season && season.closest(".field");
    if (s) nodes.push(s);
    return nodes;
  }

  function toggleDrawerSections(tabId) {
    const disp = $("drawerSecDisplay");
    if (disp) disp.hidden = tabId !== "overview";
    const exp = $("drawerSecExport");
    if (exp) exp.hidden = tabId !== "overview";
    const per = $("drawerSecPeriod");
    if (per) per.hidden = true;
    const evt = $("drawerSecEvent");
    if (evt) evt.hidden = true;
    const view = $("drawerSecView");
    if (view) view.hidden = true;
    const opts = $("drawerSecViewOpts");
    if (opts) opts.hidden = true;
  }

  function wireStageTabs() {
    document.querySelectorAll("[data-stage-map]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.dataset.stageMap;
        const group = btn.closest(".stage-subtabs");
        if (group) {
          group.querySelectorAll("[data-stage-map]").forEach((b) => {
            b.setAttribute("aria-pressed", String(b === btn));
          });
        }
        ["durPanel", "sevPanel"].forEach((id) => {
          const p = $(id);
          if (p) p.hidden = id !== targetId;
        });
        setTimeout(() => {
          const mapId = targetId === "sevPanel" ? "sevMap" : "durMap";
          if (DIE.MapView && DIE.MapView[mapId] && DIE.MapView[mapId].invalidateSize) {
            DIE.MapView[mapId].invalidateSize();
          }
        }, 60);
      });
    });
  }

  /** Apply the per-view control moves; call on every tab entry and mode change. */
  function sync(tabId) {
    if (!inited) return;
    const changed = tabId && tabId !== currentTab;
    currentTab = tabId || currentTab;
    closeNote(false);
    restoreAll();
    updateTabHint(currentTab);
    toggleDrawerSections(tabId);

    if (SHELL_TABS[tabId]) {
      if (RECORD_TABS[tabId]) moveGeoToStrip();
      const nodes = RECORD_TABS[tabId] && tabId !== "district" ? periodNodes() : [];
      if (tabId === "overview") {
        const perSlot = $("drawerPeriodSlot");
        if (perSlot && nodes.length) {
          const owners = nodes.map((n) => n.closest(".side-sec"));
          moveNodes(nodes, perSlot);
          markStripped(owners);
          const secP = $("drawerSecPeriod");
          if (secP) secP.hidden = false;
        }
      } else {
        const perSlot = $("stripPeriodSlot");
        if (perSlot && nodes.length) {
          const owners = nodes.map((n) => n.closest(".side-sec"));
          moveNodes(nodes, perSlot);
          markStripped(owners);
        }
      }
      if (tabId === "historical") {
        const viewSlot = $("drawerViewSlot");
        const seg = document.querySelector("#trendPanel .panel-actions .seg");
        if (viewSlot && seg) {
          moveNodes([seg], viewSlot);
          const secV = $("drawerSecView");
          if (secV) secV.hidden = false;
        }
      }
      if (tabId === "district") {
        // District keeps geography + indicator + year/month on the strip.
      }
      if (ERA_TABS[tabId] || TOOL_TABS[tabId]) {
        // D48 · era products: primary selects on the strip, secondary
        // controls (scenario, custom years) in the popover's View options.
        const viewSlot = $("stripViewSlot");
        const ids = {
          projections: ["projGeography", "projVariable", "projWindow", "projStatistic"],
          summary: ["sumVariable", "sumWindow", "sumMetric"],
          atlas: ["atlasVariable", "atlasMonth"],
          crossval: ["cvVariable", "cvMetric"],
        }[tabId] || [];
        if (viewSlot) {
          ids.forEach((id) => {
            const el = $(id);
            const field = el && el.closest(".proj-field");
            if (field) moveNodes([field], viewSlot);
          });
        }
        const optSlot = $("drawerViewOptsSlot");
        const opts = [];
        if (tabId === "projections") {
          const sc = document.querySelector("#projControlPanel .proj-scenario");
          const cy = document.getElementById("projCustomYears");
          if (sc) opts.push(sc);
          if (cy) opts.push(cy);
          // Store status, selection check and known limits stay on the canvas
          // as the inline amber pill group (#projMetaPanel, D54 step 3); View
          // options holds only the secondary analysis choices (scenario, years).
          const ctrl = $("projControlPanel");
          const wrap = ctrl && ctrl.closest(".panel-grid");
          markStripped([ctrl, wrap]);
        } else if (tabId === "summary") {
          const sc = document.querySelector("#sumControlPanel .proj-scenario");
          if (sc) opts.push(sc);
          markStripped([$("sumControlPanel")]);
        } else if (tabId === "atlas") {
          const share = document.querySelector("#atlasControlPanel [data-share]");
          const shareField = share && share.closest(".proj-field");
          if (shareField) opts.push(shareField);
        } else if (tabId === "crossval") {
          markStripped([$("cvControlPanel")]);
        } else if (tabId === "engine") {
          // D54: Engine status lives in the note popover and the Catalog
          // stays inline; View options only carries view/display choices.
        }
        if (optSlot && opts.length) {
          moveNodes(opts, optSlot);
          const secOpts = $("drawerSecViewOpts");
          if (secOpts) secOpts.hidden = false;
        }
      }
      if (tabId === "events") {
        const evtSlot = $("drawerEventSlot");
        if (evtSlot) {
          const a = $("evtMinDur") && $("evtMinDur").closest(".map-ctl");
          const b = $("evtThreshold") && $("evtThreshold").closest(".map-ctl");
          const evNodes = [a, b].filter(Boolean);
          moveNodes(evNodes, evtSlot);
          const strip = $("evtStrip");
          if (strip) markStripped([strip]);
          const secEvt = $("drawerSecEvent");
          if (secEvt) secEvt.hidden = evNodes.length === 0;
        }
      }
    }

    /* Mobile/tablet (<=820 px): one-row ribbon (D61). The view's essential
       selector stays on the strip, quick actions move into the sheet's quick
       row, and every other primary filter stacks inside the Filters + sheet.
       The strip is never two rows and still names what is on screen. */
    const ctxStrip = $("contextStrip");
    if (ctxStrip) ctxStrip.classList.remove("no-mobile-essential");
    const prim = $("stripPrimary");
    if (prim) {
      Array.prototype.forEach.call(
        prim.querySelectorAll(".mobile-group-empty"),
        (g) => g.classList.remove("mobile-group-empty")
      );
    }
    const qRow = $("drawerQuickRow");
    if (qRow) qRow.hidden = true;
    const fSec = $("drawerSecFilters");
    if (fSec) fSec.hidden = true;
    if (MOBILE_MQ.matches) {
      if (qRow) {
        const qBtns = Array.prototype.slice.call(document.querySelectorAll(".strip-quick"));
        if (qBtns.length) {
          moveNodes(qBtns, qRow);
          qRow.hidden = false;
        }
      }
      const fSlot = $("drawerFilterSlot");
      const essId = MOBILE_ESSENTIAL[tabId || currentTab];
      const essSel = essId ? $(essId) : null;
      const essWrap = essSel
        ? (essSel.closest(".field, .map-ctl, .proj-field") || essSel)
        : null;
      const essVisible = !!(essWrap && essWrap.offsetParent !== null);
      if (fSlot && prim && fSec) {
        // Collect visible primary control wrappers in DOM order. Each wrapper
        // is moved intact so the drawer's form styles and handlers still apply;
        // the control's own ancestor groups stay in place (now emptied).
        const WRAP = ".field, .field-row, .map-ctl, .proj-field, .proj-scenario";
        const toMove = [];
        const collect = (node) => {
          if (!node || node.nodeType !== 1) return;
          if (node === essWrap) return;
          if (node.offsetParent === null) return;
          if (node.matches(WRAP)) {
            if (node.contains(essWrap)) Array.prototype.forEach.call(node.children, collect);
            else toMove.push(node);
            return;
          }
          Array.prototype.forEach.call(node.children, collect);
        };
        Array.prototype.forEach.call(prim.children, collect);
        if (toMove.length) moveNodes(toMove, fSlot);
        fSec.hidden = toMove.length === 0;
      }
      if (prim) {
        // Whitespace text nodes defeat :empty, so mark emptied group slots
        // explicitly: body[data-tab] display rules would otherwise keep a
        // zero-control slot alive on the mobile strip.
        Array.prototype.forEach.call(prim.children, (c) => {
          if (!c.classList || !c.classList.contains("strip-group")) return;
          const hasCtl = Array.prototype.some.call(
            c.querySelectorAll("select, input, button, textarea"),
            (el) => el.offsetParent !== null
          );
          c.classList.toggle("mobile-group-empty", !hasCtl);
        });
      }
      if (ctxStrip) ctxStrip.classList.toggle("no-mobile-essential", !essVisible);
    }

    if (changed && drawerOpen) closeDrawer(false);
    if (!SHELL_TABS[tabId]) closeDrawer(false);
    syncTopnavOrder();
    syncIndicatorProxy();
    updateDrawerCount();
  }

  /* D44 · the active view's intro hint + action links live in the product row
     (right of the product tabs) and swap with the active lens. */
  const VIEW_OF_TAB = {
    overview: "viewOverview",
    historical: "viewHistorical",
    events: "viewEvents",
    propagation: "viewPropagation",
    projections: "viewProjections",
    summary: "viewSummary",
    atlas: "viewAtlas",
    crossval: "viewCrossval",
    district: "viewDistrict",
    engine: "viewEngine",
    data: "viewData",
  };
  let hintMoved = [];

  function updateTabHint(tabId) {
    const host = $("tabHint");
    if (!host) return;
    // restore previous view's hint + actions to their origin intro
    for (let i = hintMoved.length - 1; i >= 0; i--) {
      const m = hintMoved[i];
      try {
        if (m.next && m.next.parentNode === m.parent) m.parent.insertBefore(m.node, m.next);
        else m.parent.appendChild(m.node);
      } catch (e) { /* ignore */ }
    }
    hintMoved = [];
    const view = $(VIEW_OF_TAB[tabId] || "");
    if (!view) return;
    const intro = view.querySelector(".view-intro");
    if (!intro) return;
    const add = (node) => {
      if (!node) return;
      hintMoved.push({ node: node, parent: node.parentNode, next: node.nextSibling });
      host.appendChild(node);
    };
    add(intro.querySelector(".vi-hint"));
    add(intro.querySelector(".vi-actions"));
  }

  DIE.Layout = {
    init: init,
    sync: sync,
    renderReceipt: renderReceipt,
    openDrawer: openDrawer,
    closeDrawer: closeDrawer,
    isOpen: function () { return drawerOpen; },
  };
})();
