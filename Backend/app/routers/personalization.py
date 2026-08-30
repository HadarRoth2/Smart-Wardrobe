"""
FastAPI Router for Adaptive Personalization and Style Centroids.
"""

import logging
from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.core.auth import get_current_user
from app.schemas.personalization import (
    InteractionCreateRequest,
    InteractionResponse,
    UserStyleProfileResponse,
)
from app.services.personalization_service import PersonalizationService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/personalization", tags=["Personalization & Style Profiles"])
service = PersonalizationService()


@router.post("/interactions", response_model=InteractionResponse, status_code=status.HTTP_201_CREATED)
async def record_interaction(
    payload: InteractionCreateRequest,
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Records a user interaction (like, dislike, save, wear, swap_in, swap_out)
    and incrementally updates the user's learned style centroid using Exponential Moving Average (EMA).
    """
    logger.info(
        f"Personalization Router: Recording interaction '{payload.interaction_type}' for user '{user_id}', "
        f"category='{payload.style_category}', outfit='{payload.outfit_id}', item='{payload.clothing_item_id}'"
    )

    try:
        interaction_record = await service.process_outfit_interaction(
            db=db,
            user_id=user_id,
            interaction_type=payload.interaction_type.value,
            style_category=payload.style_category,
            outfit_id=payload.outfit_id,
            clothing_item_id=payload.clothing_item_id,
            item_embedding=payload.item_embedding,
        )
        return interaction_record
    except Exception as e:
        logger.error(f"Failed to record user interaction: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process interaction: {str(e)}",
        )


@router.get("/profiles", response_model=List[UserStyleProfileResponse])
async def get_all_user_profiles(
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Retrieves all learned style aesthetic centroids and interaction stats for the authenticated user.
    """
    profiles = await service.get_all_user_style_profiles(db=db, user_id=user_id)
    return profiles


@router.get("/profiles/{style_category}", response_model=UserStyleProfileResponse)
async def get_category_style_profile(
    style_category: str,
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Retrieves the 512-d taste centroid and interaction count for a specific style category.
    """
    profile = await service.get_user_style_profile(
        db=db,
        user_id=user_id,
        style_category=style_category,
    )
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No style profile found for category '{style_category}'.",
        )
    return profile
