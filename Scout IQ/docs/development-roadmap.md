# ScoutIQ development roadmap

Date: 19 November 2026. These milestones implement the new platform brief; they do not renumber the earlier Steps 26–50. **M0 and M1 are complete. M2 is the next proposed milestone.** [M1 implementation and test record](m1-implementation.md)

## Sequence and estimates

Estimates assume one experienced engineer, seven focused engineering hours per day, building on this checkout. They include meaningful tests and documentation but exclude data procurement, legal advice, customer scheduling, provider approval queues and ongoing support. Add 25–35% planning contingency; a solo founder learning unfamiliar components may need substantially longer. These are ranges, not fixed delivery commitments.

| Milestone | Outcome | Estimate | Dependencies | Status |
| --- | --- | --- | --- | --- |
| M0 | Baseline, public competitor research and seven planning documents | Delivered in this audit | Existing source and disposable test DB | Complete |
| M1 | Security and data-integrity baseline | 4–7 days / 28–49 h | Approved on 19 November 2026 | **Complete locally** |
| M2 | Private prospects and reliable report-subject history | 5–8 days / 35–56 h | M1; subject-schema approval | Planned |
| M3 | Professional report templates and revision-specific PDF | 5–8 days / 35–56 h | M2; renderer/font review | Planned |
| M4 | Personal recruitment tracking, shortlist and useful dashboard | 5–8 days / 35–56 h | M2/M3; workflow approval | Planned |
| M5 | Professional UI, external-pilot readiness and task validation | 6–10 days / 42–70 h | M1–M4; legal/account/hosting decisions | Planned; hosted work deferred |
| M6 | Organization collaboration, sharing and private data scope | 10–18 days / 70–126 h | M5 evidence of team demand; scope/licence approval | Later |
| M7 | Private match observations and longitudinal evaluations | 8–14 days / 56–98 h | Reliable M3 reports; M6 for team scope | Later |
| M8 | Configurable entitlements and test-mode billing infrastructure | 5–9 days / 35–63 h | Validated plans/limits; no live payments | Later |
| M9 | Optional evidence-bound AI drafting | 5–10 days / 35–70 h | Reliable observations/reports; privacy/cost approval | Later |

M1–M5 total **25–41 engineer-days / 175–287 hours** before contingency; approximately **32–56 days / 219–388 hours** with the stated buffer and rounding. At 35 focused hours per week this is roughly 6–11 weeks, excluding external waiting. At 25 focused hours per week allow roughly 9–16 weeks plus waiting. Later milestones are separate investments; do not commit them before validating the core. Automatic video analysis, live tactical engines and a large commercial data integration are outside these estimates.

## Milestone M0: audited planning baseline

Objective: establish what works, what is missing, what competitors publicly offer and what may safely be built next.

Delivered: `current-state.md`, `competitive-analysis.md`, `product-requirements.md`, `architecture.md`, this roadmap, `data-sourcing.md` and `launch-checklist.md`. Existing code and data were preserved. Fresh checks: 462 backend tests, 30 frontend tests, TypeScript check and production Worker build passed. M0 identified the npm advisories and inconsistent CSV score handling subsequently addressed in M1. See current-state for scope and limitations.

Repository workflow: no commit or push. The parent checkout's Git metadata points to an unavailable path; the nested frontend repository has unrelated uncommitted work. Documentation is delivered as reviewed files and a separate archive. Repairing or publishing legacy history needs a separate safe-source review.

## Milestone M1: security and data-integrity baseline

**Approved and completed locally on 19 November 2026.** The original estimate was 4–7 days.

Objective: resolve the reproduced import integrity gap, assess/remediate affected dependencies and add essential backend abuse controls while preserving working analytics, authentication, clubs, reports and watchlists.

Affected existing files: `frontend/package.json`, `frontend/package-lock.json`, build/runtime configuration only if necessary for a compatible fix; `backend/app/services/imports.py`, `statistics.py`, `matches.py`; `backend/app/core/config.py`, `dependencies.py`, application/router integration; related backend/frontend tests; `.github/workflows/verify.yml`; these documents. Proposed additions: shared invariant/rate-limit services and, if approved within M1, a `RateLimitBucket` model plus additive Alembic migration and expiry tooling. Final touched files follow source investigation, not a mass refactor.

Implementation order:

