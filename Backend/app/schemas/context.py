from pydantic import BaseModel, Field, field_validator
from typing import List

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

    @field_validator("preferred_colors", "avoid_colors", mode="before")
    @classmethod
    def coerce_none_to_list(cls, v):
        if v is None:
            return []
        return v
