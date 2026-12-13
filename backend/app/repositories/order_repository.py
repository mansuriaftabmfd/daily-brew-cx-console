"""SQLAlchemy repositories for Orders and Support Tickets."""

import csv
from datetime import datetime
from pathlib import Path

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.order import Order, SupportTicket


class OrderRepository:
    """Data-access layer for querying and seeding Daily Brew orders."""

    def __init__(self, db: Session) -> None:
        self._db = db

    def count_all(self) -> int:
        """Return total number of orders stored in SQLite."""
        return int(self._db.scalar(select(func.count()).select_from(Order)) or 0)

    def seed_from_csv_if_empty(self, csv_path: Path) -> int:
        """Load orders from CSV into SQLite when the orders table is empty."""
        if self.count_all() > 0 or not csv_path.exists():
            return 0

        rows: list[Order] = []
        with csv_path.open("r", encoding="utf-8", newline="") as handle:
            reader = csv.DictReader(handle)
            for row in reader:
                rows.append(
                    Order(
                        order_id=row["order_id"].strip(),
                        customer_phone=row["customer_phone"].strip(),
                        customer_name=row["customer_name"].strip(),
                        created_at=datetime.fromisoformat(row["created_at"].strip()),
                        status=row["status"].strip().lower(),
                        courier=row.get("courier", "").strip(),
                        awb=row.get("awb", "").strip(),
                        pincode=row["pincode"].strip(),
                        items=row["items"].strip(),
                        total=int(row["total"]),
                    )
                )
        if rows:
            self._db.add_all(rows)
            self._db.commit()
        return len(rows)

    def search_customer_orders(self, query: str) -> tuple[list[str], list[Order]]:
        """Look up by phone, order ID, or AWB, then return all orders for matched customers newest first."""
        cleaned = query.strip()
        if not cleaned:
            return [], []

        direct_matches = list(
            self._db.scalars(
                select(Order).where(
                    or_(
                        Order.customer_phone == cleaned,
                        func.lower(Order.order_id) == cleaned.lower(),
                        func.lower(Order.awb) == cleaned.lower(),
                    )
                )
            )
        )

        # Support partial matching on phone/order_id/AWB if no exact match
        if not direct_matches:
            like_pattern = f"%{cleaned.lower()}%"
            direct_matches = list(
                self._db.scalars(
                    select(Order)
                    .where(
                        or_(
                            func.lower(Order.customer_phone).like(like_pattern),
                            func.lower(Order.order_id).like(like_pattern),
                            func.lower(Order.awb).like(like_pattern),
                        )
                    )
                    .limit(50)
                )
            )

        phones = sorted({order.customer_phone for order in direct_matches})
        if not phones:
            return [], []

        all_customer_orders = list(
            self._db.scalars(
                select(Order)
                .where(Order.customer_phone.in_(phones))
                .order_by(Order.created_at.desc())
            )
        )
        return phones, all_customer_orders

    def get_latest_orders_for_phones(self, phones: list[str]) -> dict[str, Order]:
        """Return a mapping of customer_phone -> most recent Order."""
        if not phones:
            return {}
        orders = list(
            self._db.scalars(
                select(Order)
                .where(Order.customer_phone.in_(phones))
                .order_by(Order.created_at.desc())
            )
        )
        latest: dict[str, Order] = {}
        for order in orders:
            if order.customer_phone not in latest:
                latest[order.customer_phone] = order
        return latest

    def list_shipped_orders(self) -> list[Order]:
        """Return all orders currently in 'shipped' status."""
        return list(self._db.scalars(select(Order).where(Order.status == "shipped")))


class TicketRepository:
    """Data-access layer for querying and updating support tickets."""

    def __init__(self, db: Session) -> None:
        self._db = db

    def count_all(self) -> int:
        """Return total number of tickets stored in SQLite."""
        return int(self._db.scalar(select(func.count()).select_from(SupportTicket)) or 0)

    def seed_from_csv_if_empty(self, csv_path: Path) -> int:
        """Load tickets from CSV into SQLite when the tickets table is empty."""
        if self.count_all() > 0 or not csv_path.exists():
            return 0

        rows: list[SupportTicket] = []
        with csv_path.open("r", encoding="utf-8", newline="") as handle:
            reader = csv.DictReader(handle)
            for row in reader:
                rows.append(
                    SupportTicket(
                        ticket_id=row["ticket_id"].strip(),
                        customer_phone=row["customer_phone"].strip(),
                        created_at=datetime.fromisoformat(row["created_at"].strip()),
                        channel=row["channel"].strip().lower(),
                        message=row["message"].strip(),
                        status=row["status"].strip().lower(),
                    )
                )
        if rows:
            self._db.add_all(rows)
            self._db.commit()
        return len(rows)

    def list_tickets(self, status_filter: str = "open") -> list[SupportTicket]:
        """Fetch tickets filtered by status ('open', 'closed', or 'all'), newest first."""
        stmt = select(SupportTicket)
        if status_filter != "all":
            stmt = stmt.where(SupportTicket.status == status_filter)
        stmt = stmt.order_by(SupportTicket.created_at.desc())
        return list(self._db.scalars(stmt))

    def get_open_ticket_counts_by_phone(self) -> dict[str, int]:
        """Count open tickets per customer phone number."""
        rows = self._db.execute(
            select(SupportTicket.customer_phone, func.count(SupportTicket.ticket_id))
            .where(SupportTicket.status == "open")
            .group_by(SupportTicket.customer_phone)
        ).all()
        return {str(phone): int(cnt) for phone, cnt in rows}

    def get_by_id(self, ticket_id: str) -> SupportTicket | None:
        """Fetch a single ticket by primary key."""
        return self._db.get(SupportTicket, ticket_id)

    def save_reply(
        self,
        ticket: SupportTicket,
        reply_text: str,
        new_status: str | None,
        updated_at: datetime,
    ) -> SupportTicket:
        """Persist edited support reply and optional status transition."""
        ticket.saved_reply = reply_text
        ticket.updated_at = updated_at
        if new_status is not None:
            ticket.status = new_status
        self._db.add(ticket)
        self._db.commit()
        self._db.refresh(ticket)
        return ticket
