import numpy as np
from typing import Dict, List, Any

# Simulating 4 village nodes:
# Node A & Node B: Shared river basin / upstream aquifer contamination (high correlation)
# Node C: Independent gradual drift source
# Node D: Clean baseline source
VILLAGE_IDS = [
    "Village A (Borewell 1)",
    "Village B (Hand Pump 2)",
    "Village C (Well 3)",
    "Village D (School Tank)"
]

def generate_local_node_data(seed: int = 42) -> Dict[str, Dict[str, np.ndarray]]:
    """
    Each node holds its own private dataset locally.
    Raw data stays on node and is NEVER sent to the central server.
    Features: [TDS, pH, Turbidity]
    Labels: 0 (Normal/Safe), 1 (Contaminated/Alert)
    """
    rng = np.random.default_rng(seed)
    local_data = {}

    for i, vid in enumerate(VILLAGE_IDS):
        n_samples = 120
        if i in [0, 1]:
            # Villages A & B share correlated upstream industrial / aquifer contamination
            tds = rng.normal(1100, 120, n_samples)
            ph = rng.normal(9.1, 0.4, n_samples)
            turb = rng.normal(14.0, 2.5, n_samples)
            y = np.ones(n_samples)
        elif i == 2:
            # Village C: Moderate independent silt/turbidity drift
            tds = rng.normal(620, 80, n_samples)
            ph = rng.normal(8.0, 0.3, n_samples)
            turb = rng.normal(7.0, 1.2, n_samples)
            y = (tds > 600).astype(float)
        else:
            # Village D: Pristine clean baseline
            tds = rng.normal(240, 30, n_samples)
            ph = rng.normal(7.2, 0.2, n_samples)
            turb = rng.normal(0.9, 0.2, n_samples)
            y = np.zeros(n_samples)

        X = np.column_stack([tds / 1000.0, ph / 14.0, turb / 20.0])
        local_data[vid] = {"X": X, "y": y}

    return local_data

class LocalLogisticNode:
    """Simulates an edge IoT/microcontroller local training routine."""
    def __init__(self, node_id: str, X: np.ndarray, y: np.ndarray):
        self.node_id = node_id
        self.X = X
        self.y = y

    def train_local_epoch(self, global_weights: np.ndarray, global_bias: float, lr: float = 0.05, epochs: int = 5) -> Dict[str, Any]:
        """
        Trains model on local data starting from global weights.
        Returns ONLY weight update delta (weights - global_weights) and bias delta.
        Zero raw readings are transmitted!
        """
        w = global_weights.copy()
        b = float(global_bias)
        n = len(self.X)

        for _ in range(epochs):
            # Forward pass: sigmoid(X @ w + b)
            z = np.clip(np.dot(self.X, w) + b, -15.0, 15.0)
            preds = 1.0 / (1.0 + np.exp(-z))
            errors = preds - self.y

            # Gradients
            grad_w = np.dot(self.X.T, errors) / n
            grad_b = float(np.mean(errors))

            # Update local weights
            w -= lr * grad_w
            b -= lr * grad_b

        # Model parameter update vector: delta = w_local - w_global
        delta_w = w - global_weights
        delta_b = b - global_bias
        flat_update = np.concatenate([delta_w, [delta_b]])

        return {
            "node_id": self.node_id,
            "delta_w": delta_w,
            "delta_b": delta_b,
            "flat_update": flat_update
        }

def cosine_similarity(v1: np.ndarray, v2: np.ndarray) -> float:
    norm1 = np.linalg.norm(v1)
    norm2 = np.linalg.norm(v2)
    if norm1 == 0 or norm2 == 0:
        return 0.0
    return float(np.dot(v1, v2) / (norm1 * norm2))

def run_federated_clustering(num_rounds: int = 3, sim_threshold: float = 0.85) -> Dict[str, Any]:
    """
    Simulates Federated Learning coordination (FedAvg) and updates correlation clustering.
    Zero raw readings leave the edge nodes.
    """
    local_datasets = generate_local_node_data()
    nodes = [LocalLogisticNode(vid, data["X"], data["y"]) for vid, data in local_datasets.items()]

    # Global server parameters: [w_tds, w_ph, w_turb] + bias
    global_weights = np.zeros(3, dtype=float)
    global_bias = 0.0

    last_updates: Dict[str, np.ndarray] = {}

    for r in range(num_rounds):
        round_updates = []
        for node in nodes:
            # Local on-node training
            update = node.train_local_epoch(global_weights, global_bias)
            round_updates.append(update)
            last_updates[node.node_id] = update["flat_update"]

        # FedAvg: Server aggregates parameter updates
        avg_delta_w = np.mean([u["delta_w"] for u in round_updates], axis=0)
        avg_delta_b = float(np.mean([u["delta_b"] for u in round_updates]))

        global_weights += avg_delta_w
        global_bias += avg_delta_b

    # Multi-node Contamination Clustering based on Cosine Similarity of parameter updates
    node_names = list(last_updates.keys())
    visited = set()
    clusters: List[List[str]] = []

    for i in range(len(node_names)):
        n1 = node_names[i]
        if n1 in visited:
            continue
        cluster = [n1]
        visited.add(n1)

        for j in range(i + 1, len(node_names)):
            n2 = node_names[j]
            if n2 not in visited:
                sim = cosine_similarity(last_updates[n1], last_updates[n2])
                if sim >= sim_threshold:
                    cluster.append(n2)
                    visited.add(n2)

        clusters.append(cluster)

    return {
        "rounds": num_rounds,
        "node_updates_only": True,
        "clusters": clusters
    }

