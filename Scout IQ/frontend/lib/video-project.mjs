import { z } from "zod";

export const categories = [
  "Goal", "Shot", "Pass", "Cross", "Key pass", "Tackle", "Interception",
  "Foul", "Corner", "Free kick", "Offside", "Recovery", "Turnover",
  "Pressing action", "Counterattack", "Defensive transition", "Attacking transition",
];
const timestamp = z.number().finite().nonnegative().max(86400);
const point = z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) });
const mark = z.object({
  id: z.string().uuid(), kind: z.enum(["Line", "Arrow", "Circle", "Rectangle"]),
  a: point, b: point, color: z.enum(["#ffd67c", "#90cdff", "#ff8d89", "#ffffff"]),
});
const event = z.object({
  id: z.string().uuid(), category: z.string().trim().min(1).max(60),
  time: timestamp, end: timestamp.nullable(), notes: z.string().max(2000),
  team: z.string().max(100), player: z.string().max(100),
  drawings: z.array(mark).max(50),
}).refine((entry) => entry.end === null || entry.end > entry.time, "Clip end must follow its start");

export const projectSchema = z.object({
  version: z.literal(1), title: z.string().max(120), match: z.string().max(120),
  videoName: z.string().max(255), categories: z.array(z.string().trim().min(1).max(60)).min(1).max(60),
  events: z.array(event).max(1000),
}).refine((p) => new Set(p.events.map((item) => item.id)).size === p.events.length,
  "Each event needs a unique ID");

export function formatTime(value) {
  const whole = Math.floor(value);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}.${Math.floor((value - whole) * 10)}`;
}

function csv(value) {
  const safe = /^[\s\u0000-\u001f]*[=+@-]/u.test(String(value)) ? "'" + value : String(value);
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function eventsCsv(project) {
  const rows = [["source", "match", "video_seconds", "clip_end_seconds", "category", "team", "player", "notes"]];
  for (const e of [...project.events].sort((a, b) => a.time - b.time)) {
    rows.push(["manual", project.match, e.time.toFixed(3), e.end?.toFixed(3) ?? "", e.category, e.team, e.player, e.notes]);
  }
  return rows.map((row) => row.map(csv).join(",")).join("\r\n") + "\r\n";
}
