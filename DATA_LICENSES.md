# Football data rights and attribution

Reviewed 24 November 2026. The following decisions apply to the identified releases. Source rights and actual coverage are recorded separately. A successful import run establishes the records available to ScoutIQ.

## Wyscout public event collection

Luca Pappalardo and Emanuele Massucco published historical competition, match, event, player and team data on Figshare. The data describe five European domestic leagues in 2017–18, UEFA Euro 2016 and the 2018 World Cup. The publication documents the event coding and collection process. [Figshare collection v5](https://doi.org/10.6084/m9.figshare.c.4415000.v5) · [Scientific Data paper](https://doi.org/10.1038/s41597-019-0247-7)

| Material | Version | Rights evidence |
| --- | --- | --- |
| Players | 3 | CC BY 4.0 in [Figshare metadata](https://doi.org/10.6084/m9.figshare.7765196.v3) |
| Teams | 3 | CC BY 4.0 in [Figshare metadata](https://doi.org/10.6084/m9.figshare.7765310.v3) |
| Competitions | 4 | [Figshare version](https://doi.org/10.6084/m9.figshare.7765316.v4) and [NLM catalogue of publisher metadata](https://datasetcatalog.nlm.nih.gov/dataset?q=0002508554), which lists CC BY 4.0 |
| Matches | 1 | CC BY 4.0 in [Figshare metadata](https://doi.org/10.6084/m9.figshare.7770422.v1) |
| Events | 1 | CC BY 4.0 in [Figshare metadata](https://doi.org/10.6084/m9.figshare.7770599.v1) |
| Tag identifier dictionary, Luca Pappalardo | 1 | CC BY 4.0 in [Figshare metadata](https://doi.org/10.6084/m9.figshare.11743818.v1) |
| Event identifier dictionary, Luca Pappalardo | 1 | CC BY 4.0 in [Figshare metadata](https://doi.org/10.6084/m9.figshare.11743836.v1) |

CC BY 4.0 permits commercial use, adaptation and redistribution. When sharing covered material, credit the creators and other designated parties, retain applicable notices and source links, identify the licence and indicate modifications, including previous modifications supplied with the source. Recipients retain the rights the licence grants them. Apply those terms to any covered data in a customer export or demo. Football footage, logos, photos, endorsements and rights of identifiable people require their own assessment. [CC BY 4.0 terms](https://creativecommons.org/licenses/by/4.0/legalcode.en)

The following credit can accompany a historical export. Add the specific article versions used and describe the actual date range, filtering, transformations and omissions for that export.

> Historical Wyscout event data published by Luca Pappalardo and Emanuele Massucco, *Soccer match event dataset*. ScoutIQ selected and normalized historical records and calculated the metrics identified in this report. [Source collection](https://doi.org/10.6084/m9.figshare.c.4415000.v5) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Dataset paper](https://doi.org/10.1038/s41597-019-0247-7)

Credit Luca Pappalardo for the ID dictionaries when used. Cite the data authors’ related analytical work where applicable. [PlayeRank](https://doi.org/10.1145/3343172)

## Other sources

| Source | Commercial decision | Evidence and implementation detail |
| --- | --- | --- |
| OpenFootball football.json | CC0 1.0 supports commercial reuse of its covered fixture and result data. Retain provenance for reproducibility. | Record the selected repository revision, file path and downloaded SHA-256 for every season. A verified reference revision is `41a6eb96ba816757ff892387da5cb111390a7f9c`. [Pinned licence](https://github.com/openfootball/football.json/blob/41a6eb96ba816757ff892387da5cb111390a7f9c/LICENSE.md) · [Repository scope](https://github.com/openfootball/football.json#license) |
| Hudl StatsBomb Open Data | Excluded from commercial deployments, demos and exports pending explicit rights for that use. | The README describes community and research use and requests attribution and the StatsBomb logo on publications. A dedicated user agreement governs the files. Public access alone does not establish permission for product redistribution. [Publisher README](https://github.com/hudl/open-data) · [User agreement](https://github.com/hudl/open-data/blob/master/LICENSE.pdf) |
| Metrica Sports sample data | Excluded from commercial deployments, demos and exports pending explicit rights for that use. | The publisher offers anonymized games to the community. The reviewed repository did not establish a commercial redistribution licence. [Publisher sample repository](https://github.com/metrica-sports/sample-data) |
| Legacy demonstration records | The earlier development baseline recorded five player and four club entries with unresolved provenance. Only verified source records qualify for a real-data demo. | Identify records by provider/source, preserve a backup and validate a separate staging import before changing a shared catalogue. Never assign a third-party licence to legacy rows by matching player names. |
| Club footage, user uploads and scouting evaluations | Scope follows the uploader’s authority and contract. | Record the owner, authorized audience and rights to edit, display, process, export and retain derivatives. Keep restricted material within the approved organization. Agree retention, withdrawal and deletion procedures, including rules for youth footage. |

Maintain provider IDs separately from internal IDs. Preserve the acquisition date, immutable version, original URL, raw checksum, applied transformations and attribution. An event location is a point recorded during an action. Continuous trajectories, speed and distance require separate tracking evidence. The provider’s historical registration and age data describe a specific time.
