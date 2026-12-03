"""Build store/products.js + optimized images from a Shopify products.json dump.
Usage: python3 -I build_data.py <products.json> <out_dir>
"""
import json, re, html, sys, os, io, urllib.request, hashlib
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
img_dir = os.path.join(out, "img")
thumb_dir = os.path.join(img_dir, "t")
os.makedirs(thumb_dir, exist_ok=True)
products = json.load(open(src))["products"]

SKIP = {"super-g-silver-red-splash-restock", "signed-poster"}  # private link / no photo

YOYO_PACK = {"ultimate-dna-yoyo-pack", "dna-g-speed-yoyo-pack", "shutter-competition-pack",
             "vyral-dna-trick-pack", "yoyo-master-pack", "9xskh7evd1ks98ssee5z9uogy9iopk"}
PARTS = {"form-pro-yoyo-string", "pro-yoyo-bearing", "copy-dna-yoyo-string", "dna-string",
         "6-foot-yoyo-string", "yoyo-axle", "long-spin-bearing-lube", "center-track-yoyo-bearing",
         "mzhtuv1qm6rsfjmeie8izknnx8493s", "response-pads", "nine-dragons-replacement-shells"}
GEAR = {"yoyo-holder", "single-yoyo-case", "10-yoyo-case", "bimetal-yoyo-rim-alignment-tool",
        "speed-club-premium-keychain", "yoyochampion-holographic-stickerr",
        "yoyochampion-leather-keychain", "shutter-speed-club-keychain-tag", "gift-card",
        "yoyofactory-multitool"}

# Short, honest card lines written from each product's own description.
BLURB = {
 "christmas-mouse-aira": "A holiday AIRA. Only 50 made.",
 "vantage-yoyo": "Monometal 6061 competition yoyo. Olympus shape, softer and more agile feel.",
 "olympus-yoyo": "The flagship. Fusion Rim tri-material: aluminum, stainless steel and POM.",
 "99-dragons": "Bimetal 9 Dragons. Catch it mid-air while it spins, now with steel rims.",
 "99-dragons-yoyo-free-dna-strings": "99 Dragons with a free pack of DNA strings.",
 "super-g-hero-vs-villain": "Two limited Super G colorways, 100 of each. Or take the set and save.",
 "overchill-yoyo": "Thomas Rajan's signature. 50mm across, 55mm wide, 67g, built for fun.",
 "vyral-mini-yoyo": "The first mini tri-material fingerspin DNA yoyo. More strands per throw.",
 "vyral-dna-trick-pack": "A responsive VYRAL plus DNA string. The easy way into fingerspins.",
 "aira-yoyo": "50 grams. A hyper-light trainer that rewards clean, sharp play.",
 "shutter": "The yoyo that won Gentry's first World title. The classic first metal.",
 "shutter-free-replay-pro": "Shutter plus a free Replay Pro. Two contest-winning yoyos.",
 "dna-yoyo-free-dna-string": "The DNA yoyo with a free pack of DNA string.",
 "nine-dragons-yoyo-copy-1": "Nine Dragons with a free pack of DNA string.",
 "nine-dragons-yoyo": "Free-spinning outer shells. Catch it in mid-air while it spins.",
 "dna-king-yoyo": "Self-centering metal fingerspin area. Comes with DNA string.",
 "dna": "Built for the DNA, the trick with 100M+ views.",
 "g-speed-yoyo": "Compact 52mm full metal. Fast on the string, forgiving to land.",
 "g-force-yoyo": "Frosted polycarbonate body with stainless steel rims. Power meets finesse.",
 "super-g-yoyo": "56mm wide aluminum. Big spin times, big stability.",
 "shutter-mini-bimetal": "The mini Gentry trained with for his second World title.",
 "shutter-elite-yoyo": "Bimetal Shutter. Set the record for longest continuous trick in one throw.",
 "titanium-shutter-elite-yoyo": "Solid titanium Shutter Elite. 150 made.",
 "titanium-shutter-elite-yoyo-b-grade": "Titanium Shutter Elite, B grade. Plays the same, final sale.",
 "shutter-wide-angle": "A slightly wider Shutter. Stable, comfortable, contest-ready.",
 "jingle-balls-yoyo": "Two metal balls on a bearing. Somehow, it really plays.",
 "big-deal-yoyo": "A yoyo the size of a quarter. Only 11 made.",
 "arrow-dna": "Responsive, with a fingerspin face. The easiest way to learn the DNA.",
 "replay-pro": "The plastic that won a US National title. Long spin, low price.",
 "yoyo-master-pack": "Three yoyos that take you from first throw to master.",
 "9xskh7evd1ks98ssee5z9uogy9iopk": "One long-spinning learner yoyo plus 5 extra strings.",
 "ultimate-dna-yoyo-pack": "DNA + Arrow + long-spin bearing + 3 DNA strings.",
 "dna-g-speed-yoyo-pack": "A DNA and a G Speed in one pack. Fingerspins and speed.",
 "shutter-competition-pack": "G Force plus Shutter Mini. The competitor's pair.",
 "form-pro-yoyo-string": "CORE (standard) or MASS (thick). Pick your feel.",
 "pro-yoyo-bearing": "A fresh bearing in under a minute. Plays like new.",
 "copy-dna-yoyo-string": "6-pack of swivel DNA string. 10x stronger than before.",
 "dna-string": "DNA string with a built-in swivel. 10x stronger than before.",
 "6-foot-yoyo-string": "Five 6-foot strings for tricks normal string can't do.",
 "yoyo-axle": "Replacement axles in every size.",
 "long-spin-bearing-lube": "One drop after cleaning keeps a bearing spinning long.",
 "center-track-yoyo-bearing": "Keeps the string centered for the longest spins.",
 "mzhtuv1qm6rsfjmeie8izknnx8493s": "Change strings often. Packs of 10 or 100.",
 "response-pads": "Fresh pads for tight, crisp binds.",
 "nine-dragons-replacement-shells": "Swap the look of your Nine or 99 Dragons.",
 "yoyo-holder": "Carabiner holder that keeps one yoyo on your bag.",
 "single-yoyo-case": "Hard-shell case for one yoyo, with a carabiner clip.",
 "10-yoyo-case": "Holds 10 yoyos, including 2 mini slots.",
 "bimetal-yoyo-rim-alignment-tool": "Knock a rim out of place? This seats it back.",
 "speed-club-premium-keychain": "Gold-stamped leather Speed Club keychain.",
 "yoyochampion-holographic-stickerr": "4x2\" holographic YoYoChampion sticker.",
 "yoyochampion-leather-keychain": "Gold-stamped leather keychain. 50 per color.",
 "shutter-speed-club-keychain-tag": "Speed Club tag for your keys or bag.",
 "gift-card": "A digital code from $25 to $500. Delivered by email.",
 "yoyofactory-multitool": "Cut strings, pull bearings, swap pads. On a keychain.",
}

