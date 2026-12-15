# -*- coding: utf-8 -*-
"""Session 113 — LAST SESSION line + row 113 in PROGRESS.md."""
import io

PATH = "PROGRESS.md"

ROW = (
    "| 113 | 2026-12-15 | **D30: the Hindi scope is now a rule, and the dictionary "
    "is honest about it.** Owner chose option (ii) from row 112 — in-view "
    "methodology prose stays English like the Documentation centre, the dormant "
    "keys are pruned. Done in that order: (a) every one of the 44 flagged keys "
    "was re-checked in the *browser*, Hindi active, eleven routes, every "
    "`<details>` opened — 6 turned out to be live and invisible to a static "
    "search because the code composes them at run time (`observed, projections`, "
    "`(share in drought)`, `Sen's slope (per year)`, `valid years (n)`, "
    "`McKee classes — SPEI-1 (monthly) (z)`), so only genuinely unreachable keys "
    "were touched; 37 pruned in two idempotent passes "
    "(`scripts/prune_hi_deadkeys.py`: 2 dash drift, 15 doc-rail duplicates whose "
    "live form is `A · …`, 2 vanished surfaces, 2 templates now built from "
    "already-translated pieces; `scripts/prune_hi_prose.py`: 16 methodology "
    "sentences). 818 keys → 722 text + 58 attrs + 2 html. (b) TWO REAL BUGS "
    "FOUND BY THE SWEEP, both fixed in `assets/js/i18n.js`: the MutationObserver "
    "watched `childList` and `characterData` but **not `attributes`**, so every "
    "`aria-label` / `title` / `data-tip-*` that JavaScript rewrote after boot "
    "snapped back to English — the mode toggle read \"Switch to Scientific view\" "
    "in Hindi General mode, and `walkAttrs`' per-element guard made it permanent; "
    "the guard is now per attribute, the observer watches `ATTRS`, and attribute "
    "lookup falls back to the text dictionary because a JS-written value usually "
    "exists only there. Verified: mode toggle, its tooltip and the language "
    "toggle all read Hindi and follow the mode (`पूरा विश्लेषण खोलें` ↔ `आसान "
    "दृश्य पर जाएँ`), 0 console errors, page stable (no observer loop). "
    "(c) The coverage gate was being satisfied by phantom keys: "
    "`i18n_audit.py` flattened `<span class=\"doc-letter\">A</span>About the "
    "Explorer` into \"A About the Explorer\", a string that never exists in the "
    "DOM (the letter is its own text node), so 15 unreachable \"translations\" "
    "kept it green. The audit now skips `doc-letter` headings (documentation "
    "content, D30) and instead audits `<dt>` labels — which immediately found "
    "the one chrome label with no Hindi, `Engine` → इंजन. `i18n_deadkeys.py` "
    "carries a 7-entry, justified allow-list for the run-time-composed keys and "
    "now reports zero. Measured remainder (hi, visible chrome, 11 routes): "
    "overview 2, historical 7, events 3, propagation 9, crossval 5, district 19, "
    "projections 61, summary 12, atlas 5, engine 10 — all data, statistic "
    "symbols, model/district names, SQL, file paths or declared-English prose. "
    "Token `2026-12-15d` (the dictionary is served `force-cache`). | "
    "`assets/js/i18n.js`, `assets/i18n/hi.json`, `scripts/i18n_audit.py`, "
    "`scripts/i18n_deadkeys.py`, `scripts/prune_hi_deadkeys.py`, "
    "`scripts/prune_hi_prose.py`, `scripts/add_hi_engine.py`, "
    "`scripts/register_d30.py`, `docs/v2/05-decision-register.md` (D30), "
    "`index.html`/`tour.html` (token), `PROGRESS.md` | Browser: Hindi active on "
    "all 11 routes in both experiences, mode-toggle labels follow the mode, 0 "
    "console errors; `i18n_audit --check` PASS (240 chrome strings, 226 "
    "translated, 20 allow-listed), `i18n_deadkeys` 0 unused, "
    "`consistency_check --check` PASS, `build_status --check` PASS, "
    "`regression_check` PASS. | Owner: Hindi prose/wording sign-off still the "
    "only blocker for removing the β badge (`_meta.review` stays "
    "`pending-owner`); the prose tranche is now closed by D30. |"
)

with io.open(PATH, encoding="utf-8") as f:
    lines = f.read().split("\n")

out, done_last, done_row = [], False, False
for line in lines:
    if line.startswith("| LAST SESSION:") and not done_last:
        out.append("| LAST SESSION:  2026-12-15 (row 113 - Hindi scope fixed as D30,  |")
        out.append("|                37 dead keys pruned, attribute observer repaired, |")
        out.append("|                coverage gate de-phantomed; prose stays English) |")
        done_last = True
        continue
    if done_last and not done_row and line.startswith("|                boot/failure card translated"):
        # drop the three stale continuation lines of the old block
        while out and out[-1].strip() in ("",):
            out.pop()
        continue
    if done_last and not done_row and line.startswith("|                measured and classified"):
        continue
    if done_last and not done_row and line.startswith("|                ") and "prose tranche decided next" in line:
        continue
    out.append(line)
    if line.startswith("| 112 |") and not done_row:
        out.append(ROW)
        done_row = True

assert done_last and done_row, (done_last, done_row)

with io.open(PATH, "w", encoding="utf-8", newline="\n") as f:
    f.write("\n".join(out))
print("row 113 added; LAST SESSION updated")
