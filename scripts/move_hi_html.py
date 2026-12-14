# -*- coding: utf-8 -*-
"""One-off helper (session 107b): move the two district-profile headline
templates (innerHTML by design) from hi.text into the new hi.html namespace —
the i18n audit forbids markup in text-dict values because they flow through
the text-node walk; these flow into dpHeadline.innerHTML instead, and t()
now consults hi.html as a fallback. Run:  python scripts/move_hi_html.py
"""
import json
import io

PATH = "assets/i18n/hi.json"

MOVE = [
    "In <b>{date}</b> this indicator has no value for <b>{district}</b> — missing values are never imputed (R10).",
    "In <b>{date}</b>, <b>{district}</b> ({state}) was in <b>{cls}</b> for {ind} (<b>{val} {units}</b>).",
]

with io.open(PATH, encoding="utf-8") as f:
    d = json.load(f)

d.setdefault("html", {})
moved = 0
for k in MOVE:
    if k in d["text"]:
        d["html"][k] = d["text"].pop(k)
        moved += 1

d["_meta"]["updated"] = "2026-12-14"

with io.open(PATH, "w", encoding="utf-8", newline="\n") as f:
    json.dump(d, f, ensure_ascii=False, indent=2)
    f.write("\n")

print("moved", moved, "keys to hi.html; html total:", len(d["html"]), "; text total:", len(d["text"]))
