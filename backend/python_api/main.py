"""
Booster 2.0 — FMS FastAPI Application

Python port of the FMS Order CRUD and Smart Matching endpoints
from the Node.js/Express/Prisma backend.
"""

import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Depends, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from database import get_db
from logging_config import setup_logging, get_logger
from schemas import (
    OrderCreate, OrderUpdate, OrderStatusUpdate,
    OrderResponse, SmartMatchResponse,
)
from services import order_service, matching_service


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
    logger.info("Booster FMS Python API starting...")
    yield
    logger.info("Booster FMS Python API shutting down...")


app = FastAPI(
    title="Booster 2.0 — FMS API (Python)",
    description="Fleet Management System — Orders & Smart Matching",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://booster-frontend-rzadkfstga-tl.a.run.app",
        "https://app.boosterchile.com",
        "http://localhost:5173",
        "http://localhost:3000",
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
    """
    Logs every request with GCP Cloud Logging–compatible fields.

    Emits:
      - httpRequest.requestMethod, httpRequest.requestUrl,
        httpRequest.status, httpRequest.latency
      - severity mapped by status: 5xx→ERROR, 4xx→WARNING, else INFO
    """
    start = time.perf_counter()

    try:
        response = await call_next(request)
    except Exception:
        # Unhandled exception — log as ERROR with traceback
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
    return {"status": "ok", "service": "booster-fms-python"}


# ============================================
# Order Routes — POST /api/fms/orders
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
# Smart Matching Route
# ============================================

@app.post("/api/fms/orders/{order_id}/smart-matches", response_model=SmartMatchResponse)
async def smart_match(order_id: str, db: Session = Depends(get_db)):
    """AI-powered carrier matching using Gemini Pro."""
    # 1. Get the order
    order = order_service.get_order_by_id(db, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    # 2. Get available carriers
    carriers = matching_service.get_available_carriers(db)

    # 3. Call Gemini for matching
    result = await matching_service.match_order_to_carriers(order, carriers)
    return result


# ============================================
# Run
# ============================================

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
