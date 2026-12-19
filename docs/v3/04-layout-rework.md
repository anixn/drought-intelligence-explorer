# DIE v3.0 — Layout rework: audit and proposal

**Drought → Water → Farm → Household** · branch `v3-dev` · session 123 · 2026-12-17

> **Status: accepted by the Owner ("go", 2026-12-17) as D37–D41, amended by D42 (tidy pass, session 125: one-row strip, one-row ask chips, anchored popover instead of a right drawer sheet). P1–P2 are implemented on `v3-dev` — see §8–§9; P3 Record lenses are next.**
> Brief: `D:\OneDrive\Desktop\Die 3.0.md` (three calm zones, progressive
> disclosure, map-first stage, task-first navigation). Companion docs:
> `docs/v3/00-kickoff.md`, `docs/v3/01-data-source-survey.md`,
> `docs/v3/03-gridded-stack-config.md`.
> The brief itself asks for this order: *"First audit the current
> component/layout structure and propose a file-by-file UI refactoring plan
> before editing code."*

## 1. What the brief asks for — and what must not move

The brief asks for three things:

1. **Complexity in layers** — overview first, zoom and filter, details on demand.
2. **One calm three-zone shell** — slim context/lineage bar · task-first
   navigation + one compact control strip (with *More filters & export* drawer)
   · two-column analytical stage (map left ~55 %, evidence right ~45 %).
3. **Nothing scientific hidden** — era boundaries, provenance, gaps, receipts
   and export headers stay visible on the face of every view.

These v2.1 decisions are recent Owner rulings and the rework **keeps them**:

| Rule | What it fixes | Layout consequence |
|---|---|---|
| D11 product-first navigation | One top-level tab per product/era | Keep the product bar as Level 1 |
| D22 / D29 tab chrome | Active product solid hue, lens row monochrome under parent hue | Keep `.tab-nav` structure; only add the control strip beneath it |
| D27 General / Scientific | Two reading depths | General = no persistent sidebar; Scientific = pinned sidebar (proposed D38) |
| D31 Overview synchrony hero | India Synchrony map + 34×34 matrix, full screen/PNG | Stays last on Overview, after the primary stage |
| Panel rules R1–R4 | ≤2 columns, full-row default, declared pairs only | New `.stage-grid` is a separate 2-column grammar; `.panel-grid` rules unchanged |
| D23 controls, type tokens, page scale | 30 px controls, `--t-*`, `--ws-pad-x`, 18 px gutter / 14 px stack | The strip and drawer use the same tokens; no new bare px |
| M11 i18n + `navAudit` N1–N5 + `panelAudit` | Translated chrome, zero nav/panel findings | Every new label is a chrome key; both audits stay at 0 |

## 2. Audit of the current shell (v2.1, measured 2026-12-17)

### 2.1 Skeleton

| Piece | Current state | Notes |
|---|---|---|
| `header.topbar#topbar` | 64 px (52 px General), sticky | Brand, era pill, mode toggle, language, Tour/Docs, status chips |
| `aside.sidebar#sidebar` | 286 px (`--sidebar-w`), sticky full height, collapsible to `.sidebar-mini` | Study context: Observation date, Geography, Indicator, Analysis period; plus per-product "rail consoles" (Era C, Atlas, Contents) and quick actions |
| `main.workspace#workspace` | flex-1, padding 14/18 px, gap 14 px | Vertical stack: `.tab-nav`, then one of 11 view `<div>`s |
| `.tab-nav` | sticky under topbar | 4 product tabs (Record, Projections, Atlas, Engine Lab) + lens row (Overview, Historical, Events, Propagation) |
| Views | 11: `#overview`, `#historical`, `#events`, `#propagation`, `#engine`, `#projections`, `#summary`, `#atlas`, `#crossval`, `#district`, `#data` | ~40 `section.panel` blocks total |
| `footer.app-footer` | 5-track action row | Unchanged |

### 2.2 Overview flow today

`view-intro` → `insightCard` (General) → `ask-band` ("Ask the record") → `kpiRow` →
`mapPanel` (map + legend + selected district + regional summary) → `tsPanel` →
`rankPanel` → `distPanel` → `evoPanel` → `heroSynchrony` (full width, last).

### 2.3 Pain points (the brief's "tool fatigue")

1. **Two places to set one thing.** The sidebar shows Study context *and* a
   read-only console that mirrors panel selects; the panels still carry their
   own controls. On Overview the map only appears after roughly a screen of
   intro, insight, ask-band and KPI cards.
2. **Everything is full-width.** Map, series, rank, distribution and evolution
   stack vertically; nothing is side-by-side, so the user scrolls between a
   map and the evidence for the same month.
3. **Three stacked bars before content** on desktop and phone: topbar → product
   bar → lens row → (sidebar). On phone the sidebar becomes a drawer and every
   control sits in a long drawer.
4. **Controls differ per view.** Geography/indicator/period live in the
   sidebar; Events has its own controls in the panel; Projections/Atlas/Crossval
   each carry panel control blocks + sidebar consoles.
5. **Advanced knobs have no home.** Baseline, thresholds, per-model members,
   trend options and exports are spread between panel footers, the footer row
   and sidebar notes — no single "details" place.

## 3. Proposed v3 layout — three calm zones

