export interface ClubCardData {
  id: number;
  name: string;
  country: string | null;
  competition_id: number | null;
  competition: string | null;
  squad_count: number;
  observed_players: number;
  matches_recorded: number;
}
export interface ClubDirectory {
  clubs: ClubCardData[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  filters: {
    countries: string[];
    competitions: { id: number; name: string }[];
  };
  note: string;
}
export interface ClubSummary {
  played: number;
  wins: number | null;
  draws: number | null;
  losses: number | null;
  goals_for: number | null;
  goals_against: number | null;
  goal_difference: number | null;
  points: number | null;
  points_per_game: number | null;
  goals_per_game: number | null;
  conceded_per_game: number | null;
  win_pct: number | null;
  clean_sheets: number | null;
}
export interface ClubMatch {
  id: number;
  kickoff_at: string;
  opponent_id: number;
  opponent: string;
  venue: string;
  status: string;
  goals_for: number | null;
  goals_against: number | null;
  outcome: "W" | "D" | "L" | null;
  points: number | null;
  cumulative_points: number | null;
  source: string;
}
export interface ClubPlayer {
  id: number;
  name: string;
  age: number;
  position: string;
  appearances: number;
  minutes_played: number;
  goals: number;
  assists: number;
  goals_per_90: number | null;
}
export interface ClubProfile {
  club: {
    id: number;
    name: string;
    country: string | null;
    competition_id: number | null;
    competition: string | null;
  };
  season_id: number | null;
  season: string | null;
  data_source: string | null;
  available_sources: string[];
  status: string;
  summary: ClubSummary;
  home?: ClubSummary;
  away?: ClubSummary;
  form: ClubMatch[];
  matches: ClubMatch[];
  match_count?: number;
  history_truncated?: boolean;
  squad: ClubPlayer[];
  recorded_player_totals?: Record<string, number | null>;
  pass_completion_pct?: number | null;
  coverage?: {
    matches_in_view: number;
    finished_matches: number;
    scored_matches: number;
    player_stat_records: number;
    roster_records: number;
  };
  provenance: {
    source: string;
    rights_basis: string;
    age_as_of: string;
    observation_window: string;
    team_context: string;
    citation: string;
  }[];
  note: string;
}
export interface ClubTable {
  rows: (ClubSummary & { id: number; name: string; rank: number })[];
  status: string;
  matches?: number;
  note?: string;
}
export const clubMetrics = [
  ["points_per_game", "Points / match"],
  ["goals_per_game", "Goals / match"],
  ["conceded_per_game", "Conceded / match"],
  ["win_pct", "Win rate %"],
  ["clean_sheets", "Clean sheets"],
] as const;
export function clubIds(raw: string | null): number[] {
  return [
    ...new Set(
      (raw || "")
        .split(",")
        .filter((v) => /^[1-9]\d*$/.test(v))
        .map(Number)
        .filter(Number.isSafeInteger),
    ),
  ].slice(0, 4);
}
export function clubQuery(values: Record<string, string>): string {
  const out = new URLSearchParams();
  for (const key of [
    "name",
    "country",
    "competition_id",
    "season_id",
    "page",
    "page_size",
    "sort_by",
  ]) {
    const value = (values[key] || "").trim();
    if (!value) continue;
    if (
      ["competition_id", "season_id", "page", "page_size"].includes(key) &&
      (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)))
    )
      throw new Error("Choose a valid page and filter.");
    if (key === "page_size" && Number(value) > 60)
      throw new Error("Show at most 60 clubs per page.");
    if (key === "sort_by" && !["name", "squad", "matches"].includes(value))
      throw new Error("Choose a supported club sort.");
    if (value.length > 100)
      throw new Error("Keep club filters under 100 characters.");
    out.set(key, value);
  }
  return out.toString();
}
export function clubComparison(profiles: ClubProfile[]): {
  eligible: boolean;
  reason: string;
} {
  if (profiles.length < 2 || profiles.length > 4)
    return { eligible: false, reason: "Choose two to four clubs to compare." };
  if (profiles.some((p) => p.status !== "available" || !p.summary.played))
    return {
      eligible: false,
      reason:
        "Every club needs recorded final results for the selected season and source.",
    };
  if (
    !profiles[0].season_id ||
    profiles.some((p) => p.season_id !== profiles[0].season_id)
  )
    return { eligible: false, reason: "Choose one shared season." };
  if (
    !profiles[0].club.competition_id ||
    profiles.some(
      (p) => p.club.competition_id !== profiles[0].club.competition_id,
    )
  )
    return {
      eligible: false,
      reason:
        "Choose clubs from the same competition for contextual comparisons.",
    };
  if (
    !profiles[0].data_source ||
    profiles.some((p) => p.data_source !== profiles[0].data_source)
  )
    return { eligible: false, reason: "Choose one shared data source." };
  return {
    eligible: true,
    reason:
      "Same season, competition and source. Rates describe recorded results; playing time and sample coverage remain visible.",
  };
}
export function clubHue(name: string): number {
  let hash = 0;
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return [153, 210, 34, 262, 7, 180][hash % 6];
}
