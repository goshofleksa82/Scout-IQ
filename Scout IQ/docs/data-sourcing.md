# ScoutIQ data sourcing, rights and provenance

Review date: 19 November 2026. This policy covers existing demonstration data and proposed ingestion. It does not authorize a new provider contract, scrape, paid API or confidential customer import.

## Existing data register

| Dataset | State / coverage | Rights evidence | Restrictions and next action |
| --- | --- | --- | --- |
| Five original players and four original club records | Preserved in local development; provenance is incomplete | Redistribution rights not established | Retain original data locally. Exclude from external demonstration/redistribution until rights and accuracy are verified; do not delete or relabel without approval. |
| England 2017–18 historical showcase | Loaded locally: 515 players, 20 professional clubs, 380 results, 10,443 roster appearances, 10,277 stat samples | Pappalardo collection; four source article licence records independently rechecked as CC BY 4.0 on 19 November | Retain attribution, licence/source links, transformation and omission notes. Label all historical dates; no claim of current contracts or live coverage. |
| World Cup 2018 subset | Bundled optional data, not loaded in current development DB; France/Croatia player subset | Same source collection and article licences | Separate empty demo target only; follow guarded loader. National teams are not current professional clubs. |
| CSV supplied by an operator | Existing admin-only ingestion; source, external ID, rights declaration, batch and fingerprints | Self-declaration stored; no independent contract validation | Existing endpoint writes the publicly readable global catalogue. Only ingest data authorized for that visibility and redistribution. Confidential provider exports must wait for explicit private scope. |
| New scout observations/private prospects | Proposed M2/M3/M7 | User-authored content still needs a lawful personal-data processing basis and access rules | Owner-private by default; no public catalogue promotion or automatic identity merge. |
| Future commercial feeds | Not selected or connected | Unknown until written terms reviewed | No licence, account, recurring charge, scraping or redistribution assumed. |

The source collection is [Pappalardo and Massucco, Soccer match event dataset](https://doi.org/10.6084/m9.figshare.c.4415000), described in [Pappalardo et al., Scientific Data (2019)](https://doi.org/10.1038/s41597-019-0247-7). Fresh Figshare API metadata confirmed CC BY 4.0 for [Players v3](https://doi.org/10.6084/m9.figshare.7765196.v3), [Teams v3](https://doi.org/10.6084/m9.figshare.7765310.v3), [Events v1](https://doi.org/10.6084/m9.figshare.7770599.v1) and [Matches v1](https://doi.org/10.6084/m9.figshare.7770422.v1).

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) permits commercial sharing/adaptation subject to its conditions, including attribution and identification of changes. It does not remove privacy, publicity or other applicable rights and does not imply endorsement. Preserve the actual licence information and attribution in redistributed datasets and relevant exports; do not market derived observations as official current statistics.

## Reproduction and limitations of the historical showcase

Existing files: `backend/demo/README.md`, `england-2017-18-manifest.json`, `england-2017-18.json`, `fetch_sources.py` and `build_club_demo.py`; import tooling: `backend/ops/load_club_demo.py`. The manifest records source DOIs/file checksums, transformed dataset digest, validation and omitted sample counts. Raw downloads are not included in deliverables.

The England transformation reads source match final scores, counts selected event labels/tags and reconstructs regulation minutes from lineup/substitution/dismissal evidence. Ages are calculated as of **13 May 2018**. Player club is the last observed club that season. Membership periods describe observed appearances, not signed contracts or guaranteed transfer dates. Minutes are rounded according to the documented transform and capped at 90; added time is excluded. Assists use source tag 301; shot/pass definitions follow source events. Tackles and progressive metrics remain missing.

There are 166 omitted appearance-stat samples because of source score disagreements, missing substitution information, absent attributable events or no reconstructable regulation minutes. Their roster evidence remains. Club points use three for a win and one for a draw without sanctions or full competition tiebreaks. No independent official-statistics reconciliation or league-strength adjustment is claimed.

The guarded append loader checks checksums/schemas, uses an advisory lock and one transaction, is idempotent for the verified dataset and refuses conflicts rather than overwriting existing player records. No data reload or mutation occurred during this audit. Do not run a destructive seed to demonstrate the application. For an external demo, use a new isolated database containing only reviewed licensed content, with explicit approval; this plan does not create it.

## Required provenance contract

Before an import or external presentation, record:

1. Source owner, dataset/version/date range, source URL or contract reference, acquisition time and original checksum.
2. Permission to acquire, store, transform, display and export, including commercial SaaS use; distinguish user viewing rights from provider redistribution permission.
3. Permitted audience/scope, retention, territory, attribution, subcontractor and derived-output conditions; licence expiry and removal obligations.
4. Field definitions, units, timezone, season/competition, provider event schema, missing-data rules and method version.
5. Transformation code/version, output checksum, quality checks, omitted rows/reasons, import actor and batch result.
6. Personal-data purpose, lawful basis, access policy and review/deletion contact where applicable.

