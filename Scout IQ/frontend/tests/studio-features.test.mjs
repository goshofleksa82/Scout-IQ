import test from "node:test";
import assert from "node:assert/strict";
import {
  autoTags, emptyProject, eventVideoTime, eventsFromMatchCsv, markAt, parseProject, projectSchema, setKey, showWindow, visibleMarks,
} from "../lib/video-project.mjs";
import { locate, patch, toGray, trackFrames } from "../lib/tracking.mjs";

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mark = (fields = {}) => ({ id: id(1), kind: "Spotlight", a: { x: 10, y: 10 }, b: { x: 12, y: 10 }, points: [], text: "", color: "#ffd67c", width: .55, keys: [], show: null, tracked: false, ...fields });

test("old projects without keyframes, angles or kick-offs still open", () => {
  const p = emptyProject();
  delete p.angles; delete p.kickoffs;
  const parsed = parseProject({ ...p, events: [{ id: id(9), category: "Goal", time: 5, start: 1, end: 9, team: "", player: "", notes: "",
    drawings: [{ id: id(2), kind: "Arrow", a: { x: 1, y: 1 }, b: { x: 5, y: 5 }, color: "#ffffff" }] }] });
  assert.deepEqual(parsed.angles, []);
  assert.deepEqual(parsed.kickoffs, { first: null, second: null });
  assert.deepEqual(parsed.events[0].drawings[0].keys, []);
  assert.equal(parsed.events[0].drawings[0].show, null);
});

test("keyframes interpolate positions and move freehand points with them", () => {
  let m = mark({ kind: "Freehand", points: [{ x: 10, y: 10 }, { x: 11, y: 12 }] });
  m = setKey(m, 0, { x: 10, y: 10 }, { x: 12, y: 10 });
  m = setKey(m, 2, { x: 30, y: 20 }, { x: 32, y: 20 });
  const mid = markAt(m, 1);
  assert.deepEqual(mid.a, { x: 20, y: 15 });
  assert.deepEqual(mid.points[1], { x: 21, y: 17 });
  assert.deepEqual(markAt(m, -5).a, { x: 10, y: 10 });
  assert.deepEqual(markAt(m, 9).a, { x: 30, y: 20 });
  assert.equal(setKey(m, 2.01, m.a, m.b).keys.length, 2, "a key within 1/50 s replaces the old one");
  assert.deepEqual(showWindow(m), [0, 2]);
});

test("classic drawings only show on the tagged frame; windowed ones during their window", () => {
  const classic = mark({ id: id(3) }), windowed = mark({ id: id(4), show: [-1, 2] });
  const at = (t, o) => visibleMarks([classic, windowed], 10, t, o).map((m) => m.id);
  assert.deepEqual(at(10), [id(3), id(4)]);
  assert.deepEqual(at(11.5), [id(4)]);
  assert.deepEqual(at(13), []);
  assert.deepEqual(at(13, { frozen: true }), [id(3)]);
  assert.deepEqual(at(30, { editing: true }), [id(3), id(4)]);
  assert.ok(projectSchema.safeParse({ ...emptyProject(), events: [{ id: id(5), category: "Goal", time: 10, start: 5, end: 15, side: "", outcome: "", team: "", player: "", notes: "",
    location: null, target: null, freeze: 3, drawings: [windowed], calibration: null }] }).success);
});

test("match minutes map onto the video using both kick-offs", () => {
  const k = { first: 120, second: 3600 };
  assert.equal(eventVideoTime(1, 0, k), 150);
  assert.equal(eventVideoTime(23, 0, k), 120 + 22 * 60 + 30);
  assert.equal(eventVideoTime(45, 2, k), 120 + 46 * 60 + 30);
  assert.equal(eventVideoTime(46, 0, k), 3630);
  assert.equal(eventVideoTime(90, 3, k), 3600 + 47 * 60 + 30);
  assert.equal(eventVideoTime(60, 0, { first: 120, second: null }), null);
});

