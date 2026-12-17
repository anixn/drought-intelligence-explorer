# AGENTS.md — Drought Intelligence Explorer (DIE) v2.0

**Persistent project instructions for OpenCode. Read this file fully at the start of every session, before touching any code.**

| Field | Value |
|---|---|
| Project | Drought Intelligence Explorer (DIE) v2.0 |
| Owner | Ankit Deshmukh, Ph.D., Assistant Professor, Dept. of Civil Engineering, PDEU (deshmukh.acad@gmail.com, ORCID 0000-0002-1433-3872) |
| Live v1.0 | https://drought.ankitdeshmukh.com (v1.0.0, released 2026-11-10) |
| Repository | https://github.com/anixn/drought-intelligence-explorer (default branch `master`) |
| Working branch | `v2-dev` — all v2 work happens here; `master` stays the live v1.0.0 release until a v2 release gate passes |
| Licence | MIT (code); Zenodo DOI 10.5281/zenodo.24113364 (v1.0.0 dataset + software) |
| Manuscript | EarthArXiv preprint v1.3 (`manuscript/main.tex`); Scientific Data submission (`manuscript/scientific-data/`) |
| Methodology baseline | `research-gee-1.0.2` / pipeline_version 1.1.0 — **frozen semantics**, extended not altered |

---

## 0. Mandatory session-start sequence

1. Read `AGENTS.md` (this file).
2. Read `PROGRESS.md` (repo root) — the status flag, current milestone, next recommended task, open blockers.
3. Read `docs/v2/02-roadmap-milestones.md` — the milestone and task you are resuming.
4. Read `docs/v2/05-decision-register.md` before making or revisiting any methodological choice.
5. Inspect the repository state (`git status`, `git log --oneline -15`, the files listed under PROGRESS.md → "Files created or modified"). **The code is the source of truth; if docs and code disagree, fix the docs.**
6. Resume exactly at the task recorded in PROGRESS.md → "Next recommended task". One milestone task at a time. Do not skip ahead, do not start a new milestone unless the previous one's exit gate is marked complete in PROGRESS.md.

**Never re-derive the plan from scratch; the plan lives in these documents. Never implement more than the current task.**

---

## 1. Mission

Evolve DIE v1.0.0 — a validated, published, four-workspace drought analytics platform serving 10 district-level indicators (1981–2025) — into **DIE v2.0**: a scientifically rigorous, India-focused, extensible drought record spanning three labelled eras:

- **Era A — Atlas (1901–2025, pending verification of Atlas v2):** Drought Atlas of India reconstruction (SPEI), tehsil-native source, served at district level first.
- **Era B — Gridded Multi-Source Product (1981–2025 → ongoing):** the existing v1.0.0 record (SPI-1/3/6/12, SPEI-1/3/6/12, SMA, VCI), preserved as-is and extended monthly. **D8 (2026-11-20): era B is NOT labelled "observed"** — CHIRPS (satellite–gauge), ERA5-Land (reanalysis) and MODIS are observation-based gridded sources, each driving its own indicator family, never merged ("blended" rejected, R3).
- **Era C — Projections (2026–2100, default):** 24 bias-corrected CMIP6 GCMs (PR, TASMAX, TASMIN → SPI/SPEI), SSP2-4.5 + SSP5-8.5, ensemble median + spread + agreement.

…into one queryable schema (Parquet + DuckDB-WASM), presented as labelled eras that are **never silently spliced**, with a standing cross-validation programme (IMD benchmark; Era A ↔ Era B overlap).

Positioning: DIE owns the *climatological record and statistical interrogation layer*. It does **not** compete with operational weekly monitors (India Drought Monitor, IMD products) — it complements them with archive depth, multi-indicator families, reproducibility and projections.

## 2. The golden rules (non-negotiable)

