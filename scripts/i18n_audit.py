#!/usr/bin/env python3
"""DIE v2.1 — i18n chrome audit (D28).

Verifies that the language dictionaries are well formed and that every
chrome-scope string in index.html is either translated (assets/i18n/hi.json)
or explicitly allow-listed as intentionally English. Data values, district and
state names, chart internals, citation strings and export headers are outside
the scope by contract; the script also guards against a dictionary key that
would collide with a proper noun in the shipped registry.

Usage:
    python scripts/i18n_audit.py            # report
    python scripts/i18n_audit.py --check    # exit 1 on any failure (CI gate)
"""
from __future__ import annotations

import argparse
import csv
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
HI = ROOT / "assets" / "i18n" / "hi.json"
SIMPLE = ROOT / "assets" / "i18n" / "simple-en.json"
DISTRICTS = ROOT / "data" / "districts.csv"
STATES = ROOT / "data" / "states.csv"

# Intentionally English (or intentionally unchanged) chrome strings.
ALLOWLIST = {
    "Drought Intelligence Explorer",          # product name (proper noun)
    "India · Hydroclimatic Analytics",        # word-mark strapline, kept English with the name
    "Developed by Ankit Deshmukh, Ph.D.",      # author credit (proper noun; footer/docs copy)
    "SQL",                                     # code, always Latin
    "Era",                                     # era letter chips compose 'Era B'
    "1918", "1965", "1972", "1987", "2002",    # Atlas anchor years
    "1901–2025", "2015–2100",                  # product year windows (numerals)
    "Legend —",                                # dynamic legend head placeholder
    "हिंदी",                                   # the language control's own label
    "EN",                                      # language switch code label
    "Era C is", "model simulation",
    ", never a forecast. The same selection also drives the band chart, the map and the events panel.",
    "SQL runs inside your browser on the published Parquet store — nothing is uploaded and no server is involved.",
    "Tour · querying the record",
    "Thresholds: McKee et al. (1993) / Vicente-Serrano et al. (2010) convention.",
    "×",                                       # glyph button
    "—",                                       # placeholder values
    "PET",                                     # technical abbreviation (D28), never transliterated
}

SCOPE_BLOCKS = [
    (r'<header class="topbar"', r"</header>"),
    (r'<div class="tab-nav">', r"<!-- ============ VIEW 1"),
    (r'<aside class="sidebar"', r"</aside>"),
    (r'<div class="exp-chooser"', r"<!-- boot overlay"),
    (r'<section class="kpi-row"', r'<div\s+class="evidence"'),
]

INLINE_PATTERNS = [
    r'<h2 class="panel-title"[^>]*>(.*?)</h2>',
    r'<h3 class="rail-title"[^>]*>(.*?)</h3>',
    r'<span class="field-label">(.*?)</span>',
    r'<span class="kpi-label">(.*?)</span>',
    r'<div class="kpi-foot"(?:\s+data-agg[^>]*)?>(.*?)</div>',
    r'<span class="tg-name">(.*?)</span',
    r'<span class="tg-years">(.*?)</span',
    r'<button[^>]*>([^<>]{2,60})</button>',
    r'<span class="side-group-label">(.*?)</div>',
    # definition-list labels (Engine Lab status, era consoles, cross-validation
    # read-outs) are chrome: `Engine` was the one with no Hindi until session 113
    r'<dt[^>]*>(.*?)</dt>',
]

DYNAMIC_KEY_NOTE = (
    "Keys below may also be produced by JavaScript renders (filters.js family "
    "labels, chips); a key not present in the HTML is not an error."
)


