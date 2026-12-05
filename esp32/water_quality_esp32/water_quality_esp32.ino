/*
 * AI-Based Rural Water Quality Monitoring System (JalDrishti)
 * ESP32 Firmware for Sensor Data Collection
 *
 * BIS IS 10500:2012 Drinking Water Screening Limits (Reference Only):
 *   - TDS:       500 mg/L acceptable (2000 mg/L permissible)
 *   - Turbidity: 1 NTU acceptable (5 NTU permissible) -- DO NOT apply to uncalibrated optical voltage
 *   - pH:        6.5 - 8.5 (measured manually via handheld pH pen)
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include "secrets.h"

// --- Pin Definitions (ADC1 - Wi-Fi compatible) ---
const int TURBIDITY_PIN = 34;   // via 10k/15k voltage divider (0.6x)
const int TDS_PIN = 32;         // analog TDS module, output 0-2.3V (no divider needed)

// --- Calibration & Temperature Configuration (replace after physical calibration) ---
const bool TDS_CALIBRATED = false;
float TDS_CAL = 1.0;                  // Set using handheld TDS pen / standard solution
const float WATER_TEMP_C = 25.0;      // Fixed at 25.0 C (no temperature probe connected)
const float TDS_ZERO_FLOOR_V = 0.150; // ESP32 ADC_11db ~142 mV zero-input floor
const float TDS_MAX_V = 2.30;         // DFRobot Analog TDS V1.0 max output (1000 ppm)

const bool TURB_CALIBRATED = false;
float TURB_CAL_SLOPE = 0.0;           // Configurable slope for future NTU calibration
float TURB_CAL_OFFSET = 0.0;          // Configurable offset for future NTU calibration

// --- pH (manual entry from handheld pH pen) ---
float manualPh = 7.2;

// --- Timing ---
unsigned long lastTime = 0;
unsigned long timerDelay = 10000;

struct TurbidityResult {
  float rawAdc;
  float pinMv;
  float sensorV;
  float outputValue; // uncalibrated sensorV unless TURB_CALIBRATED is true
  const char* status;
};

struct TdsResult {
  int rawAdcMedian;
  int pinMvMedian;
  float compensatedV;
  float tdsPpm;
  const char* status;
};

void setup() {
  Serial.begin(115200);
  analogReadResolution(12); // 0-4095
  analogSetPinAttenuation(TURBIDITY_PIN, ADC_11db);
  analogSetPinAttenuation(TDS_PIN, ADC_11db);

  WiFi.begin(ssid, password);
  Serial.println("Connecting to WiFi...");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nConnected to WiFi. IP: " + WiFi.localIP().toString());
}

TurbidityResult readTurbiditySensor() {
  long sum = 0;
  const int samples = 100;
  for (int i = 0; i < samples; i++) {
    sum += analogRead(TURBIDITY_PIN);
    delay(2);
  }
  float avgRaw = (float)sum / samples;
  float pinMv = avgRaw * (3300.0 / 4095.0);
  float sensorV = (pinMv / 1000.0) / 0.6; // Reverse 10k/15k divider

  const char* status = "UNCALIBRATED_OPTICAL";
  float outVal = sensorV;
  if (avgRaw < 1.0) {
    status = "ZERO_OR_OPEN_CIRCUIT";
    outVal = 0.0;
  } else if (TURB_CALIBRATED) {
    outVal = TURB_CAL_SLOPE * sensorV + TURB_CAL_OFFSET;
    if (outVal < 0) outVal = 0.0;
    status = "CALIBRATED_NTU";
  }

  return { avgRaw, pinMv, sensorV, outVal, status };
}

TdsResult readTdsSensor() {
  const int N = 30;
  int rawBuf[N];
  int mvBuf[N];
  for (int i = 0; i < N; i++) {
    rawBuf[i] = analogRead(TDS_PIN);
    mvBuf[i] = analogReadMilliVolts(TDS_PIN);
    delay(10);
  }
  for (int i = 0; i < N - 1; i++) {
    for (int j = i + 1; j < N; j++) {
      if (mvBuf[j] < mvBuf[i]) { int t = mvBuf[i]; mvBuf[i] = mvBuf[j]; mvBuf[j] = t; }
      if (rawBuf[j] < rawBuf[i]) { int t = rawBuf[i]; rawBuf[i] = rawBuf[j]; rawBuf[j] = t; }
    }
  }

  int rawMed = rawBuf[N / 2];
  int mvMed = mvBuf[N / 2];
  float v = mvMed / 1000.0;
  float comp = 1.0 + 0.02 * (WATER_TEMP_C - 25.0);
  float vc = v / comp;

  if (rawMed == 0 || v <= TDS_ZERO_FLOOR_V) {
    return { rawMed, mvMed, vc, 0.0, "ZERO_FLOOR_OR_IN_AIR" };
  }

  // DFRobot Gravity Analog TDS V1.0 cubic polynomial (0-2.3V, 0-1000 ppm)
  float tds = (133.42 * vc * vc * vc - 255.86 * vc * vc + 857.39 * vc) * 0.5 * TDS_CAL;
  if (tds < 0) tds = 0.0;

  const char* status = TDS_CALIBRATED ? "CALIBRATED" : "UNCALIBRATED";
  if (v > TDS_MAX_V || tds > 1000.0) {
    status = "OUT_OF_RANGE";
  }

  return { rawMed, mvMed, vc, tds, status };
}

void loop() {
  if ((millis() - lastTime) > timerDelay || lastTime == 0) {
    if (WiFi.status() == WL_CONNECTED) {
      TurbidityResult turb = readTurbiditySensor();
      TdsResult tds = readTdsSensor();

      Serial.println("--- LIVE HARDWARE READINGS ---");
      Serial.printf("TDS  | rawADC=%d | pin_mV=%d | vc=%.3fV | tds=%.2f ppm | status=%s\n",
                    tds.rawAdcMedian, tds.pinMvMedian, tds.compensatedV, tds.tdsPpm, tds.status);
      Serial.printf("TURB | rawADC=%.1f | pin_mV=%.1f | sensor_V=%.3fV | out=%.3f | status=%s\n",
                    turb.rawAdc, turb.pinMv, turb.sensorV, turb.outputValue, turb.status);
      Serial.printf("pH   | manual=%.2f (handheld pen)\n", manualPh);

      StaticJsonDocument<384> doc;
      doc["turbidity"] = turb.outputValue;
      doc["tds"] = tds.tdsPpm;
      doc["ph"] = manualPh;
      doc["tds_unit"] = "ppm";
      doc["tds_status"] = tds.status;
      doc["turbidity_unit"] = TURB_CALIBRATED ? "NTU" : "V_uncalibrated";
      doc["turbidity_status"] = turb.status;
      doc["firmware_version"] = "2.1.0-cal-safe";
      doc["raw_tds_mv"] = tds.pinMvMedian;
      doc["raw_turbidity_adc"] = turb.rawAdc;

      String requestBody;
      serializeJson(doc, requestBody);

      HTTPClient http;
      http.begin(serverName);
      http.addHeader("Content-Type", "application/json");
      int httpResponseCode = http.POST(requestBody);
      Serial.printf("HTTP Response code: %d\n", httpResponseCode);
      http.end();
    } else {
      Serial.println("WiFi Disconnected");
    }
    lastTime = millis();
  }
}
