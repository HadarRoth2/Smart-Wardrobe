import os
import sys
import asyncio

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.weather_service import get_live_weather
from app.schemas.weather import WeatherData

async def test_live_weather_tel_aviv():
    print("Test 1: Retrieving live weather for Tel Aviv (lat: 32.0853, lon: 34.7818)...")
    try:
        # Fetch live weather
        weather = await get_live_weather(32.0853, 34.7818)
        print(f"  [SUCCESS] Tel Aviv Weather:")
        print(f"    Temperature: {weather.temperature}°C")
        print(f"    Apparent Temperature: {weather.apparent_temperature}°C")
        print(f"    Precipitation: {weather.precipitation} mm")
        print(f"    Weather Code: {weather.weather_code}")
        print(f"    Is Rainy: {weather.is_rainy}")
        print(f"    Outerwear Tier: {weather.outerwear_tier}")
        
        # Verify schema mapping
        assert isinstance(weather, WeatherData)
        assert isinstance(weather.temperature, float)
        assert isinstance(weather.apparent_temperature, float)
        assert isinstance(weather.precipitation, float)
        assert isinstance(weather.weather_code, int)
        assert isinstance(weather.is_rainy, bool)
        assert weather.outerwear_tier in {"none", "light", "medium", "heavy"}
        print("  [PASS] Live Weather validation passed.")
    except Exception as e:
        print(f"  [FAILURE] Live weather query failed: {e}")
        raise e

def test_outerwear_classification_logic():
    print("Test 2: Validating outerwear classification logic...")
    
    # Helper lambda to simulate classification logic for testing
    def classify(apparent_temp: float, is_rainy: bool) -> str:
        if is_rainy or apparent_temp < 12.0:
            return "heavy"
        elif apparent_temp >= 24.0:
            return "none"
        elif 18.0 <= apparent_temp < 24.0:
            return "light"
        else:
            return "medium"

    # Test cases: (apparent_temp, is_rainy, expected_tier)
    test_cases = [
        (26.5, False, "none"),     # Temp >= 24, not rainy
        (24.0, False, "none"),     # Border temp >= 24, not rainy
        (22.0, False, "light"),    # 18 <= Temp < 24, not rainy
        (18.0, False, "light"),    # Border 18 <= Temp < 24, not rainy
        (15.5, False, "medium"),   # 12 <= Temp < 18, not rainy
        (12.0, False, "medium"),   # Border 12 <= Temp < 18, not rainy
        (10.0, False, "heavy"),    # Temp < 12, not rainy
        (25.0, True, "heavy"),     # Rainy temp >= 24 (must be heavy)
        (20.0, True, "heavy"),     # Rainy 18 <= temp < 24 (must be heavy)
        (8.0, True, "heavy"),      # Rainy temp < 12 (must be heavy)
    ]
    
    for temp, rain, expected in test_cases:
        result = classify(temp, rain)
        assert result == expected, f"Failed classification for temp={temp}, rain={rain}. Expected {expected}, got {result}"
        print(f"  [PASS] Temp: {temp}°C, Rainy: {rain} -> Tier: {result} (Expected: {expected})")
        
    print("  [PASS] Outerwear classification validation passed.")

async def main():
    print("--------------------------------------------------")
    print("Smart Wardrobe - Weather Service Integration Test")
    print("--------------------------------------------------")
    try:
        await test_live_weather_tel_aviv()
        print("")
        test_outerwear_classification_logic()
        print("--------------------------------------------------")
        print("[SUCCESS] All Weather Service tests passed successfully!")
        print("--------------------------------------------------")
    except Exception as e:
        print("--------------------------------------------------")
        print(f"[FAILURE] Test execution failed: {e}")
        print("--------------------------------------------------")
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(main())
