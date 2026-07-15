---
description: Deploy the BloodLink Management System (FastAPI backend and React/Vite frontend)
---

This workflow guides you through deploying the BloodLink application. The backend is deployed to Render, and the frontend client is deployed to Vercel.

### Prerequisites
- A GitHub repository containing the application code.
- A [Render](https://render.com) account.
- A [Vercel](https://vercel.com) account.
- A MongoDB cluster (e.g., [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database)) if you plan to use database storage.

---

### Step 1: Backend Deployment on Render

1. Log in to your Render Dashboard and create a new **Web Service**.
2. Connect your GitHub repository.
3. Configure the service settings (which can be derived from [`render.yaml`](file:///c:/Users/hibas/OneDrive/Documents/blood%20donation%20management%20system/render.yaml)):
   - **Name**: `bloodlink-backend` (or your preferred name)
   - **Runtime**: `Python`
   - **Build Command**: `python -m pip install --upgrade pip && pip install -r requirements.txt --only-binary :all:`
     *(Note: `--only-binary :all:` is required to bypass wheel compilation errors on Render containers)*
   - **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`
4. Add the following **Environment Variables** in the service settings:
   - `DB_MODE`: set to `mongodb` (or `mock` for testing without database)
   - `MONGODB_URL`: your connection string (e.g. `mongodb+srv://...`)
   - `DB_NAME`: `blood_donation_db`
   - `JWT_SECRET`: a secure random key
   - `JWT_ALGORITHM`: `HS256`
   - `ACCESS_TOKEN_EXPIRE_MINUTES`: `1440`
   - `ADMIN_EMAIL`: `admin@bloodlink.org`
   - `ADMIN_PASSWORD`: a custom admin password
   - `GEMINI_API_KEY`: your Gemini API key (optional)
   - `GEMINI_MODEL`: `gemini-2.5-flash`
5. Deploy the backend and copy the generated deployment URL (e.g. `https://bloodlink-backend.onrender.com`).

---

### Step 2: Configure Backend URL in Frontend

Before deploying the frontend, update the backend API endpoint to point to your new backend.

#### Option A: Modify Source Code (Recommended)
1. Open [`frontend/js/api.js`](file:///c:/Users/hibas/OneDrive/Documents/blood%20donation%20management%20system/frontend/js/api.js#L6).
2. Change the hardcoded fallback URL (`https://blood-donation-backend.onrender.com`) to your actual Render backend URL.
3. Commit and push the changes to GitHub.

#### Option B: Configure dynamically via Browser LocalStorage
Once the frontend is deployed, open the browser DevTools Console on the hosted site and run:
```javascript
localStorage.setItem("backend_url", "https://your-backend-app.onrender.com");
```

---

### Step 3: Frontend Deployment on Vercel

1. Log in to Vercel and import your GitHub repository.
2. Configure the project settings:
   - **Framework Preset**: `Vite` (Vercel will auto-detect this)
   - **Build Command**: `cd frontend && npm install && npm run build`
   - **Output Directory**: `frontend/dist`
3. Click **Deploy**.
4. Once deployment is complete, navigate to your public Vercel domain to access the application.
