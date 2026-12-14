# -*- coding: utf-8 -*-
"""One-off helper (session 107): register the nav-tip translations in hi.json.

Adds (a) the long data-tip-body translations for every product/lens/utility
trigger and (b) the short General-mode data-tip-short bodies. Keys are the
exact rendered English strings (the message-layer rule, AGENTS §8). Run from
the repo root:  python scripts/add_tip_i18n.py
"""
import json
import io

PATH = "assets/i18n/hi.json"

LONG = {
    # topbar utilities
    "A five-minute walkthrough: the three eras, the four products and their lenses, and where every control lives. Start here on a first visit.":
        "पाँच मिनट का टूर: तीन युग, चार प्रोडक्ट और उनके लेंस, और हर नियंत्रण कहाँ है। पहली बार यहीं से शुरू करें।",
    "Data sources, methodology, validation and limitations, reproducibility, downloads, licences and version history — the reference centre behind every number.":
        "डेटा स्रोत, तरीके, सत्यापन और सीमाएँ, पुनरुत्पादकता, डाउनलोड, लाइसेंस और संस्करण इतिहास — हर आँकड़े के पीछे का संदर्भ केंद्र।",
    # product row
    "The gridded multi-source record: SPI and SPEI at 1/3/6/12 months, soil-moisture anomaly and VCI for 724 districts. Observation-based, era-labelled.":
        "ग्रिडेड बहु-स्रोत रिकॉर्ड: 724 ज़िलों के लिए 1/3/6/12 महीने का SPI और SPEI, मिट्टी की नमी का विचलन और VCI। प्रेक्षण-आधारित, युग-चिह्नित।",
    "Era C: 8 bias-corrected CMIP6 models (the committed subset of a 22-model archive) under SSP2-4.5 and SSP5-8.5 - ensemble median, spread and model agreement. Simulations, never forecasts.":
        "युग C: SSP2-4.5 और SSP5-8.5 में 8 पक्षपात-संशोधित CMIP6 मॉडल (22-मॉडल संग्रह का प्रतिबद्ध उपसमुच्चय) — समुच्चय माध्य, फैलाव और मॉडल सहमति। अनुकरण, कभी पूर्वानुमान नहीं।",
    "Era A: the Drought Atlas of India SPEI reconstruction, 1901–2025, mapped by district. Long historical droughts, never spliced with the record.":
        "युग A: इंडिया ड्रॉट एटलस की SPEI पुनर्रचना, 1901–2025, ज़िले-वार नक्शा। लंबे ऐतिहासिक सूखे, रिकॉर्ड से कभी नहीं जोड़े गए।",
    "Run SQL directly over the published Parquet store in your browser (DuckDB-WASM): no server, no upload, exact file counts and query timings.":
        "प्रकाशित Parquet स्टोर पर सीधे SQL चलाएँ, आपके ब्राउज़र में (DuckDB-WASM): कोई सर्वर नहीं, कोई अपलोड नहीं, सटीक फ़ाइल गिनती और क्वेरी समय।",
    # era-B lenses
    "One month, district by district: severity map, headline drought area, national series, ranking and evolution.":
        "एक महीना, ज़िला-दर-ज़िला: गंभीरता का नक्शा, मुख्य सूखा क्षेत्र, राष्ट्रीय शृंखला, क्रम और विकास।",
    "Frequency, duration, severity of drought runs, plus long-term trends tested with Mann–Kendall, Sen's slope and the Hamed–Rao correction.":
        "सूखे की आवृत्ति, अवधि और गंभीरता, साथ ही लंबी अवधि की प्रवृत्तियाँ — Mann–Kendall, Sen की प्रवणता और Hamed–Rao सुधार से जाँची गई।",
    "Every qualifying drought run (≥ 3 months below the truncation level): start, duration, severity, recovery, plus the sensitivity panel.":
        "हर योग्य सूखा (विच्छेदन स्तर से ≥ 3 महीने नीचे): शुरुआत, अवधि, गंभीरता, वसूली, और संवेदनशीलता पैनल।",
    "How drought propagates through the system: lagged cross-correlation between rainfall, soil moisture and vegetation, with a moving-block bootstrap confidence band.":
        "सूखा तंत्र में कैसे फैलता है: वर्षा, मिट्टी की नमी और वनस्पति के बीच प्रलंबित सहसंबंध, moving-block bootstrap विश्वास बैंड के साथ।",
    "Era A against Era B over 1981–2014: agreement, bias, within-one-class share and the X7 seam uncertainty, district by district.":
        "1981–2014 में युग A बनाम युग B: सहमति, पक्षपात, एक-वर्ग के भीतर का हिस्सा और X7 सीमा अनिश्चितता, ज़िला-दर-ज़िला।",
    "A one-page dossier for any district: this month's state, the ten indicators, the long-term trend, its drought events and the era-by-era evidence.":
        "किसी भी ज़िले का एक-पृष्ठ विवरण: इस महीने की स्थिति, दस सूचक, लंबी अवधि की प्रवृत्ति, उसके सूखे और युग-दर-युग साक्ष्य।",
    # projections / atlas / engine lenses
    "What the models project for this century: pick a scenario, statistic and time window to map median change, spread or model agreement.":
        "मॉडल इस सदी के लिए क्या बताते हैं: परिदृश्य, सांख्यिकी और समय-खिड़की चुनकर माध्य परिवर्तन, फैलाव या मॉडल सहमति का नक्शा देखें।",
    "The agreement-first summary: how drought area changes by the end of the century, by how much, and how many models agree on the sign.":
        "सहमति-प्रथम सारांश: सदी के अंत तक सूखा क्षेत्र कैसे बदलेगा, कितना, और कितने मॉडल दिशा पर सहमत हैं।",
    "Scrub the Era-A reconstruction year by year and read drought-class shares for any month — 1918, 1965, 1972, 1987 and 2002 are one click away.":
        "युग A की पुनर्रचना को साल-दर-साल घुमाएँ और किसी भी महीने के सूखा-वर्ग हिस्से देखें — 1918, 1965, 1972, 1987 और 2002 एक क्लिक पर।",
    "Query the published store yourself: presets or your own SQL over the Parquet files, with row counts, timings, byte traffic and CSV export.":
        "प्रकाशित स्टोर पर खुद क्वेरी करें: प्रीसेट या अपना SQL, पंक्ति गिनती, समय, बाइट ट्रैफ़िक और CSV निर्यात के साथ।",
}

