# DIE v3.0 — Gridded raster survey: agriculture, water and drought attributes in the Google Earth Engine catalogue

**Drought → Water → Farm → Household** · branch `v3-dev` · session 121 · 2026-12-17

> Companion to `docs/v3/00-kickoff.md` and `docs/v3/01-data-source-survey.md`.
> Every asset ID, cadence, band and availability window below was read from the
> Earth Engine Data Catalog on 2026-12-17. Availability end-dates are the catalog
> ingestion dates at that moment, not promises. All exports stay with the Owner (R4).
> Nothing in this file is ingested data yet.
>
> **Ratified subset (session 122, 2026-12-17):** the Owner confirmed the
> 1981→now core layers **C1–C5** — see `docs/v3/03-gridded-stack-config.md` and
> `config/gee_layers.yaml`. Everything else here is deferred (`M1`–`M7`).

## 0. Why this direction matters

The district statistics in the first survey (ICRISAT DLD 1990–2017, DES APY
1997-98→2024-25) answer **"did the district's average crop yield fall?"**.
They cannot answer **"who inside the district was exposed?"** — rainfed
smallholders versus irrigated wheat, cropland versus barren land, a tank that
dried versus one that did not.

The Earth Engine catalogue already holds gridded layers at **10 m to 4 km** that
give exactly those attributes, independently of any state or district office:

- **where cropland is** (1 km static cropland/irrigated/rainfed mask; 10 m annual
  land cover; 10 m crop & irrigation map for 2021);
- **what the crop is doing** (250 m–1 km NDVI/EVI from 2000, 500 m annual GPP/NPP
  from 2001, 500 m ET/PET from 2000);
- **how dry the root zone is** (9 km SMAP L4 percentiles from 2015; 0.1° ERA5-Land
  from 1950; 0.25° GLDAS from 2000; TerraClimate 4 km from 1958);
- **where surface water is** (30 m monthly water history 1984–2021);
- **how many people and how much night light sit on top** (100 m WorldPop;
  460 m VIIRS monthly from 2014).

These are **observational and model proxies of exposure and state**, not income,
wages, or yields. They complement the district outcome tables — they never
replace them, and they are never relabelled as household outcomes (R9).

---

## 1. Verified catalogue inventory (2026-12-17)

### 1.1 Drought / climate forcing

| Asset ID | Variables / bands | Resolution | Availability (catalog) | Cadence | Licence | Role in v3 |
|---|---|---|---|---|---|---|
| `CSIC/SPEI/2_11` (SPEIbase v2.11) | `SPEI_01_month` … `SPEI_48_month` | 0.5° (55,660 m) | **1901-01 → 2025-01** | 1 month | CC-BY 4.0 | Global 1–48-month SPEI reference layer; cross-check for national/regional drought framing (coarser than our IMD/ERA5-Land path) |
| `IDAHO_EPSCOR/TERRACLIMATE` | PDSI, SPEI/PET, `aet`, `def` (climatic water deficit), `soil` (soil moisture), `ro`, `pr`, Tmax/Tmin | ~4 km (1/24°) | **1958-01 → 2024-12** | 1 month | open (Univ. of Idaho / Climatology Lab) | The **long gridded water-balance layer** that aligns with the district ICRISAT environment tables (1958–2015) and extends them to 2024 |
| `UCSB-CHG/CHIRPS/DAILY` | precipitation | 0.05° (~5.5 km) | 1981 → present (existing Era B) | daily / monthly | open | Already the Era B SPI source; gridded agricultural-drought index |
| `ECMWF/ERA5_LAND/MONTHLY_AGGR` | soil water layers 1–4, PET, AET, T, precip | 0.1° (~11 km) | 1950 → present (existing Era B) | 1 month | Copernicus (attribution) | Root-zone soil moisture + AET/deficit at district scale, 1950→ |
| `NASA/SMAP/SPL4SMGP/008` | `sm_surface`, `sm_rootzone`, `sm_rootzone_pctl` (0–100 percentile), ET, runoff, soil temp, LAI | 11 km (9 km nominal) | **2015-03-31 → present** | 3-hourly | public domain (NASA) | Direct **root-zone soil-moisture percentile** (agricultural drought state) from 2015; fills the post-2015 water layer |
| `NASA/SMAP/SPL3SMP_E/006` | surface soil moisture | 9 km | 2015 → present | daily | public domain | Optical-depth surface soil moisture; radiance-only |
| `NASA/GLDAS/V021/NOAH/G025/T3H` | `RootMoist_inst`, 4 soil-moisture layers, ET, runoff, rain | 0.25° (~28 km) | **2000-01-01 → present** | 3-hourly | open (NASA GES DISC) | Independent land-surface-model water state 2000→, fills the 2000–2015 gap before SMAP and can be aggregated to district-month |
| `NASA/GRACE/MASS_GRIDS_V04/LAND` | `lwe_thickness_csr/gfz/jpl` (+ uncertainty) | 111 km grid (effective ~3°) | **2002-04 → 2017-01** (older `NASA/GRACE/MASS_GRIDS/LAND` deprecated) | 1 month | open (NASA JPL) | Terrestrial water-storage anomaly context — **basin/state scale only**; GRACE-FO continuation (2018→) is not in this asset, comes from JPL PO.DAAC mascons |
| `JRC/GSW1_4/MonthlyHistory` | `water` (0 no data, 1 not water, 2 water) | **30 m** | **1984-03 → 2021-12** (454 monthly images) | 1 month | Copernicus (EC JRC / Google) | Monthly surface-water extent: tanks, ponds, reservoirs — the visible **Water ↔ Farm** link over 38 years |
| `JRC/GSW1_4/GlobalSurfaceWater` | occurrence, seasonality, recurrence, transitions, max extent | 30 m | 1984–2021 | static summary | Copernicus | Static water occurrence to seed irrigation-tank / reservoir exposure |

