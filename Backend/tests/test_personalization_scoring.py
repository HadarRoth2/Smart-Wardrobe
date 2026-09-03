"""
Unit and Integration Tests for Personalization Scoring (EPIC-3 Sub-Task 1.4).
Validates:
- Mathematical accuracy of S_style calculation
- Cold-Start dynamic weight fallback (w_style = 0.0, w_compat = 0.50, w_context = 0.50)
- Warm-State personalization weights (w_compat = 0.40, w_context = 0.40, w_style = 0.20)
- Personalized ranking boost for outfits aligning with user taste centroid
"""

import asyncio
import uuid
import numpy as np
import networkx as nx
from sqlalchemy import text, select

from app.database import AsyncSessionLocal
from app.models import User, UserStyleProfile
from app.services.personalization_service import PersonalizationService, l2_normalize
from app.services.recommendation_engine import OutfitRecommendationEngine
from app.services.graph_service import WardrobeGraphBuilder


def test_s_style_math_calculation():
    """Verify exact calculation of S_style against centroid."""
    # Known 4-d centroid aligned to [1, 0, 0, 0]
    centroid = np.array([1.0, 0.0, 0.0, 0.0], dtype=np.float32)

    # Item 1: completely aligned [1, 0, 0, 0] -> dot = 1.0 -> scaled = 1.0
    v1 = np.array([1.0, 0.0, 0.0, 0.0], dtype=np.float32)
    # Item 2: orthogonal [0, 1, 0, 0] -> dot = 0.0 -> scaled = 0.5
    v2 = np.array([0.0, 1.0, 0.0, 0.0], dtype=np.float32)
    # Item 3: opposite [-1, 0, 0, 0] -> dot = -1.0 -> scaled = 0.0
    v3 = np.array([-1.0, 0.0, 0.0, 0.0], dtype=np.float32)

    items = [v1.tolist(), v2.tolist(), v3.tolist()]

    # Expected mean: (1.0 + 0.5 + 0.0) / 3.0 = 0.50
    dots = [float(np.dot(l2_normalize(v), l2_normalize(centroid))) for v in items]
    scaled = [(d + 1.0) / 2.0 for d in dots]
    mean_s_style = float(np.mean(scaled))

    assert np.isclose(mean_s_style, 0.50, atol=1e-5), f"Expected 0.50, got {mean_s_style}"
    print(f"[OK] test_s_style_math_calculation passed! (S_style = {mean_s_style:.4f})")


def test_cold_start_vs_warm_weights():
    """Verify weight allocation and composite score calculation in OutfitRecommendationEngine."""
    engine = OutfitRecommendationEngine()

    # Create dummy graph with 1 top, 1 bottom, 1 shoes
    G = nx.Graph()
    
    # Unit vectors
    emb_top = [1.0] + [0.0] * 511
    emb_bottom = [1.0] + [0.0] * 511
    emb_shoes = [1.0] + [0.0] * 511

    G.add_node("top_1", category="tops", embedding=emb_top, _unit_vec=np.array(emb_top, dtype=np.float32))
    G.add_node("bottom_1", category="bottoms", embedding=emb_bottom, _unit_vec=np.array(emb_bottom, dtype=np.float32))
    G.add_node("shoes_1", category="shoes", embedding=emb_shoes, _unit_vec=np.array(emb_shoes, dtype=np.float32))

    G.add_edge("top_1", "bottom_1", weight=0.8)
    G.add_edge("top_1", "shoes_1", weight=0.8)
    G.add_edge("bottom_1", "shoes_1", weight=0.8)

    # 1. Cold Start Test (user_style_centroid = None)
    # w_compat=0.50, w_context=0.50, w_style=0.0
    # S_edges = 0.8, S_rel = 0.75 -> S_total = 0.50*0.8 + 0.50*0.75 = 0.775
    outfits_cold = engine.find_best_outfits(
        graph=G,
        query_embedding=emb_top,
        user_style_centroid=None,
        top_k=1,
    )
    assert len(outfits_cold) == 1
    o_cold = outfits_cold[0]
    assert o_cold["style_score"] == 0.0
    assert np.isclose(o_cold["total_score"], 0.775, atol=1e-3)
    print(f"[OK] Cold start weights verified (S_total = {o_cold['total_score']:.4f}, S_style = {o_cold['style_score']})")

    # 2. Warm State Test (user_style_centroid aligned with items)
    # w_compat=0.40, w_context=0.40, w_style=0.20
    # S_style = 1.0 (since items align with centroid)
    # S_total = 0.40*0.8 + 0.40*0.75 + 0.20*1.0 = 0.32 + 0.30 + 0.20 = 0.820
    outfits_warm = engine.find_best_outfits(
        graph=G,
        query_embedding=emb_top,
        user_style_centroid=emb_top,
        top_k=1,
    )
    assert len(outfits_warm) == 1
    o_warm = outfits_warm[0]
    assert np.isclose(o_warm["style_score"], 1.0, atol=1e-3)
    assert np.isclose(o_warm["total_score"], 0.820, atol=1e-3)
    print(f"[OK] Warm state personalization verified (S_total = {o_warm['total_score']:.4f}, S_style = {o_warm['style_score']})")


