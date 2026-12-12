from fastapi import FastAPI, Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import OperationalError

from .auth import router as auth_router
from .config import settings
from .routes import router
from .service import InvalidDestination, TaskMissing

app = FastAPI(title="Mantra To-do API")
app.include_router(router)
app.include_router(auth_router)


@app.middleware("http")
async def protect_api(request: Request, call_next):
    api = request.url.path.startswith("/api/")
    if api and request.method not in ("GET", "HEAD", "OPTIONS"):
        origin = request.headers.get("origin")
        allowed_origin = (settings.app_origin or str(request.base_url)).rstrip("/")
        if (origin is not None and origin != allowed_origin) or request.headers.get("sec-fetch-site") in ("cross-site", "same-site"):
            return JSONResponse(status_code=403, content={"detail": "This request must come from the app."},
                                headers={"Cache-Control": "no-store"})
    response = await call_next(request)
    if api:
        response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Content-Security-Policy"] = "frame-ancestors 'none'; object-src 'none'; base-uri 'none'"
    return response


@app.exception_handler(RequestValidationError)
async def invalid_input(request: Request, error: RequestValidationError):
    if request.url.path.startswith("/api/auth/"):
        return JSONResponse(status_code=422, content={"detail": "Enter a valid email address and password."})
    return await request_validation_exception_handler(request, error)


@app.exception_handler(TaskMissing)
async def missing_task(request: Request, error: TaskMissing) -> JSONResponse:
    return JSONResponse(status_code=404, content={"detail": "This task no longer exists."})


@app.exception_handler(InvalidDestination)
async def invalid_destination(request: Request, error: InvalidDestination) -> JSONResponse:
    return JSONResponse(status_code=409, content={"detail": "The destination changed. Refresh the board and retry."})


@app.exception_handler(OperationalError)
async def unavailable(request: Request, error: OperationalError) -> JSONResponse:
    return JSONResponse(status_code=503, content={"detail": "The database is temporarily unavailable."})


index = settings.frontend_dir / "index.html"
if index.is_file():
    app.mount("/assets", StaticFiles(directory=settings.frontend_dir / "assets"), name="assets")

    @app.get("/", include_in_schema=False)
    @app.get("/board", include_in_schema=False)
    @app.get("/sign-in", include_in_schema=False)
    @app.get("/register", include_in_schema=False)
    def frontend() -> FileResponse:
        return FileResponse(index, headers={"Cache-Control": "no-cache"})
