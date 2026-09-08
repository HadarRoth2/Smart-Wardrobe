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
from app.core.auth import get_current_user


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
async def test_pair_nfc_success(test_db_session_factory):
    """Verify successfully pairing an NFC tag UID to an existing clothing item."""
    session_factory, test_engine = test_db_session_factory

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    test_uid = f"35:99:F0:{uuid.uuid4().hex[:2].upper()}"
    transport = ASGITransport(app=app)

    async with session_factory() as session:
        test_user = User(
            email=f"pair_test_{uuid.uuid4().hex[:6]}@smartwardrobe.app",
            password_hash="testhash",
        )
        session.add(test_user)
        await session.flush()

        test_item = ClothingItem(
            user_id=test_user.id,
            name="Classic Oxford Shirt",
            category="Tops",
            color_hex="#FFFFFF",
            season="All-Season",
            image_url="https://example.com/shirt.png",
            is_in_closet=True,
            status="in_wardrobe",
            nfc_uid=None,
        )
        session.add(test_item)
        await session.commit()
        await session.refresh(test_item)
        item_id = test_item.id
        user_id = test_user.id

    app.dependency_overrides[get_current_user] = lambda: str(user_id)

    try:
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            res = await client.post(
                f"/api/clothing/{item_id}/pair-nfc",
                json={"nfc_uid": test_uid.lower()},  # Test normalization
            )
            assert res.status_code == 200
            data = res.json()
            assert data["id"] == str(item_id)
            assert data["nfc_uid"] == test_uid.upper()

            # Verify in DB
            async with session_factory() as session:
                refreshed = await session.get(ClothingItem, item_id)
                assert refreshed.nfc_uid == test_uid.upper()
    finally:
        async with session_factory() as session:
            await session.execute(delete(ClothingItem).where(ClothingItem.id == item_id))
            await session.execute(delete(User).where(User.id == user_id))
            await session.commit()

        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_current_user, None)
        await test_engine.dispose()


@pytest.mark.asyncio
async def test_pair_nfc_conflict_already_paired(test_db_session_factory):
    """Verify pairing is rejected with 409 if UID is already in use by another item."""
    session_factory, test_engine = test_db_session_factory

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    shared_uid = f"04:DUPLICATE:{uuid.uuid4().hex[:4].upper()}"
    transport = ASGITransport(app=app)

    async with session_factory() as session:
        test_user = User(
            email=f"pair_conflict_{uuid.uuid4().hex[:6]}@smartwardrobe.app",
            password_hash="testhash",
        )
        session.add(test_user)
        await session.flush()

        item_one = ClothingItem(
            user_id=test_user.id,
            name="First Item With UID",
            category="Tops",
            color_hex="#000000",
            season="Summer",
            image_url="https://example.com/one.png",
            nfc_uid=shared_uid,
        )
        item_two = ClothingItem(
            user_id=test_user.id,
            name="Second Item Wanting Same UID",
            category="Bottoms",
            color_hex="#1E3A8A",
            season="Winter",
            image_url="https://example.com/two.png",
            nfc_uid=None,
        )
        session.add_all([item_one, item_two])
        await session.commit()
        await session.refresh(item_one)
        await session.refresh(item_two)
        item_one_id = item_one.id
        item_two_id = item_two.id
        user_id = test_user.id

    app.dependency_overrides[get_current_user] = lambda: str(user_id)

    try:
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            res = await client.post(
                f"/api/clothing/{item_two_id}/pair-nfc",
                json={"nfc_uid": shared_uid},
            )
            assert res.status_code == 409
            assert "already paired with another item" in res.json()["detail"]
    finally:
        async with session_factory() as session:
            await session.execute(delete(ClothingItem).where(ClothingItem.id.in_([item_one_id, item_two_id])))
            await session.execute(delete(User).where(User.id == user_id))
            await session.commit()

        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_current_user, None)
        await test_engine.dispose()


