# Slægten Bech · Hilligsøe

An interactive family tree built from `Hilligsoe.ged`, published at
[hilligsøe.dk](https://xn--hilligse-c5a.dk). It is a static site with no
runtime dependencies, works offline, and can be installed as an app (PWA).
Danish and English are both supported.

Views: overview, tree (hourglass and fan chart), people, relationship finder,
timeline and places. Each person has a details panel with events, sources and
family.

## Develop

Requires Node 22 or later.

```sh
npm start        # build into dist/ and serve on http://localhost:8080 (PORT=… to change)
npm test         # converter, relationship naming and tree layout tests
npm run build    # build only
npm run icons    # regenerate PNG icons from the SVGs in site/icons (needs rsvg-convert)
```

The build converts the GEDCOM file to `dist/data/tree.json`, copies `site/`
and stamps the service worker with a content hash, so a new deploy prompts
installed copies to update. Options:

```sh
npm run build -- --root I1             # person the site opens on (default: the one with most recorded ancestors)
npm run build -- --input other.ged --out public
```

Visitors can also pick themselves with "This is me", which is remembered in the browser.

## Deploy

Every push to `main` runs `.github/workflows/pages.yml`, which tests, builds
and publishes `dist/` to GitHub Pages. Actions-based Pages deploys ignore
`CNAME` files, so the custom domain `xn--hilligse-c5a.dk` is set in the
repository's Pages settings.

DNS for the apex domain:

| Type | Value |
| --- | --- |
| A | 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 |
| AAAA | 2606:50c0:8000::153, 2606:50c0:8001::153, 2606:50c0:8002::153, 2606:50c0:8003::153 |

Add a `CNAME` record for `www` pointing to `hilli.github.io` if wanted. Once
DNS resolves, enable *Enforce HTTPS* in the repository's Pages settings.

## Privacy

The site publishes everything in the GEDCOM file, including living people.
