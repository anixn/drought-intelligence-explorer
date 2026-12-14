#!/usr/bin/env python3
"""DIE v2.x - cross-surface consistency gate.

The shipped record moves every month. Any place that restates a canonical fact
(the era-B span, the DOI registry, the module inventory, the asset cache
version) is a copy that can silently drift away from `data/metadata.json`.
This script is the gate for that class of defect: it fails CI when a shipped
surface contradicts the data contract, so a monthly refresh cannot leave a
stale "1981-2025" (or a stale stylesheet) behind.

Checks
  1. asset-version   every local asset reference carries the page's ASSET_VERSION
                     (index.html and tour.html must agree, so a shared
                     stylesheet can never ship stale on one of the two pages)
  2. record-span     a stated era-B year span / month span matches
                     metadata.period; the fixed scientific windows
                     (1981-2014 comparison, 1981-2020 standardisation) and the
                     era-A overlap (1981-2025, only where "overlap" is said)
                     are permitted by construction
  3. sql-window      a recipe literal `BETWEEN 1981 AND <year>` covers the
                     record (or is the documented 1981-2014 comparison)
  4. doi-registry    every Zenodo DOI quoted on a shipped surface is registered
                     in metadata.doi (no invented, stale or mistyped identifier)
  5. module-inventory every module file the loader lists exists, and every
                     non-vendor script in assets/js is actually loaded
  6. record-totals   stale value/month totals (540 months, 3,715,048,
                     3,780,163) are not restated as current facts

Escape hatch: a line carrying `consistency-check: allow` is skipped, so a
sentence that quotes a historical value on purpose can say so explicitly
instead of weakening the gate for everyone.

Usage
    python scripts/consistency_check.py            # report
    python scripts/consistency_check.py --check    # exit 1 on failure (CI)
"""
from __future__ import annotations

import argparse
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
META = ROOT / "data" / "metadata.json"
INDEX = ROOT / "index.html"
TOUR = ROOT / "tour.html"
JS_DIR = ROOT / "assets" / "js"

# Surfaces that state canonical facts to a reader. Tools under scripts/ are
# development harnesses and are deliberately out of scope.
TEXT_SURFACES = [
    INDEX,
    TOUR,
    ROOT / "README.md",
    ROOT / "docs" / "sql-guide.md",
    ROOT / "docs" / "methodology.md",
    ROOT / "docs" / "data-sources.md",
    ROOT / "docs" / "user-guide.md",
]
JS_SURFACES = sorted(p for p in JS_DIR.glob("*.js") if p.is_file())

ALLOW_MARK = "consistency-check: allow"

# Fixed scientific windows that are NOT the era-B record span. They may be
# quoted as year ranges without following the record end:
#   2014 - register D6 comparison / validation window (GCM-native)
#   2020 - standardisation reference period (frozen v1.0 semantics)
FIXED_WINDOWS = {"2014", "2020"}

DOI_SURFACES = [INDEX, TOUR, ROOT / "README.md", ROOT / "CITATION.cff"]

STALE_TOTALS = ["540 months", "540-month", "3,715,048", "3,780,163"]


# --------------------------------------------------------------------------- #
# helpers
# --------------------------------------------------------------------------- #
def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def logical(text: str) -> str:
    """Normalise entities/dashes so one regex sees every spelling."""
    text = html.unescape(text)
    text = text.replace("\u2013", "-").replace("\u2014", "-")
    text = text.replace("\u2212", "-").replace("\u00a0", " ")
    return text


def line_of(text: str, pos: int) -> int:
    return text.count("\n", 0, pos) + 1


def allowed(text: str, pos: int) -> bool:
    """A line (or the two comment lines above it) may opt out explicitly."""
    start = text.rfind("\n", 0, pos) + 1
    # widen to the two preceding lines: a multi-line comment states its reason
    # above the line that quotes the historical value
    for _ in range(2):
        if start == 0:
            break
        start = text.rfind("\n", 0, start - 1) + 1
    end = text.find("\n", pos)
    if end < 0:
        end = len(text)
    return ALLOW_MARK in text[start:end]


def surfaces() -> list[Path]:
    out = [p for p in TEXT_SURFACES if p.exists()]
    out.extend(p for p in JS_SURFACES if p.exists())
    return out


