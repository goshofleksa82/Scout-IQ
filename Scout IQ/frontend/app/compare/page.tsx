"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Search, X } from "lucide-react";
import { useResource } from "../../components/use-resource";
import { useResources } from "../../components/use-resources";
import { EmptyState, ErrorState, Initials, Loading } from "../../components/ui";
import { queryString, type Player, type PlayerPage } from "../../lib/api";
import {
  displayDate,
  metricLabels,
  metricValue,
  positionMetrics,
  type Metrics,
  type Season,
} from "../../lib/analytics";
import {
  comparisonEligibility,
  radarRows,
  selectedPlayers,
} from "../../lib/comparison";
import {
  ComparisonRadar,
  comparisonColors,
} from "../../components/comparison-radar";
import { FeatureEvent } from "../../components/feature-event";
interface Ranking {
  metric: string;
  data_status: string;
  peer_count: number;
  rankings: {
    player_id: number;
    value: number;
    rank: number;
    percentile: number | null;
  }[];
}
function Comparison() {
  const params = useSearchParams(),
    router = useRouter(),
    ids = selectedPlayers(params.get("players"));
  const [term, setTerm] = useState(""),
    [search, setSearch] = useState(""),
    [season, setSeason] = useState(""),
    [source, setSource] = useState(""),
    [minMinutes, setMinMinutes] = useState(450),
    [navigating, setNavigating] = useState(false);
  useEffect(() => setNavigating(false), [params.toString()]);
  const seasons = useResource<Season[]>("/seasons");
  useEffect(() => {
    if (!season && seasons.data?.length) setSeason(String(seasons.data[0].id));
  }, [season, seasons.data]);
  const results = useResource<PlayerPage>(
      `/players/search${queryString({ name: search, page_size: 10, sort_by: "name" })}`,
    ),
    players = useResources<Player>(
      ids.length ? ids.map((id) => `/players/${id}`) : null,
    ),
    samples = useResources<Metrics>(
      ids.length && season
        ? ids.map(
            (id) =>
              `/analytics/players/${id}/metrics${queryString({ season_id: season, data_source: source })}`,
          )
        : null,
    );
  const eligibility = comparisonEligibility(
      players.data || [],
      samples.data || [],
      minMinutes,
    ),
    features = positionMetrics[eligibility.group || ""] || [];
  const rankings = useResources<Ranking>(
    eligibility.eligible
      ? features.map(
          (metric) =>
            `/analytics/rankings${queryString({ season_id: season, data_source: eligibility.source, position_group: eligibility.group, min_minutes: minMinutes, metric })}`,
        )
      : null,
  );
  const percentiles = Object.fromEntries(
    (rankings.data || []).map((r) => [
      r.metric,
      ids.map(
        (id) =>
          r.rankings.find((row) => row.player_id === id)?.percentile ?? null,
      ),
    ]),
  );
  const radar = radarRows(features, percentiles);
  const sources = [
    ...new Set(samples.data?.flatMap((s) => s.data_sources) || []),
  ];
  const select = (id: number) => {
    if (navigating || ids.includes(id) || ids.length >= 4) return;
    setNavigating(true);
    router.push(`/compare?players=${[...ids, id].join(",")}`);
  };
  const remove = (id: number) => {
    setNavigating(true);
    router.push(
      `/compare${queryString({ players: ids.filter((i) => i !== id).join(",") })}`,
    );
  };
  return (
    <>
      <FeatureEvent event="comparison_opened" />
      <div className="page-heading">
        <div>
          <p className="eyebrow">SIDE BY SIDE. IN CONTEXT.</p>
          <h1>Compare players</h1>
          <p className="lead">
            Explore the statistical differences behind your scouting choices.
          </p>
        </div>
        <span className="section-tag">{ids.length} / 4 selected</span>
      </div>
      <section className="panel comparison-selector">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(term.trim());
          }}
        >
          <label className="sr-only" htmlFor="comparison-search">
            Find players to compare
          </label>
          <div className="search-row">
            <input
              id="comparison-search"
              value={term}
              maxLength={100}
              placeholder="Find a player to compare…"
              onChange={(e) => setTerm(e.target.value)}
            />
            <button className="button">
              <Search size={14} />
              Find players
            </button>
          </div>
        </form>
        {results.loading ? (
          <Loading />
        ) : results.error ? (
          <ErrorState message={results.error} retry={results.reload} />
        ) : (
          <div className="comparison-options">
            {results.data?.players.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={navigating || ids.includes(p.id) || ids.length >= 4}
                onClick={() => select(p.id)}
              >
                <Plus size={12} />
                <span>
                  {p.name}
                  <small>
                    {p.position} · {p.club}
                  </small>
                </span>
              </button>
            ))}
            {results.data?.players.length === 0 && (
              <p className="field-help">
                No matching players. Try another name.
              </p>
            )}
          </div>
        )}
        <p className="field-help">
          Select two to four players. Search by name to find another player.
        </p>
      </section>
      {players.loading ? (
        <Loading label="Opening selected players…" />
      ) : players.error ? (
        <ErrorState message={players.error} retry={players.reload} />
      ) : (
        <div className="selected-player-grid">
          {players.data?.map((p, i) => (
            <div
              className="selected-player"
              key={p.id}
              style={{ borderTopColor: comparisonColors[i] }}
            >
              <Initials name={p.name} />
              <Link href={`/players/${p.id}`}>
                <strong>{p.name}</strong>
                <span>
                  {p.position} · {p.club}
                </span>
              </Link>
              <button
                className="icon-button"
                aria-label={`Remove ${p.name}`}
                disabled={navigating}
                onClick={() => remove(p.id)}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="evidence-controls panel">
        <label>
          Season
          <select
            aria-label="Comparison season"
            value={season}
            onChange={(e) => {
              setSeason(e.target.value);
              setSource("");
            }}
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
          Source
          <select
            aria-label="Comparison source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          >
            <option value="">
              {sources.length === 1 ? sources[0] : "Select shared source"}
            </option>
            {sources.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Minimum minutes
          <select
            value={minMinutes}
            onChange={(e) => setMinMinutes(Number(e.target.value))}
          >
            {[0, 90, 450, 900, 1800].map((n) => (
              <option value={n} key={n}>
                {n.toLocaleString("en-GB")} minutes
              </option>
            ))}
          </select>
        </label>
      </div>
      {seasons.error && (
        <ErrorState message={seasons.error} retry={seasons.reload} />
      )}
      {ids.length < 2 ? (
        <EmptyState title="Build your comparison.">
          Choose at least two players to see their season metrics side by side.
        </EmptyState>
      ) : samples.loading ? (
        <Loading label="Matching season evidence…" />
      ) : samples.error ? (
        <ErrorState message={samples.error} retry={samples.reload} />
      ) : (
        <>
          <div
            className={`comparison-context ${eligibility.eligible ? "is-compatible" : ""}`}
          >
            <strong>
              {eligibility.eligible
                ? "Comparable evidence"
                : "Peer comparison unavailable"}
            </strong>
            <p>{eligibility.reason}</p>
          </div>
          <section className="panel comparison-metrics">
            <h2>Season metrics</h2>
            <p className="field-help">
              Dashes preserve missing data. Percentiles compare each player with
              all eligible peers, rather than only the selected players. Larger
              values are descriptive and do not always imply a better tactical
              fit.
            </p>
            <div
              className="table-scroll"
              role="region"
              aria-label="Player comparison table"
              tabIndex={0}
            >
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Metric</th>
                    {players.data?.map((p) => (
                      <th key={p.id}>{p.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>Recorded minutes</th>
                    {samples.data?.map((s, i) => (
                      <td key={ids[i]}>
                        {metricValue(s.totals.minutes_played)}
                      </td>
                    ))}
                  </tr>
                  {Object.entries(metricLabels).map(([key, label]) => (
                    <tr key={key}>
                      <th>{label}</th>
                      {samples.data?.map((s, i) => {
                        const r = rankings.data?.find(
                            (row) => row.metric === key,
                          ),
                          p = r?.rankings.find(
                            (row) => row.player_id === ids[i],
                          );
                        return (
                          <td key={ids[i]}>
                            <strong>{metricValue(s.metrics[key])}</strong>
                            {eligibility.eligible && p?.percentile != null && (
                              <small>
                                {metricValue(p.percentile)}th percentile · #
                                {p.rank} / {r?.peer_count}
                              </small>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr>
                    <th>Last statistics update</th>
                    {samples.data?.map((s, i) => (
                      <td key={ids[i]}>{displayDate(s.updated_at)}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel comparison-chart">
            <div className="panel-heading">
              <h2>Peer percentile profile</h2>
              <span className="position-badge">0–100 EACH AXIS</span>
            </div>
            {rankings.loading ? (
              <Loading label="Calculating peer percentiles…" />
            ) : rankings.error ? (
              <ErrorState message={rankings.error} retry={rankings.reload} />
            ) : eligibility.eligible && radar.length >= 3 ? (
              <>
                <ComparisonRadar
                  rows={radar}
                  names={players.data?.map((p) => p.name) || []}
                />
                <p className="field-help">
                  Only axes with observed percentiles for every selected player
                  are shown.{" "}
                  {features.length - radar.length > 0
                    ? `${features.length - radar.length} incomplete axes were omitted.`
                    : ""}{" "}
                  Ties share mean-rank percentiles. A singleton has no
                  percentile.
                </p>
              </>
            ) : (
              <EmptyState title="More compatible evidence is needed.">
                {eligibility.eligible
                  ? "At least three complete percentile axes are required. Missing values are never drawn as zero."
                  : eligibility.reason}
              </EmptyState>
            )}
          </section>
          {eligibility.eligible && samples.data && (
            <section className="panel comparison-gaps">
              <h2>Descriptive differences</h2>
              <p className="field-help">
                Largest minus smallest recorded rate among the selected players.
                These gaps have no significance or causal interpretation.
              </p>
              <div className="gap-grid">
                {features.map((key) => {
                  const values = samples.data!.map((s) => s.metrics[key]);
                  if (values.some((v) => v == null)) return null;
                  const range =
                    Math.max(...(values as number[])) -
                    Math.min(...(values as number[]));
                  return (
                    <div key={key}>
                      <span>{metricLabels[key]}</span>
                      <strong>{metricValue(range)}</strong>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}
export default function Compare() {
  return (
    <Suspense fallback={<Loading />}>
      <Comparison />
    </Suspense>
  );
}
