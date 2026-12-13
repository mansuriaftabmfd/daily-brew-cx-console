"""Pydantic schemas for Part C order search and support ticket workflows."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class OrderRead(BaseModel):
    """Serialized order record with operational delay flag."""

    order_id: str
    customer_phone: str
    customer_name: str
    created_at: datetime
    status: str
    courier: str
    awb: str
    pincode: str
    items: str
    total: int
    is_delayed_shipment: bool


class OrderSearchResponse(BaseModel):
    """Response for searching orders by phone number, order ID, or AWB."""

    query: str
    matched_customer_phones: list[str]
    total_orders: int
    orders: list[OrderRead]


class TicketWithContext(BaseModel):
    """Support ticket enriched with customer's latest order, reply draft, and flags."""

    ticket_id: str
    customer_phone: str
    created_at: datetime
    channel: str
    message: str
    status: str
    open_ticket_count: int
    has_multiple_open_tickets: bool
    is_delayed_shipment: bool
    latest_order: OrderRead | None = None
    suggested_reply: str
    saved_reply: str | None = None
    updated_at: datetime | None = None


class DashboardStats(BaseModel):
    """High-level counts displayed on the CX Console overview cards."""

    total_orders: int
    open_tickets: int
    delayed_shipments: int
    multi_ticket_customers: int


class TicketsDashboardResponse(BaseModel):
    """Paginated/filtered ticket queue plus operational metrics."""

    stats: DashboardStats
    tickets: list[TicketWithContext]


class TicketReplyUpdateRequest(BaseModel):
    """Request body when a support agent edits or sends a reply."""

    reply_text: str = Field(..., min_length=1, max_length=3000)
    status: Literal["open", "closed"] | None = None


class TicketReplyUpdateResponse(BaseModel):
    """Confirmation returned after saving or sending a ticket reply."""

    ticket_id: str
    status: str
    saved_reply: str
    updated_at: datetime
