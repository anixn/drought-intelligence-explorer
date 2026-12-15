# -*- coding: utf-8 -*-
"""One-off tracker edit (session 111): correct row 109 and append row 111."""
import io

PATH = "PROGRESS.md"

CORRECTION = (" **(Correction, row 111: this commit actually shipped 485 text "
              "keys - the row-109 negative test restored hi.json from HEAD "
              "after the batches, so the 271 added keys were never committed. "
              "Row 111 re-ran the four batch scripts and restored them; the "
              "residuals measured above were real at measurement time.)**")

ROW = (
    "| 111 | 2026-12-15 | **Owner request: inline the insight-card arrow and "
    "cut the card height; add the contact e-mail to the footer; adopt the "
    "2026-12-15 external review cautiously.** (a) INSIGHT CARD: the General-only "
    "flashcard was a flex row with `align-items:flex-start` and a 40 px "
    "`min-height` on the fact, so the 30 px arrow sat visually below the one-line "
    "text and the card reserved 66 px. Now `align-items:center`, no reserved "
    "min-height, 8 px padding (66 -> 48 px measured), arrow midpoint == text "
    "midpoint on every rotated fact; the <=640 px block keeps the wrapped kicker "
    "row. (b) FOOTER CONTACT: Contact / deshmukh.acad@gmail.com mailto line in the "
    "about column, plus Source Code (GitHub) and ORCID iD links in \"More from "
    "Ankit Deshmukh\"; 11 px sentence-case label (no new 9.5 px uppercase "
    "micro-text), accent-ink link, wraps rather than widening the column. Hindi "
    "keys added (+2 -> 755 text keys); e-mail and ORCID allow-listed in "
    "`auditCoverage`. (c) FATAL SCREEN (review 1.2, verified defect): `fetchText` "
    "records the failing URL/status and whether it was a remote-snapshot request; "
    "the boot error now quotes it, explains the CORS/snapshot cause when it "
    "applies, and offers a collapsed Diagnostics block (build, snapshot, data "
    "base, UA) with Copy diagnostics. Verified by temporarily renaming "
    "metadata.json: the screen names `http://localhost:8123/data/metadata.json "
    "(HTTP 404)`, the diagnostics block renders, console clean; file restored "
    "immediately. (d) LOCAL DEV (review 1.1): localhost/127.0.0.1/0.0.0.0/[::1]/*.local "
    "now ignore the R2 base and read the committed same-origin data - matching "
    "the loader's own documented intent; verified boot with `dataBase=null`, "
    "era-B CSVs/metadata ending 2026-09, Engine Lab returning 92 rows from the "
    "committed parquet over HTTP range. NOTE: the review's \"dead app\" claim did "
    "not reproduce here (R2 answered the localhost fetch), so this is "
    "robustness, not a fix for a confirmed failure. (e) LINK PREVIEWS (review "
    "3.1, partly): og:*/twitter:* tags with a new static 1200x630 "
    "`assets/images/social-card.png` rendered by `scripts/make_social_card.py` "
    "(paper + clay rule, wordmark, indicator families, URL; no dates or "
    "statistics that a release could stale). JSON-LD Dataset deliberately "
    "deferred: a static block would restate a movable era span and could "
    "overstate licensing - it should be generated from metadata.json in a later "
    "task. (f) REVIEW ITEMS FOUND WRONG / DEFERRED: 3.3 (PNG provenance stamp) is "
    "already implemented - `exportPNG()` appends a caption strip with title, "
    "citation, methodology and generation date; 2.2 (report-a-data-problem), 3.2 "
    "(share menu), 3.4 (district finder), 2.3 (micro-survey), 2.4 (release "
    "notify) deferred as feature work, not defects; Part 4 items stay scheduled. "
    "(g) DICTIONARY REPAIR: the row-109 negative test had been restored from HEAD "
    "after the batch additions, so commit c0a6dac actually shipped 485 text keys; "
    "re-ran `add_hi_batch1..4.py` (+268 keys) and re-applied the symbol-free bin "
    "labels - 755 text keys now, measured residuals back to overview 2 / events 2 "
    "/ historical 3 / atlas 4 / crossval 5 / propagation 8 / summary 9 / engine "
    "10 / district 13 / projections 57. | `assets/css/style.css` (insight card, "
    "boot diagnostics, footer contact), `assets/js/app.js` (fatal diagnostics), "
    "`assets/js/data-loader.js` (lastRequestError, localhost guard), "
    "`assets/js/i18n.js` (contact allow-list), `assets/i18n/hi.json` (restored "
    "+2), `index.html` (meta, footer, token 2026-12-15a), `tour.html` (token), "
    "`assets/images/social-card.png` + `scripts/make_social_card.py`, "
    "`scripts/add_hi_contact.py`, `PROGRESS.md` | Browser-verified in General and "
    "Scientific: card 48 px with the arrow aligned across 7 rotated facts, 0 "
    "console errors, footer renders in Hindi; fatal screen exercised with a "
    "renamed metadata.json and restored; local boot same-origin including an "
    "Engine Lab query; `i18n_audit --check` PASS, `consistency_check --check` PASS "
    "(991 facts), `regression_check` PASS (735), `build_status --check` PASS, "
    "`data-pipeline/selftest.py` PASS. | Owner: review the social card "
    "(regenerate with `python scripts/make_social_card.py` if the wording should "
    "change), confirm the footer contact placement, and decide on JSON-LD Dataset "
    "plus the deferred contact/adoption features (issue template, share menu, "
    "district finder). The Hindi beta sign-off is still open. |"
)

with io.open(PATH, encoding="utf-8") as f:
    lines = f.read().split("\n")

out = []
done_109 = False
done_111 = False
for line in lines:
    if line.startswith("| 109 |") and not done_109:
        assert line.endswith(" |")
        line = line[:-2] + CORRECTION + " |"
        done_109 = True
    out.append(line)
    if line.startswith("| 110 |") and not done_111:
        out.append(ROW)
        done_111 = True

assert done_109 and done_111, (done_109, done_111)

with io.open(PATH, "w", encoding="utf-8", newline="\n") as f:
    f.write("\n".join(out))

print("row 109 corrected, row 111 added")
