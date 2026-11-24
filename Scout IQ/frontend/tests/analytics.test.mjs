import { test } from "node:test";
import assert from "node:assert/strict";
import {
  metricValue,
  displayDate,
  positionGroup,
  statusText,
} from "../lib/analytics.ts";
test("dashboard preserves missing measurements, zero and precision", () => {
  assert.equal(metricValue(null), "—");
  assert.equal(metricValue(undefined), "—");
  assert.equal(metricValue(0), "0");
  assert.equal(metricValue(1.234), "1.23");
  assert.equal(metricValue(NaN), "—");
});
test("dashboard labels unknown dates and position groups honestly", () => {
  assert.equal(displayDate(null), "Not recorded");
  assert.equal(displayDate("invalid"), "Not recorded");
  assert.equal(positionGroup("st"), "strikers");
  assert.equal(positionGroup("unknown"), undefined);
  assert.match(statusText("missing_metrics"), /missing/);
});
