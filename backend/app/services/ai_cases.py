from __future__ import annotations

from typing import Any
from urllib.parse import quote
from uuid import uuid4

import httpx
from fastapi import HTTPException, status

from backend.app.core.config import get_settings


def _headers(access_token: str) -> dict[str, str]:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_anon_key:
        raise HTTPException(status_code=503, detail="Database service is not configured.")
    return {
        "apikey": settings.supabase_anon_key,
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }


async def save_bill_case(
    *, access_token: str, user_id: str, filename: str, mime_type: str,
    content: bytes, analysis: dict[str, Any], conversation: str,
    language: str,
) -> dict[str, Any]:
    """Save the uploaded document and its AI analysis using the caller's JWT and RLS."""
    settings = get_settings()
    base = settings.supabase_url.rstrip("/")
    headers = _headers(access_token)
    case_id = str(uuid4())
    document_id = str(uuid4())
    safe_name = quote(filename.replace("/", "_").replace("\\", "_"), safe="")
    storage_path = f"{user_id}/{case_id}/{document_id}_{safe_name}"

    async with httpx.AsyncClient(timeout=30.0) as client:
        upload = await client.post(
            f"{base}/storage/v1/object/awaam-private-documents/{storage_path}",
            headers={**headers, "Content-Type": mime_type, "x-upsert": "false"},
            content=content,
        )
        if upload.is_error:
            raise HTTPException(status_code=502, detail="Could not securely save the uploaded document. Check the private storage bucket and permissions.")

        case_payload = {
            "id": case_id, "user_id": user_id, "module": "bill",
            "language": "ur" if language == "اردو" else "pa" if language == "Punjabi" else "en",
            "title": "Bill analysis", "status": "completed",
            "input_data": {"conversation": conversation[-6000:], "filename": filename},
            "result_data": analysis,
        }
        case_response = await client.post(
            f"{base}/rest/v1/cases", headers={**headers, "Prefer": "return=representation"},
            json=case_payload,
        )
        if case_response.is_error:
            await client.delete(
                f"{base}/storage/v1/object/awaam-private-documents/{storage_path}",
                headers=headers,
            )
            raise HTTPException(status_code=502, detail="Could not save the bill analysis case. Apply the latest Supabase migration and try again.")

        doc_payload = {
            "id": document_id, "user_id": user_id, "case_id": case_id,
            "storage_path": storage_path, "original_filename": filename,
            "mime_type": mime_type, "size_bytes": len(content),
            "processing_status": "processed",
        }
        doc_response = await client.post(
            f"{base}/rest/v1/documents", headers={**headers, "Prefer": "return=representation"},
            json=doc_payload,
        )
        if doc_response.is_error:
            raise HTTPException(status_code=502, detail="The case was saved, but document metadata could not be saved.")

        fields = analysis.get("extracted_fields") or {}
        amount = fields.get("total_amount")
        units = fields.get("units_consumed")
        due_date = fields.get("due_date")
        utility = str(fields.get("utility_type") or "other").lower()
        if utility not in {"electricity", "gas", "other"}:
            utility = "other"
        bill_payload = {
            "user_id": user_id, "case_id": case_id, "utility_type": utility,
            "provider_name": fields.get("provider_name"),
            "bill_amount": amount if isinstance(amount, (int, float)) and amount >= 0 else None,
            "units_consumed": units if isinstance(units, (int, float)) and units >= 0 else None,
            "due_date": due_date if isinstance(due_date, str) and len(due_date) == 10 else None,
            "currency": "PKR",
            "source_data": {"extracted_fields": fields, "findings": analysis.get("findings", [])},
        }
        bill_response = await client.post(
            f"{base}/rest/v1/bills", headers={**headers, "Prefer": "return=representation"},
            json=bill_payload,
        )
        if bill_response.is_error:
            # Keep the case and document; an incomplete extraction must not destroy the analysis.
            bill_id = None
        else:
            rows = bill_response.json()
            bill_id = rows[0].get("id") if rows else None

    return {"case_id": case_id, "document_id": document_id, "bill_id": bill_id}


async def get_previous_bills(access_token: str, limit: int = 5) -> list[dict[str, Any]]:
    settings = get_settings()
    headers = _headers(access_token)
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.get(
            f"{settings.supabase_url.rstrip('/')}/rest/v1/bills",
            headers=headers,
            params={"select": "utility_type,provider_name,bill_amount,units_consumed,due_date,created_at", "order": "created_at.desc", "limit": str(limit)},
        )
    if response.is_error:
        return []
    data = response.json()
    return data if isinstance(data, list) else []


async def save_form_case(
    *, access_token: str, user_id: str, filename: str, mime_type: str,
    content: bytes, analysis: dict[str, Any], conversation: str, language: str,
) -> dict[str, Any]:
    """Persist a Form Saathi upload, extracted guidance and checklist under caller RLS."""
    settings = get_settings()
    base = settings.supabase_url.rstrip("/")
    headers = _headers(access_token)
    case_id = str(uuid4())
    document_id = str(uuid4())
    checklist_id = str(uuid4())
    safe_name = quote(filename.replace("/", "_").replace("\\", "_"), safe="")
    storage_path = f"{user_id}/{case_id}/{document_id}_{safe_name}"
    language_code = "ur" if language == "اردو" else "pa" if language == "Punjabi" else "en"

    async with httpx.AsyncClient(timeout=30.0) as client:
        upload = await client.post(
            f"{base}/storage/v1/object/awaam-private-documents/{storage_path}",
            headers={**headers, "Content-Type": mime_type, "x-upsert": "false"},
            content=content,
        )
        if upload.is_error:
            raise HTTPException(status_code=502, detail="Could not securely save the uploaded form. Check the private storage bucket and permissions.")

        case_payload = {
            "id": case_id, "user_id": user_id, "module": "form", "language": language_code,
            "title": analysis.get("form_title") or "Form assistance", "status": "completed",
            "input_data": {"conversation": conversation[-6000:], "filename": filename},
            "result_data": analysis,
        }
        case_response = await client.post(
            f"{base}/rest/v1/cases", headers={**headers, "Prefer": "return=representation"},
            json=case_payload,
        )
        if case_response.is_error:
            await client.delete(f"{base}/storage/v1/object/awaam-private-documents/{storage_path}", headers=headers)
            raise HTTPException(status_code=502, detail="Could not save the form case. Apply the latest Supabase migration and try again.")

        doc_payload = {
            "id": document_id, "user_id": user_id, "case_id": case_id,
            "storage_path": storage_path, "original_filename": filename,
            "mime_type": mime_type, "size_bytes": len(content), "processing_status": "processed",
        }
        doc_response = await client.post(
            f"{base}/rest/v1/documents", headers={**headers, "Prefer": "return=representation"},
            json=doc_payload,
        )
        if doc_response.is_error:
            raise HTTPException(status_code=502, detail="The form case was saved, but document metadata could not be saved.")

        checklist_payload = {
            "id": checklist_id, "user_id": user_id, "case_id": case_id,
            "category": analysis.get("form_title") or "Uploaded form",
            "title": analysis.get("purpose") or "Form requirements",
            "checklist": analysis.get("required_documents", []),
            "notes": analysis.get("summary", ""),
        }
        checklist_response = await client.post(
            f"{base}/rest/v1/form_checklists", headers={**headers, "Prefer": "return=representation"},
            json=checklist_payload,
        )
        if checklist_response.is_error:
            raise HTTPException(status_code=502, detail="The form and document were saved, but its checklist could not be saved. Apply the latest permissions migration.")

    return {"case_id": case_id, "document_id": document_id, "checklist_id": checklist_id}
