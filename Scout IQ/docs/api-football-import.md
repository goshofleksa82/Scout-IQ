# Top-five leagues 2024/25–2026/27 from API-Football

ScoutIQ can load the Premier League, La Liga, Serie A, Bundesliga and Ligue 1
for 2024/25, 2025/26 and the current 2026/27 season (as played so far) into a
**separate** database, `scoutiq_2026`. The existing `scoutiq` database with the
England 2017/18 showcase is never modified.

## What you get

| Data | Source endpoint | Notes |
| --- | --- | --- |
| Clubs per league-season | `/teams` | Club country from the provider. |
| Fixtures and final scores | `/fixtures` | Postponed, cancelled, abandoned and awarded matches are omitted and listed. |
| Players, age, broad position, season totals | `/players` | Roles map Goalkeeper/Defender/Midfielder/Attacker → GK/CB/CM/FW. Specific roles (winger, full-back) are not provided, so the "wingers" ranking group stays empty. |
| Per-match player statistics | `/fixtures/players` | Minutes, goals, assists, shots, passes attempted/completed, tackles. Progressive passes/carries are not provided and stay missing. |

Every imported record carries the source `API-Football (api-sports.io)` and its
rights basis. The batch report in the database lists the definitions, coverage
per league-season, field adjustments and omitted records.

## Free plan pacing

The free plan allows 100 requests a day (10 a minute). The full load needs
roughly 4,700 requests, so it completes over about seven weeks:

1. **Week 1:** clubs, fixtures/results and player lists for all 15
   league-seasons. Club pages, league tables and player profiles work from
   here on.
2. **Following weeks:** per-match player statistics, current season first and
   newest matches first, so per-90 metrics, trends, rankings and similar-player
   search fill in for 2026/27 before older seasons.
3. **Ongoing:** current-season fixtures refresh daily and player lists weekly.

Some free plans restrict which seasons can be queried. The fetcher stops at
the first refusal and prints the provider's message, so you lose at most one
request. If that happens, a paid plan (Pro: 7,500 requests/day) runs the same
commands to completion in one day with `--max-requests 7400 --min-interval 0.3`.

## One-time setup

Add two lines to `Scout IQ/backend/.env` (never commit this file):

```
API_FOOTBALL_KEY=your-key-from-the-api-football-dashboard
API_FOOTBALL_DATABASE_URL=<same as DATABASE_URL, but ending in /scoutiq_2026>
```

The `scoutiq_2026` database has already been created and migrated on this
workstation. Elsewhere, create it, enable `btree_gist`, and run
`python ops/migrate.py` with `DATABASE_URL` pointing at it.

## Daily run

From `Scout IQ/backend`:

```powershell
& '..\.venv\Scripts\python.exe' ops\api_football_fetch.py
& '..\.venv\Scripts\python.exe' ops\api_football_build.py
& '..\.venv\Scripts\python.exe' ops\api_football_load.py
```

* `fetch` spends at most 95 requests, caches responses in `backend/data/api-football/`
  (git-ignored), and prints how many requests and days remain.
* `build` turns the cache into `backend/data/api-football-dataset.json` without
  any network access.
* `load` adds new records and updates changed ones (for example matches that
  have finished since the last run). Re-running it is safe.

Use `ops\api_football_fetch.py --plan-only` to see what is left without
spending requests.

## Viewing it

Run a second API instance against the new database, for example on port 8002
with `DATABASE_URL` set to the `scoutiq_2026` URL and
`ALLOWED_ORIGINS` including the frontend origin, then point the frontend's
`SCOUTIQ_API_ORIGIN` at it. Accounts are per database: create an administrator
in `scoutiq_2026` with `ops/create_admin.py` or register a viewer.

## Rights

API-Football data is licensed for use within your application while you hold
an account. Do not publish the cache, the built dataset or a public deployment
of this data without checking the provider's terms.
