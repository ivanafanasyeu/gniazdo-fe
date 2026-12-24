# Security

## Reporting a vulnerability

Please report it privately through GitHub: **Security → Report a vulnerability** on this repository. Don't open a public issue.

## Secrets

The repository never holds a real secret: no passwords, API keys, tokens, private keys or production `.env` files. `.env.example` lists variable names with local development values only. Anything sent to the browser is public, so client-side variables are never secret.

If a secret is committed or shared by mistake, revoke or rotate it first, then remove it from history. Production secrets and the full procedure: `SECURITY.md` in gniazdo-be.

## Checks

| Where              | What                                                                                                                                                       |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Before each commit | `.githooks/pre-commit` runs [gitleaks](https://github.com/gitleaks/gitleaks) on staged changes (`brew install gitleaks`; `pnpm install` turns the hook on) |
| Claude Code        | `.claude/hooks/`: unsafe patterns after each edit; no skipping the commit hook, no force-push                                                              |
| On push and PR     | gitleaks over the whole history, Semgrep OWASP Top 10 rules, `pnpm audit`, `pnpm lint:security`                                                            |
| Before merging     | `/security-review` in Claude Code, run by a person                                                                                                         |

These catch common mistakes. They don't prove that the site meets the OWASP Top 10: access control and the login flow still need a review by a person.

### Ignored advisories

`pnpm audit` skips these (`auditConfig` in `pnpm-workspace.yaml`). Each has a date to check it again; remove it once a fixed version can be installed.

| Advisory                                                                                                                                                      | Why it's ignored                                                                                                                                                                       | Check again                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `domutils` [GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf), [GHSA-67qx-9g9r-35qr](https://github.com/advisories/GHSA-67qx-9g9r-35qr) | Comes through `astro` → `svgo` → `css-select@6`, which needs `domutils` 3, and only 4.0.3 is fixed. `svgo` runs only when the site is built, on our own SVGs, never on visitors' input | 2027-01-20, or when `svgo` moves to `css-select@7` |

## In the browser

- A strict Content Security Policy without `unsafe-inline` (`astro.config.ts`), and framing, sniffing and referrer headers (`src/middleware.ts`)
- The session is an HttpOnly cookie set by gniazdo-be; no tokens in browser storage
