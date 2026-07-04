from fastapi import APIRouter, HTTPException, Depends, status
from datetime import datetime, timedelta
import os
from typing import List, Optional
from backend.database import db
from backend import security
from backend.models import BloodRequestCreate, BloodRequestResponse, BloodRequestUpdateStatus
from backend.services.ai_forecast import recommend_nearest_donors, check_blood_compatibility
from backend.services.notification import create_notification, notify_blood_request_received, notify_request_accepted

router = APIRouter(prefix="/api/requests", tags=["Blood Requests"])

@router.post("", response_model=BloodRequestResponse)
def create_request(
    request_data: BloodRequestCreate,
    current_user: dict = Depends(security.RoleChecker(["hospital", "admin"]))
):
    """
    Creates a new blood request (Emergency level can be normal, urgent, critical).
    """
    # Fetch creator coordinates (Hospital coordinates)
    hosp = db.find_one("hospitals", {"user_id": current_user["_id"]})
    lat, lon = 40.7128, -74.0060 # Fallback default
    if hosp:
        # Generate some random coords if not saved (e.g. for testing)
        import random
        # Metropolis center coords approx
        lat = hosp.get("latitude", 40.7128 + random.uniform(-0.05, 0.05)) 
        lon = hosp.get("longitude", -74.0060 + random.uniform(-0.05, 0.05))

    request_id = os.urandom(12).hex()
    request_doc = {
        "_id": request_id,
        "requested_by": current_user["_id"],
        "patient_name": request_data.patient_name,
        "blood_group_needed": request_data.blood_group_needed,
        "units_required": request_data.units_required,
        "hospital_name": request_data.hospital_name,
        "hospital_address": request_data.hospital_address,
        "contact_number": request_data.contact_number,
        "emergency_level": request_data.emergency_level,
        "status": "pending",
        "assigned_donor": None,
        "request_date": datetime.utcnow().isoformat(),
        "completion_date": None
    }
    
    db.insert_one("blood_requests", request_doc)
    
    # Auto notify match donors!
    matching_donors = db.find("donors", {
        "blood_group": request_data.blood_group_needed,
        "availability_status": "available"
    })
    
    for d in matching_donors:
        # Check next eligibility
        eligible = True
        next_dt_str = d.get("next_eligible_donation_date")
        if next_dt_str:
            try:
                next_dt = datetime.fromisoformat(next_dt_str)
                if datetime.utcnow() < next_dt:
                    eligible = False
            except Exception:
                pass
        
        if eligible:
            donor_user = db.find_one("users", {"_id": d["user_id"]})
            if donor_user:
                notify_blood_request_received(
                    donor_user["_id"], 
                    donor_user["email"], 
                    donor_user["full_name"], 
                    request_data.patient_name, 
                    request_data.blood_group_needed, 
                    request_data.units_required, 
                    request_data.emergency_level
                )
                
    return request_doc

@router.get("", response_model=List[BloodRequestResponse])
def get_requests(
    status_filter: Optional[str] = None,
    current_user: dict = Depends(security.get_current_user)
):
    """
    Get blood requests. If role is hospital, returns their requests.
    If donor, returns compatible requests. If admin, returns all.
    """
    query = {}
    if status_filter:
        query["status"] = status_filter
        
    role = current_user["role"]
    if role == "hospital":
        query["requested_by"] = current_user["_id"]
        return db.find("blood_requests", query, sort=[("request_date", -1)])
    elif role == "donor":
        # Donors can see pending requests with compatible blood groups
        donor = db.find_one("donors", {"user_id": current_user["_id"]})
        if not donor:
            return []
            
        all_pending = db.find("blood_requests", {"status": "pending"})
        compatible_requests = []
        for r in all_pending:
            if check_blood_compatibility(donor["blood_group"], r["blood_group_needed"]):
                compatible_requests.append(r)
        return compatible_requests
    else: # admin, blood_bank can see all
        return db.find("blood_requests", query, sort=[("request_date", -1)])

@router.get("/search-donors/{request_id}")
def search_eligible_donors_for_request(
    request_id: str,
    current_user: dict = Depends(security.RoleChecker(["hospital", "admin"]))
):
    """
    API for hospital to search nearest donors for a specific request.
    """
    req = db.find_one("blood_requests", {"_id": request_id})
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
        
    # Metropolis coords center approximation
    hospital_lat = 40.7128
    hospital_lon = -74.0060
    
    # Try finding donor's coords or hosp coords to match
    hosp = db.find_one("hospitals", {"user_id": req["requested_by"]})
    if hosp:
        hospital_lat = hosp.get("latitude", 40.7128)
        hospital_lon = hosp.get("longitude", -74.0060)
        
    donors = recommend_nearest_donors(hospital_lat, hospital_lon, req["blood_group_needed"], max_results=10)
    return donors

