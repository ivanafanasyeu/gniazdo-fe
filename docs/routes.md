# gniazdo-fe — routes

Shared product and architecture docs: `../gniazdo-be/docs/`.

Routes follow how people browse, not API resources: people look for one building, so the building page is the centre and there is no global `/reviews/` list. The API still keeps `buildings` and `reviews` as separate resources.

Mostly server-rendered pages built from the URL; account pages are interactive.

| Route | Purpose |
| --- | --- |
| `/` | Home |
| `/browse` | Search and browse buildings |
| `/buildings/:id` | Building: info, aggregate scores, its reviews (slug later, e.g. `/buildings/<id>-warszawa-zlota-44`) |
| `/reviews/:id` | Single review permalink (share, report) |
| `/reviews/create?building=` | Create review (building may not exist yet — created on submit) |
| `/reviews/:id/edit` | Edit review |
| `/about` | About |
| `/contact` | Contact |
| `/documents` | Terms and conditions, privacy policy, review verification policy (Omnibus Directive), etc. |
| `/account` | User account, interactive edit |
| `/login` | Login |
| `/registration` | Registration |
| `/verify-email?token=` | Email verification; the backend puts this path in its emails |
| `/verification_id?return_url` | ID verification flow with an external provider — post-MVP |

Polish pages have no language prefix; the others do: `/en/browse`, `/uk/browse`, `/be/browse`. Route names stay English in every language.

UI references: [UI_references/](UI_references/).
