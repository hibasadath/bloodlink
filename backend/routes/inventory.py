from fastapi import APIRouter, HTTPException, Depends, status
from datetime import datetime, timedelta
import os
from typing import List
from backend.database import db
from backend import security
from backend.models import BloodInventoryUpdate, BloodInventoryResponse

router = APIRouter(prefix="/api/inventory", tags=["Blood Inventory"])

@router.get("", response_model=List[BloodInventoryResponse])
def get_inventory(current_user: dict = Depends(security.get_current_user)):
    """
    Returns inventory levels for all blood groups.
    """
    return db.find("blood_inventory", {})

@router.post("", response_model=BloodInventoryResponse)
def update_inventory(
    update_data: BloodInventoryUpdate,
    current_user: dict = Depends(security.RoleChecker(["blood_bank", "admin"]))
):
    """
    Updates the units in stock for a blood group. Actions: add, remove, set.
    """
    grp = update_data.blood_group.upper()
    valid_groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
    if grp not in valid_groups:
        raise HTTPException(status_code=400, detail="Invalid blood group")

    inv = db.find_one("blood_inventory", {"blood_group": grp})
    now_str = datetime.utcnow().isoformat()
    
    # Calculate expiry date (default 35 days from now for new donations)
    expiry = update_data.expiry_date or (datetime.utcnow() + timedelta(days=35)).isoformat()

    if not inv:
        # Create new record
        units = max(0, update_data.units) if update_data.action in ["add", "set"] else 0
        inv_doc = {
            "_id": os.urandom(12).hex(),
            "blood_group": grp,
            "available_units": units,
            "reserved_units": 0,
            "expiry_date": expiry,
            "last_updated": now_str
        }
        db.insert_one("blood_inventory", inv_doc)
        return inv_doc
        
    old_units = inv["available_units"]
    new_units = old_units
    
    if update_data.action == "add":
        new_units += update_data.units
    elif update_data.action == "remove":
        new_units = max(0, old_units - update_data.units)
    elif update_data.action == "set":
        new_units = max(0, update_data.units)
        
    db.update_one(
        "blood_inventory", 
        {"_id": inv["_id"]}, 
        {
            "$set": {
                "available_units": new_units,
                "expiry_date": expiry,
                "last_updated": now_str
            }
        }
    )
    
    inv["available_units"] = new_units
    inv["expiry_date"] = expiry
    inv["last_updated"] = now_str
    
    return inv

@router.delete("/expired")
def delete_expired_units(current_user: dict = Depends(security.RoleChecker(["blood_bank", "admin"]))):
    """
    Scans the inventory and resets available units to 0 for groups where expiry date is past, and cleans records.
    In standard production, this deletes individual donation batches. For aggregate representation, it resets/notifies.
    """
    now = datetime.utcnow()
    inventory = db.find("blood_inventory", {})
    expired_count = 0
    
    for item in inventory:
        try:
            exp_date = datetime.fromisoformat(item["expiry_date"].replace("Z", ""))
            if now > exp_date and item["available_units"] > 0:
                expired_units = item["available_units"]
                db.update_one(
                    "blood_inventory", 
                    {"_id": item["_id"]}, 
                    {
                        "$set": {
                            "available_units": 0,
                            "last_updated": now.isoformat()
                        }
                    }
                )
                expired_count += expired_units
        except Exception:
            pass
            
    return {"message": f"Expired blood units successfully removed", "units_discarded": expired_count}

@router.get("/report")
def get_inventory_report(current_user: dict = Depends(security.RoleChecker(["blood_bank", "admin"]))):
    """
    Generates a stock level report with total stock, low stock warnings, and stock distribution.
    """
    inventory = db.find("blood_inventory", {})
    total_units = sum(item["available_units"] for item in inventory)
    
    critical_threshold = 10 # Units
    warnings = []
    
    for item in inventory:
        if item["available_units"] < critical_threshold:
            warnings.append(f"Low Stock Alert: {item['blood_group']} has only {item['available_units']} units left!")
            
    return {
        "report_date": datetime.utcnow().isoformat(),
        "total_available_units": total_units,
        "stock_distribution": {item["blood_group"]: item["available_units"] for item in inventory},
        "low_stock_alerts": warnings
    }
