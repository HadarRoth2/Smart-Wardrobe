import os
import sys
from PIL import Image

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.ai_service import generate_image_embedding

def main():
    print("--------------------------------------------------")
    print("Smart Wardrobe - CLIP Embedding Extraction Test")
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
            
        print("Running CLIP encoding (this might download 'clip-ViT-B-32' on first run)...")
        
        # Generate the embedding
        embedding = generate_image_embedding(image_bytes)
        
        print("\n[SUCCESS] Successfully generated CLIP vector embedding!")
        print("--------------------------------------------------")
        
        # Verify assertions
        assert isinstance(embedding, list), "Error: Embedding is not a list!"
        assert len(embedding) == 512, f"Error: Embedding length is {len(embedding)} (should be 512)!"
        assert all(isinstance(v, float) for v in embedding), "Error: Not all embedding values are floats!"
        
        print(f"Vector Length: {len(embedding)}")
        print("Sample Values (first 10 dimensions):")
        print(embedding[:10])
        print("--------------------------------------------------")
        
    except Exception as e:
        print(f"\n[FAILURE] CLIP embedding extraction test failed: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

if __name__ == "__main__":
    main()

