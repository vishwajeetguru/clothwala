# Clothwala · Odaline

Clothwala is the project repository for **Odaline**, a browser-based fashion runway and digital showroom.

**GitHub Pages:** [vishwajeetguru.github.io/clothwala](https://vishwajeetguru.github.io/clothwala/)

- [Collection](https://vishwajeetguru.github.io/clothwala/#collection): an eight-look WebGL2 runway with a Canvas 2D fallback and a loader that waits for the collection images.
- [Brands](https://vishwajeetguru.github.io/clothwala/#brands/studio-odaline): shoppable showroom hotspots, product filters, and a paginated catalogue.
- Quick-size selection, a fit guide, colour comparison, sample fit notes, Saved, and Bag are included.

This is a front-end preview. Displayed prices, reviews, and catalogue counts are illustrative. No orders or payments are processed.

## Run locally

```sh
npm ci
npm run dev
```

`npm run typecheck` checks TypeScript. `npm run lint` checks React Hooks usage. `npm run build` creates the static site in `dist/`. See the [storefront smoke checklist](docs/storefront-smoke.md) for browser verification. GitHub Actions builds with `/clothwala/` as the base path and deploys to GitHub Pages on pushes to `main`.

The Studio Odaline showroom uses a [reference boutique photo by Arina Krasnikova](https://www.pexels.com/photo/clothes-hanging-on-a-boutique-5418897/).

Catalogue product imagery is illustrative, including generated photographic-style packshots for the showroom-only demo pieces. It does not show verified vendor stock.
