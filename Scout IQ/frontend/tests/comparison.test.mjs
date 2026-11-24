import { test } from "node:test";
import assert from "node:assert/strict";
import {
  comparisonEligibility,
  radarRows,
  selectedPlayers,
} from "../lib/comparison.ts";
const players = [{ position: "ST" }, { position: "CF" }],
  samples = [
    { totals: { minutes_played: 450 }, data_sources: ["licensed"] },
    { totals: { minutes_played: 900 }, data_sources: ["licensed"] },
  ];
test("comparison requires shared position, source and sufficient known minutes", () => {
  assert.equal(comparisonEligibility(players, samples, 450).eligible, true);
  assert.equal(
    comparisonEligibility(
      [{ position: "ST" }, { position: "GK" }],
      samples,
      450,
    ).eligible,
    false,
  );
  assert.equal(
    comparisonEligibility(
      players,
      [samples[0], { ...samples[1], data_sources: ["other"] }],
      450,
    ).eligible,
    false,
  );
  assert.equal(
    comparisonEligibility(
      players,
      [samples[0], { ...samples[1], totals: { minutes_played: null } }],
      450,
    ).eligible,
    false,
  );
  assert.equal(comparisonEligibility(players, samples, 901).eligible, false);
});
test("radar keeps observed zero and excludes incomplete axes", () => {
  const rows = radarRows(["a", "b", "c"], {
    a: [0, 100],
    b: [null, 50],
    c: [50, 50],
  });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].player0, 0);
  assert.equal(rows[0].player1, 100);
});
test("selection cannot duplicate, exceed four or include invalid player ids", () => {
  assert.deepEqual(selectedPlayers("1,1,2,-3,nan,3,4,5"), [1, 2, 3, 4]);
});