1. Record installed dependency paths and advisory reachability in runtime and build. Prefer compatible patch upgrades or removal of unused dependencies. Check dev/build and Python dependencies too. Validate Vinext/Sites compatibility. If safe resolution requires replacing the runtime or an incompatible architectural change, present that decision before proceeding.
2. Share statistics consistency rules across ordinary writes and CSV imports. Lock affected match rows in stable order; validate existing plus new batch totals, source events and final scores without double-counting idempotent rows. Preserve atomic imports and no-overwrite behavior.
3. Add backend rate limits for account/session abuse and expensive analytics using existing PostgreSQL. Validate shared counters, expiry, privacy-preserving keys, identity/ingress trust and conservative proxy behavior; return 429 and `Retry-After`. Do not add paid Redis or silently trust browser-supplied forwarding headers.
4. Add focused regression/concurrency tests and dependency review/check guidance to CI. Rerun applicable suites and build; document unresolved advisories precisely rather than claiming zero risk.

Measurable acceptance:

- The current 0–0-match/one-player-goal CSV reproduction is rejected; no candidate statistic is inserted. An import containing individually valid rows whose combined goals exceed the score is also rejected.
- Valid imports, exact idempotent reimports, rollback, missing metrics and own-goal cases still behave correctly. Concurrent CSV/ordinary stat/result updates cannot bypass the score invariant or deadlock under the tested ordering.
- Every affected package has an updated audit disposition: remediated version, removed dependency or justified reachability assessment. No known reachable critical/high issue is silently accepted. Any unavoidable residual release risk is explicitly reported for approval.
- Rate limits are enforced by the backend across at least two application sessions/process contexts, cannot be bypassed with forged identity headers, expire correctly and do not expose account existence. Normal refresh and owner-private workflows pass.
- All existing 462 backend and 30 frontend tests remain green, with new relevant tests; typecheck and production Worker build pass. Migration upgrade/drift tests pass if schema changes. Environment files and all original player records retain their baselines.

Not part of M1: prospect/report/product redesign, provider provisioning, real payments, AI, data acquisition, repository history repair or migration of a hosted database. Applying any migration to the existing development database requires the normal backup/review procedure; no environment file is rewritten. Milestone approval does not authorize a framework rewrite or paid service.

Recorded results include 473 passing backend tests, 30 passing frontend tests, clean npm audits, and a successful local Worker/API smoke test. Migration `20261119_0017` passed the schema and data preservation checks. [Full M1 results](m1-implementation.md)

## Milestone M2: private prospects and report-subject history

Objective: let a normal scout evaluate an unlisted player privately, with accurate revision identity. Estimate 5–8 days; medium complexity. Depends on M1 and subject/schema approval.

Files/models: new private-prospect model/schema/service/router, `app/models/reports.py`, `app/schemas/reports.py`, `app/services/reports.py`, report routes and additive migration; frontend prospect/create/report selection, API types and proxy allowlist. Extend relevant audit redaction without exposing private identity text.

Acceptance: owner can create/search/edit a minimal private prospect; another owner and a global admin cannot read it through product APIs; arbitrary cross-owner report links are rejected. Reports target exactly one catalogue player or owned prospect. Existing report APIs and rows remain valid. New revision identity snapshots survive later subject edits; historical missing snapshots are labeled honestly. Explicit optional catalogue linking never auto-merges names. Test constraints, authorization, stale writes, migration upgrade and original-data preservation.

Verification/result: run focused prospect/report tests, full backend regression, frontend tests/typecheck/build and the create-prospect→report journey. Record actual results and update this roadmap before M3. Status: planned, no models added.

## Milestone M3: professional reports and PDF

Objective: produce a professional customer deliverable from a specific evidence-based report revision. Estimate 5–8 days; medium complexity. Depends on M2 and approved report/template scope.

Files/models: report models/schemas/services/API and migration for structured fields, template/schema versions and bounded evidence snapshots; new offline PDF service; frontend reports/editor/history/download; `frontend/lib/proxy.ts` and API binary helper; dependency/font notices and tests. Evaluate the current maintained PDF package and licence before installation; do not activate a paid renderer.

Acceptance: report supports typed or unlisted match/competition context, role, strengths/weaknesses/development, optional anchored ratings and source references. Save/edit/history/conflict semantics survive. Owner downloads a chosen revision as PDF, with Unicode, correct page flow and provenance; other identities get the same denial as report reads. No public cached PDFs, token URLs, arbitrary fetches or executable HTML. Legacy text-only versions remain readable and explicitly limited. Test rendering, version stability, missing data, oversized content and authorization. Review rendered representative PDFs visually before declaring layout complete.

Verification/result: report/PDF unit and API tests, full regression, frontend tests/typecheck/build, manual report and PDF review. Record package/licence choices, results and actual examples; update roadmap. Status: planned.

## Milestone M4: personal recruitment and dashboard

