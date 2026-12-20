from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)


def test_auth_me_requires_bearer_token():
    response = client.get("/api/v1/auth/me")

    assert response.status_code == 401
    assert response.json()["detail"] == "A bearer access token is required."


@pytest.mark.parametrize(
    "authorization",
    [
        "Basic abc",
        "Bearer",
        "Bearer ",
        "Bearer token with spaces",
    ],
)
def test_auth_me_rejects_malformed_tokens(authorization):
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": authorization},
    )

    assert response.status_code == 401


@patch("backend.app.core.security.get_settings")
def test_auth_me_returns_authenticated_user(mock_settings):
    mock_settings.return_value.supabase_url = "https://example.supabase.co"
    mock_settings.return_value.supabase_anon_key = "test-anon-key"

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.is_error = False
    mock_response.json.return_value = {
        "id": "test-user-id",
        "email": "test@example.com",
        "role": "authenticated",
        "email_confirmed_at": "2026-12-19T10:00:00Z",
    }

    mock_client = AsyncMock()
    mock_client.get.return_value = mock_response

    mock_context = AsyncMock()
    mock_context.__aenter__.return_value = mock_client
    mock_context.__aexit__.return_value = None

    with patch(
        "backend.app.core.security.httpx.AsyncClient",
        return_value=mock_context,
    ):
        response = client.get(
            "/api/v1/auth/me",
            headers={"Authorization": "Bearer valid-test-token"},
        )

    assert response.status_code == 200
    assert response.json()["id"] == "test-user-id"
    assert response.json()["email"] == "test@example.com"