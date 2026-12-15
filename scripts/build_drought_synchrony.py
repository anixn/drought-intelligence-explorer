#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build the hero "India drought synchrony" payload (Era A, state × state).

Reads the committed Atlas store — `data/parquet/atlas/variable=spei_12/`,
one partition per year, one December value per district — aggregates the 718
districts to their 34 states/UTs (area-weighted mean, LAEA district areas from
data/districts.csv), removes each state's linear trend over 1901–2025, and
computes the 34 × 34 Pearson correlation matrix of the detrended series.

SPEI-12 is already a standardised z-score, so Pearson r on the state means is
a like-for-like measure of year-to-year co-variability across states. The
trend is removed first so shared secular drift does not masquerade as
synchrony; the matrix is an exploratory description (R9), not a significance
test.

Ward clustering (k = 6) on 1 − r gives six regional groups; the script asserts
that the computed groups still equal the labelled groups below (a data change
that alters the clustering fails loudly instead of silently mislabelling the
figure).

Output: data/atlas-synchrony.json
    meta     — variable, span, counts, method, thresholds, provenance
    clusters — [{id, name, states:[ids]}] in display order
    states   — display order (cluster order, centrality inside) with centroid,
               district count, area, slope and drought-year share
    r        — 34 × 34 Pearson correlation matrix (rounded to 3 decimals)

Usage:
    python scripts/build_drought_synchrony.py [--check]
        --check  verify the payload matches a fresh build (no write)
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pyarrow.parquet as pq
from scipy.cluster.hierarchy import fcluster, linkage
from scipy.spatial.distance import squareform

ROOT = Path(__file__).resolve().parents[1]
ATLAS = ROOT / "data" / "parquet" / "atlas" / "variable=spei_12"
DISTRICTS = ROOT / "data" / "districts.csv"
STATES = ROOT / "data" / "states.csv"
META = ROOT / "data" / "metadata.json"
OUT = ROOT / "data" / "atlas-synchrony.json"

VARIABLE = "spei_12"
MONTH = 12
THRESHOLD = 0.45          # solid synchrony edges
ANTI_THRESHOLD = -0.20    # dashed anti-phase edges
DROUGHT_THRESHOLD = -1.0  # published moderate-class bound
K_CLUSTERS = 6

# Display order, names and membership of the six Ward (k = 6) groups found on
# the committed record. Asserted against the fresh clustering in build().
EXPECTED = [
    ("north-east", "North-East", [
        "Arunachal Pradesh", "Assam", "Manipur", "Meghalaya", "Mizoram",
        "Nagaland", "Tripura",
    ]),
    ("gangetic-east", "Gangetic East", [
        "Bihar", "Jharkhand", "Sikkim", "West Bengal",
    ]),
    ("himalayan", "Himalayan", [
        "Jammu and Kashmir", "Ladakh",
    ]),
    ("core-monsoon", "Core Monsoon", [
        "Chandigarh", "Chhattisgarh",
        "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Gujarat",
        "Haryana", "Himachal Pradesh", "Madhya Pradesh", "Odisha", "Punjab",
        "Rajasthan", "Uttar Pradesh", "Uttarakhand",
    ]),
    ("peninsular", "Peninsular", [
        "Andhra Pradesh", "Goa", "Karnataka", "Maharashtra", "Telangana",
    ]),
    ("far-south", "Far South", [
        "Kerala", "Puducherry", "Tamil Nadu",
    ]),
]

SHORT = {
    "Arunachal Pradesh": "Arunachal",
    "Himachal Pradesh": "HP",
    "Jammu and Kashmir": "J&K",
    "Dadra and Nagar Haveli and Daman and Diu": "DNH & DD",
    "Uttar Pradesh": "UP",
    "Madhya Pradesh": "MP",
    "Andhra Pradesh": "AP",
    "Tamil Nadu": "TN",
    "West Bengal": "WB",
}


def load_atlas() -> pd.DataFrame:
    parts = sorted(ATLAS.glob("year=*/part-0.parquet"))
    if not parts:
        raise SystemExit("no Atlas partitions found under %s" % ATLAS)
    frames = []
    for p in parts:
        t = pq.read_table(
            p, columns=["district_id", "year", "month", "value"]
        ).to_pandas()
        frames.append(t)
    df = pd.concat(frames, ignore_index=True)
    df["district_id"] = df["district_id"].astype(str)
    df["value"] = pd.to_numeric(df["value"], errors="coerce")
    # the store holds all twelve months; the figure uses December, the
    # end-of-year state of the 12-month index (complete 1901–2025 series)
    df = df[df["month"] == MONTH]
    df = df.drop_duplicates(subset=["district_id", "year"], keep="last")
    df = df.dropna(subset=["value"])
    return df