```
┌──────────────────────────────────────────────────────────────────────────┐
│ A  topbar: brand ─ era pill ─ receipt chips ─ mode ─ lang ─ tour/docs    │  52 / 64 px
├────────────┬─────────────────────────────────────────────────────────────┤
│            │ B1 product tabs (solid active hue, D29)                     │
│  sidebar   │ B2 lens row (child tabs, parent hue)                        │
│  (Study    │ B3 context strip: [Region] [Indicator] [Date/Season]        │  one row, 30 px controls
│  context)  │     …… [More filters & export ⌄]                            │
│  §3.3      ├─────────────────────────────────────────────────────────────┤
│            │ C  stage-grid:  map + scrubber   │  evidence stack          │
│            │                ~55 %              │  KPI → chart → list ~45 %│
│            │  …… full-width secondary panels below (panel-grid R1–R4)    │
├────────────┴─────────────────────────────────────────────────────────────┤
│ footer: five tracks (unchanged)                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

### 3.1 Zone A — top context and lineage bar (keep, trim)

- Current `header.topbar` stays; no new bar is added (that would make four bars).
- Add one compact **receipt chip group** in the status area:
  `Baseline 1981–2020 · 724/724 districts · Gaps shown`.
  Values come from `data/metadata.json` at runtime (never hardcoded; `consistency_check` rules apply).
- Era pill, data-currency chip, mode toggle, language toggle, Tour/Docs remain
  exactly where they are.

### 3.2 Zone B — task-first navigation + one control strip

**B1/B2:** the D29 product bar and lens row stay as designed. No structural change.

**B3 — `.context-strip`** (new): one horizontal row under the lens row (sticky
with `.tab-nav`), holding only the 3–4 primary selectors for the active view:

| View | Region | Indicator / measure | Date / period | Extra |
|---|---|---|---|---|
| Overview | Geography (All India / State / District select) | Drought indicator (SPI/SPEI/SMA/VCI) | Observation year · month + small slider | Latest button |
| Historical | Geography | Drought indicator | Analysis period (From–To) · Season | — |
| Events | Geography | Drought indicator | Analysis period · Season | severity threshold in drawer |
| Propagation | Geography | Indicator pair | Analysis period | lag range in drawer |
| Projections | Geography | Scenario · Indicator | Window (near/mid/late) · Statistic | — |
| Atlas | Geography | Timescale | Year scrubber + month | anchor years 1918/1965/1972/1987/2002 |
| Cross-validation | Geography | Comparison pair | Analysis period | — |
| District profile | District (search/select) | Indicator | Month | — |
| Engine Lab / Documentation | — | — | — | no strip |

The strip **drives the same underlying controls** (same element IDs, same
`change` handlers) — existing selects are moved into the strip, not duplicated.
Secondary controls (baseline notes, threshold, per-model members, trend options,
sensitivity durations, QC options, exports) move into:

**`.details-drawer`** — opened by `More filters & export` at the right end of the
strip. Desktop: right sheet (~360 px) over the stage, focus-trapped, `Esc`
closes; phone: bottom sheet (max 80 vh, scrollable). It holds the existing
advanced controls and the export buttons, plus a static receipt block (source,
era, window, baseline, n, gap policy). It is `hidden` until opened and never
holds data required for the default view.

### 3.3 Sidebar policy

- **General mode (default):** the sidebar is **not shown as a column**; its
  Study-context controls live in the context strip (B3), so the first paint on
  phone and desktop is map-first. `.sidebar-mini` quick actions (Docs, Reset,
  Copy link, Export) move into the strip's right end (paper-plane/copy/reset
  icons) so discoverability rules still hold.
- **Scientific mode:** keeps the pinned sidebar (existing Study context +
  product console) beside the strip as today, because researchers asked for
  always-visible context. On phone it stays the existing drawer.
- The collapse toggle still works in both modes; in Scientific collapsed, the
  mini rail keeps the 4 quick actions.

This is proposed as **D38** for Owner confirmation (alternative: keep the sidebar
in both modes, collapsed by default in General).

### 3.4 Zone C — the two-column analytical stage

New wrapper inside each view: `.stage-grid` (CSS grid, `grid-template-columns:
minmax(0, 55fr) minmax(0, 45fr)`, gap `--ws-gap` (14 px); ≤ 1100 px → one
column, map panel first). It is **not** `.panel-grid`; panel R1–R4 remain
untouched for the full-width regions below it.

Inside `.stage-grid`:

- **Left `.stage-map`:** the view's primary map panel (sticky on desktop while
  the right column scrolls only if it is shorter — actual height is
  content-driven), with legend and timeline scrubber **inside the map panel
  footer** (not a separate card).
- **Right `.stage-evidence`:** 2–3 stacked cards:
  1. **KPI mini-strip** (3–4 numbers, each with `n` where relevant);
  2. **primary chart** (time series / runs timeline / band chart);
  3. **compact ranked list or event table** (top 8 rows + "show all").

Per-view stage contents (every existing panel id kept; unused panels stay
below full-width):

| View | Left (map) | Right (evidence) |
|---|---|---|
| **Overview** | `mapPanel` + date scrubber in footer | `kpiRow` (compact 4) · `tsPanel` · `rankPanel` top 8 |
| **Historical** | `durPanel` + `sevPanel` tabs (one map, segmented switch) | `histSummaryPanel` · `freqPanel` · `trendPanel` |
| **Events** | `evtTimelinePanel` becomes the scrubber strip; `evtMap`/event detail map left | `evtDetailPanel` · `evtDistPanel` · event table |
| **Propagation** | `propMapPanel` | `propMainPanel` · `propHeatPanel` (lag matrix) |
| **Projections** | `projMapPanel` | `projBandPanel` · `projRankingPanel` top · `projCheckPanel` |
| **Summary** | `sumMapPanel` | `sumTrajPanel` · `sumStatePanel` |
| **Atlas** | `atlasMapPanel` (+ year scrubber in footer) | `atlasSharePanel` · `atlasCaveatPanel` |
| **Cross-validation** | `cvMapPanel` | `cvKpiPanel` · `cvMonthlyPanel` · `cvTablePanel` top 8 |
| **District** | `dpHeadlinePanel` + `dpStripPanel` full-width header | `dpTrendPanel` · `dpEventPanel` · `dpEraPanel` |

Below the stage, full-width panels use the existing `.panel-grid` / single
column rules as today: `insightCard` (General, after the stage as the recap
flashcard — or above it as a one-line teaser; proposed: keep above, trimmed to
two lines), `ask-band` → becomes a compact row of 4 question chips (General
only), `distPanel`, `evoPanel`, `sensPanel`, caveats, `heroSynchrony` last on
Overview. Docs/Engine/Data views are single-column content views unchanged.

### 3.5 Phone behaviour (≤ 760 px)

- Order: topbar → product bar → lens row → context strip (horizontally
  scrollable chips or 2-row grid) → `stage-map` → `stage-evidence` → rest.
- `More filters & export` opens the bottom sheet; body scroll locks; focus
  returns to the trigger on close.
- No sidebar column; the existing drawer toggle remains in the topbar.
- The strip never hides the era pill, data-currency chip, or "projections are
  not forecasts" statement (`navAudit` N1–N5 keep gating this).

## 4. What changes in the code — file by file

| File | Change | Risk / mitigation |
|---|---|---|
| `index.html` | (a) add `.context-strip` markup under `.tab-lenses` (moves existing selects by id; no id renames); (b) add `.details-drawer` + backdrop + trigger button; (c) wrap existing panels in `.stage-grid` → `.stage-map` / `.stage-evidence`; (d) add receipt chip group in topbar; (e) trim `ask-band` to 4 chips | All panel/control IDs unchanged → JS bindings untouched; one PR per view group |
| `assets/css/style.css` | New section "v3 shell": `.context-strip`, `.stage-grid`, `.stage-map` (sticky), `.details-drawer`, bottom-sheet rules, General-mode column policy; reuse `--ws-*`, `--t-*`, `--tg*`; no new bare px without a token or decision note | Add tokens only where needed (e.g. `--strip-h`, `--drawer-w`) and document them |
| `assets/js/app.js` | New small `DIE.Layout` module: sync strip selects ↔ existing controls, open/close drawer with focus trap + `Esc`, sticky map measure, body class `data-mode`/`data-stage`; move quick actions in General | No analytics function changes; strip elements are the same selects/ids |
| `assets/js/analytics.js`, `charts.js`, `atlas.js`, `crossval.js`, `district-profile.js`, `engine-data.js` | Only resize/observer hooks where charts must re-fit the narrower/wider stage (Plotly `responsive` already on); no query or calculation edits | Verify charts re-fit at 360/768/1280/1600 px |
| `assets/js/i18n` / `hi.json` | New chrome keys for strip labels, drawer, receipt chips (English strings as keys; Hindi marked `pending-owner`) | `i18n_audit`, `i18n_deadkeys` gates |
| `scripts/consistency_check.py` | Not modified; new receipt reads metadata at runtime | Run full gate suite |
| `scripts/` (optional) | `layout_audit.py` static check: strip/drawer markup present, no duplicate ids, every strip select exists in JS bindings | Nice-to-have after PR1 |
| `docs/v3/04-layout-rework.md` | This proposal; updated with final decisions | — |
| `docs/v2/05-decision-register.md` | D37–D41 entries once ratified | Decision register owns the record |

### 4.1 Phasing (one PR/commit each, gates after every step)

1. **P1 — shell scaffolding (no visual change):** add tokens, `.context-strip`
   container, `.details-drawer` skeleton, `DIE.Layout`; nothing moved yet.
2. **P2 — Overview stage:** the only view reworked end-to-end (strip, drawer,
   two-column stage, phone pass, screenshots).
3. **P3 — Record lenses:** Historical, Events, Propagation.
4. **P4 — Era products:** Projections, Summary, Atlas, Cross-val, District.
5. **P5 — Sidebar policy + General/Scientific polish:** General default
   without sidebar; quick actions in strip; Engine/Data untouched except shell.
6. **P6 — gates + browser pass:** all routes EN+HI × General+Scientific at
   360/768/1280/1600; `consistency_check`, `i18n_audit`, `i18n_deadkeys`,
   `build_status`, `regression_check`, `build_drought_synchrony --check`,
   `DIE.navAudit()` 0, `DIE.panelAudit()` 0, `DIE.I18n.auditCoverage()` for new keys.

Each phase keeps every existing hash route, panel id and export contract.

## 5. Provenance and guardrails in the new layout

- **Receipt line stays visible:** topbar chip group (baseline, n districts, gap
  policy) + per-view footer receipt (source, era, window) as today.
- **Era identity:** product bar colour + era pill unchanged; the v3 new layer
  (`#impact`, ICRISAT/DES) will arrive later as a new product tab, not as a new
  colour inside Record.