Objective: make candidates and next actions usable beyond a named list. Estimate 5–8 days; medium complexity. Depends on M2/M3 and approval of the personal workflow.

Files/models: new `RecruitmentStage`, `RecruitmentCandidate`, `CandidateEvent` and optional private-note entities; migration, scoped services/routes/schemas; frontend pipeline/candidate/dashboard screens and existing watchlist/compare integrations; safe CSV export and tests.

Acceptance: personal configurable stage order, priority, deadline, self-assignment, notes, shortlist view, archival and attributable decision history. Exactly one authorized subject per candidate; linked reports/revisions belong to the same owner. Renamed/reordered stages retain history; removing a used stage requires reassignment. Optimistic edits prevent lost changes. Dashboard uses the owner's real due actions and recent work. CSV export is owner-scoped and formula-safe. Statistical comparison remains unavailable where evidence is missing, with no synthesized numbers. Test cross-owner joins, counts, transitions, date boundaries, conflicts and exports.

Verification/result: workflow API tests and full regression; frontend checks/build; realistic create→observe/report→shortlist→decision journey. Record results and update roadmap. Status: planned.

## Milestone M5: professional design and external pilot readiness

Objective: make the focused workflow readable, reliable and ready for a small real-user evaluation. Estimate 6–10 days; medium-high complexity. Depends on M1–M4 and owner decisions for hosted release, legal policies and email delivery.

Files/models: frontend theme/global CSS, reusable navigation/table/form/chart/report components and existing page routes; player analytical schemas/services for consistent competition filtering; account recovery/verification models/routes/migration and frontend; CI browser journeys; operational retention/monitoring and legal requirements. Update earlier broad completion wording where appropriate. Preserve the frontend framework and club features.

Acceptance: navy/charcoal system with white/gray text and restrained blue, readable type sizes, responsive tables/charts, keyboard focus and labels, contrast checks, numeric chart alternatives and reduced-motion behavior. No decorative arrows or meaningless status indicators. Five key account/discovery/report/recruitment journeys pass browser checks at desktop and phone sizes, including API errors and empty states. Player comparison uses consistent competition/source/season/minutes filters. Recovery/verification uses single-use expiring hashed tokens, enumeration-resistant responses and tested invalidation; delivery service and costs need approval. Private data export/delete and retention policy are exercised on synthetic accounts.

Hosted release additionally requires an approved provider, independent credentials, TLS, a hosted migration/smoke test, scheduled backups/retention, alert delivery and an actual isolated restore drill. Hosting remains deferred; local readiness may complete separately but **external pilot readiness cannot be marked complete without these gates**. Do not invent a deployed URL or call Docker tested without running it.

Validation/result: representative performance measurements with conditions; current dependency checks; full tests/typecheck/build; automated and manual UI checks; completed [launch checklist](launch-checklist.md). Conduct five authorized user task sessions and record actual feedback against PRD targets. Customer scheduling and legal/provider waiting are outside the engineering estimate. Status: planned.

## Milestone M6: organizations, sharing and private datasets

Objective: support a small team without leaking personal or other-team data. Estimate 10–18 days; high complexity. Depends on proven personal workflow demand and explicit organization/data-scope approval.

Files/models: `Organization`, `OrganizationMembership`, `OrganizationInvitation`, scoped ownership on reports/candidates/observations/files, dataset scope and provenance; shared authorization/query helpers, migrations, organization UI and account switcher. Extend report/comparison/shortlist PDFs with permitted organization branding and controlled access. Current public imports must not ingest confidential customer exports before this scope is complete.

Acceptance: backend role matrix, one-time expiring hashed invitations, verified recipient acceptance, explicit personal-to-team sharing and immediate removal/downgrade enforcement. No automatic sharing when joining a club. Every list/read/history/export/count/cache/cohort observes scope, including child references. Publicly authorized data remains separate from private provider/customer records. Two-organization and personal-isolation negative tests pass; global admins are not automatically club members. Controlled read-only grants expire/revoke and reference an authorized revision. Provider rights are recorded before private imports are enabled.

Verification/result: migration and cross-tenant suite; analytical cohort-leak tests; full regression; organization/invitation/sharing UI journeys; permission matrix and licence review recorded. Status: later, not started.

## Milestone M7: observations and development review

Objective: collect timestamped human evidence and review repeated evaluations over time. Estimate 8–14 days; medium-high complexity. Depends on M3/M6 when shared work is supported.

Files/models: `ScoutingObservation`, evidence references and versioned `PlayerEvaluation`/attribute ratings with approved ownership; match/report integrations and timeline/development UI. Keep private observations separate from public administrative match-event facts.