### 1.2 Farm: land use, crop extent, irrigation, productivity

| Asset ID | Variables / bands | Resolution | Availability (catalog) | Cadence | Licence | Role in v3 |
|---|---|---|---|---|---|---|
| `USGS/GFSAD1000_V1` | `landcover`: 1 irrigated (major), 2 irrigated (minor), 3 rainfed, 4–5 rainfed minor | 1 km | nominal **2010** (data 2007–2012) | static | USGS public domain | **Baseline cropland + irrigated/rainfed split** — the classifier that turns every drought layer into "cropland-weighted" vs "rainfed-weighted" exposure |
| `ESA/WorldCover/v200` | 11-class land cover (`Map`; class 40 cropland) | **10 m** | **2021** | static | CC-BY 4.0 | High-resolution cropland extent snapshot for 2021; validates the 1 km mask in India |
| `ESA/WorldCereal/2021/MODELS/v100` | `classification` (0/100) + `confidence` for `temporarycrops`, `maize`, `wintercereals`, `springcereals`, `irrigation` | **10 m** | **2021** (product window 2020–2021) | static (per AEZ) | CC-BY 4.0 | Only current **crop + active-irrigation** 10 m map in the catalog; snapshot, not a time series |
| `GOOGLE/DYNAMICWORLD/V1` | 9 class probabilities (`crops`, `water`, `built`, …) + `label` | **10 m** | **2015-06-27 → present** (NRT) | 2–5 days (use monthly/seasonal composites) | CC-BY 4.0 | **Annual cropland-probability change 2015→**; catalog warns crop probability is low-confidence on smallholder fields — threshold + aggregate, never per-pixel claims |
| `MODIS/061/MCD12Q1` | IGBP/UMD/LAI/PFT land cover, `LW` water mask | 500 m | **2001 → 2025** | 1 year | LP DAAC, no restriction | Annual land-cover change (cropland/natural mosaic classes) 2001–2025; long time series for land-use conversion |
| `MODIS/061/MOD13Q1` | `NDVI`, `EVI`, QA | **250 m** | **2000-02-18 → 2026-11-17** | 16 days | LP DAAC, no restriction | Highest-resolution MODIS vegetation health; 250 m → district-month z-score of vegetation condition |
| `MODIS/061/MOD13A3` | `NDVI`, `EVI` monthly | 1 km | **2000-02-01 → 2026-11-01** | 1 month | LP DAAC, no restriction | Monthly district vegetation anomaly — direct gridded companion to Era B VCI (also MODIS) |
| `MODIS/061/MOD17A3HGF` | `Gpp`, `Npp`, `Npp_QC` | 500 m | **2001 → 2025** | 1 year | LP DAAC, no restriction | Annual productivity (GPP/NPP) — the closest catalogue layer to "did the crop biomass grow?"; independent of state yield statistics |
| `MODIS/061/MOD16A2GF` | `ET`, `PET`, `LE`, `PLE` | 500 m | **2000-01-01 → 2025-12-27** | 8 days (sum to month) | LP DAAC, no restriction | Actual vs potential ET → agricultural water-use deficit at 500 m |
| `MOD13Q1`/`MOD13A3` harvest-season composites | (derived, no new asset) | 250 m–1 km | 2000→ | — | — | **Cropping-intensity** proxy: count of seasonal NDVI peaks per year per district (single vs double cropping) |

