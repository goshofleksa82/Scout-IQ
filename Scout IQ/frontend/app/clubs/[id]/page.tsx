"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowRight,
  Shield,
  Target,
  Users,
  Search,
} from "lucide-react";
import { useResource } from "../../../components/use-resource";
import {
  ClubBadge,
  ClubStat,
  FormChip,
  ResultSplit,
} from "../../../components/club-ui";
import { ClubPointsChart } from "../../../components/club-charts";
import {
  EmptyState,
  ErrorState,
  Loading,
  formatNumber,
} from "../../../components/ui";
import { queryString } from "../../../lib/api";
import { displayDate, type Season } from "../../../lib/analytics";
import type { ClubProfile, ClubTable } from "../../../lib/clubs";
export default function Club({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params),
    [season, setSeason] = useState(""),
    [source, setSource] = useState(""),
    [tab, setTab] = useState("Overview"),
    [squadSearch, setSquadSearch] = useState(""),
    [squadSort, setSquadSort] = useState("minutes_played"),
    [venue, setVenue] = useState("all");
  const seasons = useResource<Season[]>("/seasons");
  useEffect(() => {
    if (!season && seasons.data?.length) setSeason(String(seasons.data[0].id));
  }, [season, seasons.data]);
  const resource = useResource<ClubProfile>(
      season
        ? `/analytics/clubs/${id}${queryString({ season_id: season, data_source: source })}`
        : null,
    ),
    data = resource.data;
  const table = useResource<ClubTable>(
    data?.club.competition_id && season && data.status !== "source_required"
      ? `/analytics/competitions/${data.club.competition_id}/table${queryString({ season_id: season, data_source: source || data.data_source })}`
      : null,
  );
  useEffect(() => {
    setSource("");
    setTab("Overview");
    setSquadSearch("");
  }, [id]);
  const summary = data?.summary,
    players = [...(data?.squad || [])]
      .filter((p) => p.name.toLowerCase().includes(squadSearch.toLowerCase()))
      .sort(
        (a, b) =>
          Number(b[squadSort as "minutes_played"]) -
            Number(a[squadSort as "minutes_played"]) ||
          a.name.localeCompare(b.name),
      ),
    results = [...(data?.matches || [])]
      .reverse()
      .filter((m) => venue === "all" || m.venue === venue);
  return (
    <>
      <div className="club-back-row">
        <Link href="/clubs" className="text-link">
          <ArrowLeft size={14} /> All clubs
        </Link>
        <Link
          href={`/clubs/compare?clubs=${id}${season ? "&season=" + season : ""}`}
          className="button secondary"
        >
          Compare club <ArrowUpRight size={15} />
        </Link>
      </div>
      {resource.error ? (
        <ErrorState message={resource.error} retry={resource.reload} />
      ) : !data ? (
        <Loading label="Opening club intelligence…" />
      ) : (
        <>
          <section
            className="club-profile-hero"
            style={{ "--club-hue": 150 } as React.CSSProperties}
          >
            <div className="club-hero-orbits" aria-hidden="true" />
            <ClubBadge name={data.club.name} large />
            <div className="club-profile-identity">
              <p className="eyebrow">THE COLLECTIVE BEHIND THE PERFORMANCE</p>
              <h1>{data.club.name}</h1>
              <p>
                {data.club.country || "Country unspecified"} <span>·</span>{" "}
                {data.club.competition || "Competition unspecified"}
              </p>
              <span className="club-historical-tag">
                {data.season || "Choose a season"} · historical evidence
              </span>
            </div>
            <div className="club-hero-form">
              <span className="eyebrow">LATEST SCORED MATCHES</span>
              <div>
                {data.form.length ? (
                  data.form.map((m) => (
                    <FormChip key={m.id} outcome={m.outcome} />
                  ))
                ) : (
                  <span>No recorded form</span>
                )}
              </div>
              <small>Oldest → latest</small>
            </div>
          </section>
          <div className="club-context-controls">
            <label>
              Season
              <select
                aria-label="Club season"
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
              Evidence source
              <select
                aria-label="Club data source"
                value={source || data.data_source || ""}
                onChange={(e) => setSource(e.target.value)}
              >
                {!data.data_source && <option value="">Select a source</option>}
                {data.available_sources.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <span className="club-source-status">
              <span className="status-dot" />
              {data.coverage?.scored_matches ?? 0} scored /{" "}
              {data.coverage?.finished_matches ?? 0} finished matches
            </span>
          </div>
          <nav className="club-tabs" aria-label="Club analysis views">
            {["Overview", "Squad", "Results", "League context"].map((name) => (
              <button
                key={name}
                aria-current={tab === name ? "page" : undefined}
                className={tab === name ? "is-active" : ""}
                onClick={() => setTab(name)}
              >
                {name}
                {name === "Squad" && <span>{data.squad.length}</span>}
              </button>
            ))}
          </nav>
          {data.status === "source_required" ? (
            <EmptyState title="One source. A clearer picture.">
              Choose an evidence source to avoid mixing provider records.
            </EmptyState>
          ) : (
            <>
              <div className="club-stat-grid">
                <ClubStat
                  label="RECORDED POINTS"
                  value={summary?.points}
                  note={`${summary?.played || 0} scored matches`}
                />
                <ClubStat
                  label="GOALS SCORED"
                  value={summary?.goals_for}
                  note={`${formatNumber(summary?.goals_per_game, 2)} per scored match`}
                />
                <ClubStat
                  label="GOALS CONCEDED"
                  value={summary?.goals_against}
                  note={`${formatNumber(summary?.conceded_per_game, 2)} per scored match`}
                />
                <ClubStat
                  label="POINTS / MATCH"
                  value={summary?.points_per_game}
                  digits={2}
                  note="Derived from recorded scores"
                />
              </div>
              {data.status === "no_results" && (
                <EmptyState title="The club record is ready for evidence.">
                  Recorded final scores will unlock form, result trends and
                  league context. Missing scores remain unknown.
                </EmptyState>
              )}
              {tab === "Overview" && (
                <>
                  <div className="club-analysis-grid">
                    <section className="panel club-points-panel">
                      <div className="panel-heading">
                        <div>
                          <p className="eyebrow">THE SEASON, IN PERSPECTIVE</p>
                          <h2>A campaign taking shape.</h2>
                        </div>
                        <span className="position-badge">
                          CUMULATIVE POINTS
                        </span>
                      </div>
                      {data.matches.some((m) => m.outcome) ? (
                        <ClubPointsChart matches={data.matches} />
                      ) : (
                        <p className="club-empty-chart">
                          Final-score evidence will appear here.
                        </p>
                      )}
                      <details className="club-chart-data">
                        <summary>View exact result data</summary>
                        <div className="table-scroll">
                          <table className="data-table">
                            <thead>
                              <tr>
                                <th>Date</th>
                                <th>Opponent</th>
                                <th>Result</th>
                                <th>Points</th>
                              </tr>
                            </thead>
                            <tbody>
                              {data.matches.map((m) => (
                                <tr key={m.id}>
                                  <td>{displayDate(m.kickoff_at)}</td>
                                  <td>{m.opponent}</td>
                                  <td>
                                    {m.goals_for == null
                                      ? "Unknown"
                                      : `${m.goals_for}–${m.goals_against}`}
                                  </td>
                                  <td>{m.cumulative_points ?? "—"}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </details>
                    </section>
                    <section className="panel club-result-panel">
                      <p className="eyebrow">WHERE RESULTS HAPPEN</p>
                      <h2>Home & away.</h2>
                      <ResultSplit label="At home" summary={data.home} />
                      <ResultSplit label="On the road" summary={data.away} />
                      <div className="club-clean-sheets">
                        <Shield size={22} />
                        <span>
                          <strong>{summary?.clean_sheets ?? "—"}</strong>{" "}
                          recorded clean sheets
                        </span>
                      </div>
                    </section>
                  </div>
                  <div className="club-insight-grid">
                    <article>
                      <Target size={22} />
                      <span className="eyebrow">ATTACKING OUTPUT</span>
                      <h3>
                        {formatNumber(summary?.goals_per_game, 2)} goals per
                        match.
                      </h3>
                      <p>
                        From recorded final scores. Goals include own goals
                        credited to the team.
                      </p>
                    </article>
                    <article>
                      <Shield size={22} />
                      <span className="eyebrow">RESULT PATTERN</span>
                      <h3>
                        {formatNumber(summary?.win_pct, 1)}% recorded win rate.
                      </h3>
                      <p>
                        {summary?.wins ?? "—"} wins, {summary?.draws ?? "—"}{" "}
                        draws and {summary?.losses ?? "—"} losses in this
                        sample.
                      </p>
                    </article>
                    <article>
                      <Users size={22} />
                      <span className="eyebrow">SQUAD EVIDENCE</span>
                      <h3>{data.squad.length} observed players.</h3>
                      <p>
                        Match contributions stay with the represented club,
                        including historical transfers.
                      </p>
                      <button
                        className="text-link"
                        onClick={() => setTab("Squad")}
                      >
                        Explore the squad <ArrowRight size={14} />
                      </button>
                    </article>
                  </div>
                </>
              )}
              {tab === "Squad" && (
                <section className="panel club-squad-panel">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">
                        THE INDIVIDUALS IN THE COLLECTIVE
                      </p>
                      <h2>Observed squad.</h2>
                    </div>
                    <span className="position-badge">
                      {data.squad.length} PLAYERS WITH STATS
                    </span>
                  </div>
                  <p className="field-help">
                    Recorded appearances for this club, not current contracts.
                    Ages are recorded
                    {data.provenance[0]?.age_as_of
                      ? ` as of ${displayDate(data.provenance[0].age_as_of)}`
                      : ""}
                    . Missing appearances can make player totals incomplete.
                  </p>
                  <div className="club-squad-tools">
                    <label>
                      <Search size={16} />
                      <input
                        aria-label="Search club squad"
                        placeholder="Find a player…"
                        value={squadSearch}
                        onChange={(e) => setSquadSearch(e.target.value)}
                      />
                    </label>
                    <select
                      aria-label="Sort club squad"
                      value={squadSort}
                      onChange={(e) => setSquadSort(e.target.value)}
                    >
                      <option value="minutes_played">
                        Most recorded minutes
                      </option>
                      <option value="goals">Most recorded goals</option>
                      <option value="assists">Most recorded assists</option>
                    </select>
                  </div>
                  <div
                    className="table-scroll"
                    role="region"
                    aria-label="Observed club squad"
                    tabIndex={0}
                  >
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Player</th>
                          <th>Position</th>
                          <th>Recorded age</th>
                          <th>Apps</th>
                          <th>Minutes</th>
                          <th>Goals</th>
                          <th>Assists</th>
                          <th>Goals / 90</th>
                        </tr>
                      </thead>
                      <tbody>
                        {players.map((p) => (
                          <tr key={p.id}>
                            <td>
                              <Link href={`/players/${p.id}`}>
                                {p.name} <ArrowUpRight size={12} />
                              </Link>
                            </td>
                            <td>
                              <span className="position-badge">
                                {p.position}
                              </span>
                            </td>
                            <td>{p.age}</td>
                            <td>{p.appearances}</td>
                            <td>{formatNumber(p.minutes_played)}</td>
                            <td>{p.goals}</td>
                            <td>{p.assists}</td>
                            <td>{formatNumber(p.goals_per_90, 2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!players.length && (
                    <p className="field-help">
                      No recorded player samples match this search.
                    </p>
                  )}
                </section>
              )}
              {tab === "Results" && (
                <section className="panel">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">EVERY RESULT ADDS CONTEXT</p>
                      <h2>Match evidence.</h2>
                    </div>
                    <select
                      aria-label="Result venue"
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                    >
                      <option value="all">All venues</option>
                      <option value="home">Home</option>
                      <option value="away">Away</option>
                    </select>
                  </div>
                  <div className="club-match-list">
                    {results.map((m) => (
                      <article key={m.id}>
                        <div>
                          <span>{displayDate(m.kickoff_at)}</span>
                          <small>
                            {m.venue === "home" ? "HOME" : "AWAY"} · {m.status}
                          </small>
                        </div>
                        <Link href={`/clubs/${m.opponent_id}`}>
                          {m.opponent}
                          <ArrowUpRight size={13} />
                        </Link>
                        <strong>
                          {m.goals_for == null
                            ? "—"
                            : `${m.goals_for} – ${m.goals_against}`}
                        </strong>
                        <FormChip outcome={m.outcome} />
                      </article>
                    ))}
                  </div>
                </section>
              )}
              {tab === "League context" && (
                <section className="panel">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">THE WIDER COMPETITION</p>
                      <h2>Derived points table.</h2>
                    </div>
                    <span className="position-badge">
                      {table.data?.matches ?? 0} SCORED MATCHES
                    </span>
                  </div>
                  {table.loading ? (
                    <Loading />
                  ) : table.error ? (
                    <ErrorState message={table.error} retry={table.reload} />
                  ) : (
                    <>
                      <p className="field-help">
                        {table.data?.note ||
                          "No shared competition results are available."}
                      </p>
                      <div
                        className="table-scroll"
                        role="region"
                        aria-label="Derived competition points table"
                        tabIndex={0}
                      >
                        <table className="data-table club-league-table">
                          <thead>
                            <tr>
                              <th>Rank</th>
                              <th>Club</th>
                              <th>P</th>
                              <th>W</th>
                              <th>D</th>
                              <th>L</th>
                              <th>GF</th>
                              <th>GA</th>
                              <th>GD</th>
                              <th>Pts</th>
                            </tr>
                          </thead>
                          <tbody>
                            {table.data?.rows.map((r) => (
                              <tr
                                key={r.id}
                                className={
                                  r.id === data.club.id ? "is-current" : ""
                                }
                              >
                                <td>{r.rank}</td>
                                <td>
                                  <Link href={`/clubs/${r.id}`}>{r.name}</Link>
                                </td>
                                <td>{r.played}</td>
                                <td>{r.wins}</td>
                                <td>{r.draws}</td>
                                <td>{r.losses}</td>
                                <td>{r.goals_for}</td>
                                <td>{r.goals_against}</td>
                                <td>{r.goal_difference}</td>
                                <td>
                                  <strong>{r.points}</strong>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </section>
              )}
            </>
          )}
          <section className="club-provenance">
            <div>
              <span className="eyebrow">EVIDENCE BEFORE CONCLUSIONS</span>
              <h2>Know what you are looking at.</h2>
              <p>{data.note}</p>
              {data.history_truncated && (
                <p>
                  The latest 1,000 matches are shown; this multi-season view is
                  truncated.
                </p>
              )}
            </div>
            <div>
              {data.provenance.map((p, i) => (
                <article key={i}>
                  <strong>{p.source}</strong>
                  <p>{p.rights_basis}</p>
                  <p>{p.team_context}</p>
                  <p>{p.observation_window}</p>
                </article>
              ))}
              {data.coverage && (
                <p>
                  {data.coverage.player_stat_records.toLocaleString("en-GB")}{" "}
                  player-stat samples /{" "}
                  {data.coverage.roster_records.toLocaleString("en-GB")}{" "}
                  registered appearances. Missing samples remain missing.
                </p>
              )}
              <Link className="text-link" href="/data-notes">
                Data definitions & attribution <ArrowUpRight size={14} />
              </Link>
            </div>
          </section>
        </>
      )}
    </>
  );
}
