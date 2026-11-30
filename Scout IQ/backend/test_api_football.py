import json
from datetime import date
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from conftest import TEST_DATABASE_URL, test_engine
from app.models import ImportBatch, Match, Membership, Player, PlayerMatchStats
from app.schemas.statistics import StatsValues
from ops import api_football_fetch as fetch
from ops.api_football_build import build
from ops.api_football_load import load

LEAGUE = {39: ("Premier League", "England")}
SEASONS = (2026, 2025)
TODAY = date(2026, 11, 30)


def put(cache: Path, endpoint, params, response, paging=None):
    path = fetch.cache_path(cache, endpoint, params)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"response": response, "paging": paging or {"current": 1, "total": 1}, "errors": []}), encoding="utf-8")


def team(i, name):
    return {"team": {"id": i, "name": name, "country": "England"}}


def fixture(fid, when, home, away, short="FT", score=(1, 0)):
    return {"fixture": {"id": fid, "date": when, "status": {"short": short}},
            "teams": {"home": {"id": home}, "away": {"id": away}},
            "goals": {"home": score[0] if short == "FT" else None, "away": score[1] if short == "FT" else None},
            "score": {"fulltime": {"home": score[0] if short == "FT" else None, "away": score[1] if short == "FT" else None}}}


def player(pid, name, birth, team_id, minutes, goals, position="Attacker", age=None):
    return {"player": {"id": pid, "name": name, "age": age, "birth": {"date": birth}},
            "statistics": [{"team": {"id": team_id}, "league": {"id": 39},
                            "games": {"minutes": minutes, "position": position}, "goals": {"total": goals, "assists": 0}}]}


def line(pid, minutes, goals=0, shots=None, passes=None, accurate=None, tackles=None, position="F"):
    return {"player": {"id": pid}, "statistics": [{"games": {"minutes": minutes, "position": position},
            "goals": {"total": goals, "assists": None}, "shots": {"total": shots},
            "passes": {"total": passes, "accuracy": accurate}, "tackles": {"total": tackles}}]}


@pytest.fixture
def cache(tmp_path):
    root = tmp_path / "cache"
    for season in SEASONS:
        put(root, "teams", {"league": 39, "season": season}, [team(1, "Alpha FC"), team(2, "Beta United"), team(3, "Gamma Town")])
    put(root, "fixtures", {"league": 39, "season": 2025}, [fixture(100, "2025-08-16T14:00:00+00:00", 1, 2)])
    put(root, "fixtures", {"league": 39, "season": 2026}, [
        fixture(200, "2026-08-15T14:00:00+00:00", 1, 3, score=(2, 1)),
        fixture(201, "2026-10-04T14:00:00+00:00", 2, 3, score=(0, 0)),
        fixture(202, "2026-11-01T14:00:00+00:00", 1, 2, short="PST"),
        fixture(203, "2026-11-29T15:00:00+00:00", 3, 1, short="NS"),
    ])
    put(root, "players", {"league": 39, "season": 2025, "page": 1}, [
        player(10, "A. Striker", "2000-05-01", 1, 90, 1), player(11, "B. Mover", "1998-12-31", 1, 90, 0, "Midfielder")])
    put(root, "players", {"league": 39, "season": 2026, "page": 1}, [
        player(10, "A. Striker", "2000-05-01", 1, 90, 2), player(11, "B. Mover", "1998-12-31", 2, 90, 0, "Midfielder"),
        player(12, "No Birth", None, 3, 90, 1), player(13, "C. Keeper", None, 3, 180, 0, "Goalkeeper", age=30)])
    put(root, "fixtures/players", {"fixture": 100}, [
        {"team": {"id": 1}, "players": [line(10, 90, 1, shots=3, passes=20, accurate="15"), line(11, 90, passes=40, accurate="35", tackles=2, position="M")]},
        {"team": {"id": 2}, "players": []}])
    put(root, "fixtures/players", {"fixture": 200}, [
        {"team": {"id": 1}, "players": [line(10, 90, 2, shots=1, passes=10, accurate="9"), line(11, 60, passes=30, accurate="31", position="M")]},
        {"team": {"id": 3}, "players": [line(12, 90, 1, shots=2), line(13, 90, passes=25, accurate="20", position="G"), line(99, None)]}])
    put(root, "fixtures/players", {"fixture": 201}, [
        {"team": {"id": 2}, "players": [line(11, 90, passes=50, accurate="45", position="M")]},
        {"team": {"id": 3}, "players": [line(13, 90, passes=30, accurate="22", position="G")]}])
    return root


def test_build_records_spells_missing_values_and_omissions(cache):
    data = build(cache, TODAY, LEAGUE, SEASONS)
    names = {p["name"]: p for p in data["players"]}
    assert set(names) == {"A. Striker", "B. Mover", "C. Keeper"}
    assert names["A. Striker"]["age"] == 26 and names["A. Striker"]["position"] == "FW"
    assert names["A. Striker"]["goals"] == 3 and names["A. Striker"]["minutes_played"] == 180
    assert names["C. Keeper"]["age"] == 30 and names["C. Keeper"]["position"] == "GK"
    assert names["B. Mover"]["club"] == "Beta United"
    assert any(o["ref"] == "player 12" for o in data["omitted"])
    assert any("PST" in o["reason"] for o in data["omitted"])
    assert {m["status"] for m in data["matches"]} == {"finished", "scheduled"}
    striker = [m for m in data["memberships"] if m["player_id"] == 10]
    assert striker == [{"player_id": 10, "team_id": 1, "season": 2025, "joined_on": "2025-07-01", "left_on": None}]
    mover = sorted((m for m in data["memberships"] if m["player_id"] == 11), key=lambda m: m["joined_on"])
    assert [(m["team_id"], m["joined_on"], m["left_on"]) for m in mover] == [(1, "2025-07-01", "2026-10-04"), (2, "2026-10-04", None)]
    stats = {(s["match_id"], s["player_id"]): s for s in data["statistics"]}
    assert stats[200, 10]["shots"] is None and any(a["field"] == "shots" for a in data["adjustments"])
    assert stats[200, 11]["passes_completed"] is None
    assert stats[200, 11]["tackles"] is None and stats[100, 10]["tackles"] == 0
    assert stats[200, 13]["shots"] == 0
    assert (200, 12) not in stats and (200, 99) not in stats
    for row in data["statistics"]:
        StatsValues.model_validate({k: row[k] for k in StatsValues.model_fields})
        assert row["progressive_passes"] is None and row["progressive_carries"] is None