# --------------------------------------------------------------------------- #
# checks
# --------------------------------------------------------------------------- #
def check_asset_version(meta: dict, problems: list[str]) -> int:
    """1 - local asset references agree with the page's ASSET_VERSION."""
    checks = 0
    idx = read(INDEX)
    m = re.search(r'var\s+ASSET_VERSION\s*=\s*"([^"]+)"', idx)
    if not m:
        problems.append("index.html: ASSET_VERSION not found")
        return checks
    version = m.group(1)
    checks += 1

    # Only code assets are versioned with ASSET_VERSION; images may carry their
    # own (rarer) bump without forcing a needless cache miss.
    ref = re.compile(r'(?:src|href)="(assets/[^"?#]+\.(?:css|js))(?:\?v=([^"&]+))?"')
    for page in (INDEX, TOUR):
        if not page.exists():
            continue
        raw = read(page)
        for sm in ref.finditer(raw):
            path, v = sm.group(1), sm.group(2)
            if v is None:
                continue
            checks += 1
            if v != version:
                problems.append(
                    f"{page.name}:{line_of(raw, sm.start())}: {path}?v={v} "
                    f"does not match ASSET_VERSION {version} (stale cache)"
                )
    return checks


def check_record_span(meta: dict, problems: list[str]) -> int:
    """2 - stated era-B spans agree with metadata.period."""
    period = meta.get("period", {})
    end_month = str(period.get("end", ""))
    end_year = end_month[:4]
    checks = 0
    year_range = re.compile(r"\b1981-(\d{4})\b")
    month_range = re.compile(r"\b1981-01\s*(?:->|>|\u2192|to)\s*(\d{4}-\d{2})\b")
    # Era C begins in 2015; its only other fixed end is the 2100 horizon, so a
    # "2015-YYYY" that is not the horizon is the era-B/C overlap and must
    # follow the record end.
    ec_range = re.compile(r"\b2015-(\d{4})\b")

    for path in surfaces():
        raw = read(path)
        text = logical(raw)
        for mm in month_range.finditer(text):
            checks += 1
            if mm.group(1) != end_month and not allowed(text, mm.start()):
                problems.append(
                    f"{path.relative_to(ROOT)}:{line_of(text, mm.start())}: "
                    f"era-B span '1981-01 -> {mm.group(1)}' contradicts "
                    f"metadata.period.end {end_month}"
                )
        for mm in ec_range.finditer(text):
            checks += 1
            end = mm.group(1)
            if end in (end_year, "2100") or allowed(text, mm.start()):
                continue
            problems.append(
                f"{path.relative_to(ROOT)}:{line_of(text, mm.start())}: "
                f"'2015-{end}' overlaps the record, which now ends {end_month} "
                f"(era C horizon 2100 is the only other fixed end)"
            )
        for mm in year_range.finditer(text):
            checks += 1
            end = mm.group(1)
            if end == end_year or end in FIXED_WINDOWS:
                continue
            window = text[max(0, mm.start() - 180): mm.end() + 180]
            if end == "2025" and "overlap" in window:
                continue                      # era A / era B overlap (D6)
            if allowed(text, mm.start()):
                continue
            problems.append(
                f"{path.relative_to(ROOT)}:{line_of(text, mm.start())}: "
                f"'1981-{end}' is neither the record end ({end_month}) nor a "
                f"fixed window (1981-2014 / 1981-2020) / documented overlap"
            )
    return checks


def check_sql_window(meta: dict, problems: list[str]) -> int:
    """3 - recipe literals cover the record."""
    end_year = int(str(meta.get("period", {}).get("end", "0"))[:4] or 0)
    checks = 0
    pattern = re.compile(r"BETWEEN\s+1981\s+AND\s+(\d{4})\b")
    for path in surfaces():
        raw = read(path)
        text = logical(raw)
        for mm in pattern.finditer(text):
            checks += 1
            year = int(mm.group(1))
            if year >= end_year or str(year) in FIXED_WINDOWS:
                continue
            if allowed(text, mm.start()):
                continue
            problems.append(
                f"{path.relative_to(ROOT)}:{line_of(text, mm.start())}: "
                f"SQL window 'BETWEEN 1981 AND {year}' stops short of the "
                f"{meta['period']['end']} record"
            )
    return checks


