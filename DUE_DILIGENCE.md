# ScoutIQ technical and ownership due diligence

Review date 24 November 2026. The repository, product evidence and external rights records provide different kinds of evidence. A buyer can validate a proposed release using its commit, database migration revision, test output and immutable data manifests.

## Rights to the product

The repository root `LICENSE` names “Copyright (c) 2026 goshofleksa82” and grants the MIT licence. Recipients may use, modify, publish, distribute, sublicense and sell copies of covered software, subject to retaining the copyright and permission notice in copies or substantial portions. The licence disclaims warranty. ScoutIQ can charge for hosting, services or copies. Recipients of previously MIT-licensed code retain their grants under the licence terms. A subsequent change of licence or repository visibility does not withdraw those prior grants. [MIT licence](https://opensource.org/license/mit)

The copyright notice documents a licensing assertion. A purchaser seeking title or exclusivity should obtain the identity of the legal seller, a contributor inventory and relevant employment, contractor and assignment agreements, including rights to future proprietary work. Review separately the brand, domains, customer agreements, data, models and visual assets. Product exclusivity, assignment of all contributions and trademark clearance have not been established by this review.

## Capability and evidence register

| Area | Evidence available | What a buyer can verify |
| --- | --- | --- |
| Historical match data | Identify the Figshare release and both dataset and method citations. Obtain the run manifest, raw checksums, importer revision, staged counts and validation errors. | Reproduce counts by competition and season, sample original IDs and dates, distinguish unknown values from zeros, and trace each reported statistic to its defining inputs. [Data rights register](DATA_LICENSES.md) |
| Redistribution | CC BY 4.0 on the identified public Wyscout release and CC0 1.0 for covered OpenFootball data. Optional StatsBomb and Metrica samples lack established rights for this commercial workflow. | Check the dataset/version and attribution in an actual customer-visible export. Identify customer data and any files with unresolved provenance before distributing a demo. [Data rights register](DATA_LICENSES.md) |
| Video and tactical analysis | Metrica PlayBase documents quick tagging and player-following graphics. Nexus documents processing for full-clip tracking. The published descriptions establish product benchmarks. | Demonstrate ScoutIQ’s own workflows with authorized footage. Verify clip boundaries, export permissions, workspace access and the release’s own performance. Metrica’s product descriptions do not establish feature parity or tracking quality for ScoutIQ. [PlayBase tagging](https://www.metrica-sports.com/help-center/playbase-fundamentals/quick-tagging) · [PlayBase tracking](https://www.metrica-sports.com/help-center/playbase-fundamentals/automatic-player-tracking) · [Nexus full-clip tracking](https://www.metrica-sports.com/help-center/full-clip-tracking) |
| Tracking and recruitment estimates | Candidate model code licences are documented independently of pretrained weights. Scout opinions, event-derived figures, manual tracks and inferred positions require distinct source labels. | For a model release, check weight and evaluation-footage rights. Review representative camera angles, occlusion, identity switches, IDF1 or HOTA, and ball/referee detection precision and recall. Metric distances and speeds require independent calibration and timing validation. [Component register](THIRD_PARTY_LICENSES.md) |
| Third-party software | The release’s npm lock, Python metadata, binary build flags and container layers determine its distributed components. | Reconcile the shipped inventory with notices, source obligations, image digests, security findings and waivers for this release. [Component register](THIRD_PARTY_LICENSES.md) |
| Sensitive data and operational security | The development history previously included environment files and a checked-in Python environment. A deleted working-tree file can remain in reachable Git objects. | Review the history audit privately, classify affected values and rotate any exposed credentials. Verify organization isolation, retention and deletion, restricted youth evaluations, backup restoration, production logging and deployment controls against release evidence. |
| Commercial and operating claims | A reproducible local demonstration establishes what a client can try. | Verify commercial contracts, consent, revenue, uptime, support capacity, hosted costs and restore/recovery objectives from operational or contractual evidence before using those numbers in a sale or investment process. |

## Release evidence to retain

1. Tag or commit, exact schema revision, configuration example, test results and unresolved failures. Keep private environment values outside the evidence pack.
2. Import version and checksums, staged and promoted counts, error totals, source filtering rules, and a representative export with attribution.
3. Release-specific dependency inventory, full notices, container digests and any FFmpeg or model binary evidence.
4. Authorization and restore test results with synthetic or appropriately cleared records. Include a user-facing demonstration on authorized footage.
5. Contracts and assignments needed by the proposed transaction. Keep identifiable player observations, customer secrets and raw customer footage in an access-controlled diligence environment.
