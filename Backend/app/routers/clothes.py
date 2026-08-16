import logging
from fastapi import APIRouter, File, UploadFile, HTTPException, status
from app.schemas.clothing import ClothingAnalyzeResponse
from app.services.image_service import remove_background
from app.services.storage_service import upload_clothing_image
from app.services.ai_service import analyze_clothing_attributes, generate_image_embedding

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/analyze", response_model=ClothingAnalyzeResponse, status_code=status.HTTP_200_OK)
async def analyze_clothing(file: UploadFile = File(...)):
    """
    Orchestrates the entire clothing analysis pipeline:
    1. Reads uploaded image.
    2. Removes background using rembg.
    3. Uploads the processed image to Supabase Storage.
    4. Extracts visual metadata (name, category, season, tags, dominant color) using Gemini Vision AI.
    5. Generates a normalized 512-dimensional visual vector embedding using CLIP.
    """
    # 1. Content-Type verification
    if not file.content_type.startswith("image/"):
        logger.warning(f"Rejected file with invalid content type: {file.content_type}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file type. Only image files (JPEG, PNG, WEBP, etc.) are allowed."
        )
        
    try:
        logger.info(f"Pipeline triggered for file: {file.filename} (Type: {file.content_type})")
        
        # Read raw image bytes
        raw_bytes = await file.read()
        
        # Step A: Background removal
        try:
            logger.info("Pipeline Step A: Running background removal...")
            processed_bytes = remove_background(raw_bytes)
        except Exception as e:
            logger.error(f"Pipeline Step A failed: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Background removal failed: {str(e)}"
            )
            
        # Step B: Upload to Supabase Storage
        try:
            logger.info("Pipeline Step B: Uploading processed image to Supabase Storage...")
            image_url = upload_clothing_image(processed_bytes)
        except Exception as e:
            logger.error(f"Pipeline Step B failed: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to upload image to storage: {str(e)}"
            )
            
        # Step C: Extract clothing metadata (Gemini Vision AI)
        try:
            logger.info("Pipeline Step C: Extracting clothing metadata via Gemini Vision AI...")
            metadata = await analyze_clothing_attributes(processed_bytes)
        except Exception as e:
            logger.error(f"Pipeline Step C failed: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Vision AI metadata extraction failed: {str(e)}"
            )
            
        # Step D: Generate CLIP vector embedding
        try:
            logger.info("Pipeline Step D: Generating vector embedding via CLIP...")
            embedding = generate_image_embedding(processed_bytes)
        except Exception as e:
            logger.error(f"Pipeline Step D failed: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"CLIP embedding generation failed: {str(e)}"
            )
            
        logger.info("Pipeline executed successfully. Preparing response...")
        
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
