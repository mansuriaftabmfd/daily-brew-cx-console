"""Deterministic synthetic dataset generator for Daily Brew Part C (orders & tickets).

Starts from the exact 4 sample orders and 2 sample tickets specified in the
company assignment PDF and scales `data/orders.csv` to 1,000 realistic rows
plus `data/tickets.csv` with single and multi-ticket customers.
"""

from __future__ import annotations

import csv
import random
from datetime import UTC, datetime, timedelta
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT_DIR / "data"

SEED_ORDERS = [
    {
        "order_id": "DB10231",
        "customer_phone": "9876500011",
        "customer_name": "Asha R",
        "created_at": "2026-11-20T10:12:00",
        "status": "shipped",
        "courier": "Delhivery",
        "awb": "DL883201",
        "pincode": "560034",
        "items": "Cold Brew 6-pack x1",
        "total": 540,
    },
    {
        "order_id": "DB10232",
        "customer_phone": "9876500022",
        "customer_name": "Rohit K",
        "created_at": "2026-11-21T14:40:00",
        "status": "delivered",
        "courier": "BlueDart",
        "awb": "BD772110",
        "pincode": "400050",
        "items": "Beans 250g x2",
        "total": 798,
    },
    {
        "order_id": "DB10233",
        "customer_phone": "9876500011",
        "customer_name": "Asha R",
        "created_at": "2026-11-25T09:05:00",
        "status": "packed",
        "courier": "",
        "awb": "",
        "pincode": "560034",
        "items": "Instant Coffee x3",
        "total": 747,
    },
    {
        "order_id": "DB10234",
        "customer_phone": "9876500033",
        "customer_name": "Meera S",
        "created_at": "2026-11-18T18:22:00",
        "status": "returned",
        "courier": "Delhivery",
        "awb": "DL883355",
        "pincode": "110017",
        "items": "Cold Brew 6-pack x1",
        "total": 540,
    },
]

SEED_TICKETS = [
    {
        "ticket_id": "T501",
        "customer_phone": "9876500011",
        "created_at": "2026-11-26T11:00:00",
        "channel": "whatsapp",
        "message": "where is my order??",
        "status": "open",
    },
    {
        "ticket_id": "T502",
        "customer_phone": "9876500033",
        "created_at": "2026-11-26T12:30:00",
        "channel": "email",
        "message": "I never got my coffee, refund please",
        "status": "open",
    },
]

CATALOG = [
    ("Cold Brew 6-pack x1", 540),
    ("Cold Brew 6-pack x2", 1040),
    ("Hazelnut Cold Brew 6-pack x1", 580),
    ("Beans 250g x1", 420),
    ("Beans 250g x2", 798),
    ("Instant Coffee x2", 498),
    ("Instant Coffee x3", 747),
    ("Evening Calm Decaf 250g x1", 480),
]

NAMES = [
    "Aarav M",
    "Priya N",
    "Vikram S",
    "Sneha P",
    "Kabir T",
    "Ananya D",
    "Rohan V",
    "Neha G",
    "Arjun B",
    "Divya L",
    "Siddharth J",
    "Kavya C",
    "Manish K",
    "Pooja R",
    "Nikhil A",
    "Riya H",
]

PINCODES = [
    "560034",
    "400050",
    "110017",
    "500081",
    "600001",
    "411001",
    "700019",
    "380015",
    "302001",
    "226001",
]

COURIERS = [("Delhivery", "DL"), ("BlueDart", "BD"), ("XpressBees", "XB")]

TICKET_MESSAGES = [
    ("whatsapp", "Where is my order? Tracking has not moved."),
    ("email", "Can you share the courier AWB for my recent coffee order?"),
    ("whatsapp", "Mera order kab tak deliver hoga?"),
    ("web", "My bottle arrived damaged, please help with replacement."),
    ("email", "Please confirm refund status for my returned parcel."),
    ("whatsapp", "Need to check delivery status before weekend."),
]


