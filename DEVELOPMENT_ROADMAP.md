# ScoutIQ commercial development roadmap

The development branch is `development/commercial-intelligence`. [Progress](PROGRESS.md) records executed checks and commits. [Task status](TASK_STATUS.md) maps the brief by phase.

| Phase | Work and acceptance criteria |
|---|---|
| 0. Audit | Verify source, Git, migrations, endpoints and dependencies. Run isolated tests. Restore frontend source and CI to runnable paths. Record source history risks. |
| 1–2. Database and sources | Keep live app IDs separate from provider IDs. Import a versioned, attributed fixture and event archive into PostgreSQL. Validate raw checksums, constraints, coverage, failed transaction rollback and identical retry. Promote only a matched staging receipt. |
| 3. Analytics | Expose licensed match events and player-season totals. Add competition, match, event and team filters, plots and matching numeric tables. Expand advanced metrics only with a definition, coverage and validation fixture. |
| 4–5. Video and tagging | Build a local analyst workflow first, including file playback, clip boundaries and user timestamps. Validate allowed formats, storage limits, authorization and rights before server ingestion or export. Add clip jobs and custom tag templates as distinct work. |
| 6–7. Tactical tools and tracking | Save timed drawings and manual track keyframes, retaining normalized coordinates. Require calibrated pitch and clock before physical measurements. Evaluate detection and track IDs against licensed labelled data. |
| 8. Recruitment | Add private prospects and report revision identity, followed by improved assessments, PDF, candidate stages, assignments and evidence attachments. |
| 9. Workspaces | Preserve Vinext UI and progressively add navigation and accessible controls as actual workspace features become available. |
| 10. SaaS | Add organization boundaries with two-tenant API tests. Validate quotas, invites and deletion before a customer pilot. Keep subscriptions configurable. |
| 11. Due diligence | Maintain dependency and dataset rights, licensing, architecture, security and reproduction records. Review Git history hygiene separately from existing MIT grants. |
| 12. Release | Verify PostgreSQL migrations, tests, Worker build, Docker, performance, local workflow and restore. Hosted rollout depends on the operator's hosting decision. |

For the earlier approved personal workspace milestones, see [the recruitment roadmap](Scout%20IQ/docs/development-roadmap.md).
