# 👗 Smart Wardrobe Management & Intelligent Recommendation System

[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg?style=flat&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React Native](https://img.shields.io/badge/React%20Native-Expo%20SDK%2052-61DAFB.svg?style=flat&logo=react&logoColor=black)](https://expo.dev)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.0+-EE4C2C.svg?style=flat&logo=pytorch&logoColor=white)](https://pytorch.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15%20%2B%20pgvector-336791.svg?style=flat&logo=postgresql&logoColor=white)](https://github.com/pgvector/pgvector)
[![Supabase](https://img.shields.io/badge/Supabase-Auth%20%26%20Storage-3ECF8E.svg?style=flat&logo=supabase&logoColor=white)](https://supabase.com)
[![Google Gemini](https://img.shields.io/badge/Google%20Gemini-2.5%20Flash-4285F4.svg?style=flat&logo=google&logoColor=white)](https://deepmind.google/technologies/gemini/)
[![ESP32](https://img.shields.io/badge/IoT-ESP32%20%2B%20PN532%20NFC-E7352C.svg?style=flat&logo=espressif&logoColor=white)](https://www.espressif.com/)

An end-to-end intelligent wardrobe ecosystem establishing a **digital twin** of a physical closet. Integrates **IoT edge hardware**, **computer vision & deep learning**, **graph-theoretic outfit generation**, **adaptive taste personalization**, and **generative AI stylist rationale in Hebrew & English**.

---

## 📑 Table of Contents

- [System Architecture](#-system-architecture)
- [Key Features](#-key-features)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
  - [1. Backend Setup](#1-backend-fastapi)
  - [2. Frontend Setup](#2-frontend-react-native--expo)
  - [3. Hardware Setup](#3-hardware-esp32-node)
- [Testing](#-testing)
- [API Reference](#-api-reference)
- [Authors & Credits](#-authors--credits)

---

## 🌟 System Architecture

```
┌───────────────────────────┐         HTTP / JSON         ┌────────────────────────────────┐
│   Mobile App (Expo SDK 52) │ ◄────────────────────────► │ FastAPI Asynchronous Backend   │
│   • React Native + TS     │                            │ • Python 3.13 / Uvicorn        │
│   • Luxury Warm UI / RTL  │                            │ • PyTorch Compatibility Model  │
│   • Zustand & React Query │                            │ • k-Partite Graph Engine       │
└─────────────┬─────────────┘                            └──────┬──────────┬───────────────┘
              │                                                 │          │
   Real-Time  │ WebSockets                                      │          │ External APIs
   Sync (WAL) │                                                 │          │
              ▼                                                 ▼          ▼
┌───────────────────────────┐                     ┌─────────────┴──┐  ┌────────────────────┐
│   Supabase Cloud Platform │                     │ Google Gemini  │  │ OpenWeatherMap API │
│   • PostgreSQL 15         │                     │ • 2.5 Flash    │  │ • Live atmospheric │
│   • pgvector (512D HNSW)  │                     │ • Vision & NLP │  │   temperature/rain │
│   • Storage & Auth (JWT)  │                     └────────────────┘  └────────────────────┘
└───────────────────────────┘                                    ▲
                                                                 │ HTTP POST / API Key
                                                  ┌──────────────┴─────────────────┐
                                                  │ Physical IoT Wardrobe Node     │
                                                  │ • ESP32 Microcontroller        │
                                                  │ • PN532 NFC Hanger Transceiver │
                                                  │ • NTAG215 Hanger Smart Tags    │
                                                  └────────────────────────────────┘
```

---

## ✨ Key Features

* **📸 Computer Vision Onboarding:** Background removal via `rembg` ($U^2$-Net), 512D embeddings via **OpenAI CLIP (ViT-B/32)**, dominant color clustering in **CIELAB**, and attribute tagging via **Google Gemini 2.5 Flash Vision**.
* **🧠 Deep Learning Outfit Compatibility Model (PyTorch):** Custom neural network (`EnhancedCompatibilityScorer`) operating on 1025-dimensional feature interaction vectors ($|v_a - v_b|$, $v_a \odot v_b$, and Cosine Similarity) for real-time pairwise fashion scoring (<15ms per 1,000 pairs).
* **🕸️ Graph-Theoretic Outfit Assembly ($k$-Partite Max-Weight Cliques):** Models wardrobe inventory as a $k$-partite graph where vertices represent garments and edges denote compatibility. Solves for maximal cliques weighted by ML score, color harmony, weather constraints, and wear recency.
* **🎯 Adaptive Personalization (EMA):** Dynamically updates user taste centroids (512D) across aesthetic categories (casual, formal, sport, chic) using **Exponential Moving Average** on Likes/Dislikes/Saves.
* **⏳ Anti-Repetition Recency Wear Decay:** Multiplier curve $P_{\text{recency}} = \text{clip}(1.0 - \exp(-\Delta t / 3.0), 0.05, 1.0)$ preventing identical recommendations on consecutive days.
* **🛍️ Wardrobe Gap Analysis & Smart Shopping:** Graph expansion algorithm identifying isolated "orphan" garments and scoring candidate staples by the exact number of new valid maximal cliques ($+\Delta \text{Cliques}$) they unlock.
* **💬 Contextual Weather & Hebrew Stylist Rationale:** Ingests live weather telemetry from OpenWeatherMap and prompts **Google Gemini 2.5 Flash** to generate personal stylist justifications in natural Hebrew.
* **🔌 IoT Inventory Tracking (ESP32 + PN532 NFC):** Edge scanner on closet hangers with a 3.0-second debounce filter, toggling garment availability (`in_wardrobe` $\leftrightarrow$ `in_laundry`) with automatic wear event logging.

---

## 🛠 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Mobile Client** | React Native, Expo SDK 52, TypeScript, Zustand, TanStack Query, Expo Haptics |
| **Backend API** | FastAPI (Python 3.13), Uvicorn, Pydantic V2, SQLAlchemy 2.0 (AsyncIO), HTTPX, PyJWT |
| **AI & Machine Learning** | PyTorch, OpenAI CLIP (ViT-B/32), HuggingFace Transformers, rembg, Google GenAI SDK (`gemini-2.5-flash`) |
| **Database & Cloud** | Supabase, PostgreSQL 15, `pgvector` (512D vector store), Supabase Storage, Supabase Auth |
| **IoT Hardware** | ESP32 MCU (Dual-Core 240MHz, 2.4GHz Wi-Fi), Adafruit PN532 NFC (I2C), NTAG215 Tags |

---

## 📂 Project Structure

```
Smart-Wardrobe/
├── Backend/
│   ├── app/
│   │   ├── api/                     # CRUD API routes (clothes_crud)
│   │   ├── core/                    # Auth JWT, security, config
│   │   ├── ml/                      # PyTorch EnhancedCompatibilityScorer
│   │   ├── models/                  # SQLAlchemy models (User, ClothingItem, FavoriteOutfit, etc.)
│   │   ├── routers/                 # FastAPI routers (clothes, recommendations, personalization, hardware, wardrobe)
│   │   ├── schemas/                 # Pydantic validation schemas
│   │   ├── services/                # Business logic (ai_service, recommendation_engine, gap_scoring, etc.)
│   │   ├── database.py              # Async PostgreSQL engine & session factory
│   │   └── main.py                  # FastAPI entrypoint & startup lifespan
│   ├── static/catalog/              # Candidate catalog images (cand_*.jpg)
│   ├── tests/                       # Pytest test suite (118 tests)
│   ├── requirements.txt             # Python dependencies
│   └── seed_candidate_catalog.py    # Smart Shopping catalog seeding script
│
├── Frontend/
│   ├── app/
│   │   ├── (auth)/                  # Auth screens: login, register (with Gender selection), forgot-password
│   │   ├── (tabs)/                  # Tabs: index (Closet), outfits (Stylist), analytics (Smart Shopping), profile
│   │   └── _layout.tsx              # Root layout & context providers
│   ├── components/                  # Reusable UI components
│   ├── constants/                   # Colors, luxury theme tokens, translations (Hebrew / English)
│   ├── context/                     # AuthContext, LanguageContext
│   ├── hooks/                       # Custom hooks (useGapAnalysis, useClothes, etc.)
│   ├── services/                    # API client, Supabase client, gapAnalysisApi
│   └── package.json                 # Node dependencies
│
└── Hardware/
    └── esp32_wardrobe_firmware/
        ├── esp32_wardrobe_firmware.ino # C++ Arduino firmware (NFC scanning, HTTP POST, LED state)
        └── secrets.h                   # Wi-Fi credentials & server endpoint
```

---

## 🚀 Getting Started

### 1. Backend (FastAPI)

#### Environment Configuration (`Backend/.env`)
```env
DATABASE_URL="postgresql+asyncpg://postgres:[YOUR_PASSWORD]@db.[YOUR_PROJECT_REF].supabase.co:5432/postgres"
SUPABASE_URL="https://[YOUR_PROJECT_REF].supabase.co"
SUPABASE_KEY="[YOUR_SUPABASE_SERVICE_ROLE_KEY]"
SUPABASE_JWT_SECRET="[YOUR_SUPABASE_JWT_SECRET]"
GEMINI_API_KEY="[YOUR_GOOGLE_GEMINI_API_KEY]"
OPENWEATHER_API_KEY="[YOUR_OPENWEATHERMAP_API_KEY]"
HARDWARE_API_KEY="smart-wardrobe-hardware-key-secret"
```

#### Run Backend Server
```powershell
cd Backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Start FastAPI server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
> API will be available at `http://localhost:8000` (Interactive docs: `http://localhost:8000/docs`).

#### Populate Smart Shopping Catalog (One-time Setup)
```powershell
python seed_candidate_catalog.py
```

---

### 2. Frontend (React Native & Expo)

#### Environment Configuration (`Frontend/.env`)
```env
EXPO_PUBLIC_API_URL="http://[YOUR_LOCAL_COMPUTER_IP]:8000"
EXPO_PUBLIC_SUPABASE_URL="https://[YOUR_PROJECT_REF].supabase.co"
EXPO_PUBLIC_SUPABASE_ANON_KEY="[YOUR_SUPABASE_ANON_KEY]"
```

#### Run Mobile App
```powershell
cd Frontend
npm install
npx expo start -c
```
> Scan the QR code with **Expo Go** (Android/iOS) to run on your physical device.

---

### 3. Hardware (ESP32 Node)

#### Secrets Configuration (`Hardware/esp32_wardrobe_firmware/secrets.h`)
```cpp
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* SERVER_URL = "http://[YOUR_LOCAL_COMPUTER_IP]:8000/api/hardware/scan";
const char* HARDWARE_API_KEY = "smart-wardrobe-hardware-key-secret";
```

1. Open `Hardware/esp32_wardrobe_firmware/esp32_wardrobe_firmware.ino` in **Arduino IDE**.
2. Select Board: **ESP32 Dev Module**.
3. Install required libraries: `Adafruit PN532`.
4. Connect the ESP32 via USB and click **Upload**.

---

## 🧪 Testing

```powershell
# Run Backend Pytest Suite (118 Tests)
cd Backend
.\venv\Scripts\Activate.ps1
pytest tests/ -v

# Run Frontend TypeScript Check
cd Frontend
npx tsc --noEmit
```

---

## 🌐 API Reference

| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :---: |
| `POST` | `/api/clothes/upload` | Upload garment, remove background, extract CLIP & metadata | Bearer JWT |
| `GET` | `/api/clothes/` | Fetch user's digital wardrobe items | Bearer JWT |
| `POST` | `/api/clothes/{item_id}/pair-nfc` | Pair physical NFC tag UID with item | Bearer JWT |
| `POST` | `/api/recommendations/generate` | Generate optimal outfits via Max-Weight Clique with Gemini rationale | Bearer JWT |
| `POST` | `/api/recommendations/shuffle-slot` | Swap specific clothing piece in outfit | Bearer JWT |
| `GET` | `/api/wardrobe/gap-analysis` | Gap analysis, orphan items & smart shopping recommendations | Bearer JWT |
| `POST` | `/api/personalization/interactions`| Record feedback (like/dislike/wear) and update EMA taste centroid | Bearer JWT |
| `POST` | `/api/hardware/scan` | ESP32 NFC scan event (toggles wardrobe/laundry status) | `X-API-Key` |

---

## 👥 Authors & Credits

**B.Sc. Final Project (15B) — Department of Computer Science, Bar-Ilan University**

* **Students:**
  * **Tair Rahamim**
  * **Hadar Roth**
  * **Hodaya Saadon**
* **Project Advisor:**
  * **Ariel Roth**