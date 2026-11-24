import { test } from "node:test";
import assert from "node:assert/strict";
import { setAccessToken } from "../lib/api.ts";
import { recordFeature, feedbackValues } from "../lib/product.ts";
test("feature collection sends no event without consent and contains no extra metadata", async () => {
  setAccessToken("software-test-token");
  const calls = [];
  const client = async (path, options) => {
    calls.push([path, options]);
    return { analytics_opt_in: false };
  };
  await recordFeature("comparison_opened", client);
  assert.deepEqual(
    calls.map((c) => c[0]),
    ["/product/preferences"],
  );
  calls.length = 0;
  await recordFeature("comparison_opened", async (path, options) => {
    calls.push([path, options]);
    return { analytics_opt_in: true };
  });
  assert.deepEqual(JSON.parse(calls[1][1].body), {
    event: "comparison_opened",
  });
  setAccessToken(null);
});
test("feedback validation keeps useful descriptions within limits", () => {
  const value = {
    category: "usability",
    area: "comparison",
    rating: 3,
    message: "  A useful description of the issue. ",
    follow_up: false,
  };
  assert.equal(
    feedbackValues(value).message,
    "A useful description of the issue.",
  );
  assert.throws(() => feedbackValues({ ...value, rating: 6 }), /rating/);
  assert.throws(
    () => feedbackValues({ ...value, message: "short" }),
    /10–3,000/,
  );
});
