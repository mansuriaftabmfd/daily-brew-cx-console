"""FastAPI application entry point."""

import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.db.session import SessionLocal, init_db
from app.repositories.order_repository import OrderRepository, TicketRepository
from app.schemas.health import ErrorResponse

settings = get_settings()

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    """Initialize SQLite tables and seed orders/tickets CSVs when empty."""
    init_db()
    with SessionLocal() as db:
        seeded_orders = OrderRepository(db).seed_from_csv_if_empty(
            settings.data_dir / "orders.csv"
        )
        seeded_tickets = TicketRepository(db).seed_from_csv_if_empty(
            settings.data_dir / "tickets.csv"
        )
    if seeded_orders or seeded_tickets:
        logger.info(
            "Seeded SQLite database | orders=%d | tickets=%d",
            seeded_orders,
            seeded_tickets,
        )
    yield


def create_app() -> FastAPI:
    """Construct and configure the FastAPI application instance."""
    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Backend API service for the Daily Brew CX Console.",
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.exception_handler(StarletteHTTPException)
    async def http_exception_handler(
        _request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        payload = ErrorResponse(error="http_error", detail=str(exc.detail))
        return JSONResponse(status_code=exc.status_code, content=payload.model_dump())

    @application.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _request: Request, _exc: RequestValidationError
    ) -> JSONResponse:
        payload = ErrorResponse(
            error="validation_error",
            detail="Request validation failed.",
        )
        return JSONResponse(status_code=422, content=payload.model_dump())

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(
        _request: Request, exc: Exception
    ) -> JSONResponse:
        logger.exception("Unhandled application error: %s", exc)
        payload = ErrorResponse(
            error="internal_server_error",
            detail="An unexpected server error occurred.",
        )
        return JSONResponse(status_code=500, content=payload.model_dump())

    @application.get("/", tags=["meta"], summary="API root metadata")
    def read_root() -> dict[str, str]:
        return {
            "service": settings.app_name,
            "version": settings.app_version,
            "docs_url": "/docs",
            "health_url": f"{settings.api_v1_prefix}/health",
        }

    application.include_router(api_router, prefix=settings.api_v1_prefix)
    return application


app = create_app()
