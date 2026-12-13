"""SQLAlchemy ORM models for Daily Brew orders and customer support tickets."""

from datetime import datetime

from sqlalchemy import DateTime, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class Order(Base):
    """Represents a customer order synced from orders.csv into SQLite."""

    __tablename__ = "orders"
    __table_args__ = (
        Index("ix_orders_phone_created", "customer_phone", "created_at"),
        Index("ix_orders_status_created", "status", "created_at"),
    )

    order_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    customer_phone: Mapped[str] = mapped_column(String(20), index=True, nullable=False)
    customer_name: Mapped[str] = mapped_column(String(120), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, index=True, nullable=False)
    status: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    courier: Mapped[str] = mapped_column(String(64), default="", nullable=False)
    awb: Mapped[str] = mapped_column(String(64), index=True, default="", nullable=False)
    pincode: Mapped[str] = mapped_column(String(16), nullable=False)
    items: Mapped[str] = mapped_column(Text, nullable=False)
    total: Mapped[int] = mapped_column(Integer, nullable=False)


class SupportTicket(Base):
    """Represents a customer support ticket synced from tickets.csv into SQLite."""

    __tablename__ = "tickets"
    __table_args__ = (
        Index("ix_tickets_phone_status", "customer_phone", "status"),
    )

    ticket_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    customer_phone: Mapped[str] = mapped_column(String(20), index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, index=True, nullable=False)
    channel: Mapped[str] = mapped_column(String(32), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    saved_reply: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, default=None)
