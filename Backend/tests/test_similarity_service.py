import os
import sys
import uuid
import math

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.schemas.clothing import ClothingItemVectorRead
from app.services.similarity_service import compute_node_relevance_scores

def create_mock_item(name: str, embedding: list[float]) -> ClothingItemVectorRead:
    return ClothingItemVectorRead(
        id=uuid.uuid4(),
        name=name,
        category="tops",
        color_hex="#FFFFFF",
        season="summer",
        style_tags=["casual"],
        image_url="http://example.com/test.png",
        embedding=embedding
    )

def test_cosine_similarity_math():
    print("\nTest 1: Verifying pairwise cosine similarity math...")
    # Base vector: [1, 0, 0, 0, ...]
    query = [0.0] * 512
    query[0] = 1.0
    
    # Item 1: Identical vector -> cosine similarity 1.0
    vec1 = [0.0] * 512
    vec1[0] = 1.0
    item1 = create_mock_item("Identical", vec1)
    
    # Item 2: Orthogonal vector -> cosine similarity 0.0
    vec2 = [0.0] * 512
    vec2[1] = 1.0
    item2 = create_mock_item("Orthogonal", vec2)
    
    # Item 3: Vector at 45 degrees angle -> cosine similarity 1 / sqrt(2) approx 0.7071
    vec3 = [0.0] * 512
    vec3[0] = 1.0
    vec3[1] = 1.0
    item3 = create_mock_item("Angle 45", vec3)
    
    scored = compute_node_relevance_scores(query, [item1, item2, item3])
    
    # Verify s_node values
    scores_dict = {item.name: item.s_node for item in scored}
    
    assert math.isclose(scores_dict["Identical"], 1.0, rel_tol=1e-5)
    assert math.isclose(scores_dict["Orthogonal"], 0.0, rel_tol=1e-5)
    assert math.isclose(scores_dict["Angle 45"], 1.0 / math.sqrt(2), rel_tol=1e-5)
    print("  [PASS] Cosine similarities calculated correctly.")

def test_clamping_relevance_scores():
    print("\nTest 2: Verifying similarity clamping bounds [0.0, 1.0]...")
    query = [1.0] + [0.0] * 511
    
    # Item: Opposite vector -> cosine similarity -1.0 -> should be clamped to 0.0
    vec_neg = [-1.0] + [0.0] * 511
    item_neg = create_mock_item("Opposite", vec_neg)
    
    scored = compute_node_relevance_scores(query, [item_neg])
    assert scored[0].s_node == 0.0, f"Expected 0.0, got {scored[0].s_node}"
    print("  [PASS] Negative similarity score clamped to 0.0 successfully.")

def test_descending_sorting():
    print("\nTest 3: Verifying descending sorting order of scored items...")
    # Query along first dimension
    query = [0.0] * 512
    query[0] = 1.0
    
    # Embeddings yielding different similarities based on angles:
    # High Sim: 0 degrees angle -> sim = 1.0
    vec_high = [0.0] * 512
    vec_high[0] = 1.0
    item_high = create_mock_item("High Sim", vec_high)
    
    # Med Sim: 45 degrees angle -> sim = 1 / sqrt(2) approx 0.707
    vec_med = [0.0] * 512
    vec_med[0] = 1.0
    vec_med[1] = 1.0
    item_med = create_mock_item("Med Sim", vec_med)
    
    # Low Sim: 90 degrees angle (orthogonal) -> sim = 0.0
    vec_low = [0.0] * 512
    vec_low[1] = 1.0
    item_low = create_mock_item("Low Sim", vec_low)
    
    scored = compute_node_relevance_scores(query, [item_low, item_med, item_high])
    
    # Verify sort order: High Sim -> Med Sim -> Low Sim
    assert scored[0].name == "High Sim"
    assert scored[1].name == "Med Sim"
    assert scored[2].name == "Low Sim"
    assert scored[0].s_node >= scored[1].s_node >= scored[2].s_node
    print("  [PASS] Scored items sorted descending by similarity successfully.")

def test_empty_input_handling():
    print("\nTest 4: Verifying empty input handling...")
    query = [1.0] * 512
    scored = compute_node_relevance_scores(query, [])
    assert scored == [], f"Expected [], got {scored}"
    print("  [PASS] Empty list input handles gracefully.")

def main():
    print("--------------------------------------------------")
    print("Smart Wardrobe - Cosine Similarity Scoring Test")
    print("--------------------------------------------------")
    try:
        test_cosine_similarity_math()
        test_clamping_relevance_scores()
        test_descending_sorting()
        test_empty_input_handling()
        print("\n--------------------------------------------------")
        print("[SUCCESS] All Cosine Similarity tests passed successfully!")
        print("--------------------------------------------------")
    except Exception as e:
        print("--------------------------------------------------")
        print(f"[FAILURE] Cosine Similarity tests failed: {e}")
        print("--------------------------------------------------")
        sys.exit(1)

if __name__ == "__main__":
    main()
