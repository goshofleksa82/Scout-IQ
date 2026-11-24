const ALLOWED = new Set([
  "auth",
  "users",
  "players",
  "football-archive",
  "analytics",
  "clubs",
  "club-directory",
  "competitions",
  "seasons",
  "matches",
  "imports",
  "watchlists",
  "reports",
  "prospects",
  "admin",
  "audit",
  "feedback",
  "product",
  "health",
]);
export async function forwardApi(
  request: Request,
  path: string[],
  origin: string | undefined,
  fetcher = fetch,
): Promise<Response> {
  const failure = (detail: string, status: number) =>
    Response.json(
      { detail },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  if (!origin)
    return failure("ScoutIQ's data service is not connected yet.", 503);
  if (
    !path.length ||
    !ALLOWED.has(path[0]) ||
    path.some((part) => part === ".." || part === "." || part.includes("/"))
  )
    return failure("Unknown API route", 404);
  const front = new URL(request.url);
  if (
    request.headers.get("Origin") &&
    request.headers.get("Origin") !== front.origin
  )
    return failure("Untrusted request origin", 403);
  let upstream: URL;
  try {
    upstream = new URL(origin);
  } catch {
    return failure("The data service configuration is invalid.", 503);
  }
  if (
    !["https:", "http:"].includes(upstream.protocol) ||
    upstream.username ||
    upstream.password
  )
    return failure("The data service configuration is invalid.", 503);
  const target = new URL(
    `/${path.map(encodeURIComponent).join("/")}${front.search}`,
    upstream.origin,
  );
  const headers = new Headers();
  for (const name of ["Accept", "Content-Type", "Authorization", "Origin"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  // Hosting-platform identity cookies must never reach the football API.
  const refresh = request.headers
    .get("Cookie")
    ?.match(/(?:^|;\s*)scoutiq_refresh=([^;]+)/)?.[1];
  if (refresh) headers.set("Cookie", `scoutiq_refresh=${refresh}`);
  let body: ArrayBuffer | undefined;
  if (!["GET", "HEAD"].includes(request.method) && request.body) {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 2 * 1024 * 1024) {
        await reader.cancel();
        return failure("Request exceeds the 2 MiB limit", 413);
      }
      chunks.push(part.value);
    }
    const merged = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    body = merged.buffer;
  }
  let response: Response;
  try {
    response = await fetcher(target, {
      method: request.method,
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    return failure(
      "ScoutIQ's data service is temporarily unavailable. Please try again.",
      503,
    );
  }
  const output = new Headers({ "Cache-Control": "no-store" });
  const type = response.headers.get("Content-Type");
  if (type) output.set("Content-Type", type);
  for (const name of ["X-Request-ID", "Retry-After"]) {
    const value = response.headers.get(name);
    if (value) output.set(name, value);
  }
  for (const cookie of response.headers.getSetCookie())
    if (cookie.startsWith("scoutiq_refresh="))
      output.append(
        "Set-Cookie",
        cookie
          .replace(/;\s*Path=\/auth\b/gi, "; Path=/api/auth")
          .replace(/;\s*Domain=[^;]+/gi, ""),
      );
  const location = response.headers.get("Location");
  if (location) {
    const destination = new URL(location, target);
    if (destination.origin !== upstream.origin)
      return failure("Unexpected data service redirect", 502);
    output.set("Location", `/api${destination.pathname}${destination.search}`);
  }
  return new Response(response.body, {
    status: response.status,
    headers: output,
  });
}
