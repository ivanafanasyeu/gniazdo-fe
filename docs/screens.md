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
| Form problems | field errors, leaving with unsaved answers, email not verified yet, already reviewed this building (go to edit), country not supported |
| Result | published, held because of an email or phone number (how to fix it) |
| Edit review | filled in, building can't change, removed by moderation |

## Batches 2–6

Approved for now on 2026-12-15: [prototype](https://claude.ai/artifact/6wuAMZhYb93BypLuEJjk6w) (private link). All five batches are in one prototype so the links between pages work.

Differences from the tables below: browse is only an address search, with no list, filters or sorting; the map comes later.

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
| Settings | email and its status, delete account (asks for the password, then emails a link) |
| Delete account `/delete-account` | confirm, done, link expired or used, failed |

Built on 2026-12-17. Differences from the prototype: deleting needs a link from an email (gniazdo-be ADR 0016), except for an unconfirmed address; no language choice (G9, the header has it); logging out is here, not in the header.

## Batch 5: Home and content pages

Home (what it is, search, add a review), about, contact, documents (index and one long text page).

## Batch 6: Browse and map

| Screen | States to design |
| --- | --- |
| Browse `/browse` | address search, no results; later a map of the reviewed buildings in the visible area |
| Map marker | by rating, no reviews (grey), selected; always with a number, not colour alone |

## Decisions

Made on 2026-12-15.

| # | Question | Decision |
| --- | --- | --- |
| D1 | When does someone without an account sign up? | Before writing. They can fill in the form before the email is verified; only publishing waits for it |
| D2 | Map on phones | List first, with a button that opens the map full screen |
| D3 | Layout of the review form | One page with collapsible sections; a closed section shows a summary of its answers. Confirmed in the prototype |
| D4 | Choosing a rating | Numbers 1–5, with a hint where the scale could be unclear ("5 = quiet") |
| D5 | Background | Cream while developing; white is ready and considered for public pages at launch, see [design.md](design.md) |

## Later ideas

Not part of the MVP mockups; to be designed separately.

### Expandable map

The map can be opened larger: choose a country, then move around a big map. Two reasons to use it:

- **Finding a building by sight.** For some people this is easier than typing an address.
- **Comparing an area.** Someone looks at the reviews of several buildings on the map, for example a whole street.

Needs the buildings-by-map-area endpoint (G5 in [backend-gaps.md](backend-gaps.md)) and a map provider.

## Where the flow and the backend differ

- The header links only to pages that exist: search, "Add a review", and the account or logging in. Logging out is on the account pages. "About" comes with its page. The language is a select in the header (links in the footer without JavaScript). On phones the links are a second row; a menu button is needed only when there are more.
- `/browse` is an address search, so the menu says "Search", not "Browse". The mockup's building list with filters and sorting won't be built: people search by street. A map of the reviewed buildings in the visible area comes later (G5).
- Leaving the review form with unsaved answers (a link or the language select) opens a dialog: stay or leave. Closing the tab, reloading and going back show the browser's own message, because browsers allow no other.
- The home page has no sample review: an invented one could be taken for a real one.
- Registration must link to the terms and privacy policy before go-live, once those pages exist.
- Reviews publish at once, and are held only for an email address or phone number in the text (gniazdo-be ADR 0013).
- The building page has no map until a provider is chosen, and no "All buildings" link, because there is no list of buildings. The developer is hidden because it can't be entered yet (G8).
- Each category score shows how many people rated it, which the mockup doesn't: one rating weighs as much in the overall score as fifty (gniazdo-be ADR 0015).
- Floors are shown as plain numbers, as they are counted in Poland (0 is street level), with no words like "ground floor". Ukrainian and Belarusian count from 1, so the review form says next to the field that street level is 0.
- "Report" and "Forgot password?" are in the mockups but stay hidden until the backend has them (G11, G12).
- The mockup of a removed review says the reason was emailed. Nothing sends that yet (G11), so the page doesn't say it.
- "No reviews yet" on a building page appears only after its last review is deleted. A building nobody has reviewed has no page: the search result says so itself.

## Missing in gniazdo-be

Moved to [backend-gaps.md](backend-gaps.md).
