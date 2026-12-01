import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Code window defaults                                                */
/* ------------------------------------------------------------------ */

// Keys reserved for transport and editing; codes may not use them.
export const reservedKeys = new Set([" ", "j", "k", "l", ",", ".", "[", "]", "h", "a", "s", "x", "d", "f", "z", "?", "enter", "escape", "delete", "backspace"]);

const palette = ["#ffd67c", "#90cdff", "#ff8d89", "#9be8b4", "#c7a8ff", "#ffb86b", "#7fe0e0", "#f5f5f5"];

// label, hotkey, lead (seconds before the tag), lag (seconds after the tag)
const defaultCodeRows = [
  ["Goal", "1", 12, 8], ["Shot", "2", 6, 4], ["Pass", "3", 3, 3], ["Cross", "4", 4, 4],
  ["Key pass", "5", 4, 4], ["Tackle", "6", 3, 3], ["Interception", "7", 3, 3], ["Foul", "8", 4, 6],
  ["Corner", "9", 3, 12], ["Free kick", "0", 3, 12], ["Offside", "q", 5, 3], ["Recovery", "w", 3, 4],
  ["Turnover", "e", 4, 4], ["Pressing action", "r", 4, 4], ["Counterattack", "t", 4, 12],
  ["Defensive transition", "y", 3, 10], ["Attacking transition", "u", 3, 10],
];

export const categories = defaultCodeRows.map(([label]) => label);

export const defaultCodes = defaultCodeRows.map(([label, key, lead, lag], i) => ({
  label, key, lead, lag, color: palette[i % palette.length],
}));

export const markKinds = ["Arrow", "Line", "Dashed", "Freehand", "Circle", "Rectangle", "Spotlight", "Zone", "Text", "Distance"];

/* ------------------------------------------------------------------ */
/* Schemas                                                             */
/* ------------------------------------------------------------------ */

const timestamp = z.number().finite().nonnegative().max(86400);
const point = z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) });
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);

const markV1 = z.object({
  id: z.string().uuid(), kind: z.enum(["Line", "Arrow", "Circle", "Rectangle"]),
  a: point, b: point, color: z.enum(["#ffd67c", "#90cdff", "#ff8d89", "#ffffff"]),
});
const eventV1 = z.object({
  id: z.string().uuid(), category: z.string().trim().min(1).max(60),
  time: timestamp, end: timestamp.nullable(), notes: z.string().max(2000),
  team: z.string().max(100), player: z.string().max(100),
  drawings: z.array(markV1).max(50),
}).refine((entry) => entry.end === null || entry.end > entry.time, "Clip end must follow its start");

export const projectSchemaV1 = z.object({
  version: z.literal(1), title: z.string().max(120), match: z.string().max(120),
  videoName: z.string().max(255), categories: z.array(z.string().trim().min(1).max(60)).min(1).max(60),
  events: z.array(eventV1).max(1000),
}).refine((p) => new Set(p.events.map((item) => item.id)).size === p.events.length,
  "Each event needs a unique ID");

export const markSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(markKinds),
  a: point, b: point,
  points: z.array(point).max(400).default([]),
  text: z.string().max(80).default(""),
  color: hex,
  width: z.number().min(.2).max(3).default(.55),
  // Keyframes in seconds relative to the tag moment. Empty = a static drawing.
  keys: z.array(z.object({ t: z.number().min(-180).max(180), a: point, b: point })).max(900).default([]),
  // Visibility window relative to the tag moment; null = the classic freeze-frame drawing.
  show: z.tuple([z.number().min(-180).max(180), z.number().min(-180).max(180)]).nullable().default(null),
  tracked: z.boolean().default(false),
});

const pitchPoint = z.object({ x: z.number().min(-10).max(200), y: z.number().min(-10).max(150) });
export const calibrationSchema = z.object({
  pairs: z.array(z.object({ landmark: z.string().max(60), image: point, pitch: pitchPoint })).max(20),
});

