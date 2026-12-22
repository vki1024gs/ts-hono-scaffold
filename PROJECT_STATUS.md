# Project status

Scaffold version **0.4.0**. The root package manifest is authoritative.

## Delivery state

The 0.4.0 changes cover correlated diagnostics, configuration isolation and generated application verification. The verification records below describe local checks. See the commit checks on GitHub for the corresponding CI results.

| Requirement        | Implemented behavior / evidence                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Contract           | Shared ts-rest/Zod routes, request and response validation, compile-time response regression and actual client-to-Hono CRUD test.                                              |
| Requests/errors    | Central client cancellation/timeouts, safe correlated errors, request-only 400 classification, internal failures 500, API and page 404.                                        |
| Examples           | Injected isolated memory repository; stream recipe handles framing, cancellation and one user-message write per send.                                                          |
| Configuration      | Validated hosts, ports, log level and `APP_DATA_DIR`; environment overrides `.env`; local defaults stay on loopback.                                                           |
| Durable settings   | Versioned application/document identity, sequential migrations, import preview, exact-byte backup, atomic replacement, validation and rollback.                                |
| Verification       | Real ESLint boundaries, types, script and interaction tests, generated frozen installation, managed and foreground runtime checks.                                             |
| Build/runtime      | Private source workspaces, bundled Node API, static WebUI server/proxy, formatting gate and a dependency-free production projection.                                           |
| Business loop      | Native React list/create/edit/delete with loading, empty, error and retry states; independent UI and Query recipes.                                                            |
| Layout             | Lazy route configuration, error boundary, keyboard interaction, skip link, responsive layout and expansion guidance.                                                           |
| Generation         | Transactional initializer/reconfiguration, application-only generated `AGENTS.md`, single-source guide relocation, maintainer artifact removal and explicit completion notice. |
| Health             | Live/ready/status, required versus optional dependency failures, bounded/coalesced checks, build/instance identity and whole-app diagnostics.                                  |
| Service management | Strict service manifest, foreground owner, managed lifecycle JSON, effective endpoints and a shared cross-process operation lock.                                              |
| Logs               | Shared safe NDJSON events, bounded queue/files/retention, rotation/retry, failure visibility, bounded queries and dry-run archive cleanup.                                     |

## 0.4.0 local verification

- Windows, Node 24 and pnpm 10.20.0. Verified the frozen base install, frontend and server failure paths, port swaps and ignored-file isolation.
- Verified managed and foreground startup in a disposable generated project. Queried the managed log by the request ID of a real proxied 404 and checked for one matching failure.
- Repeated verification on an initialized application with a longer package scope and checked that its identity marker was unchanged.
- Verified UI, Query and stream examples separately with frozen reinstall. The optional UI library still carries a substantial bundle cost.
- Chrome at 320 CSS pixels with simulated responses and a test clipboard verified title consistency, diagnostic copy, redaction, recovery and in-page history.

## 0.3.1 verification history

- `pnpm verify`: passed with formatting, lint, typecheck, 37 Node script tests, 33 workspace tests, frontend build, bundled API build, dependency-free production projection and repository policy.
- Clean generated project: application-only `AGENTS.md`, initialization guide notice, retained `docs/scaffold` reference and recipes, frozen install, full verification, dependency-free production projection, managed start/smoke, actual proxy CRUD, deliberately mismatched build rejection, graceful stop, restart identity change, owned child-exit cleanup, foreground readiness and cross-platform graceful shutdown passed.
- Independent UI, Query and stream recipe copies: installation, full verification and frozen reinstall passed. Default installation contains none of their optional dependencies.
- Browser rehearsal: create/edit with keyboard, page 404 and 320 px viewport without horizontal overflow passed. Temporary browser tab and the owned rehearsal service were closed.
- Default dependency installation was rebuilt with the frozen lockfile. Default production JS has no chunk above Vite's 500 kB warning threshold.
- Existing default-port service was left untouched; runtime rehearsals used isolated ports.

## Limits

The example uses memory storage. Production authentication and persistent business data are application decisions. No container deployment was tested for this release. Earlier [0.3.1 CI results](https://github.com/vki1024gs/ts-hono-scaffold/actions/runs/35562317727) apply only to that revision.
