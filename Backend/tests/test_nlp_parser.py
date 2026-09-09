import os
import sys
import json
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


def test_explicit_weather_override():
    print("\nRunning Test 1: User explicitly overrides weather in the prompt text...")
    
    # Prompt is explicitly freezing/snowy, but GPS coordinates point to Tel Aviv
    # which is currently hot (around 31°C, summer)
    payload = {
        "prompt": "אני טסה מחר ליעד מושלג וקר, תתאימי לי לוק",
        "latitude": 32.0853,
        "longitude": 34.7818
    }
    
    response = client.post("/api/recommendations/parse-context", json=payload)
    assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
    
    data = response.json()
    print("  [SUCCESS] Endpoint response received:")
    print(json.dumps(data, indent=2, ensure_ascii=False))
    
    styling_context = data["styling_context"]
    
    # Assertions
    assert styling_context["weather_source_applied"] == "user_explicit_override"
    assert styling_context["inferred_temperature_feeling"] in ("freezing", "cold")
    assert styling_context["layer_constraints"] == "heavy_layer"
    print("  [PASS] Test 1: Override validated successfully.")

def test_evening_forecast_target():
    print("\nRunning Test 2: User specifies evening time window forecast...")
    
    payload = {
        "prompt": "יוצאת לדייט בערב",
        "latitude": 32.0853,
        "longitude": 34.7818
    }
    
    response = client.post("/api/recommendations/parse-context", json=payload)
    assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
    
    data = response.json()
    print("  [SUCCESS] Endpoint response received:")
    print(json.dumps(data, indent=2, ensure_ascii=False))
    
    styling_context = data["styling_context"]
    
    # Assertions
    assert styling_context["target_time_of_day"] == "evening"
    assert styling_context["weather_source_applied"] == "gps_forecast_weather"
    print("  [PASS] Test 2: Evening forecast target validated successfully.")

def test_standard_live_weather():
    print("\nRunning Test 3: Standard query using live GPS weather...")
    
    payload = {
        "prompt": "סיבוב קצר בעיר עכשיו",
        "latitude": 32.0853,
        "longitude": 34.7818
    }
    
    response = client.post("/api/recommendations/parse-context", json=payload)
    assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
    
    data = response.json()
    print("  [SUCCESS] Endpoint response received:")
    print(json.dumps(data, indent=2, ensure_ascii=False))
    
    styling_context = data["styling_context"]
    
    # Assertions
    assert styling_context["target_time_of_day"] == "current"
    assert styling_context["weather_source_applied"] == "gps_live_weather"
    print("  [PASS] Test 3: Standard live GPS weather validated successfully.")

def main():
    print("--------------------------------------------------")
    print("Smart Wardrobe - NLP Parser and Override Test Suite")
    print("--------------------------------------------------")
    try:
        test_explicit_weather_override()
        test_evening_forecast_target()
        test_standard_live_weather()
        print("\n--------------------------------------------------")
        print("[SUCCESS] All NLP parser and override tests passed!")
        print("--------------------------------------------------")
    except Exception as e:
        print("--------------------------------------------------")
        print(f"[FAILURE] NLP parser tests failed: {e}")
        print("--------------------------------------------------")
        sys.exit(1)

if __name__ == "__main__":
    main()
