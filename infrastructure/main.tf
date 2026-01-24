# =============================================================================
# Booster 2.0 - Terraform Configuration for Google Cloud Platform
# =============================================================================
#
# This configuration provisions:
# - Cloud Run services (frontend + backend)
# - Cloud SQL PostgreSQL database
# - Secret Manager secrets
# - VPC Connector for private networking
# - Cloud Monitoring and Alerting
#
# Usage:
#   cd infrastructure
#   terraform init
#   terraform plan -var-file="prod.tfvars"
#   terraform apply -var-file="prod.tfvars"
# =============================================================================

terraform {
  required_version = ">= 1.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = "~> 5.0"
    }
  }

  # Remote backend for state management (recommended for production)
  # backend "gcs" {
  #   bucket = "booster-terraform-state"
  #   prefix = "terraform/state"
  # }
}

# =============================================================================
# VARIABLES
# =============================================================================

variable "project_id" {
  description = "GCP Project ID"
  type        = string
}

variable "region" {
  description = "GCP Region"
  type        = string
  default     = "us-central1"
}

variable "environment" {
  description = "Environment (dev, staging, prod)"
  type        = string
  default     = "prod"
}

variable "db_tier" {
  description = "Cloud SQL instance tier"
  type        = string
  default     = "db-f1-micro"
}

variable "db_password" {
  description = "Database password"
  type        = string
  sensitive   = true
}

variable "jwt_secret" {
  description = "JWT Secret key"
  type        = string
  sensitive   = true
}

variable "google_maps_api_key" {
  description = "Google Maps API Key"
  type        = string
  sensitive   = true
}

variable "gemini_api_key" {
  description = "Gemini AI API Key"
  type        = string
  sensitive   = true
}

# =============================================================================
# PROVIDER CONFIGURATION
# =============================================================================

provider "google" {
  project = var.project_id
  region  = var.region
}

provider "google-beta" {
  project = var.project_id
  region  = var.region
}

# =============================================================================
# ENABLE REQUIRED APIS
# =============================================================================

resource "google_project_service" "required_apis" {
  for_each = toset([
    "run.googleapis.com",
    "sqladmin.googleapis.com",
    "secretmanager.googleapis.com",
    "vpcaccess.googleapis.com",
    "servicenetworking.googleapis.com",
    "monitoring.googleapis.com",
    "logging.googleapis.com",
    "cloudresourcemanager.googleapis.com",
  ])

  service            = each.value
  disable_on_destroy = false
}

# =============================================================================
# VPC NETWORK
# =============================================================================

resource "google_compute_network" "booster_vpc" {
  name                    = "booster-${var.environment}-vpc"
  auto_create_subnetworks = false

  depends_on = [google_project_service.required_apis]
}

resource "google_compute_subnetwork" "booster_subnet" {
  name          = "booster-${var.environment}-subnet"
  ip_cidr_range = "10.0.0.0/24"
  region        = var.region
  network       = google_compute_network.booster_vpc.id

  private_ip_google_access = true
}

# VPC Connector for Cloud Run
resource "google_vpc_access_connector" "booster_connector" {
  name          = "booster-connector"
  region        = var.region
  ip_cidr_range = "10.8.0.0/28"
  network       = google_compute_network.booster_vpc.name

  depends_on = [google_project_service.required_apis]
}

# =============================================================================
# CLOUD SQL (PostgreSQL)
# =============================================================================

resource "google_sql_database_instance" "booster_db" {
  name             = "booster-${var.environment}-db"
  database_version = "POSTGRES_14"
  region           = var.region

  settings {
    tier              = var.db_tier
    availability_type = var.environment == "prod" ? "REGIONAL" : "ZONAL"
    disk_size         = 10

    backup_configuration {
      enabled                        = true
      start_time                     = "03:00"
      point_in_time_recovery_enabled = var.environment == "prod"
      backup_retention_settings {
        retained_backups = 7
      }
    }

    ip_configuration {
      ipv4_enabled    = true
      private_network = google_compute_network.booster_vpc.id
    }

    database_flags {
      name  = "log_checkpoints"
      value = "on"
    }

    insights_config {
      query_insights_enabled  = true
      record_application_tags = true
    }
  }

  deletion_protection = var.environment == "prod"

  depends_on = [google_project_service.required_apis]
}

resource "google_sql_database" "booster_database" {
  name     = "booster"
  instance = google_sql_database_instance.booster_db.name
}

resource "google_sql_user" "booster_user" {
  name     = "booster_app"
  instance = google_sql_database_instance.booster_db.name
  password = var.db_password
}

# =============================================================================
# SECRET MANAGER
# =============================================================================

