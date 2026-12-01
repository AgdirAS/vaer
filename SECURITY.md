# Security

## Reporting a vulnerability

Please email **hei@agdir.no** or use GitHub's private vulnerability reporting under **Security → Report a vulnerability**.
Do not open a public issue. We will acknowledge the report within a few working days.

## How deployment secrets are protected

This repository is public, but the deployment credentials are not readable by anyone outside Agdir:

- **Secrets are stored only in the GitHub Environment `production`.** That environment accepts deployments from the `main`
  branch only, so a job on any other branch or tag cannot read them.
- **The deploy workflow has no `pull_request` or `pull_request_target` trigger.** `deploy.yml` runs on `push` to `main`,
  on a schedule and manually. Pull requests are checked by `ci.yml` and `codeql.yml`, which use the plain `pull_request`
  trigger: they run with a read‑only token and no secrets, so code from a fork can build and test but cannot deploy or
  read credentials. `pull_request_target` is never used.
- **Forks never deploy.** The job selects the `production` environment only when `github.repository == 'AgdirAS/vaer'`,
  and the deploy steps are skipped in any other repository.
- **Least privilege.** The Cloudflare token can only edit Cloudflare Pages in the Agdir account. It has no access to DNS,
  zones, Workers outside Pages, or billing. `GITHUB_TOKEN` is read‑only (`permissions: contents: read`), and checkout
  does not keep it in `.git/config` (`persist-credentials: false`).
- **Pinned actions.** Every third‑party action is pinned to a full commit SHA; Dependabot proposes updates weekly.
- **Scanning.** GitHub secret scanning with push protection, Dependabot security updates and CodeQL are enabled.
- **Secrets are never written to the repository or to logs.** GitHub masks them in output. Workflow steps only test
  whether they are present and pass them to `wrangler` through environment variables.
- **No secrets in the browser.** The site has no API keys. Weather data goes through the server‑side `/data` endpoint,
  which calls MET Norway without any credentials.

## Maintainer checklist

- Only maintainers can push to `main`. Keep branch protection on `main`: force pushes and deletion are blocked, and the
  `ci` check must pass before a pull request can be merged.
- Review every change to `.github/workflows/` with extra care. A workflow change merged to `main` runs with the secrets.
- Rotate `CLOUDFLARE_API_TOKEN` if a maintainer leaves or a leak is suspected: create a new **Pages Edit** token,
  update the `production` environment secret, and delete the old token in the Cloudflare dashboard.
- Never commit `.env` files, API keys (for example `OPENAI_API_KEY` for `scripts/gen-landscape.ts`) or Cloudflare tokens. `.env` is git‑ignored.
