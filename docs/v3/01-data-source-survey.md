# DIE v3.0 — Data-source and literature survey for the impact chain

**Drought → Water → Farm → Household** · branch `v3-dev` · session 120 · 2026-12-17

> Read this with `docs/v3/00-kickoff.md`. Scope: *where long-term data exists* for each
> link, what span/spatial unit it really has, and what the peer-reviewed literature has
> already done with it. Nothing here is committed data; local holdings were verified by
> listing, web sources were verified by fetch/search on 2026-12-17.

## 0. The chain, and what "long term" can actually mean

| Link | Question | Ideal variable | Span achievable today | Spatial unit of the real data | Verdict |
|---|---|---|---|---|---|
| **1 Drought** | Was it dry? | SPI / SPEI / rainfall / temperature | **1901–2025** | 0.25° → district (DMSP grid) | **Strong** — 125 years, open, local + GEE |
| **2 Water** | Did the land/ground run short of water? | soil moisture, AET/deficit, streamflow, reservoir, groundwater, GRACE TWS | 1958–2026 (soil/ET) · 1980–2020 (flow) · 1994–2025 (wells) · 1970–2025 (reservoirs) · 2002–now (GRACE) | Grid / point / basin — **never cleanly district** | **Weak at district, strong at basin/state** |
| **3 Farm** | Did crops suffer? | area, production, yield (29 crops), irrigated area, fertiliser, HYV | **1966–2017** (ICRISAT) · **1997-98–2024-25** (DES, all-India) · 2001–2019 (satellite GPP) | **District** | **Strong** — the best long-term annual district series after rainfall |
| **4 Household** | Did incomes/livelihoods feel it? | wages, prices, holdings, debt, migration, MGNREGA, nightlights, suicides | wages/prices/holdings 1990–2017 (ICRISAT) · nightlights 1992–2021 · MGNREGA 2006-07→ (district 2018-19→ open) · surveys 2005, 2012, 2013, 2019, 2011 | District cross-sections, state survey waves, few annual district series | **Partial** — no annual district household-income panel exists |

**Bottom line:** the chain is buildable *today* as 1 (Drought) + 3 (Farm) at district
level for 1990–2024 and 1966–2017; link 2 (Water) is strong at basin/state and
grid/soil layer but not as a district series; link 4 (Household) is decadal/cross-section
plus a handful of annual district proxies. The survey below backs each row.

---

## 1. Link 1 — Drought (meteorological)

### 1.1 What the literature uses
- **SPEI** (Vicente-Serrano et al. 2010) is the standard India drought index in recent
  district studies: the **Drought Atlas of India 1901–2020** builds 0.05° SPEI from
  reconstructed rainfall/temperature and validates it against ICRISAT crop yields
  (2002 and 2009 monsoon droughts, rice and maize) — *Scientific Data* (2024),
  `https://www.nature.com/articles/s41597-023-02856-y`.
- SPEI-6 on 1982–2012 is linked to cereal production in the Indo-Gangetic Plain
  (corr. −0.69 between production change and drought-affected area; temperature is
  the main SPEI driver there) — *Advances in Atmospheric Sciences* (2017),
  `https://link.springer.com/article/10.1007/s00376-016-6102-2`.
- **Dry-spell indices beat seasonal SPI** for rainfed yields: a dry-spell index
  explains yield losses across six rainfed crops where SPI does not (2022,
  *Agricultural and Forest Meteorology*; 2024, *J. Agron. Crop Sci.* on Andhra
  Pradesh groundnut/pigeon pea/cotton/maize/pearl millet).
- Drought propagation framing (meteorological → agricultural → hydrological →
  socio-economic): Wilhite & Glantz 1985; Mishra & Singh 2010; Van Loon 2015;
  Zhang et al. 2022 (*STOTEN*, "Drought propagation under global warming");
  review 2023 (*STOTEN*); "Recent development on drought propagation: a comprehensive
  review" 2024 (*J. Hydrology*). These define the four-type language we should borrow.

### 1.2 Data sources

