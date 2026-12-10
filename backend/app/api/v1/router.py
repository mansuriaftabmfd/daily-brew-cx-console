"""Version 1 API router aggregation."""

from fastapi import APIRouter

from app.api.v1.endpoints import baseline, health

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(baseline.router)