1. **R1 — Preserve v1.0.0.** Treat v1.0.0 as the foundation. The four workspaces (Overview `#overview`, Historical `#historical`, Events `#events`, Propagation `#propagation`), the Documentation & Resources centre, the metadata-driven data contract (`data/metadata.json`), the event rules (runs analysis, τ = −1.00 / −15 % SMA / 30 % VCI, min 3 months, censoring), the missing-data policy (never imputed), area weighting (LAEA 22.5°N 79.5°E), MK + Sen + Hamed–Rao trends, moving-block bootstrap lag correlation (seed 20261103), and the export products with reproducibility headers are **validated, published behaviour**. Never remove, silently alter, or "improve" them. Changes require a documented scientific reason in the decision register.
2. **R2 — Era honesty.** Never present 1901–2100 as one homogeneous observed series. Every surface carries era labels, source labels, and reference-period labels. Projections are never forecasts. Reconstructions, reanalysis, observations and model simulations are never mixed into one unqualified line.
3. **R3 — No fabrication.** Do not invent data, model coverage, validation results, licences, or citations. If a dataset is unavailable, ship a clearly labelled integration placeholder — never synthetic values presented as real results. Development fixtures (synthetic data used to build UI before real data exists) must be marked `FIXTURE — SYNTHETIC, NOT FOR RELEASE` in both filename and UI banner.
4. **R4 — Separation of roles.** The Owner executes all compute-intensive scientific processing (GEE exports, CMIP6 downloads, bias-correction runs). OpenCode designs, documents, codes, self-tests (on synthetic worlds), and prepares runbooks — but does **not** run GEE jobs, download multi-TB climate archives, or execute the production scientific processing. Assume computational products do **not** exist until the Owner records them in PROGRESS.md.
5. **R5 — Session discipline.** Read the tracker → inspect the code → do the one task → verify → update `PROGRESS.md` → stop. Do not attempt the whole roadmap in one session. Size each session to one task (or a tightly coupled pair).
6. **R6 — The progress file is mandatory.** Every substantial session ends with `PROGRESS.md` updated (status flag, completed/in-progress/pending, dependencies, files touched, decisions, next task). An unrecorded session is an unfinished session.
7. **R7 — Verify before "done".** Every task ends with a concrete verification (test run, numeric round-trip, checklist) recorded in PROGRESS.md. The pipeline's `selftest.py` (82 assertions, seed-deterministic) must keep passing; extend it for new code paths rather than bypassing it.
8. **R8 — UX/URL continuity.** Stable hash routes (`#overview`, `#historical`, `#events`, `#propagation`, `#data`) keep working. New surfaces get new hashes (`#atlas`, `#projections`, `#crossval`, `#engine`, `#brief`). Responsive layouts, keyboard operability, and ARIA roles are maintained in every change.
9. **R9 — Interpretation guardrails.** Correlation ≠ causation. Propagation claims require appropriate observations (no streamflow/groundwater claims from rainfall or soil moisture). Trend maps without multiple-testing correction are labelled exploratory. Composite indices and ML are analytical layers, clearly flagged, never default views.
10. **R10 — Data policy.** Missing values are never imputed, interpolated, or carried forward. Gaps are rendered, counted, and reported. Every statistic reports its sample size.

## 3. Division of labour

| Responsibility | Owner (Ankit) | OpenCode |
|---|---|---|
| Product/spec decisions, scientific arbitration | ✔ final say | propose, document, implement |
| Google Earth Engine export runs (monthly refresh, era B extension) | ✔ executes | maintain scripts/runbook |
| CMIP6 download + QDM bias correction + era C processing | ✔ executes | write all scripts, configs, selftests, runbooks |
| IMD data acquisition for validation | ✔ executes | write scripts, comparison framework |
| Front-end, engine, UI surfaces, docs, tests, releases | ✔ reviews/merges | ✔ builds |
| PROGRESS.md updates | reviews | ✔ updates every session (Owner appends compute results when done) |
| Filling `gcm-pipeline/config/models.yaml` with the final 24 models | ✔ | template + selection criteria + inventory checker |

## 4. Locked architecture (do not re-litigate; measured on the DIE-2.0 prototype)

