# ScoutIQ repository audit

24 November 2026 · Baseline before the commercial intelligence implementation

ScoutIQ already has tested player and club analytics, private reporting and account security. Its starting data product is a historical showcase. The source tree has a player catalogue, match participants and results, per-appearance statistics and derived season summaries. It lacks a complete provider event warehouse, labelled tracking series and a media workspace. The highest repository risk is the presence of password-bearing database configuration and a secret setting in committed history.

## Evidence and scope

The outer local Git repository contains the application under `Scout IQ/` alongside a README and MIT licence. A read-only walk of the application examined 362 files after excluding installed environments, generated outputs, runtime caches and private environment values. Source and configuration review covered the web client, Worker proxy, FastAPI router registrations, database models and migrations, local ops/CI, starter integrations, tests and documentation. The model inventory found **23 application tables**, **17 Alembic revisions** through `20261119_0017`, **25 frontend page files**, and **44 backend/frontend test modules**. The running app's generated OpenAPI contract contains **94 operations**. An independent source-decorator inventory matched that total. See [API documentation](API_DOCUMENTATION.md).

The Python backend uses FastAPI, Pydantic, SQLAlchemy, PostgreSQL and Alembic. The client uses React, TypeScript and Vinext 1.4.6 with Vite 8.3.8 and a Cloudflare Worker. Node and Python dependencies have distinct lock/pin mechanisms. Backend storage is authoritative. The frontend proxy accepts an allowlist of API paths and headers, forwards the refresh cookie selectively, and preserves rate-limit responses.

The receipt for M1 on 19 November records 473 passing backend tests, 30 passing frontend tests, a production build, a successful Worker-to-API request, and pre/post-migration player data checks. At this audit's initial 24 November test attempt, 30 frontend tests passed. The initial typecheck hit a restricted generated build-info path and database-backed tests hit a local PostgreSQL connection failure. The fresh baseline retry passed all 473 backend tests and TypeScript checking. See [PROGRESS.md](PROGRESS.md) for follow-up evidence. Earlier successful tests establish the previous release state and should be dated when cited.

## Source and history findings

| Repository | Evidence at start | Practical consequence |
| --- | --- | --- |
| Outer application | Local `main` at `8c912fb`, one commit ahead of the locally stored `origin/main` ref at `e3f32be`. Twelve commits were reachable across local refs. | Supplying explicit Git directory and worktree paths makes history readable. Lack of implicit discovery on one command does not establish broken Git objects. The remote-tracking ref describes local knowledge. |
| Parent history and configuration | Both `8c912fb` and `e3f32be` contain `Scout IQ/backend/.env` with a database URL carrying a password and a populated secret setting. No values or hashes are reproduced. | Treat relevant credentials as exposed until the operator checks usage, rotates live or reused values and confirms the prior remote distribution. Adding the pathname to an ignore file cannot remove existing blobs. |
| Packaging | Parent HEAD contains 1,057 regular files plus the frontend gitlink. 872 regular files are installed dependencies, caches or generated files. Frontend points to `5986952`, with no parent `.gitmodules` entry at that revision. | A clean parent checkout cannot reconstruct the working frontend from the gitlink alone. Establish a reproducible source boundary before release. |
| CI discovery | The checked-in workflow is `Scout IQ/.github/workflows/verify.yml` under the outer root. | GitHub Actions discovers workflows under the repository-root `.github/workflows/`. Review job working directories and verify on the actual integration branch. |

The history review surveyed 1,093 unique parent blobs and 157 frontend blobs and their paths across reachable commits. A redacted content pass checked 227 non-generated parent blobs and all 157 frontend blobs for private-key/provider-token markers and nonempty sensitive environment settings. The tracked backend environment file matched. The frontend's single reachable commit produced no matches for those patterns. This scope omits unreachable objects, credential validity checks and a complete high-entropy secret scan. Review current remote state and third-party backups separately before external disclosure.

## What exists and how it behaves

| Area | Existing implementation and evidence | Commercial gap |
| --- | --- | --- |
| Accounts and permissions | Argon2id, short-lived JWT access tokens, rotating refresh tokens with family replay handling, account updates, explicit platform admin dependencies. Reports and watchlists scope queries by author. | Organization membership, team invitations, delegated recruitment roles and shared records. |
| Data model | Versioned migrations and foreign keys for players, clubs, seasons, competitions, dated club memberships, matches, participants, events and statistics. Exclusion constraints guard conflicting membership periods. | Persistent age/current-club fields are legacy catalogue labels. A normalized source identity/DOB/observed-date design must distinguish unknown and season-specific facts. |
| Data intake | Admin CSV schemas, atomic transactions, stable external IDs per source/kind, batch diagnostics, score consistency and readiness checks. The two trusted local loaders have different safety contracts. | Full native event coverage, provider-specific adapters and a promotion audit for the complete corpus. Current imports write globally visible catalogue rows. |
| Historical catalogue | The 19 November verified database held 520 players, 24 clubs, 380 matches and 10,277 player-stat rows. England 2017–18 contributed 515 players and 20 clubs. The five older player records have unspecified rights. | A verified full-corpus count must come from a validated staging import. Show historical dates and provenance in every exported or client-facing figure. |
| Analytics | Goals/assists, per-90s, pass completion, outcome-based goal conversion, missing-data coverage, position percentiles, similarity and rolling form. Data source, minimum minutes and season filters exist for selected methods. | Shot accuracy needs an on-target denominator/definition. Comparable source coordinates and clear semantics are needed for spatial maps, networks and richer event metrics. |
| Scouting | Private watchlists, structured observational text, recommendations, versioned reports and optimistic editing conflicts. | Reports require an existing catalogue player. No PDF, position-specific template engine, shared multi-scout evaluations, assignment or recruitment decision pipeline at baseline. |
| Frontend | Player/club search, player comparison, club comparisons, profiles, report editing/history, watchlists, account/admin pages, methodology and source notes. | Competition/match discovery as full workspaces, private video and event authoring, recruitment dashboards and organization settings. |
| Operations | Structured request logs, protected audit table/quality tools, read-only readiness plus schema head, constrained uploads for CSV, DB-backed request limiting, backup/restore commands, container and CI definitions. | A verified hosted restore, actual alerting, account/deletion lifecycle, automated browser regressions, media safe-storage controls, storage/processing quotas and tested customer isolation. |

The original five records remain locally preserved. Uncertain redistribution rights alone do not establish that they are fictional. Migration or removal should use explicit lineage, a validated replacement, a retained backup and the designated real-data environment.

## Task status

[TASK_STATUS.md](TASK_STATUS.md) classifies the incoming request at the pre-change baseline. The status matrix distinguishes delivered behavior from partially implemented building blocks. [PROGRESS.md](PROGRESS.md) records verifiable changes after that baseline. [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) identifies engineering and operational risks that affect pilot or release decisions.
