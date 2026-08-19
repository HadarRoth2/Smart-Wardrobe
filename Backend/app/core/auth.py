from fastapi import HTTPException, status
from fastapi.security.utils import get_authorization_scheme_param
from starlette.requests import Request

async def get_current_user(request: Request) -> str:
    """
    FastAPI dependency that extracts and validates the Bearer JWT token from request headers.
    
    If headers are missing, empty, or not starting with 'bearer' (case-insensitive),
    raises an HTTP 401 Unauthorized exception.
    
    Returns:
        str: The raw JWT credentials token string.
    """
    authorization = request.headers.get("Authorization")
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    scheme, credentials = get_authorization_scheme_param(authorization)
    if scheme.lower() != "bearer" or not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    return credentials
