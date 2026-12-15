# gniazdo-fe — design

Chosen on 2026-12-15 from a comparison of five palettes and three fonts, then moved from cream to white after the first prototype. Values live in `src/styles/tokens.css`; this page explains how to use them. Style references: [UI_references/](UI_references/) (layout ideas only: the API decides what data exists, and the mocks' cream background was dropped).

## Principle: a site about real buildings

gniazdo is about real places, like property, bank or public service sites. It shouldn't look like a SaaS product.

- **Public pages are white** (home, browse, building, review, adding a review, documents). Neutral greys, no cream or tinted page backgrounds.
- **Account and login pages** use the same look, so the site feels like one place.
- **Sections are light grey blocks** (`--band`) on the white page, with white gaps between them and white fields inside. Lines alone don't separate sections well enough; use them only between rows within a section. No shadows.
- **White with a border** is for a separate item, such as a review, and for side notes.
- **Real content leads:** the address, the map, residents' words and scores. No decorative illustrations, gradients or shadows.

## Colour

- **Plum (`--primary`)** is for things people can act on and the logo: links, buttons, the map pin. Never for scores or bars.
- **Ratings** have their own colours, always next to the number, never colour alone:

| Token | Colour | Use |
| --- | --- | --- |
| `--rating-good` | green `#2b6e3f` | good scores |
| `--rating-mid` | amber `#855300` | middling scores |
| `--rating-low` | red `#c81414` | poor scores |

The cut-offs (4 and above good, below 3 poor) are provisional until building scores are defined (gniazdo-be Q14).

- **Score bars** use the native `<meter>`, which Oat colours from the same tokens. No inline `style` is needed, which the CSP would block:

```html
<meter min="0" max="5" low="3" high="4" optimum="5" value="3.7">3.7 / 5</meter>
```

- **Lines:** `--border` is decorative. Form controls use `--input`, which has the 3:1 contrast they need.
- Naming trap: Oat's `--accent` is a hover background, not our accent colour.
- Light theme only for now.

### Contrast

WCAG AA needs 4.5 for normal text. Check again when a colour changes.

| Colour | White `#ffffff` | Grey area `#f3f3f4` |
| --- | --- | --- |
| Text `#1b1a1c` | 17.33 | 15.63 |
| Secondary text `#5a575c` | 7.11 | 6.41 |
| Plum `#6a3560` | 9.16 | 8.26 |
| Green `#2b6e3f` | 6.16 | 5.56 |
| Amber `#855300` | 6.49 | 5.85 |
| Red `#c81414` | 5.88 | 5.31 |
| Control border `#85828a` (needs 3) | 3.77 | 3.40 |

## Type

- **Headings, site name, score badge:** Source Serif 4, weight 550. Fraunces, which the mocks resemble, has no Cyrillic.
- **Everything else:** Inter.
- Both are served from our own site with Latin, Latin Extended and Cyrillic, covering all four languages (check `ґ` and `ў` if a font changes).
- Ukrainian and Polish labels run long: let text wrap, don't fix widths.

## Shape

Small corners, 6px for everything (`--radius-medium`, `--radius-large`).
