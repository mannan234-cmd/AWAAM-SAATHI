from datetime import date
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, Field

from backend.app.core.security import get_current_user
from backend.app.services.bills import bills_request


router = APIRouter(
    prefix="/api/v1/bills",
    tags=["Bill Saathi"],
)


class BillCreate(BaseModel):
    utility_type: Literal["electricity", "gas", "other"]
    provider_name: str | None = Field(default=None, max_length=150)
    bill_amount: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    units_consumed: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=3)
    due_date: date | None = None
    currency: str = Field(default="PKR", min_length=3, max_length=3)


class BillUpdate(BaseModel):
    utility_type: Literal["electricity", "gas", "other"] | None = None
    provider_name: str | None = Field(default=None, max_length=150)
    bill_amount: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    units_consumed: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=3)
    due_date: date | None = None
    currency: str | None = Field(default=None, min_length=3, max_length=3)


def extract_token(authorization: str) -> str:
    return authorization.split(" ", 1)[1].strip()


@router.get("")
async def list_bills(
    authorization: str = Header(...),
    user: dict[str, Any] = Depends(get_current_user),
):
    return await bills_request(
        "GET",
        extract_token(authorization),
        params={
            "select": "*",
            "order": "created_at.desc",
        },
    )


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_bill(
    bill: BillCreate,
    authorization: str = Header(...),
    user: dict[str, Any] = Depends(get_current_user),
):
    payload = bill.model_dump(mode="json")
    payload["user_id"] = user["id"]

    result = await bills_request(
        "POST",
        extract_token(authorization),
        payload=payload,
    )

    return result[0] if result else None


@router.get("/{bill_id}")
async def get_bill(
    bill_id: UUID,
    authorization: str = Header(...),
    user: dict[str, Any] = Depends(get_current_user),
):
    result = await bills_request(
        "GET",
        extract_token(authorization),
        bill_id=str(bill_id),
        params={"select": "*"},
    )

    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bill not found.",
        )

    return result[0]


@router.patch("/{bill_id}")
async def update_bill(
    bill_id: UUID,
    bill: BillUpdate,
    authorization: str = Header(...),
    user: dict[str, Any] = Depends(get_current_user),
):
    payload = bill.model_dump(
        exclude_unset=True,
        mode="json",
    )

    if not payload:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No bill fields were provided.",
        )

    result = await bills_request(
        "PATCH",
        extract_token(authorization),
        bill_id=str(bill_id),
        payload=payload,
    )

    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bill not found.",
        )

    return result[0]


@router.delete("/{bill_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_bill(
    bill_id: UUID,
    authorization: str = Header(...),
    user: dict[str, Any] = Depends(get_current_user),
):
    await bills_request(
        "DELETE",
        extract_token(authorization),
        bill_id=str(bill_id),
    )

    return None