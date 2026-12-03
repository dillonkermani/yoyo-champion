# YoYoChampion Store page

A static, single-page storefront for the latest YoYoChampion / Gentry Stein yoyos, separate from the learn app in `apps/`. It follows the gentrystein.com look (Jost, black and white, crown mark) with a neon string-green accent. Shoppers build a cart on the page; checkout is one Shopify cart permalink (`gentrystein.com/cart/<variant>:<qty>,...`) that carries every item to gentrystein.com.

- `index.html`: the page (inline CSS + JS)
- `products.js`: catalog snapshot (55 products) generated from `gentrystein.com/products.json`
- `img/`: product photos, resized to 640px WebP
- `media/`: hero video loop and lifestyle photos taken from gentrystein.com

Refresh the catalog and photos:

```
curl -sL "https://gentrystein.com/products.json?limit=250" -o /tmp/products.json
python3 store/scripts/build_data.py /tmp/products.json store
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

A guided helper behind the "Help me choose" button: a few button questions (who it is for, style, budget,
height for DNA string length) and it recommends an in-stock yoyo with a reason and an add button.
Rule-based from `PICKS` in `helper.js`; it runs in the browser only, with no network calls, storage or free text.
