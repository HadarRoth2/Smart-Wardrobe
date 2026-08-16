import os
import sys
import requests

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.storage_service import upload_clothing_image

def main():
    print("--------------------------------------------------")
    print("Smart Wardrobe - Supabase Storage Upload Test")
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
            
        print("Uploading image to Supabase Storage bucket 'clothing-images'...")
        
        # Upload the image and get the public URL
        public_url = upload_clothing_image(image_bytes)
        
        print("\n[SUCCESS] Image uploaded successfully!")
        print(f"Generated Public URL:\n{public_url}")
        print("--------------------------------------------------")
        
        # Verify the URL is publicly accessible via a standard HTTP request
        print("Verifying public accessibility via HTTP request...")
        verify_response = requests.get(public_url)
        print(f"HTTP GET Response status code: {verify_response.status_code}")
        
        if verify_response.status_code == 200:
            print("[SUCCESS] The uploaded image is publicly accessible via HTTP!")
        else:
            print("[WARNING] Image upload succeeded but link is not publicly accessible. Check if bucket 'clothing-images' is set to Public.")
        print("--------------------------------------------------")
        
    except Exception as e:
        print(f"\n[FAILURE] Supabase Storage upload test failed: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

if __name__ == "__main__":
    main()
