import { test } from "node:test";
import assert from "node:assert/strict";
import { watchlistValues } from "../lib/workflows.ts";
import { emptyReport, reportValues } from "../lib/workflows.ts";
test("watchlist forms normalize names and enforce limits before submission", () => {
  assert.deepEqual(watchlistValues(" Targets ", " Brief "), {
    name: "Targets",
    description: "Brief",
  });
  assert.throws(() => watchlistValues("  ", ""), /name/);
  assert.throws(() => watchlistValues("x".repeat(101), ""), /name/);
  assert.throws(() => watchlistValues("A", "x".repeat(1001)), /description/);
});
test("report validation preserves unknown observations and rejects invalid recommendations", () => {
  const value = reportValues({
    ...emptyReport,
    title: " Test report ",
    technical: "  Observation  ",
  });
  assert.equal(value.title, "Test report");
  assert.equal(value.technical, "Observation");
  assert.equal(value.observed_on, null);
  assert.equal(value.tactical, "");
  assert.throws(
    () =>
      reportValues({ ...emptyReport, title: "A", recommendation: "invented" }),
    /recommendation/,
  );
  assert.throws(
    () =>
      reportValues({ ...emptyReport, title: "A", summary: "x".repeat(4001) }),
    /4,000/,
  );
});
test("editing a report sends only editable content, never ownership or revision metadata", () => {
  const result = reportValues({
    ...emptyReport,
    title: "A",
    id: 1,
    author_id: 2,
    version: 3,
  });
  assert.deepEqual(Object.keys(result).sort(), Object.keys(emptyReport).sort());
});
