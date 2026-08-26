import os
import sys
import math

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Force standard output to use UTF-8 to support any special symbols or formatting
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

from app.services.ai_service import generate_text_embedding, build_clip_query_string

def test_query_synthesis_helper():
    print("\nTest 1: Validating CLIP query string synthesis helper...")
    
    mock_context_1 = {
        "occasion": "wedding",
        "style_vibe": ["elegant", "formal"],
        "preferred_colors": ["dark blue", "white"]
    }
    query_1 = build_clip_query_string("I have a wedding tonight", mock_context_1)
    expected_1 = "a photo of a elegant, formal outfit for a wedding in dark blue, white"
    assert query_1 == expected_1, f"Expected '{expected_1}', got '{query_1}'"
    print("  [PASS] Synthesized formal query matches expectation.")
    
    mock_context_2 = {
        "occasion": "date_night",
        "style_vibe": [],
        "preferred_colors": []
    }
    query_2 = build_clip_query_string("date night outfit", mock_context_2)
    expected_2 = "a photo of a stylish outfit for a date night"
    assert query_2 == expected_2, f"Expected '{expected_2}', got '{query_2}'"
    print("  [PASS] Synthesized casual query matches expectation.")

def test_text_embedding_generation():
    print("\nTest 2: Verifying CLIP text embedding dimension and properties...")
    prompt = "a photo of an elegant, formal outfit for a wedding in dark blue"
    
    print("  Running CLIP text encoding...")
    embedding = generate_text_embedding(prompt)
    
    # Assert type and dimension
    assert isinstance(embedding, list), "Error: Embedding should be a standard Python list."
    assert len(embedding) == 512, f"Error: Expected vector length 512, got {len(embedding)}"
    assert all(isinstance(val, float) for val in embedding), "Error: All vector values must be floats."
    print(f"  [PASS] Vector length is exactly {len(embedding)} dimensions.")
    
    # Calculate and assert L2 norm is approximately 1.0 (normalized unit vector)
    l2_norm = math.sqrt(sum(val * val for val in embedding))
    print(f"  [INFO] Calculated L2 norm: {l2_norm}")
    assert math.isclose(l2_norm, 1.0, rel_tol=1e-3), f"Error: L2 norm of the vector is {l2_norm} (should be close to 1.0)"
    print("  [PASS] Vector L2 norm is approximately 1.0.")

def test_deterministic_encoding():
    print("\nTest 3: Verifying deterministic CLIP encoding...")
    prompt = "a photo of a sporty outfit for a workout in white"
    
    embedding_1 = generate_text_embedding(prompt)
    embedding_2 = generate_text_embedding(prompt)
    
    assert len(embedding_1) == len(embedding_2)
    for idx, (v1, v2) in enumerate(zip(embedding_1, embedding_2)):
        assert math.isclose(v1, v2, abs_tol=1e-6), f"Error: Non-deterministic behavior at dimension {idx}: {v1} vs {v2}"
        
    print("  [PASS] Identical inputs return identical vector representations.")

def main():
    print("--------------------------------------------------")
    print("Smart Wardrobe - CLIP Text Embedding Service Test")
    print("--------------------------------------------------")
    try:
        test_query_synthesis_helper()
        test_text_embedding_generation()
        test_deterministic_encoding()
        print("\n--------------------------------------------------")
        print("[SUCCESS] All CLIP Text Embedding tests passed successfully!")
        print("--------------------------------------------------")
    except Exception as e:
        print("--------------------------------------------------")
        print(f"[FAILURE] CLIP Text Embedding test failed: {e}")
        print("--------------------------------------------------")
        sys.exit(1)

if __name__ == "__main__":
    main()
