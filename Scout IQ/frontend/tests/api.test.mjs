import test from "node:test";
import assert from "node:assert/strict";
import { api, ApiError, queryString } from "../lib/api.ts";
test("query parameters preserve zero and encode values safely", () => {
  assert.equal(
    queryString({ min_goals: 0, name: "A & B", ignored: "", page: null }),
    "?min_goals=0&name=A+%26+B",
  );
});
test("API requests use the same-origin proxy and return typed JSON", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "/api/players");
    assert.equal(options.credentials, "include");
    return Response.json({ total: 5 });
  };
  try {
    assert.deepEqual(await api("/players"), { total: 5 });
  } finally {
    globalThis.fetch = original;
  }
});
test("validation and network errors produce usable error states", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () =>
      Response.json(
        { detail: [{ loc: ["query", "page"], msg: "Must be positive" }] },
        { status: 422 },
      );
    await assert.rejects(
      api("/players"),
      (error) =>
        error instanceof ApiError &&
        error.status === 422 &&
        error.message.includes("page"),
    );
    globalThis.fetch = async () => {
      throw new TypeError("network");
    };
    await assert.rejects(
      api("/players"),
      (error) => error.status === 0 && error.message.includes("connection"),
    );
  } finally {
    globalThis.fetch = original;
  }
});
