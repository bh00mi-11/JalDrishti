# JalDrishti: Explainable Water Quality Risk Monitoring for Rural Communities

JalDrishti is a prototype IoT and AI-assisted water quality monitoring platform combining ESP32 sensor telemetry, a FastAPI + MongoDB backend, a React + Vite dashboard, rule-based + autoencoder anomaly detection, SHAP explainability, OpenCV visual verification, and Twilio WhatsApp alerting.

## System Architecture
- **Edge Node (`esp32/water_quality_esp32/`):** ESP32 microcontroller reading analog TDS (`GPIO 35`) and an analog input (`GPIO 34`, coded as `TURBIDITY_PIN`), with manual pH entry (`manualPh`). Wi-Fi and server credentials are stored in an ignored `secrets.h` (see `secrets.example.h`).
- **Backend (`backend/`):** FastAPI server (`main.py`) with Motor (MongoDB), RandomForest + SHAP (`routes/analyze.py`), NumPy `3→2→3` autoencoder (`ml/anomaly.py`), linear trend forecasting, OpenCV HSV visual check (`routes/vision.py`), federated learning simulation (`ml/federated_sim.py`), and Twilio WhatsApp + APScheduler escalation (`routes/alerts.py`).
- **Frontend (`src/`):** React + Vite dashboard (`App.jsx`) with Leaflet GIS map, Chart.js trend charts, and Web Speech API voice assistant.
- **Research Evaluation (`research_evaluation/`):** Reproducible scripts, synthetic datasets, metrics, and 600 DPI IEEE figures.

## Setup & Execution
### 1. Environment Configuration
- Copy `backend/.env.example` to `backend/.env` and fill in MongoDB and Twilio values.
- Copy `esp32/water_quality_esp32/secrets.example.h` to `esp32/water_quality_esp32/secrets.h` and fill in your Wi-Fi SSID/password and backend URL.

### 2. Backend
```powershell
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 3. Frontend
```powershell
npm install
npm run dev
```

### 4. Reproducible Research Evaluation
```powershell
python research_evaluation/scripts/run_anomaly_eval.py
python research_evaluation/scripts/generate_ieee_plots.py
```

## Implemented vs. Simulated / Unverified
- **Verified in Software (Synthetic):** Anomaly detection (`C_Combined_Rules_AE` achieved point F1 `0.6731`, event detection rate `0.7867` across 180 synthetic sequences) and 4-node FedAvg clustering simulation.
- **Implemented but Unverified on Real Hardware/DB:** Sensor ingestion, forecasting, OpenCV vision, SHAP runtime (blocked in Windows sandbox), Twilio WhatsApp webhook/escalation, and ESP32 calibration.

## Current Limitations
- No paired physical hardware bench-test or field dataset is included in this repository.
- Frontend `src/App.jsx` currently calls `/api/anomaly` and `/api/forecast/{id}` instead of `/api/analyze/anomaly` and `/api/analyze/forecast/{id}`.
- Autoencoder is point-wise `3→2→3` (not temporal/LSTM) and misses single-axis TDS jumps without the complementary rule stage.
