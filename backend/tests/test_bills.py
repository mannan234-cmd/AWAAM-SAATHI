
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.core.security import get_current_user


client = TestClient(app)

TEST_USER = {
    "id": "61a4df0d-0e72-40db-84d4-a063085349dd",
    "email": "test@example.com",
}

TEST_BILL = {
    "id": "11111111-1111-4111-8111-111111111111",
    "user_id": TEST_USER["id"],
    "utility_type": "electricity",
    "provider_name": "LESCO",
    "bill_amount": 12000,
    "units_consumed": 250,
    "due_date": "2026-12-30",
    "currency": "PKR",
}


@pytest.fixture
def authenticated_client():
    app.dependency_overrides[get_current_user] = lambda: TEST_USER

    yield client

    app.dependency_overrides.clear()


def test_bills_require_authentication():
    response = client.get("/api/v1/bills")

    assert response.status_code == 401


@patch(
    "backend.app.routers.bills.bills_request",
    new_callable=AsyncMock,
)
def test_list_bills(mock_request, authenticated_client):
    mock_request.return_value = [TEST_BILL]

    response = authenticated_client.get(
        "/api/v1/bills",
        headers={"Authorization": "Bearer test-token"},
    )

    assert response.status_code == 200
    assert response.json() == [TEST_BILL]
    mock_request.assert_awaited_once()


@patch(
    "backend.app.routers.bills.bills_request",
    new_callable=AsyncMock,
)
def test_create_bill(mock_request, authenticated_client):
    mock_request.return_value = [TEST_BILL]

    response = authenticated_client.post(
        "/api/v1/bills",
        headers={"Authorization": "Bearer test-token"},
        json={
            "utility_type": "electricity",
            "provider_name": "LESCO",
            "bill_amount": 12000,
            "units_consumed": 250,
            "due_date": "2026-12-30",
            "currency": "PKR",
        },
    )

    assert response.status_code == 201
    assert response.json()["id"] == TEST_BILL["id"]

    payload = mock_request.await_args.kwargs["payload"]
    assert payload["user_id"] == TEST_USER["id"]


@patch(
    "backend.app.routers.bills.bills_request",
    new_callable=AsyncMock,
)
def test_get_bill(mock_request, authenticated_client):
    mock_request.return_value = [TEST_BILL]

    response = authenticated_client.get(
        f"/api/v1/bills/{TEST_BILL['id']}",
        headers={"Authorization": "Bearer test-token"},
    )

    assert response.status_code == 200
    assert response.json()["id"] == TEST_BILL["id"]


@patch(
    "backend.app.routers.bills.bills_request",
    new_callable=AsyncMock,
)
def test_update_bill(mock_request, authenticated_client):
    updated_bill = {**TEST_BILL, "bill_amount": 15000}
    mock_request.return_value = [updated_bill]

    response = authenticated_client.patch(
        f"/api/v1/bills/{TEST_BILL['id']}",
        headers={"Authorization": "Bearer test-token"},
        json={"bill_amount": 15000},
    )

    assert response.status_code == 200
    assert response.json()["bill_amount"] == 15000


@patch(
    "backend.app.routers.bills.bills_request",
    new_callable=AsyncMock,
)
def test_delete_bill(mock_request, authenticated_client):
    mock_request.return_value = None

    response = authenticated_client.delete(
        f"/api/v1/bills/{TEST_BILL['id']}",
        headers={"Authorization": "Bearer test-token"},
    )

    assert response.status_code == 204
    mock_request.assert_awaited_once()

@patch(
    "backend.app.routers.bills.bills_request",
    new_callable=AsyncMock,
)
def test_get_bill_returns_404_when_bill_is_not_visible_to_user(
    mock_request,
    authenticated_client,
):
    # Simulate Supabase RLS hiding another user's bill.
    mock_request.return_value = []

    response = authenticated_client.get(
        f"/api/v1/bills/{TEST_BILL['id']}",
        headers={"Authorization": "Bearer test-token"},
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Bill not found."