def check_doi_registry(meta: dict, problems: list[str]) -> int:
    """4 - only registered DOIs are quoted."""
    # The registry is every Zenodo DOI the data contract knows about, wherever
    # it lives (top-level doi block, era A source, era C source).
    registry = set(re.findall(r"10\.5281/zenodo\.\d+", read(META)))
    checks = 0
    for path in DOI_SURFACES:
        if not path.exists():
            continue
        raw = read(path)
        for mm in re.finditer(r"10\.5281/zenodo\.(\d+)", raw):
            checks += 1
            doi = "10.5281/zenodo." + mm.group(1)
            if doi in registry:
                continue
            problems.append(
                f"{path.relative_to(ROOT)}:{line_of(raw, mm.start())}: "
                f"{doi} is not registered in metadata.doi"
            )
    return checks


def check_modules(problems: list[str]) -> int:
    """5 - loader inventory matches the files on disk."""
    raw = read(INDEX)
    m = re.search(r"var\s+MODULES\s*=\s*\[(.*?)\];", raw, re.S)
    if not m:
        problems.append("index.html: MODULES array not found")
        return 0
    listed = re.findall(r'"([a-z0-9-]+)"', m.group(1))
    checks = len(listed)
    for name in listed:
        if not (JS_DIR / f"{name}.js").exists():
            problems.append(f"index.html MODULES lists '{name}' but assets/js/{name}.js is missing")
    loaded = set(listed)
    for path in JS_SURFACES:
        # app.js is the application itself, loaded by the bootstrap after every
        # module; it is deliberately not part of MODULES.
        if path.stem == "app":
            continue
        if path.stem not in loaded:
            problems.append(
                f"assets/js/{path.name} exists but is not in the index.html MODULES loader"
            )
    return checks


def check_dictionary_drift(problems: list[str]) -> int:
    """6b - a dictionary key must not embed a date that moves.

    Dictionary keys are exact rendered strings, so a key containing a month
    literal ('... 1981-01 - 2026-09') silently stops matching the moment the
    record is refreshed and the translation reverts to English. Such strings
    belong in a `{span}` template instead.
    """
    checks = 0
    for path in sorted((ROOT / "assets" / "i18n").glob("*.json")):
        data = json.loads(read(path))
        for section in ("text", "attrs"):
            for key in (data.get(section) or {}):
                checks += 1
                # Month literal only ('1981-01'): a year RANGE ('2081-2100',
                # '1981-2014') is a fixed scientific window that does not move
                # with the record, so it may live in a key.
                if re.search(r"\b\d{4}-\d{2}\b", key):
                    problems.append(
                        f"{path.relative_to(ROOT)} {section}: key {key!r} embeds a "
                        f"date that moves with the record - use a {{span}} template"
                    )
    return checks


def check_record_totals(problems: list[str]) -> int:
    """6 - stale totals are not restated as current facts."""
    checks = 0
    for path in surfaces():
        raw = read(path)
        text = logical(raw)
        for term in STALE_TOTALS:
            pos = text.find(term)
            while pos >= 0:
                checks += 1
                if not allowed(text, pos):
                    problems.append(
                        f"{path.relative_to(ROOT)}:{line_of(text, pos)}: "
                        f"'{term}' is a superseded record total"
                    )
                pos = text.find(term, pos + 1)
    return checks


# --------------------------------------------------------------------------- #
def main() -> int:
    ap = argparse.ArgumentParser(description="DIE cross-surface consistency gate")
    ap.add_argument("--check", action="store_true", help="exit 1 on failure (CI)")
    args = ap.parse_args()

    meta = json.loads(read(META))
    problems: list[str] = []
    total = 0
    total += check_asset_version(meta, problems)
    total += check_record_span(meta, problems)
    total += check_sql_window(meta, problems)
    total += check_doi_registry(meta, problems)
    total += check_modules(problems)
    total += check_dictionary_drift(problems)
    total += check_record_totals(problems)

    print("CONSISTENCY CHECK")
    print(f"  record: {meta['period']['start']} -> {meta['period']['end']} "
          f"(version {meta.get('version')})")
    for p in problems:
        print("  [FAIL]", p)
    if not problems:
        print(f"CONSISTENCY CHECK: PASS ({total} facts, "
              f"{len(surfaces())} surfaces)")
    if args.check and problems:
        print("CONSISTENCY CHECK: --check FAILED")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
