"""Cut each yoyo's side-on product photo out of its white background and normalize its tones.
Usage: python3 -I build_side.py <dir of raw photos named handle__index.jpg> <store dir>
Output: store/side/<handle>.webp (transparent, trimmed to the yoyo, 320px on the long edge).
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

raw, out = sys.argv[1], os.path.join(sys.argv[2], "side")
import json, re
# handle -> {index of a side-on photo in the product's image list: the color (option 1) it shows}.
# The first entry is the default, and its outline is the reference shape for that yoyo.
PICK = {
 "vantage-yoyo": {1: "Hyper Blue", 3: "Liquid Titanium"},
 "super-g-hero-vs-villain": {3: "Hero", 4: "Villain"},
 "overchill-yoyo": {4: "Red", 5: "Black", 6: "Silver"},
 "vyral-mini-yoyo": {4: "Holiday Edition (Green w/Red Caps)", 5: "Black w/Green Caps", 6: "Silver w/Aqua Caps", 7: "Blue w/Orange Caps"},
 "olympus-yoyo": {3: "Ares", 5: "Zeus", 6: "Dionysus", 7: "Hermes"},
 "aira-yoyo": {13: "Galaxy Void", 7: "Radiant Gold", 8: "Inferno", 9: "Aqua Mist", 10: "Obsidian", 11: "Confetti", 12: "Blue Steel"},
 "shutter": {5: "Blue Silver Fade (2016 Nationals 1st Place)", 4: "Galaxy"},
 "g-speed-yoyo": {3: "Boosted Blue", 1: "Nitro Splash", 5: "Apex Red", 8: "Podium Gold", 11: "British Racing Green"},
 "g-force-yoyo": {4: "Phantom Gold", 1: "Jet Stream", 6: "Glacier Ice", 8: "Fire Red (Thomas Rajan Edition)", 10: "Electric Yellow (James Heder Edition)"},
 "super-g-yoyo": {5: "Aqua Wavelength Edition", 1: "Inferno", 3: "Silver Stealth", 8: "Silver w/Red Splash Polished Rims", 9: "Shiny Gold", 10: "Galaxy"},
 "shutter-mini-bimetal": {7: "Aqua", 5: "Silver w/Rainbow Rim", 6: "Galaxy"},
 "dna-king-yoyo": {4: "Solid Gold", 2: "Galaxy", 6: "Superhero (Blue + Red Splash)"},
}
def slug(c): return re.sub(r"[^a-z0-9]+", "-", c.lower()).strip("-")

def cut(h, i, ref):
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
    fg0 = fg.copy()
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
    # light colorways bleed into the white background: if the outline strays from this yoyo's
    # reference outline, use the reference outline fitted to this photo instead
    ys = np.where(fg0.any(1))[0]; xs = np.where(fg0.any(0))[0]
    box = (xs[0], ys[0], xs[-1] + 1, ys[-1] + 1)
    mine = fg[box[1]:box[3], box[0]:box[2]]
    note = ""
    if ref is not None:
        r = np.asarray(Image.fromarray(ref).resize((mine.shape[1], mine.shape[0]), Image.NEAREST)) > 0
        iou = (r & mine).sum() / max((r | mine).sum(), 1)
        if iou < .955:
            fg = np.zeros_like(fg); fg[box[1]:box[3], box[0]:box[2]] = r; mine = r; note = f"ref outline (iou {iou:.2f})"
    # normalize: stretch luminance inside the yoyo to a common range, keep hue
    lo, hi = np.percentile(lum[fg], [1, 99])
    tgt = np.clip((lum - lo) / max(hi - lo, 1), 0, 1) * 215 + 28
    a = np.clip(a * (tgt / np.maximum(lum, 1))[..., None], 0, 255)
    alpha = Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    alpha = alpha.point(lambda v: 0 if v < 110 else min(255, (v - 110) * 255 // 110))  # tight, soft edge
    rgba = Image.fromarray(a.astype(np.uint8)).convert("RGBA"); rgba.putalpha(alpha)
    rgba = rgba.crop(alpha.getbbox())
    rgba.thumbnail((320, 320), Image.LANCZOS)
    return rgba, (mine * 255).astype(np.uint8), note

smap = {}
for h, picks in PICK.items():
    ref = None; smap[h] = {}
    for n, (i, color) in enumerate(picks.items()):
        rgba, m, note = cut(h, i, ref)
        if n == 0: ref = m; rgba.save(os.path.join(out, h + ".webp"), "WEBP", quality=84, method=6)
        name = h + "--" + slug(color)
        rgba.save(os.path.join(out, name + ".webp"), "WEBP", quality=84, method=6)
        smap[h][color] = slug(color)
        print(name, rgba.size, note)
print("SIDE map for index.html:")
print(json.dumps(smap, separators=(",", ":")))
