# gniazdo-fe

Astro 7 site (server-rendered, TypeScript) for gniazdo, a review platform for apartment buildings. Package manager: pnpm.

Domain and content rules: @../gniazdo-be/CONTEXT.md

## Commands

- `pnpm dev` (http://localhost:4321; `/api` is proxied to gniazdo-be on :3000)
- `pnpm typecheck` · `pnpm lint` · `pnpm fmt` · `pnpm test` · `pnpm test:e2e` · `pnpm build`
- `pnpm api:sync` after the backend contract changes: copies `openapi.json` and regenerates the types
- A task is done only when typecheck, lint and tests pass. Hooks run format, lint and security patterns after each edit, and typecheck + unit tests when you stop.

## Where things are

- `docs/screens.md`, `docs/routes.md`, `docs/user-flow.md`, `docs/UI_references/` — screens to design, pages, flows, mocks
- `src/pages/[...locale]/` — pages; `src/i18n/` — languages; `src/lib/api/` — API clients; `src/styles/tokens.css` — design tokens, explained in `docs/design.md`
- `../gniazdo-be/docs/` — product, architecture, data model, compliance, decisions. The source of truth: link to it, don't copy it. Don't edit gniazdo-be from here.
- `SECURITY.md` — all security checks

## Project choices

- **UI: [Oat](https://oat.ink)** (`@knadh/oat`) with semantic HTML. Theme it through `tokens.css`. No Tailwind or other UI library.
- **React only where necessary:** try HTML, then Oat, then a small custom element. If none is reasonable, say why and ask before adding it.
- **Languages:** `pl` (no URL prefix), `en`, `uk`, `be`. No text in components: use `useTranslations`. `pl.ts` defines the keys. Links go through `localizePath`.
- **API:** use `createServerApi(Astro.request)` in pages and `api` in browser code. Never hand-write API types or edit `schema.d.ts`. Branch on the error `code`, never on `message`.
- **Mocks are for style only.** Where a mock shows data the API doesn't have (photos, reviewer names, review titles, "Overall"), follow the API.
- **TypeScript stays on 5.x** until `openapi-typescript` and `@astrojs/check` support newer versions.
- Format/lint: oxfmt + oxlint. No Prettier or ESLint.
- Git: the repo uses **SHA-256** object format, like gniazdo-be. `actions/checkout` can't clone it; workflows check out with plain git.

## Security rules

- Review text and everything else from users or the API is untrusted: no `set:html` or `innerHTML`. A reviewed exception needs `security-ok: <reason>` on the line.
- No inline scripts, event handler attributes or `style` attributes: the CSP blocks them. Don't loosen the CSP without asking.
- Redirect targets (`return_url`) must be checked to be a path on this site.
- No tokens or personal data in browser storage, URLs or logs.
- Never cache a page that depends on the signed-in user. Create the server API client per request.
- The backend decides who may do what; hiding a button is not access control.
- Never read `.env`; `.env.example` lists the variable names.

## Working rules

- Plan first for anything that adds a dependency (say why it's needed) or touches several features.
- If code and a doc disagree, stop and ask. If a change alters what a doc describes, update the doc in the same change.
- Accessibility: keyboard use, labels and WCAG AA contrast; e2e tests run axe. Never show a rating by colour alone.
- Comments explain only what the code can't: a constraint, a security or GDPR reason, a link to a doc.
