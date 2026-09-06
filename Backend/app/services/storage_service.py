import os
import uuid
import time
import logging
from supabase import create_client, Client
from app.database import SUPABASE_URL, SUPABASE_KEY

logger = logging.getLogger(__name__)

BUCKET_NAME = "clothing-images"
LOCAL_UPLOADS_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "static", "uploads")
os.makedirs(LOCAL_UPLOADS_DIR, exist_ok=True)


def _get_fresh_supabase_client() -> Client:
    """Creates a fresh Supabase client to avoid stale keep-alive connection disconnects."""
    return create_client(SUPABASE_URL, SUPABASE_KEY)


def upload_clothing_image(image_bytes: bytes, file_name: str | None = None) -> str:
    """
    Uploads raw image bytes to Supabase Storage bucket 'clothing-images'.
    Generates a unique UUID-based filename if not provided.
    Includes automated retry logic and fallback to local static storage if Supabase drops connection.
    
    Args:
        image_bytes (bytes): The raw image file bytes (preferably transparent PNG).
        file_name (str | None): Optional filename to use.
        
    Returns:
        str: The permanent public URL of the uploaded image.
    """
    if not file_name:
        file_name = f"{uuid.uuid4()}.png"
        
    logger.info(f"Uploading image to bucket '{BUCKET_NAME}' with path '{file_name}'...")
    
    # Save a local backup copy first
    local_path = os.path.join(LOCAL_UPLOADS_DIR, file_name)
    try:
        with open(local_path, "wb") as f:
            f.write(image_bytes)
        logger.info(f"Saved local image copy to '{local_path}'.")
    except Exception as save_err:
        logger.warning(f"Could not save local image backup: {save_err}")

    # Retry Supabase upload up to 3 times with fresh client
    max_retries = 3
    last_error = None

    for attempt in range(1, max_retries + 1):
        try:
            client = _get_fresh_supabase_client()
            response = client.storage.from_(BUCKET_NAME).upload(
                path=file_name,
                file=image_bytes,
                file_options={"content-type": "image/png", "upsert": "true"}
            )
            logger.info(f"Image uploaded successfully on attempt {attempt}. Response: {response}")
            
            public_url = client.storage.from_(BUCKET_NAME).get_public_url(file_name)
            logger.info(f"Retrieved public URL: {public_url}")
            return public_url
            
        except Exception as e:
            last_error = e
            logger.warning(f"Supabase upload attempt {attempt}/{max_retries} failed: {e}")
            if attempt < max_retries:
                time.sleep(0.5 * attempt)

    # Fallback to serving the locally saved image via FastAPI static mount
    logger.warning(
        f"Supabase Storage upload failed after {max_retries} retries ({last_error}). Falling back to local static URL."
    )
    return f"/static/uploads/{file_name}"


def delete_clothing_image(image_url: str) -> None:
    """
    Deletes an image file from the Supabase Storage bucket 'clothing-images'
    or local uploads folder given its public URL.
    """
    if not image_url:
        return
        
    try:
        file_name = image_url.split("/")[-1].split("?")[0]
        
        # Remove from local uploads if present
        local_file = os.path.join(LOCAL_UPLOADS_DIR, file_name)
        if os.path.exists(local_file):
            try:
                os.remove(local_file)
                logger.info(f"Deleted local image file: {local_file}")
            except Exception as e:
                logger.warning(f"Failed to delete local file: {e}")

        # Remove from Supabase Storage
        logger.info(f"Removing image '{file_name}' from Supabase bucket '{BUCKET_NAME}'...")
        client = _get_fresh_supabase_client()
        response = client.storage.from_(BUCKET_NAME).remove([file_name])
        logger.info(f"Image deleted from Supabase. Response: {response}")
    except Exception as e:
        logger.warning(f"Failed to delete image '{image_url}': {str(e)}")
