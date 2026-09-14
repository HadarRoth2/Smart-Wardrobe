import os
import ssl
from dotenv import load_dotenv
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import declarative_base
from supabase import create_client, Client

# Load environment variables from .env file (if present)
load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

if not DATABASE_URL:
    raise ValueError("DATABASE_URL environment variable is not set in backend/.env")
if not SUPABASE_URL:
    raise ValueError("SUPABASE_URL environment variable is not set in backend/.env")
if not SUPABASE_KEY:
    raise ValueError("SUPABASE_KEY environment variable is not set in backend/.env")

# SSL context for Supabase / PostgreSQL connection
ssl_context = ssl.create_default_context()
ssl_context.check_hostname = False
ssl_context.verify_mode = ssl.CERT_NONE

# Initialize async engine for PostgreSQL (Resilient connection pooling for Supabase)
engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    connect_args={
        "ssl": ssl_context,
        "timeout": 25,
        "command_timeout": 25,
        "statement_cache_size": 0,
        "prepared_statement_cache_size": 0,
    },
    pool_size=10,
    max_overflow=20,
    pool_timeout=25,
    pool_pre_ping=True,
    pool_recycle=300,
)

# Create an async session class for database transactions
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

# Declarative base class for models
Base = declarative_base()

# Initialize Supabase client
supabase_client: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Dependency to get db session in FastAPI routes
async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()
