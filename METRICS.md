# Football metric definitions and evidence limits

Reviewed 24 November 2026. This reference describes the existing ScoutIQ aggregate service and the event fields available to new analytics. The release progress register records which event calculations have shipped.

## Time, identity and coordinates

An event belongs to a provider release, match, period, team and provider player ID. Keep the event ID and period-relative seconds. An unidentified actor can contribute to a team event total but cannot contribute to a named player total. Treat penalty shoot-outs separately from regulation and extra time. A match score is its own source field. Summing goals credited to individual players can omit own goals. [Event records and collection methods](https://doi.org/10.1038/s41597-019-0247-7)

Event positions use percentages of pitch length and width. Increasing x points towards the acting team's attacking goal and increasing y points to its right. Plot the first position as the origin. Require a second valid position for an endpoint. Normalize to 0–1 by dividing by 100. A genuine zero is valid. Missing coordinates produce a coverage count. Rotating both axes for the opposition gives a single team's attacking frame for a combined map. These points describe on-ball events and cannot supply player running distances. [Coordinate specification](https://doi.org/10.1038/s41597-019-0247-7)

## Event definitions

Use the historical release dictionaries that go with the imported event file. Tests for these mappings should include set pieces, mixed tags, missing coordinates, unknown actors and duplicate IDs. A row contributes at most once to a particular metric. [Event dictionary](https://doi.org/10.6084/m9.figshare.11743836.v1), [tag dictionary](https://doi.org/10.6084/m9.figshare.11743818.v1)

| Metric | Eligible event and calculation | Interpretation |
| --- | --- | --- |
| Shots | Event 10 or set-piece shot subevent 33 or 35. Exclude shoot-outs. | Specify whether open play, direct free kicks and penalties are pooled. |
| Goals and assists | A scoring shot carries 101 without own-goal tag 102. Assist credit uses tag 301. | Keep separately credited own goals and recorded match results. Separate goals per shot from shot accuracy. |
| Tagged shot accuracy | Among shots with an explicit accuracy outcome, 100 × shots tagged 1801 / shots with exactly one of 1801 or 1802. | Report denominator, total shots and unknown/conflicting outcomes. Label as a provider-tagged accuracy rate. |
| Pass completion | Ordinary pass event 8, including crosses. Classify accurate 1801 and inaccurate 1802. | If completeness is verified, 100 × completions / attempts. For incomplete outcome coverage show known-outcome rate separately or withhold the full-attempt rate. |
| Key passes | Distinct qualifying pass events with tag 302. Publish any included set-piece subtypes. | Through-ball tag 901 alone does not establish a key pass. |
| Take-ons | Ground attacking duel subevent 11 with 503 or 504. Count a tagged win using 703. | Explicitly label this a tagged take-on subset. Report win/loss/neutral/unknown outcomes separately. |
| Tackling | Count tag 1601 as a sliding tackle. | This label covers a subset of all tackles. Wider tackle totals need supporting evidence. |
| Interceptions | Distinct actor events with tag 1401. | One pass with this tag can legitimately contribute to both metrics. |
| Duels | Event 1. Aerial sample is subevent 10. Report 701 lost, 702 neutral and 703 won. | The participant's event is the counting unit. Two participants may have separate records describing one contest. |
| Recoveries | Historical tag and event dictionaries supply interception and loose-ball duel evidence. | A general recovery total needs a separately documented possession reconstruction or an explicit provider field. |
| Progressive passing | A possible ScoutIQ-specific definition is a completed pass ending at least 10 normalized x-points farther upfield than its origin. | Label the threshold and both valid endpoint coordinates. This proposed percentage-of-pitch method differs from Wyscout's distance-to-goal definition. [Wyscout glossary](https://dataglossary.wyscout.com/progressive_pass/) |
| Shot, pass and heat maps | Plot shot origins and pass segments. Count event origins in fixed, labeled bins for an event heatmap. | State filters, axis direction and number of mapped versus eligible events. Heat intensity describes event density. |
| Passing networks | A player-to-player edge needs a known passer and receiver. | Historical public events identify the actor. Any next-touch receiver inference needs a named method, possession/period boundaries, coverage and validation before display. |
| Expected goals | Accept authorized model output with recorded version, training data, held-out calibration and evaluation. | Withhold xG when these inputs are unavailable. Neither location nor shot accuracy is an xG estimate. |

## Aggregate analytics already present at audit

The existing England showcase counts accurate passes divided by all source pass events and reconstructs minutes from lineups, substitutions and dismissals. Its loader documents omitted appearance-stat rows and caps credited England regulation minutes at 90. Preserve its methodology/version when exposing new classified-outcome metrics. In particular, do not silently pool calculated values with a different set-piece or minutes policy.

| API measure | Calculation and eligibility |
| --- | --- |
| Per 90 | Sum the eligible count, multiply by 90, then divide by summed positive recorded minutes. Existing count types include goals, assists, goal contributions, shots, tackles and completed passes. Progressive actions require both recorded progressive passes and carries from compatible data. |
| Completion and conversion | Completed passes / attempted passes × 100 and goals / shots × 100. Zero denominator or incomplete required aggregate inputs yields unavailable. |
| Peer percentile | Order complete metric values within the selected source, season and position cohort after the minutes cutoff. If there are n players, percentile = 100 × (number below + (number tied − 1)/2) / (n − 1). Singleton percentile is unavailable. Default peer workload is 450 minutes. |
| Similarity | Standardize complete metrics using cohort population mean and standard deviation. Constant metrics contribute zero distance. Similarity = 100 / (1 + root-mean-square standardized distance). Report the feature list and cohort fingerprint. |
| Scouting score | Configured weighted mean of position-specific peer percentiles, conditional on eligible minutes, enough complete peers and a versioned model. Retain weights and component contributions. |
| Form and trends | Chronological positive-minute appearances from one source. Aggregate underlying counts and denominators across each window. The default window is five and the default minimum is three appearances or the smaller window size. Comparing two adjacent windows needs two windows of evidence. Exploratory permutation signals require at least five appearances per window and complete per-match values. |

Display source, season, competition coverage, role, minutes, cohort size and metric coverage beside comparisons. The earlier aggregate API's season and source filters do not by themselves enforce competition-level isolation. Apply the same eligibility rules to target and peers before exposing a competition-specific percentile. Report differences by context and draw no calibrated potential probability from a percentile, similarity score or scout rating.
