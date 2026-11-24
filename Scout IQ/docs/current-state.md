# ScoutIQ current-state audit

This document records the M0 baseline. M1 subsequently fixed the CSV issue, added rate limiting and updated the dependencies. [M1 implementation record](m1-implementation.md)

Audit date: 19 November 2026. Checkout: `C:\Scout-IQ\Scout IQ`.

This is a baseline of the existing product, before implementation of the new competitive-platform brief. Application code, migrations, dependency manifests, credentials and development data have not been changed by this audit. New work is organized as M0–M9 in [the roadmap](development-roadmap.md), separately from the earlier numbered Steps 26–50.

## Executive finding

ScoutIQ already has a substantial analytics product: player and club discovery, historical match data, contextual statistics, comparisons, private watchlists, private versioned reports and operational tooling. Preserve it. It is not yet a complete recruitment SaaS: a normal scout cannot add an unlisted private prospect, there is no recruitment pipeline, reports have no PDF export, and organization sharing and billing are absent.

Two immediate findings change the implementation order. A disposable-database reproduction shows that CSV player-stat imports can accept goals exceeding a recorded final score, although the ordinary statistics service rejects the same input. A fresh npm production-dependency audit reports six affected packages, including critical Next.js advisories. The latter establishes dependency risk; it does not establish exploitability in ScoutIQ's Vinext Worker runtime. Milestone M1 addresses these findings before expanding features.

## Inspection and verification scope

The inventory read and hashed 345 first-party source, template, test, configuration and operations files: 157 backend, 178 frontend, six deployment, one CI and three root files. Installed dependencies, generated builds, virtual environments, caches, raw downloaded datasets and actual environment values were excluded from source review. Architecture and security conclusions include focused review of authentication, authorization, reports, imports, statistics, proxying, migrations and operations. An inventory is not an exhaustive manual security review of every line or external dependency.

| Check executed on 19 November | Result | Meaning and limit |
| --- | --- | --- |
| Backend `..\.venv\Scripts\python.exe -m pytest -q`, from `backend` | **462 passed**, 49.19 seconds; one upstream TestClient deprecation warning | Disposable `scoutiq_test` database, not development/production data. Existing tests do not cover the newly reproduced CSV score gap. |
| Frontend `npm test` | **30 passed** | Node-based helper/proxy/session tests; not automated browser coverage. |
| Frontend `npm run typecheck` | **Passed** | Type consistency, not runtime or security validation. |
| Sites portable production-build helper, using existing Vinext integration | **Passed** | Worker production output built; Vinext notes that some routes cannot be statically classified. No deployment or hosted smoke test performed. |
| Python `pip check` | **Passed** | Installed dependency compatibility only; not a Python CVE audit. |
| `npm audit --omit=dev --json` | **6 affected packages: 1 critical, 3 high, 2 moderate** | Expected nonzero exit; production dependency graph only. Runtime reachability and compatible remediation remain M1 work. |
| Synthetic CSV-score reproduction in its own temporary `scoutiq_test` schema | Ordinary service **400**; import **200**, batch complete | A one-goal player record was accepted for a 0–0 finished match. Temporary schema removed afterward. Development data untouched. |

Source areas: `backend/test_*.py`, `frontend/tests/`, `frontend/scripts/run-framework.mjs`, `frontend/vite.config.ts`, `backend/app/services/imports.py`, `backend/app/services/statistics.py`. A sanitized machine-readable baseline accompanies this document bundle.

## Database baseline

The application database was inspected inside a read-only transaction. Alembic head is `20261117_0016`; there are 16 migration revisions and 22 application tables.

| Entity | Existing local count |
| --- | ---: |
| Players | 520 |
| Clubs | 24 |
| Competitions / seasons | 1 / 1 |
| Matches | 380 |
| Player-match statistics | 10,277 |
| Users / watchlists / scouting reports | 0 / 0 / 0 |
| Import batches / audit records | 1 / 33,339 |

The full ordered player-field digest at the baseline is `a205619d3945c2f13d123083f47d08266929c6d605a2f6c4a072b7532cbf64cb`. It covers `id,name,age,position,club,goals,assists,minutes_played`, not every column or table. The original five players remain in place; their earlier independently recorded digest is documented in `deploy/OPERATIONS.md`.

The catalogue combines five legacy players of unspecified redistribution rights with 515 attributed historical England 2017–18 players. Twenty licensed clubs were appended to four legacy club records. Ages are as of 13 May 2018; club labels describe the last observed club that season. These are not current squads, contracts or live statistics. The optional World Cup 2018 showcase is bundled separately and is not loaded into this database. See [data sourcing](data-sourcing.md).

## Architecture actually present

The backend is a FastAPI modular monolith with routers, services, repositories, Pydantic schemas, SQLAlchemy models and PostgreSQL. Alembic controls schema changes; normal server startup does not migrate. PostgreSQL triggers capture audit records; `btree_gist` supports non-overlapping membership constraints. Legacy root Python module aliases preserve old imports.

