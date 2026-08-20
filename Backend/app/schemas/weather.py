from pydantic import BaseModel, Field

class WeatherData(BaseModel):
    """
    Pydantic schema representing structured live weather forecasts
    and outerwear tier classification.
    """
    temperature: float = Field(..., description="Current temperature in Celsius degrees")
    apparent_temperature: float = Field(..., description="Apparent temperature / heat index in Celsius degrees")
    precipitation: float = Field(..., description="Precipitation depth in mm")
    weather_code: int = Field(..., description="WMO weather interpretation code")
    is_rainy: bool = Field(..., description="Boolean indicating if it is rainy, drizzly, or stormy")
    outerwear_tier: str = Field(..., description="Recommended outerwear insulation tier: 'none', 'light', 'medium', 'heavy'")
