# ScoutIQ production-readiness audit

**24 November 2026 · Local branch `development/commercial-intelligence` · Baseline `fad9257`**

## Executive summary

ScoutIQ can support a supervised local demonstration with historical data and synthetic scouting notes. An external beta should wait. The database password and JWT signing key currently configured on the workstation match values in the locally cached `origin/main` history. The runtime database account is a PostgreSQL superuser. Hosted staging, customer privacy operations and organization isolation remain open.

The audit fixed two issues in the checkout. The administrator landing page returned HTTP 500 and now loads with role-gated access to the existing tools. Hosted startup and readiness now check PostgreSQL privileges. The runtime grants now provide read access to the historical archive. The workstation still needs credential rotation. These fixes have no hosted deployment.

| Audience | Verdict and evidence |
| --- | --- |
| Supervised local demonstration | **Ready with scope limits.** The production Worker, API and PostgreSQL restore worked together. Use the historical archive and synthetic scouting records. |
| External beta testers | **Hold.** Rotate exposed credentials, provision isolated HTTPS staging with least privilege, exercise restore and alerts there, and approve the pilot data and privacy process. |
| Paying customers | **Hold.** The staged beta evidence is absent. Customer-facing current-data coverage, an operations commitment, and billing or manual commercial terms need validation. Clubs also need tested organization isolation. |
| Investors | **Suitable for an exploratory demo.** Share verified functionality and historical data scope. The audited database has zero users, reports and watchlists. Retention, revenue and hosted scale are unverified. |
| Acquisition discussions | **Suitable for preliminary discussion.** Before formal due diligence, resolve credential exposure, confirm ownership and assignments, prepare dependency notices, verify data permissions and document measurable operations. |

## Verified feature inventory

**Fully functional** means the named, currently implemented scope completed in a local workflow. **Partially functional** means a usable subset, with missing functionality listed. **Broken** means the supported path failed. **Placeholder** means a presented action has no working implementation. **Not implemented** means no working route, model or interface was found in the relevant source. No requested module was credited for roadmap text or a static visual.

| Feature | After audit | Evidence and boundary |
| --- | --- | --- |
| Authentication and authorization | Partially functional | Registration, login, refresh and logout worked through the Worker. Viewer and admin role checks worked in the browser and API. Existing suites cover replay, stale credentials, password change and rate limits. There is no recovery, verified email, MFA or organization authorization. Active credential exposure blocks external use. |
| Player database and club intelligence | Partially functional | Search, player detail, club directory and club analytics returned real historical data. The main catalogue has 520 rows, of which 515 have Wyscout provenance. The separate archive has 3,603 player profiles. Five legacy player rows lack provenance. No current-season feed was verified. |
| Real data ingestion | Partially functional | PostgreSQL showed the full pinned import. Live archive facts reconciled with raw files. A synthetic admin CSV import succeeded and replay skipped the record. Viewer import returned 403. Disposable importer suites cover transactional rollback and score consistency. External provider integration, incremental updates and broad OpenFootball import coverage remain incomplete. |
| Player search and filtering | Fully functional | Browser search for Harry Kane led to his profile. Backend search, pagination and combined filter regressions passed. Archive player search is separately scoped by provider identity. |
| Advanced statistics | Partially functional | Metrics and trends responded in Worker tests, and unit/integration suites cover rankings, similarity, per-90 and scoring. Independent reconciliation found no differences in 166 sampled archive rows across 12 fields. Missing events and source limitations remain. No validated xG, tracking metric or current-data claim. |
| Player comparisons | Fully functional | The browser populated a comparison table for Aaron Cresswell and Aaron Mooy under a shared source and season. The two-player API returned HTTP 200. Club comparison route rendered and the club regression suite passed. |
| Scouting reports | Partially functional | A synthetic scout created a private prospect and report, changed the prospect name and saved a revision. The original snapshot remained in history. Stale edit returned 409, another scout and the platform admin were denied access. PDF, organization sharing and linked video evidence are absent. |
| Recruitment management | Partially functional | Created a watchlist, added a player and verified another account received 404. Private prospect create/edit works. There are no candidate stages, tasks, team assignments or decision ledger. |
| Video upload and playback | Partially functional | The video route returned HTTP 200. Source uses local browser object URLs. Earlier browser QA on the same video source at `615b197` decoded a generated WebM. Current frontend model tests pass. The fresh browser interaction timed out before full playback could be reconfirmed. No file upload endpoint or shared storage. |
| Event tagging | Partially functional | Earlier browser QA verified timeline note editing. Current JSON round-trip and safe CSV encoding tests passed. Tags and custom categories are local, with file-based project persistence and no shared event database. Fresh interactive tagging could not be fully reconfirmed after the browser timeout. |
| Clip creation and export | Partially functional | Earlier browser QA set a start/end range and previewed it. Current validation rejects backwards clips and duplicate tag IDs. Exports contain JSON/CSV metadata. Encoded video export, background jobs and frame-accurate boundaries are absent. |
| Tactical drawings | Partially functional | Earlier browser QA drew a timestamped rectangle. Code provides local lines, arrows, circles and rectangles and most-recent-mark undo. No synced animation, player attachment or annotation rendering into exported video. |
| Tactical board | Not implemented | No editable formation canvas, route or model. The archive pitch plots source event coordinates. |
| Manual player tracking | Not implemented | No track/keyframe workflow or tracking table. Event locations and static markup remain separate. |
| Automatic player tracking | Not implemented | No detection, calibration, tracking jobs or records. |
| Organization management | Not implemented | No organization or membership models, invitations, tenant policies or team role matrix. User-level ownership tests do not establish organization isolation. |
| Subscription functionality | Not implemented | No pricing entitlements, subscription state, payment system or billing hooks. |
| Administration, audit and feedback | Fully functional in current local scope | Before fix `/admin` was **Broken** with HTTP 500. After fix it served HTTP 200, denied a viewer, and linked the admin to the audit tools in the browser. Backend operations, data quality, feedback and opt-in event suites passed. Hosted alerts and scheduled retention are separate. |

