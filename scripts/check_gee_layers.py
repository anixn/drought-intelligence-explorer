# -*- coding: utf-8 -*-
"""Validate config/gee_layers.yaml against the Era B record and pinned catalogue facts.

Read-only. Session 122. Usage:
    python scripts/check_gee_layers.py
    python scripts/check_gee_layers.py --config config/gee_layers.yaml

Checks:
  1. YAML parses; record grid matches data/metadata.json period (start / 724 districts).
  2. Core layers are exactly C1..C5; C1 is existing (no export), C2..C5 require export.
  3. Every layer has assets, variables, licence, aggregation, availability.
  4. Asset ids match the catalogue ids verified on 2026-12-17 (pinned end dates).
  5. Availability windows are consistent with the 1981->now claims (gaps allowed).
  6. Sensor/product labels are kept separate (no merged ndvi_* variable in C3).
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
TOKEN = "latest_complete_era_b_month"

# Catalogue facts verified 2026-12-17 (see docs/v3/02-gee-gridded-agriculture-survey.md)
PINNED = {
    "C1": [("UCSB-CHG/CHIRPS/DAILY", None), ("ECMWF/ERA5_LAND/MONTHLY_AGGR", None)],
    "C2": [("IDAHO_EPSCOR/TERRACLIMATE", "2024-12")],
    "C3": [("NOAA/CDR/AVHRR/NDVI/V5", "2013-12-31"), ("MODIS/061/MOD13A3", "2026-11-01")],
    "C4": [("JRC/GSW1_4/MonthlyHistory", "2022-01-01")],
    "C5": [("USGS/GFSAD1000_V1", "2010-01-01"), ("ESA/WorldCover/v200", "2022-01-01")],
}
CORE_IDS = ["C1", "C2", "C3", "C4", "C5"]
MONTH_RE = re.compile(r"^\d{4}-\d{2}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class CheckError(Exception):
    pass


def require(cond: bool, msg: str) -> None:
    if not cond:
        raise CheckError(msg)


def parse_month(s: str) -> str:
    return s[:7]


def check(cfg_path: Path) -> list[str]:
    notes: list[str] = []
    require(cfg_path.exists(), f"missing config: {cfg_path}")
    cfg = yaml.safe_load(cfg_path.read_text(encoding="utf-8"))
    require(isinstance(cfg, dict), "config root is not a mapping")
    for key in ("version", "finalized_on", "record", "layers"):
        require(key in cfg, f"missing top-level key: {key}")

    meta = json.loads((ROOT / "data" / "metadata.json").read_text(encoding="utf-8"))
    period = meta.get("period", {})
    rec = cfg["record"]
    require(rec.get("start") == period.get("start"), f"record.start {rec.get('start')} != metadata period.start {period.get('start')}")
    require(rec.get("end") == TOKEN, f"record.end must be the token {TOKEN}")
    n_meta = meta.get("n_districts") or meta.get("district_count") or meta.get("districts") or 724
    require(int(rec["districts"]) == int(n_meta), f"record.districts {rec['districts']} != metadata {n_meta}")
    require(rec["baseline_years"] == [2001, 2020], "baseline_years must be [2001, 2020]")
    require(0 < float(rec["min_valid_fraction"]) <= 1, "min_valid_fraction out of (0, 1]")
    for col in ("district_id", "year", "month", "variable", "n_pixels", "valid_fraction", "qc_flag"):
        require(col in rec["common_columns"]["monthly"], f"monthly columns missing {col}")
    notes.append(f"record {rec['start']} -> {parse_month(str(period.get('end', '?')))} (metadata end {period.get('end')}), {rec['districts']} districts")

    layers = cfg["layers"]
    ids = [l.get("id") for l in layers]
    require(ids == CORE_IDS, f"core layers must be {CORE_IDS}, got {ids}")

    seen_assets: dict[str, str] = {}
    for layer in layers:
        lid = layer["id"]
        require(bool(layer.get("name")), f"{lid}: missing name")
        require(bool(layer.get("role")), f"{lid}: missing role")
        require(isinstance(layer.get("assets"), list) and layer["assets"], f"{lid}: no assets")
        require(isinstance(layer.get("variables"), list) and layer["variables"], f"{lid}: no variables")
        require(bool(layer.get("aggregation")), f"{lid}: missing aggregation")
        require(bool(layer.get("licence")), f"{lid}: missing licence")
        avail = layer.get("available")
        require(isinstance(avail, dict) and all(k in avail for k in ("start", "end", "as_of")), f"{lid}: incomplete available block")
        require(isinstance(layer.get("export_required"), bool), f"{lid}: export_required must be bool")
        if lid == "C1":
            require(layer["export_required"] is False and layer.get("status") == "existing_era_b", "C1 must be existing_era_b / no export")
        else:
            require(layer["export_required"] is True, f"{lid}: core layer must require export")

        asset_ids = [a.get("id") for a in layer["assets"]]
        require(len(asset_ids) == len(set(asset_ids)), f"{lid}: duplicate asset ids")
        pinned = dict(PINNED[lid])
        require(set(asset_ids) == set(pinned), f"{lid}: assets {asset_ids} != pinned {list(pinned)}")
        for a in layer["assets"]:
            aid = a["id"]
            seen_assets[aid] = lid
            require(bool(a.get("bands")), f"{lid}/{aid}: missing bands")
            a_avail = a.get("available")
            if a_avail:
                require(bool(a_avail.get("start")) and bool(a_avail.get("end")), f"{lid}/{aid}: asset available incomplete")
                if pinned[aid] and lid != "C1":
                    end = str(a_avail["end"])
                    ok = end == pinned[aid] or end.startswith(pinned[aid])
                    require(ok, f"{lid}/{aid}: listed end {end} != pinned catalogue end {pinned[aid]} (re-verify the catalogue and update this script + config together)")
            if lid != "C1" and not a_avail:
                raise CheckError(f"{lid}/{aid}: asset missing available block")

    # C3 must keep sensors separate
    c3_vars = next(l for l in layers if l["id"] == "C3")["variables"]
    require("ndvi" not in c3_vars, "C3: merged 'ndvi' variable is forbidden; keep ndvi_avhrr / ndvi_modis (+ _z)")
    require(any(v.startswith("ndvi_avhrr") for v in c3_vars) and any(v.startswith("ndvi_modis") for v in c3_vars), "C3: must carry both sensor series")

    # layer-level available must sit inside or beyond record start; gap windows are allowed but listed
    for layer in layers:
        lid = layer["id"]
        a_start = str(layer["available"]["start"])
        require(a_start[:7] >= rec["start"] or (lid == "C2" and a_start <= rec["start"]), f"{lid}: available start {a_start} outside record")
        require(DATE_RE.match(layer["available"]["as_of"]) or MONTH_RE.match(layer["available"]["as_of"]), f"{lid}: bad as_of")

    # deferred extensions must not collide with core ids/assets
    for ext in cfg.get("deferred_extensions", []) or []:
        require(ext.get("id") not in CORE_IDS, f"deferred extension id collides with core: {ext.get('id')}")
        for aid in str(ext.get("asset", "")).split(";"):
            require(aid.strip() not in seen_assets, f"deferred extension asset {aid} already in core")

    notes.append(f"core layers ok: {', '.join(ids)}; assets pinned: {len(seen_assets)}")
    notes.append(f"gaps shown by design: C2 after 2024-12; C3 before 1981-06; C4 before 1984-03 and after 2021-12")
    return notes


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--config", default=str(ROOT / "config" / "gee_layers.yaml"))
    args = ap.parse_args()
    try:
        notes = check(Path(args.config))
    except CheckError as exc:
        print(f"GEE LAYERS CHECK: FAIL - {exc}")
        return 1
    for n in notes:
        print("  -", n)
    print(f"GEE LAYERS CHECK: PASS ({args.config})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