| Source | Variables | Spatial | Span | Access | Local? |
|---|---|---|---|---|---|
| **IMD gridded rainfall** | daily/monthly rain | 0.25° | **1901–2025** (125 annual NetCDFs in our copy) | imdpune.gov.in, open | `D:\Datasets\IMD\pr` (125 files) |
| **IMD gridded temperature** | Tmax, Tmin | 1° | **1951–2025** (75 annual NetCDFs) | imdpune.gov.in, open | `D:\Datasets\IMD\tmax`, `tmin` |
| **Drought Atlas of India** | SPEI at 1, 4, 12-month | 0.05° grid (115,394 grid cells in our copy) | **1901–2020** | Scientific Data 2024; open | `D:\Datasets\DROUGHTATLAS\Gridded_SPEI` |
| **Era B pipeline (existing)** | CHIRPS v2.0 → SPI; ERA5-Land → SPEI | 0.05° → district | 1981–2026 (monthly refresh) | GEE (Owner executes) | via `data/parquet/observed` |
| **ERA5-Land** | T, precip, PET, soil water layers | 0.1° | 1950–present | GEE `ECMWF/ERA5_LAND` | pipeline exists |
| **TerraClimate** | Tmax/Tmin/AET/PET/deficit/PPT | 1/24° | 1958–present | climatologylab.org | used inside ICRISAT env. layer (1958–2015) |
| **CMIP6 (Era C, existing)** | future projections | model grid → district | 2015–2100 | local `D:\Datasets\CMIP6` | yes |

**Verdict (Link 1):** the only link that is already 125 years long, open, and
district-usable. Alignment of IMD 0.25° with our 724-district areas reproduces the
existing Era B standardisation path. Drought Atlas also gives **tehsil/taluka-level**
context for the 1901–2020 period (its boundary shapefiles are local).

---

## 2. Link 2 — Water (hydrological / agricultural water)

### 2.1 What the literature uses
- **Streamflow:** CAMELS-IND (Mangukiya et al., *ESSD* 17, 461–491, 2025;
  `10.5194/essd-17-461-2025`) gives 41 years (1980–2020) of daily forcings +
  streamflow for **472 catchments in Peninsular India**, of which **228 have
  observed streamflow for >30 % of the period**; 211 attributes including
  anthropogenic (dams, population density, irrigation). Local copy:
  `D:\Datasets\CAMELS-IND` (1,136 files, 1.4 GB) + CARAVAN global
  (`D:\Datasets\CARAVAN`, 9,224 files, 55 GB; global, includes GRDC gauges).
- **Groundwater:** CGWB's National Hydrograph Network Stations — ~**25,000
  monitoring wells**, four rounds/year (Jan, Apr/May, Aug, Nov), published series
  **1994–2025**; portal `gwdata.cgwb.gov.in` and India-WRIS. A quality-controlled
  research subset exists on figshare (`10.6084/m9.figshare.29293877`): raw 32,299
  wells 2000–2024, **2,759 reliable wells 2000–2022** with specific yield.
- **GRACE / GRACE-FO terrestrial water storage:** monthly TWS anomalies, 2002–2017,
  gap 2017–18, then GRACE-FO 2018–present; ~3° (≈300 km) footprint. Literature:
  Rodell et al. 2009 *Nature* (Rajasthan/Punjab/Haryana groundwater −4.0 ± 1.0 cm/yr,
  109 km³ over 2002–2008); Asoka et al. 2017 *Nature Geoscience* (N. India −2 cm/yr,
  S. India +1–2 cm/yr 2002–2013, monsoon-mediated); Panda & Wahr 2016 *WRR*
  (Ganges basin 1.25 cm/yr, Punjab 2.1 cm/yr). **Coarse — basin/state only**, unless
  downscaled (CNN-LSTM gap-filling paper 2024).
- **Reservoirs:** CWC monitors major reservoirs weekly (live storage vs last year and
  10-yr normal; 91 reservoirs at last check on the CWC page); **daily reservoir level
  and storage CSV per state 1970–2025** on the National Water Data Portal
  (`nwdp.nwic.gov.in`) and India-WRIS; the 2025 reservoir flash-drought study uses
  **81 major reservoirs, 2000–2023** (`ScienceDirect S2589915525000082`).
- **Soil moisture:** ERA5-Land root-zone layers (0–100 cm, in our existing pipeline);
  SMAP (2015+, 9 km); new **0.05° daily root-zone soil moisture for India
  1981–2024** (H08 + SMAP random forest; *Scientific Data* 2026, Zenodo 15469972);
  IMD in-situ soil moisture network sparse.
- **ICRISAT biophysical layer (local):** monthly precipitation, Tmin, Tmax, actual ET,
  water deficit, **1958–2015**, ~553 districts (TERRACLIMATE-derived, stored in
  `UNAPPORTIONED.../ENVIRONMENTAL/`), and monthly rainfall 1990–2017.

### 2.2 Data sources