The frontend is an existing React 19 / TypeScript application using **Vinext 1.0.0-beta.5 and Vite 8**, with Next.js compatibility imports, Tailwind and Recharts. It builds a Cloudflare Worker through the Sites integration. It is not being served by a conventional Next.js Node server. The Next.js package is pinned to 16.3.4. The same-origin `/api` proxy forwards allowlisted paths to FastAPI; PostgreSQL remains authoritative. Starter Drizzle, connector and UI components do not establish a second football database or an implemented AI assistant. D1 and R2 bindings are unused.

There are 94 AST-decorated API handlers across 15 router modules and 25 frontend page files. These are source inventory counts, not a claim of 94 distinct business capabilities; framework-generated documentation routes are excluded.

## Models and API surface

| Domain | Existing tables | Main source/API areas |
| --- | --- | --- |
| Identity | `users`, `refresh_sessions` | `app/api/auth.py`, `users.py`; registration, login, refresh, logout, profile and password changes |
| Football catalogue | `players`, `clubs`, `competitions`, `seasons`, `player_club_memberships` | `players.py`, `entities.py`, `history.py`, `clubs.py`; discovery, CRUD and historical memberships |
| Match evidence | `matches`, `match_participants`, `match_events`, `player_match_stats` | `matches.py`, `statistics.py`; rosters, events, results and aggregates |
| Import provenance | `import_batches`, `import_identities` | `imports.py`; bounded CSV ingestion and batch results |
| Evaluation | `scoring_models` | `analytics.py`; metrics, percentiles, rankings, similarity, trends and versioned scores |
| Personal workflow | `watchlists`, `watchlist_items`, `scouting_reports`, `scouting_report_versions` | `watchlists.py`, `reports.py`; owner-only lists and report revisions |
| Administration / beta | `audit_logs`, `data_quality_runs`, `beta_feedback`, `product_events` | `admin_data.py`, `product.py`, `health.py`; quality checks, redacted audit, feedback and health |

There is no organization, membership, invitation, private prospect, recruitment candidate, private observation, entitlement, subscription or webhook-event model.

## Feature status against the new brief

“Implemented” below describes verified existing engineering scope. “Partial” means the full requested module's acceptance criteria are not satisfied.

| Requested module | Status | Existing capability | Missing work |
| --- | --- | --- | --- |
| A. Player intelligence | Partial | CRUD; combined search, sorting, SQL pagination; club/season history; provenance; per-match metrics | Rich biographies, current authorized data, private prospects, consistent competition-scoped player analytics, practical multi-season coverage |
| B. Comparison | Substantial, partial | Two to four players; per-90, peer percentiles, radar plus numeric table, season/source and minimum minutes | Competition filter throughout player cohorts; defensible evidence-based assessments; private-subject handling |
| C. Scouting reports | Partial | Technical/tactical/physical/mental/context/summary text, recommendation, observation date; editing; immutable text revisions and optimistic conflicts | Typed match/competition/role, templates, strengths/weaknesses/development, evidence links, identity/evidence snapshots, PDF and authorized sharing |
| D. Recruitment | Partial | Multiple private watchlists; a list can be named “shortlist” | Candidate states, priorities, deadlines, assignment, internal notes and decision history; configurable stages |
| E. Collaboration | Personal isolation only | Owner-only reports/lists; global viewer/admin roles | Organizations, invitations, membership roles, private/shared choices, assignments and organization isolation |
| F. Match observations/video | Not implemented as scout workflow | Administrative match events with player/minute validation | Private timestamped scout observations, timeline-to-report references, authorized video links/uploads |
| G. AI assistant | Not implemented | Methodology-driven deterministic analytics | Provider adapter, source-bound drafting, review and budgets; deferred |
| H. Development/potential | Partial | Statistical rolling and season trends | Repeated subjective attribute evaluations, projections and outcome review |
| I. Exports/sharing | Not implemented | Readable private reports and history | PDFs, comparison/shortlist documents, safe CSV, branding and controlled sharing |
| J. Subscriptions | Not implemented | Account settings | Configurable entitlements, atomic usage limits, billing state and verified idempotent webhook handling |

Club intelligence, beyond the original player scope, already includes discovery, observed squads, recorded results, home/away splits, derived points context and two-to-four club comparisons. Derived standings omit sanctions and full competition tiebreak rules.

## Earlier roadmap reconciliation

