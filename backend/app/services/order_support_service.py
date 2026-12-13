"""Business service for Part C order lookup, ticket reply drafting, and flags."""

from datetime import UTC, datetime, timedelta

from app.models.order import Order
from app.repositories.order_repository import OrderRepository, TicketRepository
from app.schemas.orders import (
    DashboardStats,
    OrderRead,
    OrderSearchResponse,
    TicketReplyUpdateResponse,
    TicketsDashboardResponse,
    TicketWithContext,
)

SHIPPED_DELAY_THRESHOLD = timedelta(days=7)


class OrderSupportService:
    """Coordinates customer order search, status-aware replies, and SLA flags."""

    def __init__(
        self,
        order_repo: OrderRepository,
        ticket_repo: TicketRepository,
    ) -> None:
        self._order_repo = order_repo
        self._ticket_repo = ticket_repo

    @staticmethod
    def is_order_delayed(order: Order, reference_time: datetime | None = None) -> bool:
        """Return True when an order was shipped >7 days ago and is still not delivered."""
        if order.status != "shipped":
            return False
        now = reference_time or datetime.now(UTC).replace(tzinfo=None)
        return (now - order.created_at) > SHIPPED_DELAY_THRESHOLD

    @classmethod
    def to_order_read(
        cls,
        order: Order,
        reference_time: datetime | None = None,
    ) -> OrderRead:
        """Convert an ORM Order into a Pydantic OrderRead schema with delay flag."""
        return OrderRead(
            order_id=order.order_id,
            customer_phone=order.customer_phone,
            customer_name=order.customer_name,
            created_at=order.created_at,
            status=order.status,
            courier=order.courier,
            awb=order.awb,
            pincode=order.pincode,
            items=order.items,
            total=order.total,
            is_delayed_shipment=cls.is_order_delayed(order, reference_time=reference_time),
        )

    @classmethod
    def build_suggested_reply(cls, order: Order | None, customer_name: str | None = None) -> str:
        """Generate an editable status-aware reply template from the latest order."""
        if order is None:
            return (
                "Hi there, thank you for reaching out to Daily Brew Support! "
                "Could you please confirm your order number (e.g., DB10231) so we can "
                "check your shipment details right away?"
            )

        name = customer_name or order.customer_name
        delayed = cls.is_order_delayed(order)

        if order.status == "packed":
            return (
                f"Hi {name}, your Daily Brew order {order.order_id} ({order.items}) is "
                "currently packed at our roastery and will be handed off to our courier "
                "shortly. Orders ship in 1–2 business days and deliver in 3–7 business days."
            )

        if order.status == "shipped":
            tracking_part = (
                f"via {order.courier} (AWB: {order.awb})"
                if order.courier and order.awb
                else "with our courier partner"
            )
            if delayed:
                return (
                    f"Hi {name}, we sincerely apologize for the delay on your order "
                    f"{order.order_id} ({order.items}), shipped {tracking_part}. "
                    "Since it has been over 7 days in transit, I am escalating this to our "
                    "courier priority desk right now and will update you within 4 business hours."
                )
            return (
                f"Hi {name}, your Daily Brew order {order.order_id} ({order.items}) is on "
                f"the way {tracking_part}. Standard delivery takes 3–7 business days to PIN "
                f"{order.pincode}."
            )

        if order.status == "delivered":
            return (
                f"Hi {name}, our records show your order {order.order_id} ({order.items}) "
                f"was delivered via {order.courier or 'our courier'} "
                f"(AWB: {order.awb or 'N/A'}). If you haven't received the parcel yet, "
                "please check with building security/reception and reply within 48 hours so "
                "we can raise a courier Proof-of-Delivery check."
            )

        if order.status == "returned":
            return (
                f"Hi {name}, your order {order.order_id} ({order.items}) was marked as "
                "returned to origin. Would you prefer a 100% refund (5–7 business days for "
                "prepaid) or an immediate free re-dispatch to a confirmed address?"
            )

        return (
            f"Hi {name}, thank you for contacting Daily Brew Support regarding order "
            f"{order.order_id}. Our team is reviewing your request and will assist shortly."
        )

    def search_orders(self, query: str) -> OrderSearchResponse:
        """Search orders by phone, order ID, or AWB and return all matched customer orders."""
        phones, orders = self._order_repo.search_customer_orders(query)
        order_reads = [self.to_order_read(order) for order in orders]
        return OrderSearchResponse(
            query=query.strip(),
            matched_customer_phones=phones,
            total_orders=len(order_reads),
            orders=order_reads,
        )

    def get_tickets_dashboard(self, status_filter: str = "open") -> TicketsDashboardResponse:
        """Return tickets enriched with latest order, suggested replies, and flags."""
        tickets = self._ticket_repo.list_tickets(status_filter=status_filter)
        open_counts = self._ticket_repo.get_open_ticket_counts_by_phone()
        phones = sorted({ticket.customer_phone for ticket in tickets})
        latest_orders = self._order_repo.get_latest_orders_for_phones(phones)

        shipped_orders = self._order_repo.list_shipped_orders()
        delayed_count = sum(1 for order in shipped_orders if self.is_order_delayed(order))
        multi_ticket_customers = sum(1 for cnt in open_counts.values() if cnt > 1)
        total_open = sum(open_counts.values())

        enriched: list[TicketWithContext] = []
        for ticket in tickets:
            latest_order = latest_orders.get(ticket.customer_phone)
            latest_read = self.to_order_read(latest_order) if latest_order else None
            open_cnt = open_counts.get(ticket.customer_phone, 0)
            is_delayed = bool(latest_read and latest_read.is_delayed_shipment)
            suggested = self.build_suggested_reply(latest_order)

            enriched.append(
                TicketWithContext(
                    ticket_id=ticket.ticket_id,
                    customer_phone=ticket.customer_phone,
                    created_at=ticket.created_at,
                    channel=ticket.channel,
                    message=ticket.message,
                    status=ticket.status,
                    open_ticket_count=open_cnt,
                    has_multiple_open_tickets=open_cnt > 1,
                    is_delayed_shipment=is_delayed,
                    latest_order=latest_read,
                    suggested_reply=suggested,
                    saved_reply=ticket.saved_reply,
                    updated_at=ticket.updated_at,
                )
            )

        return TicketsDashboardResponse(
            stats=DashboardStats(
                total_orders=self._order_repo.count_all(),
                open_tickets=total_open,
                delayed_shipments=delayed_count,
                multi_ticket_customers=multi_ticket_customers,
            ),
            tickets=enriched,
        )

    def update_ticket_reply(
        self,
        ticket_id: str,
        reply_text: str,
        status: str | None = None,
    ) -> TicketReplyUpdateResponse | None:
        """Save an agent's edited reply (and optionally mark the ticket closed)."""
        ticket = self._ticket_repo.get_by_id(ticket_id)
        if ticket is None:
            return None

        now = datetime.now(UTC).replace(tzinfo=None, microsecond=0)
        updated = self._ticket_repo.save_reply(
            ticket=ticket,
            reply_text=reply_text.strip(),
            new_status=status,
            updated_at=now,
        )
        return TicketReplyUpdateResponse(
            ticket_id=updated.ticket_id,
            status=updated.status,
            saved_reply=updated.saved_reply or "",
            updated_at=updated.updated_at or now,
        )
