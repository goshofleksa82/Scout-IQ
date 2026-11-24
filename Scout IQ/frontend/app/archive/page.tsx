"use client";

import { useEffect, useState } from "react";
import { api, queryString } from "../../lib/api";
import { EventPitch, binPitchPoints } from "../../components/event-pitch";
import "./archive.css";

const path = "/football-archive";
type Competition = { id: number; name: string };
type Game = { id: number; kickoff: string; home: string; away: string; home_score: number | null; away_score: number | null };
type Entry = { ordinal: number; period: string; seconds: number; subtype: string; kind: string; team_id: number;
  player_name: string | null; x: number | null; y: number | null; end_x: number | null; end_y: number | null;
  goal: boolean; completed: boolean };
type Events = { teams: Competition[]; events: Entry[]; has_more: boolean };
type Archive = { competitions: Competition[]; quality: { player: number; game: number; event: number } };
type Player = { id: number; name: string; position: string | null; nationality: string | null };
type Season = { competition_id: number; season_id: number; team_id: number; competition: string; team: string;
  matches: number; goals: number; assists: number; passes: number; completed_passes: number;
  shots: number; key_passes: number; interceptions: number; sliding_tackles: number; duels: number;
  aerial_duels: number; take_ons: number };

function useArchive<T>(url: string | null): { data?: T; error?: string } {
  const [state, set] = useState<{ url: string; data?: T; error?: string }>();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    api<T>(url, { signal: controller.signal }).then(
      (data) => { if (!controller.signal.aborted) set({ url, data }); },
      (error: Error) => { if (!controller.signal.aborted) set({ url, error: error.message }); },
    );
    return () => controller.abort();
  }, [url]);
  return url && state?.url === url ? state : {};
}

function label(game: Game) {
  return `${game.home} ${game.home_score ?? "–"} : ${game.away_score ?? "–"} ${game.away} · ${game.kickoff.slice(0, 10)}`;
}

