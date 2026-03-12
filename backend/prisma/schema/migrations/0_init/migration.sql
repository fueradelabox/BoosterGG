-- CreateEnum
CREATE TYPE "Role" AS ENUM ('Admin', 'Shipper', 'Carrier', 'Driver', 'ESGCertifier', 'BoosterOperator');

-- CreateEnum
CREATE TYPE "CarrierType" AS ENUM ('COMPANY', 'INDEPENDENT');

-- CreateEnum
CREATE TYPE "TransportRole" AS ENUM ('OWNER', 'DRIVER', 'OWNER_DRIVER');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'PENDING_APPROVAL');

-- CreateEnum
CREATE TYPE "CargoStatus" AS ENUM ('PENDING', 'MATCHED', 'IN_TRANSIT', 'DELIVERED', 'CONSOLIDATING');

-- CreateEnum
CREATE TYPE "VehicleType" AS ENUM ('TRUCK_LTL', 'TRUCK_FTL', 'VAN', 'REFRIGERATED_TRUCK');

-- CreateEnum
CREATE TYPE "VehicleAvailability" AS ENUM ('AVAILABLE', 'ON_TRIP', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('IN_TRANSIT', 'DELAYED', 'DELIVERED', 'ISSUE_REPORTED');

-- CreateEnum
CREATE TYPE "AlertSeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- CreateEnum
CREATE TYPE "SensorType" AS ENUM ('TEMPERATURE', 'HUMIDITY', 'LOCATION', 'VIBRATION', 'DOOR_STATUS');

-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FuelType" AS ENUM ('DIESEL', 'GASOLINE', 'BIODIESEL_B5', 'BIODIESEL_B20', 'BIODIESEL_B100', 'ELECTRIC', 'HYBRID_DIESEL', 'HYBRID_GASOLINE', 'LNG', 'CNG', 'HYDROGEN');

-- CreateEnum
CREATE TYPE "CertStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'VERIFIED', 'EXPIRED', 'REVOKED');

-- CreateEnum
CREATE TYPE "TrafficCondition" AS ENUM ('CLEAR', 'NORMAL', 'MODERATE', 'HEAVY', 'BLOCKED');

-- CreateEnum
CREATE TYPE "RouteStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'REROUTED');

-- CreateEnum
CREATE TYPE "WaypointType" AS ENUM ('ORIGIN', 'STOP', 'FUEL', 'REST', 'PICKUP', 'DELIVERY', 'DESTINATION');

-- CreateEnum
CREATE TYPE "WeatherCondition" AS ENUM ('CLEAR', 'CLOUDY', 'RAIN', 'HEAVY_RAIN', 'SNOW', 'FOG', 'EXTREME');

-- CreateEnum
CREATE TYPE "RecommendationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'EXECUTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "EntityType" AS ENUM ('SHIPMENT', 'VEHICLE', 'DRIVER', 'ROUTE', 'CARGO', 'USER');

-- CreateEnum
CREATE TYPE "AnomalyType" AS ENUM ('DELAY', 'ROUTE_DEVIATION', 'SPEED', 'FUEL_CONSUMPTION', 'TEMPERATURE', 'IDLE_TIME', 'LOCATION', 'PATTERN');

-- CreateEnum
CREATE TYPE "AnomalySeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "AnomalyStatus" AS ENUM ('DETECTED', 'ACKNOWLEDGED', 'INVESTIGATING', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "ServiceRequestStatus" AS ENUM ('OPEN', 'PENDING_OFFERS', 'REVIEWING_OFFERS', 'OFFER_ACCEPTED', 'IN_PROGRESS', 'IN_TRANSIT', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "ServiceOfferStatus" AS ENUM ('PENDING', 'VIEWED', 'SHORTLISTED', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "PaymentTerms" AS ENUM ('IMMEDIATE', 'PAYMENT_15_DAYS', 'PAYMENT_30_DAYS', 'PAYMENT_45_DAYS', 'PAYMENT_60_DAYS', 'ON_DELIVERY');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "companyName" TEXT NOT NULL,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 3.5,
    "completedTrips" INTEGER NOT NULL DEFAULT 0,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "preferences" JSONB NOT NULL,
    "avatarUrl" TEXT,
    "certifications" TEXT[],
    "carrierType" "CarrierType",
    "transportRole" "TransportRole",
    "parentCompanyId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CargoOffer" (
    "id" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "cargoType" TEXT NOT NULL,
    "weightKg" DOUBLE PRECISION NOT NULL,
    "volumeM3" DOUBLE PRECISION NOT NULL,
    "pickupDate" TIMESTAMP(3) NOT NULL,
    "deliveryDate" TIMESTAMP(3) NOT NULL,
    "status" "CargoStatus" NOT NULL,
    "shipperId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CargoOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vehicle" (
    "id" TEXT NOT NULL,
    "type" "VehicleType" NOT NULL,
    "capacityKg" DOUBLE PRECISION NOT NULL,
    "capacityM3" DOUBLE PRECISION NOT NULL,
    "currentLocation" TEXT NOT NULL,
    "availability" "VehicleAvailability" NOT NULL,
    "driverName" TEXT,
    "carrierId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shipment" (
    "id" TEXT NOT NULL,
    "currentLocation" TEXT NOT NULL,
    "status" "ShipmentStatus" NOT NULL,
    "estimatedDelivery" TIMESTAMP(3) NOT NULL,
    "realTimeData" JSONB,
    "cargoId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "message" TEXT NOT NULL,
    "severity" "AlertSeverity" NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "relatedShipmentId" TEXT,
    "recipientId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlockchainEvent" (
    "id" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "eventType" TEXT NOT NULL,
    "details" JSONB NOT NULL,
    "relatedEntityId" TEXT,
    "actorId" TEXT,

    CONSTRAINT "BlockchainEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SensorReading" (
    "id" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "shipmentId" TEXT NOT NULL,
    "sensorType" "SensorType" NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "deviceId" TEXT,
    "isSimulated" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "SensorReading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmptyLegMatch" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "originalOrigin" TEXT NOT NULL,
    "originalDestination" TEXT NOT NULL,
    "originalEta" TIMESTAMP(3) NOT NULL,
    "matchedCargoId" TEXT,
    "matchScore" DOUBLE PRECISION NOT NULL,
    "distanceDetour" DOUBLE PRECISION NOT NULL,
    "timeDetour" INTEGER NOT NULL,
    "carbonSaved" DOUBLE PRECISION NOT NULL,
    "carbonFormula" TEXT NOT NULL DEFAULT 'GLEC_V3',
    "status" "MatchStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),

    CONSTRAINT "EmptyLegMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CarbonRecord" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "distanceKm" DOUBLE PRECISION NOT NULL,
    "vehicleType" "VehicleType" NOT NULL,
    "fuelType" "FuelType" NOT NULL,
    "fuelConsumed" DOUBLE PRECISION NOT NULL,
    "cargoWeightKg" DOUBLE PRECISION NOT NULL,
    "emissionsKgCO2e" DOUBLE PRECISION NOT NULL,
    "emissionFactor" DOUBLE PRECISION NOT NULL,
    "wellToWheelFactor" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "wasEmptyLeg" BOOLEAN NOT NULL DEFAULT false,
    "emissionsSaved" DOUBLE PRECISION,
    "emptyLegMatchId" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verifiedAt" TIMESTAMP(3),
    "verifiedBy" TEXT,
    "verificationNotes" TEXT,
    "methodology" TEXT NOT NULL DEFAULT 'GLEC_V3',
    "calculationVersion" TEXT NOT NULL DEFAULT '1.0',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CarbonRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ESGCertificate" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "totalEmissions" DOUBLE PRECISION NOT NULL,
    "emissionsSaved" DOUBLE PRECISION NOT NULL,
    "netEmissions" DOUBLE PRECISION NOT NULL,
    "tripCount" INTEGER NOT NULL,
    "totalDistanceKm" DOUBLE PRECISION NOT NULL,
    "totalCargoTonKm" DOUBLE PRECISION NOT NULL,
    "emptyLegMatches" INTEGER NOT NULL,
    "carbonIntensity" DOUBLE PRECISION NOT NULL,
    "sustainabilityScore" DOUBLE PRECISION NOT NULL,
    "improvementVsPrevious" DOUBLE PRECISION,
    "certificateNumber" TEXT NOT NULL,
    "certificateUrl" TEXT,
    "qrCode" TEXT,
    "blockchainTxHash" TEXT,
    "status" "CertStatus" NOT NULL DEFAULT 'DRAFT',
    "issuedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ESGCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OptimizedRoute" (
    "id" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "originLat" DOUBLE PRECISION,
    "originLng" DOUBLE PRECISION,
    "destinationLat" DOUBLE PRECISION,
    "destinationLng" DOUBLE PRECISION,
    "vehicleType" "VehicleType" NOT NULL,
    "cargoType" TEXT,
    "cargoWeightKg" DOUBLE PRECISION,
    "distanceKm" DOUBLE PRECISION NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "polyline" TEXT,
    "trafficCondition" "TrafficCondition" NOT NULL DEFAULT 'NORMAL',
    "departureTime" TIMESTAMP(3) NOT NULL,
    "predictedArrival" TIMESTAMP(3) NOT NULL,
    "congestionZones" JSONB,
    "estimatedEmissions" DOUBLE PRECISION NOT NULL,
    "carbonScore" DOUBLE PRECISION NOT NULL,
    "fuelConsumption" DOUBLE PRECISION NOT NULL,
    "aiRecommendations" JSONB,
    "alternativesCount" INTEGER NOT NULL DEFAULT 0,
    "selectedReason" TEXT,
    "status" "RouteStatus" NOT NULL DEFAULT 'PLANNED',
    "actualDuration" INTEGER,
    "actualEmissions" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "OptimizedRoute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RouteWaypoint" (
    "id" TEXT NOT NULL,
    "routeId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "location" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "estimatedArrival" TIMESTAMP(3) NOT NULL,
    "estimatedDeparture" TIMESTAMP(3),
    "actualArrival" TIMESTAMP(3),
    "dwellTimeMinutes" INTEGER NOT NULL DEFAULT 0,
    "waypointType" "WaypointType" NOT NULL DEFAULT 'STOP',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RouteWaypoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RouteHistory" (
    "id" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "originLat" DOUBLE PRECISION,
    "originLng" DOUBLE PRECISION,
    "destinationLat" DOUBLE PRECISION,
    "destinationLng" DOUBLE PRECISION,
    "vehicleType" "VehicleType" NOT NULL,
    "cargoType" TEXT,
    "cargoWeightKg" DOUBLE PRECISION,
    "departureTime" TIMESTAMP(3) NOT NULL,
    "arrivalTime" TIMESTAMP(3) NOT NULL,
    "plannedDuration" INTEGER NOT NULL,
    "actualDuration" INTEGER NOT NULL,
    "delayMinutes" INTEGER NOT NULL DEFAULT 0,
    "weatherCondition" "WeatherCondition" NOT NULL DEFAULT 'CLEAR',
    "trafficLevel" INTEGER NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "isHoliday" BOOLEAN NOT NULL DEFAULT false,
    "isPeakHours" BOOLEAN NOT NULL DEFAULT false,
    "distanceKm" DOUBLE PRECISION NOT NULL,
    "fuelConsumed" DOUBLE PRECISION NOT NULL,
    "emissionsKgCO2e" DOUBLE PRECISION NOT NULL,
    "incidentCount" INTEGER NOT NULL DEFAULT 0,
    "driverRating" DOUBLE PRECISION,
    "onTimeDelivery" BOOLEAN NOT NULL DEFAULT true,
    "routeEfficiency" DOUBLE PRECISION NOT NULL,
    "features" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RouteHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DemandPrediction" (
    "id" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "regionLat" DOUBLE PRECISION,
    "regionLng" DOUBLE PRECISION,
    "predictionDate" TIMESTAMP(3) NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "hourOfDay" INTEGER,
    "predictedDemand" DOUBLE PRECISION NOT NULL,
    "predictedVolume" DOUBLE PRECISION NOT NULL,
    "predictedWeight" DOUBLE PRECISION NOT NULL,
    "confidenceScore" DOUBLE PRECISION NOT NULL,
    "cargoTypeBreakdown" JSONB,
    "modelVersion" TEXT NOT NULL DEFAULT 'v1.0',
    "modelAccuracy" DOUBLE PRECISION,
    "featureImportance" JSONB,
    "actualDemand" DOUBLE PRECISION,
    "actualVolume" DOUBLE PRECISION,
    "actualWeight" DOUBLE PRECISION,
    "predictionError" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DemandPrediction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FleetPositionRecommendation" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT,
    "vehicleType" "VehicleType" NOT NULL,
    "recommendedRegion" TEXT NOT NULL,
    "recommendedLat" DOUBLE PRECISION NOT NULL,
    "recommendedLng" DOUBLE PRECISION NOT NULL,
    "currentRegion" TEXT,
    "currentLat" DOUBLE PRECISION,
    "currentLng" DOUBLE PRECISION,
    "expectedDemandScore" DOUBLE PRECISION NOT NULL,
    "expectedWaitTime" INTEGER NOT NULL,
    "competitorDensity" DOUBLE PRECISION NOT NULL,
    "potentialRevenue" DOUBLE PRECISION,
    "repositionCost" DOUBLE PRECISION,
    "netBenefit" DOUBLE PRECISION,
    "recommendedArrival" TIMESTAMP(3) NOT NULL,
    "validUntil" TIMESTAMP(3) NOT NULL,
    "status" "RecommendationStatus" NOT NULL DEFAULT 'PENDING',
    "acceptedAt" TIMESTAMP(3),
    "executedAt" TIMESTAMP(3),
    "actualWaitTime" INTEGER,
    "modelVersion" TEXT NOT NULL DEFAULT 'v1.0',
    "confidenceScore" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FleetPositionRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnomalyDetection" (
    "id" TEXT NOT NULL,
    "entityType" "EntityType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "anomalyType" "AnomalyType" NOT NULL,
    "severity" "AnomalySeverity" NOT NULL,
    "description" TEXT NOT NULL,
    "expectedValue" DOUBLE PRECISION,
    "actualValue" DOUBLE PRECISION,
    "deviationScore" DOUBLE PRECISION NOT NULL,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "context" JSONB,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "status" "AnomalyStatus" NOT NULL DEFAULT 'DETECTED',
    "acknowledgedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "resolution" TEXT,
    "falsePositive" BOOLEAN NOT NULL DEFAULT false,
    "modelVersion" TEXT NOT NULL DEFAULT 'v1.0',
    "confidenceScore" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnomalyDetection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ETAPrediction" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT,
    "routeId" TEXT,
    "origin" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "originLat" DOUBLE PRECISION,
    "originLng" DOUBLE PRECISION,
    "destinationLat" DOUBLE PRECISION,
    "destinationLng" DOUBLE PRECISION,
    "departureTime" TIMESTAMP(3) NOT NULL,
    "vehicleType" "VehicleType" NOT NULL,
    "cargoWeightKg" DOUBLE PRECISION,
    "weatherCondition" "WeatherCondition" NOT NULL DEFAULT 'CLEAR',
    "trafficCondition" "TrafficCondition" NOT NULL DEFAULT 'NORMAL',
    "predictedDuration" INTEGER NOT NULL,
    "predictedArrival" TIMESTAMP(3) NOT NULL,
    "confidenceInterval" INTEGER NOT NULL,
    "confidenceScore" DOUBLE PRECISION NOT NULL,
    "baselineDuration" INTEGER NOT NULL,
    "trafficImpact" INTEGER NOT NULL,
    "weatherImpact" INTEGER NOT NULL,
    "historicalAdjust" INTEGER NOT NULL,
    "actualDuration" INTEGER,
    "actualArrival" TIMESTAMP(3),
    "predictionError" INTEGER,
    "modelVersion" TEXT NOT NULL DEFAULT 'v1.0',
    "featuresUsed" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ETAPrediction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceRequest" (
    "id" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "originLat" DOUBLE PRECISION,
    "originLng" DOUBLE PRECISION,
    "destination" TEXT NOT NULL,
    "destinationLat" DOUBLE PRECISION,
    "destinationLng" DOUBLE PRECISION,
    "cargoType" TEXT NOT NULL,
    "cargoDescription" TEXT,
    "weightKg" DOUBLE PRECISION NOT NULL,
    "volumeM3" DOUBLE PRECISION NOT NULL,
    "specialRequirements" TEXT[],
    "pickupDate" TIMESTAMP(3) NOT NULL,
    "pickupTimeWindow" TEXT,
    "deliveryDate" TIMESTAMP(3) NOT NULL,
    "deliveryTimeWindow" TEXT,
    "paymentTerms" "PaymentTerms" NOT NULL DEFAULT 'PAYMENT_30_DAYS',
    "budgetMin" DOUBLE PRECISION,
    "budgetMax" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'CLP',
    "status" "ServiceRequestStatus" NOT NULL DEFAULT 'OPEN',
    "expiresAt" TIMESTAMP(3),
    "currentLat" DOUBLE PRECISION,
    "currentLng" DOUBLE PRECISION,
    "currentLocation" TEXT,
    "lastLocationUpdate" TIMESTAMP(3),
    "shipperId" TEXT NOT NULL,
    "acceptedOfferId" TEXT,
    "assignedDriverId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceOffer" (
    "id" TEXT NOT NULL,
    "proposedPrice" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'CLP',
    "deliveryConditions" TEXT,
    "paymentConditions" TEXT,
    "vehicleId" TEXT,
    "vehicleType" "VehicleType" NOT NULL,
    "vehicleDescription" TEXT,
    "driverId" TEXT,
    "driverName" TEXT,
    "estimatedPickup" TIMESTAMP(3),
    "estimatedDelivery" TIMESTAMP(3),
    "notes" TEXT,
    "estimatedEmissions" DOUBLE PRECISION,
    "carbonScore" DOUBLE PRECISION,
    "status" "ServiceOfferStatus" NOT NULL DEFAULT 'PENDING',
    "requestId" TEXT NOT NULL,
    "carrierId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "ServiceOffer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_username_idx" ON "User"("username");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_carrierType_idx" ON "User"("carrierType");

-- CreateIndex
CREATE INDEX "User_parentCompanyId_idx" ON "User"("parentCompanyId");

-- CreateIndex
CREATE INDEX "CargoOffer_shipperId_idx" ON "CargoOffer"("shipperId");

-- CreateIndex
CREATE INDEX "CargoOffer_status_idx" ON "CargoOffer"("status");

-- CreateIndex
CREATE INDEX "CargoOffer_pickupDate_idx" ON "CargoOffer"("pickupDate");

-- CreateIndex
CREATE INDEX "Vehicle_carrierId_idx" ON "Vehicle"("carrierId");

-- CreateIndex
CREATE INDEX "Vehicle_availability_idx" ON "Vehicle"("availability");

-- CreateIndex
CREATE INDEX "Shipment_cargoId_idx" ON "Shipment"("cargoId");

-- CreateIndex
CREATE INDEX "Shipment_vehicleId_idx" ON "Shipment"("vehicleId");

-- CreateIndex
CREATE INDEX "Shipment_status_idx" ON "Shipment"("status");

-- CreateIndex
CREATE INDEX "Alert_recipientId_idx" ON "Alert"("recipientId");

-- CreateIndex
CREATE INDEX "Alert_severity_idx" ON "Alert"("severity");

-- CreateIndex
CREATE INDEX "Alert_isRead_idx" ON "Alert"("isRead");

-- CreateIndex
CREATE INDEX "BlockchainEvent_eventType_idx" ON "BlockchainEvent"("eventType");

-- CreateIndex
CREATE INDEX "BlockchainEvent_timestamp_idx" ON "BlockchainEvent"("timestamp");

-- CreateIndex
CREATE INDEX "SensorReading_shipmentId_idx" ON "SensorReading"("shipmentId");

-- CreateIndex
CREATE INDEX "SensorReading_sensorType_idx" ON "SensorReading"("sensorType");

-- CreateIndex
CREATE INDEX "SensorReading_timestamp_idx" ON "SensorReading"("timestamp");

-- CreateIndex
CREATE INDEX "EmptyLegMatch_vehicleId_idx" ON "EmptyLegMatch"("vehicleId");

-- CreateIndex
CREATE INDEX "EmptyLegMatch_matchedCargoId_idx" ON "EmptyLegMatch"("matchedCargoId");

-- CreateIndex
CREATE INDEX "EmptyLegMatch_status_idx" ON "EmptyLegMatch"("status");

-- CreateIndex
CREATE INDEX "EmptyLegMatch_expiresAt_idx" ON "EmptyLegMatch"("expiresAt");

-- CreateIndex
CREATE INDEX "CarbonRecord_shipmentId_idx" ON "CarbonRecord"("shipmentId");

-- CreateIndex
CREATE INDEX "CarbonRecord_verified_idx" ON "CarbonRecord"("verified");

-- CreateIndex
CREATE INDEX "CarbonRecord_createdAt_idx" ON "CarbonRecord"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ESGCertificate_certificateNumber_key" ON "ESGCertificate"("certificateNumber");

-- CreateIndex
CREATE INDEX "ESGCertificate_companyId_idx" ON "ESGCertificate"("companyId");

-- CreateIndex
CREATE INDEX "ESGCertificate_status_idx" ON "ESGCertificate"("status");

-- CreateIndex
CREATE INDEX "ESGCertificate_periodStart_periodEnd_idx" ON "ESGCertificate"("periodStart", "periodEnd");

-- CreateIndex
CREATE INDEX "OptimizedRoute_origin_destination_idx" ON "OptimizedRoute"("origin", "destination");

-- CreateIndex
CREATE INDEX "OptimizedRoute_departureTime_idx" ON "OptimizedRoute"("departureTime");

-- CreateIndex
CREATE INDEX "OptimizedRoute_status_idx" ON "OptimizedRoute"("status");

-- CreateIndex
CREATE INDEX "OptimizedRoute_carbonScore_idx" ON "OptimizedRoute"("carbonScore");

-- CreateIndex
CREATE INDEX "RouteWaypoint_routeId_idx" ON "RouteWaypoint"("routeId");

-- CreateIndex
CREATE INDEX "RouteWaypoint_sequence_idx" ON "RouteWaypoint"("sequence");

-- CreateIndex
CREATE INDEX "RouteHistory_origin_destination_idx" ON "RouteHistory"("origin", "destination");

-- CreateIndex
CREATE INDEX "RouteHistory_departureTime_idx" ON "RouteHistory"("departureTime");

-- CreateIndex
CREATE INDEX "RouteHistory_vehicleType_idx" ON "RouteHistory"("vehicleType");

-- CreateIndex
CREATE INDEX "RouteHistory_weatherCondition_idx" ON "RouteHistory"("weatherCondition");

-- CreateIndex
CREATE INDEX "DemandPrediction_region_predictionDate_idx" ON "DemandPrediction"("region", "predictionDate");

-- CreateIndex
CREATE INDEX "DemandPrediction_predictionDate_idx" ON "DemandPrediction"("predictionDate");

-- CreateIndex
CREATE INDEX "DemandPrediction_modelVersion_idx" ON "DemandPrediction"("modelVersion");

-- CreateIndex
CREATE INDEX "FleetPositionRecommendation_vehicleType_recommendedRegion_idx" ON "FleetPositionRecommendation"("vehicleType", "recommendedRegion");

-- CreateIndex
CREATE INDEX "FleetPositionRecommendation_status_idx" ON "FleetPositionRecommendation"("status");

-- CreateIndex
CREATE INDEX "FleetPositionRecommendation_recommendedArrival_idx" ON "FleetPositionRecommendation"("recommendedArrival");

-- CreateIndex
CREATE INDEX "AnomalyDetection_entityType_entityId_idx" ON "AnomalyDetection"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AnomalyDetection_anomalyType_idx" ON "AnomalyDetection"("anomalyType");

-- CreateIndex
CREATE INDEX "AnomalyDetection_severity_idx" ON "AnomalyDetection"("severity");

-- CreateIndex
CREATE INDEX "AnomalyDetection_status_idx" ON "AnomalyDetection"("status");

-- CreateIndex
CREATE INDEX "AnomalyDetection_detectedAt_idx" ON "AnomalyDetection"("detectedAt");

-- CreateIndex
CREATE INDEX "ETAPrediction_shipmentId_idx" ON "ETAPrediction"("shipmentId");

-- CreateIndex
CREATE INDEX "ETAPrediction_routeId_idx" ON "ETAPrediction"("routeId");

-- CreateIndex
CREATE INDEX "ETAPrediction_departureTime_idx" ON "ETAPrediction"("departureTime");

-- CreateIndex
CREATE INDEX "ETAPrediction_origin_destination_idx" ON "ETAPrediction"("origin", "destination");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceRequest_acceptedOfferId_key" ON "ServiceRequest"("acceptedOfferId");

-- CreateIndex
CREATE INDEX "ServiceRequest_shipperId_idx" ON "ServiceRequest"("shipperId");

-- CreateIndex
CREATE INDEX "ServiceRequest_status_idx" ON "ServiceRequest"("status");

-- CreateIndex
CREATE INDEX "ServiceRequest_pickupDate_idx" ON "ServiceRequest"("pickupDate");

-- CreateIndex
CREATE INDEX "ServiceRequest_origin_idx" ON "ServiceRequest"("origin");

-- CreateIndex
CREATE INDEX "ServiceRequest_destination_idx" ON "ServiceRequest"("destination");

-- CreateIndex
CREATE INDEX "ServiceOffer_requestId_idx" ON "ServiceOffer"("requestId");

-- CreateIndex
CREATE INDEX "ServiceOffer_carrierId_idx" ON "ServiceOffer"("carrierId");

-- CreateIndex
CREATE INDEX "ServiceOffer_status_idx" ON "ServiceOffer"("status");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_parentCompanyId_fkey" FOREIGN KEY ("parentCompanyId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CargoOffer" ADD CONSTRAINT "CargoOffer_shipperId_fkey" FOREIGN KEY ("shipperId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vehicle" ADD CONSTRAINT "Vehicle_carrierId_fkey" FOREIGN KEY ("carrierId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_cargoId_fkey" FOREIGN KEY ("cargoId") REFERENCES "CargoOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_relatedShipmentId_fkey" FOREIGN KEY ("relatedShipmentId") REFERENCES "Shipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlockchainEvent" ADD CONSTRAINT "BlockchainEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SensorReading" ADD CONSTRAINT "SensorReading_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmptyLegMatch" ADD CONSTRAINT "EmptyLegMatch_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmptyLegMatch" ADD CONSTRAINT "EmptyLegMatch_matchedCargoId_fkey" FOREIGN KEY ("matchedCargoId") REFERENCES "CargoOffer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CarbonRecord" ADD CONSTRAINT "CarbonRecord_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ESGCertificate" ADD CONSTRAINT "ESGCertificate_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RouteWaypoint" ADD CONSTRAINT "RouteWaypoint_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "OptimizedRoute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_shipperId_fkey" FOREIGN KEY ("shipperId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_acceptedOfferId_fkey" FOREIGN KEY ("acceptedOfferId") REFERENCES "ServiceOffer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_assignedDriverId_fkey" FOREIGN KEY ("assignedDriverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceOffer" ADD CONSTRAINT "ServiceOffer_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ServiceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceOffer" ADD CONSTRAINT "ServiceOffer_carrierId_fkey" FOREIGN KEY ("carrierId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