Existing source/batch fields cover part of this contract; they are not a complete machine-enforced rights registry. Maintain a reviewed register until the necessary scope/licence model is approved. A provider export uploaded by a user does not establish permission for ScoutIQ to make it public or pass it to AI.

## Ingestion controls

Current HTTP CSV imports require an active administrator, rights confirmation, source and rights-basis text. They limit bodies to 2 MiB and 1,000 rows, validate schemas, detect external-ID duplicates and preserve batch outcomes. Treat malformed encoding, invalid relations, conflicting identities and unexpected duplicates as actionable errors, not opportunities to overwrite records.

M1 closed the reproduced score consistency gap in the shared CSV and single-record validation service. [Verification](m1-implementation.md) Invariants must apply across API CRUD, CSV, operator imports and concurrent result/stat updates. Validate player participation, match status, minutes, event counts, totals and known scores; preserve missing values and independent own-goal semantics. Test batch aggregate totals, rollback and repeated imports, not just a valid row in isolation.

Before private provider ingestion, ownership must propagate to dataset identities, matches, stats, aggregates, cohort selection, counts, caches, exports and logs. The current admin endpoint is **not a private customer-import endpoint**. Rights declaration and global-admin status do not solve data visibility. M6 defines the proposed scope boundary.

## Analytical integrity

Use per-90 only when minutes are available and positive. Show metric coverage and group/sample sizes; missing values are not zero. Compare compatible provider definitions, position groups, season and competition contexts, and disclose minutes thresholds. Statistical similarity is not suitability, causal explanation or prediction. Version weights and normalization; preserve ties and insufficient-sample states.

Current multi-season algorithms do not imply that the loaded one-season catalogue contains multi-season evidence. Do not infer present age from a historical age label, invent contracts or biographies, manufacture tackles/progressive actions, or fill missing real-player statistics with plausible numbers. Synthetic fixtures must use clearly fictional identities and an explicit synthetic label in both UI and exports; never attach fabricated stats to real players.

## Observation, video and AI rights

User notes should identify the actual observer, date, match/context and supporting timestamp when known. Opinion and subjective potential remain labeled. A permitted external video link is initially sufficient; do not download, rehost, clip or redistribute copyrighted match footage without permission covering that use. No automatic video analysis is approved.

Later uploads require private storage, access checks on every retrieval, quotas, file signature/MIME and size limits, malware processing, safe filenames, expiry/deletion and a documented owner permission process. Do not permit arbitrary HTML/SVG execution or arbitrary server-side URL fetching. Choosing storage and any recurring cost requires approval.

AI processing remains disabled. Before activation, approve the provider, processing purpose, permitted evidence, regional/privacy terms, retention/training conditions, cost ceiling and source-citation checks. No proprietary export, children's data or confidential notes are sent merely because an API key is present. AI cannot create evidence or upgrade an opinion into a fact.

## Personal-data lifecycle and external release

Privacy planning should minimize data to the stated scouting purpose, keep it accurate, restrict access and define retention. These are requirements to operationalize, not a claim of GDPR compliance. The [European Commission's GDPR principles](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en) explain minimization and storage limitation; the [EDPB small-business rights guide](https://www.edpb.europa.eu/sme/be-compliant/respect-individuals-rights_en) informs access/correction/deletion request handling.

Before real accounts/player notes are hosted, the operator must approve the controller identity/contact, purpose/lawful-basis assessment, privacy notice, processors, retention and request-handling policy. Apply additional safeguards for young players; assess the applicable purpose, jurisdiction and lawful basis rather than assuming one consent rule covers every case. Avoid collecting unnecessary full birth dates, health or biometric data in MVP. Review risks and any need for a formal impact assessment before broad profiling, sensitive processing or consequential automated decisions. [Commission guidance on children's data](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/legal-grounds-processing-data/are-there-any-specific-safeguards-data-about-children_en).

Deletion/export design must cover report revisions, observations, feedback, identity links, generated files, caches and backup retention; immutable history is not an exemption. Protect stored backups and define how restored data will reapply deletion decisions. The existing 90-day opt-in product-event purge script is tooling, not evidence of an active schedule or a complete personal-data lifecycle. Final legal decisions and policy text remain owner/reviewer work before launch.

## Acquisition decision gate

Prefer the existing attributed historical dataset plus authorized scout-entered evidence while validating demand. Any new source proposal must state incremental customer value, current coverage, rights/visibility, technical work, recurring cost and termination/removal obligations. Obtain approval before a contract, account purchase, recurring API, bulk acquisition or proprietary integration. Public availability alone is not permission to scrape or redistribute.