## PostgreSQL and source reconciliation

PostgreSQL **18.6**, Alembic **20261124_0018**. The live application database occupied **616,076,991 bytes** (about 588 MiB). Counts are measured by schema. Provider entities and application catalogue entities can overlap, so summing rows would double count known data.

| Records | `football_archive` | `public` app catalogue | Interpretation |
| --- | ---: | ---: | --- |
| Players | 3,603 source profiles | 520 | The 515 source-linked app players each match an archive external ID. Five app players remain unattributed. The verified unique source-player count is **3,603**. |
| Teams / clubs | 142 | 24 | The catalogue contains 20 sourced English clubs and four legacy club records. There is no unified cross-schema identity count. |
| Competitions | 7 | 1 | Archive covers five domestic leagues and two international tournaments. |
| Seasons | 7 | 1 | Archive season IDs represent the provider competition seasons. |
| Match records | 1,941 | 380 | The catalogue represents the same 2017–18 English season. OpenFootball contributes **380 additional source fixture rows**, with overlap in competition and season. They do not add 380 verified unique matches. |
| Match events | 3,251,294 | 0 | Provider actions, including those with no assigned player. |
| Tracking records | 0 | 0 | No tracking table or continuous coordinates. |
| Lineup and substitution rows | 74,098 and 11,097 | 10,443 participant rows | App participant records use the historical England showcase. |
| Derived player-match and player-season rows | 53,719 and 3,745 | 10,277 player-match statistics | Archive player-season rows are split by team and season. Rates depend on coverage and the metric. |
| Users, reports, report revisions, private prospects, watchlists | — | 0 each | Fresh audit writes went to a disposable restore. |

| Competition | First to last recorded match | Matches | Events |
| --- | --- | ---: | ---: |
| English first division | 2017-08-11 to 2018-05-13 | 380 | 643,150 |
| European Championship | 2016-06-10 to 2016-07-10 | 51 | 78,140 |
| French first division | 2017-08-04 to 2018-05-19 | 380 | 632,807 |
| German first division | 2017-08-18 to 2018-05-12 | 306 | 519,407 |
| Italian first division | 2017-08-19 to 2018-05-20 | 380 | 647,372 |
| Spanish first division | 2017-08-18 to 2018-05-20 | 380 | 628,659 |
| World Cup | 2018-06-14 to 2018-07-15 | 64 | 101,759 |