@pytest.mark.asyncio
async def test_status_override_with_and_without_wear_log(test_db_session_factory):
    """Verify status override to in_laundry (with log_wear) and back to in_wardrobe."""
    session_factory, test_engine = test_db_session_factory

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)

    async with session_factory() as session:
        test_user = User(
            email=f"override_{uuid.uuid4().hex[:6]}@smartwardrobe.app",
            password_hash="testhash",
        )
        session.add(test_user)
        await session.flush()

        test_item = ClothingItem(
            user_id=test_user.id,
            name="Manual Override Jacket",
            category="Outerwear",
            color_hex="#333333",
            season="Winter",
            image_url="https://example.com/jacket.png",
            is_in_closet=True,
            status="in_wardrobe",
        )
        session.add(test_item)
        await session.commit()
        await session.refresh(test_item)
        item_id = test_item.id
        user_id = test_user.id

    app.dependency_overrides[get_current_user] = lambda: str(user_id)

    try:
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            # 1. Override to in_laundry with log_wear = True
            res1 = await client.patch(
                f"/api/clothing/{item_id}/status",
                json={"status": "in_laundry", "log_wear": True},
            )
            assert res1.status_code == 200
            data1 = res1.json()
            assert data1["status"] == "in_laundry"
            assert data1["is_in_closet"] is False

            # Check DB wear logs
            async with session_factory() as session:
                refreshed1 = await session.get(ClothingItem, item_id)
                assert refreshed1.status == "in_laundry"
                assert refreshed1.is_in_closet is False

                wear_logs = (
                    await session.execute(
                        select(WearLog).where(WearLog.clothing_item_id == item_id)
                    )
                ).scalars().all()
                assert len(wear_logs) == 1

            # 2. Override back to in_wardrobe (clean return)
            res2 = await client.patch(
                f"/api/clothes/{item_id}/status",  # Test /clothes alias path
                json={"status": "in_wardrobe", "log_wear": False},
            )
            assert res2.status_code == 200
            data2 = res2.json()
            assert data2["status"] == "in_wardrobe"
            assert data2["is_in_closet"] is True

            # Check DB: no new wear logs
            async with session_factory() as session:
                refreshed2 = await session.get(ClothingItem, item_id)
                assert refreshed2.status == "in_wardrobe"
                assert refreshed2.is_in_closet is True

                wear_logs_after = (
                    await session.execute(
                        select(WearLog).where(WearLog.clothing_item_id == item_id)
                    )
                ).scalars().all()
                assert len(wear_logs_after) == 1
    finally:
        async with session_factory() as session:
            await session.execute(delete(WearLog).where(WearLog.clothing_item_id == item_id))
            await session.execute(delete(InteractionHistory).where(InteractionHistory.clothing_item_id == item_id))
            await session.execute(delete(ClothingItem).where(ClothingItem.id == item_id))
            await session.execute(delete(User).where(User.id == user_id))
            await session.commit()

        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_current_user, None)
        await test_engine.dispose()


@pytest.mark.asyncio
async def test_override_endpoints_404_not_found(test_db_session_factory):
    """Verify 404 for non-existent item UUIDs."""
    session_factory, test_engine = test_db_session_factory

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: str(uuid.uuid4())
    transport = ASGITransport(app=app)
    fake_item_id = uuid.uuid4()

    try:
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            res_pair = await client.post(
                f"/api/clothing/{fake_item_id}/pair-nfc",
                json={"nfc_uid": "04:FA:KE:ID"},
            )
            assert res_pair.status_code == 404
            assert res_pair.json()["detail"] == "Item not found or unauthorized access"

            res_status = await client.patch(
                f"/api/clothing/{fake_item_id}/status",
                json={"status": "in_laundry", "log_wear": False},
            )
            assert res_status.status_code == 404
            assert res_status.json()["detail"] == "Item not found or unauthorized access"
    finally:
        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_current_user, None)
        await test_engine.dispose()
