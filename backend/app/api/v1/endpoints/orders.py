"""API endpoints for Part C order lookup."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.repositories.order_repository import OrderRepository, TicketRepository
from app.schemas.orders import OrderSearchResponse
from app.services.order_support_service import OrderSupportService

router = APIRouter(prefix="/orders", tags=["orders"])


def get_order_support_service(
    db: Annotated[Session, Depends(get_db)],
) -> OrderSupportService:
    """Construct OrderSupportService with SQLAlchemy repositories."""
    return OrderSupportService(
        order_repo=OrderRepository(db),
        ticket_repo=TicketRepository(db),
    )


@router.get(
    "/search",
    response_model=OrderSearchResponse,
    summary="Search orders by phone number, order ID, or AWB",
    description="Returns all orders for matched customer(s), sorted newest first.",
)
def search_orders(
    service: Annotated[OrderSupportService, Depends(get_order_support_service)],
    q: str = Query(..., min_length=1, max_length=100, description="Phone, Order ID, or AWB"),
) -> OrderSearchResponse:
    """Look up customer orders by phone, order ID, or AWB."""
    return service.search_orders(q)
