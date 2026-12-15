# -*- coding: utf-8 -*-
"""Session 113 — record D30 (the i18n scope rule) after D29."""
import io

PATH = "docs/v2/05-decision-register.md"

ROW = (
    "| **D30** | **What the Hindi layer does and does not cover (Owner decision "
    "2026-12-15, after the row-112 inventory)** | Supersedes the implicit scope "
    "in D28 with an explicit, testable line. **Translated:** chrome — navigation, "
    "rail, product bar and lenses, panel titles, column heads, `<dt>` read-out "
    "labels, KPI labels, buttons, empty states, chooser, legends, the boot and "
    "failure card. **English by contract:** (a) the Documentation & Resources "
    "centre — its rail buttons are chrome and translate, but the section bodies "
    "and their headings, which read `<span class=\"doc-letter\">A</span>About the "
    "Explorer` as two nodes, stay English; (b) in-view methodology prose — "
    "`panel-note`, `table-help`, chart footnotes, the lag-map legend, the era "
    "banners rendered from `data/metadata.json`, and the short captions inside "
    "them ('Projections 2015-2100', 'Top 15 of 720 districts…', 'ensemble "
    "median'); (c) all data — values, district/state names, model names, file "
    "paths, `stat=` keys, SQL, timings, statistic symbols (`Mann-Kendall Z`, "
    "`Pearson r`, `RMSD`) — plus technical abbreviations (`PET`, SPI/SPEI). "
    "**Dictionary hygiene (same decision):** a key whose English source no "
    "longer exists is *pruned*, never left to rot — it can only fall back to "
    "English, so it is unreachable translation that makes the coverage gate look "
    "better than it is. `scripts/i18n_deadkeys.py` reports the set and carries a "
    "short, justified allow-list for keys the code composes at run time "
    "(`'Switch to ' + next + ' view'`, era sets joined from labels); failure-time "
    "enumeration with Hindi active is the authority, because prose built by "
    "string concatenation is invisible to a static search. Two holes found while "
    "verifying, both closed: the attribute observer watched `childList` and "
    "`characterData` but not `attributes`, so every `aria-label` / `title` / "
    "`data-tip-*` that JavaScript rewrote after boot snapped back to English "
    "(the mode toggle's label did exactly that on every switch); and the audit "
    "extracted the documentation headings into a flat string that never exists "
    "in the DOM, so fifteen phantom 'translations' kept the gate green. "
    "`walkAttrs` also falls back to the text dictionary, because a JS-written "
    "attribute value usually exists only there. Result: 37 keys pruned — 2 dash "
    "drift, 15 doc-rail duplicates whose live form is `A · …`, 2 vanished "
    "surfaces, 2 templates now built from translated pieces, 16 methodology-prose "
    "sentences — and 1 label added (`Engine` → इंजन), so 818 keys → 722 text + 58 "
    "attrs + 2 html. The visible remainder is data, symbols and prose by this "
    "rule. |"
)

s = io.open(PATH, encoding="utf-8").read()
i = s.find("| **D29**")
assert i >= 0, "D29 row not found"
j = s.find("\n", i)
s = s[:j + 1] + ROW + "\n" + s[j + 1:]

io.open(PATH, "w", encoding="utf-8", newline="\n").write(s)
print("D30 inserted after D29;", len(s), "chars")
