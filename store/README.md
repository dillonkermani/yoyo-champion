# YoYoChampion Store page

A static, single-page storefront for the latest YoYoChampion / Gentry Stein yoyos, separate from the learn app in `apps/`. It follows the gentrystein.com look (Jost, black and white, crown mark) with a neon string-green accent. Shoppers build a cart on the page; checkout is one Shopify cart permalink (`gentrystein.com/cart/<variant>:<qty>,...`) that carries every item to gentrystein.com.

- `index.html`: the page (inline CSS + JS)
- `products.js`: catalog snapshot (55 products) generated from `gentrystein.com/products.json`
- `img/`: product photos, resized to 640px WebP. `img/t/` holds a 144px copy of each for color swatches, the compare table and cart suggestions
- `media/`: hero video loop and lifestyle photos taken from gentrystein.com. `hero-m.webp` and `hero-m.mp4` are the center crop that phones get
- `fonts/`: Jost variable (latin), self-hosted under the SIL Open Font License

Refresh the catalog and photos:

```
curl -sL "https://gentrystein.com/products.json?limit=250" -o /tmp/products.json
python3 store/scripts/build_data.py /tmp/products.json store
```

The header menu mirrors gentrystein.com (Shop, Community, Learn, FAQ). Shop's Beginner, Pro, DNA and
Accessories filters use the same product lists as the original site. Refresh them after the catalog:

```
mkdir -p /tmp/cols && for c in beginner-yoyos pro-yoyos dna-yoyos accessories; do
  curl -sL "https://gentrystein.com/collections/$c/products.json?limit=250" -o /tmp/cols/$c.json; done
python3 store/scripts/build_menu.py /tmp/cols store
```

Preview locally with `cd store && python3 -m http.server`.

The to-scale yoyo outlines, spec bars and limited-run stamp are drawn in code from the catalog data.

## Upsells in the cart

Adding a product opens the cart drawer with up to three suggestions under "Goes with your …".
The rules live in `index.html` (`TR`, `SWAP`, `SET`, `offers()`):

- **Upgrade (max one):** swap a yoyo for the same yoyo sold as a free-extra deal (same color, at most $2 more),
  or swap a single colorway for the set when the set is cheaper than two singles.
- **Add-ons:** picked by product traits (DNA/fingerspin, unresponsive, responsive, flagship, steel rims, mini)
  and scored so the match for the product just added comes first. Reasons are paraphrased from the
  YoYoChampion blog and product pages.
- Nothing sold out, already in the cart, or over 60% of the priciest cart line is offered. Accessory-only carts get no pitch.

## Side profiles

`side/<handle>.webp` are the real side-on product photos, cut out of their white background with tones
normalized (`scripts/build_side.py`, needs numpy, scipy, Pillow). The page shows them in gray and reveals the
color on hover. Only yoyos that have a true side-on photo on gentrystein.com get one; the rest show none.

## Yoyo Finder (helper.js)

The "Help me choose" helper. It asks who the yoyo is for (me, my kid, a gift) and then only what that
audience can answer: kids get an age question (under 8 goes straight to responsive picks), gift buyers get
"how much do they play", players get their level and style. Shoppers can also type freely ("gift for my
9 year old", "DNA yoyo under $60", "olympus"); the text is read with keyword rules on the device and never
sent or stored. The pick shows its own color (and DNA string length) picker before adding to cart.
Rules live in `PICKS` and `read()`.

## Speed and caching

The page is static, so at high traffic the cost is bytes served and the lever is caching. Measured on a 390px phone
profile (4x CPU slowdown, gzip on), a first visit before any scroll is about 480 KB on a fast connection, 230 KB of it
without the video, and the hero photo paints in about 0.9 s on 4G and 2.4 s on slow 3G.

What keeps it light, in `index.html`:

- The hero photo is the largest paint. Phones get `media/hero-m.webp` (12 KB) through `<picture>`, with `fetchpriority="high"`.
- The hero video has no `src` in the HTML. The script sets it after `load`, picks `hero-m.mp4` at 560px and below, and
  skips it for reduced motion, `Save-Data` and 2g/3g connections. In those cases the button reads "Play video" and loads it on tap.
- Everything below the hero is `loading="lazy"` with `width`/`height`, so nothing shifts when it arrives.
- Swatches, compare rows and cart suggestions use the 144px thumbnails, not the 640px photos.
- "Shop all" renders 8 cards. "Show all" adds 8 more at once and the rest after the tap has painted.

Hosting needs two things: gzip or brotli for `.html` and `.js`, and these cache headers. The store is not part of the
Firebase site in the repo root (`firebase.json` serves `apps/next/out`), so set them wherever this folder is hosted.

| Path | `Cache-Control` | Why |
| --- | --- | --- |
| `index.html`, `/` | `public, max-age=300, stale-while-revalidate=86400` | Prices and stock change; a CDN can still absorb the traffic |
| `products.js`, `helper.js` | `public, max-age=300, stale-while-revalidate=86400` | Same snapshot as the page, and the file names do not change |
| `img/**` (incl. `img/t/**`) | `public, max-age=31536000, immutable` | Names are a hash of the source URL, so a new photo is a new file |
| `side/**`, `media/**`, `fonts/**`, `img/logo.png` | `public, max-age=2592000` | Names are not hashed. Rename the file when you replace one, or keep this at 30 days |

As Firebase Hosting config, if the folder is ever added as its own site or copied into `apps/next/out/store`:

```json
"headers": [
  { "source": "/store/@(index.html|products.js|helper.js)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=300, stale-while-revalidate=86400" }] },
  { "source": "/store/img/**/*.webp", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
  { "source": "/store/@(side|media|fonts)/**", "headers": [{ "key": "Cache-Control", "value": "public, max-age=2592000" }] }
]
```

The root `firebase.json` today marks every `.js` and image as `immutable` for a year. Under that rule `products.js`
would be stuck in browsers for a year, so the store needs its own rules placed after it.

Not set, because they need the public URL: `<link rel="canonical">`, `og:url` and `og:image` (must be absolute).
Add them to the `<head>` once the address is known. `media/hero.webp` works as the share image.
