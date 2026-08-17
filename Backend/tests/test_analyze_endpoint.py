import os
import sys
import json
from fastapi.testclient import TestClient

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.main import app

client = TestClient(app)

def test_analyze_endpoint():
    print("--------------------------------------------------")
    print("Smart Wardrobe - POST /api/clothes/analyze Endpoint Test")
    print("--------------------------------------------------")
    
    # Prompt the user for the image file path
    image_path = input("Enter the path to your clothing image file (e.g. test_output_transparent.png): ").strip()
    
    # Clean up quotes if copy-pasted
    if (image_path.startswith('"') and image_path.endswith('"')) or (image_path.startswith("'") and image_path.endswith("'")):
        image_path = image_path[1:-1]
        
    if not image_path:
        # Fallback to test image from previous steps
        image_path = "test_output_transparent.png"
        
    if not os.path.exists(image_path):
        print(f"Error: File does not exist: {image_path}")
        sys.exit(1)
        
    print(f"\nUploading file: {image_path}")
    
    try:
        # Determine content type based on extension
        content_type = "image/png" if image_path.endswith(".png") else "image/jpeg"
        
        with open(image_path, "rb") as f:
            files = {"file": (os.path.basename(image_path), f, content_type)}
            
            print("Sending request to POST /api/clothes/analyze (running complete pipeline)...")
            # Using TestClient to make synchronous looking HTTP requests to our app
            response = client.post("/api/clothes/analyze", files=files)
            
        print(f"Response HTTP Status Code: {response.status_code}")
        
        if response.status_code == 200:
            print("\n[SUCCESS] Response received successfully!")
            print("--------------------------------------------------")
            data = response.json()
            
            # Print complete JSON output beautifully
            print(json.dumps(data, indent=4, ensure_ascii=False))
            print("--------------------------------------------------")
            
            # Run assertions
            assert "image_url" in data, "Error: Response is missing 'image_url'"
            assert data["image_url"].startswith("http"), "Error: 'image_url' is not a valid HTTP URL"
            assert "name" in data, "Error: Response is missing 'name'"
            assert "category" in data, "Error: Response is missing 'category'"
            assert "color_hex" in data, "Error: Response is missing 'color_hex'"
            assert "season" in data, "Error: Response is missing 'season'"
            assert "style_tags" in data, "Error: Response is missing 'style_tags'"
            assert "embedding" in data, "Error: Response is missing 'embedding'"
            
            embedding = data["embedding"]
            assert isinstance(embedding, list), "Error: 'embedding' must be a list"
            assert len(embedding) == 512, f"Error: 'embedding' length is {len(embedding)} (should be 512)"
            
            print("[SUCCESS] All pipeline checks and assertions passed successfully!")
            print("--------------------------------------------------")
            
        else:
            print(f"\n[FAILURE] Endpoint failed with details:\n{response.text}")
            sys.exit(1)
            
    except Exception as e:
        print(f"\n[FAILURE] Exception raised during endpoint testing: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

if __name__ == "__main__":
    test_analyze_endpoint()