- **No hidden data:** the drawer holds controls only, never the only copy of a
  receipt. Gaps stay rendered; hatching for "no agriculture record" comes with
  the impact layer, not this rework.
- **Interpretation guardrails:** correlation-not-causation, projections-are-not-
  forecasts and sample-`n` statements remain in the same panels, with the same
  string keys.

## 6. Open decisions for the Owner (proposed defaults)

| # | Question | Proposed default |
|---|---|---|
| **D37** | Adopt the three-zone shell (strip + stage + drawer) for v3? | **Yes** — implement P1–P2 on `v3-dev` first, Owner reviews Overview before P3–P5 |
| **D38** | Sidebar policy | **General:** no persistent sidebar (controls in strip + drawer, quick actions in strip). **Scientific:** pinned sidebar as today |
| **D39** | Which selectors are primary in the strip | Exactly the table in §3.2; everything else in the drawer |
| **D40** | Details drawer form | Right sheet on desktop (360 px), bottom sheet on phone; focus-trapped, `Esc`, trigger `aria-expanded` |
| **D41** | Insight card & Ask-the-record placement on Overview | `insightCard` stays above the stage, trimmed to 2 lines in General; `ask-band` becomes 4 compact question chips above the stage; hero stays last |

## 7. Verification of this session

- Audit measured against `index.html` (6,406 lines), `assets/css/style.css`
  (227,818 bytes), `assets/js/app.js` (184,848 bytes) and the 11 view ids.
