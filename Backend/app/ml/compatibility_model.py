"""
Compatibility Scorer Deep Learning Model & In-Memory Startup Manager.
SCRUM-125: In-Memory Startup Loading (eval mode)
SCRUM-126: Fast Batch Inference Engine (<15ms per 1,000 candidate pairs)
"""

import logging
from pathlib import Path
from typing import Any, List, Optional, Tuple, Union
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

logger = logging.getLogger("app.ml.compatibility_model")

# Standard paths for weights file
BASE_DIR = Path(__file__).resolve().parent
DEFAULT_WEIGHTS_DIR = BASE_DIR / "weights"
DEFAULT_WEIGHTS_FILE = DEFAULT_WEIGHTS_DIR / "compatibility_scorer.pth"


class EnhancedCompatibilityScorer(nn.Module):
    """
    Enhanced Compatibility Scorer PyTorch Model Architecture.

    Input:
        v_a (Tensor): (B, 512) normalized clothing embedding A
        v_b (Tensor): (B, 512) normalized clothing embedding B

    Feature Interaction Vector (1025-d):
        - |v_a - v_b| (512-d)
        - v_a * v_b (512-d)
        - Cosine_Sim(v_a, v_b) (1-d)

    Layers:
        Linear(1025, 256) -> BatchNorm1d(256) -> ReLU -> Dropout(0.2)
        -> Linear(256, 64) -> BatchNorm1d(64) -> ReLU -> Dropout(0.2)
        -> Linear(64, 1) -> Sigmoid
    """

    def __init__(self):
        super().__init__()
        self.fc1 = nn.Linear(1025, 256)
        self.bn1 = nn.BatchNorm1d(256)
        self.relu1 = nn.ReLU()
        self.dropout1 = nn.Dropout(0.2)

        self.fc2 = nn.Linear(256, 64)
        self.bn2 = nn.BatchNorm1d(64)
        self.relu2 = nn.ReLU()
        self.dropout2 = nn.Dropout(0.2)

        self.out = nn.Linear(64, 1)
        self.sigmoid = nn.Sigmoid()

    def forward(self, v_a: torch.Tensor, v_b: torch.Tensor) -> torch.Tensor:
        if v_a.dim() == 1:
            v_a = v_a.unsqueeze(0)
        if v_b.dim() == 1:
            v_b = v_b.unsqueeze(0)

        # L2 Normalize input embeddings along feature dimension (-1)
        v_a = F.normalize(v_a, p=2, dim=-1)
        v_b = F.normalize(v_b, p=2, dim=-1)

        abs_diff = torch.abs(v_a - v_b)
        prod = v_a * v_b
        cos_sim = F.cosine_similarity(v_a, v_b, dim=-1).unsqueeze(-1)

        x = torch.cat([abs_diff, prod, cos_sim], dim=-1)

        x = self.fc1(x)
        x = self.bn1(x)
        x = self.relu1(x)
        x = self.dropout1(x)

        x = self.fc2(x)
        x = self.bn2(x)
        x = self.relu2(x)
        x = self.dropout2(x)

        x = self.out(x)
        x = self.sigmoid(x)
        return x


