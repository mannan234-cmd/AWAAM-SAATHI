from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.core.config import get_settings
from backend.app.routers.system import router as system_router
from backend.app.routers.auth import router as auth_router
from backend.app.routers.ai import router as ai_router
from backend.app.routers.bills import router as bills_router
from backend.app.routers.tts import router as tts_router

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description="Backend API for AWAAM SAATHI Bill Saathi and Form Saathi.",
    version=settings.app_version,
    docs_url="/docs" if settings.app_env.lower() != "production" else None,
    redoc_url="/redoc" if settings.app_env.lower() != "production" else None,
    openapi_url="/openapi.json" if settings.app_env.lower() != "production" else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
)

app.include_router(system_router)
app.include_router(auth_router)
app.include_router(ai_router)
app.include_router(bills_router)
app.include_router(tts_router)


@app.get("/health", tags=["System"])
async def health_check() -> dict[str, str]:
    """Liveness endpoint: confirms that the API process is responding."""
    return {
        "status": "ok",
        "service": "awaam-saathi-api",
        "version": settings.app_version,
    }


@app.get("/api/v1", tags=["System"])
async def api_root() -> dict[str, str]:
    return {
        "name": settings.app_name,
        "status": "authentication-enabled",
        "version": settings.app_version,
        "message": "Authentication foundation is ready. Feature APIs are being added milestone by milestone.",
    }
