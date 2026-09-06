import os
import sys
import uuid
import asyncio
import numpy as np

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


from app.database import AsyncSessionLocal
from app.models import CandidateCatalogItem, ClothingItem, User
from app.schemas.candidate import (
    CandidateCatalogItemBase,
    CandidateCatalogItemRead,
    CandidateFilterParams,
)
from app.services.candidate_retrieval_service import CandidateRetrievalService


# =========================================================================
# UNIT TESTS: SCHEMAS & MODELS
# =========================================================================

def test_candidate_catalog_item_schema():
    """
    Tests Pydantic validation for CandidateCatalogItemBase and Read schemas.
    """
    data = {
        "name": "Classic White Oxford Shirt",
        "target_audience": "men",
        "master_category": "tops",
        "sub_category": "button_up_shirt",
        "color_family": "white",
        "is_neutral_anchor": True,
        "seasonality": ["all_season", "spring", "fall"],
        "image_url": "https://example.com/shirt.jpg",
    }
    item_base = CandidateCatalogItemBase(**data)
    assert item_base.name == "Classic White Oxford Shirt"
    assert item_base.target_audience == "men"
    assert item_base.is_neutral_anchor is True
    assert "spring" in item_base.seasonality

    read_data = {
        **data,
        "id": "cand_m_top_001",
        "clip_embedding": [0.1] * 512,
        "created_at": "2026-09-03T12:00:00Z",
    }
    item_read = CandidateCatalogItemRead(**read_data)
    assert item_read.id == "cand_m_top_001"
    assert len(item_read.clip_embedding) == 512


def test_candidate_filter_params_validation():
    """
    Tests default parameters and custom overrides in CandidateFilterParams.
    """
    params = CandidateFilterParams()
    assert params.target_gender == "women"
    assert params.current_season == "all_season"
    assert params.dedup_threshold == 0.85
    assert params.limit == 50

    custom = CandidateFilterParams(
        target_gender="men",
        current_season="winter",
        master_categories=["outerwear", "shoes"],
        is_neutral_anchor_only=True,
        dedup_threshold=0.80,
        limit=20,
    )
    assert custom.target_gender == "men"
    assert custom.master_categories == ["outerwear", "shoes"]
    assert custom.dedup_threshold == 0.80


# =========================================================================
# UNIT TESTS: IN-MEMORY VECTOR DEDUPLICATION LOGIC
# =========================================================================

def create_mock_candidate(item_id: str, name: str, vector: list[float]) -> CandidateCatalogItem:
    item = CandidateCatalogItem()
    item.id = item_id
    item.name = name
    item.target_audience = "women"
    item.master_category = "tops"
    item.sub_category = "crewneck_tee"
    item.color_family = "white"
    item.is_neutral_anchor = True
    item.seasonality = ["all_season"]
    item.clip_embedding = vector
    return item


def test_vector_deduplication_exact_and_near_duplicate():
    """
    Tests that candidates whose cosine similarity to any closet item is > 0.85 are excluded.
    """
    # Create base normalized unit vector along dimension 0
    vec_base = [0.0] * 512
    vec_base[0] = 1.0

    # Near identical vector (cosine similarity ~0.999)
    vec_near = [0.0] * 512
    vec_near[0] = 0.999
    vec_near[1] = 0.0447  # Normalized: 0.999^2 + 0.0447^2 = 1.0

    # Orthogonal distinct vector (cosine similarity 0.0)
    vec_distinct = [0.0] * 512
    vec_distinct[10] = 1.0

    # Moderately correlated vector (cosine similarity 0.70 <= 0.85 threshold)
    vec_moderate = [0.0] * 512
    vec_moderate[0] = 0.70
    vec_moderate[1] = np.sqrt(1 - 0.70**2)

    cand_exact = create_mock_candidate("cand_1", "Exact Match", vec_base)
    cand_near = create_mock_candidate("cand_2", "Near Duplicate Match", vec_near)
    cand_distinct = create_mock_candidate("cand_3", "Distinct Staple", vec_distinct)
    cand_moderate = create_mock_candidate("cand_4", "Moderate Similarity Staple", vec_moderate)

    candidates = [cand_exact, cand_near, cand_distinct, cand_moderate]
    closet_embeddings = [vec_base]

    # Run deduplication with default threshold = 0.85
    retained = CandidateRetrievalService.deduplicate_candidates_in_memory(
        candidates=candidates,
        closet_embeddings=closet_embeddings,
        threshold=0.85,
    )

    retained_ids = [c.id for c in retained]
    assert "cand_1" not in retained_ids, "Exact duplicate item (sim=1.0) must be excluded"
    assert "cand_2" not in retained_ids, "Near duplicate item (sim=0.999 > 0.85) must be excluded"
    assert "cand_3" in retained_ids, "Distinct item (sim=0.0) must be retained"
    assert "cand_4" in retained_ids, "Item with sim=0.70 <= 0.85 must be retained"
    assert len(retained) == 2


