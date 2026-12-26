from fastapi import FastAPI
from app.config import settings

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "sniper-hub"}
