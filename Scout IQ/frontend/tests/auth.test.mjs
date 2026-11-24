import test from "node:test";
import assert from "node:assert/strict";
import {
  api,
  currentUser,
  loginSession,
  getAccessToken,
  setAccessToken,
  allowSessionRestore,
  forgetSession,
  refreshSession,
  safeReturnPath,
} from "../lib/api.ts";

test("concurrent unauthorized requests share one rotating refresh", async () => {
  const original = globalThis.fetch;
  let refreshes = 0;
  allowSessionRestore();
  setAccessToken("old");
  globalThis.fetch = async (url, options) => {
    if (url === "/api/auth/refresh") {
      refreshes++;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return Response.json({ access_token: "new" });
    }
    return options.headers.get("Authorization") === "Bearer new"
      ? Response.json({ id: 1 })
      : Response.json({ detail: "expired" }, { status: 401 });
  };
  try {
    const results = await Promise.all([api("/users/me"), api("/users/me")]);
    assert.equal(refreshes, 1);
    assert.deepEqual(results, [{ id: 1 }, { id: 1 }]);
  } finally {
    setAccessToken(null);
    globalThis.fetch = original;
  }
});
test("logout during refresh cannot resurrect the access token", async () => {
  const original = globalThis.fetch;
  let release;
  let started;
  const began = new Promise((resolve) => {
    started = resolve;
  });
  const wait = new Promise((resolve) => {
    release = resolve;
  });
  allowSessionRestore();
  setAccessToken("old");
  globalThis.fetch = async () => {
    started();
    await wait;
    return Response.json({ access_token: "unexpected" });
  };
  try {
    const pending = refreshSession();
    await began;
    forgetSession();
    release();
    assert.equal(await pending, null);
    assert.equal(getAccessToken(), null);
  } finally {
    allowSessionRestore();
    globalThis.fetch = original;
  }
});
test("incorrect login credentials never trigger token refresh", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return Response.json({ detail: "Invalid credentials" }, { status: 401 });
  };
  try {
    await assert.rejects(
      api("/auth/login", { method: "POST" }),
      (error) => error.status === 401,
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
  }
});
test("return destinations cannot navigate off-site or into the API", () => {
  for (const value of [
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/api/auth/refresh",
  ])
    assert.equal(safeReturnPath(value), "/");
  assert.equal(safeReturnPath("/account?tab=profile"), "/account?tab=profile");
});
test("logout while a refresh body is arriving cannot restore a token", async () => {
  const original = globalThis.fetch;
  let release;
  let started;
  const began = new Promise((resolve) => {
    started = resolve;
  });
  const wait = new Promise((resolve) => {
    release = resolve;
  });
  allowSessionRestore();
  setAccessToken("old");
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => {
      started();
      await wait;
      return { access_token: "unexpected" };
    },
  });
  try {
    const pending = refreshSession();
    await began;
    forgetSession();
    release();
    assert.equal(await pending, null);
    assert.equal(getAccessToken(), null);
  } finally {
    allowSessionRestore();
    globalThis.fetch = original;
  }
});
test("cancelled sign-in cannot overwrite a logged-out session", async () => {
  const original = globalThis.fetch;
  let release;
  let started;
  const began = new Promise((resolve) => {
    started = resolve;
  });
  const wait = new Promise((resolve) => {
    release = resolve;
  });
  globalThis.fetch = async () => {
    started();
    await wait;
    return Response.json({ access_token: "unexpected" });
  };
  try {
    const pending = loginSession("synthetic_user", "synthetic-test-password");
    await began;
    forgetSession();
    release();
    await assert.rejects(pending, (error) => error.status === 401);
    assert.equal(getAccessToken(), null);
  } finally {
    allowSessionRestore();
    globalThis.fetch = original;
  }
});
test("a late current-user response cannot restore a previous identity", async () => {
  const original = globalThis.fetch;
  let release;
  let started;
  const began = new Promise((resolve) => {
    started = resolve;
  });
  const wait = new Promise((resolve) => {
    release = resolve;
  });
  allowSessionRestore();
  setAccessToken("old");
  globalThis.fetch = async () => {
    started();
    await wait;
    return Response.json({ id: 1, username: "previous" });
  };
  try {
    const pending = currentUser();
    await began;
    forgetSession();
    release();
    await assert.rejects(pending, (error) => error.status === 401);
  } finally {
    allowSessionRestore();
    globalThis.fetch = original;
  }
});