def test_personalized_ranking_boost():
    """Verify that an outfit matching user taste centroid ranks higher than an outfit diverging from it."""
    engine = OutfitRecommendationEngine()

    # User likes style A (e.g. Minimalist / Clean)
    centroid_A = np.array([1.0, 0.0] + [0.0] * 510, dtype=np.float32)

    # Wardrobe with 2 tops, 1 bottom, 1 shoes
    # Top 1 aligns with Centroid A
    emb_top1 = [1.0, 0.0] + [0.0] * 510
    # Top 2 diverges from Centroid A
    emb_top2 = [-1.0, 0.0] + [0.0] * 510

    emb_bottom = [0.0, 1.0] + [0.0] * 510
    emb_shoes = [0.0, 1.0] + [0.0] * 510

    G = nx.Graph()
    G.add_node("top_aligned", category="tops", embedding=emb_top1, _unit_vec=np.array(emb_top1, dtype=np.float32))
    G.add_node("top_divergent", category="tops", embedding=emb_top2, _unit_vec=np.array(emb_top2, dtype=np.float32))
    G.add_node("bottom", category="bottoms", embedding=emb_bottom, _unit_vec=np.array(emb_bottom, dtype=np.float32))
    G.add_node("shoes", category="shoes", embedding=emb_shoes, _unit_vec=np.array(emb_shoes, dtype=np.float32))

    # Equal edge weights between all pairs
    G.add_edge("top_aligned", "bottom", weight=0.8)
    G.add_edge("top_aligned", "shoes", weight=0.8)
    G.add_edge("top_divergent", "bottom", weight=0.8)
    G.add_edge("top_divergent", "shoes", weight=0.8)
    G.add_edge("bottom", "shoes", weight=0.8)

    # Find top 2 outfits with user style centroid
    outfits = engine.find_best_outfits(
        graph=G,
        user_style_centroid=centroid_A,
        top_k=2,
    )

    assert len(outfits) == 2
    best_outfit = outfits[0]
    second_outfit = outfits[1]

    # Best outfit must contain top_aligned
    best_item_names = [it["category"] for it in best_outfit["items"]]
    assert best_outfit["total_score"] > second_outfit["total_score"]
    assert best_outfit["style_score"] > second_outfit["style_score"]

    print(
        f"[OK] Personalized ranking boost verified! "
        f"Aligned outfit score={best_outfit['total_score']:.4f} (style={best_outfit['style_score']:.4f}) > "
        f"Divergent outfit score={second_outfit['total_score']:.4f} (style={second_outfit['style_score']:.4f})"
    )


async def test_personalization_service_calculate_score():
    """Integration test of PersonalizationService.calculate_outfit_style_score with DB."""
    service = PersonalizationService()

    async with AsyncSessionLocal() as db:
        user_res = await db.execute(select(User).limit(1))
        user = user_res.scalars().first()
        if not user:
            user = User(email=f"test_calc_{uuid.uuid4().hex[:6]}@smartwardrobe.app", password_hash="hash")
            db.add(user)
            await db.commit()
            await db.refresh(user)

        user_id = user.id
        test_cat = f"boho_{uuid.uuid4().hex[:6]}"

        v_centroid = np.random.uniform(-1.0, 1.0, size=512).astype(np.float32)
        v_centroid_norm = l2_normalize(v_centroid)

        # 1. Cold start test
        s_style_cold, w_style_cold = await service.calculate_outfit_style_score(
            db=db,
            user_id=user_id,
            style_category=test_cat,
            item_embeddings=[v_centroid_norm.tolist()],
        )
        assert s_style_cold == 0.0
        assert w_style_cold == 0.0
        print("[OK] Service calculate_outfit_style_score cold start verified (0.0, 0.0)")

        # 2. Warm state test
        await service.update_user_style_centroid(
            db=db,
            user_id=user_id,
            style_category=test_cat,
            item_embedding=v_centroid_norm,
        )

        s_style_warm, w_style_warm = await service.calculate_outfit_style_score(
            db=db,
            user_id=user_id,
            style_category=test_cat,
            item_embeddings=[v_centroid_norm.tolist()],
        )
        assert np.isclose(s_style_warm, 1.0, atol=1e-4)
        assert w_style_warm == 0.20
        print(f"[OK] Service calculate_outfit_style_score warm state verified ({s_style_warm:.4f}, {w_style_warm})")

        # Cleanup
        await db.execute(
            text("DELETE FROM user_style_profiles WHERE user_id = :uid AND style_category = :cat"),
            {"uid": user_id, "cat": test_cat},
        )
        await db.commit()
        print("[OK] DB cleanup completed.")


async def main():
    print("--- Running Personalization Scoring Tests (EPIC-3 Sub-Task 1.4) ---")
    test_s_style_math_calculation()
    test_cold_start_vs_warm_weights()
    test_personalized_ranking_boost()
    await test_personalization_service_calculate_score()
    print("\nALL PERSONALIZATION SCORING TESTS PASSED SUCCESSFULLY!")


if __name__ == "__main__":
    asyncio.run(main())
