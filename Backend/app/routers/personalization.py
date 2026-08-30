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
    WearLogCreateRequest,
    WearLogResponse,
    BatchWearLogResponse,
)
from app.models import WearLog
from app.services.personalization_service import PersonalizationService
from sqlalchemy import select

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


@router.post("/wear-logs", response_model=BatchWearLogResponse, status_code=status.HTTP_201_CREATED)
async def log_item_or_outfit_wear(
    payload: WearLogCreateRequest,
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Logs clothing items or an outfit as worn, recording history for exponential decay recency penalties
    and triggering positive reinforcement in the user's style taste profile.
    """
    item_ids = []
    if payload.clothing_item_ids:
        item_ids = list(payload.clothing_item_ids)
    elif payload.clothing_item_id:
        item_ids = [payload.clothing_item_id]

    if not item_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Must provide either clothing_item_id or clothing_item_ids.",
        )

    try:
        created_logs = await service.record_wear_event(
            db=db,
            user_id=user_id,
            clothing_item_ids=item_ids,
            outfit_id=payload.outfit_id,
            style_category=payload.style_category,
            worn_at=payload.worn_at,
        )
        return BatchWearLogResponse(
            logged_items_count=len(created_logs),
            logs=created_logs,
        )
    except Exception as e:
        logger.error(f"Failed to record wear log: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to record wear log: {str(e)}",
        )


@router.get("/wear-logs", response_model=List[WearLogResponse])
async def get_recent_wear_logs(
    limit: int = 50,
    user_id: str = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Retrieves recent clothing wear history logs for the authenticated user.
    """
    stmt = (
        select(WearLog)
        .where(WearLog.user_id == UUID(user_id))
        .order_by(WearLog.worn_at.desc())
        .limit(limit)
    )
    res = await db.execute(stmt)
    return list(res.scalars().all())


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

