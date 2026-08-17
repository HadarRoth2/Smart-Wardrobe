import uuid
import logging
from app.database import supabase_client

logger = logging.getLogger(__name__)

BUCKET_NAME = "clothing-images"

def upload_clothing_image(image_bytes: bytes, file_name: str | None = None) -> str:
    """
    Uploads raw image bytes to Supabase Storage bucket 'clothing-images'.
    Generates a unique UUID-based filename if not provided.
    
    Args:
        image_bytes (bytes): The raw image file bytes (preferably transparent PNG).
        file_name (str | None): Optional filename to use.
        
    Returns:
        str: The permanent public URL of the uploaded image.
    """
    if not file_name:
        file_name = f"{uuid.uuid4()}.png"
        
    logger.info(f"Uploading image to bucket '{BUCKET_NAME}' with path '{file_name}'...")
    
    try:
        # Upload bytes directly to Supabase storage
        # Note: 'file' can accept raw bytes
        response = supabase_client.storage.from_(BUCKET_NAME).upload(
            path=file_name,
            file=image_bytes,
            file_options={"content-type": "image/png"}
        )
        logger.info(f"Image uploaded successfully. Supabase response: {response}")
        
        # Retrieve the permanent public URL
        public_url = supabase_client.storage.from_(BUCKET_NAME).get_public_url(file_name)
        logger.info(f"Retrieved public URL: {public_url}")
        
        return public_url
        
    except Exception as e:
        logger.error(f"Failed to upload image to Supabase Storage: {str(e)}", exc_info=True)
        raise ValueError(f"Supabase Storage upload failed: {str(e)}") from e


def delete_clothing_image(image_url: str) -> None:
    """
    Deletes an image file from the Supabase Storage bucket 'clothing-images'
    given its public URL.
    """
    if not image_url:
        return
        
    try:
        # Extract filename from public URL (the last path segment)
        file_name = image_url.split("/")[-1]
        # Ignore query parameters if present (e.g. ?t=...)
        file_name = file_name.split("?")[0]
        
        logger.info(f"Removing image '{file_name}' from bucket '{BUCKET_NAME}'...")
        response = supabase_client.storage.from_(BUCKET_NAME).remove([file_name])
        logger.info(f"Image deleted from Supabase. Response: {response}")
    except Exception as e:
        logger.warn(f"Failed to delete image '{image_url}' from Supabase Storage: {str(e)}")
