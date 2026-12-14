# DIE v2.1 — Experience Modes and Hindi (Devanagari) Language Layer

*Doc 9 of the v2 suite. Planning record for milestone **M11** (post-release, 2026-12-13). Owner request: a top-of-page control offering a **General** (essential, few panels) and a **Scientific** (current, full) experience, workspace by workspace, plus **Hindi/Devanagari** support. This document is the implementation contract: what changes, what must not, and how each claim is verified. Decision register: **D27** (experience modes) and **D28** (language layer). The code remains the source of truth; if this document and the code disagree, the code wins and this document is corrected.*

---

## 1. Goal and non-goals

### Goal

1. A first-time visitor is asked once, in plain language, which experience they want: **General** or **Scientific**.
2. **General** shows the same record with **one or two answer panels per view**, no analytics lenses that need a methods primer, and no Engine Lab. It is not a reduced dataset: every number is identical to Scientific.
3. **Scientific** is the current v2.0.0 interface, unchanged in content and behaviour.
4. A **हिंदी / English** control switches the interface chrome to Devanagari, without changing a single number, chart value, classification or export.

### Non-goals (phase 1)

- No change to data, pipelines, Parquet, the catalog, metadata or any statistic (R1/R2/R10).
- No translation of: chart axes/legends/tooltips (Plotly canvas/SVG), dataset names (724 districts, 36 States/UTs), indicator codes (SPI-3, SPEI-12, VCI), units (`z`, `km²`, `%`), citation/DOI strings, export headers, code/SQL, methodology prose, figure captions or the manuscript.
- No new analysis, no new route, no re-derivation of any number.
- No dark mode, no PWA, no district-name transliteration, no voices, no latest-by-default (all separate adoption items, not this milestone).

---

## 2. Invariants that cannot break

| # | Invariant | Why | How it is protected |
|---|---|---|---|
| V1 | All 11 hash routes and `#/district/<id>` resolve | R8, published links | Route cycle in both modes and both languages |
| V2 | Shared study context and panel permalinks restore exactly | D14/D26 | Permalink round-trip with `exp`/`lang` present and absent |
| V3 | Numbers, classes, events, trends identical across modes/languages | R1/R2/R10 | DOM text extraction: KPI values, table first rows, CSV byte-equality |
| V4 | Exports (CSV/text/PNG/share card) unchanged, English, with citation headers | D15/R2 | Hash the exported CSV in General-Hindi vs Scientific-English |
| V5 | Charts and maps render at full size and stay interactive | D9/I1/D25 | Re-render on mode/language switch; `invalidateSize`/Plotly resize checks |
| V6 | `.panel-grid` rules D25 still hold (≤2 columns, no >100 px holes) | D25 | `DIE.panelAudit()` on every view in both modes |
| V7 | Keyboard, ARIA, focus order, 320–390 px overflow-free | R8/M7.3 | Chooser focus trap + Escape; axe/Lighthouse spot checks; scrollWidth = clientWidth |
| V8 | No console errors or warnings on any route | Standing gate | 11 routes × 2 modes × 2 languages |
| V9 | `selftest.py` 82 assertions + `regression_check.py` 735 values stay green | R7/M1.9 | Run before every commit |
| V10 | Boot remains usable if a preference is corrupt or storage is blocked | R3 | Try/catch, validation, English fallback |

---

## 3. Decision summary (recorded as D27/D28)

**D27 — Two experiences, one DOM.**
`document.documentElement.dataset.experience` is `general` or `scientific`. The mode only **hides declared panels and chrome**; it never removes markup, rewrites a number, or forks a rendering path. Advanced routes (`#historical`, `#propagation`, `#crossval`, `#engine`) open Scientific automatically, because a link to an analytical surface is an explicit request for it. The choice is asked once, then remembered in `localStorage['die.experience']`; an explicit `?exp=`/`#…?exp=` wins.

**D28 — Language is a chrome layer, not a data layer.**
`document.documentElement.lang` is `en` or `hi` and `body.dataset.lang` drives the Devanagari font stack. A dictionary maps **exact English strings** (and a few attribute values) to Hindi; no key is invented for a number. Missing entries fall back to English by construction, and `scripts/i18n_audit.py --check` fails on any untranslated string inside the declared chrome scope. Exports, charts, names and methodology stay English and are labelled as such.

---

## 4. Experience modes

### 4.1 Where the state lives

