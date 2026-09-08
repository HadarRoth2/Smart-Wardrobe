import uuid
import pytest
from httpx import AsyncClient, ASGITransport
from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.pool import NullPool
import ssl

from app.main import app
from app.database import DATABASE_URL, get_db
from app.models import User, ClothingItem, WearLog, InteractionHistory
from app.core.config import settings


@pytest.fixture
def test_db_session_factory():
    ssl_ctx = ssl.create_default_context()
    ssl_ctx.check_hostname = False
    ssl_ctx.verify_mode = ssl.CERT_NONE

    test_engine = create_async_engine(
        DATABASE_URL,
        poolclass=NullPool,
        connect_args={
            "ssl": ssl_ctx,
            "statement_cache_size": 0,
            "prepared_statement_cache_size": 0,
        },
    )
    session_factory = async_sessionmaker(
        bind=test_engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )
    return session_factory, test_engine


@pytest.mark.asyncio
async def test_hardware_scan_unauthorized():
    """Verify that requests missing X-API-Key or having an invalid key return 401."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Case 1: Missing X-API-Key header
        res_missing = await client.post(
            "/api/hardware/scan",
            json={"nfc_uid": "04:72:7D:75:D5:2A:81"},
        )
        assert res_missing.status_code == 401
        assert res_missing.json()["detail"] == "Invalid or missing hardware API key"

        # Case 2: Invalid X-API-Key header
        res_invalid = await client.post(
            "/api/hardware/scan",
            json={"nfc_uid": "04:72:7D:75:D5:2A:81"},
            headers={"X-API-Key": "incorrect-secret-key"},
        )
        assert res_invalid.status_code == 401
        assert res_invalid.json()["detail"] == "Invalid or missing hardware API key"


@pytest.mark.asyncio
async def test_hardware_scan_unregistered_tag(test_db_session_factory):
    """Verify that an unknown NFC UID returns 200 with status 'unregistered_tag'."""
    session_factory, test_engine = test_db_session_factory

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    try:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            random_uid = f"04:FF:EE:DD:{uuid.uuid4().hex[:6].upper()}"
            response = await client.post(
                "/api/hardware/scan",
                json={"nfc_uid": random_uid},
                headers={"X-API-Key": settings.HARDWARE_API_KEY},
            )
            assert response.status_code == 200
            data = response.json()
            assert data["status"] == "unregistered_tag"
            assert data["wear_logged"] is False
            assert data["item_id"] is None
            assert "No clothing item associated" in data["message"]
    finally:
        app.dependency_overrides.pop(get_db, None)
        await test_engine.dispose()


@pytest.mark.asyncio
async def test_hardware_scan_state_machine_and_wear_logging(test_db_session_factory):
    """
    Verify complete state machine cycle:
    1. Initial: Item is 'in_wardrobe' (is_in_closet=True)
    2. Scan 1 -> Transitions to 'in_laundry' (is_in_closet=False) and logs WearLog.
    3. Scan 2 -> Transitions back to 'in_wardrobe' (is_in_closet=True) with NO new WearLog.
    """
    session_factory, test_engine = test_db_session_factory

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    test_uid = f"04:TEST:{uuid.uuid4().hex[:8].upper()}"
    transport = ASGITransport(app=app)

    async with session_factory() as session:
        # Create a test user
        test_user = User(
            email=f"nfc_test_{uuid.uuid4().hex[:6]}@smartwardrobe.app",
            password_hash="testhash",
        )
        session.add(test_user)
        await session.flush()

        # Create a test clothing item starting in wardrobe
        test_item = ClothingItem(
            user_id=test_user.id,
            name="NFC Smart Jacket",
            category="Outerwear",
            color_hex="#1E3A8A",
            season="Winter",
            image_url="https://example.com/smart_jacket.png",
            is_in_closet=True,
            status="in_wardrobe",
            nfc_uid=test_uid,
        )
        session.add(test_item)
        await session.commit()
        await session.refresh(test_item)
        item_id = test_item.id

    try:
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            # -------------------------------------------------------------
            # Scan 1: Wardrobe -> Laundry (Wore item)
            # -------------------------------------------------------------
            res1 = await client.post(
                "/api/hardware/scan",
                json={"nfc_uid": test_uid},
                headers={"X-API-Key": settings.HARDWARE_API_KEY},
            )
            assert res1.status_code == 200
            data1 = res1.json()
            assert data1["status"] == "success"
            assert data1["previous_status"] == "in_wardrobe"
            assert data1["new_status"] == "in_laundry"
            assert data1["wear_logged"] is True
            assert data1["item_id"] == str(item_id)

            # Verify in DB: item is now in_laundry and wear log exists
            async with session_factory() as session:
                refreshed_item = await session.get(ClothingItem, item_id)
                assert refreshed_item.status == "in_laundry"
                assert refreshed_item.is_in_closet is False

                wear_logs = (
                    await session.execute(
                        select(WearLog).where(WearLog.clothing_item_id == item_id)
                    )
                ).scalars().all()
                assert len(wear_logs) == 1

                interactions = (
                    await session.execute(
                        select(InteractionHistory).where(
                            InteractionHistory.clothing_item_id == item_id,
                            InteractionHistory.interaction_type == "wear",
                        )
                    )
                ).scalars().all()
                assert len(interactions) == 1

            # -------------------------------------------------------------
            # Scan 2: Laundry -> Wardrobe (Returned clean)
            # -------------------------------------------------------------
            res2 = await client.post(
                "/api/hardware/scan",
                json={"nfc_uid": test_uid.lower()},  # Test case-insensitivity
                headers={"X-API-Key": settings.HARDWARE_API_KEY},
            )
            assert res2.status_code == 200
            data2 = res2.json()
            assert data2["status"] == "success"
            assert data2["previous_status"] == "in_laundry"
            assert data2["new_status"] == "in_wardrobe"
            assert data2["wear_logged"] is False
            assert data2["item_id"] == str(item_id)

            # Verify in DB: item is back in_wardrobe and NO extra wear log was added
            async with session_factory() as session:
                refreshed_item2 = await session.get(ClothingItem, item_id)
                assert refreshed_item2.status == "in_wardrobe"
                assert refreshed_item2.is_in_closet is True

                wear_logs_after = (
                    await session.execute(
                        select(WearLog).where(WearLog.clothing_item_id == item_id)
                    )
                ).scalars().all()
                assert len(wear_logs_after) == 1  # Still 1, no duplicate wear log

    finally:
        # Cleanup test data
        async with session_factory() as session:
            await session.execute(delete(WearLog).where(WearLog.clothing_item_id == item_id))
            await session.execute(delete(InteractionHistory).where(InteractionHistory.clothing_item_id == item_id))
            await session.execute(delete(ClothingItem).where(ClothingItem.id == item_id))
            await session.execute(delete(User).where(User.id == test_user.id))
            await session.commit()

        app.dependency_overrides.pop(get_db, None)
        await test_engine.dispose()


@pytest.mark.asyncio
async def test_latest_unpaired_tag_flow(test_db_session_factory):
    """
    Verify live unpaired hardware tag workflow:
    1. Scan unregistered tag at /api/hardware/scan
    2. Query /api/hardware/latest-unpaired -> Returns the scanned UID and seconds_ago
    3. Call /api/hardware/clear-unpaired -> Clears the tag
    4. Query /api/hardware/latest-unpaired -> Returns null UID
    """
    session_factory, test_engine = test_db_session_factory

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    try:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            test_unpaired_uid = f"AA:BB:CC:{uuid.uuid4().hex[:6].upper()}"

            # Step 1: Scan unregistered tag
            scan_res = await client.post(
                "/api/hardware/scan",
                json={"nfc_uid": test_unpaired_uid},
                headers={"X-API-Key": settings.HARDWARE_API_KEY},
            )
            assert scan_res.status_code == 200
            assert scan_res.json()["status"] == "unregistered_tag"

            # Step 2: Query latest-unpaired
            unpaired_res = await client.get("/api/hardware/latest-unpaired")
            assert unpaired_res.status_code == 200
            unpaired_data = unpaired_res.json()
            assert unpaired_data["nfc_uid"] == test_unpaired_uid
            assert unpaired_data["seconds_ago"] is not None
            assert unpaired_data["seconds_ago"] >= 0.0

            # Step 3: Clear unpaired
            clear_res = await client.post(f"/api/hardware/clear-unpaired?nfc_uid={test_unpaired_uid}")
            assert clear_res.status_code == 200

            # Step 4: Verify cleared
            after_res = await client.get("/api/hardware/latest-unpaired")
            assert after_res.status_code == 200
            assert after_res.json()["nfc_uid"] is None
    finally:
        app.dependency_overrides.pop(get_db, None)
        await test_engine.dispose()

