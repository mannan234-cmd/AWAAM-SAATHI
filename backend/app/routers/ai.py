import json
from typing import Any

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from backend.app.core.security import get_current_user
from backend.app.services.ai_cases import get_previous_bills, save_bill_case, save_form_case
from backend.app.services.gemini import GeminiService, get_gemini_service

router = APIRouter(prefix="/api/v1/ai", tags=["Artificial Intelligence"])


class AIRequest(BaseModel):
    prompt: str = Field(min_length=3, max_length=4000)


class AIResponse(BaseModel):
    success: bool
    response: str
    model: str
    dashboard: dict[str, Any] | None = None
    case_id: str | None = None
    document_id: str | None = None
    bill_id: str | None = None
    checklist_id: str | None = None


@router.post("/generate", response_model=AIResponse)
async def generate_ai_response(
    request: AIRequest,
    user: dict[str, Any] = Depends(get_current_user),
    gemini: GeminiService = Depends(get_gemini_service),
) -> AIResponse:
    is_form_saathi = "Service: Form Saathi" in request.prompt
    generator = (
        gemini.generate_researched_response
        if is_form_saathi
        else gemini.generate_response
    )
    result = await run_in_threadpool(generator, request.prompt)
    return AIResponse(success=True, response=result, model=gemini.model)


def _parse_dashboard(raw: str) -> dict[str, Any]:
    """Parse Gemini's JSON response, tolerating a surrounding markdown fence."""
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[-1].rsplit("```", 1)[0].strip()
    start, end = cleaned.find("{"), cleaned.rfind("}")
    if start < 0 or end <= start:
        return {
            "summary": raw.strip(),
            "extracted_fields": {},
            "findings": [],
            "missing_information": [],
            "recommended_actions": [],
            "follow_up_question": "",
        }
    try:
        data = json.loads(cleaned[start:end + 1])
    except json.JSONDecodeError:
        return {
            "summary": raw.strip(),
            "extracted_fields": {},
            "findings": [],
            "missing_information": [],
            "recommended_actions": [],
            "follow_up_question": "",
        }
    if not isinstance(data, dict):
        raise HTTPException(status_code=502, detail="The AI returned an invalid document analysis.")
    for key, default in (
        ("summary", ""), ("extracted_fields", {}), ("findings", []),
        ("missing_information", []), ("recommended_actions", []),
        ("follow_up_question", ""),
    ):
        if key not in data:
            data[key] = default
    if not isinstance(data["extracted_fields"], dict):
        data["extracted_fields"] = {}
    for key in ("findings", "missing_information", "recommended_actions"):
        if not isinstance(data[key], list):
            data[key] = []
    return data


