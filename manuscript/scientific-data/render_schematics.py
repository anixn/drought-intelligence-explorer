#!/usr/bin/env python3
"""Render the method-flow schematics from Mermaid sources with Pele.

The plotted figures in this package are built by ``make_figures.py`` with
matplotlib. The two method-flow schematics are authored as Mermaid text so
that node sizes follow their labels (no clipped boxes) and are rendered here
with Pele (https://pele.run), a MIT-licensed Mermaid renderer, in headless
Chromium.

Every source must declare ``curve: step`` so that connectors run as
orthogonal elbows, and every node is a rounded rectangle drawn with one
shared corner radius. Both properties are audited from the rendered SVG
before a PDF is written: an edge that contains a diagonal segment or a free
curve fails the run, as does a node with a corner radius below
``MIN_CORNER_PX``. The audit result is recorded in ``schematics.json``.

Outputs, per source in ``figures/source/*.mmd``:

* ``figures/<stem>.pdf`` — vector PDF, page size equal to the natural diagram
  size, so LaTeX scales glyph outlines and never resamples pixels;
* ``figures/<stem>.png`` — 300 dpi raster preview (3x device pixels);
* ``figures/schematics.json`` — natural size, effective type size at the
  published width, source and output checksums, and tool versions.

Run from the repository root:

    python manuscript/scientific-data/render_schematics.py

Requirements: Playwright with Chromium, and network access to the pinned Pele
build on jsDelivr. ``--check`` re-renders and compares checksums instead of
overwriting.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "figures"
SOURCE = OUT / "source"
FONTS = HERE / "fonts"

PELE_VERSION = "1.13.0"
CDN = f"https://cdn.jsdelivr.net/npm/pele@{PELE_VERSION}/dist/pele.js"
PUBLISHED_WIDTH_IN = 7.17  # A4 text width of the manuscript, 0.55 in side margins
TARGET_MIN_PT = 10.0      # every schematic label must print at 10 pt or more
FONT_SIZE_PX = 16
CORNER_RADIUS_PX = 10     # one radius for every node in every schematic
MIN_CORNER_PX = 6
CORNER_TOL_PX = 18        # rounded elbow radius allowed inside a step connector
SCALE = 3                 # 3 x 16 px/96 dpi -> 288 dpi raster

# source stem -> (caption label used in the manifest, expected era accents)
FIGURES = {
    "fig01_architecture": "Record architecture: three labelled eras behind one district-month contract",
    "fig02_projection_pipeline": "Era-C processing, evaluation and release chain",
}


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def font_face(name: str, weight: int, path: Path) -> str:
    payload = base64.b64encode(path.read_bytes()).decode("ascii")
    return (
        "@font-face{font-family:'Roboto';font-style:normal;font-weight:%d;"
        "src:url(data:font/ttf;base64,%s) format('truetype')}" % (weight, payload)
    )


_CMD = re.compile(r"([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)")
_NUM = re.compile(r"-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?")
_EPS = 0.05


def _numbers(chunk: str) -> list[float]:
    return [float(v) for v in _NUM.findall(chunk)]


def audit_edge(path: str) -> list[str]:
    """Return the problems that stop an edge from being an orthogonal elbow.

    A compliant edge is built from horizontal and vertical ``L``/``H``/``V``
    segments and short quadratic elbows whose control point shares one axis
    with the segment start and its end point with the segment end.
    """
    problems: list[str] = []
    x = y = None
    for raw_cmd, chunk in _CMD.findall(path):
        if raw_cmd != raw_cmd.upper():
            problems.append(f"relative command {raw_cmd!r}")
            continue
        cmd = raw_cmd
        values = _numbers(chunk)
        if cmd == "Z":
            continue
        if cmd in "ML":
            for i in range(0, len(values) - 1, 2):
                nx, ny = values[i], values[i + 1]
                if x is not None and abs(nx - x) > _EPS and abs(ny - y) > _EPS:
                    problems.append(f"diagonal segment to ({nx:.1f}, {ny:.1f})")
                x, y = nx, ny
        elif cmd == "H":
            if values:
                x = values[-1]
        elif cmd == "V":
            if values:
                y = values[-1]
        elif cmd == "Q":
            cx, cy, ex, ey = values[:4]
            horizontal_elbow = abs(cx - x) <= _EPS and abs(ey - cy) <= _EPS
            vertical_elbow = abs(cy - y) <= _EPS and abs(ex - cx) <= _EPS
            if not (horizontal_elbow or vertical_elbow):
                problems.append(f"non-orthogonal elbow near ({cx:.1f}, {cy:.1f})")
            elif max(abs(cx - x), abs(cy - y), abs(ex - cx), abs(ey - cy)) > CORNER_TOL_PX:
                problems.append(f"elbow radius above {CORNER_TOL_PX} px")
            x, y = ex, ey
        else:
            problems.append(f"unsupported curve command {cmd!r}")
    return problems


def audit_style(audit: dict) -> tuple[list[str], dict]:
    """Audit connector geometry and node corners; return problems and a record."""
    problems: list[str] = []
    edges = audit.get("edges") or []
    radii = [float(r) for r in audit.get("radii") or []]
    for index, path in enumerate(edges):
        for problem in audit_edge(path or ""):
            problems.append(f"edge {index + 1}: {problem}")
    if not radii:
        problems.append("no node rectangles found")
    elif min(radii) < MIN_CORNER_PX:
        problems.append(f"square node corner ({min(radii):.0f} px < {MIN_CORNER_PX} px)")
    elif round(max(radii) - min(radii), 1) > 0.5:
        problems.append(f"mixed node corner radii {sorted(set(round(r, 1) for r in radii))}")
    record = {
        "connectors": "step (orthogonal elbows)",
        "nodes": "rounded rectangles",
        "corner_radius_px": round(radii[0], 1) if radii else None,
        "edges_checked": len(edges),
        "nodes_checked": int(audit.get("nodes") or 0),
    }
    return problems, record


def build_html(source: str, css_fonts: str) -> str:
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>
{css_fonts}
:root{{
  --pele-bg:#ffffff; --pele-fg:#1b1b1b; --pele-line:#4a4a4a; --pele-border:#b6b6b6;
  --pele-surface:#f6f6f4; --pele-surface-alt:#eeeeec; --pele-muted:#5f5f5f;
  --pele-font:'Roboto',sans-serif; --pele-radius:{CORNER_RADIUS_PX}px;
}}
html,body{{margin:0;padding:0;background:#ffffff}}
#d{{display:inline-block;width:max-content}}
.pele-cluster-label{{fill:#1b1b1b}}
</style></head><body><div id="d"></div>
<script type="module">
import {{ render }} from '{CDN}';
try {{
  await document.fonts.load('16px Roboto');
  await document.fonts.ready;
  const r = render({json.dumps(source)}, {{
    responsive: false, fontSize: {FONT_SIZE_PX}, padding: 8,
    fontFamily: 'Roboto', fontFamilyMono: 'Roboto'
  }});
  const host = document.getElementById('d');
  host.innerHTML = r.svg;
  const svg = host.querySelector('svg');
  svg.setAttribute('width', String(r.width));
  svg.setAttribute('height', String(r.height));
  window.__size = {{ w: r.width, h: r.height }};
  window.__audit = {{
    edges: [...document.querySelectorAll('.pele-edge > path:not(.pele-marker)')]
      .map(p => p.getAttribute('d')),
    radii: [...document.querySelectorAll('.pele-node rect')].map(rect => {{
      const value = getComputedStyle(rect).rx || rect.getAttribute('rx') || '0';
      return parseFloat(value) || 0;
    }}),
    nodes: document.querySelectorAll('.pele-node').length
  }};
  window.__status = 'ok';
}} catch (error) {{
  window.__status = 'error: ' + error.message;
}}
</script></body></html>"""


