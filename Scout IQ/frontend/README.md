# ScoutIQ frontend

React 19 + TypeScript, using Vinext routing and a Cloudflare Worker through Sites. The browser calls the same-origin `/api` proxy; FastAPI/PostgreSQL remain the authoritative backend. No football observations are bundled in this source.

Features: registration/login/account management, player search/filter/sort/pagination, player profiles with missing-data-aware metrics and charts, contextual comparisons, private watchlists and structured scouting reports, admin scoring/data-quality/audit controls, onboarding, optional usage preferences and structured beta feedback/triage.

Club intelligence adds `/clubs`, `/clubs/[id]` and `/clubs/compare`: country and
competition filters, recorded result summaries, cumulative points, home/away
splits, observed squad search/sorting, venue-filtered results, a derived competition
table and contextual two-to-four-club comparisons. A new landing experience uses
actual API counts, original typographic club graphics and animated pitch visuals.
Page entries, counters and card interactions respect reduced motion and a top-bar
pause control. There are 30 frontend tests plus typecheck/build verification.

## Local use

Install Node 22.13 or later, then `npm ci`. Copy `.dev.vars.example` to ignored `.dev.vars`; set `SCOUTIQ_API_ORIGIN` to the loopback FastAPI origin. Start FastAPI separately, then `npm run dev`. Use `npm run typecheck`, `npm test` and `npm run build` for verification. `npm start` previews the built Worker locally.

The production runtime variable is configured through Sites; local `.dev.vars` is never deployed. Missing backend configuration displays a staging setup notice and usable error states. Tokens stay in memory and HttpOnly cookies; only a non-secret logout-suppression marker uses sessionStorage.

## Hosting

`.openai/hosting.json` records the existing private Site identity. Preserve it and the Sites/Vite and Worker integration. Do not create another Site or change its audience to deploy. Use the Sites source helper to push the exact source and package/deploy the Worker archive. Provider-neutral backend operations and the deferred hosting setup are documented in `../deploy/OPERATIONS.md`.

The frontend Dockerfile runs a built Worker integration sandbox. Hosted frontend serving uses Sites. It needs no D1 or R2 because application data stays in PostgreSQL through FastAPI.
