import subprocess
import json
import requests
import time
from tabulate import tabulate
import sys

# Project configuration
PROJECT_ID = "big-cabinet-482101-s3"
REGION = "southamerica-west1"
TARGET_SERVICES = ["booster-backend", "booster-fms-python", "booster-worker", "booster-frontend"]

# Predicted URLs as fallback based on project config (448545840272 is the project number)
FALLBACK_SUFFIX = "-448545840272.southamerica-west1.run.app"

def get_cloud_run_services():
    """Fetches the list of Cloud Run services in JSON format."""
    command = [
        "gcloud", "run", "services", "list",
        f"--project={PROJECT_ID}",
        f"--region={REGION}",
        "--format=json"
    ]
    try:
        result = subprocess.run(command, capture_output=True, text=True, timeout=15)
        if result.returncode == 0:
            return json.loads(result.stdout)
        else:
            print(f"⚠️ gcloud list failed (Auth issue?). Using hardcoded project number fallback...")
            return None
    except Exception as e:
        print(f"⚠️ Service listing error: {e}. Using fallback...")
        return None

def smoke_test():
    services_data = get_cloud_run_services()
    results = []
    
    # Map service name to their URL from JSON (Dynamic)
    service_map = {}
    if services_data:
        service_map = {s["metadata"]["name"]: s["status"]["url"] for s in services_data if "status" in s and "url" in s["status"]}

    for name in TARGET_SERVICES:
        url = service_map.get(name)
        
        # Fallback to predicted pattern if dynamic listing failed or service missing from list
        if not url:
            url = f"https://{name}{FALLBACK_SUFFIX}"
            discovery_mode = "FALLBACK"
        else:
            discovery_mode = "DYNAMIC"

        is_api = any(kw in name for kw in ["backend", "fms", "worker"])
        test_url = f"{url}/health" if is_api else f"{url}/"
        
        try:
            start_time = time.time()
            # Send GET
            response = requests.get(test_url, timeout=10)
            end_time = time.time()
            
            status_code = response.status_code
            resp_time = f"{(end_time - start_time):.3f}s"
            
            # Map statuses
            if status_code == 200:
                status_msg = f"{status_code} OK"
            elif status_code == 403:
                status_msg = f"{status_code} FORBIDDEN (Auth needed on Cloud Run)"
            else:
                status_msg = f"{status_code} HTTP Error"
                
            results.append([name, test_url, status_msg, resp_time, discovery_mode])
        except requests.exceptions.RequestException as e:
            results.append([name, test_url, "CONN ERROR", str(e)[:30], discovery_mode])

    # Print results in a table
    headers = ["Service Name", "Test URL", "HTTP Status", "Response Time", "Discovery"]
    print("\n🚀 Booster 2.0 - Services Smoke Test Report")
    print(tabulate(results, headers=headers, tablefmt="grid"))
    
    # Check for critical errors
    if any(isinstance(r[2], str) and "FORBIDDEN" in r[2] for r in results):
        print("\n⚠️ WARNING: Services return 403 Forbidden. They may require IAM permissions.")
        print("Enable '--allow-unauthenticated' in Cloud Run or authenticate via gcloud.")

if __name__ == "__main__":
    smoke_test()
