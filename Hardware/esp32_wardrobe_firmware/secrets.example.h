#ifndef SECRETS_H
#define SECRETS_H

// =============================================================================
// Smart Wardrobe ESP32 Firmware - Secrets & Configuration Template
// INSTRUCTIONS:
// 1. Copy this file to "secrets.h" in the same directory:
//    cp secrets.example.h secrets.h
// 2. Fill in your local Wi-Fi credentials, backend server IP, and API key.
// 3. "secrets.h" is gitignored and will never be committed to source control.
// =============================================================================

// Wi-Fi Credentials
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// Backend Ingestion Endpoint
// Set to your computer's local network IP address (e.g. "http://192.168.1.109:8000/api/hardware/scan")
const char* SERVER_URL = "http://192.168.1.109:8000/api/hardware/scan";

// Hardware API Authentication Key (Must match HARDWARE_API_KEY in Backend/.env)
const char* HARDWARE_API_KEY = "smart-wardrobe-hardware-key-secret";

#endif // SECRETS_H
