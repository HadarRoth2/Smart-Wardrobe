import os
import sys
import asyncio

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Force standard output to use UTF-8 to cleanly print Hebrew summaries in Windows consoles
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

from app.services.styling_context_service import extract_styling_context
from app.schemas.context import StylingContext

async def run_prompt_test(test_name: str, prompt: str):
    print(f"\nRunning {test_name}...")
    print(f"Prompt: '{prompt}'")
    try:
        context = await extract_styling_context(prompt)
        print("  [SUCCESS] Extracted Styling Context:")
        print(f"    Occasion: {context.occasion}")
        print(f"    Vibes: {context.style_vibe}")
        print(f"    Formality Level: {context.formality_level}/5")
        print(f"    Layer Constraints: {context.layer_constraints}")
        print(f"    Preferred Colors: {context.preferred_colors}")
        print(f"    Avoid Colors: {context.avoid_colors}")
        print(f"    Hebrew Summary: {context.extracted_summary_he}")
        
        # Assertions
        assert isinstance(context, StylingContext)
        assert isinstance(context.occasion, str)
        assert isinstance(context.style_vibe, list)
        assert 1 <= context.formality_level <= 5
        assert context.layer_constraints in {"single_layer", "light_layer", "heavy_layer"}
        assert isinstance(context.preferred_colors, list)
        assert isinstance(context.avoid_colors, list)
        assert isinstance(context.extracted_summary_he, str)
        assert len(context.extracted_summary_he) > 0
        print("  [PASS] Assertions passed.")
        return context
    except Exception as e:
        print(f"  [FAILURE] Prompt test failed: {e}")
        raise e

async def main():
    print("--------------------------------------------------")
    print("Smart Wardrobe - LLM Styling Context Extraction Test")
    print("--------------------------------------------------")
    
    # Test Case 1: Formal Wedding
    prompt_wedding = "I have a wedding tonight, very elegant and formal. I want to wear dark blue but definitely no red."
    context_wedding = await run_prompt_test("Test 1: Formal Wedding", prompt_wedding)
    assert context_wedding.formality_level >= 4
    # Check case-insensitive color presence
    pref_colors_lower = [c.lower() for c in context_wedding.preferred_colors]
    avoid_colors_lower = [c.lower() for c in context_wedding.avoid_colors]
    assert any("blue" in color for color in pref_colors_lower), "Preferred color 'blue' was not extracted."
    assert any("red" in color for color in avoid_colors_lower), "Avoid color 'red' was not extracted."
    
    # Test Case 2: Outdoor Winter Run
    prompt_run = "Going for a run outdoors, pretty cold. sporty vibe, white or grey."
    context_run = await run_prompt_test("Test 2: Outdoor Cold Run", prompt_run)
    assert context_run.layer_constraints in {"light_layer", "heavy_layer"}
    
    # Test Case 3: Casual Café
    prompt_cafe = "casual coffee shop chill, single layer, wearing pastel green"
    context_cafe = await run_prompt_test("Test 3: Casual Café", prompt_cafe)
    assert context_cafe.formality_level <= 2
    assert context_cafe.layer_constraints == "single_layer"
    
    print("\n--------------------------------------------------")
    print("[SUCCESS] All Styling Context extraction tests passed successfully!")
    print("--------------------------------------------------")

if __name__ == "__main__":
    asyncio.run(main())
