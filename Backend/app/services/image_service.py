import io
import logging
from PIL import Image
import rembg

logger = logging.getLogger(__name__)

def remove_background(image_bytes: bytes) -> bytes:
    """
    Removes the background of an image and resizes it to fit within 800x800 for optimal processing speed.
    
    Args:
        image_bytes (bytes): Raw input image file bytes (e.g. JPEG, PNG).
        
    Returns:
        bytes: Processed image file bytes (PNG format with transparent background, max 800x800).
    """
    try:
        logger.info("Resizing input image to optimized dimensions before background removal...")
        img = Image.open(io.BytesIO(image_bytes))
        
        # Check and optimize dimensions if exceeding 800x800 to speed up rembg processing
        max_dimension = 800
        width, height = img.size
        
        if width > max_dimension or height > max_dimension:
            if width > height:
                new_width = max_dimension
                new_height = int(height * (max_dimension / width))
            else:
                new_height = max_dimension
                new_width = int(width * (max_dimension / height))
                
            logger.info(f"Resizing input image from {width}x{height} to {new_width}x{new_height}")
            img = img.resize((new_width, new_height), Image.Resampling.LANCZOS)
            
            # Save resized image back to bytes for rembg
            input_buffer = io.BytesIO()
            img.save(input_buffer, format="PNG")
            image_bytes = input_buffer.getvalue()

        logger.info("Executing background removal using rembg...")
        # rembg.remove processes image bytes directly and returns PNG bytes with transparency
        output_rgba_bytes = rembg.remove(image_bytes)
        
        # Load the transparent bytes into a PIL Image for verification
        transparent_img = Image.open(io.BytesIO(output_rgba_bytes))
        
        # Ensure the image mode is RGBA
        if transparent_img.mode != "RGBA":
            transparent_img = transparent_img.convert("RGBA")
            
        # Save output image to bytes buffer in PNG format
        output_buffer = io.BytesIO()
        transparent_img.save(output_buffer, format="PNG")
        
        logger.info("Image optimization and background removal completed successfully.")
        return output_buffer.getvalue()
        
    except Exception as e:
        logger.error(f"Failed to remove background and optimize image: {str(e)}", exc_info=True)
        raise ValueError(f"Image background removal processing failed: {str(e)}") from e
