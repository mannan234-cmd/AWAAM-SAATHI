from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)


def test_health_check_returns_ok() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["service"] == "awaam-saathi-api"


def test_api_root_is_versioned() -> None:
    response = client.get("/api/v1")
    assert response.status_code == 200
    assert response.json()["name"] == "AWAAM SAATHI API"
    assert response.json()["version"] == "0.3.0"


def test_config_status_does_not_expose_secrets() -> None:
    response = client.get("/api/v1/system/config-status")
    assert response.status_code == 200
    body = response.json()
    assert body["secrets_exposed"] is False
    assert "supabase_service_role_key" not in str(body)
