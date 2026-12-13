"""Version 1 API router aggregation."""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    assistant,
    baseline,
    evaluation,
    health,
    orders,
    tickets,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(baseline.router)
api_router.include_router(assistant.router)
api_router.include_router(orders.router)
api_router.include_router(tickets.router)
api_router.include_router(evaluation.router)
