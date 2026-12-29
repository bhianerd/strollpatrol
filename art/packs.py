"""Build the four trail pack wrappers in web/art from art/pack-sources.

1. Pinecone Parade and Lantern Legends were drawn without a mode badge. They get an IN PERSON pill under
   the title ribbon, drawn in the same cream and dark brown as the REMOTE pill on Trail Mail and Twin Trails.
2. The cream backdrop around each wrapper is cut away, edges cleaned so no pale halo is left, so the packs
   sit on any background without a white border.
Run from the repository root: python3 art/packs.py (needs Pillow and NumPy, and the Inter ExtraBold font:
the Debian/Ubuntu fonts-inter path below, or set SP_PACK_FONT to an Inter-ExtraBold.otf elsewhere).
"""
import os
import pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SRC, OUT = pathlib.Path("art/pack-sources"), pathlib.Path("web/art")
INK, CREAM = (61, 31, 5), (253, 234, 194)
FONT = os.environ.get("SP_PACK_FONT", "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf")
if not os.path.exists(FONT):
    raise SystemExit(f"Font not found: {FONT}. Install fonts-inter or set SP_PACK_FONT to Inter-ExtraBold.otf.")
# Where the IN PERSON pill goes (centre x, top y), under each title ribbon.
BADGE = {2: (192, 172), 3: (192, 176)}

def pill(text, height=23, scale=4):
    """A rounded pill like the REMOTE one: 2.5 px dark outline, cream inside, dark capitals."""
    h = height * scale
    font = ImageFont.truetype(FONT, int(13.5 * scale))
    tw = font.getlength(text) + 1.2 * scale * (len(text) - 1)  # a little letter spacing
    w = int(tw + 26 * scale)
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius=h // 2, fill=INK)
    o = int(2.6 * scale)
    d.rounded_rectangle((o, o, w - 1 - o, h - 1 - o), radius=h // 2 - o, fill=CREAM)
    x = (w - tw) / 2
    top = (h - (font.getbbox("N")[3] - font.getbbox("N")[1])) / 2 - font.getbbox("N")[1]
    for ch in text:
        d.text((x, top), ch, font=font, fill=INK)
        x += font.getlength(ch) + 1.2 * scale
    return im.resize((w // scale, height), Image.LANCZOS)

def add_badge(img, centre, top):
    p = pill("IN PERSON")
    # A soft cream halo first, so the pill reads over the trees like the printed sticker.
    halo = Image.new("RGBA", (p.width + 8, p.height + 8), (0, 0, 0, 0))
    ImageDraw.Draw(halo).rounded_rectangle((0, 0, halo.width - 1, halo.height - 1), radius=halo.height // 2, fill=CREAM + (150,))
    halo = halo.filter(ImageFilter.GaussianBlur(2))
    img = img.convert("RGBA")
    img.alpha_composite(halo, (centre - halo.width // 2, top - 4))
    img.alpha_composite(p, (centre - p.width // 2, top))
    return img.convert("RGB")

def cut_backdrop(a):
    """Flood the cream backdrop from the edges, then take the backdrop out of the anti-aliased rim."""
    h, w, _ = a.shape
    bg = np.median(np.concatenate([a[:4].reshape(-1, 3), a[-4:].reshape(-1, 3)]), axis=0)
    dist = np.sqrt(((a.astype(float) - bg) ** 2).sum(2))
    near = dist < 38
    outside = np.zeros((h, w), bool)
    stack = [(y, x) for y in (0, h - 1) for x in range(w)] + [(y, x) for x in (0, w - 1) for y in range(h)]
    while stack:
        y, x = stack.pop()
        if outside[y, x] or not near[y, x]:
            continue
        outside[y, x] = True
        if y > 0: stack.append((y - 1, x))
        if y < h - 1: stack.append((y + 1, x))
        if x > 0: stack.append((y, x - 1))
        if x < w - 1: stack.append((y, x + 1))
    alpha = np.where(outside, 0, 255).astype(np.uint8)
    ring = (np.asarray(Image.fromarray(alpha).filter(ImageFilter.MinFilter(5))) < 255) & ~outside
    ink = np.array(INK, float)
    span = np.sqrt(((ink - bg) ** 2).sum())
    coverage = np.clip(dist / span * 1.15, 0, 1)
    alpha = np.where(ring, (coverage * 255).round(), alpha).astype(np.uint8)
    cov = np.maximum(coverage, 0.05)[..., None]
    clean = np.clip((a.astype(float) - (1 - cov) * bg) / cov, 0, 255)
    a = np.where(ring[..., None], clean, a).round().astype(np.uint8)
    ys, xs = np.nonzero(alpha)
    return Image.fromarray(np.dstack([a, alpha])).crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))

for i in range(4):
    img = Image.open(SRC / f"Pack{i}.jpg").convert("RGB")
    if i in BADGE:
        img = add_badge(img, *BADGE[i])
    out = cut_backdrop(np.asarray(img).copy())
    out.save(OUT / f"Pack{i}.png", optimize=True)
    print(f"Pack{i}.png {out.size}")
