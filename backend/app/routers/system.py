from fastapi import APIRouter

from backend.app.core.config import get_settings

router = APIRouter(prefix="/api/v1/system", tags=["System"])
settings = get_settings()


@router.get("/config-status")
async def config_status() -> dict[str, object]:
    """Expose integration readiness without revealing credentials or secret values."""
    supabase_configured = bool(settings.supabase_url and settings.supabase_anon_key)
    return {
        "environment": settings.app_env,
        "supabase": {
            "configured": supabase_configured,
            "status": "configured" if supabase_configured else "not_configured",
        },
        "upload_limit_mb": settings.max_upload_size_mb,
        "secrets_exposed": False,
    }