def clean(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub("<[^>]+>", " ", s or ""))).strip()

def specs(text):
    """[diameter mm, width mm, weight g] when the description lists all three."""
    out = []
    for k in ("Diameter", "Width", "Weight"):
        m = re.search(k + r"\s*:?\s*([\d.]+)\s*(?:mm|g)", text, re.I)
        if not m:
            return None
        out.append(float(m.group(1)))
    return out

def category(p):
    h = p["handle"]
    if "free" in h or "+ FREE" in p["title"]:
        return "deal"
    if h in YOYO_PACK: return "pack"
    if h in PARTS: return "parts"
    if h in GEAR: return "gear"
    return "yoyo"

jobs = {}
def img_key(url):
    base = url.split("?")[0]
    k = hashlib.sha1(base.encode()).hexdigest()[:10]
    jobs[k] = url
    return "img/" + k + ".webp"

def fetch(item):
    k, url = item
    path = os.path.join(img_dir, k + ".webp")
    if os.path.exists(path):
        return
    sep = "&" if "?" in url else "?"
    data = urllib.request.urlopen(url + sep + "width=900", timeout=60).read()
    im = Image.open(io.BytesIO(data)).convert("RGB")
    w, h = im.size
    s = min(w, h)  # center square crop so every card is consistent
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s))
    im = im.resize((640, 640), Image.LANCZOS)
    im.save(path, "WEBP", quality=78, method=6)

def thumb(k):
    """144px copy in img/t/ for color swatches, the compare table and cart suggestions (shown at 40-48 CSS px)."""
    path = os.path.join(thumb_dir, k + ".webp")
    if os.path.exists(path):
        return
    im = Image.open(os.path.join(img_dir, k + ".webp")).convert("RGB")
    im.resize((144, 144), Image.LANCZOS).save(path, "WEBP", quality=72, method=6)

out_products = []
for i, p in enumerate(products):
    if p["handle"] in SKIP:
        continue
    imgs = p["images"]
    if not imgs:
        continue
    opts = [o["name"] for o in p["options"]]
    variants = []
    seen_img = {}
    for v in p["variants"]:
        fi = (v.get("featured_image") or {}).get("src")
        o1 = v["option1"]
        if fi and o1 not in seen_img and len(seen_img) < 10:
            seen_img[o1] = img_key(fi)
        variants.append({
            "id": v["id"], "o": [x for x in (v["option1"], v["option2"], v["option3"]) if x is not None],
            "p": float(v["price"]),
            "c": float(v["compare_at_price"]) if v["compare_at_price"] and float(v["compare_at_price"]) > float(v["price"]) else 0,
            "a": bool(v["available"]),
        })
    main = img_key(imgs[0]["src"])
    alt = img_key(imgs[1]["src"]) if len(imgs) > 1 else None
    out_products.append({
        "h": p["handle"], "t": p["title"].strip(), "d": p["published_at"][:10],
        "cat": category(p), "opts": opts if opts != ["Title"] else [],
        "img": main, "img2": alt, "vimg": seen_img, "v": variants,
        "b": BLURB.get(p["handle"]) or clean(p["body_html"])[:110],
        "s": specs(clean(p["body_html"])),
    })

with ThreadPoolExecutor(12) as ex:
    list(ex.map(fetch, jobs.items()))
for k in jobs:
    thumb(k)

with open(os.path.join(out, "products.js"), "w") as f:
    f.write("/* Generated from gentrystein.com/products.json on build. Prices and stock are a snapshot. */\n")
    f.write("window.CATALOG=" + json.dumps({"updated": "2026-12-03", "products": out_products}, separators=(",", ":")) + ";\n")
print(len(out_products), "products,", len(jobs), "images")
