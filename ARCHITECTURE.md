# Architecture

ScoutIQ uses a FastAPI modular monolith, PostgreSQL, SQLAlchemy, Alembic and a React/Vinext Worker. The Worker proxies a fixed allowlist of API paths over HTTP. Postgres is the application datastore and holds the historical archive in the separate `football_archive` schema.

Application tables and identifiers are managed by Alembic. The archive represents a versioned provider release, initialized by SQL within the import transaction. The release stores the file SHA-256 manifest, provider attribution and measured quality. Staging and promotion run the same transforms, with promotion conditioned on the matching staging receipt. This avoids equating provider identifiers or source facts with existing application records.

Archive routes read the provider tables and aggregates, and use the existing API rate limits. Existing user reports and lists retain owner authorization. Media, organizational isolation and combined catalogue identities need their own models and tests before integration.

[Original app architecture](Scout%20IQ/docs/architecture.md) · [API reference](API_DOCUMENTATION.md)
