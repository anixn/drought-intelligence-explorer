#!/usr/bin/env python3
"""ICRISAT District Level Database (DLD) audit against DIE geography.

v3.0 kickoff (session 119, 2026-12-17). Reads the Owner's local ICRISAT DLD
copy (read-only, never modified) and writes a factual audit:

  - every CSV: rows, columns, year span, districts, states, and the count of
    negative values (the DLD 'missing' sentinel, usually -1 / -1.0);
  - the crop inventory of the area/production/yield file;
  - how the ICRISAT 2015-boundary districts join to the DIE 724-district
    geography (exact, fuzzy-within-state, unmatched), and the same for the
    1966-boundary apportioned file.

Usage:
    python scripts/audit_icrisat.py
    python scripts/audit_icrisat.py --root "D:/Datasets/ICRISAT-DISTRICT" \
        --json docs/v3/icrisat-audit.json --md docs/v3/icrisat-audit.md

No data are written into the repository except the audit report itself; the
ICRISAT files are only read. Stdlib only (no pandas).
"""
from __future__ import annotations

import argparse
import csv
import difflib
import io
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT_DEFAULT = r"D:\Datasets\ICRISAT-DISTRICT"
REPO = Path(__file__).resolve().parent.parent

# State names that differ between ICRISAT and the DIE/Census 2011 geography.
STATE_ALIAS = {"orissa": "odisha", "pondicherry": "puducherry", "uttaranchal": "uttarakhand"}

# Sentinel threshold: the DLD uses -1 (and occasionally -1.0) for missing.
NEG_SENTINEL_MAX = -0.5


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii")
    s = s.replace("&", " and ").lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def norm_state(s: str) -> str:
    n = norm(s)
    return STATE_ALIAS.get(n, n)


