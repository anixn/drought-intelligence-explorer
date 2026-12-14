# -*- coding: utf-8 -*-
"""One-off helper (session 107b): Hindi templates for the district-profile
headline (Owner: 'people will read this'). The {vars} hold already-Hindi
values (month via DIE.dates.label, drought class via DIE.classify) and Latin
data (district/state names, indicator codes, z-scores) per the R3/D28
contract. Run from the repo root:  python scripts/add_hi_profile.py
"""
import json
import io

PATH = "assets/i18n/hi.json"

T = {
    "In <b>{date}</b> this indicator has no value for <b>{district}</b> — missing values are never imputed (R10).":
        "<b>{date}</b> में इस सूचकांक का <b>{district}</b> के लिए कोई मान नहीं है — अनुपलब्ध मान कभी अंतर्गमित नहीं किए जाते (R10)।",
    "In <b>{date}</b>, <b>{district}</b> ({state}) was in <b>{cls}</b> for {ind} (<b>{val} {units}</b>).":
        "<b>{date}</b> में <b>{district}</b> ({state}) {ind} के लिए <b>{cls}</b> में था (<b>{val} {units}</b>)।",
    "No other month in its {n} valid months was as dry or drier.":
        "इसके {n} मान्य महीनों में कोई और महीना इतना सूखा या अधिक सूखा नहीं था।",
    "{asDry} of its {n} valid months ({pct}) were as dry or drier.":
        "इसके {n} मान्य महीनों में से {asDry} ({pct}) इतने सूखे या अधिक सूखे थे।",
    "{pct}% of months in the analysis period were at or below the drought threshold.":
        "विश्लेषण अवधि के {pct}% महीने सूखा सीमा पर या उससे नीचे थे।",
    "an unclassified state": "एक अवर्गीकृत स्थिति",
}

with io.open(PATH, encoding="utf-8") as f:
    d = json.load(f)

added = 0
for k, v in T.items():
    if k not in d["text"]:
        d["text"][k] = v
        added += 1

d["_meta"]["updated"] = "2026-12-14"

with io.open(PATH, "w", encoding="utf-8", newline="\n") as f:
    json.dump(d, f, ensure_ascii=False, indent=2)
    f.write("\n")

print("added", added, "keys; text total:", len(d["text"]))
