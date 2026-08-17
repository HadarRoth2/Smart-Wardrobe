from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from app.database import get_db
from app.api import clothes_crud
from app.routers.clothes import router as clothes_router

app = FastAPI(title="Smart Wardrobe API")

# Configure CORS to allow access from local Expo mobile clients
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers
app.include_router(clothes_crud.router, prefix="/api")
app.include_router(clothes_router, prefix="/api/clothes", tags=["Clothes"])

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

