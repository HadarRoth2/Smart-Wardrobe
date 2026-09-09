import os
import sys
import pytest

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.gap_explanation_service import GapExplanationService
from app.schemas.gap_analysis import RecommendationExplanation


@pytest.mark.asyncio
async def test_gap_explanation_fallback_with_rescued_orphans():
    """
    Test that the Hebrew rule-based fallback produces structured, fluent Hebrew explanations
    specifically mentioning the rescued orphan pieces.
    """
    rescued_items = [
        {"name": "חצאית משי ירוקה", "master_category": "bottoms", "color_family": "green"},
    ]
    completed_items = [
        {"name": "סניקרס עור לבנות", "master_category": "shoes"},
    ]

    explanation = GapExplanationService._create_fallback_explanation(
        candidate_name="חולצה לבנה מכופתרת",
        candidate_category="tops",
        rescued_items=rescued_items,
        completed_items=completed_items,
        delta_cliques_count=3,
    )

    assert isinstance(explanation, RecommendationExplanation)
    assert "חצאית משי ירוקה" in explanation.headline
    assert "חולצה לבנה מכופתרת" in explanation.explanation
    assert "3 לוקים" in explanation.explanation or "3" in explanation.explanation
    assert len(explanation.styling_tip) > 10


@pytest.mark.asyncio
async def test_gap_explanation_fallback_without_rescued_orphans():
    """
    Test Hebrew rule-based fallback when there are no orphan items rescued, but general outfits unlocked.
    """
    explanation = GapExplanationService._create_fallback_explanation(
        candidate_name="בלייזר שחור מחויט",
        candidate_category="outerwear",
        rescued_items=[],
        completed_items=[{"name": "ג'ינס ישר"}],
        delta_cliques_count=4,
    )

    assert isinstance(explanation, RecommendationExplanation)
    assert "4 לוקים" in explanation.headline or "4" in explanation.headline
    assert "בלייזר שחור מחויט" in explanation.explanation
    assert len(explanation.styling_tip) > 10


@pytest.mark.asyncio
async def test_gap_explanation_live_or_fallback_generation():
    """
    Test the main generate_explanation method returning a valid RecommendationExplanation model.
    """
    explanation = await GapExplanationService.generate_explanation(
        candidate_name="נעלי מוקסין מעור",
        candidate_category="shoes",
        candidate_color="brown",
        rescued_items=[{"name": "מכנסי פשתן בז'", "master_category": "bottoms"}],
        completed_items=[{"name": "חולצת פולו לבנה", "master_category": "tops"}],
        delta_cliques_count=2,
    )

    assert isinstance(explanation, RecommendationExplanation)
    assert bool(explanation.headline)
    assert bool(explanation.explanation)
    assert bool(explanation.styling_tip)
    assert len(explanation.headline) >= 5
    assert len(explanation.explanation) >= 15
    assert len(explanation.styling_tip) >= 10
