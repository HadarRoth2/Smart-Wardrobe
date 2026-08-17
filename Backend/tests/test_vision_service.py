import os
import sys
import asyncio
import json

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.ai_service import analyze_clothing_attributes

async def main():
    print("--------------------------------------------------")
    print("Smart Wardrobe - Vision AI Metadata Extraction Test")
    print("--------------------------------------------------")
    
    # Prompt the user for the image file path
    image_path = input("Enter the path to your clothing image file (e.g. test_output_transparent.png): ").strip()
    
    # Clean up quotes if copy-pasted
    if (image_path.startswith('"') and image_path.endswith('"')) or (image_path.startswith("'") and image_path.endswith("'")):
        image_path = image_path[1:-1]
        
    if not image_path:
        print("Error: Image path cannot be empty.")
        sys.exit(1)
        
    if not os.path.exists(image_path):
        print(f"Error: Image file does not exist: {image_path}")
        sys.exit(1)
        
    print(f"\nReading image: {image_path}")
    try:
        with open(image_path, "rb") as f:
            image_bytes = f.read()
            
        print("Uploading to Gemini Vision AI (gemini-2.5-flash) and waiting for analysis...")
        
        # Run async analysis
        result = await analyze_clothing_attributes(image_bytes)
        
        print("\n[SUCCESS] Successfully extracted clothing metadata:")
        print("--------------------------------------------------")
        print(json.dumps(result, indent=4, ensure_ascii=False))
        print("--------------------------------------------------")
        
    except Exception as e:
        print(f"\n[FAILURE] AI extraction test failed: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(main())
