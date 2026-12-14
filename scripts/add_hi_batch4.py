# -*- coding: utf-8 -*-
"""One-off helper (session 110): Hindi batch 4 — Future Projections static
prose, table headers and legend bins. Run:  python scripts/add_hi_batch4.py
"""
import json
import io

PATH = "assets/i18n/hi.json"

T = {
    "Climate-model drought futures — simulations, never forecasts.":
        "जलवायु-मॉडल सूखा भविष्य — अनुकरण, कभी पूर्वानुमान नहीं।",
    "Projections, not forecasts.": "प्रक्षेपण, पूर्वानुमान नहीं।",
    "How the ensemble, the median band and the era seam work":
        "समुच्चय, माध्य पट्टी और युग सीम कैसे काम करते हैं",
    "Honest ensemble:": "ईमानदार समुच्चय:",
    "The median is never shown alone:": "माध्य कभी अकेला नहीं दिखता:",
    "every view pairs it with the 25–75 % model range, and model disagreement is a":
        "हर व्यू उसके साथ 25–75 % मॉडल रेंज जोड़ता है, और मॉडल मतभेद एक",
    "finding": "निष्कर्ष है",
    ", not noise to hide (agreement layers default first, X2).":
        ", छिपाने का शोर नहीं (सहमति परतें पहले डिफ़ॉल्ट, X2)।",
    "Era labels:": "युग लेबल:",
    "Status": "स्थिति",
    "bias-corrected CMIP6 simulations - never forecasts":
        "पक्षपात-संशोधित CMIP6 अनुकरण - कभी पूर्वानुमान नहीं",
    "Scenarios": "परिदृश्य",
    "Years published": "प्रकाशित वर्ष",
    "Ensemble": "समुच्चय",
    "Hargreaves-Samani (1985) — per-era PET seam (Era B ERA5-Land frozen; Era C applied identically to reference and model temperature)":
        "Hargreaves-Samani (1985) — हर-युग PET सीम (युग B ERA5-Land फ़्रोज़न; युग C में संदर्भ और मॉडल तापमान पर एक जैसा लागू)",
    "The two are never spliced": "दोनों कभी नहीं जोड़े जाते",
    "— the 2015–present overlap holds free-running model realisations, not observations.":
        "— 2015–वर्तमान ओवरलैप में मुक्त-चलने वाले मॉडल अनुकरण हैं, प्रेक्षण नहीं।",
    "validated Era C products only": "सिर्फ़ सत्यापित युग C प्रोडक्ट",
    "Time window": "समय खिड़की",
    "The band chart and map below consume this selection; the choropleth maps the chosen statistic (the band statistic maps the median). Agreement — moderate is the default (X2: agreement-first). The events panel reuses the scenario, indicator and window chosen here.":
        "नीचे का बैंड चार्ट और नक्शा इसी चयन से चलते हैं; कोरोप्लेथ चुना आँकड़ा दिखाता है (बैंड आँकड़ा माध्य दिखाता है)। सहमति — मध्यम डिफ़ॉल्ट है (X2: सहमति-प्रथम)। घटना पैनल यहीं चुना परिदृश्य, सूचकांक और खिड़की दोहराता है।",
    "Partition group": "पार्टीशन समूह",
    "Years in window": "खिड़की में वर्ष",
    "Coverage": "कवरेज",
    "Resolved against the committed catalog (no engine query yet). The full window is covered by published partitions.":
        "प्रतिबद्ध कैटलॉग के विरुद्ध हल किया गया (अभी कोई इंजन क्वेरी नहीं)। पूरी खिड़की प्रकाशित पार्टीशनों से ढकी है।",
    "not a forecast": "पूर्वानुमान नहीं",
    ". Months rendered, not imputed.": "। महीने दिखाए जाते हैं, अंतर्गमित नहीं।",
    "Subset models ≤ −1.0 (moderate) — count of the honest 8-model ensemble":
        "उपसमुच्चय मॉडल ≤ −1.0 (मध्यम) — ईमानदार 8-मॉडल समुच्चय की गिनती",
    "0 of 8 models": "0 / 8 मॉडल",
    "1–2 of 8 models": "1–2 / 8 मॉडल",
    "3–4 of 8 models": "3–4 / 8 मॉडल",
    "5–6 of 8 models": "5–6 / 8 मॉडल",
    "7–8 of 8 models": "7–8 / 8 मॉडल",
    "missing month": "अनुपलब्ध महीना",
    "8 skill metrics vs IMD 1981–2014 · composite, never single-metric":
        "IMD 1981–2014 के विरुद्ध 8 कुशलता मीट्रिक · समग्र, कभी एक-मीट्रिक नहीं",
    "Rank": "क्रम",
    "Model": "मॉडल",
    "Subset": "उपसमुच्चय",
    "Composite": "समग्र",
    "|Bias|": "|पक्षपात|",
    "Class agr.": "वर्ग सहम.",
    "Dur. ratio": "अवधि अनुपात",
    "Sev. ratio": "गंभीरता अनुपात",
    "Composite = weighted mean of 8 min–max-normalised skill metrics vs IMD 1981–2014 (weights verbatim: pearson_r 0.1 · abs_bias 0.15 · rmsd 0.15 · class_agreement 0.1 · freq_ratio 0.15 · duration_ratio 0.1 · severity_ratio 0.1 · spatial_r 0.15). Subset n = 8 by the committed stability criterion (largest-gap core 7, gap 0.0527, 1000 Dirichlet draws).":
        "समग्र = IMD 1981–2014 के विरुद्ध 8 न्यून-अधिक-मानकीकृत कुशलता मीट्रिक का भारित औसत (भार यथावत: pearson_r 0.1 · abs_bias 0.15 · rmsd 0.15 · class_agreement 0.1 · freq_ratio 0.15 · duration_ratio 0.1 · severity_ratio 0.1 · spatial_r 0.15)। उपसमुच्चय n = 8 प्रतिबद्ध स्थिरता मानदंड से (सबसे-बड़ा-गैप कोर 7, गैप 0.0527, 1000 Dirichlet ड्र)।",
    "Historical skill is not future skill": "ऐतिहासिक कुशलता भविष्य की कुशलता नहीं है",
    "; free-running model realisations are not correlated with observations. Where the 8 metrics disagree, that disagreement is information — this is why no single-metric ranking is shown (R9).":
        "; मुक्त-चलने वाले मॉडल अनुकरण प्रेक्षणों से सहसंबद्ध नहीं होते। जहाँ 8 मीट्रिक असहमत हों, वह मतभेद जानकारी है — इसीलिए कोई एक-मीट्रिक क्रम नहीं दिखाया जाता (R9)।",
    "strong demand-driven": "प्रबल मांग-प्रेरित",
    "mild demand-driven": "हल्की मांग-प्रेरित",
    "balanced": "संतुलित",
    "mild rainfall-driven": "हल्की वर्षा-प्रेरित",
    "strong rainfall-driven": "प्रबल वर्षा-प्रेरित",
    "Rainfall alone does not decide India's drought future; demand does half the work.":
        "अकेली बारिश भारत के सूखे का भविष्य नहीं तय करती; मांग आधा काम करती है।",
    "Base ev/yr": "आधार घ/वर्ष",
    "Era-C ev/yr": "युग-C घ/वर्ष",
    "Mean dur (base → Era C)": "औसत अवधि (आधार → युग C)",
    "Max dur Era C": "अधिकतम अवधि युग C",
    "Sev ratio": "गंभीरता अनुपात",
    "Mean agr. (of 8)": "औसत सहमत (8 में)",
    "Valid months": "मान्य महीने",
    "What moves next — and what is already complete":
        "आगे क्या बदलेगा — और क्या पूरा हो चुका है",
    "MONTHLY": "मासिक",
    "the record is extended by the Owner's Earth Engine export; the current lag is reported in":
        "रिकॉर्ड Owner के Earth Engine निर्यात से बढ़ता है; मौजूदा अंतराल यहाँ दिखता है:",
    "against the 45-day target": "45-दिन लक्ष्य के मुक़ाबले",
    "HOSTING": "होस्टिंग",
    "GitHub Pages serves today; a Cloudflare R2 mirror is the planned path at tehsil scale, with no release date committed":
        "आज GitHub Pages सेवा देता है; तहसील पैमाने पर Cloudflare R2 दर्पण योजित रास्ता है, कोई रिलीज़ तारीख़ प्रतिबद्ध नहीं",
    "MANUSCRIPT": "पांडुलिपि",
    "the preprint is regenerated after each re-blessed release, so its figures and tables always cite the published snapshot":
        "हर पुनः-अनुमोदित रिलीज़ के बाद प्रीप्रिंट दोबारा बनता है, ताकि उसके चित्र और तालिकाएँ हमेशा प्रकाशित स्नैपशॉट उद्धृत करें",
    "ATLAS": "एटलस",
    "six island districts have no Atlas cells (718 of 724 covered); the gap is reported, never filled":
        "छह द्वीप ज़िलों में एटलस सेल नहीं (724 में से 718 ढके); अंतर दिखाया जाता है, कभी नहीं भरा जाता",
    "OPTIONAL": "वैकल्पिक",
    "standardisation-baseline sensitivity (fixed 1981–2020 vs rolling) stays a methodology note, not a UI default":
        "मानकीकरण-आधार संवेदनशीलता (स्थिर 1981–2020 बनाम रोलिंग) मेथडोलॉजी टिप्पणी ही रहती है, UI डिफ़ॉल्ट नहीं",
    "Everything shown on this surface comes from the published catalogue — no synthetic placeholders (R3).":
        "इस सतह पर दिखने वाला सब प्रकाशित कैटलॉग से आता है — कोई सिंथेटिक प्लेसहोल्डर नहीं (R3)।",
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
