# -*- coding: utf-8 -*-
"""Session 112 — Hindi for the boot-failure screen added in row 111.

The fatal screen is the one surface added last session that had no Hindi: its
three chrome labels (Diagnostics, Copy diagnostics, Copied) render after a boot
failure, when the reader may already be in Hindi. The body of the screen — the
failing URL, the CORS hint and the diagnostics block — stays English on
purpose: it is copy-paste material for a bug report (D28 code rule).

Idempotent: re-running rewrites the same three keys.
"""
import io
import json

PATH = "assets/i18n/hi.json"

ADD = {
    "Diagnostics": "निदान विवरण",
    "Copy diagnostics": "निदान कॉपी करें",
    "Copied": "कॉपी हो गया",
}

with io.open(PATH, encoding="utf-8") as f:
    data = json.load(f)

data["text"].update(ADD)

with io.open(PATH, "w", encoding="utf-8", newline="\n") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")

print("hi.json text keys:", len(data["text"]))
for k, v in ADD.items():
    print("  ", k, "->", v)
