import test from "node:test";
import assert from "node:assert/strict";
import { clubIds, clubQuery, clubComparison, clubHue } from "../lib/clubs.ts";
import { forwardApi } from "../lib/proxy.ts";
const sample = (id = 1) => ({
  club: { id, competition_id: 3 },
  season_id: 7,
  status: "available",
  data_source: "provider",
  summary: { played: 38, goals_per_game: 0 },
});
test("club URL selections are bounded, unique and valid", () => {
  assert.deepEqual(clubIds("2,2,3,x,-1,0,4,5,6"), [2, 3, 4, 5]);
  assert.deepEqual(clubIds(null), []);
});
test("club queries encode literal filters and reject invalid ranges", () => {
  assert.equal(
    new URLSearchParams(
      clubQuery({ name: " A & B ", page: "2", sort_by: "matches" }),
    ).get("name"),
    "A & B",
  );
  for (const bad of [
    { page: "-1" },
    { page: "NaN" },
    { page_size: "61" },
    { sort_by: "budget" },
  ])
    assert.throws(() => clubQuery(bad));
});
test("club comparisons require compatible evidence without turning zero into missing", () => {
  const a = sample(),
    b = sample(2);
  assert.equal(clubComparison([a, b]).eligible, true);
  assert.equal(clubComparison([a]).eligible, false);
  for (const incompatible of [
    { ...b, season_id: 8 },
    { ...b, club: { id: 2, competition_id: 4 } },
    { ...b, data_source: "other" },
    { ...b, status: "no_results" },
  ])
    assert.equal(clubComparison([a, incompatible]).eligible, false);
});
test("typographic club artwork is deterministic", () => {
  assert.equal(clubHue("Arsenal"), clubHue("Arsenal"));
  assert.ok(
    clubHue("Manchester City") >= 0 && clubHue("Manchester City") <= 360,
  );
});
test("club directory is reachable through the same-origin API proxy", async () => {
  const response = await forwardApi(
    new Request("http://scout.local/api/club-directory?name=City"),
    ["club-directory"],
    "http://backend.local",
    async (url) => {
      assert.equal(url.href, "http://backend.local/club-directory?name=City");
      return Response.json({ total: 1 });
    },
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).total, 1);
});