const eventSchema = z.object({
  id: z.string().uuid(),
  category: z.string().trim().min(1).max(60),
  time: timestamp,            // the moment that was tagged; drawings are anchored here
  start: timestamp,           // clip start (time - lead)
  end: timestamp.nullable(),  // clip end (time + lag)
  side: z.enum(["home", "away", ""]).default(""),
  outcome: z.enum(["success", "fail", ""]).default(""),
  team: z.string().max(100),
  player: z.string().max(100),
  notes: z.string().max(2000),
  location: point.nullable().default(null), // pitch % (x along length, attacking right)
  target: point.nullable().default(null),
  freeze: z.number().min(0).max(15).default(3), // seconds to hold on the drawing frame during playback/export
  drawings: z.array(markSchema).max(80),
  calibration: calibrationSchema.nullable().default(null),
}).refine((e) => e.start <= e.time, "Clip start must not follow the tagged moment")
  .refine((e) => e.end === null || e.end > e.time, "Clip end must follow the tagged moment");

const codeSchema = z.object({
  label: z.string().trim().min(1).max(60),
  key: z.string().max(1).default(""),
  lead: z.number().min(0).max(60),
  lag: z.number().min(0).max(120),
  color: hex,
});

const playlistSchema = z.object({
  id: z.string().uuid(), name: z.string().trim().min(1).max(80),
  eventIds: z.array(z.string().uuid()).max(1000),
});

const teamSchema = z.object({ name: z.string().max(60), color: hex });

export const projectSchemaV2 = z.object({
  version: z.literal(2),
  title: z.string().max(120), match: z.string().max(120), videoName: z.string().max(255),
  teams: z.object({ home: teamSchema, away: teamSchema }),
  pitch: z.object({ length: z.number().min(60).max(130), width: z.number().min(40).max(100) }),
  codes: z.array(codeSchema).min(1).max(60),
  events: z.array(eventSchema).max(2000),
  playlists: z.array(playlistSchema).max(50).default([]),
  // Extra camera angles. Video files stay on the device; only names and sync offsets are saved.
  angles: z.array(z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(60), videoName: z.string().max(255), offset: z.number().min(-7200).max(7200) })).max(4).default([]),
  // Video time (s) of each half's kick-off, used to place match events on the video.
  kickoffs: z.object({ first: timestamp.nullable(), second: timestamp.nullable() }).default({ first: null, second: null }),
}).refine((p) => new Set(p.events.map((e) => e.id)).size === p.events.length, "Each event needs a unique ID")
  .refine((p) => new Set(p.codes.map((c) => c.label)).size === p.codes.length, "Code labels must be unique")
  .refine((p) => {
    const keys = p.codes.map((c) => c.key.toLowerCase()).filter(Boolean);
    return new Set(keys).size === keys.length && keys.every((k) => !reservedKeys.has(k));
  }, "Hotkeys must be unique and not reserved");

// The schema the app saves with. Kept under its original export name.
export const projectSchema = projectSchemaV2;

export function emptyProject() {
  return {
    version: 2, title: "", match: "", videoName: "",
    teams: { home: { name: "Home", color: "#90cdff" }, away: { name: "Away", color: "#ff8d89" } },
    pitch: { length: 105, width: 68 },
    codes: defaultCodes.map((c) => ({ ...c })),
    events: [], playlists: [], angles: [], kickoffs: { first: null, second: null },
  };
}

/** Parse any supported project file (v1 or v2) and return a v2 project. Throws on invalid input. */
export function parseProject(data) {
  if (data && data.version === 1) return migrateV1(projectSchemaV1.parse(data));
  return projectSchemaV2.parse(data);
}

export function migrateV1(v1) {
  const base = emptyProject();
  const known = new Map(base.codes.map((c) => [c.label, c]));
  const codes = v1.categories.map((label, i) => known.get(label) ?? { label, key: "", lead: 0, lag: 0, color: palette[i % palette.length] });
  for (const e of v1.events) if (!codes.some((c) => c.label === e.category)) codes.push({ label: e.category, key: "", lead: 0, lag: 0, color: "#f5f5f5" });
  return projectSchemaV2.parse({
    ...base, title: v1.title, match: v1.match, videoName: v1.videoName, codes,
    events: v1.events.map((e) => ({
      ...e, start: e.time, side: "", outcome: "", location: null, target: null, freeze: 3, calibration: null,
      drawings: e.drawings.map((d) => ({ ...d, points: [], text: "", width: .55 })),
    })),
  });
}

/* ------------------------------------------------------------------ */
/* Tagging helpers                                                     */
/* ------------------------------------------------------------------ */

