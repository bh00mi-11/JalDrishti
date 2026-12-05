import os
os.environ["TF_ENABLE_ONEDNN_OPTS"] = "0"
os.environ["TF_CPP_MIN_LOG_LEVEL"] = "3"

import numpy as np
from pathlib import Path
import tensorflow as tf
from tensorflow.keras import layers, models

def main():
    np.random.seed(42)
    tf.random.set_seed(42)

    # 1. Generate normal-range water readings only
    # Normal WHO/IS 10500 ranges:
    # TDS: 150 - 450 ppm
    # pH: 6.8 - 7.8
    # Turbidity: 0.2 - 2.5 NTU
    n_samples = 4000
    tds = np.random.uniform(150.0, 450.0, n_samples)
    ph = np.random.uniform(6.8, 7.8, n_samples)
    turbidity = np.random.uniform(0.2, 2.5, n_samples)

    X = np.column_stack([tds, ph, turbidity]).astype(np.float32)

    # Normalization parameters (mean & std)
    mean = np.mean(X, axis=0)
    std = np.std(X, axis=0) + 1e-7

    X_norm = (X - mean) / std

    # 2. Build small Keras autoencoder: 3 -> 2 -> 3
    input_layer = layers.Input(shape=(3,), name="input")
    # Encoder: 3 -> 2
    encoded = layers.Dense(2, activation="relu", name="encoder")(input_layer)
    # Decoder: 2 -> 3
    decoded = layers.Dense(3, activation="linear", name="decoder")(encoded)

    autoencoder = models.Model(inputs=input_layer, outputs=decoded)
    autoencoder.compile(optimizer="adam", loss="mse")

    autoencoder.fit(X_norm, X_norm, epochs=40, batch_size=32, verbose=0)

    # 3. Compute reconstruction errors on normal data to determine threshold
    preds_norm = autoencoder.predict(X_norm, verbose=0)
    rec_errors = np.mean(np.square(X_norm - preds_norm), axis=1)

    # Threshold set at 99.5th percentile of normal reconstruction error
    threshold = float(np.percentile(rec_errors, 99.5))

    # Extract weights & biases
    # Encoder: W1 (3x2), b1 (2,)
    # Decoder: W2 (2x3), b2 (3,)
    encoder_layer = autoencoder.get_layer("encoder")
    decoder_layer = autoencoder.get_layer("decoder")

    W1, b1 = encoder_layer.get_weights()
    W2, b2 = decoder_layer.get_weights()

    output_dir = Path(__file__).resolve().parent
    output_dir.mkdir(parents=True, exist_ok=True)
    save_path = output_dir / "autoencoder.npz"

    np.savez(
        save_path,
        W1=W1.astype(np.float32),
        b1=b1.astype(np.float32),
        W2=W2.astype(np.float32),
        b2=b2.astype(np.float32),
        mean=mean.astype(np.float32),
        std=std.astype(np.float32),
        threshold=np.float32(threshold)
    )

    print(f"Autoencoder trained. Weights and threshold ({threshold:.5f}) saved to {save_path}")

if __name__ == "__main__":
    main()
