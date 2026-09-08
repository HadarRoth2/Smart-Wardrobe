import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

class Settings:
    PROJECT_NAME: str = "Smart Wardrobe API"
    VERSION: str = "1.0.0"
    
    # Supabase & Database configuration
    DATABASE_URL: str = os.getenv("DATABASE_URL", "")
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
    SUPABASE_KEY: str = os.getenv("SUPABASE_KEY", "")
    SUPABASE_JWT_SECRET: str = os.getenv("SUPABASE_JWT_SECRET", "")
    
    # AI & Service keys
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    
    # Hardware ESP32 & NFC API Key Authentication
    HARDWARE_API_KEY: str = os.getenv("HARDWARE_API_KEY", "smart-wardrobe-hardware-key-secret")

settings = Settings()
