"""Transform the cached API-Football responses into a ScoutIQ dataset file.

Reads only the local cache written by ``ops/api_football_fetch.py``; it makes
no network requests and can be re-run at any time. The output records every
transformation choice and every omitted record so nothing is silently guessed.

Definitions
  * Seasons run 1 July to 30 June and are named like "2026/27".
  * Player position is API-Football's broad role (Goalkeeper/Defender/
    Midfielder/Attacker) mapped to GK/CB/CM/FW; specific roles are unknown.
  * Player age is calculated from the provider's birth date on the build date.
  * Player totals (goals/assists/minutes) are league totals summed across the
    imported seasons, as reported by the provider's season statistics.
  * Club spells are observed, not contractual: a player's spell at a club
    starts at the season start (or the first appearance after a mid-season
    move) and continues until the next observed club. Consecutive seasons at
    the same club are merged. The latest current-season spell stays open.
  * Per-match statistics come from the provider's fixture player statistics.
    A null counting value is treated as 0 only when other players in the same
    fixture have that metric recorded; otherwise it stays missing. Progressive
    passes/carries are not provided and stay missing.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from collections import defaultdict
from datetime import date, datetime, timedelta
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from ops.api_football_fetch import (
    CURRENT_SEASON, DEFAULT_CACHE, FINISHED, LEAGUES, SEASONS, cache_path, read_cached,
)

BACKEND = Path(__file__).resolve().parents[1]
DEFAULT_OUTPUT = BACKEND / "data" / "api-football-dataset.json"
SOURCE = "API-Football (api-sports.io)"
RIGHTS_BASIS = "API-Football subscription terms; for use within this ScoutIQ instance; not for redistribution"
POSITIONS = {"goalkeeper": "GK", "defender": "CB", "midfielder": "CM", "attacker": "FW",
             "g": "GK", "d": "CB", "m": "CM", "f": "FW"}
SCHEDULED = {"TBD", "NS"}
LIVE = {"1H", "HT", "2H", "ET", "BT", "P", "SUSP", "INT", "LIVE"}
COUNTING = ("shots", "passes_attempted", "passes_completed", "tackles")


def season_name(year: int) -> str:
    return f"{year}/{str(year + 1)[-2:]}"


def season_window(year: int) -> tuple[date, date]:
    return date(year, 7, 1), date(year + 1, 6, 30)


def age_on(birth: str | None, fallback, today: date):
    if birth:
        try:
            born = date.fromisoformat(birth[:10])
            return today.year - born.year - ((today.month, today.day) < (born.month, born.day))
        except ValueError:
            pass
    return fallback if isinstance(fallback, int) and fallback >= 0 else None


def as_int(value):
    if value is None or value == "":
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return int(value)
    text = str(value).strip()
    return int(text) if text.isdigit() else None


def pages(cache: Path, league: int, season: int):
    page = 1
    while True:
        body = read_cached(cache_path(cache, "players", {"league": league, "season": season, "page": page}))
        if body is None:
            return
        yield from body.get("response", [])
        if page >= int(body.get("paging", {}).get("total", 1) or 1):
            return
        page += 1


def raw_fixture_stats(entry: dict) -> dict:
    stats = (entry.get("statistics") or [{}])[0]
    games, goals = stats.get("games") or {}, stats.get("goals") or {}
    passes = stats.get("passes") or {}
    attempted = as_int(passes.get("total"))
    accuracy = passes.get("accuracy")
    completed = None
    if isinstance(accuracy, str) and accuracy.strip().endswith("%"):
        pct = as_int(accuracy.strip().rstrip("%"))
        if pct is not None and attempted is not None:
            completed = round(attempted * pct / 100)
    else:
        completed = as_int(accuracy)
    return {
        "minutes": as_int(games.get("minutes")),
        "position": games.get("position"),
        "goals": as_int(goals.get("total")),
        "assists": as_int(goals.get("assists")),
        "shots": as_int((stats.get("shots") or {}).get("total")),
        "passes_attempted": attempted,
        "passes_completed": completed,
        "tackles": as_int((stats.get("tackles") or {}).get("total")),
    }


def build(cache: Path = DEFAULT_CACHE, today: date | None = None, leagues=LEAGUES, seasons=SEASONS) -> dict:
    today = today or date.today()
    omitted: list[dict] = []
    adjustments: list[dict] = []
    competitions = {league: {"external_id": league, "name": name, "country": country} for league, (name, country) in leagues.items()}
    clubs: dict[int, dict] = {}
    club_latest: dict[int, tuple[int, int]] = {}
    coverage = []

    # Clubs.
    for season in sorted(seasons):
        for league in leagues:
            body = read_cached(cache_path(cache, "teams", {"league": league, "season": season}))
            for row in (body or {}).get("response", []):
                team = row.get("team") or {}
                if not team.get("id") or not (team.get("name") or "").strip():
                    continue
                clubs[team["id"]] = {"external_id": team["id"], "name": team["name"].strip()[:100], "country": team.get("country") or leagues[league][1]}
                club_latest[team["id"]] = (season, league)
    for team_id, (_, league) in club_latest.items():
        clubs[team_id]["competition_external_id"] = league

    # Player profiles and season totals.
    profiles: dict[int, dict] = {}
    season_teams: dict[tuple[int, int], list[int]] = defaultdict(list)
    for season in sorted(seasons):
        for league in leagues:
            for row in pages(cache, league, season):
                player = row.get("player") or {}
                pid = player.get("id")
                if not pid or not (player.get("name") or "").strip():
                    continue
                profile = profiles.setdefault(pid, {"external_id": pid, "goals": 0, "assists": 0, "minutes_played": 0})
                profile["name"] = player["name"].strip()[:100]
                profile["age"] = age_on((player.get("birth") or {}).get("date"), player.get("age"), today)
                for stat in row.get("statistics") or []:
                    if (stat.get("league") or {}).get("id") != league:
                        continue
                    team_id = (stat.get("team") or {}).get("id")
                    if team_id in clubs and team_id not in season_teams[pid, season]:
                        season_teams[pid, season].append(team_id)
                    games, goals = stat.get("games") or {}, stat.get("goals") or {}
                    role = POSITIONS.get(str(games.get("position") or "").lower())
                    if role:
                        profile["position"] = role
                    profile["minutes_played"] += as_int(games.get("minutes")) or 0
                    profile["goals"] += as_int(goals.get("total")) or 0
                    profile["assists"] += as_int(goals.get("assists")) or 0

    # Matches, rosters and per-match statistics.
    matches, roster, statistics = [], [], []
    appearances: dict[tuple[int, int], dict[int, list[date]]] = defaultdict(lambda: defaultdict(list))
    for season in sorted(seasons):
        start, end = season_window(season)
        for league in leagues:
            body = read_cached(cache_path(cache, "fixtures", {"league": league, "season": season}))
            rows = (body or {}).get("response", [])
            finished = with_stats = 0
            for row in rows:
                fixture, teams = row.get("fixture") or {}, row.get("teams") or {}
                fid, short = fixture.get("id"), (fixture.get("status") or {}).get("short")
                home, away = (teams.get("home") or {}).get("id"), (teams.get("away") or {}).get("id")
                ref = f"fixture {fid}"
                if home not in clubs or away not in clubs or home == away:
                    omitted.append({"kind": "match", "ref": ref, "reason": "club not in the imported team lists"}); continue
                kickoff = datetime.fromisoformat(fixture["date"].replace("Z", "+00:00"))
                if not start <= kickoff.date() <= end:
                    omitted.append({"kind": "match", "ref": ref, "reason": "kickoff outside the season window"}); continue
                if short in FINISHED:
                    full = (row.get("score") or {}).get("fulltime") or {}
                    goals = row.get("goals") or {}
                    hs, as_ = as_int(full.get("home")), as_int(full.get("away"))
                    if hs is None or as_ is None:
                        hs, as_ = as_int(goals.get("home")), as_int(goals.get("away"))
                    if hs is None or as_ is None:
                        omitted.append({"kind": "match", "ref": ref, "reason": "finished without a recorded score"}); continue
                    status = "finished"; finished += 1
                elif short in SCHEDULED or short in LIVE:
                    hs = as_ = None; status = "scheduled"
                else:
                    omitted.append({"kind": "match", "ref": ref, "reason": f"provider status {short} (postponed, cancelled, abandoned or awarded)"}); continue
                matches.append({"external_id": fid, "competition_external_id": league, "season": season, "home_team_id": home, "away_team_id": away,
                                "kickoff_at": kickoff.isoformat(), "duration_minutes": 90, "status": status, "home_score": hs, "away_score": as_})
                if status != "finished":
                    continue
                players_body = read_cached(cache_path(cache, "fixtures/players", {"fixture": fid}))
                if players_body is None:
                    continue
                with_stats += 1
                entries = []
                for team_block in players_body.get("response", []):
                    team_id = (team_block.get("team") or {}).get("id")
                    for entry in team_block.get("players") or []:
                        entries.append((team_id, (entry.get("player") or {}).get("id"), raw_fixture_stats(entry)))
                recorded = {metric: any(stats[metric] is not None for _, _, stats in entries if stats["minutes"]) for metric in COUNTING}
                for team_id, pid, stats in entries:
                    if not stats["minutes"]:
                        continue
                    pref = f"fixture {fid} player {pid}"
                    if team_id not in (home, away):
                        omitted.append({"kind": "statistics", "ref": pref, "reason": "team is not a side in this match"}); continue
                    if pid not in profiles or profiles[pid].get("age") is None:
                        omitted.append({"kind": "statistics", "ref": pref, "reason": "player profile not fetched yet"}); continue
                    values = {
                        "minutes_played": min(stats["minutes"], 180),
                        "goals": stats["goals"] or 0,
                        "assists": stats["assists"] or 0,
                        "progressive_passes": None,
                        "progressive_carries": None,
                    }
                    for metric in COUNTING:
                        values[metric] = stats[metric] if stats[metric] is not None else (0 if recorded[metric] else None)
                    if values["passes_attempted"] is not None and values["passes_completed"] is not None and values["passes_completed"] > values["passes_attempted"]:
                        values["passes_completed"] = None
                        adjustments.append({"ref": pref, "field": "passes_completed", "reason": "exceeded attempted passes; left missing"})
                    if values["shots"] is not None and values["goals"] > values["shots"]:
                        values["shots"] = None
                        adjustments.append({"ref": pref, "field": "shots", "reason": "fewer shots than goals; left missing"})
                    if not profiles[pid].get("position") and stats["position"]:
                        profiles[pid]["position"] = POSITIONS.get(str(stats["position"]).lower())
                    roster.append({"match_id": fid, "player_id": pid, "team_id": team_id})
                    statistics.append({"match_id": fid, "player_id": pid, **values})
                    appearances[pid, season][team_id].append(kickoff.date())
            coverage.append({"league": leagues[league][0], "season": season_name(season), "fixtures": len(rows),
                             "finished": finished, "finished_with_player_stats": with_stats})

    # Players need a name, an age and a broad position to be imported.
    players = []
    for pid, profile in profiles.items():
        if profile.get("age") is None or not profile.get("position"):
            omitted.append({"kind": "player", "ref": f"player {pid}", "reason": "no birth date/age or position from the provider"})
            continue
        players.append(profile)
    accepted = {p["external_id"] for p in players}

    # Observed club spells.
    memberships, latest_club = [], {}
    for pid in accepted:
        spells = []
        for season in sorted(seasons):
            start, end = season_window(season)
            observed = appearances.get((pid, season))
            if observed:
                order = sorted(observed, key=lambda team: min(observed[team]))
            elif season_teams.get((pid, season)):
                order = season_teams[pid, season][:1]
            else:
                continue
            for index, team in enumerate(order):
                joined = start if index == 0 else min(observed[team])
                left = min(observed[order[index + 1]]) if index + 1 < len(order) else end + timedelta(days=1)
                if left <= joined:
                    continue
                spells.append({"team_id": team, "season": season, "joined_on": joined, "left_on": left})
        merged = []
        for spell in spells:
            if merged and merged[-1]["team_id"] == spell["team_id"] and merged[-1]["left_on"] == spell["joined_on"]:
                merged[-1]["left_on"] = spell["left_on"]
            else:
                merged.append(dict(spell))
        if not merged:
            continue
        if merged[-1]["left_on"] == season_window(CURRENT_SEASON)[1] + timedelta(days=1):
            merged[-1]["left_on"] = None
        latest_club[pid] = merged[-1]["team_id"]
        for spell in merged:
            memberships.append({"player_id": pid, "team_id": spell["team_id"], "season": spell["season"],
                                "joined_on": spell["joined_on"].isoformat(),
                                "left_on": spell["left_on"].isoformat() if spell["left_on"] else None})

    spells_by_player = defaultdict(list)
    for spell in memberships:
        spells_by_player[spell["player_id"]].append(spell)

    def covered(pid, team, day: date) -> bool:
        for spell in spells_by_player[pid]:
            if spell["team_id"] != team:
                continue
            joined = date.fromisoformat(spell["joined_on"])
            left = date.fromisoformat(spell["left_on"]) if spell["left_on"] else None
            if joined <= day and (left is None or day < left):
                return True
        return False

    match_dates = {m["external_id"]: date.fromisoformat(m["kickoff_at"][:10]) for m in matches}
    kept_roster, kept_stats = [], []
    for entry, stat in zip(roster, statistics):
        pid, ref = entry["player_id"], f"fixture {entry['match_id']} player {entry['player_id']}"
        if pid not in latest_club:
            omitted.append({"kind": "statistics", "ref": ref, "reason": "player has no usable profile"}); continue
        if not covered(pid, entry["team_id"], match_dates[entry["match_id"]]):
            omitted.append({"kind": "statistics", "ref": ref, "reason": "appearance falls outside the observed club spell (e.g. loan recall)"}); continue
        kept_roster.append(entry); kept_stats.append(stat)

    players = [p for p in players if p["external_id"] in latest_club]
    for player in players:
        team = latest_club[player["external_id"]]
        player["team_id"] = team
        player["club"] = clubs[team]["name"]
    used_clubs = {p["team_id"] for p in players} | {m["home_team_id"] for m in matches} | {m["away_team_id"] for m in matches}

    dataset = {
        "source": SOURCE,
        "rights_basis": RIGHTS_BASIS,
        "built_on": today.isoformat(),
        "age_as_of": today.isoformat(),
        "seasons": [{"external_id": s, "name": season_name(s), "starts_on": season_window(s)[0].isoformat(), "ends_on": season_window(s)[1].isoformat()} for s in sorted(seasons)],
        "competitions": list(competitions.values()),
        "clubs": [clubs[c] for c in sorted(used_clubs)],
        "players": sorted(players, key=lambda p: p["external_id"]),
        "memberships": memberships,
        "matches": matches,
        "roster": kept_roster,
        "statistics": kept_stats,
        "coverage": coverage,
        "adjustments": adjustments,
        "omitted": omitted,
        "definitions": __doc__.split("Definitions", 1)[1].strip(),
    }
    dataset["counts"] = {key: len(dataset[key]) for key in ("clubs", "players", "memberships", "matches", "roster", "statistics", "adjustments", "omitted")}
    return dataset


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--cache", type=Path, default=DEFAULT_CACHE)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args(argv)
    dataset = build(args.cache)
    raw = json.dumps(dataset, ensure_ascii=False, sort_keys=True).encode("utf-8")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(raw)
    print(json.dumps({"output": str(args.output), "sha256": hashlib.sha256(raw).hexdigest(), **dataset["counts"], "coverage": dataset["coverage"]}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
