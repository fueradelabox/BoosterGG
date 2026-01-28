# Booster 2.0 System Architecture

## Overview

Booster 2.0 is a cloud-native logistics platform designed for scalability, security, and AI-driven optimization. It leverages a microservices-ready architecture deployed on Google Cloud Platform.

## High-Level Architecture

```mermaid
graph TD
    User[Client / User] -->|HTTPS| CDM[Cloud CDN]
    CDM -->|Load Balance| FE[Frontend (Cloud Run/Storage)]
    
    subgraph "Google Cloud Platform"
        FE -->|REST API / JSON| BE[Backend API (Cloud Run)]
        BE -->|SQL/Prisma| DB[(Cloud SQL - PostgreSQL)]
        BE -->|Audit Logs| BC[Immutable Audit Log (SHA-256)]
        
        BE -->|AI Requests| AI[Gemini 1.5 Pro]
        BE -->|Geo Queries| Maps[Google Maps Platform]
    end
```

## Core Components

### 1. Frontend (Client Layer)

* **Tech:** React 18, TypeScript, Vite, Tailwind/Custom CSS.
* **Role:** User interface for Shippers, Carriers, and Admins.
* **Key Services:** `AuthContext`, `MapsContext`.

### 2. Backend (Application Layer)

* **Tech:** Node.js, Express, TypeScript.
* **Role:** Business logic, orchestrator of AI and Map services.
* **Security:** JWT Authentication, Input Validation (Zod), Rate Limiting.

### 3. Data Layer

* **Primary DB:** PostgreSQL 16+ (Managed via Cloud SQL).
* **ORM:** Prisma.
* **Audit:** Custom "Tamper-Evident" logging table with hash chaining.

### 4. External Services

* **AI:** Google Gemini 1.5 Pro (Route optimization, predictive analytics).
* **Maps:** Google Maps Platform (Distance Matrix, Directions, Geocoding).

## Infrastructure & DevOps

* **Containerization:** Docker.
* **CI/CD:** Cloud Build (Automatic deploy on push to main).
* **Secrets:** Google Secret Manager.
