import asyncio
import sys
import time
from pathlib import Path
import cv2
import numpy as np

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "backend"))

from ml.federated_sim import run_federated_clustering
from routes.vision import analyze_visual


def run_forecasting_test():
    rng = np.random.default_rng(42)
    ols_errs, pers_errs = [], []
    for _ in range(10):
        slope_true = rng.uniform(5.0, 25.0)
        y = 300.0 + slope_true * np.arange(19) + rng.normal(0, 8.0, 19)
        y_hist, y_future = y[:14], y[14:]
        m, b = np.polyfit(np.arange(14), y_hist, 1)
        ols_pred = m * np.arange(14, 19) + b
        pers_pred = np.full(5, y_hist[-1])
        ols_errs.append(np.abs(y_future - ols_pred))
        pers_errs.append(np.abs(y_future - pers_pred))
    print("=== FORECASTING (SYNTHETIC 14->5) ===")
    print(f"OLS Linear Regression MAE: {np.mean(ols_errs):.2f} ppm | RMSE: {np.sqrt(np.mean(np.square(ols_errs))):.2f} ppm")
    print(f"Persistence Baseline MAE:  {np.mean(pers_errs):.2f} ppm | RMSE: {np.sqrt(np.mean(np.square(pers_errs))):.2f} ppm")


async def run_vision_test():
    clear_img = np.full((120, 120, 3), 230, dtype=np.uint8)
    muddy_img = np.full((120, 120, 3), (30, 70, 120), dtype=np.uint8)

    class DummyUpload:
        def __init__(self, data: bytes):
            self._data = data
        async def read(self):
            return self._data

    print("\n=== IMAGE VERIFICATION (SYNTHETIC IMAGES) ===")
    for name, img in [("synthetic_clear", clear_img), ("synthetic_muddy", muddy_img)]:
        _, buf = cv2.imencode(".png", img)
        t0 = time.perf_counter()
        res = await analyze_visual(DummyUpload(buf.tobytes()))
        ms = (time.perf_counter() - t0) * 1000.0
        print(f"{name}: {res} | time={ms:.2f} ms")


def run_federated_test():
    t0 = time.perf_counter()
    res = run_federated_clustering(num_rounds=3, sim_threshold=0.85)
    ms = (time.perf_counter() - t0) * 1000.0
    print("\n=== FEDERATED LEARNING SIMULATION ===")
    print(f"Result: {res} | time={ms:.2f} ms")


if __name__ == "__main__":
    run_forecasting_test()
    asyncio.run(run_vision_test())
    run_federated_test()
