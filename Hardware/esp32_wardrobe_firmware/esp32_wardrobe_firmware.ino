#include <Wire.h>
#include <Adafruit_PN532.h>
#include <WiFi.h>
#include <HTTPClient.h>

// Hardware Pin Definitions
#define I2C_SDA 21
#define I2C_SCL 22
#define BUILTIN_LED 2 // Built-in blue LED on ESP32

// Wi-Fi Credentials
const char* WIFI_SSID = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// Backend Ingestion Endpoint
// Set to your computer's local IP address (find via 'ipconfig' in Windows CMD)
const char* SERVER_URL = "http://192.168.1.109:8000/api/hardware/scan";
const char* HARDWARE_API_KEY = "smart-wardrobe-hardware-key-secret";

// Debounce Configuration
const unsigned long DEBOUNCE_COOLDOWN_MS = 3000;
String lastScannedUID = "";
unsigned long lastScanTimestamp = 0;

Adafruit_PN532 nfc(I2C_SDA, I2C_SCL);

void triggerLedSuccess() {
  digitalWrite(BUILTIN_LED, HIGH);
  delay(400);
  digitalWrite(BUILTIN_LED, LOW);
}

void triggerLedFailure() {
  for (int i = 0; i < 3; i++) {
    digitalWrite(BUILTIN_LED, HIGH);
    delay(100);
    digitalWrite(BUILTIN_LED, LOW);
    delay(100);
  }
}

void connectToWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.print("[Wi-Fi] Connecting to network: ");
  Serial.println(WIFI_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long startAttemptTime = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startAttemptTime < 10000) {
    delay(500);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n[Wi-Fi] Connected successfully!");
    Serial.print("[Wi-Fi] Local IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\n[Wi-Fi] Connection failed. Will retry automatically.");
  }
}

void dispatchScanToBackend(String uid) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[HTTP] Error: No Wi-Fi connection. Dispatch aborted.");
    triggerLedFailure();
    return;
  }

  HTTPClient http;
  http.begin(SERVER_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-API-Key", HARDWARE_API_KEY);

  // Construct JSON body
  String requestPayload = "{\"nfc_uid\":\"" + uid + "\"}";

  Serial.println("\n[HTTP] --- Sending Request ---");
  Serial.print("[HTTP] Target URL: ");
  Serial.println(SERVER_URL);
  Serial.print("[HTTP] Payload: ");
  Serial.println(requestPayload);

  int httpResponseCode = http.POST(requestPayload);

  if (httpResponseCode > 0) {
    Serial.print("[HTTP] Server Response Code: ");
    Serial.println(httpResponseCode);
    
    String responseBody = http.getString();
    Serial.print("[HTTP] Server Response Body: ");
    Serial.println(responseBody);

    if (httpResponseCode >= 200 && httpResponseCode < 300) {
      Serial.println("[HTTP] Status: SUCCESS");
      triggerLedSuccess();
    } else {
      Serial.println("[HTTP] Status: Server returned an error");
      triggerLedFailure();
    }
  } else {
    Serial.print("[HTTP] Request failed, error description: ");
    Serial.println(http.errorToString(httpResponseCode).c_str());
    triggerLedFailure();
  }

  Serial.println("[HTTP] ------------------------\n");
  http.end();
}

void setup() {
  Serial.begin(115200);
  while (!Serial);

  pinMode(BUILTIN_LED, OUTPUT);
  digitalWrite(BUILTIN_LED, LOW);

  Serial.println("\n==============================================");
  Serial.println(" Smart Wardrobe - NFC HTTP Dispatcher Client  ");
  Serial.println("==============================================");

  // Initialize PN532
  nfc.begin();
  uint32_t versiondata = nfc.getFirmwareVersion();
  if (!versiondata) {
    Serial.println("ERROR: PN532 module not detected. Halting.");
    while (1);
  }
  nfc.SAMConfig();

  // Connect to Wi-Fi
  connectToWiFi();

  Serial.println("\nReady! Waiting for clothing tags...");
}

void loop() {
  // Reconnect Wi-Fi if connection drops
  if (WiFi.status() != WL_CONNECTED) {
    connectToWiFi();
  }

  uint8_t success;
  uint8_t uid[] = { 0, 0, 0, 0, 0, 0, 0 };
  uint8_t uidLength;

  success = nfc.readPassiveTargetID(PN532_MIFARE_ISO14443A, uid, &uidLength, 500);

  if (success) {
    String currentUID = "";
    for (uint8_t i = 0; i < uidLength; i++) {
      if (i > 0) currentUID += ":";
      if (uid[i] < 0x10) currentUID += "0";
      currentUID += String(uid[i], HEX);
    }
    currentUID.toUpperCase();

    unsigned long currentMillis = millis();

    if (currentUID != lastScannedUID || (currentMillis - lastScanTimestamp >= DEBOUNCE_COOLDOWN_MS)) {
      lastScannedUID = currentUID;
      lastScanTimestamp = currentMillis;

      Serial.println("\n-------------------------------------------");
      Serial.print(">>> TAG DETECTED: ");
      Serial.println(currentUID);

      // Dispatch HTTP POST to server
      dispatchScanToBackend(currentUID);
      Serial.println("-------------------------------------------");
    } else {
      Serial.print(".");
    }
  }
}