| Source | Variable | Unit | Span | Access |
|---|---|---|---|---|
| CAMELS-IND (ESSD 2025) | streamflow, 19 forcings, soil moisture layers, 211 attributes | 472 catchments (228 usable) | 1980–2020 | Zenodo 14999580 / local |
| CARAVAN 1.1 | streamflow, forcings globally | catchments | varies | local |
| India-WRIS / NWIC | reservoir level & storage daily; groundwater telemetry/manual; streamflow | station (w/ district/state hierarchy) | reservoir **1970–2025** (state CSVs); groundwater **1994–2025** | `nwdp.nwic.gov.in`, `indiawris.gov.in/downloads` |
| CGWB | groundwater level (4/season), water quality | ~25,000 wells | 1994–2025 | `gwdata.cgwb.gov.in` |
| Figshare 29293877 | QC groundwater levels + specific yield | 2,759 reliable wells (raw 32,299) | 2000–2022 (+1994–2025 unconfined seasons) | open |
| GRACE / GRACE-FO | TWS anomaly | ~3° | 2002–present (gap 2017–18) | NASA/JPL mascons; GEE |
| ERA5-Land (existing) | soil water layers 1–4, PET, AET | 0.1° | 1950–present | GEE |
| RZSM 1981–2024 | root-zone soil moisture 100 cm | 0.05° daily | **1981–2024** | Zenodo 15469972 |
| ICRISAT env. (local) | precip, Tmin, Tmax, AET, water deficit, monthly | district | **1958–2015** | local |

**Verdict (Link 2):** it exists at **basin/state/station** resolution, not at
district. Reservoir and groundwater are point layers whose district aggregate is
meaningful only where station density allows (the 2,759-well QC set is not dense
everywhere). This link should be shown at **river-basin / state** or as
"nearest-station / basin context", and honestly labelled as such; GRACE goes only
at regional scale. Soil moisture (ERA5-Land, RZSM) is the one genuinely gridded
district-capable variable.

---

## 3. Link 3 — Farm (agricultural production)

### 3.1 What the literature uses (and finds)
- **Drought Atlas of India 2024** overlaps SPEI with ICRISAT rice/maize yields
  (2002, 2009 droughts).
- **Sensitivity of grain yields to historical climate variability in India**
  (*ERL* 2019, `10.1088/1748-9326/ab22db`): under extreme dry years, rainfed rice
  yield falls **5.9 %–9.0 %**; pearl millet −4.2 %; other alternative grains are
  significantly less sensitive than rice.
- **Increasing agricultural risk to hydro-climatic extremes in India** (*ERL* 2020,
  `10.1088/1748-9326/ab63e1`): rice and wheat risk rose in the recent decade, wheat
  about twice as much; drought hazards matter more than temperature extremes.
- **Dry-spell index** studies (2022 AFM; 2024 JACS): rainfed crop yields correlate
  with dry-spell indices where seasonal SPI shows no significant correlation; the
  DSI significantly affected yields in >65 % of the growing regions; yield loss
  estimated 75–99 % in parts of sorghum/groundnut/pearl millet regions.
- **Brey & Hertweck 2023** (*Scandinavian Journal of Economics*,
  `10.1111/sjoe.12524`): after a regional drought, yield falls up to **30 %**
  (local 15 %); **agricultural wages fall up to 7 %**, peaking two years after the
  drought and lasting up to five years; **food prices rise up to 5 %** for up to two
  years; local irrigation dampens the wage fall but not the food-price rise.
- **Impact of drought on agriculture in the Indo-Gangetic Plain** (*AAS* 2017):
  cereal production change vs drought-affected area corr. −0.69; UMGP rising
  drought-prone area (20–25 % → 50–60 % after 2000).

### 3.2 Data sources