/** Build clip bounds for a tag at `time` using a code's lead/lag, clamped to the video. */
export function clipBounds(time, code, duration) {
  const start = Math.max(0, time - (code?.lead ?? 0));
  const lag = code?.lag ?? 0;
  const end = lag > 0 ? Math.min(duration || Infinity, time + lag) : null;
  return { start, end: end !== null && end > time ? end : null };
}

export function codeForKey(codes, key) {
  const k = String(key).toLowerCase();
  if (!k || reservedKeys.has(k)) return undefined;
  return codes.find((c) => c.key && c.key.toLowerCase() === k);
}

export function filterEvents(events, { category = "", side = "", outcome = "", query = "" } = {}) {
  const q = query.trim().toLowerCase();
  return events.filter((e) => (!category || e.category === category) && (!side || e.side === side)
    && (!outcome || e.outcome === outcome)
    && (!q || `${e.player} ${e.team} ${e.notes} ${e.category}`.toLowerCase().includes(q)))
    .sort((a, b) => a.start - b.start || a.time - b.time);
}

/** Next (dir=1) or previous (dir=-1) tagged moment relative to `time`. */
export function neighbour(events, time, dir) {
  const times = events.map((e) => e.time).sort((a, b) => a - b);
  if (dir > 0) return times.find((t) => t > time + .05);
  return [...times].reverse().find((t) => t < time - .05);
}

/** Clip end used for playback when the tag has no explicit end. */
export function playbackEnd(event, fallback = 4) {
  return event.end ?? event.time + fallback;
}

/* ------------------------------------------------------------------ */
/* Statistics                                                          */
/* ------------------------------------------------------------------ */

export function summarize(project) {
  const rows = new Map();
  for (const code of project.codes) rows.set(code.label, { category: code.label, total: 0, home: 0, away: 0, success: 0, fail: 0 });
  for (const e of project.events) {
    const row = rows.get(e.category) ?? { category: e.category, total: 0, home: 0, away: 0, success: 0, fail: 0 };
    row.total++;
    if (e.side) row[e.side]++;
    if (e.outcome) row[e.outcome]++;
    rows.set(e.category, row);
  }
  return [...rows.values()].filter((r) => r.total > 0).map((r) => ({
    ...r, successRate: r.success + r.fail > 0 ? r.success / (r.success + r.fail) : null,
  }));
}

