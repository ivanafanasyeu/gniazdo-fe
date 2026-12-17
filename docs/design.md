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

## Type

- **Headings, site name, score badge:** Source Serif 4, weight 600. Fraunces, which the mocks resemble, has no Cyrillic.
- **Everything else:** Inter.
- Both are served from our own site with Latin, Latin Extended and Cyrillic, covering all four languages (check `ґ` and `ў` if a font changes).
- Ukrainian and Polish labels run long: let text wrap, don't fix widths.
