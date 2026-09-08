import logging
import asyncio
from fastapi import APIRouter, File, UploadFile, HTTPException, status, Depends
from app.schemas.clothing import ClothingAnalyzeResponse
from app.services.image_service import remove_background
from app.services.storage_service import upload_clothing_image
from app.services.ai_service import analyze_clothing_attributes, generate_image_embedding
from app.core.auth import get_current_user

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/analyze", response_model=ClothingAnalyzeResponse, status_code=status.HTTP_200_OK)
async def analyze_clothing(
    file: UploadFile = File(...),
    user_id: str = Depends(get_current_user),
):
    """
    Orchestrates the entire clothing analysis pipeline:
    1. Reads uploaded image.
    2. Removes background using rembg.
    3. Uploads the processed image to Supabase Storage.
    4. Extracts visual metadata (name, category, season, tags, dominant color) using Gemini Vision AI.
    5. Generates a normalized 512-dimensional visual vector embedding using CLIP.
    """
    # 1. Content-Type verification (safely handle None from mobile clients)
    content_type = file.content_type or ""
    if content_type and not (content_type.startswith("image/") or content_type == "application/octet-stream"):
        logger.warning(f"Rejected file with invalid content type: {content_type}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file type. Only image files (JPEG, PNG, WEBP, etc.) are allowed."
        )
        
    try:
        logger.info(f"[UPLOAD PIPELINE] Starting for file: {file.filename} (Type: {file.content_type})")
        
        # Read raw image bytes
        logger.info("[UPLOAD PIPELINE] Step 0: Reading raw image bytes...")
        raw_bytes = await file.read()
        logger.info(f"[UPLOAD PIPELINE] Step 0 completed. Read {len(raw_bytes)} bytes.")
        
        # Step A: Background removal
        try:
            logger.info("[UPLOAD PIPELINE] Step A: Starting background removal...")
            processed_bytes = remove_background(raw_bytes)
            logger.info(f"[UPLOAD PIPELINE] Step A completed. Processed image size: {len(processed_bytes)} bytes.")
        except Exception as e:
            logger.error(f"[UPLOAD PIPELINE] Step A failed: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Background removal failed: {str(e)}"
            )
            
        # Steps B, C, D: Run upload, metadata extraction, and embedding generation in parallel to minimize latency
        try:
            logger.info("[UPLOAD PIPELINE] Launching parallel tasks: Storage upload, Gemini Vision, and CLIP...")
            
            async def logged_upload():
                logger.info("[UPLOAD PIPELINE] Task B (Storage Upload): Started...")
                res = await asyncio.to_thread(upload_clothing_image, processed_bytes)
                logger.info("[UPLOAD PIPELINE] Task B (Storage Upload): Completed.")
                return res

            async def logged_metadata():
                logger.info("[UPLOAD PIPELINE] Task C (Gemini Vision): Started...")
                res = await analyze_clothing_attributes(processed_bytes)
                logger.info("[UPLOAD PIPELINE] Task C (Gemini Vision): Completed.")
                return res

            async def logged_clip():
                logger.info("[UPLOAD PIPELINE] Task D (CLIP Embedding): Started...")
                res = await asyncio.to_thread(generate_image_embedding, processed_bytes)
                logger.info("[UPLOAD PIPELINE] Task D (CLIP Embedding): Completed.")
                return res

            image_url, metadata, embedding = await asyncio.gather(
                logged_upload(),
                logged_metadata(),
                logged_clip()
            )
            logger.info("[UPLOAD PIPELINE] Parallel tasks successfully completed.")
        except Exception as e:
            logger.error(f"[UPLOAD PIPELINE] Parallel pipeline execution failed: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Parallel pipeline processing failed: {str(e)}"
            )
            
        logger.info("[UPLOAD PIPELINE] Pipeline executed successfully. Preparing response...")
        
        return ClothingAnalyzeResponse(
            image_url=image_url,
            name=metadata.get("name", "Unknown Item"),
            category=metadata.get("category", "tops"),
            color_hex=metadata.get("color_hex", "#FFFFFF"),
            season=metadata.get("season", "all_season"),
            style_tags=metadata.get("style_tags", []),
            embedding=embedding
        )
        
    except HTTPException as he:
        # Re-raise known API exceptions
        raise he
    except Exception as e:
        logger.error(f"Pipeline execution encountered an unexpected error: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Pipeline execution failed: {str(e)}"
        )