| Layer | Choice | Why |
|---|---|---|
| Storage format | Apache Parquet, zstd, dictionary-encoded, long format | 4× smaller than CSV on real data (18.4 MB → 4.6 MB for 10 indicators × 724 districts × 540 months); columnar reads; SQL-native |
| Compute | DuckDB-WASM 1.32.0 in a Web Worker | Full analytical SQL in-browser; zero backend; in-memory file cache makes repeat queries free (measured 0 KB repeat) |
| Transport | HTTP Range requests over static files | DuckDB reads only needed byte ranges; hosts: GitHub Pages → Cloudflare R2 at scale |
| Geometry | PMTiles for district + tehsil boundaries | Single-file vector tiles, serverless, viewport-scoped fetches |
| Rendering | Leaflet (724 polys) today; deck.gl/MapLibre GL when tehsil layer or animated Atlas scrubber lands | GPU path for dense polygons |
| Charts | Plotly (vendored); `scattergl`/UPlot for 200-year series | Already proven in v1.0 |
| CSV loader | Retained as fallback / first-paint path | Offline resilience |
| Processing scripts | Python (continuity with v1.0 `data_pipeline/`); R package equivalents documented where relevant | v1.0's audited modules (`indicators.py`, `selftest.py`, `config.yaml`) are Python |
| Hosting | GitHub Pages (start) → Cloudflare R2 (scale) | $0 within free tiers |

## 5. Repository layout (target on `v2-dev`)

```
drought-intelligence-explorer/
├── AGENTS.md                    # this file (repo root — OpenCode auto-loads it)
├── PROGRESS.md                  # persistent tracker (repo root)
├── index.html                   # v1.0 shell, extended (never rewritten)
├── tour.html                    # NEW: standalone guided tour ("How to use"), same design system
├── assets/{css,js,vendor,images}/
│   └── js/ducklab.js            # NEW: DuckDB-WASM engine service (see docs/v2/04)
├── data/
│   ├── metadata.json            # v1.0 contract — extended, never broken
│   ├── data-source.json         # NEW: pointer to the R2 snapshot (base:null = same-origin)
│   ├── pipeline_manifest.json   # extended with checksums of new products
│   ├── drought/*.csv            # v1.0 wide CSVs — kept as fallback, kept in sync
│   ├── parquet/                 # NEW: the 1901–2100 store
│   │   ├── catalog.json         # exact-path manifest (no HTTP globbing)
│   │   ├── observed/variable=<id>/part-0.parquet
│   │   ├── atlas/variable=<id>/year=<yyyy>/part-0.parquet
│   │   ├── projections/scenario=<s>/stat=<st>/variable=<id>/year=<yyyy>/part-0.parquet
│   │   ├── cross_validation/overlap_1981_2020.parquet
│   │   └── _national_monthly.parquet, _tehsil_national_monthly.parquet
│   ├── geo/*.pmtiles            # NEW (districts, tehsils when available)
│   └── fixtures/                # clearly-labelled synthetic data for UI development
├── data-pipeline/               # v1.0 pipeline — frozen semantics (run.py, selftest.py, config.yaml)
├── gcm-pipeline/                # NEW: era C scientific processing (docs/v2/03 §3)
├── atlas-pipeline/              # NEW: era A ingestion (docs/v2/03 §2)
├── validation-studies/          # NEW: IMD benchmark + era A↔B cross-validation (docs/v2/03 §5–6)
├── scripts/                     # build-time converters (Parquet, PMTiles, aggregates)
├── docs/
│   ├── user-guide.md, methodology.md, data-sources.md   # v1.0 docs — preserved
│   └── v2/                      # this documentation suite
├── manuscript/                  # EarthArXiv v1.3, v2 draft, Scientific Data package
└── server.py                    # Range-capable dev server (from workplan)
```

## 6. Documentation map

