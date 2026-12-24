# gniazdo-fe — how pages are built and tested

## Test first

1. Write the e2e test for the user flow ([user-flow.md](user-flow.md)). Run it and check that it fails for the right reason.
2. Write unit tests for the logic: error codes to messages, return address, dates, ratings.
3. Build the page until both pass, then tidy up.
4. Add the other states from [screens.md](screens.md), test first again.
5. Done when the flow passes, with axe and the performance budget.

Rules:

- Find things by role and label, as a person would.
- e2e tests run on a mocked API (`e2e/mock/`), never the real backend, so they test what each page does with each answer. The backend's own rules (who may see a review, when a link expires) are tested in gniazdo-be.
- Answers are typed from `openapi.json` (`api.answer` in `e2e/support/mock.ts`): after `pnpm api:sync`, a mock the API no longer allows fails typecheck. Builders for users, buildings and reviews are in `e2e/support/data.ts`.
- Every test has a scenario of its own, picked by the session cookie, so tests never share data. A call the test didn't answer fails it.
- The map runs on an empty map file made in `e2e/support/map.ts` (`stubMap`), never the real one.
- Tests run on desktop, in English. Layout checks are tagged `@layout` and also run on a phone. One test visits every page in every language (`e2e/languages.spec.ts`).
- A flow that waits for a page or the backend is a `test.fixme` with what it waits for, so it shows up as not working.

## Main flows

Tagged `@main`; `pnpm test:e2e:main` runs only these.

| | Flow | Waits for |
| --- | --- | --- |
| M1 | Sign up → open the link in the email → log out → log in | |
| M2 | Log in → review a known building → see it on the building page | |
| M3 | Find a new address → review it → see it on the building page | |
| M4 | Edit a held review → it is published; delete a review | |
| M5 | Delete the account → confirm with the link from the email | |
| M6 | Find a building → read its scores and reviews | |
| M7 | Forgot password → open the link in the email → new password → log in with it | |
| M8 | Open the map → choose a building → read about it | |

## Running the tests

e2e tests build the site and start the mocked API; they need nothing else. Links from emails are opened directly, such as `/en/reset-password?token=t1`.

```
pnpm test:e2e        # desktop, and @layout on a phone
pnpm test:e2e:main   # main flows only
pnpm test:perf       # performance budget
```

CI doesn't run gniazdo-be. It only warns when our `openapi.json` differs from gniazdo-be `main`: run `pnpm api:sync`, and typecheck shows which mocks no longer fit.

## Performance budget

Measured on the production build as a phone with a slow connection (`e2e/performance.spec.ts`). Sizes are compressed.

| What | Limit | Over the limit |
| --- | --- | --- |
| JavaScript | 15 KB on reading pages, 40 KB on forms, 450 KB on the map | Fails |
| CSS | 15 KB, 25 KB on the map | Fails |
| Fonts | 200 KB | Fails |
| Layout shift (CLS) | 0.1 | Fails |
| Main content visible (LCP) | 2.5 s | Reported |
| Server response (TTFB) | 800 ms | Reported |

Times depend on the machine, so they are the median of five visits (three for the map) and only reported. They come from a computer next to the server, so compare them with each other, not with real visits. Response to taps (INP) needs real visitors (G14 in [backend-gaps.md](backend-gaps.md)).

First measurement, 2026-12-15: Polish home page 2.8 KB JavaScript, 8.5 KB CSS, 106 KB fonts; registration 4.1, 8.8 and 167 KB. Fonts were 459 KB until we stopped loading weights we don't use: ask for single weights in `astro.config.ts`, never a range like `400 700`.

The map on 2026-12-24: 424 KB JavaScript, 20 KB CSS, 149 KB fonts, without the map file's own data. No other page loads any of it.
