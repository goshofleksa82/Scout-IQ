import { api, getAccessToken } from "./api.ts";
export interface Preferences {
  analytics_opt_in: boolean;
  onboarding_completed_at: string | null;
  event_retention_days: number;
  note: string;
}
export type Feature =
  | "onboarding_completed"
  | "player_profile_viewed"
  | "comparison_opened"
  | "watchlist_created"
  | "report_created"
  | "report_updated"
  | "feedback_submitted";
export async function recordFeature(event: Feature, client = api) {
  const token = getAccessToken();
  if (!token) return;
  try {
    const prefs = await client<Preferences>("/product/preferences");
    if (prefs.analytics_opt_in && token === getAccessToken())
      await client("/product/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event }),
      });
  } catch {
    /* Optional usage collection never blocks scouting work. */
  }
}
export const feedbackAreas: Record<string, string> = {
  onboarding: "Getting started",
  search: "Player search",
  profile: "Player profiles",
  comparison: "Comparisons",
  watchlist: "Watchlists",
  report: "Scouting reports",
  other: "Something else",
};
export const feedbackCategories: Record<string, string> = {
  bug: "Something broke",
  usability: "Hard to use",
  data: "Evidence or data issue",
  feature: "Feature suggestion",
};
export interface Feedback {
  id: number;
  author_id: number;
  category: string;
  area: string;
  rating: number;
  message: string;
  follow_up: boolean;
  status: string;
  priority: string;
  created_at: string;
  updated_at: string;
  admin_note?: string;
}
export interface FeedbackPage {
  feedback: Feedback[];
  total: number;
  page: number;
  total_pages: number;
}
export function feedbackValues(values: {
  category: string;
  area: string;
  rating: number;
  message: string;
  follow_up: boolean;
}) {
  if (!feedbackCategories[values.category] || !feedbackAreas[values.area])
    throw new Error("Choose a feedback category and feature.");
  const message = values.message.trim();
  if (message.length < 10 || message.length > 3000)
    throw new Error("Use 10–3,000 characters to describe your experience.");
  if (
    !Number.isInteger(values.rating) ||
    values.rating < 1 ||
    values.rating > 5
  )
    throw new Error("Choose a rating from 1 to 5.");
  return { ...values, message };
}
