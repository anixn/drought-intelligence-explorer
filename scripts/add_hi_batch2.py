# -*- coding: utf-8 -*-
"""One-off helper (session 110): Hindi batch 2 — Propagation + District
profile static prose. Run:  python scripts/add_hi_batch2.py
"""
import json
import io

PATH = "assets/i18n/hi.json"

T = {
    # ---- Propagation -------------------------------------------------------
    "Propagation": "प्रसार",
    "How indicators respond to one another, at what lag.":
        "सूचक एक-दूसरे पर कैसे, किस अंतराल पर प्रतिक्रिया देते हैं।",
    "How strongly indicators respond to one another, at what lag, and where. Correlations use matched months only; association is not causation.":
        "सूचक एक-दूसरे पर कितनी ज़ोर से, किस अंतराल पर और कहाँ प्रतिक्रिया देते हैं। सहसंबंध सिर्फ़ मेल खाते महीनों पर; संबंध कारण नहीं है।",
    "Reading lag & correlation": "अंतराल और सहसंबंध पढ़ना",
    "Indicator pair": "सूचक जोड़ी",
    "Lead (A)": "अगुवा (A)",
    "Response (B)": "प्रतिक्रिया (B)",
    "drives the cross-correlation & district-pattern panels · the heatmap scans all pairs":
        "क्रॉस-सहसंबंध और ज़िला-पैटर्न पैनल चलाता है · हीटमैप सारी जोड़ियाँ जाँचता है",
    "Matched months only · pairwise deletion · lags −12 to +12 months":
        "सिर्फ़ मेल खाते महीने · जोड़ीदार विलोपन · अंतराल −12 से +12 महीने",
    "optimal lag (B after A)": "इष्टतम अंतराल (A के बाद B)",
    "Pearson r at optimal lag": "इष्टतम अंतराल पर Pearson r",
    "moving-block bootstrap 95% CI": "moving-block bootstrap 95% अंतराल",
    "matched months (n)": "मेल खाते महीने (n)",
    "nominal two-sided p (t)": "नाममात्र दो-तरफ़ा p (t)",
    "Positive lag: SPEI-3 responds after SPI-3. Matched months only (pairwise deletion). Nominal p-values treat months as independent; the bootstrap CI preserves serial dependence (block length n^1/3, 1 000 resamples, fixed seed). Correlation is not causation.":
        "धनात्मक अंतराल: SPEI-3, SPI-3 के बाद प्रतिक्रिया देता है। सिर्फ़ मेल खाते महीने (जोड़ीदार विलोपन)। नाममात्र p-मान महीनों को स्वतंत्र मानते हैं; bootstrap अंतराल शृंखलाबद्ध निर्भरता बनाए रखता है (ब्लॉक लंबाई n^1/3, 1 000 पुनःप्राप्ति, स्थिर बीज)। सहसंबंध कारण नहीं है।",
    "How the lag correlation is made →": "अंतराल सहसंबंध कैसे बनता है →",
    "Pearson r at optimal lag · matched months · current region":
        "इष्टतम अंतराल पर Pearson r · मेल खाते महीने · मौजूदा क्षेत्र",
    "Pearson r between indicator pairs at their optimal lag (|r| maximised over −12…+12 months, ≥ 30 matched months required; blank = insufficient overlap). SPI/SPEI at different accumulation scales are strongly correlated by construction — compare across families for propagation insight. Computed on matched months within the analysis period only.":
        "अपने इष्टतम अंतराल पर सूचक जोड़ियों के बीच Pearson r (|r| −12…+12 महीनों पर अधिकतम; ≥ 30 मेल खाते महीने ज़रूरी; खाली = अपर्याप्त ओवरलैप)। अलग-अलग संचयन पैमानों पर SPI/SPEI संरचना से ही प्रबल सहसंबद्ध हैं — प्रसार की अंतर्दृष्टि के लिए परिवारों के बीच तुलना करें। सिर्फ़ विश्लेषण अवधि के मेल खाते महीनों पर गणना।",
    "Optimal lag per district (only districts with |r| ≥ 0.40 and ≥ 60 matched months are coloured).":
        "हर ज़िले का इष्टतम अंतराल (सिर्फ़ वही ज़िले रंगीन जिनका |r| ≥ 0.40 और ≥ 60 मेल खाते महीने)।",
    "synchronous": "समकालिक",
    "Matched districts only · pairwise deletion of missing values":
        "सिर्फ़ मेल खाते ज़िले · अनुपलब्ध मानों का जोड़ीदार विलोपन",
    "Difference B−A": "अंतर B−A",
    "Bias (B−A)": "पक्षपात (B−A)",
    "n (matched)": "n (मेल खाते)",
    "Excluded (missing)": "बाहर (अनुपलब्ध)",
    "Pairwise-complete districts at the matched date only. Bias = mean(B−A); positive RMSE contributions are never hidden by imputation.":
        "सिर्फ़ मेल खाती तारीख़ पर जोड़ीदार-पूर्ण ज़िले। पक्षपात = औसत(B−A); अंतर्गमन से RMSE के कोई धनात्मक योगदान कभी नहीं छिपाए जाते।",
    "Not available in the current dataset": "मौजूदा डेटासेट में उपलब्ध नहीं",
    "Streamflow, groundwater, reservoir-storage and runoff observations are not part of the loaded dataset.":
        "नदी-प्रवाह, भूजल, जलाशय-भंडारण और अपवाह के प्रेक्षण लोड किए डेटासेट का हिस्सा नहीं हैं।",
    "Propagation from meteorological to hydrological drought therefore cannot be computed here and is not simulated. The soil-moisture anomaly (SMA) is a land-surface reanalysis proxy for the root zone — it is related to, but not a measurement of, hydrological drought.":
        "इसलिए मौसम-विज्ञानी से जल-विज्ञानी सूखे तक का प्रसार यहाँ गणना नहीं किया जा सकता और अनुकरण भी नहीं किया जाता। मिट्टी की नमी का विचलन (SMA) जड़ क्षेत्र के लिए एक भू-सतह पुनर्विश्लेषण प्रतिनिधि है — यह जल-विज्ञानी सूखे से संबंधित है, पर उसका मापन नहीं।",
    "To enable this section, add a river-discharge dataset (for example GRDC stations or a routed runoff product such as GloFAS reanalysis) as an additional indicator CSV in":
        "यह खंड चालू करने के लिए एक नदी-प्रवाह डेटासेट (जैसे GRDC स्टेशन या GloFAS पुनर्विश्लेषण जैसा रूटेड अपवाह प्रोडक्ट) अतिरिक्त सूचक CSV के रूप में इसमें जोड़ें",

    # ---- District profile ---------------------------------------------------
    "One district: the headline answer, all ten indicators for the selected month, its long-term trend, drought events and the era context — deep-linkable and never spliced.":
        "एक ज़िला: मुख्य जवाब, चुने महीने के सारे दस सूचक, उसकी दीर्घ प्रवृत्ति, सूखे की घटनाएँ और युग का संदर्भ — गहरा-लिंक योग्य और कभी नहीं जोड़ा गया।",
    "One district, labelled eras.": "एक ज़िला, चिह्नित युग।",
    "The headline and indicator strip read the Era-B Gridded Multi-Source Product (1981–2026) at the selected month; trend and events use the shared analysis period (1981–2026, all months). Era A (Atlas) and Era C (projections) are shown as context only and are never spliced into this record (R2).":
        "मुख्य उत्तर और सूचक पट्टी चुने महीने में युग-B ग्रिडेड बहु-स्रोत प्रोडक्ट (1981–2026) पढ़ते हैं; प्रवृत्ति और घटनाएँ साझा विश्लेषण अवधि (1981–2026, सभी महीने) इस्तेमाल करती हैं। युग A (एटलस) और युग C (प्रक्षेपण) सिर्फ़ संदर्भ में दिखते हैं और इस रिकॉर्ड में कभी नहीं जोड़े जाते (R2)।",
    "← Back to the record": "← रिकॉर्ड पर वापस",
    "Wet anomaly": "गीला विचलन",
    "Favourable conditions": "अनुकूल हालत",
    "Values are the same standardised indices as the maps (Era B, reference SPI/SPEI and SMA climatology 1981-2020; VCI 2000-present (per-calendar-month fitting; see methodology)). Click any indicator to make it the active indicator across the dashboard. Missing values are absent, never imputed (R10).":
        "मान वही मानकीकृत सूचकांक हैं जो नक्शों में हैं (युग B, संदर्भ SPI/SPEI और SMA जलवायु-विज्ञान 1981-2020; VCI 2000-वर्तमान (हर-कैलेंडर-महीना फ़िटिंग; मेथडोलॉजी देखें))। किसी भी सूचकांक पर क्लिक करके उसे पूरे डैशबोर्ड का सक्रिय सूचकांक बनाएँ। अनुपलब्ध मान अनुपस्थित रहते हैं, कभी अंतर्गमित नहीं (R10)।",
    "Sen slope": "Sen प्रवणता",
    "Valid years": "मान्य वर्ष",
    "Autocorrelation": "स्वसहसंबंध",
    "none significant": "कोई सार्थक नहीं",
    "Non-parametric Mann–Kendall test with tie-corrected variance and Sen slope (median pairwise slope, rank-based 90% CI). Hamed–Rao variance correction is applied when significant serial autocorrelation exists. Input: annual means over the shared analysis period; missing months are excluded, never imputed (R10).":
        "टाई-संशोधित वैरिएंस और Sen प्रवणता के साथ गैर-प्राचलिक Mann–Kendall जाँच (मध्यस्थ जोड़ीदार प्रवणता, रैंक-आधारित 90% अंतराल)। सार्थक स्वसहसंबंध होने पर Hamed–Rao वैरिएंस सुधार लागू होता है। इनपुट: साझा विश्लेषण अवधि के वार्षिक औसत; अनुपलब्ध महीने बाहर, कभी अंतर्गमित नहीं (R10)।",
    "Start": "शुरुआत",
    "Duration (mo)": "अवधि (महीने)",
    "Peak (z)": "चरम (z)",
    "Recovery (mo)": "वसूली (महीने)",
    "Edge": "किनारा",
    "labelled, never spliced": "चिह्नित, कभी नहीं जोड़े गए",
    "Open this district in the Record →": "इस ज़िले को रिकॉर्ड में खोलें →",
    ", bias =": ", पक्षपात =",
    "(SPEI-12).": "(SPEI-12)।",
    "Open the cross-validation panel →": "क्रॉस-वैलिडेशन पैनल खोलें →",
    "2015–2100, 8-model committed subset, SSP2-4.5 / SSP5-8.5. Simulations, never forecasts; never spliced with Era B.":
        "2015–2100, 8-मॉडल प्रतिबद्ध उपसमुच्चय, SSP2-4.5 / SSP5-8.5। अनुकरण, कभी पूर्वानुमान नहीं; युग B से कभी नहीं जोड़ा गया।",
    "Open this district in Projections →": "इस ज़िले को प्रक्षेपणों में खोलें →",
    "Eras are labelled and never spliced (R2). Era A and Era B are compared only over their 1981–2014 overlap (register D6); the seam SD is a measured historical disagreement, not a projection confidence interval (X7).":
        "युग चिह्नित हैं और कभी नहीं जोड़े गए (R2)। युग A और युग B की तुलना सिर्फ़ उनके 1981–2014 ओवरलैप पर होती है (रजिस्टर D6); सीम SD एक मापा हुआ ऐतिहासिक मतभेद है, कोई प्रक्षेपण विश्वास अंतराल नहीं (X7)।",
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
