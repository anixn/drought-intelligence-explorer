# -*- coding: utf-8 -*-
"""Session 113 — prune the methodology-prose keys (Owner decision, row 112/113).

D30 fixes the contract: the Documentation & Resources centre and in-view
methodology prose (panel notes, table-help sentences, chart footnotes, era
banners) stay English. A Hindi key for such a sentence is unreachable the
moment the English sentence is edited — and all sixteen here were: the live
notes were rewritten (a dash, a clause, a figure), so the exact-string lookup
can never fire again.

Each key was verified dead twice:
  * runtime — Hindi active, all eleven routes, every <details> opened: the key
    never appears as a rendered original, and
  * static  — scripts/i18n_deadkeys.py finds no occurrence in index.html,
    tour.html, assets/js/*.js or data/*.json.

The six keys kept below are live but invisible to a static search, because the
code composes them at runtime (`['observed','projections'].join(', ')`, a chart
axis label built from the indicator name, `'Switch to ' + next + ' view'`).
Runtime enumeration is the authority for them; deleting them would remove a
translation that actually renders.

Anything the report flags that is neither live nor in the prose list aborts the
run, so a newly dead key cannot slip through and a live key cannot be pruned.
"""
import importlib.util
import io
import json

PATH = "assets/i18n/hi.json"

# Live at runtime, invisible to the static search (verified in the browser).
ALIVE = [
    "observed, projections",
    "observed, atlas, projections",
    "(share in drought)",
    "Sen's slope (per year)",
    "valid years (n)",
    "McKee classes — SPEI-1 (monthly) (z)",
    "Switch to Scientific view",
]

# The dead prose, by unique prefix (the keys are long; prefixes are asserted
# unique so a typo cannot silently match the wrong sentence).
PROSE = [
    "with the Era-B Gridded Multi-Source Product",
    "Non-parametric Mann-Kendall test with tie-corrected",
    "Event count sensitivity to the minimum-duration",
    ". SPEI at 1-, 4- and 12-month scales",
    "· Record (Era B) · 1981–2026",
    "Positive lag: SPEI-3 responds after SPI-3",
    "The headline and indicator strip read the Era-B",
    "Values are the same standardised indices as the maps",
    "Non-parametric Mann–Kendall test with tie-corrected",
    "(never the median alone, X2",
    "→ late century (2081–2100) ensemble median",
    "Share of the 8-model committed subset",
    "Hargreaves-Samani (1985)",
    "Resolved against the committed catalog",
    ". Months rendered, not imputed.",
    "Composite = weighted mean of 8 min–max-normalised",
]

spec = importlib.util.spec_from_file_location("dk", "scripts/i18n_deadkeys.py")
dk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dk)
src = dk.corpus()

data = json.load(io.open(PATH, encoding="utf-8"))
text = data["text"]

reported = []
for sec in ("text", "attrs", "html"):
    for k in data.get(sec, {}):
        probe = " ".join(k.split())
        if k not in src and probe not in src:
            reported.append((sec, k))


def prefix_of(k):
    hits = [p for p in PROSE if k.startswith(p)]
    assert len(hits) <= 1, "ambiguous prefix for %r: %r" % (k, hits)
    return hits[0] if hits else None


plan, unknown = [], []
for sec, k in reported:
    if k in ALIVE:
        continue
    p = prefix_of(k)
    if not p:
        unknown.append((sec, k))
    else:
        plan.append((sec, k, p))

assert not unknown, "report flags keys this script does not know:\n  " + "\n  ".join(
    repr(k) for _, k in unknown)
assert len(plan) == len(PROSE), "expected %d prose keys, matched %d" % (len(PROSE), len(plan))

removed = 0
for sec, k, p in plan:
    if sec != "text":
        raise SystemExit("unexpected section %r for %r" % (sec, k))
    del text[k]
    removed += 1

io.open(PATH, "w", encoding="utf-8", newline="\n").write(
    json.dumps(data, ensure_ascii=False, indent=2) + "\n"
)

print("report: %d keys | alive: %d | prose pruned: %d" %
      (len(reported), len(ALIVE), removed))
print("text keys now:", len(text), "| attrs:", len(data["attrs"]),
      "| html:", len(data["html"]))
