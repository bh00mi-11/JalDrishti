# Water Quality Monitoring Backend

This is the backend for the AI-Based Rural Water Quality Monitoring System.

## Stack
- **Framework**: FastAPI
- **Database**: MongoDB (motor async driver, local instance)
- **Validation**: Pydantic

## Setup Instructions

1. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

2. **MongoDB Local Setup**:
   - Download and install [MongoDB Community Server](https://www.mongodb.com/try/download/community).
   - Start the MongoDB service on your machine (it should run on `localhost:27017` by default).
   - Download and install [MongoDB Compass](https://www.mongodb.com/products/tools/compass).
   - Open MongoDB Compass and connect using the URI: `mongodb://localhost:27017`
   - Create a new database named `water_quality_db` and a collection named `sensor_readings`.

3. **Environment Variables**:
   Ensure you have a `.env` file in the `backend` directory (copied from `.env.example`):
   ```env
   MONGODB_URI=mongodb://localhost:27017/water_quality_db
   DATABASE_NAME=water_quality_db
   ```
   *(Note: To switch to MongoDB Atlas later for deployment, simply replace the `MONGODB_URI` value with your Atlas connection string.)*

4. **Run the server**:
   ```bash
   uvicorn main:app --reload --port 8000
   ```
   The API will be available at `http://localhost:8000`.

## Testing the APIs

You can test the APIs interactively via Swagger UI:
1. Open your browser and navigate to `http://localhost:8000/docs`
2. Use the `POST /api/readings/` endpoint to submit a test reading.
3. Check **MongoDB Compass** inside `water_quality_db` -> `sensor_readings` to see the new data appearing in real-time.

## API Endpoints
- `GET /api/health` - Check API health
- `POST /api/readings/` - Submit a new sensor reading (from ESP32)
- `GET /api/readings/` - Get all readings (limit 100)
- `GET /api/readings/latest` - Get the most recent reading