### 1.3 Household exposure proxies (not outcomes)

| Asset ID | Variables | Resolution | Availability (catalog) | Cadence | Licence | Role in v3 |
|---|---|---|---|---|---|---|
| `WorldPop/GP/100m/R2025A/v1/pop` | `population` count | ~100 m | **2015–2030** (annual epochs) | 1 year | CC-BY 4.0 | Population living on cropland (exposure denominator); old `WorldPop/GP/100m/pop` (2000–2021) is deprecated |
| `NOAA/VIIRS/DNB/MONTHLY_V1/VCMSLCFG` | `avg_rad`, `cf_cvg` | ~460 m | **2014-01 → 2026-09** | 1 month | public domain | Night-light radiance — proxy for electrification/economic activity (R9: never income); DMSP-OLS 1992–2013 is the earlier companion |
| `JRC/GSW1_4/MonthlyHistory` | surface water | 30 m | 1984–2021 | 1 month | Copernicus | Household water proximity: distance from population to seasonal water extent (derived) |

---

## 2. Overlap with the district and local layers

| Period | Drought forcing | Water state (gridded) | Farm (gridded) | Exposure / household proxy |
|---|---|---|---|---|
| 1958–1980 | TerraClimate 1958→, SPEIbase 1901→, ERA5-Land 1950→ | TerraClimate `soil`/`def`, ERA5-Land soil water, ICRISAT env 1958–2015 (local) | ICRISAT DLD 1966→ (local) | — |
| 1981–1999 | + CHIRPS 1981→ | + GLDAS only from 2000 | ICRISAT DLD 1990→ | JRC GSW monthly 1984→ (30 m) |
| 2000–2014 | all above | + GLDAS 2000→, GRACE 2002–2017 (coarse), MOD16 ET 2000→ | + MOD13 250 m–1 km 2000→, MOD17 NPP/GPP 2001→, MCD12Q1 2001→, GFSAD 2010 static | JRC GSW monthly, WorldPop from 2015 |
| 2015–2024 | all above + SMAP 2015→ | SMAP L4 root-zone percentile 2015→, SMAP L3 2015→ | Dynamic World crops 2015-06→, WorldCereal 2021, MOD13/MOD17 through 2025 | VIIRS 2014→, WorldPop 2015–2030, GRACE-FO from PO.DAAC |
| 2025→ | Era B GEE refresh (CHIRPS/ERA5-Land) | SMAP L4, GLDAS | MOD13A3 to 2026-11, MOD17A3 to 2025, MOD16A2GF to 2025-12-27 | VIIRS to 2026-09 |

---

## 3. What this changes in the 4-link verdict

