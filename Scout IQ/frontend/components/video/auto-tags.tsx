"use client";

import { useState } from "react";
import { api } from "../../lib/api";
import { eventsFromMatchCsv, formatTime } from "../../lib/video-project.mjs";

export type MatchEventInput = { minute: number; added: number; type: string; side: "home" | "away" | ""; team: string; player: string; note: string };
type Kickoffs = { first: number | null; second: number | null };

type ApiMatch = { id: number; home_club_id: number; away_club_id: number; home_score: number | null; away_score: number | null };
type ApiEvent = { id: number; player_id: number; club_id: number; event_type: string; minute: number; added_time: number; related_goal_id: number | null };

const template = "minute,added,type,team,player,note\n12,0,goal,home,Player name,Header from corner\n38,0,yellow_card,away,Player name,\n45,2,goal,away,Player name,\n67,0,substitution,home,Player name,On for injured player\n";

/** Turn ScoutIQ match events into tag inputs; assists become a note on their goal. */
async function scoutiqEvents(matchId: number): Promise<{ events: MatchEventInput[]; label: string }> {
  const [match, events] = await Promise.all([api<ApiMatch>(`/matches/${matchId}`), api<ApiEvent[]>(`/matches/${matchId}/events`)]);
  const ids = [...new Set(events.map((e) => e.player_id))].slice(0, 60);
  const names = new Map<number, string>();
  await Promise.all(ids.map(async (id) => {
    try { names.set(id, (await api<{ name: string }>(`/players/${id}`)).name); } catch { names.set(id, `Player ${id}`); }
  }));
  const assists = new Map(events.filter((e) => e.event_type === "assist" && e.related_goal_id).map((e) => [e.related_goal_id!, names.get(e.player_id) ?? ""]));
  const out = events.filter((e) => e.event_type !== "assist").map((e) => ({
    minute: e.minute, added: e.added_time, type: e.event_type,
    side: (e.club_id === match.home_club_id ? "home" : e.club_id === match.away_club_id ? "away" : "") as MatchEventInput["side"],
    team: "", player: names.get(e.player_id) ?? "", note: e.event_type === "goal" && assists.get(e.id) ? `Assist: ${assists.get(e.id)}.` : "",
  }));
  const score = match.home_score !== null ? ` (${match.home_score}–${match.away_score})` : "";
  return { events: out, label: `ScoutIQ match ${matchId}${score}` };
}

export function AutoTagPanel({ kickoffs, time, available, onKickoff, onCreate }: {
  kickoffs: Kickoffs; time: number; available: boolean;
  onKickoff: (half: keyof Kickoffs, value: number | null) => void;
  onCreate: (events: MatchEventInput[], source: string) => void;
}) {
  const [matchId, setMatchId] = useState("");
  const [loaded, setLoaded] = useState<{ events: MatchEventInput[]; label: string; errors: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function fromMatch() {
    const id = Number(matchId);
    if (!Number.isInteger(id) || id < 1) { setError("Enter a ScoutIQ match ID (shown in the match URL or the API)."); return; }
    setBusy(true); setError("");
    try {
      const result = await scoutiqEvents(id);
      setLoaded({ ...result, errors: result.events.length ? [] : ["This match has no recorded goals or cards in ScoutIQ."] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load that match.");
    } finally { setBusy(false); }
  }

  async function fromCsv(file?: File) {
    if (!file) return;
    if (file.size > 1024 * 1024) { setError("Choose a CSV under 1 MB."); return; }
    setError("");
    const { events, errors } = eventsFromMatchCsv(await file.text());
    setLoaded({ events: events as MatchEventInput[], label: file.name, errors });
  }

  const counts = loaded ? Object.entries(loaded.events.reduce<Record<string, number>>((acc, e) => { acc[e.type] = (acc[e.type] ?? 0) + 1; return acc; }, {})) : [];
  const needsSecond = loaded?.events.some((e) => e.minute > 45) && kickoffs.second === null;
  const needsFirst = loaded?.events.some((e) => e.minute <= 45) && kickoffs.first === null;

  return <div className="v-auto">
    <h3>Auto-tag from match events</h3>
    <p className="v-hint">Mark both kick-offs on the video, then load the match&apos;s goals, cards and substitutions. Each event becomes a tag at its match minute, with a wide clip window because a minute is only accurate to about ±30 s.</p>
    <div className="archive-actions">
      {(["first", "second"] as const).map((half) => <span key={half} className="v-kick">
        <button disabled={!available} onClick={() => onKickoff(half, time)}>{half === "first" ? "1st" : "2nd"}-half kick-off = now</button>
        <span>{kickoffs[half] === null ? "not set" : formatTime(kickoffs[half]!)}</span>
        {kickoffs[half] !== null && <button onClick={() => onKickoff(half, null)} aria-label={`Clear ${half}-half kick-off`}>×</button>}
      </span>)}
    </div>
    <div className="archive-actions">
      <label>ScoutIQ match ID<input inputMode="numeric" value={matchId} onChange={(e) => setMatchId(e.target.value.replace(/\D/g, "").slice(0, 9))} placeholder="e.g. 1204" /></label>
      <button disabled={busy || !matchId} onClick={() => void fromMatch()}>{busy ? "Loading…" : "Load match events"}</button>
      <label>Or events CSV<input type="file" accept=".csv,text/csv" onChange={(e) => { void fromCsv(e.target.files?.[0]); e.target.value = ""; }} /></label>
      <button onClick={() => {
        const url = URL.createObjectURL(new Blob([template], { type: "text/csv" }));
        const a = document.createElement("a"); a.href = url; a.download = "match-events-template.csv"; a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      }}>CSV template</button>
    </div>
    {!!error && <p className="v-error" role="alert">{error}</p>}
    {loaded && <div className="v-auto-preview">
      <p><strong>{loaded.label}:</strong> {loaded.events.length} events{counts.length ? ` (${counts.map(([k, v]) => `${v} ${k.replace(/_/g, " ")}`).join(", ")})` : ""}.
        {loaded.errors.length ? ` ${loaded.errors.slice(0, 3).join(" ")}` : ""}</p>
      {(needsFirst || needsSecond) && <p className="v-hint">Mark the {needsFirst && needsSecond ? "first- and second-half kick-offs" : needsFirst ? "first-half kick-off" : "second-half kick-off"} first, or those events will be skipped.</p>}
      <div className="archive-actions">
        <button disabled={!loaded.events.length} onClick={() => { onCreate(loaded.events, loaded.label); setLoaded(null); }}>Create {loaded.events.length} tags</button>
        <button onClick={() => setLoaded(null)}>Cancel</button>
      </div>
    </div>}
  </div>;
}
