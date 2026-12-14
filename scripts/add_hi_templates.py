# -*- coding: utf-8 -*-
"""One-off helper (session 107): Hindi templates for the JS-composed strings
refactored to t() in app.js / map.js. Keys are the ENGLISH template with
{vars}; values are the Hindi templates with the same placeholders.
Run from the repo root:  python scripts/add_hi_templates.py
"""
import json
import io

PATH = "assets/i18n/hi.json"

T = {
    "months in drought (of {n} valid)": "सूखे में महीने (मान्य {n} में से)",
    "Event definition (default methodology): runs analysis — ≥ 3 consecutive months with {ind} ≤ {thr} (upper bound of the moderate-drought class). Severity = cumulative deficit below the truncation level; intensity = severity ÷ duration. Season filter applies to frequency statistics only.":
        "घटना परिभाषा (डिफ़ॉल्ट तरीका): रन विश्लेषण — {ind} ≤ {thr} पर ≥ 3 लगातार महीने (मध्यम सूखा वर्ग की ऊपरी सीमा)। गंभीरता = विच्छेदन स्तर से नीचे संचयी कमी; तीव्रता = गंभीरता ÷ अवधि। मौसम फ़िल्टर सिर्फ़ आवृत्ति आँकड़ों पर लागू।",
    "Solid grey: zero reference. Dotted red: drought-class thresholds ({bins}). Gaps are missing observations (never interpolated). {trendNote}Spatial unit: district. Source: {source}.":
        "ठोस स्लेटी: शून्य संदर्भ। बिंदुदार लाल: सूखा-वर्ग सीमाएँ ({bins})। अंतराल अनुपलब्ध प्रेक्षण हैं (कभी अंतर्गमन नहीं)। {trendNote}दैहिक इकाई: ज़िला। स्रोत: {source}।",
    "Solid grey: zero reference. Dotted red: drought-class thresholds ({bins}). Gaps are missing observations (never interpolated). {trendNote}Spatial unit: districts, area-weighted. Source: {source}.":
        "ठोस स्लेटी: शून्य संदर्भ। बिंदुदार लाल: सूखा-वर्ग सीमाएँ ({bins})। अंतराल अनुपलब्ध प्रेक्षण हैं (कभी अंतर्गमन नहीं)। {trendNote}दैहिक इकाई: ज़िले, क्षेत्र-भारित। स्रोत: {source}।",
    "Dashed red: OLS trend, slope {slope} units/month over {n} valid months (descriptive; inferential tests live in the Historical tab). ":
        "डैश लाल: OLS प्रवृत्ति, प्रवणता {slope} इकाई/महीना, {n} मान्य महीनों पर (वर्णनात्मक; अनुमानित जाँच इतिहास टैब में)। ",
    "GEE-derived historical dataset": "GEE-से बना ऐतिहासिक डेटासेट",
    "demonstration dataset (synthetic)": "डेमो डेटासेट (सिंथेटिक)",
    "Share of region area per severity class ({area} total). Wet conditions aggregate all wet classes. Source: {source}.":
        "गंभीरता वर्ग के अनुसार क्षेत्र क्षेत्रफल का हिस्सा (कुल {area})। गीली स्थितियाँ सभी गीले वर्गों को एक साथ रखती हैं। स्रोत: {source}।",
    "GEE-derived historical data": "GEE-से बना ऐतिहासिक डेटा",
    "demonstration data (synthetic)": "डेमो डेटा (सिंथेटिक)",
    "Showing {a}–{b} of {c} events · click a row for the event detail view":
        "दिख रहीं {a}–{b} / {c} घटनाएँ · घटना विवरण के लिए पंक्ति पर क्लिक करें",
    "No events": "कोई घटना नहीं",
    "Showing {a}–{b} of {c} rows · top-5 most affected highlighted":
        "दिख रही हैं {a}–{b} / {c} पंक्तियाँ · सबसे प्रभावित टॉप-5 चिह्नित",
    "Focused on {place}: the rest of India is outlined only.":
        "ध्यान {place} पर: बाकी भारत सिर्फ़ रेखांकित दिखता है।",
    "Focused on {region}: districts outside it are outlined only.":
        "ध्यान {region} पर: बाहर के ज़िले सिर्फ़ रेखांकित दिखते हैं।",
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

print("added", added, "template keys; text total:", len(d["text"]))