| Link | Before GEE | With the catalogue stack |
|---|---|---|
| **1 Drought** | Strong (IMD, Drought Atlas, Era B) | Unchanged; adds TerraClimate 4 km 1958→ and SPEIbase 1901→ as independent cross-check |
| **2 Water** | "Weak at district, strong at grid/basin" | **District-level gridded water state exists for 1950→**: ERA5-Land soil water (0.1°), TerraClimate soil/deficit (4 km, 1958→), GLDAS (0.25°, 2000→), **SMAP L4 root-zone percentile (9 km, 2015→)**, MOD16 AET/PET (500 m, 2000→). What stays coarse/point: **groundwater (CGWB)** and **large-reservoir storage (CWC)**; the 30 m **JRC surface-water extent 1984–2021** adds a tank/reservoir proxy at district level. Verdict: **strong for soil/ET, partial for surface water, weak for groundwater** |
| **3 Farm** | Strong district statistics (ICRISAT, DES) | Adds **within-district exposure**: cropland fraction, irrigated vs rainfed split (GFSAD 2010, WorldCereal 2021 irrigation), vegetation z-score (MOD13 250 m–1 km), NPP/GPP (500 m), ET deficit (500 m), crop probability change (Dynamic World 10 m, 2015→), cropping intensity (derived NDVI peaks). Still **no gridded yield** for India in the standard catalog — yields remain DES/ICRISAT |
| **4 Household** | Partial — no annual district income panel | Unchanged on **income** (no gridded income/wage dataset exists). Adds **exposure denominators and proxies**: population on cropland (WorldPop 100 m, 2015–2030), VIIRS night lights 2014→ (and DMSP 1992–2013), water proximity. These are *covariates* to combine with ICRISAT wages/prices 1990–2017 and MGNREGA district data — not outcome replacements |

---

## 4. Proposed "Gridded Attribute Stack" for v3

One compact **district × month** panel, computed once over the GEE catalogue by the
Owner's export, stored as Parquet with the same field conventions as Era B.

### 4.1 Layout

```
data/parquet/gee/
  catalog.json                         # exact asset IDs, versions, build date, licence, attribution
  district_month/<layer>/part-0.parquet
  district_year/<layer>/part-0.parquet
  district_static/<layer>/part-0.parquet
```

Common columns for the monthly/annual tables:
`district_id, state_code, year, month, variable, mean, median, p10, p90, n_pixels, valid_fraction, qc_flag`
Static layers: `district_id, variable, year, value, n_pixels, valid_fraction`.
Every aggregate reports `n_pixels` and `valid_fraction`; below a config threshold
(proposed 0.5 of district cropland pixels for cropland-weighted means) the value
is **null with a gap flag**, never interpolated (R10).

### 4.2 Priority layers (to propose to the Owner, in order)

| # | Layer | Source asset(s) | Aggregation to district | Span exported | Why it earns its place |
|---|---|---|---|---|---|
| G1 | Cropland / irrigated / rainfed mask | `USGS/GFSAD1000_V1`; `ESA/WorldCover/v200` (2021 check) | share of district area & cropland area in each class (static) | 2010 static | The exposure classifier for every other layer |
| G2 | Monthly vegetation condition | `MODIS/061/MOD13A3` (1 km monthly), `MOD13Q1` (250 m, seasonal) | cropland-weighted mean NDVI/EVI z-score vs 2001–2020 baseline; also all-pixel mean | 2000-02 → 2026-11 | Gridded agricultural-drought signal; direct independent check on Era B VCI |
| G3 | Monthly climate water balance | `IDAHO_EPSCOR/TERRACLIMATE` | district mean `soil`, `def`, `aet`, `pet`, `pdsi`; cropland-weighted | 1958-01 → 2024-12 | 66-year district water-balance layer; extends ICRISAT env 1958–2015 |
| G4 | Root-zone soil moisture percentile | `NASA/SMAP/SPL4SMGP/008` | monthly mean `sm_rootzone_pctl`, `sm_rootzone`; cropland mean | 2015-03 → 2025 | Operational-grade top-1 m soil moisture percentile for the modern period |
| G5 | Annual productivity | `MODIS/061/MOD17A3HGF` | district sum/mean `Gpp`, `Npp` | 2001 → 2025 | Independent biomass-anomaly outcome to pair with MOD13 and DES yields |
| G6 | ET / PET | `MODIS/061/MOD16A2GF` (monthly sums) | district mean `ET`, `PET`, ratio | 2000-01 → 2025-12 | Agricultural water use and deficit at 500 m |
| G7 | Surface-water extent history | `JRC/GSW1_4/MonthlyHistory` | district water-area (km²) per month | 1984-03 → 2021-12 | Tank/reservoir surface-water dynamics; the Water ↔ Farm link |
| G8 | Land cover change | `MODIS/061/MCD12Q1`; `GOOGLE/DYNAMICWORLD/V1` (annual crop-probability mean, thresholded) | district class shares per year | 2001–2025 / 2015→ | Cropland conversion and urban encroachment |
| G9 | Crop/irrigation snapshot | `ESA/WorldCereal/2021/MODELS/v100` | district shares of maize / wheat / irrigation (with confidence filter) | 2021 | Only 10 m crop + active-irrigation map; validates G1 |
| G10 | Exposure denominators | `WorldPop/GP/100m/R2025A/v1/pop`; `NOAA/VIIRS/DNB/MONTHLY_V1/VCMSLCFG` | population on cropland; mean radiance | 2015–2030 / 2014–2026 | Who is exposed; economic-activity proxy (R9) |

