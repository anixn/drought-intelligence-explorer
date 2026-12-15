# -*- coding: utf-8 -*-
"""Session 113 — the one chrome label the <dt> sweep found missing.

The Engine Lab status list is `<dt>label</dt><dd>value</dd>`; every label was
translated except `Engine` (the DuckDB build row). `PET` stays Latin on purpose
(technical abbreviation, D28).
"""
import io
import json

PATH = "assets/i18n/hi.json"
ADD = {"Engine": "इंजन"}

data = json.load(io.open(PATH, encoding="utf-8"))
data["text"].update(ADD)
io.open(PATH, "w", encoding="utf-8", newline="\n").write(
    json.dumps(data, ensure_ascii=False, indent=2) + "\n"
)
print("text keys:", len(data["text"]))
for k, v in ADD.items():
    print("  ", k, "->", v)
