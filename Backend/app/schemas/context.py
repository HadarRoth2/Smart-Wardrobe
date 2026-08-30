from pydantic import BaseModel, Field, field_validator
from typing import List, Optional
from app.schemas.weather import WeatherData

class StylingContext(BaseModel):
    """
    Pydantic schema representing the extracted styling context and intent
    parsed from a user's natural language wardrobe recommendation prompt.
    """
    occasion: str = Field(
        ..., 
        description="Detected occasion or activity context (e.g. casual, work, date_night, wedding, party, workout, sports)"
    )
    style_vibe: List[str] = Field(
        ..., 
        description="Style tags or aesthetic vibes (e.g. elegant, sporty, boho, chic, minimalist, cozy, retro)"
    )
    formality_level: int = Field(
        ..., 
        ge=1, 
        le=5, 
        description="Formality rating scale from 1 (very casual/loungewear) to 5 (extremely formal/black tie)"
    )
    layer_constraints: str = Field(
        ..., 
        description="Layer requirement depending on weather or climate: 'single_layer', 'light_layer', or 'heavy_layer'"
    )
    preferred_colors: List[str] = Field(
        default=[], 
        description="Explicitly requested or style-fitting dominant colors to search for"
    )
    avoid_colors: List[str] = Field(
        default=[], 
        description="Explicitly requested or style-unsuitable colors to exclude/avoid"
    )
    extracted_summary_he: str = Field(
        ..., 
        description="A concise one-sentence Hebrew summary describing the user's styling intent"
    )
    target_time_of_day: Optional[str] = Field(
        default="current",
        description="Target time window of the day: 'morning', 'afternoon', 'evening', 'night', 'current'"
    )
    weather_source_applied: str = Field(
        default="default",
        description="Source of weather logic applied: 'user_explicit_override', 'gps_live_weather', 'gps_forecast_weather', 'default'"
    )
    inferred_temperature_feeling: str = Field(
        default="mild",
        description="Inferred or explicitly mentioned temperature feeling in the text: 'freezing', 'cold', 'mild', 'warm', 'hot'"
    )

    @field_validator("preferred_colors", "avoid_colors", mode="before")
    @classmethod
    def coerce_none_to_list(cls, v):
        if v is None:
            return []
        return v

class ParseContextRequest(BaseModel):
    """
    Request payload containing natural language query and optional coordinates.
    """
    prompt: str = Field(..., min_length=2, description="User free-text prompt in Hebrew or English")
    latitude: Optional[float] = Field(None, description="GPS Latitude coordinate")
    longitude: Optional[float] = Field(None, description="GPS Longitude coordinate")

class ParseContextResponse(BaseModel):
    """
    Response payload returning weather context, styling attributes, and request timestamp.
    """
    weather: Optional[WeatherData] = Field(None, description="Live weather conditions at coordinates, if provided")
    styling_context: StylingContext
    weather_display_note_he: Optional[str] = Field(None, description="Descriptive Hebrew label explaining the weather source logic applied")
    timestamp: str = Field(..., description="UTC ISO format timestamp of the request execution")
