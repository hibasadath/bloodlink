from fastapi import APIRouter, HTTPException, Depends, status
from datetime import datetime
import os
from backend.database import db
from backend import security
from backend.models import UserRegister, UserLogin, Token, UserResponse
from backend.services.notification import notify_user_registration

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

@router.post("/register", response_model=UserResponse)
def register(user_data: UserRegister):
    # Check if email exists
    existing_user = db.find_one("users", {"email": user_data.email})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email address already registered"
        )
        
    # Check phone number
    existing_phone = db.find_one("users", {"phone_number": user_data.phone_number})
    if existing_phone:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Phone number already registered"
        )

    # Validate role
    role = user_data.role.lower()
    if role not in ["donor", "hospital", "blood_bank", "admin"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid role selected"
        )

    # Hash password
    hashed_password = security.hash_password(user_data.password)

    # Set status: Admin & Hospital/Blood_Bank are active immediately for convenience in demo
    # Donors can also start active so they are searchable immediately, but admin can toggle them
    account_status = "active" # active, pending, suspended

    user_id = os.urandom(12).hex()
    user_doc = {
        "_id": user_id,
        "full_name": user_data.full_name,
        "email": user_data.email,
        "phone_number": user_data.phone_number,
        "password": hashed_password,
        "role": role,
        "account_status": account_status,
        "created_at": datetime.utcnow().isoformat(),
        "updated_at": datetime.utcnow().isoformat()
    }
    
    db.insert_one("users", user_doc)

    # Create associated profile based on role
    if role == "donor":
        # Calculate next eligibility date (now by default)
        db.insert_one("donors", {
            "_id": os.urandom(12).hex(),
            "user_id": user_id,
            "blood_group": "O+",  # Default
            "dob": "2000-01-01",  # Default placeholder
            "gender": "male",
            "weight": 60.0,
            "address": user_data.address or "Not Specified",
            "city": user_data.city or "Not Specified",
            "state": user_data.state or "Not Specified",
            "pincode": user_data.pincode or "000000",
            "latitude": 40.7128,  # Default center coords
            "longitude": -74.0060,
            "last_donation_date": None,
            "next_eligible_donation_date": datetime.utcnow().isoformat(),
            "medical_conditions": "None",
            "availability_status": "available",
            "total_donations": 0
        })
    elif role == "hospital":
        db.insert_one("hospitals", {
            "_id": os.urandom(12).hex(),
            "user_id": user_id,
            "hospital_name": user_data.hospital_name or user_data.full_name,
            "address": user_data.address or "Not Specified",
            "city": user_data.city or "Not Specified",
            "state": user_data.state or "Not Specified",
            "pincode": user_data.pincode or "000000",
            "contact_number": user_data.contact_number or user_data.phone_number
        })
    elif role == "blood_bank":
        db.insert_one("blood_banks", {
            "_id": os.urandom(12).hex(),
            "user_id": user_id,
            "bank_name": user_data.bank_name or user_data.full_name,
            "address": user_data.address or "Not Specified",
            "city": user_data.city or "Not Specified",
            "state": user_data.state or "Not Specified",
            "pincode": user_data.pincode or "000000",
            "contact_number": user_data.contact_number or user_data.phone_number
        })

    # Trigger notifications
    notify_user_registration(user_id, user_data.email, user_data.full_name, role)

    return user_doc

@router.post("/login", response_model=Token)
def login(login_data: UserLogin):
    user = db.find_one("users", {"email": login_data.email})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect email or password"
        )
        
    if not security.verify_password(login_data.password, user["password"]):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect email or password"
        )

    if user.get("account_status") == "suspended":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been suspended"
        )

    # Generate JWT
    access_token = security.create_access_token(
        data={"sub": user["_id"], "email": user["email"], "role": user["role"]}
    )
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": user["role"],
        "full_name": user["full_name"]
    }

@router.get("/me", response_model=UserResponse)
def get_me(current_user: dict = Depends(security.get_current_user)):
    return current_user
