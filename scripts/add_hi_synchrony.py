#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Register the Hindi chrome for the India Drought Synchrony hero plate (row 114).

Adds the new map + matrix keys, updates drifted values and prunes the keys of
the retired stripes draft. `_meta.review` stays "pending-owner" until the Owner
signs off the Hindi wording (D28/D29 beta rule).
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HI = ROOT / "assets" / "i18n" / "hi.json"

TEXT = {
    "· Reconstruction": "· पुनर्रचना",
    "India Drought Synchrony · 1901–2025": "भारत की सूखा समकालिकता · 1901–2025",
    "Which states get drought together?": "कौन से राज्यों में साथ-साथ सूखा पड़ता है?",
    "SPEI-12 is a standardised z-score, so state-by-state Pearson correlation "
    "compares like with like. Each state is the area-weighted mean of its "
    "districts; 1901–2025, December, with each state's linear trend removed "
    "first so shared drift does not pass for co-variability. The map draws "
    "links at r ≥ 0.45; the matrix shows every pair.":
        "SPEI-12 एक मानकीकृत z-स्कोर है, इसलिए राज्य-दर-राज्य Pearson सहसंबंध बराबर की "
        "तुलना करता है। हर राज्य अपने ज़िलों का क्षेत्र-भारित औसत है; 1901–2025, दिसंबर, "
        "और पहले हर राज्य की रैखिक प्रवृत्ति हटाई गई है ताकि साझा झुकाव को सह-परिवर्तन "
        "न समझा जाए। नक्शा r ≥ 0.45 पर कड़ियाँ दिखाता है; मैट्रिक्स हर जोड़ी दिखाता है।",
    "States & UTs": "राज्य और UT",
    "Years": "वर्ष",
    "Clusters": "समूह",
    "Strong links": "मज़बूत कड़ियाँ",
    "Map": "नक्शा",
    "Drought synchrony across India": "पूरे भारत में सूखा समकालिकता",
    "Solid links r ≥ 0.45 · dashed rust r ≤ −0.20":
        "ठोस कड़ियाँ r ≥ 0.45 · डैश वाली गेरुई रेखाएँ r ≤ −0.20",
    "Loading the synchrony record…": "समकालिकता रिकॉर्ड आ रहा है…",
    "Solid links join states whose dry and wet years move together; dashed rust "
    "joins states that tend to move in opposite directions. Clusters are groups "
    "of states whose years move together — hover a node or use the arrow keys "
    "for its strongest link.":
        "ठोस कड़ियाँ उन राज्यों को जोड़ती हैं जिनके सूखे और नम साल साथ-साथ चलते हैं; "
        "डैश वाली गेरुई रेखाएँ उन राज्यों को जोड़ती हैं जो अक्सर उल्टी दिशा में चलते हैं। "
        "समूह उन राज्यों के समूह हैं जिनके साल साथ चलते हैं — किसी नोड पर माउस ले जाएँ या "
        "उसकी सबसे मज़बूत कड़ी देखने के लिए तीर कुंजियाँ इस्तेमाल करें।",
    "Full screen": "पूरी स्क्रीन",
    "Exit full screen": "पूरी स्क्रीन से बाहर",
    "View the synchrony figures full screen": "समकालिकता आकृतियाँ पूरी स्क्रीन में देखें",
    "Exit full screen view": "पूरी स्क्रीन से बाहर निकलें",
    "Matrix": "मैट्रिक्स",
    "The drought synchrony matrix": "सूखा समकालिकता मैट्रिक्स",
    "34 × 34 Pearson r, detrended state series · ordered by Ward clusters":
        "34 × 34 Pearson r, प्रवृत्ति हटाकर राज्य शृंखलाएँ · Ward समूहों के क्रम में",
    "Anti-phase": "विपरीत दिशा",
    "Synchronous": "समकालिक",
    "Blocks along the diagonal are the six Ward clusters. Hover a cell or use "
    "the arrow keys to read the exact r and see the pair on the map.":
        "विकर्ण के साथ बने खाने छह Ward समूह हैं। सही r पढ़ने और जोड़ी को नक्शे पर देखने "
        "के लिए किसी खाने पर माउस ले जाएँ या तीर कुंजियाँ इस्तेमाल करें।",
    "How to read it.": "इसे कैसे पढ़ें।",
    "Each node is one state or union territory, placed at its centroid; states "
    "are shaded by their drought-synchrony cluster. The matrix shows all 561 "
    "state pairs: teal means the two series move together, rust means they move "
    "in opposite directions, cream means little relation. Pearson r is computed "
    "on the area-weighted December SPEI-12 series after each state's linear "
    "trend over 1901–2025 is removed, so a shared drift (for example a long "
    "drying trend) does not masquerade as synchrony. Correlation is not "
    "causation.":
        "हर नोड एक राज्य या केंद्रशासित प्रदेश है, उसके केंद्रक पर रखा गया; राज्यों को "
        "उनके सूखा-समकालिकता समूह के रंग में दिखाया गया है। मैट्रिक्स सभी 561 राज्य-जोड़ियाँ "
        "दिखाता है: टील यानी दोनों शृंखलाएँ साथ चलती हैं, ज़ंगिया यानी उल्टी दिशा में चलती "
        "हैं, हल्का क्रीम यानी बहुत कम संबंध। Pearson r क्षेत्र-भारित दिसंबर SPEI-12 शृंखला "
        "पर गिना जाता है, जिसमें से हर राज्य की 1901–2025 की रैखिक प्रवृत्ति पहले हटाई गई "
        "है, ताकि साझा झुकाव (जैसे लंबा सूखता रुझान) समकालिकता का भ्रम न पैदा करे। "
        "सहसंबंध कारण नहीं है।",
    "Era A reconstruction — Drought Atlas of India, Version 2 (SPEI-12, "
    "December, 1901–2025), area-weighted from the 0.05° grid onto 718 districts "
    "and then to the state by district area. SPEI-12 is a standardised z-score, "
    "so Pearson r is like-for-like across states; the clustering is Ward "
    "(k = 6) on 1 − r and is exploratory, not a significance test. 34 of 36 "
    "states and union territories have Atlas grid cells; six island districts "
    "(Andaman & Nicobar, Lakshadweep, Diu, Mahe) have none and are not shown. A "
    "reconstruction, never spliced with Era B or Era C.":
        "युग A पुनर्रचना — Drought Atlas of India, संस्करण 2 (SPEI-12, दिसंबर, "
        "1901–2025), 0.05° ग्रिड से 718 ज़िलों पर और फिर ज़िले के क्षेत्रफल से राज्य पर "
        "क्षेत्र-भारित। SPEI-12 एक मानकीकृत z-स्कोर है, इसलिए राज्यों के बीच Pearson r "
        "समान आधार पर तुलनीय है; 1 − r पर Ward (k = 6) समूहीकरण शुरुआती विश्लेषण है, "
        "सार्थकता की जाँच नहीं। 36 राज्यों/केंद्रशासित प्रदेशों में से 34 में एटलस के ग्रिड "
        "सेल हैं; छह द्वीपीय ज़िलों (Andaman & Nicobar, Lakshadweep, Diu, Mahe) में नहीं "
        "हैं, इसलिए वे नहीं दिखाए गए हैं। यह एक पुनर्रचना है, युग B या युग C के साथ कभी "
        "नहीं जोड़ी जाती।",
    # canvas-rendered cluster names and tooltips (DIE.I18n.t)
    "North-East": "पूर्वोत्तर",
    "Gangetic East": "पूर्वी गंगा मैदान",
    "Himalayan": "हिमालयी",
    "Core Monsoon": "मुख्य मॉनसून",
    "Peninsular": "प्रायद्वीपीय",
    "Far South": "सुदूर दक्षिण",
    "Strongly synchronous": "मज़बूती से समकालिक",
    "Mildly synchronous": "हल्की समकालिकता",
    "Weak or no synchrony": "कमज़ोर या कोई समकालिकता नहीं",
    "of years in drought": "सूखे वाले साल",
    "{n} districts": "{n} ज़िले",
    "Strongest correlation: {name} (r = {r})":
        "सबसे मज़बूत सहसंबंध: {name} (r = {r})",
    "The synchrony payload could not be loaded — no placeholder is shown.":
        "समकालिकता डेटा लोड नहीं हो सका — कोई नकली आकृति नहीं दिखाई गई है।",
    "Synchrony figure saved": "समकालिकता आकृति सेव हो गई",
    "High-resolution PNG of the map and matrix with the provenance stamp "
    "downloaded.":
        "स्रोत-मुहर के साथ नक्शे और मैट्रिक्स की उच्च रिज़ॉल्यूशन PNG डाउनलोड हो गई।",
    "Export failed": "सेव नहीं हो सका",
    "The image could not be encoded.": "तस्वीर तैयार नहीं हो सकी।",
}

