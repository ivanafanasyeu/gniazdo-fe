# gniazdo-fe — screens to design

Draft plan, from [user-flow.md](user-flow.md), [routes.md](routes.md) and what the API returns today. Style: [design.md](design.md).

Each batch is one clickable mockup on claude.ai, reviewed before any code. Every screen is shown on phone and desktop, in Polish, with a check of the longest Ukrainian labels. Batches are in order; a batch can be designed while the previous one is being coded.

## Batch 1: Adding a review

Approved for the MVP on 2026-12-15: [prototype](https://claude.ai/artifact/8pdqDcqsMe4wTC3dwmTDU5) (private link).

Designed first: it is the core flow and the hardest one. Includes a simple header; the full one comes in batch 2.

| Screen | States to design |
| --- | --- |
| Find the building | typing, suggestions, no match, building is new to gniazdo, search unavailable |
| Review form | tenant or owner, dates, floor, side, 11 optional ratings (at least one), text with a counter and "no personal data" hint |
| Form problems | field errors, email not verified yet, already reviewed this building (go to edit), country not supported |
| Result | published, held because of an email or phone number (how to fix it) |
| Edit review | filled in, building can't change, removed by moderation |

## Batch 2: Reading about a building

Sets the patterns the later batches reuse: header, footer, review card, score bars, empty and error states.

| Screen | States to design |
| --- | --- |
| Header, menu, footer | signed out, signed in, phone menu, language choice |
| Building `/buildings/:id` | with reviews, no reviews yet, one review, many reviews (load more), not found |
| Review `/reviews/:id` | someone else's, yours (edit, delete), held (only you see it, with the reason), removed, not found |
| Shared | page not found, something went wrong |

## Batch 3: Account entry

| Screen | States to design |
| --- | --- |
| Registration | empty, field errors, email already taken |
| Login | empty, wrong email or password (one message for both), arriving from "add a review" |
| Check your email | just registered, link sent again |
| Verify email `/verify-email` | working, done (continue where you were), link expired or used, already verified |

## Batch 4: Account

| Screen | States to design |
| --- | --- |
| My reviews | list with status, empty, delete confirmation |
| Signed-in devices | list, this device, sign out one or all |
| Settings | email and its status, language, delete account (asks for the password) |

## Batch 5: Home and content pages

Home (what it is, search, add a review), about, contact, documents (index and one long text page).

## Batch 6: Browse and map

| Screen | States to design |
| --- | --- |
| Browse `/browse` | list, map, no results, filters for country and city |
| Map marker | by rating, no reviews (grey), selected; always with a number, not colour alone |

## Decisions

Made on 2026-12-15.

| # | Question | Decision |
| --- | --- | --- |
| D1 | When does someone without an account sign up? | Before writing. They can fill in the form before the email is verified; only publishing waits for it |
| D2 | Map on phones | List first, with a button that opens the map full screen |
| D3 | Layout of the review form | One page with collapsible sections; a closed section shows a summary of its answers. Confirmed in the prototype |
| D4 | Choosing a rating | Numbers 1–5, with a hint where the scale could be unclear ("5 = quiet") |
| D5 | Background | White public pages with light grey section blocks, see [design.md](design.md) |

## Where the flow and the backend differ

- The user flow has reviews waiting for approval. In the backend they publish at once, and are held only for an email address or phone number in the text (gniazdo-be ADR 0013). The screens follow the backend.

## Missing in gniazdo-be

| Missing | Needed for | Until then |
| --- | --- | --- |
| Password reset | Batch 3: "Forgot password?" | Designed, not built. Should exist before go-live |
| Address search | Batch 1, home, browse | Designed; blocks building these parts |
| Building scores (Q14) | Batch 2, 6 | Building page works without them |
| Address in `GET /me/reviews` (it returns only a building id) | Batch 4 | One extra request per review |
| Change language of an account | Batch 4 | Language is only a site setting |
| Report a review | Batch 2 | Designed, not built. Required before go-live |
| Buildings by map area, by city | Batch 6 | Blocks batch 6 |