| Source | Variables | Spatial | Span | Access | Local? |
|---|---|---|---|---|---|
| **ICRISAT District Level Database (DLD)** | area/production/yield **29 crops**; irrigated area by crop & source; HYV; fertiliser (N/P/K); land use; net sown; operational holdings (5-yearly); cattle & livestock; milk/meat/egg; per capita GDP; banks, post offices, markets, roads; **wages (male/female, farm & non-farm)**; farm-harvest prices | district-year; **unapportioned 585 names / 20 states**; apportioned 311 / 16 states (1966 boundaries) | **1990–2017** unapportioned; **1966–2017** apportioned; environment 1958–2015; GDP 2007–2013; holdings 1990–2010 | open, CC BY 4.0, data.icrisat.org/dld; cited (ICRISAT/TCI) | `D:\Datasets\ICRISAT-DISTRICT` (44 CSVs, 151 MB); audit in `docs/v3/icrisat-audit.md` |
| **DES/DAC&FW district crop statistics** | area, production, yield; district, season, crop; all states/UTs; LGD district codes (dataful version exposes `district_lgd_code`) | district | **1997-98 → 2024-25**, annual, updated Sep 2026 | data.gov.in / `data.desagri.gov.in` / UPAg / dataful.in (CSV/XLSX/Parquet per state or per crop) | not local yet |
| **Agriculture Census** | operational holdings: number/area, size class, social group, gender, irrigation | district (and tehsil) | 1970-71 → **2021-22** (11th census; district tables 2000-01, 2005-06, 2010-11, 2015-16, 2021-22) | `agcensus.da.gov.in` (district tables) | partially inside ICRISAT holdings 1990–2010 |
| **Livestock Census** | cattle/livestock by type | district | 5-yearly (2019 latest) | DAHD / open | partially inside ICRISAT (to 2019) |
| **MODIS GPP / crop productivity** | GPPCY-IN and NGPPCY-IN (seasonal agricultural GPP, 500 m, monsoon/winter) | 500 m → district | **2001–2019** | *Scientific Data* 2022, figshare | no |
| **Satellite yield studies** | Sentinel-2 / MODIS / Landsat crop yield at field-district | field/district | 2015→ (Sentinel-2), 2000→ (MODIS) | GEE | no |
| **Farm harvest prices** | crop prices | district | 1990–2016 (ICRISAT); Agmarknet daily 2000s→ | ICRISAT local; Agmarknet | local (ICRISAT) |
| **Crop insurance (PMFBY)** | area insured, claims | district/state | 2016→ | data.gov.in / PMFBY dashboards | no |

**Verdict (Link 3):** the strongest new link. Two independent district crop panels
bracket the whole modern record:
- **ICRISAT DLD**: 1990–2017, 29 crops, 20 states (coupled with wages, prices,
  irrigation, fertiliser, holdings — everything the impact story needs on one key);
- **DES district APY**: 1997-98–2024-25, all 36 states/UTs, with LGD codes, updated
  annually — it is the *current* source and fills 2018–2024.
They overlap **1997–2017** on the 20 ICRISAT states, which gives a natural
cross-validation window before trusting DES's boundary/LGD mapping.

Caveats to carry: district boundary changes (LGD vs 2011/2015 names; ICRISAT's
crosswalk 52 unmatched names already audited); crop coverage (29 ICRISAT crops vs
DES crop list); "yield" = production/area so area under-reporting propagates;
ICRISAT's apportioned pre-1966-boundary series is estimated, not observed.

---

## 4. Link 4 — Household (social / economic)

### 4.1 What the literature uses (and finds)
- **Wages & prices:** Brey & Hertweck 2023 (above) — persistent 5-year wage decline
  and 2-year food-price rise after monsoon drought.
- **Gendered labour:** "The gendered effects of droughts: production shocks and
  labour response in agriculture" (2022, *Journal of Development Economics*):
  women's workdays **19 % lower than men's** during drought; men raise non-farm
  workdays **22.5 %**, women do not; women's real farm wage earnings fall **38.1 %**
  and daily wage rate **11.4 %**; driven by restricted mobility, not choice.
- **Migration:** Sarkar, Dutta & Singh 2022 (*PLOS ONE*) — NSS 64th round + IMD
  rain: drought raises the probability a rural household has a temporary migrant
  (OR 1.64, p<0.001), concentrated in marginalised groups. Anupama et al. (ICRISAT
  VDSA, Dokur village panel 1975–2012): seasonal migration helped households exit
  poverty after a decade of drought. "When water runs out" (*World Bank Econ. Rev.*
  2025): dominant-caste farmers adapt by migration, poorer castes fall back to
  rainfed farming.
- **Occupation reallocation:** "The effect of drought on household occupation
  choices in rural India" (*Env. & Dev. Econ.* 2025): household employment falls
  ~5 %, agricultural employment ~6 %; landowners increase agricultural labour share
  (they cannot exit), and education enables exit.
- **Farmer suicides:** "Economic factors mediate the impact of drought on farmer
  suicides in India" (*Global Environmental Change* 2024): drought raises male farmer
  suicides by **19 %**; only farmers, concentrated in the growing season; stronger
  where irrigation is lacking or debt high. "Extremes in water availability and
  suicide" (*Environmental Research* 2020; 8.5 M people, 569 districts, 2001–2013):
  extremely wet growing seasons +18.7 %, extremely dry +3.6 % (CI −17.9 to 25.0).
  State panel 1995–2011 (2018, *Econ. Disasters Clim. Change*): drought raises
  farmer suicides.
- **MGNREGA:** used as drought-coping buffer; MGNREGA demand responds in
  drought-affected taluks (2022, *J. Asian Dev.* review of Karnataka) — more work
  demanded when drought hits.

### 4.2 Data sources