SHORT = {
    "A short walkthrough. Start here on a first visit.":
        "एक छोटा परिचय। पहली बार यहीं से शुरू करें।",
    "Methods, data sources, downloads and licences.":
        "तरीके, डेटा स्रोत, डाउनलोड और लाइसेंस।",
    "The drought record for every district: SPI, SPEI, soil moisture, VCI.":
        "हर ज़िले का सूखा रिकॉर्ड: SPI, SPEI, मिट्टी की नमी, VCI।",
    "This month at a glance: the map, the headline numbers, the series.":
        "इस महीने एक नज़र में: नक्शा, मुख्य आँकड़े, शृंखला।",
    "Past droughts: when they began, how deep, how long.":
        "पिछले सूखे: कब शुरू, कितने गहरे, कितने लंबे।",
    "One district: this month, its history, its trend.":
        "एक ज़िला: यह महीना, इसका इतिहास, इसकी प्रवृत्ति।",
    "Switch to Scientific for every lens, method and export.":
        "हर लेंस, तरीका और सेव के लिए पूरा विश्लेषण चुनें।",
    "Switch to General for the short answer.":
        "छोटे जवाब के लिए आसान दृश्य चुनें।",
}

with io.open(PATH, encoding="utf-8") as f:
    d = json.load(f)

added = 0
for k, v in list(LONG.items()) + list(SHORT.items()):
    if k not in d["attrs"]:
        d["attrs"][k] = v
        added += 1

# keep insertion order tidy: existing keys first, then the new ones grouped
d["_meta"]["updated"] = "2026-12-14"

with io.open(PATH, "w", encoding="utf-8", newline="\n") as f:
    json.dump(d, f, ensure_ascii=False, indent=2)
    f.write("\n")

print("added", added, "attr keys; attrs total:", len(d["attrs"]), "; text total:", len(d["text"]))
