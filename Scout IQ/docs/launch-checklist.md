# ScoutIQ launch checklist

Baseline date: 19 November 2026. This is a release gate register, not a claim that unchecked work has been done. Current state: **local application verified; external pilot not ready; hosting deferred**. M1 has passed local acceptance. [Implementation record](m1-implementation.md)

Owners below are roles: engineering (implementation/evidence), founder/operator (product, policies, accounts and spend), and invited pilot participants (task feedback). No messages or invitations have been sent.

## Baseline evidence already available

- [x] First-party source, model/API inventory and read-only data baseline recorded.
- [x] Fresh backend regression: **462 passed** on the separate disposable test database.
- [x] Fresh frontend tests: **30 passed**; TypeScript check passed.
- [x] Fresh production Vinext Worker build passed; no deployment implied.
- [x] Public competitor research completed, with published claims separated from assumptions.
- [x] Seven planning documents produced; first milestone scope and approval gate documented.
- [x] Existing player data and credential files preserved during planning.

Evidence lives in `current-state.md`, the sanitized baseline and verification record. Earlier local desktop/mobile QA and backup restore were on 17 November, not fresh hosted acceptance tests.

## Gate 1: security and data integrity — engineering, M1

- [x] Reproduce then fix the CSV score bypass; ordinary and bulk writes enforce the same match consistency rules under concurrent access.
- [x] Validate aggregate pending rows, idempotence, rollback, own goals, missing data and concurrent final-score changes.
- [x] Triage all npm production findings and review dev/build/Python dependency advisories. Record package paths, affected functionality, remediation and residual risk decisions.
- [x] Patch/prune compatible dependencies and verify the actual Vinext/Worker build. Request approval before any necessary runtime replacement.
- [x] Backend abuse controls cover login/registration/refresh and expensive analytics; shared counters, expiry, privacy and forged-header tests pass.
- [x] Keep password hashing, refresh rotation/replay protection, cookie/origin checks and session invalidation intact.
- [ ] New protected endpoints test owner, nonowner and global-admin behavior; no private enumeration or count leakage.
- [ ] Preserve secrets; scan reviewed source/current Git publication material without printing secret values. If exposure is confirmed, present a scoped rotation/history-remediation plan for approval.
- [x] Required suites, typecheck and production build pass with recorded commands/date; do not count an audit's nonzero finding result as a clean security pass.

M1 closed the dependency and CSV findings. Source publication review and later release gates remain open.

## Gate 2: customer workflow — engineering/product, M2–M5

- [ ] A normal scout creates an unlisted private prospect and a report without platform-admin privileges.
- [ ] Existing public-player reports/watchlists and all club analytics still work after additive migrations.
- [ ] New report revisions snapshot identity, template and selected evidence; legacy limitations are visible.
- [ ] Structured position-specific reports support match/date/role, observations, strengths/weaknesses/development and recommendation.
- [ ] Owner downloads a selected report revision as PDF; permission failures, Unicode, long content, page breaks and source notes are checked.
- [ ] Candidate workflow supports configurable stages, priorities, deadlines, self-assignment, notes, shortlist and decision history.
- [ ] Dashboard reflects actual private due actions/recent reports and handles empty/error/loading states.
- [ ] CSV exports are scoped, bounded and safe for spreadsheets; missing evidence remains missing.
- [ ] Comparisons consistently apply source/season/competition/minutes/cohort context and explain sparse evidence.
- [ ] No UI action claims team sharing, billing, video or AI exists before its milestone is implemented.

## Gate 3: UI and practical performance — engineering, M5

- [ ] Implement approved navy/charcoal/white/gray/blue design with reusable tokens/components, preserving current routes and features.
- [ ] Body text is at least 16px; regular labels at least 14px; secondary metadata 12–13px. Remove task-critical tiny type.
- [ ] Keyboard navigation, focus, form errors/labels, contrast and screen-reader names pass focused checks.
- [ ] Responsive tables/charts work at desktop and phone widths without hiding essential values; chart data has a readable table alternative.
- [ ] Reduced-motion preference and pause behavior work; no distracting animation delays tasks.
- [ ] Browser regression exercises registration/login/refresh/logout, discovery/comparison, prospect/report/PDF, pipeline and privacy failures.
- [ ] Measure performance using documented dataset, hardware, concurrency and warm/cold conditions; meet or explicitly revise the PRD targets before release.
- [ ] Check slow/disconnected API, expired sessions, concurrent edits, forbidden resources and empty datasets.

The existing 30 frontend tests do not establish these browser criteria. No formal accessibility certification is claimed.

## Gate 4: data rights and privacy — founder/operator plus engineering