def build() -> dict:
    df = load_atlas()
    names = pd.read_csv(DISTRICTS, encoding="utf-8-sig")
    states_csv = pd.read_csv(STATES, encoding="utf-8-sig")
    centroids = states_csv.set_index("state_name")[["centroid_lon", "centroid_lat"]]
    sids = states_csv.set_index("state_name")["state_id"]

    years = np.sort(df["year"].unique()).astype(int)
    y0, y1 = int(years[0]), int(years[-1])
    n_years = y1 - y0 + 1
    piv = (
        df.pivot(index="district_id", columns="year", values="value")
        .reindex(columns=years)
    )
    present = set(piv.index)

    state_series = {}
    state_info = {}
    for state_name, grp in names[names["district_id"].isin(present)].groupby(
        "state_name", sort=True
    ):
        ids = [d for d in grp["district_id"] if d in present]
        if not ids:
            continue
        g = grp.set_index("district_id").loc[ids]
        w = pd.to_numeric(g["area_km2"], errors="coerce").to_numpy(dtype=float)
        if not np.isfinite(w).all() or w.sum() <= 0:
            w = np.ones(len(ids), dtype=float)
        block = piv.loc[ids].to_numpy(dtype=float)
        valid = np.isfinite(block)
        wmat = np.where(valid, w[:, None], 0.0)
        denom = wmat.sum(axis=0)
        with np.errstate(invalid="ignore", divide="ignore"):
            series = np.where(denom > 0, (np.where(valid, block, 0.0) * wmat).sum(0) / denom, np.nan)
        finite = np.isfinite(series)
        if finite.sum() < 2:
            continue
        state_series[state_name] = series
        state_info[state_name] = {
            "districts": int(len(ids)),
            "area_km2": round(float(w.sum()), 1),
            "drought_share": round(float((series <= DROUGHT_THRESHOLD).mean()), 4),
            "slope": float(np.polyfit(
                years[finite].astype(float), series[finite], 1
            )[0]) if finite.sum() >= 2 else 0.0,
        }

    state_names = sorted(state_series)
    if len(state_names) != 34:
        raise SystemExit("expected 34 states with Atlas values, found %d" % len(state_names))
    X = np.vstack([state_series[s] for s in state_names])  # states × years

    # remove each state's linear trend (1901–2025) before correlating
    t = np.arange(n_years, dtype=float)
    Xd = np.empty_like(X)
    for i in range(len(state_names)):
        b, a = np.polyfit(t, X[i], 1)
        Xd[i] = X[i] - (a + b * t)
    R_raw = np.corrcoef(Xd)
    R = np.round(R_raw, 4)

    # Ward clustering on 1 - r; assert it still matches the labelled groups
    D = np.clip(1 - R_raw, 0, None)
    np.fill_diagonal(D, 0)
    Z = linkage(squareform(D, checks=False), method="ward")
    lab = fcluster(Z, K_CLUSTERS, criterion="maxclust")
    computed = {}
    for i, l in enumerate(lab):
        computed.setdefault(int(l), set()).add(state_names[i])
    expected_sets = [set(m for m in ms) for _, _, ms in EXPECTED]
    if sorted([sorted(v) for v in computed.values()]) != sorted([sorted(v) for v in expected_sets]):
        raise SystemExit(
            "Ward clustering changed — review the cluster labels before rebuilding.\n"
            "computed: %s" % [sorted(v) for v in computed.values()]
        )

    # display order: cluster order; inside a cluster, most central state first
    order = []
    clusters_out = []
    state_cluster = {}
    idx_of = {s: i for i, s in enumerate(state_names)}
    for cid, cname, members in EXPECTED:
        members = list(members)
        def centrality(s):
            ii = idx_of[s]
            others = [idx_of[o] for o in members if o != s]
            return float(np.mean([R_raw[ii, j] for j in others])) if others else 0.0
        members.sort(key=lambda s: (-centrality(s), s))
        start = len(order)
        order.extend(members)
        clusters_out.append({
            "id": cid,
            "name": cname,
            "from": start,
            "to": start + len(members),
            "states": [s.replace(" ", "-").lower() for s in members],
        })
        for s in members:
            state_cluster[s] = cid

    states_out = []
    for s in order:
        i = idx_of[s]
        lat = float(centroids.loc[s, "centroid_lat"])
        lon = float(centroids.loc[s, "centroid_lon"])
        info = state_info[s]
        states_out.append({
            "id": str(sids.loc[s]),
            "name": s,
            "short": SHORT.get(s, s),
            "cluster": state_cluster[s],
            "lon": round(lon, 3),
            "lat": round(lat, 3),
            "districts": info["districts"],
            "area_km2": info["area_km2"],
            "slope": round(info["slope"], 6),
            "drought_share": info["drought_share"],
        })

    # reorder matrix to the display order
    perm = [idx_of[s] for s in order]
    R_ordered = R[np.ix_(perm, perm)]
    iu = np.triu_indices(len(order), 1)
    pos_edges = int((R_ordered[iu] >= THRESHOLD).sum())
    neg_edges = int((R_ordered[iu] <= ANTI_THRESHOLD).sum())

    meta_doc = json.loads(META.read_text(encoding="utf-8"))
    atlas = meta_doc.get("eras", {}).get("atlas", {}) if isinstance(meta_doc, dict) else {}
    return {
        "meta": {
            "title": "India drought synchrony",
            "era": "A",
            "variable": VARIABLE,
            "month": MONTH,
            "from": y0,
            "to": y1,
            "years": n_years,
            "districts": int(len(present)),
            "states": len(order),
            "clusters": len(clusters_out),
            "threshold": THRESHOLD,
            "anti_threshold": ANTI_THRESHOLD,
            "positive_edges": pos_edges,
            "negative_edges": neg_edges,
            "method": "Pearson r between state area-weighted December SPEI-12 series after removing each state's linear trend (1901-2025)",
            "clustering": "Ward (k=6) on 1 - r",
            "value": "December SPEI-12 (standardised index, z), area-weighted by state",
            "source": "Drought Atlas of India reconstruction (SPEI), area-weighted from the 0.05 deg grid onto the district fabric, then to the state/UT by LAEA district area",
            "citation": atlas.get("source", {}).get(
                "citation",
                "Chuphal, D. S., Kushwaha, A. P., Aadhar, S., & Mishra, V. (2024). "
                "Drought Atlas of India, 1901-2025 (Version 2) [Data set]. Zenodo. "
                "doi:10.5281/zenodo.20368514",
            ),
            "licence": "CC-BY-4.0 (source data)",
            "note": "A reconstruction, not observations (R2). Correlation and clustering are exploratory (R9). Six island districts have no Atlas grid cells; 34 of 36 states and UTs appear, never imputed (R10).",
        },
        "clusters": clusters_out,
        "states": states_out,
        "r": R_ordered.tolist(),
    }


