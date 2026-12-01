import test from "node:test";
import assert from "node:assert/strict";
import { applyFormation, boardSchema, formations, interpolate, lineup, newBoard, runDistance } from "../lib/tactics.mjs";

test("every formation has eleven distinct on-pitch positions", () => {
  for (const [name, spots] of Object.entries(formations)) {
    assert.equal(spots.length, 11, name);
    assert.equal(new Set(spots.map(([x, y]) => `${x},${y}`)).size, 11, name);
    assert.ok(spots.every(([x, y]) => x >= 0 && x <= 50 && y >= 0 && y <= 100), name);
  }
});

test("a new board is valid, with the away side mirrored", () => {
  const b = newBoard();
  assert.equal(boardSchema.safeParse(b).success, true);
  assert.equal(b.players.length, 22);
  const home = lineup("home", "4-3-3")[0], away = lineup("away", "4-3-3")[0];
  assert.deepEqual(away, { x: 100 - home.x, y: 100 - home.y });
});

test("applying a formation moves only one side", () => {
  const b = newBoard("4-3-3", "4-4-2");
  const next = applyFormation(b, 0, "home", "3-5-2");
  assert.deepEqual(next.steps[0].positions.h2, { x: 18, y: 28 });
  assert.deepEqual(next.steps[0].positions.a2, b.steps[0].positions.a2);
});

test("interpolation eases between steps and reports run distances", () => {
  const b = newBoard();
  const from = b.steps[0];
  const to = { ...from, positions: { ...from.positions, h11: { x: 95, y: 85 } }, ball: { x: 90, y: 50 } };
  assert.deepEqual(interpolate(from, to, 0).positions.h11, from.positions.h11);
  assert.deepEqual(interpolate(from, to, 1).positions.h11, { x: 95, y: 85 });
  const mid = interpolate(from, to, .5);
  assert.equal(mid.positions.h11.x, (from.positions.h11.x + 95) / 2);
  assert.equal(mid.ball.x, 70);
  assert.ok(Math.abs(runDistance(from, to, "h11") - Math.hypot(.5 * 105, 0)) < 1e-9);
});

test("boards missing a position are rejected", () => {
  const b = newBoard();
  const { h1, ...rest } = b.steps[0].positions;
  assert.equal(boardSchema.safeParse({ ...b, steps: [{ ...b.steps[0], positions: rest }] }).success, false);
});