@router.put("/{request_id}/status")
def update_request_status(
    request_id: str,
    status_data: BloodRequestUpdateStatus,
    current_user: dict = Depends(security.get_current_user)
):
    """
    Updates the request status. 
    1. Donor accepts pending request -> goes to 'accepted'.
    2. Hospital completes/cancels request.
    """
    req = db.find_one("blood_requests", {"_id": request_id})
    if not req:
        raise HTTPException(status_code=404, detail="Blood request not found")
        
    old_status = req["status"]
    new_status = status_data.status
    
    # Role checks
    role = current_user["role"]
    if new_status == "accepted":
        if role != "donor":
            raise HTTPException(status_code=403, detail="Only donors can accept blood requests")
        if old_status != "pending":
            raise HTTPException(status_code=400, detail="Can only accept pending requests")
            
        donor = db.find_one("donors", {"user_id": current_user["_id"]})
        if not donor:
            raise HTTPException(status_code=404, detail="Donor profile not found")
            
        # Update request
        db.update_one(
            "blood_requests", 
            {"_id": request_id}, 
            {"$set": {"status": "accepted", "assigned_donor": donor["_id"]}}
        )
        
        # Notify Hospital
        hosp_user = db.find_one("users", {"_id": req["requested_by"]})
        if hosp_user:
            notify_request_accepted(
                hosp_user["_id"], 
                hosp_user["email"], 
                hosp_user["full_name"], 
                request_id, 
                current_user["full_name"], 
                req["blood_group_needed"]
            )
            
        # Send confirmation to donor
        create_notification(
            current_user["_id"],
            "Request Accepted",
            f"You have accepted the request for {req['patient_name']}. Please coordinate with {req['hospital_name']} at {req['contact_number']}."
        )
        
    elif new_status in ["completed", "cancelled"]:
        # Only hospital who created or Admin can complete/cancel
        if role != "admin" and str(req["requested_by"]) != str(current_user["_id"]):
            raise HTTPException(status_code=403, detail="Not authorized to settle this request")
            
        set_fields = {"status": new_status}
        if new_status == "completed":
            set_fields["completion_date"] = datetime.utcnow().isoformat()
            
            # If completed, and there was an assigned donor, increment their count and log donation
            assigned_donor = req.get("assigned_donor")
            if assigned_donor:
                # Log donation record
                db.insert_one("donations", {
                    "_id": os.urandom(12).hex(),
                    "donor_id": assigned_donor,
                    "blood_bank_id": "referred_hospital",
                    "donation_date": datetime.utcnow().isoformat(),
                    "quantity": req.get("units_required", 1),
                    "status": "completed"
                })
                # Increment total donations in donor
                db.update_one("donors", {"_id": assigned_donor}, {
                    "$inc": {"total_donations": 1},
                    "$set": {
                        "last_donation_date": datetime.utcnow().isoformat(),
                        "next_eligible_donation_date": (datetime.utcnow() + timedelta(days=56)).isoformat()
                    }
                })
                # Notify donor thanking them
                donor_profile = db.find_one("donors", {"_id": assigned_donor})
                if donor_profile:
                    create_notification(
                        donor_profile["user_id"],
                        "Thank you for your donation!",
                        f"Your donation of {req['units_required']} units of {req['blood_group_needed']} for patient {req['patient_name']} was completed successfully."
                    )
                    
        db.update_one("blood_requests", {"_id": request_id}, {"$set": set_fields})
        
    return {"message": f"Request status updated to {new_status}"}

@router.put("/{request_id}/assign-donor/{donor_id}")
def assign_donor_to_request(
    request_id: str,
    donor_id: str,
    current_user: dict = Depends(security.RoleChecker(["admin", "hospital"]))
):
    """
    Assigns a specific donor to a blood request, changing status to 'accepted'.
    """
    req = db.find_one("blood_requests", {"_id": request_id})
    if not req:
        raise HTTPException(status_code=404, detail="Blood request not found")
        
    donor = db.find_one("donors", {"_id": donor_id})
    if not donor:
        raise HTTPException(status_code=404, detail="Donor not found")
        
    db.update_one(
        "blood_requests", 
        {"_id": request_id}, 
        {"$set": {"status": "accepted", "assigned_donor": donor["_id"]}}
    )
    
    # Notify donor
    create_notification(
        donor["user_id"],
        "Blood Request Assigned",
        f"You have been assigned to a request for {req['patient_name']}. Please coordinate with {req['hospital_name']} at {req['contact_number']}."
    )
    
    return {"message": "Donor assigned successfully"}

@router.delete("/{request_id}")
def delete_blood_request(
    request_id: str,
    current_user: dict = Depends(security.RoleChecker(["admin"]))
):
    """
    Allows admin to delete unnecessary, mistake, or expired blood requests.
    """
    req = db.find_one("blood_requests", {"_id": request_id})
    if not req:
        raise HTTPException(status_code=404, detail="Blood request not found")
    db.delete_one("blood_requests", {"_id": request_id})
    return {"message": "Blood request deleted successfully"}
