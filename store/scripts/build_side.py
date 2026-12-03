"""Cut each yoyo's side-on product photo out of its white background and normalize its tones.
Usage: python3 -I build_side.py <dir of raw photos named handle__index.jpg> <store dir>
Output: store/side/<handle>.webp (transparent, trimmed to the yoyo, 320px on the long edge).
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

raw, out = sys.argv[1], os.path.join(sys.argv[2], "side")
# handle -> index of the side-on photo in the product's image list
PICK = {"vantage-yoyo": 1, "super-g-hero-vs-villain": 3, "overchill-yoyo": 4, "vyral-mini-yoyo": 4,
        "olympus-yoyo": 3, "aira-yoyo": 13, "shutter": 5, "g-speed-yoyo": 3, "g-force-yoyo": 4,
        "super-g-yoyo": 5, "shutter-mini-bimetal": 7,
        "dna-king-yoyo": 4}

for h, i in PICK.items():
    im = Image.open(os.path.join(raw, f"{h}__{i}.jpg")).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    lum = a @ np.array([.299, .587, .114], np.float32)
    chroma = a.max(2) - a.min(2)
    # background = near-white, low-chroma pixels connected to the image border
    cand = (lum > 236) & (chroma < 14)
    lab, _ = ndi.label(cand)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bg = np.isin(lab, edge[edge > 0])
    fg = ndi.binary_fill_holes(~bg)
    fg = ndi.binary_opening(fg, iterations=2)
    lab, n = ndi.label(fg)                      # keep the yoyo, drop specks and stray shadow
    if n > 1:
        sizes = ndi.sum(fg, lab, range(1, n + 1)); fg = lab == (1 + int(np.argmax(sizes)))
    # the soft floor shadow: cut below the last row that still has real (dark or colored) yoyo in it
    solid = fg & ~((lum > 212) & (chroma < 12))
    rows = np.where(solid.sum(1) > .12 * fg.any(0).sum())[0]
    fg[rows[-1] + 2:] = False
    # a side-on yoyo is the same top and bottom, and the top has no shadow:
    # keep only what is yoyo in both halves, which removes the shadow under the gap
    ys = np.where(fg.any(1))[0]; y0, y1 = ys[0], ys[-1]
    sub = fg[y0:y1 + 1]; fg[y0:y1 + 1] = sub & sub[::-1]
    fg = ndi.binary_fill_holes(fg)
    lab, n = ndi.label(fg)
    if n > 1:
        sizes = ndi.sum(fg, lab, range(1, n + 1)); fg = lab == (1 + int(np.argmax(sizes)))
    # peel the last sliver of shadow: light, colorless pixels on the lower edge of the cutout
    mid = (y0 + y1) // 2; light = (lum > 198) & (chroma < 14)
    for _ in range(9):
        rim = fg & ~ndi.binary_erosion(fg); rim[:mid] = False
        fg &= ~(rim & light)
    # normalize: stretch luminance inside the yoyo to a common range, keep hue
    lo, hi = np.percentile(lum[fg], [1, 99])
    tgt = np.clip((lum - lo) / max(hi - lo, 1), 0, 1) * 215 + 28
    a = np.clip(a * (tgt / np.maximum(lum, 1))[..., None], 0, 255)
    alpha = Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    alpha = alpha.point(lambda v: 0 if v < 110 else min(255, (v - 110) * 255 // 110))  # tight, soft edge
    rgba = Image.fromarray(a.astype(np.uint8)).convert("RGBA"); rgba.putalpha(alpha)
    rgba = rgba.crop(alpha.getbbox())
    rgba.thumbnail((320, 320), Image.LANCZOS)
    rgba.save(os.path.join(out, h + ".webp"), "WEBP", quality=84, method=6)
    print(h, rgba.size, round(rgba.size[0] / rgba.size[1], 3))