| Source | Variables | Spatial | Span | Access | Real limitation |
|---|---|---|---|---|---|
| **SHRUG v2.2** (DevDataLab) | 1991/2001/2011 Census PCA + village/town directories; Economic Censuses 1990, 1998, 2005, 2013; nightlights DMSP 1992–2013, VIIRS 2012–2021; forest cover 2000–2014; SECC 2012 consumption estimates; election results | village/town → district/subdistrict/constituency | **1990–2021** | open (`devdatalab.org/shrug_download`), CSV/DTA/Parquet | survey/census waves, not annual income |
| **Census 2011** (PCA, Village Directory, Houselisting) | population, literacy, SC/ST, workers, cultivators, agricultural labourers, households, amenities | district (village also open) | 1991, 2001, 2011 | censusindia.gov.in | decadal; 2021 round not yet available |
| **SECC 2011** | rural deprivation indicators, household income source, caste | district/tehsil/GP | 2011/2012 | `secc.dord.gov.in` | single cross-section |
| **NSS SAS (70th round 2013; 77th round 2019)** | agricultural household income by source, debt, crop loss, insurance, migration, land/livestock | **state-level published estimates**; unit-level microdata (with district codes, subject to sampling) | 2013, 2019 | reports + `microdata.gov.in` (free registration) | not designed for district estimates; 2 waves only |
| **NSS 64th round (2007-08)** | temporary migration | state/district microdata | 2007–08 | microdata.gov.in | one-off |
| **IHDS I & II** | household income, farm & non-farm income, agriculture, employment, migration, health, education; 42k households panel | district (public-use) | **2005, 2011-12** | ICPSR 22626 / 36151 / 37382, free | only 2 waves; IHDS-3 announced, not released |
| **PLFS** | employment, unemployment, wages | state/urban-rural | 2017-18 → annual | MoSPI | district not published |
| **HCES 2022-23, 2023-24** | consumption expenditure | state/rural-urban | 2022–24 | MoSPI | state |
| **AIDIS 2019** (NSS 77th) | debt & investment, assets | state + unit-level | 2019 | microdata.gov.in | decadal |
| **ICRISAT DLD wages & prices** | **farm + non-farm wages by sex; farm harvest prices** | **district** | **1990–2017** | local ICRISAT copy | district annual, ends 2017 |
| **MGNREGA** | person-days generated, works, job cards, wages | district (public portal); data.gov.in district-wise 2018-19 → 2026-27 | 2006-07 → | `nrega.nic.in`, `data.gov.in` | admin data, not income; district portal is large |
| **NCRB ADSI** | suicides by occupation (farmer/agri labourer) | state (latest ADSI 2022/2023 shows agricultural-sector suicides; state-wise) | 1967→ (gaps; 2017–2022 not published at the time of the 2019 reply) | ncrb.gov.in | state-level; year-to-year gaps |
| **Nightlights (via GEE)** | DMSP-OLS 1992–2013; VIIRS 2012–present | pixel → district | 1992–present | GEE (`NOAA/VIIRS/DNB/...`) | proxy, not agricultural income |
| **NFHS-4/5** | health, nutrition, assets | district (2015-16, 2019-21) | 2015-16, 2019-21 | MoHFW/IIPS | district factsheets, not income |
| **ICRISAT VDSA / VLS** | village household panel, plot level | 42 villages (18 India) / 6 original VLS | 1975–1984, 2001–2014/15 | vdsa.icrisat.org (registration) | 18 villages — case-study depth, not district coverage |
| **District Domestic Product (DDP)** | district GVA/GDP | district | ICRISAT 2007–2013; state DDP series elsewhere | MoSPI DDP guideline 2026; 26 states/UTs compile | not one uniform national long series |
| **CMIE CPHS / PRICE ICE360** | household panel income/consumption | district-ish | 2014→ (CPHS), 2013–14 & 2018–19 (ICE360) | paid/licensed | closed, not redistributable |

**Verdict (Link 4):** be honest in the product. There is **no annual district-level
household income panel**. What exists:
1. **District-annual series 1990–2017** from ICRISAT (male/female wages by
   farm/non-farm, farm-harvest prices, operational holdings every 5 years) — the
   backbone of a "Household" panel;
2. **Decadal/cross-section district layer**: Census 1991/2001/2011 (+ SHRUG),
   SECC 2011, NFHS 2015-16 / 2019-21, nightlights 1992→;
3. **State-level survey waves**: NSS SAS 2013, 2019 (income, debt, crop loss),
   NSS 64th (migration), AIDIS 2019, PLFS 2017→; IHDS household panel 2005/2012
   (district identifiers) as the micro bridge;
4. **Annual district proxies**: MGNREGA demand (2006→, open district portal),
   VIIRS nightlights (2012→, GEE), NCRB state suicide series.
