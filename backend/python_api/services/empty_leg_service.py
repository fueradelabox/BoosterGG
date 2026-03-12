"""
Empty Leg Matching Service — Transactional operations for the matching engine.

Direct SQLAlchemy translation of backend/src/services/matching.service.ts.
All 6 operations: find_empty_legs, create_match_proposal, accept_match,
reject_match, get_carbon_impact_summary, get_pending_matches_for_carrier.
"""

import math
import uuid
from datetime import datetime, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from logging_config import get_logger
from models import (
    Vehicle, VehicleAvailability,
    EmptyLegMatch, MatchStatus,
    CargoOffer, Shipment, ShipmentStatus,
    User,
)

logger = get_logger("booster-api.empty-leg")


# ============================================
# 1. Find Empty Legs
# ============================================

def find_empty_legs(db: Session) -> list[dict]:
    """
    Find available empty legs (vehicles returning without cargo).
    Translates Prisma's findMany with nested includes to SQLAlchemy.
    """
    vehicles = (
        db.query(Vehicle)
        .filter(
            Vehicle.availability.in_([
                VehicleAvailability.AVAILABLE,
                VehicleAvailability.ON_TRIP,
            ])
        )
        .options(joinedload(Vehicle.carrier))
        .all()
    )

    empty_legs = []

    for vehicle in vehicles:
        # Check for active shipments IN_TRANSIT
        active_shipment = (
            db.query(Shipment)
            .filter(
                Shipment.vehicleId == vehicle.id,
                Shipment.status == ShipmentStatus.IN_TRANSIT,
            )
            .options(joinedload(Shipment.cargo))
            .order_by(Shipment.estimatedDelivery.asc())
            .first()
        )

        carrier_name = vehicle.carrier.companyName if vehicle.carrier else "Sin nombre"

        if active_shipment and active_shipment.cargo:
            # Vehicle is on a trip — will return empty after delivery
            empty_legs.append({
                "vehicleId": vehicle.id,
                "vehicleType": vehicle.type.value if hasattr(vehicle.type, "value") else str(vehicle.type),
                "carrierName": carrier_name,
                "currentLocation": active_shipment.cargo.destination,
                "plannedDestination": vehicle.currentLocation,
                "eta": active_shipment.estimatedDelivery.isoformat(),
                "availableCapacityKg": vehicle.capacityKg,
                "availableCapacityM3": vehicle.capacityM3,
            })
        elif vehicle.availability == VehicleAvailability.AVAILABLE:
            # Available vehicle — can be considered for nearby pickups
            empty_legs.append({
                "vehicleId": vehicle.id,
                "vehicleType": vehicle.type.value if hasattr(vehicle.type, "value") else str(vehicle.type),
                "carrierName": carrier_name,
                "currentLocation": vehicle.currentLocation,
                "plannedDestination": vehicle.currentLocation,
                "eta": datetime.utcnow().isoformat(),
                "availableCapacityKg": vehicle.capacityKg,
                "availableCapacityM3": vehicle.capacityM3,
            })

    return empty_legs


# ============================================
# 2. Create Match Proposal
# ============================================

def create_match_proposal(db: Session, params: dict) -> EmptyLegMatch:
    """
    Create a match proposal (EmptyLegMatch record).
    Expires in 24 hours.
    """
    expires_at = datetime.utcnow() + timedelta(hours=24)

    match = EmptyLegMatch(
        id=str(uuid.uuid4()),
        vehicleId=params["vehicleId"],
        matchedCargoId=params.get("cargoId"),
        matchScore=params.get("matchScore", 0),
        distanceDetour=params.get("distanceDetour", 0),
        timeDetour=params.get("timeDetour", 0),
        carbonSaved=params.get("carbonSaved", 0),
        originalOrigin=params.get("originalOrigin", ""),
        originalDestination=params.get("originalDestination", ""),
        originalEta=params.get("originalEta") or datetime.utcnow(),
        status=MatchStatus.PENDING,
        expiresAt=expires_at,
    )
    db.add(match)
    db.commit()
    db.refresh(match)

    logger.info(
        "Match proposal created: %s (vehicle=%s, cargo=%s, score=%.1f)",
        match.id, match.vehicleId, match.matchedCargoId, match.matchScore,
    )

    return match


