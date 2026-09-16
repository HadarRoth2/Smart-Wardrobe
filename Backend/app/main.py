from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from app.database import get_db, engine, Base
from app.api import clothes_crud
from app.routers.clothes import router as clothes_router
from app.routers.recommendations import router as recommendations_router
from app.routers.personalization import router as personalization_router
from app.routers.hardware import router as hardware_router
from app.routers.wardrobe import router as wardrobe_router
# Import models to ensure they are registered in Base.metadata for table creation
from app.models import (
    User,
    ClothingItem,
    FavoriteOutfit,
    UserStyleProfile,
    InteractionHistory,
    WearLog,
)
from app.core.auth import get_current_user


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Enable pgvector extension and create tables if they do not exist
    async with engine.begin() as conn:
        await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
        await conn.run_sync(Base.metadata.create_all)
        await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS gender VARCHAR DEFAULT 'women';"))
        
    # Preload CLIP model during startup to optimize first-request latency
    try:
        import logging
        from app.services.ai_service import get_clip_model
        from app.ml.compatibility_model import get_compatibility_model
        import asyncio
        startup_logger = logging.getLogger("app.main")
        startup_logger.info("[STARTUP] Preloading CLIP model 'clip-ViT-B-32'...")
        await asyncio.to_thread(get_clip_model)
        startup_logger.info("[STARTUP] CLIP model preloaded successfully.")

        startup_logger.info("[STARTUP] Preloading Compatibility Scorer model...")
        compat_model = await asyncio.to_thread(get_compatibility_model)
        startup_logger.info("[STARTUP] Compatibility Scorer model preloaded successfully.")

        # Warm-up inference on dummy input for zero-latency first request
        import torch
        with torch.no_grad():
            dummy_vec_a = torch.zeros((1, 512), dtype=torch.float32)
            dummy_vec_b = torch.zeros((1, 512), dtype=torch.float32)
            _ = compat_model(dummy_vec_a, dummy_vec_b)
        startup_logger.info("[STARTUP] Compatibility Scorer model warmed up successfully.")
    except Exception as e:
        import logging
        startup_logger = logging.getLogger("app.main")
        startup_logger.error(f"[STARTUP] Failed to preload models during startup: {e}")
        
    yield

app = FastAPI(title="Smart Wardrobe API", lifespan=lifespan)

# Configure CORS to allow access from local Expo mobile clients
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

import os
from fastapi.staticfiles import StaticFiles

# Ensure static directories exist
os.makedirs("static/catalog", exist_ok=True)
os.makedirs("static/uploads", exist_ok=True)
app.mount("/static", StaticFiles(directory="static"), name="static")


app.include_router(clothes_crud.router, prefix="/api")
app.include_router(clothes_crud.clothing_router, prefix="/api")
app.include_router(clothes_router, prefix="/api/clothes", tags=["Clothes"])
app.include_router(recommendations_router, prefix="/api")
app.include_router(personalization_router, prefix="/api")
app.include_router(hardware_router, prefix="/api")
app.include_router(wardrobe_router, prefix="/api")

@app.get("/")
async def root():
    return {
        "message": "Welcome to the Smart Wardrobe API!",
        "status": "online"
    }

@app.get("/health-db")
async def health_db(db: AsyncSession = Depends(get_db)):
    """
    Health check route to verify database connectivity.
    Executes a simple query to ensure we can connect to the Supabase database.
    """
    try:
        # Run a simple query to get current database time
        result = await db.execute(text("SELECT NOW();"))
        db_time = result.scalar()
        return {
            "status": "healthy",
            "database_time": db_time
        }
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database connection check failed: {str(e)}"
        )


@app.get("/api/auth/me")
async def verify_auth(user_id: str = Depends(get_current_user)):
    """
    Protected test route to verify signature decoding and subject claim extraction.
    """
    return {
        "status": "authenticated",
        "user_id": user_id
    }

