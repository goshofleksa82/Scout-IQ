import { test } from "node:test";
import assert from "node:assert/strict";
import { discoveryQuery } from "../lib/discovery.ts";
test("combined discovery filters preserve boundaries and escape names", () => {
  const q = new URLSearchParams(
    discoveryQuery(
      { name: " A & B ", min_goals: "0", max_age: "25", position: "ST" },
      2,
      10,
      "goals",
      "desc",
    ),
  );
  assert.equal(q.get("name"), "A & B");
  assert.equal(q.get("min_goals"), "0");
  assert.equal(q.get("page"), "2");
  assert.equal(q.get("sort_by"), "goals");
  assert.equal(q.get("order"), "desc");
});
test("discovery rejects reversed and fractional ranges", () => {
  assert.throws(
    () => discoveryQuery({ min_age: "26", max_age: "20" }),
    /Minimum age/,
  );
  for (const value of ["-1", "1.5", "Infinity", "9007199254740992"])
    assert.throws(() => discoveryQuery({ min_minutes: value }), /whole/);
});
test("discovery allows only supported URL parameters and sorts", () => {
  const q = new URLSearchParams(
    discoveryQuery({ admin: "true" }, -1, 2, "password", "invalid"),
  );
  assert.equal(q.has("admin"), false);
  assert.equal(q.get("page"), "1");
  assert.equal(q.get("page_size"), "20");
  assert.equal(q.get("sort_by"), "name");
  assert.equal(q.get("order"), "asc");
});
