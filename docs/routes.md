# gniazdo-fe — routes

Shared product and architecture docs: `../gniazdo-be/docs/`.

Routes follow how people browse, not API resources: people look for one building, so the building page is the centre and there is no global `/reviews/` list. The API still keeps `buildings` and `reviews` as separate resources.

Mostly server-rendered pages built from the URL; account pages are interactive.

| Route | Purpose |
| --- | --- |
| `/` | Home |
| `/browse?q=&country=` | Search by address in one country. There is no list of buildings. `country` isn't built yet |
| `/map` | Map of the reviewed buildings. `?country=`, where it opens, comes with the second country |
| `/buildings/:id` | Building: info, aggregate scores, its reviews (slug later, e.g. `/buildings/<id>-warszawa-zlota-44`) |
| `/reviews/:id` | Single review permalink (share, report) |
| `/reviews/create` | Create review: first the address search (`?q=`), then the form for a building we know (`?building=`) or a new one (`?source=osm&externalId=&lat=&lng=`, checked by the backend) |
| `/reviews/:id/edit` | Edit review |
| `/about` | About |
| `/contact` | Contact |
| `/documents` | Terms and conditions, privacy policy, review verification policy (Omnibus Directive), etc. |
| `/account` | Account: email and its status, the language of emails, delete the account |
| `/account/devices` | Where you're logged in; log out one browser or all |
| `/account/reviews` | Your reviews with their status; delete |
| `/delete-account?token=` | Confirm deleting the account; the backend puts this path in its emails. Deletes only on a click, because mail scanners open links. `?deleted` shows that it's done |
| `/login` | Login. `?reset` says the password was changed |
| `/forgot-password` | Asks for an email address and sends a password reset link. Says the same whether or not the address has an account |
| `/reset-password?token=` | Choose a new password; the backend puts this path in its emails. Logs out everywhere, then leads to the login |
| `/registration` | Registration |
| `/check-email` | After registration: the link was sent, send it again |
| `/verify-email?token=` | Email verification; the backend puts this path in its emails |
| `/verification_id?return_url` | ID verification flow with an external provider — post-MVP |

`/login`, `/registration` and `/check-email` take `?return_url=`, a path on this site (`src/lib/return-url.ts`).

Every page has its language in the address: `/en/browse`, `/pl/browse`, `/uk/browse`, `/be/browse`. English is the default: an address without a language is redirected to the language of the signed-in account, or to English. Route names stay English in every language.

UI references: [UI_references/](UI_references/).