# ============================================
# 3. Accept Match
# ============================================

def accept_match(db: Session, match_id: str) -> EmptyLegMatch:
    """
    Accept a match proposal. Updates EmptyLegMatch status and
    sets the CargoOffer status to MATCHED.
    """
    match = db.query(EmptyLegMatch).filter(EmptyLegMatch.id == match_id).first()
    if not match:
        raise ValueError(f"Match {match_id} not found")

    match.status = MatchStatus.ACCEPTED
    match.acceptedAt = datetime.utcnow()
    match.updatedAt = datetime.utcnow()

    # Update cargo status to MATCHED
    if match.matchedCargoId:
        cargo = db.query(CargoOffer).filter(CargoOffer.id == match.matchedCargoId).first()
        if cargo:
            cargo.status = "MATCHED"
            cargo.updatedAt = datetime.utcnow()

    db.commit()
    db.refresh(match)

    logger.info("Match accepted: %s", match_id)
    return match


# ============================================
# 4. Reject Match
# ============================================

def reject_match(db: Session, match_id: str) -> EmptyLegMatch:
    """Reject a match proposal."""
    match = db.query(EmptyLegMatch).filter(EmptyLegMatch.id == match_id).first()
    if not match:
        raise ValueError(f"Match {match_id} not found")

    match.status = MatchStatus.REJECTED
    match.updatedAt = datetime.utcnow()
    db.commit()
    db.refresh(match)

    logger.info("Match rejected: %s", match_id)
    return match


# ============================================
# 5. Carbon Impact Summary
# ============================================

def get_carbon_impact_summary(db: Session) -> dict:
    """
    Aggregate carbon savings from accepted and completed matches.
    Translates Prisma's aggregate(_sum, _count) to SQLAlchemy.
    """
    accepted = db.query(
        func.coalesce(func.sum(EmptyLegMatch.carbonSaved), 0).label("carbon_sum"),
        func.count(EmptyLegMatch.id).label("count"),
    ).filter(EmptyLegMatch.status == MatchStatus.ACCEPTED).first()

    completed = db.query(
        func.coalesce(func.sum(EmptyLegMatch.carbonSaved), 0).label("carbon_sum"),
        func.count(EmptyLegMatch.id).label("count"),
    ).filter(EmptyLegMatch.status == MatchStatus.COMPLETED).first()

    accepted_carbon = float(accepted.carbon_sum) if accepted else 0
    accepted_count = int(accepted.count) if accepted else 0
    completed_carbon = float(completed.carbon_sum) if completed else 0
    completed_count = int(completed.count) if completed else 0

    total_carbon = accepted_carbon + completed_carbon

    return {
        "acceptedMatches": accepted_count,
        "completedMatches": completed_count,
        "totalCarbonSavedKg": total_carbon,
        "potentialTrees": math.floor(total_carbon / 21),  # ~21kg CO2 per tree per year
    }


# ============================================
# 6. Pending Matches for Carrier
# ============================================

def get_pending_matches_for_carrier(db: Session, carrier_id: str) -> list[EmptyLegMatch]:
    """
    Get all pending, non-expired matches for a specific carrier.
    Translates Prisma's findMany with nested where + includes.
    """
    matches = (
        db.query(EmptyLegMatch)
        .join(Vehicle, EmptyLegMatch.vehicleId == Vehicle.id)
        .filter(
            EmptyLegMatch.status == MatchStatus.PENDING,
            Vehicle.carrierId == carrier_id,
            EmptyLegMatch.expiresAt > datetime.utcnow(),
        )
        .options(
            joinedload(EmptyLegMatch.vehicle),
            joinedload(EmptyLegMatch.matchedCargo),
        )
        .order_by(EmptyLegMatch.matchScore.desc())
        .all()
    )

    return matches
