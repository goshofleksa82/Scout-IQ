from concurrent.futures import ThreadPoolExecutor
from threading import Event

import pytest
from sqlalchemy import event, select

from conftest import TestingSessionLocal
from app.models import Match, PlayerMatchStats
from app.schemas.statistics import StatsCreate
from app.services.imports import import_csv
from app.services.statistics import save_statistics
from test_imports import upload
from test_matches import match_data


def stat_csv(mid, players):
    return "external_id,match_id,player_id,minutes_played,goals,assists,shots\n" + "".join(
        f"stat-{pid},{mid},{pid},90,1,0,1\n" for pid in players
    )


@pytest.mark.parametrize("score,count", [(0, 1), (1, 2)])
def test_batch_never_exceeds_result(admin_client, match_data, score, count):
    mid = match_data["match"]
    assert admin_client.put(f"/matches/{mid}/result", json={"home_score": score, "away_score": 0}).is_success
    response = upload(admin_client, stat_csv(mid, match_data["players"][:count]), "player-stats")
    assert response.status_code == 422
    assert response.json()["errors"][0]["line"] == count + 1
    with TestingSessionLocal() as db:
        assert db.query(PlayerMatchStats).count() == 0


def test_reimport_skips_already_credited_rows(admin_client, match_data):
    mid = match_data["match"]
    players = match_data["players"]
    assert admin_client.put(f"/matches/{mid}/result", json={"home_score": 3, "away_score": 0}).is_success
    assert upload(admin_client, stat_csv(mid, players[:1]), "player-stats").is_success
    response = upload(admin_client, stat_csv(mid, players[:2]), "player-stats")
    assert response.is_success
    assert (response.json()["skipped"], response.json()["inserted"]) == (1, 1)
    # A final score may include a goal with no individual scorer credited.
    assert admin_client.put(f"/matches/{mid}/result", json={"home_score": 3, "away_score": 0}).is_success


@pytest.mark.parametrize("writer", ["stat", "result"])
def test_csv_observes_concurrent_writer(admin_client, admin_user, match_data, writer):
    mid = match_data["match"]
    first, second, _ = match_data["players"]
    assert admin_client.put(f"/matches/{mid}/result", json={"home_score": 1, "away_score": 0}).is_success
    lock_requested = Event()

    def wait_and_import():
        with TestingSessionLocal() as db:
            conn = db.connection()
            def observe_lock(conn, cursor, statement, params, context, many):
                if "FOR UPDATE" in statement:
                    lock_requested.set()
            event.listen(conn, "before_cursor_execute", observe_lock)
            return import_csv(db, admin_user.id, "player-stats", "fixture", "test",
                              stat_csv(mid, [second]).encode())

    with ThreadPoolExecutor(1) as pool, TestingSessionLocal() as db:
        match = db.scalar(select(Match).where(Match.id == mid).with_for_update())
        job = pool.submit(wait_and_import)
        try:
            assert lock_requested.wait(5)
            if writer == "stat":
                save_statistics(db, mid, first, StatsCreate(player_id=first, minutes_played=90,
                                                           goals=1, assists=0, shots=1))
            else:
                match.home_score = 0
                db.commit()
        finally:
            db.rollback()
        report, status = job.result(timeout=5)
        assert status == 422 and report["inserted"] == 0
