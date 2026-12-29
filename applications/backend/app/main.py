from contextlib import asynccontextmanager
from fastapi import FastAPI

from app.config import settings
from app.database import Base, engine
from app.items import router
from app.local_auth import router as auth_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield
    engine.dispose()

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    lifespan=lifespan,
)

app.include_router(router)
app.include_router(auth_router)

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "sniper-hub"}


from fastapi.exceptions import RequestValidationError
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.responses import JSONResponse


@app.exception_handler(RequestValidationError)
async def validation_error(request, exc):
    if request.url.path.startswith("/api/auth/"):
        return JSONResponse({"detail": "Invalid credentials format"}, status_code=422)
    return await request_validation_exception_handler(request, exc)
