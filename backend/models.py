from pydantic import BaseModel, Field, EmailStr
from typing import Optional, List, Any
from datetime import datetime

# Auth Models
class UserLogin(BaseModel):
    email: str
    password: str

class UserRegister(BaseModel):
    full_name: str
    email: EmailStr
    phone_number: str
    password: str
    role: str = Field(..., description="donor, hospital, blood_bank, or admin")
    
    # Specific fields based on role if desired, or filled after registration
    hospital_name: Optional[str] = None
    bank_name: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    contact_number: Optional[str] = None

class Token(BaseModel):
    access_token: str
    token_type: str
    role: str
    full_name: str

class UserResponse(BaseModel):
    id: str = Field(alias="_id")
    full_name: str
    email: str
    phone_number: str
    role: str
    account_status: str
    created_at: str

    class Config:
        populate_by_name = True

# Donor Profile Models
class DonorProfileUpdate(BaseModel):
    blood_group: str
    dob: str
    gender: str
    weight: float
    address: str
    city: str
    state: str
    pincode: str
    latitude: Optional[float] = 0.0
    longitude: Optional[float] = 0.0
    last_donation_date: Optional[str] = None
    medical_conditions: Optional[str] = "None"
    availability_status: Optional[str] = "available"  # available, unavailable

class DonorResponse(BaseModel):
    id: str = Field(default=None, alias="_id")
    user_id: str
    blood_group: str
    dob: str
    gender: str
    weight: float
    address: str
    city: str
    state: str
    pincode: str
    latitude: Optional[float] = 0.0
    longitude: Optional[float] = 0.0
    last_donation_date: Optional[str] = None
    next_eligible_donation_date: Optional[str] = None
    medical_conditions: str
    availability_status: str
    total_donations: int

    class Config:
        populate_by_name = True

# Blood Request Models
class BloodRequestCreate(BaseModel):
    patient_name: str
    blood_group_needed: str
    units_required: int
    hospital_name: str
    hospital_address: str
    contact_number: str
    emergency_level: str = Field("normal", description="normal, urgent, critical")

class BloodRequestUpdateStatus(BaseModel):
    status: str = Field(..., description="pending, accepted, completed, cancelled")
    assigned_donor: Optional[str] = None

class BloodRequestResponse(BaseModel):
    id: str = Field(alias="_id")
    requested_by: str  # Hospital User ID
    patient_name: str
    blood_group_needed: str
    units_required: int
    hospital_name: str
    hospital_address: str
    contact_number: str
    emergency_level: str
    status: str
    assigned_donor: Optional[str] = None
    request_date: str
    completion_date: Optional[str] = None

    class Config:
        populate_by_name = True

# Blood Inventory Models
class BloodInventoryUpdate(BaseModel):
    blood_group: str
    units: int
    action: str = Field(..., description="add, remove, set")
    expiry_date: Optional[str] = None

class BloodInventoryResponse(BaseModel):
    id: str = Field(alias="_id")
    blood_group: str
    available_units: int
    reserved_units: int
    expiry_date: str
    last_updated: str

    class Config:
        populate_by_name = True

# Donation Models
class DonationRecordCreate(BaseModel):
    donor_id: str
    blood_bank_id: str
    donation_date: str
    quantity: int = Field(1, description="Number of units donated")
    status: str = Field("completed", description="scheduled, completed, cancelled")

# Notification Models
class NotificationResponse(BaseModel):
    id: str = Field(alias="_id")
    user_id: str
    title: str
    message: str
    read_status: bool
    created_at: str

    class Config:
        populate_by_name = True

# AI Chatbot/Query Models
class ChatRequest(BaseModel):
    message: str

class ChatResponse(BaseModel):
    reply: str