- No code or data changed; gates untouched. `python scripts/check_gee_layers.py`
  and `consistency_check --check` re-run after the PROGRESS update.

## 8. Implementation status — P1 + P2 (session 124, 2026-12-17)

Built on `v3-dev`; `master` stays v2.1.0. Files: `assets/css/style.css` (v3 shell section + tokens `--strip-h: 44px`,
`--drawer-w: 360px`, `--ws-gap: 14px`), `index.html`, `assets/js/layout.js` (new, loaded before `layout-audit`),
`assets/js/app.js` (init/switchTab/Experience.onChange hooks; Overview ranking top 8), `assets/js/i18n.js`
(`#detailsDrawer` scope), `assets/i18n/hi.json` (+18 keys, `review: pending-owner`), `tour.html` (cache token).

| Area | As built | Note |
|---|---|---|
| Receipt chips | `#receiptChips` in `#topbarStatus`: `Baseline 1981–2020 · 724 districts · Gaps shown`; values parsed at runtime from `data/metadata.json` (`reference_period`, `spatial_units`), refreshed by `DIE.Layout.renderReceipt()` | Hidden ≤1520 px; `#chipAvail` steps aside ≤1700 px so the word mark never truncates at 1600 px |
| Context strip | `.context-strip` under `#tabLenses`: group captions (`Geography`, `Indicator`, `Observation date`), geo fields + period fields moved by `DIE.Layout`, `#stripIndicatorSelect` proxy synced both ways with `#indicatorList`, year/month controls, `More filters & export` trigger, General-only quick actions (Docs/Reset/Copy/Export) | One row ≥1025 px; horizontally scrolling row ≤1024 px; primary row + actions row ≤640 px; hidden on non-Overview tabs until P3/P4 |
| Details drawer | Right sheet 360 px desktop / bottom sheet ≤80 dvh phone; statically holds `#mapToolbar`, trend checkbox, `Export PNG`, Downloads link and the runtime receipt list; `#drawerPeriodSlot` receives the analysis-period fields on Overview; focus trap, Esc, inert `#topbar`+`#layout`, focus return | `DIE.Layout.open/closeDrawer`; receipt rows: Source, Era, Indicator, Window, Baseline, Coverage, Gaps |
| Overview stage | `.stage-grid` (`minmax(0,55fr) minmax(0,45fr)`; 1 column ≤1100 px): left `.stage-map` (sticky ≥1101 px) = `#mapPanel` + `#mapFoot` scrubber (`#dateSlider`, `#dateSliderLabel`, `#latestBtn`, `#datePanelMeta`) with the map rail as a 3-box strip under the map; right `.stage-evidence` = `#kpiRow` 2×2, `#evidenceLine`, `#tsPanel`, `#rankPanel` (top 8) | `.stage-grid` is outside `panelAudit`; `.ov-grid` is single-column (`#distPanel`, `#evoPanel`) so the audit reports zero findings; hero last |
| Ask band + insight | `.ask-band` is a compact row of four question chips (`.a`/`.go` hidden; `data-ask` routing unchanged); General `#insightCard` clamped to 2 lines | Copy unchanged, i18n keys unchanged |
| Sidebar policy | General on Overview: sidebar hidden (`html[data-experience="general"] body[data-tab="overview"] .sidebar`) and `#navToggle` hidden; other tabs keep the sidebar in General until P5 | Scientific keeps the sidebar on Overview: the Drought-indicator radio list + footer (geo/date/period sections moved out) |

Verification (session 124): `consistency_check --check` PASS (1031 facts, 30 surfaces); `i18n_audit --check` PASS;
`i18n_deadkeys --check` 0 unused; `build_status --check` PASS; `build_drought_synchrony --check` PASS;
`regression_check` PASS (735 values); `check_gee_layers` PASS. Browser/Edge audits: EN + HI × General + Scientific at
360/768/1280/1600 px on Overview, plus all 11 routes at 1280 px — `DIE.navAudit()` 0 findings, `DIE.panelAudit()` 0
findings, 0 console errors, no horizontal page overflow; indicator proxy ↔ radio sync, reset, extent/state change,
tab restore, General↔Scientific switch, drawer focus trap (40 Tabs), Esc + focus return exercised. Screenshots:
`sci-1600e`, `gen-1600e`, `p-sci-360e`, `p-gen-360e`, `hi-1280-drawer`, `p-hi-360` (temp review folder).

## 9. Tidy pass — D42 (session 125, 2026-12-17)

