# Deployment

For Windows local operation, follow [the app run guide](Scout%20IQ/README-RUN.md). Start PostgreSQL, the FastAPI API and the separate Vinext frontend. Run the verification workflow with a separate `scoutiq_test` database. The app still builds a Worker through the existing Sites integration.

Use the historical import CLI from the backend directory. Run `download` with an external `--raw-dir`. Set `FOOTBALL_STAGE_DATABASE_URL` to a local dedicated PostgreSQL database named `scoutiq_football_stage*` and run `stage --raw-dir PATH --receipt PATH`. Review the receipt before `promote` against the local `scoutiq` application database. The application needs read access to the archive schema and its tables and views. Regular application migrations still run separately.

Hosting selection remains deferred. The hosted API, backups, Worker-to-API authentication behavior, TLS, and CI on GitHub need verification before launch. [Infrastructure runbook](Scout%20IQ/deploy/OPERATIONS.md)
