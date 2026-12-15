# gniazdo-fe — what's missing in the backend

Where the screens and gniazdo-be don't fit, checked on 2026-12-15 against gniazdo-be `15bb1e9`. Only notes: nothing here is built or agreed in gniazdo-be. The shapes are proposals; once an endpoint exists, `openapi.json` is the truth.

When a gap is closed: run `pnpm api:sync`, turn its `test.fixme` into a test ([testing.md](testing.md)), and remove it from this page.

## Blocks a main flow

### G1. Address search. Do this first

Nobody can find a building or choose an address, so "leave a review" and "check a building" don't work from start to finish. Blocks address search, home and browse. Planned in gniazdo-be (`docs/architecture.md`, "Address search").

```
GET /api/search?q=przykladowa 12&country=PL        public
200 { items: [
  { address, building: { id }, reviewCount },                              already in gniazdo
  { address, building: { source: "osm", externalId, location } }           not yet
] }
400 VALIDATION_FAILED · 503 address lookup unavailable
```

`building` can be sent to `POST /api/reviews` unchanged. Polish letters should be optional ("zlota" finds "Złota"): today's `to_tsvector('simple', …)` index doesn't do that, and it matches whole words only, so it can't suggest while typing.

### G2. A building without reviews has no page

A building is stored with its first review, so `/buildings/:id` can't exist before that. The "no reviews yet" screen appears only after the last review is deleted. No new endpoint needed: a G1 result without an id says "no reviews yet" itself and links to the review form.

### G3. Address of a chosen new building

The review form opens as `/reviews/create?…` with an OSM reference, often after a login. It must show the address, and can't take it from the URL, because anyone could write anything there.

```
GET /api/buildings/lookup?source=osm&externalId=W123&lat=&lng=        public
200 { id: uuid | null, address, city, countryCode }
400 BUILDING_NOT_RECOGNISED, COUNTRY_NOT_SUPPORTED · 503
```

`BuildingsService.resolve` already does most of this.

### G4. Scores and number of reviews (Q14)

The building page can't show a score. Proposal: plain averages of published reviews, calculated when read. The overall score is the average of the category averages. Added to `GET /api/buildings/:id`:

```
scores: { reviewCount, overall: 3.6 | null, ratings: { noiseOutside: { average, count } | null, … } }
```

### G5. Buildings by city or map area

Blocks browse and map. Two ways to ask: by city (list, sorted, with a cursor) and by map rectangle (id, location, overall score, and a limit or grouping when zoomed out). Buildings without reviews can't be shown in grey, because they aren't stored (G2).

## Wrong or awkward, not blocking

| # | Gap | Until then |
| --- | --- | --- |
| G6 | The verification email is only in English and links to `/verify-email` without a language. Proposal: use the account's `language` for both | The site redirects to the account's language when signed in, otherwise to English |
| G7 | `GET /api/me/reviews` and `GET /api/reviews/:id` have no address, only `buildingId` | One more request per building |
| G8 | Developer and managing company can't be entered (Q19), so they're always empty | Rows hidden |
| G9 | The language of an account can't be changed | Language is only a site setting |
| G10 | The public Photon server allows one request per second. Address suggestions need more | They will often fail in development. Tests use a fake |

## Before go-live

| # | Gap | Until then |
| --- | --- | --- |
| G11 | Reporting a review, and telling the author why it was removed (DSA) | "Report" is hidden; the removed review doesn't claim an email was sent |
| G12 | Password reset. `PasswordResetService` in `@nestjs/authentication` already does the hard part | "Forgot password?" is hidden |
| G13 | Rate limiting. Pages are loaded through the Astro server, so the backend must get the visitor's address from a trusted proxy header, or everyone shares one limit | Nothing |
| G14 | Somewhere to send speed measurements from real visitors: page type and numbers, no cookies or personal data | Only lab measurements |
| G15 | Password rules are too weak: sign-up accepts 8 characters and any common password. Proposal, following NIST SP 800-63B: at least 15 characters, refuse common and leaked passwords with their own error code, no rules about capitals or symbols. Same rules for password reset (G12) | The sign-up form asks for 15 characters, but a direct API call can still use 8 |

Also proposed for the request metrics planned in gniazdo-be's `TODO.md`: a target, for example 95% of reads under 200 ms with realistic data.

## Decided: reviews show no author name

Decided on 2026-12-15. The API stays as it is: no author in responses, only `isMine`.

- An account nickname would link a person's reviews and reveal everywhere they lived.
- A report points to a review. A moderator reaches the author through `reviews.user_id`, which is never public.
- A name doesn't prove that someone lived there. Only the residence check does (after the MVP).
- The month, floor and side stay public, so the review form must say that neighbours may recognise the author.
