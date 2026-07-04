import os
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from backend import config
from backend.routes import auth, donor, requests, inventory, admin, ai, notifications

app = FastAPI(
    title="BloodLink - Blood Donation Management System API",
    description="Backend API services for Blood Donation Management System",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In development, allow all. Set strictly in production.
    allow_credentials=True,
    allow_headers=["*"],
    allow_methods=["*"],
)

# Register routers
app.include_router(auth.router)
app.include_router(donor.router)
app.include_router(requests.router)
app.include_router(inventory.router)
app.include_router(admin.router)
app.include_router(ai.router)
app.include_router(notifications.router)

# Mount frontend folders statically to align with standard relative paths in HTML
# Check if frontend folders exist before mounting to avoid errors on initial boot
frontend_dir = os.path.join(os.path.dirname(__file__), "frontend")
css_dir = os.path.join(frontend_dir, "css")
js_dir = os.path.join(frontend_dir, "js")
assets_dir = os.path.join(frontend_dir, "assets")

# Ensure frontend folders exist early
os.makedirs(css_dir, exist_ok=True)
os.makedirs(js_dir, exist_ok=True)
os.makedirs(assets_dir, exist_ok=True)

app.mount("/css", StaticFiles(directory=css_dir), name="css")
app.mount("/js", StaticFiles(directory=js_dir), name="js")
app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

from pydantic import BaseModel
from datetime import datetime
from backend.database import db

class ContactMessageCreate(BaseModel):
    name: str
    email: str
    message: str

@app.post("/api/contact")
def submit_contact_message(message_data: ContactMessageCreate):
    import uuid
    msg_id = uuid.uuid4().hex
    msg_doc = {
        "_id": msg_id,
        "name": message_data.name,
        "email": message_data.email,
        "message": message_data.message,
        "status": "unread",
        "created_at": datetime.utcnow().isoformat()
    }
    db.insert_one("contact_messages", msg_doc)
    
    # Auto Notify admin of new message submitted
    admins = db.find("users", {"role": "admin"})
    from backend.services.notification import create_notification
    for admin in admins:
        create_notification(
            admin["_id"],
            "New Contact Message",
            f"Received new message from {message_data.name} ({message_data.email})."
        )
        
    return {"success": True, "message": "Message received. Thank you!"}

@app.get("/")
def get_index():
    index_path = os.path.join(frontend_dir, "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    return {"message": "Welcome to BloodLink API. Please create index.html in the frontend directory."}

if __name__ == "__main__":
    uvicorn.run("main:app", host=config.HOST, port=config.PORT, reload=True)
