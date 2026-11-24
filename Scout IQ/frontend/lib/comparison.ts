import { positionGroup } from "./analytics.ts";
export function selectedPlayers(raw: string | null) {
  return [
    ...new Set(
      (raw || "")
        .split(",")
        .filter(
          (id) => /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)),
        )
        .map(Number),
    ),
  ].slice(0, 4);
}
export function comparisonEligibility(
  players: { position: string }[],
  samples: { totals: Record<string, number | null>; data_sources: string[] }[],
  minMinutes: number,
) {
  if (players.length < 2 || players.length !== samples.length)
    return {
      eligible: false,
      reason: "Select at least two players to compare.",
    };
  const groups = players.map((p) => positionGroup(p.position));
  if (!groups[0] || groups.some((group) => group !== groups[0]))
    return {
      eligible: false,
      reason:
        "Choose players from the same position group for peer percentiles and radar charts.",
    };
  const sources = samples.map((s) =>
    s.data_sources.length === 1 ? s.data_sources[0] : null,
  );
  if (!sources[0] || sources.some((source) => source !== sources[0]))
    return {
      eligible: false,
      reason:
        "Select one source shared by every player. Incompatible providers are not combined.",
    };
  if (
    samples.some(
      (s) =>
        s.totals.minutes_played == null || s.totals.minutes_played < minMinutes,
    )
  )
    return {
      eligible: false,
      reason:
        "Every player must have recorded minutes at or above the selected threshold.",
    };
  return {
    eligible: true,
    reason:
      "Same season, source and position group; every player meets the playing-time threshold.",
    group: groups[0],
    source: sources[0],
  };
}
export function radarRows(
  metrics: string[],
  percentiles: Record<string, (number | null)[]>,
) {
  return metrics
    .filter(
      (key) =>
        percentiles[key]?.length >= 2 &&
        percentiles[key].every((v) => v != null && Number.isFinite(v)),
    )
    .map((key) => ({
      metric: key,
      ...Object.fromEntries(
        percentiles[key].map((value, index) => [`player${index}`, value]),
      ),
    }));
}
