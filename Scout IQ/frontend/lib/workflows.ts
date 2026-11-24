export interface Watchlist {
  id: number;
  name: string;
  description: string;
  created_at: string;
  updated_at: string;
  player_count?: number;
}
export interface WatchlistPage {
  watchlists: Watchlist[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}
export function watchlistValues(name: string, description: string) {
  name = name.trim();
  description = description.trim();
  if (!name || name.length > 100)
    throw new Error("Use a watchlist name between 1 and 100 characters.");
  if (description.length > 1000)
    throw new Error("Keep the description within 1,000 characters.");
  return { name, description };
}
export const reportSections = {
  technical: "Technical observations",
  tactical: "Tactical observations",
  physical: "Physical observations",
  mental: "Mental & behavioural observations",
  summary: "Summary & next steps",
};
export const recommendationLabels: Record<string, string> = {
  observe: "Continue observing",
  follow_up: "Follow up",
  shortlist: "Consider for shortlist",
  not_now: "Not for the current brief",
};
export interface ReportValues {
  title: string;
  observed_on: string | null;
  context: string;
  technical: string;
  tactical: string;
  physical: string;
  mental: string;
  summary: string;
  recommendation: string;
}
export type SubjectSnapshot = { name: string; position: string | null; club: string | null; kind: "catalogue" | "prospect" };
export interface Report extends ReportValues {
  id: number;
  player_id: number | null;
  prospect_id: number | null;
  subject_snapshot: SubjectSnapshot | null;
  author_id: number;
  version: number;
  created_at: string;
  updated_at: string;
}
export interface ReportPage {
  reports: Report[];
  total: number;
  page: number;
  total_pages: number;
}
export const emptyReport: ReportValues = {
  title: "",
  observed_on: null,
  context: "",
  technical: "",
  tactical: "",
  physical: "",
  mental: "",
  summary: "",
  recommendation: "observe",
};
export function reportValues(values: ReportValues) {
  const result = Object.fromEntries(
    Object.keys(emptyReport).map((key) => {
      const value = values[key as keyof ReportValues];
      return [key, typeof value === "string" ? value.trim() : value];
    }),
  ) as unknown as ReportValues;
  if (!result.title || result.title.length > 150)
    throw new Error("Use a report title between 1 and 150 characters.");
  if (result.context.length > 1000)
    throw new Error("Keep the observation context within 1,000 characters.");
  for (const key of Object.keys(
    reportSections,
  ) as (keyof typeof reportSections)[])
    if (result[key].length > 4000)
      throw new Error("Keep each observation section within 4,000 characters.");
  if (!recommendationLabels[result.recommendation])
    throw new Error("Choose a supported recommendation.");
  return result;
}