def generate_datasets(
    output_dir: Path = DATA_DIR,
    total_orders: int = 1000,
    total_tickets: int = 60,
    seed: int = 42,
) -> tuple[Path, Path]:
    """Generate orders.csv and tickets.csv deterministically."""
    rng = random.Random(seed)
    output_dir.mkdir(parents=True, exist_ok=True)

    now = datetime.now(UTC).replace(tzinfo=None, microsecond=0)
    orders: list[dict[str, object]] = list(SEED_ORDERS)

    # Create a pool of repeat + unique customer phones
    customer_pool: list[tuple[str, str, str]] = [
        ("9876500011", "Asha R", "560034"),
        ("9876500022", "Rohit K", "400050"),
        ("9876500033", "Meera S", "110017"),
    ]
    for idx in range(1, 350):
        phone = f"98765{10000 + idx:05d}"
        customer_pool.append((phone, rng.choice(NAMES), rng.choice(PINCODES)))

    for offset in range(len(SEED_ORDERS), total_orders):
        order_num = 10231 + offset
        order_id = f"DB{order_num}"
        phone, name, pincode = rng.choice(customer_pool)
        item_name, total_price = rng.choice(CATALOG)

        # Mix of recent (0-4 days ago) and older (8-25 days ago) orders
        if offset % 6 == 0:
            days_ago = rng.randint(8, 22)
            status = "shipped"  # Intentional >7-day delayed shipped orders
        elif offset % 5 == 0:
            days_ago = rng.randint(0, 2)
            status = "packed"
        elif offset % 9 == 0:
            days_ago = rng.randint(5, 18)
            status = "returned"
        else:
            days_ago = rng.randint(1, 20)
            status = rng.choice(["delivered", "delivered", "delivered", "shipped"])

        created_dt = now - timedelta(
            days=days_ago,
            hours=rng.randint(0, 23),
            minutes=rng.randint(0, 59),
        )

        if status == "packed":
            courier = ""
            awb = ""
        else:
            courier_name, prefix = rng.choice(COURIERS)
            courier = courier_name
            awb = f"{prefix}{800000 + offset}"

        orders.append(
            {
                "order_id": order_id,
                "customer_phone": phone,
                "customer_name": name,
                "created_at": created_dt.isoformat(),
                "status": status,
                "courier": courier,
                "awb": awb,
                "pincode": pincode,
                "items": item_name,
                "total": total_price,
            }
        )

    orders_path = output_dir / "orders.csv"
    with orders_path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(
            handle,
            fieldnames=[
                "order_id",
                "customer_phone",
                "customer_name",
                "created_at",
                "status",
                "courier",
                "awb",
                "pincode",
                "items",
                "total",
            ],
        )
        writer.writeheader()
        writer.writerows(orders)

    # Generate tickets including multi-open-ticket customers (like 9876500011)
    tickets: list[dict[str, object]] = list(SEED_TICKETS)
    tickets.append(
        {
            "ticket_id": "T503",
            "customer_phone": "9876500011",
            "created_at": (now - timedelta(hours=3)).isoformat(),
            "channel": "email",
            "message": "Following up again on my delayed Cold Brew shipment!",
            "status": "open",
        }
    )

    active_phones = list({str(o["customer_phone"]) for o in orders[:80]})
    rng.shuffle(active_phones)

    for idx in range(len(tickets), total_tickets):
        ticket_id = f"T{501 + idx}"
        # Repeat a few phones intentionally so multiple customers have >1 open ticket
        phone = (
            active_phones[idx % 12] if idx % 3 == 0 else active_phones[idx % len(active_phones)]
        )
        channel, message = rng.choice(TICKET_MESSAGES)
        t_status = "open" if idx < 35 else "closed"
        created_dt = now - timedelta(days=rng.randint(0, 6), hours=rng.randint(1, 18))
        tickets.append(
            {
                "ticket_id": ticket_id,
                "customer_phone": phone,
                "created_at": created_dt.isoformat(),
                "channel": channel,
                "message": message,
                "status": t_status,
            }
        )

    tickets_path = output_dir / "tickets.csv"
    with tickets_path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(
            handle,
            fieldnames=[
                "ticket_id",
                "customer_phone",
                "created_at",
                "channel",
                "message",
                "status",
            ],
        )
        writer.writeheader()
        writer.writerows(tickets)

    return orders_path, tickets_path


if __name__ == "__main__":
    orders_file, tickets_file = generate_datasets()
    print(f"Generated {orders_file} and {tickets_file}")