ATTRS = {
    "Era A: Drought Atlas reconstruction, 1901 to 2025":
        "युग A: ड्रॉट एटलस पुनर्रचना, 1901 से 2025",
    "Era A — Drought Atlas of India reconstruction (SPEI), 1901–2025. A "
    "reconstruction, never spliced with Era B or Era C.":
        "युग A — Drought Atlas of India पुनर्रचना (SPEI), 1901–2025। एक पुनर्रचना, "
        "युग B या युग C के साथ कभी नहीं जोड़ी जाती।",
    "Figure at a glance": "एक नज़र में आकृति",
    "Download a high-resolution PNG of both synchrony figures":
        "दोनों समकालिकता आकृतियों की उच्च रिज़ॉल्यूशन PNG डाउनलोड करें",
    "Export the drought synchrony map and matrix as a high-resolution PNG":
        "सूखा समकालिकता का नक्शा और मैट्रिक्स उच्च रिज़ॉल्यूशन PNG में सेव करें",
    "View the synchrony figures full screen": "समकालिकता आकृतियाँ पूरी स्क्रीन में देखें",
    "Exit full screen view": "पूरी स्क्रीन से बाहर निकलें",
    "Map of India with the 34 states and union territories shaded by "
    "drought-synchrony cluster. Solid links connect state pairs whose detrended "
    "December SPEI-12 series correlate at r of at least 0.45; dashed rust arcs "
    "connect anti-phase pairs at r of minus 0.20 or lower. Use the arrow keys "
    "to step through states.":
        "भारत का नक्शा जिसमें 34 राज्य और केंद्रशासित प्रदेश सूखा-समकालिकता समूह के रंग में "
        "हैं। ठोस कड़ियाँ उन राज्य-जोड़ियों को जोड़ती हैं जिनकी प्रवृत्ति हटाकर दिसंबर "
        "SPEI-12 शृंखलाओं का r कम से कम 0.45 है; डैश वाले गेरुए चाप उन जोड़ियों को जोड़ते "
        "हैं जिनका r −0.20 या उससे कम है। राज्यों को एक-एक करके देखने के लिए तीर कुंजियाँ "
        "इस्तेमाल करें।",
    "Drought-synchrony clusters": "सूखा-समकालिकता समूह",
    "Correlation matrix of 34 Indian states and union territories, rows and "
    "columns ordered by six drought-synchrony clusters. Teal cells are "
    "synchronous, rust cells are anti-phase, paper cream is near zero. Use the "
    "arrow keys to read a state pair.":
        "34 भारतीय राज्यों और केंद्रशासित प्रदेशों का सहसंबंध मैट्रिक्स, पंक्तियाँ और स्तंभ "
        "छह सूखा-समकालिकता समूहों के क्रम में। टील खाने समकालिक हैं, ज़ंगिया खाने विपरीत दिशा "
        "में हैं, हल्का क्रीम लगभग शून्य है। राज्य-जोड़ी पढ़ने के लिए तीर कुंजियाँ इस्तेमाल "
        "करें।",
    "Correlation scale": "सहसंबंध पैमाना",
}

