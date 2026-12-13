"""Unit and API tests for Part C SQLite orders, tickets, suggested replies, and flags."""

import csv
from collections.abc import Generator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.db.session import Base, build_engine, get_db
from app.main import app
from app.models.order import Order, SupportTicket
from app.repositories.order_repository import OrderRepository, TicketRepository
from app.services.order_support_service import OrderSupportService

ROOT_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = ROOT_DIR / "data"


@pytest.fixture()
def sqlite_session(tmp_path: Path) -> Generator[Session, None, None]:
    """Provide an isolated temporary SQLite session seeded with sample orders & tickets."""
    db_path = tmp_path / "test_cx.db"
    engine = build_engine(f"sqlite:///{db_path.as_posix()}")
    Base.metadata.create_all(bind=engine)
    testing_session_local = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = testing_session_local()

    now = datetime.now(UTC).replace(tzinfo=None, microsecond=0)
    db.add_all(
        [
            Order(
                order_id="DB10231",
                customer_phone="9876500011",
                customer_name="Asha R",
                created_at=now - timedelta(days=10),
                status="shipped",
                courier="Delhivery",
                awb="DL883201",
                pincode="560034",
                items="Cold Brew 6-pack x1",
                total=540,
            ),
            Order(
                order_id="DB10233",
                customer_phone="9876500011",
                customer_name="Asha R",
                created_at=now - timedelta(days=1),
                status="packed",
                courier="",
                awb="",
                pincode="560034",
                items="Instant Coffee x3",
                total=747,
            ),
            Order(
                order_id="DB10232",
                customer_phone="9876500022",
                customer_name="Rohit K",
                created_at=now - timedelta(days=5),
                status="delivered",
                courier="BlueDart",
                awb="BD772110",
                pincode="400050",
                items="Beans 250g x2",
                total=798,
            ),
            Order(
                order_id="DB10234",
                customer_phone="9876500033",
                customer_name="Meera S",
                created_at=now - timedelta(days=9),
                status="returned",
                courier="Delhivery",
                awb="DL883355",
                pincode="110017",
                items="Cold Brew 6-pack x1",
                total=540,
            ),
        ]
    )
    db.add_all(
        [
            SupportTicket(
                ticket_id="T501",
                customer_phone="9876500011",
                created_at=now - timedelta(hours=4),
                channel="whatsapp",
                message="where is my order??",
                status="open",
            ),
            SupportTicket(
                ticket_id="T503",
                customer_phone="9876500011",
                created_at=now - timedelta(hours=1),
                channel="email",
                message="Still waiting for an update!",
                status="open",
            ),
            SupportTicket(
                ticket_id="T502",
                customer_phone="9876500033",
                created_at=now - timedelta(hours=3),
                channel="email",
                message="I never got my coffee, refund please",
                status="open",
            ),
        ]
    )
    db.commit()

    try:
        yield db
    finally:
        db.close()
        engine.dispose()


def test_generated_csv_datasets_exist_with_1000_orders() -> None:
    orders_csv = DATA_DIR / "orders.csv"
    tickets_csv = DATA_DIR / "tickets.csv"
    assert orders_csv.exists()
    assert tickets_csv.exists()

    with orders_csv.open("r", encoding="utf-8", newline="") as handle:
        order_rows = list(csv.DictReader(handle))
    with tickets_csv.open("r", encoding="utf-8", newline="") as handle:
        ticket_rows = list(csv.DictReader(handle))

    assert len(order_rows) == 1000
    assert order_rows[0]["order_id"] == "DB10231"
    assert order_rows[3]["order_id"] == "DB10234"
    assert len(ticket_rows) >= 50
    assert ticket_rows[0]["ticket_id"] == "T501"


def test_order_search_by_phone_id_and_awb_returns_newest_first(
    sqlite_session: Session,
) -> None:
    service = OrderSupportService(
        OrderRepository(sqlite_session),
        TicketRepository(sqlite_session),
    )

    by_phone = service.search_orders("9876500011")
    assert by_phone.total_orders == 2
    assert [o.order_id for o in by_phone.orders] == ["DB10233", "DB10231"]
    assert by_phone.orders[0].is_delayed_shipment is False
    assert by_phone.orders[1].is_delayed_shipment is True

    by_awb = service.search_orders("DL883201")
    assert by_awb.total_orders == 2
    assert "9876500011" in by_awb.matched_customer_phones

    by_order_id = service.search_orders("DB10232")
    assert by_order_id.total_orders == 1
    assert by_order_id.orders[0].status == "delivered"


def test_tickets_dashboard_flags_and_editable_reply_endpoints(
    sqlite_session: Session,
) -> None:
    def override_get_db() -> Generator[Session, None, None]:
        yield sqlite_session

    app.dependency_overrides[get_db] = override_get_db
    try:
        client = TestClient(app)
        resp = client.get("/api/v1/tickets?status=open")
        assert resp.status_code == 200
        payload = resp.json()

        assert payload["stats"]["total_orders"] == 4
        assert payload["stats"]["open_tickets"] == 3
        assert payload["stats"]["delayed_shipments"] == 1
        assert payload["stats"]["multi_ticket_customers"] == 1

        by_id = {item["ticket_id"]: item for item in payload["tickets"]}
        assert by_id["T501"]["has_multiple_open_tickets"] is True
        assert by_id["T501"]["open_ticket_count"] == 2
        assert by_id["T501"]["latest_order"]["order_id"] == "DB10233"
        assert "packed" in by_id["T501"]["suggested_reply"].lower()
        assert "returned" in by_id["T502"]["suggested_reply"].lower()

        patch_resp = client.patch(
            "/api/v1/tickets/T502/reply",
            json={
                "reply_text": "Edited reply: processing your refund now.",
                "status": "closed",
            },
        )
        assert patch_resp.status_code == 200
        updated = patch_resp.json()
        assert updated["status"] == "closed"
        assert updated["saved_reply"] == "Edited reply: processing your refund now."
    finally:
        app.dependency_overrides.clear()
