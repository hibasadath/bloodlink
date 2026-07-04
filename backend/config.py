import os
from dotenv import load_dotenv

load_dotenv()

PORT = int(os.getenv("PORT", 8000))
HOST = os.getenv("HOST", "127.0.0.1")

DB_MODE = os.getenv("DB_MODE", "mock").lower()
MONGODB_URL = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
DB_NAME = os.getenv("DB_NAME", "blood_donation_db")

JWT_SECRET = os.getenv("JWT_SECRET", "supersecretjwtsecretkeychangeinproduction123!")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 1440))

# Administrative default credentials
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@bloodlink.org")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "admin123")