export default function ArchivePage() {
  const [competition, chooseCompetition] = useState("");
  const [match, chooseMatch] = useState("");
  const [team, chooseTeam] = useState("");
  const [group, chooseGroup] = useState("shot");
  const [page, setPage] = useState(1);
  const [matchPage, setMatchPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [player, setPlayer] = useState("");
  const archive = useArchive<Archive>(path + "/catalogue");
  const comp = competition || String(archive.data?.competitions[0]?.id || "");
  const matches = useArchive<Game[]>(comp ? path + "/matches" + queryString({ competition: comp, page: matchPage }) : null);
  const current = match || String(matches.data?.[0]?.id || "");
  const sample = useArchive<Events>(current ? path + `/matches/${current}/events` + queryString({ group, team_id: team, page }) : null);
  const found = useArchive<Player[]>(query ? path + "/players" + queryString({ q: query }) : null);
  const seasons = useArchive<Season[]>(player ? path + `/players/${player}/seasons` : null);
  const entries = sample.data?.events ?? [];
  const points = entries.flatMap((e) => e.x === null || e.y === null ? [] : [{ x: e.x, y: e.y, label: e.player_name || e.kind }]);
  const passes = entries.flatMap((e) => e.x === null || e.y === null || e.end_x === null || e.end_y === null ? [] :
    [{ x: e.x, y: e.y, endX: e.end_x, endY: e.end_y, label: e.player_name || "Pass" }]);
  return (
    <div className="archive-page">
      <header>
        <h1>Historical match archive</h1>
        <p>Explore source events from five European leagues, Euro 2016 and the 2018 World Cup.</p>
        {archive.data && <p className="archive-counts">{archive.data.quality.player.toLocaleString()} players · {archive.data.quality.game.toLocaleString()} matches · {archive.data.quality.event.toLocaleString()} events</p>}
      </header>
      {archive.error && <p role="alert">{archive.error}</p>}
      {!archive.data && !archive.error && <p role="status">Loading archive…</p>}
      {archive.data && <>
        <section className="archive-card">
          <h2>Match events</h2>
          <div className="archive-fields">
            <label>Competition<select value={comp} onChange={(e) => {
              chooseCompetition(e.target.value); chooseMatch(""); chooseTeam(""); setMatchPage(1); setPage(1);
            }}>{archive.data.competitions.map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
            <label>Match<select value={current} onChange={(e) => { chooseMatch(e.target.value); chooseTeam(""); setPage(1); }}>
              {!matches.data?.length && <option value="">{matches.data ? "No matches" : "Loading matches…"}</option>}
              {matches.data?.slice(0, 50).map((g) => <option value={g.id} key={g.id}>{label(g)}</option>)}
            </select></label>
            <label>Side<select value={team} onChange={(e) => { chooseTeam(e.target.value); setPage(1); }}>
              <option value="">Both sides</option>
              {sample.data?.teams.map((t) => <option value={t.id} key={t.id}>{t.name}</option>)}
            </select></label>
            <label>Event view<select value={group} onChange={(e) => { chooseGroup(e.target.value); setPage(1); }}>
              <option value="shot">Shot map</option><option value="pass">Pass map</option><option value="all">Event heatmap</option>
            </select></label>
          </div>
          <div className="archive-actions">
            <button disabled={matchPage === 1} onClick={() => { setMatchPage(matchPage - 1); chooseMatch(""); chooseTeam(""); setPage(1); }}>Previous matches</button>
            <button disabled={(matches.data?.length ?? 0) < 51} onClick={() => { setMatchPage(matchPage + 1); chooseMatch(""); chooseTeam(""); setPage(1); }}>More matches</button>
          </div>
          {(matches.error || sample.error) && <p role="alert">{matches.error || sample.error}</p>}
          {current && !sample.data && !sample.error && <p role="status">Loading events…</p>}
          {sample.data && <>
            <EventPitch title={group === "shot" ? "Shot locations" : group === "pass" ? "Pass paths" : "Event locations"}
              description="Each team attacks left to right in the source coordinates. The pitch shows the current page."
              points={group === "shot" ? points : []} passes={group === "pass" ? passes : []}
              heatmap={group === "all" ? binPitchPoints(points) : null} />
            <p>{entries.length ? `${entries.length} events on page ${page}. Time is relative to the period.` : "No events match these filters."}</p>
            {!!entries.length && <div className="archive-table"><table>
              <caption>Events on the pitch</caption><thead><tr><th scope="col">Time</th><th scope="col">Team</th><th scope="col">Player</th><th scope="col">Event</th><th scope="col">Origin</th></tr></thead>
              <tbody>{entries.map((e) => <tr key={e.ordinal}>
                <td>{e.period} · {Math.floor(e.seconds / 60)}:{String(Math.floor(e.seconds % 60)).padStart(2, "0")}</td>
                <td>{sample.data?.teams.find((t) => t.id === e.team_id)?.name}</td>
                <td>{e.player_name || "Unattributed"}</td><td>{e.subtype || e.kind}{group === "shot" && e.goal ? " (goal)" : ""}</td>
                <td>{e.x === null ? "Unavailable" : `${e.x}, ${e.y}`}</td>
              </tr>)}</tbody>
            </table></div>}
            <div className="archive-actions"><button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous events</button>
              <button disabled={!sample.data.has_more} onClick={() => setPage(page + 1)}>More events</button></div>
          </>}
        </section>
        <section className="archive-card">
          <h2>Player season totals</h2>
          <form className="archive-actions" onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); setPlayer(""); }}>
            <label>Player name<input type="search" value={search} minLength={2} maxLength={80} required onChange={(e) => setSearch(e.target.value)} /></label>
            <button disabled={search.trim().length < 2}>Search players</button>
          </form>
          {found.error && <p role="alert">{found.error}</p>}
          {query && !found.data && !found.error && <p role="status">Searching players…</p>}
          {found.data?.length === 0 && <p>No matching players.</p>}
          {!!found.data?.length && <label>Player<select value={player} onChange={(e) => setPlayer(e.target.value)}>
            <option value="">Select a player</option>{found.data.map((p) => <option key={p.id} value={p.id}>{p.name}{p.position ? ` · ${p.position}` : ""}</option>)}
          </select></label>}
          {seasons.error && <p role="alert">{seasons.error}</p>}
          {player && !seasons.data && !seasons.error && <p role="status">Loading season totals…</p>}
          {seasons.data?.length === 0 && <p>No attributed match events for this player.</p>}
          {!!seasons.data?.length && <div className="archive-table"><table>
            <caption>Totals from attributed events, excluding shoot-outs</caption>
            <thead><tr>{["Competition", "Team", "Matches with events", "Goals", "Assists", "Shots", "Completed passes", "Key passes", "Interceptions", "Sliding tackles", "Duels", "Aerial duels", "Take-ons"].map((h) => <th scope="col" key={h}>{h}</th>)}</tr></thead>
            <tbody>{seasons.data.map((s) => <tr key={`${s.competition_id}-${s.season_id}-${s.team_id}`}>
              {[s.competition, s.team, s.matches, s.goals, s.assists, s.shots, `${s.completed_passes} / ${s.passes}`, s.key_passes,
                s.interceptions, s.sliding_tackles, s.duels, s.aerial_duels, s.take_ons].map((value, i) => <td key={i}>{value}</td>)}
            </tr>)}</tbody>
          </table></div>}
        </section>
      </>}
      <footer><p>Source: Pappalardo and Massucco, <a href="https://doi.org/10.6084/m9.figshare.c.4415000.v5">Soccer match event dataset</a>. <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. ScoutIQ normalized the records and derived counts from source tags.</p></footer>
    </div>
  );
}
