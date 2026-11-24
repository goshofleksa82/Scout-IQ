# Commercial intelligence task status

Pre-implementation baseline, 24 November 2026. This matrix is dated so completed follow-up work can be reconciled in PROGRESS.md. Each group lists tasks with the same classification. **Completed** means the baseline has implementation and supporting evidence. **Partial** means there is a working subset or the available verification is incomplete. **Missing** means the required deliverable or workflow was absent from the inspected baseline. **Blocked** means an identified external or rights condition prevents release of that item.

## Phase 0 · Repository audit

| Status | Requested tasks | Basis |
| --- | --- | --- |
| Completed | Inspect local repository, both Git histories, configuration, frontend and backend, models, migrations, routes and tests. Identify incomplete functions, security findings, architecture issues and debt. Classify tasks. | Local source walk, ORM and OpenAPI inventory, redacted history checks and this matrix. |
| Partial | Determine what actually works, run and record fresh baseline checks, preserve existing working behavior. | Earlier M1 regression receipt and fresh 30-test frontend pass. The initial full rerun required access to PostgreSQL and a writable TypeScript cache. See PROGRESS.md for final rerun evidence. |
| Missing | Development branch, PROJECT_AUDIT.md, DEVELOPMENT_ROADMAP.md and PROGRESS.md at entry. | The audit, branch and milestone records are deliverables of this request. Earlier planning used a different document set. |

## Phase 1 · Database

| Status | Requested tasks | Basis |
| --- | --- | --- |
| Completed | Players, teams/clubs, competitions, seasons, matches, player match statistics, match events for existing event kinds, import history, users, scouting reports. | PostgreSQL ORM tables, migration chain, APIs and regression tests. The existing event model supports goals, assists and cards. |
| Partial | Player aliases and external identifiers. | External IDs exist for individual import kinds. No full alias/cross-provider identity model. |
| Partial | Player registrations, lineups, player season statistics, data sources and licenses, player evaluations, recruitment shortlists. | Dated memberships and participant rosters exist. Season totals are calculated on request. Provenance is recorded on imports. Reports and watchlists cover part of evaluation/shortlist behavior. |
| Partial | Foreign keys, constraints, timestamps and indexes across the specified model; temporal handling of ages and clubs; support unknown values. | Existing relationship constraints and nullable analytical metrics coexist with mandatory legacy age, position and club fields. New model families have no constraints at baseline. |
| Missing | Substitution records; tracking sessions; tracking coordinates; organizations and memberships; video projects, clips and annotations; tagging templates. | Demo transformation reads substitutions for calculations. The baseline does not persist these requested entities as first-class records. |

## Phase 2 · Data ingestion

| Status | Requested tasks | Basis |
| --- | --- | --- |
| Completed | Download source files to a caller-selected location outside Git, verify recorded file hashes and versions, enforce required Pydantic validations for existing imports, detect duplicates, commit batches atomically, report row-level errors, preserve provenance/attribution, test existing loaders. | Figshare source tooling, manifests, guarded demo loaders, CSV import/identity models and integration tests. |
| Completed | Preserve historical seasons and distinguish source data from calculated statistics for the showcase. Prohibit fabricated statistics and unauthorized/private source use in the provided loaders. | Source/team/season labels, method notes and null handling. |
| Partial | Extensible provider-specific adapters and identifiers, batch insertion/upsert, import progress, retry behavior and quality reports for the full corpus. | Existing CSV pipeline and isolated demo scripts. Repeat-safe loads and final diagnostics exist. Resumable provider-wide ingestion and validation remain. |
| Partial | Import full Wyscout public source, including available players, teams, competitions, matches and events, with post-import counts and rights confirmation. | England 2017–18 and a separate World Cup showcase are subsets. The stated corpus counts are targets for verification rather than reference constants. |
| Missing | OpenFootball integration; stage a full provider import, reconcile it and promote verified real rows into the main development environment. | No baseline adapter or complete staging promotion run. |
| Blocked | Remove fictional records from the real environment. Commercial release of optional Hudl/Metrica research datasets. | The five legacy players lack provenance demonstrating fictionality. Cleanup requires explicit identity and validated replacement. Optional datasets need affirmative commercial/redistribution review. |

