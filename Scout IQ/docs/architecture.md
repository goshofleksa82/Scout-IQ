# ScoutIQ architecture and proposed evolution

M1 implementation details and package versions are recorded in the [implementation record](m1-implementation.md). The design below is the M0 proposal.

Date: 19 November 2026. Existing architecture is verified; additions below are proposals requiring the corresponding milestone approval. See [current state](current-state.md) and [roadmap](development-roadmap.md).

## Retain the modular monolith

Keep FastAPI, PostgreSQL, SQLAlchemy, Pydantic and Alembic. Keep the existing React/TypeScript frontend, its route structure and the Vinext/Sites Worker build. Next.js compatibility dependencies do not make this a conventional Next.js deployment. No rewrite or framework replacement is justified by a preference for a recommended stack alone.

```mermaid
flowchart LR
    B[Browser: React and TypeScript] --> W[Existing Vinext Worker and same-origin API proxy]
    W --> A[FastAPI routers and authorization]
    A --> S[Domain services and repositories]
    S --> P[(PostgreSQL)]
    M[Alembic migration job] --> P
    P --> K[Protected backup and restore tooling]
```

This diagram describes the implemented application boundary, not a running hosted deployment. Current local ports are PostgreSQL 8000, API 8001 and frontend 5173. The Worker uses HTTP to reach FastAPI; no raw PostgreSQL connection, D1 football replica, microservice fleet, queue or external search cluster is needed.

Routers validate and authorize; services own domain rules and transactions; repositories centralize recurring query shapes; Pydantic validates requests and responses; database constraints and row locks protect concurrent invariants. Avoid moving business logic into React, the proxy, AI prompts or ad hoc import scripts.

## Decision register

| Decision | Recommendation | Tradeoff / approval |
| --- | --- | --- |
| Frontend runtime | Preserve Vinext and Sites integration during dependency remediation | Beta framework adds compatibility risk. Patch/prune first; changing runtime needs explicit approval if no safe compatible resolution exists. |
| Abuse controls | PostgreSQL-backed bounded rate-limit buckets in M1, no new service | Shared across API processes without Redis costs, but adds DB writes; benchmark and cap retention. Covered by proposed M1 approval. |
| Private identities | Small owner-private prospect model in M2 | Allows unlisted players without prematurely building organizations or polluting the public catalogue. Schema/API approval required. |
| Report exports | In-process, offline Python PDF renderer in M3 | ReportLab is a candidate; verify package/font licences and current advisories before adding it. Avoid remote rendering and arbitrary HTML/image fetching. |
| Organization isolation | Explicit organization memberships and scoped queries in M6 | More work than adding an `organization_id` field; all linked records, aggregates and exports need enforced scope. |
| Customer datasets | Explicit public/personal/organization data scope before proprietary statistical ingestion | Current global data model cannot safely provide this. Defer integration until demand and licence review. |
| AI, billing and uploads | Disabled until dedicated approved milestones | Limits cost and privacy surface; no placeholder should imply these features already work. |

## M1 security and data integrity

The package audit flags Next.js 16.3.4, plus sharp, source-map-js, zod, fast-uri and baseline-browser-mapping. Advisory applicability depends on imported functionality and the generated runtime. Source search found no application use of `next/og`, `next/image`, ImageResponse, `use cache`, `use server` or Zod in the searched application paths; that alone does not prove no reachable vulnerable transitive code. Inspect Vinext aliases, generated handlers and dependency paths before a release decision.