@router.post("/analyze-document", response_model=AIResponse)
async def analyze_document(
    service: str = Form(...),
    language: str = Form(...),
    conversation: str = Form(default=""),
    file: UploadFile = File(...),
    authorization: str = Header(...),
    user: dict[str, Any] = Depends(get_current_user),
    gemini: GeminiService = Depends(get_gemini_service),
) -> AIResponse:
    """Analyze, securely store and create a structured Bill Saathi case."""
    if service.lower() not in {"bill", "form"}:
        raise HTTPException(status_code=400, detail="Choose Bill Saathi or Form Saathi.")
    allowed = {"application/pdf", "image/jpeg", "image/png", "image/webp"}
    if file.content_type not in allowed:
        raise HTTPException(status_code=415, detail="Upload a PDF, JPG, PNG or WebP file.")
    content = await file.read(10 * 1024 * 1024 + 1)
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File is larger than the 10 MB limit.")

    token_parts = authorization.split(" ", 1)
    if len(token_parts) != 2 or token_parts[0].lower() != "bearer":
        raise HTTPException(status_code=401, detail="A bearer access token is required.")
    access_token = token_parts[1].strip()
    if service.lower() == "form":
        form_prompt = f"""
You are AWAAM SAATHI Form Saathi for people in Pakistan. Respond in {language}; match Roman Urdu/Punjabi when used.
Read only visible information. Do not infer eligibility, official requirements, fees, deadlines or guarantees.
Mask personal identifiers. Distinguish visible facts from suggestions. Ask at most one useful follow-up question.
Return ONLY valid JSON with this structure:
{{
 "summary": "simple explanation",
 "form_title": "visible form/program title or null",
 "issuing_organization": "visible organization or null",
 "purpose": "what this form appears to be for",
 "visible_fields": ["field labels visible in the document"],
 "instructions": ["instructions explicitly visible in the document"],
 "required_documents": ["documents explicitly requested by the form; mark uncertain items as unverified"],
 "missing_information": ["information the user still needs to provide"],
 "recommended_actions": ["safe practical next steps"],
 "follow_up_question": "one question or empty string"
}}
Conversation:
{conversation[-6000:]}
"""
        raw_form = await run_in_threadpool(
            gemini.analyze_document, form_prompt, content, file.content_type
        )
        dashboard = _parse_dashboard(raw_form)
        for key, default in (("form_title", None), ("issuing_organization", None), ("purpose", ""),
                             ("visible_fields", []), ("instructions", []), ("required_documents", [])):
            dashboard.setdefault(key, default)
            if key in {"visible_fields", "instructions", "required_documents"} and not isinstance(dashboard[key], list):
                dashboard[key] = []
        saved = await save_form_case(
            access_token=access_token, user_id=user["id"], filename=file.filename or "form-upload",
            mime_type=file.content_type, content=content, analysis=dashboard,
            conversation=conversation, language=language,
        )
        response_text = dashboard.get("summary") or "Your form has been analyzed. Review the requirements and next steps."
        for heading, key in (("VISIBLE FORM FIELDS", "visible_fields"), ("INSTRUCTIONS", "instructions"),
                             ("DOCUMENTS TO PREPARE", "required_documents"),
                             ("INFORMATION STILL NEEDED", "missing_information"),
                             ("RECOMMENDED NEXT STEPS", "recommended_actions")):
            values = dashboard.get(key, [])
            if values:
                response_text += "\n\n" + heading + "\n" + "\n".join(f"• {item}" for item in values)
        if dashboard.get("follow_up_question"):
            response_text += "\n\n" + str(dashboard["follow_up_question"])
        return AIResponse(success=True, response=response_text, model=gemini.model, dashboard=dashboard,
                          case_id=saved["case_id"], document_id=saved["document_id"], checklist_id=saved["checklist_id"])

    previous_bills = await get_previous_bills(access_token)
    prompt = f"""
You are AWAAM SAATHI Bill Saathi, a careful public-assistance AI for Pakistan.
Respond in {language}. Match the user's writing style, including Roman Urdu or Roman Punjabi.
Read only visible evidence. Never guess unreadable values, tariffs, fees, taxes, rules or deadlines.
Do not repeat full CNIC, account, reference or phone numbers; mask them except last four digits.
Compare with previous saved bills only if same utility/provider and comparable fields are available.
Do not claim fraud or a confirmed billing error. Clearly distinguish observed facts from possible explanations.
Use simple language. Ask at most ONE useful follow-up question, and do not ask for information visible in the bill.
Return ONLY valid JSON, with this exact structure:
{{
 "summary": "short explanation",
 "extracted_fields": {{
   "utility_type": "electricity, gas, or other",
   "provider_name": "visible provider or null",
   "billing_period": "visible period or null",
   "due_date": "YYYY-MM-DD or null",
   "total_amount": 0,
   "units_consumed": 0,
   "previous_reading": "visible value or null",
   "current_reading": "visible value or null",
   "taxes_and_charges": ["visible line items"]
 }},
 "findings": ["fact or clearly labelled possible anomaly"],
 "missing_information": ["only information genuinely missing"],
 "recommended_actions": ["practical next steps"],
 "follow_up_question": "one question or empty string"
}}
If a number is unclear, use null. Never invent any field.
User's issue and conversation:
{conversation[-6000:]}
Previous saved bills for comparison (may be empty):
{json.dumps(previous_bills, ensure_ascii=False)}
"""
    raw = await run_in_threadpool(gemini.analyze_document, prompt, content, file.content_type)
    dashboard = _parse_dashboard(raw)
    saved = await save_bill_case(
        access_token=access_token, user_id=user["id"], filename=file.filename or "bill-upload",
        mime_type=file.content_type, content=content, analysis=dashboard,
        conversation=conversation, language=language,
    )
    response_text = dashboard.get("summary") or "Your bill has been analyzed. Review the extracted details and next steps."
    sections = [
        ("WHAT I NOTICED", dashboard.get("findings", [])),
        ("WHAT I STILL NEED", dashboard.get("missing_information", [])),
        ("RECOMMENDED ACTIONS", dashboard.get("recommended_actions", [])),
    ]
    for heading, items in sections:
        if items:
            response_text += "\n\n" + heading + "\n" + "\n".join(f"• {item}" for item in items)
    if dashboard.get("follow_up_question"):
        response_text += "\n\n" + str(dashboard["follow_up_question"])
    return AIResponse(
        success=True, response=response_text, model=gemini.model, dashboard=dashboard,
        case_id=saved["case_id"], document_id=saved["document_id"], bill_id=saved["bill_id"],
    )
