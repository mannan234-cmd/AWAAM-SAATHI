import re
from io import BytesIO
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from backend.app.core.security import get_current_user

router = APIRouter(prefix="/api/v1/tts", tags=["Text to Speech"])


class TTSRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    language: Literal["English", "اردو", "Punjabi"]


def clean_text(text: str) -> str:
    text = re.sub(r"```.*?```", " ", text, flags=re.DOTALL)
    text = re.sub(r"!\[([^\]]*)\]\([^)]+\)", r"\1", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    text = re.sub(r"https?://\S+|www\.\S+", " ", text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"(?m)^\s{0,3}#{1,6}\s*", "", text)
    text = re.sub(r"(?m)^\s*[-*_]{3,}\s*$", " ", text)
    text = re.sub(r"[*_~`]", "", text)
    text = re.sub(r"(?m)^\s*[-+]\s+", "", text)
    text = re.sub(r"(?m)^\s*\d+[.)]\s+", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


@router.post("/synthesize")
async def synthesize_speech(
    request: TTSRequest,
    user: dict[str, Any] = Depends(get_current_user),
):
    if request.language == "Punjabi":
        raise HTTPException(
            status_code=422,
            detail="Pakistani Punjabi voice is not currently available. Please select Urdu or English.",
        )

    text = clean_text(request.text)
    if not text:
        raise HTTPException(status_code=400, detail="There is no readable text to speak.")

    voice = (
        "ur-PK-AsadNeural"
        if request.language == "اردو"
        else "en-US-BrianNeural"
    )

    try:
        try:
            import edge_tts
        except ImportError as exc:
            raise HTTPException(
                status_code=503,
                detail="Text-to-speech is not installed. Install backend requirements and try again.",
            ) from exc

        audio = BytesIO()
        communicate = edge_tts.Communicate(text, voice)
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio.write(chunk["data"])

        if audio.tell() == 0:
            raise RuntimeError("No audio was generated.")

        audio.seek(0)
        return StreamingResponse(
            audio,
            media_type="audio/mpeg",
            headers={"Cache-Control": "no-store"},
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Voice generation failed. Check your internet connection and try again.",
        ) from exc