| Layer | Implementation | Rule |
|---|---|---|
| DOM | `<html data-experience="general\|scientific">` | One attribute; CSS and JS read it |
| CSS | `[data-experience="general"] [data-x="scientific"] { display: none !important }` | Hiding only; no layout clones |
| JS | `assets/js/experience.js` → `DIE.Experience` | `init()`, `set(mode, {persist, push})`, `applyView(tabId)`, `audit()` |
| Storage | `localStorage['die.experience']` | Validated to the two values; try/catch |
| URL | `exp=general\|scientific` (hash shared parameter and `?exp=` query) | Explicit URL wins over storage; Copy link includes it |
| Boot | chooser shown when: no stored value **and** no `exp` **and** no advanced route **and** no shared study parameters | Otherwise the documented default (Scientific) applies without friction |

**Why "ask once" is safe:** the chooser is rendered only after metadata is available and before the first view render; the data loads behind it. Choosing resolves a promise that `init()` awaits at the `routeFromHash()` step, so there is no double render and no flash of the wrong layout. Closing the dialog (Escape / ×) chooses Scientific and persists it, so the question is never asked twice. `?exp=scientific` bypasses it entirely — this is what the manuscript capture script will use.

### 4.2 Panel registry (General keeps one or two answer panels)

Declared in markup with `data-x="scientific"` on the panel, lens button or product group. Default (no attribute) = visible in both modes.

| View | General keeps | Hidden in General (`data-x="scientific"`) |
|---|---|---|
| Overview | intro, KPI strip, **insight flashcard**, `mapPanel`, `tsPanel`, `evoPanel` (the animated evolution — Owner: "animation is useful for people") | ask band, `rankPanel`, `distPanel` |
| Historical (lens) | — | whole lens (`#tabHistorical`, `#viewHistorical`) |
| Events | `catPanel`, `evtTimelinePanel`, plus `evtDetailPanel` when an event is opened | `evtDistPanel`, `sensPanel` |
| Propagation (lens) | — | whole lens; route opens Scientific |
| Cross-validation (lens) | — | whole lens; route opens Scientific |
| District profile | `dpHeadlinePanel`, `dpTrendPanel` | `dpStripPanel`, `dpEventPanel`, `dpEraPanel` |
| Projections (product) | — | whole product (both lenses); route opens Scientific (Owner: "projections we don't need in this") |
| Drought to 2100 (lens) | — | whole lens; route opens Scientific |
| Atlas (product) | — | whole product; route opens Scientific |
| Engine Lab (product) | — | whole product; route opens Scientific |
| Documentation | all sections | none (reference material is not an analytics lens) |

General therefore offers **one product — Record** (Overview, Drought Events, District profile) plus Documentation. Controls and the mandatory caveat/era panels are never counted as answer panels and are never hidden.

Panel counts are a **maximum**, not a target: if a panel is empty for the selected indicator it still hides through its existing empty-state logic. The caveat/reading-guide panels are never hidden where they carry the "projections are not forecasts" or era statement (R2/R9). A General view must never be left without its honest caveat.

**Declared pairs (D25 R3):** where a hidden panel was one half of a declared `data-span="half"` pair (Projections status+selection, Atlas class shares+reading guide), the surviving card is promoted to full width by `applyView()` so a lone half-width card cannot leave an empty column. `DIE.panelAudit()` is the proof.

### 4.3 The control

One **swap button** in the topbar, before the help utilities:

- It names the view you would switch **to** — **General** in Scientific, **Scientific** in General — with a two-arrow icon; Hindi **सामान्य** / **वैज्ञानिक**. The current mode is stated by the button's position in the flow, its tooltip (“Currently: Scientific view”) and the chooser copy; the action is never ambiguous.
- 30 px tall, 9 px radius on desktop; 34 px on phones (D23). The text label shows above 1420 px; from 1101–1420 px it is icon-only (30 px) and at ≤1100 px it is a 38 px icon target. `aria-label` and the shared `data-tip` explainer carry the words at every width.
- `aria-pressed` is deliberately **not** used: this is an action (“switch to X”), not a toggle that reports its own state. Keyboard: Enter/Space activates, focus ring from `--accent` (D22).
- Switching marks every view dirty and re-renders the current view, so Plotly/Leaflet size themselves in visible containers. It never reloads data or the indicator.
- Direct links to advanced routes auto-select Scientific and update the control; no toast, no modal, no surprise. Auto-selection is **not persisted**: a later bare visit still asks once.
- To keep the one-row topbar honest at 1441–1750 px, the descriptive **Data mode** chip is hidden in that band (it already was below 1440 px); Documentation → Data status still states it. The control then fits without lapping the word mark at 320–1920 px (measured).

### 4.5 Mode chrome identity (added after the Owner's first review)

The two modes are also visually distinct, so the switch is legible at a glance:

