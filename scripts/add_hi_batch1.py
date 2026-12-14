# -*- coding: utf-8 -*-
"""One-off helper (session 110): Hindi batch 1 — Historical residuals,
Atlas, Engine Lab. Includes the t() templates for the refactored trend and
recurrence call sites in app.js. Run:  python scripts/add_hi_batch1.py
"""
import json
import io

PATH = "assets/i18n/hi.json"

T = {
    # ---- templates (app.js trend / recurrence refactors) ------------------
    "of {n} valid": "मान्य {n} में से",
    "valid months (n)": "मान्य महीने (n)",
    "Significant serial autocorrelation detected; the reported Z and p use the Hamed–Rao corrected variance. {lags} without correction: Z = {z}. ":
        "सार्थक स्वसहसंबंध मिला; दिखाया गया Z और p Hamed–Rao संशोधित वैरिएंस के साथ है। {lags} संशोधन के बिना: Z = {z}। ",
    "The {gran} series shows a statistically significant {dir} tendency over {period}.":
        "{period} में {gran} शृंखला में सांख्यिकीय रूप से सार्थक {dir} प्रवृत्ति है।",
    "No statistically significant tendency at the 5% level over {period} — the Sen slope is a descriptive estimate only.":
        "{period} में 5% स्तर पर कोई सांख्यिकीय रूप से सार्थक प्रवृत्ति नहीं — Sen प्रवणता सिर्फ़ एक वर्णनात्मक अनुमान है।",
    "annual": "वार्षिक",
    "monthly": "मासिक",
    "declining (drying)": "गिरती (सूखा बढ़ती)",
    "rising (wetting)": "बढ़ती (गीलापन बढ़ता)",
    " restricted to the selected season": " चुने मौसम तक सीमित",
    "severity ≥ Q{q} ({thr}) · {n} events": "गंभीरता ≥ Q{q} ({thr}) · {n} घटनाएँ",
    "Empirical, non-parametric recurrence on the regional series: return period = observation years ÷ number of events reaching the severity quantile. No fitted distribution is assumed; with {n} events these estimates carry wide, unquantified uncertainty and are indicative only.":
        "क्षेत्रीय शृंखला पर आनुभविक, गैर-प्राचलिक पुनरावृत्ति: प्रतीक्षा अवधि = प्रेक्षण वर्ष ÷ उस गंभीरता चतुर्थक तक पहुँचने वाली घटनाओं की संख्या। कोई फ़िट किया वितरण नहीं माना गया; {n} घटनाओं के साथ ये अनुमान व्यापक, अमापित अनिश्चितता रखते हैं और केवल संकेतात्मक हैं।",

    # ---- Atlas (static nodes; citations stay Latin) ------------------------
    "The Drought Atlas reconstruction — 125 years of SPEI, era-labelled, never spliced with the observed record.":
        "ड्रॉट एटलस पुनर्रचना — 125 साल का SPEI, युग-चिह्नित, प्रेक्षित रिकॉर्ड से कभी नहीं जोड़ा गया।",
    "Published as": "प्रकाशित रूप:",
    ". SPEI at 1-, 4- and 12-month scales on the 724-district fabric, area-weighted from the 0.05° grid (route OD4). Source: Chuphal, D. S., Kushwaha, A. P., Aadhar, S., & Mishra, V. (2024). Drought Atlas of India, 1901-2025 (Version 2) [Data set]. Zenodo. https://doi.org/10.5281/zenodo.20368514 (DOI 10.5281/zenodo.20368514, CC-BY-4.0).":
        "। 724-ज़िला ढाँचे पर 1-, 4- और 12-महीने के पैमानों पर SPEI, 0.05° ग्रिड से क्षेत्र-भारित (रास्ता OD4)। स्रोत: Chuphal, D. S., Kushwaha, A. P., Aadhar, S., & Mishra, V. (2024). Drought Atlas of India, 1901-2025 (Version 2) [Data set]. Zenodo. https://doi.org/10.5281/zenodo.20368514 (DOI 10.5281/zenodo.20368514, CC-BY-4.0)।",
    "with the Era-B Gridded Multi-Source Product or Era-C projections — the 1981–2025 overlap is cross-validation material, not a continuous record (R2).":
        "युग-B ग्रिडेड बहु-स्रोत प्रोडक्ट या युग-C प्रक्षेपणों के साथ — 1981–2025 का ओवरलैप क्रॉस-वैलिडेशन सामग्री है, कोई सतत रिकॉर्ड नहीं (R2)।",
    "one year fetched per frame (per-year partition)": "हर फ्रेम पर एक साल लोड (हर-साल पार्टीशन)",
    "Drought anchors": "सूखे के पड़ाव",
    "Share": "हिस्सा",
    "McKee classes — SPEI-1 (monthly) (z)": "McKee वर्ग — SPEI-1 (मासिक) (z)",
    "Moderate-or-worse": "मध्यम-या-बदतर",
    "Severe-or-worse": "गंभीर-या-बदतर",
    "Extreme": "चरम",
    "Wetter than normal": "सामान्य से गीला",
    "With data (n districts)": "डेटा वाले (n ज़िले)",
    "interpretation guardrails": "व्याख्या सीमाएँ",
    "built from the Drought Atlas of India (SPEI at 1/4/12-month scales) — attribution and licence are rendered in the banner from the data contract.":
        "इंडिया ड्रॉट एटलस से बना (1/4/12-महीने के पैमानों पर SPEI) — एट्रिब्यूशन और लाइसेंस बैनर में डेटा ठेके से दिखते हैं।",
    "with the Era-B Gridded Multi-Source Product or Era-C projections: the 1981–2025 overlap is cross-validation material (the":
        "युग-B ग्रिडेड बहु-स्रोत प्रोडक्ट या युग-C प्रक्षेपणों के साथ: 1981–2025 का ओवरलैप क्रॉस-वैलिडेशन सामग्री है (वह",
    "panel), never one continuous line.":
        "पैनल), कभी एक सतत रेखा नहीं।",
    "Six island districts have no Atlas grid cells":
        "छह द्वीप ज़िलों में एटलस ग्रिड सेल नहीं हैं",
    "(documented ocean mask) — grey on every map, never imputed (R10).":
        "(प्रलेखित समुद्री मास्क) — हर नक्शे पर स्लेटी, कभी अंतर्गमित नहीं (R10)।",
    "A reconstruction is not an observation:":
        "पुनर्रचना कोई प्रेक्षण नहीं है:",
    "early-20th- century station density is lower; treat pre-1951 values with correspondingly wider uncertainty (quantified in the cross-validation panel).":
        "बीसवीं सदी के शुरुआती दौर में स्टेशन घनत्व कम था; 1951 से पहले के मानों को उसी अनुपात में ज़्यादा अनिश्चितता के साथ पढ़ें (क्रॉस-वैलिडेशन पैनल में मापा गया)।",
    "Accumulation months are real:":
        "संचयन महीने असली हैं:",
    "How the Era A↔B comparison is made →": "युग A↔B तुलना कैसे बनती है →",

    # ---- Engine Lab ---------------------------------------------------------
    "Query the Parquet archive directly — every published number, verifiable.":
        "प्रकाशित Parquet अभिलेखागार पर सीधे क्वेरी करें — हर प्रकाशित आँकड़ा, सत्यापन योग्य।",
    "The engine is": "इंजन",
    "lazy": "आलसी है",
    ": DuckDB-WASM is fetched from a CDN only when you initialise it (or run your first query). The analytical views read the published CSV and Parquet files directly; this lab is the SQL view of the same published numbers.":
        ": DuckDB-WASM तभी CDN से लोड होता है जब आप उसे चालू करते हैं (या पहली क्वेरी चलाते हैं)। विश्लेषण व्यू प्रकाशित CSV और Parquet फ़ाइलें सीधे पढ़ते हैं; यह लैब उन्हीं प्रकाशित आँकड़ों का SQL व्यू है।",
    "Settings": "सेटिंग्स",
    "Bytes fetched": "लाए गए बाइट्स",
    "HTTP requests": "HTTP अनुरोध",
    "Last query": "आख़िरी क्वेरी",
    "Variable": "चर",
    "Eras": "युग",
    "Years": "वर्ष",
    "Files": "फ़ाइलें",
    "pick a source, window, place and summary — the SQL is written below":
        "स्रोत, खिड़की, जगह और सारांश चुनें — SQL नीचे लिखा जाता है",
    "Group by": "समूह बनाएँ",
    "Function": "फ़ंक्शन",
    "Rows": "पंक्तियाँ",
    "Year window": "वर्ष खिड़की",
    "· Record (Era B) · 1981–2026 · 1981–2026 · n counts valid values only (R10) · the SQL is written below;":
        "· रिकॉर्ड (युग B) · 1981–2026 · 1981–2026 · n सिर्फ़ मान्य मान गिनता है (R10) · SQL नीचे लिखा जाता है;",
    "executes it.": "उसे चलाता है।",
    "read-only · Parquet + DuckDB-WASM": "सिर्फ़-पढ़ने के लिए · Parquet + DuckDB-WASM",
    "Pattern query": "पैटर्न क्वेरी",
    "Paths must be absolute URLs — build them from":
        "रास्ते पूर्ण URLs होने चाहिए — इनसे बनाएँ",
    "(the presets above show the pattern; Documentation P, §6 has the one-liner). Results stream from Parquet column chunks, and a repeated query costs":
        "(ऊपर के प्रीसेट पैटर्न दिखाते हैं; Documentation P, §6 में एक-पंक्ति का रूप है)। नतीजे Parquet कॉलम चंक से स्ट्रीम होते हैं, और दोहराई गई क्वेरी लागत है",
    "(in-memory cache).": "(इन-मेमोरी कैश)।",
}

with io.open(PATH, encoding="utf-8") as f:
    d = json.load(f)

added = 0
for k, v in T.items():
    if k not in d["text"]:
        d["text"][k] = v
        added += 1

d["_meta"]["updated"] = "2026-12-14"

with io.open(PATH, "w", encoding="utf-8", newline="\n") as f:
    json.dump(d, f, ensure_ascii=False, indent=2)
    f.write("\n")

print("added", added, "keys; text total:", len(d["text"]))
