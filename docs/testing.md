# gniazdo-fe — how pages are built and tested

## Test first

1. Write the e2e test for the user flow ([user-flow.md](user-flow.md)). Run it and check that it fails for the right reason.
2. Write unit tests for the logic: error codes to messages, return address, dates, ratings.
3. Build the page until both pass, then tidy up.
4. Add the other states from [screens.md](screens.md), test first again.
5. Done when the flow passes on desktop and phone, with axe and the performance budget.

Rules:

- Find things by role and label, as a person would.
- e2e tests use the real backend. A mocked API would hide the differences listed in [backend-gaps.md](backend-gaps.md). Mock a response only for what the real one can't be made to do, such as an outage.
- Every test makes its own user, through the API. Tests never share data.
- A flow that waits for a page or the backend is a `test.fixme` with what it waits for, so it shows up as not working.

## Main flows

Tagged `@main`; `pnpm test:e2e:main` runs only these.

| | Flow | Waits for |
| --- | --- | --- |
| M1 | Sign up → open the link in the email → log out → log in | |
| M2 | Log in → review a known building → see it on the building page | |
| M3 | Find a new address → review it → see it on the building page | |
| M4 | Edit a held review → it is published; delete a review | |
| M5 | Delete the account → its reviews are gone | |
| M6 | Find a building → read its scores and reviews | |
| M7 | Forgot password → open the link in the email → new password → log in with it | |

## Running the tests

e2e tests need Docker and gniazdo-be next to this repo (or `GNIAZDO_BE_PATH`). It is only read: the tests build it into containers of their own, with a database in memory, Mailpit and a fake address lookup (`e2e/stack/`). Your development data isn't touched.

```
pnpm e2e:up          # optional: keep the backend running between runs; run again after gniazdo-be changes
pnpm test:e2e        # desktop and phone
pnpm test:e2e:main   # main flows only
pnpm test:perf       # performance budget
pnpm e2e:down
```

Mails sent during the tests: http://localhost:8929.

CI tests against the latest gniazdo-be `main` and prints its commit in the log. If our `openapi.json` differs, CI only warns: run `pnpm api:sync`. A page that needs a backend change passes CI once that change is in gniazdo-be `main`.

## Performance budget

Measured on the production build as a phone with a slow connection (`e2e/performance.spec.ts`). Sizes are compressed.

| What | Limit | Over the limit |
| --- | --- | --- |
| JavaScript | 15 KB on reading pages, 40 KB on forms | Fails |
| CSS | 15 KB | Fails |
| Fonts | 200 KB | Fails |
| Layout shift (CLS) | 0.1 | Fails |
| Main content visible (LCP) | 2.5 s | Reported |
| Server response (TTFB) | 800 ms | Reported |

Times depend on the machine, so they are the median of five visits and only reported. They come from a computer next to the server, so compare them with each other, not with real visits. Response to taps (INP) needs real visitors (G14 in [backend-gaps.md](backend-gaps.md)).

First measurement, 2026-12-15: Polish home page 2.8 KB JavaScript, 8.5 KB CSS, 106 KB fonts; registration 4.1, 8.8 and 167 KB. Fonts were 459 KB until we stopped loading weights we don't use: ask for single weights in `astro.config.ts`, never a range like `400 700`.
