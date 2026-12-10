"""Tests for the Phase 1 FastAPI health endpoint and error handling."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_read_root_returns_metadata() -> None:
    response = client.get("/")
    assert response.status_code == 200
    payload = response.json()
    assert payload["service"] == "Daily Brew CX Console API"
    assert payload["health_url"] == "/api/v1/health"
    assert payload["docs_url"] == "/docs"


def test_health_endpoint_returns_ok() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "Daily Brew CX Console API"
    assert "version" in payload
    assert "environment" in payload
    assert "timestamp" in payload


def test_cors_allows_local_nextjs_origin() -> None:
    response = client.get(
        "/api/v1/health",
        headers={"Origin": "http://localhost:3000"},
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:3000"


def test_not_found_returns_structured_error() -> None:
    response = client.get("/api/v1/does-not-exist")
    assert response.status_code == 404
    payload = response.json()
    assert payload["error"] == "http_error"
    assert "detail" in payload
