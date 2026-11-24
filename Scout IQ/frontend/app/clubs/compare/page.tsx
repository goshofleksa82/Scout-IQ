"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Search, Plus, X, ArrowUpRight } from "lucide-react";
import { useResource } from "../../../components/use-resource";
import { useResources } from "../../../components/use-resources";
import { ClubBadge, FormChip } from "../../../components/club-ui";
import { ClubRateChart } from "../../../components/club-charts";
import {
  EmptyState,
  ErrorState,
  Loading,
  formatNumber,
} from "../../../components/ui";
import { queryString } from "../../../lib/api";
import type { Season } from "../../../lib/analytics";
import {
  clubIds,
  clubComparison,
  clubMetrics,
  type ClubDirectory,
  type ClubProfile,
} from "../../../lib/clubs";
function Compare() {
  const params = useSearchParams(),
    router = useRouter(),
    raw = params.toString(),
    ids = clubIds(params.get("clubs"));
  const [term, setTerm] = useState(""),
    [search, setSearch] = useState(""),
    [season, setSeason] = useState(params.get("season") || ""),
    [source, setSource] = useState(""),
    [navigating, setNavigating] = useState(false);
  useEffect(() => setNavigating(false), [raw]);
  const seasons = useResource<Season[]>("/seasons");
  useEffect(() => {
    if (!season && seasons.data?.length) setSeason(String(seasons.data[0].id));
  }, [season, seasons.data]);
  const directory = useResource<ClubDirectory>(
    "/club-directory" +
      queryString({ name: search, page_size: 8, sort_by: "matches" }),
  );
  const samples = useResources<ClubProfile>(
      season && ids.length
        ? ids.map(
            (id) =>
              `/analytics/clubs/${id}${queryString({ season_id: season, data_source: source })}`,
          )
        : null,
    ),
    data = samples.data || [],
    eligible = clubComparison(data);
  const sources = data.length
    ? data[0].available_sources.filter((s) =>
        data.every((p) => p.available_sources.includes(s)),
      )
    : [];
  function change(next: number[]) {
    if (navigating) return;
    setNavigating(true);
    router.push(
      "/clubs/compare" + queryString({ clubs: next.join(","), season }),
    );
  }
  return (
    <>
      <Link href="/clubs" className="text-link club-comparison-back">
        <ArrowLeft size={14} /> All clubs
      </Link>
      <div className="page-heading">
        <div>
          <p className="eyebrow">TWO CLUBS. A WIDER PERSPECTIVE.</p>
          <h1>
            Compare the collective<span className="heading-dot">.</span>
          </h1>
          <p className="lead">
            Put results, attacking output and squad evidence side by side.
          </p>
        </div>
        <span className="section-tag">2–4 CLUBS · SHARED CONTEXT</span>
      </div>
      <section className="panel club-compare-selector">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(term);
          }}
        >
          <label>
            <Search size={17} />
            <input
              aria-label="Find clubs to compare"
              placeholder="Find a club…"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
          </label>
          <button className="button secondary">Find clubs</button>
        </form>
        {directory.error ? (
          <ErrorState message={directory.error} retry={directory.reload} />
        ) : (
          <div className="club-compare-options">
            {directory.data?.clubs.map((c) => (
              <button
                key={c.id}
                disabled={ids.includes(c.id) || ids.length >= 4 || navigating}
                onClick={() => change([...ids, c.id])}
              >
                <ClubBadge name={c.name} />
                <span>
                  <strong>{c.name}</strong>
                  <small>{c.country || "Country unspecified"}</small>
                </span>
                <Plus size={14} />
              </button>
            ))}
          </div>
        )}
        <p className="field-help">
          Choose clubs from the same competition. Select one season and source
          for each comparison.
        </p>
      </section>
      <div className="club-selected-grid">
        {data.map((p) => (
          <article key={p.club.id}>
            <ClubBadge name={p.club.name} />
            <Link href={`/clubs/${p.club.id}`}>
              <h2>{p.club.name}</h2>
              <p>
                {p.club.country} · {p.summary.played} scored matches
              </p>
            </Link>
            <button
              aria-label={`Remove ${p.club.name}`}
              className="icon-button"
              disabled={navigating}
              onClick={() => change(ids.filter((id) => id !== p.club.id))}
            >
              <X size={16} />
            </button>
          </article>
        ))}
      </div>
      <div className="club-context-controls">
        <label>
          Season
          <select
            aria-label="Club comparison season"
            value={season}
            onChange={(e) => {
              setSeason(e.target.value);
              setSource("");
            }}
          >
            {seasons.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Shared source
          <select
            aria-label="Club comparison source"
            value={source || (sources.length === 1 ? sources[0] : "")}
            onChange={(e) => setSource(e.target.value)}
          >
            {sources.length !== 1 && (
              <option value="">Choose a shared source</option>
            )}
            {sources.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      {ids.length < 2 ? (
        <EmptyState title="The bigger picture starts with two clubs.">
          Add another club to compare recorded results, rates and recent form.
        </EmptyState>
      ) : samples.loading || navigating ? (
        <Loading label="Matching club evidence…" />
      ) : samples.error ? (
        <ErrorState message={samples.error} retry={samples.reload} />
      ) : (
        <>
          <div
            className={`comparison-context ${eligible.eligible ? "is-compatible" : ""}`}
          >
            <strong>
              {eligible.eligible
                ? "Comparable club evidence"
                : "A shared context is needed"}
            </strong>
            <p>{eligible.reason}</p>
          </div>
          {eligible.eligible && (
            <>
              <section className="panel club-comparison-table">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">THE EVIDENCE, SIDE BY SIDE</p>
                    <h2>Club performance.</h2>
                  </div>
                  <span className="position-badge">RECORDED FINAL SCORES</span>
                </div>
                <div
                  className="table-scroll"
                  role="region"
                  aria-label="Club comparison data"
                  tabIndex={0}
                >
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Metric</th>
                        {data.map((p) => (
                          <th key={p.club.id}>{p.club.name}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(
                        [
                          ["played", "Scored matches"],
                          ["points", "Recorded points"],
                          ["wins", "Wins"],
                          ["draws", "Draws"],
                          ["losses", "Losses"],
                          ["goals_for", "Goals scored"],
                          ["goals_against", "Goals conceded"],
                          ["goal_difference", "Goal difference"],
                          ...clubMetrics,
                        ] as const
                      ).map(([key, label]) => (
                        <tr key={key}>
                          <th>{label}</th>
                          {data.map((p) => (
                            <td key={p.club.id}>
                              <strong>
                                {formatNumber(
                                  p.summary[key as keyof typeof p.summary],
                                  [
                                    "points_per_game",
                                    "goals_per_game",
                                    "conceded_per_game",
                                  ].includes(key)
                                    ? 2
                                    : 0,
                                )}
                              </strong>
                            </td>
                          ))}
                        </tr>
                      ))}
                      <tr>
                        <th>Latest scored matches</th>
                        {data.map((p) => (
                          <td key={p.club.id}>
                            <div className="club-table-form">
                              {p.form.map((m) => (
                                <FormChip key={m.id} outcome={m.outcome} />
                              ))}
                            </div>
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <th>Player-stat / roster samples</th>
                        {data.map((p) => (
                          <td key={p.club.id}>
                            {formatNumber(p.coverage?.player_stat_records)} /{" "}
                            {formatNumber(p.coverage?.roster_records)}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="field-help">
                  Larger values are descriptive, not an overall quality ranking.
                  Goals conceded usually benefits from a lower value. Team final
                  scores and player action samples are different evidence.
                </p>
              </section>
              <section className="panel club-comparison-chart">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">BALANCE, NOT JUST OUTPUT</p>
                    <h2>At either end of the pitch.</h2>
                  </div>
                  <span className="position-badge">GOALS PER SCORED MATCH</span>
                </div>
                <ClubRateChart profiles={data} />
              </section>
              <div className="club-comparison-profiles">
                {data.map((p) => (
                  <Link
                    className="button secondary"
                    key={p.club.id}
                    href={`/clubs/${p.club.id}`}
                  >
                    Explore {p.club.name}
                    <ArrowUpRight size={14} />
                  </Link>
                ))}
              </div>
            </>
          )}
        </>
      )}
      <aside className="club-evidence-note">
        <span className="note-icon">i</span>
        <p>
          These are historical, source-specific samples. Points use three for a
          win and one for a draw, with no sanctions. Comparisons do not adjust
          for opposition, coaching, budgets, tactics or strength of schedule.
        </p>
      </aside>
    </>
  );
}
export default function ClubCompare() {
  return (
    <Suspense fallback={<Loading />}>
      <Compare />
    </Suspense>
  );
}