- **General** carries one warm **clay** chrome (`--exp #8f5127`, ink `#6f3d1c`, soft/line variants — Owner: "some earthy warm color") as a **quiet band rather than a slab** (Owner 2026-12-14: "add more subtle colour on header of general, current colour is too aggressive"): the header background is the clay mixed **12 % into the paper** (`--exp-wash`, `color-mix`, with `--surface-2` as the no-color-mix fallback), a 45 % clay hairline runs beneath it (`--exp-edge`), and the word mark takes the clay ink while controls keep the standard ink/paper styling (so they inherit the normal focus rings and hover tints). The header is slimmed — 52 px min-height, 30 px logo, no brand sub-line, no author link (the credit stays in the footer and Documentation), and the View/Availability chips hidden because the rail and panels state the same facts. The **era pill and the data-currency chip never hide** (R2 era honesty, D20 freshness), and the product row carries its lenses on **one line** (General has a single product, so the two bars merge; the lens strip keeps its horizontal scroll on phones).
- **Scientific** keeps the committed per-surface hues of D22 (Overview sage, Historical blue, …) and the 64 px header with all chips. This is mode identity, not a theme picker: it follows `data-experience`, is never stored separately, and never touches data colour (R2/R9/D10).
- Measured: General topbar 52 px **clay wash** (`color-mix(#8f5127 12%, #fbf7ee)` ≈ `#eee3d6`) with a clay hairline, clay-ink title (7.0:1 on the wash; utilities 4.7:1), one-line product+lens row (`groupsTop = lensesTop`, nav 33 px tall, lens label hidden), era pill on paper `#fbf7ee`, `scrollW = clientW` at 1286 and 390 px (phones scroll the lens strip inside the line, nav 40 px); Scientific restores the two-row paper header, `#4e6b5a` on Overview and `#3f5f86` on Historical, all chips visible. Route sweep: 11 routes × 2 modes × 2 languages = 44 combinations (110 runs including 760/390/320 px), 0 console errors, 0 overflow (re-run after the flashcard landed). Chart chrome re-tints on a mode switch (`applyAccent()` in the change hook).

### 4.7 Insight flashcard (added after the Owner's first review, General only)

A rotating **"Did you know"** card sits where the ask band sits in Scientific (`#insightCard`, `data-x="general"`, so it is invisible in Scientific). Facts are of two kinds only:

- **Computed from the loaded record** (`assets/js/insights.js`, counts over the shipped values, never invented — R3/R10): drought-district count for the observed month ("In Jul 2002, 410 of 724 districts were in drought"), months-in-drought for the selected district ("Surat has spent 57 of the last 547 months in drought"), the district's longest qualifying run, and the record's own size ("547 monthly maps for SPI-3 since 1981-03"). A selected district leads the rotation with its own story.
- **Standing guardrails** (R2/R9): the drought definition (index ≤ −1.0), the three-era statement ("…never mixed"), and "this is a research archive, not an operational warning — for live warnings see IMD or the India Drought Monitor."

Rotation is 8 s with a crossfade, pauses on hover/focus, is disabled under `prefers-reduced-motion` (the next button still works), refreshes on every rotation and on `renderAll`, and all wording goes through `DIE.I18n.t()` so Hindi uses the same templates. Measured: General shows `mapPanel, tsPanel, evoPanel` plus the card; Scientific shows the ask band and 5 panels; the district permalink updates the card ("Surat… 57 of 547"); the card is idle (not rotating) while Scientific is active.

### 4.6 Narrative around the switch

- General intro line on Overview: "The short answer: where drought is, how severe, and how it has moved. Switch to Scientific for every lens, method and export."
- Scientific intro: existing copy.
- The switch is also present in `tour.html` as a text link (`index.html?exp=general` / `?exp=scientific`) so onboarding teaches both doors.
- Reset filters does **not** reset the experience or language (they are preferences, not study context, D26).

---

## 5. Hindi (Devanagari) layer

### 5.1 Fonts — correction to the supplied snippet

