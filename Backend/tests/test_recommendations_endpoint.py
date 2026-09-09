import os
import sys
import json
import asyncio
from fastapi.testclient import TestClient

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Force standard output stream to use UTF-8 to cleanly print Hebrew summaries in Windows consoles
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

import pytest
from app.main import app
from app.core.auth import get_current_user


@pytest.fixture(autouse=True)
def setup_auth_override():
    app.dependency_overrides[get_current_user] = lambda: "737cf421-f7b3-40bd-a0fc-c6d72af7eaf7"
    yield
    app.dependency_overrides.pop(get_current_user, None)


client = TestClient(app)


def test_parse_context_endpoint_without_gps():
    print("\nRunning Test 1: POST /api/recommendations/parse-context without GPS coordinates...")
    
    payload = {
        "prompt": "I have an elegant wedding tonight, I want to wear dark blue but no red.",
        "latitude": None,
        "longitude": None
    }
    
    response = client.post("/api/recommendations/parse-context", json=payload)
    assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
    
    data = response.json()
    print("  [SUCCESS] Endpoint response received:")
    print(json.dumps(data, indent=2, ensure_ascii=False))
    
    # Assertions
    assert data["weather"] is None
    assert "styling_context" in data
    assert data["styling_context"]["occasion"] == "wedding"
    assert "dark blue" in [c.lower() for c in data["styling_context"]["preferred_colors"]]
    assert "red" in [c.lower() for c in data["styling_context"]["avoid_colors"]]
    assert "timestamp" in data
    print("  [PASS] Assertions without GPS passed.")

def test_parse_context_endpoint_with_gps():
    print("\nRunning Test 2: POST /api/recommendations/parse-context with Tel Aviv GPS coordinates...")
    
    # We query for Tel Aviv coordinates
    payload = {
        "prompt": "sporty run outside, white or grey.",
        "latitude": 32.0853,
        "longitude": 34.7818
    }

    
    response = client.post("/api/recommendations/parse-context", json=payload)
    assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
    
    data = response.json()
    print("  [SUCCESS] Endpoint response received:")
    print(json.dumps(data, indent=2, ensure_ascii=False))
    
    # Assertions
    assert data["weather"] is not None
    assert "temperature" in data["weather"]
    assert "outerwear_tier" in data["weather"]
    assert "styling_context" in data
    
    # If the weather returns "none" in Tel Aviv summer (approx 30C), layer should adjust to single_layer
    weather_tier = data["weather"]["outerwear_tier"]
    layer_constraints = data["styling_context"]["layer_constraints"]
    
    print(f"  [INFO] Local Weather Tier: '{weather_tier}', Extracted Layering: '{layer_constraints}'")
    if weather_tier == "heavy":
        assert layer_constraints == "heavy_layer"
    elif weather_tier in ("medium", "light"):
        assert layer_constraints == "light_layer"
    elif weather_tier == "none":
        assert layer_constraints == "single_layer"
        
    assert "timestamp" in data
    print("  [PASS] Assertions with GPS passed.")

def main():
    print("--------------------------------------------------")
    print("Smart Wardrobe - Recommendations Endpoint API Test")
    print("--------------------------------------------------")
    try:
        test_parse_context_endpoint_without_gps()
        test_parse_context_endpoint_with_gps()
        print("\n--------------------------------------------------")
        print("[SUCCESS] Recommendations endpoint API tests passed successfully!")
        print("--------------------------------------------------")
    except Exception as e:
        print("--------------------------------------------------")
        print(f"[FAILURE] Recommendations API test execution failed: {e}")
        print("--------------------------------------------------")
        sys.exit(1)

if __name__ == "__main__":
    main()
