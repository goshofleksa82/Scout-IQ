# Security

ScoutIQ has rotating refresh sessions, Argon2id passwords, short-lived access tokens, backend ownership checks, rate limits and audit logging. Report private security concerns to the repository owner through an agreed private channel.

Earlier Git objects contain committed backend environment settings. The commercial development branch stopped tracking the environment file. Rotate live or reused values and assess prior distribution before publishing history. Keep local environment files, backups and test accounts outside release archives. The current software licence and any history cleanup are distinct matters.

The historical explorer is publicly readable wherever the API is exposed. Its queries use parameters, bound page size and PostgreSQL statement timeouts. Process organization-scoped data and media only with the later authorization and storage controls in place.

[Audit](PROJECT_AUDIT.md) · [Operational checklist](Scout%20IQ/docs/launch-checklist.md)