**Poppins has no Devanagari coverage**, so the supplied Google Fonts link would render Hindi with a system fallback (or tofu). The committed pairing:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Serif+Devanagari:wght@400;600&display=swap" rel="stylesheet">
```

- New tokens `--font-hi` and `--serif-hi` in `:root`; `body[data-lang="hi"]` remaps `--font` and `--serif` to `"Inter", "Noto Sans Devanagari", …` and `"Literata", "Noto Serif Devanagari", …`. Latin glyphs stay Inter/Literata; Devanagari glyphs fall through per glyph.
- `--mono` is unchanged (IBM Plex Mono); code, units and SQL stay Latin.
- `line-height` for `[lang="hi"]` body copy is raised one step (matras clip in tight 1.15 line boxes); buttons/chips are tested at 30/34 px and 10.5 px micro-copy.
- `display=swap` + preconnect; no render-blocking font load, no layout shift beyond the existing topbar remeasure.

### 5.2 Engine

`assets/js/i18n.js` (loaded before `app.js`), dictionary `assets/i18n/hi.json` (fetched only when Hindi is active):

```
DIE.I18n = {
  lang,                     // 'en' | 'hi'
  ready(),                  // resolves after the dictionary loads
  set(lang, {persist, push}),
  t(key, vars),             // dynamic templates: "Updated · {v}"
  apply(root),              // translate a subtree now
  formatMonth(ym),          // "जुलाई 2002" with Latin digits
  audit()                   // coverage report in the console
}
```

- **Dictionary keyed by exact English text** (not by hand-assigned ids). This is deliberate: `index.html` is 286 KB of hand-formatted markup and re-serialising it to inject 700 `data-i18n` attributes is the largest breakage risk in the whole milestone. Text keys leave the HTML byte-identical, and a missing key is visible to the audit rather than silently untranslated.
- Text nodes are walked with a `TreeWalker`; nodes under `script, style, code, pre, kbd, samp, .mono, .plotly, .leaflet-container, [data-i18n-skip]` are skipped. Leading/trailing whitespace is preserved. Original English text is kept in a `Map` so switching back is lossless.
- A scoped `MutationObserver` (`#topbar`, `#sidebar`, `#workspace`, `#toastStack`) translates nodes added by lazy panels. A `WeakSet` and a re-entrancy flag prevent loops; work is debounced 50 ms. Hidden views are skipped until shown.
- Attribute translation covers `title`, `aria-label`, `placeholder`, `data-tip-title`, `data-tip-body` from a second dictionary section (`"@attributes"`), so tooltips do not stay English behind a Hindi button.
- Dynamic strings are changed at their call sites to `DIE.I18n.t('Updated · {v}', {v})` (topbar chips, availability, KPI sub-labels, toasts, "Showing X of Y", "n = …" notes). About 20 call sites, listed by `rg "textContent = '"`.
- `document.title`, `<html lang>`, `meta[name=description]` (optional) follow the active language.
- **Persistence/URL:** `localStorage['die.language']`, `?lang=hi`/`#…?lang=hi`; explicit URL wins. **Default is English for every first visit** (amended 2026-12-14 at the Owner's instruction: "make default language english only"): the browser's `navigator.languages` is not consulted, so a Hindi reader on an English browser — or a shared screen — opens in English. Hindi is entered by the topbar control, a stored `die.language`, or an explicit `?lang=hi` link, and that choice persists. No language chooser, no reload.
- **Export guard:** `DIE.App.citationText()`, CSV/text headers and the share card are hard-coded English and explicitly excluded from translation (D15). A Hindi user downloads the same scientific artefact as an English user.

### 5.2b The standing i18n rule (added in M11.4: "use some standard js library or framework… follow some rule so this will work everywhere")

The project stays dependency-free (no FormatJS/polyfill bundle on a static host), but the **message-layer conventions are the standard ones** — keyed catalogs, ICU-style `{var}` templates, declarative attributes, and translate-at-source producers. Every future string follows five rules:

1. **Static chrome** needs no markup edits: the exact rendered English string is the dictionary key (`assets/i18n/hi.json`, `simple-en.json`), applied by the text-node engine with English fallback by construction.
2. **Composed strings** are built with `t('English template with {var}', vars)` — the English template *is* the key, so a missing translation can never blank the interface; `DIE.App.t` and `DIE.Filters.t` share the same contract.
3. **Labels are translated at their source producer**, never at every composition site: `DIE.dates.label()` renders months in the interface language (Latin digits), `DIE.Filters.regionLabel()` for "All India", `DIE.classify()` for class labels, `DIE.meta.temporal_resolution`/`spatial_units`/`disclaimer` via keys. Anything composed from them ("SPI-3 · पूरा भारत · जुलाई 2002") becomes Hindi automatically.
4. **Never translated**: data values, district/state names, scenario and indicator codes (SPI-3, SSP2-4.5), units, chart-internal Plotly text where it is data, citation strings, export headers, `metadata.json` provenance fields other than the displayed disclaimer, code/SQL, and the long-form Documentation bodies (the data route's ~720 prose nodes are the declared English reference surface).
5. **Coverage is testable page by page**: `DIE.I18n.auditCoverage()` (in-app) walks the *visible* chrome and lists prose a Hindi reader still sees in English, excluding skip zones, numbers, proper nouns and the contract allowlist. The M11.4 sweep (Scientific mode, 11 routes) measured:

| Route | Visible English prose nodes left (phase 1 end) |
|---|---|
| overview | 27 (the Scientific ask band + question cards) |
| historical | 56 (view-intro sentences, stat labels) |
| events | 20 (event-definition notes) |
| propagation | 38 (lag/correlation notes) |
| crossval | 38 (comparison notes) |
| projections | 95 (rail readouts, status notes) |
| summary | 47 (framing notes) |
| atlas | 26 (reconstruction notes) |
| engine | 36 (engine status notes) |
| data | ~723 (long-form documentation — declared English by contract) |
| district profile | 34 (era-context notes) |

Everything General-mode readers see — chips, KPI strip, receipts, panel metas, footer, insight card — is translated; the residue is Scientific panel notes and prose, which are the M12 content pass together with the documentation bodies.

### 5.3 Chrome scope (phase 1)

Translate: product/lens labels, topbar utilities and status chips, sidebar headings/labels/options where they are prose (not indicator codes), panel titles, panel notes and reading guides, KPI labels/sub-labels, table headers, buttons, toggles, empty states, toasts, the mode chooser, the tour's navigation chrome, and the ~50 glossary terms in §7.

Explicitly **not** translated and marked with `data-i18n-skip` where needed: district/state names, indicator ids/labels (`SPI-1`…), chart internals, numeric values, dates in axes, citation/DOI, export headers, SQL, code, units, manuscript links, and methodology/doc bodies. A short Hindi note appears once in Documentation: "तकनीकी दस्तावेज़ अंग्रेज़ी में हैं" (technical documentation remains in English), which is honest rather than a half-translated page.

### 5.4 Translation honesty

- The dictionary carries `_meta: { language: "hi", review: "pending-owner", updated: "2026-12-13" }`. Until the Owner signs off, the language control shows **हिंदी (β)**; after review it becomes **हिंदी**.
- Technical terms use the standard Hindi term with the English acronym in Latin on first use in a view: e.g. "मानकीकृत वर्षा सूचकांक (SPI)".
- No machine-generated district names, no invented official terminology, no translated numbers.

---

## 6. File-level change map

| File | Change | Risk control |
|---|---|---|
| `index.html` | topbar mode + language controls; chooser dialog markup; `data-x="scientific"` attributes; Devanagari font link; two script tags; ASSET_VERSION bump | Additive markup; IDs new; no existing id changed |
| `assets/css/style.css` | mode/chooser/segmented-control styles; `[data-experience]` rules; `body[data-lang="hi"]` font remap and line-height; tokens `--font-hi`, `--serif-hi` | New block, no existing rule rewritten except the font token remap scoped to `[data-lang=hi]` |
| `assets/js/experience.js` | new module (mode state, chooser, URL/storage, `applyView`, `audit`) | Standalone; no analytics imports |
| `assets/js/i18n.js` | new module (text/attribute translation, observer, month names) | Standalone; no-op in English |
| `assets/i18n/hi.json` | new dictionary (chrome keys + attributes + `_meta`) | Additive data file; audited |
| `assets/js/app.js` | boot await for chooser; `switchTab` → `Experience.applyView`; mode switch re-render; ~20 `t()` call sites | Small named hooks; existing flow untouched otherwise |
| `assets/js/permalink.js` | serialise/apply `exp` and `lang` | Validated values only; unknown ignored |
| `assets/js/filters.js` | no behavioural change; translate dynamic labels via `t()` | Same numbers, same defaults |
| `tour.html` | mode links + language chrome (optional phase 2 of the milestone) | Static page, same design system |
| `scripts/i18n_audit.py` | new: coverage/placeholder/attribute audit, `--check` for CI | Fails on missing chrome strings |
| `scripts/capture_screenshots.py` (manuscript) | append `?exp=scientific` to all captures | Preserves published figures |
| `.github/workflows/ci.yml` | add `i18n_audit.py --check` | New gate only |
| `docs/v2/05-decision-register.md` | D27, D28 | This document is the long form |
| `docs/v2/02-roadmap-milestones.md` | M11 task table + exit gate | Plan |
| `PROGRESS.md` | session log, next task, status | Required by R6 |

No file under `data/`, `data-pipeline/`, `gcm-pipeline/`, `atlas-pipeline/`, `validation-studies/`, `scripts/regression_check.py` or `manuscript/` changes except the capture URL suffix.

---

## 7. Glossary to lock before translation (Owner review)

| English | Hindi (proposed) | Note |
|---|---|---|
| drought | सूखा | |
| drought conditions | सूखे की स्थिति | |
| severity | तीव्रता | |
| duration | अवधि | |
| frequency | आवृत्ति | |
| recovery | सुधार | "recovery to non-drought" |
| district | ज़िला | |
| State / UT | राज्य / केंद्रशासित प्रदेश | |
| indicator | सूचकांक | SPI/SPEI codes stay Latin |
| rainfall | वर्षा | |
| temperature | तापमान | |
| soil moisture | मृदा नमी | |
| vegetation condition | वनस्पति स्थिति | VCI stays Latin |
| drought-affected area | सूखा-प्रभावित क्षेत्र | |
| severe / extreme | गंभीर / अत्यधिक | severity classes |
| trend | प्रवृत्ति | |
| projection | अनुमान (परिदृश्य) | never "पूर्वानुमान" (forecast) |
| scenario | परिदृश्य | |
| model agreement | मॉडल सहमति | |
| record / archive | अभिलेख | |
| observation | प्रेक्षण | |
| era | कालखंड | Era A/B/C labels stay Latin |
| data source | डेटा स्रोत | |
| quality | गुणवत्ता | |
| missing data | अनुपलब्ध डेटा | never "imputed" |
| analysis period | विश्लेषण अवधि | |
| all months | सभी महीने | |
| latest | नवीनतम | |
| download | डाउनलोड | |
| documentation | दस्तावेज़ | |

Rule: "projection" is never translated as "forecast"; the standing caveat keeps its meaning. The Owner signs the final column before the β label is removed.

---

## 8. Risks and mitigations

| Risk | Trigger | Mitigation | Proof |
|---|---|---|---|
| Manuscript captures hit the chooser | capture script opens bare routes after v2.1 deploy | `?exp=scientific` appended in the same commit; chooser bypass tested | capture route returns Scientific, `#mapPanel` present |
| Hidden panel initialised at 0 px | General first render, then switch to Scientific | mode switch marks all views dirty and re-renders; existing `invalidateSize` paths run | Plotly width > 300, Leaflet centre set, no blank panel |
| Lone half-width card after hiding its pair | Projections/Atlas General | `applyView()` promotes the survivor to full width; D25 audit | `panelAudit()` 0 findings |
| Text-key translation hits a data value | e.g. a district named like a UI word | dictionary collision check against `data/districts.csv`/`states.csv`; skip `.mono`, `[data-i18n-skip]`, `[data-value]` | collision report = 0 |
| Double translation / observer loop | dynamic panels | WeakSet + re-entrancy flag + original-text Map | no growth in DOM text, CPU stable |
| Devanagari clipping | 30 px buttons, 10.5 px chips | raise line-height, test matras (`कि`, `क्ष`, `ज्ञ`) at 320/375 px | no clipped glyph, no overflow |
| Font CDN blocked | offline/office network | system Devanagari fallback in the stack; layout still readable | block fonts, page renders, no tofu |
| Hindi misstates a scientific term | translation quality | glossary + Owner review + β marker; charts/docs stay English | Owner sign-off recorded |
| Deep link silently changes mode | `#propagation` opened | auto-Scientific, control visibly updates; documented | control state + `data-experience` agree |
| Storage blocked/corrupt | private mode | try/catch; English + Scientific defaults; URL still works | storage disabled run |
| Two render paths diverge | future feature added to Scientific only | registry lives in markup next to the panel; audit lists unclassified panels | `Experience.audit()` reports every panel without a mode decision |

---

## 9. Verification plan (what "done" means)

### Automated

1. `python data-pipeline/selftest.py` — 82 assertions PASS.
2. `python scripts/regression_check.py` — 735 values PASS (no data change expected).
3. `python scripts/build_status.py --check` — PASS.
4. `python scripts/i18n_audit.py --check` — 0 missing chrome strings, 0 placeholder mismatches, 0 HTML in values, 0 collisions with district/state names.
5. `node --check assets/js/{experience,i18n}.js` (or browser parse) — no syntax errors.
6. Playwright route battery: 11 routes × {general, scientific} × {en, hi} at 1286 px and 390 px — 0 console errors, scrollWidth = clientWidth, `DIE.panelAudit()` 0 findings, mode control and `data-experience` agree.
7. Chooser battery: fresh storage → dialog; General → stored; reload → no dialog; Scientific via Escape → stored; `?exp=general` bypass; `#propagation` → scientific; Reset does not clear either preference.
8. Permalink round-trip: `exp` and `lang` survive Copy link; without them the stored preferences apply; an explicit link wins.
9. Numerical identity: scrape the 3 KPI values, the first 5 ranking rows and the district-profile headline in all four combinations — identical strings (numbers unchanged; only labels differ).
10. Export identity: `SPI-3` CSV in General-Hindi vs Scientific-English — byte-identical after stripping the generated timestamp line.
11. Font check: computed font-family on a Hindi node contains `Noto Sans Devanagari`; no `.notdef`/tofu boxes in a screenshot; topbar height stable before/after language switch.

### Manual (Owner)

- Read the General Overview and District profile as a first-time officer: is the answer obvious without opening Scientific?
- Read 20 Hindi chrome strings and the glossary; approve or correct.
- Confirm the chooser wording is respectful and short.

### Exit gate M11

All ten automated checks green, Owner signs the glossary and 20-string sample, zero console errors on the route battery, `selftest`/`regression`/`status` green, and the manuscript capture script carries `?exp=scientific`. Only then is the β marker removed and v2.1.0 tagged.

---

## 10. Session breakdown

| Task | Content | Size | Gate |
|---|---|---|---|
| **M11.0** | This plan + D27/D28 + roadmap/PROGRESS entry | S | Docs consistent, no code |
| **M11.1** | Experience core: attribute, CSS, `experience.js`, topbar control, chooser, persistence/URL, `applyView`, `data-x` on panels/lenses, General re-render | M | Route battery both modes; panelAudit; numbers identical |
| **M11.2** | i18n core: tokens/fonts, `i18n.js`, `hi.json` skeleton, language control, month names, dynamic `t()` sites, English fallback | M | English mode byte-identical behaviour; Hindi toggle works; no missing glyph |
| **M11.3** | Chrome dictionary complete (nav, rail, panel titles/notes, KPI, buttons, toasts, chooser, tour) + `i18n_audit.py` + CI | M | Audit 100 % of declared scope; Owner sample review |
| **M11.4** | QA pass across 4 combinations/mobile, manuscript capture suffix, docs/tour update, release notes v2.1.0 | S | Exit gate M11 |

Rollback: remove the two script tags and the topbar controls; the `data-x` attributes and the dictionary are inert. No migration, no schema, no data rollback.

---

## 10b. Implementation log

| Task | State | Measured |
|---|---|---|
| **M11.1 Experience core** | **BUILT 2026-12-13** (`data-experience`, `experience.js`, chooser, topbar swap button, `data-x` registry, survivor promotion, `exp` URL, `Permalink` integration) | All 11 routes exercised across both modes (5 General views + district profile + 4 advanced deep links + Documentation): 0 console errors, `scrollW = clientW` at 320/375/390/760/1024/1100/1286/1420/1440/1500/1600/1750/1800/1920; General panels — Overview `mapPanel, tsPanel`, Events `catPanel, evtTimelinePanel`, District `dpHeadlinePanel, dpTrendPanel`, Projections `projControlPanel, projMapPanel`, Atlas `atlasControlPanel, atlasMapPanel, atlasCaveatPanel`, Summary `sumControlPanel, sumMapPanel, sumTrajPanel, sumCaveatPanel`; Atlas/Projections survivor promoted to 964 px and restored to `half` in Scientific; `DIE.panelAudit()` 0 findings in both modes; KPI values identical (`2,509,579 km²`, `1,485,214 km²`, `−1.25`, `508 / 724`); chooser: Escape → Scientific, focus returns to the swap button, shared/docs links bypass it, blocked localStorage boots; deep `#historical`/`#propagation` upgrades to Scientific without persisting; Copy link carries one `exp` key; `selftest.py` 82 PASS, `regression_check.py` 735 PASS, `build_status.py --check` PASS |
| **M11.1b General simplification** | **BUILT 2026-12-13 (Owner: "General can be simplified, less complex terminology, hide lots of tab and merge; projections we don't need in this")** | Projections (both lenses) and Atlas join Engine Lab as hidden products, so General carries exactly one data product — Record (Overview, Drought Events, District profile) — plus Documentation; deep links to `#projections`, `#summary`, `#atlas` auto-open Scientific without persisting. A plainer-English wording layer (`assets/i18n/simple-en.json`, 26 strings + 5 attributes, applied only in General) renames the jargon chrome: Study context → Settings, Observation date → Month on the map, Geography → Where to look, Drought indicator → Drought measure, Analysis period → Years compared, Mean indicator → Average condition, z-score panels keep their units, Data mode → Data type, Availability → Data quality. Verified: General shows only the Record product, `panelAudit()` 0, 0 console errors; the Projections R3 finding seen mid-verification was a timing artifact (the store-status query fills after boot; at settle the pair is 442/431 px, the session-83 11 px) |
| **M11.2 i18n core** | **BUILT 2026-12-13** (`assets/js/i18n.js`, Noto Sans/Serif Devanagari link + `--font-hi`/`--serif-hi` tokens, topbar language control, `lang` URL/persistence, browser-language default, English fallback, scoped MutationObserver) | Toggle EN ↔ हिंदी: `<html lang>` and `body[data-lang]` follow; Devanagari renders in Noto (fonts loaded), no tofu, no overflow at 390 px (brandRight 206 < navLeft 220); switching back to English restores every string losslessly; a first visit from a `hi` browser opens the chooser in Hindi; exports stay English (Events CSV byte-identical across `?exp=scientific&lang=en` and `?exp=general&lang=hi`); 0 console errors |
| **M11.3 Chrome dictionary + audit** | **BUILT 2026-12-13; wording revised to conversational Hindi the same day (Owner: "if there is a simple hindi language such a conversational hindi possible use it")** (`assets/i18n/hi.json` 248 strings + 34 attributes; `scripts/i18n_audit.py` `--check` in CI) | Audit: 232 chrome strings in scope — 216 translated by hi.json, 17 allow-listed as intentionally English (brand name, SQL, year windows, citations, legend placeholders); 0 collisions with district/state names; `--check` PASS. Register: everyday wording ("डेटा", "तारीख", "सूचक", "आसान", "पूरा विश्लेषण", "सूखे के दर्जे"), codes (SPI/SPEI/z-score/SQL/era letters) stay Latin; family labels keyed to the dash-normalised rendered forms. Dynamic strings still English (topbar chips, receipts row, KPI sub-lines, selected-district read-outs) — the M11.4 `t()` pass covers those |
| **M11.4 QA + release** | **Core QA BUILT 2026-12-13; release notes pending the Owner merge.** (a) **Empty column left of "Drought evolution" filled** (Owner: "put something [where there is] empty space left of Drought evolution"): in General the evolution panel takes the full row (964 px) and the hidden ranking/distribution stack is hidden with its panels — the root cause was that the panels are nested in `.ov-stack`, so the earlier explicit `grid-column` placement was inert and the first attempt actually created an R2 hole in Scientific (caught by the widened audit and reverted). (b) **Page-by-page Hindi testing institutionalised**: `DIE.I18n.auditCoverage()` walks the visible chrome and lists prose a Hindi reader still sees in English (skip zones, numbers, proper nouns, provenance/version strings excluded); measured per route (see §5.2b table). (c) **Translate-at-source rule** (the "standard framework" pattern without a bundler): `DIE.dates.label` months, `DIE.Filters.regionLabel`, `DIE.classify` class labels and `metadata.json` resolution/units/disclaimer are keyed, so every composition ("SPI-3 · पूरा भारत · जुलाई 2002") inherits the language; ~55 dynamic templates moved to `t()` (topbar chips, KPI strip, receipts, selected-district and region-summary labels, evo readouts, date-slider label, footer provenance/disclaimer). (d) **Audit widened + hardened**: `DIE.panelAudit()` now covers the Overview `.ov-grid` and runs a second report at 5.2 s so asynchronously filled panels (the projection store status) are judged at settle (the R3 hit at 1.6 s is the known timing artifact: 442/431 px at settle); `syncPairs` and the insight facts are try/catch-guarded. | Final sweep: 11 routes × 2 modes × 2 languages + 2 mobile probes + fresh chooser — **0 issues**; `panelAudit()` ok in both modes at settle; `i18n_audit.py --check` PASS (232 scope / 221 translated / 17 allow-listed); `selftest.py` PASS (82); `regression_check.py` PASS (735); `build_status.py --check` PASS; General-Hindi verified on screen (chips "डेटा · Sep 2026 · 54 दिन पुराना", KPI feet, receipts "प्रमाण | काल B · ग्रिड डेटा…", evo readouts, footer). Release notes v2.1.0 + Owner Hindi sign-off remain for the merge gate. |

## 11. Open items

| # | Item | Default until resolved |
|---|---|---|
| O1 | Final UI words: **General/Scientific** vs Simple/Scientific vs Essential/Scientific | General/Scientific (neutral, not condescending; Owner may rename in one CSS/JSON change) |
| O2 | Hindi district/state names (724 + 36) | English names in both languages; transliteration table is a later, Owner-reviewed deliverable |
| O3 | Chart legend/axis language | English in phase 1, labelled; bilingual charts only after a design decision |
| O4 | Hindi long-form documentation | English, with a one-line Hindi note; translation is a content project, not chrome |
| O5 | Browser-language auto-selection on first visit | **Resolved 2026-12-14: removed.** English is the default for every first visit (the browser locale is ignored — Owner: "make default language english only"); Hindi is entered by the control, a stored preference or `?lang=hi`. Mode still asks once |
| O6 | Default mode when a shared link has no `exp` | Scientific (the current published experience); the recipient is asked only on a bare entry |

---

## 12. What this buys, in the audit's terms

- Barrier 1 (language): a real Hindi chrome, not a promise; English scientific layer preserved where translation would risk meaning.
- Barrier 3 (density): General shows one or two answer panels per view; the four lenses that need a methods primer move behind Scientific.
- Barrier 5 (mobile-first gap): fewer panels and a compact chooser reduce the first screen's cognitive and network load; charts lazy-mount only on the views that show them.
- It does **not** solve timeliness (the 54-day lag), decision-trigger mapping (Manual for Drought Management) or the one-page District Brief — those remain separate adoption tasks and are deliberately out of scope here.