resource "google_secret_manager_secret" "database_url" {
  secret_id = "database-url"

  replication {
    auto {}
  }

  depends_on = [google_project_service.required_apis]
}

resource "google_secret_manager_secret_version" "database_url" {
  secret      = google_secret_manager_secret.database_url.id
  secret_data = "postgresql://booster_app:${var.db_password}@/${google_sql_database.booster_database.name}?host=/cloudsql/${google_sql_database_instance.booster_db.connection_name}"
}

resource "google_secret_manager_secret" "jwt_secret" {
  secret_id = "jwt-secret"

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_version" "jwt_secret" {
  secret      = google_secret_manager_secret.jwt_secret.id
  secret_data = var.jwt_secret
}

resource "google_secret_manager_secret" "google_maps_api_key" {
  secret_id = "google-maps-api-key"

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_version" "google_maps_api_key" {
  secret      = google_secret_manager_secret.google_maps_api_key.id
  secret_data = var.google_maps_api_key
}

resource "google_secret_manager_secret" "gemini_api_key" {
  secret_id = "gemini-api-key"

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_version" "gemini_api_key" {
  secret      = google_secret_manager_secret.gemini_api_key.id
  secret_data = var.gemini_api_key
}

# =============================================================================
# CLOUD RUN SERVICE ACCOUNT
# =============================================================================

resource "google_service_account" "cloud_run_sa" {
  account_id   = "booster-cloudrun-sa"
  display_name = "Booster Cloud Run Service Account"
}

# Grant Secret Manager access
resource "google_secret_manager_secret_iam_member" "secret_access" {
  for_each = toset([
    google_secret_manager_secret.database_url.secret_id,
    google_secret_manager_secret.jwt_secret.secret_id,
    google_secret_manager_secret.google_maps_api_key.secret_id,
    google_secret_manager_secret.gemini_api_key.secret_id,
  ])

  secret_id = each.value
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.cloud_run_sa.email}"
}

# Grant Cloud SQL Client access
resource "google_project_iam_member" "cloudsql_client" {
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${google_service_account.cloud_run_sa.email}"
}

# =============================================================================
# CLOUD MONITORING
# =============================================================================

# Uptime Check for Backend
resource "google_monitoring_uptime_check_config" "backend_health" {
  display_name = "Booster Backend Health Check"
  timeout      = "10s"
  period       = "60s"

  http_check {
    path         = "/health"
    port         = 443
    use_ssl      = true
    validate_ssl = true
  }

  monitored_resource {
    type = "uptime_url"
    labels = {
      project_id = var.project_id
      host       = "booster-backend-${var.project_id}.run.app"
    }
  }

  depends_on = [google_project_service.required_apis]
}

# Alert Policy for High Error Rate
resource "google_monitoring_alert_policy" "high_error_rate" {
  display_name = "Booster - High Error Rate"
  combiner     = "OR"

  conditions {
    display_name = "Error rate > 5%"

    condition_threshold {
      filter     = "resource.type = \"cloud_run_revision\" AND metric.type = \"run.googleapis.com/request_count\" AND metric.labels.response_code_class != \"2xx\""
      duration   = "300s"
      comparison = "COMPARISON_GT"
      threshold_value = 0.05
      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_RATE"
      }
    }
  }

  notification_channels = []

  alert_strategy {
    auto_close = "604800s"
  }
}

# Alert Policy for High Latency
resource "google_monitoring_alert_policy" "high_latency" {
  display_name = "Booster - High Latency"
  combiner     = "OR"

  conditions {
    display_name = "P95 latency > 1s"

    condition_threshold {
      filter     = "resource.type = \"cloud_run_revision\" AND metric.type = \"run.googleapis.com/request_latencies\""
      duration   = "300s"
      comparison = "COMPARISON_GT"
      threshold_value = 1000
      aggregations {
        alignment_period     = "60s"
        per_series_aligner   = "ALIGN_PERCENTILE_95"
      }
    }
  }

  notification_channels = []
}

# =============================================================================
# OUTPUTS
# =============================================================================

output "database_connection_name" {
  value       = google_sql_database_instance.booster_db.connection_name
  description = "Cloud SQL connection name for Cloud Run"
}

output "vpc_connector_name" {
  value       = google_vpc_access_connector.booster_connector.name
  description = "VPC Connector for Cloud Run"
}

output "service_account_email" {
  value       = google_service_account.cloud_run_sa.email
  description = "Service account for Cloud Run services"
}

output "backend_health_check_id" {
  value       = google_monitoring_uptime_check_config.backend_health.uptime_check_id
  description = "Uptime check ID for backend"
}