def main() -> int:
    ap = argparse.ArgumentParser(description="build data/atlas-synchrony.json")
    ap.add_argument("--check", action="store_true", help="verify, do not write")
    args = ap.parse_args()

    payload = build()
    blob = json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n"

    if args.check:
        if not OUT.exists():
            print("SYNCHRONY: --check FAILED (payload missing)")
            return 1
        if OUT.read_text(encoding="utf-8") != blob:
            print("SYNCHRONY: --check FAILED (payload is stale — rebuild it)")
            return 1
        print("SYNCHRONY: PASS (%d states, %d clusters, %d positive edges, %d anti-phase edges)"
              % (payload["meta"]["states"], payload["meta"]["clusters"],
                 payload["meta"]["positive_edges"], payload["meta"]["negative_edges"]))
        return 0

    OUT.write_text(blob, encoding="utf-8", newline="\n")
    m = payload["meta"]
    print("wrote %s" % OUT.relative_to(ROOT))
    print("  %d states/UTs x %d years (%d-%d); %s districts" % (
        m["states"], m["years"], m["from"], m["to"], f"{m['districts']:,}"))
    print("  clusters: %s" % " | ".join(
        "%s (%d)" % (c["name"], c["to"] - c["from"]) for c in payload["clusters"]))
    vals = np.array([[payload["r"][i][j] for j in range(m["states"])]
                     for i in range(m["states"])])
    iu = np.triu_indices(m["states"], 1)
    print("  r: min %.3f max %.3f mean %.3f; positive edges (>= %.2f) %d; anti-phase (<= %.2f) %d"
          % (vals[iu].min(), vals[iu].max(), vals[iu].mean(),
             m["threshold"], m["positive_edges"], m["anti_threshold"], m["negative_edges"]))
    print("  payload: %.0f KB" % (len(blob.encode("utf-8")) / 1024))
    return 0


if __name__ == "__main__":
    sys.exit(main())
