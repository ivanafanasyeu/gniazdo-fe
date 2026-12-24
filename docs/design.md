# gniazdo-fe — design

Chosen on 2026-12-15 from a comparison of five palettes and three fonts. Values live in `src/styles/tokens.css`; this page explains how to use them. Style references: [UI_references/](UI_references/) (look only; the API decides what data exists).

## Background: cream for now, white considered for launch

We develop with the **cream** look: it is easier on the eyes while working. The **white** look is ready in `tokens.css` (`<html data-look="white">`). Decide before launch.

The reason to consider white: gniazdo is about real buildings, like property, bank or public service sites, and cream with rounded cards can look like a SaaS product.

| | Cream (now) | White |
| --- | --- | --- |
| Page | `#f8f3ea` | `#ffffff` |
| Sections (`--section`) | off-white cards with a border | light grey blocks, no border |
| Corners | 8px controls, 12px cards | 6px |

In both looks:

- Sections need a background of their own. Lines alone don't separate them well enough; use lines only between rows inside a section.
- Real content leads: the address, the map, residents' words and scores. No decorative illustrations or gradients.
- Components use the tokens, never a fixed colour, so either look works.

## Colour

- **Plum (`--primary`)** is for things people can act on and the logo: links, buttons, the map pin. Never for scores or bars.
- **Ratings** have their own colours, always next to the number, never colour alone:

| Token | Colour | Use |
| --- | --- | --- |
| `--rating-good` | green `#2b6e3f` | good scores |
| `--rating-mid` | amber `#855300` | middling scores |
| `--rating-low` | red `#c81414` | poor scores |

Cut-offs: 4 and above good, below 3 poor (`src/lib/ratings.ts`), for single ratings and averages alike.

- **Score bars** use the native `<meter>`, which Oat colours from the same tokens. No inline `style` is needed, which the CSP would block. The number next to it is the accessible value:

```html
<meter min="0" max="5" low="3" high="4" optimum="5" value="3.7" aria-hidden="true"></meter>
```

- **Lines:** `--border` is decorative. Form controls use `--input`, which has the 3:1 contrast they need.
- Naming trap: Oat's `--accent` is a hover background, not our accent colour.
- Light theme only for now.

### Contrast

WCAG AA needs 4.5 for normal text. Check again when a colour changes.

| Colour | Cream `#f8f3ea` | Card `#fffdf8` | Band `#ede5da` | White | Grey `#f3f3f4` |
| --- | --- | --- | --- | --- | --- |
| Plum `#6a3560` | 8.29 | 9.02 | 7.34 | 9.16 | 8.26 |
| Green `#2b6e3f` | 5.58 | 6.07 | 4.94 | 6.16 | 5.56 |
| Amber `#855300` | 5.87 | 6.39 | 5.20 | 6.49 | 5.85 |
| Red `#c81414` | 5.33 | 5.79 | 4.72 | 5.88 | 5.31 |
| Secondary text | 6.27 | 6.82 | 5.55 | 7.11 | 6.41 |

Main text is above 13 everywhere.

## Layout

Forms and the account pages are a column in the middle of the page (`.narrow`, 30rem; account 48rem), with the text aligned left.

## Icons

[Lucide](https://lucide.dev/icons/) (`@lucide/astro`), because Oat has icon buttons but no icons. It renders inline SVG on the server, without browser JavaScript. Import one icon at a time: `@lucide/astro/icons/eye`. A button with only an icon needs an `aria-label`.

## Map

Chosen on 2026-12-17, built on 2026-12-24 (`src/scripts/map.ts`, `src/lib/map-style.ts`). Screens: batch 6 in [screens.md](screens.md).

[MapLibre GL JS](https://maplibre.org/) draws the map from one [Protomaps](https://docs.protomaps.com/) file (PMTiles, OpenStreetMap data) on our own server. No key, no cost per view, nothing about visitors goes to another company, and the CSP stays `'self'`. It can use our colours and show place names in the visitor's language where OpenStreetMap has them.

Compared with it:

| Option | Why not |
| --- | --- |
| MapLibre with [OpenFreeMap](https://openfreemap.org/) | The second choice, with no file to host. Free, but without guarantees, and visitors' IP addresses go to a third party. Moving to our own file later means redoing the map's style |
| Leaflet with our own file | About 85 KB instead of 465, but the plugin that draws it (`protomaps-leaflet`) is in maintenance mode |
| Leaflet with OpenStreetMap's public tiles | Access can be withdrawn at any time; no colours of our own |
| Mapbox, MapTiler, Stadia Maps | Paid above a limit, need a key, third party |

- **Loading:** MapLibre is about 465 KB compressed (6.22.0), far over the budget for a page ([testing.md](testing.md#performance-budget)). Load it only on `/map`, which needs a budget of its own. The search page has no map code.
- **Building marker:** a round button with the score, in its rating colour.
- **Group:** a light box with a building icon and a count, never in a rating colour, so a count can't be read as a score.
- **Selected:** a plum ring; the rating colour stays. **Keyboard focus:** a dark ring.
- **No reviews:** only the grey shape from the base map, which can't be clicked.
- Markers are real buttons, at least 44px high, named by address and score.
- "© OpenStreetMap contributors" is always visible on the map.
- **Location:** the exact position stays in the browser, is never stored, and is only used to move the map. The backend gets the visible rectangle, as for any move. The privacy policy must mention it.

**Hosting.** Visitors reach only our domain, and the CSP stays `'self'`.

- **Development:** Poland only, as a local file, outside the Docker image and git. `pnpm map:fetch` downloads it (about 4.1 GB) to `map-data/`; run it by hand, never from a script. It needs go-pmtiles (`brew install pmtiles`). Without the file, `/map` shows its failure state.
- **Address:** `/map-tiles/base.pmtiles` on our own domain (`MAP_FILE` in `src/lib/map.ts`). The dev server serves it from `map-data/`; in production the reverse proxy must.
- **Production:** launches with several EU countries (probably Poland, Germany, Spain and Portugal; not decided yet), so the file will be tens of gigabytes. Planned: S3-compatible object storage from the same EU provider, served through the app VPS's reverse proxy, which must support range requests. An update is uploaded next to the old file and then switched to, without spare disk on the VPS. The file needs no backup: it can be made again. Storage price per GB is part of choosing the provider (Q23). Not a separate CDN: it would be another company that sees visitors.

**Size:** Poland at zoom 15, which has the building shapes, is 4.1 GB (measured on 2026-12-17 with `pmtiles extract --dry-run` and gniazdo-be's bounding box for Poland). Before choosing storage, measure the countries for launch, each with its own box, because Spain and Portugal have islands far from the mainland.

**Place names:** the file has Polish, Ukrainian and English names, but no Belarusian ones (checked on 2026-12-24). In Belarusian the map shows the local name: Polish in Poland.

**Style:** our own short list of layers, coloured from `tokens.css`, instead of the `@protomaps/basemaps` package. Labels are drawn in the browser with the page's font, so there are no font files for the map to host.

## Type

- **Headings, site name, score badge:** Source Serif 4, weight 600. Fraunces, which the mocks resemble, has no Cyrillic.
- **Everything else:** Inter.
- Both are served from our own site with Latin, Latin Extended and Cyrillic, covering all four languages (check `ґ` and `ў` if a font changes).
- Ukrainian and Polish labels run long: let text wrap, don't fix widths.
