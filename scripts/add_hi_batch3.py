# -*- coding: utf-8 -*-
"""One-off helper (session 110): Hindi batch 3 — Cross-validation + Drought
to 2100 static prose. Run:  python scripts/add_hi_batch3.py
"""
import json
import io

PATH = "assets/i18n/hi.json"

T = {
    # ---- Cross-validation ---------------------------------------------------
    "Two independent records over the same 1981–2014 window, compared — never merged into one series.":
        "एक ही 1981–2014 खिड़की पर दो स्वतंत्र रिकॉर्ड, तुलना — कभी एक शृंखला में नहीं जोड़े गए।",
    "Two independent records, compared — not merged.":
        "दो स्वतंत्र रिकॉर्ड, तुलना — विलय नहीं।",
    "expected and is the content": "अपेक्षित है और यही तो सामग्री है",
    ". The panel covers": "। यह पैनल देखता है",
    "(register D6, the GCM-native comparison window); the full 1981–2025 overlap is a sensitivity variant, not part of this build. Nothing is spliced into one series (R2).":
        "(रजिस्टर D6, GCM-मूल तुलना खिड़की); पूरा 1981–2025 ओवरलैप संवेदनशीलता रूपांतर है, इस बिल्ड का हिस्सा नहीं। कुछ भी एक शृंखला में नहीं जोड़ा जाता (R2)।",
    "Map statistic": "नक्शा आँकड़ा",
    "Download": "डाउनलोड",
    "every figure carries its sample size": "हर आँकड़े के साथ उसका नमूना आकार है",
    "Districts compared": "तुलना किए गए ज़िले",
    "Matched district-months": "मेल खाते ज़िला-महीने",
    "Median r (unweighted)": "मध्यिका r (अभारित)",
    "Area-weighted bias": "क्षेत्र-भारित पक्षपात",
    "Median RMSD": "मध्यिका RMSD",
    "Area-weighted drought-state agreement": "क्षेत्र-भारित सूखा-स्थिति सहमति",
    "Area-weighted within-one-class": "क्षेत्र-भारित एक-वर्ग-के-भीतर",
    "Area-weighted both-drought": "क्षेत्र-भारित दोनों-सूखा",
    "Mean difference Era B − Era A per district, 1981–2014 (z units)":
        "हर ज़िले का औसत अंतर युग B − युग A, 1981–2014 (z इकाइयाँ)",
    "≤ −0.5 z (Era B much drier)": "≤ −0.5 z (युग B बहुत सूखा)",
    "−0.2 to +0.2 z (little bias)": "−0.2 से +0.2 z (कम पक्षपात)",
    "> +0.5 z (Era B much wetter)": "> +0.5 z (युग B बहुत गीला)",
    "area-weighted national series, 1981–2014": "क्षेत्र-भारित राष्ट्रीय शृंखला, 1981–2014",
    "n months": "n महीने",
    "Bias (z)": "पक्षपात (z)",
    "Seam SD (z)": "सीम SD (z)",
    "State agree": "स्थिति सहमत",
    "Exact class": "सटीक वर्ग",
    "Within one": "एक के भीतर",
    "Disagreement is expected and is the content.":
        "मतभेद अपेक्षित है और यही तो सामग्री है।",
    "The two records use different precipitation and PET chains and are standardised against their own fitting baselines, so a systematic offset is a property of the inputs, not an error in either record.":
        "दोनों रिकॉर्ड अलग वर्षा और PET शृंखलाएँ इस्तेमाल करते हैं और अपने-अपने फ़िटिंग आधारों पर मानकीकृत हैं, इसलिए कोई नियमित अंतर इनपुटों का गुण है, किसी रिकॉर्ड की त्रुटि नहीं।",
    "Compared, never merged": "तुलना, कभी विलय नहीं",
    "(R2): no district-month is averaged into a single \"consensus\" value, and the overlap is never spliced into the 1981–2025 record.":
        "(R2): कोई ज़िला-महीना एक \"सहमति\" मान में नहीं जोड़ा जाता, और ओवरलैप कभी 1981–2025 रिकॉर्ड में नहीं मिलाया जाता।",
    "Missing stays missing": "अनुपलब्ध अनुपलब्ध ही रहता है",
    "(R10): a district-month present in only one era is absent from every metric; the six island districts with no Atlas grid cells stay grey.":
        "(R10): सिर्फ़ एक युग में मौजूद ज़िला-महीना हर मीट्रिक से बाहर रहता है; जिन छह द्वीप ज़िलों में एटलस ग्रिड सेल नहीं वे स्लेटी रहते हैं।",
    "Correlation is not agreement": "सहसंबंध सहमति नहीं है",
    "(R9): r measures co-movement only. Read it with the bias map; a district can track closely and still sit half a class away.":
        "(R9): r सिर्फ़ साथ-साथ चलना मापता है। इसे पक्षपात नक्शे के साथ पढ़ें; कोई ज़िला करीब चलते हुए भी आधे वर्ग दूर बैठा हो सकता है।",
    ": 1981–2014 (register D6, the GCM-native comparison window). The full 1981–2025 overlap is a sensitivity variant and is not part of this build.":
        ": 1981–2014 (रजिस्टर D6, GCM-मूल तुलना खिड़की)। पूरा 1981–2025 ओवरलैप संवेदनशीलता रूपांतर है और इस बिल्ड का हिस्सा नहीं।",

    # ---- Drought to 2100 ------------------------------------------------------
    "How drought changes from the Era-B 1981–2014 baseline to the model windows — simulations, never forecasts.":
        "युग-B के 1981–2014 आधार से मॉडल खिड़कियों तक सूखा कैसे बदलता है — अनुकरण, कभी पूर्वानुमान नहीं।",
    "Drought change, honestly framed.": "सूखा परिवर्तन, ईमानदार ढाँचे में।",
    "Future values are": "भविष्य के मान",
    "simulations, not forecasts": "अनुकरण हैं, पूर्वानुमान नहीं",
    "Era-B Gridded Multi-Source Product 1981–2014 record":
        "युग-B ग्रिडेड बहु-स्रोत प्रोडक्ट 1981–2014 रिकॉर्ड",
    "(34 years; register D6). The two eras are": "(34 साल; रजिस्टर D6)। दोनों युग",
    "never spliced": "कभी नहीं जोड़े गए",
    "— each side is computed separately and only their difference is shown. Every map pairs the median-based change with the":
        "— दोनों ओर अलग-अलग गणना होती है और सिर्फ़ उनका अंतर दिखता है। हर नक्शा माध्य-आधारित परिवर्तन के साथ इसे जोड़ता है:",
    "share of models agreeing on drying": "सूखे पर सहमत मॉडलों का हिस्सा",
    "(never the median alone, X2; agreement window 2081-2100, base 1981-2014).":
        "(कभी अकेला माध्य नहीं, X2; सहमति खिड़की 2081-2100, आधार 1981-2014)।",
    "validated Era C products · Era-B 1981–2014 baseline (D6)":
        "सत्यापित युग C प्रोडक्ट · युग-B 1981–2014 आधार (D6)",
    "Indicator & timescale": "सूचकांक और समय-पैमाना",
    "Future window": "भविष्य खिड़की",
    "National (area-weighted, LAEA):": "राष्ट्रीय (क्षेत्र-भारित, LAEA):",
    "share of months in moderate-or-worse drought — Era-B 1981–2014 baseline":
        "मध्यम-या-बदतर सूखे में महीनों का हिस्सा — युग-B 1981–2014 आधार",
    "→ late century (2081–2100) ensemble median": "→ सदी का अंत (2081–2100) समुच्चय माध्य",
    "Share of the 8-model committed subset whose 2081-2100 mean is drier than their own 1981–2014 base":
        "उस 8-मॉडल प्रतिबद्ध उपसमुच्चय का हिस्सा जिनका 2081-2100 औसत उनके अपने 1981–2014 आधार से सूखा है",
    "0 % of models drier": "0 % मॉडल सूखे",
    "1–25 % of models drier": "1–25 % मॉडल सूखे",
    "26–50 % of models drier": "26–50 % मॉडल सूखे",
    "51–75 % of models drier": "51–75 % मॉडल सूखे",
    "76–100 % of models drier": "76–100 % मॉडल सूखे",
    "Timeline year": "टाइमलाइन वर्ष",
    "Decade mean index ·": "दशक औसत सूचकांक ·",
    "drier than the models' reference climatology ·": "मॉडलों के संदर्भ जलवायु-विज्ञान से सूखा ·",
    "wetter": "गीला",
    "Why not the drought-month share:": "सूखा-महीना हिस्सा क्यों नहीं:",
    "Districts (n)": "ज़िले (n)",
    "Baseline drought-month share": "आधार सूखा-महीना हिस्सा",
    "Future window share": "भविष्य खिड़की हिस्सा",
    "Change (pp)": "परिवर्तन (pp)",
    "Models agreeing drier (of n)": "सूखे पर सहमत मॉडल (n में से)",
    "Projections are simulations, not forecasts": "प्रक्षेपण अनुकरण हैं, पूर्वानुमान नहीं",
    "(Era C, QDM-bias-corrected CMIP6, 8-model committed subset): no model reproduces the actual weather of any future year.":
        "(युग C, QDM-पक्षपात-संशोधित CMIP6, 8-मॉडल प्रतिबद्ध उपसमुच्चय): कोई मॉडल किसी भविष्य साल की असली मौसम-स्थिति दोहराता नहीं।",
    "The comparison baseline is the Era-B Gridded Multi-Source Product 1981–2014 record":
        "तुलना का आधार युग-B ग्रिडेड बहु-स्रोत प्रोडक्ट 1981–2014 रिकॉर्ड है",
    "(34 years) — window per register D6; the future windows are 15–20 years, and every statistic reports its sample size.":
        "(34 साल) — खिड़की रजिस्टर D6 के अनुसार; भविष्य खिड़कियाँ 15–20 साल हैं, और हर आँकड़ा अपना नमूना आकार बताता है।",
    "The map defaults to model agreement (X2)": "नक्शा मॉडल सहमति पर डिफ़ॉल्ट है (X2)",
    ": the share of the 8-model subset drier than their own 1981–2014 base. The median-based change metrics are one click away and labelled — the ensemble median concentrates, so it is never read alone.":
        ": 8-मॉडल उपसमुच्चय का वह हिस्सा जो अपने 1981–2014 आधार से सूखा है। माध्य-आधारित परिवर्तन मीट्रिक एक क्लिक दूर हैं और लेबल किए गए — समुच्चय माध्य केंद्रित होता है, इसलिए इसे कभी अकेला नहीं पढ़ा जाता।",
    "Event statistics are median-based": "घटना आँकड़े माध्य-आधारित हैं",
    "where shown: runs of the ensemble-median series ≤ −1.0 with the frozen events machinery (min 3 months, censoring flagged); spread across models is shown by the agreement statistic, never hidden.":
        "जहाँ दिखे: समुच्चय-माध्य शृंखला के ≤ −1.0 रन, फ़्रोज़न घटना तंत्र के साथ (न्यूनतम 3 महीने, सेंसरिंग चिह्नित); मॉडलों में फैलाव सहमति आँकड़े से दिखता है, कभी छिपाया नहीं जाता।",
    "Historical seam uncertainty (X7):": "ऐतिहासिक सीम अनिश्चितता (X7):",
    "the two historical records disagree by a median": "दोनों ऐतिहासिक रिकॉर्ड मध्यिका से मतभेद करते हैं",
    "z per district (1 SD of Era A − Era B SPEI-12 over 1981–2014,":
        "z प्रति ज़िला (1981–2014 में युग A − युग B SPEI-12 का 1 SD,",
    "districts). This is a measured disagreement between the records, not a projection confidence interval; per-district values are in the projection SPEI-12 tooltips and the cross-validation table.":
        "ज़िले)। यह रिकॉर्डों के बीच एक मापा हुआ मतभेद है, कोई प्रक्षेपण विश्वास अंतराल नहीं; हर ज़िले के मान प्रक्षेपण SPEI-12 टूलटिप्स और क्रॉस-वैलिडेशन तालिका में हैं।",
    "PET seam:": "PET सीम:",
    "How these numbers are made:": "ये आँकड़े कैसे बनते हैं:",
    "Era-C chain": "युग-C शृंखला",
    "event rule": "घटना नियम",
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