OBSOLETE_TEXT = [
    # retired stripes draft keys (row 114 first pass)
    "India Drought Stripes · 1901–2025",
    "125 years of Indian drought, state by state",
    "All 718 districts of India, 1901–2025, grouped by state and union territory: "
    "December SPEI-12, one row per state (area-weighted across its districts), "
    "ordered from the driest trend at the top to the wettest at the bottom. "
    "Brown years were dry, teal years wet, and the vertical seams are the years "
    "the monsoon failed across the country.",
    "Index",
    "Loading the 125-year atlas figure…",
    "Top row · driest trend",
    "Bottom row · wettest trend",
    "Drier",
    "Wetter",
    "Each row is one state or union territory — the area-weighted mean of its "
    "districts — and each column one year. December SPEI-12 is a standardised "
    "drought index: brown is drier than the long-term norm, teal is wetter, "
    "paper cream is near normal. Rows are ordered by the Sen's slope of the "
    "state mean across 1901–2025 — the states drying fastest sit at the top. "
    "Sen's slope is an exploratory point estimate, not a significance test. "
    "Hover or use the arrow keys for a state-year; the tooltip gives the "
    "district tally in drought.",
    "Era A reconstruction — Drought Atlas of India, Version 2 (SPEI-12, December, "
    "1901–2025), area-weighted from the 0.05° grid onto 718 districts and then "
    "to the state by district area. 34 of 36 states and union territories have "
    "Atlas grid cells; six island districts (Andaman & Nicobar, Lakshadweep, "
    "Diu, Mahe) have none and are not shown. A reconstruction, never spliced "
    "with Era B or Era C.",
    "December SPEI-12",
    "{name} · Sen's slope {s} z/yr",
    "{n} districts · area-weighted mean",
    "{k} of {n} districts in drought · Sen's slope {s} z/yr",
    "The stripe payload could not be loaded — no placeholder is shown.",
    "Drought stripes saved",
    "High-resolution PNG with the provenance stamp downloaded.",
    # earlier pruned-from-source keys that may still linger from the first draft
    "125 years of Indian drought, district by district",
    "Every one of India's 718 districts, 1901–2025: December SPEI-12, one row per "
    "district, ordered from the driest trend at the top to the wettest at the "
    "bottom. Brown years were dry, teal years wet, and the vertical seams are "
    "the years the monsoon failed across the country.",
    "District-years",
    "Each row is one district and each column one year. December SPEI-12 is a "
    "standardised drought index: brown is drier than the long-term norm, teal "
    "is wetter, paper cream is near normal. Rows are ordered by Sen's slope "
    "across 1901–2025 — the districts drying fastest sit at the top. Sen's "
    "slope is an exploratory point estimate, not a significance test.",
    "Era A reconstruction — Drought Atlas of India, Version 2 (SPEI-12, December, "
    "1901–2025), area-weighted from the 0.05° grid onto 718 districts; six "
    "island districts have no Atlas grid cells and are not shown. A "
    "reconstruction, never spliced with Era B or Era C.",
    "{name}, {state} · Sen's slope {s} z/yr",
    "December SPEI-12 · row {r} of {n} · Sen's slope {s} z/yr",
]

