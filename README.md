# 👗 Smart-Wardrobe

An AI-powered Smart Wardrobe management and recommendation system leveraging Multimodal Vision (CLIP ViT-B/32), Graph Theory (k-Partite Max-Weight Cliques), Adaptive Personalization (EMA Clustering & Negative Subtraction), and Generative Stylist Explanations (Google Gemini).

---

## 📖 Comprehensive Documentation & Technical Guide

For full architectural breakdown, mathematical formulations, directory map, API endpoints, and onboarding setup:
👉 **[Read the Full System Architecture & Onboarding Guide (`PROJECT_OVERVIEW.md`)](./PROJECT_OVERVIEW.md)**

---

## 🚀 Quick Start

### Backend (FastAPI)
```powershell
cd Backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### Frontend (Expo / React Native)
```powershell
cd Frontend
npm install
npx expo start
```