Acceptance: manual timestamped player notes, match metadata, authorized video links and an observation timeline can support reports. Repeat evaluation history shows attribute anchors, changed recommendations, subjective potential and later outcomes. Potential percentages are labeled subjective unless scientifically validated. Link-only mode makes no remote download. Uploads remain disabled until an approved private storage/quota/scanning/retention design is implemented. Test ownership, removed access, timestamps, evidence snapshots, no-data states and subjective labels.

Verification/result: observation/development API and UI tests, full regression/build and practical capture sessions. Record whether phone capture improves real task completion. Status: later.

## Milestone M8: entitlement and billing preparation

Objective: prepare Free/Scout/Agency/Club limits without activating charges. Estimate 5–9 days; medium complexity. Depends on validated product packaging and approval of configurable plan definitions.

Files/models: plan/entitlement configuration, `Subscription`, usage ledger/counters and `WebhookEvent`; backend enforcement and signed webhook adapter; account/subscription UI. No hardcoded live price assumptions.

Acceptance: backend plan checks, atomic concurrent usage limits, clear exhausted-limit behavior, billing status and duplicate/out-of-order/invalid-signature webhook tests work in mock/test mode. Downgrade retains lawful access to existing data; no silent deletion or client-only entitlement enforcement. Checkout, recurring collection and paid subscriptions remain disabled until separately approved. Document actual fee quotes and tax/legal obligations before activation.

Verification/result: entitlement/race/webhook replay tests, full regression and account UI checks; record disabled-payment state. Status: later.

## Milestone M9: optional AI assistant

Objective: reduce report drafting work with source-bound, human-reviewed assistance. Estimate 5–10 days; medium-high complexity. Depends on reliable observations/reports, demand and approved provider/privacy/cost decisions.

Files/models: disabled-by-default provider adapter, scoped evidence assembler, draft/schema/source validation, request/usage audit with minimization and UI review; optional draft-generation records/migration if needed. Keys are supplied through secret configuration only.

Acceptance: drafts can summarize observations, explain a comparison, flag missing/conflicting evidence and suggest follow-up questions. Every factual assertion references available evidence; nonexistent IDs and fabricated statistics/events are rejected or flagged for human review. Facts, scout opinions and AI interpretation are visually distinct. Nothing auto-publishes or silently overwrites a report. Tenant/owner boundaries hold; prompt-injection fixtures and insufficient-evidence cases are tested. Provider timeouts/budget exhaustion fail safely. AI remains disabled and costs zero until explicitly activated with a budget.

Verification/result: deterministic fixture tests plus authorized quality evaluation on nonconfidential evidence; citation/permission tests, usage limits, full regression and review-flow checks. Document actual cost per accepted draft before rollout. Status: later.

## Monthly operating-cost register

These are engineering budget envelopes in USD, **not live provider quotes or commitments**. No new recurring spend is authorized. Free-tier availability and account eligibility have not been selected or verified; the earlier rejected providers will not be reused without a new instruction.

| Stage / component | Planning allowance | Approval / uncertainty |
| --- | --- | --- |
| Current local development | No new subscription activated | Existing computer, electricity and internet excluded; no claim of zero total economic cost. |
| Invitation-only beta hosting + DB + backup + low-volume email | Target $0 using suitable quotas; fallback envelope $0–$30/month | Provider deferred. Any paid fallback requires approval before provisioning. May not fit all free-tier constraints. |
| Early paid-service operations | Illustrative $25–$80/month combined infrastructure envelope | Depends on actual users, retention, storage and provider quotes; not an approved budget. |
| Domain | Existing domain only if confirmed, otherwise quote separately | No domain identified/registered; no purchase. |
| Football data | Existing historical source has no quoted licence fee under its published open licence conditions | Current commercial data price/redistribution rights unknown; seek written quote/permission before use. Could dominate cost. |
| AI / hosted video / billing | $0 activated now | Later usage, processing fees, storage/egress and taxes require documented quotes and approval. |

Track actual monthly fixed fees, active users, storage/backup size, DB/CPU time, email volume and any AI units. Set included-usage thresholds and stop before an unapproved paid upgrade. Do not advertise an operating cost or SaaS margin until measured.

## Execution rule for every milestone

Before implementation, confirm the milestone and any important architecture/cost/licensing decisions are approved. Make focused changes; preserve existing API/data contracts unless the approved scope changes them. Add tests that exercise behavior and security, run applicable checks, record results, update this roadmap and commit only where the repository workflow safely permits. Do not claim planned or simulated acceptance as executed completion. Approval of one milestone is not approval to activate later paid or privacy-sensitive integrations.
