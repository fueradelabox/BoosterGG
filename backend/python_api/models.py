"""
SQLAlchemy Models — Mapped to existing Prisma-created PostgreSQL tables.

IMPORTANT: Table names use PascalCase (Prisma default).
Column names use camelCase (Prisma default).
"""

import enum
from datetime import datetime

from sqlalchemy import (
    Column, String, Float, Integer, DateTime, Enum as SAEnum,
    ForeignKey, Text, ARRAY, JSON
)
from sqlalchemy.orm import relationship

from database import Base


# ============================================
# Enums
# ============================================

class OrderStatus(str, enum.Enum):
    DRAFT = "DRAFT"
    PENDING = "PENDING"
    CONFIRMED = "CONFIRMED"
    IN_TRANSIT = "IN_TRANSIT"
    DELIVERED = "DELIVERED"
    CANCELLED = "CANCELLED"


class Role(str, enum.Enum):
    Admin = "Admin"
    Shipper = "Shipper"
    Carrier = "Carrier"
    Driver = "Driver"
    ESGCertifier = "ESGCertifier"
    BoosterOperator = "BoosterOperator"
    Stakeholder = "Stakeholder"


class UserStatus(str, enum.Enum):
    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"
    PENDING_APPROVAL = "PENDING_APPROVAL"


class VehicleType(str, enum.Enum):
    TRUCK_LTL = "TRUCK_LTL"
    TRUCK_FTL = "TRUCK_FTL"
    VAN = "VAN"
    REFRIGERATED_TRUCK = "REFRIGERATED_TRUCK"


class VehicleAvailability(str, enum.Enum):
    AVAILABLE = "AVAILABLE"
    ON_TRIP = "ON_TRIP"
    MAINTENANCE = "MAINTENANCE"


# ============================================
# Models
# ============================================

class User(Base):
    """Maps to Prisma 'User' table (auth.prisma)."""
    __tablename__ = "User"

    id = Column(String, primary_key=True)
    firebase_uid = Column(String, unique=True, nullable=True)
    username = Column(String, unique=True, nullable=False)
    email = Column(String, unique=True, nullable=False)
    passwordHash = Column(String, nullable=False)
    name = Column(String, nullable=False)
    role = Column(SAEnum(Role, name="Role", create_type=False), nullable=False)
    companyName = Column(String, nullable=False)
    rating = Column(Float, default=3.5)
    completedTrips = Column(Integer, default=0)
    status = Column(SAEnum(UserStatus, name="UserStatus", create_type=False), default=UserStatus.ACTIVE)
    preferences = Column(JSON, nullable=False, default={})

    createdAt = Column(DateTime, default=datetime.utcnow)
    updatedAt = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    vehicles = relationship("Vehicle", back_populates="carrier", lazy="selectin")
    shipperOrders = relationship("Order", back_populates="shipper", foreign_keys="Order.shipperId")
    carrierOrders = relationship("Order", back_populates="carrier", foreign_keys="Order.carrierId")


class Vehicle(Base):
    """Maps to Prisma 'Vehicle' table (fleet.prisma)."""
    __tablename__ = "Vehicle"

    id = Column(String, primary_key=True)
    type = Column(SAEnum(VehicleType, name="VehicleType", create_type=False), nullable=False)
    capacityKg = Column(Float, nullable=False)
    capacityM3 = Column(Float, nullable=False)
    currentLocation = Column(String, nullable=False)
    availability = Column(SAEnum(VehicleAvailability, name="VehicleAvailability", create_type=False), nullable=False)
    driverName = Column(String, nullable=True)

    carrierId = Column(String, ForeignKey("User.id", ondelete="CASCADE"), nullable=False)
    carrier = relationship("User", back_populates="vehicles")

    createdAt = Column(DateTime, default=datetime.utcnow)
    updatedAt = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class Order(Base):
    """Maps to Prisma 'Order' table (marketplace.prisma).
    Includes the 6 new fields from the Shipper form migration.
    """
    __tablename__ = "Order"

    id = Column(String, primary_key=True)
    orderNumber = Column(String, unique=True, nullable=False)

    shipperId = Column(String, ForeignKey("User.id"), nullable=False)
    shipper = relationship("User", back_populates="shipperOrders", foreign_keys=[shipperId])
    carrierId = Column(String, ForeignKey("User.id"), nullable=True)
    carrier = relationship("User", back_populates="carrierOrders", foreign_keys=[carrierId])

    origin = Column(String, nullable=False)
    destination = Column(String, nullable=False)
    cargoType = Column(String, nullable=False)
    weightKg = Column(Float, nullable=False)
    volumeM3 = Column(Float, nullable=False)
    pickupDate = Column(DateTime, nullable=False)
    deliveryDate = Column(DateTime, nullable=False)
    specialRequirements = Column(Text, nullable=True)

    # 6 new fields from Shipper form migration
    pickupTimeWindow = Column(String, nullable=True)
    deliveryTimeWindow = Column(String, nullable=True)
    paymentTerms = Column(String, nullable=True)
    budgetMin = Column(Float, nullable=True)
    budgetMax = Column(Float, nullable=True)
    cargoDescription = Column(Text, nullable=True)

    agreedPrice = Column(Float, nullable=True)
    currency = Column(String, default="CLP")

    status = Column(SAEnum(OrderStatus, name="OrderStatus", create_type=False), default=OrderStatus.DRAFT)

    createdAt = Column(DateTime, default=datetime.utcnow)
    updatedAt = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
