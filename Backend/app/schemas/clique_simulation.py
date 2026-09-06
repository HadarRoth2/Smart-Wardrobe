from typing import List, Optional
from pydantic import BaseModel, Field


class CandidateSimulationResult(BaseModel):
    """
    Result of fast incremental clique simulation (Delta Cliques) for a single candidate shopping item.
    """
    candidate_id: str = Field(..., description="Unique catalog item ID")
    candidate_name: str = Field(..., description="Display title of the candidate item")
    candidate_category: str = Field(..., description="Normalized master category of the candidate item")
    compatible_neighbors_count: int = Field(..., description="Number of compatible items |N(c)| in user's closet")
    delta_clique_count: int = Field(..., description="Number of newly formed valid foundational cliques containing candidate")
    rescued_orphan_ids: List[str] = Field(default_factory=list, description="IDs of previously orphan closet items included in newly formed cliques")
    rescued_orphan_count: int = Field(..., description="Total count of distinct orphan items rescued by this candidate")
    new_cliques: List[List[str]] = Field(default_factory=list, description="List of item ID lists representing the newly formed complete outfits")
    average_new_clique_weight: float = Field(default=0.0, description="Average edge/compatibility weight across the newly formed cliques")


class SimulationBatchResult(BaseModel):
    """
    Batch simulation results across multiple candidate shopping items.
    """
    user_id: str = Field(..., description="Target user identifier")
    total_candidates_simulated: int = Field(..., description="Total number of candidates evaluated")
    candidate_results: List[CandidateSimulationResult] = Field(..., description="Simulation metrics per candidate item")
