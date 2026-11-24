# ScoutIQ product requirements

Version: proposal dated 19 November 2026. Implementation approval: **M1 approved and complete. M2 and later milestones are proposed**. [Current state](current-state.md) distinguishes existing features from these requirements.

## Product and customer

Help an independent scout discover a candidate, understand the available evidence, record an evaluation, compare options and remember the next recruitment action. Small scouting organizations follow once personal workflows have been validated. Agencies, academies and clubs need stronger sharing and isolation later; global platform administrator access must not substitute for a club workspace.

The first marketable version is a **personal-workspace pilot**, not a full enterprise scouting suite or a comprehensive current football database. It retains club analytics but concentrates new work on private prospects, reports, shortlists and basic recruitment tracking. Actual data coverage, historical dates and missing evidence must remain visible.

## MVP boundary: M1–M5

| Requirement | Testable acceptance criterion | Delivery |
| --- | --- | --- |
| Secure personal account | Register/login/refresh/logout/change password retain backend authorization; relevant abuse limits enforced; recovery and email verification validated before external account-dependent pilot | Existing + M1/M5 |
| Trustworthy discovery | Existing player and club search, paging and profiles work; dataset/date/source labels remain visible; no missing metric appears as zero or invented biography | Existing + M5 |
| Public-player comparison | Select two to four players; see per-90 and exact values, cohort/minutes/source/season/competition context and incompatible-data warnings; same filters apply to numerator and cohort | Existing + M5 |
| Private unlisted prospect | A registered scout can add a minimal private identity without admin access; another user, including global admin through product APIs, cannot enumerate/read it; optional verified catalogue link is explicit | M2 |
| Professional reports | Create/edit structured assessments for public players or owned prospects; match/date/role, strengths/weaknesses/development, evidence and recommendation are supported; conflicts return 409 | Existing + M2/M3 |
| Reproducible history | New report revisions retain identity, template/methodology and selected evidence context at save time; old text-only revisions are labeled accordingly, never retroactively fabricated | M2/M3 |
| PDF report | Owner downloads a named revision, with readable Unicode, long content, evidence/limits, page breaks and source attribution; other identities are denied; no credential URL or public cached document | M3 |
| Shortlists | Existing watchlists remain usable; candidates can be marked shortlisted and filtered/exported without copying a conflicting second player record | Existing + M4 |
| Basic recruitment | Configurable personal stages, priority, deadline, internal note and decision history; each candidate has exactly one authorized subject; stale edits conflict; archive preserves history | M4 |
| Useful dashboard | Shows the owner's active candidates, due/overdue follow-up and recent reports, with working links and empty states rather than decorative numbers | M4/M5 |
| Responsive professional UI | Navy/charcoal/white/gray with restrained blue; body at least 16px, regular labels at least 14px, secondary metadata 12–13px; keyboard, focus, contrast, chart tables and reduced motion checked | M5 |
| Release reliability | Relevant backend and frontend suites, production build, migration tests and browser journeys pass; restore and hosted security gates pass before invitations | M1–M5 + hosting approval |

Minimal private prospects may have an optional age with an “as of” date, position and observed club text. Full date of birth, contact data, medical information, passport/biometric data and comprehensive biography are not MVP necessities. A private prospect without authorized performance records has an observation-led comparison; display statistical evidence as unavailable rather than treating it as zero or generating a score.

## First-use journeys

1. A scout creates an account, sees the data coverage, filters a player search and opens a profile. They save a player to an existing watchlist and create a candidate with a next-action date.
2. A scout has watched an unlisted player. They create a private prospect, record match/role/context and evidence-based observations, save a recommendation and download that specific report revision.
3. The scout compares candidates using compatible statistics where available and assessment summaries otherwise, shortlists an option, records a decision and later reviews why it was made.
4. The scout returns to a dashboard that identifies overdue follow-up and preserves a revision if a concurrent edit has occurred. A different account cannot read any of this private content.

No journey requires a paid data API, AI generation, a public share link or admin catalogue writes.

## Report content and evidence contract

A report contains a subject identity snapshot, observation date, optional typed match/competition reference plus free-text context for unlisted fixtures, observed position/role, technical/tactical/physical/mental assessment, strengths, weaknesses, development priorities, overall assessment, recommendation and evidence references. Position templates version their labels and rating anchors. Ratings remain optional; distinguish “not observed” from a low rating.

An evidence reference identifies its kind (authorized statistic, scout observation or permitted external link), source, relevant date and timestamp if known. Explain which parts are measured data and which are the scout's judgement. A URL is a reference, not permission to fetch, host or redistribute footage. Do not invent absent matches, minutes, source IDs or historical identity. No potential percentage is presented as a calibrated probability.

Saving a new version retains a bounded immutable snapshot of the evidence actually selected for that report. It does not copy an entire provider dataset. Later edits to a catalogue player must not silently rewrite a new revision's displayed identity. Deletion/retention rules for personal information still apply to historical snapshots; immutability is not indefinite retention.

## Recruitment rules