export function playerSummary(project) {
  const map = new Map();
  for (const e of project.events) {
    const name = e.player.trim();
    if (!name) continue;
    const row = map.get(name) ?? { player: name, side: e.side, total: 0, success: 0, fail: 0, categories: {} };
    row.total++;
    if (e.outcome) row[e.outcome]++;
    row.categories[e.category] = (row.categories[e.category] ?? 0) + 1;
    map.set(name, row);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

/** Share of tagged events per third of the pitch (by location.x), per side. */
export function thirds(events) {
  const out = { home: [0, 0, 0], away: [0, 0, 0] };
  for (const e of events) {
    if (!e.location || !e.side) continue;
    out[e.side][Math.min(2, Math.floor(e.location.x / (100 / 3)))]++;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Pitch calibration (planar homography)                               */
/* ------------------------------------------------------------------ */

/** Standard landmarks in metres, origin at the top-left corner, x along the length. */
export function pitchLandmarks(length = 105, width = 68) {
  const cy = width / 2;
  const box = (depth, span, side) => {
    const x = side === "left" ? depth : length - depth;
    return [[`${side} ${span > 20 ? "penalty" : "goal"} area, top corner`, x, cy - span / 2], [`${side} ${span > 20 ? "penalty" : "goal"} area, bottom corner`, x, cy + span / 2]];
  };
  return [
    ["Top-left corner", 0, 0], ["Bottom-left corner", 0, width], ["Top-right corner", length, 0], ["Bottom-right corner", length, width],
    ["Halfway line, top", length / 2, 0], ["Halfway line, bottom", length / 2, width], ["Centre spot", length / 2, cy],
    ["Centre circle, top", length / 2, cy - 9.15], ["Centre circle, bottom", length / 2, cy + 9.15],
    ["Left penalty spot", 11, cy], ["Right penalty spot", length - 11, cy],
    ...box(16.5, 40.32, "left"), ...box(16.5, 40.32, "right"), ...box(5.5, 18.32, "left"), ...box(5.5, 18.32, "right"),
    ["Left goal line, box top", 0, cy - 20.16], ["Left goal line, box bottom", 0, cy + 20.16],
    ["Right goal line, box top", length, cy - 20.16], ["Right goal line, box bottom", length, cy + 20.16],
  ].map(([name, x, y]) => ({ name, x, y }));
}

function solve(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-10) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

/**
 * Estimate the homography mapping image points to pitch points (least squares, h33 = 1).
 * Needs at least four pairs, no three collinear. Returns a 3x3 matrix as a flat array or null.
 */
export function homography(pairs) {
  if (pairs.length < 4) return null;
  const A = [], b = [];
  for (const { image: { x, y }, pitch: { x: u, y: v } } of pairs) {
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  // Normal equations: (AᵀA) h = Aᵀb
  const AtA = Array.from({ length: 8 }, (_, i) => Array.from({ length: 8 }, (_, j) => A.reduce((s, r) => s + r[i] * r[j], 0)));
  const Atb = Array.from({ length: 8 }, (_, i) => A.reduce((s, r, k) => s + r[i] * b[k], 0));
  const h = solve(AtA, Atb);
  if (!h || h.some((v) => !Number.isFinite(v))) return null;
  return [...h, 1];
}

export function projectPoint(H, { x, y }) {
  const w = H[6] * x + H[7] * y + H[8];
  if (Math.abs(w) < 1e-12) return null;
  return { x: (H[0] * x + H[1] * y + H[2]) / w, y: (H[3] * x + H[4] * y + H[5]) / w };
}

/** Root-mean-square reprojection error in metres over the calibration pairs. */
export function calibrationError(H, pairs) {
  if (!H || !pairs.length) return null;
  const sq = pairs.map((p) => { const q = projectPoint(H, p.image); return q ? (q.x - p.pitch.x) ** 2 + (q.y - p.pitch.y) ** 2 : Infinity; });
  return Math.sqrt(sq.reduce((a, b) => a + b, 0) / sq.length);
}

/** Metres between two image points under a calibration, or null if it cannot be measured. */
export function measure(calibration, a, b) {
  if (!calibration || calibration.pairs.length < 4) return null;
  const H = homography(calibration.pairs);
  if (!H) return null;
  const p = projectPoint(H, a), q = projectPoint(H, b);
  if (!p || !q) return null;
  const d = Math.hypot(p.x - q.x, p.y - q.y);
  return Number.isFinite(d) && d < 300 ? d : null;
}

/* ------------------------------------------------------------------ */
/* Formatting and CSV                                                  */
/* ------------------------------------------------------------------ */

export function formatTime(value) {
  const whole = Math.floor(value);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}.${Math.floor((value - whole) * 10)}`;
}

function csv(value) {
  const safe = /^[\s\u0000-\u001f]*[=+@-]/u.test(String(value)) ? "'" + value : String(value);
  return '"' + safe.replaceAll('"', '""') + '"';
}

const csvHeader = ["source", "match", "video_seconds", "clip_start_seconds", "clip_end_seconds", "category", "side", "outcome", "team", "player", "x", "y", "end_x", "end_y", "notes"];

export function eventsCsv(project) {
  const rows = [csvHeader];
  for (const e of [...project.events].sort((a, b) => a.time - b.time)) {
    rows.push(["manual", project.match, e.time.toFixed(3), e.start.toFixed(3), e.end?.toFixed(3) ?? "", e.category, e.side, e.outcome,
      e.team, e.player, e.location?.x.toFixed(1) ?? "", e.location?.y.toFixed(1) ?? "", e.target?.x.toFixed(1) ?? "", e.target?.y.toFixed(1) ?? "", e.notes]);
  }
  return rows.map((row) => row.map(csv).join(",")).join("\r\n") + "\r\n";
}

export function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v !== "")) rows.push(row);
  return rows;
}

const unescape = (v) => (/^'[\s\u0000-\u001f]*[=+@-]/u.test(v) ? v.slice(1) : v);

/**
 * Read events from a CSV with a header row. Supports ScoutIQ exports (v1 and v2) and
 * simple third-party sheets with at least `video_seconds` (or `time`) and `category`.
 * Returns { events, errors } — invalid rows are reported, never silently guessed.
 */
export function eventsFromCsv(text, newId) {
  const [header, ...body] = parseCsv(text.replace(/^﻿/, ""));
  if (!header) return { events: [], errors: ["The file is empty."] };
  const col = (...names) => header.findIndex((h) => names.includes(h.trim().toLowerCase()));
  const idx = {
    time: col("video_seconds", "time", "seconds"), start: col("clip_start_seconds", "start"), end: col("clip_end_seconds", "end"),
    category: col("category", "code", "event"), side: col("side"), outcome: col("outcome", "result"),
    team: col("team"), player: col("player"), x: col("x"), y: col("y"), ex: col("end_x"), ey: col("end_y"), notes: col("notes"),
  };
  if (idx.time < 0 || idx.category < 0) return { events: [], errors: ["The header needs video_seconds (or time) and category columns."] };
  const events = [], errors = [];
  const num = (r, i) => (i >= 0 && r[i] !== undefined && r[i].trim() !== "" ? Number(r[i]) : null);
  const pt = (x, y) => (x !== null && y !== null && x >= 0 && x <= 100 && y >= 0 && y <= 100 ? { x, y } : null);
  body.slice(0, 2000).forEach((r, n) => {
    const time = num(r, idx.time), category = unescape(r[idx.category] ?? "").trim();
    if (time === null || !Number.isFinite(time) || time < 0 || time > 86400 || !category) { errors.push(`Row ${n + 2}: needs a valid time and category.`); return; }
    let start = num(r, idx.start); if (start === null || !(start <= time) || start < 0) start = time;
    let end = num(r, idx.end); if (end !== null && !(end > time)) end = null;
    const side = (r[idx.side] ?? "").trim().toLowerCase(), outcome = (r[idx.outcome] ?? "").trim().toLowerCase();
    events.push({
      id: newId(), category: category.slice(0, 60), time, start, end,
      side: side === "home" || side === "away" ? side : "", outcome: outcome === "success" || outcome === "fail" ? outcome : "",
      team: unescape(r[idx.team] ?? "").slice(0, 100), player: unescape(r[idx.player] ?? "").slice(0, 100), notes: unescape(r[idx.notes] ?? "").slice(0, 2000),
      location: pt(num(r, idx.x), num(r, idx.y)), target: pt(num(r, idx.ex), num(r, idx.ey)), freeze: 3, drawings: [], calibration: null,
    });
  });
  return { events, errors };
}

/* ------------------------------------------------------------------ */
/* Animated telestration                                               */
/* ------------------------------------------------------------------ */

const lerp = (p, q, f) => ({ x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f });

/** Geometry of a mark at `rel` seconds from its tag moment (interpolated between keyframes). */
export function markAt(mark, rel) {
  const keys = mark.keys ?? [];
  if (!keys.length) return mark;
  let a, b;
  if (rel <= keys[0].t) ({ a, b } = keys[0]);
  else if (rel >= keys[keys.length - 1].t) ({ a, b } = keys[keys.length - 1]);
  else {
    const i = keys.findIndex((k) => k.t > rel);
    const k0 = keys[i - 1], k1 = keys[i], f = (rel - k0.t) / (k1.t - k0.t || 1);
    a = lerp(k0.a, k1.a, f); b = lerp(k0.b, k1.b, f);
  }
  const dx = a.x - mark.a.x, dy = a.y - mark.a.y;
  const points = (mark.points ?? []).map((p) => ({ x: p.x + dx, y: p.y + dy }));
  return { ...mark, a, b, points };
}

/** Insert or replace the keyframe at `rel` (keys stay sorted; within 1/50 s counts as the same frame). */
export function setKey(mark, rel, a, b) {
  const t = Math.round(rel * 1000) / 1000;
  const keys = (mark.keys ?? []).filter((k) => Math.abs(k.t - t) > .02);
  keys.push({ t, a, b });
  keys.sort((p, q) => p.t - q.t);
  return { ...mark, keys: keys.slice(0, 900) };
}

/** Visibility window of a mark relative to its tag; null for classic freeze-frame drawings. */
export function showWindow(mark) {
  if (mark.show) return mark.show;
  const keys = mark.keys ?? [];
  return keys.length > 1 ? [keys[0].t, keys[keys.length - 1].t] : null;
}

/**
 * Marks of one tag that should be on screen at absolute video time `time`,
 * already moved to their keyframed positions. Classic drawings show only on
 * the tagged frame (or while playback is frozen there).
 */
export function visibleMarks(marks, tagTime, time, { frozen = false, editing = false } = {}) {
  const rel = time - tagTime, onFrame = Math.abs(rel) < .15;
  return marks.filter((m) => {
    if (editing) return true;
    const w = showWindow(m);
    return w ? rel >= w[0] - .02 && rel <= w[1] + .02 : frozen || onFrame;
  }).map((m) => markAt(m, rel));
}

/* ------------------------------------------------------------------ */
/* Match events -> video tags                                          */
/* ------------------------------------------------------------------ */

export const eventCodes = { goal: "Goal", own_goal: "Own goal", penalty: "Penalty", yellow_card: "Yellow card", red_card: "Red card", substitution: "Substitution" };

/**
 * Video time of a match-clock event. Minute 23 is the 23rd minute (22:00-23:00),
 * so the estimate is its midpoint; added time counts on from minute 45 or 90.
 * Returns null when the needed kick-off has not been marked.
 */
export function eventVideoTime(minute, added, kickoffs) {
  const secondHalf = minute > 45;
  const kick = secondHalf ? kickoffs.second : kickoffs.first;
  if (kick === null || kick === undefined) return null;
  const into = (secondHalf ? minute - 46 : minute - 1) + (added || 0);
  return Math.max(0, kick + into * 60 + 30);
}

/**
 * Build tags from match events. Each event: { minute, added, type, side, team, player, note }.
 * Clips are widened to at least 40 s before and 25 s after, because a match minute
 * only locates an event to within a minute.
 */
export function autoTags(project, events, newId, duration = Infinity) {
  const tags = [], skipped = [], codes = [...project.codes];
  for (const ev of events) {
    const label = eventCodes[ev.type];
    if (!label) { skipped.push(`${ev.type} at ${ev.minute}'`); continue; }
    const t = eventVideoTime(ev.minute, ev.added, project.kickoffs);
    if (t === null) { skipped.push(`${label} at ${ev.minute}' (mark the ${ev.minute > 45 ? "second" : "first"}-half kick-off)`); continue; }
    if (t > duration) { skipped.push(`${label} at ${ev.minute}' (after the end of the video)`); continue; }
    let code = codes.find((c) => c.label === label);
    if (!code) {
      if (codes.length >= 60) { skipped.push(`${label}: the code window is full`); continue; }
      code = { label, key: "", lead: 12, lag: 8, color: palette[codes.length % palette.length] };
      codes.push(code);
    }
    const start = Math.max(0, t - Math.max(40, code.lead)), end = Math.min(duration, t + Math.max(25, code.lag));
    const clock = `${ev.minute}${ev.added ? `+${ev.added}` : ""}'`;
    tags.push({
      id: newId(), category: label, time: t, start, end: end > t ? end : null, side: ev.side || "", outcome: "",
      team: ev.side ? project.teams[ev.side].name : (ev.team || "").slice(0, 100), player: (ev.player || "").slice(0, 100),
      notes: [`Auto-tag from match minute ${clock}; timing approximate (about ±30 s), adjust the clip if needed.`, ev.note].filter(Boolean).join(" ").slice(0, 2000),
      location: null, target: null, freeze: 0, drawings: [], calibration: null,
    });
  }
  return { tags, codes, skipped };
}

/** Parse an events CSV with columns minute, added, type, team (home/away), player, note. */
export function eventsFromMatchCsv(text) {
  const rows = parseCsv(text);
  if (!rows.length) return { events: [], errors: ["The file is empty."] };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name) => head.indexOf(name);
  const cell = (r, name) => (col(name) >= 0 ? (r[col(name)] || "").trim() : "");
  if (col("minute") < 0 || col("type") < 0) return { events: [], errors: ["Columns minute and type are required."] };
  const events = [], errors = [];
  rows.slice(1).forEach((r, i) => {
    if (r.every((c) => !c.trim())) return;
    const minute = Number(cell(r, "minute")), added = cell(r, "added") ? Number(cell(r, "added")) : 0;
    const type = cell(r, "type").toLowerCase().replace(/[\s-]+/g, "_");
    const team = cell(r, "team");
    const side = /^home$/i.test(team) ? "home" : /^away$/i.test(team) ? "away" : "";
    if (!Number.isInteger(minute) || minute < 1 || minute > 130 || !Number.isInteger(added) || added < 0 || added > 30) { errors.push(`Row ${i + 2}: invalid minute.`); return; }
    events.push({ minute, added, type, side, team: side ? "" : team, player: cell(r, "player"), note: cell(r, "note") });
  });
  return { events, errors };
}
