# Putting ScoutIQ online for free

Reviewed 30 November 2026. Free tiers change often; recheck each provider's pricing page before launch.

## What costs nothing by design

Match studio (`/video`) and the tactical board (`/board`) run entirely in the browser. Video files are never uploaded, clip export uses the browser's own recorder (no FFmpeg, no server encoding), and projects are saved as JSON files plus a local autosave. They add zero hosting, storage or bandwidth cost no matter how much footage scouts analyse.

## Recommended zero-cost stack

| Layer | Option | Free-tier facts to plan around |
|---|---|---|
| Frontend (Vinext Worker build) | Keep the existing Sites deployment, or Cloudflare Workers free plan | The build already targets a Cloudflare Worker, so no code change is needed. |
| API (FastAPI) | Render free web service | Sleeps after ~15 min idle; the first request after that takes 30–60 s. Fine for a beta; tell testers. |
| Database (PostgreSQL) | Neon Free | No card required; 1 GB storage and 100 compute-hours per project per month; scales to zero after 5 min. Render's own free Postgres is time-limited, so use Neon. |
| Backups | `pg_dump` from your PC on a schedule, kept locally | Neon Free also offers instant restore within a short window. |

## The one real constraint: archive size

The Wyscout historical archive (3.25 M events) is likely near or above Neon's 1 GB free limit once indexes are counted. Options, cheapest first:

1. Launch with the app catalogue (players, clubs, reports, watchlists) on Neon, and keep the full event archive local for now.
2. Put the archive in a second Neon project (each project has its own free allowance) and point the archive routes at it.
3. Precompute per-player season files (shot maps, pass maps, heatmaps) as static JSON and serve them from the frontend host. This removes the archive from Postgres entirely.

Run `SELECT pg_size_pretty(pg_database_size(current_database()));` locally after a `VACUUM FULL` to see the real number before choosing.

## Before going public

- Rotate the JWT secret and database passwords. `backend/.env` exists in old Git history (see SECURITY.md); publish only the sanitized source.
- Set `ALLOWED_HOSTS` / `ALLOWED_ORIGINS` to the real domains, and keep `ENVIRONMENT=production`.
- Run `python ops/migrate.py` against Neon with the migration-owner URL, then `ops/create_admin.py`.
- Finish the privacy and terms pages listed in `deploy/PRIVACY-AND-TERMS-REQUIREMENTS.md`.
