"""Import a verified historical release atomically using PostgreSQL COPY."""
from collections import Counter
from datetime import date, datetime, timezone
import hashlib
import io
import json
import math
from pathlib import Path
import re
from zipfile import ZipFile

from demo.build_club_demo import json_array
from providers.sources import verify

HERE = Path(__file__).parent
VERSION = 1


def clean(value):
    if not isinstance(value, str):
        return None
    return re.sub(r"\\u([\da-fA-F]{4})", lambda match: chr(int(match[1], 16)), value).strip() or None


def birth_date(value):
    try:
        return date.fromisoformat(value)
    except (ValueError, TypeError):
        return None


def number(value):
    return int(value) if str(value).isdigit() else None


def coordinates(points, index):
    if index >= len(points):
        return None, None
    x, y = (points[index].get(k) for k in ("x", "y"))
    if all(type(v) is int and 0 <= v <= 100 for v in (x, y)):
        return x, y
    raise ValueError("Invalid provider coordinates")


def rows_in_archive(path, prefix):
    with ZipFile(path) as archive:
        names = sorted(n for n in archive.namelist() if n.startswith(prefix) and n.endswith(".json"))
        if not names:
            raise ValueError(f"No {prefix} members in {path.name}")
        for name in names:
            with archive.open(name) as raw, io.TextIOWrapper(raw, encoding="utf-8") as reader:
                for record in json_array(reader):
                    yield record


def load_dimensions(conn, source):
    def load(name):
        return json.loads((source / f"{name}.json").read_bytes())

    players = load("players")
    known = {p["wyId"] for p in players}
    with conn.cursor() as cursor:
        with cursor.copy("COPY competition FROM STDIN") as copy:
            for row in load("competitions"):
                copy.write_row((row["wyId"], clean(row["name"]), row["area"].get("name")))
        with cursor.copy("COPY team FROM STDIN") as copy:
            for row in load("teams"):
                copy.write_row((row["wyId"], clean(row["name"]), clean(row.get("officialName")),
                                (row.get("area") or {}).get("name") or None, row.get("type")))
        with cursor.copy("COPY player FROM STDIN") as copy:
            for row in players:
                name = clean(" ".join(v for v in (row.get("firstName"), row.get("lastName")) if v))
                alias = clean(row.get("shortName"))
                copy.write_row((row["wyId"], name or alias, alias, birth_date(row.get("birthDate")),
                                (row.get("role") or {}).get("name") or None,
                                (row.get("passportArea") or {}).get("name") or None, row.get("foot") or None))
    return known


def load_matches(conn, source, known, counts):
    games = list(rows_in_archive(source / "matches.zip", "matches_"))
    seasons = sorted({(row["seasonId"], row["competitionId"]) for row in games})
    with conn.cursor() as cursor:
        cursor.executemany("INSERT INTO season VALUES (%s,%s)", seasons)
        with cursor.copy("COPY game FROM STDIN") as copy:
            for row in games:
                teams = {team["side"]: team for team in row["teamsData"].values()}
                home, away = teams["home"], teams["away"]
                kickoff = datetime.fromisoformat(row["dateutc"]).replace(tzinfo=timezone.utc)
                copy.write_row((row["wyId"], row["competitionId"], row["seasonId"], kickoff,
                                home["teamId"], away["teamId"], number(home.get("score")),
                                number(away.get("score")), row.get("label"), row.get("duration")))
        with cursor.copy("COPY lineup FROM STDIN") as copy:
            for row in games:
                for team in row["teamsData"].values():
                    formation = team.get("formation") or {}
                    for name in ("lineup", "bench"):
                        for player in formation.get(name) or []:
                            pid = player["playerId"]
                            counts["unlinked_lineup"] += int(pid not in known)
                            copy.write_row((row["wyId"], team["teamId"], pid,
                                            pid if pid in known else None, name == "lineup",
                                            number(player.get("goals"))))
        with cursor.copy("COPY substitution FROM STDIN") as copy:
            for row in games:
                for team in row["teamsData"].values():
                    subs = (team.get("formation") or {}).get("substitutions")
                    if not isinstance(subs, list):
                        counts["missing_substitution_lists"] += 1
                        continue
                    for index, item in enumerate(subs, 1):
                        copy.write_row((row["wyId"], team["teamId"], index,
                                        number(item.get("minute")), item.get("playerIn"), item.get("playerOut")))
    return {row["wyId"]: {t["teamId"] for t in row["teamsData"].values()} for row in games}


