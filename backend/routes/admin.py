from fastapi import APIRouter, HTTPException, Depends, status
from datetime import datetime
import os
from typing import List, Optional
from backend.database import db
from backend import security
from fastapi.responses import PlainTextResponse

router = APIRouter(prefix="/api/admin", tags=["Admin Dashboard"])

@router.get("/users")
def get_users(
    role_filter: Optional[str] = None,
    status_filter: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 10,
    current_user: dict = Depends(security.RoleChecker(["admin"]))
):
    """
    Paginated, searchable list of users.
    """
    query = {}
    if role_filter:
        query["role"] = role_filter
    if status_filter:
        query["account_status"] = status_filter
    if search:
        # Search by name, email, or phone
        query["$regex"] = search # Custom regex in MockDB, works with real Mongo too
        # We can implement regex searching:
        # Pymongo supports: {"$or": [{"full_name": {"$regex": search, "$options": "i"}}, ...]}
        # For simplicity, our MockDB handles `$regex` matching on all values of document.
        # Let's write the query standard so it runs both on Mongo and MockDB:
        if db.mode == "real":
            query = {
                "$or": [
                    {"full_name": {"$regex": search, "$options": "i"}},
                    {"email": {"$regex": search, "$options": "i"}},
                    {"phone_number": {"$regex": search, "$options": "i"}}
                ]
            }
            if role_filter:
                query["role"] = role_filter
            if status_filter:
                query["account_status"] = status_filter
        else:
            query["$regex"] = search
            if role_filter:
                query["role"] = role_filter
            if status_filter:
                query["account_status"] = status_filter
                
    skip = (page - 1) * limit
    users = db.find("users", query, sort=[("created_at", -1)], limit=limit, skip=skip)
    
    # Hide passwords
    for u in users:
        u.pop("password", None)
        
    total_count = db.count_documents("users", query)
    
    return {
        "users": users,
        "total": total_count,
        "page": page,
        "limit": limit,
        "pages": (total_count + limit - 1) // limit
    }

@router.get("/donors")
def get_donors_filtered(
    blood_group: Optional[str] = None,
    city: Optional[str] = None,
    availability: Optional[str] = None,
    status_filter: Optional[str] = None,
    current_user: dict = Depends(security.RoleChecker(["admin"]))
):
    """
    Retrieve donor details with filters for blood group, city, availability, status.
    """
    query = {}
    if blood_group:
        query["blood_group"] = blood_group
    if city:
        query["city"] = city
    if availability:
        query["availability_status"] = availability
        
    donors = db.find("donors", query)
    
    # Join with User account status if status_filter is supplied
    results = []
    for d in donors:
        u = db.find_one("users", {"_id": d["user_id"]})
        if not u:
            continue
            
        if status_filter and u.get("account_status") != status_filter:
            continue
            
        d["full_name"] = u.get("full_name")
        d["email"] = u.get("email")
        d["phone_number"] = u.get("phone_number")
        d["account_status"] = u.get("account_status")
        
        results.append(d)
        
    return results

