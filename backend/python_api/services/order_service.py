"""
Order Service — CRUD operations for FMS Orders.
Direct port of backend/src/services/order.service.ts
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import func
from sqlalchemy.orm import Session

from logging_config import get_logger
from models import Order, OrderStatus, User

logger = get_logger("booster-api.orders")


def generate_order_number(db: Session) -> str:
    """Generate sequential order number: ORD-2026-0001"""
    year = datetime.utcnow().year
    prefix = f"ORD-{year}"
    count = db.query(func.count(Order.id)).filter(
        Order.orderNumber.like(f"{prefix}%")
    ).scalar() or 0
    sequence = str(count + 1).zfill(4)
    return f"{prefix}-{sequence}"


def create_order(db: Session, data: dict, shipper_id: str) -> Order:
    """Create a new order with auto-generated order number."""
    order_number = generate_order_number(db)

    try:
        order = Order(
            id=str(uuid4()),
            orderNumber=order_number,
            shipperId=shipper_id,
            origin=data["origin"],
            destination=data["destination"],
            cargoType=data["cargoType"],
            weightKg=data["weightKg"],
            volumeM3=data["volumeM3"],
            pickupDate=data["pickupDate"],
            deliveryDate=data["deliveryDate"],
            specialRequirements=data.get("specialRequirements"),
            pickupTimeWindow=data.get("pickupTimeWindow"),
            deliveryTimeWindow=data.get("deliveryTimeWindow"),
            paymentTerms=data.get("paymentTerms"),
            budgetMin=data.get("budgetMin"),
            budgetMax=data.get("budgetMax"),
            cargoDescription=data.get("cargoDescription"),
            status=OrderStatus.DRAFT,
            createdAt=datetime.utcnow(),
            updatedAt=datetime.utcnow(),
        )
        db.add(order)
        db.commit()
        db.refresh(order)
        logger.info("Order created: %s (shipper=%s)", order_number, shipper_id)
        return order
    except Exception as e:
        db.rollback()
        logger.error(
            "Failed to create order for shipper %s: %s",
            shipper_id, e,
            exc_info=True,
        )
        raise


def get_order_by_id(db: Session, order_id: str) -> Order | None:
    """Get a single order by ID with relationships."""
    return db.query(Order).filter(Order.id == order_id).first()


def get_orders_by_user(db: Session, user_id: str, role: str) -> list[Order]:
    """Get orders filtered by user role."""
    query = db.query(Order)

    if role == "Shipper":
        query = query.filter(Order.shipperId == user_id)
    elif role == "Carrier":
        query = query.filter(Order.carrierId == user_id)
    # Admin sees all — no filter

    return query.order_by(Order.createdAt.desc()).all()


def update_order(db: Session, order_id: str, data: dict, user_id: str, role: str) -> Order:
    """Update order fields (only DRAFT orders, only shipper or admin)."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise ValueError("Order not found")

    if role != "Admin" and order.shipperId != user_id:
        raise PermissionError("Permission denied")

    if order.status != OrderStatus.DRAFT:
        raise ValueError("Cannot update order in current status")

    # Apply updates for provided fields
    updatable_fields = [
        "origin", "destination", "cargoType", "weightKg", "volumeM3",
        "pickupDate", "deliveryDate", "specialRequirements",
        "pickupTimeWindow", "deliveryTimeWindow", "paymentTerms",
        "budgetMin", "budgetMax", "cargoDescription",
    ]
    for field in updatable_fields:
        if field in data and data[field] is not None:
            setattr(order, field, data[field])

    try:
        order.updatedAt = datetime.utcnow()
        db.commit()
        db.refresh(order)
        return order
    except Exception as e:
        db.rollback()
        logger.error("Failed to update order %s: %s", order_id, e, exc_info=True)
        raise


# Valid state transitions
VALID_TRANSITIONS: dict[OrderStatus, list[OrderStatus]] = {
    OrderStatus.DRAFT: [OrderStatus.PENDING, OrderStatus.CANCELLED],
    OrderStatus.PENDING: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
    OrderStatus.CONFIRMED: [OrderStatus.IN_TRANSIT, OrderStatus.CANCELLED],
    OrderStatus.IN_TRANSIT: [OrderStatus.DELIVERED],
    OrderStatus.DELIVERED: [],
    OrderStatus.CANCELLED: [],
}


def update_order_status(db: Session, order_id: str, new_status: str) -> Order:
    """Update order status with transition validation."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise ValueError("Order not found")

    try:
        target_status = OrderStatus(new_status)
    except ValueError:
        raise ValueError(f"Invalid status: {new_status}")

    current_status = OrderStatus(order.status) if isinstance(order.status, str) else order.status
    allowed = VALID_TRANSITIONS.get(current_status, [])
    if target_status not in allowed:
        logger.warning(
            "Invalid status transition: %s -> %s (order=%s)",
            current_status.value, target_status.value, order_id,
        )
        raise ValueError(f"Invalid status transition: {current_status.value} -> {target_status.value}")

    try:
        order.status = target_status
        order.updatedAt = datetime.utcnow()
        db.commit()
        db.refresh(order)
        logger.info("Order %s status: %s -> %s", order_id, current_status.value, target_status.value)
        return order
    except Exception as e:
        db.rollback()
        logger.error("Failed to update order status %s: %s", order_id, e, exc_info=True)
        raise


def cancel_order(db: Session, order_id: str, user_id: str, role: str) -> Order:
    """Cancel an order."""
    return update_order_status(db, order_id, OrderStatus.CANCELLED.value)


def assign_carrier(db: Session, order_id: str, carrier_id: str, agreed_price: float) -> Order:
    """Assign carrier and set price (when a quote is accepted)."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise ValueError("Order not found")

    try:
        order.carrierId = carrier_id
        order.agreedPrice = agreed_price
        order.status = OrderStatus.CONFIRMED
        order.updatedAt = datetime.utcnow()
        db.commit()
        db.refresh(order)
        return order
    except Exception as e:
        db.rollback()
        logger.error("Failed to assign carrier to order %s: %s", order_id, e, exc_info=True)
        raise
