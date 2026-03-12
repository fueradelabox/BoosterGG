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
# Empty Leg / Matching Transactional Schemas
# ============================================

class EmptyLegResponse(BaseModel):
    """Single empty leg result."""
    vehicleId: str
    vehicleType: str
    carrierName: str
    currentLocation: str
    plannedDestination: str
    eta: datetime
    availableCapacityKg: float
    availableCapacityM3: float


class MatchProposalCreate(BaseModel):
    """Payload for POST /api/matching/propose."""
    vehicleId: str
    cargoId: str
    matchScore: float = 0
    distanceDetour: float = 0
    timeDetour: int = 0
    carbonSaved: float = 0
    originalOrigin: str = ""
    originalDestination: str = ""
    originalEta: Optional[datetime] = None


class MatchResponse(BaseModel):
    """Response for match operations (propose/accept/reject)."""
    id: str
    vehicleId: str
    matchedCargoId: Optional[str] = None
    matchScore: float
    distanceDetour: float
    timeDetour: int
    carbonSaved: float
    originalOrigin: str
    originalDestination: str
    originalEta: datetime
    status: str
    expiresAt: datetime
    createdAt: datetime
    acceptedAt: Optional[datetime] = None

    class Config:
        from_attributes = True


class CarbonImpactResponse(BaseModel):
    """Response for GET /api/matching/carbon-impact."""
    acceptedMatches: int
    completedMatches: int
    totalCarbonSavedKg: float
    potentialTrees: int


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


# ============================================
# Auth Schemas
# ============================================

class AuthLoginRequest(BaseModel):
    """POST /api/auth/login"""
    username: str
    password: str


class AuthRegisterRequest(BaseModel):
    """POST /api/auth/register"""
    username: str
    password: str
    email: str
    name: str
    role: str = "Shipper"
    companyName: str = ""


class UserProfileResponse(BaseModel):
    """User profile returned by auth endpoints."""
    id: str
    username: str
    email: str
    name: str
    role: str
    companyName: str
    rating: Optional[float] = 3.5
    completedTrips: int = 0
    status: str = "ACTIVE"

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    """Login response with token + user."""
    success: bool = True
    data: dict  # { token, user }


# ============================================
# Document Processing Schemas (Gemini Flash)
# ============================================

class DocumentExtraction(BaseModel):
    """Structured cargo info extracted from a PDF via Gemini."""
    origin: Optional[str] = None
    destination: Optional[str] = None
    cargoType: Optional[str] = None
    weightKg: Optional[float] = None
    volumeM3: Optional[float] = None
    specialRequirements: Optional[str] = None
    cargoDescription: Optional[str] = None
    shipper: Optional[str] = None
    receiver: Optional[str] = None
    rawSummary: str = ""


class DocumentProcessResponse(BaseModel):
    """Response from PDF extraction endpoint."""
    success: bool = True
    extraction: DocumentExtraction
    modelUsed: str
    confidence: float = Field(ge=0.0, le=1.0, default=0.8)


# ============================================
# Carbon / ESG Schemas
# ============================================

class CarbonCalculateRequest(BaseModel):
    """POST /api/carbon/calculate"""
    distanceKm: float = Field(gt=0)
    vehicleType: str = "TRUCK_FTL"
    cargoWeightKg: float = Field(gt=0)


class CarbonCalculateResponse(BaseModel):
    """Carbon calculation result."""
    co2Kg: float
    co2Saved: float = 0.0
    treesEquivalent: float = 0.0
    methodology: str = "GHG Protocol Scope 3"


class CarbonStatsResponse(BaseModel):
    """Global carbon stats."""
    totalEmissionsKg: float
    totalSavedKg: float
    tripsAnalyzed: int
    avgEmissionsPerTrip: float
    monthlyTrend: list[dict] = []


class ESGCertificateRequest(BaseModel):
    """POST /api/carbon/esg-certificate"""
    companyName: str
    period: str = "2026-Q1"
    totalEmissionsKg: float
    totalSavedKg: float
    tripsCount: int


class ESGCertificateResponse(BaseModel):
    """ESG certificate data."""
    certificateId: str
    companyName: str
    period: str
    emissionsKg: float
    savedKg: float
    rating: str  # A+, A, B, C
    generatedAt: str
    verifiedBy: str = "Booster 2.0 AI Engine"


# ============================================
# Fleet Schemas
# ============================================

class FleetVehicleResponse(BaseModel):
    """Single vehicle in fleet response."""
    id: str
    type: str
    capacityKg: float
    capacityM3: float
    currentLocation: str
    availability: str
    driverName: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None

    class Config:
        from_attributes = True


class AlertResponse(BaseModel):
    """Security / maintenance alert."""
    id: str
    vehicleId: str
    type: str  # "security", "maintenance", "route_deviation"
    severity: str  # "low", "medium", "high", "critical"
    message: str
    timestamp: str
    resolved: bool = False


class MaintenanceResponse(BaseModel):
    """Upcoming maintenance task."""
    vehicleId: str
    vehicleType: str
    taskType: str  # "oil_change", "tire_rotation", "brake_inspection"
    dueDate: str
    priority: str  # "low", "medium", "high"
    estimatedCost: float = 0.0


# ============================================
# Voice Schemas (Gemini Flash)
# ============================================

class VoiceTranscribeResponse(BaseModel):
    """Voice-to-text + intent extraction."""
    text: str
    intent: Optional[str] = None  # "start_trip", "report_issue", "ask_route"
    confidence: float = Field(ge=0.0, le=1.0, default=0.9)
    suggestedAction: Optional[str] = None
    modelUsed: str = "gemini-2.5-flash"


# ============================================
# Analytics / Stakeholder Schemas
# ============================================

class EmissionsPeriod(BaseModel):
    """Emissions data for a single period."""
    period: str  # e.g. "2026-01"
    emissionsKg: float
    tripsCount: int
    avgPerTrip: float


class EmissionsSummaryResponse(BaseModel):
    """Emissions over time for stakeholder dashboard."""
    totalEmissionsKg: float
    totalTrips: int
    periods: list[EmissionsPeriod]


class HeatmapCell(BaseModel):
    """A single cell in a traffic heatmap."""
    quadrant: str
    lat: float
    lng: float
    frequency: int
    peakHour: str
    avgDelayMinutes: float


class HeatmapResponse(BaseModel):
    """Traffic heatmap data for stakeholder view."""
    quadrant: str
    cells: list[HeatmapCell]
    criticalMoments: list[str] = []
    analysisDate: str