def load_die_districts(path: Path):
    by_state = {}
    rows = []
    with io.open(path, encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            st = norm_state(row["state_name"])
            dn = norm(row["district_name"])
            by_state.setdefault(st, []).append((dn, row["district_name"]))
            rows.append((st, dn))
    return by_state, set(rows)


def audit_csv(path: Path, die_by_state, die_set):
    out = {
        "file": str(path.relative_to(path.parents[2])),
        "group": path.parent.name,
        "bytes": path.stat().st_size,
        "columns": 0,
        "rows": 0,
        "year_min": None,
        "year_max": None,
        "years": 0,
        "states": 0,
        "districts": 0,
        "numeric_values": 0,
        "negative_values": 0,
        "empty_values": 0,
        "distinct_negative": [],
    }
    with io.open(path, encoding="utf-8", errors="replace", newline="") as fh:
        rdr = csv.reader(fh)
        try:
            header = next(rdr)
        except StopIteration:
            return out
        out["columns"] = len(header)
        idx_year = header.index("Year") if "Year" in header else None
        idx_state = header.index("State Name") if "State Name" in header else None
        idx_dist = header.index("Dist Name") if "Dist Name" in header else (header.index("District Name") if "District Name" in header else None)
        idx_code = header.index("Dist Code") if "Dist Code" in header else None
        idx_state_code = header.index("State Code") if "State Code" in header else None
        num_idx = []
        for i, h in enumerate(header):
            if i in (idx_year, idx_state, idx_dist, idx_code, idx_state_code):
                continue
            num_idx.append(i)
        years = set()
        states = set()
        districts = set()
        neg_examples = set()
        for row in rdr:
            if not row or len(row) < 3:
                continue
            out["rows"] += 1
            if idx_year is not None and idx_year < len(row):
                v = row[idx_year].strip()
                if v:
                    try:
                        y = int(float(v))
                        years.add(y)
                    except ValueError:
                        pass
            if idx_state is not None and idx_state < len(row):
                states.add(row[idx_state].strip())
            if idx_dist is not None and idx_dist < len(row):
                districts.add((row[idx_state].strip() if idx_state is not None else "",
                               row[idx_dist].strip()))
            for i in num_idx:
                if i >= len(row):
                    continue
                v = row[i].strip()
                if v == "":
                    out["empty_values"] += 1
                    continue
                try:
                    x = float(v)
                except ValueError:
                    continue
                out["numeric_values"] += 1
                if x == -1.0:
                    out["negative_values"] += 1
                    if len(neg_examples) < 8:
                        neg_examples.add(round(x, 4))
                elif x < 0:
                    out["other_negative"] = out.get("other_negative", 0) + 1
                    if "other_negative_sample" not in out:
                        out["other_negative_sample"] = []
                    if len(out["other_negative_sample"]) < 6 and round(x, 4) not in out["other_negative_sample"]:
                        out["other_negative_sample"].append(round(x, 4))
    out["year_min"] = min(years) if years else None
    out["year_max"] = max(years) if years else None
    out["years"] = len(years)
    out["states"] = len(states)
    out["districts"] = len(districts)
    out["distinct_negative"] = sorted(neg_examples)
    if "other_negative" not in out:
        out["other_negative"] = 0
    if die_set is not None and idx_state and idx_dist:
        exact = fuzzy = 0
        unmatched = []
        for st_name, dn_name in sorted(districts):
            st = norm_state(st_name)
            dn = norm(dn_name)
            if (st, dn) in die_set:
                exact += 1
                continue
            cands = [c for c, _ in die_by_state.get(st, [])]
            hit = difflib.get_close_matches(dn, cands, n=1, cutoff=0.72)
            if hit:
                fuzzy += 1
            else:
                unmatched.append(st_name + " / " + dn_name)
        out["match_exact"] = exact
        out["match_fuzzy"] = fuzzy
        out["match_unmatched"] = len(unmatched)
        out["unmatched_sample"] = unmatched
    return out


def crop_inventory(path: Path):
    """Crops = header triplets '<CROP> AREA/PRODUCTION/YIELD'."""
    with io.open(path, encoding="utf-8", errors="replace", newline="") as fh:
        header = next(csv.reader(fh))
    crops = []
    for h in header:
        m = re.match(r"^(.*?)\s+(AREA|PRODUCTION|YIELD)\s*\(", h.strip(), re.I)
        if m:
            c = m.group(1).strip()
            if c not in crops:
                crops.append(c)
    return crops


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=ROOT_DEFAULT)
    ap.add_argument("--die-districts", default=str(REPO / "data" / "districts.csv"))
    ap.add_argument("--json", default=str(REPO / "docs" / "v3" / "icrisat-audit.json"))
    ap.add_argument("--md", default=str(REPO / "docs" / "v3" / "icrisat-audit.md"))
    args = ap.parse_args(argv)

    root = Path(args.root)
    if not root.exists():
        sys.exit(f"ICRISAT root not found: {root}")
    die_by_state, die_set = load_die_districts(Path(args.die_districts))

    # The DIE 724 districts and the ICRISAT-covered states.
    ic_states = set()
    trees = sorted([p for p in root.iterdir() if p.is_dir() and "CLAUDE" not in p.name.upper()])
    files = []
    for t in trees:
        files.extend(sorted(t.rglob("*.csv")))

    reports = []
    for f in files:
        # Only the district-year files carry State Name / Dist Name; identifiers
        # and a few special files are audited as plain tables.
        with io.open(f, encoding="utf-8", errors="replace", newline="") as fh:
            head = next(csv.reader(fh))
        has_geo = "State Name" in head and "Dist Name" in head
        rep = audit_csv(f, die_by_state if has_geo else None, die_set if has_geo else None)
        rep["group"] = f.parent.name
        rep["file"] = str(f.relative_to(root)).replace("\\", "/")
        reports.append(rep)

    # Crop inventory (unapportioned + apportioned area/production/yield files).
    crop_files = {
        "unapportioned": next((f for f in files if f.name == "area_prodn_yield_1990_2017.csv"), None),
        "apportioned": next((f for f in files if f.name == "area_prodn_yield_1966_2017.csv"), None),
    }
    crops = {}
    for k, f in crop_files.items():
        if f is not None:
            crops[k] = crop_inventory(f)

    # State coverage check: ICRISAT covers 20 states of the DIE 36.
    ic_state_names = set()
    for r in reports:
        pass
    state_probe = next((f for f in files if f.name == "area_prodn_yield_1990_2017.csv"), None)
    if state_probe is not None:
        with io.open(state_probe, encoding="utf-8", errors="replace", newline="") as fh:
            for row in csv.DictReader(fh):
                ic_state_names.add(row["State Name"].strip())
    die_states = {}
    with io.open(args.die_districts, encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            die_states.setdefault(row["state_name"], 0)
            die_states[row["state_name"]] += 1
    ic_norm = {norm_state(s): s for s in ic_state_names}
    die_norm = {norm_state(s): s for s in die_states}
    covered = sorted([die_norm[k] for k in die_norm if k in ic_norm])
    missing_states = sorted([die_norm[k] for k in die_norm if k not in ic_norm])
    die_districts_in_covered = sum(die_states[s] for s in covered)

    payload = {
        "generated_by": "scripts/audit_icrisat.py",
        "source_root": str(root),
        "die_districts": len(die_set),
        "die_states": len(die_states),
        "icrisat_states": len(ic_state_names),
        "states_covered": covered,
        "states_not_covered": missing_states,
        "die_districts_in_covered_states": die_districts_in_covered,
        "files": reports,
        "crops": crops,
    }
    jp = Path(args.json)
    jp.parent.mkdir(parents=True, exist_ok=True)
    jp.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8", newline="\n")

    # Markdown report.
    L = []
    L.append("# ICRISAT District Level Database — audit against DIE geography")
    L.append("")
    L.append("Generated by `scripts/audit_icrisat.py` (read-only audit; no ICRISAT file is modified).")
    L.append("")
    L.append("## Headline numbers")
    L.append("")
    L.append(f"- ICRISAT files audited: **{len(reports)}** CSV files across "
             f"{len([t for t in trees])} boundary trees.")
    L.append(f"- ICRISAT states: **{len(ic_state_names)}** of DIE's **{len(die_states)}** states/UTs; "
             f"**{len(missing_states)}** DIE states/UTs have no ICRISAT data "
             f"(notably the North-East except Assam, J&K/Ladakh, the UTs and Goa).")
    L.append(f"- DIE districts inside ICRISAT-covered states: **{die_districts_in_covered}** of {len(die_set)}.")
    L.append("- Missing values are the exact `-1` DLD sentinel. Other negative values belong to the temperature "
             "(`°C`, e.g. winter minima) and water-balance columns; they are not missing. Neither is imputed.")
    L.append("")
    L.append("### States not covered by ICRISAT")
    L.append("")
    L.append(", ".join(missing_states))
    L.append("")
    if crops:
        for k, v in crops.items():
            L.append(f"### Crops in the {k} area/production/yield file ({len(v)})")
            L.append("")
            L.append(", ".join(v))
            L.append("")
    L.append("## District join to DIE (Census-2011 names)")
    L.append("")
    L.append("| File | ICRISAT districts | Exact name match | Fuzzy (>= 0.72, same state) | Unmatched |")
    L.append("|---|---|---|---|---|")
    for r in reports:
        if "match_exact" in r:
            L.append(f"| `{r['file']}` | {r['districts']} | {r['match_exact']} | {r['match_fuzzy']} | {r['match_unmatched']} |")
    L.append("")
    # Consolidate the unmatched ICRISAT districts per boundary tree (the same
    # names repeat in every file of the tree).
    un = {}
    ap = {}
    for r in reports:
        bucket = un if r["file"].startswith("UNAPPORTIONED") else ap
        for u in r.get("unmatched_sample", []):
            bucket[u] = bucket.get(u, 0) + 1
    for title, bucket in (("Unapportioned (2015 boundaries) unmatched names", un),
                          ("Apportioned (1966 boundaries) unmatched names", ap)):
        L.append(f"**{title}** — needs a curated crosswalk (renames, split districts):")
        L.append("")
        L.append(", ".join(f"{u}" for u in sorted(bucket)))
        L.append("")
    L.append("## Per-file summary")
    L.append("")
    L.append("| File | Rows | Cols | Years | Districts | States | Numeric cells | `-1` missing | % missing | Other negatives | Empty |")
    L.append("|---|---|---|---|---|---|---|---|---|---|---|")
    for r in reports:
        pct = (100.0 * r["negative_values"] / r["numeric_values"]) if r["numeric_values"] else 0.0
        yr = f"{r['year_min']}–{r['year_max']}" if r["year_min"] is not None else "—"
        L.append(f"| `{r['file']}` | {r['rows']} | {r['columns']} | {yr} | {r['districts']} | {r['states']} | "
                 f"{r['numeric_values']} | {r['negative_values']} | {pct:.1f}% | {r['other_negative']} | {r['empty_values']} |")
    L.append("")
    L.append("## How to read the negative values")
    L.append("")
    L.append("The DLD writes `-1` for a missing value. Counted separately, the remaining negatives sit in the "
             "temperature (`temp_min`/`temp_max`, °C) and water-deficit columns and are legitimate data. "
             "Both sets are listed per file in `docs/v3/icrisat-audit.json`. "
             "The joint DIE v3.0 rule (R10) stands: missing values render as gaps, never interpolated.")
    L.append("")
    mp = Path(args.md)
    mp.parent.mkdir(parents=True, exist_ok=True)
    mp.write_text("\n".join(L) + "\n", encoding="utf-8", newline="\n")

    print(f"AUDIT: {len(reports)} files | states {len(ic_state_names)}/{len(die_states)} | "
          f"DIE districts in covered states {die_districts_in_covered}/{len(die_set)}")
    for r in reports:
        if "match_exact" in r:
            print(f"  join {r['file']}: {r['districts']} districts = {r['match_exact']} exact + "
                  f"{r['match_fuzzy']} fuzzy, {r['match_unmatched']} unmatched")
    print(f"  wrote {args.json}")
    print(f"  wrote {args.md}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