Anything stronger ("income fell X % in district Y") would be fabricated unless it
comes from a modelled estimate, which would need its own uncertainty label.

---

## 5. Master comparison — local and web sources

| Layer | Dataset | Link | Spatial unit | Span | Licence/access | Local status |
|---|---|---|---|---|---|---|
| Drought | IMD rainfall 0.25° | 1 | grid → district | 1901–2025 | open | **local** (125 files) |
| Drought | IMD Tmax/Tmin 1° | 1 | grid → district | 1951–2025 | open | **local** (150 files) |
| Drought | Drought Atlas SPEI | 1 | 0.05° grid; district/taluka shapefiles | 1901–2020 | open (paper: Sci Data 2024) | **local** (115,394 grid files) |
| Drought | CHIRPS, ERA5-Land | 1/2 | 0.05°/0.1° → district | 1981→ / 1950→ | GEE | in Era B pipeline |
| Water | CAMELS-IND | 2 | 472 catchments | 1980–2020 | Zenodo 14999580 | **local** (1.4 GB) |
| Water | CARAVAN | 2 | global catchments | varies | open | **local** (55 GB) |
| Water | CGWB wells | 2 | ~25k station points | 1994–2025 | open portal | no |
| Water | Reservoir storage CWC | 2 | reservoir (≈91–81 major) | 1970–2025 | NWDP/India-WRIS | no |
| Water | GRACE/GRACE-FO TWS | 2 | ~3° (basin/state) | 2002→ (gap 2017-18) | open | no |
| Water | RZSM 0.05° | 2 | 0.05° → district | 1981–2024 | Zenodo 15469972 | no |
| Water | ICRISAT env (AET, deficit, P, T) | 2 | district | 1958–2015 | CC BY 4.0 | **local** |
| Farm | ICRISAT DLD (crops, inputs, irrigation) | 3 (+4) | district | 1966/1990–2017 | CC BY 4.0 | **local** (audited) |
| Farm | DES district APY | 3 | district (LGD) | 1997-98→2024-25 | open (OGD/dataful/UPAg) | no |
| Farm | Agriculture Census | 3/4 | district/tehsil | 1970→2021-22 (5-yr) | open | partial (ICRISAT) |
| Farm | MODIS GPPCY-IN | 3 | 500 m | 2001–2019 | open (Sci Data 2022) | no |
| Household | Census 2011 / SHRUG / SECC 2011 | 4 | district/village | 1991/2001/2011 | open | no |
| Household | NSS SAS 70th/77th, NSS 64th, AIDIS 2019 | 4 | state + microdata | 2007-08, 2013, 2019 | microdata.gov.in (registration) | no |
| Household | IHDS 2005, 2011-12 | 4 | district, household panel | 2005, 2011-12 | ICPSR, free | no |
| Household | MGNREGA district portal | 4 | district, monthly | 2006-07→ (open extract 2018-19→) | open | no |
| Household | Nightlights DMSP/VIIRS | 4 | pixel → district | 1992–2013 / 2012→ | open/GEE | no |
| Household | NCRB ADSI suicides | 4 | state | 1967→ (gaps) | ncrb.gov.in | no |
| Household | District GDP (ICRISAT 2007–2013; MoSPI DDP guideline 2026) | 4 | district | 2007–2013; patchy | mixed | **local** (ICRISAT) |
| Context | CMIP6 (Era C) | 1/3 | model grid | 2015–2100 | local | **local** |

---

## 6. Feasibility: what the chain looks like with real data

| Link | 1966–1990 | 1990–1997 | 1997–2017 | 2018–2024 | 2025→ |
|---|---|---|---|---|---|
| **Drought** SPI/SPEI | IMD 1901→ (1901–1990 yes) | IMD | IMD + Drought Atlas (→2020) + Era B | IMD + Era B | IMD + Era B + GEE refresh |
| **Water** soil/AET | ICRISAT env 1958–2015 (measured/model) | " | ERA5-Land (1950→) | ERA5-Land; RZSM 1981–2024 | GEE refresh |
| Water groundwater/reservoir/streamflow | — | reservoir 1970→, wells 1994→ | CAMELS-IND 1980–2020; CGWB; CWC | CWC/CGWB; GRACE-FO | ongoing |
| **Farm** crops | ICRISAT apportioned 1966-2017 (estimated) | ICRISAT | **ICRISAT + DES overlap** (both, 1997–2017) | **DES only** (all states) | DES annual |
| Farm inputs/irrigation | ICRISAT apportioned | ICRISAT | ICRISAT | fertiliser possibly DES/state; gap | gap |
| **Household** wages/prices/holdings | ICRISAT apportioned 1966→ (wages/prices/holdings from 1966/1970) | ICRISAT | ICRISAT (ends 2017) + NSS SAS 2013 | MGNREGA, nightlights, DES prices; no ICRISAT wages | MGNREGA, nightlights |
| Household surveys | — | — | Census 2001 (SHRUG), IHDS 2005/2012, SECC 2011, NSS 64th (2007-08) | Census 2011/SHRUG, SAS 2019, AIDIS 2019, NFHS-5, PLFS | next census |

