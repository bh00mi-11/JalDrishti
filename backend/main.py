from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes import readings, alerts, vision, analyze, federated
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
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

@app.get("/api/health")
async def health_check():
    return {"status": "healthy"}
