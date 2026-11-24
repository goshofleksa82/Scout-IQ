import test from "node:test";
import assert from "node:assert/strict";
import { forwardApi } from "../lib/proxy.ts";
test("proxy forwards only the ScoutIQ cookie and rewrites cookie scope", async () => {
  const request = new Request("https://scout.example/api/auth/refresh", {
    method: "POST",
    headers: {
      Origin: "https://scout.example",
      Cookie: "hosting_identity=private; scoutiq_refresh=opaque; other=private",
    },
  });
  const response = await forwardApi(
    request,
    ["auth", "refresh"],
    "https://backend.example",
    async (url, options) => {
      assert.equal(url.href, "https://backend.example/auth/refresh");
      assert.equal(options.headers.get("cookie"), "scoutiq_refresh=opaque");
      assert.equal(options.redirect, "manual");
      return new Response("{}", {
        headers: {
          "Content-Type": "application/json",
          "Set-Cookie":
            "scoutiq_refresh=new; Path=/auth; HttpOnly; Secure; SameSite=Lax",
        },
      });
    },
  );
  assert.match(response.headers.get("set-cookie"), /Path=\/api\/auth/);
  assert.match(response.headers.get("set-cookie"), /HttpOnly/);
});
test("proxy rejects cross-origin requests, traversal and missing configuration", async () => {
  assert.equal(
    (
      await forwardApi(
        new Request("https://scout.example/api/auth/refresh", {
          method: "POST",
          headers: { Origin: "https://evil.example" },
        }),
        ["auth", "refresh"],
        "https://backend.example",
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await forwardApi(
        new Request("https://scout.example/api/players"),
        ["players", ".."],
        "https://backend.example",
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await forwardApi(
        new Request("https://scout.example/api/players"),
        ["players"],
        undefined,
      )
    ).status,
    503,
  );
});
