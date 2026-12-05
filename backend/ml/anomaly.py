import numpy as np
from pathlib import Path
from typing import Tuple, Dict, Any

_weights = None

def get_autoencoder_weights() -> Dict[str, np.ndarray]:
    global _weights
    if _weights is None:
        npz_path = Path(__file__).resolve().parent / "autoencoder.npz"
        if not npz_path.exists():
            from ml.train_autoencoder import main as train_ae
            train_ae()
        data = np.load(npz_path)
        _weights = {
            "W1": data["W1"],
            "b1": data["b1"],
            "W2": data["W2"],
            "b2": data["b2"],
            "mean": data["mean"],
            "std": data["std"],
            "threshold": float(data["threshold"])
        }
    return _weights

def compute_reconstruction_error(tds: float, ph: float, turbidity: float) -> Tuple[float, bool, float]:
    """
    Computes reconstruction error using NumPy only without TensorFlow.
    Returns: (reconstruction_error, is_anomaly, threshold)
    """
    w = get_autoencoder_weights()
    x = np.array([tds, ph, turbidity], dtype=np.float32)

    # Normalize input
    x_norm = (x - w["mean"]) / w["std"]

    # Forward pass:
    # 1. Encoded = relu(x_norm @ W1 + b1)
    hidden = np.maximum(0.0, np.dot(x_norm, w["W1"]) + w["b1"])

    # 2. Decoded = hidden @ W2 + b2 (linear activation)
    reconstructed_norm = np.dot(hidden, w["W2"]) + w["b2"]

    # Mean Squared Reconstruction Error
    mse = float(np.mean(np.square(x_norm - reconstructed_norm)))
    threshold = w["threshold"]
    is_anomaly = bool(mse > threshold)

    return mse, is_anomaly, threshold
