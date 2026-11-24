"""Offline staging tests for the archive loader and public query paths."""
import json
from pathlib import Path
from uuid import uuid4
from zipfile import ZipFile

import pytest
from psycopg import errors
from sqlalchemy import text

from conftest import test_engine
from providers.ingest import ingest, coordinates


@pytest.fixture
def raw(tmp_path):
    items = {
        "competitions.json": [{"wyId":1,"name":"Fixture league","area":{}}],
        "teams.json": [{"wyId":i,"name":f"Club {i}","area":{}} for i in (1,2)],
        "players.json": [{"wyId":5,"firstName":"Test","lastName":"Player","birthDate":"unknown"}],
        "openfootball-en.json": {"name":"Fixture league","matches":[
            {"date":"2018-01-01","team1":"Club 1","team2":"Club 2","score":{"ft":[1,0]}}]},
    }
    for name, content in items.items():
        (tmp_path/name).write_text(json.dumps(content), encoding="utf-8")
    home = {"side":"home","teamId":1,"score":1,"formation":{"lineup":[{"playerId":5}],"substitutions":[]}}
    away = {"side":"away","teamId":2,"score":0,"formation":{}}
    match = {"wyId":121,"competitionId":1,"seasonId":1,"dateutc":"2018-01-01 18:00:00","teamsData":{"1":home,"2":away}}
    event = {"id":1,"matchId":121,"teamId":1,"playerId":5,"eventSec":6.5,"tags":[{"id":101}],
             "positions":[{"x":100,"y":0}],"matchPeriod":"1H","eventName":"Shot","subEventName":"Shot",
             "eventId":10,"subEventId":100}
    for name, row in [("matches", match), ("events", event)]:
        with ZipFile(tmp_path/f"{name}.zip", "w") as archive:
            archive.writestr(f"{name}_fiction.json", json.dumps([row]))
    return tmp_path


@pytest.mark.parametrize("fail", [False, True])
def test_import_atomicity_and_idempotence(raw, fail):
    conn = test_engine.raw_connection()
    db = conn.driver_connection
    try:
        assert db.execute("SELECT current_database()").fetchone()[0] == "scoutiq_test"
        if fail:
            with pytest.raises(ValueError, match="staging report"):
                ingest(db, raw, [{"file":"fixture"}], expected={})
            conn.rollback()
            assert db.execute("SELECT to_regnamespace('football_archive')").fetchone()[0] is None
        else:
            report = ingest(db, raw, [{"file":"fixture"}])
            assert report["event"] == report["match_metrics"] == report["fixture"] == 1
            assert ingest(db, raw, [{"file":"fixture"}]) == report
            assert db.execute("SELECT born FROM football_archive.player").fetchone() == (None,)
            assert db.execute("SELECT goals FROM football_archive.season_metrics").fetchone() == (1,)
    finally:
        conn.rollback()
        conn.close()


def test_archive_route_without_data(client):
    assert client.get("/football-archive/catalogue").status_code == 503


def test_coordinates_do_not_clamp_unknown_values():
    assert coordinates([{"x":0,"y":100}],0) == (0,100)
    assert coordinates([],1) == (None,None)
    with pytest.raises(ValueError):
        coordinates([{"x":101,"y":23}],0)