class CompatibilityScorerManager:
    """
    Singleton Manager for preloading Compatibility Scorer model weights on startup
    and executing ultra-fast vectorized batch inferences.
    """
    _instance: Optional["CompatibilityScorerManager"] = None

    def __new__(cls) -> "CompatibilityScorerManager":
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance.model = None
            cls._instance.device = torch.device("cpu")
        return cls._instance

    def find_weights_file(self, weights_path: Optional[Union[str, Path]] = None) -> Path:
        """
        Locate weights file cleanly, handling names like `compatibility_scorer (1).pth` or misplaced files.
        """
        if weights_path:
            p = Path(weights_path)
            if p.is_file():
                return p

        # 1. Check default location
        if DEFAULT_WEIGHTS_FILE.is_file():
            return DEFAULT_WEIGHTS_FILE

        # 2. Check weights directory for candidate matching files
        if DEFAULT_WEIGHTS_DIR.is_dir():
            candidates = list(DEFAULT_WEIGHTS_DIR.glob("*compatibility_scorer*.pth"))
            if candidates:
                return candidates[0]
            pth_files = list(DEFAULT_WEIGHTS_DIR.glob("*.pth"))
            if pth_files:
                return pth_files[0]

        # 3. Recursive search in app/ml directory
        for pth in BASE_DIR.rglob("*.pth"):
            return pth

        raise FileNotFoundError(f"Compatibility Scorer weights file not found in {DEFAULT_WEIGHTS_DIR}")

    def load_model(self, weights_path: Optional[Union[str, Path]] = None) -> EnhancedCompatibilityScorer:
        """
        Load weights into EnhancedCompatibilityScorer and set strictly to eval() mode.
        """
        w_path = self.find_weights_file(weights_path)
        logger.info(f"[ML] Loading compatibility scorer weights from {w_path}")

        model = EnhancedCompatibilityScorer()
        try:
            state_dict = torch.load(w_path, map_location=self.device, weights_only=True)
        except TypeError:
            state_dict = torch.load(w_path, map_location=self.device)

        model.load_state_dict(state_dict)
        model.eval()  # Strictly set eval mode
        self.model = model.to(self.device)
        logger.info("[ML] Compatibility Scorer model loaded successfully in eval() mode.")
        return self.model

    def get_model(self) -> EnhancedCompatibilityScorer:
        """
        Get loaded singleton model instance, auto-loading if not loaded yet.
        """
        if self.model is None:
            self.load_model()
        return self.model

    def predict_batch(
        self,
        vecs_a: Union[np.ndarray, torch.Tensor, List[Any]],
        vecs_b: Union[np.ndarray, torch.Tensor, List[Any]],
    ) -> np.ndarray:
        """
        Vectorized batch inference running under torch.inference_mode().
        Accepts batches of pairs as stacked tensors/arrays/lists.
        Returns 1D numpy array of float scores in [0.0, 1.0].
        Completes 1,000 candidate pairs in < 15ms.
        """
        model = self.get_model()

        if vecs_a is None or vecs_b is None:
            return np.array([], dtype=np.float32)

        if isinstance(vecs_a, torch.Tensor):
            t_a = vecs_a.to(dtype=torch.float32, device=self.device)
        else:
            arr_a = np.asarray(vecs_a, dtype=np.float32)
            if arr_a.size == 0:
                return np.array([], dtype=np.float32)
            t_a = torch.from_numpy(arr_a).to(self.device)

        if isinstance(vecs_b, torch.Tensor):
            t_b = vecs_b.to(dtype=torch.float32, device=self.device)
        else:
            arr_b = np.asarray(vecs_b, dtype=np.float32)
            if arr_b.size == 0:
                return np.array([], dtype=np.float32)
            t_b = torch.from_numpy(arr_b).to(self.device)

        if t_a.numel() == 0 or t_b.numel() == 0:
            return np.array([], dtype=np.float32)

        if t_a.dim() == 1:
            t_a = t_a.unsqueeze(0)
        if t_b.dim() == 1:
            t_b = t_b.unsqueeze(0)

        with torch.inference_mode():
            output = model(t_a, t_b)
            scores = output.squeeze(-1).cpu().numpy()

        if scores.ndim == 0:
            scores = np.array([float(scores)], dtype=np.float32)

        return np.clip(scores, 0.0, 1.0)

    def predict_pair(
        self,
        vec_a: Optional[Union[List[float], np.ndarray, torch.Tensor]],
        vec_b: Optional[Union[List[float], np.ndarray, torch.Tensor]],
    ) -> float:
        """
        Predict compatibility score for a single pair of 512-d embedding vectors.
        Returns a float score in [0.0, 1.0].
        """
        if vec_a is None or vec_b is None:
            return 0.5

        scores = self.predict_batch([vec_a], [vec_b])
        if scores.size == 0:
            return 0.5
        return float(scores[0])


def get_compatibility_manager() -> CompatibilityScorerManager:
    """Helper function to get the singleton manager."""
    return CompatibilityScorerManager()


def get_compatibility_model() -> EnhancedCompatibilityScorer:
    """Helper function to get or load the singleton PyTorch model."""
    return get_compatibility_manager().get_model()