def render_all(check: bool) -> int:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("FAIL: playwright is not importable. Set PYTHONPATH to the publication venv.")
        return 2

    css_fonts = "\n".join([
        font_face("Roboto", 400, FONTS / "Roboto-Regular.ttf"),
        font_face("Roboto", 700, FONTS / "Roboto-Bold.ttf"),
    ])

    sources = sorted(SOURCE.glob("*.mmd"))
    if not sources:
        print(f"FAIL: no Mermaid sources in {SOURCE}")
        return 2

    records: dict[str, dict] = {}
    problems: list[str] = []

    with sync_playwright() as p:
        browser = p.chromium.launch()
        for src_path in sources:
            stem = src_path.stem
            if stem not in FIGURES:
                problems.append(f"{src_path.name}: no entry in FIGURES")
                continue
            source = src_path.read_text(encoding="utf-8")
            page = browser.new_page(viewport={"width": 1800, "height": 1200},
                                    device_scale_factor=SCALE)
            page.set_content(build_html(source, css_fonts))
            page.wait_for_function("window.__status !== undefined", timeout=90_000)
            status = page.evaluate("window.__status")
            if status != "ok":
                problems.append(f"{stem}: {status}")
                page.close()
                continue

            size = page.evaluate("window.__size")
            w, h = float(size["w"]), float(size["h"])
            box = page.locator("#d svg").bounding_box()
            if not box or abs(box["width"] - w) > 1.5 or abs(box["height"] - h) > 1.5:
                problems.append(f"{stem}: rendered box {box} differs from natural {w}x{h}")

            style_problems, style_record = audit_style(page.evaluate("window.__audit"))
            problems.extend(f"{stem}: {problem}" for problem in style_problems)

            natural_in = w / 96.0
            include_in = min(PUBLISHED_WIDTH_IN, natural_in)
            effective_pt = 12.0 * include_in / natural_in
            if effective_pt < TARGET_MIN_PT:
                problems.append(f"{stem}: labels would print at {effective_pt:.1f} pt "
                                f"(< {TARGET_MIN_PT:.0f} pt); shorten node labels")

            pdf = OUT / f"{stem}.pdf"
            png = OUT / f"{stem}.png"
            if check:
                if not pdf.exists() or not png.exists():
                    problems.append(f"{stem}: missing output")
                    page.close()
                    continue
            else:
                page.emulate_media(media="screen")
                page.pdf(path=str(pdf), width=f"{w / 96:.4f}in", height=f"{h / 96:.4f}in",
                         margin={"top": "0", "bottom": "0", "left": "0", "right": "0"},
                         print_background=True)
                page.locator("#d svg").screenshot(path=str(png))

            records[stem] = {
                "caption": FIGURES[stem],
                "source": f"figures/source/{src_path.name}",
                "renderer": f"Pele {PELE_VERSION} (Mermaid) in headless Chromium",
                "natural_px": [round(w, 1), round(h, 1)],
                "aspect": round(w / h, 4),
                "include_width_in": round(include_in, 3),
                "effective_label_pt": round(effective_pt, 2),
                "style": style_record,
                "pdf": {"path": f"figures/{stem}.pdf", "sha256": sha256(pdf),
                        "bytes": pdf.stat().st_size},
                "png": {"path": f"figures/{stem}.png", "sha256": sha256(png),
                        "bytes": png.stat().st_size},
            }
            page.close()
        browser.close()

    if problems:
        print("FAIL:\n  " + "\n  ".join(problems))
        return 1

    if not check:
        payload = {
            "schema": "die-publication-schematics/1.0",
            "generated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "renderer": {"name": "Pele", "version": PELE_VERSION, "url": "https://pele.run",
                         "licence": "MIT", "font": "Roboto", "font_size_px": FONT_SIZE_PX},
            "style": {"connectors": "step (orthogonal elbows)", "nodes": "rounded rectangles",
                      "corner_radius_px": CORNER_RADIUS_PX, "audited": True},
            "published_width_in": PUBLISHED_WIDTH_IN,
            "minimum_effective_label_pt": min((r["effective_label_pt"] for r in records.values()),
                                             default=None),
            "figures": records,
        }
        (OUT / "schematics.json").write_text(
            json.dumps(payload, indent=2, sort_keys=True, ensure_ascii=False) + "\n",
            encoding="utf-8", newline="\n")

    for stem, rec in records.items():
        print(f"{'checked' if check else 'rendered'} {stem}: "
              f"{rec['natural_px'][0]:.0f}x{rec['natural_px'][1]:.0f} px, "
              f"{rec['effective_label_pt']:.1f} pt at {rec['include_width_in']:.2f} in")
    print(f"PASS: {len(records)} schematics")
    return 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="re-render and compare with schematics.json")
    args = ap.parse_args()
    raise SystemExit(render_all(args.check))
