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
                orphans = data.get("orphan_items", [])
                print(f"Detected Orphan Items in Closet ({len(orphans)}):")
                for o in orphans:
                    print(f"  - [{o.get('item_id')}] {o.get('name')} ({o.get('category')}): {o.get('valid_3clique_count')} existing looks, reason: {o.get('orphan_reason')}")

                recs = data.get("recommendations", [])
                print(f"\nTotal Global Recommendations: {len(recs)} (Total Qualified: {data.get('total_candidates')})")
                for i, r in enumerate(recs[:3]):
                    print(f"[{i+1}] Candidate: {r.get('name')} ({r.get('candidate_id')}) - Score: {r.get('gap_score')}, Unlocked: {len(r.get('unlocked_outfits', []))}")

                # Test Targeted Rescue for first orphan
                if orphans:
                    target_orphan = orphans[0]
                    target_id = target_orphan.get("item_id")
                    print(f"\n==========================================")
                    print(f"Testing TARGETED RESCUE for orphan: {target_orphan.get('name')} (ID: {target_id})")
                    print(f"==========================================")
                    res_targeted = await ac.get(f"/api/wardrobe/gap-analysis?target_orphan_id={target_id}&page_size=5")
                    print(f"Targeted API Response Status: {res_targeted.status_code}")
                    if res_targeted.status_code == 200:
                        t_data = res_targeted.json()
                        t_recs = t_data.get("recommendations", [])
                        print(f"Found {len(t_recs)} targeted rescue candidates for {target_orphan.get('name')}:")
                        for idx, tr in enumerate(t_recs):
                            print(f"\n  [{idx+1}] Candidate: {tr.get('name')} ({tr.get('master_category')})")
                            print(f"      Delta Looks for this orphan: {tr.get('delta_cliques')}")
                            t_outfits = tr.get("unlocked_outfits", [])
                            print(f"      Unlocked Outfits count: {len(t_outfits)}")
                            for k, lo in enumerate(t_outfits[:2]):
                                piece_desc = [f"{p.get('name')} {'[TARGET ORPHAN]' if p.get('id') == target_id else ('[CANDIDATE]' if p.get('is_candidate') else '')}" for p in lo.get('items', [])]
                                vibe = (lo.get('style_vibe') or '').encode('ascii', 'replace').decode('ascii')
                                print(f"        Look #{k+1} ({vibe}): {' + '.join(piece_desc)}")
            else:
                print("Error:", res.text)
    finally:
        app.dependency_overrides.pop(get_current_user, None)

if __name__ == "__main__":
    asyncio.run(main())
