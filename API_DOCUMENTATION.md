# ScoutIQ API reference

This catalogue describes the FastAPI contract at the start of the 24 November 2026 audit. Start FastAPI locally and open [Swagger UI](http://127.0.0.1:8001/docs) or [OpenAPI JSON](http://127.0.0.1:8001/openapi.json) for field types, enum values and response schemas for the running version. The frontend sends requests through its same-origin `/api` prefix. The backend paths below omit that prefix.

## Authentication and visibility

Register at `POST /auth/register` and use `POST /auth/login` with JSON username and password. Send the returned access token as `Authorization: Bearer <access token>`. The browser manages the rotating HttpOnly refresh cookie. Send the appropriate origin and credentials for browser session calls. Catalogue writes, public CSV ingestion, quality checks and audit views require a platform administrator. Reports and watchlists belong to their author. Other users receive 404 when requesting those resources.

## Query and failure conventions

Page numbering starts at 1. Supported page sizes and sort fields vary by operation. Inspect the OpenAPI constraints for the endpoint. In metric responses, an unavailable value can be null. Preserve source, season, minutes and cohort parameters when comparing players. The player discovery list and advanced analytics endpoints use different filter sets.

Validation failures generally return 422. The API uses 400 for semantic input errors, 401 for unauthenticated requests, 403 for insufficient privileges, 404 for an unavailable resource, 409 for duplicate or stale writes, and 429 with `Retry-After` for a rate limit. A failed readiness check returns 503. Report updates carry `expected_version` to detect concurrent edits.

## Examples

```http
GET /players/search?position=CM&page=1&page_size=20
GET /club-directory?page=1&page_size=12
GET /analytics/rankings?position_group=midfielders&min_minutes=450
GET /reports?page=1
```

Authenticate for the last example. For an authorized admin import send UTF-8 CSV as `text/csv` to `POST /imports/{kind}`, with the source, rights basis and confirmation query parameters. The current import limits are 2 MiB and 1,000 rows. Successful batches report inserted and skipped rows. Rejected batches carry row diagnostics. CSV imports into this catalogue require rights allowing catalogue visibility.

## Registered operations

94 application operations from the entry-point OpenAPI schema. The source labels combine the router and handler dependencies. The Swagger/OpenAPI endpoints are served separately.

### Account

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `PATCH /users/me` | Signed-in user | — | `UserProfileUpdate` | 200 |
| `POST /users/me/change-password` | Signed-in user | — | `PasswordChange` | 204 |

### Analytics

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `GET /analytics/players/{player_id}/provenance` | Public | `season_id` | — | 200 |
| `GET /analytics/players/{player_id}/metrics` | Public | `season_id`, `data_source` | — | 200 |
| `GET /analytics/rankings` | Public | `position_group`, `metric`, `season_id`, `min_minutes`, `data_source` | — | 200 |
| `GET /analytics/players/{player_id}/similar` | Public | `limit`, `min_minutes`, `season_id`, `features`, `data_source` | — | 200 |
| `GET /analytics/players/{player_id}/trends` | Public | `metric`, `season_id`, `window`, `min_samples`, `data_source` | — | 200 |
| `GET /analytics/scoring-models` | Public | — | — | 200 |
| `GET /analytics/scoring-models/{model_id}` | Public | — | — | 200 |
| `POST /analytics/scoring-models` | Platform administrator | — | `ScoringModelCreate` | 201 |
| `GET /analytics/players/{player_id}/score` | Public | `season_id`, `min_minutes`, `model_id`, `data_source`, `min_peers` | — | 200 |

### Authentication

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `POST /auth/register` | Public | — | `UserCreate` | 201 |
| `POST /auth/login` | Account credentials | — | `LoginRequest` | 200 |
| `GET /auth/me` | Signed-in user | — | — | 200 |
| `POST /auth/refresh` | Refresh cookie | — | — | 200 |
| `POST /auth/logout` | Refresh cookie | — | — | 204 |

### Beta product workflow

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `GET /product/preferences` | Signed-in user | — | — | 200 |
| `PATCH /product/preferences` | Signed-in user | — | `PreferencesUpdate` | 200 |
| `POST /product/events` | Signed-in user | — | `FeatureEvent` | 204 |
| `POST /feedback` | Signed-in user | — | `FeedbackCreate` | 201 |
| `GET /feedback` | Signed-in user | `page` | — | 200 |
| `GET /admin/feedback` | Platform administrator | `status`, `page` | — | 200 |
| `PATCH /admin/feedback/{feedback_id}` | Platform administrator | — | `FeedbackReview` | 200 |
| `GET /admin/product-metrics` | Platform administrator | — | — | 200 |

### Club intelligence

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `GET /club-directory` | Public | `name`, `country`, `competition_id`, `season_id`, `page`, `page_size`, `sort_by` | — | 200 |
| `GET /analytics/clubs/{club_id}` | Public | `season_id`, `data_source` | — | 200 |
| `GET /analytics/competitions/{competition_id}/table` | Public | `season_id`, `data_source` | — | 200 |

### Data imports

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `POST /imports/{kind}` | Platform administrator | `source`, `rights_basis`, `rights_confirmed` | `text/csv` | 200 |
| `GET /imports/batches/{batch_id}` | Platform administrator | — | — | 200 |

### Data quality and audit

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `GET /admin/audit` | Platform administrator | `entity`, `actor_id`, `record_id`, `page`, `page_size` | — | 200 |
| `GET /admin/data-quality` | Platform administrator | — | — | 200 |
| `POST /admin/data-quality/runs` | Platform administrator | — | — | 201 |
| `GET /admin/data-quality/runs` | Platform administrator | `page`, `page_size` | — | 200 |

### Football entities

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `GET /clubs` | Public | `page`, `page_size` | — | 200 |
| `GET /clubs/{club_id}` | Public | — | — | 200 |
| `POST /clubs` | Platform administrator | — | `ClubCreate` | 201 |
| `PUT /clubs/{club_id}` | Platform administrator | — | `ClubCreate` | 200 |
| `DELETE /clubs/{club_id}` | Platform administrator | — | — | 204 |
| `GET /clubs/{club_id}/players` | Public | `page`, `page_size` | — | 200 |
| `GET /competitions` | Public | `page`, `page_size` | — | 200 |
| `GET /competitions/{competition_id}` | Public | — | — | 200 |
| `POST /competitions` | Platform administrator | — | `EntityCreate` | 201 |
| `PUT /competitions/{competition_id}` | Platform administrator | — | `EntityCreate` | 200 |
| `DELETE /competitions/{competition_id}` | Platform administrator | — | — | 204 |
| `GET /competitions/{competition_id}/clubs` | Public | — | — | 200 |

### Matches

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `GET /matches` | Public | `page`, `page_size`, `season_id` | — | 200 |
| `POST /matches` | Platform administrator | — | `MatchCreate` | 201 |
| `GET /matches/{match_id}` | Public | — | — | 200 |
| `PATCH /matches/{match_id}` | Platform administrator | — | `MatchStatus` | 200 |
| `PUT /matches/{match_id}/result` | Platform administrator | — | `MatchResultUpdate` | 200 |
| `POST /matches/{match_id}/participants` | Platform administrator | — | `ParticipantCreate` | 201 |
| `GET /matches/{match_id}/participants` | Public | — | — | 200 |
| `POST /matches/{match_id}/events` | Platform administrator | — | `EventCreate` | 201 |
| `GET /matches/{match_id}/events` | Public | — | — | 200 |
| `GET /matches/{match_id}/stats` | Public | — | — | 200 |

### Operations

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `GET /health/live` | Public | — | — | 200 |
| `GET /health/ready` | Public | — | — | 200 |
| `GET /admin/operations` | Platform administrator | — | — | 200 |

### Player match statistics

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `POST /matches/{match_id}/player-stats` | Platform administrator | — | `StatsCreate` | 201 |
| `PUT /matches/{match_id}/player-stats/{player_id}` | Platform administrator | — | `StatsValues` | 200 |
| `GET /matches/{match_id}/player-stats` | Public | — | — | 200 |
| `GET /players/{player_id}/match-stats` | Public | `season_id` | — | 200 |

### Players

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `GET /` | Public | — | — | 200 |
| `GET /players` | Public | `page`, `page_size` | — | 200 |
| `GET /players/count` | Public | — | — | 200 |
| `GET /players/search` | Public | `name`, `club`, `position`, `min_age`, `max_age`, `min_goals`, `max_goals`, `min_assists`, `max_assists`, `min_minutes`, `max_minutes`, `sort_by`, `order`, `page`, `page_size` | — | 200 |
| `GET /players/filter` | Public | `position`, `club`, `min_age`, `max_age` | — | 200 |
| `GET /players/sort` | Public | `sort_by`, `order` | — | 200 |
| `GET /players/compare` | Public | `player1`, `player2` | — | 200 |
| `GET /players/rankings` | Public | `metric`, `position`, `min_minutes` | — | 200 |
| `GET /players/{player_id}/stats` | Public | — | — | 200 |
| `GET /players/{player_id}` | Public | — | — | 200 |
| `POST /players` | Platform administrator | — | `PlayerCreate` | 201 |
| `PATCH /players/{player_id}` | Platform administrator | — | `PlayerUpdate` | 200 |
| `DELETE /players/{player_id}` | Platform administrator | — | — | 204 |

### Private scouting reports

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `GET /reports` | Signed-in owner | `player_id`, `page`, `page_size` | — | 200 |
| `POST /reports` | Signed-in owner | — | `ReportCreate` | 201 |
| `GET /reports/{report_id}` | Signed-in owner | — | — | 200 |
| `PUT /reports/{report_id}` | Signed-in owner | — | `ReportEdit` | 200 |
| `GET /reports/{report_id}/history` | Signed-in owner | `page`, `page_size` | — | 200 |

### Private watchlists

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `GET /watchlists` | Signed-in owner | `page`, `page_size` | — | 200 |
| `POST /watchlists` | Signed-in owner | — | `WatchlistValues` | 201 |
| `GET /watchlists/{watchlist_id}` | Signed-in owner | — | — | 200 |
| `PUT /watchlists/{watchlist_id}` | Signed-in owner | — | `WatchlistValues` | 200 |
| `DELETE /watchlists/{watchlist_id}` | Signed-in owner | — | — | 204 |
| `GET /watchlists/{watchlist_id}/players` | Signed-in owner | `page`, `page_size` | — | 200 |
| `POST /watchlists/{watchlist_id}/players` | Signed-in owner | — | `WatchlistPlayer` | 201 |
| `DELETE /watchlists/{watchlist_id}/players/{player_id}` | Signed-in owner | — | — | 204 |

### Seasons and transfers

| Method and route | Access | Query fields | Request body | Success |
| --- | --- | --- | --- | ---: |
| `GET /seasons` | Public | — | — | 200 |
| `POST /seasons` | Platform administrator | — | `SeasonCreate` | 201 |
| `GET /players/{player_id}/memberships` | Public | — | — | 200 |
| `POST /players/{player_id}/memberships` | Platform administrator | — | `MembershipCreate` | 201 |
| `POST /players/{player_id}/transfers` | Platform administrator | — | `TransferRequest` | 201 |
| `GET /players/history/search` | Public | `club_id`, `on_date`, `season_id`, `page`, `page_size` | — | 200 |

## Historical archive endpoints

These rate-limited public read endpoints return historical provider records under the /football-archive prefix. Provider identifiers are scoped to this release. Environments without the archive return HTTP 503.

| GET endpoint | Parameters and response |
|---|---|
| /catalogue | Release fingerprint, measured coverage, attribution and competitions. |
| /matches | Required competition ID and optional page. Includes up to 50 matches and a look-ahead row for paging. |
| /players | Required q parameter, 2–80 characters. Searches source names and aliases, capped at 40. |
| /players/{player_id}/seasons | Aggregated event counts per team and season. |
| /matches/{match_id}/events | Filter by group (shot, pass or all), team_id, player_id and page. Returns 250 rows, available sides and attribution. |

## Owner-private prospects

GET /prospects lists the signed-in scout’s prospects. Parameters are q, page and page_size. POST /prospects creates one. GET and PUT /prospects/{prospect_id} read or replace the profile. A different user receives 404 even if their platform role is administrator.

A profile has a name and optional observed position, club and age. Age requires its observation date. An optional catalogue_player_id must identify an existing profile and establishes an explicit link. The private prospect remains separate from the historical archive and application player catalogue.

POST /reports accepts exactly one player_id or prospect_id. A report’s subject is fixed. Each save stores a subject snapshot with that revision. Existing revisions created before this migration can lack identity. The report detail and history endpoints return subject_snapshot accordingly.
