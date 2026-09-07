import asyncio
import json
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.database import AsyncSessionLocal
from sqlalchemy import select
from app.models import User, ClothingItem
from app.core.auth import get_current_user

async def main():
    target_user_id = "737cf421-f7b3-40bd-a0fc-c6d72af7eaf7"
    async with AsyncSessionLocal() as db:
        user = (await db.execute(select(User).where(User.id == target_user_id))).scalars().first()
        if not user:
            print("Target user not found")
            return
        user_id = str(user.id)
        print(f"Testing for user: {user.email} (ID: {user_id})")
        
        closet_items = (await db.execute(select(ClothingItem).where(ClothingItem.user_id == user.id))).scalars().all()
        print(f"User has {len(closet_items)} clothing items in closet.")

    async def mock_user():
        return user_id

    app.dependency_overrides[get_current_user] = mock_user

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
            res = await ac.get("/api/wardrobe/gap-analysis?page_size=10")
            print(f"API Response Status: {res.status_code}")
            if res.status_code == 200:
                data = res.json()
                print(f"Wardrobe Health: {data.get('wardrobe_health')}")
                recs = data.get("recommendations", [])
                print(f"Total Recommendations: {len(recs)} (Total Qualified: {data.get('total_candidates')})")
                for i, r in enumerate(recs):
                    print(f"\n[{i+1}] Candidate: {r.get('name')} ({r.get('candidate_id')})")
                    print(f"    Category: {r.get('master_category')}, Color: {r.get('color_family')}")
                    print(f"    Image: {r.get('image_url')}")
                    print(f"    GapScore: {r.get('gap_score')}, DeltaCliques: {r.get('delta_cliques')}, Rescued: {r.get('rescued_orphans_count')}")
                    outfits = r.get("unlocked_outfits", [])
                    print(f"    Unlocked Outfits count: {len(outfits)}")
                    for j, o in enumerate(outfits[:3]):
                        item_names = [f"{it.get('name')} [{it.get('master_category')}]" for it in o.get('items', [])]
                        print(f"      Look #{j+1} ({o.get('style_vibe')}): {' + '.join(item_names)}")
                        print(f"      Look Images: {[it.get('image_url') for it in o.get('items', [])]}")
            else:
                print("Error:", res.text)
    finally:
        app.dependency_overrides.pop(get_current_user, None)

if __name__ == "__main__":
    asyncio.run(main())
