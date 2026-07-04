from fastapi import APIRouter, HTTPException, Depends, status
from datetime import datetime, timedelta
from typing import List
from backend.database import db
from backend import security
from backend.models import DonorProfileUpdate, DonorResponse
from backend.services.notification import create_notification

router = APIRouter(prefix="/api/donor", tags=["Donor Management"])

@router.get("/profile", response_model=DonorResponse)
def get_profile(current_user: dict = Depends(security.get_current_user)):
    donor = db.find_one("donors", {"user_id": current_user["_id"]})
    if not donor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Donor profile not found for this user"
        )
    return donor

@router.put("/profile", response_model=DonorResponse)
def update_profile(
    profile_data: DonorProfileUpdate, 
    current_user: dict = Depends(security.get_current_user)
):
    donor = db.find_one("donors", {"user_id": current_user["_id"]})
    if not donor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Donor profile not found"
        )

    # Calculate next eligible date based on last donation date
    next_eligible = datetime.utcnow()
    if profile_data.last_donation_date:
        try:
            last_date = datetime.fromisoformat(profile_data.last_donation_date.replace("Z", ""))
            next_eligible = last_date + timedelta(days=56)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid last_donation_date format. Use YYYY-MM-DD"
            )

    update_fields = profile_data.dict()
    update_fields["next_eligible_donation_date"] = next_eligible.isoformat()
    
    # Keep total_donations unchanged
    db.update_one("donors", {"user_id": current_user["_id"]}, {"$set": update_fields})
    
    updated_donor = db.find_one("donors", {"user_id": current_user["_id"]})
    return updated_donor

@router.get("/history")
def get_donation_history(current_user: dict = Depends(security.get_current_user)):
    donor = db.find_one("donors", {"user_id": current_user["_id"]})
    if not donor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Donor profile not found"
        )
    # Find all completed donations
    donations = db.find("donations", {"donor_id": donor["_id"]})
    # Attach blood bank name if available
    for d in donations:
        bank_id = d.get("blood_bank_id")
        bb = db.find_one("blood_banks", {"_id": bank_id})
        if bb:
            d["blood_bank_name"] = bb.get("bank_name")
        else:
            d["blood_bank_name"] = "General Clinic"
    return donations

@router.post("/donate")
def log_donation(
    blood_bank_id: str, 
    quantity: int = 1,
    current_user: dict = Depends(security.get_current_user)
):
    """
    Simulate recording a donation details. Updates donor's total donation count.
    Also adds the blood units to the inventory if successful.
    """
    donor = db.find_one("donors", {"user_id": current_user["_id"]})
    if not donor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Only donors can record donations"
        )
        
    # Check if eligible to donate today
    next_eligible_str = donor.get("next_eligible_donation_date")
    if next_eligible_str:
        next_eligible = datetime.fromisoformat(next_eligible_str)
        if datetime.utcnow() < next_eligible:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"You are not eligible to donate yet. Eligible after: {next_eligible.date()}"
            )
            
    # Record donation
    import os
    donation_id = os.urandom(12).hex()
    donation_doc = {
        "_id": donation_id,
        "donor_id": donor["_id"],
        "donor_name": current_user["full_name"],
        "blood_bank_id": blood_bank_id,
        "donation_date": datetime.utcnow().isoformat(),
        "quantity": quantity,
        "status": "completed"
    }
    db.insert_one("donations", donation_doc)
    
    # Update donor profile
    now_str = datetime.utcnow().isoformat()
    next_eligibility_str = (datetime.utcnow() + timedelta(days=56)).isoformat()
    db.update_one(
        "donors", 
        {"_id": donor["_id"]}, 
        {
            "$set": {
                "last_donation_date": now_str,
                "next_eligible_donation_date": next_eligibility_str
            },
            "$inc": {"total_donations": 1}
        }
    )
    
    # Add units to blood inventory of the blood bank
    inv = db.find_one("blood_inventory", {"blood_group": donor["blood_group"]})
    if inv:
        db.update_one(
            "blood_inventory", 
            {"_id": inv["_id"]}, 
            {
                "$inc": {"available_units": quantity},
                "$set": {"last_updated": now_str}
            }
        )
    else:
        # Create stock unit
        db.insert_one("blood_inventory", {
            "_id": os.urandom(12).hex(),
            "blood_group": donor["blood_group"],
            "available_units": quantity,
            "reserved_units": 0,
            "expiry_date": (datetime.utcnow() + timedelta(days=35)).isoformat(), # blood shelf-life 35 days
            "last_updated": now_str
        })
        
    create_notification(
        current_user["_id"],
        "Donation Completed",
        f"Thank you! Your donation of {quantity} unit(s) of {donor['blood_group']} has been logged."
    )
    
    return {"message": "Donation recorded, inventory updated", "donation_id": donation_id}

@router.get("/eligibility")
def check_eligibility(current_user: dict = Depends(security.get_current_user)):
    """
    Checks if a donor is currently eligible to donate blood based on their cooldown.
    """
    donor = db.find_one("donors", {"user_id": current_user["_id"]})
    if not donor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Donor profile not found"
        )
        
    next_eligible_str = donor.get("next_eligible_donation_date")
    if not next_eligible_str:
        return {"eligible": True, "next_eligible_date": datetime.utcnow().isoformat()}
        
    next_eligible = datetime.fromisoformat(next_eligible_str.replace("Z", ""))
    eligible = datetime.utcnow() >= next_eligible
    
    return {
        "eligible": eligible,
        "next_eligible_date": next_eligible_str
    }