## Phase 3 · Analytics

| Status | Requested tasks | Basis |
| --- | --- | --- |
| Completed | Goals, assists, available minutes, per-90 measures, pass completion, position-specific percentiles, player comparison, similarity search, chronological performance trends. | Existing metric services expose coverage, denominator handling and minimum-minute thresholds. |
| Completed | Calculate only supported metrics; omit unvalidated expected-goals values. | No baseline xG model or sourced xG dataset. Nullable source metrics and coverage are explicit. |
| Partial | Progressive passes and tackles, player form, recruitment rankings. | Appropriate columns exist, with absent showcase values for tackles/progression. Rolling rates and statistical rankings provide evidence without predicting potential. |
| Partial | Document definitions, sample sizes and limitations. Filter by competition, season, team, age, position, nationality and minimum minutes where supported. | Existing methodology covers current metrics. Filter combinations differ across endpoints and nationality is unavailable in baseline discovery. |
| Missing | Shot accuracy, key passes, dribbles, interceptions, recoveries, duels, aerial duels, shot maps, passing maps, event heatmaps and passing networks. | Goal conversion and shots per 90 do not establish on-target accuracy. No baseline normalized event-coordinate store or scheme for these figures. |

## Phase 4 · Video analysis workspace

| Status | Requested tasks | Basis |
| --- | --- | --- |
| Missing | Local video import and playback; MP4/compatible format handling; play/pause/seek; speed control; frame stepping; fullscreen; keyboard transport; interactive event timeline. | No baseline video workspace. |
| Missing | Video projects; player/match links; clip start/end, previews, highlights and playlists; video annotations; background export jobs; downloadable authorized clips. | No media or jobs model/API/UI. |
| Missing | Local storage interface with later S3 support; file validation and path containment; media quotas and authorized retrieval; suitable processing backend. | Existing upload handling is limited to CSV. FFmpeg integration needs a distribution/codec decision. |

## Phase 5 · Tagging

| Status | Requested tasks | Basis |
| --- | --- | --- |
| Partial | Goals; match timestamps; team/player associations; source/author information. | Administrative match events store minute/added time, subject/club relation and audited actor. Private video-linked manual tagging is absent. |
| Missing | Default video tags for shots, passes, crosses, key passes, tackles, interceptions, fouls, corners, free kicks, offsides, recoveries, turnovers, pressing actions, counterattacks, defensive transitions and attacking transitions. | Existing totals/import columns for some events do not provide a user-facing tagging workspace. |
| Missing | Custom categories, labels, keyboard shortcuts and tagging templates; video timestamps, pitch coordinates, event outcomes, event notes, related clips. | Requires private tagging state and UI. |
| Missing | Generate match reports from tagged events, CSV and documented JSON tag import/export, and provenance separating manual/provider/automatic event kinds. | The CSV import route accepts players, matches and player-stat rows only. |

## Phase 6 · Telestration and tactical board

| Status | Requested tasks | Basis |
| --- | --- | --- |
| Missing | Footage overlays for lines, arrows, circles, rectangles, player highlights, text, movement paths, tactical zones and formation visualizations. Undo/redo, timestamped styles/colors, normalized positioning and keyframe animation. | No pre-existing telestration editor or persistence. |
| Missing | Interactive 2D board with movable players, formations, movement paths and presentation mode. | Decorative pitch graphics do not provide an editable tactical board. |

## Phase 7 · Tracking

