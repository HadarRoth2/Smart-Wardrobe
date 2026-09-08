import os
import jwt
from fastapi import HTTPException, status
from fastapi.security.utils import get_authorization_scheme_param
from starlette.requests import Request

SUPABASE_JWT_SECRET = os.getenv("SUPABASE_JWT_SECRET", "")
SUPABASE_URL = os.getenv("SUPABASE_URL", "")

# Initialize JWKS client if SUPABASE_URL is provided to verify ES256 asymmetric keys
jwks_client = None
if SUPABASE_URL:
    jwks_url = f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"
    jwks_client = jwt.PyJWKClient(jwks_url)

async def get_current_user(request: Request) -> str:
    """
    FastAPI dependency that extracts, decodes, and verifies the Bearer JWT token.
    Supports both ES256 (via Supabase JWKS public keys) and HS256 (via JWT Secret).
    
    If headers are missing, empty, or not starting with 'bearer' (case-insensitive),
    or if signature validation/decoding fails, raises a standardized structured 401 HTTPException.
    
    Returns:
        str: The decoded user ID (subject claim 'sub').
    """
    authorization = request.headers.get("Authorization")
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_HEADER", "message": "Authentication header is missing or malformed"},
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    scheme, credentials = get_authorization_scheme_param(authorization)
    if scheme.lower() != "bearer" or not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_HEADER", "message": "Authentication header is missing or malformed"},
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    try:
        # Detect token signing algorithm
        unverified_header = jwt.get_unverified_header(credentials)
        alg = unverified_header.get("alg", "HS256")
        
        if alg == "ES256":
            if not jwks_client:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail={"code": "CONFIG_ERROR", "message": "SUPABASE_URL environment variable is missing. Asymmetric ES256 validation failed."},
                )
            
            # Fetch the public key from the Supabase JWKS keyset
            signing_key = jwks_client.get_signing_key_from_jwt(credentials)
            payload = jwt.decode(
                credentials,
                signing_key.key,
                algorithms=["ES256"],
                options={"verify_aud": False}
            )
        else:
            # Fallback to symmetric HS256 using local secret
            payload = jwt.decode(
                credentials,
                SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                options={"verify_aud": False}
            )
            
        user_id: str = payload.get("sub")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail={"code": "INVALID_PAYLOAD", "message": "Token payload missing user identifier"},
                headers={"WWW-Authenticate": "Bearer"},
            )
        return user_id
        
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "TOKEN_EXPIRED", "message": "Authentication token has expired"},
            headers={"WWW-Authenticate": "Bearer"},
        )
    except (jwt.InvalidSignatureError, jwt.DecodeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_TOKEN", "message": "Token signature or format is invalid"},
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "AUTH_FAILED", "message": "Could not validate authentication credentials"},
            headers={"WWW-Authenticate": "Bearer"},
        )
    except Exception as err:
        print("JWT verification general error:", err)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "AUTH_FAILED", "message": "Could not validate authentication credentials"},
            headers={"WWW-Authenticate": "Bearer"},
        )


# ============================================================================
# Hardware API Key Authentication Dependency
# ============================================================================
from typing import Optional
from fastapi import Security
from fastapi.security import APIKeyHeader
from app.core.config import settings

hardware_api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)

async def verify_hardware_api_key(
    api_key: Optional[str] = Security(hardware_api_key_header),
) -> str:
    """
    Verifies that the incoming request contains a valid X-API-Key header
    matching the configured HARDWARE_API_KEY.
    """
    if not api_key or api_key != settings.HARDWARE_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing hardware API key",
        )
    return api_key

