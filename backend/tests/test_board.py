import os
import secrets
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db import get_session
from app.main import app

PASSWORD = secrets.token_urlsafe(24)


@pytest.fixture
def client() -> Iterator[TestClient]:
    url = os.getenv("TODO_TEST_DATABASE_URL")
    if not url:
        pytest.skip("Set TODO_TEST_DATABASE_URL to run the PostgreSQL integration tests")
    if url == "local":
        from app.config import settings

        if settings.database_override or settings.postgres_host != "127.0.0.1":
            pytest.fail("Use an explicit TODO_TEST_DATABASE_URL for a custom database")
        url = settings.database_url

    schema = "test_" + uuid4().hex
    admin = create_engine(url, hide_parameters=True)
    with admin.begin() as connection:
        connection.exec_driver_sql(f"CREATE SCHEMA {schema}")

    test_engine = create_engine(url, hide_parameters=True, connect_args={"options": f"-csearch_path={schema}"})

    def test_session():
        with Session(test_engine) as session:
            yield session

    try:
        config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
        with test_engine.begin() as connection:
            config.attributes["connection"] = connection
            command.upgrade(config, "head")

        app.dependency_overrides[get_session] = test_session
        with TestClient(app) as browser:
            yield browser
    finally:
        app.dependency_overrides.pop(get_session, None)
        test_engine.dispose()
        with admin.begin() as connection:
            connection.exec_driver_sql(f"DROP SCHEMA {schema} CASCADE")
        admin.dispose()


def create(client: TestClient, title: str, status: str = "not-started") -> str:
    response = client.post("/api/tasks", json={"title": title, "status": status})
    assert response.status_code == 201
    return response.json()["created_id"]


def register(client: TestClient, email: str = "first@example.com"):
    return client.post("/api/auth/register", json={"email": email, "password": PASSWORD})


@pytest.fixture
def member(client: TestClient) -> TestClient:
    assert register(client).status_code == 201
    return client


def test_task_lifecycle_and_positions(member: TestClient):
    client = member
    alpha = create(client, "Alpha")
    beta = create(client, "Beta")
    done = create(client, "Done", "completed")

    moved = client.post(f"/api/tasks/{beta}/move", json={"status": "not-started", "before_id": alpha})
    assert [task["id"] for task in moved.json()["tasks"]][:2] == [beta, alpha]

    edited = client.put(f"/api/tasks/{alpha}", json={"title": " Changed ", "status": "in-progress", "tags": ["Figma"]})
    task = next(item for item in edited.json()["tasks"] if item["id"] == alpha)
    assert (task["title"], task["status"], task["position"], task["tags"]) == ("Changed", "in-progress", 0, ["Figma"])

    deleted = client.delete(f"/api/tasks/{done}").json()
    assert [item["id"] for item in deleted["tasks"]] == [beta, alpha]
    assert client.post(f"/api/tasks/{done}/restore").status_code == 200
    assert client.post(f"/api/tasks/{done}/restore").status_code == 200
    assert [task["id"] for task in client.get("/api/tasks").json()["tasks"]] == [beta, alpha, done]


def test_import_is_atomic_and_does_not_restore_deleted_data(member: TestClient):
    client = member
    payload = {"tasks": [{
        "id": "browser-one", "title": "Imported", "status": "completed", "position": 7,
        "priority": "high", "legacy_tag": "work", "created_at": "2026-01-10T12:00:00Z",
    }]}
    imported = client.post("/api/import", json=payload).json()
    assert imported["imported"] is True
    assert imported["tasks"][0]["position"] == 0
    assert imported["tasks"][0]["legacy_tag"] == "work"
    assert client.delete("/api/tasks/browser-one").status_code == 200
    assert client.post("/api/import", json=payload).json() == {"tasks": [], "imported": False}


def test_parallel_writes_store_each_task_once(member: TestClient):
    client = member
    with ThreadPoolExecutor(max_workers=4) as workers:
        ids = list(workers.map(lambda i: create(client, f"Task {i}"), range(12)))
    assert len(set(ids)) == 12
    tasks = client.get("/api/tasks").json()["tasks"]
    assert [task["position"] for task in tasks] == list(range(12))
    assert {task["id"] for task in tasks} == set(ids)


def test_validation_and_stale_drop_do_not_modify_the_board(member: TestClient):
    client = member
    task_id = create(client, "Existing")
    assert client.post("/api/tasks", json={"title": "   "}).status_code == 422
    assert client.post(f"/api/tasks/{task_id}/move", json={"status": "completed", "before_id": "missing"}).status_code == 409
    assert client.delete("/api/tasks/missing").status_code == 404
    assert client.get("/api/tasks").json()["tasks"][0]["status"] == "not-started"


def test_registration_login_and_revocable_session(client: TestClient):
    assert client.get("/api/tasks").status_code == 401
    assert client.post("/api/tasks", json={"title": "Anonymous"}).status_code == 401
    created = register(client, "Owner@Example.com")
    assert created.status_code == 201
    assert created.json()["email"] == "owner@example.com"
    cookie = created.headers["set-cookie"]
    assert "HttpOnly" in cookie and "SameSite=strict" in cookie
    assert register(client, "owner@example.com").status_code == 409
    saved_cookie = client.cookies.get("mantra_session")
    assert client.post("/api/auth/logout").status_code == 204
    assert client.get("/api/auth/me", headers={"cookie": f"mantra_session={saved_cookie}"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "owner@example.com", "password": "wrong"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "OWNER@example.com", "password": PASSWORD}).status_code == 200
    assert client.get("/api/auth/me").json() == created.json()


def test_accounts_cannot_read_edit_move_delete_or_restore_other_tasks(member: TestClient):
    private = create(member, "First account private")
    archived = create(member, "First account deleted")
    assert member.delete(f"/api/tasks/{archived}").status_code == 200
    with TestClient(app) as second:
        assert register(second, "second@example.com").status_code == 201
        assert second.get("/api/tasks").json() == {"tasks": []}
        assert second.put(f"/api/tasks/{private}", json={"title": "Modified"}).status_code == 404
        assert second.post(f"/api/tasks/{private}/move", json={"status": "completed"}).status_code == 404
        assert second.delete(f"/api/tasks/{private}").status_code == 404
        assert second.post(f"/api/tasks/{archived}/restore").status_code == 404
        own = create(second, "Second account private")
        stale = second.post(f"/api/tasks/{own}/move", json={"status": "not-started", "before_id": private})
        assert stale.status_code == 409
        assert [task["id"] for task in second.get("/api/tasks").json()["tasks"]] == [own]
        assert [task["id"] for task in member.get("/api/tasks").json()["tasks"]] == [private]
        assert member.post(f"/api/tasks/{archived}/restore").status_code == 200


def test_cross_origin_mutations_are_rejected(member: TestClient):
    remote = {"origin": "https://example.com", "sec-fetch-site": "cross-site"}
    assert member.post("/api/tasks", json={"title": "Injected"}, headers=remote).status_code == 403
    assert member.post("/api/auth/logout", headers=remote).status_code == 403
    assert member.get("/api/tasks").json() == {"tasks": []}


def test_https_session_and_browser_headers(client: TestClient, monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, "app_origin", "https://board.example.com")
    monkeypatch.setattr(settings, "session_cookie_secure", False)
    response = register(client, "secure@example.com")
    assert response.status_code == 201
    assert "Secure" in response.headers["set-cookie"]
    assert response.headers["cache-control"] == "no-store"
    page = client.get("/board")
    assert "frame-ancestors 'none'" in page.headers["content-security-policy"]
    assert page.headers["x-content-type-options"] == "nosniff"
