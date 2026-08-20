import httpx
import logging
from app.schemas.weather import WeatherData

logger = logging.getLogger(__name__)

# Rainy/drizzly/stormy weather interpretative WMO codes
RAIN_CODES = {51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99}

async def get_live_weather(latitude: float, longitude: float) -> WeatherData:
    """
    Query the Open-Meteo API to fetch live weather details for a given latitude and longitude.
    Classifies the necessary outerwear insulation layer based on apparent temperature and rain.
    
    Falls back to a standard default state (20°C, clear skies, 'light' outerwear) on timeouts or network errors.
    """
    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,apparent_temperature,precipitation,weather_code",
        "timezone": "auto"
    }

    try:
        logger.info(f"WeatherService: Fetching live weather for lat: {latitude}, lon: {longitude}")
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            data = response.json()
            
            current = data.get("current", {})
            temp = float(current.get("temperature_2m", 20.0))
            apparent_temp = float(current.get("apparent_temperature", 20.0))
            precipitation = float(current.get("precipitation", 0.0))
            weather_code = int(current.get("weather_code", 0))
            logger.info(f"WeatherService: Successfully retrieved forecast (Temp: {temp}°C, Apparent Temp: {apparent_temp}°C, Precipitation: {precipitation}mm)")
            
    except Exception as e:
        logger.error(f"WeatherService: Live weather API request failed: {e}. Falling back to default values.", exc_info=True)
        # Safe fallback values (mild clear day, 20°C) to prevent breaking key wardrobe suggest pipelines
        temp = 20.0
        apparent_temp = 20.0
        precipitation = 0.0
        weather_code = 0

    # 1. Determine if it is rainy or drizzling
    is_rainy = (precipitation > 0.1) or (weather_code in RAIN_CODES)

    # 2. Classify Outerwear Tier:
    # - 'heavy': apparent_temp < 12.0 or is_rainy
    # - 'none': apparent_temp >= 24.0 and not rainy
    # - 'light': 18.0 <= apparent_temp < 24.0 and not rainy
    # - 'medium': 12.0 <= apparent_temp < 18.0 and not rainy
    if is_rainy or apparent_temp < 12.0:
        outerwear_tier = "heavy"
    elif apparent_temp >= 24.0:
        outerwear_tier = "none"
    elif 18.0 <= apparent_temp < 24.0:
        outerwear_tier = "light"
    else:
        outerwear_tier = "medium"

    return WeatherData(
        temperature=temp,
        apparent_temperature=apparent_temp,
        precipitation=precipitation,
        weather_code=weather_code,
        is_rainy=is_rainy,
        outerwear_tier=outerwear_tier
    )
