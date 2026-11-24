export const metricLabels: Record<string, string> = {
  goals_per_90: "Goals / 90",
  assists_per_90: "Assists / 90",
  goal_contributions_per_90: "Goal contributions / 90",
  shots_per_90: "Shots / 90",
  tackles_per_90: "Tackles / 90",
  passes_completed_per_90: "Completed passes / 90",
  pass_completion_pct: "Pass completion %",
  goal_conversion_pct: "Goal conversion %",
  progressive_actions_per_90: "Progressive actions / 90",
};
export const positionMetrics: Record<string, string[]> = {
  strikers: [
    "goals_per_90",
    "goal_contributions_per_90",
    "assists_per_90",
    "shots_per_90",
    "goal_conversion_pct",
  ],
  wingers: [
    "goal_contributions_per_90",
    "assists_per_90",
    "goals_per_90",
    "shots_per_90",
    "progressive_actions_per_90",
  ],
  midfielders: [
    "assists_per_90",
    "progressive_actions_per_90",
    "tackles_per_90",
    "pass_completion_pct",
    "passes_completed_per_90",
  ],
  defenders: [
    "tackles_per_90",
    "pass_completion_pct",
    "progressive_actions_per_90",
    "passes_completed_per_90",
  ],
  goalkeepers: ["pass_completion_pct", "passes_completed_per_90"],
};
export function positionGroup(code: string) {
  return Object.entries({
    strikers: ["ST", "CF", "FW"],
    wingers: ["LW", "RW", "LM", "RM"],
    midfielders: ["CM", "CAM", "CDM", "AM", "DM"],
    defenders: ["CB", "LB", "RB", "LWB", "RWB"],
    goalkeepers: ["GK"],
  }).find(([, codes]) => codes.includes(code.toUpperCase()))?.[0];
}
export function metricValue(value: number | null | undefined) {
  return value == null || !Number.isFinite(value)
    ? "—"
    : value.toLocaleString("en-GB", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      });
}
export function displayDate(value: string | null | undefined) {
  if (!value) return "Not recorded";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "Not recorded"
    : d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
}
export function statusText(status: string | undefined) {
  return (
    (
      {
        no_match_data: "No match statistics for this selection.",
        no_data: "No match statistics for this selection.",
        source_selection_required:
          "Select one data source to keep this comparison consistent.",
        insufficient_minutes: "Playing time is below the selected threshold.",
        missing_metrics:
          "Required metrics are missing. No values have been estimated.",
        insufficient_peers:
          "There are too few comparable players for this calculation.",
        unsupported_position: "This position has no configured peer group.",
        insufficient_sample:
          "More appearances are needed for a recent-versus-historical comparison.",
      } as Record<string, string>
    )[status || ""] ||
    "This calculation is unavailable for the selected evidence."
  );
}
export interface Season {
  id: number;
  name: string;
  starts_on: string;
  ends_on: string;
}
export interface Metrics {
  player_id: number;
  season_id: number | null;
  matches_recorded: number;
  matches_played: number;
  totals: Record<string, number | null>;
  metrics: Record<string, number | null>;
  definitions: Record<string, string>;
  data_sources: string[];
  updated_at: string | null;
  metric_coverage: Record<string, { available: number; total: number }>;
  data_status: string;
}
export interface Score {
  score: number | null;
  data_status: string;
  position_group: string;
  season_id: number | null;
  min_minutes: number;
  data_source?: string;
  available_sources?: string[];
  cohort_size?: number;
  model?: {
    id: number;
    name: string;
    version: string;
    description: string;
    weights: Record<string, number>;
  };
  components: {
    metric: string;
    value: number;
    weight: number;
    percentile: number;
    contribution: number;
  }[];
  limitations: string[];
  methodology?: string;
  generated_at?: string;
}
export interface Trends {
  data_status: string;
  metric: string;
  observations: {
    match_id: number;
    kickoff_at: string;
    minutes_played: number;
    value: number | null;
    rolling_average: number | null;
  }[];
  comparison?: {
    data_status: string;
    historical?: number;
    recent?: number;
    absolute_change?: number;
    signal: string | null;
    p_value?: number;
  };
  season_comparisons: {
    season_id: number;
    season: string;
    appearances: number;
    value: number | null;
    change_from_previous: number | null;
  }[];
  methodology: string;
  limitations: string;
}
export interface Provenance {
  player_record: {
    source: string;
    imported_at: string | null;
    rights_basis: string | null;
    created_at?: string | null;
    updated_at?: string | null;
    age_as_of?: string | null;
    observation_window?: string | null;
    team_context?: string | null;
    position_context?: string | null;
  };
  match_statistics: {
    source: string;
    records: number;
    last_updated_at: string;
    rights_basis: string | null;
  }[];
  note: string;
}
