"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, Clock3, Layers3 } from "lucide-react";
import { useResource } from "../../../components/use-resource";
import {
  EmptyState,
  ErrorState,
  Initials,
  Loading,
} from "../../../components/ui";
import { queryString, type Player } from "../../../lib/api";
import {
  displayDate,
  metricLabels,
  metricValue,
  statusText,
  type Metrics,
  type Provenance,
  type Score,
  type Season,
  type Trends,
} from "../../../lib/analytics";
import { FeatureEvent } from "../../../components/feature-event";
import { SavePlayer } from "../../../components/save-player";
import { TrendChart } from "../../../components/trend-chart";
interface Similar {
  data_status: string;
  peer_count?: number;
  similar: {
    player_id: number;
    name: string;
    similarity: number;
    minutes_played: number;
  }[];
  methodology?: string;
}
export default function PlayerProfile() {
  const { id } = useParams<{ id: string }>();
  const valid = /^[1-9]\d*$/.test(id);
  const player = useResource<Player>(valid ? `/players/${id}` : null),
    seasons = useResource<Season[]>("/seasons");
  const [season, setSeason] = useState(""),
    [source, setSource] = useState(""),
    [minMinutes, setMinMinutes] = useState(450),
    [metric, setMetric] = useState("goals_per_90"),
    [window, setWindow] = useState(5);
  useEffect(() => {
    if (!season && seasons.data?.length) setSeason(String(seasons.data[0].id));
  }, [seasons.data, season]);
  const selected = !!season && !!player.data,
    q = queryString({ season_id: season, data_source: source }),
    peerQ = queryString({
      season_id: season,
      data_source: source,
      min_minutes: minMinutes,
    });
  const metrics = useResource<Metrics>(
      selected ? `/analytics/players/${id}/metrics${q}` : null,
    ),
    provenance = useResource<Provenance>(
      player.data
        ? `/analytics/players/${id}/provenance${queryString({ season_id: season })}`
        : null,
    ),
    score = useResource<Score>(
      selected ? `/analytics/players/${id}/score${peerQ}` : null,
    ),
    similar = useResource<Similar>(
      selected ? `/analytics/players/${id}/similar${peerQ}` : null,
    ),
    trends = useResource<Trends>(
      selected
        ? `/analytics/players/${id}/trends${queryString({ season_id: season, data_source: source, metric, window })}`
        : null,
    );
  const sources = [
    ...new Set(
      provenance.data?.match_statistics.map((item) => item.source) || [],
    ),
  ];
  if (player.loading) return <Loading label="Opening player profile…" />;
  if (player.error)
    return <ErrorState message={player.error} retry={player.reload} />;
  if (!player.data)
    return (
      <EmptyState title="Player unavailable">
        Choose a valid player from the database.
      </EmptyState>
    );
  const p = player.data,
    m = metrics.data,
    s = score.data,
    t = trends.data;
  return (
    <>
      <FeatureEvent event="player_profile_viewed" />
      <Link className="text-link" href="/players">
        ← Player database
      </Link>
      <Link
        className="button secondary profile-compare-link"
        href={`/compare?players=${id}`}
      >
        Compare player <ArrowUpRight size={14} />
      </Link>
      <div className="profile-heading">
        <Initials name={p.name} />
        <div>
          <p className="eyebrow">THE PLAYER BEHIND THE NUMBERS</p>
          <h1>{p.name}</h1>
          <p className="lead">
            <Link
              href={
                p.club_id
                  ? `/clubs/${p.club_id}`
                  : `/clubs?name=${encodeURIComponent(p.club)}`
              }
              className="player-club-link"
            >
              {p.club} <ArrowUpRight size={12} />
            </Link>{" "}
            <span>·</span> <span className="position-badge">{p.position}</span>{" "}
            <span>·</span> {p.age} years
            {provenance.data?.player_record.age_as_of
              ? ` · as of ${displayDate(provenance.data.player_record.age_as_of)}`
              : ""}
          </p>
        </div>
      </div>
      <SavePlayer id={id} />
      <p className="profile-report-link">
        <Link className="text-link" href={`/reports/new?player=${id}`}>
          Write a scouting report for this player →
        </Link>
      </p>
      <div className="evidence-controls panel">
        <label>
          Season
          <select
            value={season}
            onChange={(e) => {
              setSeason(e.target.value);
              setSource("");
            }}
            aria-label="Profile season"
          >
            {!seasons.data?.length && (
              <option value="">No seasons recorded</option>
            )}
            {seasons.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Data source
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            aria-label="Profile data source"
          >
            <option value="">
              {sources.length > 1
                ? "All sources · select one for peers"
                : sources[0] || "No match source"}
            </option>
            {sources.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label>
          Peer minimum minutes
          <select
            value={minMinutes}
            onChange={(e) => setMinMinutes(Number(e.target.value))}
          >
            {[0, 90, 450, 900, 1800].map((n) => (
              <option key={n} value={n}>
                {n.toLocaleString("en-GB")} minutes
              </option>
            ))}
          </select>
        </label>
      </div>
      {seasons.error && (
        <ErrorState message={seasons.error} retry={seasons.reload} />
      )}
      {!seasons.loading && !season && (
        <EmptyState title="Season evidence is not available yet.">
          Player information and reported totals remain below. Import licensed
          match data to unlock season analytics.
        </EmptyState>
      )}
      <section aria-label="Season statistics">
        <div className="section-heading">
          <div>
            <span className="eyebrow">MATCH-DERIVED EVIDENCE</span>
            <h2>Season snapshot</h2>
          </div>
          {m && (
            <span className="text-link">
              <Clock3 size={13} />
              Updated {displayDate(m.updated_at)}
            </span>
          )}
        </div>
        {metrics.loading ? (
          <Loading label="Calculating season statistics…" />
        ) : metrics.error ? (
          <ErrorState message={metrics.error} retry={metrics.reload} />
        ) : (
          <div className="snapshot-grid">
            {[
              ["Minutes played", m?.totals.minutes_played],
              ["Appearances", m?.matches_recorded ? m.matches_played : null],
              ["Goals", m?.totals.goals],
              ["Assists", m?.totals.assists],
            ].map(([label, value]) => (
              <div className="stat-card" key={String(label)}>
                <span className="eyebrow">{label}</span>
                <strong>{metricValue(value as number | null)}</strong>
                <p>
                  {m?.matches_recorded
                    ? `${m.matches_recorded} finished match records`
                    : "No match records for this selection"}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
      <div className="profile-grid">
        <section className="panel">
          <div className="panel-heading">
            <h2>Performance rates</h2>
            <span className="position-badge">PER 90 / PERCENT</span>
          </div>
          <p className="field-help">
            Rates use recorded minutes. A dash means missing inputs or a zero
            denominator.
          </p>
          <div className="metric-list">
            {Object.entries(metricLabels).map(([key, label]) => (
              <div key={key} title={m?.definitions[key]}>
                <span>{label}</span>
                <strong>{metricValue(m?.metrics[key])}</strong>
              </div>
            ))}
          </div>
          <p className="field-help">
            {m?.data_sources.length
              ? `Source: ${m.data_sources.join(", ")}`
              : "No match statistics recorded."}
          </p>
        </section>
        <section className="panel score-panel">
          <div className="panel-heading">
            <h2>Scouting score</h2>
            <Layers3 size={18} />
          </div>
          {score.loading ? (
            <Loading label="Building score context…" />
          ) : score.error ? (
            <ErrorState message={score.error} retry={score.reload} />
          ) : s?.score != null ? (
            <>
              <div className="overall-score">
                <strong>{metricValue(s.score)}</strong>
                <span>
                  / 100<span>Statistical decision support</span>
                </span>
              </div>
              <p className="score-context">
                {s.position_group} · {s.cohort_size} complete peers ·{" "}
                {s.min_minutes}+ minutes
              </p>
              <div className="score-components">
                {s.components.map((row) => (
                  <div key={row.metric}>
                    <div>
                      <span>{metricLabels[row.metric]}</span>
                      <strong>
                        {metricValue(row.percentile)}
                        <small>th percentile</small>
                      </strong>
                    </div>
                    <progress
                      max="100"
                      value={row.percentile}
                      aria-label={`${metricLabels[row.metric]} percentile`}
                    />
                    <p>
                      {Math.round(row.weight * 100)}% weight ·{" "}
                      {metricValue(row.contribution)} score points
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="score-unavailable">
              <strong>—</strong>
              <p>{statusText(s?.data_status)}</p>
            </div>
          )}
          <div className="score-model">
            <strong>
              {s?.model
                ? `${s.model.name} · v${s.model.version}`
                : "No score criteria selected"}
            </strong>
            <p>
              {s?.model?.description ||
                "A score requires compatible season data and sufficient complete peers."}
            </p>
          </div>
          <details className="chart-data">
            <summary>How to interpret this score</summary>
            <p className="field-help">
              {s?.methodology ||
                "Scores combine configurable metric weights and peer percentiles."}
            </p>
            <ul className="limitation-list">
              {(
                s?.limitations || [
                  "Uncalibrated criteria. A score is not an objective measure of player quality.",
                ]
              ).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </details>
        </section>
      </div>
      <section className="panel trend-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">DEVELOPMENT OVER TIME</p>
            <h2>Performance trend</h2>
          </div>
        </div>
        <div className="evidence-controls inline-controls">
          <label>
            Metric
            <select value={metric} onChange={(e) => setMetric(e.target.value)}>
              {Object.entries(metricLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Rolling appearances
            <select
              value={window}
              onChange={(e) => setWindow(Number(e.target.value))}
            >
              {[3, 5, 10, 20].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        {trends.loading ? (
          <Loading label="Loading performance trend…" />
        ) : trends.error ? (
          <ErrorState message={trends.error} retry={trends.reload} />
        ) : t?.observations.length ? (
          <>
            <TrendChart data={t} label={metricLabels[metric]} />
            <div className="trend-comparison">
              {t.comparison?.recent != null ? (
                <>
                  <span>
                    Previous window{" "}
                    <strong>{metricValue(t.comparison.historical)}</strong>
                  </span>
                  <span>
                    Recent window{" "}
                    <strong>{metricValue(t.comparison.recent)}</strong>
                  </span>
                  <span>
                    Difference{" "}
                    <strong>{metricValue(t.comparison.absolute_change)}</strong>
                  </span>
                  <span>
                    {t.comparison.signal
                      ? `Exploratory ${t.comparison.signal} signal · p=${t.comparison.p_value}`
                      : "No supported statistical signal"}
                  </span>
                </>
              ) : (
                <p>{statusText(t.comparison?.data_status)}</p>
              )}
            </div>
            <p className="field-help">{t.methodology}</p>
            <p className="field-help">{t.limitations}</p>
            {t.season_comparisons.length > 1 && (
              <details className="chart-data">
                <summary>Season-by-season context</summary>
                {t.season_comparisons.map((row) => (
                  <p className="field-help" key={row.season_id}>
                    {row.season}: {metricValue(row.value)} · {row.appearances}{" "}
                    appearances · change {metricValue(row.change_from_previous)}
                  </p>
                ))}
              </details>
            )}
          </>
        ) : (
          <EmptyState title="No trend to show yet.">
            {statusText(t?.data_status)}
          </EmptyState>
        )}
      </section>
      <section className="panel similar-panel">
        <div className="panel-heading">
          <h2>Similar statistical profiles</h2>
        </div>
        {similar.loading ? (
          <Loading />
        ) : similar.error ? (
          <ErrorState message={similar.error} retry={similar.reload} />
        ) : similar.data?.similar.length ? (
          <>
            <div className="similar-grid">
              {similar.data.similar.map((row) => (
                <Link
                  href={`/players/${row.player_id}`}
                  className="similar-card"
                  key={row.player_id}
                >
                  <Initials name={row.name} />
                  <div>
                    <strong>{row.name}</strong>
                    <span>
                      {metricValue(row.similarity)} similarity ·{" "}
                      {row.minutes_played} minutes
                    </span>
                  </div>
                  <ArrowUpRight size={15} />
                </Link>
              ))}
            </div>
            <p className="field-help">
              {similar.data.methodology} Similarity describes the dataset, not
              overall player quality.
            </p>
          </>
        ) : (
          <p className="field-help">{statusText(similar.data?.data_status)}</p>
        )}
      </section>
      <div className="profile-grid">
        <section className="panel">
          <h2>Evidence & provenance</h2>
          {provenance.error ? (
            <ErrorState message={provenance.error} retry={provenance.reload} />
          ) : (
            <>
              <p className="field-help">
                Player record:{" "}
                {provenance.data?.player_record.source || "Not recorded"} ·
                imported{" "}
                {displayDate(provenance.data?.player_record.imported_at)}
              </p>
              <p className="field-help">
                Usage rights:{" "}
                {provenance.data?.player_record.rights_basis ||
                  "Not recorded. Confirm before redistribution."}
              </p>
              {provenance.data?.player_record.team_context && (
                <p className="field-help">
                  {provenance.data.player_record.team_context}
                </p>
              )}
              {provenance.data?.player_record.position_context && (
                <p className="field-help">
                  {provenance.data.player_record.position_context}
                </p>
              )}
              {provenance.data?.player_record.observation_window && (
                <p className="field-help">
                  {provenance.data.player_record.observation_window}
                </p>
              )}
              <Link className="text-link" href="/data-notes">
                Demonstration data & attribution →
              </Link>
              {provenance.data?.match_statistics.map((row, i) => (
                <div className="provenance-source" key={row.source + i}>
                  <strong>{row.source}</strong>
                  <p>
                    {row.records} finished match records · updated{" "}
                    {displayDate(row.last_updated_at)}
                  </p>
                  <p>Rights: {row.rights_basis || "Not recorded"}</p>
                </div>
              ))}
              <p className="field-help">{provenance.data?.note}</p>
            </>
          )}
        </section>
        <section className="panel">
          <h2>Reported player totals</h2>
          <p className="field-help">
            {provenance.data?.player_record.observation_window ||
              "Original reported values. Their observation period and completeness are unspecified."}{" "}
            Season analytics are calculated separately from match records.
          </p>
          <div className="metric-list">
            {[
              ["Goals", p.goals],
              ["Assists", p.assists],
              ["Minutes", p.minutes_played],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <span>{label}</span>
                <strong>{metricValue(Number(value))}</strong>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
