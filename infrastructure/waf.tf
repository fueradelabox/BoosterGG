# =============================================================================
# Booster 2.0 - Cloud Armor Security Policy (WAF)
# =============================================================================
#
# Agregar a main.tf para habilitar WAF en Cloud Run
# =============================================================================

# =============================================================================
# CLOUD ARMOR (WAF) Security Policy
# =============================================================================

resource "google_compute_security_policy" "booster_waf" {
  name        = "booster-${var.environment}-waf"
  description = "WAF policy for Booster 2.0 API"

  # Default rule - allow traffic
  rule {
    action   = "allow"
    priority = "2147483647"
    match {
      versioned_expr = "SRC_IPS_V1"
      config {
        src_ip_ranges = ["*"]
      }
    }
    description = "Default rule - allow all traffic"
  }

  # Block SQL Injection attacks
  rule {
    action   = "deny(403)"
    priority = "1000"
    match {
      expr {
        expression = "evaluatePreconfiguredExpr('sqli-v33-stable')"
      }
    }
    description = "Block SQL Injection attacks"
  }

  # Block XSS attacks
  rule {
    action   = "deny(403)"
    priority = "1001"
    match {
      expr {
        expression = "evaluatePreconfiguredExpr('xss-v33-stable')"
      }
    }
    description = "Block Cross-Site Scripting attacks"
  }

  # Block Local File Inclusion attacks
  rule {
    action   = "deny(403)"
    priority = "1002"
    match {
      expr {
        expression = "evaluatePreconfiguredExpr('lfi-v33-stable')"
      }
    }
    description = "Block Local File Inclusion attacks"
  }

  # Block Remote File Inclusion attacks
  rule {
    action   = "deny(403)"
    priority = "1003"
    match {
      expr {
        expression = "evaluatePreconfiguredExpr('rfi-v33-stable')"
      }
    }
    description = "Block Remote File Inclusion attacks"
  }

  # Block Remote Code Execution attacks
  rule {
    action   = "deny(403)"
    priority = "1004"
    match {
      expr {
        expression = "evaluatePreconfiguredExpr('rce-v33-stable')"
      }
    }
    description = "Block Remote Code Execution attacks"
  }

  # Block Scanner Detection
  rule {
    action   = "deny(403)"
    priority = "1005"
    match {
      expr {
        expression = "evaluatePreconfiguredExpr('scannerdetection-v33-stable')"
      }
    }
    description = "Block known vulnerability scanners"
  }

  # Block Protocol Attacks
  rule {
    action   = "deny(403)"
    priority = "1006"
    match {
      expr {
        expression = "evaluatePreconfiguredExpr('protocolattack-v33-stable')"
      }
    }
    description = "Block protocol-level attacks"
  }

  # Rate limiting - 100 requests per minute per IP
  rule {
    action   = "rate_based_ban"
    priority = "2000"
    match {
      versioned_expr = "SRC_IPS_V1"
      config {
        src_ip_ranges = ["*"]
      }
    }
    rate_limit_options {
      conform_action = "allow"
      exceed_action  = "deny(429)"
      rate_limit_threshold {
        count        = 100
        interval_sec = 60
      }
      ban_duration_sec = 300
    }
    description = "Rate limit: 100 req/min per IP, ban for 5 min if exceeded"
  }

  # Block known bad IPs (example - update with real threat intel)
  # rule {
  #   action   = "deny(403)"
  #   priority = "500"
  #   match {
  #     versioned_expr = "SRC_IPS_V1"
  #     config {
  #       src_ip_ranges = ["192.0.2.0/24"]  # Example blocklist
  #     }
  #   }
  #   description = "Block known malicious IPs"
  # }

  # Geo-blocking (optional - uncomment to restrict to specific countries)
  # rule {
  #   action   = "deny(403)"
  #   priority = "600"
  #   match {
  #     expr {
  #       expression = "origin.region_code != 'CL' && origin.region_code != 'US'"
  #     }
  #   }
  #   description = "Allow only Chile and US traffic"
  # }

  adaptive_protection_config {
    layer_7_ddos_defense_config {
      enable = true
    }
  }
}

# Note: Cloud Armor requires a Load Balancer to be attached
# For Cloud Run, you need to set up a Serverless NEG + Load Balancer
# This is typically done for production environments requiring WAF

output "waf_policy_id" {
  value       = google_compute_security_policy.booster_waf.id
  description = "Cloud Armor WAF policy ID"
}
