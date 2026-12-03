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
