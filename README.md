# gniazdo-fe

> **Status:** a portfolio project, designed and built as if for production. Early stage: the foundation and design tokens are in place, the screens are being designed.

Frontend of **gniazdo**, a review platform for apartment buildings. People rate what it is like to live in a building (noise, temperature, neighbours, managing company…) to help others before buying or renting. Poland first, EU shortly after.

Stack: Astro (server-rendered) · [Oat](https://oat.ink) · TypeScript. Languages: English (default), Polish, Ukrainian, Belarusian.

The API and the shared docs (product, architecture, data model, compliance, decisions) live in a separate repo, [gniazdo-be](https://github.com/ivanafanasyeu/gniazdo-be).

## Docs

| File                                         | Contents                                                      |
| -------------------------------------------- | ------------------------------------------------------------- |
| [docs/screens.md](docs/screens.md)           | Screens to design: order, states, what the backend is missing |
| [docs/routes.md](docs/routes.md)             | Pages and their addresses                                     |
| [docs/user-flow.md](docs/user-flow.md)       | User flows                                                    |
| [docs/testing.md](docs/testing.md)           | Test first, main flows, performance budget                    |
| [docs/backend-gaps.md](docs/backend-gaps.md) | What gniazdo-be is missing                                    |
| [docs/design.md](docs/design.md)             | Colours, fonts, shapes and how to use them                    |
| [SECURITY.md](SECURITY.md)                   | Reporting vulnerabilities, security checks                    |
| [CLAUDE.md](CLAUDE.md)                       | Project choices and rules, for AI agents and people           |

## Setup

Needs Node 24, pnpm (`corepack enable`) and [gitleaks](https://github.com/gitleaks/gitleaks) (`brew install gitleaks`). `pnpm install` turns on a pre-commit hook that checks staged changes for secrets.

```bash
pnpm install
cp .env.example .env
```

## Run

```bash
pnpm dev              # http://localhost:4321
```

Requests to `/api` go to gniazdo-be at `API_URL` (default http://localhost:3000). In production, list this server and the reverse proxy in gniazdo-be's `TRUSTED_PROXIES`: we pass the visitor's address on in `X-Forwarded-For`, and without it every visitor shares one rate limit. To start gniazdo-be, follow [its README](https://github.com/ivanafanasyeu/gniazdo-be#run).

Production build: `pnpm build`, then `pnpm start`. In production a reverse proxy must send `/api` to the backend; the built server doesn't do it. So with `pnpm start` alone, pages load but forms such as sign-up and login fail: use `pnpm dev` for development.

## API types

Types are generated from the backend's OpenAPI spec, never written by hand. With gniazdo-be checked out next to this repo:

```bash
pnpm api:sync         # copy openapi.json and regenerate the types
pnpm api:types        # only regenerate, from the committed copy
```

## Test, lint, format

```bash
pnpm typecheck
pnpm lint             # oxlint + unsafe HTML patterns
pnpm fmt              # oxfmt
pnpm test             # unit
pnpm test:e2e         # builds the site, then Playwright + accessibility checks on a mocked API
pnpm test:perf        # performance budget, same setup
scripts/test-hooks.sh # the Claude Code hooks
```

The first `test:e2e` run needs a browser: `pnpm exec playwright install chromium`.
