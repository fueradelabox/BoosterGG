"""
Booster 2.0 — SaaS Transport Platform API

Full-stack Python/FastAPI backend serving 4 role-based UX portals:
  - Driver (Conductor): Voice-to-text, routes, milestones
  - Shipper (Generador de Carga): PDF processing, carbon, ESG certs
  - Fleet Command (Empresa de Transporte): Fleet map, alerts, maintenance
  - Stakeholders: Analytics, emissions, heatmaps

All AI integrations use google-genai → Gemini Flash (default).
"""

import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Depends, HTTPException, Query, Request, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from database import get_db
from logging_config import setup_logging, get_logger
from schemas import (
    OrderCreate, OrderUpdate, OrderStatusUpdate,
    OrderResponse, SmartMatchResponse,
    AuthLoginRequest, AuthRegisterRequest,
    CarbonCalculateRequest, ESGCertificateRequest,
    EmptyLegResponse, MatchProposalCreate, MatchResponse, CarbonImpactResponse,
)
from services import order_service, matching_service
from services import auth_service, document_service, carbon_service
from services import fleet_service, voice_service, analytics_service
from services import empty_leg_service


# ============================================
# Logging — Structured JSON for GCP
# ============================================

setup_logging()
logger = get_logger("booster-api")


# ============================================
# App
# ============================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Booster 2.0 SaaS Platform starting...")
    yield
    logger.info("Booster 2.0 SaaS Platform shutting down...")


