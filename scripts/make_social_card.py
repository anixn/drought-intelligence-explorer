# -*- coding: utf-8 -*-
"""Render the static social card (Open Graph / Twitter) for the explorer.

Run:  python scripts/make_social_card.py
Writes assets/images/social-card.png (1200 x 630), the size WhatsApp, X and
LinkedIn expect. The card is typographic on the site's own paper and clay so a
pasted link still looks like the platform; it states the product and the four
indicator families only — no dates, no statistics that a release could stale.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "images" / "social-card.png"

W, H = 1200, 630
PAPER = (251, 247, 238)
INK = (33, 28, 21)
INK_SOFT = (74, 65, 50)
CLAY = (107, 43, 31)
FAINT = (110, 98, 80)
HAIR = (225, 215, 195)

GEORGIA_BOLD = r"C:\Windows\Fonts\georgiab.ttf"
GEORGIA = r"C:\Windows\Fonts\georgia.ttf"
SANS = r"C:\Windows\Fonts\segoeui.ttf"
SANS_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
SANS_SEMI = r"C:\Windows\Fonts\seguisb.ttf"


def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.load_default(size)


img = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(img)

# Clay rule across the top (the site's own header wash), and a hairline base.
d.rectangle([0, 0, W, 12], fill=CLAY)
d.rectangle([0, H - 6, W, H], fill=HAIR)

pad = 84

# Word mark lockup: one line, English proper noun (never translated in-product).
d.text((pad, 84), "Drought Intelligence Explorer", font=font(GEORGIA_BOLD, 64), fill=INK)
d.text((pad, 170), "India · Hydroclimatic Analytics", font=font(SANS_SEMI, 28), fill=CLAY)

d.rectangle([pad, 236, pad + 96, 240], fill=CLAY)

body = [
    "District-level drought indicators for India — SPI, SPEI,",
    "soil-moisture anomaly and vegetation condition — with",
    "events, trends, propagation, IMD validation and CMIP6",
    "projection ensembles, presented as labelled eras.",
]
y = 286
for line in body:
    d.text((pad, y), line, font=font(SANS, 30), fill=INK_SOFT)
    y += 48

# Footer: the address that the image should always advertise, and the licence
# of the code (the underlying source datasets carry their own licences).
d.text((pad, 534), "drought.ankitdeshmukh.com", font=font(SANS_BOLD, 26), fill=CLAY)
d.text((pad, 574), "Open research platform · code MIT · data sources cited in the app",
       font=font(SANS, 20), fill=FAINT)

OUT.parent.mkdir(parents=True, exist_ok=True)
img.save(OUT, "PNG", optimize=True)
print("wrote", OUT.relative_to(ROOT), img.size)