### 4.3 Size and compute

- District-month table: 724 districts × 12 months × 26 years ≈ 225,888 rows per
  layer — trivial in Parquet (tens of MB for ten layers).
- The expensive step is the pixel-level reduction on GEE, a one-off Owner export
  per layer; monthly composites keep the work bounded. 10 m layers (`Dynamic
  World`, `WorldCereal`, `JRC GSW`) should be reduced with **pixel sampling over
  cropland / stratified points** or quarterly/seasonal composites, not
  full-country dense time series.
- The stack is rebuilt on the same cadence as Era B (monthly refresh for CHIRPS/
  ERA5-Land/SMAP/MOD13; annual for MOD17, MCD12Q1).

---

## 5. Limits, traps and guardrails

1. **End dates are catalog state, not commitments.** MOD17A3HGF ends 2025,
   MOD16A2GF 2025-12-27, JRC GSW 2021-12, VIIRS 2026-09, SPEIbase 2025-01 as
   listed on 2026-12-17. Record `layer_id` + catalog check date in `catalog.json`;
   rebuild tests must fail visibly if a layer's end date moves.
2. **GRACE in the catalogue is 2002-04 → 2017-01 only**, and ~3° effective:
   basin/state context, never district attribution. GRACE-FO (2018→) comes from
   JPL PO.DAAC.
3. **SMAP starts 2015**: no long record. During the 2019 and 2022 instrument
   outages the L4 product falls back to model-only soil moisture (catalog note) —
   flag those months.
4. **MODIS resolution is 250 m–1 km**: mixed pixels in smallholder India; report
   the pixel count and the pixel-to-field caveat. Dynamic World's own note warns
   crop probability is relatively low-confidence for crops without obvious
   distinguishing features — use it as an aggregate cropland-change share, never
   as a map of "this 10 m pixel is a crop".
5. **Static snapshots**: GFSAD 2010, WorldCover 2021, WorldCereal 2021. They are
   not time series; changes in cropped area rely on MODIS MCD12Q1 (500 m, annual)
   and Dynamic World (10 m, 2015→).
6. **No gridded yield, no gridded income.** GEE gives exposure and biophysical
   state; yields stay with DES/ICRISAT, income/wages with ICRISAT (to 2017),
   NSS/IHDS/SHRUG waves and MGNREGA. Any "drought → income" claim remains
   associational (R9).
7. **Licences**: LP DAAC MODIS "no restrictions"; NASA SMAP/GRACE public domain;
   Dynamic World, WorldCover, WorldCereal, WorldPop CC-BY 4.0 (attribution);
   JRC GSW Copernicus (attribution "EC JRC/Google"); TerraClimate and SPEIbase
   open (SPEIbase CC-BY 4.0, cite Beguería et al. 2024 + Vicente-Serrano 2010).
   Store attribution with each layer in `catalog.json`.
8. **Cropland weighting is a hypothesis, not a finding**: mulching, irrigation,
   crop-choice, and urban demand confound; every district-month statistic must
   carry `n_pixels`, `valid_fraction`, and the date window.
9. **Community/mirror assets** (`projects/...`) are out of scope unless reviewed;
   only official producer IDs are listed above.
10. **R4**: all GEE runs and exports remain the Owner's; OpenCode writes the
    runbook, the config (layer list, baseline window, QA threshold), the QA audit,
    and the Parquet checks.

---

## 6. Proposed next step (needs Owner steer)

