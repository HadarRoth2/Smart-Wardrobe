# 👗 Smart-Wardrobe: System Architecture & Technical Onboarding Guide

> **Project Mission**: An AI-powered Smart Wardrobe management and recommendation ecosystem that transforms everyday clothing choices using **Multimodal Computer Vision (CLIP)**, **Graph Theory (k-Partite Max-Weight Cliques)**, **Adaptive Personalization (EMA Vector Clustering & Negative Feedback)**, and **Generative Fashion Stylist Explanations (Google Gemini)**.

---

## 📑 Table of Contents
1. [Executive Summary & High-Level Architecture](#1-executive-summary--high-level-architecture)
2. [End-to-End System Architecture Diagram](#2-end-to-end-system-architecture-diagram)
3. [Core Algorithmic Engines & Mathematical Depth](#3-core-algorithmic-engines--mathematical-depth)
   - [3.1 Multimodal Visual Embeddings (CLIP)](#31-multimodal-visual-embeddings-clip)
   - [3.2 Graph-Based Outfit Assembly (k-Partite Max-Weight Clique)](#32-graph-based-outfit-assembly-k-partite-max-weight-clique)
   - [3.3 Color Theory & Fashion Harmony Scoring](#33-color-theory--fashion-harmony-scoring)
   - [3.4 NLP Context Parsing & Weather Intelligence (Gemini + OpenWeatherMap)](#34-nlp-context-parsing--weather-intelligence-gemini--openweathermap)
   - [3.5 Adaptive Personalization (EMA Style Centroids)](#35-adaptive-personalization-ema-style-centroids)
   - [3.6 Negative Feedback & Style Drift Correction](#36-negative-feedback--style-drift-correction)
   - [3.7 Exponential Recency Decay (Wear Penalties)](#37-exponential-recency-decay-wear-penalties)
   - [3.8 Stochastic Top-K Softmax Sampling](#38-stochastic-top-k-softmax-sampling)
4. [Database & Vector Storage Schema](#4-database--vector-storage-schema)
5. [Codebase Map & Directory Structure](#5-codebase-map--directory-structure)
6. [API Surface & Authentication Flow](#6-api-surface--authentication-flow)
7. [Testing, Simulation Benchmarks & Verification Suite](#7-testing-simulation-benchmarks--verification-suite)
8. [Local Development & Setup Guide](#8-local-development--setup-guide)

---

## 1. Executive Summary & High-Level Architecture

Smart-Wardrobe solves the cognitive fatigue of daily outfit selection. Instead of simple rule-based matching, it models the user's wardrobe as a **mathematical graph**, analyzes item aesthetics through **512-dimensional vector embeddings**, continuously learns the user's evolving personal taste, and balances **Exploitation** (recommending favorites) with **Exploration** (discovering fresh combinations).

### Tech Stack at a Glance:
- **Frontend**: React Native with Expo (TypeScript), Expo Router, React Native Reanimated, Expo Haptics, RTL Hebrew UI.
- **Backend**: FastAPI (Python 3.13), SQLAlchemy 2.0 (Asyncpg + Greenlet), NetworkX Graph Engine, NumPy / SciPy, Pydantic v2.
- **AI & Multimodal Vision**: OpenAI CLIP (`ViT-B/32`), Google Gemini 2.5 Flash / Flash-Lite, OpenWeatherMap API.
- **Database & Storage**: Supabase (PostgreSQL 15+), `pgvector` extension for 512-d cosine index search, Supabase Storage for garment images.

---

## 2. End-to-End System Architecture Diagram

```mermaid
flowchart TD
    subgraph Mobile ["📱 Frontend (Expo / React Native)"]
        UI_Feed["Outfit Recommendations Feed"]
        UI_Closet["Wardrobe Closet Screen"]
        UI_Actions["Quick Feedback (Like / Dislike / Swap / Wear)"]
        Hook_Pers["usePersonalization Hook"]
    end

    subgraph Backend ["⚡ Backend (FastAPI / Python)"]
        Router_Rec["/api/recommendations"]
        Router_Pers["/api/personalization"]
        Router_Clothes["/api/clothes"]
        
        subgraph Algorithms ["🧠 Algorithmic Pipelines"]
            CLIP_Engine["CLIP ViT-B/32 (512-d Multimodal Vision)"]
            Gemini_Stylist["Gemini 2.5 (Context & Hebrew Stylist Rationale)"]
            Graph_Engine["k-Partite Graph & Max-Weight Clique (NetworkX)"]
            Color_Engine["Color Harmony & Pattern Compatibility (HSL)"]
            Pers_Engine["Adaptive Centroid (EMA) & Vector Subtraction"]
            Decay_Engine["Exponential Recency Decay & Wear Tracking"]
            Softmax_Engine["Top-K Temperature Softmax Sampler (tau)"]
        end
    end

    subgraph Storage ["🗄️ Database & Cloud (Supabase)"]
        PG_Vector["PostgreSQL + pgvector (512-d embeddings)"]
        PG_Tables["users | clothing_items | user_style_profiles | wear_logs | interaction_history"]
        S3_Images["Supabase Storage (Garment Images)"]
    end

    Mobile -->|Bearer JWT + REST| Backend
    Backend -->|Async SQLAlchemy / pgvector| Storage
    CLIP_Engine -->|Extract Visual Vectors| Graph_Engine
    Pers_Engine -->|S_style alignment| Graph_Engine
    Decay_Engine -->|P_recency penalty| Graph_Engine
    Graph_Engine -->|Top Candidates| Softmax_Engine
    Softmax_Engine -->|Selected Outfits| Gemini_Stylist
    Gemini_Stylist -->|Enriched Payload + Hebrew Rationale| Router_Rec
```

---

## 3. Core Algorithmic Engines & Mathematical Depth

### 3.1 Multimodal Visual Embeddings (CLIP)
- **Model**: OpenAI CLIP (`ViT-B/32`).
- **Function**: Converts clothing images and natural language search prompts into a shared **512-dimensional Euclidean unit hypersphere** ($\|\mathbf{v}\|_2 = 1$).
- **Cosine Similarity**:
  $$\text{Sim}(\mathbf{u}, \mathbf{v}) = \mathbf{u} \cdot \mathbf{v} = \sum_{i=1}^{512} u_i v_i \in [-1.0, 1.0]$$
- **Code Reference**: [`Backend/app/services/image_service.py`](file:///c:/Users/Noy/Desktop/Final%20project%20-%20Computer%20Secince/Smart-Wardrobe/Backend/app/services/image_service.py)

---

### 3.2 Graph-Based Outfit Assembly (k-Partite Max-Weight Clique)
The wardrobe is modeled as a **k-Partite Undirected Compatibility Graph** $G = (V, E, W)$, where partitions represent clothing categories:
$$V = V_{\text{top}} \cup V_{\text{bottom}} \cup V_{\text{shoes}} \cup V_{\text{outerwear}} \cup V_{\text{accessories}}$$

```
       [Top: White Linen Shirt]
             /          \
            /  w(e_1)    \  w(e_2)
           /              \
[Bottom: Navy Chinos] ---- [Shoes: Brown Oxfords]
             w(e_3)
```

1. **Edge Weights $w(u, v)$**:
   $$w(u, v) = 0.45 \cdot S_{\text{visual}}(u, v) + 0.35 \cdot S_{\text{color}}(u, v) + 0.20 \cdot S_{\text{style\_tag}}(u, v)$$
2. **Compatibility Pruning**: Edges with $w(u, v) < \theta_{\text{compat}}$ ($0.40$) are pruned.
3. **Clique Assembly**: Evaluates complete subgraphs (cliques) conforming to valid templates (e.g. `{top, bottom, shoes}` or `{top, bottom, outerwear, shoes}`).
4. **Composite Base Score**:
   $$S_{\text{composite}} = w_{\text{compat}} \cdot S_{\text{compat}} + w_{\text{context}} \cdot S_{\text{context}} + w_{\text{style}} \cdot S_{\text{style}}$$
- **Code Reference**: [`Backend/app/services/graph_service.py`](file:///c:/Users/Noy/Desktop/Final%20project%20-%20Computer%20Secince/Smart-Wardrobe/Backend/app/services/graph_service.py) & [`Backend/app/services/recommendation_engine.py`](file:///c:/Users/Noy/Desktop/Final%20project%20-%20Computer%20Secince/Smart-Wardrobe/Backend/app/services/recommendation_engine.py)

---

### 3.3 Color Theory & Fashion Harmony Scoring
Evaluates item colors in **HSL color space** using rule-based and distance-based heuristics:
- **Monochromatic Harmony**: Identical hue ($\Delta H < 15^\circ$) with contrasting lightness ($\Delta L > 20\%$).
- **Complementary Harmony**: Opposite hues on color wheel ($165^\circ \le \Delta H \le 195^\circ$).
- **Analogous Harmony**: Neighboring hues ($30^\circ \le \Delta H \le 60^\circ$).
- **Neutral Anchoring**: Black, white, grey, beige, navy pair with high compatibility ($0.90$) with any chromatic color.
- **Code Reference**: [`Backend/app/services/scoring_service.py`](file:///c:/Users/Noy/Desktop/Final%20project%20-%20Computer%20Secince/Smart-Wardrobe/Backend/app/services/scoring_service.py)

---

### 3.4 NLP Context Parsing & Weather Intelligence (Gemini + OpenWeatherMap)
- **Natural Language Understanding**: Uses Google Gemini 2.5 to parse free-text user prompts (e.g. *"חתונה בערב בקיסריה, שיהיה קליל"*) into structured JSON:
  - Occasion / Formality tier (`formal`, `smart_casual`, `casual`, `party`, `sport`).
  - Target temperature range & style vibes.
- **Live Weather Integration**: Retrieves current weather, temperature, rain precipitation, and wind speeds via OpenWeatherMap API.
- **Stylist Rationale Generation**: Gemini analyzes the winning outfit clique and produces fluent, authentic Hebrew stylist reasoning explaining *why* the combination works.
- **Code Reference**: [`Backend/app/services/ai_service.py`](file:///c:/Users/Noy/Desktop/Final%20project%20-%20Computer%20Secince/Smart-Wardrobe/Backend/app/services/ai_service.py) & [`Backend/app/services/weather_service.py`](file:///c:/Users/Noy/Desktop/Final%20project%20-%20Computer%20Secince/Smart-Wardrobe/Backend/app/services/weather_service.py)

---

### 3.5 Adaptive Personalization (EMA Style Centroids)
Maintains category-scoped taste centroids $\mathbf{v}_{\text{style}} \in \mathbb{R}^{512}$ in `user_style_profiles`:
1. **Cold-Start State ($N = 0$)**:
   $$\mathbf{v}_{\text{centroid}} = \frac{\mathbf{v}_{\text{item}}}{\|\mathbf{v}_{\text{item}}\|_2}, \quad w_{\text{style}} = 0.0$$
2. **Warm State Exponential Moving Average (EMA Update, $\alpha = 0.85$)**:
   $$\mathbf{v}_{\text{raw}} = \alpha \cdot \mathbf{v}_{\text{old}} + (1 - \alpha) \cdot \mathbf{v}_{\text{new\_item}}$$
   $$\mathbf{v}_{\text{centroid}} = \frac{\mathbf{v}_{\text{raw}}}{\|\mathbf{v}_{\text{raw}}\|_2}$$
3. **Style Alignment Score**:
   $$S_{\text{style}} = \frac{1}{M} \sum_{m=1}^M \text{clip}\left(\frac{\mathbf{v}_m \cdot \mathbf{v}_{\text{centroid}} + 1}{2}, 0.0, 1.0\right)$$
   Warm weights: $w_{\text{style}} = 0.20, w_{\text{compat}} = 0.40, w_{\text{context}} = 0.40$.
- **Code Reference**: [`Backend/app/services/personalization_service.py`](file:///c:/Users/Noy/Desktop/Final%20project%20-%20Computer%20Secince/Smart-Wardrobe/Backend/app/services/personalization_service.py)

---

### 3.6 Negative Feedback & Style Drift Correction
When a user dislikes an outfit or swaps out an item:
$$\mathbf{v}_{\text{new}} = \frac{\mathbf{v}_{\text{old}} - \beta \cdot \mathbf{v}_{\text{disliked}}}{\|\mathbf{v}_{\text{old}} - \beta \cdot \mathbf{v}_{\text{disliked}}\|_2} \quad (\beta = 0.10)$$
This penalizes and subtracts the disliked visual feature components from the active style cluster without affecting unrelated style categories.
- **Code Reference**: [`Backend/app/services/personalization_service.py`](file:///c:/Users/Noy/Desktop/Final%20project%20-%20Computer%20Secince/Smart-Wardrobe/Backend/app/services/personalization_service.py#L180-L204)

---

### 3.7 Exponential Recency Decay (Wear Penalties)
To prevent recommending items the user wore recently:
$$\Delta t = \frac{\text{now} - \text{worn\_at}}{86400.0} \quad (\text{days})$$
$$P_{\text{recency}}(\Delta t) = \text{clip}\left(1.0 - \exp\left(-\frac{\Delta t}{\lambda_{\text{decay}}}\right), 0.05, 1.0\right) \quad (\lambda_{\text{decay}} = 3.0 \text{ days})$$
- For unworn items: $P_{\text{recency}} = 1.0$.
- For recently worn items: $P_{\text{recency}} \to 0.05$ (suppressing them from immediate recommendations).
- Combined Outfit Multiplier:
  $$P_{\text{outfit}} = \prod_{m=1}^M P_{\text{recency}}(\Delta t_m)$$
  $$S_{\text{final}} = S_{\text{composite}} \cdot P_{\text{outfit}}$$
- **Code Reference**: [`Backend/app/services/personalization_service.py`](file:///c:/Users/Noy/Desktop/Final%20project%20-%20Computer%20Secince/Smart-Wardrobe/Backend/app/services/personalization_service.py#L384-L440)

---

### 3.8 Stochastic Top-K Softmax Sampling
Prevents deterministic "filter bubbles" and ensures high wardrobe exploration:
1. Prune candidate outfits to the top $K = 5$ highest scoring outfits.
2. Apply **Numerically Stable Temperature-Scaled Softmax**:
   $$S_{\text{scaled}, m} = \frac{S_{\text{final}, m} - \max(S)}{\tau} \quad (\tau = 0.5)$$
   $$P(\text{outfit}_m) = \frac{\exp(S_{\text{scaled}, m})}{\sum_{j=1}^K \exp(S_{\text{scaled}, j})}$$
3. Sample $N$ unique recommendations without replacement based on $P(\text{outfit}_m)$.
- **Code Reference**: [`Backend/app/services/recommendation_engine.py`](file:///c:/Users/Noy/Desktop/Final%20project%20-%20Computer%20Secince/Smart-Wardrobe/Backend/app/services/recommendation_engine.py#L535-L600)

---

## 4. Database & Vector Storage Schema

```mermaid
erDiagram
    users ||--o{ clothing_items : owns
    users ||--o{ user_style_profiles : has
    users ||--o{ interaction_history : logs
    users ||--o{ wear_logs : records
    users ||--o{ favorite_outfits : saves
    clothing_items ||--o{ wear_logs : tracked_in
    clothing_items ||--o{ interaction_history : referenced_in

    users {
        uuid id PK
        string email
        string password_hash
        timestamp created_at
    }

    clothing_items {
        uuid id PK
        uuid user_id FK
        string name
        string category
        string color_hex
        string season
        string_array style_tags
        string image_url
        boolean is_in_closet
        string rfid_tag_id
        vector_512 embedding
        timestamp created_at
    }

    user_style_profiles {
        uuid id PK
        uuid user_id FK
        string style_category
        vector_512 centroid_embedding
        integer interaction_count
        timestamp last_updated_at
    }

    wear_logs {
        uuid id PK
        uuid user_id FK
        uuid clothing_item_id FK
        uuid outfit_id
        timestamp worn_at
        timestamp created_at
    }

    interaction_history {
        uuid id PK
        uuid user_id FK
        string interaction_type
        uuid clothing_item_id FK
        uuid outfit_id
        string style_category
        vector_512 item_embedding
        timestamp created_at
    }

    favorite_outfits {
        uuid id PK
        uuid user_id FK
        uuid_array clothing_item_ids
        float total_score
        text rationale
        timestamp created_at
    }
```

---

## 5. Codebase Map & Directory Structure

```
Smart-Wardrobe/
├── Backend/
│   ├── app/
│   │   ├── core/
│   │   │   ├── auth.py              # Supabase JWT authentication dependency (get_current_user)
│   │   │   └── config.py            # Environment settings & secrets
│   │   ├── database.py              # Async SQLAlchemy engine & AsyncSessionLocal setup
│   │   ├── models/
│   │   │   ├── wardrobe.py          # User, ClothingItem, FavoriteOutfit models
│   │   │   └── personalization.py   # UserStyleProfile, InteractionHistory, WearLog models
│   │   ├── routers/
│   │   │   ├── clothes.py           # Garment CRUD, image upload, status toggle
│   │   │   ├── recommendations.py   # Outfit generation, slot shuffling, favorite toggling
│   │   │   └── personalization.py   # Style profiles, feedback interactions, wear logs
│   │   ├── schemas/
│   │   │   ├── clothing.py          # Pydantic schemas for garment payloads
│   │   │   ├── recommendation.py    # RecommendationRequest, OutfitResponse, SlotShuffle
│   │   │   └── personalization.py   # InteractionCreateRequest, WearLogCreateRequest
│   │   └── services/
│   │       ├── ai_service.py        # Gemini NLP context parsing & Hebrew stylist rationale
│   │       ├── graph_service.py     # NetworkX k-partite compatibility graph builder
│   │       ├── image_service.py     # CLIP ViT-B/32 multimodal embedding service
│   │       ├── personalization_service.py # EMA centroids, negative subtraction, recency decay
│   │       ├── recommendation_engine.py   # Max-weight clique search & stochastic Softmax
│   │       ├── scoring_service.py   # HSL color harmony & pattern compatibility
│   │       └── weather_service.py   # OpenWeatherMap API client
│   └── tests/
│       ├── test_personalization_lifecycle_e2e.py # Master 6-phase lifecycle integration test
│       ├── test_multi_day_simulation.py         # 14-day & 30-day freshness & variety simulation
│       ├── test_stochastic_sampling.py          # Temperature Softmax & exploration unit tests
│       ├── test_recency_penalty.py              # Exponential decay formula tests
│       ├── test_personalization_scoring.py      # S_style alignment & cold-start fallback tests
│       └── test_personalization_api_e2e.py      # Live REST API end-to-end endpoint tests
│
└── Frontend/
    ├── app/
    │   ├── (auth)/                  # Login, Register, Forgot Password screens
    │   └── (tabs)/
    │       ├── _layout.tsx          # Tab bar navigation with custom styling
    │       ├── outfits.tsx          # Outfit recommendation showcase & interactive canvas
    │       ├── closet.tsx           # Wardrobe browsing, in-closet/laundry toggle, wear logging
    │       └── add-clothing.tsx     # Add garment screen with camera/photo picker & AI tagging
    ├── components/
    │   └── outfits/
    │       ├── OutfitCollageCanvas.tsx    # Responsive magazine collage with per-slot swap
    │       ├── OutfitActionToolbar.tsx    # 4-button quick feedback (Shuffle, Like, Dislike, Fav) + Wear
    │       └── StylistRationaleCard.tsx   # AI Hebrew stylist rationale & match score badge
    ├── hooks/
    │   └── usePersonalization.ts    # React hook for optimistic UI, haptics & backend sync
    └── services/
        ├── apiClient.ts             # Fetch client with auto Supabase Bearer JWT token injection
        ├── personalizationApi.ts    # API client for wear logs, interactions, and style profiles
        ├── recommendationApi.ts     # API client for generating outfits, shuffle, and favorites
        └── clothesApi.ts            # API client for garment CRUD and image uploads
```

---

## 6. API Surface & Authentication Flow

All endpoints (except public auth) require the header:
```http
Authorization: Bearer <supabase_jwt_token>
```

| Method | Endpoint | Description | Key Query/Body Params |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/recommendations/generate` | Generate personalized outfits | `prompt`, `style_category`, `temperature`, `k_candidates` |
| `POST` | `/api/recommendations/shuffle-slot` | Swap a single garment slot in an outfit | `current_item_ids`, `shuffle_category`, `prompt` |
| `POST` | `/api/recommendations/favorite` | Toggle favorite state for an outfit | `clothing_item_ids`, `total_score`, `rationale` |
| `GET` | `/api/recommendations/favorites` | Get all saved favorite outfits | — |
| `POST` | `/api/personalization/interactions` | Record feedback (Like, Dislike, Swap) | `interaction_type`, `style_category`, `clothing_item_id` |
| `GET` | `/api/personalization/profiles` | List all active style category centroids | — |
| `GET` | `/api/personalization/profiles/{cat}` | Get specific style category centroid | `category` path param |
| `POST` | `/api/personalization/wear-logs` | Record wear event ("לבשתי היום") | `clothing_item_ids` (array) or `clothing_item_id` (single) |
| `GET` | `/api/personalization/wear-logs` | Get recent wear history | `limit` (default: 50) |
| `GET` | `/api/clothes/` | List all wardrobe items of user | — |
| `POST` | `/api/clothes/` | Upload & add new garment | `name`, `category`, `color_hex`, `image`, `style_tags` |
| `PATCH`| `/api/clothes/{id}` | Update garment (e.g. `is_in_closet`) | `is_in_closet: boolean` |
| `DELETE`| `/api/clothes/{id}` | Delete garment from wardrobe | `id` path param |

---

## 7. Testing, Simulation Benchmarks & Verification Suite

The repository contains automated unit, simulation, and end-to-end integration tests:

### Running Test Suites:
```powershell
# 1. Master Personalization Lifecycle Test (All 6 Phases)
cd Backend
$env:PYTHONPATH="."
.\venv\Scripts\python.exe tests\test_personalization_lifecycle_e2e.py

# 2. Multi-Day Simulation & Wardrobe Utilization Benchmark (14 & 30 days)
.\venv\Scripts\python.exe tests\test_multi_day_simulation.py

# 3. Stochastic Sampling & Softmax Temperature Tests
.\venv\Scripts\python.exe tests\test_stochastic_sampling.py

# 4. Exponential Recency Decay Tests
.\venv\Scripts\python.exe tests\test_recency_penalty.py

# 5. Frontend Type Check & Unit Validation
cd ../Frontend
npx tsc --noEmit
node scripts/test-personalization.js
```

### Key Benchmark Results Achieved:
- **14-Day Simulation Variety Index**: **100%** unique outfits across 14 consecutive recommendation cycles (Goal: $\ge 85\%$) with **0 consecutive duplicate outfits**.
- **30-Day Wardrobe Utilization**: **100%** wardrobe coverage (20/20 items worn) compared to greedy baseline of 15% (3/20 items) — an improvement of **$+85.00\%$**.
- **Cold-Start to Warm Transition**: Dynamic weight shifting ($w_{\text{style}}: 0.0 \to 0.20$) without recommendation failure.

---

## 8. Local Development & Setup Guide

### Prerequisites:
- Python 3.11+ / Python 3.13
- Node.js 20+ & npm / npx
- Expo Go App on physical device OR iOS/Android Simulator

### 1. Backend Setup:
```powershell
cd Backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Create `Backend/.env`:
```env
DATABASE_URL=postgresql+asyncpg://<postgres_user>:<password>@<host>:5432/<database>
SUPABASE_URL=https://<your_supabase_project>.supabase.co
SUPABASE_KEY=<your_supabase_service_role_or_anon_key>
SUPABASE_JWT_SECRET=<your_supabase_jwt_secret>
GEMINI_API_KEY=<your_gemini_api_key>
OPENWEATHER_API_KEY=<your_openweather_api_key>
```

Start the Backend dev server:
```powershell
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 2. Frontend Setup:
```powershell
cd Frontend
npm install
```

Create `Frontend/.env`:
```env
EXPO_PUBLIC_API_URL=http://<your_local_ip>:8000
EXPO_PUBLIC_SUPABASE_URL=https://<your_supabase_project>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<your_supabase_anon_key>
```

Start Expo:
```powershell
npx expo start
```
