from pydantic import BaseModel, Field
from typing import List

class ClothingAnalyzeResponse(BaseModel):
    image_url: str = Field(description="The Supabase Storage public URL of the processed clothing image.")
    name: str = Field(description="Descriptive title of the clothing item.")
    category: str = Field(description="Category of the clothing (tops, bottoms, etc.).")
    color_hex: str = Field(description="Hex color code for the dominant color.")
    season: str = Field(description="Suitable season.")
    style_tags: List[str] = Field(description="Relevant style tags.")
    embedding: List[float] = Field(description="512-dimensional CLIP embedding vector.")