test("auto-tags create missing codes, widen clips and report skipped events", () => {
  const p = { ...emptyProject(), kickoffs: { first: 60, second: null } };
  let n = 10;
  const { tags, codes, skipped } = autoTags(p, [
    { minute: 12, added: 0, type: "goal", side: "home", team: "", player: "A. Striker", note: "Assist: B. Mover." },
    { minute: 30, added: 0, type: "yellow_card", side: "away", team: "", player: "C. Back", note: "" },
    { minute: 70, added: 0, type: "goal", side: "away", team: "", player: "D. Nine", note: "" },
    { minute: 40, added: 0, type: "throw_in", side: "", team: "", player: "", note: "" },
  ], () => id(n++), 6000);
  assert.equal(tags.length, 2);
  assert.ok(codes.some((c) => c.label === "Yellow card" && c.key === ""));
  const goal = tags[0];
  assert.equal(goal.time, 60 + 11 * 60 + 30);
  assert.ok(goal.time - goal.start >= 40 && goal.end - goal.time >= 25);
  assert.equal(goal.team, "Home");
  assert.match(goal.notes, /12'.*approximate.*Assist: B\. Mover/);
  assert.equal(skipped.length, 2);
  assert.ok(projectSchema.safeParse({ ...p, codes, events: tags }).success);
});

test("events CSV accepts flexible types and rejects bad minutes", () => {
  const { events, errors } = eventsFromMatchCsv("Minute,Added,Type,Team,Player\n12,,Goal,home,A\n45,2,yellow card,Away,B\nx,0,goal,home,C\n67,0,substitution,Visitors FC,D\n");
  assert.equal(events.length, 3);
  assert.deepEqual(events[1], { minute: 45, added: 2, type: "yellow_card", side: "away", team: "", player: "B", note: "" });
  assert.equal(events[2].team, "Visitors FC");
  assert.equal(errors.length, 1);
  assert.match(eventsFromMatchCsv("time,what\n1,goal").errors[0], /minute and type/);
});

/* ---------------- tracker core ---------------- */

function frameWithBlob(w, h, cx, cy, size = 4, noise = 0) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const inBlob = Math.abs(x - cx) <= size && Math.abs(y - cy) <= size * 2;
    const stripe = inBlob && y < cy ? 40 : 0; // a two-tone "shirt" so the template has structure
    const g = inBlob ? 230 - stripe : 60 + ((x * 7 + y * 13) % 17) + (noise ? (x * y) % noise : 0);
    rgba[i] = rgba[i + 1] = rgba[i + 2] = g; rgba[i + 3] = 255;
  }
  return toGray(rgba, w, h);
}

test("the tracker follows a moving player-like patch", () => {
  const w = 80, h = 60, path = [[20, 30], [23, 31], [26, 31], [29, 32], [33, 33], [36, 33]];
  const frames = path.map(([x, y]) => frameWithBlob(w, h, x, y));
  const result = trackFrames(frames, w, h, { x: 20, y: 30 }, { r: 6, search: 8 });
  assert.equal(result.length, path.length);
  result.forEach((p, i) => { assert.ok(Math.abs(p.x - path[i][0]) <= 1 && Math.abs(p.y - path[i][1]) <= 1, `frame ${i}: ${p.x},${p.y}`); });
});

test("the tracker stops instead of guessing when the player disappears", () => {
  const w = 80, h = 60;
  const empty = toGray(new Uint8ClampedArray(w * h * 4).fill(90), w, h);
  const frames = [frameWithBlob(w, h, 20, 30), frameWithBlob(w, h, 22, 30), empty, frameWithBlob(w, h, 26, 30)];
  assert.equal(trackFrames(frames, w, h, { x: 20, y: 30 }, { r: 6, search: 8 }).length, 2);
  assert.equal(patch(frames[0], w, h, 2, 2, 6), null, "patches leaving the frame are rejected");
  const hit = locate(frames[1], w, h, patch(frames[0], w, h, 20, 30, 6), 6, 20, 30, 6);
  assert.ok(hit.score > .9 && Math.abs(hit.x - 22) <= 1);
});
