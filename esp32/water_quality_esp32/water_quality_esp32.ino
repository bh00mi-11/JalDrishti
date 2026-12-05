/*
 * AI-Based Rural Water Quality Monitoring System
 * ESP32 Firmware for Sensor Data Collection
 *
 * HARDWARE SAFETY WARNING:
 * Do NOT assume every sensor can directly connect to an ESP32 ADC.
 * The ESP32 ADC pins can only safely read up to 3.3V.
 * If your sensor output can exceed 3.3V (e.g., typical 5V sensors),
 * YOU MUST use an appropriate voltage divider or level-shifting circuit!
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

#include "secrets.h"

// --- Pin Definitions ---
const int TURBIDITY_PIN = 34;   // via 10k/15k voltage divider
const int TDS_PIN = 35;         // analog TDS module, output 0-2.3V (no divider needed)

// --- TDS settings ---
float TDS_CAL = 1.0;                  // change after calibrating against the handheld TDS pen
const float WATER_TEMP_C = 25.0;      // no temperature sensor, so fixed at 25 C

// --- pH (manual entry from the pH pen) ---
float manualPh = 7.2;                 // set this to the pen's reading before the demo

// --- Timing ---
unsigned long lastTime = 0;
unsigned long timerDelay = 10000;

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
  Serial.println("");
  Serial.print("Connected to WiFi network with IP Address: ");
  Serial.println(WiFi.localIP());

  Serial.println("Timer set to 10 seconds. Waiting to publish the first reading...");
}

float readTurbiditySensor() {
  // 1. Oversampling / Filtering to reduce ADC noise
  long sum = 0;
  int samples = 100;
  for (int i = 0; i < samples; i++) {
    sum += analogRead(TURBIDITY_PIN);
    delay(2);
  }
  float avgRaw = (float)sum / samples;

  // 2. Convert raw ADC (0-4095) to Voltage at the ESP32 Pin (0-3.3V)
  float pinVoltage = avgRaw * (3.3 / 4095.0);

  // 3. Reverse the Voltage Divider (10k / 15k): 15 / 25 = 0.6
  float sensorVoltage = pinVoltage / 0.6;

  // 4. Demo conversion to an NTU-like range (replace with a real calibration curve later)
  float mockNtu = (5.0 - sensorVoltage) * 20.0;
  if (mockNtu < 0) mockNtu = 0;

  return mockNtu;
}

float readTdsSensor() {
  // 1. Take 30 readings in millivolts and use the median to remove spikes
  const int N = 30;
  int buf[N];
  for (int i = 0; i < N; i++) {
    buf[i] = analogReadMilliVolts(TDS_PIN);
    delay(10);
  }
  for (int i = 0; i < N - 1; i++) {
    for (int j = i + 1; j < N; j++) {
      if (buf[j] < buf[i]) { int t = buf[i]; buf[i] = buf[j]; buf[j] = t; }
    }
  }
  float v = buf[N / 2] / 1000.0;   // volts at the pin

  // 2. Temperature compensation
  float comp = 1.0 + 0.02 * (WATER_TEMP_C - 25.0);
  float vc = v / comp;

  // 3. Voltage to ppm
  float tds = (133.42 * vc * vc * vc - 255.86 * vc * vc + 857.39 * vc) * 0.5;
  if (tds < 0) tds = 0;

  return tds * TDS_CAL;
}

void loop() {
  if ((millis() - lastTime) > timerDelay || lastTime == 0) {
    if (WiFi.status() == WL_CONNECTED) {
      HTTPClient http;

      // Read live sensor data
      float liveTurbidity = readTurbiditySensor();
      float liveTds = readTdsSensor();

      Serial.println("--- LIVE HARDWARE READINGS ---");
      Serial.print("Turbidity: "); Serial.println(liveTurbidity);
      Serial.print("TDS (ppm): "); Serial.println(liveTds);
      Serial.print("pH (manual): "); Serial.println(manualPh);

      // Prepare JSON payload
      StaticJsonDocument<200> doc;
      doc["turbidity"] = liveTurbidity;
      doc["tds"] = liveTds;
      doc["ph"] = manualPh;

      String requestBody;
      serializeJson(doc, requestBody);

      // Send HTTP POST request
      http.begin(serverName);
      http.addHeader("Content-Type", "application/json");

      int httpResponseCode = http.POST(requestBody);

      Serial.print("HTTP Response code: ");
      Serial.println(httpResponseCode);

      http.end();
    }
    else {
      Serial.println("WiFi Disconnected");
    }
    lastTime = millis();
  }
}