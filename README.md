# BloodLink

BloodLink is a production-style blood donation management platform with:
- a FastAPI backend with JWT auth, role-based access, and mock/MongoDB-ready persistence
- a React + Vite + Tailwind frontend for donors, hospitals, blood banks, and admins
- AI assistance for donation guidance and compatibility checks

## Quick start

### Backend
```bash
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Environment variables
Copy [.env.example](.env.example) to `.env` and update the values for your deployment.

## Deployment
For complete step-by-step instructions on deploying the backend (Render) and frontend (Vercel), refer to the [Deployment Workflow](.agent/workflows/deploy.md).

### Deployment Targets
- Backend: Render via [render.yaml](render.yaml)
- Frontend: Vercel via [vercel.json](vercel.json)

## Notes
- The backend defaults to mock storage so it works immediately without a live MongoDB connection.
- Set `GEMINI_API_KEY` to enable Gemini-backed AI responses.
