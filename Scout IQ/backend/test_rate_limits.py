from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from threading import Barrier

import pytest
from fastapi import HTTPException
from sqlalchemy import func, select

from app.core import rate_limits
from app.core.security import create_access_token
from app.models import RateLimitBucket
from conftest import TestingSessionLocal, TEST_PASSWORD


@pytest.fixture
def quota_clock(monkeypatch):
    clock = [1_800_000_000]
    monkeypatch.setattr(rate_limits, "database_seconds", lambda db: clock[0])
    return clock


@pytest.mark.parametrize("username", ["test_viewer", "unknown_scout"])
def test_login_limits_existing_and_unknown_equally(client, viewer_user, monkeypatch, username, quota_clock):
    monkeypatch.setattr(rate_limits, "settings", replace(rate_limits.settings, login_limit=1))
    body = {"username": username, "password": "incorrect-password"}
    assert client.post("/auth/login", json=body).status_code == 401
    response = client.post("/auth/login", json=body, headers={"X-Forwarded-For": "198.51.100.2"})
    assert response.status_code == 429
    assert 1 <= int(response.headers["Retry-After"]) <= 900
    with TestingSessionLocal() as db:
        assert all(len(key) == 64 and username not in key for key in db.scalars(select(RateLimitBucket.key)))


def test_registration_and_refresh_quota(client, monkeypatch, quota_clock):
    monkeypatch.setattr(rate_limits, "settings", replace(rate_limits.settings, register_limit=1, refresh_limit=1))
    body = {"username": "limited_scout", "email": "limited@example.com", "password": TEST_PASSWORD}
    assert client.post("/auth/register", json=body).status_code == 201
    assert client.post("/auth/register", json=body).status_code == 429
    assert client.post("/auth/refresh").status_code == 401
    assert client.post("/auth/refresh", headers={"Forwarded": "for=203.0.113.1"}).status_code == 429


def test_analytics_limits_shared_across_routes_and_checks_auth(client, viewer_user, monkeypatch, quota_clock):
    monkeypatch.setattr(rate_limits, "settings", replace(rate_limits.settings, analytics_limit=1))
    assert client.get("/analytics/rankings").status_code == 200
    assert client.get("/club-directory", headers={"X-Forwarded-For": "192.0.2.1"}).status_code == 429
    headers = {"Authorization": "Bearer " + create_access_token(viewer_user.id)}
    assert client.get("/club-directory", headers=headers).status_code == 200
    assert client.get("/analytics/rankings", headers=headers).status_code == 429
    assert client.get("/health/live").is_success


def test_quota_counts_across_concurrent_sessions_and_expires(setup_test_database, quota_clock):
    workers = 8
    ready = Barrier(workers)
    limits = [("peer", "one-peer", 3)]
    def attempt(index):
        with TestingSessionLocal() as db:
            ready.wait(timeout=10)
            try:
                rate_limits.consume(db, "fixture", limits, 86400)
            except HTTPException as error:
                return error.status_code
            return 200
    with ThreadPoolExecutor(workers) as pool:
        statuses = list(pool.map(attempt, range(workers)))
    assert sorted(statuses) == [200] * 3 + [429] * 5
    with TestingSessionLocal() as db:
        bucket = db.scalars(select(RateLimitBucket)).one()
        assert bucket.count == 3
        quota_clock[0] = bucket.expires_at
        rate_limits.consume(db, "fixture", limits, 86400)
        assert db.scalar(select(func.count()).select_from(RateLimitBucket)) == 1
        assert db.scalars(select(RateLimitBucket.count)).one() == 1


def test_login_peer_quota_applies_across_usernames(client, monkeypatch, quota_clock):
    monkeypatch.setattr(rate_limits, "settings", replace(rate_limits.settings, login_limit=1))
    for index in range(5):
        response = client.post(
            "/auth/login", json={"username": f"unknown_{index}", "password": "wrong-password"},
            headers={"X-Forwarded-For": f"192.0.2.{index}"},
        )
        assert response.status_code == (401 if index < 4 else 429)
    assert response.headers["Retry-After"] == "900"
    quota_clock[0] += 899
    assert client.post("/auth/login", json={"username": "unknown_7", "password": "wrong-password"}).headers["Retry-After"] == "1"
    quota_clock[0] += 1
    assert client.post("/auth/login", json={"username": "unknown_7", "password": "wrong-password"}).status_code == 401