OBSOLETE_ATTRS = [
    "Download a high-resolution PNG of the full stripe figure",
    "Export the India drought stripes as a high-resolution PNG",
    "Colour scale",
    "Drought stripes by state: December SPEI-12 for 34 Indian states and union "
    "territories from 1901 to 2025, each row the area-weighted mean of its "
    "districts and rows sorted by Sen's slope from driest-trending at the top "
    "to wettest-trending at the bottom. Deep brown is drought, paper cream near "
    "normal, deep teal wet. Use the arrow keys to read a state-year.",
    "Drought stripes: December SPEI-12 for 718 Indian districts from 1901 to "
    "2025, rows sorted by Sen's slope from driest-trending at the top to "
    "wettest-trending at the bottom. Deep brown is drought, paper cream near "
    "normal, deep teal wet. Use the arrow keys to read a district-year.",
]


def main() -> int:
    data = json.loads(HI.read_text(encoding="utf-8"))
    added = changed = pruned = 0
    for section, mapping in (("text", TEXT), ("attrs", ATTRS)):
        target = data.setdefault(section, {})
        for key, value in mapping.items():
            if key not in target:
                target[key] = value
                added += 1
            elif target[key] != value:
                print("DIFF %s: %r" % (section, key))
                target[key] = value
                changed += 1
    for section, keys in (("text", OBSOLETE_TEXT), ("attrs", OBSOLETE_ATTRS)):
        target = data.get(section, {})
        for key in keys:
            if key in target:
                del target[key]
                pruned += 1
    data.setdefault("_meta", {})["updated"] = "2026-12-15"
    scope = data["_meta"].get("scope", "")
    note = ("The India Drought Synchrony hero plate (map, matrix, read-outs and "
            "reading guide) is translated; its citation/DOI line stays English "
            "by contract.")
    base = scope
    for cut in (" The India Drought Stripes hero plate", " The India Drought Synchrony hero plate"):
        base = base.split(cut)[0].strip()
    data["_meta"]["scope"] = (base + " " + note).strip()
    HI.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n",
                  encoding="utf-8", newline="\n")
    print("hi.json: +%d new keys, %d updated, %d pruned; text=%d attrs=%d html=%d"
          % (added, changed, pruned, len(data.get("text", {})),
             len(data.get("attrs", {})), len(data.get("html", {}))))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