@router.put("/users/{user_id}/status")
def update_user_status(
    user_id: str,
    target_status: str, # active, pending, suspended
    current_user: dict = Depends(security.RoleChecker(["admin"]))
):
    """
    Approve, suspend, or delete user accounts.
    """
    target_status = target_status.lower()
    if target_status not in ["active", "pending", "suspended"]:
        raise HTTPException(status_code=400, detail="Invalid account status")
        
    user = db.find_one("users", {"_id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    db.update_one("users", {"_id": user_id}, {"$set": {"account_status": target_status, "updated_at": datetime.utcnow().isoformat()}})
    return {"message": f"User status updated to {target_status}"}

@router.delete("/users/{user_id}")
def delete_user_account(
    user_id: str,
    current_user: dict = Depends(security.RoleChecker(["admin"]))
):
    """
    Removes user registration and related profiles.
    """
    user = db.find_one("users", {"_id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    role = user.get("role")
    
    # Delete profiles
    if role == "donor":
        db.delete_one("donors", {"user_id": user_id})
    elif role == "hospital":
        db.delete_one("hospitals", {"user_id": user_id})
    elif role == "blood_bank":
        db.delete_one("blood_banks", {"user_id": user_id})
        
    db.delete_one("users", {"_id": user_id})
    return {"message": f"User and associated profiles deleted successfully"}

@router.get("/statistics")
def get_dashboard_statistics(current_user: dict = Depends(security.RoleChecker(["admin"]))):
    """
    Calculates aggregate metrics for the dashboard.
    """
    total_users = db.count_documents("users", {})
    total_donors = db.count_documents("users", {"role": "donor"})
    total_hospitals = db.count_documents("users", {"role": "hospital"})
    total_banks = db.count_documents("users", {"role": "blood_bank"})
    
    active_requests = db.count_documents("blood_requests", {"status": "pending"})
    completed_requests = db.count_documents("blood_requests", {"status": "completed"})
    
    # Blood stock units
    inventory = db.find("blood_inventory", {})
    total_blood_units = sum(item["available_units"] for item in inventory)
    
    # Donations history count
    donations_completed = db.count_documents("donations", {"status": "completed"})
    
    # New counters for card requirements
    emergency_requests = 0
    if db.mode == "real":
        emergency_requests = db.count_documents("blood_requests", {
            "status": "pending", 
            "emergency_level": {"$in": ["critical", "urgent"]}
        })
    else:
        all_reqs = db.find("blood_requests", {"status": "pending"})
        emergency_requests = sum(1 for r in all_reqs if r.get("emergency_level") in ["critical", "urgent"])
        
    active_users = db.count_documents("users", {"account_status": "active"})
    
    # Simple recent activity log
    recent_requests = db.find("blood_requests", {}, sort=[("request_date", -1)], limit=5)
    recent_donations = db.find("donations", {}, sort=[("donation_date", -1)], limit=5)
    
    activities = []
    
    for r in recent_requests:
        activities.append({
            "type": "blood_request",
            "time": r.get("request_date"),
            "description": f"Hospital request for {r['units_required']} units of {r['blood_group_needed']} ({r['status'].capitalize()})"
        })
        
    for d in recent_donations:
        donor_name = d.get("donor_name", "Anonymous Donor")
        activities.append({
            "type": "donation",
            "time": d.get("donation_date"),
            "description": f"Donation of {d.get('quantity', 1)} unit(s) logged by donor '{donor_name}'"
        })
        
    # Sort activity log
    activities.sort(key=lambda x: x["time"], reverse=True)
    
    return {
        "counters": {
            "total_users": total_users,
            "total_donors": total_donors,
            "total_hospitals": total_hospitals,
            "total_blood_banks": total_banks,
            "total_blood_requests": db.count_documents("blood_requests", {}),
            "active_requests": active_requests,
            "completed_requests": completed_requests,
            "total_blood_units": total_blood_units,
            "completed_donations": donations_completed,
            "emergency_requests": emergency_requests,
            "active_users": active_users
        },
        "inventory": {item["blood_group"]: item["available_units"] for item in inventory},
        "recent_activities": activities[:8]
    }

@router.get("/export/donors", response_class=PlainTextResponse)
def export_donors_csv(current_user: dict = Depends(security.RoleChecker(["admin"]))):
    """
    Exports donor details to CSV format.
    """
    donors = db.find("donors", {})
    
    csv_content = "FullName,Email,PhoneNumber,BloodGroup,DOB,Weight,City,State,TotalDonations,Status\n"
    for d in donors:
        u = db.find_one("users", {"_id": d["user_id"]})
        if u:
            name = u["full_name"].replace(",", " ")
            email = u["email"]
            phone = u["phone_number"]
            group = d["blood_group"]
            dob = d["dob"]
            weight = str(d["weight"])
            city = d["city"].replace(",", " ")
            state = d["state"].replace(",", " ")
            total_don = str(d["total_donations"])
            status = d["availability_status"]
            
            csv_content += f"{name},{email},{phone},{group},{dob},{weight},{city},{state},{total_don},{status}\n"
            
    return csv_content

@router.get("/export/requests", response_class=PlainTextResponse)
def export_requests_csv(current_user: dict = Depends(security.RoleChecker(["admin"]))):
    """
    Exports historical demands to CSV.
    """
    reqs = db.find("blood_requests", {})
    csv_content = "RequestID,PatientName,Hospital,BloodGroupNeeded,UnitsRequired,EmergencyLevel,Status,RequestDate\n"
    for r in reqs:
        req_id = r["_id"]
        pat = r["patient_name"].replace(",", " ")
        hosp = r["hospital_name"].replace(",", " ")
        grp = r["blood_group_needed"]
        units = str(r["units_required"])
        urg = r["emergency_level"]
        status = r["status"]
        date = r["request_date"]
        csv_content += f"{req_id},{pat},{hosp},{grp},{units},{urg},{status},{date}\n"
        
    return csv_content

@router.get("/hospitals")
def get_hospitals_admin(current_user: dict = Depends(security.RoleChecker(["admin"]))):
    """
    Retrieve all registered hospital profiles.
    """
    hospitals = db.find("hospitals", {})
    results = []
    for h in hospitals:
        u = db.find_one("users", {"_id": h["user_id"]})
        if u:
            h["full_name"] = u.get("full_name")
            h["email"] = u.get("email")
            h["phone_number"] = u.get("phone_number")
            h["account_status"] = u.get("account_status")
            results.append(h)
    return results

@router.get("/blood_banks")
def get_blood_banks_admin(current_user: dict = Depends(security.RoleChecker(["admin"]))):
    """
    Retrieve all registered blood bank profiles.
    """
    bbanks = db.find("blood_banks", {})
    results = []
    for b in bbanks:
        u = db.find_one("users", {"_id": b["user_id"]})
        if u:
            b["full_name"] = u.get("full_name")
            b["email"] = u.get("email")
            b["phone_number"] = u.get("phone_number")
            b["account_status"] = u.get("account_status")
            results.append(b)
    return results

@router.put("/users/{user_id}/profile")
def update_user_profile_admin(
    user_id: str,
    profile_data: dict,
    current_user: dict = Depends(security.RoleChecker(["admin"]))
):
    """
    Allows admin to modify user details and linked profiles.
    """
    user = db.find_one("users", {"_id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    user_set = {}
    if "full_name" in profile_data:
        user_set["full_name"] = profile_data["full_name"]
    if "email" in profile_data:
        user_set["email"] = profile_data["email"]
    if "phone_number" in profile_data:
        user_set["phone_number"] = profile_data["phone_number"]
    if "account_status" in profile_data:
        user_set["account_status"] = profile_data["account_status"]
        
    if user_set:
        db.update_one("users", {"_id": user_id}, {"$set": user_set})
        
    role = user.get("role")
    if role == "donor":
        donor = db.find_one("donors", {"user_id": user_id})
        if donor:
            donor_set = {}
            for field in ["blood_group", "dob", "gender", "weight", "address", "city", "state", "pincode", "availability_status"]:
                if field in profile_data:
                    donor_set[field] = profile_data[field]
            if donor_set:
                db.update_one("donors", {"user_id": user_id}, {"$set": donor_set})
    elif role == "hospital":
        hosp = db.find_one("hospitals", {"user_id": user_id})
        if hosp:
            hosp_set = {}
            for field in ["hospital_name", "address", "city", "state", "pincode", "contact_number"]:
                if field in profile_data:
                    hosp_set[field] = profile_data[field]
            if hosp_set:
                db.update_one("hospitals", {"user_id": user_id}, {"$set": hosp_set})
    elif role == "blood_bank":
        bank = db.find_one("blood_banks", {"user_id": user_id})
        if bank:
            bank_set = {}
            for field in ["bank_name", "address", "city", "state", "pincode", "contact_number"]:
                if field in profile_data:
                    bank_set[field] = profile_data[field]
            if bank_set:
                db.update_one("blood_banks", {"user_id": user_id}, {"$set": bank_set})
                
    return {"message": "Profile updated successfully"}

@router.get("/contacts")
def get_contacts_admin(current_user: dict = Depends(security.RoleChecker(["admin"]))):
    """
    List all contact form message submissions.
    """
    return db.find("contact_messages", {}, sort=[("created_at", -1)])

@router.put("/contacts/{msg_id}/read")
def mark_contact_read(msg_id: str, current_user: dict = Depends(security.RoleChecker(["admin"]))):
    """
    Mark custom contact message as read.
    """
    success = db.update_one("contact_messages", {"_id": msg_id}, {"$set": {"status": "read"}})
    if not success:
        raise HTTPException(status_code=404, detail="Message not found")
    return {"message": "Message marked as read"}

@router.delete("/contacts/{msg_id}")
def delete_contact(msg_id: str, current_user: dict = Depends(security.RoleChecker(["admin"]))):
    """
    Delete contact message.
    """
    success = db.delete_one("contact_messages", {"_id": msg_id})
    if not success:
        raise HTTPException(status_code=404, detail="Message not found")
    return {"message": "Message deleted successfully"}

@router.get("/settings")
def get_admin_settings_admin(current_user: dict = Depends(security.RoleChecker(["admin"]))):
    """
    Retrieve threshold configurations.
    """
    settings = db.find_one("admin_settings", {"class": "global"})
    if not settings:
        settings = {
            "class": "global",
            "emergency_threshold": 10,
            "enable_low_stock_emails": True,
            "enable_new_user_notifications": True
        }
        db.insert_one("admin_settings", settings)
    return settings

@router.put("/settings")
def update_admin_settings_admin(settings_data: dict, current_user: dict = Depends(security.RoleChecker(["admin"]))):
    """
    Update threshold configuration limits.
    """
    db.update_one("admin_settings", {"class": "global"}, {"$set": settings_data}, upsert=True)
    return {"message": "Settings updated successfully"}

@router.put("/change-password")
def admin_change_password_admin(pwd_data: dict, current_user: dict = Depends(security.RoleChecker(["admin"]))):
    """
    Allows admin to change their password securely.
    """
    old_p = pwd_data.get("old_password")
    new_p = pwd_data.get("new_password")
    if not old_p or not new_p:
        raise HTTPException(status_code=400, detail="Missing passwords")
        
    user = db.find_one("users", {"_id": current_user["_id"]})
    if not user or not security.verify_password(old_p, user["password"]):
        raise HTTPException(status_code=400, detail="Incorrect current password")
        
    hashed = security.get_password_hash(new_p)
    db.update_one("users", {"_id": current_user["_id"]}, {"$set": {"password": hashed}})
    return {"message": "Password changed successfully"}