def clean(fragment: str) -> str:
    fragment = re.sub(r"<svg.*?</svg>", " ", fragment, flags=re.S)
    fragment = re.sub(r"<script.*?</script>", " ", fragment, flags=re.S)
    text = re.sub(r"<[^>]+>", " ", fragment)
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def extract(raw: str) -> set[str]:
    found: set[str] = set()
    for start_pat, end_pat in SCOPE_BLOCKS:
        s = re.search(start_pat, raw)
        if not s:
            continue
        e = re.search(end_pat, raw[s.end():])
        block = raw[s.start(): s.end() + (e.end() if e else 0)]
        for chunk in re.findall(r">([^<>]+)<", block):
            c = clean(chunk)
            if len(c) >= 2:
                found.add(c)
    for pat in INLINE_PATTERNS:
        for frag in re.findall(pat, raw, re.S):
            if "doc-letter" in frag:
                # Documentation section headings read `<h2 class="panel-title">
                # <span class="doc-letter">A</span>About the Explorer</h2>`. The
                # flat extraction would join them into "A About the Explorer",
                # a string that never exists in the DOM (the letter is its own
                # text node), so it could only ever be "translated" by a key that
                # never fires. The heading is Documentation content, which stays
                # English by contract (D28/D30); the rail buttons that lead to it
                # are chrome and are still audited from the sidebar scope.
                continue
            c = clean(frag)
            if len(c) >= 2:
                found.add(c)
    return found


def load_names(path: Path) -> set[str]:
    if not path.exists():
        return set()
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return {row[1].strip() for row in csv.reader(fh) if len(row) > 1 and row[1].strip()}


def main() -> int:
    ap = argparse.ArgumentParser(description="i18n chrome audit (D28)")
    ap.add_argument("--check", action="store_true", help="exit 1 on failure (CI)")
    args = ap.parse_args()

    problems: list[str] = []
    notes: list[str] = []

    raw = INDEX.read_text(encoding="utf-8")
    scope = extract(raw)

    hi = json.loads(HI.read_text(encoding="utf-8"))
    simple = json.loads(SIMPLE.read_text(encoding="utf-8"))
    hi_text: dict[str, str] = hi.get("text", {})
    hi_attrs: dict[str, str] = hi.get("attrs", {})
    hi_html: dict[str, str] = hi.get("html", {})
    simple_text: dict[str, str] = simple.get("text", {})

    meta = hi.get("_meta", {})
    if meta.get("review") != "pending-owner":
        problems.append("hi.json _meta.review must stay 'pending-owner' until the Owner signs the translation")

    for label, d in (("hi.text", hi_text), ("hi.attrs", hi_attrs), ("simple.text", simple_text)):
        for k, v in d.items():
            if not isinstance(v, str) or not v.strip():
                problems.append(f"{label}: empty value for key {k!r}")
            if "<" in v or ">" in v:
                problems.append(f"{label}: value for {k!r} contains markup")
    # hi.html: innerHTML templates (t() fallback). Markup is the point here —
    # these never flow through the text-node walk — but they must still be
    # non-empty developer-authored templates with interpolation vars.
    for k, v in hi_html.items():
        if not isinstance(v, str) or not v.strip():
            problems.append(f"hi.html: empty value for key {k!r}")
        if "{" not in k:
            problems.append(f"hi.html: key {k!r} is not a template (no {{vars}})")

    proper = load_names(DISTRICTS) | load_names(STATES)
    for k in list(hi_text) + list(hi_attrs):
        if k in proper:
            problems.append(f"hi.json key {k!r} collides with a shipped district/state name (R3)")

    missing = sorted(s for s in scope if s not in hi_text and s not in ALLOWLIST)
    if missing:
        problems.append(
            f"{len(missing)} chrome string(s) are neither translated nor allow-listed: "
            + "; ".join(repr(m) for m in missing[:12])
            + (" …" if len(missing) > 12 else "")
        )

    html_keys = {s for s in scope if s in hi_text}
    dynamic = len(hi_text) - len(html_keys)
    notes.append(DYNAMIC_KEY_NOTE)
    notes.append(f"chrome strings in scope: {len(scope)}; translated by hi.json: {len(html_keys)}; allow-listed English: {len(scope & ALLOWLIST)}; hi keys that are JS-rendered: {dynamic}")

    print("I18N AUDIT")
    for n in notes:
        print("  -", n)
    for p in problems:
        print("  [FAIL]", p)
    if not problems:
        print("I18N AUDIT: PASS")
    if args.check and problems:
        print("I18N AUDIT: --check FAILED")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