- Matched all nine rehashed source files to the manifest. The pinned Figshare articles identify CC BY 4.0 and the pinned OpenFootball licence identifies CC0. Carry Wyscout, Luca Pappalardo and Emanuele Massucco attribution, source links and transformation notices into release outputs. Review other applicable rights for legacy data, footage and player evaluations. [Figshare collection](https://doi.org/10.6084/m9.figshare.c.4415000.v5) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Pinned OpenFootball licence](https://github.com/openfootball/football.json/blob/41a6eb96ba816757ff892387da5cb111390a7f9c/LICENSE.md)
- All **1,941** match IDs, competitions, seasons, sides and scores matched the raw match file. Event counts matched independently for every match. **3,251,294** distinct external IDs matched the row count. There were no duplicate catalogue player-match pairs and no club goal sums above a recorded final score.
- **226,038** events have no assigned player. All nonzero event player identifiers resolve, with **3,035** distinct attributed players. The archive recorded **23** unlinked lineup entries and **6** missing substitution lists. It has **3** missing origin pairs and **743** missing destination pairs. The import rejected five out-of-range coordinate pairs from the coordinate fields while retaining the events. Missing destinations can be ordinary provider omissions.
- Recomputed events, passes, completed passes, shots, goals, assists, key passes, interceptions, tagged sliding tackles, duels, aerial duels and take-ons for **166** player-match rows across six matches. **Zero mismatches**. This validates sampled transformation fidelity. It does not establish provider ground truth, player quality or future predictive accuracy.
- **Historical coverage ends 15 July 2018.** There is no verified current squad, registration, form or real-time tracking feed. Legacy player rights remain unresolved. Exclude those records from shared demos until cleared.

## Tests and operational evidence

| Executed check | Result |
| --- | --- |
| Backend baseline and post-fix pytest | **482 passed originally, 483 passed after fixes** against the isolated test database. The final run took 77.53 sec and emitted one upstream TestClient/httpx deprecation warning. Includes SQLAlchemy/PostgreSQL integration, migration, auth, data ingestion and stats tests. |
| Frontend `npm.cmd test` | **33 passed** after fixes. Includes route proxy/session helpers, analytics, product utilities and video project JSON/CSV validation. |
| `npm.cmd run typecheck -- --incremental false` and production `npm.cmd run build` | **Passed.** Vinext warned about route classification and build tooling. |
| Complete local stack smoke | **28 page routes returned 200 after the admin fix**, including dynamic samples. Before fix `/admin` returned 500. Page status verifies the shell, with selected browser interactions separately exercised. |
| HTTP end-to-end | **111 requests met expected statuses**, including 60 measured requests and three warmups. Tested Worker-to-API auth, role restrictions, archive, player and club analysis, shortlist ownership, report revisions and CSV replay. |
| Browser smoke | Verified player search/profile, two-player comparison table, archive heatmap, viewer denial, admin dashboard and navigation to data quality. A fresh video check did not finish after the browser session timed out. The previous generated-WebM run and current unit tests are separately identified in the inventory. |
| Dependencies | npm full and production-only advisory audits returned **0 findings**. Version-specific PyPI checks returned **0 active advisories across 41 installed distributions**. `pip check` passed. These feeds do not cover all unknown vulnerabilities, the OS or unbuilt container images. |
| Backup and restore | Protected **76,208,441-byte** custom archive restored into a separate local database. Restored Alembic revision, core counts, player digest and historical archive fingerprint/counts agreed with the source. |
| Production role SQL | Restored-database check rejected the owner role, accepted a restricted fixture role, read all archive rows and confirmed no archive writes or report-version updates/deletes/truncation. The fixture role transaction was rolled back. |
| Docker, hosted CI and browser matrix | Docker was unavailable on this workstation. Remote CI and HTTPS staging were not executed. No committed automated browser suite was found. Desktop single-engine smoke does not cover mobile accessibility, every codec, resilience or real concurrency. |

Local loopback measurements used one warmup per endpoint plus 20 sequential requests through the Worker (no concurrency or cold-start claim). Time covers response headers on the local client. It excludes UI render, WAN and full response transfer.

| Endpoint | p50 | p95 (nearest rank) | Max |
| --- | ---: | ---: | ---: |
| Player search | 26.4 ms | 51.4 ms | 118.7 ms |
| Two-player API comparison | 27.1 ms | 66.4 ms | 137.1 ms |
| Archive pass-event page | 39.5 ms | 56.3 ms | 65.5 ms |

## Security findings and fixes

| Priority | Finding and evidence | Disposition |
| --- | --- | --- |
| P0 | Current database password and JWT key exactly match historical values in cached `origin/main` at `e3f32be`. The current development index no longer tracks the file. | **Open operational incident.** Rotate both credentials and any reuse, invalidate affected sessions, update consumers, review prior distribution and clean or replace remote history with the owner's approval. The audit compared values in memory and did not print them. The cached ref does not establish current remote exposure or evidence of compromise. |
| P0 for hosted release | The configured local DB account had superuser, create database/role, replication and bypass-RLS privileges. PostgreSQL `listen_addresses` is wildcard and SSL is off. Loaded HBA entries allow loopback and local SCRAM authentication. External firewall and remote reachability were not tested. | **Hosted guard fixed, workstation configuration still open.** Hosted `ops/serve.py` refuses privileged connections, and hosted readiness returns 503 under that configuration. Keep real traffic on private network/TLS and use a dedicated login. The loopback workstation configuration and credentials were preserved. |
| P1 | Restricted hosted role grants previously covered only `public`; the archive would fail once launched with least privilege. | **Fixed.** The grants now include read-only archive access when present. The SQL was exercised on the restored DB. Run grants after the archive is created. |
| P1 | The admin entry point returned 500 because the route lacked its page component. | **Fixed.** Restored the role-gated page and verified it from built Worker through both viewer and admin journeys. |
| P1 | No organization model, isolation test matrix, invites or lifecycle tooling for customer data. Account recovery and email verification absent. | **Open.** Current owner, admin and nonowner tests protect personal objects. Approve account and data lifecycle, and add tenant tests before accepting club customer data. |
| P1 | Hosted ingress and traffic controls are unverified. The Worker applies a 2 MiB request-body limit and a fixed upstream origin allowlist, with short expiry, refresh rotation, HttpOnly cookies and no-store forwarding. Separate public read and admin import access tested. | **Open staging evidence.** Exercise secure cookies through chosen HTTPS ingress, test effective rate-limit identity across shared proxies, set ingress request-size and concurrency limits and confirm logs/alerts. |
| P1 for commercial data | A successful CSV admin import writes into the publicly readable catalogue. A rights declaration is recorded and does not enforce external contract scope. | **Open.** Use approved public data only. Private imports need explicit visibility and contracts. |
| P2 | Video uses a local file reference and browser decoding. JSON import is size- and schema-bounded, CSV export neutralizes spreadsheet expressions. There is no upload server. A selected file is associated by filename, with limited codec and cross-browser evidence. | **Open UX and future security work.** Test invalid and same-name media, durable local metadata and authorized export. Add content validation, safe storage, quotas and tenant checks before any server upload. |

Source anchors include `backend/app/core/security.py`, `backend/app/core/dependencies.py`, `backend/app/services/sessions.py`, `backend/app/core/rate_limits.py`, `backend/app/core/runtime_access.py`, `backend/app/api/health.py`, `frontend/lib/proxy.ts`, `frontend/app/admin/page.tsx`, `frontend/app/video/page.tsx` and `deploy/runtime-grants.sql`.

## Commercial readiness and operating costs

A useful first pilot is a solo scout testing private reports and shortlists against attributed historical evidence. The separation between the 520-row app catalogue and the 3,603-row archive creates friction when moving from evidence to a report. Report exports, current authorized data and validated workflow outcomes matter more for a paying scout than claiming coverage parity with video products. Public demos should use licensed rows and synthetic notes. Confirm retention, deletion, processor terms and support ownership before accepting actual evaluations.

FastAPI plus PostgreSQL and the existing Worker are enough for a small measured pilot. Indexes and bounded event pages make the current archive practical on this machine. Capacity under concurrency, scheduled jobs, growth of media storage, backups and database contention require measurements on the selected environment. Containers, independent staging secrets, alerts, hosted restore and documented incident response are launch requirements. The observed database is about 588 MiB and one compressed backup about 73 MiB, before new user data or video.

| Scenario | Planning estimate | Assumptions |
| --- | --- | --- |
| Current local demo | **No new monthly hosting bill** | Existing workstation. Electricity, work time and connectivity are separate. |
| Invitation beta, no hosted video | **€10–€30/month**, before VAT and domain | One small EU server, API and PostgreSQL, backups and a compatible Worker plan. As a published anchor, Hetzner lists CX23 at €5.49/month excluding IPv4 and VAT, and CX33 at €8.49. Backups add 20%. Add for IPv4, independent backup retention or upgrades. This is an estimate and capacity is unmeasured. [EU VM rates](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/) · [Backup pricing](https://docs.hetzner.com/cloud/billing/faq/) |
| Early paid use, no hosted video | **€35–€100/month** planning envelope | Separate monitoring/backups and stronger capacity or managed PostgreSQL. Verify actual workload, service level, operator costs and provider quotes. |
| Optional future hosted video | **Add storage, operations and compute** | Cloudflare R2 Standard lists $0.015/GB-month with 10 GB-month included. At 1,000 GB-month, storage alone is about $14.85/month after that allowance, before operations and processing. Encoding and long retention may dominate. [R2 pricing](https://developers.cloudflare.com/r2/pricing/) |

A dedicated domain, email, support, taxes, data rights and legal work sit outside these envelopes. Nothing was provisioned or purchased.

The repository contains MIT terms for code. Preserve the copyright and licence notices for covered distributions. Earlier grants remain in force for recipients. Ownership of every contribution and commercial use of player data, footage, models, fonts and external assets need their own evidence. Confirm contributor assignments, notices and outstanding obligations before technical due diligence. [Repository licence](LICENSE) · [Data rights](DATA_LICENSES.md) · [Due diligence](DUE_DILIGENCE.md)

## Competitor comparison

The comparison uses current product and help documentation. Pricing, tracking accuracy and plan behavior were not tested in licensed competitor accounts.

| Workflow | ScoutIQ verified scope | Metrica PlayBase | Metrica Nexus |
| --- | --- | --- | --- |
| Coding and event review | Local manual tags, custom labels, timeline and metadata export. | Documents CodePad and coding workflows, plus CSV analysis export. [PlayBase features](https://www.metrica-sports.com/playbase-features) · [CodePad guide](https://www.metrica-sports.com/help-center/playbase-fundamentals/codepad) | Documents customizable Coding Pad and template import. Nexus Explorer searches and filters imported video/XML across games. [Nexus product page](https://www.metrica-sports.com/metrica-nexus) |
| Clip output and presentation | Local time range preview, JSON/CSV metadata. | Documents MP4 clip export. [Export clips guide](https://www.metrica-sports.com/help-center/playbase-fundamentals/export-clips-as-video-files) | Documents Showcase playlists, presentation and video export. [Nexus fundamentals](https://www.metrica-sports.com/help-center/nexus-fundamentals) |
| Drawing and tracking | Basic local shapes at tagged moments. No manual or automatic player tracking. | Documents manual and plan-dependent automatic tracking and telestration. [Manual tracking](https://www.metrica-sports.com/help-center/playbase-fundamentals/manual-player-tracking) · [Plan capability announcement](https://www.metrica-sports.com/playbase-and-nexus-a-new-chapter-begins) | Prime documents manual tracking and full telestration. Pro adds automatic player/field tracking. Elite adds full-clip tracking and live coding. [Nexus plan comparison](https://www.metrica-sports.com/help-center/nexus-troubleshooting/nexus-plan-comparison) |
| Data and recruitment | Attributed public historical catalogue and archive, percentile comparisons, private prospects, report snapshots and watchlists. | Reviewed documentation emphasizes video analysis. A comparable independent-scout recruitment workflow was not established by the reviewed evidence. | Nexus Explorer documents video evidence search by player, tag and time. A comparable provider catalogue-to-private-prospect workflow was not established by the reviewed evidence. [Nexus Explorer on product page](https://www.metrica-sports.com/metrica-nexus) |

The verified ScoutIQ advantage for a demo is its bundled historical evidence plus a private unlisted-prospect workflow. Demand and relative speed remain unmeasured. The realistic differentiation is to link match evidence, preserved assessment history and next recruitment actions in one scout workflow. Test whether that saves time. Professional report exports and dependable evidence links would complete more of this workflow. Match video editing and tracking parity would require a separate product investment.

## Readiness scores

A passing criterion earns its full weight, a partial earns half, and a missing, failed or unverified criterion earns zero. Each row totals 100 possible points. Scores round half points up. They measure this audited build, with production gates assessed separately. A P0 cannot be offset by a good score elsewhere.

| Category | Score / 100 | Weighted criteria and assessment |
| --- | ---: | --- |
| Scouting and recruitment functionality | **65** | Authentication/account scope 15 partial, catalogue breadth 15 partial, search and comparison 20 pass, owner-private reports and snapshots 20 pass, full recruitment flow 20 partial, club subscription integration 10 missing. |
| Data integrity and coverage | **70** | Attribution for pinned archive 25 pass, historical coverage and identity integration 25 partial, reconciliation 25 pass, output/rights controls across all data 15 partial, current/tracking coverage 10 missing. |
| Video and tactical workflows | **38** | Local playback verification 25 partial because fresh playback did not finish, tagging/drawings 30 partial, clip creation and export 20 partial, tactical board and tracking 25 missing. |
| Security and privacy | **48** | Personal object/session controls 30 pass, API and abuse protection 20 partial, credential lifecycle 25 fail, hosted DB/TLS 15 partial, organization/privacy lifecycle 10 missing. |
| QA and reliability | **70** | Automated suites 35 pass, operational HTTP end-to-end 25 pass, container and CI execution 20 missing, browser coverage 10 partial, performance verification 10 partial. |
| Deployment and recovery | **48** | Reproducible local startup 20 pass, restore 20 pass, container CI 15 unverified, hosted staging 30 missing, production runbook/controls 15 partial. |
| Commercial and due diligence | **40** | Working evidence-led demo 25 pass, demand and customer operations 20 missing, monetization 15 missing, IP and rights records 20 partial, cost and capacity evidence 10 partial, external customer safeguards 10 missing. |

## Remaining work by priority

1. **P0 before exposure.** Rotate the matching database password and signing key with the operator, check reuse, remove stale credentials from deployment surfaces, review the remote history and use a dedicated role. Verify private database networking and TLS. Validate HBA and firewall policy.
2. **P0 for external beta.** Bring up an isolated HTTPS staging environment with a separate data store and secrets, execute CI and containers, rehearse a hosted restore, and test alerts, retention and ingress. Confirm access policy and keep test data separate.
3. **P1 for an external pilot.** Clear the legacy records or remove them from released data. Approve privacy terms, retention and user request handling. Set up a small consented workflow pilot using authorized data. Add verified recovery and invitations if the pilot requires accounts.
4. **P1 for a paid scout product.** Connect archive evidence to report subjects, ship professional export, validate compare-to-shortlist-to-decision workflows and acquire current data under defensible rights. Capture time-to-task and willingness to pay.
5. **P1 for a club product.** Build and test explicit organization membership, role and tenant boundaries. Add commercial entitlements only once product scope and agreements justify them.
6. **P2 for media.** Repeat codec, invalid-file, mobile and drawing QA. Validate playback reliability and persistent projects. Prioritize authorized clip output or evidence links if scouts need them. Treat tracking, an interactive tactical board and hosted media as measured investments.
7. **P2 for diligence.** Produce a release-specific licence inventory and contribution/assignment evidence, validate contracts and operational measurements, and document the state of past credential distribution.

The evidence directory contains redacted database checks, route statuses, dependency counts, timing and HTTP assertions. It excludes live credentials, account content, raw provider files and private backup archives.