| File | Purpose |
|---|---|
| `docs/v2/01-vision-scope.md` | Vision, objectives, scope/non-scope, v1.0 continuity contract, era model, definition of done |
| `docs/v2/02-roadmap-milestones.md` | Full feature backlog (Tier 1/2/3), milestone plan M0–M8 with exit gates, session sizing |
| `docs/v2/03-scientific-pipelines.md` | Data pipelines: era A/B/C/D frameworks, GCM processing chain, GEE refresh, IMD validation, QA standards, data contracts |
| `docs/v2/04-frontend-ui-spec.md` | UI surfaces, engine integration, rendering, exports, accessibility, regression protection |
| `docs/v2/05-decision-register.md` | Committed decisions (D1–D5, C1–C7), conflict resolutions, open decisions, safeguards |
| `docs/v2/06-amendments.md` | Owner amendments memo (2026-11-15): new backlog E14–E18, O13–O15; task amendments M2.1/M2.6/M2.9/M2.11/M4.3/M5.8; process amendments (CI, DOI strategy, README badge, figure script); promotions O02/O03 → Tier 1, F08 → E18 |
| `docs/v2/07-design-review-checklist.md` | Standing design workflow (review of 2026-11-19, PDF archived in `docs/v2/reference/`): three reading depths, the ten-item quote/provenance checklist, the review-finding → milestone map, and the product-first navigation decision D11 |
| `docs/v2/08-suggestion-triage-2026-11-21.md` | Triage of the external suggestion review (2026-11-21): adopt/defer/reject with reasons, so the same proposals are not re-litigated |
| `docs/v2/09-experience-modes-and-i18n.md` | M11 contract: General/Scientific experiences (D27), Hindi chrome layer and Devanagari fonts (D28), panel registry, glossary, risks and verification |
| `PROGRESS.md` | Live tracker — status flag, tasks, files, decisions, next task (updated every session) |

## 7. Key reference facts (from the v1.0.0 audit — cite, don't re-derive)

- **Dataset:** 10 indicators, 724 districts, 36 States/UTs, monthly 1981-01 → 2025-12 (540 months; VCI from 2000-02, 311 months); 3,715,048 valid values. Files: `data/drought/spi_01|03|06|12.csv`, `spei_01|03|06|12.csv`, `soil_moisture.csv`, `vci.csv` (wide format: `district_id,district_name,state_name,1981-01,…,2025-12`).
- **Sources (era B):** CHIRPS v2.0 daily (GEE `UCSB-CHG/CHIRPS/DAILY`), ERA5-Land monthly aggregates (`ECMWF/ERA5 Land/MONTHLY_AGGR`: PET = `potential_evaporation_sum` sign-corrected; soil water layers 1–3, 0–100 cm, equal-weight), MODIS MOD13A3.061 NDVI. Extraction: GEE `reduceRegions` with `pixelArea()` weights, 12-month chunks, tileScale 4–8, buffer fallback (6/16/16/2 km) for zero-pixel districts.
- **Standardisation:** SPI = two-parameter gamma (MLE) + mixed-distribution zeros; SPEI = three-parameter log-logistic, L-moment (PWM) estimator, Gringorten plotting-position fallback for the whole district-calendar-month series when the fit fails; per-fit gates (base mean within ±0.2, sd 0.75–1.3); ≥ 20 base years; reference 1981–2020 (VCI 2000–release). Classification: McKee 9-class z scheme; SMA −5/−15/−30/−50 %; VCI Kogan classes.
- **Events:** runs analysis (Yevjevich 1967), truncation = upper bound of moderate class (−1.00 z / −15 % / 30 % VCI), min duration 3 months, severity = Σ(τ−x), recovery = months to first value ≥ 0 (signed families only), censoring at record/period edges, missing months break runs. Sensitivity panel: durations 4/6/9/12, truncations −0.50/−1.50/−2.00.
- **Statistics:** MK (tie-corrected) + Sen slope + 90 % rank CI + Hamed–Rao correction; annual series (≥ 9 valid months); BH-FDR demo: 382/724 districts significant uncorrected → 324 after q = 0.05 (SPI-3 annual trends). Lag cross-correlation −12…+12 months, ≥ 30 pairs, moving-block bootstrap 1,000 resamples, block n^(1/3) capped 4–24, seed 20261103.
- **Areas:** Lambert Azimuthal Equal-Area `+proj=laea +lat_0=22.5 +lon_0=79.5`; served national total 3,266,386 km² (0.64 % short of published area — boundary-source property, documented, not corrected).
- **Boundaries:** community `udit-001/india-maps-data` (2011-era demarcation lineage), 724 unique features, ≈100 m generalisation, median area error 0.034 %.
- **Pipeline commands:** `python run.py gee --project <project> --end YYYY-MM`, `run.py update`, `run.py indicators|export|validate|status`, `python selftest.py` (82 assertions), `prepare_boundaries.py`. Entry list in `main.tex` Code availability.
- **Stack:** Leaflet 1.9.4, PapaParse 5.4.1, Plotly-cartesian 2.35.2, Turf 7.2, html2canvas 1.4.1; `assets/js/app.js` (123 KB, hash router); GTM GTM-MDF5QQ4D; GitHub Pages + CNAME.
- **Known v2 prototype assets:** the Owner's `work/die-2.0/` prototype (Engine Lab `#engine`, `assets/js/ducklab.js` ~330 lines, `scripts/convert_to_parquet.py` ~130 lines). If present on the machine, reuse as reference implementation; otherwise rebuild to the specs in docs/v2/03–04 (the workplan contains measured numbers).

