from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field


class Settings(BaseSettings):
    """
    Central application settings loaded from environment variables and Backend/.env file.
    """
    PROJECT_NAME: str = "Smart Wardrobe API"
    VERSION: str = "1.0.0"

    # Supabase & PostgreSQL Database configuration
    DATABASE_URL: str = Field(default="", description="Async PostgreSQL connection URI")
    SUPABASE_URL: str = Field(default="", description="Supabase project URL")
    SUPABASE_KEY: str = Field(default="", description="Supabase anon or service role API key")
    SUPABASE_JWT_SECRET: str = Field(default="", description="Supabase JWT secret for symmetric token decoding")

    # AI & Service keys
    GEMINI_API_KEY: str = Field(default="", description="Google Gemini API key for outfit styling & vision")

    # Hardware ESP32 & NFC API Key Authentication
    HARDWARE_API_KEY: str = Field(
        default="smart-wardrobe-hardware-key-secret",
        description="Shared secret API key for ESP32 hardware authentication (X-API-Key header)",
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