So a **joined district panel** can be built with:
- **Drought:** IMD/Drought Atlas/Era B (1901→, but use 1981→ for standardisation window parity);
- **Water:** ERA5-Land soil moisture, ICRISAT AET/deficit (1958–2015), state/basin
  reservoir + CGWB + GRACE context;
- **Farm:** DES 1997-98–2024-25 as current backbone + ICRISAT 1990–2017 for
  inputs/irrigation/wages/prices; overlap 1997–2017 for validation;
- **Household:** ICRISAT wages/prices (1990–2017) + MGNREGA (2006→) + VIIRS
  nightlights (2012→) + Census/SECC/NFHS cross-sections + state SAS waves.

Everything from 2018 on relies on DES (farm) and admin/satellite proxies for
household — this gap must be shown, not smoothed.

---

## 7. Checks, traps and what I could not verify

- **ICRISAT coverage is 20 states/UTs, not India (audit doc):** 16 DIE states/UTs
  have no ICRISAT data; 600 of 724 DIE districts sit in covered states. The
  ICRISAT→DIE district crosswalk needs curated handling (52 unmatched unapportioned
  names; 28 apportioned).
- **DES district APY 1997-98–2024-25** is all-India with LGD district codes — it is
  the only source that covers the whole country and the recent years. I have not yet
  downloaded it; verify per-file coverage, LGD code completeness, and how it handles
  district splits (e.g. Andhra Pradesh/Telangana/Telangana 2014; J&K/Ladakh 2019).
- **I could not confirm** the exact latest year of the DES portal exports, whether
  the OGD resource has a complete district column (the dataful mirror shows
  `district_lgd_code`), or the licence text beyond "OGD/open government data" —
  verify before redistribution. Same for the exact MGNREGA open-data extract years
  vs the portal's own full history, and CGWB well density per district.
- **NSS SAS is state-representative, not district-representative** — do not
  disaggregate to districts without a small-area model and a clear label.
- **IHDS:** public-use ICPSR files exist; district identifiers must be checked in
  the public-use rendition (some geo detail may be restricted).
- **GRACE** is ~3° — cite it as basin/state context only.
- **Drought Atlas** local grid files are at 1, 4 and 12-month SPEI; the Atlas
  itself is 1901–2020; use IMD/ERA5-Land to extend forward.
- **Accepted in literature but not yet tested on our data:** the wage/price lags
  (Brey & Hertweck), gendered labour effects, and migration response come from
  national/state-level econometrics; they are hypotheses to test at district
  level, not facts to display as district outcomes.
- **R9 guardrails stand:** everything in links 3–4 is correlational; irrigation,
  prices, credit and policy confound; every statistic reports n; no imputation.

---

## 8. Sources read (select, with links as seen on 2026-12-17)

**Drought / climate**
- Drought Atlas of India, 1901–2020 — *Scientific Data* (2024),
  https://www.nature.com/articles/s41597-023-02856-y
- Ganguli et al., atmosphere–agriculture link in the Indo-Gangetic Plain —
  *Adv. Atmos. Sci.* (2017), https://link.springer.com/article/10.1007/s00376-016-6102-2
- Zhang et al., Drought propagation under global warming — *STOTEN* (2022),
  https://www.sciencedirect.com/science/article/pii/S0048969722031187
- Recent development on drought propagation: a comprehensive review — *J. Hydrology*
  (2024), https://www.sciencedirect.com/science/article/pii/S0022169424015920

**Water**
- Mangukiya et al., CAMELS-IND — *ESSD* 17, 461–491 (2025),
  https://doi.org/10.5194/essd-17-461-2025; data https://zenodo.org/records/14999580
- Rodell, Velicogna & Famiglietti, Satellite-based estimates of groundwater
  depletion in India — *Nature* (2009), https://www.nature.com/articles/nature08238
- Asoka et al., Relative contribution of monsoon precipitation and pumping to
  changes in groundwater storage in India — *Nature Geoscience* (2017),
  https://www.nature.com/articles/ngeo2869
- Reservoir-storage flash droughts in India — (2025),
  https://www.sciencedirect.com/science/article/pii/S2589915525000082
