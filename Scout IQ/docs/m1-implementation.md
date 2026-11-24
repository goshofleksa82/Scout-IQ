# ScoutIQ M1 implementation record

19 November 2026 · Local checkout · Approved milestone M1

ScoutIQ now rejects inconsistent CSV player statistics before inserting any football records. Account and analytics endpoints enforce shared request limits through PostgreSQL. The frontend runs on the updated Vinext Worker stack. The development database is at revision `20261119_0017`.

## CSV and match consistency

CSV and ordinary writes now use the same participation, minutes, event and final-score checks. The importer locks affected match rows by ID before checking source identities and computing each club’s existing and pending goals. Exact reimports are skipped. A final score can exceed credited player goals, including when an own goal has no individual scorer in the imported data. A rejected batch retains its diagnostic report and inserts zero football rows.

Tests send a goal for a 0–0 final score, submit two individually plausible player rows that together exceed the score, and reimport a mixture of old and new rows. Two concurrency tests hold a match lock while an ordinary statistics write or score change commits. In both cases the waiting import reads the committed state and rejects the conflicting row. Match status changes now take the same lock and reject scheduling a match that already has statistics.

## Request limits

| Action | Default quota | Window | Identity |
| --- | ---: | --- | --- |
| Login | 12 per submitted username, 48 per peer | 15 minutes | Both counters |
| Registration | 10 per submitted username, 40 per peer | 15 minutes | Both counters |
| Refresh | 120 per peer | 1 minute | Network peer |
| Analytics and club directory | 240 | 1 minute | Active authenticated account or anonymous network peer |

The analytics quota also covers the legacy player comparison, rankings, filter and sort endpoints. PostgreSQL provides the clock and atomic counters across processes. Counter transactions are independent from login and report transactions, so failed operations still count. Each limited request prunes up to 64 expired rows. Expiry takes effect at the window boundary even when cleanup runs later. Keys are HMAC digests. Responses carry HTTP 429 and `Retry-After` in seconds, which the existing Worker proxy forwards.

The four validated `RATE_LIMIT_*` settings are documented in `backend/.env.example`. The application reads the socket peer supplied by its ASGI server. The Worker strips client-supplied forwarding headers. The serving script defaults to the socket peer and permits explicitly configured trusted ingress addresses. On a shared proxy, anonymous users can share a quota until the operator configures a trusted ingress that supplies validated client addresses. IPv6 anonymous peers are grouped by /64. Health checks stay available independently.

Tests cover known and unknown login identities, rotating submitted names and spoofed forwarding headers, refresh and registration, private account versus anonymous analytics quotas, and exact expiry. Eight concurrent PostgreSQL sessions competing for three allowances receive exactly three successful reservations. Fixed windows permit a burst across adjacent windows. These controls protect application work and rely on the database being available.

## Dependency disposition

| Area | Before | M1 result |
| --- | --- | --- |
| npm production | Six affected packages, highest severity critical | Zero advisory findings from the final lockfile |
| npm including build and development tools | 33 affected packages, including two critical | Zero advisory findings from the final lockfile |
| Installed Python environment | PyPI version-specific advisories for pip 25.2 | Upgraded the checkout virtual environment to pip 26.3. All 41 installed distributions returned zero active PyPI advisories. `pip check` passed. |

Next.js compatibility is at 16.4.6, Vinext at 1.4.6, Vite at 8.3.8, React/DOM/RSC at 19.3.1 and Wrangler at 4.163.0. Next.js and the React server-components package were both updated. The original six production findings are covered by Next.js 16.4.6, sharp 0.35.5, Zod 4.6.7, fast-uri 3.1.9, source-map-js 1.2.3 and baseline-browser-mapping 2.11.38. The Zod 4 connector protocol explicitly validates a string-keyed arguments record. Two narrow overrides select patched fflate 0.7.5 for Satori and esbuild 0.25.12 for the Drizzle loader helper. The helper successfully transformed a TypeScript fixture and the connector accepted a valid record and rejected an array.

The portable dev launcher maps the existing `--hostname` option to Vite’s `--host`. Wrangler’s local configuration now defaults to the ignored project runtime directory. The dependency changes kept the FastAPI, PostgreSQL, React and Vinext architecture. CI configuration includes npm and Python advisory checks.

## Verification

| Executed check | Result |
| --- | --- |
| Full backend pytest regression on the isolated PostgreSQL test DB | **473 passed**, including 11 new M1 cases. One upstream TestClient deprecation warning. |
| Frontend test suite and TypeScript check | **30 passed** and typecheck passed |
| Fresh install in an empty local directory using `npm ci` | Passed with the updated lockfile |
| Full and production-only npm audits | Both exited successfully with zero reported findings |
| Local production Worker build | Passed |
| Worker serving and API integration | Landing, login, players, clubs and a player profile returned 200. Proxied readiness passed and player search reported 520 players. |
| Development startup | Existing launcher options served the same five page routes locally |
| Migration checks | Upgrade/drift checks and audit-trigger verification passed. The existing migration suite ran with the new head. |

Before applying the single additive migration, the project backup utility created a PostgreSQL archive and verified its checksum. The post-migration snapshot matched the pre-migration counts for players (520), clubs (24), matches (380), statistics (10,277), users, reports and audit records. All eight original player fields across all 520 records retained their checksum. Protected environment-file fingerprints also matched. The private backup stays outside the deliverable.

Verification covered local builds and HTTP responses. Hosted CI, Docker and an external deployment remain pending. Vinext emitted route-classification and source-map warnings. UI hydration and accessibility were outside this milestone’s automated HTTP checks. Source changes are in the local checkout. The parent Git checkout fails to resolve its worktree, so a commit remains pending.

M2 proposes owner-private profiles for unlisted prospects and a snapshot of player identity on each new report revision. It requires the product owner’s approval of the report-subject schema.
