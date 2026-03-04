"""
Pydantic Schemas — Request/Response validation for FastAPI endpoints.
"""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


# ============================================
# Order Schemas
# ============================================

class OrderCreate(BaseModel):
    """Payload for creating a new order (POST /api/fms/orders)."""
    origin: str
    destination: str
    cargoType: str
    weightKg: float = Field(gt=0)
    volumeM3: float = Field(gt=0)
    pickupDate: datetime
    deliveryDate: datetime
    specialRequirements: Optional[str] = None
    pickupTimeWindow: Optional[str] = None
    deliveryTimeWindow: Optional[str] = None
    paymentTerms: Optional[str] = None
    budgetMin: Optional[float] = None
    budgetMax: Optional[float] = None
    cargoDescription: Optional[str] = None


class OrderUpdate(BaseModel):
    """Payload for updating an order (PUT /api/fms/orders/{id})."""
    origin: Optional[str] = None
    destination: Optional[str] = None
    cargoType: Optional[str] = None
    weightKg: Optional[float] = None
    volumeM3: Optional[float] = None
    pickupDate: Optional[datetime] = None
    deliveryDate: Optional[datetime] = None
    specialRequirements: Optional[str] = None
    pickupTimeWindow: Optional[str] = None
    deliveryTimeWindow: Optional[str] = None
    paymentTerms: Optional[str] = None
    budgetMin: Optional[float] = None
    budgetMax: Optional[float] = None
    cargoDescription: Optional[str] = None


class OrderStatusUpdate(BaseModel):
    """Payload for updating order status (PATCH /api/fms/orders/{id}/status)."""
    status: str  # Must be a valid OrderStatus value


class UserSummary(BaseModel):
    """Minimal user info included in order responses."""
    id: str
    name: str
    companyName: str

    class Config:
        from_attributes = True


class OrderResponse(BaseModel):
    """Full order response."""
    id: str
    orderNumber: str
    shipperId: str
    carrierId: Optional[str] = None
    origin: str
    destination: str
    cargoType: str
    weightKg: float
    volumeM3: float
    pickupDate: datetime
    deliveryDate: datetime
    specialRequirements: Optional[str] = None
    pickupTimeWindow: Optional[str] = None
    deliveryTimeWindow: Optional[str] = None
    paymentTerms: Optional[str] = None
    budgetMin: Optional[float] = None
    budgetMax: Optional[float] = None
    cargoDescription: Optional[str] = None
    agreedPrice: Optional[float] = None
    currency: str
    status: str
    createdAt: datetime
    updatedAt: datetime

    class Config:
        from_attributes = True


# ============================================
# Smart Matching Schemas
# ============================================

class MatchResult(BaseModel):
    """A single carrier match result from Gemini AI."""
    carrierId: str
    carrierName: str
    matchScore: int = Field(ge=0, le=100)
    reasoning: str
    strengths: list[str] = []
    risks: list[str] = []


class SmartMatchResponse(BaseModel):
    """Full response from the smart matching endpoint."""
    orderId: str
    matches: list[MatchResult]
    modelUsed: str
    generatedAt: str


# ============================================
# Generic Wrappers
# ============================================

class SuccessResponse(BaseModel):
    """Standard success envelope."""
    success: bool = True
    data: dict | list | None = None


class ErrorResponse(BaseModel):
    """Standard error envelope."""
    success: bool = False
    error: str
