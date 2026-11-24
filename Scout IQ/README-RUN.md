# ScoutIQ — run and verify

The engineering work for roadmap Steps 26–50 and the club-intelligence extension is implemented. Hosted staging and real-user beta activities remain pending; hosting selection is deferred. This checkout has a FastAPI/PostgreSQL backend and React/TypeScript frontend. See `deploy/OPERATIONS.md` for rollout and `deploy/BETA-LAUNCH.md` for the focused beta plan.

## Local development

Verified with Python 3.13, Node 22.20 and PostgreSQL 18. The existing Windows checkout is `C:\Scout-IQ\Scout IQ`. Its active Python environment is the root `.venv`, not `backend/.venv`. PostgreSQL runs on port **8000**; FastAPI uses **8001**, and the frontend **5173**.

For a new checkout, create a root Python virtual environment and install `backend/requirements-dev.txt`. Copy `backend/.env.example` to ignored `backend/.env`, set independent PostgreSQL application/test URLs and a random JWT signing secret. The test database must be named `scoutiq_test` and must be disposable. The application database must be separate. Provision the PostgreSQL `btree_gist` extension through the database owner where required.

Back up an existing database before upgrades. In the existing checkout, revision `20261124_0018` is already applied; do not reset or reseed it. In a new target, run `python ops/migrate.py` from `backend` with the migration-owner environment configured. Normal server startup does not migrate the database.

From `backend`, start the API:

```powershell
& '..\.venv\Scripts\python.exe' -m uvicorn main:app --no-proxy-headers --host 127.0.0.1 --port 8001
```

In `frontend`, run `npm ci` when dependencies are absent. Copy `.dev.vars.example` to ignored `.dev.vars`, using `SCOUTIQ_API_ORIGIN=http://127.0.0.1:8001`. Start the interface:

```powershell
npm.cmd run dev -- --hostname 127.0.0.1 --port 5173
```

Open `http://127.0.0.1:5173`. API documentation is at `http://127.0.0.1:8001/docs`; readiness is `/health/ready`. No administrator password is bundled. To create an administrator, run `python ops/create_admin.py --username YOUR_NAME --email YOUR_EMAIL` in the backend; the password is entered twice through a hidden terminal prompt. Existing users are never promoted by this command. Self-registration always creates a viewer. The existing workspace contains 520 players and 24 club records: the original five players and four club records are preserved, with 515 licensed historical players and 20 professional clubs appended. No user account was created by the import.

## Verification

From `backend`, run `..\.venv\Scripts\python.exe -m pytest -q`. The final regression result is **473 passed** against the isolated PostgreSQL test database. From `frontend`, run `npm run typecheck`, `npm test` and `npm run build`: **30 frontend tests pass**, and the Worker production build succeeds. Local browser checks cover desktop/mobile discovery, profiles, comparisons, authentication, private watchlists, report history, admin quality review, onboarding and beta feedback.

The CI workflow and both Dockerfiles are prepared. Docker is not installed on the verified workstation, so container execution has not been verified here. The Compose setup is a loopback integration sandbox, not hosted HTTPS staging.

## Licensed demonstration data

The existing workspace already includes the attributed England 2017–18 showcase: 515 licensed historical players, 20 professional clubs, 380 recorded final scores and 10,277 validated appearance samples. Ages are as of 13 May 2018; club labels are the last observed club in that season, not current contracts. The original five records remain unchanged. The optional World Cup 2018 showcase is also bundled for a separate empty demo target.

Open `/clubs` for discovery, `/clubs/13` for the existing Manchester City record, or select clubs through the interface. Club pages include overview, squad, results and derived league context. `/clubs/compare` supports two to four compatible clubs. Club IDs in a fresh database may differ; use discovery to find them. The new landing page uses actual API counts, animated pitch graphics, floating club cards and animated counters. Pause motion from the top bar; reduced-motion preferences are respected.

On a NEW migrated ScoutIQ database, explicitly run `python ops/load_club_demo.py --allow-append` from `backend` to append the verified club showcase. The trusted operator CLI does not require a fabricated account; optional `--actor ADMIN_NAME` attributes it to an existing administrator. It is atomic and idempotent, refuses conflicting existing entities and does not overwrite existing players. Do not rerun it as a destructive seed. The older `ops/load_demo.py` command is for a separate empty World Cup demo only. See `backend/demo/README.md` for attribution, source reproduction, omissions and both loaders.

## Before external beta

Choose a free hosting provider, execute container/hosted CI checks, configure HTTPS and isolated credentials, schedule backup/expiry jobs and alerts, and verify a hosted restore. Finalize operator identity/contact and privacy/terms requirements. Recruit actual testers and collect actual feedback; the empty trackers and invitation draft are preparation only. No external tester messages have been sent.

Publish only the sanitized source package or reviewed current files. The original parent Git history includes legacy local files and must not be pushed without a separate history/secrets review.
