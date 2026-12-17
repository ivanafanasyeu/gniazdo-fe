# gniazdo-fe — what's missing in the backend

Where the screens and gniazdo-be don't fit, checked on 2026-12-15 against gniazdo-be `15bb1e9`; G1–G4 and G7 were closed by 2026-12-16. Only notes: nothing here is built or agreed in gniazdo-be. The shapes are proposals; once an endpoint exists, `openapi.json` is the truth.

When a gap is closed: run `pnpm api:sync`, turn its `test.fixme` into a test ([testing.md](testing.md)), and remove it from this page.

## Blocks a main flow

### G5. Buildings on the map

Blocks only the map (batch 6 in [screens.md](screens.md)). Two public endpoints:

- **Cities of a country:** name, position and number of reviewed buildings. Used for the zoomed-out map. The same for everyone, so it can be cached. Two towns can share a name, so a city needs more than its name to identify it.
- **Buildings in a map rectangle:** id, location, address, overall score and number of reviews, at most about 200. Where there are more, groups with a position and a count. No country filter: the index on `location` already limits the search to the rectangle.

Later, only if people ask for it: which building is at a clicked point, to review one that has no reviews. It isn't in the database, because a building is stored with its first review.

Also, `country` in `GET /api/search` is optional, with Poland as the default. The site will always send it; make it required before go-live, which will have several countries, so a missing one can't quietly search in Poland.

The map also needs a place to host its file ([design.md](design.md#map)), which belongs in a gniazdo-be decision record.

## Wrong or awkward, not blocking

| # | Gap | Until then |
| --- | --- | --- |
| G6 | The verification and account deletion emails are only in English, and link to `/verify-email` and `/delete-account` without a language. Proposal: use the account's `language` for both | The site redirects to the account's language when signed in, otherwise to English |
| G8 | Developer and managing company can't be entered (Q19), so they're always empty | Rows hidden |
| G9 | The language of an account can't be changed | Language is only a site setting |
| G10 | The public Photon server allows one request per second. Address suggestions need more | They will often fail in development. Tests use a fake |

## Before go-live

| # | Gap | Until then |
| --- | --- | --- |
| G11 | Reporting a review, and telling the author why it was removed (DSA) | "Report" is hidden; the removed review doesn't claim an email was sent |
| G12 | Password reset. `PasswordResetService` in `@nestjs/authentication` already does the hard part | "Forgot password?" is hidden |
| G13 | Rate limiting. Pages are loaded through the Astro server, so the backend must get the visitor's address from a trusted proxy header, or everyone shares one limit. Includes the account deletion email | Nothing |
| G14 | Somewhere to send speed measurements from real visitors: page type and numbers, no cookies or personal data | Only lab measurements |
| G15 | Common and leaked passwords are accepted. Postponed until after the release (gniazdo-be ADR 0016) | Nothing |

Also proposed for the request metrics planned in gniazdo-be's `TODO.md`: a target, for example 95% of reads under 200 ms with realistic data.

## Decided: reviews show no author name

Decided on 2026-12-15. The API stays as it is: no author in responses, only `isMine`.

- An account nickname would link a person's reviews and reveal everywhere they lived.
- A report points to a review. A moderator reaches the author through `reviews.user_id`, which is never public.
- A name doesn't prove that someone lived there. Only the residence check does (after the MVP).
- The month, floor and side stay public, so the review form says that neighbours may recognise the author.
