import os
import sys
import io
import json
from unittest.mock import patch
from PIL import Image
from fastapi.testclient import TestClient

# Add Backend directory to python module search path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pytest
from app.main import app
from app.core.auth import get_current_user


@pytest.fixture(autouse=True)
def setup_auth_override():
    app.dependency_overrides[get_current_user] = lambda: "737cf421-f7b3-40bd-a0fc-c6d72af7eaf7"
    yield
    app.dependency_overrides.pop(get_current_user, None)


client = TestClient(app)



def create_dummy_image_bytes() -> bytes:
    img = Image.new("RGB", (100, 100), color=(73, 109, 137))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_analyze_endpoint():
    dummy_bytes = create_dummy_image_bytes()
    mock_metadata = {
        "name": "Test Denim Jacket",
        "category": "Outerwear",
        "color_hex": "#2563EB",
        "season": "Fall",
        "style_tags": ["Casual", "Streetwear"],
    }
    mock_embedding = [0.1] * 512
    mock_url = "https://mock.supabase.co/storage/v1/object/public/clothes/test.png"

    with patch("app.routers.clothes.remove_background", return_value=dummy_bytes), \
         patch("app.routers.clothes.upload_clothing_image", return_value=mock_url), \
         patch("app.routers.clothes.analyze_clothing_attributes", return_value=mock_metadata), \
         patch("app.routers.clothes.generate_image_embedding", return_value=mock_embedding):

        files = {"file": ("test.png", io.BytesIO(dummy_bytes), "image/png")}
        response = client.post("/api/clothes/analyze", files=files)

        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data["image_url"] == mock_url
        assert data["name"] == mock_metadata["name"]
        assert data["category"] == mock_metadata["category"]
        assert data["color_hex"] == mock_metadata["color_hex"]
        assert data["season"] == mock_metadata["season"]
        assert data["style_tags"] == mock_metadata["style_tags"]
        assert isinstance(data["embedding"], list)
        assert len(data["embedding"]) == 512


def test_analyze_endpoint_invalid_file_type():
    files = {"file": ("test.txt", io.BytesIO(b"not an image"), "text/plain")}
    response = client.post("/api/clothes/analyze", files=files)
    assert response.status_code == 400


if __name__ == "__main__":
    print("--------------------------------------------------")
    print("Smart Wardrobe - POST /api/clothes/analyze Endpoint Test")
    print("--------------------------------------------------")
    image_path = input("Enter the path to your clothing image file (e.g. test_output_transparent.png): ").strip()
    if (image_path.startswith('"') and image_path.endswith('"')) or (image_path.startswith("'") and image_path.endswith("'")):
        image_path = image_path[1:-1]
    if not image_path:
        image_path = "test_output_transparent.png"
    if not os.path.exists(image_path):
        print(f"Error: File does not exist: {image_path}")
        sys.exit(1)
    content_type = "image/png" if image_path.endswith(".png") else "image/jpeg"
    with open(image_path, "rb") as f:
        files = {"file": (os.path.basename(image_path), f, content_type)}
        response = client.post("/api/clothes/analyze", files=files)
    print(f"Status: {response.status_code}")
    print(json.dumps(response.json(), indent=2))