## 8. Session protocol

**Start:** run §0. If PROGRESS.md is missing or stale, reconstruct state from git + this file, note that in the session log, and continue.

**During:**
- Implement only the current task; keep diffs scoped; match existing code style (vanilla JS, no build step, no new frameworks).
- All long work runs through persisted scripts (`scripts/`, `gcm-pipeline/`, …), never ad-hoc one-off patches appended to files.
- Any new scientific parameter goes in a config file (`config.yaml` pattern), never a hidden constant in code.
- **UI theme and spacing rules (Owner instruction, 2026-11-23):** chrome must derive from the `--accent` tokens — focus rings, `accent-color`, chart hover/range frames, map controls, doc letters — never a hardcoded chrome hex. Severity, era and product colours are data and are never re-themed (R2/R9/D10). `--accent` is not a preference: it aliases the active surface's identity hue (`--ws`), so there is no theme picker (D22). **Mode identity (Owner instruction, 2026-12-13):** General carries one warm clay chrome (`--exp #8f5127`) as a **quiet header wash** — the clay mixed into the paper at 12 %, with a clay hairline beneath and the word mark in clay ink (Owner 2026-12-14: "current colour is too aggressive" replaced the saturated clay slab) — a slim 52 px header, a one-line product+lens row and the General-only insight flashcard; Scientific keeps the per-surface hues of D22; the era pill and data-currency chip are never hidden in either mode (R2/D20). Controls share one compact scale (D23): 30 px tall with a 9 px radius on desktop, 34–38 px on phones (≥ the 24 px WCAG 2.5.8 minimum); do not exceed it without a decision. Spacing uses the page scale: 18 px page gutter (`--ws-pad-x`), 14 px panel indent, 14 px stack; no new bare pixel value without a decision-register entry. Panel heights are content-driven (`align-items: start`), never stretched into dead space.
- **i18n rules (Owner instruction, 2026-12-13: "use some standard js library or framework … follow some rule so this will work everywhere"; "test page by page hindi"):** one message layer, no bundler — static chrome keys on the exact rendered English string, composed strings via `t('template', {vars})`, and **translate-at-source producers** (`DIE.dates.label`, `DIE.Filters.regionLabel`, `DIE.classify`, metadata resolution/units/disclaimer) so every composition inherits the language. Never translate data values, proper nouns, codes, units, chart data, citations, export headers, SQL or the Documentation bodies (the declared English reference surface). Coverage is testable per route with `DIE.I18n.auditCoverage()`; `scripts/i18n_audit.py --check` gates the static scope in CI. **English is the default for every first visit** (Owner 2026-12-14: "make default language english only") — the browser locale is never consulted; Hindi is entered by the control, a stored preference or `?lang=hi`, and remembered.
- **Typography rules (Owner instruction, 2026-11-25):** the type scale lives in `:root` as `--t-*` (10, 11, 12, 13, 13.5, 15, 15.5, 18, 19 px) with three tracking roles (`--track-tight`, `--track`, `--track-eyebrow` + `--track-eyebrow-wide`). No new bare font size or tracking value without adding a token. Uppercase chrome labels share a **10.5 px floor** (no 8.5/9/9.5 px micro-text); body text never goes below 10 px. Inline `<code>`, `<pre>`, `<kbd>`, `<samp>` and `.mono` always use `var(--mono)`; the browser-default `monospace` face is banned. Inline code scales relative to its context (`0.94em`), never a fixed size. Numeric ranges in visible copy use a tight en dash (`1901–2025`), never a hyphen; grep gate `\d{4}-\d{4}` on `index.html`/`tour.html` must return only ISO dates or file paths. Source text is "Era A / Era B / Era C" (capital E); uppercase display belongs in CSS `text-transform`, never in the copy. Keep one canonical "projections are not forecasts" statement per view.
- **Discoverability rules (Owner instruction, 2026-11-25):** when the control rail is collapsed it keeps Docs, Reset, Copy link and Export one click away (the `.sidebar-mini` stack), and the footer action row stays five equal tracks with the short stable label "Export" (the workspace-specific export name lives in the tooltip/aria-label). The manuscript must remain reachable from the Overview introduction ("Read the paper"), Documentation → About ("Read the work in detail"), Documentation → Downloads, the docs Contents rail, and the site footer.
- **Tab hierarchy rules (Owner instruction, 2026-12-13: "tab bar and tabs with better parent child … colour hierarchy"; "make ui some more robust. for scaling"; 2026-12-14: "still no tabbar and tab nicely connected … I want both must start with left edge of sidebar … a little bit better color that standout tabbar"):** the two-tier navigation states its hierarchy in colour. One palette per product (`--tg`, `--tg-ink`, `--tg-soft`, `--tg-line`, `--tg-hair`, `--tg-band`) is declared on **all three** consumers — `.tab-nav[data-group=x]`, `.tab-group[data-group=x]`, `.tab-lenses[data-group=x]`; `syncNavGroup()` stamps `data-group` on the bar and `#tabLenses`, so band, parent and child cannot drift. Level 1 = product (**solid product-hue tab in a tinted strip**: 10 px rounded top corners, filled solid with `--tg` and ivory `--on-accent` text, with a flat base resting on the paper lens row — **one curve per edge only**; the quarter-circle base shoulders were removed on 2026-12-14: "the double curve looks bad, keep only top one only not the bottom one"; the 2 px top accent rule was replaced by a 1 px outline on 2026-12-16 (session 117), Owner: "I don't like the generic border on rounded tab ... I want top, left and center", and the same day the Owner asked for "some solid color on highlighted tab as well" and picked the solid fill (mock B), so the active tab is filled with the product hue and no longer a paper tab). Level 2 = the lens row as the **child row** under the strip (same paper, divided from the product strip by a 1 px parent-hue `--tg-line` hairline so the main tab is above and its sub tabs below — Owner 2026-12-14 second pass, session 105; General keeps both on one row, where the solid clay chip beside the divider is the distinction), level 3 = the lens row is **monochrome in the parent hue** (Owner 2026-12-14, session 105: "all the colors of child tabs must be same color, so this looks they all belong to same parent tab" — the per-surface D22 chip is retired inside the lens row): every child tab takes the parent hue text, unselected icons at 60 %, and the selected lens is picked out only by strength — deeper `--tg-soft` tint, `--tg-ink` text and a 2 px `--tg` underline. The band starts **flush on the content column's left edge** (sidebar edge on desktop, screen edge in the drawer) — no horizontal gutter before the first product, in every mode and at every width. General mode uses `--exp` throughout and keeps the **solid clay chip with ivory text**, because one product and one line leave no second row for a paper tab to continue into. `--topbar-h` is **measured** at every width (ResizeObserver), never assumed, because zoom, text scaling and translated labels move the real height; the stylesheet value is only the pre-JS fallback. The bar scrolls with an edge fade and scroll-snap at any width, `forced-colors` restores border cues, and `DIE.navAudit()` (N1–N5) must report zero findings on every route in both modes.
- **Header lockup rules (Owner instruction, 2026-12-14: "title bar … text overlapping and mixing into the wordmark"):** the word mark is **one English proper-noun lockup** — `.brand` carries `data-i18n-skip`, so the name and its "India · Hydroclimatic Analytics" strapline are never translated separately (a mixed-script lockup reads as one broken sentence) and both are allow-listed in `scripts/i18n_audit.py`. The author credit is **not in the header** (at 1101–1800 px it overflowed into the mode/language controls); it lives in the footer and Documentation. `.brand-text` is flexible with `min-width: 0`, `.brand-title` is **one line with an ellipsis at every width** — never a wrapped multi-line block beside the utilities — and below **490 px** the text is visually collapsed to the droplet mark while staying in the accessible tree (the `<h1>` still names the page). The phone grid never shrinks a utility target to make room: the title shrinks, the controls keep their 34–38 px size.
- **Panel layout rules (Owner instruction, 2026-11-29: "no unexplained empty space beside panels"; register D25):** every `.panel-grid` obeys four rules. **R1 — columns:** two at most, one at ≤760 px; never `auto-fit minmax()` (at 1600 px it made three columns and at 1920 px four, so a two-panel row left whole empty columns beside it). **R2 — width:** a panel spans the full row by default, because maps, charts, tables and long prose grow taller at half width and leave a hole beside them. **R3 — pairs:** a compact card takes one column only with `data-span="half"`, only as one of a declared pair of similar cards (status + controls, class shares + reading guide), and the pair must stay within 100 px of each other; never pair a map, chart or table. **R4 — check:** `DIE.panelAudit()` (open any view with `?audit=1`) reports row gaps above 100 px, one-panel rows that leave a column empty, and grids resolving to more than two columns; run it after adding or resizing a panel.
- When you need a decision you cannot make (scientific, licensing, model list), record it as an open item in PROGRESS.md → "Dependencies and unresolved issues", choose the documented default from `docs/v2/05-decision-register.md` if one exists, and continue with it flagged as provisional.

