from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

REPO_ROOT = Path(__file__).resolve().parents[2]
EVAL_DIR = REPO_ROOT / "research_evaluation"
FIG_DIR = EVAL_DIR / "figures"
FIG_DIR.mkdir(parents=True, exist_ok=True)

plt.rcParams.update({
    "font.family": "serif",
    "font.size": 9,
    "axes.edgecolor": "black",
    "axes.linewidth": 0.8,
})


def save_ieee(fig, name: str):
    fig.tight_layout()
    fig.savefig(FIG_DIR / f"{name}.png", dpi=600, bbox_inches="tight")
    fig.savefig(FIG_DIR / f"{name}.svg", bbox_inches="tight")
    plt.close(fig)


def plot_anomaly_comparison():
    df = pd.read_csv(EVAL_DIR / "anomaly_summary_metrics.csv")
    methods = ["Rules Only", "Autoencoder Only", "Combined"]
    metrics = ["precision", "recall", "f1", "event_detection_rate"]
    labels = ["Precision", "Recall", "F1-Score", "Event Det. Rate"]
    hatches = ["", "///", "...", "xxx"]
    colors = ["#222222", "#666666", "#aaaaaa", "#eeeeee"]

    x = np.arange(len(methods))
    width = 0.19
    fig, ax = plt.subplots(figsize=(5.2, 3.0))
    for i, (m, lbl, h, c) in enumerate(zip(metrics, labels, hatches, colors)):
        vals = df[m].values
        bars = ax.bar(x + (i - 1.5) * width, vals, width, label=lbl, color=c, edgecolor="black", hatch=h, linewidth=0.7)
        for b in bars:
            ax.text(b.get_x() + b.get_width() / 2, b.get_height() + 0.02, f"{b.get_height():.2f}",
                    ha="center", va="bottom", fontsize=7, rotation=90)

    ax.set_xticks(x)
    ax.set_xticklabels(methods)
    ax.set_ylim(0, 1.18)
    ax.set_ylabel("Score")
    ax.set_title("Anomaly Detection Comparison (Synthetic Held-Out Set)")
    ax.legend(frameon=True, edgecolor="black", fontsize=7.5, ncol=2, loc="upper left")
    ax.grid(axis="y", linestyle=":", linewidth=0.5, color="#888888")
    save_ieee(fig, "fig1_anomaly_comparison")


def plot_shap_local():
    df = pd.read_csv(EVAL_DIR / "shap_case_results.csv")
    row = df[df["case_id"] == "SHAP_05_Combined"].iloc[0]
    feats = ["TDS", "pH (Synthetic)", "Turbidity"]
    vals = [row["shap_tds"], row["shap_ph"], row["shap_turbidity"]]

    fig, ax = plt.subplots(figsize=(4.6, 2.5))
    y = np.arange(len(feats))
    colors = ["#333333" if v >= 0 else "#cccccc" for v in vals]
    hatches = ["///" if v >= 0 else "" for v in vals]
    bars = ax.barh(y, vals, color=colors, edgecolor="black", height=0.5)
    for b, h in zip(bars, hatches):
        b.set_hatch(h)
    ax.axvline(0, color="black", linewidth=0.8)
    ax.set_yticks(y)
    ax.set_yticklabels(feats)
    ax.set_xlabel("SHAP Contribution (Probability Scale)")
    ax.set_title(f"Local SHAP Attribution: {row['case_id']} ({row['predicted_class']})")
    ax.grid(axis="x", linestyle=":", linewidth=0.5, color="#888888")
    save_ieee(fig, "fig2_shap_local")


def plot_shap_global():
    df = pd.read_csv(EVAL_DIR / "shap_summary_metrics.csv")
    fig, ax = plt.subplots(figsize=(4.2, 2.5))
    x = np.arange(len(df))
    ax.bar(x, df["mean_abs_shap"], color="#555555", edgecolor="black", hatch="///", width=0.45)
    for i, v in enumerate(df["mean_abs_shap"]):
        ax.text(i, v + 0.005, f"{v:.4f}", ha="center", va="bottom", fontsize=8)
    ax.set_xticks(x)
    ax.set_xticklabels(["TDS", "pH (Synth.)", "Turbidity"])
    ax.set_ylim(0, max(df["mean_abs_shap"]) * 1.25)
    ax.set_ylabel("Mean |SHAP Value|")
    ax.set_title("Global Feature Importance (Evaluation Set)")
    ax.grid(axis="y", linestyle=":", linewidth=0.5, color="#888888")
    save_ieee(fig, "fig3_shap_global")


if __name__ == "__main__":
    plot_anomaly_comparison()
    plot_shap_local()
    plot_shap_global()
    print("Generated 600 DPI PNG and SVG IEEE plots in", FIG_DIR)
