"""Pydantic schemas for health check and standard error responses."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Response payload returned by the health endpoint."""

    status: Literal["ok"] = "ok"
    service: str
    version: str
    environment: str
    timestamp: datetime


class ErrorResponse(BaseModel):
    """Standardized error payload for API error handlers."""

    error: str
    detail: str
