"""Load the API-Football dataset into a dedicated ScoutIQ database.

Re-runnable: each run adds what is new and updates what changed (for example
a match that has since finished), using ScoutIQ's import identities so nothing
is duplicated. Only dedicated targets whose database name starts with
``scoutiq_2026`` are accepted, so the existing 2017/18 database is never touched.
Everything happens in one transaction under an advisory lock.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.core.auditing import set_actor
from app.core.urls import normalize_database_url
from app.models import (
    Club, Competition, ImportBatch, ImportIdentity, Match, MatchParticipant, Membership,
    Player, PlayerMatchStats, Season, User,
)
from app.schemas import PlayerCreate
from app.schemas.matches import MatchCreate
from app.schemas.statistics import StatsValues
from ops.api_football_build import DEFAULT_OUTPUT, SOURCE

TARGET_PREFIX = "scoutiq_2026"
TEST_SCHEMA = r"scoutiq_api_football_[a-z0-9_]+"
CHUNK = 1000


def fingerprint(values: dict) -> str:
    return hashlib.sha256(json.dumps(values, sort_keys=True, default=str).encode()).hexdigest()


def target_url(database_url: str, schema: str | None):
    url = make_url(normalize_database_url(database_url))
    test_schema = url.database == "scoutiq_test" and schema and re.fullmatch(TEST_SCHEMA, schema)
    if not (url.database or "").startswith(TARGET_PREFIX) and not test_schema:
        raise RuntimeError(f"Target database name must start with {TARGET_PREFIX!r}; the existing database is never modified")
    if schema and not test_schema:
        raise RuntimeError("Schema overrides are restricted to disposable API-Football test schemas")
    if test_schema:
        url = url.update_query_dict({"options": "-csearch_path=" + schema + ",public"})
    return url


def load(database_url: str, dataset_path: Path = DEFAULT_OUTPUT, actor_username: str | None = None, schema: str | None = None) -> dict:
    url = target_url(database_url, schema)
    raw = dataset_path.read_bytes()
    data = json.loads(raw)
    if data.get("source") != SOURCE:
        raise RuntimeError("Unexpected dataset source")
    digest = hashlib.sha256(raw).hexdigest()
    source_key = SOURCE.casefold()
    summary: dict[str, dict[str, int]] = {}

    def count(kind, outcome):
        summary.setdefault(kind, {"created": 0, "updated": 0, "unchanged": 0})[outcome] += 1

    engine = create_engine(url, connect_args={"connect_timeout": 10})
    try:
        with Session(engine, autoflush=False) as db:
            db.execute(text("SELECT pg_advisory_xact_lock(705041852)"))
            actor = None
            if actor_username:
                actor = db.scalar(select(User).where(User.username == actor_username, User.role == "admin", User.is_active.is_(True)))
                if actor is None:
                    raise RuntimeError("The named actor must be an existing active administrator")
                set_actor(db, actor.id)
            batch = ImportBatch(
                user_id=actor.id if actor else None, kind="api-football", source=SOURCE,
                rights_basis=data["rights_basis"], status="complete",
                report={"dataset_sha256": digest, "built_on": data["built_on"], "age_as_of": data["age_as_of"],
                        "counts": data["counts"], "coverage": data["coverage"], "definitions": data["definitions"],
                        "adjustments_sample": data["adjustments"][:50], "omitted_sample": data["omitted"][:200],
                        "operator": "authenticated administrator" if actor else "trusted local operator CLI; no user account created"},
            )
            db.add(batch)
            db.flush()

            known = {(kind, ext): (record, fp) for kind, ext, record, fp in db.execute(
                select(ImportIdentity.kind, ImportIdentity.external_id, ImportIdentity.record_id, ImportIdentity.fingerprint)
                .where(ImportIdentity.source == source_key))}
            identities: dict[tuple[str, str], dict] = {}

            def remember(kind, external, record_id, values):
                identities[kind, str(external)] = {"source": source_key, "kind": kind, "external_id": str(external),
                                                   "record_id": record_id, "fingerprint": fingerprint(values), "batch_id": batch.id}

            # Competitions and seasons are shared reference data matched by name.
            competitions = {}
            for record in data["competitions"]:
                row = db.scalar(select(Competition).where(func.lower(Competition.name) == record["name"].lower(),
                                                          func.lower(func.coalesce(Competition.country, "")) == record["country"].lower()))
                if row is None:
                    row = Competition(name=record["name"], country=record["country"]); db.add(row); db.flush(); count("competitions", "created")
                else:
                    count("competitions", "unchanged")
                competitions[record["external_id"]] = row
            seasons = {}
            for record in data["seasons"]:
                starts, ends = date.fromisoformat(record["starts_on"]), date.fromisoformat(record["ends_on"])
                row = db.scalar(select(Season).where(func.lower(Season.name) == record["name"].lower()))
                if row is None:
                    row = Season(name=record["name"], starts_on=starts, ends_on=ends); db.add(row); db.flush(); count("seasons", "created")
                elif (row.starts_on, row.ends_on) != (starts, ends):
                    raise RuntimeError(f"Season {record['name']} already exists with different dates; review before importing")
                else:
                    count("seasons", "unchanged")
                seasons[record["external_id"]] = row

            clubs = {}
            for record in data["clubs"]:
                values = {"name": record["name"], "country": record["country"], "competition_id": competitions[record["competition_external_id"]].id}
                hit = known.get(("clubs", str(record["external_id"])))
                row = db.get(Club, hit[0]) if hit else None
                if row is None:
                    clash = db.scalar(select(Club.id).where(func.lower(Club.name) == values["name"].lower(),
                                                            func.lower(func.coalesce(Club.country, "")) == values["country"].lower()))
                    if clash:
                        raise RuntimeError(f"Club {values['name']} ({values['country']}) already exists outside this import; existing records are never overwritten")
                    row = Club(**values); db.add(row); db.flush(); count("clubs", "created")
                elif hit[1] != fingerprint(values):
                    for key, value in values.items(): setattr(row, key, value)
                    count("clubs", "updated")
                else:
                    count("clubs", "unchanged")
                clubs[record["external_id"]] = row
                remember("clubs", record["external_id"], row.id, values)
            db.flush()

            players = {}
            for record in data["players"]:
                values = PlayerCreate.model_validate({**{k: record[k] for k in ("name", "age", "position", "club", "goals", "assists", "minutes_played")},
                                                      "club_id": clubs[record["team_id"]].id}).model_dump()
                hit = known.get(("players", str(record["external_id"])))
                row = db.get(Player, hit[0]) if hit else None
                if row is None:
                    row = Player(**values, import_batch_id=batch.id); db.add(row); count("players", "created")
                elif hit[1] != fingerprint(values):
                    for key, value in values.items(): setattr(row, key, value)
                    row.import_batch_id = batch.id; count("players", "updated")
                else:
                    count("players", "unchanged")
                players[record["external_id"]] = row
            db.flush()
            for record in data["players"]:
                row = players[record["external_id"]]
                remember("players", record["external_id"], row.id, {k: getattr(row, k) for k in ("name", "age", "position", "club", "club_id", "goals", "assists", "minutes_played")})

            # Observed spells are derived data: rebuild them for imported players.
            imported_ids = [row.id for row in players.values()]
            for offset in range(0, len(imported_ids), CHUNK):
                db.query(Membership).filter(Membership.player_id.in_(imported_ids[offset:offset + CHUNK])).delete(synchronize_session=False)
            db.flush()
            spells = [{"player_id": players[m["player_id"]].id, "club_id": clubs[m["team_id"]].id, "season_id": seasons[m["season"]].id,
                       "joined_on": date.fromisoformat(m["joined_on"]), "left_on": date.fromisoformat(m["left_on"]) if m["left_on"] else None}
                      for m in data["memberships"] if m["player_id"] in players]
            for offset in range(0, len(spells), CHUNK):
                db.execute(pg_insert(Membership), spells[offset:offset + CHUNK])
            summary["memberships"] = {"rebuilt": len(spells)}

            matches = {}
            for record in data["matches"]:
                values = MatchCreate.model_validate({
                    "home_club_id": clubs[record["home_team_id"]].id, "away_club_id": clubs[record["away_team_id"]].id,
                    "competition_id": competitions[record["competition_external_id"]].id, "season_id": seasons[record["season"]].id,
                    **{k: record[k] for k in ("kickoff_at", "duration_minutes", "status", "home_score", "away_score")}}).model_dump()
                hit = known.get(("matches", str(record["external_id"])))
                row = db.get(Match, hit[0]) if hit else None
                if row is None:
                    row = Match(**values, import_batch_id=batch.id); db.add(row); count("matches", "created")
                elif hit[1] != fingerprint(values):
                    for key, value in values.items(): setattr(row, key, value)
                    row.import_batch_id = batch.id; count("matches", "updated")
                else:
                    count("matches", "unchanged")
                matches[record["external_id"]] = (row, values)
            db.flush()
            for external, (row, values) in matches.items():
                remember("matches", external, row.id, values)

            roster = [{"match_id": matches[r["match_id"]][0].id, "player_id": players[r["player_id"]].id, "club_id": clubs[r["team_id"]].id}
                      for r in data["roster"] if r["match_id"] in matches and r["player_id"] in players]
            for offset in range(0, len(roster), CHUNK):
                db.execute(pg_insert(MatchParticipant).on_conflict_do_nothing(), roster[offset:offset + CHUNK])
            summary["roster"] = {"rows": len(roster)}

            stat_rows, stat_keys = [], {}
            for record in data["statistics"]:
                if record["match_id"] not in matches or record["player_id"] not in players:
                    continue
                stats = StatsValues.model_validate({k: record[k] for k in StatsValues.model_fields}).model_dump()
                key = f"{record['match_id']}:{record['player_id']}"
                hit = known.get(("player-stats", key))
                outcome = "created" if hit is None else ("unchanged" if hit[1] == fingerprint(stats) else "updated")
                count("player-stats", outcome)
                if outcome == "unchanged":
                    identities["player-stats", key] = {"source": source_key, "kind": "player-stats", "external_id": key,
                                                       "record_id": hit[0], "fingerprint": hit[1], "batch_id": batch.id}
                    continue
                match_id, player_id = matches[record["match_id"]][0].id, players[record["player_id"]].id
                stat_rows.append({"match_id": match_id, "player_id": player_id, "import_batch_id": batch.id, **stats})
                stat_keys[match_id, player_id] = (key, stats)
            for offset in range(0, len(stat_rows), CHUNK):
                statement = pg_insert(PlayerMatchStats).values(stat_rows[offset:offset + CHUNK])
                statement = statement.on_conflict_do_update(
                    constraint="uq_player_match_stats",
                    set_={c: statement.excluded[c] for c in (*StatsValues.model_fields, "import_batch_id")},
                ).returning(PlayerMatchStats.id, PlayerMatchStats.match_id, PlayerMatchStats.player_id)
                for row_id, match_id, player_id in db.execute(statement).all():
                    key, stats = stat_keys[match_id, player_id]
                    remember("player-stats", key, row_id, stats)

            rows = list(identities.values())
            for offset in range(0, len(rows), CHUNK):
                statement = pg_insert(ImportIdentity).values(rows[offset:offset + CHUNK])
                db.execute(statement.on_conflict_do_update(
                    constraint="uq_import_external_identity",
                    set_={c: statement.excluded[c] for c in ("record_id", "fingerprint", "batch_id")}))
            batch.report = {**batch.report, "load_summary": summary}
            db.commit()
            return {"status": "loaded", "dataset_sha256": digest, **summary}
    finally:
        engine.dispose()


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--dataset", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--actor", help="existing active administrator to attribute the import to")
    args = parser.parse_args(argv)
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    database_url = os.environ.get("API_FOOTBALL_DATABASE_URL")
    if not database_url:
        print("Set API_FOOTBALL_DATABASE_URL (a database whose name starts with scoutiq_2026).", file=sys.stderr)
        return 2
    print(json.dumps(load(database_url, args.dataset, args.actor), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
