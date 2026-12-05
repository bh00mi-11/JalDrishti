from fastapi import APIRouter, File, UploadFile, HTTPException
import cv2
import numpy as np

router = APIRouter()

@router.post("/analyze")
async def analyze_visual(file: UploadFile = File(...)):
    try:
        # Read the uploaded file bytes
        contents = await file.read()
        nparr = np.frombuffer(contents, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if img is None:
            raise HTTPException(status_code=400, detail="Invalid image file format.")

        # Instead of Laplacian variance (which mistakenly identifies textured mud as "Clear"),
        # we will use color saturation and brightness (HSV color space) as a better prototype heuristic.
        # Muddy/contaminated water is typically discolored (high saturation of brown/yellow) 
        # and darker (lower value/brightness) compared to clear water.
        
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
        mean_saturation = np.mean(hsv[:, :, 1])
        mean_brightness = np.mean(hsv[:, :, 2])

        if mean_saturation > 100 or mean_brightness < 60:
            visual_class = "Highly Cloudy"
            confidence = 88
            description = "High discoloration or opacity detected (likely muddy or heavily contaminated)."
        elif mean_saturation > 50:
            visual_class = "Cloudy"
            confidence = 82
            description = "Significant discoloration detected, indicating cloudiness."
        elif mean_brightness < 120:
            visual_class = "Slightly Cloudy"
            confidence = 75
            description = "Sample appears slightly dark or opaque."
        else:
            visual_class = "Clear"
            confidence = 90
            description = "Sample exhibits high brightness and low discoloration (appears clear)."

        return {
            "visual_class": visual_class,
            "confidence": confidence,
            "description": description
        }

    except Exception as e:
        print(f"Vision Analysis Error: {e}")
        raise HTTPException(status_code=500, detail="Error analyzing image.")
