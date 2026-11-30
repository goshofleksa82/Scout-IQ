"""Fetch top-five-league data from API-Football into a local, resumable cache.

Designed for the free plan (100 requests/day, 10/minute): every response is
cached on disk, nothing is re-downloaded unless it is a current-season list
that has gone stale, and each run stops at a daily request budget. Run it once
a day until it reports that nothing is left to fetch, then run
``ops/api_football_build.py`` and ``ops/api_football_load.py``.

Order of work (most useful first):
  1. clubs per league-season,
  2. fixtures and results per league-season (current season refreshed daily),
  3. player lists with season totals, ages and positions,
  4. per-match player statistics, current season first, newest matches first,
  5. weekly refresh of current-season player lists.

The API key is read from API_FOOTBALL_KEY (environment or backend/.env) and is
never written to the cache or printed.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BACKEND = Path(__file__).resolve().parents[1]
DEFAULT_CACHE = BACKEND / "data" / "api-football"
BASE_URL = "https://v3.football.api-sports.io"

# API-Football league IDs for the five leagues requested.
LEAGUES = {
    39: ("Premier League", "England"),
    140: ("La Liga", "Spain"),
    135: ("Serie A", "Italy"),
    78: ("Bundesliga", "Germany"),
    61: ("Ligue 1", "France"),
}
# API-Football names a season by the year it starts: 2026 is 2026/27.
SEASONS = (2026, 2025, 2024)
CURRENT_SEASON = SEASONS[0]
FINISHED = {"FT", "AET", "PEN"}
FIXTURE_LIST_MAX_AGE = timedelta(hours=20)
PLAYER_LIST_MAX_AGE = timedelta(days=7)


class PlanLimitError(RuntimeError):
    """The provider refused a request because of the subscription plan."""


def cache_path(cache: Path, endpoint: str, params: dict) -> Path:
    name = "_".join(f"{key}-{params[key]}" for key in sorted(params)) or "all"
    return cache / endpoint.strip("/").replace("/", "__") / f"{name}.json"


def read_cached(path: Path):
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def is_stale(path: Path, max_age: timedelta) -> bool:
    if not path.exists():
        return True
    fetched = datetime.fromtimestamp(path.stat().st_mtime, timezone.utc)
    return datetime.now(timezone.utc) - fetched > max_age


class Client:
    def __init__(self, key: str, max_requests: int, min_interval: float, opener=urlopen):
        self.key = key
        self.max_requests = max_requests
        self.min_interval = min_interval
        self.opener = opener
        self.used = 0
        self.remaining: int | None = None
        self._last = 0.0

    def budget_left(self) -> bool:
        if self.used >= self.max_requests:
            return False
        return self.remaining is None or self.remaining > 0

    def get(self, endpoint: str, params: dict) -> dict:
        wait = self.min_interval - (time.monotonic() - self._last)
        if wait > 0:
            time.sleep(wait)
        url = f"{BASE_URL}/{endpoint.strip('/')}"
        if params:
            url += "?" + urlencode(params)
        request = Request(url, headers={"x-apisports-key": self.key, "Accept": "application/json"})
        try:
            with self.opener(request, timeout=40) as response:
                body = json.loads(response.read().decode("utf-8"))
                remaining = response.headers.get("x-ratelimit-requests-remaining")
        except HTTPError as error:
            raise RuntimeError(f"API-Football returned HTTP {error.code} for /{endpoint}") from None
        except URLError as error:
            raise RuntimeError(f"Could not reach API-Football: {error.reason}") from None
        finally:
            self._last = time.monotonic()
        self.used += 1
        if remaining is not None and remaining.lstrip("-").isdigit():
            self.remaining = int(remaining)
        errors = body.get("errors")
        if errors:
            message = "; ".join(f"{k}: {v}" for k, v in errors.items()) if isinstance(errors, dict) else "; ".join(map(str, errors))
            lowered = message.lower()
            if any(word in lowered for word in ("plan", "subscription", "access", "limit", "requests")):
                raise PlanLimitError(message)
            raise RuntimeError(f"API-Football rejected /{endpoint} {params}: {message}")
        return body


def save(path: Path, body: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    body = {**body, "_fetched_at": datetime.now(timezone.utc).isoformat()}
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(body, ensure_ascii=False), encoding="utf-8")
    temporary.replace(path)


def fixture_rows(cache: Path, league: int, season: int) -> list[dict]:
    body = read_cached(cache_path(cache, "fixtures", {"league": league, "season": season}))
    return body.get("response", []) if body else []


def planned_requests(cache: Path, leagues=LEAGUES, seasons=SEASONS):
    """Yield (endpoint, params, max_age) in priority order; max_age None = fetch once."""
    pairs = [(league, season) for season in seasons for league in leagues]
    for league, season in pairs:
        yield "teams", {"league": league, "season": season}, None
    for league, season in pairs:
        yield "fixtures", {"league": league, "season": season}, FIXTURE_LIST_MAX_AGE if season == CURRENT_SEASON else None
    for league, season in pairs:
        yield "players", {"league": league, "season": season, "page": 1}, None
    for league, season in pairs:
        first = read_cached(cache_path(cache, "players", {"league": league, "season": season, "page": 1}))
        total = (first or {}).get("paging", {}).get("total", 1) or 1
        for page in range(2, int(total) + 1):
            yield "players", {"league": league, "season": season, "page": page}, None
    for season in seasons:
        finished = [
            row for league in leagues for row in fixture_rows(cache, league, season)
            if row.get("fixture", {}).get("status", {}).get("short") in FINISHED
        ]
        finished.sort(key=lambda row: row["fixture"]["date"], reverse=True)
        for row in finished:
            yield "fixtures/players", {"fixture": row["fixture"]["id"]}, None
    for league in leagues:
        first = read_cached(cache_path(cache, "players", {"league": league, "season": CURRENT_SEASON, "page": 1}))
        total = (first or {}).get("paging", {}).get("total", 1) or 1
        for page in range(1, int(total) + 1):
            yield "players", {"league": league, "season": CURRENT_SEASON, "page": page}, PLAYER_LIST_MAX_AGE


def outstanding(cache: Path) -> list[tuple[str, dict]]:
    pending = []
    for endpoint, params, max_age in planned_requests(cache):
        path = cache_path(cache, endpoint, params)
        if not path.exists() or (max_age is not None and is_stale(path, max_age)):
            pending.append((endpoint, params))
    return pending


def run(cache: Path, client: Client, log=print) -> dict:
    cache.mkdir(parents=True, exist_ok=True)
    status = client.get("status", {})
    account = status.get("response") or {}
    plan = (account.get("subscription") or {}).get("plan", "unknown")
    requests_today = account.get("requests") or {}
    log(f"API-Football plan: {plan}; used today before this run: {requests_today.get('current', '?')}/{requests_today.get('limit_day', '?')}")
    if requests_today.get("limit_day") and requests_today.get("current") is not None:
        client.remaining = int(requests_today["limit_day"]) - int(requests_today["current"])
    fetched = 0
    stopped = None
    # The plan is regenerated after each request so newly cached fixture and
    # player lists immediately add their dependent requests.
    while client.budget_left():
        pending = outstanding(cache)
        if not pending:
            break
        endpoint, params = pending[0]
        try:
            body = client.get(endpoint, params)
        except PlanLimitError as error:
            stopped = f"Provider refused /{endpoint} {params}: {error}"
            break
        save(cache_path(cache, endpoint, params), body)
        fetched += 1
        if fetched % 10 == 0:
            log(f"  fetched {fetched} this run…")
    left = outstanding(cache)
    summary = {
        "plan": plan,
        "fetched_this_run": fetched,
        "requests_used_this_run": client.used,
        "outstanding_requests": len(left),
        "estimated_days_remaining": -(-len(left) // max(client.max_requests - 1, 1)) if left else 0,
        "stopped_because": stopped,
        "complete": not left,
    }
    return summary


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--cache", type=Path, default=DEFAULT_CACHE)
    parser.add_argument("--max-requests", type=int, default=95, help="requests to spend this run, including the status check (default 95 of the free 100)")
    parser.add_argument("--min-interval", type=float, default=6.5, help="seconds between requests (free plan allows 10/minute)")
    parser.add_argument("--plan-only", action="store_true", help="show what is left to fetch without calling the API")
    args = parser.parse_args(argv)
    if args.plan_only:
        left = outstanding(args.cache)
        by_endpoint: dict[str, int] = {}
        for endpoint, _ in left:
            by_endpoint[endpoint] = by_endpoint.get(endpoint, 0) + 1
        print(json.dumps({"outstanding_requests": len(left), "by_endpoint": by_endpoint}, indent=2))
        return 0
    from dotenv import load_dotenv
    load_dotenv(BACKEND / ".env")
    key = os.environ.get("API_FOOTBALL_KEY", "").strip()
    if not key:
        print("Set API_FOOTBALL_KEY in backend/.env (never commit it).", file=sys.stderr)
        return 2
    summary = run(args.cache, Client(key, args.max_requests, args.min_interval))
    print(json.dumps(summary, indent=2))
    return 1 if summary["stopped_because"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
