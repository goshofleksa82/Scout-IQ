import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.models import AuditLog, ScoutingReport
from conftest import TEST_PASSWORD, TestingSessionLocal
from test_watchlists import viewer_client


def test_prospect_report_identity_is_saved_in_each_revision(viewer_client, seed_test_players):
    client = viewer_client
    values = {"name":"Synthetic Candidate", "position":"Winger", "observed_club":"Fixture FC",
              "age":20, "age_as_of":"2024-04-01", "catalogue_player_id":1}
    response = client.post("/prospects", json=values)
    assert response.status_code == 201
    pid = response.json()["id"]
    assert client.get("/prospects?q=synthetic").json()["total"] == 1
    assert client.get("/prospects?q=%25").json()["total"] == 0
    created = client.post("/reports", json={"prospect_id":pid, "title":"Original"})
    assert created.status_code == 201
    rid = created.json()["id"]
    assert created.json()["player_id"] is None
    assert created.json()["subject_snapshot"]["name"] == values["name"]
    assert client.put(f"/prospects/{pid}", json={**values,"name":"Corrected Candidate"}).status_code == 200
    assert client.get(f"/reports/{rid}").json()["subject_snapshot"]["name"] == values["name"]
    response = client.put(f"/reports/{rid}", json={"title":"Edited","expected_version":1})
    assert response.status_code == 200
    assert response.json()["subject_snapshot"]["name"] == "Corrected Candidate"
    history = client.get(f"/reports/{rid}/history").json()["revisions"]
    assert [item["subject_snapshot"]["name"] for item in history] == ["Corrected Candidate",values["name"]]
    with TestingSessionLocal() as db:
        for log in db.scalars(select(AuditLog).where(AuditLog.entity.in_(["scouting_reports", "scouting_report_versions"]))):
            assert "Candidate" not in str(log.before) and "Candidate" not in str(log.after)


def test_prospect_and_its_reports_are_private_even_to_admin(viewer_client, viewer_user, admin_user):
    client = viewer_client
    pid = client.post("/prospects", json={"name":"Private Fixture"}).json()["id"]
    rid = client.post("/reports", json={"prospect_id":pid,"title":"Private Report"}).json()["id"]
    token = client.post("/auth/login", json={"username":admin_user.username,"password":TEST_PASSWORD}).json()["access_token"]
    client.headers["Authorization"] = "Bearer " + token
    for path in (f"/prospects/{pid}", f"/reports/{rid}", f"/reports/{rid}/history"):
        assert client.get(path).status_code == 404
    assert client.get("/prospects?q=Private").json()["total"] == 0
    assert client.put(f"/prospects/{pid}", json={"name":"Different"}).status_code == 404
    assert client.post("/reports", json={"title":"Unauthorized","prospect_id":pid}).status_code == 404
    with TestingSessionLocal() as db, pytest.raises(IntegrityError):
        db.add(ScoutingReport(author_id=admin_user.id, prospect_id=pid, title="Invalid owner"))
        db.flush()


@pytest.mark.parametrize("payload", [{}, {"player_id":1, "prospect_id":1}])
def test_report_requires_exactly_one_subject(viewer_client, payload):
    assert viewer_client.post("/reports", json={"title":"Fixture", **payload}).status_code == 422


def test_age_requires_a_date_and_link_is_explicit(viewer_client, seed_test_players):
    client = viewer_client
    assert client.post("/prospects", json={"name":"Valid","age":21}).status_code == 422
    assert client.post("/prospects", json={"name":"Valid","catalogue_player_id":999999}).status_code == 404
    prospect = client.post("/prospects", json={"name":"Erling Haaland"}).json()
    assert prospect["catalogue_player_id"] is None
