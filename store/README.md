# YoYoChampion Store page

A static, single-page storefront for the latest YoYoChampion / Gentry Stein yoyos, separate from the learn app in `apps/`. Built in the iCreative Studios style. Every "Buy now" button is a Shopify cart permalink (`gentrystein.com/cart/<variant>:1`), so the color a shopper picks goes straight to checkout on gentrystein.com.

- `index.html`: the page (inline CSS + JS)
- `products.js`: catalog snapshot (55 products) generated from `gentrystein.com/products.json`
- `img/`: product photos, resized to 640px WebP

Refresh the catalog and photos:

```
curl -sL "https://gentrystein.com/products.json?limit=250" -o /tmp/products.json
python3 store/scripts/build_data.py /tmp/products.json store
```

Preview locally with `cd store && python3 -m http.server`.

The brand mark (ring, string stroke, crown) is a placeholder SVG. Swap in hand-painted PNG layers when they exist.
