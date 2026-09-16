# 📡 ESP32 Smart Wardrobe NFC Firmware

A comprehensive setup, hardware wiring, and deployment guide for the IoT edge device of the **Smart Wardrobe** system.

---

## 🎯 Role in the Architecture

The hardware module is powered by an **ESP32 microcontroller** paired with an **Adafruit PN532 NFC/RFID reader** over **I2C**.  
Its primary function is to detect real-time clothing check-ins and check-outs using passive NFC tags (e.g., NTAG215 stickers or cards attached to garment hangers/tags):

1. **Tag Reading**: Scans the unique hardware UID (`nfc_uid`) of clothing items.
2. **Secure HTTP Ingestion**: Dispatches an authenticated HTTP POST payload to the FastAPI backend (`/api/hardware/scan`) over local Wi-Fi.
3. **Automatic State Management**: Toggles item availability (`in_wardrobe` ⇋ `in_laundry`) and logs garment wear history.
4. **Visual Feedback**: Provides immediate visual status via the built-in onboard LED.

---

## 🔌 Bill of Materials (BOM)

| Component | Description | Quantity |
| :--- | :--- | :--- |
| **ESP32 Development Board** | 30/38-pin NodeMCU ESP-WROOM-32 with integrated 2.4GHz Wi-Fi | 1 |
| **Adafruit PN532 NFC Module** | 13.56MHz RFID/NFC transceiver supporting I2C/SPI/UART | 1 |
| **NFC Tags (NTAG215 / Mifare)** | Adhesive or card tags attached to clothing hangers | As needed |
| **Jumper Wires** | Female-to-Female jumper wires for I2C wiring | 4 |
| **Micro-USB / Type-C Cable** | Data cable for flashing firmware and powering the ESP32 | 1 |

---

## 🛠️ Hardware Wiring & Pinout

The ESP32 communicates with the PN532 module using the standard hardware **I2C** interface:

```
+-------------------+                 +-------------------+
|    ESP32 Board    |                 |   PN532 Module    |
|                   |                 |                   |
|           3.3V/5V | --------------> | VCC               |
|               GND | --------------> | GND               |
|       GPIO 21 SDA | --------------> | SDA               |
|       GPIO 22 SCL | --------------> | SCL               |
+-------------------+                 +-------------------+
```

### Pinout Table

| ESP32 Pin | PN532 Pin | Function | Description |
| :--- | :--- | :--- | :--- |
| **GPIO 21** | **SDA** | I2C Serial Data | Bidirectional data communication line |
| **GPIO 22** | **SCL** | I2C Serial Clock | Clock synchronization line |
| **3.3V** (or 5V) | **VCC** | Power Supply | Power delivery (PN532 supports 3.3V-5V) |
| **GND** | **GND** | Ground | Common system ground |
| **GPIO 2** (Onboard) | — | Built-in LED | Visual scan status feedback indicator |

> [!IMPORTANT]
> **PN532 DIP Switch Configuration for I2C Mode:**  
> Before powering up, ensure the physical selector switches on the PN532 board are set to **I2C mode**:
> - **Channel 1 (CH1 / SEL0):** `OFF` (0 / Low)
> - **Channel 2 (CH2 / SEL1):** `ON` (1 / High)

---

## 💡 Visual LED Indicator Legend

The onboard LED on **GPIO 2** provides immediate visual feedback:
- 🟢 **Solid single blink (400ms):** Scan succeeded, tag ingested by backend server (HTTP 200 OK).
- 🔴 **3 rapid blinks (100ms each):** Error (Wi-Fi disconnected, backend unreachable, or invalid API key).

---

## 🚀 Step-by-Step Installation & Flashing

### Step 1: Install IDE & Dependencies
1. Download and install the [Arduino IDE](https://www.arduino.cc/en/software) (version 2.0+ recommended).
2. Add ESP32 board support to the Arduino IDE:
   - Navigate to `File` ➔ `Preferences`.
   - In **Additional Boards Manager URLs**, paste:
     ```
     https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json
     ```
   - Go to `Tools` ➔ `Board` ➔ `Boards Manager...`, search for `esp32` by Espressif Systems, and install it.
3. Install required Arduino libraries:
   - Go to `Tools` ➔ `Manage Libraries...`.
   - Search for and install **`Adafruit PN532`** (and approve installing all required dependencies).

---

### Step 2: Configure Credentials (`secrets.h`)
1. In the `Hardware/esp32_wardrobe_firmware` directory, create a `secrets.h` file from the template:
   ```bash
   cp secrets.example.h secrets.h
   ```
2. Open `secrets.h` and configure your local network settings:
   ```cpp
   #pragma once

   // Local Wi-Fi network credentials (must be 2.4GHz)
   const char* WIFI_SSID = "YOUR_WIFI_SSID";
   const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

   // Local IP address of your host machine running the FastAPI backend
   // (Find via 'ipconfig' on Windows or 'ifconfig' on macOS/Linux)
   const char* SERVER_URL = "http://192.168.1.XXX:8000/api/hardware/scan";

   // Shared secret API key for backend hardware authentication (matches Backend/.env)
   const char* HARDWARE_API_KEY = "smart-wardrobe-esp32-secret-key-2026";
   ```

---

### Step 3: Flash Firmware to ESP32
1. Connect your ESP32 board to your computer via USB.
2. In Arduino IDE:
   - Open `esp32_wardrobe_firmware.ino`.
   - Select your board under `Tools` ➔ `Board` ➔ `esp32` (e.g., `ESP32 Dev Module`).
   - Select your serial port under `Tools` ➔ `Port` (e.g., `COM3`, `COM4` on Windows).
3. Click the **Upload** button.
4. Open the **Serial Monitor** (`Tools` ➔ `Serial Monitor`) set to **115200 baud** to monitor live connection logs and scan events.

---

## 🔍 Troubleshooting Guide

| Issue | Likely Cause | Solution |
| :--- | :--- | :--- |
| **`ERROR: PN532 module not detected. Halting.`** | Incorrect wiring or selector switch configuration | 1. Check SDA (GPIO 21) & SCL (GPIO 22) connections.<br>2. Verify DIP switches: `CH1=OFF`, `CH2=ON`.<br>3. Verify 3.3V/5V power and GND connections. |
| **`Connection failed. Will retry automatically.`** | Wi-Fi credential error or 5GHz band issue | 1. Double check `WIFI_SSID` and `WIFI_PASSWORD` in `secrets.h`.<br>2. Ensure your Wi-Fi router broadcasts a **2.4GHz** network (ESP32 does not support 5GHz). |
| **`HTTP Request failed` / 3 Rapid LED blinks** | Backend unreachable or firewall block | 1. Ensure the FastAPI backend is running (`uvicorn app.main:app`).<br>2. Ensure `SERVER_URL` uses your computer's local LAN IP (not `localhost`).<br>3. Verify Windows Defender Firewall allows inbound traffic on port 8000. |
| **`HTTP 401 Unauthorized`** | Mismatched API Key | Ensure `HARDWARE_API_KEY` in `secrets.h` matches `HARDWARE_API_KEY` in `Backend/.env`. |
