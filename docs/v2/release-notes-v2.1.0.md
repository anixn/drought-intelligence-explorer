# Drought Intelligence Explorer v2.1.0 — release notes

**Date:** 2026-12-14 · **Data snapshot:** `v2026.09` (unchanged) · **Methodology:** `research-gee-1.0.2` · **Pipeline:** `1.1.0`
**Live:** https://drought.ankitdeshmukh.com · **Data host:** https://data.ankitdeshmukh.com/v2026.09/

## What v2.1.0 is

An **application release** over the same published record. Nothing about the
data changed — the era spans, the snapshot `v2026.09`, the archived DOIs
(software `10.5281/zenodo.24444860`, dataset `10.5281/zenodo.24445534`) and the
validated numbers all stay exactly as released in v2.0.0. What changes is how
the record is presented and read: two reading experiences, a Hindi chrome
layer, a measured and robust sticky chrome, and the product bar rebuilt as
browser-tab chrome.

## Highlights since v2.0.0

**Two reading experiences (M11)**
- **General / Scientific** over one record, chosen at first visit from a
  one-time chooser and switchable at any time from the top bar
  (decision D27; the choice is remembered on the device and in the URL).
- **General** is the short answer: a simplified one-row product bar (Record ·
  Overview / Drought Events / District profile), a per-surface clay chrome
  (`--exp`, warm-clay wash header — quiet, not a saturated slab), the Drought
  evolution panel on its own row, and a record-derived insight flashcard.
  Analysis-heavy panels, the Engine Lab row and the method detail fold away.
- **Scientific** is the full instrument: every product, lens, method note,
  uncertainty panel and export — unchanged from v2.0.0 in structure, now with
  the per-surface hue identity (D22) carried by the chrome.

**Hindi chrome layer (D28)**
- One message layer, no bundler: static chrome keys on the exact rendered
  English string, composed strings through `t('template', {vars})`, and
  **translate-at-source producers** (`DIE.dates.label`, `DIE.Filters.regionLabel`,
  `DIE.classify`, metadata resolution/units/disclaimer) so every composition
  inherits the language automatically.
- **English is the default for every first visit** — the browser locale is
  never consulted; Hindi is entered by the top-bar control, a stored
  preference or `?lang=hi`, and remembered.
- Data values, proper nouns, codes, units, chart data, citations, export
  headers, SQL and the Documentation bodies stay English by contract.
- Coverage is testable per route (`DIE.I18n.auditCoverage()`) and gated in CI
  by `scripts/i18n_audit.py --check`.
- **The Hindi layer is β**: the control carries a β until the Owner completes
  the scientific-wording review. Nothing is machine-translated on the fly.

**Sticky chrome made robust and opaque**
- `--topbar-h` is **measured** at every width (ResizeObserver; CSS-zoom
  normalised), never assumed — zoom, text scaling and translated labels move
  the real height, and the sticky stack follows it.
- The sticky stack (topbar → product strip → lens row) is **fully opaque**:
  the product strip is pre-mixed from the product hue over the paper
  (`color-mix(in srgb, var(--tg) 10%, var(--panel))`, rgba fallback), so
  scrolled content can never bleed through the bar.
- The type scale, the 10.5 px uppercase floor and the compact control scale
  carry over unchanged.

**Product bar as browser-tab chrome**
- One tinted, opaque **product strip per product hue** (Record green,
  Projections brick, Atlas olive, Engine Lab neutral; General clay), flush to
  the content column's left edge, with the active product as a **paper tab**
  — 10 px rounded top corners and a 2 px hue rule, one curve per edge.
- A **1 px parent-hue hairline** separates the product row from the child
  lens row: main tab above, sub tabs below, clearly distinct rows.
- The **child lens row is monochrome in the parent hue** — every child tab
  (text and icon) wears the parent colour, and the selected lens is picked
  out only by strength (deeper tint, parent ink, 2 px underline), so the row
  reads as one parent's children.
- The bar scrolls with an edge fade and scroll-snap at any width;
  `forced-colors` restores border cues; keyboard focus rings are inset and
  full-strength hue (WCAG 2.4.11).

**Consistency and audits**
- `scripts/consistency_check.py --check` (new, in CI): every restatement of a
  canonical fact is compared with `data/metadata.json` and the repository —
  era spans, SQL windows, quoted DOIs, module inventory, cache tokens.
- `DIE.navAudit()` (N1–N5) verifies the nav hierarchy on every route in both
  modes; `DIE.panelAudit()` covers the panel grids; `DIE.I18n.auditCoverage()`
  walks the visible chrome per route.

## Data coverage (unchanged)

| Era | Indicator | From | To |
|---|---|---|---|
| B | SPI-1/3/6/12, SPEI-1/3/6/12, SMA | 1981-01 | 2026-09 |
| B | VCI | 2000-02 | 2026-09 |
| A | Atlas SPEI (district level) | 1901 | 2025 |
| C | Projections (SSP2-4.5 / SSP5-8.5) | 2015 | 2100 |

## Citation

> Deshmukh, A. (2026). Drought Intelligence Explorer: a multi-era district
> drought record and analytics platform for India (Version 2.1.0) [computer
> software]. Zenodo. <https://doi.org/10.5281/zenodo.24113363> (concept DOI,
> resolves to the latest archived version) · data:
> <https://doi.org/10.5281/zenodo.24445534> (snapshot v2026.09, CC-BY-4.0).

The v2.0.0 version DOI (`10.5281/zenodo.24444860`) stays minted and valid; the
v2.1.0 version DOI is minted by the GitHub–Zenodo integration when the
`v2.1.0` GitHub release is published, and is patched into `CITATION.cff`,
`data/metadata.json` and this file afterwards.

## Upgrading

None required — the record, the Parquet store, the snapshot and all APIs are
unchanged. Hard-refresh once for the new chrome (cache token
`2026-12-14k`).