Owner feedback on the first P1–P2 build: too many stacked elements at the start of the page, and the right details
drawer read as a second sidebar beside the left rail. Applied `Die 3.0.md` (slim single-row top bar, one horizontal
strip of only the primary selectors, a single *More filters & export* popover, no second column):

- **Strip is one quiet row of values:** `.strip-cap` group captions and inline `.field-label` text are hidden; selects
  keep their accessible names and gain translated `title` tooltips (set as English keys so `i18n.js` translates and
  restores them). Selects are 11 px / 170–190 px wide, `--strip-h: 42px`. Result: one row at 1600/1280/768 px
  (previously 79 px two rows at 1280/1600), scrolling row ≤1024 px, two rows ≤640 px.
- **Ask band is one row:** four compact question chips (30 px) plus `Or go back to 1901 →`; the heading is `sr-only`
  and the "Every answer carries its era, window and sample size." guardrail is the band's `title`. One horizontally
  scrolling row on phones (previously 169 px tall).
- **Topbar:** `#chipDate` and `#chipAvail` are hidden ≤1700 px (era pill + data currency stay; receipt group above
  1520 px). The word mark stays full at 1600 px.
- **Popover instead of a right drawer (amends D40):** on desktop the `More filters & export` panel is an anchored
  380 px card (max 560 px) below the strip trigger, rounded and shadowed, non-modal (no backdrop/inert/scroll lock;
  `aria-modal="false"`). It closes on outside click, `Esc`, or when the trigger scrolls out of view; focus returns to
  the trigger. Phones ≤760 px keep the modal bottom sheet (backdrop, inert, focus trap, 80 dvh).
- **Sidebar labels:** indicator family headings shortened to Meteorological / Water balance / Land surface
  (`filters.js` + `hi.json`).
- Measured at 1600 px: stage top moved 360 → 283 px (Scientific) and → 260 px (General); at 360 px Scientific
  471 → 334 px. Audits stay at 0 findings; screenshots in the session's `v3-review2` folder.

## 10. Session 126 — D43 sidebar retirement + P3 start

Owner: *"if indicator are already on the strip what is the purpose of left side sidebar, sort this and start P3."*
- **Sidebar retired on the four Record lenses** (`overview`, `historical`, `events`, `propagation`) in both modes; the
  workspace goes full-width and `#navToggle` is hidden on those tabs. The strip indicator select carries family
  `<optgroup>`s (translated through the i18n `label` attribute).
- **Strip on all four lenses:** Historical/Events = geography · indicator · analysis period (From, To, Season);
  Propagation = geography · indicator pair (`#propIndA/B` moved out of the retired `#propStrip`) · analysis period;
  Overview unchanged (geography · indicator · year/month). All hold one 42 px row at 1280 and 1600 px.
- **Popover per lens:** Events → *Event definition* (minimum duration, truncation level); Historical → *Chart display*
  (trend granularity); Overview keeps analysis period, map/chart display and Export PNG; receipt block on all four.
- **Stage-grid:** Historical → B/C map sub-tabs left (one map at a time, Leaflet resized on switch), historical summary
  + frequency + trend right, recurrence + ranking table full width below. Propagation → district pattern map left,
  lag cross-correlation + heatmap right, single-date comparison + capability note below.
- **Events** stays table-first full-width for now with the strip + popover applied; its stage layout (timeline/map vs
  catalogue) is the next P3 step.

## 11. Session 127 — D44 product-bar hint + Events stage

- **D44:** every view's `.vi-hint` text and `.vi-actions` links now live at the right end of the product row
  (`#tabHint` inside `.tab-row`), swapping dynamically with the active view (`DIE.Layout.updateTabHint`); the
  `.view-intro` strips are hidden. Hint text ellipsizes, drops ≤1100 px (actions stay), whole hint hidden ≤760 px.
  Overview stage top at 1600 px: 227 px Scientific / 204 px General (previously 283 / 260).
- **Events stage (P3 complete):** `evtTimelinePanel` + `evtDetailPanel` on the left (detail opens below the timeline
  when a catalogue row is chosen), `evtDistPanel` + `sensPanel` on the right, `catPanel` (catalogue table) full width
  below. `catPanel` keeps search/year filter/CSV; event definition controls remain in the popover.

## 12. Session 128 — D45 shell consistency + P4 stages

- **No sidebar anywhere:** `.sidebar`, `.nav-toggle` and `.scrim` are hidden on every tab; the context strip is
  present on every view with **quick actions in both modes** (Docs / Reset / Copy link / Export) and the
  `More filters & export` popover. Sidebar consoles are retired (Projections Selection panel, Atlas scrubber anchors
  and the docs navigation remain in their views). Phone topbar is always `brand nav`.
- **P4 stages built:** Summary (banner + control panel; stage: change map left, trajectory + per-state summary right;
  caveats below), Atlas (banner; time scrubber panel; stage: reconstruction map left, class shares + reading guide
  right), Cross-validation (banner + control panel; stage: divergence map left, KPIs + monthly agreement right; district
  evidence table + caveats below).
- **Projections and District** receive the same shell (no sidebar, strip, dynamic hint); their stage layouts and
  strip primary selectors are the next P4 increment.
- Quick Export routing in `app.js` adds Summary → `sumCsvBtn`, Cross-validation → `cvCsvBtn`.

## 13. Session 129 — D46 app-footer

