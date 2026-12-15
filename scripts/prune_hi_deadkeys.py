# -*- coding: utf-8 -*-
"""Session 113 — prune the dead keys (Owner decision, row 112 option i).

Every entry below was proved unreachable by *runtime* enumeration (Hindi
active, all eleven routes, every <details> opened, hidden attributes cleared),
not only by the static corpus search. A key is pruned only when the live
surface it used to translate exists under another key, or when the surface no
longer exists at all.

Verified live at runtime and therefore KEPT (static search cannot see them
because they are composed at runtime):

    observed, projections
    observed, atlas, projections
    (share in drought)
    Sen's slope (per year)
    valid years (n)
    McKee classes — SPEI-1 (monthly) (z)
    Switch to Scientific view        (after the walkAttrs text fallback)

Idempotent: keys already absent are reported, not an error.
"""
import io
import json

PATH = "assets/i18n/hi.json"

# key -> (reason, live successor or None)
PRUNE = {
    # 1. the English source drifted from hyphen to em dash / minus sign
    "Meteorological - Standardized Precipitation Index":
        ("dash drift", "Meteorological — Standardized Precipitation Index"),
    "Water balance - SPEI (P - PET)":
        ("dash drift", "Water balance — SPEI (P − PET)"),
    # 2. the doc rail gained its middle dot; the plain forms are duplicates
    "A About the Explorer": ("rail duplicate", "A · About the Explorer"),
    "I User guide": ("rail duplicate", "I · User guide"),
    "B Data sources and provenance": ("rail duplicate", "B · Data sources"),
    "D Validation and data quality": ("rail duplicate", "D · Validation & data quality"),
    "E Uncertainty and limitations": ("rail duplicate", "E · Uncertainty & limits"),
    "F Reproducibility": ("rail duplicate", "F · Reproducibility"),
    "C Complete methodology": ("rail duplicate", "C · Methodology"),
    "J Glossary and interpretation": ("rail duplicate", "J · Glossary"),
    "G Downloads and citation": ("rail duplicate", "G · Downloads & citations"),
    "K Living methodology (v2)": ("rail duplicate", "K · Living methodology (v2)"),
    "L Governance & licences": ("rail duplicate", "L · Governance & licences"),
    "M Reality checks": ("rail duplicate", "M · Reality checks"),
    "N Data status": ("rail duplicate", "N · Data status"),
    "P Querying the data (SQL)": ("rail duplicate", "P · Querying the data (SQL)"),
    "H Version history": ("rail duplicate", "H · Version history"),
    # 3. the surface itself is gone (no occurrence anywhere in the code)
    "Mean event severity": ("surface removed", None),
    "valid months (n)": ("surface removed", None),
    # 4. the sentence is now assembled from translated pieces
    "Data · {m} · {lag} d lag":
        ("split into t('Data · {m}') + t('· {lag} d lag')", None),
    "Availability · {v}":
        ("split into t('Availability · ') + value", None),
}

KEEP_LIVE = [
    "observed, projections",
    "observed, atlas, projections",
    "(share in drought)",
    "Sen's slope (per year)",
    "valid years (n)",
    "McKee classes — SPEI-1 (monthly) (z)",
    "Switch to Scientific view",
]

data = json.load(io.open(PATH, encoding="utf-8"))
text = data["text"]

# --- preconditions -------------------------------------------------------
missing_succ = [(k, s) for k, (_, s) in PRUNE.items() if s and s not in text]
assert not missing_succ, "live successor missing from hi.json: %r" % (missing_succ,)

for k in KEEP_LIVE:
    assert k in text or k in data["attrs"], "keeper disappeared: %r" % (k,)

removed = []
for k in PRUNE:
    if k in text:
        del text[k]
        removed.append(k)

# --- the scope rule this decision settles --------------------------------
data["_meta"]["updated"] = "2026-12-15"
data["_meta"]["scope"] = (
    "chrome phase 1: navigation, rail, controls, panel titles, column heads, "
    "KPI labels, buttons, empty states, chooser and legends. Three things stay "
    "English by contract (D28/D30): (a) the Documentation & Resources centre, "
    "(b) in-view methodology prose — panel notes, table-help sentences, chart "
    "footnotes, the lag-map legend and the era banners rendered from "
    "data/metadata.json, and (c) data values, district/state names, chart "
    "internals, citation and DOI strings, export headers, SQL and code."
)
data["_meta"]["deadkey_rule"] = (
    "A key whose English source no longer exists is pruned, never left to rot: "
    "it can only fall back to English, so it is unreachable translation. "
    "scripts/i18n_deadkeys.py reports the set; runtime enumeration (Hindi "
    "active, every route) is the authority, because prose composed by string "
    "concatenation is invisible to a static search."
)

io.open(PATH, "w", encoding="utf-8", newline="\n").write(
    json.dumps(data, ensure_ascii=False, indent=2) + "\n"
)

print("pruned:", len(removed))
for k in removed:
    reason, succ = PRUNE[k]
    print("  -", k[:60], "|", reason, "->", succ)
print("text keys now:", len(text), "| attrs:", len(data["attrs"]),
      "| html:", len(data["html"]))
