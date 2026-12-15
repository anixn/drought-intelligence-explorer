#!/usr/bin/env python3
"""DIE v2.1 — dictionary hygiene: find hi.json keys the code no longer uses.

The i18n gate (scripts/i18n_audit.py) proves that every chrome string in
index.html has a translation. It cannot see the reverse direction: a key left
behind after a refactor, or a key whose English source string drifted by one
word. Those never surface at runtime (a missing key simply falls back to
English), so they accumulate silently.

This report searches the rendered-text corpus — index.html, tour.html,
assets/js/*.js and the data contract in data/*.json (class labels and other
metadata values are rendered straight into the DOM, so their keys are live) —
for each dictionary key. JavaScript builds long sentences by concatenating
adjacent string literals ("a" + "b"), which a plain substring search would
miss, so adjacent literals are merged before the search. HTML entities are
unescaped and whitespace is normalised on both sides, matching what the DOM
text layer actually contains.

Usage:
    python scripts/i18n_deadkeys.py            # report
    python scripts/i18n_deadkeys.py --check    # exit 1 when a key is unused
"""
from __future__ import annotations

import argparse
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HI = ROOT / "assets" / "i18n" / "hi.json"
PAGES = ["index.html", "tour.html"]

# 'a" + "b'  ->  'ab'  (the usual way the JS renders compose long prose)
JS_CONCAT = re.compile(r"""(["'])\s*\+\s*(["'])""")

# Keys that render but cannot be found by a static search, because the code
# composes them at run time from data or from another translation. Verified in
# the browser with Hindi active (session 113): each one is displayed in Hindi.
# Keep this list short and justified — it is the one place a "dead" key may hide.
COMPOSED = {
    "observed, projections":
        "era set joined from the era labels",
    "observed, atlas, projections":
        "era set joined from the era labels",
    "(share in drought)":
        "chart axis label assembled by Charts.frequencyByYear",
    "Sen's slope (per year)":
        "table head built from the statistic name",
    "valid years (n)":
        "table head built from the statistic name",
    "McKee classes — SPEI-1 (monthly) (z)":
        "map legend: class name + indicator code + unit",
    "Switch to Scientific view":
        "'Switch to ' + next + ' view' in experience.js",
}


def corpus() -> str:
    parts: list[str] = []
    for page in PAGES:
        path = ROOT / page
        if path.exists():
            parts.append(path.read_text(encoding="utf-8"))
    for path in sorted((ROOT / "assets" / "js").glob("*.js")):
        text = path.read_text(encoding="utf-8", errors="ignore")
        parts.append(JS_CONCAT.sub("", text))
    # class labels, indicator names and unit strings come from the data contract
    for path in sorted((ROOT / "data").glob("*.json")):
        parts.append(path.read_text(encoding="utf-8", errors="ignore"))
    text = html.unescape("\n".join(parts))
    return re.sub(r"\s+", " ", text)


def main() -> int:
    ap = argparse.ArgumentParser(description="hi.json dead-key report")
    ap.add_argument("--check", action="store_true", help="exit 1 on unused keys")
    args = ap.parse_args()

    data = json.loads(HI.read_text(encoding="utf-8"))
    text_src = corpus()

    dead: list[tuple[str, str]] = []
    for section in ("text", "attrs", "html"):
        for key in data.get(section, {}):
            probe = re.sub(r"\s+", " ", key)
            if key in COMPOSED:
                continue
            if key not in text_src and probe not in text_src:
                dead.append((section, key))

    total = sum(len(data.get(s, {})) for s in ("text", "attrs", "html"))
    print("I18N DEAD KEYS")
    print(f"  - keys checked: {total} (text/attrs/html)")
    print(f"  - composed at run time, not searchable: {len(COMPOSED)}")
    if not dead:
        print("I18N DEAD KEYS: none — every key is still referenced")
        return 0
    print(f"  - unused keys: {len(dead)}")
    for section, key in dead:
        print(f"  [UNUSED] {section}: {key!r}")
    if args.check:
        print("I18N DEAD KEYS: --check FAILED")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