- Groundwater QA subset: https://doi.org/10.6084/m9.figshare.29293877
- CGWB monitoring: https://cgwb.gov.in/en/ground-water-level-monitoring;
  https://gwdata.cgwb.gov.in/ ; India-WRIS https://indiawris.gov.in/ ;
  National Water Data Portal https://nwdp.nwic.gov.in/
- RZSM 1981–2024 — *Scientific Data* (2026),
  https://www.nature.com/articles/s41597-026-06940-x; https://zenodo.org/records/15469972

**Farm**
- Sensitivity of grain yields to historical climate variability in India — *ERL*
  (2019), https://iopscience.iop.org/article/10.1088/1748-9326/ab22db
- Increasing agricultural risk to hydro-climatic extremes in India — *ERL* (2020),
  https://iopscience.iop.org/article/10.1088/1748-9326/ab63e1
- Dry-spell impacts on rainfed crops (2022 AFM; 2024 JACS),
  https://www.sciencedirect.com/science/article/abs/pii/S0168192321004548 ;
  https://onlinelibrary.wiley.com/doi/10.1111/jac.70002
- Brey & Hertweck, Dynamic effects of monsoon rainfall shocks on yield, wages,
  food prices — *Scand. J. Econ.* (2023),
  https://onlinelibrary.wiley.com/doi/10.1111/sjoe.12524
- ICRISAT DLD: data.icrisat.org/dld; local audit `docs/v3/icrisat-audit.md`
- DES district APY: https://data.desagri.gov.in/ ; https://data.gov.in/catalog/district-wise-season-wise-crop-production-statistics-0
- Agriculture Census: https://agcensus.da.gov.in/
- MODIS GPPCY-IN — *Scientific Data* (2022),
  https://www.nature.com/articles/s41597-022-01828-y

**Household**
- Gendered effects of droughts — *J. Dev. Econ.* (2022),
  https://www.sciencedirect.com/science/article/abs/pii/S0927537122001178
- Economic factors mediate drought–farmer suicide link — *Global Environmental
  Change* (2024), https://www.sciencedirect.com/science/article/abs/pii/S0959378024000487
- Extremes in water availability and suicide — *Environmental Research* (2020),
  https://pmc.ncbi.nlm.nih.gov/articles/PMC7530027
- Sarkar et al., Drought and temporary migration in rural India — *PLOS ONE*
  (2022), https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0275449
- The effect of drought on household occupation choices — *Env. & Dev. Econ.*
  (2025), https://www.cambridge.org/core/journals/environment-and-development-economics/article/effect-of-drought-on-household-occupation-choices-in-rural-india/B46F00C89E7F96516A3CA6FCC9A13A07
- When water runs out — *World Bank Econ. Rev.* (2025),
  https://academic.oup.com/wber/article/40/1/1/8161476
- SHRUG: https://www.devdatalab.org/shrug ; https://docs.devdatalab.org/
- NSS SAS 77th round: https://microdata.gov.in/NADA/index.php/catalog/157
- IHDS: https://ihds.umd.edu/data ; ICPSR 22626 / 36151 / 37382
- SECC 2011: https://secc.dord.gov.in/
- MGNREGA district data: https://www.data.gov.in/resource/district-wise-mgnrega-data-glance
- VDSA: https://vdsa.icrisat.org/vdsa-database.aspx
- MoSPI DDP guideline (2026): https://www.mospi.gov.in/uploads/documents/documents/1780482526678-Guideline_for_compilation_of_DDP_estimates.pdf

---

## 9. Proposed next step (needs Owner steer)

1. **Confirm the preferred Farm backbone** — DES district APY 1997-98→2024-25
   (all-India, LGD) to complement ICRISAT 1990–2017 (inputs, irrigation, wages).
2. **Confirm whether the Household layer is built from** (a) ICRISAT wages/prices +
   MGNREGA + nightlights (district-annual, 1990–2017 / 2006→ / 2012→), plus
   (b) Census/SECC/NFHS/SHRUG cross-sections and (c) state NSS/IHDS waves — with
   the "no district annual income panel" gap shown on the face.
3. **Fetch and audit** (read-only scripts, same pattern as `audit_icrisat.py`):
   DES APY district file; CGWB/India-WRIS extracts if link 2 is to go beyond soil
   moisture; MGNREGA district extract; Census/SHRUG district aggregates.
4. **Before any ingest:** a `docs/v3/02-data-contract.md` with the crosswalk
   (LGD ↔ DIE `district_id`), missing-code rules, and the validation windows
   (ICRISAT↔DES 1997–2017; Drought Atlas↔IMD/ERA5-Land SPEI).
