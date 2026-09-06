import uuid
import logging
from typing import List, Optional
import numpy as np
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_, text
from app.models import CandidateCatalogItem, ClothingItem

logger = logging.getLogger(__name__)


class CandidateRetrievalService:
    """
    Service handling candidate catalog item retrieval and vector deduplication
    for Epic 3: Wardrobe Gap Analysis & Smart Shopping Recommendations.
    """

    @staticmethod
    async def get_user_closet_embeddings(
        db: AsyncSession,
        user_id: str | uuid.UUID,
    ) -> List[List[float]]:
        """
        Retrieves normalized 512-dim vector embeddings of all active items in the user's closet.
        """
        user_uuid = uuid.UUID(str(user_id)) if isinstance(user_id, str) else user_id

        stmt = select(ClothingItem.embedding).where(
            ClothingItem.user_id == user_uuid,
            ClothingItem.is_in_closet == True,
            ClothingItem.embedding.isnot(None),
        )
        result = await db.execute(stmt)
        raw_embeddings = result.scalars().all()

        embeddings: List[List[float]] = []
        for emb in raw_embeddings:
            if emb is not None:
                # Coerce pgvector/list types to standard python list of floats
                emb_list = [float(x) for x in list(emb)]
                if len(emb_list) == 512:
                    embeddings.append(emb_list)

        logger.info(f"Retrieved {len(embeddings)} closet embeddings for user {user_uuid}")
        return embeddings

    @staticmethod
    def deduplicate_candidates_in_memory(
        candidates: List[CandidateCatalogItem],
        closet_embeddings: List[List[float]],
        threshold: float = 0.85,
    ) -> List[CandidateCatalogItem]:
        """
        Vectorized in-memory cosine similarity deduplication using NumPy.
        Excludes any candidate whose cosine similarity with ANY closet item exceeds `threshold`.
        
        Since CLIP embeddings are L2-normalized unit vectors,
        Cosine Similarity = dot(candidate_vec, closet_vec).
        """
        if not candidates or not closet_embeddings:
            return candidates

        try:
            # Candidate vectors matrix (N, 512)
            cand_vecs = []
            valid_candidates = []
            for c in candidates:
                if c.clip_embedding is not None:
                    vec = np.array(list(c.clip_embedding), dtype=np.float32)
                    norm = np.linalg.norm(vec)
                    if norm > 0:
                        cand_vecs.append(vec / norm)
                        valid_candidates.append(c)

            if not cand_vecs:
                return candidates

            C = np.vstack(cand_vecs)  # Shape (N, 512)

            # Closet vectors matrix (M, 512)
            closet_vecs = []
            for emb in closet_embeddings:
                vec = np.array(emb, dtype=np.float32)
                norm = np.linalg.norm(vec)
                if norm > 0:
                    closet_vecs.append(vec / norm)

            if not closet_vecs:
                return candidates

            U = np.vstack(closet_vecs)  # Shape (M, 512)

            # Dot product similarity matrix: shape (N, M)
            similarity_matrix = np.dot(C, U.T)

            # For each candidate, find maximum similarity against any owned closet item
            max_sim_per_candidate = np.max(similarity_matrix, axis=1)

            eligible_candidates = []
            for i, sim in enumerate(max_sim_per_candidate):
                if sim <= threshold:
                    eligible_candidates.append(valid_candidates[i])
                else:
                    logger.debug(
                        f"Deduplication: Excluded candidate '{valid_candidates[i].name}' (max similarity {sim:.4f} > {threshold})"
                    )

            logger.info(
                f"Deduplication complete: {len(eligible_candidates)}/{len(candidates)} candidates retained (threshold={threshold})"
            )
            return eligible_candidates

        except Exception as e:
            logger.error(f"Error during in-memory vector deduplication: {str(e)}", exc_info=True)
            return candidates

    @classmethod
    async def get_filtered_candidates(
        cls,
        db: AsyncSession,
        user_id: str | uuid.UUID,
        target_gender: str,
        target_season: str,
        similarity_threshold: float = 0.85,
        master_categories: Optional[List[str]] = None,
        is_neutral_anchor_only: Optional[bool] = None,
        limit: Optional[int] = None,
    ) -> List[CandidateCatalogItem]:
        """
        Retrieves candidate catalog items that satisfy:
        1. Hard metadata criteria (target audience matching gender/unisex, and seasonality).
        2. Vector-based deduplication against the user's active closet items (Cosine Similarity <= similarity_threshold).

        Args:
            db (AsyncSession): SQLAlchemy async database session.
            user_id (str | UUID): Unique identifier of the target user.
            target_gender (str): Target demographic gender ('women', 'men', 'unisex').
            target_season (str): Active seasonal context ('spring', 'summer', 'fall', 'winter', 'all_season').
            similarity_threshold (float): Upper cosine similarity limit for duplicates (default: 0.85, distance < 0.15).
            master_categories (Optional[List[str]]): Optional category filter list.
            is_neutral_anchor_only (Optional[bool]): Optional flag for foundational wardrobe staples.
            limit (Optional[int]): Maximum number of candidates to return.

        Returns:
            List[CandidateCatalogItem]: Deduplicated list of eligible candidate catalog items.
        """
        gender_val = target_gender.lower().strip()
        season_val = target_season.lower().strip()

        # 1. Hard SQL Query Filters
        stmt = select(CandidateCatalogItem)

        # Audience matching: exact gender or unisex
        stmt = stmt.where(
            CandidateCatalogItem.target_audience.in_([gender_val, "unisex"])
        )

        # Seasonality matching
        if season_val not in ["all", "all_season"]:
            stmt = stmt.where(
                or_(
                    CandidateCatalogItem.seasonality.any(season_val),
                    CandidateCatalogItem.seasonality.any("all_season"),
                    CandidateCatalogItem.seasonality.any("all"),
                )
            )

        # Optional category filters
        if master_categories:
            lower_cats = [c.lower().strip() for c in master_categories]
            stmt = stmt.where(CandidateCatalogItem.master_category.in_(lower_cats))

        # Optional neutral anchor filter
        if is_neutral_anchor_only is True:
            stmt = stmt.where(CandidateCatalogItem.is_neutral_anchor == True)

        stmt = stmt.order_by(CandidateCatalogItem.created_at.desc())
        result = await db.execute(stmt)
        candidates = list(result.scalars().all())

        logger.info(
            f"Candidate Retrieval: {len(candidates)} candidates match hard filters (gender='{gender_val}', season='{season_val}')"
        )

        if not candidates:
            return []

        # 2. Fetch User's Owned Closet Embeddings
        closet_embeddings = await cls.get_user_closet_embeddings(db, user_id)

        # 3. Apply Vector Deduplication (Cosine Similarity <= threshold)
        deduplicated = cls.deduplicate_candidates_in_memory(
            candidates=candidates,
            closet_embeddings=closet_embeddings,
            threshold=similarity_threshold,
        )

        if limit is not None and limit > 0:
            return deduplicated[:limit]
        return deduplicated

    @classmethod
    async def get_eligible_candidates(
        cls,
        db: AsyncSession,
        user_id: str | uuid.UUID,
        target_gender: str = "women",
        current_season: str = "all_season",
        master_categories: Optional[List[str]] = None,
        is_neutral_anchor_only: Optional[bool] = None,
        dedup_threshold: float = 0.85,
        limit: int = 50,
    ) -> List[CandidateCatalogItem]:
        """
        Alias for get_filtered_candidates to maintain backwards compatibility.
        """
        return await cls.get_filtered_candidates(
            db=db,
            user_id=user_id,
            target_gender=target_gender,
            target_season=current_season,
            similarity_threshold=dedup_threshold,
            master_categories=master_categories,
            is_neutral_anchor_only=is_neutral_anchor_only,
            limit=limit,
        )