- [ ] Approve external-demo dataset scope; exclude the five legacy players/four club records unless their rights are established. Preserve them in local development.
- [ ] Retain open-data attribution, licence links, historical dates and transformation/omission notes in UI and relevant exports.
- [ ] No fabricated real-player statistics, current contract claims or unsupported potential probabilities appear.
- [ ] Do not ingest confidential customer/provider data through the public global CSV pipeline. Private scope and analytical isolation must be complete before such imports.
- [ ] Approve operator identity/contact, privacy notice and terms; complete purpose/lawful-basis, processor and retention review before actual personal data is hosted.
- [ ] Review young-player safeguards and unnecessary sensitive fields; collect only what is needed.
- [ ] Implement and test data access/correction/export/deletion handling, including versions/files/caches and backup-restoration follow-through.
- [ ] Schedule approved retention jobs; verify runs and failures. Existing purge scripts alone do not satisfy this item.
- [ ] No confidential evidence goes to an AI provider or public link without authorized purpose/scope.

Use `data-sourcing.md` and existing `deploy/PRIVACY-AND-TERMS-REQUIREMENTS.md` as inputs. They are requirements, not finalized legal sign-off.

## Gate 5: accounts and operational readiness — engineering/operator

- [ ] Test expiring single-use account recovery and email verification with enumeration-resistant responses; approve delivery provider and any fees first.
- [ ] Confirm least-privilege runtime DB credentials, separate migration owner and independent dev/test/staging/production databases and signing secrets.
- [ ] Run migration upgrade/drift checks and take a protected backup before changing a data-bearing target.
- [ ] Execute Docker builds/startup checks on a machine with Docker, or verify equivalent selected deployment artifacts. Docker is absent on the audited workstation.
- [ ] Run CI on the reviewed repository/branch; a prepared YAML file is not a successful hosted CI run.
- [ ] Establish a safe source repository boundary. Do not push the broken/unreviewed parent history or stage unrelated nested frontend work.
- [ ] Configure private log retention and request-ID-based incident investigation; verify no body/token/query secrets in logs.
- [ ] Record recovery point/time objectives, escalation contact, rollback process and access to backups.

## Gate 6: hosted environment — deferred until founder selects/approves hosting

- [ ] Approve the provider/account, actual free-tier limits and domain. No paid upgrade, domain purchase or rejected provider is assumed.
- [ ] Provision an isolated staging database supporting required PostgreSQL features; never point a hosted service at local development data.
- [ ] Configure secrets through the selected runtime; preserve local files and existing Site identity/audience.
- [ ] Apply reviewed migrations through the migration job, verify readiness at schema head and test least-privilege runtime writes/audit behavior.
- [ ] Enforce HTTPS, correct secure-cookie/CORS/trusted-host behavior and a documented proxy trust boundary; test actual frontend-to-API sessions.
- [ ] Verify a working public/private audience URL appropriate to the pilot, with no accidental search indexing or broader audience change.
- [ ] Enable external health/error/backup-age alerts and observe an actual delivered test alert.
- [ ] Schedule protected backups and retention, then restore to a new isolated hosted target; compare revision, counts and digests before any cutover.
- [ ] Perform hosted account, ownership, report/PDF, comparison and pipeline smoke tests and representative load checks.
- [ ] Record actual included-usage ceilings, expected monthly cost and approval for any nonzero service fee; configure alerts/stop conditions before overruns.

Current evidence: provider-neutral Docker/Compose/operations files and a successful local isolated restore on 17 November. There is no verified hosted staging, certificate, alert or hosted recovery drill. The existing Site is owner-private and unpublished.

## Gate 7: pilot validation — founder/product with authorized participants

- [ ] Recruit five real target users through an approved outreach process; no fabricated names, participation or feedback.
- [ ] Obtain appropriate permission for task recordings, notes and submitted evidence; use licensed or fictional demo material when possible.
- [ ] Measure discovery → evaluation/PDF → next action against each participant's current method.
- [ ] Record actual completion rates/time/errors, comprehension of statistical context and usefulness of reports/follow-up.
- [ ] Evaluate PRD targets: four of five complete core tasks without intervention; three express continued-use interest. Do not equate these with willingness to pay.
- [ ] Record defects and requests; decide what to fix before broadening to collaboration/AI/video.
- [ ] Validate pricing and support/data costs before activating subscriptions; actual payments remain separately approved.

## Later release gates

Before organization release, test the complete role matrix, two-organization isolation, personal privacy, revoked invitations, downgraded memberships, cross-scope references, aggregates/caches and all exports. Global platform admins do not inherit organization membership. Before uploads, verify private storage, safe content/size checks, malware controls, quotas, deletion and retrieval authorization. Before billing, verify signed/idempotent/out-of-order webhooks and server-side entitlements in test mode. Before AI, verify source references, no fabricated evidence, scoped access, provider terms, human review and approved budget.

## Release evidence record

For each gate, record the accountable person, date, environment, source revision or archive digest, migration head, executed checks, evidence location, remaining risks and decision. Mark complete only after the actual acceptance criterion passes. A release with an exception requires an explicit documented decision; an empty checklist is not sign-off.

M1 passed local acceptance. External pilot access depends on the product, hosting and release gates above.