| Status | Requested tasks | Basis |
| --- | --- | --- |
| Missing | Manual player identification, bounding boxes, tracking keyframes, interpolation, corrections, track IDs, manual team assignment, confidence and uncertainty, 2D pitch display. | No tracking session/store/editor. |
| Missing | Pitch calibration, homography estimation, distance and speed calculation with reliable calibration/time. | Event coordinates cannot stand in for calibrated player trajectories. |
| Missing | Background jobs, CPU-compatible execution and optional GPU acceleration for tracking, imported tracking validation. | No baseline tracking adapter/job execution. |
| Blocked | Commercial integration of a specific automatic player/ball/referee detector and tracker; claims of production accuracy or measured speed. | Model code and weight licensing, evaluation corpus and representative ground truth must be identified and verified first. Experimental module and code-only evaluation can proceed independently. |

## Phase 8 · Recruitment

| Status | Requested tasks | Basis |
| --- | --- | --- |
| Completed | Player watchlists; technical, tactical and physical evaluations as subjective report text. Distinguish the scout's report narrative from numerical analytics. Avoid unvalidated scientific potential probabilities. | Owner-private report/watchlist routes and revision history; independent metric endpoints. |
| Partial | Detailed player profiles; psychological/behavioral observations with privacy safeguards; position-specific assessment criteria; recruitment shortlists; historical evaluations; additional safeguards for minors. | Existing history, mental notes, position-specific metric lists and watchlists. No baseline position-anchored report template, age-sensitive retention controls or candidate decision history. |
| Missing | Custom report templates; user-defined potential ratings; transfer target pipeline; scout assignments; multi-scout evaluation comparison; attach video evidence; PDF reports; organization-specific dashboards. | No baseline org/evidence/export or pipeline schema. |

## Phase 9 · Frontend

| Status | Requested tasks | Basis |
| --- | --- | --- |
| Completed | Preserve/audit current framework; landing and personal dashboard, players, player comparison, teams/club analytics, scouting reports, administration. | Existing React/Vinext pages and APIs. |
| Partial | Consistent design system, responsive navigation, accessible controls, loading/empty/error states, efficient tables, original professional sports interface; data management. | Shared components, states and club/player tables exist. Admin quality-review UI exists. Full accessibility/performance/cross-workspace acceptance and a comprehensive importer workspace remain. |
| Partial | Competitions and matches as frontend workspaces. | Club views expose results and competition context; backend has match and competition APIs. No dedicated baseline directories for either. |
| Missing | Video analysis, event tagging, tactical board, recruitment workflow and organization settings screens. | No baseline route files or matching implemented user journeys. |
| Partial | No placeholder interaction or copied Metrica layouts. | Existing working controls can be traced to application data. No provenance or UX audit has independently verified every visual asset/action across all future workspaces. |

## Phase 10 · SaaS

| Status | Requested tasks | Basis |
| --- | --- | --- |
| Completed | Authentication, password hashing, API documentation via OpenAPI, request rate limits, audit logs, configurable deployment environments. | Existing auth, account, operational and admin modules. |
| Partial | Roles/access control; backups/restores; secure secrets management. | Backend viewer/admin and personal owner controls, prior local restore evidence; published-history risk, customer tenant roles and hosted restore remain. |
| Missing | Organization isolation, invitation workflow, organization scout/analyst/manager/administrator roles; subscription abstraction/feature flags; storage/processing quotas; account and full personal data deletion; tenant-isolation tests. | No baseline tenant or subscription model. Request limits are separate from byte/job allowances. |

## Phase 11 · Due diligence