Primary advisory examples: [Next ImageResponse](https://github.com/advisories/GHSA-vcvr-r3jv-pc5j), [Next SVG optimization](https://github.com/advisories/GHSA-2464-fhr4-w9xw), [Zod collection validation](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). npm suggested Next 16.4.6 and Zod 4.6.7 at audit time; those are remediation candidates, not verified compatible choices. Never apply `npm audit fix --force` as the implementation plan. Review dev/build dependencies and Python advisories too; `pip check` does not cover them.

CSV player-stat ingestion must use the same score/event/minutes invariants as ordinary writes. Lock affected matches in stable ID order; validate aggregate existing plus genuinely new rows, accounting for idempotent duplicates. Check final-score upper bounds and event lower bounds with the existing own-goal semantics. All relevant import and ordinary match/stat write paths must coordinate on the same locks. Preserve the existing atomic batch contract and useful row diagnostics. Reject an invalid batch without persisting its candidate football records.

Proposed rate-limit storage is a small bucket table keyed by a keyed digest of the bounded identity/action/window, with count and expiry. Atomic PostgreSQL updates enforce limits across processes. Limit login/registration/refresh and expensive analytics; authenticated work uses user identity, while unauthenticated limits consider both account identifier and trustworthy network identity. Do not store raw email, password, tokens or unrestricted IP history in limiter/audit rows. Expire buckets and test concurrent requests and clock boundaries.

The existing proxy does not establish a forwarded-client-IP trust chain. Do not trust an arbitrary `X-Forwarded-For` value. Document configured ingress peers; strip browser-supplied identity headers; accept a forwarded identity only across a verified ingress boundary. Use safe peer/account limits until a hosting topology is chosen, and report shared-proxy/NAT limitations. Return 429 with `Retry-After`; keep readiness probes functional. Defaults are configurable through validated settings and example files; never rewrite real environment files.

## Personal prospects and report subjects

M2 proposes `PrivateProspect(owner_id, name, observed_position, observed_club_text, optional_age, age_as_of, optional_catalog_player_id, created_at, updated_at)`. Minimize personal data; owner-only authorization applies to search, detail, edits and references. A catalogue link is explicitly selected and checked, never inferred from a matching name.

Existing reports retain their public `player_id` references. Add an optional private-prospect reference with a database constraint that exactly one subject reference is present. Verify private-prospect ownership in the same transaction as a new report. New revisions capture the selected identity and subject/source context. Use an additive, reviewed migration and preserve old payload compatibility for public-player reports.

M4 candidates similarly reference exactly one public player or authorized private prospect. This small model is preferable initially to a global `Player` record with a hidden UI flag: the latter would expose proprietary identities through existing public reads and analytics. Do not implement a general organization platform just to let one scout enter an unlisted prospect.

## Report revisions and exports

M3 extends existing report fields with versioned templates, optional typed match/competition references, observed role, strengths, weaknesses, priorities and evidence references. Keep text for unlisted fixtures. A report version stores its content schema version, template version, identity snapshot and bounded selected evidence/methodology snapshot. Legacy versions lacking snapshots render with an explicit limitation; do not pretend current catalogue values are historical facts.

Proposed route: `GET /reports/{id}/versions/{version}/pdf`. Reuse backend owner checks before retrieving any revision or generating output. Use `Cache-Control: no-store`, correct `application/pdf`, safe `Content-Disposition` filenames, and request IDs. Do not place bearer tokens in URLs. The proxy needs an explicit allowlist for export headers; the browser API client needs authenticated binary handling and safe object-URL cleanup.

Render only approved layouts, escaped text and bundled licensed fonts/assets. Do not retrieve user-supplied remote logos, URLs, HTML, SVG or video during generation. Bound content, rendering work and download size. PDFs contain source/date/coverage limits and distinguish measured facts from opinions. Test Unicode, long sections, page breaks, missing metrics, old revisions, permission failures and concurrent edits. A stable revision's content must remain stable across later catalogue edits, subject to lawful privacy deletion/redaction.

Organization branding and controlled sharing come after M6. Any later share grant needs a selected revision, recipient or unguessable hashed token, expiry/revocation, authorization checks and no search indexing. Anonymous public links are not the MVP default. Regeneration of a revoked grant must not restore access.

## Personal recruitment model

Proposed M4 entities: `RecruitmentStage`, `RecruitmentCandidate`, `CandidateEvent`, plus private notes if separate permissions or retention require them. Every record has an owner; a candidate retains subject, stage, priority, deadline, optional linked watchlist/report revision, archive state and optimistic version. Stage IDs are stable when labels/order change. Event history records stage transitions, decision rationale and actor/time; it must not log access tokens or duplicate sensitive assessment text unnecessarily.

Queries scope ownership before filtering, counting or joining. No cross-owner references are accepted. “Shortlist” is a candidate-stage/view concept; watchlists remain lightweight collections. Assignment is to self until organizations exist. Time storage uses UTC and date-only deadlines where appropriate; the UI states the date semantics rather than silently shifting a deadline across time zones.

## Organization evolution, separately approved

M6 adds `Organization`, `OrganizationMembership` and `OrganizationInvitation`. Organization roles such as owner, administrator, scout and viewer are separate from the existing global `User.role` viewer/admin. Central dependencies resolve active membership and permitted action. An organization administrator cannot administer the global catalogue unless independently authorized.

Personal records remain private by default after joining a team. Sharing or transfer is explicit, with permission and provenance checks. Every organization-owned report, candidate, observation, export and file has a consistent owning scope. Enforce membership in list/detail/write/history/export paths; use composite constraints or equivalent validation so child records cannot reference another organization's parent. Permission changes and membership removal take effect on subsequent requests and invalidate relevant caches/grants.

Negative tests must cover two organizations, personal records, membership removal, role downgrade, invitation replay/expiry, cross-scope FK references and aggregate/count leakage. PostgreSQL row-level security is a possible later defense in depth; it is not currently implemented and cannot replace application authorization. Do not claim tenant isolation after adding only a model field or hiding navigation.

## Data-scope and analytical boundaries

Current football catalogue data is publicly readable, while reports/watchlists are owner-private. Retain that separation for authorized public data. Before customer-specific statistical ingestion, introduce an explicit dataset ownership/scope contract covering raw rows, source identities, matches, metrics, cohorts, aggregate counts, cache keys, exports and provenance. “User uploaded it” is neither a redistribution licence nor a visibility setting.

Cohort filtering must use the same season, competition, provider/metric definition, position and minutes policy for target values and peers. Current player analytics accept season/source but do not consistently expose competition filtering; close this in M5 before implying cross-league comparability. Club analytics already have competition context. Show coverage and sample size; preserve nulls. Do not infer missing tackles, progressive actions or contemporary squads from historical events. No league-strength adjustment or calibrated talent probability is currently validated.

## Operations, costs and migrations

Continue a single relational datastore and two application deployables. Use distinct runtime/migration DB privileges, independent dev/test/staging/production URLs and signing secrets. PostgreSQL hosting must support the required extensions, triggers and backup tools. Keep frontend API origin server-side; do not expose database or JWT credentials in client bundles. Treat cookies, backups, logs and report PDFs as private.

Additive migrations need reviewed forward paths, upgrade tests from the current head, drift checks and a safe restore plan. Use backups before development/hosted changes; never downgrade or reset a data-bearing database automatically. A newly created empty test schema/database is the only place for destructive test cleanup.

No recurring service is activated by this plan. [The roadmap](development-roadmap.md) records budget envelopes and approval gates. Hosted monitoring, backup schedules, email delivery and domain/TLS remain provider-dependent. Retention tooling is not a retention schedule until configured and verified. Use [the launch checklist](launch-checklist.md) to establish release evidence.