class FakeResponse:
    def __init__(self, body, remaining=50):
        self.body, self.headers = json.dumps(body).encode(), {"x-ratelimit-requests-remaining": str(remaining)}
    def __enter__(self): return self
    def __exit__(self, *exc): return False
    def read(self): return self.body


def test_fetch_respects_budget_caches_and_stops_on_plan_refusal(tmp_path):
    calls = []
    def opener(request, timeout):
        calls.append(request.full_url)
        assert request.get_header("X-apisports-key") == "secret"
        if "/status" in request.full_url:
            return FakeResponse({"response": {"subscription": {"plan": "Free"}, "requests": {"current": 0, "limit_day": 100}}, "errors": []})
        return FakeResponse({"response": [], "paging": {"current": 1, "total": 1}, "errors": []})
    summary = fetch.run(tmp_path, fetch.Client("secret", 4, 0, opener), log=lambda *_: None)
    assert summary["requests_used_this_run"] == 4 and summary["fetched_this_run"] == 3 and not summary["complete"]
    assert all("secret" not in p.read_text() for p in tmp_path.rglob("*.json"))
    assert "/teams?league=39&season=2026" in calls[1]
    again = fetch.run(tmp_path, fetch.Client("secret", 2, 0, opener), log=lambda *_: None)
    assert "season=2026" in calls[-1] and "league=78" in calls[-1]
    assert again["fetched_this_run"] == 1

    def refusing(request, timeout):
        if "/status" in request.full_url:
            return FakeResponse({"response": {}, "errors": []})
        return FakeResponse({"response": [], "errors": {"plan": "Free plans do not have access to this season"}})
    refused = fetch.run(tmp_path / "other", fetch.Client("secret", 10, 0, refusing), log=lambda *_: None)
    assert "do not have access" in refused["stopped_because"] and refused["fetched_this_run"] == 0


def test_loader_refuses_other_databases(tmp_path):
    with pytest.raises(RuntimeError, match="scoutiq_2026"):
        load("postgresql+psycopg://unused:unused@localhost/scoutiq", tmp_path / "x.json")


def test_load_is_idempotent_and_applies_updates(setup_test_database, cache, tmp_path):
    schema = "scoutiq_api_football_" + uuid4().hex[:8]
    with test_engine.begin() as conn:
        assert conn.scalar(text("SELECT current_database()")) == "scoutiq_test"
        conn.execute(text(f'CREATE SCHEMA "{schema}"'))
        conn.execute(text(f'SET LOCAL search_path TO "{schema}",public'))
        config = Config(str(Path(__file__).with_name("alembic.ini"))); config.attributes["connection"] = conn
        command.upgrade(config, "head")
    engine = create_engine(make_url(TEST_DATABASE_URL).update_query_dict({"options": "-csearch_path=" + schema + ",public"}))
    try:
        dataset = tmp_path / "dataset.json"
        dataset.write_text(json.dumps(build(cache, TODAY, LEAGUE, SEASONS)), encoding="utf-8")
        first = load(TEST_DATABASE_URL, dataset, schema=schema)
        assert first["players"]["created"] == 3 and first["matches"]["created"] == 4 and first["player-stats"]["created"] == 7
        second = load(TEST_DATABASE_URL, dataset, schema=schema)
        assert second["players"]["created"] == 0 and second["player-stats"]["unchanged"] == 7 and second["matches"]["unchanged"] == 4
        fixtures = json.loads(fetch.cache_path(cache, "fixtures", {"league": 39, "season": 2026}).read_text())
        fixtures["response"][3] = fixture(203, "2026-11-29T15:00:00+00:00", 3, 1, score=(1, 1))
        fetch.cache_path(cache, "fixtures", {"league": 39, "season": 2026}).write_text(json.dumps(fixtures))
        dataset.write_text(json.dumps(build(cache, TODAY, LEAGUE, SEASONS)), encoding="utf-8")
        third = load(TEST_DATABASE_URL, dataset, schema=schema)
        assert third["matches"]["updated"] == 1
        with Session(engine) as db:
            assert db.query(Player).count() == 3 and db.query(Match).filter(Match.status == "finished").count() == 4
            assert db.query(PlayerMatchStats).count() == 7 and db.query(Membership).count() == 4
            assert db.query(ImportBatch).count() == 3 and {b.source for b in db.query(ImportBatch)} == {"API-Football (api-sports.io)"}
            from app.services.clubs import competition_table
            from app.models import Season
            current = db.query(Season).filter(Season.name == "2026/27").one()
            match = db.query(Match).filter(Match.season_id == current.id, Match.status == "finished").first()
            table = competition_table(db, match.competition_id, current.id)
            assert {row["name"] for row in table["rows"]} == {"Alpha FC", "Beta United", "Gamma Town"}
            assert sum(row["played"] for row in table["rows"]) == 6
    finally:
        engine.dispose()
        with test_engine.begin() as conn:
            conn.execute(text(f'DROP SCHEMA "{schema}" CASCADE'))