| Status | Requested tasks | Basis |
| --- | --- | --- |
| Partial | README.md; ARCHITECTURE.md; DATA_SOURCES.md; DEPLOYMENT.md; API_DOCUMENTATION.md; PRODUCT_ROADMAP.md; TECHNICAL_DEBT.md; DEMO_GUIDE.md. | Earlier root README, README-RUN, docs, demo manifests, OpenAPI and ops notes cover parts. The new requested top-level document set was incomplete before this milestone. |
| Missing | DATA_LICENSES.md, THIRD_PARTY_LICENSES.md, SECURITY.md and DUE_DILIGENCE.md in the requested deliverable set; consolidated software/model-rights and ownership schedule. | Dispersed licence and requirements notes need assembly and evidence. |
| Completed | Redacted Git-history audit at Phase 0. | Parent and nested local refs scanned. Material findings and scope recorded in PROJECT_AUDIT.md. |
| Partial | Explain existing MIT grant, ownership assumptions and commercial implications; reproducible deployment/run instructions, cost and known limits. | MIT licence file and earlier runbooks exist. Verify actual ownership/contributions, distinguish data/assets/dependencies and test a clean checkout. |
| Completed | Preserve repository visibility and existing licence; avoid unauthorized charges and destructive production changes during baseline survey. | Read-only inspection for this audit. |

## Phase 12 · Testing and deployment

| Status | Requested tasks | Basis |
| --- | --- | --- |
| Completed | Backend unit, API integration, migration, current ingestion and authorization suites; Windows development support. | Tests and checkout-specific setup exist. Per-date execution evidence is recorded separately. |
| Partial | Frontend component tests, end-to-end workflow tests, performance benchmarks, CI, Docker-based local development and production deployment documentation. | Existing frontend helpers and HTTP smoke checks, local measurements, CI/Compose/Dockerfiles and ops docs. Browser-level regressions, portable CI discovery, container and hosted verification remain. |
| Missing | Video processing tests and tracking evaluation tests. | No baseline implementation or consented/lawfully licensed ground-truth set. |
| Partial | Prefer free/open-source infrastructure and document realistic hosting/storage costs. | Earlier roadmap has illustrative cost envelopes and a zero-cost local path. Hosted service/egress/storage prices require a selected provider and applicable usage. |

## Follow-up status after implementation

| Phase | Updated status and remaining work |
| --- | --- |
| 0 | Completed. Local branch, source and history audit, isolated test baseline, roadmap and progress log. Historical credential cleanup and live rotation remain operator release work. |
| 1 | Partial. Versioned archive adds aliases, external IDs, lineups, substitutions, season totals, source licences and constraints. Tracking, organization models and server media entities remain open. |
| 2 | Partial. Full verified pinned Wyscout release and one CC0 OpenFootball season loaded in staging and promoted. Promotion preserves prior app data. General cross-provider identity upserts and more OpenFootball seasons remain open. |
| 3 | Partial. Shot/pass maps, event heatmap, competition/match/side filters and archive season totals work. Expanded per-90, progressive metrics, receiver networks and advanced source-aligned comparisons remain open. |
| 4 | Partial. Local playback, speed, keyboard seek, fullscreen, portable projects, annotations and clip previews work. Server storage, access quotas, frame stepping and encoded clip jobs remain open. |
| 5 | Partial. Manual timestamped tags, category editing, notes, player/team references, JSON import/export and CSV export work. Custom key mappings, CSV import and formal generated match reports remain open. |
| 6 | Partial. Video marks include normalized lines, arrows, circles and rectangles with single-mark undo. Formation board, movement animation, timed keyframes and full undo/redo remain open. |
| 7 | Missing. Tracking validation protocol is documented. Interactive manual tracking and experimental model integration remain open. |
| 8 | Partial. Private prospects and report revision identity now work alongside the existing comparisons and watchlists. Evidence integration, PDF and team recruitment stay open. |
| 9 | Partial. The archive and video workspaces have navigation, responsive controls and empty/loading/error states. Remaining workspaces stay open. |
| 10 | Partial. Existing auth, secrets, rate limiting, backup and audit controls remain. Workspace isolation and subscriptions stay open. |
| 11 | Partial. Required documentation is in the branch. Release-specific software notices, prior secret distribution and ownership confirmations remain open. |
| 12 | Partial. Backend, frontend, TypeScript, Worker build and local browser integration checks passed. Hosted CI, Docker, wider performance and tracking evaluation remain open. |