Consistent compact footer on every view: one-line author credit (Ankit Deshmukh, Ph.D. · Assistant Professor, Dept. of
Civil Engineering, PDEU · email · ankitdeshmukh.com · ORCID), runtime data-source line built by
`footerSourcesText()` from `data/metadata.json` (CHIRPS v2.0 precipitation · ERA5-Land PET & soil moisture · MODIS
MOD13A3 NDVI · Drought Atlas of India v2 (SPEI reconstruction) · CMIP6 ensemble (8 models) · IMD gridded benchmark
(validation) · India district boundaries), disclaimer, compact links (Manuscript PDF, Source Code, Research, Tools,
Blog, full provenance) and version. Phones ≤760 px: the footer shows a single info `ⓘ` button; tapping opens the panel
as a bottom sheet (backdrop, Esc/close, focus return — `DIE.Layout.wireFooter`).

## 14. Session 130 — D47 footer alignment + P4 Projections / District

- Footer: standard desktop 2-column grid (full-width credit row, Data sources | Disclaimer columns, links + version row); mobile left-aligned pill “About this site” opening the sheet.
- Projections: #projectionsStage (map left; band + ranking right), divergence + future-events panels full width below; projVariable/projStatistic/projWindow moved to #stripViewSlot; top .panel-grid single column so the audit stays clean.
- District: geography, indicator proxy and year/month on the strip (previously hidden with the sidebar); district stage layout remains the next P4 item.

## 15. Session 132 — D48 P4 finished

- Era products: strip primary selects for Projections (indicator, statistic, window, geography), Summary (variable, window, metric), Atlas (timescale, month), Cross-validation (variable, metric); secondary scenario / custom-year controls in the popover View options; redundant Selection panels hidden (strip Export/Copy cover CSV and share).
- District: #districtStage long-term trend left, drought events + era context right; headline and all-indicators strip full width above.
- Next: P5 polish (General/Scientific, Hindi residue) and P6 full gates/screenshots.

## 16. Session 133 — D49 hero polish + P5 shell polish

- Hero: map and matrix side by side (stacked ≤1024 px), combined legend (clusters + correlation ramp), shared read-me + provenance, icon-only full-screen control, PNG export removed.
- P5: one shell everywhere confirmed — no sidebar on any tab, strip quick actions in both modes, dynamic product-bar hint, anchored popover, District and era-product controls on strip / View options. P6 full gate matrix remains.

## 17. Session 134 — D50 hero mobile + language switch; P6 regression

- Mobile hero: title 19 px, compact legend, gist-only inline note, full read-me + provenance in an info-button panel (icon beside full-screen control).
- Topbar language: segmented EN | हिंदी pill, active option in accent; EN allowlisted.
- P6 regression pass: 11 routes clean at 1280, General + 360/1600 hero checks; remaining P6 = full EN/HI × mode × width screenshot matrix and final release checklist.

## 18. Session 138 — D54 design-philosophy pass (steps 1–5)

Owner's five-step pass applied without removing content or changing data/SQL.

1. **Breakpoints:** all 760px phone media blocks and layout.js matchMedia checks move to **820 px** (25 CSS blocks + coarse-pointer/topnav short-label queries + 4 JS checks), so the drawer/tablet state changes at one predictable width.
2. **Analysis vs utilities:** ERA_TABS = {projections, summary, atlas, crossval} and TOOL_TABS = {engine} join the product bar; Engine Lab moves into the right-aligned .tab-tools rail (hairline separator, hidden in General), separated from analytical tabs.
3. **Epistemic visibility:** How to read this / Engine status amber .note-pill buttons in each panel title row open the shared #notePop dialog (popover on desktop, bottom sheet ≤820 px, focus return); caveat/status panels are hidden until opened, never deleted and no longer buried in View options. .panel-grid.is-stripped hiding is removed.
4. **Drawer:** #drawerCount badge on More filters & export reflects active non-default filters (geography once; Extent/State/District counted as one), #drawerResetBtn resets every drawer filter; watchBreakpoint listens to both the media-query change and resize; drawer fields use one label-above-input layout on the compact control scale.
5. **Export verbs:** Export … for data/product actions, Download … (Markdown) for documentation, Copy citation; footer keeps short stable Export with workspace tooltip. Hindi keys updated for every renamed string; cache token 2026-12-18g.

## 19. Session 139 — D55: D54 follow-through and visual polish