def test_vector_deduplication_empty_closet():
    """
    Tests that an empty closet retains all eligible candidates without error.
    """
    cand1 = create_mock_candidate("cand_1", "Item 1", [0.1] * 512)
    cand2 = create_mock_candidate("cand_2", "Item 2", [0.2] * 512)

    retained = CandidateRetrievalService.deduplicate_candidates_in_memory(
        candidates=[cand1, cand2],
        closet_embeddings=[],
        threshold=0.85,
    )
    assert len(retained) == 2


# =========================================================================
# ASYNC INTEGRATION TESTS: DATABASE RETRIEVAL & FILTERING
# =========================================================================

async def test_get_filtered_candidates_gender_and_season_filters():
    """
    Integration test checking that get_filtered_candidates correctly applies SQL hard filters.
    """
    async with AsyncSessionLocal() as session:
        # Query women's winter items
        women_winter = await CandidateRetrievalService.get_filtered_candidates(
            db=session,
            user_id=str(uuid.uuid4()),
            target_gender="women",
            target_season="winter",
            similarity_threshold=0.85,
            limit=50,
        )
        assert len(women_winter) > 0
        for item in women_winter:
            assert item.target_audience in ["women", "unisex"]
            assert any(s in ["winter", "all_season", "all"] for s in item.seasonality)

        # Query men's summer items
        men_summer = await CandidateRetrievalService.get_filtered_candidates(
            db=session,
            user_id=str(uuid.uuid4()),
            target_gender="men",
            target_season="summer",
            similarity_threshold=0.85,
            limit=50,
        )
        assert len(men_summer) > 0
        for item in men_summer:
            assert item.target_audience in ["men", "unisex"]
            assert any(s in ["summer", "all_season", "all"] for s in item.seasonality)


async def test_candidate_retrieval_closet_deduplication_integration():
    """
    Full end-to-end integration test:
    1. Creates a temporary user.
    2. Adds a clothing item to user closet with the exact embedding of a catalog item ('cand_w_top_001').
    3. Runs get_filtered_candidates for that user.
    4. Verifies that 'cand_w_top_001' is deduplicated out of the result pool (sim > 0.85).
    5. Cleans up temporary user & clothing item.
    """
    test_user_id = uuid.uuid4()
    async with AsyncSessionLocal() as session:
        try:
            # 1. Fetch 'cand_w_top_001' embedding from database
            cand_item = await session.get(CandidateCatalogItem, "cand_w_top_001")
            assert cand_item is not None, "cand_w_top_001 must exist in candidate catalog"
            target_embedding = list(cand_item.clip_embedding)

            # 2. Insert temporary test user & clothing item with identical embedding
            user = User(
                id=test_user_id,
                email=f"test_dedup_{uuid.uuid4().hex[:8]}@example.com",
                password_hash="mock_hash",
            )
            session.add(user)
            await session.flush()

            owned_clothing = ClothingItem(
                id=uuid.uuid4(),
                user_id=test_user_id,
                name="My Owned White Shirt",
                category="tops",
                color_hex="#FFFFFF",
                season="summer",
                is_in_closet=True,
                embedding=target_embedding,
                image_url="http://example.com/my_shirt.jpg",
            )
            session.add(owned_clothing)
            await session.commit()

            # 3. Retrieve filtered candidates for user
            candidates = await CandidateRetrievalService.get_filtered_candidates(
                db=session,
                user_id=str(test_user_id),
                target_gender="women",
                target_season="summer",
                similarity_threshold=0.85,
                limit=50,
            )

            candidate_ids = [c.id for c in candidates]
            # 'cand_w_top_001' has cosine similarity 1.0 with the owned shirt and MUST be excluded
            assert "cand_w_top_001" not in candidate_ids, (
                "cand_w_top_001 should have been excluded by vector deduplication (cosine similarity > 0.85)"
            )

        finally:
            # 4. Clean up test user
            del_user = await session.get(User, test_user_id)

            if del_user:
                await session.delete(del_user)
                await session.commit()


async def run_all_tests():
    print("==================================================")
    print("Candidate Retrieval & Deduplication Test Suite")
    print("==================================================")
    
    print("\n[1/5] Running Schema & Model Unit Tests...")
    test_candidate_catalog_item_schema()
    print("  -> Passed: CandidateCatalogItem schema validated.")

    print("\n[2/5] Running Candidate Filter Params Validation...")
    test_candidate_filter_params_validation()
    print("  -> Passed: Filter parameters and defaults validated.")

    print("\n[3/5] Running Vector Deduplication Logic Unit Test...")
    test_vector_deduplication_exact_and_near_duplicate()
    test_vector_deduplication_empty_closet()
    print("  -> Passed: Deduplication logic excluded >0.85 similarity items and retained diverse items.")

    print("\n[4/5] Running Database Target Audience & Seasonality Filters Test...")
    await test_get_filtered_candidates_gender_and_season_filters()
    print("  -> Passed: SQL hard filters returned valid gender/season subset.")


    print("\n[5/5] Running End-to-End Closet Deduplication Integration Test...")
    await test_candidate_retrieval_closet_deduplication_integration()
    print("  -> Passed: Owned closet items successfully deduplicated from candidate pool.")

    print("\n==================================================")
    print("[SUCCESS] ALL CANDIDATE RETRIEVAL TESTS PASSED SUCCESSFULLY!")
    print("==================================================")



if __name__ == "__main__":
    asyncio.run(run_all_tests())

