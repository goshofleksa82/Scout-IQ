import test from "node:test";
import assert from "node:assert/strict";
import {
  eventsCsv, projectSchema, formatTime, parseProject, emptyProject, clipBounds, codeForKey,
  filterEvents, neighbour, summarize, playerSummary, homography, projectPoint, calibrationError,
  measure, pitchLandmarks, eventsFromCsv, parseCsv, thirds,
} from "../lib/video-project.mjs";

const v1Event = { id:"a869f0a8-3485-4030-a68c-c658998cb570", category:"Shot", time:1, end:2,
  player:"=1+1", team:"A,B", notes:'One "note"', drawings:[] };
const v1 = { version:1, title:"Test", match:"Example", videoName:"match.mp4", categories:["Shot"], events:[v1Event] };

let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const ev = (over = {}) => ({ id: id(), category: "Shot", time: 10, start: 6, end: 14, side: "", outcome: "", team: "", player: "", notes: "",
  location: null, target: null, freeze: 3, drawings: [], calibration: null, ...over });
const v2 = (events) => ({ ...emptyProject(), events });

test("v1 projects migrate to v2 and keep their tags", () => {
  const p = parseProject(JSON.parse(JSON.stringify(v1)));
  assert.equal(p.version, 2);
  assert.equal(p.events[0].start, 1);
  assert.equal(p.events[0].end, 2);
  assert.equal(p.codes[0].label, "Shot");
  assert.equal(p.codes[0].key, "2");
  assert.equal(formatTime(64.51), "1:04.5");
});

test("v2 projects round-trip", () => {
  const p = v2([ev({ drawings: [{ id: id(), kind: "Freehand", a: {x:1,y:1}, b: {x:2,y:2}, points: [{x:1,y:1},{x:2,y:2}], text: "", color: "#123abc", width: 1, keys: [{ t: 0, a: {x:1,y:1}, b: {x:2,y:2} }], show: [-1, 2], tracked: false }] })]);
  assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(p))), p);
});

test("rejects backwards clips, duplicate IDs and clashing hotkeys", () => {
  assert.throws(() => parseProject({ ...v1, events: [{ ...v1Event, end: .5 }] }));
  assert.throws(() => parseProject({ ...v1, events: [v1Event, v1Event] }));
  assert.equal(projectSchema.safeParse(v2([ev({ start: 11 })])).success, false);
  const clash = emptyProject(); clash.codes[1].key = clash.codes[0].key;
  assert.equal(projectSchema.safeParse(clash).success, false);
  const reserved = emptyProject(); reserved.codes[0].key = "k";
  assert.equal(projectSchema.safeParse(reserved).success, false);
});

test("clip bounds apply lead and lag and stay inside the video", () => {
  assert.deepEqual(clipBounds(10, { lead: 4, lag: 6 }, 100), { start: 6, end: 16 });
  assert.deepEqual(clipBounds(2, { lead: 4, lag: 6 }, 5), { start: 0, end: 5 });
  assert.deepEqual(clipBounds(5, { lead: 0, lag: 0 }, 100), { start: 5, end: null });
});

test("hotkeys resolve to codes and reserved keys never do", () => {
  const { codes } = emptyProject();
  assert.equal(codeForKey(codes, "2").label, "Shot");
  assert.equal(codeForKey(codes, "Q").label, "Offside");
  assert.equal(codeForKey(codes, "k"), undefined);
});