Default stages: Discovered, Monitoring, Scouted, Shortlisted, Recommended, Decision Made. Owners can configure names and ordering; renaming/reordering must not invalidate historical events. A stage transition, priority change, deadline, decision and note update is attributable and time-stamped. Owners can assign work to themselves in MVP; assigning other scouts is M6.

Decisions record the chosen action, rationale, linked report revision and date. Watchlists remain lightweight saved-player collections. A shortlist is a recruitment view over candidates/stages, with optional list references; avoid competing state in multiple lists. Candidate edits use version checks; deleting a stage with active candidates requires a reassignment choice. CSV export is owner-scoped, quotes fields safely and neutralizes spreadsheet formula prefixes.

## Full module disposition

| Brief module | First release | Later scope and dependency |
| --- | --- | --- |
| A. Intelligence | Preserve public catalogue, historical profiles, sources and filters; add minimal private identities | Rich biographies and new seasons only with authorized sources; private statistical datasets after M6 |
| B. Comparison | Existing numerical comparison, complete competition/cohort context; honest missing-data handling | Opposition-adjusted or learned models only with validated evidence |
| C. Reports | Templates, structured content, versions, PDF | Organization sharing after M6 |
| D. Recruitment | Personal configurable stages, priorities, deadline, self-assignment, notes/history | Team assignments after M6 |
| E. Collaboration | Personal isolation | Organizations, invitations, roles and explicit sharing in M6 |
| F. Observations/video | Manual report evidence links/context | Private timestamped observation timeline in M7; secure uploads separately approved |
| G. AI | Disabled / absent | Human-reviewed, source-bound drafts in M9 after workflow reliability and cost/privacy approval |
| H. Development | Preserve statistical trends | Repeated subjective evaluations and expectation/outcome review in M7 |
| I. Exports | Player report PDF and basic shortlist CSV | Comparison/shortlist PDFs, organization branding and controlled access after M6 |
| J. Subscription | No activated billing | Configurable four-plan entitlement model and test-mode webhook processing in M8 |

## Prioritized gaps

| Priority | Gap | Rationale | Complexity/dependency |
| --- | --- | --- | --- |
| P0 | Dependency triage, CSV score consistency and abuse control | Protects trust before adding exposure | Medium; M1, current framework compatibility and database invariants |
| P1 | Private prospects and revision context | Independent scouts cannot currently report on an unlisted player | Medium; schema + authorization, M2 |
| P1 | Professional reports and PDF | Core customer deliverable missing; competitor already offers export | Medium; M2 identity/evidence snapshots, M3 |
| P1 | Candidate workflow and actionable dashboard | Turns saved names into organized follow-up | Medium; authorized subjects, M4 |
| P1 | Readable UI, meaningful browser QA, account recovery and pilot operations | Required to demonstrate and test real workflows safely | Medium-high; M1–M4 and owner/provider decisions, M5 |
| P2 | Collaboration and private datasets | High future value; considerable isolation and licensing work | High; M6 and validated team demand |
| P2 | Timestamped observations and development review | Completes evidence collection and repeat evaluations | Medium-high; M3/M6, M7 |
| P3 | Paid plans, AI, automatic/live video | Costs and complexity precede evidence of demand | M8/M9; automatic/live analysis outside these implementation commitments |

## Nonfunctional acceptance

Backend authorization applies to every new list, read, update, revision, export and aggregate. Test another owner, a nonmember, a downgraded member and a platform administrator as appropriate. Organization counts, caches and cohorts must not leak private data. IDs and frontend visibility are not access controls.

Use existing PostgreSQL, FastAPI and React architecture. Migrations preserve existing player rows and report history; take a backup before applying a new migration to development or a hosted database. Tests use synthetic fixtures in disposable databases only. Never overwrite environment values or repurpose a production connection for a test.

Set performance budgets from a documented representative dataset and measured baseline. Proposed pilot targets, not observed results: first page of a filtered 10,000-player dataset below one second at p95 backend time; comparison/report save below two seconds at p95; bounded PDF response within five seconds for a normal report. Record hardware, concurrency and warm/cold conditions before interpreting results. Revisit these targets if free-hosting quotas make them unrealistic.

## Validation and commercial learning

Before calling the pilot marketable, run five consented task sessions with independent scouts. Proposed targets: at least four of five complete discovery, evaluation/PDF and follow-up without intervention; readers can distinguish source facts from opinion; at least three want continued use. Measure task times and failures against each scout's existing method. These targets are acceptance hypotheses, not results, revenue forecasts or proof of willingness to pay.

Record structured feedback with permission; do not send invitations until authorized. No customer research was conducted in this audit. Validate demand before broadening into coaching tactics or selecting a paid dataset. Set pricing only after usage, support load, data rights and willingness to pay are understood.

## Decisions requiring approval

Approval of M1 authorizes only the scoped hardening work in the roadmap. Later gates cover private-prospect/report schema, recruitment scope, organization data isolation, data contracts, public hosting/domain, legal retention policy, email delivery service, real billing and any AI processing or recurring expense. A recommendation in this document is not approval to create an account, buy a plan, migrate a live database or rewrite the framework.