app = FastAPI(
    title="Booster 2.0 — SaaS Transport Platform",
    description="Mueve más, impacta menos. Sustainable freight transport platform with AI-powered operations.",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        # ── Production: Custom Domains ──
        "https://app.boosterchile.com",
        "https://admin.boosterchile.com",
        "https://driver.boosterchile.com",
        "https://shipper.boosterchile.com",
        "https://fleet.boosterchile.com",
        "https://api.boosterchile.com",
        # ── Production: Firebase Hosting ──
        "https://booster-admin-482101.web.app",
        "https://booster-driver-482101.web.app",
        "https://booster-shipper-482101.web.app",
        "https://booster-fleet-482101.web.app",
        # ── Production: Cloud Run direct ──
        "https://booster-frontend-rzadkfstga-tl.a.run.app",
        "https://booster-frontend-admin-448545840272.southamerica-west1.run.app",
        "https://booster-frontend-driver-448545840272.southamerica-west1.run.app",
        "https://booster-frontend-fleet-448545840272.southamerica-west1.run.app",
        "https://booster-frontend-shipper-448545840272.southamerica-west1.run.app",
        # ── Development ──
        "http://localhost:5173",
        "http://localhost:3000",
        "http://localhost:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================
# HTTP Request Logging Middleware
# ============================================

@app.middleware("http")
async def structured_request_logging(request: Request, call_next):
    start = time.perf_counter()

    try:
        response = await call_next(request)
    except Exception:
        latency_s = time.perf_counter() - start
        logger.error(
            "Unhandled server error",
            exc_info=True,
            extra={
                "httpRequest": {
                    "requestMethod": request.method,
                    "requestUrl": str(request.url),
                    "status": 500,
                    "latency": f"{latency_s:.4f}s",
                },
            },
        )
        return JSONResponse(
            status_code=500,
            content={"detail": "Internal Server Error"},
        )

    latency_s = time.perf_counter() - start
    status_code = response.status_code

    log_extra = {
        "httpRequest": {
            "requestMethod": request.method,
            "requestUrl": str(request.url),
            "status": status_code,
            "latency": f"{latency_s:.4f}s",
        },
    }

    if status_code >= 500:
        logger.error("Server error %d %s", status_code, request.url.path, extra=log_extra)
    elif status_code >= 400:
        logger.warning("Client error %d %s", status_code, request.url.path, extra=log_extra)
    else:
        logger.info("OK %d %s", status_code, request.url.path, extra=log_extra)

    return response


# ============================================
# Health Check
# ============================================

@app.get("/health")
def health_check():
    return {"status": "ok", "service": "booster-saas-platform", "version": "2.0.0"}


# ============================================
# AUTH Routes — /api/auth/*
# ============================================

@app.get("/api/auth/me")
def get_current_user(request: Request, db: Session = Depends(get_db)):
    """Validate Firebase ID token and return current user profile."""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid token")

    token = auth_header.replace("Bearer ", "")
    user = auth_service.get_user_from_token(db, token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    return {"success": True, "data": user}


# ============================================
# DOCUMENT Processing — /api/documents/*
# ============================================

@app.post("/api/documents/process")
async def process_document(file: UploadFile = File(...)):
    """
    Process a PDF/image document with Gemini Flash.
    Extracts structured cargo information — NO external OCR.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")

    allowed_types = [
        "application/pdf",
        "image/png", "image/jpeg", "image/jpg",
    ]
    if file.content_type and file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type: {file.content_type}. Use PDF or image.",
        )

    file_bytes = await file.read()
    if len(file_bytes) > 10 * 1024 * 1024:  # 10 MB limit
        raise HTTPException(status_code=400, detail="File too large (max 10 MB)")

    result = await document_service.process_pdf(file_bytes, file.filename)
    return result


# ============================================
# CARBON / ESG Routes — /api/carbon/*
# ============================================

@app.post("/api/carbon/calculate")
def calculate_carbon(payload: CarbonCalculateRequest):
    """Calculate CO2 emissions for a freight shipment."""
    result = carbon_service.calculate_emissions(
        payload.distanceKm,
        payload.vehicleType,
        payload.cargoWeightKg,
    )
    return result


@app.get("/api/carbon/stats")
def carbon_stats():
    """Get aggregate carbon statistics."""
    return carbon_service.get_carbon_stats()


@app.post("/api/carbon/esg-certificate")
def generate_esg_cert(payload: ESGCertificateRequest):
    """Generate an ESG certificate for a company."""
    return carbon_service.generate_esg_certificate(payload.model_dump())


# ============================================
# FLEET Routes — /api/fleet/*
# ============================================

@app.get("/api/users")
def get_users(db: Session = Depends(get_db)):
    """Admin endpoint to list all users."""
    users = db.query(User).all()
    data = []
    for u in users:
        data.append({
            "id": u.id,
            "username": u.username,
            "email": u.email,
            "name": u.name,
            "role": u.role.value if hasattr(u.role, "value") else str(u.role),
            "companyName": u.companyName,
            "status": u.status.value if hasattr(u.status, "value") else str(u.status),
            "createdAt": u.createdAt.isoformat() if u.createdAt else None
        })
    return {"success": True, "data": data}


@app.get("/api/fleet/vehicles")
def list_fleet_vehicles(
    carrierId: str = Query(None),
    db: Session = Depends(get_db),
):
    """Get fleet vehicles with GPS coordinates for map visualization."""
    vehicles = fleet_service.get_fleet_vehicles(db, carrierId)
    return {"success": True, "data": vehicles}


@app.get("/api/fleet/alerts")
def list_fleet_alerts(
    carrierId: str = Query(None),
    db: Session = Depends(get_db),
):
    """Get security and maintenance alerts for the fleet."""
    alerts = fleet_service.get_fleet_alerts(db, carrierId)
    return {"success": True, "data": alerts}


@app.get("/api/fleet/maintenance")
def list_maintenance(
    carrierId: str = Query(None),
    db: Session = Depends(get_db),
):
    """Get upcoming maintenance schedule."""
    tasks = fleet_service.get_maintenance_schedule(db, carrierId)
    return {"success": True, "data": tasks}


@app.get("/api/fleet/trips")
def get_driver_trips(
    driverName: str = Query(...),
    db: Session = Depends(get_db),
):
    """Get active trips for a specific driver."""
    from models import Vehicle, Order, OrderStatus
    # Simplified approach: grab active orders mapped to this driver's carrier
    vehicles = db.query(Vehicle).filter(Vehicle.driverName.ilike(f"%{driverName}%")).all()
    if not vehicles:
        return {"success": True, "data": []}
    
    vehicle_carrier_ids = [v.carrierId for v in vehicles]
    orders = db.query(Order).filter(
        Order.carrierId.in_(vehicle_carrier_ids),
        Order.status.in_([OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.IN_TRANSIT])
    ).all()

    data = []
    for o in orders:
        data.append({
             "id": o.orderNumber,
             "origin": o.origin,
             "destination": o.destination,
             "status": o.status.value if hasattr(o.status, "value") else str(o.status),
             "expectedArrival": o.deliveryDate.isoformat() if o.deliveryDate else None,
             "milestones": [
                 {"id": 1, "text": "Pickup at " + o.origin, "completed": o.status in [OrderStatus.IN_TRANSIT, OrderStatus.DELIVERED]},
                 {"id": 2, "text": "In transit", "completed": o.status == OrderStatus.DELIVERED},
                 {"id": 3, "text": "Arrival at " + o.destination, "completed": o.status == OrderStatus.DELIVERED}
             ]
        })
    return {"success": True, "data": data}


# ============================================
# VOICE Routes — /api/voice/*
# ============================================

@app.post("/api/voice/transcribe")
async def transcribe_voice(file: UploadFile = File(...)):
    """
    Transcribe audio + extract intent via Gemini Flash.
    For the Driver portal hands-free assistant.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No audio file provided")

    audio_bytes = await file.read()
    if len(audio_bytes) > 25 * 1024 * 1024:  # 25 MB limit for audio
        raise HTTPException(status_code=400, detail="Audio too large (max 25 MB)")

    mime_type = file.content_type or "audio/webm"
    result = await voice_service.transcribe_audio(audio_bytes, mime_type)
    return result


# ============================================
# ANALYTICS / Stakeholder Routes — /api/analytics/*
# ============================================

@app.get("/api/analytics/emissions")
def analytics_emissions():
    """Get emissions summary over periods for stakeholder dashboard."""
    return analytics_service.get_emissions_summary()


@app.get("/api/analytics/heatmap")
def analytics_heatmap(quadrant: str = Query("Puerto de Coquimbo")):
    """Get traffic heatmap for a geographic quadrant."""
    return analytics_service.get_traffic_heatmap(quadrant)


# ============================================
# DASHBOARD Routes — /api/dashboard/*
# ============================================

@app.get("/api/dashboard/shipper")
def get_shipper_dashboard(
    shipperId: str = Query(..., description="ID of the shipper"),
    db: Session = Depends(get_db)
):
    """
    Get shipper dashboard data. (Fix 500/404 errors by implementing this in Python API)
    """
    from models import Order, OrderStatus
    from datetime import datetime

    # 1. Active Shipments
    active_orders_count = db.query(Order).filter(
        Order.shipperId == shipperId,
        Order.status.in_([OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.IN_TRANSIT])
    ).count()

    # Calculate CO2 saved (Mocked since CarbonRecord is not in SQLAlchemy yet)
    co2_saved_str = "1.2t" 
    
    # 3. Month Expense
    current_month = datetime.utcnow().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    month_orders = db.query(Order).filter(
        Order.shipperId == shipperId,
        Order.createdAt >= current_month
    ).all()
    
    total_expense = sum(o.agreedPrice or 0 for o in month_orders)
    if total_expense >= 1000000:
        expense_str = f"${total_expense / 1000000:.1f}M"
    else:
        expense_str = f"${total_expense:,.0f}".replace(",", ".")

    # 4. ESG Rating (Mocked A+)
    esg_rating = "A+"

    stat_cards = [
        {"label": "Cargas Activas", "value": str(active_orders_count), "icon": "📦", "color": "#ffffff"},
        {"label": "CO₂ Ahorrado", "value": co2_saved_str, "icon": "🌿", "color": "#00CC6A"},
        {"label": "Gasto del Mes", "value": expense_str, "icon": "💳", "color": "#ffffff"},
        {"label": "Rating ESG", "value": esg_rating, "icon": "🏅", "color": "#00CC6A"}
    ]

    # Carbon data (Mocked)
    carbon_data = [
        {"month": "Ene", "co2": 1500, "saved": 200},
        {"month": "Feb", "co2": 1300, "saved": 250},
        {"month": "Mar", "co2": 1600, "saved": 400},
    ]

    # Cargo Mix
    cargo_type_counts = {}
    shipper_orders = db.query(Order).filter(Order.shipperId == shipperId).all()
    for o in shipper_orders:
        ctype = o.cargoType or "Sin Clasificar"
        cargo_type_counts[ctype] = cargo_type_counts.get(ctype, 0) + 1

    colors = ['#3f7fbf', '#00CC6A', '#FFB800', '#FF4D4D', '#9D4EDD']
    cargo_mix = []
    
    # Bug Fix: If there's NO cargo type, cargo_mix will be empty. Handle division by zero or empty data gracefully!
    color_idx = 0
    for ctype, count in cargo_type_counts.items():
        cargo_mix.append({
            "name": ctype,
            "value": count,
            "color": colors[color_idx % len(colors)]
        })
        color_idx += 1
        
    if not cargo_mix:
        cargo_mix.append({"name": "Sin Datos", "value": 100, "color": "#40474f"})

    # Payments
    recent_orders = db.query(Order).filter(Order.shipperId == shipperId).order_by(Order.createdAt.desc()).limit(3).all()
    payments = []
    for o in recent_orders:
        status_label = "Pendiente"
        color = "#FFB800"
        if o.status == OrderStatus.DELIVERED:
            status_label = "Pagado"
            color = "#00CC6A"
        elif o.status == OrderStatus.CANCELLED:
            status_label = "Cancelado"
            color = "#FF4D4D"
            
        payments.append({
            "ref": o.orderNumber,
            "amount": f"${(o.agreedPrice or 0):,.0f}".replace(",", "."),
            "status": status_label,
            "color": color
        })

    return {
        "statCards": stat_cards,
        "carbonData": carbon_data,
        "cargoMix": cargo_mix,
        "payments": payments
    }


@app.get("/api/dashboard/fleet")
def get_fleet_dashboard(
    carrierId: str = Query(None, description="ID of the carrier")
):
    """
    Mocked fleet dashboard data to prevent UX crashes.
    """
    return {
        "success": True, 
        "data": {
            "statCards": [],
            "recentAlerts": [],
            "maintenance": []
        }
    }


@app.get("/api/dashboard/driver")
def get_driver_dashboard(
    driverName: str = Query(None, description="Name of the driver")
):
    """
    Mocked driver dashboard data to prevent UX crashes.
    """
    return {
        "success": True, 
        "data": {
            "activeTrip": None,
            "pendingTasks": []
        }
    }


# ============================================
# FMS Order Routes (existing) — /api/fms/orders
# ============================================

@app.post("/api/fms/orders", response_model=OrderResponse, status_code=201)
def create_order(
    payload: OrderCreate,
    shipper_id: str = Query(..., alias="shipperId", description="ID of the shipper (from auth)"),
    db: Session = Depends(get_db),
):
    """Create a new FMS order."""
    try:
        order = order_service.create_order(db, payload.model_dump(), shipper_id)
        return order
    except Exception as e:
        logger.error("Error creating order: %s", e, exc_info=True)
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/fms/orders", response_model=list[OrderResponse])
def list_orders(
    user_id: str = Query(..., alias="userId"),
    role: str = Query("Admin"),
    db: Session = Depends(get_db),
):
    """List orders filtered by user role."""
    orders = order_service.get_orders_by_user(db, user_id, role)
    return orders


@app.get("/api/fms/orders/{order_id}", response_model=OrderResponse)
def get_order(order_id: str, db: Session = Depends(get_db)):
    """Get a single order by ID."""
    order = order_service.get_order_by_id(db, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@app.put("/api/fms/orders/{order_id}", response_model=OrderResponse)
def update_order(
    order_id: str,
    payload: OrderUpdate,
    user_id: str = Query(..., alias="userId"),
    role: str = Query("Admin"),
    db: Session = Depends(get_db),
):
    """Update order fields (DRAFT only)."""
    try:
        data = {k: v for k, v in payload.model_dump().items() if v is not None}
        order = order_service.update_order(db, order_id, data, user_id, role)
        return order
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@app.patch("/api/fms/orders/{order_id}/status", response_model=OrderResponse)
def update_status(
    order_id: str,
    payload: OrderStatusUpdate,
    db: Session = Depends(get_db),
):
    """Update order status with transition validation."""
    try:
        order = order_service.update_order_status(db, order_id, payload.status)
        return order
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/api/fms/orders/{order_id}", response_model=OrderResponse)
def cancel_order(
    order_id: str,
    user_id: str = Query("", alias="userId"),
    role: str = Query("Admin"),
    db: Session = Depends(get_db),
):
    """Cancel an order."""
    try:
        order = order_service.cancel_order(db, order_id, user_id, role)
        return order
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


# ============================================
# Smart Matching Route (existing)
# ============================================

@app.post("/api/fms/orders/{order_id}/smart-matches", response_model=SmartMatchResponse)
async def smart_match(order_id: str, db: Session = Depends(get_db)):
    """AI-powered carrier matching using Gemini."""
    order = order_service.get_order_by_id(db, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    carriers = matching_service.get_available_carriers(db)
    result = await matching_service.match_order_to_carriers(order, carriers)
    return result


# ============================================
# Matching Transactional Routes — /api/matching/*
# (Migrated from Node.js matching.controller.ts)
# ============================================

@app.get("/api/matching/empty-legs")
def get_empty_legs(db: Session = Depends(get_db)):
    """Get all available empty legs (vehicles returning without cargo)."""
    legs = empty_leg_service.find_empty_legs(db)
    return {"success": True, "data": legs, "count": len(legs)}


@app.post("/api/matching/propose", status_code=201)
def propose_match(payload: MatchProposalCreate, db: Session = Depends(get_db)):
    """Create a match proposal."""
    if not payload.vehicleId or not payload.cargoId:
        raise HTTPException(status_code=400, detail="vehicleId and cargoId are required")

    match = empty_leg_service.create_match_proposal(db, payload.model_dump())
    return {
        "success": True,
        "data": _serialize_match(match),
    }


@app.post("/api/matching/accept/{match_id}")
def accept_match_endpoint(match_id: str, db: Session = Depends(get_db)):
    """Accept a match proposal."""
    try:
        match = empty_leg_service.accept_match(db, match_id)
        return {
            "success": True,
            "data": _serialize_match(match),
            "message": "Match accepted successfully",
        }
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@app.post("/api/matching/reject/{match_id}")
def reject_match_endpoint(match_id: str, db: Session = Depends(get_db)):
    """Reject a match proposal."""
    try:
        match = empty_leg_service.reject_match(db, match_id)
        return {
            "success": True,
            "data": _serialize_match(match),
            "message": "Match rejected",
        }
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@app.get("/api/matching/carbon-impact")
def get_carbon_impact(db: Session = Depends(get_db)):
    """Get carbon impact summary (CO2 saved by empty leg matches)."""
    summary = empty_leg_service.get_carbon_impact_summary(db)
    return {"success": True, "data": summary}


@app.get("/api/matching/pending")
def get_pending_matches(
    request: Request,
    db: Session = Depends(get_db),
):
    """Get pending matches for the current carrier."""
    # Extract carrier ID from JWT or query param
    carrier_id = request.query_params.get("carrierId")
    if not carrier_id:
        raise HTTPException(status_code=400, detail="carrierId is required")

    matches = empty_leg_service.get_pending_matches_for_carrier(db, carrier_id)
    serialized = [_serialize_match(m) for m in matches]
    return {"success": True, "data": serialized, "count": len(serialized)}


def _serialize_match(match) -> dict:
    """Serialize an EmptyLegMatch ORM object to dict."""
    return {
        "id": match.id,
        "vehicleId": match.vehicleId,
        "matchedCargoId": match.matchedCargoId,
        "matchScore": match.matchScore,
        "distanceDetour": match.distanceDetour,
        "timeDetour": match.timeDetour,
        "carbonSaved": match.carbonSaved,
        "carbonFormula": match.carbonFormula,
        "originalOrigin": match.originalOrigin,
        "originalDestination": match.originalDestination,
        "originalEta": match.originalEta.isoformat() if match.originalEta else None,
        "status": match.status.value if hasattr(match.status, "value") else str(match.status),
        "expiresAt": match.expiresAt.isoformat() if match.expiresAt else None,
        "createdAt": match.createdAt.isoformat() if match.createdAt else None,
        "acceptedAt": match.acceptedAt.isoformat() if match.acceptedAt else None,
    }


# ============================================
# Run
# ============================================

if __name__ == "__main__":
    import uvicorn
    from config import PORT
    uvicorn.run("main:app", host="0.0.0.0", port=PORT, reload=True)
