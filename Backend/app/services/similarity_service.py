import logging
import numpy as np
from typing import List
from app.schemas.clothing import ClothingItemVectorRead
from app.schemas.recommendation import ScoredClothingItem

logger = logging.getLogger(__name__)

def compute_node_relevance_scores(
    query_embedding: List[float],
    items: List[ClothingItemVectorRead]
) -> List[ScoredClothingItem]:
    """
    Computes pairwise cosine similarities between a 1D query embedding (512,)
    and a 2D matrix of item embeddings (N, 512) using optimized numpy vectorized operations.
    
    Clamps similarity scores between 0.0 and 1.0, assigns them as S_node relevance scores,
    and returns items sorted in descending order of relevance.
    
    Args:
        query_embedding (List[float]): 512-dimensional query embedding vector.
        items (List[ClothingItemVectorRead]): List of wardrobe clothing items with their embeddings.
        
    Returns:
        List[ScoredClothingItem]: List of scored clothing items sorted by S_node descending.
    """
    # 1. Handle empty candidate item lists gracefully
    if not items:
        logger.info("SimilarityService: Received empty item list. Returning empty scored items.")
        return []

    logger.info(f"SimilarityService: Computing relevance scores for query vector and {len(items)} candidate items.")

    try:
        # 2. Convert query and items to high-performance numpy arrays
        q = np.array(query_embedding, dtype=np.float32)  # shape: (512,)
        M = np.array([item.embedding for item in items], dtype=np.float32)  # shape: (N, 512)

        # 3. Calculate norms for cosine similarity: S = (M . q) / (||M|| * ||q||)
        q_norm = np.linalg.norm(q)
        if q_norm == 0.0:
            logger.warning("SimilarityService: Query embedding norm is zero. All relevance scores set to 0.0.")
            scores = np.zeros(len(items), dtype=np.float32)
        else:
            # Row-wise L2 norm of the items matrix
            M_norms = np.linalg.norm(M, axis=1)  # shape: (N,)
            
            # Prevent division by zero if any item vector is empty/zero
            M_norms[M_norms == 0.0] = 1.0
            
            # Vectorized dot product: shape (N,)
            dot_products = np.dot(M, q)
            
            # Cosine similarity calculation: shape (N,)
            scores = dot_products / (q_norm * M_norms)

        # 4. Clamp similarity scores strictly between 0.0 and 1.0
        clamped_scores = np.clip(scores, 0.0, 1.0)

        # 5. Build ScoredClothingItem Pydantic models
        scored_items = []
        for idx, item in enumerate(items):
            scored_items.append(ScoredClothingItem(
                id=item.id,
                name=item.name,
                category=item.category,
                color_hex=item.color_hex,
                season=item.season,
                style_tags=item.style_tags,
                image_url=item.image_url,
                s_node=float(clamped_scores[idx])
            ))

        # 6. Sort items descending by s_node score
        scored_items.sort(key=lambda x: x.s_node, reverse=True)
        logger.info("SimilarityService: Vectorized cosine similarities computed and items sorted successfully.")
        return scored_items

    except Exception as e:
        logger.error(f"SimilarityService: Vectorized scoring failed: {e}", exc_info=True)
        raise ValueError(f"Cosine similarity relevance calculations failed: {e}") from e