Owner: "check all the met and make this better" (same five constants). Audited all five and closed the
remaining gaps:
- **Epistemic visibility (step 3):** Projections' *Store status*, *Selection check* and *Maintenance & known
  limits* panels now sit behind an inline amber **Data status & limits** pill beside the Map title. The pill opens
  all three original panels together in the shared note popover (#projMetaPanel, same ids and writers); View
  options keeps only scenario + custom years.
- **Active count + reset (step 4):** the drawer badge now also counts non-default Overview display choices
  (colour mode, basemap, layer switches, trend line) and Reset restores them (plus the unchanged canonical
  filter reset); removing the last redundant .hero-read-panel[hidden] !important override.
- **Verbs + separation (steps 2, 5):** Download failed toasts → Export failed; hidden selection-panel
  Download captions → Export; a quiet hairline separates topbar interface controls from Tour/Docs; Engine
  Lab keeps its right-aligned tool rail; Hindi keys added for the new strings; cache token 2026-12-18i.
- **Context-strip rhythm (Owner follow-up, same session):** every strip select now has the same height/padding
  and 8 px intra-group gap; a vertical hairline separates different groups (geography | indicator | time/window |
  statistic), including between Projections / Drought to 2100 / Atlas / Cross-validation fields. Era-product
  fields shrink to their select (the inherited 170 px min-width left 50–75 px holes); Propagation inline
  Lead/Response labels move to tooltips/aria so geography | pair | period sit on one row at 1280 px. The drawer
  removes vertical rules and stacks full-width.
- **Title-bar grouping mechanics (Owner follow-up, same session):** every destination keeps the same
  two-row title bar (product group + lens row). Atlas, Engine Lab and Documentation now show their single
  lens row (existing hidden lens lists + new #tabData for Documentation) so the chrome height is constant
  (106 px at 1280) and content no longer jumps 29 px between tabs. Product tabs reserve a 1 px transparent
  border, so the active solid fill no longer changes tab widths or shifts the bar; Engine Lab shares the same
  tab padding; product groups no longer shrink under the hint (the hint ellipsizes); navAudit allows the docs
  reference group. Cache token 2026-12-18j.
- **Verification:** focused 33-check pill/drawer pass + 158-check strip-rhythm pass green; 88-cell matrix
  (360/768/1280/1600 × EN+HI × 11 routes) 0 navAudit / panelAudit / overflow / console failures (one footer-label
  sampling race in the harness on hi 1600 propagation; direct recheck of all 11 HI routes translated); static gates PASS.

## 20. Session 140 — D56: Engine Lab redesign

Owner: *"lets redesign engine lab, add a bar graph horizonal that talks about the data availability. Make the it look better, it can be more
compated 2 column layout, some visulization more prebuild query etc."*
- **Top pair:** Data availability panel (subject of the request) renders one row per catalog variable with three thin lanes on a shared
  1901–2100 axis (Era A olive / Era B green / Era C terracotta; spans computed from catalog paths + metadata availability, file counts from
  catalog leaves; overlaps stacked, never merged) + era legend totals + `Catalog` table (all 11 variables, compact font, full height).
- **Two-column workbench:** left = compact Query builder (same fields/ids, two-up layout) above a visible **Prebuilt queries** list
  (11 grouped queries, each loads SQL into the editor and syncs the pattern select: existing 6 + SMA anomaly, SMA missing-value audit,
  lowest-15 SPI-3, Atlas 2002 SPEI-12 anchor, Era C 2040 median anchor). Right = SQL editor (compact action row, pattern select width 205 px,
  collapsible) + automatic result preview (signed horizontal bars, first 12 rows, label + numeric heuristic, BigInt counts handled) + full
  table + CSV. Single column ≤1100 px / ≤820 px.
- **Preserved:** every old control id/handler, `#elStatusPanel` / Engine status pill, catalog, SQL guide, export header and missing-value
  rules (R10). No synthetic points. Hindi keys added for new labels/group titles; cache `2026-12-18m`.
- **i18n robustness:** i18n.js schedule now retries (keeps pendingNodes) when a DOM mutation lands during an applying pass, so the footer Export label no longer intermittently stays English after a Hindi tab switch. Cache token `2026-12-18m`.
- **Verification:** focused browser pass: chart 11 rows/3-era legend, two-column layout at 1280 & stacked 768/360, 11 presets all executed
  against the published Parquet store (table rows + 9/11 result previews; single-row coverage audit correctly has no bars), zero console
  errors on fresh loads, navAudit/panelAudit clean; full 88-cell matrix × EN/HI × 4 widths clean; static gates PASS.

## 21. Session 141 — D57: District profile reorganised + human brief

Owner: *"the 'district profile' is all mess, make it follow new organizing principle"* and the headline *(example sentence with "274 of its 544
valid months (50%)" / "15% of months in the analysis period…")* should be understandable to a farmer or layman.
- **Markup:** removed the standalone `dp-toolbar` row (Back to the record / Copy link now sit in the brief header actions); added the brief's
  status tile (`#dpStatus`) and exact-figures line (`#dpNumbers`); moved **All indicators this month** into the right half of the two-column
  stage beside **Long-term trend**; **Drought events** is full-width below; **Era context** is full-width below that with 3 cards in a row.
- **Headline (`district-profile.js`):** plain-language sentences first — what this month is (e.g. "In Sep 2026, Ahmedabad is Near normal for
  SPI-6."), what that means for the time of year, how unusual it is ("drier than about 99% of months on record" / "about half of the months on
  record were drier…"), and drought frequency as "about 1 month in 6" — worded for SPI/SPEI (rainfall dryness), SMA (soil moisture) and VCI
  (vegetation condition / stress). Exact counts and percentages remain in the small `In numbers:` line and the provenance receipt.
- **Indicators:** `.dp-strip` is a fixed 2-column tile grid (5×2) inside the stage; skeleton states unchanged; strip note is plain language.
- **Responsive:** brief stacks below 820 px, status tile becomes a horizontal strip on phones; era cards stack at ≤1100 px; `layout.js`
  re-centres the active lens tab after a breakpoint-resize (navAudit N5 fixed for desktop→phone resize on District profile).
- **Readability polish (Owner):** `.dp-line` body copy raised to 15 px (lead 19 px; 18 px on phones), bold key terms in the lead take
  the surface accent-ink, the status tile gets a 3 px edge in the data class colour, and all plain-language sentences drop em dashes
  (colons, commas, full stops). Cache `2026-12-18q`.
- **Hindi footer label:** `syncSidebar` now writes `DIE.I18n.t('Export')` directly (no flash of English while the observer pass is pending).
- **Verification:** 25-check focused browser pass (near-normal Sep 2026 SPI-6, extreme Jul 2002 SPI-3, VCI Feb 2002, Hindi, 360 px stack,
  navigation/panel audits, zero console errors) green; full 88-cell matrix clean; static gates PASS.

## 22. Session 142 — D58: merge UI progress to live master; data collection workbook

Owner: progress till now stays under current live version (no v3.0 bump), merge into live master and finish; collect agriculture + socio-economic
data next week. Fast-forward merged `v3-dev` into `master`; metadata version remains 2.1.0. Created one-file collection workbook
`D:/OneDrive/Desktop/DIE_v3_Agriculture_SocioEconomic_Data_Template.xlsx` with 15 sheets (README; 724-district crosswalk; DES APY; ICRISAT
crops/inputs/wages-prices/households-infra/environment; MGNREGA; VIIRS; cross-sections; GEE C2–C5 monthly + static schemas; data inventory;
column dictionary). v3 impact build (`#impact`, crosswalk/ingest, GEE runs) paused until data return.

## 23. Session 146 — D61: mobile strip keeps one essential selector + Filters + corner trigger

Owner: mobile General "More filters & export" sheet showed map-type dropdowns as small windows, and every mobile view only exposed the long filter/sheet button. Asked for one essential dropdown on the strip and a corner "filters +" trigger instead of the full "filters and export" label.

- **Strip:** `DIE.Layout` maps one essential selector per tab (`MOBILE_ESSENTIAL`): Drought indicator on Overview/Historical/Events/District, Lead indicator A on Propagation, `projVariable`/`sumVariable`/`atlasVariable`/`cvVariable` on the era products. The essential control stays full-width on the strip; all other visible primary filter wrappers move intact into the sheet's Filters section so handlers, ids and drawer form styles stay intact. Engine Lab and Documentation have no primary selector, so the empty primary area is hidden and the corner trigger right-aligns.
- **Sheet trigger:** compact corner chip "Filters +" (Hindi "फ़िल्टर +") with the active-count badge; desktop keeps "More filters & export"; aria-label/title still build from "More filters & export · N active filters". Quick actions stay in the sheet quick row.
- **Dropdowns:** moved `.proj-field` wrappers and `.map-toolbar` selects inherit the shared full-width drawer field/label rules (≥174 px, full 358 px at 390); emptied group slots get `.mobile-group-empty` because whitespace text nodes defeat `:empty`. Hindi "Filters" drawer heading added.
- **Verification:** 120-cell browser matrix (360/1280 all 11 routes, 492/768 smoke; General + Scientific; EN + HI) 0 failures, navAudit/panelAudit clean, no overflow/console errors, resize round-trips and drawer change/reset/Esc pass; static gates PASS. Cache token `2026-12-19a`.

## 24. Session 147 — D62: Filters + sheet scrolls from any control

Owner: the filter sheet had a scrolling issue on the current mobile state. Touch-event reproduction showed swipes starting on a full-width dropdown were swallowed by the native select (`#drawerBody.scrollTop` stayed 0), while swipes from labels/gaps scrolled normally. Fixed with `.drawer-body { min-height: 0; -webkit-overflow-scrolling: touch; }` and `touch-action: pan-y` on drawer selects, inputs, textareas, buttons, switches, checks, `.map-ctl`, `.field`, `.proj-field`; taps/pickers/keyboard focus and desktop wheel scroll are unchanged. Verified with touch-drag tests from every visible control (all scroll 105–145 px per 120 px drag; 0 failures/console errors) including 360 px Hindi Overview; desktop popover unchanged. Cache token `2026-12-19b`.

## 25. Session 148 — D63: Labels toggle must not scroll the sheet itself

Owner: choose Filters +, scroll to Map & chart display and toggle Labels — screen broke. Reproduction (390 px, real click): focusing `#tgLabels` caused browser focus-scroll on `.details-drawer` (an `overflow: hidden` scroll container), setting its `scrollTop = 265`; the sticky header stayed while `.drawer-body` slid up underneath and a blank band opened below. Fix: `.details-drawer` uses `overflow: clip` (with `overflow: hidden` fallback), so the outer sheet is never scrollable; only `#drawerBody` scrolls. Verified Labels on/off leaves `drawer.scrollTop = 0`, `body.scrollTop = 563`, switch at y=528, no errors; desktop popover wheel scroll still works and corners unchanged. Cache token `2026-12-19c`.

## 26. Session 149 — D64: language pill at the extreme right on mobile

Owner: move the language toggle to the extreme right at least on mobile. `layout.js` `syncTopnavOrder()` physically moves `#langToggle` to the end of `.topnav` at ≤820 px (after the mode toggle, Tour/Docs icons and any fullscreen button) and restores its desktop slot above 820 px; DOM/tab order matches visual order both ways. At 390 px the pill sits at x 300–376 flush to the nav right edge; desktop 1280 px keeps mode, language, Tour, Docs, fullscreen. Resize round-trips pass with no overflow or console errors. Cache token `2026-12-19d`.

## 27. Session 150 — D65: General-only Record chip removed

Owner: in General there is only one item on tab "Record"; remove it completely for more vertical space, only in General view. CSS: hide `.tab-groups` in General (`data-experience="general"`), remove the lens-row `border-left`, and at ≤820 px hide the now-empty `.tab-row` (desktop keeps the dynamic hint). The lens row (Overview · Drought Events · District profile) leads General; mobile nav 119 → 85 px at 390 px, desktop 77 → 71 px at 1280 px. Scientific keeps its full product strip and mode switching hides/restores it cleanly; navAudit clean; 0 errors/overflow. Cache token `2026-12-19e`.
