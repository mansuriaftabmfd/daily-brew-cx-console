"""API endpoints for Part C support ticket triage and editable replies."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.repositories.order_repository import OrderRepository, TicketRepository
from app.schemas.orders import (
    TicketReplyUpdateRequest,
    TicketReplyUpdateResponse,
    TicketsDashboardResponse,
)
from app.services.order_support_service import OrderSupportService

router = APIRouter(prefix="/tickets", tags=["tickets"])


def get_order_support_service(
    db: Annotated[Session, Depends(get_db)],
) -> OrderSupportService:
    """Construct OrderSupportService with SQLAlchemy repositories."""
    return OrderSupportService(
        order_repo=OrderRepository(db),
        ticket_repo=TicketRepository(db),
    )


@router.get(
    "",
    response_model=TicketsDashboardResponse,
    summary="List support tickets with latest order context and SLA flags",
)
def list_tickets(
    service: Annotated[OrderSupportService, Depends(get_order_support_service)],
    status_filter: Literal["open", "closed", "all"] = Query("open", alias="status"),
) -> TicketsDashboardResponse:
    """Return tickets enriched with latest order, editable suggested reply, and flags."""
    return service.get_tickets_dashboard(status_filter=status_filter)


@router.patch(
    "/{ticket_id}/reply",
    response_model=TicketReplyUpdateResponse,
    summary="Save or send an edited ticket reply",
)
def save_ticket_reply(
    ticket_id: str,
    payload: TicketReplyUpdateRequest,
    service: Annotated[OrderSupportService, Depends(get_order_support_service)],
) -> TicketReplyUpdateResponse:
    """Persist an edited reply and optional status change for a support ticket."""
    updated = service.update_ticket_reply(
        ticket_id=ticket_id,
        reply_text=payload.reply_text,
        status=payload.status,
    )
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Ticket '{ticket_id}' was not found.",
        )
    return updated
