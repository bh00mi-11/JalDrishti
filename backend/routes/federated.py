from fastapi import APIRouter
from ml.federated_sim import run_federated_clustering

router = APIRouter()

@router.get("/run")
async def run_federated():
    """
    Executes Federated Learning (FedAvg) on edge village nodes.
    Ensures that only model parameter weight updates are transmitted and analyzed,
    preserving local data privacy while grouping nodes with correlated updates into clusters.
    """
    result = run_federated_clustering(num_rounds=3, sim_threshold=0.85)
    return result

