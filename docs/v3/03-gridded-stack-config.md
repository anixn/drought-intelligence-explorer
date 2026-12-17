# DIE v3.0 — Gridded record config: finalized core layers (C1–C5)

**Drought → Water → Farm → Household** · branch `v3-dev` · session 122 · 2026-12-17

> Owner ratified the GEE layer set on 2026-12-17 ("finalize few layers that match the
> record from 1981 to now"). The machine-readable source of truth is
> **`config/gee_layers.yaml`**; it is checked by **`scripts/check_gee_layers.py`**
> (currently PASS). This document is the narrative spec. The wider catalogue survey
> stays in `docs/v3/02-gee-gridded-agriculture-survey.md`.

## 1. Decision

The v3 gridded record is the **Era B window, unchanged**:

- **Grid:** `data/districts.csv` — 724 districts, 36 states/UTs, join key `district_id`.
- **Period:** **1981-01 → latest complete Era B month** (2026-09, 549 months, per
  `data/metadata.json` as of 2026-11-22).
- **Core layers finalized:** five (`C1`–`C5`). Everything else in the catalogue
  survey is deferred (`M1`–`M7`, §7) and would be a separate layer, never spliced
  into these.
- **Gaps are shown, never filled** (R10). Each product/sensor keeps its own label
  in the `variable` column (R2). All exports remain the Owner's (R4).

Every asset ID, band, resolution and availability window was read from the Earth
Engine Data Catalog on 2026-12-17 and is pinned in the config and the check script.

## 2. The finalized core set

| ID | Layer | Asset(s) | Variables stored | Native res. | Span **inside** the 1981→now record | Role |
|---|---|---|---|---|---|---|
| **C1** | `drought_indices` *(existing Era B, no new export)* | `UCSB-CHG/CHIRPS/DAILY`; `ECMWF/ERA5_LAND/MONTHLY_AGGR` | `spi_01/03/06/12`, `spei_01/03/06/12` | 0.05° / 0.1° | **1981-01 → latest (complete)** | Drought forcing (reference standardisation, frozen) |
| **C2** | `water_balance` | `IDAHO_EPSCOR/TERRACLIMATE` | `soil_mm`, `def_mm` (climatic water deficit), `aet_mm`, `pet_mm`, `pdsi`, `pr_mm`, `tmmx_c`, `tmmn_c` (+ `anomaly_z` for soil/def/aet/pr) | 4,638 m (~4 km) | **1981-01 → 2024-12**; **gap 2025-01 → latest** | Water state: soil moisture, deficit, ET, PDSI |
| **C3** | `vegetation_condition` | `NOAA/CDR/AVHRR/NDVI/V5` **+** `MODIS/061/MOD13A3` | `ndvi_avhrr`, `ndvi_avhrr_z`, `ndvi_modis`, `ndvi_modis_z`, `evi_modis` | 0.05° (AVHRR) / 1 km (MODIS) | AVHRR **1981-06 → 2013-12**; MODIS **2000-02 → 2026-11**; overlap **2000-02 → 2013-12**; gap 1981-01..1981-05 | Vegetation condition 45 years; cropland-weighted |
| **C4** | `surface_water_extent` | `JRC/GSW1_4/MonthlyHistory` | `water_area_km2`, `water_fraction_district` | **30 m** | **1984-03 → 2021-12**; gap 1981-01..1984-02 and 2022-01→latest | Surface water (tanks, ponds, reservoirs extent) |
| **C5** | `cropland_exposure_mask` | `USGS/GFSAD1000_V1` **+** `ESA/WorldCover/v200` (cross-check) | `cropland_share`, `irrigated_share_of_cropland`, `rainfed_share_of_cropland`, `cropland_share_2021` | 1 km / 10 m | **static 2010** (GFSAD); 2021 WorldCover check | Exposure denominator for C2–C4 |

### Important catalogue finding that shaped C3

`NOAA/CDR/AVHRR/NDVI/V5` is listed in GEE as **1981-06-24 → 2013-12-31** (daily,
0.05°) — it does **not** run to present; the provider names VIIRS as primary from
2014. Continuity to 2026 therefore comes from **MODIS MOD13A3 (2000-02 → 2026-11)**,
giving a **13-year overlap (2000–2013)** to quantify the AVHRR↔MODIS sensor seam
before any cross-seam statement. Sensor streams stay in separate variables.

## 3. Coverage across the record

`X` = data, `–` = shown gap (null + `qc_flag`), `*` = static/weighting layer.

| Period | C1 drought | C2 water balance | C3 AVHRR | C3 MODIS | C4 surface water | C5 crop mask |
|---|---|---|---|---|---|---|
| 1981-01 .. 1981-05 | X | X | – | – | – | * |
| 1981-06 .. 1984-02 | X | X | X | – | – | * |
| 1984-03 .. 1999-12 | X | X | X | – | X | * |
| 2000-02 .. 2013-12 | X | X | X | X | X | * |
| 2014-01 .. 2021-12 | X | X | – | X | X | * |
| 2022-01 .. 2024-12 | X | X | – | X | – | * |
| 2025-01 .. 2026-09 | X | – | – | X | – | * |

Gaps on the face (never hidden, never filled):

- **C3:** 1981-01 → 1981-05 (AVHRR starts 24 June 1981 — note June may be partial; QA flag).
- **C4:** before 1984-03 and after 2021-12.
- **C2:** after 2024-12 until TerraClimate extends in the catalogue; no splice from
  another product.
- **C5:** a 2010 mask (built from 2007–2012 data) applied across the record as the
  **exposure denominator** — labelled "2010 cropland mask", not a time series.

## 4. Output schema and aggregation rules

```
data/parquet/gee/
  catalog.json                       # asset IDs, catalogue end dates at build, licences, attribution, config version
  district_month/<layer>/part-0.parquet   # C1? no (C1 stays in data/parquet/observed)
  district_static/<layer>/part-0.parquet  # C5
```

**Monthly columns:**
`district_id, state_code, year, month, layer_id, variable, weighting, value_mean, value_median, value_p10, value_p90, anomaly_z, n_pixels, valid_fraction, qc_flag`

**Static columns:**
`district_id, state_code, year, layer_id, variable, value, n_pixels, valid_fraction, qc_flag`

Rules:

1. **Weighting:** `weighting ∈ {all_pixel, cropland, none}`. `cropland`-weighted
   aggregates use the C5 GFSAD cropland mask (classes 1–5). `none` for C1, C4, C5.
2. **Baseline 2001–2020:** `anomaly_z` = (value − baseline calendar-month mean) /
   baseline calendar-month sd. C2: `soil_mm`, `def_mm`, `aet_mm`, `pr_mm`.
   C3: `ndvi_avhrr`, `ndvi_modis`, `evi_modis`.
3. **Minimum coverage:** `valid_fraction < 0.5` → value fields null, `qc_flag =
   low_coverage`. `n_pixels` is always reported; a statistic without its sample
   size is not published.
4. **QC flags:** `ok`, `low_coverage`, `no_data`, `partial_period`,
   `upstream_provisional` (TerraClimate `status`; AVHRR provisional days).
5. **Masks per layer:** C3 AVHRR drops QA bits 1–4 (cloud, cloud shadow, water,
   sunglint) and requires ≥ 15 valid days for a monthly mean; C3 MODIS keeps
   `SummaryQA == 0`; C5 crops GFSAD classes 1–5 and WorldCover class 40.
6. **Derived values:** C4 `water_area_km2` = count(`water == 2`) × 0.0009 km² (30 m
   pixel); `water_fraction_district` = water pixels / valid district pixels
   (value 1 or 2). C5 shares computed against district land pixels.
7. **No creative aggregation:** district statistics are zonal reductions only. No
   interpolation, no gap filling, no district boundary re-apportionment inside GEE
   (boundary questions belong to the data contract).
8. **Grid completeness:** every layer × month inside its available span carries
   one row per `(district_id, year, month, variable, weighting)` — nulls are
   explicit rows with `no_data`, so the UI can count and render gaps.

## 5. Layer notes and caveats

- **C1:** reuse the frozen Era B files in `data/parquet/observed`; do not
  re-standardise in v3.
- **C2:** TerraClimate's own catalogue note says long-term trends are inherited
  from CRU/JRA parents and it **should not be used directly for independent trend
  assessments** — publish level/anomaly, not trend claims. Bands and scale
  factors are pinned in the YAML (`soil`/`def`/`aet`/`pet` ×0.1; `pdsi` ×0.01;
  `tmmx`/`tmmn` ×0.1). Licence CC0.
- **C3:** AVHRR v5 has provider-listed geometry/timing quirks; orbital drift
  degraded the final N-19 years; the 2000–2013 overlap report must give bias,
  slope and correlation per district before any seam comparison. MODIS from
  2000-02; 1 km mixed pixels in smallholder India — pixel counts reported.
- **C4:** 30 m monthly history, 454 images, 1984-03..2021-12; extent proxy only —
  never equated with reservoir storage or groundwater. Attribution "Source: EC
  JRC/Google" (Pekel et al. 2016).
- **C5:** GFSAD1000 is nominal 2010 (built from 2007–2012 data), USGS public
  domain; WorldCover 2021 (CC-BY 4.0) is a cross-check only. Both are static.
- **Licences/attribution:** recorded per layer in the YAML and carried into
  `data/parquet/gee/catalog.json` at export.

## 6. QA gates for the Owner's export

`scripts/check_gee_layers.py` already validates the config (PASS: 5 core layers,
8 pinned assets, record 1981-01 → 2026-09, 724 districts). Before any GEE export
is accepted into `data/parquet/gee/`, the export QA must confirm:

1. Core ids exactly C1–C5; pinned asset end dates match `catalog.json` (end-date drift check against the 2026-12-17 catalogue values).
2. Full index grid per layer (724 districts × expected months × variables × weightings); no duplicate keys.
3. No non-null value without `n_pixels > 0` and `valid_fraction ≥ 0.5`.
4. No value outside physical bounds (NDVI ∈ [−0.2, 1]; shares ∈ [0, 1]; `water_area_km2` ≤ district area; soil/def/aet/pet ≥ 0; PDSI within scaled catalogue range).
5. C2 has no rows after 2024-12 except `no_data`; C4 none outside 1984-03..2021-12 except `no_data`; C3 has `ndvi_avhrr*` not after 2013-12 and `ndvi_modis*` not before 2000-02.
6. C3 overlap report (2000–2013): bias, slope, correlation of `ndvi_avhrr` vs `ndvi_modis` per district; no merged `ndvi` variable exists.
7. C5 shares sum consistently (irrigated + rainfed = 1 of cropland; shares ∈ [0,1]).
8. Every statistic row carries `n_pixels`; `catalog.json` records asset id, `as_of` date, licence, attribution, config version.

## 7. Deferred extensions (not in the 1981→now core)

| ID | Layer | Asset | Span (catalog 2026-12-17) | Why deferred |
|---|---|---|---|---|
| M1 | Productivity (GPP/NPP) | `MODIS/061/MOD17A3HGF` | 2001 → 2025 | Starts 2001; annual |
| M2 | Evapotranspiration | `MODIS/061/MOD16A2GF` | 2000-01 → 2025-12-27 | 8-day; overlaps C2 |
| M3 | Root-zone soil moisture | `NASA/SMAP/SPL4SMGP/008` | 2015-03-31 → present | 2015 start only |
| M4 | Land-cover change | `MODIS/061/MCD12Q1` | 2001 → 2025 | 2001 start |
| M5 | Crop/irrigation snapshot | `ESA/WorldCereal/2021/MODELS/v100` | 2021 | Single year |
| M6 | Exposure proxies | `WorldPop/GP/100m/R2025A/v1/pop`; `NOAA/VIIRS/DNB/MONTHLY_V1/VCMSLCFG` | 2015–2030 / 2014-01 → 2026-09 | Post-2014 exposure |
| M7 | Land-cover dynamics | `GOOGLE/DYNAMICWORLD/V1` | 2015-06-27 → present | 10 m, compute-heavy |

## 8. Next task

The layer set is closed for now. **Next: overall layout of the dashboard** (UX
rework informed by `Die 3.0.md`), to be recorded and started as the next session.