| Earlier steps | Audit result |
| --- | --- |
| 25–27 authentication, sessions, account management | Implemented and regression-tested; no recovery, verification or rate limiting yet. |
| 28–30 pagination, search, modular backend | Implemented. Legacy filter/sort endpoints still return unbounded lists. |
| 31–34 entities, seasons/transfers, matches and statistics | Implemented, with migration and validation tests. Observed membership windows are not claimed actual contract dates. |
| 35 CSV imports | Implemented with atomic batches, deduplication and provenance, **but requires the newly identified final-score consistency fix**. |
| 36–40 metrics, rankings, similarity, trends and scoring | Implemented formulas and methodology. Data sparsity and cohort limits still apply; scores are not validated probabilities. |
| 41–45 frontend, accounts, discovery, profiles and comparison | Implemented. Previous manual desktop/mobile checks were on 17 November, not repeated as browser tests in this audit. |
| 46–47 watchlists and initial reports | Implemented for that earlier scope. The new brief adds PDF, templates, evidence and sharing. |
| 48 quality and audit | Implemented controls and checks, not proof that all invalid write paths are prevented. CSV reproduction demonstrates a remaining gap. |
| 49 deployment | **Partial:** Dockerfiles, Compose, checks and local restore exist; Docker execution, hosted staging, HTTPS, alerts and hosted restore remain unverified/deferred. |
| 50 beta launch | **Partial:** landing/onboarding, demo data, opt-in feedback/event tooling and legal requirements exist. Actual recruited testers, feedback and launch validation have not happened. |

Older README statements that engineering through Step 50 is implemented must be read with those deployment and beta qualifications. They do not establish completion of the hosted or customer acceptance criteria.

## Security, reliability and technical debt

| Priority | Finding / evidence | Required response |
| --- | --- | --- |
| P0: before public exposure | npm production graph includes Next.js critical advisories and five other affected packages | M1: map runtime/build reachability; patch compatible dependencies or remove unused ones; retain framework unless a justified change is approved. |
| P0: data correctness | CSV bulk import bypasses the ordinary score ceiling and match locking | M1: shared invariant and ordered match locking, including aggregate pending rows; regression and concurrency tests. |
| P0: publication boundary | Existing import pipeline writes the publicly readable global catalogue | Do not ingest confidential customer exports here. Private dataset ownership and cohort isolation require M6; rights confirmation alone does not provide privacy. |
| P0: source publication | Legacy parent Git metadata is broken and previously tracked local development files | Do not push existing history. Review tracked paths/secrets and establish a safe repository boundary before publication. No history rewrite or credential rotation performed in this audit. |
| P1 | No application rate limiter found for login, registration, refresh or costly analytics | M1: backend enforcement with shared state, bounded retention, trusted client identity, configurable limits and tests. |
| P1 | Reports require a public `Player` FK; normal viewers cannot create players | M2: owner-private prospects and explicit subject authorization. This blocks ordinary scouts evaluating unlisted players. |
| P1 | Report versions snapshot report text, not player identity, statistics or source context | M2–M3: capture new revision context. Do not backfill invented historical snapshots. |
| P1 | No recovery/verified email, data-subject export/delete workflow, external monitoring or scheduled retention jobs | M5 release gate; exact legal/operational policies require owner approval. |
| P1 | No automated browser journey suite; 30 frontend tests focus on helpers | Add focused browser regression at M5 and earlier workflow checks where supported; current green tests are insufficient for UI sign-off. |
| P1 | New design brief differs from the green/cream UI; 294 static CSS font-size declarations are below 12px | M5 component/token remediation. Declaration counts are not computed styles or a formal accessibility audit. |
| P2 | Legacy unbounded player endpoints; repeated analytical computation; per-process operational counters | Measure representative workloads, bound/deprecate endpoints compatibly, and add scoped caching only when measured. |

Passwords use Argon2id. Access JWTs are short-lived; refresh tokens are opaque, hashed, rotating and stored in HttpOnly cookies with origin checks. Replay revokes a refresh family; password changes invalidate sessions. Frontend access tokens stay in memory. Backend ownership checks return 404 for other users' private reports/lists, including access by a global administrator. These controls must remain in all new paths.

Structured logs omit request bodies and query values. Audit triggers redact secrets, contact details and private text; the log is append-only for ordinary users. Retention tooling exists but no active schedule is verified. Backup/restore tooling was exercised locally on 17 November; that is distinct from a hosted recovery drill. No penetration test or broad Python vulnerability scan was performed in this audit.

## Repository and preservation constraints

The root Git command fails because legacy metadata refers to an unavailable `C:/Scout-IQ` location. The nested frontend repository works but has pre-existing uncommitted changes. Consequently no commit or push is appropriate for this documentation audit. Do not stage unrelated changes or repair history as a side effect.

Actual environment files were only fingerprinted privately for before/after preservation. Their values and fingerprints are not included in deliverables. The database snapshot and original source hashes are used to verify that the planning phase has not altered product code or player records.

The next approved change should be [M1: security and data-integrity baseline](development-roadmap.md#milestone-m1-security-and-data-integrity-baseline). A test pass or successful build does not make the product ready for customer data or hosted release.
