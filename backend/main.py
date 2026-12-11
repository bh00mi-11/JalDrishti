from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes import readings, alerts, vision, analyze, federated, manual_ph, screening, villages, auth, villages
from contextlib import asynccontextmanager
from database import db

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure MongoDB indexes for persistent collections
    try:
        await db["sensor_readings"].create_index([("timestamp", -1)])
        await db["manual_ph_readings"].create_index([("sample_id", 1)])
        await db["screening_results"].create_index([("created_at", -1)])
        await db["alerts"].create_index([("sent_at", -1)])
        await db["alert_responses"].create_index([("alert_id", 1)])
        await db["alert_escalations"].create_index([("alert_id", 1)], unique=True)
    except Exception:
        pass
    # Start APScheduler on app startup
    alerts.scheduler.start()
    yield
    # Shutdown on exit
    alerts.scheduler.shutdown()

app = FastAPI(
    title="Water Quality Monitoring API",
    description="API for receiving and serving rural water quality sensor data",
    version="1.0.0",
    lifespan=lifespan
)

# Configure CORS
origins = [
    "http://localhost:5173",  # React default
    "http://localhost:3000",
    "*" # allowing all for prototype ease, lock down for prod
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(readings.router, prefix="/api/readings", tags=["Readings"])
app.include_router(alerts.router, prefix="/api/alerts", tags=["Alerts"])
app.include_router(vision.router, prefix="/api/vision", tags=["Vision"])
app.include_router(analyze.router, prefix="/api/analyze", tags=["Analyze"])
app.include_router(federated.router, prefix="/api/federated", tags=["Federated"])
app.include_router(manual_ph.router, prefix="/api/manual-ph", tags=["Manual pH"])
app.include_router(screening.router, prefix="/api/screening", tags=["Screening"])
app.include_router(villages.router, prefix="/api/villages", tags=["Villages"])
app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
app.include_router(villages.router, prefix="/api/villages", tags=["Villages"])
app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])

@app.get("/api/health")
async def health_check():
    return {"status": "healthy"}
