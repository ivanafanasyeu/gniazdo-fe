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

Browse has its own mockup with the map: see batch 6.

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
| Registration | empty, field errors, leaked password, email already taken, too many tries |
| Login | empty, wrong email or password (one message for both), too many tries, arriving from "add a review" |
| Check your email | just registered, link sent again |
| Verify email `/verify-email` | working, done (continue where you were), link expired or used, already verified |

## Batch 4: Account

| Screen | States to design |
| --- | --- |
| My reviews | list with status, empty, delete confirmation |
| Signed-in devices | list, this device, sign out one or all |
| Settings | email and its status, delete account (asks for the password, then emails a link) |
| Delete account `/delete-account` | confirm, done, link expired or used, failed |

Built on 2026-12-17. Differences from the prototype: deleting needs a link from an email (gniazdo-be ADR 0016), except for an unconfirmed address; no language choice: the header's language select also sets the language of emails, and the account page shows it (without JavaScript, the footer links change only the page); logging out is here, not in the header.

## Batch 5: Home and content pages

Home (what it is, search, add a review), about, contact, documents (index and one long text page).

## Batch 6: Browse and map

Approved on 2026-12-22: [canvas](https://claude.ai/artifact/Q1t8vvBCBubQFvM1hrrnAX) (private link). Map choice and marker rules: [design.md](design.md#map).

Two separate pages, the same on phones and computers. There is no list of buildings.

The map was built on 2026-12-24. Differences from the canvas: groups at every zoom instead of city labels; no country select until there is a second country; the page keeps its header on phones, and the OpenStreetMap credit is at the top there.

- **Search `/browse`**, for people who know the address: country, address, results below, and a link to the map. No map here. The country is required and always has a value, because streets repeat between countries. The city is typed with the address: the search matches every word, and there are too many cities for a select.
- **Map `/map`**, for people who want to look around. It asks for the visitor's location when it opens and shows their area. If they refuse, don't answer or are outside the supported countries, it shows the whole country, without an error. "Near me" asks again. The country only sets where the map opens: it shows every reviewed building in the visible area, also just across a border.

| Zoom | What the map shows |
| --- | --- |
| Country | Reviewed buildings in groups with their number, where the buildings are. The base map prints the city names (gniazdo-be ADR 0018) |
| City | Reviewed buildings with their scores; a group with a count where there are too many |
| Street | The same, plus the shapes and house numbers of all buildings from the base map |

| Screen | States to design |
| --- | --- |
| Search `/browse` | empty, results, no results |
| Map `/map` | country, the visitor's area, street, selected building, loading, failed (leads to the search), no reviewed buildings in the area |
| Map marker | by rating, selected, focused, group: always with a number, not colour alone. The visitor's location: a dot without a number |

## Decisions

Made on 2026-12-15.

| # | Question | Decision |
| --- | --- | --- |
| D1 | When does someone without an account sign up? | Before writing. They can fill in the form before the email is verified; only publishing waits for it |
| D2 | Map on phones | Changed on 2026-12-17: search and map are separate pages on every screen size. It was "list first", and there is no list |
| D3 | Layout of the review form | One page with collapsible sections; a closed section shows a summary of its answers. Confirmed in the prototype |
| D4 | Choosing a rating | Numbers 1–5, with a hint where the scale could be unclear ("5 = quiet") |
| D5 | Background | Cream while developing; white is ready and considered for public pages at launch, see [design.md](design.md) |

## Later ideas

Not part of the mockups; to be designed separately.

- **Adding a review by clicking a building on the map.** The map shows the shapes of buildings without reviews, but they can't be clicked; a link leads to the address search instead. Wait until people ask for it: it needs another endpoint: which building is at a clicked point. The database doesn't know, because a building is stored with its first review.

## Where the flow and the backend differ

- The header links only to pages that exist: search, "Add a review", and the account or logging in. Logging out is on the account pages. "About" comes with its page. The language is a select in the header (links in the footer without JavaScript). On phones the links are a second row; a menu button is needed only when there are more.
- `/browse` is an address search, so the menu says "Search", not "Browse". The mockup's building list with filters and sorting won't be built: people search by street or explore the map. The map is a page of its own (batch 6).
- Leaving the review form with unsaved answers (a link or the language select) opens a dialog: stay or leave. Closing the tab, reloading and going back show the browser's own message, because browsers allow no other.
- The home page has no sample review: an invented one could be taken for a real one.
- Registration must link to the terms and privacy policy before go-live, once those pages exist.
- Reviews publish at once, and are held only for an email address or phone number in the text (gniazdo-be ADR 0013).
- The building page has no map yet, and no "All buildings" link, because there is no list of buildings. The developer is hidden because it can't be entered yet (G8).
- Each category score shows how many people rated it, which the mockup doesn't: one rating weighs as much in the overall score as fifty (gniazdo-be ADR 0015).
- Floors are shown as plain numbers, as they are counted in Poland (0 is street level), with no words like "ground floor". Ukrainian and Belarusian count from 1, so the review form says next to the field that street level is 0.
- "Report" is on every published review except your own, and opens a dialog. Anyone can report, signed in or not (gniazdo-be ADR 0025); an email field appears only when signed out. The dialog promises a confirmation email only if we have an address.
- "No reviews yet" on a building page appears only after its last review is deleted. A building nobody has reviewed has no page: the search result says so itself.

## Missing in gniazdo-be

Moved to [backend-gaps.md](backend-gaps.md).
