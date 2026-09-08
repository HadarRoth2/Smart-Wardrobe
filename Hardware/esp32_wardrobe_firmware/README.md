# ESP32 Smart Wardrobe NFC Firmware

Firmware for the ESP32 microcontroller with Adafruit PN532 NFC RFID reader module over I2C.

## Hardware Connections
- **ESP32 GPIO 21** ➔ PN532 **SDA**
- **ESP32 GPIO 22** ➔ PN532 **SCL**
- **ESP32 3.3V / 5V** ➔ PN532 **VCC**
- **ESP32 GND** ➔ PN532 **GND**
- **Built-in LED (GPIO 2)** ➔ Used for visual scan feedback (Solid blink = Success, 3 quick blinks = Error/Unauthorized)

---

## Setup & Configuration

1. **Create `secrets.h` from template**:
   ```bash
   # In Hardware/esp32_wardrobe_firmware:
   cp secrets.example.h secrets.h
   ```

2. **Configure your credentials in `secrets.h`**:
   - `WIFI_SSID`: Your Wi-Fi network name (2.4GHz network).
   - `WIFI_PASSWORD`: Your Wi-Fi network password.
   - `SERVER_URL`: Full endpoint URL to your local backend server, e.g. `http://192.168.1.109:8000/api/hardware/scan` (find your computer's local IP via `ipconfig` on Windows).
   - `HARDWARE_API_KEY`: Must match the `HARDWARE_API_KEY` defined in `Backend/.env`.

3. **Open in Arduino IDE**:
   - Open `esp32_wardrobe_firmware.ino`.
   - Ensure the required libraries are installed:
     - `Adafruit_PN532`
     - `WiFi` (built-in for ESP32)
     - `HTTPClient` (built-in for ESP32)
   - Select your ESP32 board (e.g., `ESP32 Dev Module`) and COM Port.
   - Click **Upload**.

4. **Serial Monitor**:
   - Set baud rate to `115200`.
   - Scan any NTAG215 card/tag over the PN532 reader to trigger real-time HTTP ingestion and state toggles (`in_wardrobe` ⇋ `in_laundry`).