def load_events(conn, source, players, games, counts):
    ordinal = Counter()
    seen = set()
    with conn.cursor() as cursor, cursor.copy("COPY event FROM STDIN") as copy:
        for row in rows_in_archive(source / "events.zip", "events_"):
            mid, tid, pid = row["matchId"], row["teamId"], row["playerId"]
            if mid not in games or tid not in games[mid]:
                raise ValueError("Event refers to a team outside its match")
            clock = row["eventSec"]
            if not isinstance(clock, (float, int)) or not math.isfinite(clock) or clock < 0:
                raise ValueError("Invalid provider event clock")
            ext = row["id"]
            if ext in seen:
                counts["repeated_external_event_ids"] += 1
            seen.add(ext)
            ordinal[mid] += 1
            counts["unknown_player_events"] += int(pid not in players)
            counts["event_rows"] += 1
            tags = sorted({tag["id"] for tag in row["tags"]})
            points = row["positions"]
            coords = []
            for index in (0, 1):
                try:
                    coords.extend(coordinates(points, index))
                except ValueError:
                    counts["invalid_coordinate_pairs_omitted"] += 1
                    coords.extend((None, None))
            copy.write_row((mid, ordinal[mid], ext, tid, pid if pid in players else None,
                            pid or None, row["matchPeriod"], clock, row["eventName"], row["subEventName"],
                            number(row["eventId"]), number(row["subEventId"]), tags,
                            *coords))
            if counts["event_rows"] % 500_000 == 0:
                print(f"Validated and copied {counts['event_rows']:,} events", flush=True)


def load_fixtures(conn, source):
    data = json.loads((source / "openfootball-en.json").read_bytes())
    with conn.cursor() as cursor, cursor.copy("COPY fixture FROM STDIN") as copy:
        for i, match in enumerate(data["matches"], 1):
            score = match.get("score", {}).get("ft", [None, None])
            copy.write_row(("2017/18", data["name"], i, date.fromisoformat(match["date"]),
                            match["team1"], match["team2"], *score, match.get("round")))


def ingest(conn, directory, sources, expected=None):
    fingerprint = hashlib.sha256(json.dumps({"version": VERSION, "files": sources},
                                           sort_keys=True).encode()).hexdigest()
    conn.execute("SELECT pg_advisory_xact_lock(196401, 821)")
    current = conn.execute("SELECT to_regclass('football_archive.release')").fetchone()[0]
    if current:
        old = conn.execute("SELECT fingerprint, quality FROM football_archive.release WHERE id=1").fetchone()
        if old and old[0] == fingerprint and (expected is None or old[1] == expected):
            return old[1]
        raise ValueError("Existing archive differs from this release")
    conn.execute((HERE / "schema_v1.sql").read_text(encoding="utf-8"))
    counts = Counter()
    players = load_dimensions(conn, directory)
    games = load_matches(conn, directory, players, counts)
    load_events(conn, directory, players, games, counts)
    load_fixtures(conn, directory)
    conn.execute((HERE / "indexes_v1.sql").read_text(encoding="utf-8"))
    coverage = {"fingerprint": fingerprint, "version": VERSION, "quality": dict(counts)}
    for table in ("competition", "season", "team", "player", "game", "lineup", "substitution", "event",
                  "fixture", "match_metrics", "season_metrics"):
        coverage[table] = conn.execute(f"SELECT count(*) FROM football_archive.{table}").fetchone()[0]
    if coverage["event"] != counts["event_rows"] or not all(coverage[t] for t in ("competition", "player", "game", "fixture")):
        raise ValueError("Coverage reconciliation failed")
    if expected is not None and coverage != expected:
        raise ValueError("Release differs from the validated staging report")
    conn.execute("INSERT INTO release (id,version,fingerprint,manifest,quality) VALUES (1,%s,%s,%s::jsonb,%s::jsonb)",
                 (VERSION, fingerprint, json.dumps(sources), json.dumps(coverage)))
    return coverage
