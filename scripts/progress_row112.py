# -*- coding: utf-8 -*-
"""One-off tracker edit (session 112): LAST SESSION line + row 112."""
import io

PATH = "PROGRESS.md"

ROW = (
    "| 112 | 2026-12-15 | **Inventory sweep: what is still English in the Hindi "
    "layer, and the one real gap it exposed.** (a) THE BOOT/FAILURE OVERLAY WAS "
    "NEVER TRANSLATED: `#bootOverlay` was missing from i18n SCOPES, so a reader "
    "in Hindi who hit a failed boot saw an all-English card (Retry, Diagnostics, "
    "Copy diagnostics). Added the scope, three keys (Diagnostics / Copy "
    "diagnostics / Copied) and a `.is-hidden` skip in `auditCoverage` (the "
    "overlay's hidden text was inflating the per-route probe once it was in "
    "scope). Verified by renaming `data/metadata.json`: the card now reads "
    "\\\"फिर कोशिश करें\\\" / \\\"निदान विवरण\\\" / \\\"निदान कॉपी करें\\\" with the failing "
    "URL still quoted; file restored immediately, normal boot clean. The "
    "diagnostic body (failed URL, CORS hint, build/snapshot block) stays English "
    "on purpose — it is copy-paste material for a bug report (D28 code rule). "
    "Cache note: `hi.json` is fetched `force-cache` under `?v=ASSET_VERSION`, so "
    "a dictionary edit without a token bump serves the old keys — token now "
    "`2026-12-15b` on both pages. (b) MEASURED REMAINDER (auditCoverage, Hindi, "
    "visible chrome, after the fix): overview 2, events 2, historical 6, "
    "propagation 8, crossval 5, atlas 4, summary 9, engine 10, district 16, "
    "projections 57. Classified: ~45 nodes are data by contract (28 CMIP6 model "
    "names and 15 district (state) cells in the projections ranking, z-score "
    "cells, file paths, `stat=…`, `full`, `atlas`, SQL and timings in the Engine "
    "Lab), ~22 are composed meta labels built from data plus a code or symbol "
    "('Dang, Gujarat · 1981–2026', 'Mann-Kendall Z', 'r (Pearson)', 'RMSE', "
    "'Pearson r', 'RMSD', 'Spatial r'), and ~12 are era descriptions rendered "
    "verbatim from `data/metadata.json` (era-C and Atlas banners). What is NOT "
    "contract data is ~30 English sentences: the in-view explanatory notes "
    "(`p.table-help`, `p.panel-note`, `p.chart-foot`, propagation's "
    "'Interpretation: …' and the lag-map legend, the district era cards) plus six "
    "short labels ('Projections 2015-2100', 'worst 30 of 718 districts …', "
    "'Top 15 of 720 districts …', 'National median:', 'ensemble median', "
    "'Engine'). These are built by string concatenation in `crossval.js`, "
    "`summary.js`, `projections.js`, `atlas.js`, `district-profile.js` and "
    "`app.js`, and four of those files have no `t()` helper, so translating them "
    "means a template refactor (`t('… {var} …', {var})` + a `hi.text` entry), not "
    "a dictionary line. Left for the Owner's decision — see (c). "
    "(c) DORMANT KEYS: new `scripts/i18n_deadkeys.py` (report only, not a CI "
    "gate) searches index.html, tour.html, `assets/js/*.js` and `data/*.json` "
    "with adjacent-literal merging; 44 of 815 keys are unreferenced. They are "
    "translations of sentences whose English source has since been interpolated "
    "(e.g. '… at truncation -1 …' vs the live `'… at truncation ' + threshold`), "
    "so the exact-string lookup can never fire — the Hindi exists but never "
    "appears. Pruning them or repairing them is part of the same decision as (b). "
    "| `assets/js/i18n.js` (SCOPES + `.is-hidden`), `assets/i18n/hi.json` (+3 = "
    "758 text keys), `index.html`/`tour.html` (token `2026-12-15b`), "
    "`scripts/add_hi_fatal.py`, `scripts/i18n_deadkeys.py`, `PROGRESS.md` | "
    "Browser: fatal card in Hindi with the 404 quoted, normal boot clean, 0 "
    "console errors, per-route probe re-measured; `i18n_audit --check` PASS, "
    "`consistency_check --check` PASS (994 facts), `build_status --check` PASS. | "
    "Owner: choose the prose tranche — (i) translate the ~30 explanatory "
    "sentences and the six labels (template refactor, one session, Hindi prose "
    "needs your review), or (ii) declare in-view methodology notes English by "
    "contract like the Documentation centre (D28) and prune the 44 dormant keys. |"
)

with io.open(PATH, encoding="utf-8") as f:
    lines = f.read().split("\n")

out = []
done_last = False
done_row = False
for i, line in enumerate(lines):
    if line.startswith("| LAST SESSION:") and not done_last:
        out.append("| LAST SESSION:  2026-12-15 (row 112 - Hindi inventory sweep: the    |")
        out.append("|                boot/failure card translated, the remaining English  |")
        out.append("|                measured and classified; prose tranche decided next) |")
        done_last = True
        continue
    if line.startswith("| ROADMAP:") and not done_last:
        continue
    out.append(line)
    if line.startswith("| 111 |") and not done_row:
        out.append(ROW)
        done_row = True

# drop the two stale continuation lines of the old LAST SESSION block
cleaned = []
skip = 0
for line in out:
    if skip:
        skip -= 1
        continue
    if line.strip().startswith("|                master without a version bump;"):
        skip = 1
        continue
    cleaned.append(line)

assert done_last and done_row, (done_last, done_row)

with io.open(PATH, "w", encoding="utf-8", newline="\n") as f:
    f.write("\n".join(cleaned))

print("LAST SESSION updated, row 112 added")
