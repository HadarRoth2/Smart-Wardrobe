import io
import logging
from PIL import Image
import rembg

logger = logging.getLogger(__name__)

def remove_background(image_bytes: bytes) -> bytes:
    """
    Removes the background of an image and resizes it to fit within 1024x1024.
    
    Args:
        image_bytes (bytes): Raw input image file bytes (e.g. JPEG, PNG).
        
    Returns:
        bytes: Processed image file bytes (PNG format with transparent background, max 1024x1024).
    """
    try:
        logger.info("Executing background removal using rembg...")
        # rembg.remove processes image bytes directly and returns PNG bytes with transparency
        output_rgba_bytes = rembg.remove(image_bytes)
        
        # Load the transparent bytes into a PIL Image for size checking and potential resizing
        img = Image.open(io.BytesIO(output_rgba_bytes))
        
        # Ensure the image mode is RGBA
        if img.mode != "RGBA":
            img = img.convert("RGBA")
            
        # Check and optimize dimensions if exceeding 1024x1024
        max_dimension = 1024
        width, height = img.size
        
        if width > max_dimension or height > max_dimension:
            if width > height:
                new_width = max_dimension
                new_height = int(height * (max_dimension / width))
            else:
                new_height = max_dimension
                new_width = int(width * (max_dimension / height))
                
            logger.info(f"Resizing image from {width}x{height} to {new_width}x{new_height}")
            img = img.resize((new_width, new_height), Image.Resampling.LANCZOS)
        
        # Save output image to bytes buffer in PNG format
        output_buffer = io.BytesIO()
        img.save(output_buffer, format="PNG")
        
        logger.info("Image optimization and background removal completed successfully.")
        return output_buffer.getvalue()
        
    except Exception as e:
        logger.error(f"Failed to remove background and optimize image: {str(e)}", exc_info=True)
        raise ValueError(f"Image background removal processing failed: {str(e)}") from e
