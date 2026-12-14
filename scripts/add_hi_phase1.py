# -*- coding: utf-8 -*-
"""One-off helper (session 107): Hindi tranche for the era-B Scientific
surfaces (Overview, Historical Analysis, Drought Events).

Keys are exact rendered English text nodes (the message-layer rule, AGENTS
§8). Strings composed at runtime with embedded numbers or place names
("SPI-3 · Ahmedabad, Gujarat · 1981-03–2026-09") are deliberately NOT here —
they need t() template refactors at their call sites (recorded as remaining).
Run from the repo root:  python scripts/add_hi_phase1.py
"""
import json
import io

PATH = "assets/i18n/hi.json"

T = {
    # ---- Overview (ask band, KPI feet, legend, chart feet) ----------------
    "Agreement — moderate": "सहमति — मध्यम",
    "Near term": "नज़दीकी अवधि",
    "Ask the record": "रिकॉर्ड से पूछें",
    "Every answer carries its era, window and sample size.":
        "हर जवाब के साथ उसका युग, समय-खिड़की और नमूना आकार दिखता है।",
    "Or go back to 1901 →": "या 1901 से देखें →",
    "Where is drought biting right now?": "अभी सूखा कहाँ भारी है?",
    "Area-weighted severity for the selected month, district by district.":
        "चुने महीने की गंभीरता, क्षेत्र-भारित, ज़िला-दर-ज़िला।",
    "Read the map →": "नक्शा देखें →",
    "Has drought become more frequent here?": "यहाँ सूखा ज़्यादा बार आने लगा है?",
    "Mann–Kendall trend, Sen slope and FDR-corrected significance for this region.":
        "इस क्षेत्र के लिए Mann–Kendall प्रवृत्ति, Sen प्रवणता और FDR-संशोधित सार्थकता।",
    "Open Historical Analysis →": "ऐतिहासिक विश्लेषण खोलें →",
    "Which droughts were the worst on record?": "रिकॉर्ड के सबसे भयानक सूखे कौन-से थे?",
    "Runs analysis: duration, severity and recovery for every qualifying event.":
        "रन विश्लेषण: हर योग्य सूखे की अवधि, गंभीरता और वसूली।",
    "Open Drought Events →": "सूखा घटनाक्रम खोलें →",
    "How do the scenarios diverge after 2026?": "2026 के बाद परिदृश्य कहाँ अलग पड़ते हैं?",
    "Bias-corrected CMIP6 ensemble median and spread — projections, never forecasts.":
        "पक्षपात-संशोधित CMIP6 समुच्चय माध्य और फैलाव — प्रक्षेपण, कभी पूर्वानुमान नहीं।",
    "Open Future Projections →": "भविष्य के प्रक्षेपण खोलें →",
    "Legend": "संकेत",
    "missing obs.": "अनुपलब्ध",
    "Thresholds: McKee et al. (1993) / Vicente-Serrano et al. (2010) convention.":
        "सीमाएँ: McKee आदि (1993) / Vicente-Serrano आदि (2010) की परिपाटी।",
    "Availability": "उपलब्धता",
    "Clear district selection": "ज़िला चयन हटाएँ",
    "Area-weighted mean": "क्षेत्र-भारित औसत",
    "Show linear trend (OLS)": "OLS रैखिक प्रवृत्ति दिखाएँ",
    "Severity": "गंभीरता",
    "Area": "क्षेत्रफल",
    "Lowest indicator values (most severe conditions) at the selected date; colour = drought class.":
        "चुनी तारीख़ के सबसे कम सूचक मान (सबसे गंभीर हालत); रंग = सूखा वर्ग।",

    # ---- Historical Analysis ---------------------------------------------
    "Historical": "इतिहास",
    "Frequency, duration, severity & long-term trend.":
        "आवृत्ति, अवधि, गंभीरता और दीर्घ अवधि की प्रवृत्ति।",
    "Frequency, duration, severity, long-term trends and recurrence over the analysis period. Panels are lettered":
        "विश्लेषण अवधि के दौरान आवृत्ति, अवधि, गंभीरता, दीर्घ प्रवृत्ति और पुनरावृत्ति। पैनल अक्षरों में हैं",
    "and follow the same order as the methodology.":
        "और मेथडोलॉजी के क्रम में हैं।",
    "drought events (runs ≥ 3 months)": "सूखे की घटनाएँ (≥ 3 महीने के रन)",
    "% of valid months": "मान्य महीनों का %",
    "cumulative severity (Σ deficit)": "संचयी गंभीरता (Σ कमी)",
    "months in drought": "सूखे में महीने",
    "drought events": "सूखे की घटनाएँ",
    "(runs ≥ 3 months)": "(≥ 3 महीने के रन)",
    "of valid months": "मान्य महीनों में से",
    "(share in drought)": "(सूखे में हिस्सा)",
    "Months in drought per year": "हर साल सूखे में महीने",
    "District-wise drought frequency": "ज़िलेवार सूखा आवृत्ति",
    "Left: months below the truncation level per year (season filter applies). Right: distribution across districts of the share of valid months in drought.":
        "बाएँ: हर साल विच्छेदन स्तर से नीचे के महीने (मौसम फ़िल्टर लागू)। दाएँ: ज़िलों में सूखे में बीते मान्य महीनों के हिस्से का वितरण।",
    "mean event duration (months)": "औसत घटना अवधि (महीने)",
    "max event duration (months)": "अधिकतम घटना अवधि (महीने)",
    "Mean event duration per district (complete events only; censored events excluded).":
        "हर ज़िले की औसत घटना अवधि (सिर्फ़ पूरी घटनाएँ; सेंसर्ड छोड़ी गईं)।",
    "Mean duration": "औसत अवधि",
    "max event severity": "अधिकतम घटना गंभीरता",
    "cumulative severity (Σ)": "संचयी गंभीरता (Σ)",
    "Cumulative event severity per district (Σ deficit over complete events).":
        "हर ज़िले की संचयी घटना गंभीरता (पूरी घटनाओं का Σ कमी)।",
    "Cumulative severity": "संचयी गंभीरता",
    "Annual means": "वार्षिक औसत",
    "Monthly values": "मासिक मान",
    "Sen's slope (per year)": "Sen प्रवणता (हर साल)",
    "90% confidence interval": "90% विश्वास अंतराल",
    "two-sided significance": "दो-तरफ़ा सार्थकता",
    "valid years (n)": "मान्य वर्ष (n)",
    "not triggered": "लागू नहीं हुआ",
    "Hamed–Rao autocorrelation correction": "Hamed–Rao स्वसहसंबंध सुधार",
    "Non-parametric Mann-Kendall test with tie-corrected variance; Sen slope = median pairwise slope with rank-based 90% CI (Gilbert 1987). When significant autocorrelation exists the Hamed–Rao (1998) variance correction is applied (effective sample size n*). Default input: annual area-weighted means over the analysis period.":
        "गैर-प्राचलिक Mann-Kendall जाँच, टाई-संशोधित वैरिएंस के साथ; Sen प्रवणता = मध्यस्थ जोड़ीदार प्रवणता, रैंक-आधारित 90% अंतराल के साथ (Gilbert 1987)। सार्थक स्वसहसंबंध होने पर Hamed–Rao (1998) वैरिएंस सुधार लागू होता है (प्रभावी नमूना आकार n*)। डिफ़ॉल्ट इनपुट: विश्लेषण अवधि के वार्षिक क्षेत्र-भारित औसत।",
    "How the trend test is made →": "प्रवृत्ति जाँच कैसे बनती है →",
    "events identified": "घटनाएँ पहचानी गईं",
    "mean inter-arrival (months)": "औसत अंतराल (महीने)",
    "median inter-arrival (months)": "मध्यिका अंतराल (महीने)",
    "States / UTs": "राज्य / केंद्र शासित प्रदेश",
    "What this table shows:": "यह तालिका क्या दिखाती है:",
    "one row per region over the analysis period.": "विश्लेषण अवधि में हर क्षेत्र की एक पंक्ति।",
    "is area-weighted;": "क्षेत्र-भारित है;",
    "is the average share of area in mild-or-worse drought (district rows: share of valid months);":
        "हल्के-या-बदतर सूखे में क्षेत्र का औसत हिस्सा है (ज़िला पंक्तियों में: मान्य महीनों का हिस्सा);",
    "counts months at or below the moderate threshold. Sparse rows < 50% complete are flagged and excluded from ranking. Click any column heading to sort.":
        "मध्यम सीमा पर या उससे नीचे के महीने गिनता है। 50% से कम पूर्ण विरल पंक्तियाँ चिह्नित होती हैं और क्रम से बाहर रखी जाती हैं। क्रम बदलने के लिए किसी भी कॉलम शीर्षक पर क्लिक करें।",
    "State / District": "राज्य / ज़िला",
    "Drought-affected area (%)": "सूखा-प्रभावित क्षेत्रफल (%)",
    "Severe drought area (%)": "गंभीर सूखा क्षेत्रफल (%)",
    "Completeness (%)": "पूर्णता (%)",

    # ---- Drought Events ---------------------------------------------------
    "Every drought episode found by monthly runs analysis.":
        "मासिक रन विश्लेषण से मिले हर सूखा दौर।",
    "Every drought episode identified by runs analysis (≥ 3 consecutive months below the moderate-drought threshold). Click any row to open the event detail view; alternative definitions are shown separately.":
        "रन विश्लेषण से पहचाने गए हर सूखा दौर (मध्यम सूखा सीमा से ≥ 3 लगातार महीने नीचे)। किसी पंक्ति पर क्लिक करके घटना विवरण खोलें; वैकल्पिक परिभाषाएँ अलग दिखती हैं।",
    "Event definition": "घटना की परिभाषा",
    "3 (default)": "3 (डिफ़ॉल्ट)",
    "Default (class threshold)": "डिफ़ॉल्ट (वर्ग सीमा)",
    "mild-or-worse": "हल्का-या-बदतर",
    "moderate-or-worse (default)": "मध्यम-या-बदतर (डिफ़ॉल्ट)",
    "severe-or-worse": "गंभीर-या-बदतर",
    "extreme": "चरम",
    "re-runs detection for every Events panel": "हर घटना पैनल का पता दोबारा चलाता है",
    "All years": "सभी वर्ष",
    "one row per drought episode (runs analysis, ≥ 3 consecutive months at or below the truncation level). Sort by any column, search by district, filter by onset year, or click a row to inspect the event window, its map and recovery.":
        "हर सूखा दौर की एक पंक्ति (रन विश्लेषण, विच्छेदन स्तर पर या नीचे ≥ 3 लगातार महीने)। किसी भी कॉलम से क्रम बदलें, ज़िला खोजें, शुरुआती साल फ़िल्टर करें, या पंक्ति पर क्लिक करके घटना की खिड़की, नक्शा और वसूली देखें।",
    "Censored": "सेंसर्ड",
    "events touch the record edge — their true onset/termination may lie outside the data.":
        "घटनाएँ रिकॉर्ड के किनारे को छूती हैं — उनकी असली शुरुआत/समाप्ति डेटा के बाहर हो सकती है।",
    "State": "राज्य",
    "Onset": "शुरुआत",
    "Termination": "समाप्ति",
    "Duration (months)": "अवधि (महीने)",
    "Max intensity": "अधिकतम तीव्रता",
    "How events are defined →": "घटनाएँ कैसे परिभाषित होती हैं →",
    "Number of districts entering a drought event in each month (event onsets). Censored events (touching the record edge) are excluded from onset counting.":
        "हर महीने सूखा शुरू करने वाले ज़िलों की संख्या (घटना शुरुआतें)। सेंसर्ड घटनाएँ (रिकॉर्ड किनारे को छूती हुईं) शुरुआत गिनती से बाहर।",
    "Distribution of event durations across districts (complete events only). Mean duration and severity summaries per district are available in the district-statistics download.":
        "ज़िलों में घटना अवधियों का वितरण (सिर्फ़ पूरी घटनाएँ)। हर ज़िले की औसत अवधि और गंभीरता ज़िला-आँकड़े डाउनलोड में मिलती है।",
    "Alternative scenarios — clearly separated from the default methodology":
        "वैकल्पिक परिदृश्य — डिफ़ॉल्ट तरीके से साफ़ अलग",
    "Event count sensitivity to the minimum-duration parameter at truncation -1. The default methodology (3 months) is annotated; every other point is an alternative scenario. Counts include censored events.":
        "विच्छेदन −1 पर न्यूनतम-अवधि प्राचल के प्रति घटना गिनती की संवेदनशीलता। डिफ़ॉल्ट तरीका (3 महीने) चिह्नित है; बाकी हर बिंदु एक वैकल्पिक परिदृश्य है। गिनती में सेंसर्ड घटनाएँ भी हैं।",
}

with io.open(PATH, encoding="utf-8") as f:
    d = json.load(f)

added = 0
skipped = 0
for k, v in T.items():
    if k in d["text"]:
        skipped += 1
        continue
    d["text"][k] = v
    added += 1

d["_meta"]["updated"] = "2026-12-14"

with io.open(PATH, "w", encoding="utf-8", newline="\n") as f:
    json.dump(d, f, ensure_ascii=False, indent=2)
    f.write("\n")

print("added", added, "text keys (skipped", skipped, "already present); text total:", len(d["text"]))