**End (before finishing every session):**
1. Run the verification relevant to the task (selftest, round-trip, checklist) and record results.
2. Update `PROGRESS.md`: status flag, session log entry (date, tasks done, files, verification results), completed/in-progress/pending, next recommended task.
3. `git commit` on `v2-dev` with a message referencing the task ID (e.g. `M1.4: era-B wide CSVs → long Parquet, round-trip verified`). Commit only what the Owner has approved as the working pattern: v2-dev commits are fine; never push to `master`.

## 9. Verification harness (what must pass before anything is called done)

- `python selftest.py` — 82 assertions, seed-deterministic; must pass unchanged unless the task explicitly extends it.
- `python scripts/regression_check.py` — numeric regression baseline (M1.9): checksums, CSV/Parquet round-trip sample, area-weighted anchors; must be green before every commit that touches data, the catalog, converters, or loaders. Legitimate data drift (monthly refresh) is re-blessed with `--bless` after review; CI (`.github/workflows/ci.yml`, amendment O14) runs both checks on every push to `v2-dev`.
- `python scripts/consistency_check.py --check` — cross-surface consistency (session 97): every restatement of a canonical fact is compared with `data/metadata.json` and the repository itself — era-B spans (a stale "1981–2025" fails), SQL `BETWEEN 1981 AND <year>` windows, quoted Zenodo DOIs against the registered set, the module inventory against `assets/js/*.js`, and the `?v=` cache token against `ASSET_VERSION` on both pages. Fixed windows (1981–2014 comparison, 1981–2020 standardisation) and the era A↔B overlap (1981–2025) are allowed by construction; a deliberate historical quote opts out with `consistency-check: allow` on the line. Runs in CI and (reporting) at the end of `run.py refresh`.
- Round-trip rule: any converted data must be verified cell-level against its source (≥ 5 random cells per file, exact match).
- Numeric regression baseline: regional summaries + selected catalogue entries snapshot; must match exactly after refactors (capture before, compare after).
- Engine checks (once live): district slice < 100 ms cold; repeat query 0 KB (byte interceptor); catalog paths all resolve (HTTP 200).
- UI checks: cycle all tabs (existing + new); zero console errors; mobile viewport pass; keyboard operability of new controls.
- Release gates: see `docs/v2/02-roadmap-milestones.md` (per-milestone exit gates) and `docs/v2/05-decision-register.md` §6 (CMIP6 module release gate).

## 10. Blockers and escalation

If genuinely blocked (missing credentials, missing dataset, ambiguous science with no documented default): stop that task, record the blocker precisely in PROGRESS.md ("what was tried, what failed, what is needed"), switch to the next independent task on the roadmap, and surface the blocker in the session log. Never invent data or credentials to unblock yourself. Never print or store secrets.
