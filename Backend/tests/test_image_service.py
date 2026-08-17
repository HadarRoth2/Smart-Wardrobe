import os
import sys
from PIL import Image

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.image_service import remove_background

def run_image_service_test():
    print("--------------------------------------------------")
    print("Smart Wardrobe - Background Removal Test Script")
    print("--------------------------------------------------")
    
    # Prompt the user for the image file path
    image_path = input("Enter the path to your image file: ").strip()
    
    # Clean up quotes if copy-pasted (common in Windows path copy)
    if (image_path.startswith('"') and image_path.endswith('"')) or (image_path.startswith("'") and image_path.endswith("'")):
        image_path = image_path[1:-1]
        
    if not image_path:
        print("Error: Image path cannot be empty.")
        sys.exit(1)
        
    if not os.path.exists(image_path):
        print(f"Error: Image file does not exist: {image_path}")
        sys.exit(1)
        
    print(f"\nProcessing image: {image_path}")
    
    try:
        # Read the input image bytes
        with open(image_path, "rb") as f:
            input_bytes = f.read()
            
        # Run background removal
        output_bytes = remove_background(input_bytes)
        
        # Save output image
        output_filename = "test_output_transparent.png"
        with open(output_filename, "wb") as f:
            f.write(output_bytes)
            
        print(f"\nSuccess! Output saved locally to: {os.path.abspath(output_filename)}")
        
        # Verify and print saved image details
        saved_img = Image.open(output_filename)
        print(f"Output Image Details: Size={saved_img.size}, Mode={saved_img.mode}")
        
        # Check assertions
        assert saved_img.mode == "RGBA", "Error: Processed image mode must be RGBA!"
        assert saved_img.size[0] <= 1024 and saved_img.size[1] <= 1024, "Error: Image dimensions exceed 1024x1024!"
        
        print("\n[SUCCESS] Image background removed and optimized successfully!")
        print("--------------------------------------------------")
        
    except Exception as e:
        print(f"\n[FAILURE] Image processing failed: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

if __name__ == "__main__":
    run_image_service_test()
