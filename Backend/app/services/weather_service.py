import time
import httpx
import logging
from typing import Optional, Dict, Tuple
from app.schemas.weather import WeatherData

logger = logging.getLogger(__name__)

# Rainy/drizzly/stormy weather interpretative WMO codes
RAIN_CODES = {51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99}

# In-memory TTL Cache: (lat_rounded, lon_rounded, target_time_str) -> (timestamp, WeatherData)
_WEATHER_CACHE: Dict[Tuple[float, float, Optional[str]], Tuple[float, WeatherData]] = {}
_CACHE_TTL_SECONDS = 900  # 15 minutes TTL

def extract_forecast_for_time(hourly_data: dict, target_time_str: Optional[str]) -> Optional[WeatherData]:
    """
    Search Open-Meteo hourly lists for the time matching target time window of the day
    ('morning' -> 08:00, 'afternoon' -> 13:00, 'evening' -> 20:00, 'night' -> 23:00).
    Calculates precipitation probability and outerwear layering constraints.
    """
    if not hourly_data or not target_time_str:
        return None

    times = hourly_data.get("time", [])
    hour_mapping = {
        "morning": "08:00",
        "afternoon": "13:00",
        "evening": "20:00",
        "night": "23:00"
    }
    target_hour = hour_mapping.get(target_time_str)
    if not target_hour:
        return None

    match_idx = None
    for idx, t_str in enumerate(times):
        if t_str.endswith(target_hour) or target_hour in t_str:
            match_idx = idx
            break

    if match_idx is None:
        return None

    try:
        temp = float(hourly_data.get("temperature_2m", [])[match_idx])
        apparent_temp = float(hourly_data.get("apparent_temperature", [])[match_idx])
        weather_code = int(hourly_data.get("weather_code", [])[match_idx])
        precip_prob = float(hourly_data.get("precipitation_probability", [])[match_idx])

        # precipitation probability > 30% or rainy weather code
        is_rainy = (precip_prob > 30.0) or (weather_code in RAIN_CODES)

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
            precipitation=precip_prob,
            weather_code=weather_code,
            is_rainy=is_rainy,
            outerwear_tier=outerwear_tier
        )
    except Exception as e:
        logger.error(f"WeatherService: Failed to parse hourly forecast slice: {e}")
        return None


async def get_live_weather(
    latitude: float, 
    longitude: float,
    target_time_str: Optional[str] = None
) -> WeatherData:
    """
    Query the Open-Meteo API to fetch live weather details for a given latitude and longitude.
    Supports dynamic target time-of-day forecasts ('morning', 'afternoon', 'evening', 'night').
    
    Falls back to a standard default state (20°C, clear skies, 'light' outerwear) on timeouts or network errors.
    """
    # Check in-memory cache first
    cache_key = (round(latitude, 2), round(longitude, 2), target_time_str)
    now_ts = time.time()
    if cache_key in _WEATHER_CACHE:
        cached_ts, cached_data = _WEATHER_CACHE[cache_key]
        if now_ts - cached_ts < _CACHE_TTL_SECONDS:
            logger.info(f"WeatherService: Returning cached weather for {cache_key} (age: {int(now_ts - cached_ts)}s)")
            return cached_data

    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,apparent_temperature,precipitation,weather_code",
        "hourly": "temperature_2m,apparent_temperature,precipitation_probability,weather_code",
        "timezone": "auto"
    }

    try:
        logger.info(f"WeatherService: Fetching weather for lat: {latitude}, lon: {longitude}, target_time: {target_time_str}")
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            data = response.json()
            
            # 1. Try to extract hourly forecast if a target time window is requested
            if target_time_str and target_time_str in ("morning", "afternoon", "evening", "night"):
                forecast_weather = extract_forecast_for_time(data.get("hourly", {}), target_time_str)
                if forecast_weather:
                    logger.info(f"WeatherService: Successfully extracted forecast for {target_time_str} (Temp: {forecast_weather.temperature}°C)")
                    _WEATHER_CACHE[cache_key] = (now_ts, forecast_weather)
                    return forecast_weather

            # 2. Otherwise use the current weather
            current = data.get("current", {})
            temp = float(current.get("temperature_2m", 20.0))
            apparent_temp = float(current.get("apparent_temperature", 20.0))
            precipitation = float(current.get("precipitation", 0.0))
            weather_code = int(current.get("weather_code", 0))
            logger.info(f"WeatherService: Successfully retrieved current weather (Temp: {temp}°C)")
            
    except httpx.TimeoutException:
        logger.warning(f"WeatherService: Weather API request timed out. Using default fallback values.")
        temp = 20.0
        apparent_temp = 20.0
        precipitation = 0.0
        weather_code = 0
    except Exception as e:
        logger.warning(f"WeatherService: Weather API request failed ({e}). Falling back to default values.")
        # Safe fallback values (mild clear day, 20°C)
        temp = 20.0
        apparent_temp = 20.0
        precipitation = 0.0
        weather_code = 0

    is_rainy = (precipitation > 0.1) or (weather_code in RAIN_CODES)

    if is_rainy or apparent_temp < 12.0:
        outerwear_tier = "heavy"
    elif apparent_temp >= 24.0:
        outerwear_tier = "none"
    elif 18.0 <= apparent_temp < 24.0:
        outerwear_tier = "light"
    else:
        outerwear_tier = "medium"

    result_weather = WeatherData(
        temperature=temp,
        apparent_temperature=apparent_temp,
        precipitation=precipitation,
        weather_code=weather_code,
        is_rainy=is_rainy,
        outerwear_tier=outerwear_tier
    )
    _WEATHER_CACHE[cache_key] = (now_ts, result_weather)
    return result_weather
