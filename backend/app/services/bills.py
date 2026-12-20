import httpx

from fastapi import HTTPException, status

from backend.app.core.config import get_settings


async def bills_request(
    method: str,
    access_token: str,
    *,
    bill_id: str | None = None,
    params: dict | None = None,
    payload: dict | None = None,
):
    """Make a user-scoped request to the Supabase bills table."""

    settings = get_settings()

    if not settings.supabase_url or not settings.supabase_anon_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is not configured.",
        )

    url = f"{settings.supabase_url.rstrip('/')}/rest/v1/bills"

    if bill_id:
        url += f"?id=eq.{bill_id}"

    headers = {
        "apikey": settings.supabase_anon_key,
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }

    if method in ("POST", "PATCH"):
        headers["Prefer"] = "return=representation"

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.request(
                method,
                url,
                headers=headers,
                params=params,
                json=payload,
            )

    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not reach the database service.",
        ) from exc

    if response.status_code in (401, 403):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Database access was denied.",
        )

    if response.is_error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The database request could not be completed.",
        )

    if response.status_code == 204 or not response.content:
        return None

    try:
        return response.json()
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Invalid response from the database.",
        ) from exc