test("filtering, neighbours and summaries", () => {
  const events = [ev({ time: 30, start: 28, side: "home", outcome: "success", player: "Ana" }), ev({ time: 10, start: 8, side: "away", outcome: "fail" }),
    ev({ category: "Pass", time: 20, start: 18, side: "home", outcome: "fail", player: "Ana", location: { x: 80, y: 50 } })];
  assert.deepEqual(filterEvents(events, { side: "home" }).map((e) => e.time), [20, 30]);
  assert.deepEqual(filterEvents(events, { query: "ana", category: "Shot" }).map((e) => e.time), [30]);
  assert.equal(neighbour(events, 10, 1), 20);
  assert.equal(neighbour(events, 20, -1), 10);
  assert.equal(neighbour(events, 30, 1), undefined);
  const shot = summarize(v2(events)).find((r) => r.category === "Shot");
  assert.deepEqual([shot.total, shot.home, shot.away, shot.successRate], [2, 1, 1, .5]);
  assert.equal(playerSummary(v2(events))[0].total, 2);
  assert.deepEqual(thirds(events).home, [0, 0, 1]);
});

test("homography recovers a known projective mapping and measures metres", () => {
  const H0 = [0.9, 0.12, 5, -0.05, 0.7, 3, 0.001, 0.002, 1];
  const fwd = (p) => projectPoint(H0, p);
  const marks = pitchLandmarks().slice(0, 4).concat(pitchLandmarks().slice(6, 7));
  // Build image points by inverting through a synthetic camera: sample image points and map with H0.
  const images = [{x:10,y:10},{x:90,y:12},{x:85,y:88},{x:12,y:80},{x:50,y:50}];
  const pairs = images.map((image, i) => ({ landmark: marks[i].name, image, pitch: fwd(image) }));
  const H = homography(pairs);
  assert.ok(H);
  for (const p of pairs) {
    const q = projectPoint(H, p.image);
    assert.ok(Math.abs(q.x - p.pitch.x) < 1e-6 && Math.abs(q.y - p.pitch.y) < 1e-6);
  }
  assert.ok(calibrationError(H, pairs) < 1e-6);
  const d = measure({ pairs }, images[0], images[1]);
  const expected = Math.hypot(fwd(images[0]).x - fwd(images[1]).x, fwd(images[0]).y - fwd(images[1]).y);
  assert.ok(Math.abs(d - expected) < 1e-6);
  assert.equal(homography(pairs.slice(0, 3)), null);
  assert.equal(homography([...pairs.slice(0, 3), pairs[0]]), null, "degenerate input is rejected");
});

test("pitch landmarks follow the laws-of-the-game dimensions", () => {
  const marks = Object.fromEntries(pitchLandmarks(105, 68).map((m) => [m.name, m]));
  assert.deepEqual([marks["Centre spot"].x, marks["Centre spot"].y], [52.5, 34]);
  assert.equal(marks["Right penalty spot"].x, 94);
  assert.ok(Math.abs(marks["left penalty area, top corner"].y - (34 - 20.16)) < 1e-9);
});

test("CSV escapes quotes, neutralizes expressions and round-trips", () => {
  const p = parseProject(v1);
  const out = eventsCsv(p);
  assert.match(out, /"'=1\+1"/);
  assert.match(out, /"One ""note"""/);
  assert.match(out, /"1\.000","1\.000","2\.000"/);
  const back = eventsFromCsv(out, id);
  assert.deepEqual(back.errors, []);
  assert.equal(back.events[0].player, "=1+1");
  assert.equal(back.events[0].notes, 'One "note"');
  assert.equal(back.events[0].end, 2);
  const proj = { ...p, events: back.events };
  assert.equal(projectSchema.safeParse(proj).success, true);
});

test("CSV import reports bad rows instead of guessing", () => {
  const { events, errors } = eventsFromCsv("time,category,side\n5,Shot,HOME\n,Pass,away\n7,Pass,left\n", id);
  assert.equal(events.length, 2);
  assert.equal(events[0].side, "home");
  assert.equal(events[1].side, "");
  assert.equal(errors.length, 1);
  assert.deepEqual(eventsFromCsv("a,b\n1,2", id).events, []);
  assert.deepEqual(parseCsv('"a,b",c\r\n"x ""y""",z'), [["a,b", "c"], ['x "y"', "z"]]);
});
