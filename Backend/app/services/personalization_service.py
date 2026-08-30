"""
Adaptive Personalization Service - Incremental EMA Style Centroid Updates.
Implements category cluster centroid tracking and interaction feedback processing.
"""

import logging
from datetime import datetime, timezone
from typing import List, Optional, Union
from uuid import UUID

import numpy as np
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import UserStyleProfile, InteractionHistory, ClothingItem

logger = logging.getLogger(__name__)

# Numerical epsilon for safe L2 normalization
EPSILON = 1e-12


def l2_normalize(vector: Union[List[float], np.ndarray]) -> np.ndarray:
    """
    Computes unit L2-normalized vector using numpy with numerical epsilon safeguard.
    """
    arr = np.asarray(vector, dtype=np.float32)
    norm = float(np.linalg.norm(arr))
    if norm < EPSILON:
        return arr
    return arr / norm


class PersonalizationService:
    """
    Engine for incremental online learning of user style preference profiles.
    Uses Exponential Moving Average (EMA) updates on 512-dimensional CLIP embeddings.
    """

    @staticmethod
    def _ensure_uuid(uid: Union[str, UUID]) -> UUID:
        return uid if isinstance(uid, UUID) else UUID(str(uid))

    @staticmethod
    def _normalize_category(category: Optional[str]) -> str:
        if not category or not category.strip():
            return "general"
        return category.strip().lower()

    async def update_user_style_centroid(
        self,
        db: AsyncSession,
        user_id: Union[str, UUID],
        style_category: str,
        item_embedding: Union[List[float], np.ndarray],
        alpha: float = 0.85,
    ) -> UserStyleProfile:
        """
        Incrementally updates the user's learned style centroid for a specific aesthetic category.

        Formula:
            v_new = alpha * v_old + (1 - alpha) * v_interaction
            v_new_norm = v_new / ||v_new||_2

        Cold Start:
            If no profile exists for (user_id, style_category), initializes a new centroid
            using the normalized input embedding with interaction_count = 1.
        """
        user_uuid = self._ensure_uuid(user_id)
        norm_category = self._normalize_category(style_category)
        v_interaction = l2_normalize(item_embedding)

        # 1. Check for existing category style profile
        stmt = select(UserStyleProfile).where(
            UserStyleProfile.user_id == user_uuid,
            UserStyleProfile.style_category == norm_category,
        )
        result = await db.execute(stmt)
        profile = result.scalars().first()

        now = datetime.now(timezone.utc)

        if profile is None or profile.centroid_embedding is None:
            # -------------------------------------------------------------
            # Cold Start Initialization
            # -------------------------------------------------------------
            logger.info(
                f"PersonalizationService: Cold start style profile for user '{user_uuid}', "
                f"category '{norm_category}'."
            )
            profile = UserStyleProfile(
                user_id=user_uuid,
                style_category=norm_category,
                centroid_embedding=v_interaction.tolist(),
                interaction_count=1,
                last_updated_at=now,
            )
            db.add(profile)
        else:
            # -------------------------------------------------------------
            # Existing Profile: Incremental EMA Update
            # -------------------------------------------------------------
            v_old = np.asarray(profile.centroid_embedding, dtype=np.float32)
            if v_old.shape[0] != v_interaction.shape[0]:
                raise ValueError(
                    f"Embedding dimension mismatch: stored={v_old.shape[0]}, new={v_interaction.shape[0]}"
                )

            # EMA step: v_new = alpha * v_old + (1 - alpha) * v_interaction
            v_new = (alpha * v_old) + ((1.0 - alpha) * v_interaction)
            v_new_norm = l2_normalize(v_new)

            profile.centroid_embedding = v_new_norm.tolist()
            profile.interaction_count = (profile.interaction_count or 0) + 1
            profile.last_updated_at = now

            logger.info(
                f"PersonalizationService: EMA updated centroid for user '{user_uuid}', "
                f"category '{norm_category}' (interactions={profile.interaction_count}, alpha={alpha})."
            )

        await db.commit()
        await db.refresh(profile)
        return profile

    async def process_outfit_interaction(
        self,
        db: AsyncSession,
        user_id: Union[str, UUID],
        interaction_type: str,
        style_category: Optional[str] = None,
        outfit_id: Optional[Union[str, UUID]] = None,
        clothing_item_id: Optional[Union[str, UUID]] = None,
        outfit_item_embeddings: Optional[List[List[float]]] = None,
        item_embedding: Optional[List[float]] = None,
        alpha: float = 0.85,
    ) -> InteractionHistory:
        """
        Logs user feedback into interaction_history and updates the user's taste centroid.
        For positive feedback ('like', 'save', 'wear', 'swap_in'):
        - Computes outfit mean vector or uses item vector to update style profile.
        """
        user_uuid = self._ensure_uuid(user_id)
        outfit_uuid = self._ensure_uuid(outfit_id) if outfit_id else None
        item_uuid = self._ensure_uuid(clothing_item_id) if clothing_item_id else None
        norm_category = self._normalize_category(style_category)
        clean_interaction_type = interaction_type.strip().lower()

        # 1. Resolve embedding to record / update
        target_embedding: Optional[List[float]] = None

        if item_embedding is not None and len(item_embedding) > 0:
            target_embedding = l2_normalize(item_embedding).tolist()
        elif outfit_item_embeddings and len(outfit_item_embeddings) > 0:
            # Mean embedding of all outfit items
            valid_vectors = [np.asarray(emb, dtype=np.float32) for emb in outfit_item_embeddings if emb]
            if valid_vectors:
                mean_vec = np.mean(valid_vectors, axis=0)
                target_embedding = l2_normalize(mean_vec).tolist()
        elif item_uuid is not None:
            # Look up clothing item embedding from DB if not provided in payload
            stmt = select(ClothingItem).where(ClothingItem.id == item_uuid)
            res = await db.execute(stmt)
            clothing_item = res.scalars().first()
            if clothing_item and clothing_item.embedding is not None:
                target_embedding = l2_normalize(clothing_item.embedding).tolist()

        # 2. Update category style centroid on positive feedback signals
        positive_interactions = {"like", "save", "wear", "swap_in"}
        if clean_interaction_type in positive_interactions and target_embedding is not None:
            try:
                await self.update_user_style_centroid(
                    db=db,
                    user_id=user_uuid,
                    style_category=norm_category,
                    item_embedding=target_embedding,
                    alpha=alpha,
                )
            except Exception as e:
                logger.warning(
                    f"Failed to update style centroid on interaction '{clean_interaction_type}': {str(e)}"
                )

        # 3. Create persistent interaction history entry
        interaction_record = InteractionHistory(
            user_id=user_uuid,
            outfit_id=outfit_uuid,
            clothing_item_id=item_uuid,
            interaction_type=clean_interaction_type,
            style_category=norm_category if norm_category != "general" else style_category,
            item_embedding=target_embedding,
            created_at=datetime.now(timezone.utc),
        )
        db.add(interaction_record)
        await db.commit()
        await db.refresh(interaction_record)

        return interaction_record

    async def get_user_style_profile(
        self,
        db: AsyncSession,
        user_id: Union[str, UUID],
        style_category: str,
    ) -> Optional[UserStyleProfile]:
        """
        Fetches the user's style profile for a given category.
        """
        user_uuid = self._ensure_uuid(user_id)
        norm_category = self._normalize_category(style_category)

        stmt = select(UserStyleProfile).where(
            UserStyleProfile.user_id == user_uuid,
            UserStyleProfile.style_category == norm_category,
        )
        result = await db.execute(stmt)
        return result.scalars().first()

    async def get_all_user_style_profiles(
        self,
        db: AsyncSession,
        user_id: Union[str, UUID],
    ) -> List[UserStyleProfile]:
        """
        Fetches all learned style profiles for a user across all categories.
        """
        user_uuid = self._ensure_uuid(user_id)
        stmt = (
            select(UserStyleProfile)
            .where(UserStyleProfile.user_id == user_uuid)
            .order_by(UserStyleProfile.interaction_count.desc())
        )
        result = await db.execute(stmt)
        return list(result.scalars().all())