1. Confirm the **G1–G10 layer list and priority** for the first export.
2. Confirm the **district-month aggregation spec** (which baseline: 2001–2020 for
   MODIS anomalies; thresholds for `valid_fraction`; cropland-weighted vs all-pixel
   reporting).
3. Then OpenCode writes:
   - `docs/v3/03-gridded-stack-config.md` + `config/gee_layers.yaml` (asset IDs,
     versions, bands, aggregation, baseline, licence/attribution);
   - a read-only QA script (accepts an Owner-exported Parquet) checking row
     counts, `n_pixels`, coverage per district, end-date drift against
     `catalog.json`, no negative/absent values mislabelled.
4. Run the first export after Owner approval (G1 + G2 + G3 are the minimum useful
   trio: exposure mask, vegetation condition, water balance).

---

## 7. Sources read (2026-12-17)

Earth Engine Data Catalog pages (all fetched that day):
- SPEIbase: `CSIC/SPEI/2_11` — https://developers.google.com/earth-engine/datasets/catalog/CSIC_SPEI_2_11
- TerraClimate: `IDAHO_EPSCOR/TERRACLIMATE` — https://developers.google.com/earth-engine/datasets/catalog/IDAHO_EPSCOR_TERRACLIMATE
- SMAP L4: `NASA/SMAP/SPL4SMGP/008` — https://developers.google.com/earth-engine/datasets/catalog/NASA_SMAP_SPL4SMGP_008
- GLDAS-2.1: `NASA/GLDAS/V021/NOAH/G025/T3H` — https://developers.google.com/earth-engine/datasets/catalog/NASA_GLDAS_V021_NOAH_G025_T3H
- GRACE v04 LAND: `NASA/GRACE/MASS_GRIDS_V04/LAND` — https://developers.google.com/earth-engine/datasets/catalog/NASA_GRACE_MASS_GRIDS_V04_LAND
- JRC GSW monthly: `JRC/GSW1_4/MonthlyHistory` — https://developers.google.com/earth-engine/datasets/catalog/JRC_GSW1_4_MonthlyHistory
- GFSAD1000: `USGS/GFSAD1000_V1` — https://developers.google.com/earth-engine/datasets/catalog/USGS_GFSAD1000_V1
- ESA WorldCover v200: `ESA/WorldCover/v200` — https://developers.google.com/earth-engine/datasets/catalog/ESA_WorldCover_v200
- ESA WorldCereal 2021: `ESA/WorldCereal/2021/MODELS/v100` — https://developers.google.com/earth-engine/datasets/catalog/ESA_WorldCereal_2021_MODELS_v100
- Dynamic World V1: `GOOGLE/DYNAMICWORLD/V1` — https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_DYNAMICWORLD_V1
- MODIS MOD13Q1: `MODIS/061/MOD13Q1` — https://developers.google.com/earth-engine/datasets/catalog/MODIS_061_MOD13Q1
- MODIS MOD13A3: `MODIS/061/MOD13A3` — https://developers.google.com/earth-engine/datasets/catalog/MODIS_061_MOD13A3
- MODIS MOD17A3HGF: `MODIS/061/MOD17A3HGF` — https://developers.google.com/earth-engine/datasets/catalog/MODIS_061_MOD17A3HGF
- MODIS MOD16A2GF: `MODIS/061/MOD16A2GF` — https://developers.google.com/earth-engine/datasets/catalog/MODIS_061_MOD16A2GF
- MODIS MCD12Q1: `MODIS/061/MCD12Q1` — https://developers.google.com/earth-engine/datasets/catalog/MODIS_061_MCD12Q1
- VIIRS night lights: `NOAA/VIIRS/DNB/MONTHLY_V1/VCMSLCFG` — https://developers.google.com/earth-engine/datasets/catalog/NOAA_VIIRS_DNB_MONTHLY_V1_VCMSLCFG
- WorldPop R2025A: `WorldPop/GP/100m/R2025A/v1/pop` — https://developers.google.com/earth-engine/datasets/catalog/WorldPop_GP_100m_R2025A_v1_pop
- Tag indexes checked: `tags/drought`, `tags/agriculture`, `tags/soil-moisture` (no `tags/irrigation` page exists)
