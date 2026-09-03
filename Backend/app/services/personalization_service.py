"""
Adaptive Personalization Service - Incremental EMA Style Centroid Updates & Negative Penalties.
Implements category cluster centroid tracking, positive feedback learning, and negative feature subtraction.
"""

import logging
from datetime import datetime, timezone
from typing import List, Optional, Union, Tuple, Dict
from uuid import UUID

import numpy as np
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import UserStyleProfile, InteractionHistory, ClothingItem, WearLog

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
    Supports:
    - Positive reinforcement (EMA centroid shifting)
    - Negative feature penalty (Dislike / Swap-Out vector subtraction)
    - Context-aware category isolation
    """

    @staticmethod
    def _ensure_uuid(uid: Union[str, UUID]) -> UUID:
        return uid if isinstance(uid, UUID) else UUID(str(uid))

    @staticmethod
    def _normalize_category(category: Optional[str]) -> Optional[str]:
        if not category or not category.strip():
            return None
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
        norm_category = self._normalize_category(style_category) or "general"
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

    async def apply_negative_feedback(
        self,
        db: AsyncSession,
        user_id: Union[str, UUID],
        disliked_embedding: Union[List[float], np.ndarray],
        style_category: Optional[str] = None,
        beta: float = 0.10,
    ) -> Optional[UserStyleProfile]:
        """
        Applies a negative feedback penalty by subtracting disliked feature components
        from the targeted style centroid:
            v_new = v_old - beta * v_disliked
            v_new_norm = v_new / ||v_new||_2

        Category Resolution:
            - If style_category is explicitly specified, penalizes that specific category cluster.
            - If style_category is None, dynamically finds the user's nearest active centroid
              using maximum Cosine Similarity.
            - Cold Start Protection: If no prior profile exists for the resolved category,
              returns None without creating a negative-only cluster.
        """
        user_uuid = self._ensure_uuid(user_id)
        v_disliked = l2_normalize(disliked_embedding)
        norm_category = self._normalize_category(style_category)

        target_profile: Optional[UserStyleProfile] = None

        if norm_category is not None:
            # Explicit category provided
            target_profile = await self.get_user_style_profile(db=db, user_id=user_uuid, style_category=norm_category)
        else:
            # Dynamic resolution: find nearest active centroid cluster
            all_profiles = await self.get_all_user_style_profiles(db=db, user_id=user_uuid)
            valid_profiles = [p for p in all_profiles if p.centroid_embedding is not None and len(p.centroid_embedding) > 0]

            if not valid_profiles:
                logger.info(
                    f"PersonalizationService: Cold start negative feedback for user '{user_uuid}'. "
                    f"No active centroids exist to penalize."
                )
                return None

            best_sim = -1e9
            for p in valid_profiles:
                v_centroid = np.asarray(p.centroid_embedding, dtype=np.float32)
                # Centroids and v_disliked are L2 unit vectors; dot product equals cosine similarity
                sim = float(np.dot(v_disliked, v_centroid))
                if sim > best_sim:
                    best_sim = sim
                    target_profile = p

        # Cold Start check
        if target_profile is None or target_profile.centroid_embedding is None:
            logger.info(
                f"PersonalizationService: Target profile '{norm_category}' has no prior centroid. "
                f"Negative penalty skipped for user '{user_uuid}'."
            )
            return None

        # Apply Vector Subtraction: v_new = v_old - beta * v_disliked
        v_old = np.asarray(target_profile.centroid_embedding, dtype=np.float32)
        v_new = v_old - (beta * v_disliked)
        v_new_norm = l2_normalize(v_new)

        target_profile.centroid_embedding = v_new_norm.tolist()
        target_profile.last_updated_at = datetime.now(timezone.utc)

        await db.commit()
        await db.refresh(target_profile)

        logger.info(
            f"PersonalizationService: Subtracted negative features (beta={beta}) from category "
            f"'{target_profile.style_category}' for user '{user_uuid}'."
        )
        return target_profile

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
        beta: float = 0.10,
    ) -> InteractionHistory:
        """
        Logs user feedback into interaction_history and updates the user's taste centroid.
        - Positive feedback ('like', 'save', 'wear', 'swap_in') -> EMA centroid shift
        - Negative feedback ('dislike', 'swap_out') -> Negative feature subtraction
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

        # 2. Route feedback to positive or negative algorithm
        positive_interactions = {"like", "save", "wear", "swap_in"}
        negative_interactions = {"dislike", "swap_out"}

        if clean_interaction_type in positive_interactions and target_embedding is not None:
            try:
                await self.update_user_style_centroid(
                    db=db,
                    user_id=user_uuid,
                    style_category=norm_category or "general",
                    item_embedding=target_embedding,
                    alpha=alpha,
                )
            except Exception as e:
                logger.warning(
                    f"Failed to update style centroid on positive interaction '{clean_interaction_type}': {str(e)}"
                )
        elif clean_interaction_type in negative_interactions and target_embedding is not None:
            try:
                await self.apply_negative_feedback(
                    db=db,
                    user_id=user_uuid,
                    disliked_embedding=target_embedding,
                    style_category=norm_category,
                    beta=beta,
                )
            except Exception as e:
                logger.warning(
                    f"Failed to apply negative feedback penalty on interaction '{clean_interaction_type}': {str(e)}"
                )

        # 3. Create persistent interaction history entry
        interaction_record = InteractionHistory(
            user_id=user_uuid,
            outfit_id=outfit_uuid,
            clothing_item_id=item_uuid,
            interaction_type=clean_interaction_type,
            style_category=norm_category,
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
        norm_category = self._normalize_category(style_category) or "general"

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

    async def calculate_outfit_style_score(
        self,
        db: AsyncSession,
        user_id: Union[str, UUID],
        style_category: Optional[str],
        item_embeddings: List[Union[List[float], np.ndarray]],
    ) -> Tuple[float, float]:
        """
        Calculates the contextual style alignment score (S_style) and effective weight (w_style).
        
        Formula:
            S_style = (1 / M) * sum_m ( (dot(v_m, v_style) + 1.0) / 2.0 )
            clamped to [0.0, 1.0].
            
        Returns:
            Tuple[float, float]: (s_style, effective_w_style)
            - Warm state (profile exists): (s_style in [0.0, 1.0], 0.20)
            - Cold start (no profile): (0.0, 0.0)
        """
        if not item_embeddings:
            return 0.0, 0.0

        user_uuid = self._ensure_uuid(user_id)
        norm_category = self._normalize_category(style_category)
        
        target_profile: Optional[UserStyleProfile] = None
        if norm_category is not None:
            target_profile = await self.get_user_style_profile(db=db, user_id=user_uuid, style_category=norm_category)
        else:
            all_profiles = await self.get_all_user_style_profiles(db=db, user_id=user_uuid)
            valid_profiles = [p for p in all_profiles if p.centroid_embedding is not None and len(p.centroid_embedding) > 0]
            if valid_profiles:
                target_profile = valid_profiles[0]

        if target_profile is None or target_profile.centroid_embedding is None or len(target_profile.centroid_embedding) == 0:
            return 0.0, 0.0

        v_style = l2_normalize(target_profile.centroid_embedding)
        sim_scores = []
        for emb in item_embeddings:
            if emb is not None and len(emb) > 0:
                v_m = l2_normalize(emb)
                dot = float(np.dot(v_m, v_style))
                # Scale from [-1.0, 1.0] to [0.0, 1.0]
                scaled_sim = max(0.0, min(1.0, (dot + 1.0) / 2.0))
                sim_scores.append(scaled_sim)

        if not sim_scores:
            return 0.0, 0.0

        s_style = float(np.mean(sim_scores))
        return s_style, 0.20

    async def calculate_recency_penalty(
        self,
        db: AsyncSession,
        user_id: Union[str, UUID],
        item_ids: List[Union[str, UUID]],
        lambda_decay: float = 3.0,
    ) -> Dict[str, float]:
        """
        Calculates exponential decay wear recency penalties for clothing items.

        Formula:
            delta_t = (now - worn_at) / 86400.0  (in days)
            P_recency = clip(1.0 - exp(-delta_t / lambda_decay), 0.05, 1.0)
            Unworn items: P_recency = 1.0

        Args:
            db: Active AsyncSession
            user_id: Target user UUID
            item_ids: List of clothing item UUIDs to evaluate
            lambda_decay: Decay half-life parameter in days (default 3.0)

        Returns:
            Dict[str, float]: Mapping of item_id -> recency penalty multiplier [0.05, 1.0]
        """
        if not item_ids:
            return {}

        user_uuid = self._ensure_uuid(user_id)
        item_uuids = [self._ensure_uuid(i) for i in item_ids if i]

        if not item_uuids:
            return {}

        # 1. Fetch most recent worn_at timestamp per item
        stmt = (
            select(WearLog.clothing_item_id, func.max(WearLog.worn_at).label("last_worn"))
            .where(
                WearLog.user_id == user_uuid,
                WearLog.clothing_item_id.in_(item_uuids),
            )
            .group_by(WearLog.clothing_item_id)
        )
        res = await db.execute(stmt)
        last_worn_map: Dict[str, datetime] = {str(row[0]): row[1] for row in res.all()}

        now = datetime.now(timezone.utc)
        penalties: Dict[str, float] = {}

        for item_uuid in item_uuids:
            uid_str = str(item_uuid)
            if uid_str not in last_worn_map or last_worn_map[uid_str] is None:
                # Unworn item: no penalty
                penalties[uid_str] = 1.0
            else:
                worn_at = last_worn_map[uid_str]
                if worn_at.tzinfo is None:
                    worn_at = worn_at.replace(tzinfo=timezone.utc)

                delta_seconds = (now - worn_at).total_seconds()
                # Clock skew protection (worn_at in future -> delta_days = 0)
                delta_days = max(0.0, delta_seconds / 86400.0)

                # Exponential decay penalty
                p = 1.0 - np.exp(-delta_days / lambda_decay)
                penalties[uid_str] = float(np.clip(p, 0.05, 1.0))

        return penalties

    async def record_wear_event(
        self,
        db: AsyncSession,
        user_id: Union[str, UUID],
        clothing_item_ids: List[Union[str, UUID]],
        outfit_id: Optional[Union[str, UUID]] = None,
        style_category: Optional[str] = None,
        worn_at: Optional[datetime] = None,
        alpha: float = 0.85,
    ) -> List[WearLog]:
        """
        Records item/outfit wear history into wear_logs and triggers positive EMA style learning.
        """
        user_uuid = self._ensure_uuid(user_id)
        outfit_uuid = self._ensure_uuid(outfit_id) if outfit_id else None
        item_uuids = [self._ensure_uuid(i) for i in clothing_item_ids if i]
        timestamp = worn_at or datetime.now(timezone.utc)

        created_logs: List[WearLog] = []
        for item_uuid in item_uuids:
            log = WearLog(
                user_id=user_uuid,
                clothing_item_id=item_uuid,
                outfit_id=outfit_uuid,
                worn_at=timestamp,
            )
            db.add(log)
            created_logs.append(log)

        # Trigger positive reinforcement for worn items
        try:
            # Query item embeddings for the worn items
            stmt = select(ClothingItem).where(ClothingItem.id.in_(item_uuids))
            res = await db.execute(stmt)
            clothing_items = list(res.scalars().all())
            item_embeddings = [it.embedding for it in clothing_items if it.embedding is not None]

            await self.process_outfit_interaction(
                db=db,
                user_id=user_uuid,
                interaction_type="wear",
                style_category=style_category,
                outfit_id=outfit_uuid,
                clothing_item_id=item_uuids[0] if len(item_uuids) == 1 else None,
                outfit_item_embeddings=item_embeddings if len(item_embeddings) > 1 else None,
                item_embedding=item_embeddings[0] if len(item_embeddings) == 1 else None,
                alpha=alpha,
            )
        except Exception as e:
            logger.warning(f"Failed to record wear interaction feedback: {str(e)}")
            await db.rollback()
            for log in created_logs:
                db.add(log)

        await db.commit()
        for log in created_logs:
            await db.refresh(log)

        return created_logs


