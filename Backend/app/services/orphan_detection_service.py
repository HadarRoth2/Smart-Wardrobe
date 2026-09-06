import uuid
import logging
from typing import Dict, List, Any, Optional, Set
import networkx as nx
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models import ClothingItem
from app.services.graph_service import WardrobeGraphBuilder, normalize_category
from app.schemas.orphan import OrphanItem, OrphanAnalysisResult

logger = logging.getLogger(__name__)

FOUNDATIONAL_CATEGORIES: Set[str] = frozenset({"tops", "bottoms", "shoes"})


class OrphanDetectionService:
    """
    Analyzes the user's wardrobe compatibility graph G = (V, E) to identify bottleneck,
    isolated, and underutilized clothing items ('Orphans').
    
    An orphan item:
    1. Condition A (Low Degree / Isolated): degree(u) <= 1 in G.
    2. Condition B (No Valid Outfit): u does not belong to any valid 3-clique
       satisfying the foundational category constraint {'tops', 'bottoms', 'shoes'}.
    """

    def __init__(self, graph_builder: Optional[WardrobeGraphBuilder] = None):
        self.graph_builder = graph_builder or WardrobeGraphBuilder()

    async def build_closet_graph(
        self,
        db: AsyncSession,
        user_id: str | uuid.UUID,
        min_threshold: float = 0.35,
    ) -> nx.Graph:
        """
        Loads all active closet items for the given user, determines pairwise compatibility,
        and constructs a NetworkX graph G.
        """
        user_uuid = uuid.UUID(str(user_id)) if isinstance(user_id, str) else user_id

        stmt = select(ClothingItem).where(
            ClothingItem.user_id == user_uuid,
            ClothingItem.is_in_closet == True,
            ClothingItem.embedding.isnot(None),
        )
        result = await db.execute(stmt)
        clothing_items = result.scalars().all()

        logger.info(f"Loaded {len(clothing_items)} active clothing items for user {user_uuid}")

        # Convert to dictionary format for WardrobeGraphBuilder
        items_dicts: List[Dict[str, Any]] = []
        for it in clothing_items:
            # Coerce embedding
            emb = list(it.embedding) if it.embedding is not None else None
            items_dicts.append({
                "id": str(it.id),
                "name": it.name,
                "category": it.category,
                "color_hex": it.color_hex,
                "season": it.season,
                "style_tags": it.style_tags or [],
                "embedding": emb,
                "image_url": it.image_url,
                "is_in_closet": it.is_in_closet,
            })

        graph = self.graph_builder.build_user_wardrobe_graph(
            items=items_dicts,
            min_threshold=min_threshold,
        )
        logger.info(
            f"Constructed closet graph with {graph.number_of_nodes()} nodes and {graph.number_of_edges()} edges"
        )
        return graph

    def find_orphan_items(
        self,
        graph: nx.Graph,
        user_id: str = "",
    ) -> OrphanAnalysisResult:
        """
        Scans graph G, computes node degrees, enumerates 3-cliques,
        evaluates category constraints, and flags orphan items.
        """
        total_items = graph.number_of_nodes()
        if total_items == 0:
            return OrphanAnalysisResult(
                user_id=str(user_id),
                total_items=0,
                orphan_items=[],
                orphan_count=0,
                graph_summary=self.graph_builder.get_graph_summary(graph),
            )

        # 1. Enumerate all cliques in G and identify valid 3-cliques satisfying {tops, bottoms, shoes}
        node_clique_counts: Dict[str, int] = {str(node): 0 for node in graph.nodes()}

        # Enumerate cliques of size >= 3
        for clique in nx.enumerate_all_cliques(graph):
            if len(clique) < 3:
                continue

            # Check foundational category constraint: {tops, bottoms, shoes} subset of clique categories
            clique_categories = {
                normalize_category(graph.nodes[node_id].get("category"))
                for node_id in clique
            }

            if FOUNDATIONAL_CATEGORIES.issubset(clique_categories):
                # Every node participating in this valid foundational clique gets its counter incremented
                for node_id in clique:
                    node_clique_counts[str(node_id)] += 1

        # 2. Classify Orphan Items
        orphan_items: List[OrphanItem] = []

        for node_id, data in graph.nodes(data=True):
            node_str = str(node_id)
            degree = graph.degree(node_id)
            valid_cliques = node_clique_counts.get(node_str, 0)

            is_low_degree = degree <= 1
            has_no_outfit = valid_cliques == 0

            if is_low_degree or has_no_outfit:
                # Determine specific classification reason
                if is_low_degree and has_no_outfit:
                    reason = "isolated_and_no_outfit"
                elif is_low_degree:
                    reason = "low_degree"
                else:
                    reason = "no_valid_outfit"

                orphan = OrphanItem(
                    item_id=node_str,
                    name=data.get("name", "Unknown Item"),
                    category=normalize_category(data.get("category", "tops")),
                    color_hex=data.get("color_hex", "#000000"),
                    season=data.get("season", "all_season"),
                    image_url=data.get("image_url", ""),
                    degree=degree,
                    valid_3clique_count=valid_cliques,
                    orphan_reason=reason,
                    style_tags=data.get("style_tags", []),
                )
                orphan_items.append(orphan)

        logger.info(
            f"Orphan Analysis: Identified {len(orphan_items)} orphan items out of {total_items} total items"
        )

        return OrphanAnalysisResult(
            user_id=str(user_id),
            total_items=total_items,
            orphan_items=orphan_items,
            orphan_count=len(orphan_items),
            graph_summary=self.graph_builder.get_graph_summary(graph),
        )

    async def analyze_user_orphans(
        self,
        db: AsyncSession,
        user_id: str | uuid.UUID,
        min_threshold: float = 0.35,
    ) -> OrphanAnalysisResult:
        """
        High-level pipeline: builds graph from DB and performs orphan analysis.
        """
        user_str = str(user_id)
        graph = await self.build_closet_graph(
            db=db,
            user_id=user_id,
            min_threshold=min_threshold,
        )
        return self.find_orphan_items(graph=graph, user_id=user_str)
