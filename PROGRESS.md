# ScoutIQ progress

## 24 November 2026

### Repository audit and baseline

Created local branch `development/commercial-intelligence`. Commit `e6b01dc` put the current frontend source and discoverable CI workflow in the parent repository and removed tracked local configuration and 872 generated paths from the new tree. The backend environment file remains on disk. Its historical Git blobs remain a release risk. Read [the audit](PROJECT_AUDIT.md) and [security findings](SECURITY.md).

The baseline passed **473 backend tests**, **30 frontend tests** and TypeScript checking. Tests ran against the disposable PostgreSQL test database. The original PostgreSQL connection and TypeScript write-access failures cleared after repository and network access were granted.

### Historical ingestion and analytics

Downloaded or reverified nine source files, including seven pinned CC BY 4.0 Figshare files and two files from a pinned OpenFootball snapshot. Wyscout archive version 1 loads into a separate PostgreSQL schema. Staging and development results matched under the same fingerprint. Promotion followed a checked PostgreSQL backup and preserved the legacy catalogue data checksum. The existing 520 player records remain in the application catalogue. The historical archive has its own source IDs and contains only provider records.

| Measured data | Count |
|---|---:|
| Player profiles in pinned file | 3,603 |
| Teams | 142 |
| Competitions and seasons | 7 each |
| Wyscout matches | 1,941 |
| Wyscout events and distinct external event IDs | 3,251,294 each |
| OpenFootball fixture records | 380 |
| Lineup entries | 74,098 |
| Substitution entries | 11,097 |

The 3,603 source profiles differ from the brief’s approximate 4,299. There were 3,035 distinct attributed player IDs in the event stream and every attributed event ID linked to a player profile. The source left 226,038 events unattributed. The loader recorded 23 lineup entries without a matching player, six missing substitution lists and five out-of-range coordinate pairs. The five coordinate pairs became null without dropping their source events.

A player search and seasonal event totals, shot and pass maps, and page-specific event heatmaps are live in the local **Historical archive** workspace. The browser test changed to a pass map and loaded Lionel Messi's season totals. Physical movement metrics and inferred receiver networks require additional validated data.

### Local video and event tagging

**Video analysis** supports file playback, speed, keyboard seeking, fullscreen, event tags, customizable category names, notes, clip previews and timestamped lines, arrows, circles and rectangles. Project JSON can be reopened and manual tags exported to CSV. Verified project import, note editing, playback, clip bounds and adding a rectangle in the in-app browser using a generated 10-second WebM fixture. The scratch FFmpeg binary generated that test fixture and is not a ScoutIQ dependency.

The initial video workflow stores its project in the current browser tab until the scout saves the JSON. Exported projects contain tags and coordinates. They need the matching source file for playback. Server uploads, background clip encoding, multi-user media, frame-stepping and automatic tracking remain open. The code does not calculate physical speed or distance from video pixels.

### Verification and release status

- **477 backend tests** passed, including isolated imports, identical retry, rollback and missing-archive handling.
- **33 frontend tests** passed. TypeScript and the Vinext production build passed.
- Local Worker smoke tests exercised the actual archive API, event records, player search and season totals. The browser exercised both new workspaces.
- Hosted deployment and Docker execution remain open. The repository branch and data changes are local.

The phases still open or partial are listed in [task status](TASK_STATUS.md). Release and ownership documentation is indexed by [the roadmap](DEVELOPMENT_ROADMAP.md).

### Private prospects and report identity

Registered scouts can create, search and edit their own unlisted prospects. The optional catalogue association is explicit. Reports select one subject, and a composite foreign key prevents linking a private prospect across owners. Every new report revision captures that player’s name, position and club. Earlier revisions can have no saved identity.

Migration `20261124_0018` applied after a verified local backup. The development catalogue checksum and historical archive fingerprint match the pre-migration values. Schema drift and audit checks passed. The final backend suite passed **482 tests**, including snapshot retention, admin privacy, owner-constraint and input-validation checks. The frontend suite passed **33 tests**.

Post-fix TypeScript checking and the production Worker build passed. A browser smoke test using an isolated test account created an unlisted player, saved a report, renamed the player and saved a second report revision. Opening revision one showed the original name. The test schema was removed after preview.

## 30 November 2026

### Match studio (video workspace v2)

`/video` is now a full coding and presentation workspace, all in the browser at zero running cost:

- **Code window** with per-code hotkeys, lead/lag clip windows, home/away side and success/fail outcome (keys H/A and S/X). Tagging no longer pauses playback unless chosen, so a match can be coded live.
- **Transport**: J/K/L, frame stepping (`,` `.`) at a chosen FPS, previous/next tag (`[` `]`), speed 0.1×–4×, fullscreen; `?` lists every shortcut.
- **Multi-lane timeline** with zoom up to 32×, clip bars per code, click-to-scrub and click-to-select.
- **Telestration**: arrow, line, dashed run, freehand, circle, rectangle, spotlight (darkens the rest of the frame), zone, text, distance; any colour and four weights; undo/redo. Drawings now show in fullscreen and hold on screen for a configurable time during playback.
- **Pitch calibration** per frame from 4+ standard landmarks (planar homography, RMS error reported with 5+ points). Calibrated frames give distances in metres and let a scout click a player on video to place the event on the 2D pitch.
- **Clips & playlists**: filter by code/team/outcome/text, play back-to-back, present fullscreen, save named playlists.
- **Video export with burned-in drawings and captions** through canvas + MediaRecorder (WebM, or MP4 on Safari). No FFmpeg or server needed, so the FFmpeg licensing question in TRACKING_EVALUATION.md does not apply to this path.
- **Match report**: per-code counts by team with success rates, player table, event map with pass/run targets, thirds split; print or save as PDF.
- **Data**: project format v2 (v1 files open and migrate automatically), local autosave with restore prompt, CSV import and richer CSV export.

### Tactical board

New `/board`: both teams with seven formations, drag players and ball, pass/run/dribble arrows, multi-step plays with eased animation, movement trails showing metres run between steps, fullscreen presentation, PNG export and JSON save/open with autosave.

### Verification

Frontend unit tests extended from 3 to 15 for the video and board modules (migration, hotkeys, clip bounds, filtering, summaries, homography recovery, landmarks, CSV round-trip and error reporting, formations, interpolation). Both new pages pass strict TypeScript checking. Not yet exercised in a browser: run `npm run typecheck`, `npm test`, `npm run build`, then try `/video` with a real match file and `/board`.

Hosting plan: [FREE_HOSTING.md](FREE_HOSTING.md).
