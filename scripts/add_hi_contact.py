# -*- coding: utf-8 -*-
"""One-off helper (session 111): Hindi keys for the new footer contact line
and the GitHub source link. Run:  python scripts/add_hi_contact.py
"""
import io
import json

PATH = "assets/i18n/hi.json"

T = {
    "Contact": "संपर्क",
    "Source Code (GitHub)": "स्रोत कोड (GitHub)",
}

with io.open(PATH, encoding="utf-8") as f:
    d = json.load(f)

added = 0
for k, v in T.items():
    if k not in d["text"]:
        d["text"][k] = v
        added += 1

d["_meta"]["updated"] = "2026-12-15"

with io.open(PATH, "w", encoding="utf-8", newline="\n") as f:
    json.dump(d, f, ensure_ascii=False, indent=2)
    f.write("\n")

print("added", added, "keys; text total:", len(d["text"]))
